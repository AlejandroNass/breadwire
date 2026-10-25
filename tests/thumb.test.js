'use strict';

// Run: node tests/thumb.test.js
//
// La miniatura de un proyecto (plan 01 · L-12).
//
// La miniatura no es una captura: es un dibujo de las formas del
// proyecto hecho con `canvas`. La parte que se puede probar sin navegador
// es `thumbShapes()`, que traduce el proyecto a rectángulos y líneas ya
// normalizados al lienzo. Lo que se comprueba aquí, y por qué:
//
//   · un proyecto vacío NO deja un lienzo en blanco (se pinta una placa:
//     una tarjeta vacía en la rejilla parece un fallo de carga);
//   · todo lo dibujado cae DENTRO del lienzo — si se sale, la tarjeta
//     recorta el dibujo y el proyecto parece otro;
//   · el dibujo se centra y se escala al hueco: un proyecto muy ancho y
//     uno muy alto ocupan lo mismo;
//   · el analógico y el digital se leen igual, cada uno de sus claves.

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

const W = 480;
const H = 300;

/* Todas las coordenadas de un `rect` y una `line`, para comprobar que no
   se sale del lienzo. */
function bounds(shapes) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const take = (x, y) => {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  };
  for (const s of shapes) {
    if (s.t === 'rect') { take(s.x, s.y); take(s.x + s.w, s.y + s.h); }
    else if (s.t === 'line') { take(s.x1, s.y1); take(s.x2, s.y2); }
  }
  return { minX, minY, maxX, maxY };
}

function inside(shapes, w = W, h = H) {
  const b = bounds(shapes);
  const eps = 0.01;
  return b.minX >= -eps && b.minY >= -eps && b.maxX <= w + eps && b.maxY <= h + eps;
}

(async () => {
  const { thumbShapes, THUMB_W, THUMB_H } = await import(mod('auth/thumb.js'));

  test('el lienzo por defecto es 480 × 300', () => {
    assert.equal(THUMB_W, 480);
    assert.equal(THUMB_H, 300);
  });

  test('un proyecto vacío pinta una placa, no un lienzo en blanco', () => {
    const shapes = thumbShapes({ kind: 'analog', analog: {} });
    assert.ok(shapes.length >= 2, 'esperaba al menos dos formas');
    assert.ok(shapes.every(s => s.t === 'rect'));
    assert.ok(inside(shapes));
  });

  test('sin proyecto tampoco revienta', () => {
    for (const p of [null, undefined, {}, { kind: 'digital' }]) {
      const shapes = thumbShapes(p);
      assert.ok(Array.isArray(shapes) && shapes.length > 0);
      assert.ok(inside(shapes), 'se sale del lienzo con ' + JSON.stringify(p));
    }
  });

  test('el analógico se lee de sus cables y sus piezas', () => {
    const project = {
      kind: 'analog',
      analog: {
        editor: {
          comps: [
            { x: 10, y: 10, type: 'resistor' },
            { x: 40, y: 10, type: 'dip' },
            { x: 70, y: 40, type: 'led' }
          ],
          wires: [
            { pts: [{ x: 10, y: 10 }, { x: 40, y: 10 }, { x: 40, y: 40 }] },
            { pts: [{ x: 70, y: 40 }, { x: 40, y: 40 }] }
          ]
        }
      }
    };
    const shapes = thumbShapes(project);
    const rects = shapes.filter(s => s.t === 'rect');
    const lines = shapes.filter(s => s.t === 'line');
    assert.equal(rects.length, 3, 'una forma por pieza');
    /* El primer cable son dos segmentos: 2 + 1. */
    assert.equal(lines.length, 3, 'un segmento por tramo de cable');
    assert.ok(rects.some(r => r.fill === 'chip'), 'el DIP tiene que ir como chip');
    assert.ok(inside(shapes));
  });

  test('el digital se lee del laboratorio y del esquema', () => {
    const project = {
      kind: 'digital',
      digital: {
        lab: {
          comps: [{ kind: 'chip', col: 4, band: 2 }, { kind: 'led', col: 9, band: 5 }],
          wires: [{ a: { x: 4, y: 2 }, b: { x: 9, y: 5 } }]
        },
        circuit: {
          comps: [{ x: 2, y: 7 }],
          wires: [{ a: { x: 2, y: 7 }, b: { x: 6, y: 7 } }]
        }
      }
    };
    const shapes = thumbShapes(project);
    assert.equal(shapes.filter(s => s.t === 'line').length, 2, 'un segmento por cable');
    assert.ok(shapes.filter(s => s.t === 'rect').length >= 3);
    assert.ok(inside(shapes));
  });

  test('un proyecto muy ancho y uno muy alto ocupan el mismo hueco', () => {
    const wide = {
      kind: 'analog',
      analog: { editor: { comps: [{ x: 0, y: 0, type: 'r' }, { x: 400, y: 4, type: 'r' }], wires: [] } }
    };
    const tall = {
      kind: 'analog',
      analog: { editor: { comps: [{ x: 0, y: 0, type: 'r' }, { x: 4, y: 400, type: 'r' }], wires: [] } }
    };
    const a = bounds(thumbShapes(wide));
    const b = bounds(thumbShapes(tall));
    /* Los dos caben y los dos se salen del centro: el ancho ocupa el
       ancho, el alto ocupa el alto. */
    assert.ok(a.maxX - a.minX > W * 0.6, 'el ancho no se estira');
    assert.ok(b.maxY - b.minY > H * 0.6, 'el alto no se estira');
    assert.ok(a.maxY - a.minY < H * 0.6, 'el ancho se estira en vertical');
    assert.ok(b.maxX - b.minX < W * 0.6, 'el alto se estira en horizontal');
  });

  test('el dibujo va centrado en el lienzo', () => {
    const project = {
      kind: 'analog',
      analog: { editor: { comps: [{ x: 0, y: 0, type: 'r' }, { x: 100, y: 100, type: 'r' }], wires: [] } }
    };
    const b = bounds(thumbShapes(project));
    const leftGap = b.minX;
    const rightGap = W - b.maxX;
    const topGap = b.minY;
    const bottomGap = H - b.maxY;
    assert.ok(Math.abs(leftGap - rightGap) < 1.5, 'no está centrado en horizontal: ' + leftGap + ' / ' + rightGap);
    assert.ok(Math.abs(topGap - bottomGap) < 1.5, 'no está centrado en vertical: ' + topGap + ' / ' + bottomGap);
  });

  test('las coordenadas rotas no rompen el dibujo', () => {
    const project = {
      kind: 'analog',
      analog: {
        editor: {
          comps: [{ x: NaN, y: 0, type: 'r' }, null, { x: 10, y: 10, type: 'r' }],
          wires: [{ pts: [{ x: 0, y: 0 }, { x: Infinity, y: 3 }] }, { pts: [] }, null]
        }
      }
    };
    const shapes = thumbShapes(project);
    assert.ok(inside(shapes), 'una coordenada no finita saca el dibujo del lienzo');
    assert.ok(shapes.every(s => s.t === 'rect' || s.t === 'line'));
  });

  test('cambiar el tamaño del lienzo reescala, no recorta', () => {
    const project = {
      kind: 'analog',
      analog: { editor: { comps: [{ x: 0, y: 0, type: 'r' }, { x: 60, y: 30, type: 'r' }], wires: [] } }
    };
    for (const [w, h] of [[240, 150], [960, 600], [120, 90]]) {
      const shapes = thumbShapes(project, w, h);
      assert.ok(inside(shapes, w, h), 'se sale con ' + w + '×' + h);
    }
  });

  test('la miniatura no depende del tema ni del idioma', () => {
    /* Los colores van por papel (`board`, `chip`, `part`), no por tema:
       si algún día se colara un color de tema, la rejilla parpadearía al
       cambiar de tema. */
    const project = {
      kind: 'analog',
      analog: { editor: { comps: [{ x: 0, y: 0, type: 'r' }, { x: 20, y: 20, type: 'dip' }], wires: [] } }
    };
    const shapes = thumbShapes(project);
    const fills = new Set(shapes.filter(s => s.t === 'rect').map(s => s.fill));
    for (const f of fills) assert.ok(['board', 'chip', 'part'].includes(f), 'color inesperado: ' + f);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
