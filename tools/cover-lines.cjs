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

   Uso:
     node tools/cover-lines.cjs             corre la suite rápida y mide
     node tools/cover-lines.cjs --full      la suite completa
     node tools/cover-lines.cjs --report    mide lo último medido, sin correr
     node tools/cover-lines.cjs --strict    falla si queda una línea sin cesta
     node tools/cover-lines.cjs --file=js/circuitos/analysis.js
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
  if (fs.existsSync(COV)) fs.rmSync(COV, { recursive: true, force: true });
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

function rangos() {
  const porFichero = new Map();   // ruta absoluta → [{ini, fin, cuenta}]
  if (!fs.existsSync(COV)) return porFichero;
  for (const f of fs.readdirSync(COV)) {
    if (!f.endsWith('.json')) continue;
    let j;
    try { j = JSON.parse(fs.readFileSync(path.join(COV, f), 'utf8')); } catch (_) { continue; }
    for (const script of j.result || []) {
      if (!script.url || !script.url.startsWith('file:')) continue;
      let ruta;
      try { ruta = fileURLToPath(script.url); } catch (_) { continue; }
      const lista = porFichero.get(ruta) || [];
      for (const fn of script.functions || []) {
        for (const r of fn.ranges || []) {
          lista.push({ ini: r.startOffset, fin: r.endOffset, cuenta: r.count });
        }
      }
      porFichero.set(ruta, lista);
    }
  }
  return porFichero;
}

/* ---------- 3 · offset → líneas ---------- */

function lineasCubiertas(texto, rangos) {
  const inicioLinea = [0];
  for (let i = 0; i < texto.length; i++) if (texto[i] === '\n') inicioLinea.push(i + 1);
  const total = inicioLinea.length;
  const cubierta = new Array(total + 1).fill(false);

  /* Los rangos de V8 están ANIDADOS: un rango con cuenta > 0 cubre todo lo
     que hay dentro, incluidas las ramas que no se ejecutaron. Lo que manda
     es el rango más pequeño que contiene el punto, y ése suele ser uno con
     cuenta 0. Por eso se pinta primero lo positivo y luego se borra lo
     negativo: al final queda el rango más interno. */
  const lineaDe = off => {
    let lo = 0, hi = total - 1, res = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (inicioLinea[mid] <= off) { res = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return res;   // índice 0-based
  };
  const pinta = (r, valor) => {
    if (r.fin <= r.ini) return;
    const desde = lineaDe(r.ini);
    const hasta = lineaDe(Math.max(r.ini, r.fin - 1));
    for (let i = desde; i <= hasta && i < total; i++) cubierta[i + 1] = valor;
  };
  for (const r of rangos) if (r.cuenta > 0) pinta(r, true);
  for (const r of rangos) if (r.cuenta === 0) pinta(r, false);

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

const informe = [];
let totalLineas = 0, totalCubiertas = 0, totalHuerfanas = 0;

for (const abs of ficheros()) {
  const rel = path.relative(RAIZ, abs).replace(/\\/g, '/');
  const rs = porFichero.get(abs) || porFichero.get(abs.replace(/\\/g, '/'));
  const texto = fs.readFileSync(abs, 'utf8');
  const lineas = texto.split(/\r?\n/);

  if (!rs || !rs.length) {
    informe.push({ fichero: rel, total: lineas.filter(esCodigo).length, cubiertas: 0, huerfanas: [], sinMedir: true });
    continue;
  }

  const { cubierta, total } = lineasCubiertas(texto, rs);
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
