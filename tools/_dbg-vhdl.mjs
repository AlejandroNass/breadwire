import { newCircuit, addInput, addOutput, addLib, addWire } from '../js/digital/circuit.js';
import { toVhdl } from '../js/digital/vhdl.js';

const c = newCircuit();
const a = addInput(c, 'A', 0, 0, 4);
const b = addInput(c, 'B', 0, 40, 4);
const gt = addOutput(c, 'GT', 500, 0);
const cmp = addLib(c, 'comparator', 200, 0, { bits: 4, signed: true });
console.log('comp params:', JSON.stringify({ bits: cmp.bits, signed: cmp.signed }));
addWire(c, { comp: a.id, pin: 0 }, { comp: cmp.id, pin: 0 });
addWire(c, { comp: b.id, pin: 0 }, { comp: cmp.id, pin: 1 });
addWire(c, { comp: cmp.id, pin: 2 }, { comp: gt.id, pin: 0 });
console.log(toVhdl(c, { entity: 'cmp4' }).text);

const c2 = newCircuit();
const clk = addLib(c2, 'clock', 0, 0);
clk.name = 'CLK';
const y = addOutput(c2, 'Y', 400, 0);
const w = addWire(c2, { comp: clk.id, pin: 0 }, { comp: y.id, pin: 0 });
console.log('wire reloj:', JSON.stringify(w));
console.log(toVhdl(c2, { entity: 'reloj' }).text);
