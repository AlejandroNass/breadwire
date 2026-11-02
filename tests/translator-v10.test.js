'use strict';

/* ============================================================
   breadwire · Traductor v10: rieles por placa, densidad y comprobación
   física independiente
   ------------------------------------------------------------
   Uso:  node tests/translator-v10.test.js

   Cada montaje se comprueba DOS veces:
     · con `verify()` del propio traductor, y
     · con `tests/helpers/physical-check.js`, que sólo mira la placa
       (cada riel une los huecos de SU placa) y no se fía de nada que el
       traductor haya escrito.
   Las dos tienen que estar de acuerdo. Así se cazó el fallo de fondo: con
   dos placas, `verify()` decía «bien» y el circuito real estaba abierto
   (la pila en el riel de una placa, la carga en el de la otra).

   Los circuitos son los REALES de los ejemplos del editor
   (`tests/fixtures/translator-circuits.json`, generado con
   `tools/make-translator-fixtures.cjs`), más `esquema1.json`.
   ============================================================ */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { pathToFileURL } = require('url');
const { physicalCheck } = require('./helpers/physical-check.js');

global.window = global;
eval(fs.readFileSync(path.join(__dirname, '..', 'translator.js'), 'utf8'));
const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'translator-circuits.json'), 'utf8'));

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const LAYOUTS = [[1, 1], [1, 2], [2, 1], [2, 2], [3, 3]];
const DENS = [0.1, 0.3, 0.6, 0.8, 0.95];

/* Ancho de la placa más llena, en columnas locales (sin fuentes). */
function widthOf(tr) {
  let w = 0;
  const spans = new Map();
  tr.placements.forEach(p => {
    if (p.external || /^(battery|vsource|isource|vsource_ac|isource_ac)$/.test(p.type)) return;
    Object.values(p.pins).forEach(h => {
      if (!h || h.rail) return;
      const s = spans.get(h.module || 0);
      if (!s) spans.set(h.module || 0, { lo: h.lx, hi: h.lx });
      else { s.lo = Math.min(s.lo, h.lx); s.hi = Math.max(s.hi, h.lx); }
    });
  });
  spans.forEach(s => { w = Math.max(w, s.hi - s.lo + 1); });
  return w;
}
const modulesUsed = tr => new Set(tr.placements
  .filter(p => p._minCol != null)
  .map(p => Object.values(p.pins).find(Boolean).module || 0)).size;

function bothChecks(nl, board, tr, label) {
  const pc = physicalCheck(nl, board, tr);
  assert.ok(pc.ok, label + ' · placa física: ' + pc.errors.slice(0, 3).join(' | '));
  assert.ok(tr.verify.ok, label + ' · verify: ' + tr.verify.errors.slice(0, 3).join(' | '));
}

(async () => {
  const { makeBoard, modulesRect, railNodeId } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'protoboard', 'board.js')).href);
  const T = (nl, cols, R, C, opts) => {
    const board = makeBoard({ cols, rails: true, modules: modulesRect(R, C) });
    return { board, tr: translateCircuit(nl, board, Object.assign({ geometric: false }, opts || {})) };
  };

  console.log('Traductor v10');

  await test('tablero: cada placa trae sus cuatro rieles y sólo con sus huecos', () => {
    const b = makeBoard({ cols: 30, rails: true, modules: modulesRect(2, 2) });
    for (let mi = 0; mi < 4; mi++) for (const rid of ['top+', 'top-', 'bot-', 'bot+']) {
      const n = b.nodes.get(railNodeId(rid, mi));
      assert.ok(n, 'falta ' + railNodeId(rid, mi));
      assert.ok(n.holes.length > 0);
      assert.ok(n.holes.every(h => h.module === mi && h.node === n.id), railNodeId(rid, mi) + ' tiene huecos de otra placa');
    }
    assert.strictEqual(railNodeId('top+', 0), 'rail-top+', 'la placa 0 conserva el id de siempre');
  });

  await test('una placa: los ids de riel son los de siempre (nada cambia)', () => {
    const b = makeBoard({ cols: 63, rails: true });
    const rails = [...b.nodes.keys()].filter(k => k.startsWith('rail-')).sort();
    assert.deepStrictEqual(rails, ['rail-bot+', 'rail-bot-', 'rail-top+', 'rail-top-']);
  });

  await test('rieles no confundidos: LED, divisor y esquema1 en 5 placas × 5 densidades', () => {
    for (const name of ['led', 'divider', 'esquema1']) for (const [R, C] of LAYOUTS) for (const d of DENS) {
      const { board, tr } = T(F[name], 30, R, C, { balanceDensity: d });
      bothChecks(F[name], board, tr, `${name} ${R}x${C} ${d}`);
      assert.strictEqual(tr.problems.length, 0, tr.problems.join(' | '));
    }
  });

  await test('medidor de desfase repartido en varias placas pequeñas: rieles puenteados entre placas', () => {
    for (const [R, C] of [[1, 2], [2, 1], [2, 2]]) {
      const { board, tr } = T(F.phaseMeter, 30, R, C, { balanceDensity: 0.6 });
      bothChecks(F.phaseMeter, board, tr, `phaseMeter ${R}x${C}`);
      assert.ok(modulesUsed(tr) >= 2, 'el medidor no cabe en una placa de 30: tiene que usar varias');
      /* Toda red con patas en más de una placa necesita al menos un cable
         que cruce de placa (riel con riel o tira con tira): los rieles de
         dos placas no se tocan solos. */
      const mods = {};
      tr.placements.forEach(p => Object.values(p.pins).forEach(h => { if (h && h.net) (mods[h.net] = mods[h.net] || new Set()).add(h.module || 0); }));
      let multi = 0;
      Object.keys(mods).forEach(net => {
        if (mods[net].size < 2) return;
        multi++;
        const crosses = tr.jumpers.some(j => j.net === net && (j.a.hole.module || 0) !== (j.b.hole.module || 0));
        assert.ok(crosses, `${net} tiene patas en ${mods[net].size} placas y ningún cable entre ellas`);
      });
      assert.ok(multi > 0, 'el caso tiene que tener redes repartidas entre placas');
    }
  });

  await test('verify() caza el fallo antiguo: pila en el riel de una placa y carga en el de otra', () => {
    const b = makeBoard({ cols: 30, rails: true, modules: modulesRect(1, 2) });
    const nl = { components: [
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'R1', type: 'resistor', pins: { 1: 'V', 2: 'G' } }], nets: { V: ['BT1.+', 'R1.1'], G: ['BT1.-', 'R1.2'] } };
    const h = id => Object.assign({}, b.holeById(id));
    const r0 = b.nodes.get('rail-top+').holes[0], r1 = b.nodes.get('rail-top+@1').holes[0];
    const g0 = b.nodes.get('rail-bot-').holes[0], g1 = b.nodes.get('rail-bot-@1').holes[0];
    const c1 = 31 + 4, c2 = 31 + 8;   /* columnas de la placa 1 */
    const tr = {
      placements: [
        { ref: 'BT1', type: 'battery', pins: { '+': Object.assign({}, r0, { net: 'V' }), '-': Object.assign({}, g0, { net: 'G' }) } },
        { ref: 'R1', type: 'resistor', pins: { 1: Object.assign(h(c1 + 'j'), { net: 'V' }), 2: Object.assign(h(c2 + 'a'), { net: 'G' }) } }
      ],
      jumpers: [
        { net: 'V', a: { node: 'col' + c1 + '-fj', hole: h(c1 + 'f') }, b: { node: r1.node, hole: r1 } },
        { net: 'G', a: { node: 'col' + c2 + '-ae', hole: h(c2 + 'e') }, b: { node: g1.node, hole: g1 } }
      ]
    };
    const v = verifyTranslation(nl, tr, { V: ['rail-top+', 'rail-top+@1'], G: ['rail-bot-', 'rail-bot-@1'] });
    assert.ok(!v.ok, 'verify tenía que fallar');
    assert.ok(v.errors.some(e => /zonas separadas/.test(e)), v.errors.join(' | '));
    assert.ok(!physicalCheck(nl, b, tr).ok, 'y la comprobación física también');
  });

  await test('verify() caza huecos usados dos veces y cortos por cable', () => {
    const b = makeBoard({ cols: 30, rails: true });
    const nl = { components: [{ ref: 'R1', type: 'resistor', pins: { 1: 'A', 2: 'B' } }, { ref: 'R2', type: 'resistor', pins: { 1: 'B', 2: 'C' } }],
      nets: { A: ['R1.1'], B: ['R1.2', 'R2.1'], C: ['R2.2'] } };
    const h = (id, net) => Object.assign({}, b.holeById(id), { net });
    const tr = {
      placements: [
        { ref: 'R1', type: 'resistor', pins: { 1: h('1a', 'A'), 2: h('5a', 'B') } },
        { ref: 'R2', type: 'resistor', pins: { 1: h('5b', 'B'), 2: h('9a', 'C') } }
      ],
      jumpers: [{ net: 'B', a: { node: 'col5-ae', hole: b.holeById('5c') }, b: { node: 'col9-ae', hole: b.holeById('9a') } }]
    };
    const v = verifyTranslation(nl, tr, {});
    assert.ok(!v.ok);
    assert.ok(v.errors.some(e => /lo usan a la vez/.test(e)), 'hueco doble: ' + v.errors.join(' | '));
    assert.ok(v.errors.some(e => /Corto/.test(e) || /ajena/.test(e)), 'corto por cable: ' + v.errors.join(' | '));
  });

  await test('densidad: el ancho crece con el mando, sin saltos atrás, y nunca reparte entre placas', () => {
    for (const name of ['divider', 'esquema1']) for (const [R, C] of [[1, 1], [2, 2]]) {
      const ws = DENS.map(d => { const { tr } = T(F[name], 30, R, C, { balanceDensity: d }); assert.strictEqual(modulesUsed(tr), 1, name + ' se repartió entre placas'); return widthOf(tr); });
      for (let i = 1; i < ws.length; i++) assert.ok(ws[i] >= ws[i - 1], `${name} ${R}x${C}: ${ws.join(' → ')}`);
      assert.ok(ws[ws.length - 1] > ws[0], `${name}: el mando no hace nada (${ws.join(' → ')})`);
    }
  });

  await test('densidad: 10 % es el ancho compacto y 95 % casi llena la placa', () => {
    const lo = widthOf(T(F.esquema1, 30, 1, 1, { balanceDensity: 0.1 }).tr);
    const hi = widthOf(T(F.esquema1, 30, 1, 1, { balanceDensity: 0.95 }).tr);
    /* Eran 8 columnas hasta V8.14, con las piezas pisándose: un condensador
       de 5 mm se colocaba como si ocupara una fila. Con el cuerpo reservado
       el mismo circuito, en su ajuste más compacto, mide 10. Lo que se
       comprueba —que el mando separa de verdad— sigue igual: 10 contra 27. */
    assert.ok(lo <= 10, 'compacto: ' + lo);
    assert.ok(hi >= 27, 'lleno: ' + hi);
  });

  await test('densidad con el optimizador: también separa un circuito de un solo bloque (LED)', () => {
    const ws = [0.1, 0.6, 0.95].map(d => {
      const { board, tr } = T(F.led, 30, 1, 1, { balanceDensity: d, optimize: true, optimizeIterations: 300 });
      bothChecks(F.led, board, tr, 'led opt ' + d);
      return widthOf(tr);
    });
    assert.ok(ws[0] < ws[1] && ws[1] < ws[2], ws.join(' → '));
  });

  await test('ninguna pieza salta de placa (tampoco con el optimizador)', () => {
    for (const [R, C] of [[1, 2], [2, 2]]) {
      const { board, tr } = T(F.phaseMeter, 30, R, C, { optimize: true, optimizeIterations: 200 });
      bothChecks(F.phaseMeter, board, tr, `phaseMeter opt ${R}x${C}`);
    }
  });

  await test('el cableado nunca gasta más cables que nodos tiene cada red', () => {
    const { tr } = T(F.phaseMeter, 63, 1, 1, {});
    const nodesOf = {};
    tr.placements.forEach(p => Object.values(p.pins).forEach(h => { if (h && h.net) (nodesOf[h.net] = nodesOf[h.net] || new Set()).add(h.node); }));
    const count = {};
    tr.jumpers.forEach(j => { count[j.net] = (count[j.net] || 0) + 1; });
    Object.keys(count).forEach(net => {
      const extraRail = (tr.netRails[net] || []).some(r => !nodesOf[net].has(r)) ? 1 : 0;
      assert.ok(count[net] <= nodesOf[net].size - 1 + extraRail, `${net}: ${count[net]} cables para ${nodesOf[net].size} nodos`);
    });
  });

  await test('determinista: la misma entrada da exactamente el mismo montaje', () => {
    const a = T(F.esquema1, 30, 2, 2, { balanceDensity: 0.7, optimize: true, optimizeIterations: 200 }).tr;
    const b = T(F.esquema1, 30, 2, 2, { balanceDensity: 0.7, optimize: true, optimizeIterations: 200 }).tr;
    const sig = tr => JSON.stringify([tr.placements.map(p => [p.ref, Object.values(p.pins).map(h => h && h.id)]), tr.jumpers.map(j => [j.net, j.a.hole.id, j.b.hole.id])]);
    assert.strictEqual(sig(a), sig(b));
  });

  await test('reparación: una pieza sin sitio se consigue metiendo moviendo otra', () => {
    const b = makeBoard({ cols: 5, rails: false });
    const tr = translateCircuit({
      components: [{ ref: 'R1', type: 'resistor', pins: { 1: 'N9', 2: null } }, { ref: 'D1', type: 'led', pins: { A: 'N1', K: 'N1' } }],
      nets: { N9: ['R1.1'], N1: ['D1.A', 'D1.K'] }
    }, b, {});
    assert.strictEqual(tr.placements.length, 2, tr.problems.join(' | '));
    assert.ok(tr.verify.ok, tr.verify.errors.join(' | '));
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
})();
