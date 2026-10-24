'use strict';

// Run: node tests/rotate.test.js
//
// Giro y espejo de las piezas del esquemático (lo que en Logisim son R,
// Mayús+R y los dos Flip).
//
// Lo que se comprueba, y por qué:
//
//   · que sin giro nada cambie (la identidad, para no romper 879 checks);
//   · que girar 90° cambie ancho por alto y CONSERVE el centro, que es lo
//     que hace que la pieza no se vaya de sitio al pulsar R;
//   · que cuatro giros vuelvan al punto de partida (el grupo de los 90°);
//   · que espejar dos veces en el mismo eje lo deshaga;
//   · que `placePoint` (el modelo) y el `transform` del dibujo usen el
//     MISMO orden de operaciones: espejo y después giro. Si se separan,
//     los cables se despegan de las patas;
//   · que la LÓGICA no dependa del giro: el mismo circuito girado da la
//     misma tabla. Es la prueba que de verdad importa, porque el giro es
//     una propiedad del dibujo, no del circuito.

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

const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

async function run() {
  const C = await import(mod('circuit.js'));
  const { LAB_CHIPS } = await import(mod('lab/catalog.js'));

  const {
    newCircuit, addGate, addLib, addChipComp, addInput, addOutput, addWire,
    pinPoint, pinLocal, compBox, gateSize, compRot, compMirror,
    rotateComp, flipComp, placePoint, evaluate, fromTable, cloneComp,
    compAt, circuitBounds, buildNets
  } = C;

  /* ---------- 1. sin giro, todo igual ---------- */
  test('sin giro, compBox es la caja del dibujo y pinPoint es la de siempre', () => {
    const c = newCircuit();
    const g = addGate(c, 'and', 2, 100, 100);
    const b = compBox(g);
    const s = gateSize(g);
    assert.equal(b.w, s.w);
    assert.equal(b.h, s.h);
    assert.equal(b.x, 100);
    assert.equal(b.y, 100);
    const p = pinPoint(g, 0);
    assert.equal(p.x, 100);
    assert.equal(compRot(g), 0);
    assert.equal(compMirror(g), null);
  });

  /* ---------- 2. el centro se conserva ---------- */
  test('girar 90° conserva el centro de la pieza', () => {
    const c = newCircuit();
    const g = addGate(c, 'and', 2, 100, 100);
    const b0 = compBox(g);
    const cx0 = b0.x + b0.w / 2;
    const cy0 = b0.y + b0.h / 2;
    rotateComp(g, 1);
    const b1 = compBox(g);
    assert.equal(compRot(g), 90);
    assert.ok(near(b1.x + b1.w / 2, cx0, 0.51), 'centro x: ' + (b1.x + b1.w / 2) + ' vs ' + cx0);
    assert.ok(near(b1.y + b1.h / 2, cy0, 0.51), 'centro y: ' + (b1.y + b1.h / 2) + ' vs ' + cy0);
  });

  /* ---------- 3. ancho por alto ---------- */
  test('en 90° y 270° el ancho y el alto se cambian', () => {
    const c = newCircuit();
    const u = addChipComp(c, '7400', 60, 40);
    const s = gateSize(u);
    assert.equal(compBox(u).w, s.w);
    assert.equal(compBox(u).h, s.h);
    rotateComp(u, 1);
    assert.equal(compBox(u).w, s.h);
    assert.equal(compBox(u).h, s.w);
    rotateComp(u, 1);
    assert.equal(compBox(u).w, s.w);
    assert.equal(compBox(u).h, s.h);
    rotateComp(u, 1);
    assert.equal(compBox(u).w, s.h);
    assert.equal(compBox(u).h, s.w);
  });

  /* ---------- 4. cuatro giros vuelven al sitio ---------- */
  test('cuatro giros de 90° devuelven la pata a su punto exacto', () => {
    const c = newCircuit();
    const u = addChipComp(c, '74161', 80, 50);
    const before = [];
    for (let p = 0; p < 16; p++) before.push(pinPoint(u, p));
    for (let k = 0; k < 4; k++) rotateComp(u, 1);
    assert.equal(compRot(u), 0);
    for (let p = 0; p < 16; p++) {
      const now = pinPoint(u, p);
      if (!before[p]) { assert.equal(now, null); continue; }
      assert.ok(near(now.x, before[p].x) && near(now.y, before[p].y),
        'pata ' + p + ': ' + JSON.stringify(now) + ' vs ' + JSON.stringify(before[p]));
    }
  });

  test('girar al revés deshace el giro de 90°', () => {
    const c = newCircuit();
    const g = addGate(c, 'or', 3, 200, 120);
    const p0 = pinPoint(g, 1);
    rotateComp(g, 1);
    rotateComp(g, -1);
    const p1 = pinPoint(g, 1);
    assert.equal(compRot(g), 0);
    assert.ok(near(p0.x, p1.x) && near(p0.y, p1.y));
  });

  /* ---------- 5. el giro es una rotación de verdad ---------- */
  test('90° lleva la entrada de la izquierda al lado de arriba', () => {
    const c = newCircuit();
    const g = addGate(c, 'and', 2, 100, 100);
    const b = compBox(g);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    /* Una entrada está a la izquierda del centro y a la misma altura. */
    const p = pinPoint(g, 0);
    assert.ok(p.x < cx);
    rotateComp(g, 1);
    const q = pinPoint(g, 0);
    /* Al girar en el sentido de las agujas del reloj, «izquierda» pasa a
       «arriba». Lo que se comprueba es la relación con el centro, no un
       número mágico. */
    assert.ok(q.x > cx - 1e-6 || near(q.x, cx), 'tras girar, x=' + q.x + ' centro=' + cx);
    assert.ok(q.y < cy + 1e-6, 'tras girar, y=' + q.y + ' debería subir del centro ' + cy);
  });

  /* ---------- 6. espejo ---------- */
  test('espejar en horizontal cambia de lado sin mover la altura', () => {
    const c = newCircuit();
    const g = addGate(c, 'and', 2, 100, 100);
    const b = compBox(g);
    const cx = b.x + b.w / 2;
    const p = pinPoint(g, 0);
    flipComp(g, 'h');
    const q = pinPoint(g, 0);
    assert.equal(compMirror(g), 'h');
    assert.ok(p.x < cx && q.x > cx, 'la entrada debe cruzar el eje: ' + p.x + ' → ' + q.x);
    assert.ok(near(p.y, q.y), 'la altura no cambia al espejar en horizontal');
  });

  test('espejar dos veces en el mismo eje lo deshace', () => {
    const c = newCircuit();
    const g = addGate(c, 'and', 2, 100, 100);
    const p0 = pinPoint(g, 1);
    flipComp(g, 'h');
    flipComp(g, 'h');
    assert.equal(compMirror(g), null);
    const p1 = pinPoint(g, 1);
    assert.ok(near(p0.x, p1.x) && near(p0.y, p1.y));
  });

  test('espejar en los dos ejes equivale a girar 180°', () => {
    const c = newCircuit();
    const a = addGate(c, 'and', 2, 100, 100);
    const b = addGate(c, 'and', 2, 100, 100);
    flipComp(a, 'h');
    flipComp(a, 'v');
    rotateComp(b, 1);
    rotateComp(b, 1);
    for (let i = 0; i < 3; i++) {
      const pa = pinPoint(a, i);
      const pb = pinPoint(b, i);
      assert.ok(near(pa.x, pb.x) && near(pa.y, pb.y), 'pata ' + i);
    }
  });

  /* ---------- 7. modelo y dibujo, el mismo orden ---------- */
  test('placePoint y el transform del dibujo coinciden (espejo + giro)', () => {
    /* Se replica la cuenta del `transform` de schematic-editor y se
       compara con `placePoint`: si alguien cambia el orden en un sitio,
       esto falla antes de que el usuario vea un cable suelto. */
    const c = newCircuit();
    const g = addGate(c, 'xor', 3, 140, 90);
    for (const rot of [0, 90, 180, 270]) {
      for (const mirror of [null, 'h', 'v']) {
        g.rot = rot;
        g.mirror = mirror;
        const { w, h } = gateSize(g);
        const b = compBox(g);
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        const sx = mirror === 'h' ? -1 : 1;
        const sy = mirror === 'v' ? -1 : 1;
        for (let i = 0; i < 4; i++) {
          const loc = pinLocal(g, i);
          /* Punto local en coordenadas absolutas del dibujo sin girar. */
          const ox = cx - w / 2;
          const oy = cy - h / 2;
          const px = ox + loc.x - cx;
          const py = oy + loc.y - cy;
          const mirX = sx * px;
          const mirY = sy * py;
          const rad = rot * Math.PI / 180;
          const rx = mirX * Math.cos(rad) - mirY * Math.sin(rad);
          const ry = mirX * Math.sin(rad) + mirY * Math.cos(rad);
          const esperado = { x: cx + rx, y: cy + ry };
          const real = placePoint(g, loc);
          assert.ok(near(real.x, esperado.x, 1e-6) && near(real.y, esperado.y, 1e-6),
            'rot=' + rot + ' mirror=' + mirror + ' pata=' + i +
            ' → ' + JSON.stringify(real) + ' vs ' + JSON.stringify(esperado));
        }
      }
    }
  });

  /* ---------- 8. la lógica no cambia ---------- */
  test('el mismo circuito girado da la misma tabla', () => {
    const cells = [];
    for (let i = 0; i < 8; i++) cells.push(i % 3 === 0 ? 1 : (i % 5 === 0 ? 2 : 0));
    const base = fromTable(cells, 3, 1, 'sop');
    const girado = fromTable(cells, 3, 1, 'sop');
    for (const comp of girado.comps) {
      rotateComp(comp, 1);
      flipComp(comp, 'h');
    }
    for (let i = 0; i < 8; i++) {
      const inputs = { A: (i >> 2) & 1, B: (i >> 1) & 1, C: i & 1 };
      const va = evaluate(base, inputs).values;
      const vb = evaluate(girado, inputs).values;
      const ka = [...va.keys()].sort();
      const kb = [...vb.keys()].sort();
      assert.deepEqual(ka, kb, 'las redes no son las mismas');
      for (const k of ka) assert.equal(vb.get(k), va.get(k), 'red ' + k + ' fila ' + i);
    }
  });

  test('las redes de un circuito girado siguen teniendo las mismas uniones', () => {
    const c = newCircuit();
    const a = addInput(c, 'A', 40, 60);
    const g = addGate(c, 'and', 2, 160, 60);
    const y = addOutput(c, 'Y', 320, 60);
    addWire(c, { comp: a.id, pin: 0 }, { comp: g.id, pin: 0 });
    addWire(c, { comp: g.id, pin: 2 }, { comp: y.id, pin: 0 });
    const antes = buildNets(c);
    for (const comp of c.comps) rotateComp(comp, 1);
    const despues = buildNets(c);
    assert.equal(despues.netOf.size, antes.netOf.size);
    assert.equal(despues.errors.length, antes.errors.length);
  });

  /* ---------- 9. copiar se lleva el giro ---------- */
  test('duplicar una pieza copia su giro y su espejo', () => {
    const c = newCircuit();
    const u = addChipComp(c, '7408', 100, 100);
    rotateComp(u, 1);
    flipComp(u, 'v');
    const copia = cloneComp(c, u, { x: 300, y: 300 });
    assert.equal(compRot(copia), 90);
    assert.equal(compMirror(copia), 'v');
  });

  /* ---------- 10. la caja girada manda en el ratón ---------- */
  test('compAt acierta en las cuatro esquinas de la caja girada', () => {
    const c = newCircuit();
    const u = addChipComp(c, '7400', 100, 100);
    rotateComp(u, 1);
    const b = compBox(u);
    const esquinas = [
      [b.x + 3, b.y + 3], [b.x + b.w - 3, b.y + 3],
      [b.x + 3, b.y + b.h - 3], [b.x + b.w - 3, b.y + b.h - 3]
    ];
    for (const [px, py] of esquinas) {
      assert.equal(compAt(c, px, py), u, 'esquina ' + px + ',' + py);
    }
    assert.equal(compAt(c, b.x + b.w + 40, b.y + b.h + 40), null);
    assert.equal(compAt(c, b.x - 40, b.y - 40), null);
  });

  test('circuitBounds cambia ancho por alto con la pieza girada', () => {
    const c = newCircuit();
    const u = addChipComp(c, '7400', 100, 100);
    const b0 = circuitBounds(c);
    rotateComp(u, 1);
    const b1 = circuitBounds(c);
    assert.equal(Math.round(b1.w), Math.round(b0.h));
    assert.equal(Math.round(b1.h), Math.round(b0.w));
  });

  /* ---------- 11. todas las piezas giran sin perder patas ---------- */
  test('girar no pierde ninguna pata en las 119 piezas del catálogo', () => {
    const ids = Object.keys(LAB_CHIPS);
    let revisadas = 0;
    for (const id of ids) {
      const c = newCircuit();
      const u = addChipComp(c, id, 200, 200);
      const antes = [];
      for (let p = 0; p < u.pins || p < 24; p++) {
        const q = pinPoint(u, p);
        if (!q) break;
        antes.push(q);
      }
      rotateComp(u, 1);
      const n = antes.length;
      const vistos = new Set();
      for (let p = 0; p < n; p++) {
        const q = pinPoint(u, p);
        assert.ok(q, id + ': la pata ' + p + ' desapareció al girar');
        assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y), id + ': pata ' + p + ' no numérica');
        const k = q.x + ',' + q.y;
        assert.ok(!vistos.has(k), id + ': dos patas en el mismo punto tras girar (' + k + ')');
        vistos.add(k);
      }
      revisadas++;
    }
    assert.equal(revisadas, Object.keys(LAB_CHIPS).length);
    assert.equal(revisadas, 119, 'el catálogo cambió de tamaño: revisa que la pieza nueva también gire');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
