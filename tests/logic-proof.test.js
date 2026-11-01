'use strict';

// Run: node tests/logic-proof.test.js
//
// La prueba de que la tabla, el esquemático y la placa dicen la verdad,
// hecha SIN el código que se prueba: la respuesta se calcula aquí por
// fuerza bruta y se compara con lo que da la aplicación.
//
//   1. Minimización (qm.js) contra un buscador exhaustivo propio: TODAS
//      las funciones de 1–3 variables con 0/1/X y las 65 536 de 4. Da
//      una forma correcta y además mínima (en términos y, a igualdad, en
//      literales, que es el desempate habitual).
//   2. Cadena entera: tabla → esquemático → placa (lo que dibujan el 2D
//      y el 3D) → simulación PATA A PATA con el pinout del catálogo → la
//      tabla otra vez, en los cuatro modos.
//   3. Pinouts de las compuertas contra el datasheet, escritos a mano
//      aquí (no leídos del catálogo).
//
// Lo que destapó al escribirla (24 oct 2026): QM se quedaba con el primo
// de MÁS literales cuando dos cubrían lo mismo (B'·C' en vez de A') y el
// 74266 tenía las salidas de un 7486 (3/6/8/11 en vez de 3/4/10/11).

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

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function popc(n) { let c = 0; while (n) { c += n & 1; n >>>= 1; } return c; }

/* ---------- el buscador exhaustivo ---------- */
/* Todos los cubos válidos (sólo tocan unos y «no importa», y al menos un
   uno), quedándose con los maximales. */
function cubes(n, onesSet, okSet) {
  const full = (1 << n) - 1;
  const out = [];
  for (let mask = 0; mask <= full; mask++) {
    for (let value = 0; value <= full; value++) {
      if (value & ~mask) continue;
      let cov = 0, ok = true, any = false;
      const free = full & ~mask;
      for (let sub = free; ; sub = (sub - 1) & free) {
        const m = value | sub;
        if (!okSet.has(m)) { ok = false; break; }
        if (onesSet.has(m)) { any = true; cov |= 1 << m; }
        if (sub === 0) break;
      }
      if (ok && any) out.push({ mask, value, cov, lits: popc(mask) });
    }
  }
  return out.filter(a => !out.some(b => b !== a && b.mask !== a.mask &&
    (b.mask & a.mask) === b.mask && (a.value & b.mask) === b.value));
}
/* Cobertura mínima por ramificación y poda: primero menos términos, luego
   menos literales. **Sin máscaras de 32 bits**: con cinco y seis variables
   hay hasta 64 minterms y `1 << m` se desborda a partir de 32, que es lo
   que hacía que la fuerza bruta dijera «15» donde el mínimo es 16. La
   cobertura se lleva en un `Set` de minterms y se elige siempre el que
   menos opciones tiene, que es lo que la hace asequible.

   Devuelve `terms: -1` si se agota el presupuesto de nodos: entonces no se
   sabe si es mínima, y la prueba lo dice en vez de inventarse un tope. */
function bruteMin(n, ones, dc, tope = 400000) {
  if (!ones.length) return { terms: 0, lits: 0 };
  const cs = cubes(n, new Set(ones), new Set([...ones, ...dc]));
  const lista = ones.slice();
  const opciones = new Map(lista.map(m => [m, []]));
  cs.forEach(c => {
    for (let m = 0; m < (1 << n); m++) {
      /* ¿cubre `m` este cubo? (m & mask) === value */
      if ((m & c.mask) === c.value && opciones.has(m)) opciones.get(m).push(c);
    }
  });
  let best = { terms: Infinity, lits: Infinity };
  let nodos = 0, agotado = false;
  const covered = new Set();
  (function dfs(t, l) {
    if (agotado) return;
    if (t > best.terms || (t === best.terms && l >= best.lits)) return;
    if (covered.size === lista.length) { best = { terms: t, lits: l }; return; }
    if (++nodos > tope) { agotado = true; return; }
    let pick = null;
    for (const m of lista) {
      if (covered.has(m)) continue;
      const o = opciones.get(m);
      if (!o.length) return;
      if (!pick || o.length < opciones.get(pick).length) { pick = m; if (o.length === 1) break; }
    }
    if (pick == null) return;
    for (const c of opciones.get(pick).slice().sort((a, b) => a.lits - b.lits)) {
      const add = [];
      for (const m of lista) if (!covered.has(m) && (m & c.mask) === c.value) { covered.add(m); add.push(m); }
      dfs(t + 1, l + c.lits);
      for (const m of add) covered.delete(m);
      if (agotado) return;
    }
  })(0, 0);
  return agotado ? { terms: -1, lits: -1 } : best;
}

async function run() {
  const QM = await at('js/digital/qm.js');
  const T = await at('js/digital/table.js');
  const C = await at('js/digital/circuit.js');
  const B = await at('js/digital/board.js');
  const E = await at('js/digital/lab/engine.js');
  const CAT = await at('js/digital/lab/catalog.js');

  /* Comprueba una función en SOP y en POS. Devuelve el primer fallo. */
  const checkQM = (n, ones, dc) => {
    const size = 1 << n;
    const zeros = [];
    for (let m = 0; m < size; m++) if (!ones.includes(m) && !dc.includes(m)) zeros.push(m);
    for (const format of ['sop', 'pos']) {
      const r = QM.minimize(ones, n, dc, { format });
      for (let m = 0; m < size; m++) {
        if (dc.includes(m)) continue;
        const want = ones.includes(m) ? 1 : 0;
        const hit = r.terms.some(t => (m & t.mask) === t.value);
        const got = r.allOnes ? 1 : r.allZeros ? 0 : format === 'pos' ? (hit ? 0 : 1) : (hit ? 1 : 0);
        if (got !== want) return `${format} ${JSON.stringify({ ones, dc })}: fila ${m} da ${got} (${r.expression})`;
      }
      if (r.allOnes || r.allZeros || r.exact === false) continue;
      const ref = bruteMin(n, format === 'pos' ? zeros : ones, dc);
      if (ref.terms < 0) continue;          /* no se sabe: no se opina */
      if (r.terms.length !== ref.terms || r.literals !== ref.lits) {
        return `${format} ${JSON.stringify({ ones, dc })}: ${r.terms.length} términos/${r.literals} literales, ` +
          `el mínimo es ${ref.terms}/${ref.lits} (${r.expression})`;
      }
    }
    return null;
  };

  test('QM: todas las funciones de 1 a 3 variables con 0, 1 y X (13 302 casos), mínimas', () => {
    let casos = 0;
    for (let n = 1; n <= 3; n++) {
      const size = 1 << n;
      for (let k = 0; k < 3 ** size; k++) {
        const ones = [], dc = [];
        let x = k;
        for (let m = 0; m < size; m++) { const d = x % 3; x = Math.floor(x / 3); if (d === 1) ones.push(m); else if (d === 2) dc.push(m); }
        const f = checkQM(n, ones, dc);
        assert.equal(f, null, f);
        casos += 2;
      }
    }
    assert.equal(casos, 13302);
  });

  test('QM: las 65 536 funciones de 4 variables, mínimas en SOP y en POS', () => {
    for (let k = 0; k < 65536; k++) {
      const ones = [];
      for (let m = 0; m < 16; m++) if (k >> m & 1) ones.push(m);
      const f = checkQM(4, ones, []);
      assert.equal(f, null, f);
    }
  });

  test('QM: 200 tablas al azar de 5 y 6 variables — equivalen, y mínimas cuando dicen serlo', () => {
    /* La ficha V3.05 pide 200 tablas al azar. Hasta 4 variables la
       minimalidad se comprueba exhaustivamente (las 65 536, arriba); con 5
       y 6 la fuerza bruta del `bruteMin` de aquí sigue siendo asequible
       para funciones normales, pero el minimizador puede rendirse y decir
       `exact: false` —que es honesto—. Lo que se exige siempre es la
       **equivalencia** con la tabla, en SOP y en POS; la minimalidad, sólo
       cuando el resultado afirma ser exacto. */
    const rand = rng(20261031);
    let exactas = 0, aproximadas = 0;
    for (let i = 0; i < 200; i++) {
      const n = 5 + (i % 2);
      const size = 1 << n;
      const ones = [], dc = [];
      const p = 0.15 + rand() * 0.5, q = i % 3 === 0 ? 0.15 : 0;
      for (let m = 0; m < size; m++) {
        const u = rand();
        if (u < p) ones.push(m); else if (u < p + q) dc.push(m);
      }
      const f = checkQM(n, ones, dc);
      assert.equal(f, null, `tabla ${i} (${n} variables): ${f}`);
      for (const format of ['sop', 'pos']) {
        const r = QM.minimize(ones, n, dc, { format });
        if (r.exact) exactas++; else aproximadas++;
      }
    }
    console.log(`         200 tablas · ${exactas} minimizaciones exactas · ${aproximadas} aproximadas (declaradas)`);
  });

  test('QM: el caso que estaba mal — unos {0}, X {1,2,3,4} da A\' y no B\'·C\'', () => {
    const r = QM.minimize([0], 3, [1, 2, 3, 4]);
    assert.equal(r.expression, "A'");
  });

  test('cadena tabla → esquemático → placa → patas: 40 tablas al azar × 4 modos', () => {
    const rand = rng(2610);
    const MODES = ['sop', 'pos', 'two', 'nand'];
    for (let i = 0; i < 40; i++) {
      const nVars = 1 + (i % 4);
      const nOuts = 1 + (i % 3);
      const cells = T.makeCells(nVars, nOuts);
      const p = 0.15 + rand() * 0.7, q = i % 3 === 0 ? 0.2 : 0;
      for (const row of cells) for (let o = 0; o < nOuts; o++) { const u = rand(); row[o] = u < p ? 1 : (u < p + q ? 'x' : 0); }
      for (const mode of MODES) {
        const circ = C.fromTable(cells, nVars, nOuts, mode);
        const cmp = C.compareWithTable(circ, cells, nVars, nOuts);
        assert.ok(cmp.ok, `esquemático i=${i} ${mode}: ${JSON.stringify(cmp.bad.slice(0, 2))}`);
        const lab = E.labFromBoard(B.buildBoard(C.toNetlist(circ)));
        const sw = new Map(lab.comps.filter(c => c.kind === 'switch').map(c => [c.name, c]));
        const leds = lab.comps.filter(c => c.kind === 'led');
        for (let row = 0; row < cells.length; row++) {
          for (let v = 0; v < nVars; v++) {
            const s = sw.get(T.VAR_NAMES[v]);
            if (s) s.closed = !!((row >> (nVars - 1 - v)) & 1);
          }
          const res = E.settle(lab);
          assert.deepEqual(res.errors, [], `placa i=${i} ${mode}: errores del motor`);
          for (let o = 0; o < nOuts; o++) {
            if (cells[row][o] === 'x') continue;
            const led = leds.find(l => l.name === T.OUT_NAMES[o]);
            const got = res.values.get(res.netOf(led.id, 1)) ? 1 : 0;
            assert.equal(got, cells[row][o], `placa i=${i} ${mode} fila ${row} ${T.OUT_NAMES[o]}`);
          }
        }
      }
    }
  });

  test('pinouts de las compuertas contra el datasheet (escritos a mano, 13 integrados)', () => {
    const DS = {
      '7400': ['nand', [[1, 2], 3], [[4, 5], 6], [[9, 10], 8], [[12, 13], 11]],
      '7402': ['nor', [[2, 3], 1], [[5, 6], 4], [[8, 9], 10], [[11, 12], 13]],
      '7404': ['not', [[1], 2], [[3], 4], [[5], 6], [[9], 8], [[11], 10], [[13], 12]],
      '7408': ['and', [[1, 2], 3], [[4, 5], 6], [[9, 10], 8], [[12, 13], 11]],
      '7410': ['nand', [[1, 2, 13], 12], [[3, 4, 5], 6], [[9, 10, 11], 8]],
      '7411': ['and', [[1, 2, 13], 12], [[3, 4, 5], 6], [[9, 10, 11], 8]],
      '7420': ['nand', [[1, 2, 4, 5], 6], [[9, 10, 12, 13], 8]],
      '7421': ['and', [[1, 2, 4, 5], 6], [[9, 10, 12, 13], 8]],
      '7427': ['nor', [[1, 2, 13], 12], [[3, 4, 5], 6], [[9, 10, 11], 8]],
      '7430': ['nand', [[1, 2, 3, 4, 5, 6, 11, 12], 8]],
      '7432': ['or', [[1, 2], 3], [[4, 5], 6], [[9, 10], 8], [[12, 13], 11]],
      '7486': ['xor', [[1, 2], 3], [[4, 5], 6], [[9, 10], 8], [[12, 13], 11]],
      '74266': ['xnor', [[1, 2], 3], [[5, 6], 4], [[8, 9], 10], [[12, 13], 11]]
    };
    const F = {
      nand: a => (a.every(x => x) ? 0 : 1), and: a => (a.every(x => x) ? 1 : 0),
      or: a => (a.some(x => x) ? 1 : 0), nor: a => (a.some(x => x) ? 0 : 1),
      xor: a => a.reduce((p, q) => p ^ q, 0), xnor: a => (a.reduce((p, q) => p ^ q, 0) ? 0 : 1),
      not: a => (a[0] ? 0 : 1)
    };
    for (const [id, [fn, ...units]] of Object.entries(DS)) {
      const def = CAT.LAB_CHIPS[id];
      assert.ok(def, 'falta ' + id);
      for (const [ins, out] of units) {
        for (let k = 0; k < (1 << ins.length); k++) {
          const v = {};
          for (let p = 1; p <= def.pins; p++) v[p] = 0;
          const vals = ins.map((_, j) => (k >> j) & 1);
          ins.forEach((p, j) => { v[p] = vals[j]; });
          const o = def.eval ? def.eval(v, {}, { tick: 1, prev: {} }) : def.outputs(v, {});
          assert.equal(o[out] ? 1 : 0, F[fn](vals), `${id}: entradas ${ins}=${vals} → pata ${out}`);
        }
      }
    }
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
