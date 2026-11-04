'use strict';

// Run: node tests/analog-convert.test.js
//
// Plan 07 · E-03: un solo idioma para el circuito analógico.
// `js/analog/convert.js` traduce el circuito del Simulador al netlist del
// Traductor y vuelta. La prueba de fuego no es mirar el JSON: es SIMULAR.
// Cada ejemplo del Simulador va a netlist, vuelve, y las tensiones y
// corrientes de cada pieza tienen que salir iguales que en el original.
// Y un netlist del Traductor (el LED con bandas de colores) tiene que
// poder simularse con su resistencia de verdad.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = rel => pathToFileURL(path.join(ROOT, rel)).href;

/* El traductor de verdad, para las bandas (`WIREBOARD_RES`) y para
   comprobar que el netlist que sale lo entiende y lo monta. */
global.window = global;
new vm.Script(
  fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'),
  { filename: path.join(ROOT, 'translator.js') }
).runInThisContext();

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); } catch (e) {
    failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message));
  }
}

const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

async function run() {
  const C = await import(mod('js/analog/convert.js'));
  const S = await import(mod('js/sim/solver.js'));
  const M = await import(mod('js/sim/model.js'));
  const { EXAMPLES } = await import(mod('js/sim/examples.js'));
  const RES = global.WIREBOARD_RES;
  const { makeBoard } = await import(mod('js/protoboard/board.js'));

  /* Medidas por referencia: { R1: {v, i}, … } */
  function measure(circuit) {
    const r = S.simulate(circuit);
    assert.ok(r.ok, 'no simula: ' + r.error);
    const out = {};
    for (const c of circuit.comps) {
      if (c.type === 'ground') continue;
      const e = r.el.get(c.id);
      if (e) out[c.ref] = { v: e.v, i: e.i };
    }
    return out;
  }

  for (const ex of EXAMPLES) {
    await test(`ida y vuelta: «${ex.name}» simula igual`, () => {
      const orig = ex.build();
      const { netlist, skipped } = C.simToNetlist(orig, { res: RES });
      /* El polímetro es un instrumento: no viaja al Traductor y se avisa.
         En modo voltímetro no carga el circuito, así que lo demás tiene
         que medir lo mismo sin él. */
      assert.ok(skipped.every(s => s.reason === 'instrument'), 'sólo se quedan fuera los instrumentos: ' + JSON.stringify(skipped));
      const fuera = new Set(skipped.map(s => s.ref));
      const { circuit: back, skipped: s2 } = C.netlistToSim(netlist, { res: RES });
      assert.deepEqual(s2, []);
      const a = measure(orig);
      for (const ref of fuera) delete a[ref];
      const b = measure(back);
      assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), 'las mismas piezas');
      for (const ref of Object.keys(a)) {
        assert.ok(near(a[ref].v, b[ref].v), `${ref}: V ${a[ref].v} ≠ ${b[ref].v}`);
        assert.ok(near(a[ref].i, b[ref].i), `${ref}: I ${a[ref].i} ≠ ${b[ref].i}`);
      }
    });
  }

  await test('el netlist que sale tiene el formato del Traductor', () => {
    const led = EXAMPLES.find(e => e.id === 'led').build();
    const { netlist } = C.simToNetlist(led, { res: RES });
    const tipos = netlist.components.map(c => c.type).sort();
    assert.deepEqual(tipos, ['led', 'resistor', 'vsource']);
    for (const c of netlist.components) {
      for (const [pata, red] of Object.entries(c.pins)) {
        assert.ok(red, `${c.ref}.${pata} sin red`);
        assert.ok(netlist.nets[red].includes(c.ref + '.' + pata), `${c.ref}.${pata} no está en ${red}`);
      }
    }
    assert.ok(netlist.nets.GND, 'la tierra es la red «GND»');
    const r1 = netlist.components.find(c => c.type === 'resistor');
    assert.equal(r1.value, 1000);
    assert.ok(r1.bands, 'la resistencia lleva sus bandas para el Traductor');
    assert.equal(RES.valueOf(r1.bands), 1000, 'y las bandas dicen 1 kΩ');
    const d1 = netlist.components.find(c => c.type === 'led');
    assert.equal(d1.color, 'red');
  });

  await test('el Traductor monta el netlist que sale del Simulador', () => {
    const led = EXAMPLES.find(e => e.id === 'led').build();
    const { netlist } = C.simToNetlist(led, { res: RES });
    const tr = global.translateCircuit(netlist, makeBoard({ cols: 30, rails: true }), {});
    assert.ok(tr && Array.isArray(tr.placements), 'devuelve un montaje');
    const puestos = new Set(tr.placements.map(p => p.ref));
    for (const c of netlist.components) assert.ok(puestos.has(c.ref), c.ref + ' no se colocó');
    const v = global.verifyTranslation(netlist, tr);
    assert.deepEqual(v.errors, [], 'verify sin errores');
  });

  await test('un netlist del Traductor (pila, R con bandas y LED) se simula con su resistencia', () => {
    const netlist = {
      components: [
        { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
        { ref: 'R1', type: 'resistor', pins: { 1: 'N1', 2: 'N2' }, bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
        { ref: 'D1', type: 'led', pins: { A: 'N2', K: 'N3' } }
      ],
      nets: { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'D1.A'], N3: ['D1.K', 'BT1.-'] }
    };
    const { circuit, skipped } = C.netlistToSim(netlist, { res: RES });
    assert.deepEqual(skipped, []);
    const r1 = circuit.comps.find(c => c.ref === 'R1');
    assert.equal(r1.value, 220, 'rojo-rojo-marrón = 220 Ω');
    assert.ok(circuit.comps.some(c => c.type === 'ground'), 'pone la tierra en el − de la pila');
    const r = S.simulate(circuit);
    assert.ok(r.ok, r.error);
    assert.ok(!r.warnings.includes('floating'), 'nada queda suelto');
    const i = r.el.get(r1.id).i;
    /* 9 V, LED rojo ≈ 1,8–2 V: (9 − Vf)/220 ≈ 32 mA. */
    assert.ok(i > 0.025 && i < 0.04, 'corriente de la R: ' + i);
  });

  await test('lo que el Simulador no sabe resolver se dice, no se inventa', () => {
    const netlist = {
      components: [
        { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
        { ref: 'Q1', type: 'npn', pins: { B: 'N1', C: 'N1', E: 'N2' } },
        { ref: 'U1', type: 'lm358', pins: {} }
      ],
      nets: { N1: ['BT1.+', 'Q1.B', 'Q1.C'], N2: ['BT1.-', 'Q1.E'] }
    };
    const { circuit, skipped } = C.netlistToSim(netlist);
    assert.deepEqual(skipped.map(s => s.ref), ['Q1', 'U1']);
    assert.ok(skipped.every(s => s.reason === 'unsupported'));
    assert.equal(circuit.comps.filter(c => c.type !== 'ground').length, 1);
  });

  await test('el polímetro no viaja al Traductor y se avisa', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 5 });
    const g = M.addComp(c, 'ground', 0, 0);
    const m = M.addComp(c, 'meter', 0, 0);
    M.addWire(c, { comp: v.id, pin: 0 }, { comp: m.id, pin: 0 });
    M.addWire(c, { comp: v.id, pin: 1 }, { comp: m.id, pin: 1 });
    M.addWire(c, { comp: v.id, pin: 1 }, { comp: g.id, pin: 0 });
    const { netlist, skipped } = C.simToNetlist(c);
    assert.deepEqual(skipped, [{ ref: m.ref, type: 'meter', reason: 'instrument' }]);
    assert.equal(netlist.components.length, 1);
  });

  await test('el pulsador del Traductor es un interruptor entre sus dos pares', () => {
    const { circuit } = C.netlistToSim({
      components: [
        { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
        { ref: 'S1', type: 'pushbutton', pins: { '1a': 'N1', '1b': null, '2a': null, '2b': 'N2' } },
        { ref: 'R1', type: 'resistor', value: '1k', pins: { 1: 'N2', 2: 'N3' } }
      ],
      nets: { N1: ['BT1.+', 'S1.1a'], N2: ['S1.2b', 'R1.1'], N3: ['R1.2', 'BT1.-'] }
    });
    const s1 = circuit.comps.find(c => c.ref === 'S1');
    assert.equal(s1.type, 'switch');
    const r = S.simulate(circuit);
    assert.ok(r.ok, r.error);
    const r1 = circuit.comps.find(c => c.ref === 'R1');
    assert.ok(near(r.el.get(r1.id).i, 9 / 1000, 1e-3), 'con el pulsador cerrado pasan 9 mA');
  });

  await test('parseValue entiende cómo se escriben los valores', () => {
    assert.equal(C.parseValue('4,7k'), 4700);
    assert.equal(C.parseValue('330 Ω'), 330);
    assert.equal(C.parseValue('1M'), 1e6);
    assert.ok(near(C.parseValue('100n'), 1e-7));
    assert.ok(near(C.parseValue('2.2uF'), 2.2e-6));
    assert.ok(near(C.parseValue('10mH'), 0.01));
    assert.equal(C.parseValue(470), 470);
    assert.equal(C.parseValue('hola'), null);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
