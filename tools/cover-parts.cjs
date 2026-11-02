/* ============================================================
   Inventario I-3 · las piezas
   ------------------------------------------------------------
   Especificado en `planes/PLAN-VERIFICACION.md` §2.7.2. Una pieza no
   está verificada por dibujarse bonita: está verificada cuando tiene
   las seis filas del Anexo B.

     1. Hoja       fila en docs/FUENTES.md, del fabricante
     2. Patillaje  los pines del fixture
     3. Símbolo    en js/parts/symbols-ieee.js
     4. 2D         medidas contra el dibujo de la hoja
     5. 3D         lo mismo
     6. Prueba     una suite que la monte

   Este inventario no mide geometría ni descarga hojas: comprueba que
   exista el papel que lo respalda. Medir es trabajo de
   `model-2d.test.js` y `model-3d.test.js`.

   Y hace de detector de mentiras: una pieza marcada «verificado» en
   `tools/parts-state.json` sin las seis pruebas es un fallo, no un
   aprobado.

   Uso:
     node tools/cover-parts.cjs            informa (falla sólo si miente)
     node tools/cover-parts.cjs --strict   falla si alguna pieza no está completa
     node tools/cover-parts.cjs --json     para otras herramientas
   ============================================================ */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const RAIZ = path.join(__dirname, '..');
const ESTADO = path.join(__dirname, 'parts-state.json');
const REGISTRO = path.join(RAIZ, 'planes', 'REGISTRO.md');

const json = process.argv.includes('--json');
const strict = process.argv.includes('--strict');

/* ---------- 1 · las piezas, de sus catálogos ---------- */

function delTraductor() {
  const t = fs.readFileSync(path.join(RAIZ, 'translator.js'), 'utf8');
  const i = t.indexOf('const COMPONENT_SPECS = {');
  if (i < 0) return [];
  const j = t.indexOf('\n};', i);
  const bloque = t.slice(i, j);
  return [...bloque.matchAll(/^\s*(\w+):\s*\{/gm)].map(m => m[1]);
}

const DE_ANALISIS = ['resistor', 'inductor', 'capacitor', 'impedance',
  'vsource', 'isource', 'vac', 'iac', 'switch', 'ground'];

async function delDigital() {
  try {
    const mod = await import(pathToFileURL(path.join(RAIZ, 'js', 'digital', 'lab', 'catalog.js')).href);
    return Object.keys(mod.LAB_CHIPS || {});
  } catch (_) { return []; }
}

/* ---------- 2 · las pruebas de cada pieza ---------- */

function indiceDePruebas() {
  const dir = path.join(RAIZ, 'tests');
  const out = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.js')) continue;
    try { out.push({ fichero: f, texto: fs.readFileSync(path.join(dir, f), 'utf8') }); } catch (_) { /* nada */ }
  }
  return out;
}

function existe(rel) {
  try { return fs.statSync(path.join(RAIZ, rel)).isFile(); } catch (_) { return false; }
}

function leer(rel) {
  try { return fs.readFileSync(path.join(RAIZ, rel), 'utf8'); } catch (_) { return ''; }
}

/* ---------- 3 · la ficha de cada pieza ---------- */

function ficha(pieza, fuentes, simbolos, pruebas) {
  const id = pieza.id;
  const fixtureRel = `tests/fixtures/hojas/${id}.json`;
  let fixture = null;
  if (existe(fixtureRel)) {
    try { fixture = JSON.parse(leer(fixtureRel)); } catch (_) { fixture = null; }
  }

  const filas = {
    hoja: fuentes ? fuentes.includes(id) : false,
    patillaje: !!(fixture && Array.isArray(fixture.pines) && fixture.pines.length),
    simbolo: simbolos ? simbolos.includes(id) : false,
    dosD: !!(fixture && fixture.mecanica),
    tresD: !!(fixture && fixture.mecanica),
    prueba: pruebas.some(p => p.texto.includes(id))
  };

  const hechas = Object.values(filas).filter(Boolean).length;
  return { id, entorno: pieza.entorno, filas, hechas, completa: hechas === 6 };
}

/* ---------- 4 · el registro ---------- */

function escribirRegistro(fichas) {
  if (!fs.existsSync(REGISTRO)) return;
  const lineas = fs.readFileSync(REGISTRO, 'utf8').split(/\r?\n/);
  const desde = lineas.findIndex(l => /^##\s+I-3/.test(l));
  if (desde < 0) return;
  let hasta = lineas.findIndex((l, i) => i > desde && /^##\s+/.test(l));
  if (hasta < 0) hasta = lineas.length;

  const marca = v => (v ? 'sí' : '**no**');
  const cuerpo = [
    '## I-3 · Piezas (la ficha de 6 filas)',
    '',
    'Generada por `tools/cover-parts.cjs` desde los tres catálogos. Una pieza',
    'está verificada cuando las seis columnas están en «sí»; mientras tanto,',
    '«sin verificar», y así se dice en la interfaz.',
    '',
    '| Pieza | Entorno | Hoja | Patillaje | Símbolo | 2D | 3D | Prueba |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |'
  ];
  for (const f of fichas) {
    cuerpo.push(`| \`${f.id}\` | ${f.entorno} | ${marca(f.filas.hoja)} | ${marca(f.filas.patillaje)} | ` +
      `${marca(f.filas.simbolo)} | ${marca(f.filas.dosD)} | ${marca(f.filas.tresD)} | ${marca(f.filas.prueba)} |`);
  }
  cuerpo.push('');
  lineas.splice(desde, hasta - desde, ...cuerpo);
  fs.writeFileSync(REGISTRO, lineas.join('\n'), 'utf8');
}

/* ---------- principal ---------- */

(async () => {
  const piezas = [
    ...delTraductor().map(id => ({ id, entorno: 'traductor' })),
    ...(await delDigital()).map(id => ({ id, entorno: 'digital' })),
    ...DE_ANALISIS.map(id => ({ id, entorno: 'análisis' }))
  ];

  const fuentes = existe('docs/FUENTES.md') ? leer('docs/FUENTES.md') : '';
  const simbolos = existe('js/parts/symbols-ieee.js') ? leer('js/parts/symbols-ieee.js') : '';
  const pruebas = indiceDePruebas();

  const fichas = piezas.map(p => ficha(p, fuentes, simbolos, pruebas));

  let estados = {};
  if (existe('tools/parts-state.json')) {
    try { estados = JSON.parse(leer('tools/parts-state.json')); } catch (_) { estados = {}; }
  }

  escribirRegistro(fichas);

  const completas = fichas.filter(f => f.completa);
  const porEntorno = new Map();
  for (const f of fichas) {
    const e = porEntorno.get(f.entorno) || { total: 0, completas: 0 };
    e.total++; if (f.completa) e.completas++;
    porEntorno.set(f.entorno, e);
  }

  /* Detector de mentiras: «verificado» sin las seis pruebas. */
  const mentiras = [];
  for (const f of fichas) {
    const e = estados[f.id];
    if (e && e.estado === 'verificado' && !f.completa) {
      mentiras.push(`${f.id}: dice «verificado» y le faltan ${6 - f.hechas} fila(s)`);
    }
  }

  if (json) {
    console.log(JSON.stringify({ total: fichas.length, completas: completas.length, fichas, mentiras }, null, 2));
  } else {
    console.log(`Piezas: ${fichas.length} en los tres catálogos · ${completas.length} con las 6 filas`);
    for (const [e, n] of porEntorno) console.log(`  ${String(n.completas).padStart(4)}/${String(n.total).padEnd(4)} ${e}`);
    console.log(`  sin hoja del fabricante: ${fichas.filter(f => !f.filas.hoja).length}`);
    console.log(`  sin patillaje en la ficha: ${fichas.filter(f => !f.filas.patillaje).length}`);
    console.log(`  con bloque mecánico:     ${fichas.filter(f => f.filas.dosD).length} (las filas 2D y 3D se llenan con él; medirlo es V8.02 y V8.03)`);
    console.log(`  sin símbolo IEEE:        ${fichas.filter(f => !f.filas.simbolo).length}`);
    console.log(`  sin prueba que la monte: ${fichas.filter(f => !f.filas.prueba).length}`);
  }

  if (mentiras.length) {
    console.error(`\n${mentiras.length} mentira(s) en el registro:`);
    for (const m of mentiras) console.error(`  · ${m}`);
    process.exitCode = 1;
  } else if (strict && completas.length < fichas.length) {
    console.error(`\nEstricto: ${fichas.length - completas.length} pieza(s) sin las seis filas.`);
    process.exitCode = 1;
  } else if (!json) {
    console.log(`\nInventario I-3: ${fichas.length} piezas, ${completas.length} completas (pendiente de F0.4 y F2).`);
  }
})().catch(e => {
  console.error('cover-parts:', e && e.message);
  process.exitCode = 1;
});
