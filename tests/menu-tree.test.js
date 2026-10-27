'use strict';

// Run: node tests/menu-tree.test.js
//
// Consistencia de los MENÚS, entrada por entrada.
//
// `js/digital/menu-tree.js` es una tabla escrita a mano con las 58
// entradas de Archivo, Edición, Proyecto, Simular y Ayuda. Una tabla a
// mano se queda vieja sin avisar, así que esta prueba la vigila por los
// dos lados:
//
//   · contra una lista **fijada aquí** de ids, menú por menú, para que
//     ninguna entrada desaparezca ni se cuele sin que se vea en el diff;
//   · contra la propia tabla: estados, motivos, atajos, ids y el
//     despachador de `app.js`, que es donde las acciones existen de
//     verdad.
//
// La lista de ids es la foto de lo que hay: si una entrada se quita a
// propósito, se quita también de aquí, y queda escrito en el diff.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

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
    console.log('        ' + (e && e.message));
  }
}

/* Los ids que tiene que haber, en su orden. Sirve para que una entrada
   borrada por descuido no pase como «la tabla sigue cuadrando». */
const IDS_FIJADOS = {
  file: ['new', 'open', 'recent', 'save', 'saveAs', 'exportProject',
    'exportImage', 'print', 'prefs'],
  edit: ['undo', 'undoHistory', 'redo', 'redoHistory', 'clearHistory', 'cut', 'copy',
    'paste', 'delete', 'duplicate', 'selectAll', 'raise', 'lower', 'raiseTop',
    'lowerBottom', 'addControl', 'remControl'],
  project: ['addCircuit', 'loadLibrary', 'loadBuiltin',
    'unload', 'moveUp', 'moveDown', 'setAsMain',
    'removeCircuit', 'revertAppearance', 'layout', 'appearance', 'toggleAppearance',
    'analyze', 'stats', 'options'],
  simulate: ['run', 'step', 'reset', 'genVhdl', 'upState', 'downState',
    'tickHalf', 'tickFull', 'tickEnable', 'tickFreq', 'log', 'test'],
  help: ['search', 'tutorial', 'guide', 'library', 'about']
};

async function main() {
  const { MENUS, allItems, menuStats, findItem, searchActions } =
    await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'menu-tree.js')).href);

  const items = allItems();

  /* ---------- 1 · la tabla es la que se acordó ---------- */

  test('cada menú tiene exactamente sus entradas, en su orden', () => {
    for (const menu of MENUS) {
      const fijados = IDS_FIJADOS[menu.id];
      assert.ok(fijados, 'menú sin lista fijada: ' + menu.id);
      assert.deepEqual(menu.items.map(i => i.id), fijados, menu.id + ': entradas');
    }
  });

  test('no sobra ni falta ningún menú', () => {
    assert.deepEqual(MENUS.map(m => m.id), Object.keys(IDS_FIJADOS), 'menús de la barra');
  });

  test('cada entrada lleva rótulo, que es la clave del diccionario', () => {
    /* El rótulo es la cadena en español y a la vez la clave de
       `js/i18n.js`: si falta, el menú enseña la clave en crudo. */
    const mudas = items.filter(i => !i.label || !String(i.label).trim()).map(i => i.id);
    assert.deepEqual(mudas, [], 'entradas sin rótulo');
  });

  /* ---------- 2 · cada entrada dice en qué estado está ---------- */

  test('todas las entradas son «hecho» o «no aplica», sin zonas grises', () => {
    const mal = items.filter(i => i.st !== 'hecho' && i.st !== 'na').map(i => i.id + ':' + i.st);
    assert.deepEqual(mal, [], 'estados que no son hecho/na');
  });

  test('lo que no aplica dice POR QUÉ, y con más de una palabra', () => {
    const mudos = items.filter(i => i.st === 'na' && (!i.why || i.why.trim().split(/\s+/).length < 5))
      .map(i => i.id);
    assert.deepEqual(mudos, [], 'entradas «na» sin motivo escrito');
  });

  test('lo que está hecho tiene acción o submenú, nunca los dos vacíos', () => {
    const vacios = items.filter(i => i.st === 'hecho' && !i.act && !i.dyn).map(i => i.id);
    assert.deepEqual(vacios, [], 'entradas «hecho» que no hacen nada');
    /* Y al revés: una entrada «na» no puede llevar acción, o el menú
       ofrecería pulsar algo que dice que no se puede. */
    const contradictorias = items.filter(i => i.st === 'na' && (i.act || i.dyn)).map(i => i.id);
    assert.deepEqual(contradictorias, [], 'entradas «na» con acción');
  });

  test('los ids son únicos y las acciones tienen forma de acción', () => {
    const vistos = new Set();
    const repetidos = [];
    const raras = [];
    for (const i of items) {
      if (vistos.has(i.id)) repetidos.push(i.id);
      vistos.add(i.id);
      if (i.act && !/^[a-zA-Z][a-zA-Z0-9]*$/.test(i.act)) raras.push(i.id + ':' + i.act);
    }
    assert.deepEqual(repetidos, [], 'ids repetidos');
    assert.deepEqual(raras, [], 'nombres de acción raros');
  });

  test('los atajos no se pisan entre sí', () => {
    const usados = new Map();
    const choques = [];
    for (const i of items) {
      if (!i.key) continue;
      const k = i.key.toLowerCase();
      if (usados.has(k)) choques.push(k + ' (' + usados.get(k) + ' y ' + i.id + ')');
      else usados.set(k, i.id);
    }
    assert.deepEqual(choques, [], 'atajos repetidos');
  });

  /* ---------- 3 · las cuentas ---------- */

  test('cada acción «hecho» está cableada en el despachador de app.js', () => {
    /* Una entrada puede decir «hecho» y no tener nada detrás: el menú la
       enseña, se pulsa, y contesta «esa acción todavía no hace nada». Eso
       es peor que declararla pendiente, porque miente. El despachador es
       `runMenuAction`; sus `case` son las acciones que existen. */
    const src = fs.readFileSync(path.join(ROOT, 'js', 'digital', 'app.js'), 'utf8');
    const desde = src.indexOf('function runMenuAction');
    const hasta = src.indexOf('function askSaveName');
    assert.ok(desde > 0 && hasta > desde, 'no se encuentra el despachador en app.js');
    const cableadas = new Set();
    for (const m of src.slice(desde, hasta).matchAll(/case '([a-zA-Z]+)'/g)) cableadas.add(m[1]);

    const rotas = items
      .filter(i => i.st === 'hecho' && i.act && !i.dyn && !cableadas.has(i.act))
      .map(i => i.id + '→' + i.act);
    assert.deepEqual(rotas, [], 'entradas que dicen «hecho» y no llegan a ninguna parte');

    /* Y al revés: una acción cableada que ningún menú usa es código
       muerto esperando a que alguien lo llame. Las de la lista son las
       que llama la barra para los submenús dinámicos. */
    const DYN = new Set(['openRecent', 'undoTo', 'redoTo', 'loadLib', 'tickFreq']);
    const usadas = new Set(items.filter(i => i.act).map(i => i.act));
    const huerfanas = [...cableadas].filter(a => !usadas.has(a) && !DYN.has(a));
    assert.deepEqual(huerfanas, [], 'acciones cableadas que ningún menú usa');
  });

  test('los submenús dinámicos son los que la barra sabe pintar', () => {
    const src = fs.readFileSync(path.join(ROOT, 'js', 'digital', 'menubar.js'), 'utf8');
    const DYN = ['recent', 'undoHistory', 'redoHistory', 'loadLib', 'tickFreq'];
    const faltan = DYN.filter(d => !src.includes("'" + d + "'"));
    assert.deepEqual(faltan, [], 'submenús que la tabla usa y la barra no conoce');
    const declarados = [...new Set(items.filter(i => i.dyn).map(i => i.dyn))];
    assert.deepEqual(declarados.filter(d => !DYN.includes(d)), [], 'submenús de la tabla fuera de la lista');
  });

  test('son 58 entradas: 9 + 17 + 15 + 12 + 5', () => {
    const s = menuStats();
    assert.equal(s.total, 58, 'el total de entradas de menú');
    assert.equal(s.byMenu.file.total, 9, 'Archivo');
    assert.equal(s.byMenu.edit.total, 17, 'Edición');
    assert.equal(s.byMenu.project.total, 15, 'Proyecto');
    assert.equal(s.byMenu.simulate.total, 12, 'Simular');
    assert.equal(s.byMenu.help.total, 5, 'Ayuda');
    assert.equal(s.hecho + s.na, s.total, 'hecho + no aplica suma el total');
  });

  test('la cuenta por menú cuadra con la de sus filas', () => {
    const s = menuStats();
    for (const menu of MENUS) {
      const hecho = menu.items.filter(i => i.st === 'hecho').length;
      const na = menu.items.filter(i => i.st === 'na').length;
      assert.equal(s.byMenu[menu.id].hecho, hecho, menu.id + ': hechos');
      assert.equal(s.byMenu[menu.id].na, na, menu.id + ': no aplica');
    }
  });

  test('no queda ninguna entrada sin decidir', () => {
    /* Si esto falla, es que hay trabajo pendiente de verdad: o se
       implementa, o se declara «no aplica» con su motivo. Las dos cosas
       valen; lo que no vale es dejarlo sin decir. */
    const s = menuStats();
    assert.equal(s.total, 58);
    assert.equal(s.hecho + s.na, 58, 'todas las entradas están clasificadas');
    assert.equal(s.hecho, 58, 'las 58 acciones funcionan de verdad, y son ' + s.hecho);
  });

  /* ---------- 4 · el buscador, que es la entrada de Ayuda ---------- */

  test('el buscador encuentra por nombre, por id y por atajo', () => {
    assert.ok(searchActions('deshacer').some(i => i.id === 'undo'), 'por nombre');
    assert.ok(searchActions('undo').some(i => i.id === 'undo'), 'por id');
    assert.ok(searchActions('ctrl+z').some(i => i.id === 'undo'), 'por atajo');
    assert.ok(searchActions('ctrl+z').some(i => i.id === 'undo'), 'y sin distinguir mayúsculas');
  });

  test('el buscador pone delante lo que se puede pulsar', () => {
    /* «Guardar» y «Guardar como» existen; lo que no aplica va al final
       aunque encaje mejor, porque buscando se busca algo que hacer. */
    const r = searchActions('a');
    const primerNa = r.findIndex(i => i.st === 'na');
    const ultimoHecho = r.map(i => i.st).lastIndexOf('hecho');
    if (primerNa !== -1 && ultimoHecho !== -1) {
      assert.ok(primerNa > ultimoHecho, 'las «no aplica» tienen que ir detrás');
    }
  });

  test('sin texto, el buscador devuelve sólo lo que se puede hacer', () => {
    const r = searchActions('');
    assert.ok(r.length > 0);
    assert.deepEqual(r.filter(i => i.st === 'na'), [], 'sin texto no se ofrecen las que no aplican');
  });

  test('findItem encuentra por id, y devuelve nada si no está', () => {
    assert.ok(findItem('undo'), 'undo tiene que existir');
    assert.equal(findItem('noExisteEsto'), null, 'un id inventado no puede resolver');
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
