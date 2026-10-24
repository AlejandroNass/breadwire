'use strict';
/* Renderiza el medidor de desfase sobre una disposición de placas a un SVG,
   usando la MISMA geometría que la vista 2D (X/Y de js/protoboard/geometry.js).

   node --experimental-vm-modules tools/render-multiboard.js <RxC> <salida.svg>

   Ej.: node --experimental-vm-modules tools/render-multiboard.js 2x1 bench/medidor-2x1.svg
   Sirve para mirar el cableado (antes/después de tocar el router) sin abrir
   el navegador. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('../tests/helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');
const P_UNIT = 26;

async function loadPage(page) {
  const env = environment();
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const modules = new Map();
  const getModule = file => {
    if (!modules.has(file)) modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context: env.context, identifier: file }));
    return modules.get(file);
  };
  const entry = getModule(path.join(root, 'js', page, 'main.js'));
  await entry.link((s, p) => getModule(path.resolve(path.dirname(p.identifier), s)));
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
  await entry.link((s, p) => get(path.resolve(path.dirname(p.identifier), s)));
  await entry.evaluate();
  return entry.namespace;
}

async function main() {
  const dim = (process.argv[2] || '2x1').split('x').map(Number);
  const out = process.argv[3] || path.join(root, 'bench', 'multiboard.svg');
  const cols = 63, rails = true, pad = 0.9;
  const editor = await loadPage('editor');
  editor.get('miPhaseMeter').fire('click');
  const netlist = editor.saved('wireboard.netlist.v1');

  const env = environment();
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const boardMod = await loadBoardModule(env.context);
  const modules = [];
  for (let r = 0; r < dim[0]; r++) for (let c = 0; c < dim[1]; c++) modules.push({ gc: c, gr: r });
  const board = boardMod.makeBoard({ cols, rails, modules });
  const tr = env.context.translateCircuit(netlist, board, { balanceDensity: 0.6, optimize: true, geometric: true });

  /* X/Y de la vista 2D (js/protoboard/geometry.js), con OX = OY = 0. */
  const b = board, logicalStep = b.colsPerModule, physStep = (b.colsPerModule + 1) * P_UNIT, rows = b.rowsPerModule, mh = (rows - 1 + 2 * pad) * P_UNIT;
  const X = u => {
    let m = u <= 0 ? 0 : Math.floor((u - 1) / logicalStep);
    if (m > b.modules.length - 1) m = b.modules.length - 1;
    return b.modules[m].gc * physStep + (u - m * logicalStep) * P_UNIT;
  };
  const Y = v => {
    if (v < 0) return (v - (b.gridRows - 1) * rows) * P_UNIT;
    if (v >= b.gridRows * rows) return (b.gridRows - 1) * mh + v * P_UNIT;
    const gr = Math.floor(v / rows);
    return (b.gridRows - 1 - gr) * mh + (v - gr * rows) * P_UNIT;
  };

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const dots = [];
  for (const h of b.holes) {
    const x = X(h.x), y = Y(h.y);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    dots.push(`<circle cx="${x}" cy="${y}" r="${h.rail ? 1.5 : 1.2}"/>`);
  }
  const mg = 26;
  minX -= mg; maxX += mg; minY -= mg; maxY += mg;

  /* Contorno de cada placa. */
  const plates = b.modules.map(m => {
    const x0 = m.gc * physStep + P_UNIT * 0.5, y0 = Y(m.gr * rows) - pad * P_UNIT;
    const w = (b.colsPerModule + 1) * P_UNIT, hgt = mh;
    return `<rect x="${x0}" y="${y0}" width="${w}" height="${hgt}" rx="6"/>`;
  });

  const cables = tr.jumpers.map((j, i) => {
    if (!j || !j.path || j.path.length < 2) return '';
    const pts = j.path.map(p => `${X(p.x)},${Y(p.y)}`).join(' ');
    return `<polyline points="${pts}"><title>#${i} ${j.net}</title></polyline>`;
  }).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" width="${(maxX - minX) * 2}" height="${(maxY - minY) * 2}">
<style>
  svg{background:#12161c}
  rect{fill:#1c2129;stroke:#39414d;stroke-width:1.5}
  circle{fill:#5d6875}
  polyline{fill:none;stroke-width:1.9;stroke-linejoin:round;stroke-linecap:round;opacity:.95}
</style>
<g>${plates.join('')}</g>
<g>${dots.join('')}</g>
<g stroke="#e8b04b">${cables}</g>
</svg>`;
  fs.writeFileSync(out, svg);
  console.log(`${path.relative(root, out)}: ${dim[0]}x${dim[1]} · ${b.holes.length} huecos · ${tr.jumpers.length} cables · longitud física ${tr.totalLength}`);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
