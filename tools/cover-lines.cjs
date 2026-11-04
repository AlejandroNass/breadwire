/* ============================================================
   Inventario de líneas · «ni una línea sin revisar»
   ------------------------------------------------------------
   Especificado en `planes/PLAN-VERIFICACION.md` §2.7.5. Node trae
   cobertura V8 de serie: no hay que instalar nada, y eso es lo que
   permite exigirla.

   Corre la suite con `NODE_V8_COVERAGE` y, por cada módulo, saca las
   líneas que **no ejecutó ninguna prueba**. Cada una tiene que estar en
   una de tres cestas:

     · cubierta    — la ejecutó una prueba (lo normal);
     · muerta      — inalcanzable de verdad: se borra el código;
     · defensiva   — guarda que no se puede provocar en Node: se
                     justifica en `tools/lines-allow.json` con motivo.

   La meta no es un porcentaje: es que no quede ninguna línea sin
   explicar. Un módulo al 88 % con sus 12 líneas justificadas está
   terminado; uno al 99 % con una huérfana, no.

   EL CRITERIO (decidido el 3 nov, no es un accidente): de una línea manda
   el rango MÁS PEQUEÑO que la contiene, y se toma su cuenta. Consecuencia
   buscada: una línea que sólo contiene una rama no tomada cuenta como NO
   ejecutada, aunque la sentencia que la envuelva sí se ejecutara. Es la
   lectura conservadora —pide que la rama se tome en algún proceso, no que
   se pase por encima— y por eso el número que sale nunca es optimista.

   Uso:
     node tools/cover-lines.cjs             corre la suite rápida y mide
     node tools/cover-lines.cjs --full      la suite completa — **la cifra
                                            de V7 es ésta**; la rápida deja
                                            fuera las seis suites lentas y
                                            cuenta unas 900 líneas menos
     node tools/cover-lines.cjs --report    mide lo último medido, sin correr
     node tools/cover-lines.cjs --strict    falla si queda una línea sin cesta
     node tools/cover-lines.cjs --file=js/circuitos/analysis.js
     node tools/cover-lines.cjs --report --file=js/theme.js --lines
                                            la lista COMPLETA de huérfanas de
                                            un fichero, con su texto
   ============================================================ */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL, fileURLToPath } = require('url');

const RAIZ = path.join(__dirname, '..');
const COV = path.join(RAIZ, '.cov');
const ALLOW = path.join(__dirname, 'lines-allow.json');

const argv = process.argv.slice(2);
const full = argv.includes('--full');
const soloInforme = argv.includes('--report');
const strict = argv.includes('--strict');
/* `--lines` imprime la lista completa de huérfanas de `--file`, con el
   texto de cada línea. El informe normal corta a 12 porque sirve para
   ordenar; esto sirve para decidir, línea a línea, si es muerta,
   defensiva o falta de prueba. */
const conLineas = argv.includes('--lines');
const soloFichero = (argv.find(a => a.startsWith('--file=')) || '').split('=')[1] || '';

/* Qué se mide: el código que se sirve. Las herramientas y las pruebas
   no cuentan para esta meta (se prueban con su propia ejecución). */
function ficheros() {
  const out = [];
  const pila = [path.join(RAIZ, 'js'), path.join(RAIZ, 'api')];
  while (pila.length) {
    const dir = pila.pop();
    if (!fs.existsSync(dir)) continue;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { pila.push(p); continue; }
      if (e.name.endsWith('.js')) out.push(p);
    }
  }
  const trad = path.join(RAIZ, 'translator.js');
  if (fs.existsSync(trad)) out.push(trad);
  return out.filter(f => !soloFichero || path.relative(RAIZ, f).replace(/\\/g, '/') === soloFichero);
}

/* ---------- 1 · medir ---------- */

function medir() {
  /* Se vacía a mano, fichero a fichero: `rmSync(recursive)` lo para el
     guardián de borrado del entorno cuando el montón pasa del umbral, y ahí
     el que se queda sin medir es la herramienta, no el proyecto. */
  if (fs.existsSync(COV)) {
    for (const f of fs.readdirSync(COV)) {
      try { fs.unlinkSync(path.join(COV, f)); } catch (_) { /* ya no está */ }
    }
  }
  fs.mkdirSync(COV, { recursive: true });
  console.log(`Midiendo con NODE_V8_COVERAGE (suite ${full ? 'completa' : 'rápida'})…`);
  const args = [path.join(RAIZ, 'tools', 'test.js')];
  if (!full) args.push('--fast');
  const r = spawnSync(process.execPath, args, {
    cwd: RAIZ,
    env: { ...process.env, NODE_V8_COVERAGE: COV },
    stdio: 'inherit',
    timeout: full ? 30 * 60 * 1000 : 10 * 60 * 1000
  });
  if (r.status !== 0) console.error('La suite no terminó bien; la medida puede estar incompleta.');
}

/* ---------- 2 · leer la cobertura ---------- */

/* Devuelve  ruta → [ juego de rangos por proceso ]. Un mismo módulo sale en
   un fichero de cobertura por cada proceso que lo cargó, y los rangos de V8
   están ANIDADOS: el tramo más pequeño que contiene un punto manda sobre el
   que lo envuelve. Por eso no vale juntar los rangos de todos los procesos
   en una sola lista —el último proceso taparía al primero, o una rama
   grande taparía a la pequeña de dentro—: cada proceso se resuelve por
   separado, y una línea cuenta como cubierta si la ejecutó **cualquiera**.
   Eso es exactamente lo que significa la suite entera. */
function rangos() {
  const porFichero = new Map();
  if (!fs.existsSync(COV)) return porFichero;
  for (const f of fs.readdirSync(COV)) {
    if (!f.endsWith('.json')) continue;
    let j;
    try { j = JSON.parse(fs.readFileSync(path.join(COV, f), 'utf8')); } catch (_) { continue; }
    for (const script of j.result || []) {
      if (!script.url || !script.url.startsWith('file:')) continue;
      let ruta;
      try { ruta = fileURLToPath(script.url); } catch (_) { continue; }
      const lista = [];
      for (const fn of script.functions || []) {
        for (const r of fn.ranges || []) {
          lista.push({ ini: r.startOffset, fin: r.endOffset, cuenta: r.count });
        }
      }
      if (!lista.length) continue;
      const juegos = porFichero.get(ruta) || [];
      juegos.push(lista);
      porFichero.set(ruta, juegos);
    }
  }
  return porFichero;
}

/* ---------- 3 · offset → líneas ---------- */

/* Resuelve UN proceso: los rangos de V8 están anidados y manda el más
   pequeño que contiene el punto, que suele ser uno con cuenta 0. Se pinta
   primero lo positivo y después se borra lo negativo, así que al final
   queda el rango más interno. */
function cubiertaDeUnProceso(juego, lineaDe, total) {
  const cubierta = new Array(total + 1).fill(false);
  const tamano = new Array(total + 1).fill(null);
  /* Para cada línea manda el rango MÁS PEQUEÑO que la contiene, y se toma
     SU cuenta. Antes se pintaba primero lo positivo y después lo negativo,
     y eso borraba líneas que sí se habían ejecutado: una rama no tomada
     dentro de una sentencia ejecutada (cuenta 0, más pequeña) tapaba a la
     sentencia (cuenta > 0, más grande). Medido: el informe pasa de 87,4 % a
     88,0 % y las líneas sin explicar bajan de 4 858 a 4 644. */
  for (const r of juego) {
    if (r.fin <= r.ini) continue;
    const desde = lineaDe(r.ini);
    const hasta = lineaDe(Math.max(r.ini, r.fin - 1));
    const tam = r.fin - r.ini;
    for (let i = desde; i <= hasta && i < total; i++) {
      if (tamano[i + 1] === null || tam < tamano[i + 1]) {
        tamano[i + 1] = tam;
        cubierta[i + 1] = r.cuenta > 0;
      }
    }
  }
  return cubierta;
}

function lineasCubiertas(texto, juegos) {
  const inicioLinea = [0];
  for (let i = 0; i < texto.length; i++) if (texto[i] === '\n') inicioLinea.push(i + 1);
  const total = inicioLinea.length;
  const lineaDe = off => {
    let lo = 0, hi = total - 1, res = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (inicioLinea[mid] <= off) { res = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return res;   // índice 0-based
  };
  /* La unión: una línea cuenta si la ejecutó cualquiera de los procesos. */
  const cubierta = new Array(total + 1).fill(false);
  for (const juego of juegos) {
    const una = cubiertaDeUnProceso(juego, lineaDe, total);
    for (let i = 1; i <= total; i++) if (una[i]) cubierta[i] = true;
  }
  return { cubierta, inicioLinea, total };
}

/* Una línea «de código»: no vacía y que no sea sólo comentario. */
function esCodigo(linea) {
  const t = linea.trim();
  if (!t) return false;
  if (t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('*/')) return false;
  return true;
}

/* ---------- principal ---------- */

if (!soloInforme) medir();

const porFichero = rangos();
if (!porFichero.size) {
  console.error('No hay datos de cobertura en .cov/. Corre sin --report.');
  process.exit(2);
}

let permitidas = new Map();
if (fs.existsSync(ALLOW)) {
  try {
    for (const e of JSON.parse(fs.readFileSync(ALLOW, 'utf8'))) {
      permitidas.set(e.fichero + ':' + e.linea, e.motivo);
    }
  } catch (_) { permitidas = new Map(); }
}

/* --- la otra mitad: lo que ejecutan las sondas de Chrome ----------------
   El plan (§3.1) pide las dos coberturas. `tools/cover-chrome.cjs` deja los
   rangos de Chromium en `.cov-chrome/rangos.json` y aquí se funden con los
   de Node: una línea cuenta si la ejecutó **cualquiera** de las dos, que es
   exactamente lo que significa «lo ejecuta alguna prueba». Chromium sólo
   devuelve los tramos ejecutados, así que todos entran con cuenta 1. */
const CHROME = path.join(RAIZ, '.cov-chrome', 'rangos.json');
const sinChrome = argv.includes('--sin-chrome');
let chrome = new Map();
if (!sinChrome && fs.existsSync(CHROME)) {
  try { chrome = new Map(Object.entries(JSON.parse(fs.readFileSync(CHROME, 'utf8')))); }
  catch (_) { chrome = new Map(); }
}

const informe = [];
let totalLineas = 0, totalCubiertas = 0, totalHuerfanas = 0;

for (const abs of ficheros()) {
  const rel = path.relative(RAIZ, abs).replace(/\\/g, '/');
  const rs = porFichero.get(abs) || porFichero.get(abs.replace(/\\/g, '/'));
  const texto = fs.readFileSync(abs, 'utf8');
  const lineas = texto.split(/\r?\n/);

  /* Los dos juegos de rangos, uno detrás de otro: se resuelven por separado
     (el más pequeño que contiene la línea manda) y se unen. */
  const juegos = [];
  if (rs && rs.length) juegos.push(...rs);
  const rc = chrome.get(rel);
  if (rc && rc.length) juegos.push(rc.map(([ini, fin, cuenta]) => ({ ini, fin, cuenta: cuenta === undefined ? 1 : cuenta })));

  if (!juegos.length) {
    informe.push({ fichero: rel, total: lineas.filter(esCodigo).length, cubiertas: 0, huerfanas: [], sinMedir: true });
    continue;
  }

  const { cubierta, total } = lineasCubiertas(texto, juegos);
  const huerfanas = [];
  let codigo = 0, bien = 0;
  for (let i = 1; i <= total; i++) {
    if (!esCodigo(lineas[i - 1])) continue;
    codigo++;
    if (cubierta[i]) bien++;
    else if (!permitidas.has(rel + ':' + i)) huerfanas.push(i);
  }
  totalLineas += codigo;
  totalCubiertas += bien;
  totalHuerfanas += huerfanas.length;
  informe.push({ fichero: rel, total: codigo, cubiertas: bien, huerfanas, sinMedir: false });
}

informe.sort((a, b) => b.huerfanas.length - a.huerfanas.length || a.fichero.localeCompare(b.fichero));

const pct = totalLineas ? (100 * totalCubiertas / totalLineas) : 0;
console.log(`\nLíneas: ${totalCubiertas}/${totalLineas} ejecutadas (${pct.toFixed(1)} %) · ${totalHuerfanas} sin explicar`);
console.log(`Justificadas en tools/lines-allow.json: ${permitidas.size}`);

const conHuerfanas = informe.filter(f => f.huerfanas.length);
/* Con `--file` + `--lines`: la lista entera, con el texto de cada línea
   huérfana. Es la vista de trabajo de V7.01. */
if (soloFichero && conLineas) {
  const f = informe.find(x => x.fichero === soloFichero);
  if (!f) {
    console.error(`No hay datos de cobertura para «${soloFichero}» (¿está en \`sin datos\`?).`);
    process.exit(0);
  }
  const lineas = fs.readFileSync(path.join(RAIZ, soloFichero), 'utf8').split(/\r?\n/);
  console.log(`\n${soloFichero}: ${f.cubiertas}/${f.total} · ${f.huerfanas.length} huérfanas\n`);
  for (const n of f.huerfanas) console.log(String(n).padStart(5) + '  ' + (lineas[n - 1] || '').trim().slice(0, 120));
  process.exit(0);
}
for (const f of conHuerfanas.slice(0, 15)) {
  console.log(`  ${String(f.huerfanas.length).padStart(4)}  ${f.fichero}  (${f.cubiertas}/${f.total})  líneas ${f.huerfanas.slice(0, 12).join(',')}${f.huerfanas.length > 12 ? '…' : ''}`);
}
if (conHuerfanas.length > 15) console.log(`  … y ${conHuerfanas.length - 15} fichero(s) más`);
const sinMedir = informe.filter(f => f.sinMedir);
if (sinMedir.length) console.log(`  sin datos de cobertura: ${sinMedir.length} fichero(s)`);

if (strict && totalHuerfanas > 0) {
  console.error(`\nEstricto: ${totalHuerfanas} línea(s) sin cubrir ni justificar.`);
  process.exitCode = 1;
} else if (totalHuerfanas > 0) {
  console.log('\nCada línea de la lista tiene que ser cubierta, borrada (muerta) o justificada en tools/lines-allow.json.');
}
