'use strict';

// Run: node tests/sim-wires.test.js
//
// Los cables del esquemático del Simulador:
//   · trazado (js/sim/route.js): ningún cable atraviesa una pieza ni va
//     encima de un cable de OTRA red, en los ocho ejemplos. Y se comprueba
//     que con el trazado viejo («Z» o recto sin mirar) sí pasaba: si no,
//     la prueba no demostraría nada.
//   · corriente por cable (js/sim/flow.js, plan 08 · C-10): cada cable de
//     una rama en serie lleva la corriente de su pieza, el cable de tierra
//     lleva cero, y en cada pata se cumple la ley de nudos.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = rel => pathToFileURL(path.join(ROOT, rel)).href;

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); } catch (e) {
    failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message));
  }
}

async function run() {
  const R = await import(mod('js/sim/route.js'));
  const F = await import(mod('js/sim/flow.js'));
  const S = await import(mod('js/sim/solver.js'));
  const Sym = await import(mod('js/sim/symbols.js'));
  const { EXAMPLES } = await import(mod('js/sim/examples.js'));

  /* El trazado de antes, para medir que el fallo existía. */
  function oldRoutes(circuit) {
    const byId = new Map(circuit.comps.map(c => [c.id, c]));
    const m = new Map();
    for (const w of circuit.wires) {
      const a = Sym.pinWorld(byId.get(w.a.comp), w.a.pin);
      const b = Sym.pinWorld(byId.get(w.b.comp), w.b.pin);
      if (Math.abs(a.x - b.x) < 1.5 || Math.abs(a.y - b.y) < 1.5) m.set(w.id, [a, b]);
      else { const mx = (a.x + b.x) / 2; m.set(w.id, [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b]); }
    }
    return m;
  }

  await test('el trazado viejo sí atravesaba piezas en el ejemplo del LED', () => {
    const c = EXAMPLES.find(e => e.id === 'led').build();
    const old = R.routeIssues(c, oldRoutes(c));
    assert.ok(old.throughParts + old.sharedLines > 0, JSON.stringify(old));
  });

  for (const ex of EXAMPLES) {
    await test(`trazado: «${ex.name}» sin cables por dentro de piezas ni encima de otra red`, () => {
      const c = ex.build();
      const routes = R.routeWires(c);
      assert.equal(routes.size, c.wires.length, 'un trazado por cable');
      for (const [id, p] of routes) {
        for (let i = 1; i < p.length; i++) {
          assert.ok(p[i].x === p[i - 1].x || p[i].y === p[i - 1].y, id + ': tramo en diagonal');
        }
      }
      const issues = R.routeIssues(c, routes);
      assert.deepEqual(issues, { throughParts: 0, sharedLines: 0 });
    });
  }

  await test('trazado: cada cable empieza y acaba en su pata', () => {
    const c = EXAMPLES.find(e => e.id === 'parallel').build();
    const byId = new Map(c.comps.map(x => [x.id, x]));
    const routes = R.routeWires(c);
    for (const w of c.wires) {
      const r = routes.get(w.id);
      const a = Sym.pinWorld(byId.get(w.a.comp), w.a.pin);
      const b = Sym.pinWorld(byId.get(w.b.comp), w.b.pin);
      assert.ok(Math.abs(r[0].x - a.x) < 1 && Math.abs(r[0].y - a.y) < 1, w.id + ' no sale de su pata');
      const z = r[r.length - 1];
      assert.ok(Math.abs(z.x - b.x) < 1 && Math.abs(z.y - b.y) < 1, w.id + ' no llega a su pata');
    }
  });

  await test('corriente: en el LED cada cable de la malla lleva la corriente del LED', () => {
    const c = EXAMPLES.find(e => e.id === 'led').build();
    const r = S.simulate(c);
    const I = F.wireCurrents(c, r);
    const led = c.comps.find(x => x.type === 'led');
    const iLed = r.el.get(led.id).i;
    assert.ok(iLed > 0.005, 'el LED conduce');
    const byId = new Map(c.comps.map(x => [x.id, x]));
    for (const w of c.wires) {
      const tipos = [byId.get(w.a.comp).type, byId.get(w.b.comp).type];
      const amps = I.get(w.id);
      if (tipos.includes('ground')) {
        assert.ok(Math.abs(amps || 0) < 1e-9, 'el cable de tierra no lleva corriente: ' + amps);
      } else {
        assert.ok(Math.abs(Math.abs(amps) - iLed) < 1e-9, `${w.id}: ${amps} ≠ ${iLed}`);
      }
    }
  });

  await test('corriente: sale del + de la pila hacia la resistencia', () => {
    const c = EXAMPLES.find(e => e.id === 'led').build();
    const r = S.simulate(c);
    const I = F.wireCurrents(c, r);
    const v = c.comps.find(x => x.type === 'vsource');
    const res = c.comps.find(x => x.type === 'resistor');
    const w = c.wires.find(x => x.a.comp === v.id && x.a.pin === 0 && x.b.comp === res.id);
    assert.ok(w, 'existe el cable + → R');
    assert.ok(I.get(w.id) > 0, 'de a (el +) hacia b (la R): ' + I.get(w.id));
  });

  for (const ex of EXAMPLES) {
    await test(`corriente: «${ex.name}» cumple la ley de nudos en cada pata`, () => {
      const c = ex.build();
      const r = S.simulate(c);
      if (!r.ok) return;
      const I = F.wireCurrents(c, r);
      /* En cada pata: lo que entra por los cables = lo que se lleva su pieza. */
      for (const comp of c.comps) {
        if (comp.type === 'ground' || comp.type === 'switch') continue;
        const el = r.el.get(comp.id);
        if (!el) continue;
        [0, 1].forEach(p => {
          let into = 0, known = true;
          for (const w of c.wires) {
            const atA = w.a.comp === comp.id && w.a.pin === p;
            const atB = w.b.comp === comp.id && w.b.pin === p;
            if (!atA && !atB) continue;
            if (!I.has(w.id)) { known = false; break; }
            into += atB ? I.get(w.id) : -I.get(w.id);
          }
          if (!known) return;
          const takes = p === 0 ? el.i : -el.i;
          assert.ok(Math.abs(into - takes) < 1e-9, `${comp.ref}.${p}: entra ${into}, se lleva ${takes}`);
        });
      }
    });
  }

  await test('corriente: la velocidad de la animación crece con la corriente', () => {
    assert.equal(F.flowDuration(0), 0, 'sin corriente, quieto');
    assert.equal(F.flowDuration(1e-7), 0, 'por debajo de 1 µA, quieto');
    const lenta = F.flowDuration(1e-5), rapida = F.flowDuration(0.02);
    assert.ok(lenta > rapida && rapida > 0, `${lenta} > ${rapida} > 0`);
    assert.equal(F.flowDuration(-0.02), rapida, 'el sentido no cambia la velocidad');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
