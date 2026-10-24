import { newCircuit, addInput, addOutput, addGate, addLib, addWire, addChipComp } from '../js/digital/circuit.js';
import { toVhdl, vhdlFileName } from '../js/digital/vhdl.js';

const c = newCircuit();
const a = addInput(c, 'A', 0, 0);
const b = addInput(c, 'B', 0, 40);
const y = addOutput(c, 'Y', 400, 20);
const g = addGate(c, 'and', 2, 200, 20);
addWire(c, { comp: a.id, pin: 0 }, { comp: g.id, pin: 0 });
addWire(c, { comp: b.id, pin: 0 }, { comp: g.id, pin: 1 });
addWire(c, { comp: g.id, pin: 2 }, { comp: y.id, pin: 0 });

const r = toVhdl(c, { entity: 'y_de_a_y_b', sheet: 'main', date: '2026-10-24' });
console.log(r.text);
console.log('---');
console.log(JSON.stringify({ ports: r.ports, translated: r.translated, skipped: r.skipped, signals: r.signals }));

/* Ahora uno con un 595 (debe salir como no traducido) y un sumador. */
const c2 = newCircuit();
const A = addInput(c2, 'A', 0, 0, 4);
const B = addInput(c2, 'B', 0, 40, 4);
const S = addOutput(c2, 'S', 500, 0, 4);
const ad = addLib(c2, 'adder', 200, 20, { bits: 4 });
addWire(c2, { comp: A.id, pin: 0 }, { comp: ad.id, pin: 0 });
addWire(c2, { comp: B.id, pin: 0 }, { comp: ad.id, pin: 1 });
addWire(c2, { comp: ad.id, pin: 3 }, { comp: S.id, pin: 0 });
const chip = addChipComp(c2, '74LS595', 200, 200);
const r2 = toVhdl(c2, { entity: 'suma4' });
console.log(r2.text);
console.log(JSON.stringify({ translated: r2.translated, skipped: r2.skipped }));
console.log('fichero:', vhdlFileName('Suma 4 bits'));
