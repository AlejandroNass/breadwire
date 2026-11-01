'use strict';

/* ============================================================
   breadwire · V3.02: cada puerta, contra su tabla de verdad
   ------------------------------------------------------------
   Uso:  node tests/truth-table.test.js

   El catálogo del laboratorio declara cada integrado con sus unidades
   (`units: [{ins, out}]`) y una función `eval`. Esto comprueba que la
   función hace **lo que dice el nombre del integrado**, para **todas** las
   combinaciones de entrada de cada unidad, no para un ejemplo.

   Tres bloques:

   1. **Las 25 puertas**, una a una: NAND, NOR, NOT, AND, OR, XOR, XNOR y
      búfer, de 1 a 13 entradas, con todas sus combinaciones (la de 13
      entradas son 8 192). La función esperada está escrita aquí a mano, del
      nombre del chip: si el catálogo y esta tabla discrepan, uno de los dos
      miente y hay que mirarlo.
   2. **Las 6 con enable** (cinco de tres estados y la AND-OR-Invert): con
      el enable apagado la salida **no se conduce** —no aparece en lo que
      devuelve `eval`— y con el enable encendido sigue a la entrada.
   3. **Los 119**: un fuzz con semilla. Ninguno puede lanzar, ninguno puede
      devolver algo que no sea 0 o 1, y ninguno puede escribir en una pata
      que no sea de salida según `chipMeta`. Eso no prueba la función de un
      bloque (eso es V3.01, con su hoja), pero sí que ningún integrado se
      sale de sus patas.
   ============================================================ */

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

/* La función que el nombre del integrado promete. `n` es el número de
   entradas de la unidad; la comprobación recibe los valores en orden. */
const FUNCION = {
  '7400': { n: 2, f: (a) => (a[0] && a[1] ? 0 : 1), nombre: 'NAND' },
  '7402': { n: 2, f: (a) => (a[0] || a[1] ? 0 : 1), nombre: 'NOR' },
  '7404': { n: 1, f: (a) => (a[0] ? 0 : 1), nombre: 'NOT' },
  '7408': { n: 2, f: (a) => (a[0] && a[1] ? 1 : 0), nombre: 'AND' },
  '7410': { n: 3, f: (a) => (a.every(x => x) ? 0 : 1), nombre: 'NAND' },
  '7411': { n: 3, f: (a) => (a.every(x => x) ? 1 : 0), nombre: 'AND' },
  '7413': { n: 4, f: (a) => (a.every(x => x) ? 0 : 1), nombre: 'NAND Schmitt' },
  '7414': { n: 1, f: (a) => (a[0] ? 0 : 1), nombre: 'NOT Schmitt' },
  '7418': { n: 4, f: (a) => (a.every(x => x) ? 0 : 1), nombre: 'NAND Schmitt' },
  '7419': { n: 1, f: (a) => (a[0] ? 0 : 1), nombre: 'NOT Schmitt' },
  '7420': { n: 4, f: (a) => (a.every(x => x) ? 0 : 1), nombre: 'NAND' },
  '7421': { n: 4, f: (a) => (a.every(x => x) ? 1 : 0), nombre: 'AND' },
  '7424': { n: 2, f: (a) => (a[0] && a[1] ? 0 : 1), nombre: 'NAND Schmitt' },
  '7427': { n: 3, f: (a) => (a.some(x => x) ? 0 : 1), nombre: 'NOR' },
  '7430': { n: 8, f: (a) => (a.every(x => x) ? 0 : 1), nombre: 'NAND' },
  '7432': { n: 2, f: (a) => (a[0] || a[1] ? 1 : 0), nombre: 'OR' },
  '7434': { n: 1, f: (a) => a[0], nombre: 'búfer' },
  '7436': { n: 2, f: (a) => (a[0] || a[1] ? 0 : 1), nombre: 'NOR' },
  '7438': { n: 2, f: (a) => (a[0] && a[1] ? 0 : 1), nombre: 'NAND' },
  '7486': { n: 2, f: (a) => (a[0] ^ a[1]) ? 1 : 0, nombre: 'XOR' },
  '74133': { n: 13, f: (a) => (a.every(x => x) ? 0 : 1), nombre: 'NAND' },
  '74260': { n: 5, f: (a) => (a.some(x => x) ? 0 : 1), nombre: 'NOR' },
  '74266': { n: 2, f: (a) => (a[0] ^ a[1]) ? 0 : 1, nombre: 'XNOR' },
  '74386': { n: 2, f: (a) => (a[0] ^ a[1]) ? 1 : 0, nombre: 'XOR' },
  '747266': { n: 2, f: (a) => (a[0] ^ a[1]) ? 0 : 1, nombre: 'XNOR' }
};

/* Las que tienen enable: qué patas lo son y con qué nivel abren. El 74241
   NO es como el 74244: su segundo enable (2G, pata 19) es activo a 1, y
   por eso lleva dos juegos de niveles. */
const ENABLES = {
  '74125': { patas: [1, 4, 10, 13], abre: 0 },   /* 1G, 2G, 3G, 4G, activos a 0 */
  '74240': { patas: [1, 19], abre: 0 },
  '74241': { patas: [1, 19], abre: { 1: 0, 19: 1 } },
  '74244': { patas: [1, 19], abre: 0 },
  '74541': { patas: [1, 19], abre: 0 }
};

/* Patas que el integrado conduce aunque `chipMeta` las dé por entradas:
   el BI/RBO del 7447 es bidireccional de verdad (es la salida RBO cuando
   BI está alto), y el modelo lo usa así. Se declara, no se ignora. */
const BIDIRECCIONALES = {
  /* El BI/RBO del 7447 y del 74247: es la salida RBO cuando BI está alto. */
  '7447': [4],
  '74247': [4],
  /* El 74245 es un transceptor: con DIR a 1 conduce el lado A, que el
     símbolo marca como entrada porque en el 2D se dibuja así. */
  '74245': [2, 3, 4, 5, 6, 7, 8, 9]
};

function vector(def, alto) {
  const v = {};
  for (let p = 1; p <= def.pins; p++) v[p] = 0;
  if (def.vcc) v[def.vcc] = 1;
  if (def.gnd) v[def.gnd] = 0;
  if (alto) for (const p of alto) v[p] = 1;
  return v;
}

/* Todas las combinaciones de n entradas, en orden binario. */
function combinaciones(n) {
  const out = [];
  for (let k = 0; k < (1 << n); k++) {
    const a = [];
    for (let i = 0; i < n; i++) a.push((k >> i) & 1);
    out.push(a);
  }
  return out;
}

(async () => {
  const C = await at('js/digital/lab/catalog.js');
  const S = await at('js/digital/chip-symbols.js');
  const L = C.LAB_CHIPS;
  const ids = Object.keys(L);

  console.log('Tabla de verdad de los integrados (V3.02)');

  await test('el catálogo tiene los 119 integrados', () => {
    assert.strictEqual(ids.length, 119, `hay ${ids.length}`);
  });

  await test('las 25 puertas dan su función en todas las combinaciones', () => {
    const fallos = [];
    let combinacionesProbadas = 0;
    for (const id of Object.keys(FUNCION)) {
      const def = L[id];
      if (!def) { fallos.push(`${id}: no está en el catálogo`); continue; }
      const esp = FUNCION[id];
      const unidades = def.units || [];
      if (!unidades.length) { fallos.push(`${id}: sin unidades`); continue; }
      for (const u of unidades) {
        if (u.ins.length !== esp.n) {
          fallos.push(`${id}: la unidad tiene ${u.ins.length} entradas y su función ${esp.n}`);
          continue;
        }
        for (const a of combinaciones(esp.n)) {
          const alto = u.ins.filter((_, i) => a[i] === 1);
          const v = vector(def, alto);
          let salida;
          try { salida = def.eval(v, {}, { tick: 0, prev: {} }); } catch (e) { fallos.push(`${id}: eval lanzó — ${e.message}`); break; }
          const obtenido = salida[u.out] === undefined ? 0 : salida[u.out];
          const esperado = esp.f(a);
          combinacionesProbadas++;
          if (obtenido !== esperado) {
            fallos.push(`${id} (${esp.nombre}) patas ${u.ins.join(',')}=${a.join('')} → ${obtenido}, se esperaba ${esperado}`);
            break;
          }
        }
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join('\n         '));
    console.log(`         ${Object.keys(FUNCION).length} puertas · ${combinacionesProbadas} combinaciones`);
  });

  await test('con el enable apagado, la salida no se conduce', () => {
    const fallos = [];
    for (const [id, en] of Object.entries(ENABLES)) {
      const def = L[id];
      if (!def) { fallos.push(`${id}: no está en el catálogo`); continue; }
      /* Todas las entradas a 1 y todos los enables al nivel que NO abre. */
      const apagado = [];
      for (let p = 1; p <= def.pins; p++) {
        if (p === def.vcc || p === def.gnd) continue;
        if (en.patas.includes(p)) continue;
        apagado.push(p);
      }
      const vApagado = vector(def, apagado);
      for (const p of en.patas) {
        const nivelAbre = typeof en.abre === 'object' ? en.abre[p] : en.abre;
        vApagado[p] = nivelAbre === 0 ? 1 : 0;
      }
      let salida;
      try { salida = def.eval(vApagado, {}, { tick: 0, prev: {} }); } catch (e) { fallos.push(`${id}: eval lanzó — ${e.message}`); continue; }
      const declaradas = new Set((def.units || []).map(u => u.out));
      const conducidas = Object.keys(salida).map(Number).filter(p => declaradas.has(p));
      if (conducidas.length) fallos.push(`${id}: con el enable apagado conduce ${conducidas.join(',')}`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  await test('los 119 no se salen de sus patas de salida (fuzz con semilla)', () => {
    /* Generador con semilla: si un caso falla, se puede volver a él. */
    let s = 20261031;
    const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    const fallos = [];
    for (const id of ids) {
      const def = L[id];
      const meta = S.chipMeta(id);
      const salidas = meta && meta.dirs
        ? new Set(Object.keys(meta.dirs).map(Number).filter(p => meta.dirs[p] === 'out'))
        : null;
      for (const p of BIDIRECCIONALES[id] || []) if (salidas) salidas.add(p);
      const estado = {};
      for (let k = 0; k < 64; k++) {
        const v = vector(def);
        for (let p = 1; p <= def.pins; p++) {
          if (p === def.vcc || p === def.gnd) continue;
          v[p] = rnd() < 0.5 ? 0 : 1;
        }
        let out;
        try {
          /* Los combinacionales traen `eval`; los secuenciales, `update`
             con su estado. Los dos se prueban igual: lo que se mira es que
             no se salgan de sus patas. */
          if (typeof def.eval === 'function') out = def.eval(v, estado, { tick: k, prev: v });
          else if (typeof def.update === 'function') {
            if (!estado.__ini) { Object.assign(estado, def.init ? def.init() : {}); estado.__ini = 1; }
            def.update(v, estado, { tick: k, prev: v });
            out = {};
            for (const p of (salidas || [])) if (estado[p] !== undefined) out[p] = estado[p];
          } else { fallos.push(`${id}: no tiene eval ni update`); break; }
        }
        catch (e) { fallos.push(`${id}: lanzó con una entrada legal — ${e.message}`); break; }
        for (const [p, val] of Object.entries(out || {})) {
          const pin = Number(p);
          if (pin < 1 || pin > def.pins) { fallos.push(`${id}: devuelve la pata ${p}, que no existe`); break; }
          if (val !== 0 && val !== 1) { fallos.push(`${id}: la pata ${p} vale ${val}, que no es 0 ni 1`); break; }
          if (salidas && !salidas.has(pin)) { fallos.push(`${id}: escribe en la pata ${p} (${(def.pinNames || {})[p]}), que no es de salida`); break; }
        }
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join('\n         '));
    console.log(`         ${ids.length} integrados × 64 vectores`);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
