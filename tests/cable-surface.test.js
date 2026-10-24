'use strict';

// Run: node tests/cable-surface.test.js
// Comprueba la geometría de los cables de la vista 3D: un cable se apoya
// en la placa y sólo se levanta en el tramo donde le estorba otro (o el
// cuerpo de un componente). El módulo no depende de three.js ni del DOM,
// así que se puede probar aquí sin navegador.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const MODULE = pathToFileURL(path.resolve(__dirname, '..', 'js', 'protoboard', 'cable-surface.js')).href;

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
  const cs = await import(MODULE);
  const R = 0.36;
  const BASE = 4.5 + R;                 /* cara superior + radio del tubo */
  const HOLE = 4.5 - 0.8;               /* la punta entra en el hueco */
  const opts = { baseY: BASE, fromY: HOLE, toY: HOLE, radius: R };

  const flat = pts => Math.max(...pts.map(p => p.y)) - BASE;
  const okPts = pts => pts.every(p => isFinite(p.x) && isFinite(p.y) && isFinite(p.z));

  /* ---------- 1 · un cable solo se tumba en la placa ---------- */
  test('un cable solo se tumba en la placa', () => {
    const route = [{ x: 0, z: 0, cell: 'a' }, { x: 10, z: 0, cell: 'b' }, { x: 20, z: 0, cell: 'c' }];
    const pts = cs.surfacePath(route, opts);
    assert.ok(okPts(pts), 'la ruta plana no produce NaN');
    assert.equal(Math.round(flat(pts) * 1000) / 1000, 0, 'sin obstáculos el cable no se levanta');
    const mid = pts.filter(p => p.x > 4 && p.x < 16);
    assert.ok(mid.every(p => Math.abs(p.y - BASE) < 1e-6), 'el tramo central va pegado a la placa');
    assert.ok(Math.abs(pts[0].y - HOLE) < 1e-6 && Math.abs(pts[pts.length - 1].y - HOLE) < 1e-6,
      'las dos puntas bajan al hueco');
  });

  /* ---------- 2 · cruce: salta el de índice mayor, y sólo ahí ---------- */
  test('en un cruce salta el de índice mayor, y sólo ahí', () => {
    const A = [{ x: 0, z: 0, cell: 'a' }, { x: 10, z: 0, cell: 'b' }, { x: 20, z: 0, cell: 'c' }];
    const B = [{ x: 10, z: -5, cell: 'p' }, { x: 10, z: 0, cell: 'b' }, { x: 10, z: 5, cell: 'q' }];
    const hops = cs.hopPoints([A, B]);
    assert.equal(hops[0].length, 0, 'el primero pasa por debajo, sin saltar');
    assert.equal(hops[1].length, 1, 'el segundo salta una vez');
    const pts = cs.surfacePath(B, { ...opts, hops: hops[1] });
    assert.ok(Math.abs(flat(pts) - (2 * R + 0.45)) < 0.02, 'el salto levanta un diámetro y el margen');
    const far = pts.filter(p => Math.abs(p.z) > 3);
    assert.ok(far.every(p => p.y - BASE < 0.1), 'en cuanto pasa el cruce vuelve a apoyarse');
  });

  /* ---------- 3 · dos cables por el mismo tramo: se abren de lado ---------- */
  test('dos cables por el mismo tramo se abren de lado', () => {
    const C = [{ x: 0, z: 0, cell: 'a' }, { x: 10, z: 0, cell: 'b' }, { x: 20, z: 0, cell: 'c' }];
    const D = [{ x: 0, z: 0, cell: 'a' }, { x: 10, z: 0, cell: 'b' }, { x: 20, z: 0, cell: 'c' }];
    const sp = cs.spreadRoutes([C, D]);
    const sep = Math.abs(sp[0][1].z - sp[1][1].z);
    assert.ok(sep >= 2 * R, `los cables que van juntos se separan (${sep.toFixed(2)} mm)`);
    assert.equal(sp[0][0].z, 0, 'la punta no se mueve: el cable tiene que entrar en su hueco');
    assert.equal(sp[1][2].z, 0, 'la otra punta tampoco');
    const hops = cs.hopPoints(sp);
    assert.equal(hops[0].length + hops[1].length, 0, 'si van en paralelo no hace falta saltar');
    /* en el sentido contrario también se abren al mismo lado */
    const E = [{ x: 0, z: 0, cell: 'a' }, { x: 10, z: 0, cell: 'b' }, { x: 20, z: 0, cell: 'c' }];
    const F = [{ x: 20, z: 0, cell: 'c' }, { x: 10, z: 0, cell: 'b' }, { x: 0, z: 0, cell: 'a' }];
    const sp2 = cs.spreadRoutes([E, F]);
    assert.ok(Math.abs(sp2[0][1].z - sp2[1][1].z) >= 2 * R,
      'yendo en sentidos opuestos también se separan, no se cruzan');
  });

  /* ---------- 4 · el cuerpo de un componente: por encima ---------- */
  test('el cuerpo de un componente se salva por encima', () => {
    const route = [{ x: 0, z: 0 }, { x: 20, z: 0 }];
    const box = { x0: 8, x1: 12, z0: -2, z1: 2, h: 3.2 };
    assert.equal(cs.routeHitsBox(route, box), true, 'detecta que el cable pisa el cuerpo');
    assert.equal(cs.routeHitsBox([{ x: 0, z: 40 }, { x: 20, z: 40 }], box), false, 'y que no, cuando no');
    const pts = cs.surfacePath(route, { ...opts, hops: [box] });
    assert.ok(Math.abs(flat(pts) - 3.2) < 1e-6, 'sube justo lo que mide el cuerpo');
    assert.ok(pts.filter(p => p.x > 14).every(p => p.y - BASE < 1e-6), 'y vuelve a tumbarse después');
  });

  /* ---------- 5 · dos saltos en el mismo sitio no se apilan igual ---------- */
  test('dos saltos en el mismo sitio no se apilan a la misma altura', () => {
    const A = [{ x: 0, z: 0, cell: 'a' }, { x: 10, z: 0, cell: 'b' }, { x: 20, z: 0, cell: 'c' }];
    const B = [{ x: 10, z: -5, cell: 'p' }, { x: 10, z: 0, cell: 'b' }, { x: 10, z: 5, cell: 'q' }];
    const C = [{ x: 10, z: -5, cell: 'p' }, { x: 10, z: 0, cell: 'b' }, { x: 10, z: 5, cell: 'q' }];
    const hops = cs.hopPoints([A, B, C]);
    const lv = [hops[1], hops[2]].map(h => h.length ? h[0].level : 0).sort((a, b) => a - b);
    assert.ok(lv[0] !== lv[1], `los dos que saltan en el mismo hueco no van a la misma altura (${lv})`);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
