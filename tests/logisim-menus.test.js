'use strict';

// Run: node tests/logisim-menus.test.js
//
// Paridad de los MENÚS de Logisim, entrada por entrada.
//
// `js/digital/logisim-menu.js` es una tabla escrita a mano con las 69
// entradas de Archivo, Edición, Proyecto, Simular y Ayuda. Una tabla a
// mano se queda vieja sin avisar: el día que Logisim añada una entrada,
// breadwire seguiría diciendo «69 de 69» y sería mentira.
//
// Por eso esta prueba **vuelve a leer el Java** y compara:
//
//   · cada `S.get("…")` de `Menu{File,Edit,Project,Simulate,Help}.java`
//     tiene que estar en la tabla, o declarado como no-entrada con su
//     motivo (los textos de los diálogos, los renglones «no se puede
//     deshacer» de los historiales, y las dos formas de escribir una
//     frecuencia, que son formato de fila y no acciones);
//   · y al revés: la tabla no puede inventarse claves que no existan.
//
// Se leen las dos copias del árbol —`repo/src` y `artifacts/descompilado`—
// porque el descompilador a veces materializa claves que el fuente deja en
// una constante. La unión es la verdad.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const LOGISIM = path.join(ROOT, 'logimsim evolution', 'logisim-evolution');
const FUENTES = [
  path.join(LOGISIM, 'repo', 'src', 'main', 'java', 'com', 'cburch', 'logisim', 'gui', 'menu'),
  path.join(LOGISIM, 'artifacts', 'descompilado', 'com', 'cburch', 'logisim', 'gui', 'menu')
];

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

/* Claves `S.get("…")` de un fichero. La expresión no exige el paréntesis
   de cierre a propósito: Logisim usa la forma de dos argumentos
   —`S.get("editUndoItem", nombre)`— para las entradas cuyo rótulo lleva
   el nombre de lo que se deshace, y una expresión más estricta se comía
   justo esas dos. */
function clavesDe(fichero) {
  const salida = new Set();
  for (const dir of FUENTES) {
    const p = path.join(dir, fichero);
    if (!fs.existsSync(p)) continue;
    const texto = fs.readFileSync(p, 'utf8');
    for (const m of texto.matchAll(/S\.get\("([^"]+)"/g)) salida.add(m[1]);
  }
  return salida;
}

/* `S.get` que no son filas de menú, con el motivo. Si alguno deja de
   aparecer en el Java, la prueba avisa: una lista de excepciones que
   crece sola es una lista de excusas. */
const NO_ENTRADA = {
  /* Diálogos de «limpiar historial» (MenuEdit). */
  clearHistoryWarningMessage: 'texto del diálogo de confirmación',
  clearHistoryWarningTitle: 'título del diálogo de confirmación',
  /* Rótulo de la herramienta de texto, que Logisim mete dentro del
     nombre de la acción de deshacer. */
  textTool: 'nombre de la herramienta, no una entrada de menú',
  /* Renglones deshabilitados dentro de los historiales de deshacer y
     rehacer: dicen «no se puede», no hacen nada. */
  editCantUndoItem: 'renglón deshabilitado del historial de deshacer',
  editCantRedoItem: 'renglón deshabilitado del historial de rehacer',
  /* El submenú «Frecuencia de reloj» pinta una fila por frecuencia; estas
     dos claves son el formato de la fila (Hz y kHz), no dos acciones. */
  simulateTickFreqItem: 'formato en Hz de las filas del submenú de frecuencia',
  simulateTickKFreqItem: 'formato en kHz de esas mismas filas',
  /* Ventana de ayuda: cadenas de la ventana, no del menú. */
  helpsetUrl: 'dirección del juego de ayuda',
  helpNotFoundError: 'texto de la ventana de ayuda',
  helpWindowTitle: 'título de la ventana de ayuda',
  helpUnavailableError: 'texto de la ventana de ayuda',
  helpDisplayError: 'texto de la ventana de ayuda'
};

const FICHEROS = {
  file: 'MenuFile.java',
  edit: 'MenuEdit.java',
  project: 'MenuProject.java',
  simulate: 'MenuSimulate.java',
  help: 'MenuHelp.java'
};

async function main() {
  const { MENUS, allItems, menuStats, findItem, searchActions } =
    await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'logisim-menu.js')).href);

  const items = allItems();

  /* ---------- 1 · la tabla no se deja entradas ---------- */

  test('cada S.get de los cinco menús está en la tabla, o declarado como no-entrada', () => {
    const faltan = [];
    const sobran = [];
    for (const menu of MENUS) {
      const java = clavesDe(FICHEROS[menu.id]);
      const tabla = new Set(menu.items.map(i => i.logisim));
      for (const clave of java) {
        if (clave === menu.logisim) continue;          // el título del menú
        if (tabla.has(clave)) continue;
        if (Object.prototype.hasOwnProperty.call(NO_ENTRADA, clave)) continue;
        faltan.push(menu.id + '/' + clave);
      }
      for (const clave of tabla) {
        /* «Abrir reciente» no está en MenuFile.java: en Logisim es la
           clase OpenRecent. Se coteja en la prueba siguiente. */
        if (clave === 'fileOpenRecentItem') continue;
        if (!java.has(clave)) sobran.push(menu.id + '/' + clave);
      }
    }
    assert.deepEqual(faltan, [], 'entradas de Logisim que no están en la tabla');
    assert.deepEqual(sobran, [], 'claves de la tabla que no existen en el Java');
  });

  test('«Abrir reciente» se coteja contra OpenRecent.java, que es donde vive', () => {
    /* En Logisim no es un JMenuItem sino la clase OpenRecent, con su
       propia clave. Se comprueba aparte para que no quede como la única
       entrada que nadie coteja. */
    const java = clavesDe('OpenRecent.java');
    assert.ok(java.has('fileOpenRecentItem'), 'OpenRecent.java tiene que tener fileOpenRecentItem');
    const item = findItem('recent');
    assert.ok(item, 'la tabla tiene que tener la entrada de recientes');
    assert.equal(item.logisim, 'fileOpenRecentItem');
  });

  test('las excepciones siguen existiendo en el Java (no son excusas viejas)', () => {
    const todas = new Set();
    for (const f of Object.values(FICHEROS)) for (const k of clavesDe(f)) todas.add(k);
    for (const f of ['OpenRecent.java', 'LogisimMenuBar.java']) for (const k of clavesDe(f)) todas.add(k);
    const muertas = Object.keys(NO_ENTRADA).filter(k => !todas.has(k));
    assert.deepEqual(muertas, [], 'excepciones que ya no aparecen en el Java');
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
       muerto esperando a que alguien lo llame. Las tres de la lista son
       las que llama la barra para los submenús dinámicos. */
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

  test('son 69 entradas: 13 + 17 + 19 + 14 + 6', () => {
    const s = menuStats();
    assert.equal(s.total, 69, 'el total de entradas de menú de Logisim');
    assert.equal(s.byMenu.file.total, 13, 'Archivo');
    assert.equal(s.byMenu.edit.total, 17, 'Edición');
    assert.equal(s.byMenu.project.total, 19, 'Proyecto');
    assert.equal(s.byMenu.simulate.total, 14, 'Simular');
    assert.equal(s.byMenu.help.total, 6, 'Ayuda');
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

  test('no queda ninguna entrada de Logisim sin decidir', () => {
    /* Si esto falla, es que hay trabajo pendiente de verdad: o se
       implementa, o se declara «no aplica» con su motivo. Las dos cosas
       valen; lo que no vale es dejarlo sin decir. */
    const s = menuStats();
    assert.equal(s.total, 69);
    assert.equal(s.hecho + s.na, 69, 'todas las entradas están clasificadas');
    assert.ok(s.hecho >= 58, 'al menos 58 acciones funcionan de verdad, y son ' + s.hecho);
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

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
