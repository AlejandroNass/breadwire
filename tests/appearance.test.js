'use strict';

// Run: node tests/appearance.test.js
//
// La apariencia de un subcircuito: el dibujo con el que una hoja se
// representa cuando se coloca como pieza.
//
// Lo que se comprueba, y por qué:
//
//   · que cada trazo se lea (rect, circle, line, poly, text) y que los
//     comentarios y las líneas vacías no cuenten;
//   · que un trazo mal escrito devuelva ERROR con el número de línea en
//     vez de dibujar otra cosa: una apariencia a medias es peor que
//     ninguna, porque el símbolo miente;
//   · que el dibujo se escale al tamaño de la pieza SIN deformarse: el
//     mismo símbolo tiene que valer para una hoja de dos patas y para
//     una de veinte;
//   · que el texto se escape (un `&` en un rótulo no puede romper el SVG);
//   · que la apariencia viaje con la instancia (`addSub`), que es lo que
//     hace que la misma hoja se vea igual en todas partes.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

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

async function run() {
  const { parseArt, artToSvg, artBox, ART_W, ART_H, ART_EJEMPLO } = await import(mod('appearance.js'));
  const art = await import(mod('appearance.js'));
  const { newCircuit, addSub } = await import(mod('circuit.js'));

  /* ---------- la lectura ---------- */
  test('lee los cinco tipos de trazo', () => {
    const { shapes, error } = parseArt([
      'rect 10 10 80 40',
      'circle 50 30 12',
      'line 0 0 100 60',
      'poly 0 0 10 20 30 40',
      'text 50 38 Suma'
    ].join('\n'));
    assert.equal(error, null);
    assert.deepEqual(shapes.map(s => s.k), ['rect', 'circle', 'line', 'poly', 'text']);
    assert.deepEqual(shapes[0], { k: 'rect', x: 10, y: 10, w: 80, h: 40 });
    assert.deepEqual(shapes[1], { k: 'circle', cx: 50, cy: 30, r: 12 });
    assert.deepEqual(shapes[2], { k: 'line', x1: 0, y1: 0, x2: 100, y2: 60 });
    assert.deepEqual(shapes[3].pts, [[0, 0], [10, 20], [30, 40]]);
    assert.equal(shapes[4].text, 'Suma');
  });

  test('el texto del rótulo lleva espacios', () => {
    const { shapes } = parseArt('text 10 20 Carry out');
    assert.equal(shapes[0].text, 'Carry out');
  });

  test('los comentarios y las líneas vacías no cuentan', () => {
    const { shapes, error } = parseArt('# esto es un comentario\n\n   \nrect 0 0 10 10\n');
    assert.equal(error, null);
    assert.equal(shapes.length, 1);
  });

  test('un trazo mal escrito dice en qué línea está', () => {
    const { error } = parseArt('rect 0 0 10 10\nnoexiste 1 2\n');
    assert.ok(error, 'tenía que avisar del trazo que no entiende');
    assert.ok(/línea 2/.test(error), error);
    assert.ok(/noexiste/.test(error), error);
  });

  test('faltan números: se avisa y no se inventa el trazo', () => {
    const { shapes, error } = parseArt('rect 0 0 10');
    assert.equal(shapes.length, 0);
    assert.ok(/faltan números/.test(error), error);
    assert.ok(/línea 1/.test(error), error);
  });

  test('un `poly` con un número impar de coordenadas es un error', () => {
    const { error } = parseArt('poly 0 0 10 10 20');
    assert.ok(/pares/.test(error), error);
  });

  test('el texto vacío no es un error: es «sin dibujo»', () => {
    const { shapes, error } = parseArt('');
    assert.equal(error, null);
    assert.equal(shapes.length, 0);
    assert.equal(parseArt(null).shapes.length, 0);
  });

  test('el ejemplo que ofrece el panel se lee sin errores', () => {
    const { shapes, error } = parseArt(ART_EJEMPLO);
    assert.equal(error, null);
    assert.ok(shapes.length >= 2);
  });

  /* ---------- el dibujo ---------- */
  test('sin trazos no hay SVG', () => {
    assert.equal(artToSvg([], { x: 0, y: 0, w: 100, h: 60 }), '');
    assert.equal(artToSvg(null, { x: 0, y: 0, w: 100, h: 60 }), '');
  });

  test('el dibujo se escala sin deformarse', () => {
    /* Un cuadrado tiene que seguir siendo un cuadrado: el factor es el
       mismo en los dos ejes (el menor de los dos). */
    const { shapes } = parseArt('rect 0 0 50 50');
    const svg = artToSvg(shapes, { x: 0, y: 0, w: 200, h: 60 });
    const m = /width="([\d.]+)" height="([\d.]+)"/.exec(svg);
    assert.ok(m, svg);
    assert.equal(m[1], m[2], 'el cuadrado se ha deformado: ' + svg);
    /* 60/60 = 1 → el cuadrado mide 50. */
    assert.equal(Number(m[1]), 50);
  });

  test('el cuadro de 100 × 60 se centra en la caja', () => {
    /* El sistema de coordenadas es un cuadro fijo de 100 × 60 (lo dice
       el panel), y es ESE cuadro el que se centra: un trazo dibujado en
       la esquina se queda en la esquina, que es lo predecible. En una
       caja de 200 × 60 sobra 100 de ancho → 50 de margen a cada lado. */
    const { shapes } = parseArt('rect 0 0 50 50');
    const svg = artToSvg(shapes, { x: 0, y: 0, w: 200, h: 60 });
    const m = /x="([\d.]+)" y="([\d.]+)"/.exec(svg);
    assert.equal(Number(m[1]), 50);
    assert.equal(Number(m[2]), 0);
  });

  test('la caja del dibujo se mide con los trazos que hay', () => {
    assert.deepEqual(artBox([{ k: 'line', x1: 10, y1: 20, x2: 30, y2: 50 }]),
      { x: 10, y: 20, w: 20, h: 30 });
    assert.deepEqual(artBox([]), { x: 0, y: 0, w: ART_W, h: ART_H });
    const c = artBox([{ k: 'circle', cx: 50, cy: 30, r: 10 }]);
    assert.deepEqual(c, { x: 40, y: 20, w: 20, h: 20 });
  });

  test('un `&` en el rótulo no rompe el SVG', () => {
    const { shapes } = parseArt('text 10 10 A & B < C');
    const svg = artToSvg(shapes, { x: 0, y: 0, w: 100, h: 60 });
    assert.ok(svg.includes('&amp;'), svg);
    assert.ok(svg.includes('&lt;'), svg);
    assert.ok(!/A & B/.test(svg), 'el & ha salido sin escapar: ' + svg);
  });

  test('cada trazo sale con su etiqueta de SVG', () => {
    const { shapes } = parseArt('rect 0 0 10 10\ncircle 5 5 3\nline 0 0 1 1\npoly 0 0 1 1 2 2\ntext 5 5 X');
    const svg = artToSvg(shapes, { x: 0, y: 0, w: 100, h: 60 });
    for (const tag of ['<rect', '<circle', '<line', '<polyline', '<text']) {
      assert.ok(svg.includes(tag), 'falta ' + tag + ' en ' + svg);
    }
    assert.ok(svg.startsWith('<g class="dg-art">'), svg.slice(0, 40));
  });

  /* ---------- los puntos de control ---------- */
  /* En Logisim, «Añadir/Quitar punto de control» mete o saca un vértice
     del trazo que se está dibujando. Aquí el trazo es texto, así que la
     prueba mira el TEXTO que sale: si el vértice está, se ve escrito. */

  test('los puntos de control son los vértices de line y poly', () => {
    const { artControlPoints, artControlShapes } = art;
    const txt = 'rect 0 0 10 10\npoly 0 0 10 20 30 40\ntext 5 5 X';
    assert.equal(artControlShapes(txt).length, 1, 'sólo el poly tiene vértices');
    const pts = artControlPoints(txt);
    assert.equal(pts.length, 3);
    assert.deepEqual(pts.map(p => [p.x, p.y]), [[0, 0], [10, 20], [30, 40]]);
    assert.ok(pts.every(p => p.line === 1));
  });

  test('añadir mete el vértice en medio del segmento elegido', () => {
    const { artAddControl } = art;
    const r = artAddControl('poly 0 0 10 0 10 10', null, 1);
    assert.equal(r.error, null);
    assert.equal(r.text, 'poly 0 0 10 0 10 5 10 10');
    assert.deepEqual([r.line, r.i], [0, 2]);
  });

  test('añadir a una `line` la convierte en `poly` de tres puntos', () => {
    const { artAddControl } = art;
    const r = artAddControl('line 0 0 10 20', null, 0);
    assert.equal(r.error, null);
    assert.equal(r.text, 'poly 0 0 5 10 10 20');
  });

  test('añadir sin decir segmento usa el más largo, que es el que se quiere doblar', () => {
    const { artAddControl } = art;
    const r = artAddControl('poly 0 0 10 0 10 10', null, null);
    assert.equal(r.text, 'poly 0 0 5 0 10 0 10 10', 'el segmento de 10, no el de 10');
    const r2 = artAddControl('poly 0 0 80 0 80 20', null, null);
    assert.equal(r2.text, 'poly 0 0 40 0 80 0 80 20');
  });

  test('añadir respeta las líneas de alrededor y la indentación', () => {
    const { artAddControl } = art;
    const r = artAddControl('# cabecera\n  poly 0 0 10 0\nrect 1 1 2 2', null, 0);
    assert.equal(r.text, '# cabecera\n  poly 0 0 5 0 10 0\nrect 1 1 2 2');
    assert.equal(r.line, 1);
  });

  test('quitar saca el vértice que se le dice', () => {
    const { artRemoveControl } = art;
    const r = artRemoveControl('poly 0 0 10 0 10 10', 0, 1);
    assert.equal(r.error, null);
    assert.equal(r.text, 'poly 0 0 10 10');
  });

  test('quitar de una `line` se dice, no se convierte a escondidas', () => {
    const { artRemoveControl } = art;
    const r = artRemoveControl('line 0 0 10 10', 0, 0);
    assert.ok(/dos puntos fijos/.test(r.error), r.error);
    assert.equal(r.text, 'line 0 0 10 10', 'el texto no se puede tocar si hay error');
  });

  test('no se baja de dos puntos', () => {
    const { artRemoveControl } = art;
    const r = artRemoveControl('poly 0 0 10 10', 0, 0);
    assert.ok(/dos puntos/.test(r.error), r.error);
  });

  test('sin trazos que admitan puntos, se avisa', () => {
    const { artAddControl, artRemoveControl } = art;
    assert.ok(artAddControl('rect 0 0 10 10').error);
    assert.ok(artRemoveControl('').error);
  });

  test('añadir y quitar vuelven exactamente al texto de antes', () => {
    const { artAddControl, artRemoveControl } = art;
    const src = 'poly 0 0 10 0 10 10';
    const add = artAddControl(src, null, 0);
    const back = artRemoveControl(add.text, add.line, add.i);
    assert.equal(back.text, src);
  });

  /* ---------- la apariencia viaja con la instancia ---------- */
  test('la instancia se lleva la apariencia de la hoja', () => {
    const c = newCircuit();
    const def = {
      name: 'SUM',
      inputs: [{ name: 'A', bits: 1 }, { name: 'B', bits: 1 }],
      outputs: [{ name: 'S', bits: 1 }],
      art: 'rect 0 0 100 60',
      circuit: newCircuit()
    };
    const comp = addSub(c, def, 100, 100);
    assert.equal(comp.art, 'rect 0 0 100 60');
    assert.equal(comp.pins.length, 3);
    /* Sin apariencia no se inventa ninguna. */
    const c2 = newCircuit();
    const comp2 = addSub(c2, { ...def, art: undefined }, 0, 0);
    assert.equal(comp2.art, '');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
