import { newCircuit, addInput, addOutput, addLib, addWire, buildNets, pinCount, pinWidth } from '../js/digital/circuit.js';
import { libPins } from '../js/digital/lib.js';

const c = newCircuit();
const a = addInput(c, 'A', 0, 0, 4);
const b = addInput(c, 'B', 0, 40, 4);
const gt = addOutput(c, 'GT', 500, 0);
const cmp = addLib(c, 'comparator', 200, 0, { bits: 4, signed: true });
addWire(c, { comp: a.id, pin: 0 }, { comp: cmp.id, pin: 0 });
addWire(c, { comp: b.id, pin: 0 }, { comp: cmp.id, pin: 1 });
addWire(c, { comp: cmp.id, pin: 2 }, { comp: gt.id, pin: 0 });
const n = buildNets(c);
console.log('netList:', JSON.stringify(n.netList.map(x => ({ name: x.name, pins: x.pins.map(p => p.comp.id + ':' + p.pin) }))));
console.log('netOf:', JSON.stringify([...n.netOf.entries()]));
console.log('pins lib:', JSON.stringify(libPins(cmp)));
console.log('pinCount:', pinCount(cmp));
