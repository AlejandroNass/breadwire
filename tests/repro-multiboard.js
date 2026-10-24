'use strict';
/* Repro temporal: medidor de desfase sobre varias placas.
   node --experimental-vm-modules tests/repro-multiboard.js [2x1|2x2|1x2] */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');

async function loadPage(page) {
  const env = environment();
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const modules = new Map();
  function getModule(file) {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  }
  const entry = getModule(path.join(root, 'js', page, 'main.js'));
  await entry.link((specifier, parent) => getModule(path.resolve(path.dirname(parent.identifier), specifier)));
  await entry.evaluate();
  env.saved = key => JSON.parse(env.storage.get(key));
  return env;
}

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

function moduleList(rows, cols) {
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ gc: c, gr: r });
  return out;
}

async function main() {
  const editor = await loadPage('editor');
  editor.get('miPhaseMeter').fire('click');
  const netlist = editor.saved('wireboard.netlist.v1');

  const only = process.argv[2] || '2x1';
  for (const [rows, cols, label] of [[1, 1, '1x1'], [1, 2, '1x2'], [2, 1, '2x1'], [2, 2, '2x2']]) {
    if (label !== only) continue;
    const env = environment();
    vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
    const boardMod = await loadBoardModule(env.context);
    const board = boardMod.makeBoard({ cols: 63, rails: true, modules: moduleList(rows, cols) });
    const tr = env.context.translateCircuit(netlist, board, { balanceDensity: 0.6, optimize: true, geometric: true });
    const modOf = (col, row) => board.moduleOfCol(col).gr + ':' + board.moduleOfCol(col).gc;
    console.log(`=== ${label} (${board.cols} cols) placed=${tr.placements.length}/${netlist.components.length} jumpers=${tr.jumpers.length} totalLen=${tr.totalLength} ===`);
    /* Geometría física 2D: X(u)/Y(v) de geometry.js, replicada aquí. */
    const b = board, pad = 0.9, logicalStep = b.colsPerModule, physStep = (b.colsPerModule + 1), rowsMod = b.rowsPerModule, mh = (rowsMod - 1 + 2 * pad);
    const X = u => { let m = u <= 0 ? 0 : Math.floor((u - 1) / logicalStep); if (m > b.modules.length - 1) m = b.modules.length - 1; const gc = b.modules[m].gc; const lc = u - m * logicalStep; return gc * physStep + lc; };
    const Y = v => { if (v < 0) return (v - (b.gridRows - 1) * rowsMod); if (v >= b.gridRows * rowsMod) return (b.gridRows - 1) * mh + v; const gr = Math.floor(v / rowsMod); const lv = v - gr * rowsMod; return (b.gridRows - 1 - gr) * mh + lv; };
    let cross = 0, lFallback = 0, sumPhys = 0, sumStraight = 0, hopBack = 0;
    const rows2 = [];
    tr.jumpers.forEach((j, i) => {
      const a = j.a.hole, b2 = j.b.hole;
      if (!a || !b2) return;
      const mA = modOf(a.x, a.y), mB = modOf(b2.x, b2.y);
      const man = Math.abs(a.x - b2.x) + Math.abs(a.y - b2.y);
      /* Longitud física real (2D): recorrido de j.path con X/Y aplicados. */
      let phys = 0;
      for (let k = 1; k < j.path.length; k++) {
        phys += Math.abs(X(j.path[k].x) - X(j.path[k - 1].x)) + Math.abs(Y(j.path[k].y) - Y(j.path[k - 1].y));
      }
      const physMan = Math.abs(X(a.x) - X(b2.x)) + Math.abs(Y(a.y) - Y(b2.y));
      sumPhys += phys; sumStraight += physMan;
      const mods = j.path.map(p => modOf(p.x, p.y));
      const runs = [];
      for (const m of mods) { if (!runs.length || runs[runs.length - 1].m !== m) runs.push({ m, n: 1 }); else runs[runs.length - 1].n++; }
      const isCross = runs.length > 1;
      if (isCross) cross++;
      /* Cable con las DOS patas en la misma placa que sale a la otra y
         vuelve: es la vuelta que no pinta nada. */
      if (isCross && mA === mB) hopBack++;
      /* ¿Recorrido en L? (solo 1 o 2 esquinas, sin búsqueda) */
      const turns = (() => { let t = 0; for (let k = 2; k < j.path.length; k++) { const d1 = [Math.sign(j.path[k - 1].x - j.path[k - 2].x), Math.sign(j.path[k - 1].y - j.path[k - 2].y)]; const d2 = [Math.sign(j.path[k].x - j.path[k - 1].x), Math.sign(j.path[k].y - j.path[k - 1].y)]; if (d1[0] !== d2[0] || d1[1] !== d2[1]) t++; } return t; })();
      rows2.push({ i, net: j.net, mA, mB, man, routed: j.length, phys, physMan, runs, turns, a, b: b2 });
    });
    console.log(`cables que cruzan de placa: ${cross} / ${tr.jumpers.length} (suben-y-vuelven: ${hopBack})`);
    console.log(`SUMA física dibujada: ${sumPhys.toFixed(1)}  (recta ${sumStraight.toFixed(1)} -> sobrecoste x${(sumPhys / (sumStraight || 1)).toFixed(2)})`);
    console.log('Los 8 peores por longitud FÍSICA / recta física:');
    rows2.sort((x, y) => (y.phys / (y.physMan || 1)) - (x.phys / (x.physMan || 1)));
    for (const w of rows2.slice(0, 8)) {
      console.log(`#${w.i} ${w.net} ${w.a.x},${w.a.y}[m${w.mA}] -> ${w.b.x},${w.b.y}[m${w.mB}] | lógico ${w.man}->${w.routed} | físico ${w.physMan}->${w.phys} (x${(w.phys / (w.physMan || 1)).toFixed(1)}) turns=${w.turns} | ${w.runs.map(r => `m${r.m}x${r.n}`).join('>')}`);
    }
    console.log('--- cable por cable (todos, orden de ruteo) ---');
    rows2.forEach(w => {
      console.log(`#${String(w.i).padStart(2)} ${w.net.padEnd(5)} ${w.a.x},${w.a.y}->${w.b.x},${w.b.y} lógico ${String(w.man).padStart(3)}->${String(w.routed).padStart(3)} físico ${String(w.physMan).padStart(3)}->${String(w.phys).padStart(3)} x${(w.phys / (w.physMan || 1)).toFixed(1)} ${w.runs.map(r => `m${r.m}x${r.n}`).join('>')}`);
    });
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
