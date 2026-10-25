'use strict';

// Run: node tests/symbology.test.js
//
// Plano, 2D y 3D enseñan el MISMO integrado: mismas patas, mismos
// nombres, la alimentación en el mismo sitio. Para los 119 del catálogo:
//
//   · el símbolo del plano (`chipMeta`) rotula cada pata con el nombre del
//     catálogo —que desde el 24 oct es el del datasheet— y marca como
//     alimentación justo VCC y GND;
//   · en la placa (lo que dibujan el 2D y el 3D) cada pata cae en un
//     agujero distinto, la 1 en el extremo de la muesca, y los cables de
//     alimentación salen de las patas VCC y GND del datasheet;
//   · el número de pata que pinta el 2D es el de esa pata (chipPinout).

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

async function run() {
  const { LAB_CHIPS } = await at('js/digital/lab/catalog.js');
  const { chipMeta } = await at('js/digital/chip-symbols.js');
  const { chipPinout } = await at('js/digital/gates.js');
  const B = await at('js/digital/board.js');
  const E = await at('js/digital/lab/engine.js');
  const ids = Object.keys(LAB_CHIPS).filter(id => id !== 'PLA').sort();

  test('el plano marca como alimentación exactamente VCC y GND del datasheet', () => {
    const malos = [];
    for (const id of ids) {
      const d = LAB_CHIPS[id], m = chipMeta(id);
      const pwr = Object.keys(m.dirs).filter(p => m.dirs[p] === 'pwr').map(Number).sort((a, b) => a - b);
      const want = [d.vcc, d.gnd].sort((a, b) => a - b);
      if (pwr.join() !== want.join()) malos.push(`${id}: plano ${pwr} · datasheet ${want}`);
      if (!/VCC|VDD/.test(d.pinNames[d.vcc]) || !/GND/.test(d.pinNames[d.gnd])) malos.push(`${id}: VCC/GND mal rotuladas`);
    }
    assert.deepEqual(malos, []);
  });

  test('el 2D numera cada pata con su número y su nombre del catálogo', () => {
    const malos = [];
    for (const id of ids) {
      const d = LAB_CHIPS[id];
      for (const pi of chipPinout(d)) {
        if ((d.pinNames[pi.n] || '—') !== pi.name) malos.push(`${id}: pata ${pi.n} «${pi.name}» ≠ «${d.pinNames[pi.n]}»`);
      }
      if (chipPinout(d).length !== d.pins) malos.push(`${id}: ${chipPinout(d).length} patas en el 2D`);
    }
    assert.deepEqual(malos, []);
  });

  test('en la placa: un agujero por pata, la 1 junto a la muesca y las dos filas a caballo del canal', () => {
    const malos = [];
    for (const id of ids) {
      const d = LAB_CHIPS[id];
      const chip = { chip: id, col: 5, band: 0, def: d };
      const seen = new Set();
      for (let p = 1; p <= d.pins; p++) {
        const h = B.pinHole(chip, p);
        const k = h.col + h.row;
        if (seen.has(k)) malos.push(`${id}: dos patas en ${k}`);
        seen.add(k);
        const want = p <= d.pins / 2 ? 'e' : 'f';
        if (h.row !== want) malos.push(`${id}: pata ${p} en la fila ${h.row}`);
      }
      const p1 = B.pinHole(chip, 1), pN = B.pinHole(chip, d.pins);
      if (p1.col !== 5 || pN.col !== 5) malos.push(`${id}: la pata 1 y la ${d.pins} no están en la columna de la muesca`);
    }
    assert.deepEqual(malos, []);
  });

  test('2D y 3D tiran VCC y GND desde las patas del datasheet (no de las esquinas)', () => {
    const malos = [];
    for (const id of ids) {
      const d = LAB_CHIPS[id];
      const lab = E.createLab();
      E.addChip(lab, id, 5);
      E.settle(lab);
      const board = E.labToBoard(lab, lab.values);
      const chip = board.chips[0];
      for (const pw of board.power) {
        const want = B.pinHole(chip, pw.kind === 'vcc' ? d.vcc : d.gnd);
        if (pw.from.col !== want.col || pw.from.row !== want.row) malos.push(`${id}: ${pw.kind} sale de ${pw.from.col}${pw.from.row}`);
      }
    }
    assert.deepEqual(malos, []);
  });

  test('ejemplos que antes estaban mal: 7473 (VCC 4, GND 11) y 74290 (VCC 14, GND 7) en la placa', () => {
    for (const [id, vcc, gnd] of [['7473', 4, 11], ['74290', 14, 7], ['7476', 5, 13], ['7483A', 5, 12]]) {
      const lab = E.createLab();
      E.addChip(lab, id, 5);
      E.settle(lab);
      const board = E.labToBoard(lab, lab.values);
      const chip = board.chips[0];
      const v = board.power.find(p => p.kind === 'vcc').from;
      const g = board.power.find(p => p.kind === 'gnd').from;
      assert.deepEqual([v.col, v.row], [B.pinHole(chip, vcc).col, B.pinHole(chip, vcc).row], id + ' VCC');
      assert.deepEqual([g.col, g.row], [B.pinHole(chip, gnd).col, B.pinHole(chip, gnd).row], id + ' GND');
    }
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
