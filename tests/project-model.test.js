'use strict';

// Run: node --experimental-vm-modules tests/project-model.test.js
//
// El proyecto como un solo objeto (plan 01 · L-08 / plan 02 · P1-08).
//
// Antes de subir nada a una cuenta hay que poder decir «esto es el
// proyecto»: catorce claves de localStorage metidas en un JSON con nombre,
// tipo y versión. Lo que se comprueba aquí, y por qué:
//
//   · la ida y vuelta deja localStorage IDÉNTICO (si no, abrir un proyecto
//     propio cambiaría algo del montaje, que es peor que no abrirlo);
//   · abrir un proyecto BORRA lo que ese proyecto no trae (un montaje
//     digital viejo sobreviviendo a un esquema analógico es un fantasma);
//   · un proyecto analógico no arrastra el laboratorio digital ni al revés;
//   · las preferencias (tema, idioma, sonido, tutorial, candado) no viajan;
//   · un archivo que no es un proyecto se rechaza sin tocar nada.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = name => pathToFileURL(path.join(ROOT, 'js', name)).href;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

/* Un localStorage de mentira con la misma cara que el de verdad. */
function fakeStorage(seed = {}) {
  const map = new Map(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    map,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: k => { map.delete(k); },
    key: i => [...map.keys()][i] ?? null,
    get length() { return map.size; }
  };
}

/* Todo lo que hay guardado, ya parseado, sin las preferencias ni la ficha
   del proyecto (esa la escribe `applyProject` siempre, por diseño). */
function dump(st, prefKeys) {
  const skip = prefKeys.concat(['wireboard.project.meta.v1']);
  const out = {};
  for (const [k, v] of st.map) {
    if (skip.includes(k)) continue;
    out[k] = JSON.parse(v);
  }
  return out;
}

async function run() {
  const P = await import(mod('project-model.js'));

  /* ---------- 1 · ida y vuelta idéntica ---------- */
  test('collectProject → applyProject deja localStorage idéntico (digital)', () => {
    const st = fakeStorage({
      'wireboard.digital.circuit.v1': { v: 1, pinmap: 2, seq: 7, comps: [{ id: 'c1', type: '74LS00' }], wires: [] },
      'wireboard.digital.lab.v1': { v: 1, pinmap: 2, comps: [{ id: 'u1', type: '7400' }], wires: [], counters: { A: 1 }, seq: 3 },
      'wireboard.digital.sheets.v1': { hoja1: { circuit: { comps: [], wires: [] } } },
      'wireboard.digital.subs.v1': { suma: { circuit: { comps: [], wires: [] } } },
      'wireboard.sim.v1': { v: 1, leds: {} },
      'wireboard.theme.v1': { base: 'neon', accent: '#ff0000' },
      'wireboard.lang.v1': 'ja',
      'wireboard.tutorial.v1': { seen: true }
    });
    const before = dump(st, P.PREFERENCE_KEYS);
    const project = P.collectProject('digital', { storage: st });
    /* Se vacía el almacén para probar que applyProject lo reconstruye solo. */
    for (const k of [...st.map.keys()]) st.removeItem(k);
    const res = P.applyProject(project, { storage: st });
    assert.equal(res.ok, true, res.error || 'applyProject falló');
    assert.deepEqual(dump(st, P.PREFERENCE_KEYS), before, 'la ida y vuelta cambió datos');
    /* La ficha (título + tipo) también vuelve. */
    assert.deepEqual(P.projectMeta({ storage: st }), { title: '', kind: 'digital' });
  });

  test('collectProject → applyProject deja localStorage idéntico (analógico)', () => {
    const st = fakeStorage({
      'wireboard.v1': { comps: [{ id: 'c1', type: 'resistor', ref: 'R1', x: 4, y: 5, rot: 0 }], wires: [], uid: 9 },
      'wireboard.netlist.v1': { components: [], nets: {} },
      'wireboard.boardConfig.v1': { cols: 63, rails: true },
      'wireboard.batteryPositions.v1': { bat1: { x: 10, y: 20 } },
      'wireboard.sourcePositions.v1': { src1: { x: 1, y: 2 } }
    });
    const before = dump(st, P.PREFERENCE_KEYS);
    const project = P.collectProject('analog', { storage: st });
    for (const k of [...st.map.keys()]) st.removeItem(k);
    const res = P.applyProject(project, { storage: st });
    assert.equal(res.ok, true, res.error || 'applyProject falló');
    assert.deepEqual(dump(st, P.PREFERENCE_KEYS), before);
  });

  test('abrir un proyecto del mismo tipo borra lo que el proyecto no trae', () => {
    const st = fakeStorage({
      'wireboard.digital.lab.v1': { v: 1, comps: [{ id: 'u1' }], wires: [] },
      'wireboard.digital.sheets.v1': { hoja: { circuit: { comps: [], wires: [] } } }
    });
    /* Un proyecto digital que sólo lleva el laboratorio: las hojas viejas
       no pueden sobrevivir, o el usuario vería hojas que no son suyas. */
    const soloLab = { format: 1, kind: 'digital', title: 'x', digital: { lab: { v: 1, comps: [{ id: 'u9' }], wires: [] } } };
    const res = P.applyProject(soloLab, { storage: st });
    assert.equal(res.ok, true);
    assert.equal(st.getItem('wireboard.digital.sheets.v1'), null, 'las hojas viejas sobrevivieron');
    assert.ok(res.removed.includes('wireboard.digital.sheets.v1'));
    assert.ok(JSON.parse(st.getItem('wireboard.digital.lab.v1')).comps[0].id === 'u9');
  });

  test('abrir un proyecto NO toca el otro entorno (no borra trabajo ajeno)', () => {
    const st = fakeStorage({
      'wireboard.v1': { comps: [], wires: [], uid: 0 },
      'wireboard.digital.lab.v1': { v: 1, comps: [{ id: 'u1' }], wires: [] },
      'wireboard.sim.v1': { v: 1, leds: { L1: 1 } }
    });
    const analog = P.collectProject('analog', { storage: st });
    const res = P.applyProject(analog, { storage: st });
    assert.equal(res.ok, true);
    assert.notEqual(st.getItem('wireboard.digital.lab.v1'), null, 'abrir un analógico borró el montaje digital');
    assert.notEqual(st.getItem('wireboard.sim.v1'), null, 'abrir un proyecto apagó el simulador');
  });

  /* ---------- 2 · qué viaja y qué no ---------- */
  test('un proyecto analógico no arrastra el laboratorio digital', () => {
    const st = fakeStorage({
      'wireboard.v1': { comps: [], wires: [], uid: 0 },
      'wireboard.digital.lab.v1': { v: 1, comps: [{ id: 'u1' }], wires: [] },
      'wireboard.digital.circuit.v1': { v: 1, comps: [{ id: 'c1' }], wires: [] }
    });
    const p = P.collectProject('analog', { storage: st });
    assert.equal(p.kind, 'analog');
    assert.equal(p.digital, undefined, 'el proyecto analógico llevaba dentro lo digital');
    assert.ok(p.analog && p.analog.editor, 'falta el esquema');
  });

  test('las preferencias no viajan en el proyecto', () => {
    const st = fakeStorage({
      'wireboard.digital.lab.v1': { v: 1, comps: [{ id: 'u1' }], wires: [] },
      'wireboard.theme.v1': { base: 'sepia' },
      'wireboard.lang.v1': 'en',
      'wireboard.sound.v1': '0',
      'wireboard.tutorial.v1': { seen: true },
      'wireboard.locked.v1': '1',
      'wireboard.digital.recent.v1': [{ name: 'x' }]
    });
    const json = P.projectToJson(P.collectProject('digital', { storage: st }));
    for (const k of ['wireboard.theme.v1', 'wireboard.lang.v1', 'wireboard.sound.v1', 'wireboard.tutorial.v1', 'wireboard.locked.v1', 'recent']) {
      assert.ok(!json.includes(k), 'se coló una preferencia: ' + k);
    }
    /* El proyecto nombra las claves por su nombre corto (`lab`, `circuit`):
       el mapa a la clave real de localStorage vive en el módulo, no en el
       archivo, para que renombrar una clave no rompa los proyectos viejos. */
    assert.ok(json.includes('"lab"'), 'falta el laboratorio en el proyecto');
    assert.ok(!json.includes('wireboard.'), 'el proyecto lleva claves internas de localStorage');
  });

  test('el título y el tipo se recuerdan aparte del contenido', () => {
    const st = fakeStorage({ 'wireboard.digital.lab.v1': { v: 1, comps: [{ id: 'u1' }], wires: [] } });
    P.setProjectMeta({ title: 'Contador de 4 bits', kind: 'digital' }, { storage: st });
    assert.equal(P.projectMeta({ storage: st }).title, 'Contador de 4 bits');
    const p = P.collectProject('digital', { storage: st });
    assert.equal(p.title, 'Contador de 4 bits');
    /* Pedir el analógico no hereda el título del digital. */
    assert.equal(P.collectProject('analog', { storage: st }).title, '');
  });

  test('un almacén vacío da un proyecto vacío y marcado como tal', () => {
    const p = P.collectProject('digital', { storage: fakeStorage() });
    assert.equal(p.empty, true);
    assert.deepEqual(p.digital, { pinmap: null });
    assert.equal(P.hasLocalProject('digital', { storage: fakeStorage() }), false);
  });

  /* ---------- 3 · archivo ---------- */
  test('el JSON de ida y vuelta se lee igual', () => {
    const st = fakeStorage({
      'wireboard.digital.lab.v1': { v: 1, pinmap: 2, comps: [{ id: 'u1', type: '7400' }], wires: [{ id: 'w1' }] }
    });
    const p = P.collectProject('digital', { storage: st });
    const back = P.projectFromJson(P.projectToJson(p));
    assert.equal(back.error, null);
    assert.deepEqual(back.project.digital, p.digital);
    assert.equal(back.project.kind, 'digital');
  });

  test('un archivo que no es un proyecto se rechaza sin tocar nada', () => {
    const st = fakeStorage({ 'wireboard.v1': { comps: [], wires: [], uid: 0 } });
    for (const txt of ['no es json', '{}', '[]', '{"kind":"digital"}', '{"format":1,"kind":"otro","otro":{}}']) {
      const r = P.projectFromJson(txt);
      assert.equal(r.project, null, 'se aceptó: ' + txt);
      const res = P.applyProject({ kind: 'nada' }, { storage: st });
      assert.equal(res.ok, false);
      assert.equal(st.getItem('wireboard.v1'), JSON.stringify({ comps: [], wires: [], uid: 0 }));
    }
  });

  test('un volcado viejo (sin format) se reconoce y se sube al formato 1', () => {
    const viejoDigital = { circuit: { comps: [{ id: 'c1' }], wires: [] }, lab: { v: 1, pinmap: 1, comps: [{ id: 'u1' }], wires: [] } };
    const p1 = P.migrateProject(viejoDigital);
    assert.equal(p1.format, 1);
    assert.equal(p1.kind, 'digital');
    assert.equal(p1.digital.pinmap, 1);
    assert.ok(P.isProject(p1));

    const viejoAnalog = { comps: [{ id: 'c1' }], wires: [], uid: 3 };
    const p2 = P.migrateProject(viejoAnalog);
    assert.equal(p2.kind, 'analog');
    assert.equal(p2.analog.editor.uid, 3);
  });

  test('el nombre del archivo sale del título y no lleva caracteres prohibidos', () => {
    assert.equal(P.projectFileName('Contador de 4 bits', 'digital'), 'Contador de 4 bits.breadwire.json');
    assert.equal(P.projectFileName('a/b:c*d?', 'analog'), 'a-b-c-d-.breadwire.json');
    assert.equal(P.projectFileName('', 'digital'), 'circuito-digital.breadwire.json');
    assert.ok(P.projectFileName('x'.repeat(200), 'digital').length < 90);
  });

  /* ---------- 4 · los archivos que la app ya sabe escribir ----------
     Un proyecto puede llegar de tres sitios y los tres tienen que
     entrar por la misma puerta: el archivo unificado
     (`.breadwire.json`), el que exporta el esquema analógico y el que
     guarda el entorno digital. Si uno de los tres se rechazara, el
     usuario vería «esto no es un proyecto de breadwire» delante de un
     archivo que ha hecho la propia aplicación. */
  test('el archivo del esquema analógico se abre como proyecto', () => {
    /* Es EXACTAMENTE lo que escribe `projectData()` de
       `js/editor/export-project.js`. Ojo: allí `format` es una ETIQUETA
       de texto ('wireboard-project') y aquí es la versión numérica del
       envoltorio. Son dos cosas distintas con el mismo nombre. */
    const archivo = {
      format: 'wireboard-project', version: 2, app: 'breadwire',
      exportedAt: '2026-10-25T10:00:00.000Z',
      comps: [{ id: 'R1', type: 'resistor', x: 4, y: 6 }],
      wires: [{ id: 'w1', pts: [{ x: 1, y: 1 }, { x: 9, y: 1 }] }],
      uid: 12,
      board: { rows: 30, cols: 63, density: 'normal' },
      netlist: { nets: [] },
      view: { zoom: 1 }
    };
    const r = P.projectFromJson(JSON.stringify(archivo));
    assert.equal(r.error, null, 'se rechazó un archivo del propio exportador');
    assert.equal(r.project.kind, 'analog');
    assert.equal(r.project.format, 1);
    assert.equal(r.project.analog.editor.uid, 12);
    assert.equal(r.project.analog.editor.comps.length, 1);
    /* La configuración de la protoboard y la lista de conexiones viajan
       en el archivo: si se quedaran por el camino, abrirlo cambiaría el
       tamaño del tablero y el 2D saldría de otra manera. */
    assert.deepEqual(r.project.analog.boardConfig, archivo.board);
    assert.deepEqual(r.project.analog.netlist, archivo.netlist);
  });

  test('abrir ese archivo deja el montaje donde estaba', () => {
    const archivo = {
      format: 'wireboard-project', version: 2, app: 'breadwire',
      comps: [{ id: 'R1', type: 'resistor', x: 4, y: 6 }], wires: [], uid: 12,
      board: { rows: 30, cols: 63, density: 'normal' }, netlist: { nets: [] }
    };
    const st = fakeStorage({});
    const res = P.applyProject(archivo, { storage: st });
    assert.equal(res.ok, true, 'no se pudo abrir: ' + res.error);
    assert.equal(JSON.parse(st.getItem('wireboard.v1')).uid, 12);
    assert.deepEqual(JSON.parse(st.getItem('wireboard.boardConfig.v1')), archivo.board);
    assert.deepEqual(JSON.parse(st.getItem('wireboard.netlist.v1')), archivo.netlist);
  });

  test('el archivo del entorno digital se abre como proyecto', () => {
    /* Lo que escribe `digitalSnapshot()` / `projectSnapshot()` de
       `js/digital/app.js`: sin `format`, con `kind: 'digital'` y las
       hojas del proyecto. */
    const archivo = {
      app: 'breadwire', kind: 'digital', v: 1, pinmap: 2,
      savedAt: '2026-10-25T10:00:00.000Z',
      table: { nVars: 2, nOuts: 1, impl: 'and', cells: [[0], [0]], exprs: [''] },
      circuit: { custom: false, seq: 3, comps: [{ id: 'g1', kind: 'and' }], wires: [] },
      lab: { custom: true, comps: [{ id: 'u1', type: '7400' }], wires: [], counters: {}, seq: 1 },
      subs: {},
      project: true, main: 'Principal', open: 'Principal', order: ['Principal'],
      sheets: { 'Hoja 2': { name: 'Hoja 2', circuit: { comps: [], wires: [] } } }
    };
    const r = P.projectFromJson(JSON.stringify(archivo));
    assert.equal(r.error, null, 'se rechazó un archivo del propio exportador');
    assert.equal(r.project.kind, 'digital');
    assert.equal(r.project.digital.lab.comps.length, 1);
    assert.ok(r.project.digital.sheets['Hoja 2'], 'se perdieron las hojas del proyecto');
    assert.equal(r.project.digital.pinmap, 2);
    /* La tabla de verdad es la fuente de la que sale todo lo demás: si
       se quedara fuera, el proyecto digital abierto en otro equipo
       volvería al ejemplo de 2 entradas y 1 salida. */
    assert.ok(r.project.digital.table, 'se perdió la tabla de verdad');
    assert.equal(r.project.digital.table.nVars, 2);
    assert.deepEqual(r.project.digital.table.cells, [[0], [0]]);
    /* Y llega con la forma que exige la clave del almacén (`v: 1`), no
       con la del archivo, que no la trae. */
    assert.equal(r.project.digital.table.v, 1);
  });

  test('abrir el archivo digital devuelve la tabla a su clave', () => {
    const archivo = {
      app: 'breadwire', kind: 'digital', v: 1, pinmap: 2,
      table: { nVars: 3, nOuts: 1, impl: 'qm', cells: [[1], [0], [1], [0], [1], [0], [1], [0]], exprs: [''] },
      circuit: { custom: false, comps: [{ id: 'g1', kind: 'and' }], wires: [] },
      lab: { custom: false, comps: [], wires: [], counters: {}, seq: 0 }
    };
    const st = fakeStorage({});
    const res = P.applyProject(archivo, { storage: st });
    assert.equal(res.ok, true, 'no se pudo abrir: ' + res.error);
    const tabla = JSON.parse(st.getItem('wireboard.digital.table.v1'));
    assert.equal(tabla.v, 1);
    assert.equal(tabla.nVars, 3);
    assert.equal(tabla.impl, 'qm');
    assert.equal(tabla.cells.length, 8);
    /* El montaje del archivo venía sin `v`: se escribe con la forma que
       espera `readSavedLab()`, o al recargar se descartaría en silencio. */
    assert.equal(JSON.parse(st.getItem('wireboard.digital.lab.v1')).v, 1);
  });

  /* ---------- 5 · sin almacén no se inventa nada ---------- */
  test('sin almacén avisa en vez de reventar', () => {
    assert.throws(() => P.collectProject('digital', { storage: null, fake: true }), /almacén/);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
