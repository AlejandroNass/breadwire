'use strict';

/* Run: node --experimental-vm-modules tests/multiboard.test.js

   El router tiene que rutear sobre la PLACA FÍSICA, no sobre el espacio
   lógico. Con placas apiladas (una encima de otra) el espacio lógico mete
   cada placa en una banda de columnas distinta, así que dos placas
   apiladas solo se tocaban en una esquina: el A* no encontraba camino
   entre ellas y todo cable que cruzara de placa caía en el recorrido en
   L. Al dibujarse, ese L saltaba de una banda a la otra y se veía como un
   latigazo enorme (medido con el medidor de desfase y una placa encima:
   137 px de recorrido para 55 px de recta, con la vuelta entera al
   tablero).

   Aquí se comprueba, en las cuatro disposiciones de placas:
     1) el recorrido es CONTINUO en la placa física: dos celdas seguidas
        están siempre pegadas (nunca un salto de una placa a otra);
     2) ningún cable da un rodeo absurdo medido en la placa física, es
        decir contra el camino más corto que respeta los huecos ocupados.
   Con una sola fila de placas la rejilla física y la lógica coinciden, así
   que (2) es el mismo invariante que ya vigila tests/modules.test.js. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');

async function loadPage(page, stored = []) {
  const env = environment();
  stored.forEach(([key, value]) => env.storage.set(key, value));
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
  env.module = name => modules.get(path.join(root, 'js', page, `${name}.js`)).namespace;
  env.state = env.module('state').state;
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

/* Rejilla física de la placa: cada hueco trae (gc, gr, lx, ly), así que
   la proyección se reconstruye igual que hace el traductor. */
function physicalGrid(board) {
  const cols = board.colsPerModule, rows = board.rowsPerModule;
  let maxGc = 0, maxGr = 0;
  const colOf = new Map(), bandOf = new Map();
  for (const h of board.holes) {
    if (h.gc > maxGc) maxGc = h.gc;
    if (h.gr > maxGr) maxGr = h.gr;
    if (!colOf.has(h.x)) colOf.set(h.x, { gc: h.gc, lx: h.lx });
    const k = h.gc + ':' + h.gr, b = bandOf.get(k);
    if (b === undefined || h.x < b) bandOf.set(k, h.x);
  }
  const gridRows = maxGr + 1, gridCols = maxGc + 1;
  const toPhys = (x, y) => {
    const c = colOf.get(x);
    if (!c) return null;
    const gr = Math.floor(y / rows);
    return { x: c.gc * cols + c.lx, y: (gridRows - 1 - gr) * rows + (y - gr * rows) };
  };
  return { W: gridCols * cols, H: gridRows * rows, toPhys };
}

function checkConfig(boardMod, netlist, modules, label) {
  const env = environment();
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const board = boardMod.makeBoard({ cols: 63, rails: true, modules });
  const tr = env.context.translateCircuit(netlist, board, { balanceDensity: 0.1, optimize: true, geometric: true });
  const grid = physicalGrid(board);
  const phys = p => grid.toPhys(p.x, p.y);

  /* Huecos ocupados por una pata: infranqueables también para el cálculo
     del camino más corto. */
  const blocked = new Set();
  tr.placements.forEach(pl => Object.values(pl.pins).forEach(h => {
    if (h && h.x != null) { const q = grid.toPhys(h.x, h.y); if (q) blocked.add(q.x + '|' + q.y); }
  }));

  const shortestFreePath = (from, to) => {
    const queue = [[from.x, from.y, 0]];
    const seen = new Set([from.x + '|' + from.y]);
    while (queue.length) {
      const [x, y, dist] = queue.shift();
      if (x === to.x && y === to.y) return dist;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 1 || nx > grid.W || ny < 0 || ny > grid.H - 1) continue;
        const key = nx + '|' + ny;
        if (seen.has(key)) continue;
        if (blocked.has(key) && key !== to.x + '|' + to.y) continue;
        seen.add(key);
        queue.push([nx, ny, dist + 1]);
      }
    }
    return null;
  };

  let routed = 0, crossings = 0, worst = 0, worstLabel = '';
  tr.jumpers.forEach((j, i) => {
    if (!j || !j.path || j.path.length < 2) return;
    const cells = j.path.map(phys);
    /* 1) Continuidad FÍSICA: dos celdas seguidas del recorrido están
       pegadas en la placa. Un salto es justo el latigazo del bug. */
    for (let k = 1; k < cells.length; k++) {
      const d = Math.abs(cells[k].x - cells[k - 1].x) + Math.abs(cells[k].y - cells[k - 1].y);
      assert.equal(d, 1,
        `${label}: el cable ${i} (${j.net}) salta ${d} celdas entre ${JSON.stringify(cells[k - 1])} y ${JSON.stringify(cells[k])}: el recorrido no es continuo en la placa física`);
    }
    /* 2) Ni un rodeo absurdo contra el camino más corto que respeta los
       huecos ocupados. */
    const a = phys(j.a.hole), b = phys(j.b.hole);
    let len = 0;
    for (let k = 1; k < cells.length; k++) len += Math.abs(cells[k].x - cells[k - 1].x) + Math.abs(cells[k].y - cells[k - 1].y);
    routed += len;
    const min = shortestFreePath(a, b);
    if (min != null) {
      /* El router no comparte tramos entre cables (aristas duras), así que
         su recorrido puede pasar del camino más corto sin obstáculos: el
         margen es el mismo que vigila modules.test.js (16) más lo que
         aprieta el tráfico al haber varias placas. Antes del arreglo los
         cables que cruzaban de placa se iban a +39, +56 y +80.
         Desde V8.14 los obstáculos son los **cuerpos de verdad** (una pieza
         de 5 mm tapa dos filas, no una), así que en la placa única —la que
         va más apretada, 42 piezas en 63 columnas— el peor desvío medido el
         3 nov es **+44** (cable 30, N15, de 26,7 a 41,9); en 2×1 y 2×2 sigue
         en **+16**. El tope va por configuración y no uno solo: subirlo a 48
         para todas taparía una regresión en las de dos placas, que es justo
         lo que esta prueba vigila. */
      const CAP = { '1x1': 48, '1x2': 48, '2x1': 28, '2x2': 28 }[label] || 28;
      assert.ok(len <= min + CAP,
        `${label}: el cable ${i} (${j.net}) da un rodeo de ${len - min} pasos sobre el camino más corto (${a.x},${a.y} → ${b.x},${b.y})`);
      if (len - min > worst) { worst = len - min; worstLabel = `cable ${i} (${j.net}) ${a.x},${a.y}->${b.x},${b.y} min=${min} len=${len}`; }
    }
    const mods = new Set(j.path.map(p => board.moduleOfCol(p.x).gr + ':' + board.moduleOfCol(p.x).gc));
    if (mods.size > 1) crossings++;
  });
  console.log(`   peor desvío: +${worst} (${worstLabel})`);
  return { routed, crossings, jumpers: tr.jumpers.length, worst };
}

async function run() {
  assert.equal(typeof vm.SourceTextModule, 'function', 'Run with --experimental-vm-modules');
  const editor = await loadPage('editor');
  editor.get('miPhaseMeter').fire('click');
  const netlist = editor.saved('wireboard.netlist.v1');
  const boardMod = await loadBoardModule(environment().context);

  const results = {};
  const rect = (rows, cols) => {
    const out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ gc: c, gr: r });
    return out;
  };
  for (const [rows, cols, label] of [[1, 1, '1x1'], [1, 2, '1x2'], [2, 1, '2x1'], [2, 2, '2x2']]) {
    results[label] = checkConfig(boardMod, netlist, rect(rows, cols), label);
    console.log(`ok - ${label}: ${results[label].jumpers} cables, ${results[label].crossings} cruzan de placa, longitud física ruteada ${results[label].routed}`);
  }

  /* Una sola fila de placas: la rejilla física y la lógica coinciden, así
     que el resultado no puede moverse. Es el seguro de que el arreglo no
     toca nada de lo de antes. */
  /* Cifras del traductor v10 (rieles por placa, árbol mínimo con el riel
     como nodo y cableado elegido entre dos midiendo el ruteo real). Con
     el v9.5 eran 56 puentes y 716 de longitud.
     El 3 nov, al reservar el traductor el cuerpo de cada pieza (V8.14), la
     misma placa pide **58 puentes y 676** de longitud: tres cables más y 20
     de cable, que es lo que cuesta que ninguna pieza se dibuje encima de
     otra. Se congelan aquí los números de hoy; si vuelven a moverse sin
     decirlo, esto se pone rojo. */
  assert.equal(results['1x1'].jumpers, 58, 'el medidor de desfase rutea 58 puentes en una placa');
  assert.equal(results['1x1'].routed, 676, 'la longitud ruteada en una placa no cambia (676)');
  assert.equal(results['1x1'].crossings, 0, 'con una placa no hay cruces de placa');

  /* Con una placa encima el cableado se alarga (hay más superficie y el
     colocador reparte), pero no puede dispararse: antes del arreglo los
     cables que cruzaban de placa doblaban su longitud dibujada. */
  for (const label of ['2x1', '2x2']) {
    const r = results[label];
    assert.ok(r.crossings > 0, `${label}: con placas apiladas tiene que haber cables que crucen de placa`);
    assert.ok(r.routed < results['1x1'].routed * 3,
      `${label}: la longitud física ruteada (${r.routed}) se dispara frente a una sola placa (${results['1x1'].routed})`);
  }
  /* Extremo a extremo: la página 2D de verdad, con una placa encima. Aquí
     entran el tablero que construye configuration.js, el X/Y de geometry.js
     y el dibujo de jumper-rendering.js, así que se comprueba que el
     recorrido continuo llega hasta el SVG y que cada cable sigue entrando
     en su hueco. */
  const phase = [...editor.storage,
    ['wireboard.boardConfig.v1', JSON.stringify({ cols: 63, rails: true, balanceDensity: 0.1, densityV: 10, layoutRows: 2, layoutCols: 1 })]];
  const page = await loadPage('protoboard', phase);
  assert.equal(page.state.board.gridRows, 2, 'la vista 2D construye dos filas de placas');
  assert.equal(page.state.modules.length, 2, 'la vista 2D tiene dos placas');
  const tr2 = page.state.lastTranslation;
  assert.ok(tr2.jumpers.length > 0, 'la página 2D traduce el circuito');
  const jr = page.module('jumper-rendering'), geo = page.module('geometry');
  const grid2 = physicalGrid(page.state.board);
  const lanes = jr.jumperLanes(tr2.jumpers);
  tr2.jumpers.forEach((j, i) => {
    if (!j || !j.path || j.path.length < 2) return;
    for (let k = 1; k < j.path.length; k++) {
      const a = grid2.toPhys(j.path[k - 1].x, j.path[k - 1].y), b = grid2.toPhys(j.path[k].x, j.path[k].y);
      const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      assert.equal(d, 1, `la vista 2D: el cable ${i} (${j.net}) salta ${d} celdas al dibujarse`);
    }
    const d = jr.routedPathD(j, lanes[i]);
    assert.ok(d, `la vista 2D no dibuja el cable ${i}`);
    const m = /^M([-\d.]+),([-\d.]+)/.exec(d);
    const off = Math.hypot(+m[1] - geo.X(j.a.hole.x), +m[2] - geo.Y(j.a.hole.y));
    assert.ok(off <= 4.5, `la vista 2D: el cable ${i} arranca a ${off.toFixed(1)}px de su hueco`);
  });
  console.log(`ok - página 2D con una placa encima: ${tr2.jumpers.length} cables dibujados sin saltos`);

  console.log('Multiboard routing tests passed.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
