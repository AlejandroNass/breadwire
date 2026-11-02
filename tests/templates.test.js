'use strict';

// Run: node tests/templates.test.js
// Las plantillas de proyecto (plan 03 · R6). No basta con que los ficheros
// existan: cada tabla de verdad tiene que implementar LA FUNCIÓN que su
// tarjeta promete, o la plantilla enseña un circuito que no es el suyo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const EJ = path.join(ROOT, 'ejemplos');
const MODEL = pathToFileURL(path.join(ROOT, 'js', 'project-model.js')).href;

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

const read = f => JSON.parse(fs.readFileSync(path.join(EJ, f), 'utf8'));
/* Valor de la tabla en la fila `i` (orden binario, primera variable la más
   significativa) para la salida `o`. */
const cell = (t, i, o = 0) => t.cells[i][o];
const bits = (n, nVars) => Array.from({ length: nVars }, (_, k) => (n >> (nVars - 1 - k)) & 1);

async function run() {
  const P = await import(MODEL);
  const index = read('index.json');

  test('el índice tiene forma y versión', () => {
    assert.equal(index.v, 1);
    assert.ok(Array.isArray(index.items) && index.items.length >= 4, 'al menos cuatro plantillas');
  });

  test('cada entrada del índice apunta a un fichero que existe', () => {
    for (const it of index.items) {
      assert.ok(it.file && it.title, 'file y title son obligatorios');
      assert.ok(fs.existsSync(path.join(EJ, it.file)), 'falta ' + it.file);
      assert.ok(['beginner', 'intermediate', 'advanced'].includes(it.level), 'nivel raro en ' + it.file);
      assert.ok(Number(it.minutes) > 0, 'minutos en ' + it.file);
      assert.ok(it.kind === 'digital' || it.kind === 'analog', 'kind en ' + it.file);
    }
  });

  test('cada plantilla declara su fuente, o dice que no la tiene', () => {
    /* §1.5: nada se afirma sin fuente, y lo que no la tiene se marca. Aquí
       se exige la declaración, no una cita inventada: `verificado` tiene que
       apoyarse en una fila de `docs/FUENTES.md` (se comprueba que exista la
       pieza o el documento), y `sin verificar` tiene que explicar por qué. */
    const fuentes = fs.readFileSync(path.join(ROOT, 'docs', 'FUENTES.md'), 'utf8');
    for (const it of index.items) {
      const s = it.source;
      assert.ok(s && typeof s === 'object', 'sin `source` en ' + it.file);
      assert.ok(['verificado', 'sin verificar'].includes(s.estado), 'estado raro en ' + it.file + ': ' + s.estado);
      if (s.estado === 'verificado') {
        assert.ok(s.ref && fuentes.includes(s.ref), 'la fuente de ' + it.file + ' no está en docs/FUENTES.md: ' + s.ref);
      } else {
        assert.ok(typeof s.motivo === 'string' && s.motivo.length >= 20, 'el motivo de ' + it.file + ' no explica nada');
      }
    }
  });

  test('cada fichero es un proyecto que breadwire sabe abrir', () => {
    for (const it of index.items) {
      const p = P.migrateProject(read(it.file));
      assert.ok(P.isProject(p), it.file + ' no pasa isProject()');
      assert.equal(p.kind, it.kind, 'el kind del fichero y el del índice no coinciden: ' + it.file);
      assert.equal(typeof it.title, 'object', 'el título del índice va en tres idiomas: ' + it.file);
      assert.ok(it.title.es && it.title.en && it.title.ja, 'faltan idiomas en ' + it.file);
      assert.equal(p.title, it.title.es, 'el título del fichero y el español del índice no coinciden: ' + it.file);
    }
  });

  /* Las plantillas analógicas NO están: el circuito del Simulador
     (`js/sim/model.js`) y el del editor de esquemas (`js/editor/components.js`)
     son dos modelos distintos, y una plantilla hecha con el primero revienta
     el segundo al leer `.pins` de una pieza que no existe allí. Hacerlas pide
     un generador que corra DENTRO de `index.html`, no en node. Lo destapó
     `tools/t-templates.cjs`. */
  test('no hay plantillas analógicas a medias', () => {
    assert.equal(index.items.filter(it => it.kind === 'analog').length, 0,
      'una plantilla analógica hecha con el modelo del Simulador rompe el editor');
  });

  test('cada tabla digital tiene las filas y columnas que dice su cabecera', () => {
    for (const it of index.items.filter(x => x.kind === 'digital')) {
      const t = read(it.file).digital.table;
      assert.equal(t.v, 1, 'la tabla lleva v:1');
      assert.equal(t.cells.length, 2 ** t.nVars, 'filas de ' + it.file);
      for (const row of t.cells) assert.equal(row.length, t.nOuts, 'columnas de ' + it.file);
      /* 2..9 variables y 1..7 salidas: los topes de la app. */
      assert.ok(t.nVars >= 2 && t.nVars <= 9, 'nVars de ' + it.file);
      assert.ok(t.nOuts >= 1 && t.nOuts <= 7, 'nOuts de ' + it.file);
    }
  });

  /* V6.03 · la ficha. Una tarjeta que sólo dice el título y el nivel no
     explica qué se aprende ni qué pieza manda en el montaje. Se exige en las
     DOS listas (los proyectos de `index.json` y los ejemplos de entorno de
     `entornos.json`), y la pieza clave se comprueba contra los catálogos: un
     `74xx` tiene que existir en el laboratorio digital, y un nombre de pieza
     tiene que ser el que usa la paleta. */
  test('cada plantilla tiene ficha: qué se aprende y qué pieza es la clave', () => {
    const entornos = read('entornos.json');
    const lab = fs.readFileSync(path.join(ROOT, 'js', 'digital', 'lab', 'catalog.js'), 'utf8');
    const paletas = ['js/sim/model.js', 'js/circuitos/app.js', 'js/digital/app.js']
      .map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
    const todas = [...index.items, ...entornos.items];
    assert.ok(todas.length >= 40, 'fichas: ' + todas.length);
    for (const it of todas) {
      const nombre = it.file || it.href;
      assert.ok(it.learn && typeof it.learn === 'object', 'sin `learn` en ' + nombre);
      for (const lang of ['es', 'en', 'ja']) {
        assert.ok(typeof it.learn[lang] === 'string' && it.learn[lang].trim().length >= 8,
          'la ficha de ' + nombre + ' no dice qué se aprende en ' + lang);
      }
      assert.ok(typeof it.key === 'string' && it.key.trim(), 'sin pieza clave en ' + nombre);
      if (/^74/.test(it.key)) {
        assert.ok(lab.includes("'" + it.key + "'"), 'la pieza ' + it.key + ' de ' + nombre + ' no está en el catálogo');
      } else {
        assert.ok(paletas.includes(it.key), 'la pieza «' + it.key + '» de ' + nombre + ' no la nombra ninguna paleta');
      }
    }
  });

  /* ---------- que cada tabla haga lo que promete ---------- */
  test('and-2: la salida es A AND B', () => {
    const t = read('and-2.breadwire.json').digital.table;
    assert.equal(t.nVars, 2);
    for (let i = 0; i < 4; i++) {
      const [a, b] = bits(i, 2);
      assert.equal(cell(t, i), a && b ? 1 : 0, 'fila ' + i);
    }
  });

  test('semisumador: S es A XOR B y Cout es A AND B', () => {
    const t = read('semisumador.breadwire.json').digital.table;
    assert.equal(t.nOuts, 2);
    for (let i = 0; i < 4; i++) {
      const [a, b] = bits(i, 2);
      assert.equal(cell(t, i, 0), a !== b ? 1 : 0, 'suma en la fila ' + i);
      assert.equal(cell(t, i, 1), a && b ? 1 : 0, 'acarreo en la fila ' + i);
    }
  });

  test('mayoria-3: vale 1 con dos o más entradas altas', () => {
    const t = read('mayoria-3.breadwire.json').digital.table;
    assert.equal(t.nVars, 3);
    for (let i = 0; i < 8; i++) {
      const ones = bits(i, 3).reduce((s, v) => s + v, 0);
      assert.equal(cell(t, i), ones >= 2 ? 1 : 0, 'fila ' + i);
    }
  });

  test('bcd-7seg: los dígitos 0–9 encienden los segmentos que toca', () => {
    const t = read('bcd-7seg.breadwire.json').digital.table;
    assert.equal(t.nVars, 4);
    assert.equal(t.nOuts, 7);
    /* Segmentos a…g, tal como los dibuja el visualizador de la app. */
    const SEG = {
      0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg',
      5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'
    };
    for (let d = 0; d <= 9; d++) {
      const on = SEG[d];
      for (let s = 0; s < 7; s++) {
        const esperado = on.includes('abcdefg'[s]) ? 1 : 0;
        assert.equal(cell(t, d, s), esperado,
          'dígito ' + d + ', segmento ' + 'abcdefg'[s]);
      }
    }
  });

  test('bcd-7seg: de 10 a 15 queda apagado', () => {
    const t = read('bcd-7seg.breadwire.json').digital.table;
    for (let i = 10; i < 16; i++) {
      for (let s = 0; s < 7; s++) {
        assert.equal(cell(t, i, s), 0, 'fila ' + i + ', segmento ' + 'abcdefg'[s]);
      }
    }
  });

  /* Las ocho que entraron con V6.02: la tabla tiene que implementar la
     función que la tarjeta promete, calculada aquí desde su definición —no
     copiada de la tabla, que sería comprobar el fichero contra sí mismo—. */
  const funciones = [
    ['or-2.breadwire.json', 2, 1, (a, b) => [a | b]],
    ['nand-2.breadwire.json', 2, 1, (a, b) => [1 - (a & b)]],
    ['nor-2.breadwire.json', 2, 1, (a, b) => [(a | b) ? 0 : 1]],
    ['xor-2.breadwire.json', 2, 1, (a, b) => [a ^ b]],
    ['xnor-2.breadwire.json', 2, 1, (a, b) => [(a ^ b) ? 0 : 1]],
    ['mux-2-1.breadwire.json', 3, 1, (s, a, b) => [s ? b : a]],
    ['sumador-completo.breadwire.json', 3, 2, (a, b, c) => { const s = a + b + c; return [s & 1, s >> 1]; }],
    ['decodificador-2-4.breadwire.json', 2, 4, (a, b) => [0, 1, 2, 3].map(k => (k === a * 2 + b ? 1 : 0))]
  ];
  for (const [file, nv, no, fn] of funciones) {
    test(file + ': su tabla implementa la función que promete', () => {
      const t = read(file).digital.table;
      assert.equal(t.nVars, nv, 'variables de ' + file);
      assert.equal(t.nOuts, no, 'salidas de ' + file);
      assert.equal(t.cells.length, 1 << nv, 'filas de ' + file);
      t.cells.forEach((row, i) => {
        const args = bits(i, nv);
        assert.deepEqual(row.slice(0, no), fn(...args),
          file + ', fila ' + args.join('') + ': ' + row.join('') + ' en vez de ' + fn(...args).join(''));
      });
    });
  }

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
