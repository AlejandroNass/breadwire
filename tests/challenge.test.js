'use strict';

// Run: node tests/challenge.test.js
//
// Modo reto (plan 06 · N-01). Un reto sólo vale si su solución PASA y dos
// respuestas malas FALLAN con el fallo localizado. Además:
//   · los 10 retos tienen enunciado y pistas en tres idiomas;
//   · la tabla esperada tiene 2^nVars filas y nOuts columnas de 0/1;
//   · el proyecto de arranque es un proyecto válido y con las dimensiones;
//   · el netlist se compara por forma (renombrar R1 no cambia nada);
//   · el progreso se guarda una vez y no se duplica.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const CH = pathToFileURL(path.join(ROOT, 'js', 'challenge.js')).href;
const PM = pathToFileURL(path.join(ROOT, 'js', 'project-model.js')).href;
const TAB = pathToFileURL(path.join(ROOT, 'js', 'digital', 'table.js')).href;
const QM = pathToFileURL(path.join(ROOT, 'js', 'digital', 'qm.js')).href;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

function projectWithTable(table) {
  return { app: 'breadwire', format: 1, kind: 'digital', title: 'Respuesta', digital: { table } };
}

async function run() {
  const C = await import(CH);
  const P = await import(PM);
  const T = await import(TAB);
  const Q = await import(QM);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'ejemplos', 'retos', 'index.json'), 'utf8'));

  test('el banco trae al menos 20 retos con id único', () => {
    assert.ok(Array.isArray(data.items));
    assert.ok(data.items.length >= 20, 'hay ' + data.items.length);
    const ids = data.items.map(x => x.id);
    assert.equal(new Set(ids).size, ids.length, 'ids repetidos');
  });

  /* La fase 6 pide 20 retos y que se puedan corregir solos. Un banco con
     19 avanzados y uno de principiante no es un banco: se exige que cada
     nivel tenga al menos cuatro, que es lo que hace que el filtro del
     selector sirva de algo. */
  test('cada nivel tiene al menos cuatro retos', () => {
    for (const lv of ['beginner', 'intermediate', 'advanced']) {
      const n = data.items.filter(x => x.level === lv).length;
      assert.ok(n >= 4, lv + ' tiene ' + n + ' retos');
    }
  });

  test('todos los retos son válidos y están en tres idiomas', () => {
    for (const ch of data.items) {
      assert.ok(C.isChallenge(ch), 'reto inválido: ' + ch.id);
      for (const lang of ['es', 'en', 'ja']) {
        assert.ok(ch.title[lang], 'title.' + lang + ' en ' + ch.id);
        assert.ok(ch.statement[lang], 'statement.' + lang + ' en ' + ch.id);
      }
      assert.ok(Array.isArray(ch.hints) && ch.hints.length >= 2, 'pistas de ' + ch.id);
      for (const h of ch.hints) {
        assert.ok(h.es && h.en && h.ja, 'pista sin tres idiomas en ' + ch.id);
      }
    }
  });

  test('cada tabla tiene las dimensiones y los valores que declara', () => {
    for (const ch of data.items.filter(x => x.check.type === 'table')) {
      const { nVars, nOuts, cells } = ch.check;
      assert.ok(nVars >= 2 && nVars <= 9, 'nVars de ' + ch.id);
      assert.ok(nOuts >= 1 && nOuts <= 7, 'nOuts de ' + ch.id);
      assert.equal(cells.length, 2 ** nVars, 'filas de ' + ch.id);
      for (const row of cells) {
        assert.equal(row.length, nOuts, 'columnas de ' + ch.id);
        for (const v of row) assert.ok(v === 0 || v === 1, 'valor raro en ' + ch.id);
      }
    }
  });

  test('la solución de cada reto pasa con 1.0', () => {
    for (const ch of data.items.filter(x => x.check.type === 'table')) {
      const table = { v: 1, nVars: ch.check.nVars, nOuts: ch.check.nOuts, impl: 'sop', cells: ch.check.cells.map(r => r.slice()), exprs: [] };
      const r = C.checkChallenge(projectWithTable(table), ch);
      assert.equal(r.ok, true, ch.id + ': ' + JSON.stringify(r.faults.slice(0, 3)));
      assert.equal(r.score, 1, ch.id);
    }
  });

  /* La tabla guardada se recalcula desde la DEFINICIÓN del reto (lo que dice
     el enunciado), fila a fila. Sin esto la prueba de arriba es circular:
     una solución mal copiada se aprobaría a sí misma (pasó con el mux, que
     copiaba B con S = 0 cuando el enunciado dice que ahí copia A).
     Fila i: primera variable = bit más significativo (orden del enunciado). */
  const DEFS = {
    'and-2': ([a, b]) => [a & b],
    'or-2': ([a, b]) => [a | b],
    'xor-2': ([a, b]) => [a ^ b],
    'nand-2': ([a, b]) => [(a & b) ^ 1],
    'mayoria-3': ([a, b, c]) => [a + b + c >= 2 ? 1 : 0],
    'semisumador': ([a, b]) => [a ^ b, a & b],
    'decoder-2a4': ([a, b]) => [0, 1, 2, 3].map(k => (a * 2 + b) === k ? 1 : 0),
    'mux-2a1': ([s, a, b]) => [s ? b : a],
    'paridad-3': ([a, b, c]) => [(a + b + c) % 2],
    'bcd-invalido': ([a, b, c, d]) => [(a * 8 + b * 4 + c * 2 + d) >= 10 ? 1 : 0],
    /* Los diez de V6.07. */
    'and-3': ([a, b, c]) => [a & b & c],
    'or-3': ([a, b, c]) => [a | b | c],
    'nor-2': ([a, b]) => [(a | b) ^ 1],
    'xnor-2': ([a, b]) => [(a ^ b) ^ 1],
    'paridad-4': ([a, b, c, d]) => [(a + b + c + d) % 2 === 0 ? 1 : 0],
    'iguales-2bits': ([a, b, c, d]) => [(a === c && b === d) ? 1 : 0],
    'sumador-completo': ([a, b, c]) => [a ^ b ^ c, (a + b + c) >= 2 ? 1 : 0],
    'mayoria-5': ([a, b, c, d, e]) => [(a + b + c + d + e) >= 3 ? 1 : 0],
    'comparador-2bits': ([a, b, c, d]) => {
      const x = a * 2 + b;
      const y = c * 2 + d;
      return [x > y ? 1 : 0, x === y ? 1 : 0, x < y ? 1 : 0];
    },
    /* Segmentos a·b·c·d·e·f·g, activos a 1, para los dígitos 0 a 9. De 10 a
       15 no se enciende ninguno. La tabla está escrita aquí a mano, del
       dibujo del display, no copiada del fichero. */
    'bcd-7seg': ([a, b, c, d]) => {
      const SEG = [
        '1111110', '0110000', '1101101', '1111001', '0110011',
        '1011011', '1011111', '1110000', '1111111', '1111011'
      ];
      const n = a * 8 + b * 4 + c * 2 + d;
      return (n <= 9 ? SEG[n] : '0000000').split('').map(Number);
    }
  };

  test('la tabla de cada reto coincide con su definición, fila a fila', () => {
    for (const ch of data.items.filter(x => x.check.type === 'table')) {
      const def = DEFS[ch.id];
      assert.ok(def, 'falta la definición de ' + ch.id + ' en DEFS');
      const { nVars, cells } = ch.check;
      for (let i = 0; i < 2 ** nVars; i++) {
        const bits = [];
        for (let j = 0; j < nVars; j++) bits.push((i >> (nVars - 1 - j)) & 1);
        assert.deepEqual(cells[i], def(bits),
          ch.id + ' fila ' + i + ' (' + bits.join('') + '): guardada ' + cells[i] + ', definición ' + def(bits));
      }
    }
  });

  /* ---------- V6.08 · el motor acepta la solución ----------
     Que la tabla esté bien escrita no basta: tiene que ser una función
     que el motor de Digitales sepa construir. Se pide la expresión mínima
     de cada salida —en suma de productos y en producto de sumas— y se
     vuelve a llenar la columna desde esa expresión: tiene que salir la
     misma tabla. Si el motor no la aceptara, esto falla. */
  test('el motor saca la expresión de cada salida y la expresión devuelve la tabla', () => {
    for (const ch of data.items) {
      const { nVars, nOuts, cells } = ch.check;
      for (let o = 0; o < nOuts; o++) {
        for (const fmt of ['sop', 'pos']) {
          const res = T.expressionOf(cells, o, nVars, fmt);
          assert.ok(res && typeof res.expression === 'string' && res.expression.length,
            ch.id + ' salida ' + o + ': el motor no da expresión (' + fmt + ')');
          const col = Array.from({ length: 1 << nVars }, () => [0]);
          T.fillFromExpression(col, 0, nVars, res.expression);
          for (let r = 0; r < cells.length; r++) {
            assert.equal(col[r][0], cells[r][o],
              ch.id + ' salida ' + o + ' fila ' + r + ' (' + fmt + '): «' + res.expression + '» da ' + col[r][0] + ' y la solución ' + cells[r][o]);
          }
        }
      }
    }
  });

  test('los términos minimizados cubren los unos justos y ningún cero', () => {
    for (const ch of data.items) {
      const { nVars, nOuts, cells } = ch.check;
      for (let o = 0; o < nOuts; o++) {
        const res = T.expressionOf(cells, o, nVars, 'sop');
        const unos = cells.map((row, r) => (row[o] === 1 ? r : -1)).filter(r => r >= 0);
        if (res.allZeros) {
          assert.equal(unos.length, 0, ch.id + ' salida ' + o + ': el motor dice constante 0 y hay unos');
          continue;
        }
        if (res.allOnes) {
          assert.equal(unos.length, cells.length, ch.id + ' salida ' + o + ': el motor dice constante 1 y hay ceros');
          continue;
        }
        const cubre = new Set();
        for (const term of res.terms) {
          const pat = Q.impPattern(term, nVars);
          for (let r = 0; r < cells.length; r++) {
            let casa = true;
            for (let j = 0; j < nVars; j++) {
              if (pat[j] === 'x') continue;
              if (((r >> (nVars - 1 - j)) & 1) !== pat[j]) { casa = false; break; }
            }
            if (casa) cubre.add(r);
          }
        }
        assert.equal([...cubre].sort((a, b) => a - b).join(','), unos.join(','),
          ch.id + ' salida ' + o + ': los términos «' + res.expression + '» no cubren exactamente los unos');
      }
    }
  });

  test('dos respuestas malas por reto fallan con la celda localizada', () => {
    for (const ch of data.items.filter(x => x.check.type === 'table')) {
      const base = ch.check.cells.map(r => r.slice());
      const variants = [];
      for (const [r, c] of [[0, 0], [base.length - 1, base[0].length - 1]]) {
        const cells = base.map(row => row.slice());
        cells[r][c] = cells[r][c] ? 0 : 1;
        variants.push(cells);
      }
      for (const cells of variants) {
        const table = { v: 1, nVars: ch.check.nVars, nOuts: ch.check.nOuts, impl: 'sop', cells, exprs: [] };
        const res = C.checkChallenge(projectWithTable(table), ch);
        assert.equal(res.ok, false, ch.id + ' aprobó una tabla mala');
        assert.ok(res.score < 1, ch.id + ' dio 1.0 a una tabla mala');
        assert.ok(res.faults.some(f => f.code === 'CELL'), ch.id + ': falta el fallo CELL');
      }
    }
  });

  test('una tabla con las dimensiones cambiadas no se puntúa a medias', () => {
    const ch = data.items.find(x => x.id === 'and-2');
    let r = C.checkChallenge(projectWithTable({ v: 1, nVars: 3, nOuts: 1, cells: [] }), ch);
    assert.equal(r.ok, false);
    assert.equal(r.faults[0].code, 'N_VARS');
    r = C.checkChallenge(projectWithTable({ v: 1, nVars: 2, nOuts: 2, cells: [] }), ch);
    assert.equal(r.faults[0].code, 'N_OUTS');
    r = C.checkChallenge(projectWithTable({ v: 1, nVars: 2, nOuts: 1, cells: [[0], [0]] }), ch);
    assert.equal(r.faults[0].code, 'ROWS');
  });

  test('sin tabla se dice, no se inventa un aprobado', () => {
    const ch = data.items.find(x => x.id === 'and-2');
    const r = C.checkChallenge({ app: 'breadwire', format: 1, kind: 'digital', digital: {} }, ch);
    assert.equal(r.ok, false);
    assert.equal(r.faults[0].code, 'NO_TABLE');
  });

  test('el proyecto de arranque es válido y tiene la tabla a cero', () => {
    for (const ch of data.items.filter(x => x.check.type === 'table')) {
      const p = C.starterProject(ch);
      assert.ok(P.isProject(p), 'starter inválido: ' + ch.id);
      const t = p.digital.table;
      assert.equal(t.cells.length, 2 ** ch.check.nVars, ch.id);
      assert.equal(t.cells[0].length, ch.check.nOuts, ch.id);
      assert.ok(t.cells.every(row => row.every(v => v === 0)), 'starter no está a cero: ' + ch.id);
      const r = C.checkChallenge(p, ch);
      assert.equal(r.ok, false, 'el arranque no puede aprobar solo: ' + ch.id);
    }
  });

  test('startChallenge escribe el arranque y devuelve la URL del reto', () => {
    const ch = data.items.find(x => x.id === 'xor-2');
    const map = new Map();
    const st = {
      getItem: k => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: k => map.delete(k)
    };
    const out = C.startChallenge(ch, { storage: st, navigate: false });
    assert.equal(out.href, 'digital.html#reto=xor-2');
    assert.ok(map.has('wireboard.digital.table.v1'), 'no escribió la tabla');
    assert.equal(C.challengeIdFromHash('#reto=xor-2'), 'xor-2');
    assert.equal(C.challengeIdFromHash('#otra&reto=a%20b'), 'a b');
    assert.equal(C.challengeKind(ch), 'digital');
    assert.equal(C.pageFor(ch), 'digital.html');
  });

  test('el netlist se compara por tipo/valor/red, no por referencias', () => {
    const ch = {
      id: 'led', title: { es: 'LED' }, statement: { es: 'LED' },
      check: {
        type: 'netlist',
        components: [{ type: 'resistor', value: '220' }, { type: 'led' }, { type: 'vsource' }],
        nets: [
          ['resistor:1', 'led:a'],
          ['resistor:2', 'vsource:+'],
          ['led:c', 'vsource:-']
        ]
      }
    };
    const good = {
      app: 'breadwire', format: 1, kind: 'analog', title: 'LED',
      analog: {
        netlist: {
          components: [
            { ref: 'R9', type: 'resistor', value: '220', pins: { 1: 'n1', 2: 'n2' } },
            { ref: 'D2', type: 'led', pins: { a: 'n1', c: 'n3' } },
            { ref: 'V1', type: 'vsource', pins: { '+': 'n2', '-': 'n3' } }
          ],
          nets: { n1: ['R9.1', 'D2.a'], n2: ['R9.2', 'V1.+'], n3: ['D2.c', 'V1.-'] }
        }
      }
    };
    let r = C.checkChallenge(good, ch);
    assert.equal(r.ok, true, JSON.stringify(r.faults));

    const badValue = JSON.parse(JSON.stringify(good));
    badValue.analog.netlist.components[0].value = '330';
    r = C.checkChallenge(badValue, ch);
    assert.equal(r.ok, false);
    assert.ok(r.faults.some(f => f.code === 'COMPONENTS' && f.missing.includes('resistor|220')));

    const badNet = JSON.parse(JSON.stringify(good));
    badNet.analog.netlist.nets.n2.push('D2.c');
    badNet.analog.netlist.nets.n3 = ['V1.-'];
    r = C.checkChallenge(badNet, ch);
    assert.equal(r.ok, false);
    assert.ok(r.faults.some(f => f.code === 'NETS'));
  });

  test('el progreso se guarda sin duplicados', () => {
    const map = new Map();
    const st = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
    assert.deepEqual(C.completedChallenges(st), []);
    C.markChallengeDone('and-2', st);
    C.markChallengeDone('and-2', st);
    assert.deepEqual(C.completedChallenges(st), ['and-2']);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
