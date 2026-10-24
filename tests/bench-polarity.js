'use strict';

/* Diagnóstico: ¿por qué girar la pila cambia el montaje?
   Circuito mínimo: BT1 en serie con R1 y R2 (el divisor de tensión).
   Variante A: BT1.+  -> R1.1        Variante B: BT1.− -> R1.1
   Las dos son EL MISMO circuito en serie; solo cambia el sentido de la
   corriente (y por tanto qué pata de la pila se llama «+»).

   Uso: node --experimental-vm-modules tests/bench-polarity.js
*/
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');

async function loadBoardModule(context) {
  const cache = new Map();
  const get = file => {
    if (!cache.has(file)) cache.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context, identifier: file }));
    return cache.get(file);
  };
  const entry = get(path.join(root, 'js', 'protoboard', 'board.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  return entry.namespace;
}

const NETLISTS = {
  'A  BT1.+ → R1': {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'N2', '2': 'N3' } }
    ],
    nets: { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'R2.1'], N3: ['R2.2', 'BT1.-'] }
  },
  'B  BT1.− → R1  (pila girada)': {
    components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'N3', '-': 'N1' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
      { ref: 'R2', type: 'resistor', pins: { '1': 'N2', '2': 'N3' } }
    ],
    nets: { N1: ['BT1.-', 'R1.1'], N2: ['R1.2', 'R2.1'], N3: ['R2.2', 'BT1.+'] }
  }
};

const ROW_ORDER = ['railTopOuter', 'railTopInner', 'j', 'i', 'h', 'g', 'f', 'trench', 'e', 'd', 'c', 'b', 'a', 'railBotInner', 'railBotOuter'];

function drawMap(board, tr) {
  const occ = new Map(), charOf = new Map(), legend = [];
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let ci = 0;
  tr.placements.slice().sort((a, b) => a.ref.localeCompare(b.ref)).forEach(pl => {
    if (!charOf.has(pl.ref)) { charOf.set(pl.ref, chars[ci % 26]); legend.push(`${chars[ci % 26]}=${pl.ref}`); ci++; }
    Object.values(pl.pins).forEach(h => { if (h && h.x != null) occ.set(h.x + '|' + h.y, charOf.get(pl.ref)); });
  });
  const lines = [];
  ROW_ORDER.forEach(key => {
    const y = board.layout[key]; if (y == null) return;
    let s = '';
    for (let col = 1; col <= board.cols; col++) s += occ.has(col + '|' + y) ? occ.get(col + '|' + y) : '.';
    lines.push(String(key).slice(0, 5).padEnd(5) + ' ' + s);
  });
  return { map: lines.join('\n'), legend: legend.join(' ') };
}

function describe(tr) {
  const roles = tr.netRoles || {};
  const rails = tr.netRails || {};
  const lines = [];
  Object.keys(roles).sort().forEach(net => {
    lines.push(`    ${net.padEnd(4)} ${roles[net].padEnd(7)} ${rails[net] ? 'riel: ' + rails[net].join(',') : ''}`);
  });
  return lines.join('\n');
}

async function main() {
  const env = environment();
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const boardMod = await loadBoardModule(env.context);

  for (const label of Object.keys(NETLISTS)) {
    const netlist = NETLISTS[label];
    const board = boardMod.makeBoard({ cols: 63, rails: true, modules: [{ gc: 0, gr: 0 }] });
    const tr = env.context.translateCircuit(netlist, board, { balanceDensity: 0.6, optimize: true, optimizeIterations: 1200 });
    const { map, legend } = drawMap(board, tr);
    console.log('\n============================================================');
    console.log(label);
    console.log('============================================================');
    console.log(map);
    console.log('  ' + legend);
    console.log('  roles y rieles:');
    console.log(describe(tr));
    console.log(`  puentes=${tr.jumpers.length}  longitud=${tr.totalLength}  cruces=${tr.crossings}  celdas compartidas=${tr.overlaps}  verify=${tr.verify.ok ? 'OK' : 'FALLA'}`);
    console.log('  puentes:');
    tr.jumpers.forEach((j, i) => {
      const a = j.a.hole, b = j.b.hole;
      const L = a && b ? Math.abs(a.x - b.x) + Math.abs(a.y - b.y) : '?';
      console.log(`    #${i} ${String(j.net).padEnd(4)} ${j.a.node} → ${j.b.node}   largo=${L}${j.length ? ' (ruteado ' + j.length + ')' : ''}`);
    });
    tr.placements.forEach(pl => {
      const pins = Object.keys(pl.pins).map(n => { const h = pl.pins[n]; return h && h.x != null ? `${n}@${h.col != null ? h.col : ''}${h.row != null ? h.row : ''}${h.rail ? '(riel)' : ''}` : `${n}@—`; }).join(' ');
      console.log(`    ${pl.ref.padEnd(5)} ${pl.external ? 'ext' : 'col ' + pl._minCol + (pl._maxCol !== pl._minCol ? '–' + pl._maxCol : '')}  ${pins}`);
    });
  }
  console.log('\n(Nota: en las dos variantes el circuito es idéntico; solo se han intercambiado las patas + y − de BT1.)');
}

main().catch(e => { console.error(e); process.exitCode = 1; });
