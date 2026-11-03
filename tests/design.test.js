'use strict';

// Run: node tests/design.test.js
//
// Revisión del diseño, lista de materiales, exportar y proyecto guiado
// (plan 03 · R1, R2, R4, S2). Cada regla del ERC tiene un caso que la
// dispara y otro, casi igual, que no: así una regla demasiado floja o
// demasiado nerviosa se nota aquí y no en la pantalla del usuario.

const assert = require('node:assert/strict');
const fs = require('node:fs');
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

/* Netlist a partir de las patas: { ref, type, pins: { pata: red } }. */
function net(comps) {
  const nets = {};
  for (const c of comps) {
    for (const [p, n] of Object.entries(c.pins)) if (n) (nets[n] = nets[n] || []).push(c.ref + '.' + p);
  }
  return { components: comps, nets };
}
const codes = list => list.map(i => i.code);
const has = (list, code, ref) => list.some(i => i.code === code && (!ref || i.refs.includes(ref)));

/* El circuito básico: pila, resistencia y LED. Sin avisos. */
const GOOD = () => [
  { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
  { ref: 'R1', type: 'resistor', pins: { 1: 'VCC', 2: 'N1' }, bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
  { ref: 'D1', type: 'led', pins: { A: 'N1', K: 'GND' }, color: 'rojo' }
];

async function run() {
  const E = await import(mod('js/design/erc.js'));
  const B = await import(mod('js/design/bom.js'));
  const X = await import(mod('js/design/export.js'));
  const G = await import(mod('js/design/guide.js'));

  /* ---------- ERC analógico ---------- */
  await test('el circuito básico con resistencia no da ningún aviso', () => {
    assert.deepEqual(codes(E.checkAnalog(net(GOOD()))), []);
  });

  await test('LED_NO_R: LED directo a la pila es error; con resistencia, no', () => {
    const bad = net([
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'D1', type: 'led', pins: { A: 'VCC', K: 'GND' } }
    ]);
    const r = E.checkAnalog(bad);
    assert.ok(has(r, 'LED_NO_R', 'D1'));
    assert.equal(r.find(i => i.code === 'LED_NO_R').level, 'error');
    assert.ok(r.find(i => i.code === 'LED_NO_R').fix, 'trae arreglo');
    assert.ok(!has(E.checkAnalog(net(GOOD())), 'LED_NO_R'));
  });

  await test('LED_NO_R ve el camino a través de un interruptor y de otro LED', () => {
    const r = E.checkAnalog(net([
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'INT1', type: 'switch', pins: { 1: 'VCC', 2: 'S' } },
      { ref: 'D1', type: 'led', pins: { A: 'S', K: 'M' } },
      { ref: 'D2', type: 'led', pins: { A: 'M', K: 'GND' } }
    ]));
    assert.ok(has(r, 'LED_NO_R', 'D1') && has(r, 'LED_NO_R', 'D2'));
  });

  await test('LED_NO_R: una pata del Arduino sin resistencia es aviso', () => {
    const r = E.checkAnalog(net([
      { ref: 'A1', type: 'mcu', pins: { D13: 'P13', GND: 'GND' } },
      { ref: 'D1', type: 'led', pins: { A: 'P13', K: 'GND' } }
    ]));
    const i = r.find(x => x.code === 'LED_NO_R');
    assert.ok(i && i.level === 'warning', JSON.stringify(r));
  });

  await test('LED_REVERSE: el ánodo hacia el − avisa; derecho, no', () => {
    const r = E.checkAnalog(net([
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'VCC', 2: 'N1' } },
      { ref: 'D1', type: 'led', pins: { A: 'GND', K: 'N1' } }
    ]));
    assert.ok(has(r, 'LED_REVERSE', 'D1'));
    assert.ok(!has(E.checkAnalog(net(GOOD())), 'LED_REVERSE'));
  });

  await test('SHORT: + y − de la pila juntos', () => {
    const r = E.checkAnalog(net([
      { ref: 'BT1', type: 'battery', pins: { '+': 'X', '-': 'X' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'X', 2: 'X' } }
    ]));
    assert.ok(has(r, 'SHORT', 'BT1'));
    assert.ok(!has(E.checkAnalog(net(GOOD())), 'SHORT'));
  });

  await test('SHORT: el 5V del Arduino cableado a GND', () => {
    const r = E.checkAnalog(net([{ ref: 'A1', type: 'mcu', pins: { '5V': 'G', GND: 'G' } }]));
    assert.ok(has(r, 'SHORT', 'A1'));
  });

  await test('CAP_POLARITY: electrolítico al revés es error; derecho, no', () => {
    const base = [{ ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } }];
    const bad = E.checkAnalog(net([...base, { ref: 'C1', type: 'capacitor_el', pins: { '+': 'GND', '-': 'VCC' } }]));
    const good = E.checkAnalog(net([...base, { ref: 'C1', type: 'capacitor_el', pins: { '+': 'VCC', '-': 'GND' } }]));
    assert.ok(has(bad, 'CAP_POLARITY', 'C1'));
    assert.ok(!has(good, 'CAP_POLARITY'));
  });

  await test('IC_NO_POWER: LM358 sin VCC; alimentado, no', () => {
    const pins = v => ({ OUT1: 'O', 'IN1-': 'O', 'IN1+': 'S', GND: 'GND', 'IN2+': 'GND', 'IN2-': 'O2', OUT2: 'O2', VCC: v });
    const base = [
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'VCC', 2: 'S' } },
      { ref: 'R2', type: 'resistor', pins: { 1: 'S', 2: 'GND' } },
      { ref: 'R3', type: 'resistor', pins: { 1: 'O', 2: 'X' } },
      { ref: 'R4', type: 'resistor', pins: { 1: 'X', 2: 'GND' } }
    ];
    const bad = E.checkAnalog(net([...base, { ref: 'U1', type: 'lm358', pins: pins('X') }]));
    const good = E.checkAnalog(net([...base, { ref: 'U1', type: 'lm358', pins: pins('VCC') }]));
    assert.ok(has(bad, 'IC_NO_POWER', 'U1'));
    assert.ok(!has(good, 'IC_NO_POWER'), JSON.stringify(good));
  });

  await test('REG_NO_CAPS: 7805 sin condensadores avisa; con los dos, no', () => {
    const base = [
      { ref: 'BT1', type: 'battery', pins: { '+': 'VIN', '-': 'GND' } },
      { ref: 'U1', type: 'regulator', pins: { IN: 'VIN', GND: 'GND', OUT: 'V5' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'V5', 2: 'L' } },
      { ref: 'D1', type: 'led', pins: { A: 'L', K: 'GND' } }
    ];
    const bad = E.checkAnalog(net(base));
    assert.ok(has(bad, 'REG_NO_CAPS', 'U1'));
    assert.match(bad.find(i => i.code === 'REG_NO_CAPS').vars.pins, /IN y OUT/);
    const good = E.checkAnalog(net([...base,
      { ref: 'C1', type: 'capacitor', pins: { 1: 'VIN', 2: 'GND' } },
      { ref: 'C2', type: 'capacitor', pins: { 1: 'V5', 2: 'GND' } }]));
    assert.ok(!has(good, 'REG_NO_CAPS'));
    /* Solo falta el de entrada y la entrada es la pila: nota, no aviso
       (es el caso del medidor de desfase de ejemplo). */
    const onlyIn = E.checkAnalog(net([...base, { ref: 'C2', type: 'capacitor', pins: { 1: 'V5', 2: 'GND' } }]));
    const i = onlyIn.find(x => x.code === 'REG_NO_CAPS');
    assert.ok(i && i.level === 'info', JSON.stringify(onlyIn));
  });

  await test('IC_NO_POWER entiende que la salida del 7805 alimenta', () => {
    const r = E.checkAnalog(net([
      { ref: 'BT1', type: 'battery', pins: { '+': 'VIN', '-': 'GND' } },
      { ref: 'U1', type: 'regulator', pins: { IN: 'VIN', GND: 'GND', OUT: 'V5' } },
      { ref: 'U2', type: 'lm311', pins: { GND: 'GND', 'IN+': 'A', 'IN-': 'B', 'VCC-': 'GND', OUT: 'O', 'VCC+': 'V5' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'V5', 2: 'A' } }, { ref: 'R2', type: 'resistor', pins: { 1: 'A', 2: 'GND' } },
      { ref: 'R3', type: 'resistor', pins: { 1: 'V5', 2: 'B' } }, { ref: 'R4', type: 'resistor', pins: { 1: 'B', 2: 'GND' } },
      { ref: 'R5', type: 'resistor', pins: { 1: 'V5', 2: 'O' } }
    ]));
    assert.ok(!has(r, 'IC_NO_POWER'), JSON.stringify(r.filter(i => i.code === 'IC_NO_POWER')));
  });

  await test('BJT_BASE_NO_R: base directa a la pila avisa; con resistencia, no', () => {
    const base = [
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'VCC', 2: 'C' } }
    ];
    const bad = E.checkAnalog(net([...base, { ref: 'Q1', type: 'npn', pins: { B: 'VCC', C: 'C', E: 'GND' } }]));
    const good = E.checkAnalog(net([...base,
      { ref: 'R2', type: 'resistor', pins: { 1: 'VCC', 2: 'B' } },
      { ref: 'Q1', type: 'npn', pins: { B: 'B', C: 'C', E: 'GND' } }]));
    assert.ok(has(bad, 'BJT_BASE_NO_R', 'Q1'));
    assert.ok(!has(good, 'BJT_BASE_NO_R'));
  });

  await test('FLOATING_PIN: una pata suelta avisa, y agrupa las de la misma pieza', () => {
    const r = E.checkAnalog(net([...GOOD(), { ref: 'R2', type: 'resistor', pins: { 1: 'VCC', 2: null } }]));
    assert.ok(has(r, 'FLOATING_PIN', 'R2'));
    assert.equal(r.find(i => i.code === 'FLOATING_PIN').vars.pins, '2');
    const two = E.checkAnalog(net([...GOOD(), { ref: 'R2', type: 'resistor', pins: { 1: null, 2: null } }]));
    assert.equal(two.filter(i => i.code === 'FLOATING_PIN').length, 1);
    assert.equal(two.find(i => i.code === 'FLOATING_PIN').vars.pins, '1, 2');
  });

  await test('FLOATING_PIN no se queja de las patas libres del Arduino ni del pulsador bien usado', () => {
    const r = E.checkAnalog(net([
      { ref: 'A1', type: 'mcu', pins: { D2: 'IN', '5V': 'V5', GND: 'GND', D3: null, A0: null } },
      { ref: 'SW1', type: 'pushbutton', pins: { '1a': 'V5', '1b': null, '2a': 'IN', '2b': null } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'IN', 2: 'GND' } }
    ]));
    assert.ok(!has(r, 'FLOATING_PIN'), JSON.stringify(r));
  });

  await test('OPAMP_HALF: la segunda mitad del LM358 al aire es una nota', () => {
    const r = E.checkAnalog(net([
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'VCC', 2: 'S' } },
      { ref: 'U1', type: 'lm358', pins: { OUT1: 'O', 'IN1-': 'O', 'IN1+': 'S', GND: 'GND', 'IN2+': null, 'IN2-': null, OUT2: null, VCC: 'VCC' } },
      { ref: 'R2', type: 'resistor', pins: { 1: 'O', 2: 'GND' } }
    ]));
    const i = r.find(x => x.code === 'OPAMP_HALF');
    assert.ok(i && i.level === 'info');
  });

  await test('NO_SOURCE y el orden: errores, luego avisos, luego notas', () => {
    const r = E.checkAnalog(net([
      { ref: 'R1', type: 'resistor', pins: { 1: 'A', 2: null } },
      { ref: 'D1', type: 'led', pins: { A: 'A', K: 'B' } }
    ]));
    assert.ok(has(r, 'NO_SOURCE'));
    const rank = { error: 0, warning: 1, info: 2 };
    for (let k = 1; k < r.length; k++) assert.ok(rank[r[k - 1].level] <= rank[r[k].level]);
    assert.deepEqual(E.countIssues(r), { error: 0, warning: r.filter(i => i.level === 'warning').length, info: 1 });
  });

  /* ---------- I_OVER y P_OVER: con lo que ha medido el solver (PLAN 2.3) ----
     Sin `measured` el ERC no puede saber qué corriente pasa por una pieza; con
     él compara con la ficha. Se carga el catálogo de verdad y se deja como
     estaba al terminar, para no cambiarle el suelo a las pruebas de después. */
  const C = await import(mod('js/parts/catalog.js'));
  const cat = await C.loadCatalog(async () => JSON.parse(fs.readFileSync(path.join(ROOT, 'js/parts/catalog.json'), 'utf8')));
  const medidas = obj => new Map(Object.entries(obj).map(([k, v]) => [k, { i: 0, v: 0, p: 0, ...v }]));

  await test('sin medidas, el ERC no habla de corrientes ni de potencias', () => {
    E.setCatalog(cat);
    const c = codes(E.checkAnalog(net(GOOD())));
    assert.ok(!c.includes('I_OVER') && !c.includes('P_OVER'), 'inventó medidas: ' + c.join(', '));
    E.setCatalog([]);
  });

  await test('un LED con 35 mA se pasa del máximo absoluto: I_OVER de error', () => {
    E.setCatalog(cat);
    const r = E.checkAnalog(net(GOOD()), { measured: medidas({ D1: { i: 0.035 } }) });
    const i = r.find(x => x.code === 'I_OVER');
    assert.ok(i, 'no avisó: ' + codes(r).join(', '));
    assert.equal(i.level, 'error');
    assert.ok(i.refs.includes('D1'));
    assert.equal(i.vars.i, 0.035);
    assert.equal(i.vars.max, 0.03);
    E.setCatalog([]);
  });

  await test('un LED con 25 mA avisa pero no es error, y con 15 mA no dice nada', () => {
    E.setCatalog(cat);
    const w = E.checkAnalog(net(GOOD()), { measured: medidas({ D1: { i: 0.025 } }) }).find(x => x.code === 'I_OVER');
    assert.ok(w, 'no avisó de 25 mA');
    assert.equal(w.level, 'warning');
    const none = codes(E.checkAnalog(net(GOOD()), { measured: medidas({ D1: { i: 0.015 } }) }));
    assert.ok(!none.includes('I_OVER'), 'avisó con 15 mA: ' + none.join(', '));
    E.setCatalog([]);
  });

  await test('una resistencia de 1/4 W con 1,1 W es P_OVER de error; con 0,1 W no', () => {
    E.setCatalog(cat);
    const r = E.checkAnalog(net(GOOD()), { measured: medidas({ R1: { p: 1.1 } }) });
    const p1 = r.find(x => x.code === 'P_OVER');
    assert.ok(p1, 'no avisó: ' + codes(r).join(', '));
    assert.equal(p1.level, 'error');
    assert.ok(p1.refs.includes('R1'));
    assert.equal(p1.vars.p, 1.1);
    const none = codes(E.checkAnalog(net(GOOD()), { measured: medidas({ R1: { p: 0.1 } }) }));
    assert.ok(!none.includes('P_OVER'), 'avisó con 0,1 W: ' + none.join(', '));
    E.setCatalog([]);
  });

  await test('un netlist vacío o roto no revienta', () => {
    assert.deepEqual(E.checkAnalog(null), []);
    assert.deepEqual(E.checkAnalog({}), []);
    /* Una pieza desconocida no da avisos propios; solo falta la fuente. */
    assert.deepEqual(codes(E.checkAnalog({ components: [{ ref: 'X1', type: 'raro' }] })), ['NO_SOURCE']);
  });

  /* ---------- ERC digital, con el motor de verdad ---------- */
  const eng = await import(mod('js/digital/lab/engine.js'));
  const { chipMeta } = await import(mod('js/digital/chip-symbols.js'));
  const { libPins } = await import(mod('js/digital/lib.js'));
  const { netLoad } = await import(mod('js/digital/lab/analysis.js'));
  const H = { buildNets: eng.buildNets, settle: eng.settle, chipMeta, chipDef: eng.chipDef, libPins, netLoad };
  const wire = (lab, a, pa, b, pb) => lab.wires.push({ id: 'w' + lab.wires.length, a: { comp: a, pin: pa }, b: { comp: b, pin: pb } });

  await test('D_SPARE_GATES: un 7400 sin cablear es una nota, no un aviso', () => {
    const lab = eng.createLab();
    const u = eng.addChip(lab, '7400');
    const r = E.checkDigital(lab, H);
    const i = r.find(x => x.code === 'D_SPARE_GATES');
    assert.ok(i && i.level === 'info' && i.refs.includes(u.id), JSON.stringify(r));
    assert.equal(i.vars.pins, '1, 2, 4, 5, 9, 10, 12, 13');
    assert.ok(!has(r, 'D_INPUT_FLOAT'));
  });

  await test('D_INPUT_FLOAT: una puerta en uso con una entrada al aire es aviso', () => {
    const lab = eng.createLab();
    const u = eng.addChip(lab, '7400');
    /* En el laboratorio un interruptor es una fuente de nivel: una
       sola pata, su salida. */
    const s1 = eng.addSwitch(lab, 'A');
    const led = eng.addLed(lab, 'L');
    wire(lab, s1.id, 1, u.id, 1);
    wire(lab, u.id, 3, led.id, 1);
    const r = E.checkDigital(lab, H);
    const i = r.find(x => x.code === 'D_INPUT_FLOAT');
    assert.ok(i && i.level === 'warning', JSON.stringify(r));
    assert.equal(i.vars.pins, '2');
    /* Las otras tres puertas no se usan: van aparte, como nota. */
    assert.equal(r.find(x => x.code === 'D_SPARE_GATES').vars.pins, '4, 5, 9, 10, 12, 13');
  });

  await test('D_INPUT_FLOAT: con las dos entradas cableadas no avisa', () => {
    const lab = eng.createLab();
    const u = eng.addChip(lab, '7400');
    const s1 = eng.addSwitch(lab, 'A'), s2 = eng.addSwitch(lab, 'B');
    const led = eng.addLed(lab, 'L');
    wire(lab, s1.id, 1, u.id, 1); wire(lab, s2.id, 1, u.id, 2);
    wire(lab, u.id, 3, led.id, 1);
    assert.ok(!has(E.checkDigital(lab, H), 'D_INPUT_FLOAT'));
  });

  await test('D_CONFLICT: dos salidas en la misma red', () => {
    const lab = eng.createLab();
    const u = eng.addChip(lab, '7404');
    wire(lab, u.id, 2, u.id, 4);
    const r = E.checkDigital(lab, H);
    assert.ok(has(r, 'D_CONFLICT', u.id), JSON.stringify(r.map(i => i.code)));
  });

  await test('D_OUTPUT_RAIL: una salida cableada a GND', () => {
    const lab = eng.createLab();
    const u = eng.addChip(lab, '7404');
    const g = eng.addGnd(lab);
    wire(lab, u.id, 2, g.id, 1);
    assert.ok(has(E.checkDigital(lab, H), 'D_OUTPUT_RAIL', u.id));
  });

  await test('D_FANOUT: una salida con once entradas', () => {
    /* Cada integrado en su columna: desde las tiras (§4.42) dos DIP en
       los mismos agujeros comparten tira y se cortocircuitan, así que
       apilarlos —que es lo que hacía `addChip` por defecto— ya no vale
       ni como montaje de prueba. */
    const lab = eng.createLab();
    const drv = eng.addChip(lab, '7404', 2, true);
    for (let k = 0; k < 3; k++) {
      const u = eng.addChip(lab, '7400', 12 + k * 10, true);
      for (const p of [1, 2, 4, 5]) wire(lab, drv.id, 2, u.id, p);
    }
    const r = E.checkDigital(lab, H);
    const i = r.find(x => x.code === 'D_FANOUT');
    assert.ok(i && i.vars.n === 12, JSON.stringify(r.map(x => [x.code, x.vars])));
    const lab2 = eng.createLab();
    const d2 = eng.addChip(lab2, '7404', 2, true);
    const u2 = eng.addChip(lab2, '7400', 12, true);
    for (const p of [1, 2, 4, 5]) wire(lab2, d2.id, 2, u2.id, p);
    assert.ok(!has(E.checkDigital(lab2, H), 'D_FANOUT'));
  });

  /* ---------- BOM ---------- */
  const resValue = b => (b.d1 === 'rojo' && b.mult === 'marron' ? '220 Ω ±5%' : '1 kΩ ±5%');

  await test('BOM: agrupa por tipo y valor, con referencias en orden natural', () => {
    const nl = net([
      ...GOOD(),
      { ref: 'R10', type: 'resistor', pins: { 1: 'VCC', 2: 'N2' }, bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
      { ref: 'R2', type: 'resistor', pins: { 1: 'VCC', 2: 'N3' }, bands: { d1: 'marron', d2: 'negro', mult: 'rojo', tol: 'oro' } },
      { ref: 'D2', type: 'led', pins: { A: 'N2', K: 'GND' }, color: 'verde' }
    ]);
    const rows = B.buildBom(nl, { resValue, ledName: k => ({ rojo: 'Rojo', verde: 'Verde' }[k]) });
    const r220 = rows.find(r => r.type === 'resistor' && r.value.startsWith('220'));
    assert.deepEqual(r220.refs, ['R1', 'R10']);
    assert.equal(r220.qty, 2);
    assert.equal(rows.filter(r => r.type === 'led').length, 2, 'rojo y verde van aparte');
    assert.equal(B.bomCount(rows), 6);
  });

  await test('BOM: añade la protoboard y los cables del montaje', () => {
    const rows = B.buildBom(net(GOOD()), { board: { cols: 63, modules: 2 }, jumpers: [{ len: 4 }, { len: 6 }] });
    const bb = rows.find(r => r.type === 'breadboard');
    assert.ok(bb && bb.qty === 2 && /63/.test(bb.value));
    const j = rows.find(r => r.type === 'jumper');
    assert.ok(j && j.qty === 2 && /10/.test(j.value));
    assert.equal(B.bomCount(rows), 3, 'los extras no cuentan como piezas');
  });

  await test('BOM CSV: comillas, BOM UTF-8 y columnas de proveedor', () => {
    const rows = B.buildBom(net(GOOD()), { resValue: () => '220 Ω, ±5%' });
    const csv = B.bomCsv(rows, 'generic');
    assert.ok(csv.startsWith(String.fromCharCode(0xFEFF) + 'Cantidad,Referencias'));
    assert.ok(csv.includes('"220 Ω, ±5%"'), 'la coma del valor va entre comillas');
    const sup = B.bomCsv(rows, 'supplier');
    assert.ok(sup.split('\r\n')[0].includes('Comment,Designator,Footprint'));
    assert.ok(sup.includes('LED_THT:LED_D5.0mm'));
  });

  /* ---------- SPICE ---------- */
  await test('SPICE: nodo 0 en el − de la pila, valores y modelos', () => {
    const { text, skipped } = X.toSpice(net(GOOD()), { resOhms: () => 220 });
    assert.match(text, /^R1 VCC N1 220$/m);
    assert.match(text, /^D1 N1 0 LED_ROJO$/m);
    /* «BT1» no empieza por V: en SPICE sería otro elemento. */
    assert.match(text, /^VBT1 VCC 0 DC 9$/m);
    assert.match(text, /^\.model LED_ROJO D\(/m);
    assert.match(text, /^\.op$/m);
    assert.match(text, /^\.end$/m);
    assert.deepEqual(skipped, []);
  });

  await test('SPICE: el LED modelado da 20 mA a su tensión directa', () => {
    const { text } = X.toSpice(net(GOOD()), {});
    const m = /Is=([\d.e+-]+) N=(\d+) Rs=(\d+)/.exec(text);
    const Is = Number(m[1]), N = Number(m[2]), Rs = Number(m[3]);
    const vj = 1.8 - 0.02 * Rs;
    const i = Is * Math.expm1(vj / (N * 0.025852));
    assert.ok(Math.abs(i - 0.02) / 0.02 < 1e-3, 'I = ' + i);
  });

  await test('SPICE: nombres que no empiezan por su letra, patas al aire y piezas sin modelo', () => {
    const { text, skipped } = X.toSpice(net([
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'TH1', type: 'thermistor', pins: { 1: 'VCC', 2: null } },
      { ref: 'A1', type: 'mcu', pins: { '5V': 'VCC' } },
      { ref: 'Q1', type: 'pnp', pins: { B: 'B', C: 'C', E: 'VCC' } }
    ]));
    assert.match(text, /^RTH1 VCC NC_1 10k$/m);
    assert.match(text, /^Q1 C B VCC 2N3906$/m);
    assert.match(text, /^\.model 2N3906 PNP/m);
    assert.deepEqual(skipped, ['A1']);
    assert.match(text, /^\* A1: sin modelo SPICE/m);
  });

  await test('SPICE: con una fuente senoidal añade .tran', () => {
    const { text } = X.toSpice(net([
      { ref: 'VAC1', type: 'vsource_ac', pins: { '+': 'A', '-': 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'A', 2: 'GND' } }
    ]));
    assert.match(text, /^VAC1 A 0 SIN\(0 10 50\)$/m);
    assert.match(text, /^\.tran /m);
  });

  await test('spiceNum: sufijos de ingeniería', () => {
    assert.equal(X.spiceNum(4700), '4.7k');
    assert.equal(X.spiceNum(1e6), '1Meg');
    assert.equal(X.spiceNum(0.0001), '100u');
    assert.equal(X.spiceNum(220), '220');
  });

  /* Una pieza de CADA tipo que el editor sabe dibujar, exportada a SPICE.
     No se comprueba el texto exacto de cada una —eso lo hacen las pruebas de
     arriba— sino la invariante que de verdad importa: **ningún tipo se queda
     sin línea**. Un `case` que falte en el `switch` no rompe nada visible: la
     pieza se va a `skipped` y el circuito exportado simula sin ella, en
     silencio. Con una tabla de todos los tipos, o sale línea o sale rojo. */
  const TODOS_LOS_TIPOS = [
    { ref: 'R1', type: 'resistor', pins: { 1: 'A', 2: 'B' } },
    { ref: 'TH1', type: 'thermistor', pins: { 1: 'A', 2: 'B' } },
    { ref: 'LDR1', type: 'ldr', pins: { 1: 'A', 2: 'B' } },
    { ref: 'P1', type: 'potentiometer', pins: { A: 'A', W: 'B', B: 'C' } },
    { ref: 'BZ1', type: 'buzzer', pins: { 1: 'A', 2: 'B' } },
    { ref: 'M1', type: 'motor', pins: { '+': 'A', '-': 'B' } },
    { ref: 'F1', type: 'fuse', pins: { 1: 'A', 2: 'B' } },
    { ref: 'SW1', type: 'switch', pins: { 1: 'A', 2: 'B' } },
    { ref: 'SW2', type: 'pushbutton', pins: { '1a': 'A', '2a': 'B' } },
    { ref: 'D1', type: 'led', color: 'verde', pins: { K: 'B', A: 'A' } },
    { ref: 'D2', type: 'diode', pins: { A: 'A', K: 'B' } },
    { ref: 'D3', type: 'photodiode', pins: { A: 'A', K: 'B' } },
    { ref: 'D4', type: 'zener', pins: { A: 'A', K: 'B' } },
    { ref: 'C1', type: 'capacitor', pins: { 1: 'A', 2: 'B' } },
    { ref: 'C2', type: 'capacitor_el', pins: { '+': 'A', '-': 'B' } },
    { ref: 'L1', type: 'inductor', pins: { 1: 'A', 2: 'B' } },
    { ref: 'BT1', type: 'battery', pins: { '+': 'A', '-': 'GND' } },
    { ref: 'V1', type: 'vsource', pins: { '+': 'A', '-': 'GND' } },
    { ref: 'V2', type: 'vsource_ac', pins: { '+': 'A', '-': 'GND' } },
    { ref: 'I1', type: 'isource', pins: { '+': 'A', '-': 'GND' } },
    { ref: 'I2', type: 'isource_ac', pins: { '+': 'A', '-': 'GND' } },
    { ref: 'Q1', type: 'npn', pins: { B: 'A', C: 'B', E: 'GND' } },
    { ref: 'Q2', type: 'pnp', pins: { B: 'A', C: 'B', E: 'GND' } },
    { ref: 'Q3', type: 'transistor', pins: { B: 'A', C: 'B', E: 'GND' } },
    { ref: 'U1', type: 'regulator', pins: { IN: 'A', GND: 'GND', OUT: 'B' } },
    { ref: 'U2', type: 'lm358', pins: { 'IN1+': 'A', 'IN1-': 'B', OUT1: 'C', VCC: 'GND', GND: 'GND' } },
    { ref: 'U3', type: 'opamp', pins: { 'IN+': 'A', 'IN-': 'B', OUT: 'C', 'VCC+': 'GND', 'VCC-': 'GND' } },
    { ref: 'U4', type: 'lm311', pins: { 'IN+': 'A', 'IN-': 'B', OUT: 'C', 'VCC+': 'GND', GND: 'GND' } },
    { ref: 'BR1', type: 'bridge', pins: { AC1: 'A', AC2: 'B', '+': 'C', '-': 'GND' } },
    { ref: 'T1', type: 'transformer', pins: { P1: 'A', P2: 'B', S1: 'C', S2: 'GND' } }
  ];

  await test('SPICE: los 30 tipos del editor dan su línea, y ninguno se cae a skipped', () => {
    for (const pieza of TODOS_LOS_TIPOS) {
      const { text, skipped } = X.toSpice(net([pieza]), { resOhms: () => 220, ledVf: () => 2 });
      assert.deepEqual(skipped, [], pieza.type + ' se quedó sin modelo SPICE');
      const cuerpo = text.split('\n').filter(l => l.trim() && !l.startsWith('*') && !l.startsWith('.'));
      assert.ok(cuerpo.length > 0, pieza.type + ' no escribió ni una línea');
    }
    assert.equal(TODOS_LOS_TIPOS.length, 30, 'la tabla y el switch se han separado');
  });

  await test('KiCad: los tipos con símbolo oficial salen con su huella, y el resto se declara', () => {
    /* El Arduino y la pantalla no tienen símbolo en las librerías oficiales:
       van a `skipped` con su nombre, que es lo que el usuario necesita saber
       para meterlos a mano. */
    const { text, skipped } = X.toKicad(net([
      { ref: 'U1', type: 'regulator', pins: { IN: 'A', GND: 'GND', OUT: 'B' } },
      { ref: 'A1', type: 'mcu', pins: { '5V': 'A' } },
      { ref: 'DS1', type: 'display', pins: {} }
    ]), { resOhms: () => 220 });
    assert.match(text, /\(comp \(ref "U1"\)/);
    assert.deepEqual(skipped.sort(), ['A1', 'DS1']);
  });

  /* ---------- KiCad ---------- */
  await test('KiCad: comps con huella y nets con la numeración del encapsulado', () => {
    const { text, skipped } = X.toKicad(net(GOOD()), { resOhms: () => 220, date: '2026-10-25 12:00:00' });
    assert.match(text, /^\(export \(version "E"\)/);
    assert.match(text, /\(comp \(ref "R1"\)\s+\(value "220"\)\s+\(footprint "Resistor_THT:R_Axial_DIN0207/);
    /* LED: 1 = K, 2 = A. La red N1 une R1.2 con el ánodo (pata 2). */
    assert.match(text, /\(name "N1"\)\s+\(node \(ref "R1"\) \(pin "2"\)\)\s+\(node \(ref "D1"\) \(pin "2"\)\)/);
    assert.match(text, /\(name "GND"\)/);
    assert.deepEqual(skipped, []);
    /* Paréntesis cuadrados: la S-expression está bien cerrada. */
    let depth = 0;
    for (const ch of text) { if (ch === '(') depth++; if (ch === ')') depth--; assert.ok(depth >= 0); }
    assert.equal(depth, 0);
  });

  await test('KiCad: transistor según su pinout y Arduino fuera', () => {
    const { text, skipped } = X.toKicad(net([
      { ref: 'Q1', type: 'transistor', subtype: 'NPN', pinout: ['C', 'B', 'E'], pins: { B: 'B', C: 'C', E: 'GND' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'C', 2: 'GND' } },
      { ref: 'A1', type: 'mcu', pins: { D2: 'B' } }
    ]));
    assert.match(text, /\(node \(ref "Q1"\) \(pin "1"\)\)/);
    assert.match(text, /\(name "C"\)\s+\(node \(ref "Q1"\) \(pin "1"\)\)/);
    assert.deepEqual(skipped, ['A1']);
  });

  /* ---------- proyecto guiado ---------- */
  await test('guía: nivel, tiempo y conexiones', () => {
    const nl = net(GOOD());
    assert.equal(G.levelOf(nl), 'beginner');
    assert.equal(G.connectionCount(nl), 6);
    assert.equal(G.minutesOf(nl), 15);
    const big = net([...GOOD(), { ref: 'A1', type: 'mcu', pins: { D13: 'N1' } }]);
    assert.equal(G.levelOf(big), 'advanced');
    const mid = net([...GOOD(), { ref: 'Q1', type: 'npn', pins: { B: 'N1', C: 'VCC', E: 'GND' } }]);
    assert.equal(G.levelOf(mid), 'intermediate');
  });

  await test('guía: tabla de patas del LM358 con la numeración del datasheet', () => {
    const nl = net([
      { ref: 'BT1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } },
      { ref: 'U1', type: 'lm358', pins: { OUT1: 'O', 'IN1-': 'O', 'IN1+': 'S', GND: 'GND', 'IN2+': null, 'IN2-': null, OUT2: null, VCC: 'VCC' } }
    ]);
    const t = G.pinTable(nl)[0];
    assert.equal(t.ref, 'U1');
    assert.deepEqual(t.rows.map(r => r.n), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(t.rows[3].name, 'GND');
    assert.deepEqual(t.rows[3].to, ['BT1.-']);
    assert.equal(t.rows[4].net, null);
  });

  await test('guía: pasos con polaridad y la alimentación al final', () => {
    const steps = G.assemblySteps(net(GOOD()), { value: c => (c.type === 'resistor' ? '220 Ω' : '') });
    assert.match(steps[0], /Reúne las piezas/);
    assert.ok(steps.some(s => /Coloca D1.*pata larga \(ánodo\) va hacia N1/.test(s)), steps.join('\n'));
    assert.ok(steps.some(s => /Coloca R1 \(resistor 220 Ω\)/.test(s)), steps.join('\n'));
    const power = steps.findIndex(s => /Por último, conecta la alimentación BT1/.test(s));
    assert.ok(power > 0 && power >= steps.length - 2, 'la pila es lo último');
    assert.match(steps[power], /BT1\.\+ → R1\.1/);
  });

  await test('guía: la hoja HTML escapa el texto y lleva todas las secciones', () => {
    const g = G.buildGuide(net(GOOD()), { title: 'LED <b>', bom: B.buildBom(net(GOOD())), issues: [{ level: 'warning', msg: 'x', vars: {} }], code: 'void loop(){ a<b; }' });
    const html = G.sheetHtml(g);
    assert.ok(html.includes('LED &lt;b&gt;'), 'el título se escapa');
    assert.ok(html.includes('a&lt;b'), 'el código se escapa');
    for (const h of ['Piezas', 'Pasos de montaje', 'Revisión', 'Código']) assert.ok(html.includes(h), h);
    assert.ok(/<li class="warning">/.test(html));
  });

  /* ---------- digital: materiales y guía ---------- */
  await test('BOM digital: integrados por modelo y las resistencias que el laboratorio no pinta', () => {
    const lab = eng.createLab();
    eng.addChip(lab, '7400'); eng.addChip(lab, '7400', 12); eng.addChip(lab, '7404', 22);
    eng.addSwitch(lab, 'A'); eng.addSwitch(lab, 'B'); eng.addLed(lab, 'L1');
    const rows = B.buildLabBom(lab, { chipMeta });
    const nand = rows.find(r => r.value === '74LS00');
    assert.ok(nand && nand.qty === 2 && nand.pkg === 'DIP-14', JSON.stringify(rows));
    assert.equal(rows.find(r => r.value === '330 Ω').qty, 1, 'una por LED');
    assert.equal(rows.find(r => r.value === '10 kΩ').qty, 2, 'una por interruptor');
    assert.ok(rows.some(r => r.type === 'psu' && r.kind === 'extra'));
  });

  await test('guía digital: colocación, alimentación y cables con el nombre de la pata', () => {
    const lab = eng.createLab();
    const u = eng.addChip(lab, '7400');
    const s1 = eng.addSwitch(lab, 'A');
    wire(lab, s1.id, 1, u.id, 1);
    const g = G.labGuide(lab, { buildNets: eng.buildNets, chipMeta });
    const all = g.steps.join(' | ');
    assert.equal(g.level, 'intermediate');
    assert.ok(all.includes('Coloca U1 (74LS00)'), all);
    assert.ok(all.includes('Alimenta U1: pata 14 al riel + y pata 7'), all);
    assert.ok(all.includes('Une A con U1.1 (1A)'), all);
    assert.ok(g.steps[g.steps.length - 1].includes('fuente de 5 V'));
    const row1 = g.pins[0].rows[0];
    assert.equal(row1.name, '1A');
    assert.deepEqual(row1.to, [s1.id + '.1']);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
