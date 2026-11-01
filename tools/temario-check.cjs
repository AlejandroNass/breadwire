/* ============================================================
   Comprobación de cobertura del temario de Análisis
   ------------------------------------------------------------
   `planes/ANALISIS-TEMARIO.md` es la lista de todos los temas de
   teoría de circuitos (Circuitos 1 y 2) que el entorno Análisis tiene
   que cubrir. Un documento así se queda viejo de dos maneras: alguien
   añade un tema y se salta la numeración, o alguien borra un hueco y
   el bloque parece completo sin estarlo.

   Esto lo vigila sin dependencias:

     1. cada código `A<bloque>.<n>` aparece una sola vez;
     2. la numeración de cada bloque es 01, 02, … sin saltos;
     3. cada fila trae al menos tres columnas con contenido;
     4. cada bloque declara sus huecos («Huecos del bloque N»);
     5. el total del §1 coincide con las filas que hay de verdad;
     6. todo tema marcado **Nuevo** está recogido en el §3, que es la
        lista de lo que hay que añadir a la fase 5;
     7. **la prueba que cita cada tema existe de verdad** (V5.24): una
        suite nombrada en la columna «Prueba» tiene que estar en
        `tests/` y registrada en `tools/test.js`, y una sonda `t-…`
        tiene que estar en `tools/`. Un tema sin prueba nombrada se
        cuenta aparte y **no** bloquea si dice por qué; uno que nombra
        una prueba que no existe sí bloquea, porque es una mentira.

   Uso:  node tools/temario-check.cjs
         node tools/temario-check.cjs --quiet   (sólo el veredicto)
   ============================================================ */

const fs = require('fs');
const path = require('path');

const DOC = path.join(__dirname, '..', 'planes', 'ANALISIS-TEMARIO.md');
const quiet = process.argv.includes('--quiet');

let texto;
try {
  texto = fs.readFileSync(DOC, 'utf8');
} catch (e) {
  console.error(`No se pudo leer ${DOC}: ${e.message}`);
  process.exit(1);
}

const lineas = texto.split(/\r?\n/);
const fallos = [];
const avisos = [];

/* ---------- 1 y 3 · las filas de tema ---------- */

const temas = [];          // { codigo, bloque, num, celdas, linea }
let bloqueActual = 0;

lineas.forEach((linea, i) => {
  const cab = linea.match(/^###\s+Bloque\s+(\d+)\s*·/);
  if (cab) { bloqueActual = Number(cab[1]); return; }

  const fila = linea.match(/^\|\s*A(\d+)\.(\d+)\s*\|(.*)$/);
  if (!fila) return;

  const bloque = Number(fila[1]);
  const num = Number(fila[2]);
  const resto = fila[3].replace(/\|\s*$/, '').split('|');
  const celdas = resto.map(c => c.trim()).filter(c => c.length > 0);

  temas.push({
    codigo: `A${bloque}.${String(num).padStart(2, '0')}`,
    texto: linea,
    bloque, num, celdas,
    linea: i + 1,
    como: resto[2] || ''
  });
});

/* ---------- 7 · la prueba que cita cada tema existe (V5.24) ---------- */

const fsx = require('fs');
const TESTJS = path.join(__dirname, 'test.js');
let registroSuite = '';
try { registroSuite = fsx.readFileSync(TESTJS, 'utf8'); } catch (_) { registroSuite = ''; }
const haySuite = f => fsx.existsSync(path.join(__dirname, '..', 'tests', f)) && registroSuite.includes("'" + f + "'");
const haySonda = n => fsx.existsSync(path.join(__dirname, n + '.cjs'));

const conPrueba = [], fuera = [], sinEstado = [], rotas = [];
for (const t of temas) {
  /* La fila ENTERA: los bloques 1-11 tienen seis columnas y los 12-14
     tres, con la prueba en otro sitio. Mirar dos posiciones fijas dejaba
     fuera a los últimos sin avisar. */
  const fila = t.texto;
  const suites = (fila.match(/[\w-]+\.test\.js/g) || []);
  /* Una suite se puede citar sin extensión: `circuitos-libro`. Si existe
     `tests/<eso>.test.js`, vale. */
  const sueltas = (fila.match(/`([\w-]+)`/g) || []).map(x => x.slice(1, -1));
  for (const n of sueltas) {
    if (/^t-/.test(n)) continue;
    /* Se exige el nombre EXACTO en el registro, no sólo que el fichero
       exista: en Windows el sistema de ficheros no distingue mayúsculas y
       `TRAFO.test.js` «existe» porque es `trafo.test.js`. Eso convertía una
       cita correcta en una falsa alarma. */
    if (registroSuite.includes("'" + n + ".test.js'")) suites.push(n + '.test.js');
  }
  const sondas = (fila.match(/\bt-[\w-]+/g) || []);
  const malas = suites.filter(f => !haySuite(f)).concat(sondas.filter(n => !haySonda(n)));
  if (malas.length) rotas.push(`${t.codigo}: cita ${malas.join(', ')} y no existe`);
  else if (suites.length || sondas.length) conPrueba.push(t.codigo);
  /* Un tema sin prueba vale si **dice por qué**: el bloque 14 y A11.08
     están fuera del motor con decisión escrita. Lo que no vale es el
     silencio: un tema sin prueba y sin motivo es un hueco, no una decisión. */
  else if (t.bloque === 14 || /\bFuera\b/.test(fila)) fuera.push(t.codigo);
  else sinEstado.push(t.codigo);
}
if (sinEstado.length) {
  fallos.push(`${sinEstado.length} tema(s) sin prueba y sin decisión escrita: ` +
    sinEstado.slice(0, 12).join(', '));
}
if (rotas.length) {
  /* Una sola entrada de fallo con la lista dentro: si cada línea contara
     como un fallo, el resumen diría «12 fallos» cuando es uno. */
  fallos.push(`${rotas.length} tema(s) citan una prueba que no existe://n    ` +
    rotas.slice(0, 12).join('\n    '));
}

if (temas.length === 0) {
  console.error('No se encontró ni una fila de tema. ¿Cambió el formato del documento?');
  process.exit(1);
}

/* Repetidos */
const vistos = new Map();
for (const t of temas) {
  if (vistos.has(t.codigo)) {
    fallos.push(`${t.codigo} repetido (líneas ${vistos.get(t.codigo)} y ${t.linea})`);
  } else {
    vistos.set(t.codigo, t.linea);
  }
}

/* Columnas con contenido. Los bloques de teoría llevan las cinco (tema,
   «tiene que poder», cómo, prueba y libro); los de método, las que su
   naturaleza pide. */
const columnasMinimas = bloque => (bloque <= 11 ? 5 : bloque <= 13 ? 3 : 2);

for (const t of temas) {
  const minimo = columnasMinimas(t.bloque);
  if (t.celdas.length < minimo) {
    fallos.push(`${t.codigo} (línea ${t.linea}): ${t.celdas.length} columnas con contenido, se esperaban ${minimo}`);
  }
}

/* ---------- 2 · numeración por bloque ---------- */

const porBloque = new Map();
for (const t of temas) {
  if (!porBloque.has(t.bloque)) porBloque.set(t.bloque, []);
  porBloque.get(t.bloque).push(t.num);
}

for (const [bloque, nums] of [...porBloque].sort((a, b) => a[0] - b[0])) {
  nums.sort((a, b) => a - b);
  const esperado = nums.length;
  for (let k = 0; k < esperado; k++) {
    if (nums[k] !== k + 1) {
      fallos.push(`Bloque ${bloque}: la numeración salta (se esperaba ${String(k + 1).padStart(2, '0')}, hay ${String(nums[k]).padStart(2, '0')})`);
      break;
    }
  }
}

/* ---------- 4 · cada bloque declara sus huecos ---------- */

for (const bloque of porBloque.keys()) {
  const re = new RegExp(`\\*\\*Huecos del bloque ${bloque}\\*\\*`, 'i');
  if (!re.test(texto)) {
    fallos.push(`Bloque ${bloque}: no declara «**Huecos del bloque ${bloque}**»`);
  }
}

/* ---------- 5 · el total del §1 ---------- */

const declarado = new Map();
const inicioCuentas = lineas.findIndex(l => /^##\s+1\s*·/.test(l));
const finCuentas = lineas.findIndex((l, i) => i > inicioCuentas && /^##\s+2\s*·/.test(l));

if (inicioCuentas < 0 || finCuentas < 0) {
  fallos.push('No se encontró la tabla de cuentas del §1');
} else {
  for (let i = inicioCuentas; i < finCuentas; i++) {
    const m = lineas[i].match(/^\|\s*(\d+)\s*\|[^|]*\|\s*(\d+)\s*\|/);
    if (m) declarado.set(Number(m[1]), Number(m[2]));
  }
}

let totalFilas = 0;
for (const [bloque, nums] of porBloque) {
  totalFilas += nums.length;
  const dice = declarado.get(bloque);
  if (dice === undefined) {
    avisos.push(`Bloque ${bloque}: hay ${nums.length} temas y no aparece en la tabla del §1`);
  } else if (dice !== nums.length) {
    fallos.push(`Bloque ${bloque}: el §1 dice ${dice} temas y hay ${nums.length}`);
  }
}

const totalDeclarado = [...declarado.values()].reduce((a, b) => a + b, 0);
const totalEnunciado = (texto.match(/\*\*(\d+)\s+temas en\s+(\d+)\s+bloques\*\*/) || [])[1];

if (totalEnunciado && Number(totalEnunciado) !== totalFilas) {
  fallos.push(`El encabezado dice ${totalEnunciado} temas y hay ${totalFilas}`);
}
if (totalDeclarado !== totalFilas) {
  fallos.push(`La tabla del §1 suma ${totalDeclarado} y hay ${totalFilas} filas`);
}

/* ---------- 6 · lo «nuevo» está en el §3 ---------- */

const inicioAnadir = lineas.findIndex(l => /^##\s+3\s*·/.test(l));
const finAnadir = lineas.findIndex((l, i) => i > inicioAnadir && /^##\s+4\s*·/.test(l));

const recogidos = new Set();
if (inicioAnadir < 0 || finAnadir < 0) {
  fallos.push('No se encontró la tabla de lo que hay que añadir (§3)');
} else {
  const trozo = lineas.slice(inicioAnadir, finAnadir).join('\n');
  /* Rangos A8.02–A8.14 y códigos sueltos */
  const reRango = /`A(\d+)\.(\d+)`\s*[–-]\s*`A(\d+)\.(\d+)`/g;
  let m;
  while ((m = reRango.exec(trozo))) {
    const [b1, n1, b2, n2] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    if (b1 !== b2) continue;
    for (let n = n1; n <= n2; n++) recogidos.add(`A${b1}.${String(n).padStart(2, '0')}`);
  }
  const reSuelto = /`A(\d+)\.(\d+)`/g;
  while ((m = reSuelto.exec(trozo))) {
    recogidos.add(`A${m[1]}.${String(Number(m[2])).padStart(2, '0')}`);
  }
}

const nuevos = temas.filter(t => /\*\*\s*nuev[oa]\s*\*\*/i.test(t.como));
const huerfanos = nuevos.filter(t => !recogidos.has(t.codigo));
if (huerfanos.length) {
  fallos.push(`${huerfanos.length} tema(s) marcados «Nuevo» no están en el §3: ` +
    huerfanos.map(t => t.codigo).join(', '));
}

/* ---------- Veredicto ---------- */

if (!quiet) {
  const bloques = [...porBloque.keys()].sort((a, b) => a - b);
  console.log(`Temario: ${temas.length} temas en ${bloques.length} bloques`);
  for (const b of bloques) {
    const n = porBloque.get(b).length;
    console.log(`  Bloque ${String(b).padStart(2)} · ${String(n).padStart(3)} temas`);
  }
  console.log(`  Marcados «Nuevo»: ${nuevos.length} · recogidos en el §3: ${recogidos.size}`);
  console.log(`  Con prueba que existe: ${conPrueba.length} de ${temas.length} · ` +
    `fuera del motor con decisión escrita: ${fuera.length} · sin estado: ${sinEstado.length}`);
  for (const a of avisos) console.log(`  aviso: ${a}`);
}

if (fallos.length) {
  console.error(`\n${fallos.length} fallo(s):`);
  for (const f of fallos) console.error(`  · ${f}`);
  process.exit(1);
}

console.log('\nCobertura del temario: OK');
