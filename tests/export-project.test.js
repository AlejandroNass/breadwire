'use strict';

// Run: node --experimental-vm-modules tests/export-project.test.js
//
// Exportar el proyecto: la parte que NO es pintar.
//
// `js/editor/export-project.js` son 902 líneas y casi todas dibujan un
// PDF en un canvas, que aquí no existe. Pero el módulo tiene una mitad
// pura que sí se puede comprobar sin navegador, y es la que decide qué
// archivo se lleva el usuario:
//
//   · `readBoardConfig()` / `readViewState()`: la configuración de la
//     placa y las posiciones de las fuentes viajan en el JSON. Si leen
//     basura tienen que decir `null`, no reventar la exportación.
//   · `projectData()`: la forma exacta del archivo que vuelve a entrar
//     por «Importar esquema». La compatibilidad con los archivos ya
//     exportados depende de que `comps`, `wires` y `uid` sigan en la raíz.
//   · `componentGroups()`: la lista de materiales AGRUPADA. Dos
//     resistencias de 1 kΩ son una fila de «2 ×»; una de 1 kΩ y otra de
//     10 kΩ no, porque no son intercambiables.
//
// Se carga con el doble de DOM y el traductor, como `modules.test.js`.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');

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
    console.log('        ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n        ') : e));
  }
}

async function run() {
  const env = environment();
  /* La interfaz se prueba en español, que es el idioma FUENTE: sin esto,
     `t()` devolvería el inglés y los nombres de la lista de materiales no
     serían los que ve el usuario. */
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'), env.context);

  const modules = new Map();
  const get = file => {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  };
  const entry = get(path.join(ROOT, 'js', 'editor', 'export-project.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();

  const X = entry.namespace;
  const S = modules.get(path.join(ROOT, 'js', 'editor', 'state.js')).namespace;
  const N = modules.get(path.join(ROOT, 'js', 'editor', 'netlist.js')).namespace;

  /* Deja el esquema en un estado conocido y devuelve el estado.
     `projectData()` de verdad llama a `buildNetlist()`, que lee
     `state.A.nets`: hace falta analizar, no basta con rellenar `comps`. */
  const conEsquema = comps => {
    S.state.comps = comps.map((c, i) => ({ id: 'c' + (i + 1), x: i * 40, y: 0, rot: 0, ...c }));
    S.state.wires = [];
    S.state.uid = comps.length;
    S.state.A = N.analyze();
    return S.state;
  };
  const comp = (type, extra = {}) => ({ type, ...extra });

  console.log('\n-- lo guardado, leído con desconfianza --');

  test('sin nada guardado no hay configuración, y no hay error', () => {
    env.storage.delete('wireboard.boardConfig.v1');
    env.storage.delete('wireboard.batteryPositions.v1');
    env.storage.delete('wireboard.sourcePositions.v1');
    assert.equal(X.readBoardConfig(), null, 'sin placa guardada devuelve null');
    assert.equal(X.readViewState(), null, 'sin posiciones devuelve null');
  });

  test('una configuración guardada vuelve tal cual', () => {
    env.storage.set('wireboard.boardConfig.v1', JSON.stringify({ cols: 60, rows: 30, density: 0.1 }));
    const b = X.readBoardConfig();
    assert.ok(b, 'la lee');
    assert.equal(b.cols, 60);
    assert.equal(b.density, 0.1);
  });

  test('lo guardado que no es un objeto no se cuela', () => {
    /* `localStorage` lo escribe cualquiera: un número, un texto o un
       `null` tienen que leerse como «no hay nada». Una LISTA es el caso
       raro: `typeof [] === 'object'`, así que la comprobación la deja
       pasar. Hoy no rompe nada (nadie la indexa por nombre), y esta
       prueba lo deja escrito en vez de disimularlo. */
    for (const basura of ['null', '7', '"texto"']) {
      env.storage.set('wireboard.boardConfig.v1', basura);
      assert.equal(X.readBoardConfig(), null, basura + ' no es una configuración');
    }
    env.storage.set('wireboard.boardConfig.v1', '[1,2]');
    assert.deepEqual(X.readBoardConfig().join(','), '1,2', 'una lista se cuela: se deja dicho');
  });

  test('lo guardado que no es JSON tampoco rompe la exportación', () => {
    env.storage.set('wireboard.boardConfig.v1', '{esto no es json');
    assert.equal(X.readBoardConfig(), null, 'una entrada rota se lee como vacía');
  });

  test('las posiciones de las fuentes viajan juntas, o no viajan', () => {
    env.storage.delete('wireboard.batteryPositions.v1');
    env.storage.delete('wireboard.sourcePositions.v1');
    assert.equal(X.readViewState(), null, 'sin ninguna de las dos no hay vista');
    /* Con una sola, la vista existe y la otra queda vacía. */
    env.storage.set('wireboard.batteryPositions.v1', JSON.stringify({ BT1: { x: 10, y: 20 } }));
    const v = X.readViewState();
    assert.ok(v, 'con una basta para que haya vista');
    assert.equal(v.battery.BT1.x, 10);
    assert.equal(v.scene, null, 'la que falta queda a null');
    /* Y con las dos. */
    env.storage.set('wireboard.sourcePositions.v1', JSON.stringify({ V1: { x: 1, y: 2 } }));
    const w = X.readViewState();
    assert.equal(w.battery.BT1.x, 10);
    assert.equal(w.scene.V1.y, 2);
  });

  console.log('\n-- el archivo que vuelve a entrar --');

  test('el proyecto lleva los campos viejos en la raíz y los nuevos al lado', () => {
    /* La compatibilidad es el requisito: un archivo exportado hoy tiene
       que poder importarse con el importador de siempre, que busca
       `comps`, `wires` y `uid` en la raíz. */
    const st = conEsquema([comp('resistor', { ref: 'R1' }), comp('led', { ref: 'D1' })]);
    S.state.wires = [{ id: 'w1', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }] }];
    S.state.uid = 3;
    const p = X.projectData();
    assert.equal(p.format, 'wireboard-project');
    assert.equal(p.version, 2);
    assert.equal(p.app, 'breadwire');
    assert.ok(p.exportedAt && !Number.isNaN(Date.parse(p.exportedAt)), 'la fecha es una fecha');
    /* Los tres de siempre, en la raíz. */
    assert.equal(p.comps.length, 2, 'comps en la raíz');
    assert.equal(p.wires.length, 1, 'wires en la raíz');
    assert.equal(p.wires[0].pts.length, 2, 'y el cable conserva sus puntos');
    assert.equal(typeof p.uid, 'number', 'uid en la raíz');
    /* Y los nuevos, que son opcionales al importar. */
    assert.ok('board' in p, 'board viaja');
    assert.ok('view' in p, 'view viaja');
    /* El netlist es un OBJETO (`components` + `nets`), no una lista: es el
       mismo que se dibuja en la pestaña «Redes» y el mismo formato con el
       que se compara contra la placa. */
    assert.ok(p.netlist && typeof p.netlist === 'object', 'el netlist viaja');
    assert.ok(Array.isArray(p.netlist.components), 'con sus componentes');
    assert.equal(p.netlist.components.length, 2, 'los dos del esquema');
    assert.ok(p.netlist.nets && typeof p.netlist.nets === 'object', 'y sus redes por id');
    assert.ok(p.comps.every(c => c.id && c.type), 'cada componente sale con id y tipo');
    void st;
  });

  test('sin placa guardada, el proyecto se exporta igual', () => {
    /* `board: null` es válido: el importador no toca la placa si no hay
       nada que restaurar. */
    conEsquema([]);
    env.storage.delete('wireboard.boardConfig.v1');
    const p = X.projectData();
    assert.equal(p.board, null, 'sin placa, null y no un objeto vacío');
    assert.equal(p.comps.length, 0);
    assert.equal(p.wires.length, 0);
  });

  console.log('\n-- la lista de materiales, agrupada --');

  test('dos resistencias iguales son una fila de «2 ×»', () => {
    /* Las bandas son lo que decide: rojo-rojo-marrón es 220 Ω y no se
       junta con una de otro valor. */
    const bandas = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
    conEsquema([
      comp('resistor', { ref: 'R1', bands: bandas }),
      comp('resistor', { ref: 'R2', bands: bandas })
    ]);
    const g = X.componentGroups();
    assert.equal(g.length, 1, 'una sola fila');
    assert.equal(g[0].qty, 2, 'con dos unidades');
    assert.equal(g[0].refs.join(','), 'R1,R2', 'y sus dos referencias');
    assert.equal(g[0].type, 'resistor');
    assert.ok(g[0].name, 'y un nombre legible');
  });

  test('resistencias de distinto valor NO se agrupan', () => {
    conEsquema([
      comp('resistor', { ref: 'R1', bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } }),
      comp('resistor', { ref: 'R2', bands: { d1: 'marron', d2: 'negro', mult: 'rojo', tol: 'oro' } })
    ]);
    const g = X.componentGroups();
    assert.equal(g.length, 2, 'son dos filas: no son intercambiables');
    assert.ok(g[0].detail !== g[1].detail, 'y se distinguen por el detalle');
  });

  test('las referencias se ordenan como las lee una persona', () => {
    /* R2 antes que R10: el orden de texto pondría R10 primero. */
    const bandas = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
    conEsquema([
      comp('resistor', { ref: 'R10', bands: bandas }),
      comp('resistor', { ref: 'R2', bands: bandas }),
      comp('resistor', { ref: 'R1', bands: bandas })
    ]);
    assert.equal(X.componentGroups()[0].refs.join(','), 'R1,R2,R10');
  });

  test('dos tipos distintos no se agrupan aunque se llamen parecido', () => {
    conEsquema([comp('resistor', { ref: 'R1' }), comp('led', { ref: 'D1' })]);
    const g = X.componentGroups();
    assert.equal(g.length, 2);
    const tipos = g.map(x => x.type).sort().join(',');
    assert.equal(tipos, 'led,resistor');
  });

  test('un componente sin referencia cuenta igual, pero no inventa una', () => {
    conEsquema([comp('led', { ref: 'D1' }), comp('led', {})]);
    const g = X.componentGroups();
    assert.equal(g.length, 1, 'los dos van a la misma fila');
    assert.equal(g[0].qty, 2, 'cuentan los dos');
    assert.equal(g[0].refs.length, 1, 'pero sólo hay una referencia que enseñar');
    assert.equal(g[0].refs[0], 'D1');
  });

  test('sin componentes la lista está vacía, no es null', () => {
    conEsquema([]);
    /* Se compara por contenido: un arreglo de otro reino de `vm` no es
       «reference-equal» con `[]` de este, aunque lo parezca. */
    assert.equal(X.componentGroups().length, 0);
  });

  test('un componente de un tipo que ya no existe no revienta la lista', () => {
    /* Un esquema guardado con un tipo que se retiró tiene que poder
       exportarse: la lista de materiales es lo último que se puede caer. */
    conEsquema([comp('tipo-retirado', { ref: 'X1' }), comp('resistor', { ref: 'R1' })]);
    const g = X.componentGroups();
    assert.ok(g.length >= 1, 'sale al menos la resistencia');
    const raro = g.find(x => x.type === 'tipo-retirado');
    assert.ok(raro, 'y el tipo desconocido también aparece');
    assert.equal(raro.qty, 1, 'con su unidad');
  });

  test('la lista no depende del orden en que se colocaron las piezas', () => {
    /* Dos esquemas con las mismas piezas en distinto orden dan la MISMA
       lista: si no, el PDF saldría distinto cada vez que se exporta. */
    const bandas = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
    const a = comp('resistor', { ref: 'R1', bands: bandas });
    const b = comp('resistor', { ref: 'R2', bands: bandas });
    const c = comp('led', { ref: 'D1' });
    conEsquema([a, b, c]);
    const uno = JSON.stringify(X.componentGroups());
    conEsquema([c, b, a]);
    const otro = JSON.stringify(X.componentGroups());
    assert.equal(uno, otro, 'el orden de colocación no cambia la lista');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
