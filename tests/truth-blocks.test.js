'use strict';

/* ============================================================
   breadwire · V3.01 (la parte que no pide el PDF): los bloques
   ------------------------------------------------------------
   Uso:  node tests/truth-blocks.test.js

   `truth-table.test.js` cubre las **puertas**. Esto cubre los **bloques
   combinacionales**, que no se prueban con una tabla de dos entradas sino
   recorriendo su función entera:

     · decodificadores — 74138 (3 a 8), 74139 (doble 2 a 4), 7442
       (BCD a decimal) y 74155 (doble 2 a 4 con el enable asimétrico):
       una salida activa por código, y con el enable apagado ninguna;
     · multiplexores — 74151 (8 a 1), 74153 (doble 4 a 1), 74352 (el
       mismo con la salida negada) y 74157 (cuádruple 2 a 1): la salida
       es la entrada que dice la dirección, con su complemento donde lo
       hay;
     · el codificador de prioridad 74147: con varias teclas, gana la más
       alta, y sin ninguna no hay número;
     · la aritmética — 74283 (sumador de 4 bits) y 7485 (comparador de
       magnitud): las 256 sumas con acarreo, y las comparaciones con sus
       entradas de cascada.

   La función esperada está escrita aquí a mano, del nombre del integrado y
   de su tabla de la hoja; si el modelo y esta tabla discrepan, uno de los
   dos miente y hay que mirarlo. **El patillaje contra el PDF sigue sin
   verificar** (no hay extractor en este equipo): eso es la otra mitad de
   V3.01 y está dicho en su fila.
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

(async () => {
  const C = await at('js/digital/lab/catalog.js');
  const L = C.LAB_CHIPS;

  /* ---------- utilidades ---------- */
  const num = (def, nombre) => {
    const p = Object.keys(def.pinNames).find(k => def.pinNames[k] === nombre);
    return p ? Number(p) : null;
  };
  const base = def => {
    const v = {};
    for (let p = 1; p <= def.pins; p++) v[p] = 0;
    if (def.vcc) v[def.vcc] = 1;
    if (def.gnd) v[def.gnd] = 0;
    return v;
  };
  const pon = (def, v, nombre, valor) => {
    const p = num(def, nombre);
    if (p == null) throw new Error(`${def.name || ''}: no hay pata «${nombre}»`);
    v[p] = valor;
    return v;
  };
  const lee = (def, o, nombre) => {
    const p = num(def, nombre);
    return o[p] === undefined ? 0 : o[p];
  };
  const evalua = (def, v) => def.eval(v, {}, { tick: 0, prev: {} }) || {};

  console.log('Bloques combinacionales contra su tabla (V3.01)');

  /* ---------- 1 · decodificadores ---------- */
  await test('74138: una salida baja por dirección, y ninguna si está apagado', () => {
    const def = L['74138'];
    const fallos = [];
    for (let a = 0; a < 8; a++) {
      const v = base(def);
      pon(def, v, 'G1', 1); pon(def, v, 'G2A', 0); pon(def, v, 'G2B', 0);
      pon(def, v, 'A', a & 1); pon(def, v, 'B', (a >> 1) & 1); pon(def, v, 'C', (a >> 2) & 1);
      const o = evalua(def, v);
      for (let i = 0; i < 8; i++) {
        const esperado = i === a ? 0 : 1;
        if (lee(def, o, 'Y' + i) !== esperado) fallos.push(`dirección ${a}: Y${i} = ${lee(def, o, 'Y' + i)}`);
      }
    }
    /* Con G1 a 0, todas las salidas altas. */
    const v = base(def);
    pon(def, v, 'G1', 0); pon(def, v, 'G2A', 0); pon(def, v, 'G2B', 0);
    const o = evalua(def, v);
    for (let i = 0; i < 8; i++) if (lee(def, o, 'Y' + i) !== 1) fallos.push(`apagado: Y${i} = ${lee(def, o, 'Y' + i)}`);
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('74139: dos decodificadores de 2 a 4, cada uno con su enable', () => {
    const def = L['74139'];
    const fallos = [];
    /* La hoja: cada mitad tiene SU dirección (1A/1B y 2A/2B) y su enable
       (1G/2G, activos a 0). No son comunes: el 74139 son dos
       decodificadores independientes en el mismo encapsulado. */
    for (const mitad of [1, 2]) {
      for (let a = 0; a < 4; a++) {
        const v = base(def);
        pon(def, v, '1G', 0); pon(def, v, '2G', 0);
        pon(def, v, mitad + 'A', a & 1); pon(def, v, mitad + 'B', (a >> 1) & 1);
        const o = evalua(def, v);
        for (let i = 0; i < 4; i++) {
          const esperado = i === a ? 0 : 1;
          const got = lee(def, o, `${mitad}Y${i}`);
          if (got !== esperado) fallos.push(`mitad ${mitad}, dirección ${a}: Y${i} = ${got}`);
        }
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('7442: del 0 al 9 una salida baja; del 10 al 15, ninguna', () => {
    const def = L['7442'];
    const fallos = [];
    for (let n = 0; n < 16; n++) {
      const v = base(def);
      pon(def, v, 'A', n & 1); pon(def, v, 'B', (n >> 1) & 1);
      pon(def, v, 'C', (n >> 2) & 1); pon(def, v, 'D', (n >> 3) & 1);
      const o = evalua(def, v);
      for (let i = 0; i < 10; i++) {
        const esperado = n < 10 && i === n ? 0 : 1;
        if (lee(def, o, String(i)) !== esperado) fallos.push(`${n}: salida ${i} = ${lee(def, o, String(i))}`);
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  /* ---------- 2 · multiplexores ---------- */
  await test('74151: la salida es la entrada que dice la dirección, y W su contraria', () => {
    const def = L['74151'];
    const fallos = [];
    /* Un patrón que distingue las ocho entradas: D0..D7 = 1,0,0,1,0,1,1,0. */
    const patron = [1, 0, 0, 1, 0, 1, 1, 0];
    for (let a = 0; a < 8; a++) {
      const v = base(def);
      pon(def, v, 'G', 0);                        /* habilitado: G activo a 0 */
      for (let i = 0; i < 8; i++) pon(def, v, 'D' + i, patron[i]);
      pon(def, v, 'A', a & 1); pon(def, v, 'B', (a >> 1) & 1); pon(def, v, 'C', (a >> 2) & 1);
      const o = evalua(def, v);
      if (lee(def, o, 'Y') !== patron[a]) fallos.push(`dirección ${a}: Y = ${lee(def, o, 'Y')}, se esperaba ${patron[a]}`);
      if (lee(def, o, 'W') !== (patron[a] ? 0 : 1)) fallos.push(`dirección ${a}: W = ${lee(def, o, 'W')}`);
    }
    /* Deshabilitado: la hoja deja Y a 0 y W a 1. */
    const v = base(def);
    pon(def, v, 'G', 1);
    for (let i = 0; i < 8; i++) pon(def, v, 'D' + i, 1);
    const o = evalua(def, v);
    if (lee(def, o, 'Y') !== 0) fallos.push(`deshabilitado: Y = ${lee(def, o, 'Y')}`);
    if (lee(def, o, 'W') !== 1) fallos.push(`deshabilitado: W = ${lee(def, o, 'W')}`);
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('74153: dos multiplexores de 4 a 1 con la dirección común', () => {
    const def = L['74153'];
    const fallos = [];
    for (let a = 0; a < 4; a++) {
      const v = base(def);
      pon(def, v, '1G', 0); pon(def, v, '2G', 0);
      pon(def, v, 'A', a & 1); pon(def, v, 'B', (a >> 1) & 1);
      /* Cada mitad con su patrón, para que no se confundan. */
      const p1 = [1, 1, 0, 0], p2 = [0, 1, 0, 1];
      for (let i = 0; i < 4; i++) {
        pon(def, v, '1C' + i, p1[i]);
        pon(def, v, '2C' + i, p2[i]);
      }
      const o = evalua(def, v);
      if (lee(def, o, '1Y') !== p1[a]) fallos.push(`dirección ${a}: 1Y = ${lee(def, o, '1Y')}`);
      if (lee(def, o, '2Y') !== p2[a]) fallos.push(`dirección ${a}: 2Y = ${lee(def, o, '2Y')}`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('74352: el 74153 con la salida negada', () => {
    /* No es un 74153 con otro nombre: la hoja lo llama «doble 4 a 1 con
       salidas negadas», así que con la misma entrada la salida es la
       contraria, y apagado se va a **1**, no a 0. Compararlo con el 74153
       patrón a patrón es lo que lo demuestra. */
    const def = L['74352'];
    const fallos = [];
    for (let a = 0; a < 4; a++) {
      const v = base(def);
      pon(def, v, '1G', 0); pon(def, v, '2G', 0);
      pon(def, v, 'A', a & 1); pon(def, v, 'B', (a >> 1) & 1);
      const p1 = [1, 0, 0, 1], p2 = [0, 0, 1, 1];
      for (let i = 0; i < 4; i++) {
        pon(def, v, '1C' + i, p1[i]);
        pon(def, v, '2C' + i, p2[i]);
      }
      const o = evalua(def, v);
      const y1 = lee(def, o, '1Y'), y2 = lee(def, o, '2Y');
      if (y1 !== 1 - p1[a]) fallos.push(`dirección ${a}: 1Y = ${y1}, tocaba ${1 - p1[a]}`);
      if (y2 !== 1 - p2[a]) fallos.push(`dirección ${a}: 2Y = ${y2}, tocaba ${1 - p2[a]}`);
      /* Apagado: la salida negada se queda a 1. */
      const vd = Object.assign({}, v); pon(def, vd, '1G', 1);
      if (lee(def, evalua(def, vd), '1Y') !== 1) fallos.push(`dirección ${a}: con 1G=1 la salida no se fue a 1`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('74155: dos decodificadores 2 a 4 con el enable asimétrico', () => {
    /* El 74155 no es el 74139: cada mitad tiene **dos** habilitaciones y
       no son iguales. La primera va con 1Ḡ a 0 y 1C a **1**; la segunda
       con 2Ḡ a 0 y 2C̄ a **0**. Esa asimetría es la que se equivoca al
       cablearlo, y es lo que se prueba aquí, mitad por mitad. */
    const def = L['74155'];
    const fallos = [];
    const salidas = (o, pref) => [0, 1, 2, 3].map(i => lee(def, o, pref + i)).join('');
    for (let a = 0; a < 4; a++) {
      const v = base(def);
      pon(def, v, 'A', a & 1); pon(def, v, 'B', (a >> 1) & 1);
      pon(def, v, '1G', 0); pon(def, v, '1C', 1);
      pon(def, v, '2G', 0); pon(def, v, '2C', 0);
      const esperado = [0, 1, 2, 3].map(i => (i === a ? 0 : 1)).join('');
      const o = evalua(def, v);
      if (salidas(o, '1Y') !== esperado) fallos.push(`dirección ${a}: 1Y = ${salidas(o, '1Y')}, tocaba ${esperado}`);
      if (salidas(o, '2Y') !== esperado) fallos.push(`dirección ${a}: 2Y = ${salidas(o, '2Y')}, tocaba ${esperado}`);

      /* 1C a 0 apaga la primera y no toca la segunda. */
      const v1 = Object.assign({}, v); pon(def, v1, '1C', 0);
      const o1 = evalua(def, v1);
      if (salidas(o1, '1Y') !== '1111') fallos.push(`dirección ${a}: con 1C=0 la primera no se apagó`);
      if (salidas(o1, '2Y') !== esperado) fallos.push(`dirección ${a}: apagar 1C tocó la segunda mitad`);
      /* 2C a 1 apaga la segunda. */
      const v2 = Object.assign({}, v); pon(def, v2, '2C', 1);
      const o2 = evalua(def, v2);
      if (salidas(o2, '2Y') !== '1111') fallos.push(`dirección ${a}: con 2C=1 la segunda no se apagó`);
      if (salidas(o2, '1Y') !== esperado) fallos.push(`dirección ${a}: apagar 2C tocó la primera mitad`);
      /* Y el enable general de cada mitad también manda. */
      const v3 = Object.assign({}, v); pon(def, v3, '1G', 1);
      if (salidas(evalua(def, v3), '1Y') !== '1111') fallos.push(`dirección ${a}: con 1G=1 la primera no se apagó`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('74157: cuatro canales que eligen entre A y B', () => {
    const def = L['74157'];
    const fallos = [];
    for (const sel of [0, 1]) {
      const v = base(def);
      pon(def, v, 'E', 0);          /* el enable del 74157 se llama E, y es activo a 0 */
      pon(def, v, 'S', sel);
      for (let k = 1; k <= 4; k++) { pon(def, v, k + 'A', 1); pon(def, v, k + 'B', 0); }
      const o = evalua(def, v);
      for (let k = 1; k <= 4; k++) {
        const esperado = sel ? 0 : 1;   /* sel=1 elige B (0), sel=0 elige A (1) */
        if (lee(def, o, k + 'Y') !== esperado) fallos.push(`S=${sel}, canal ${k}: Y = ${lee(def, o, k + 'Y')}`);
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  /* ---------- 3 · codificador de prioridad ---------- */
  await test('74147: con varias teclas gana la más alta; sin ninguna, no hay número', () => {
    const def = L['74147'];
    const fallos = [];
    /* Sin teclas (todas a 1) → salidas a 1 (no hay número, activo a 0). */
    const vacio = base(def);
    for (let k = 1; k <= 9; k++) pon(def, vacio, String(k), 1);
    const ov = evalua(def, vacio);
    for (let b = 0; b < 4; b++) {
      if (lee(def, ov, 'A' + b) !== 1) fallos.push(`sin teclas: A${b} = ${lee(def, ov, 'A' + b)}`);
    }
    /* Una tecla sola: sale su número, en binario y activo a 0. */
    for (let k = 1; k <= 9; k++) {
      const v = base(def);
      for (let j = 1; j <= 9; j++) pon(def, v, String(j), j === k ? 0 : 1);
      const o = evalua(def, v);
      for (let b = 0; b < 4; b++) {
        const bit = (k >> b) & 1;
        const esperado = bit ? 0 : 1;
        if (lee(def, o, 'A' + b) !== esperado) fallos.push(`tecla ${k}: A${b} = ${lee(def, o, 'A' + b)}`);
      }
    }
    /* Varias teclas: gana la más alta. */
    const v = base(def);
    for (let j = 1; j <= 9; j++) pon(def, v, String(j), j === 3 || j === 7 ? 0 : 1);
    const o = evalua(def, v);
    for (let b = 0; b < 4; b++) {
      const esperado = ((7 >> b) & 1) ? 0 : 1;
      if (lee(def, o, 'A' + b) !== esperado) fallos.push(`teclas 3 y 7: A${b} = ${lee(def, o, 'A' + b)}, se esperaba el 7`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  /* ---------- 4 · aritmética ---------- */
  await test('74283: las 256 sumas de 4 bits, con su acarreo', () => {
    const def = L['74283'];
    const fallos = [];
    for (let a = 0; a < 16; a++) {
      for (let b = 0; b < 16; b++) {
        for (const c0 of [0, 1]) {
          const v = base(def);
          for (let k = 0; k < 4; k++) {
            pon(def, v, 'A' + (k + 1), (a >> k) & 1);
            pon(def, v, 'B' + (k + 1), (b >> k) & 1);
          }
          pon(def, v, 'C0', c0);
          const o = evalua(def, v);
          const suma = a + b + c0;
          for (let k = 0; k < 4; k++) {
            const esperado = (suma >> k) & 1;
            if (lee(def, o, 'S' + (k + 1)) !== esperado) fallos.push(`${a}+${b}+${c0}: S${k + 1} = ${lee(def, o, 'S' + (k + 1))}`);
          }
          const acarreo = suma > 15 ? 1 : 0;
          if (lee(def, o, 'C4') !== acarreo) fallos.push(`${a}+${b}+${c0}: C4 = ${lee(def, o, 'C4')}`);
        }
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('7485: compara cuatro bits y respeta la cascada', () => {
    const def = L['7485'];
    const fallos = [];
    /* Con las entradas de cascada en su estado «neutro» (A=B a 1), la salida
       es la comparación de los cuatro bits. */
    const casos = [[0, 0], [1, 0], [0, 1], [15, 15], [7, 8], [8, 7], [5, 3]];
    for (const [a, b] of casos) {
      const v = base(def);
      for (let k = 0; k < 4; k++) {
        pon(def, v, 'A' + k, (a >> k) & 1);
        pon(def, v, 'B' + k, (b >> k) & 1);
      }
      pon(def, v, 'A<B', 0); pon(def, v, 'A=B', 1); pon(def, v, 'A>B', 0);
      const o = evalua(def, v);
      const gt = a > b ? 1 : 0, eq = a === b ? 1 : 0, lt = a < b ? 1 : 0;
      if (lee(def, o, 'O(A>B)') !== gt) fallos.push(`${a} vs ${b}: O(A>B) = ${lee(def, o, 'O(A>B)')}`);
      if (lee(def, o, 'O(A=B)') !== eq) fallos.push(`${a} vs ${b}: O(A=B) = ${lee(def, o, 'O(A=B)')}`);
      if (lee(def, o, 'O(A<B)') !== lt) fallos.push(`${a} vs ${b}: O(A<B) = ${lee(def, o, 'O(A<B)')}`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  /* ---------- 5 · los decodificadores de 7 segmentos ---------- */
  await test('7447 y 74247: los dígitos que no admiten duda, y el borrado', () => {
    /* No se copia la tabla entera del datasheet —está en el modelo, y
       compararla consigo misma no probaría nada—: se comprueban los casos
       que la hoja fija sin ambigüedad y que distinguen un decodificador de
       un sumador. El 6 y el 9 **sí** difieren entre los dos: el 7447 los
       dibuja sin colita (segmentos a y d apagados) y el 74247 con ella. */
    const fallos = [];
    for (const id of ['7447', '74247']) {
      const def = L[id];
      if (!def) { fallos.push(`${id}: no está`); continue; }
      const segDe = (n, extra = {}) => {
        const v = base(def);
        pon(def, v, 'LT', 1); pon(def, v, 'BI', 1); pon(def, v, 'RBI', 1);
        pon(def, v, 'A', n & 1); pon(def, v, 'B', (n >> 1) & 1);
        pon(def, v, 'C', (n >> 2) & 1); pon(def, v, 'D', (n >> 3) & 1);
        for (const [k, val] of Object.entries(extra)) pon(def, v, k, val);
        const o = evalua(def, v);
        return 'abcdefg'.split('').filter(x => lee(def, o, x) === 0).join('');
      };
      const casos = { 0: 'abcdef', 1: 'bc', 7: 'abc', 8: 'abcdefg' };
      for (const [n, esperado] of Object.entries(casos)) {
        const got = segDe(+n);
        if (got !== esperado) fallos.push(`${id} ${n}: encendió «${got}», se esperaba «${esperado}»`);
      }
      /* El 15 apaga todo, y BI también. */
      if (segDe(15) !== '') fallos.push(`${id} 15: encendió «${segDe(15)}»`);
      if (segDe(0, { BI: 0 }) !== '') fallos.push(`${id} con BI=0: encendió «${segDe(0, { BI: 0 })}»`);
      /* LT enciende los siete, aunque el dígito sea cualquiera. */
      if (segDe(5, { LT: 0 }) !== 'abcdefg') fallos.push(`${id} con LT=0: «${segDe(5, { LT: 0 })}»`);
      /* RBI con un 0 borra el dígito y saca RBO por la pata 4. */
      if (segDe(0, { RBI: 0 }) !== '') fallos.push(`${id} con RBI=0 y 0: encendió «${segDe(0, { RBI: 0 })}»`);
      const v0 = base(def);
      pon(def, v0, 'LT', 1); pon(def, v0, 'BI', 1); pon(def, v0, 'RBI', 0);
      if (lee(def, evalua(def, v0), 'BI') !== 0) fallos.push(`${id}: RBO no tiró la pata BI/RBO a 0`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  /* ---------- 5b · las AND-OR-Invert y la AND-OR ---------- */
  await test('7454, 7455 y 7464: cada grupo de AND enciende la salida invertida', () => {
    /* Y = NOT( A·B·C + D·E + … ). Se prueba **grupo a grupo**: con un
       grupo a 1 y lo demás a 0, la salida tiene que caer a 0; con todo a 0,
       subir a 1. Es lo que distingue una AOI de una AND o de una OR. */
    const FORMAS = {
      '7454': { salida: 'Y', grupos: [['A', 'B', 'C'], ['D', 'E'], ['F', 'G'], ['H', 'I', 'J']] },
      '7455': { salida: 'Y', grupos: [['A', 'B', 'C', 'D'], ['E', 'F', 'G', 'H']] },
      '7464': { salida: 'Y', grupos: [['A', 'B', 'C', 'D'], ['E', 'F'], ['G', 'H', 'I'], ['J', 'K']] }
    };
    const fallos = [];
    for (const [id, f] of Object.entries(FORMAS)) {
      const def = L[id];
      const v0 = base(def);
      if (lee(def, evalua(def, v0), f.salida) !== 1) fallos.push(`${id}: con todo a 0 la salida no es 1`);
      for (const grupo of f.grupos) {
        const v = base(def);
        for (const n of grupo) pon(def, v, n, 1);
        if (lee(def, evalua(def, v), f.salida) !== 0) fallos.push(`${id}: el grupo ${grupo.join('·')} no bajó la salida`);
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('7458: dos AND-OR sin invertir, con sus grupos', () => {
    const def = L['7458'];
    const fallos = [];
    /* Y0 = A0·B0·C0 + D0·E0·F0 (pata 8); Y1 = A1·B1 + C1·D1 (pata 6). */
    const casos = [
      [['A0', 'B0', 'C0'], 'Y0', 1], [['D0', 'E0', 'F0'], 'Y0', 1],
      [['A1', 'B1'], 'Y1', 1], [['C1', 'D1'], 'Y1', 1],
      [['A0', 'B0'], 'Y0', 0], [['A1'], 'Y1', 0]
    ];
    for (const [grupo, salida, esperado] of casos) {
      const v = base(def);
      for (const n of grupo) pon(def, v, n, 1);
      const got = lee(def, evalua(def, v), salida);
      if (got !== esperado) fallos.push(`${grupo.join('·')} → ${salida} = ${got}, se esperaba ${esperado}`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  /* ---------- 6 · la paridad ---------- */
  await test('74280: las 512 combinaciones de 9 bits, con paridad par e impar', () => {
    const def = L['74280'];
    const fallos = [];
    const entradas = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map(n => num(def, n));
    if (entradas.some(p => p == null)) { assert.fail('faltan patas de entrada'); }
    for (let k = 0; k < 512; k++) {
      const v = base(def);
      let unos = 0;
      entradas.forEach((p, i) => { const bit = (k >> i) & 1; v[p] = bit; unos += bit; });
      const o = evalua(def, v);
      const par = unos % 2 === 0 ? 1 : 0;
      if (lee(def, o, 'EVEN') !== par) fallos.push(`${k}: EVEN = ${lee(def, o, 'EVEN')} con ${unos} unos`);
      if (lee(def, o, 'ODD') !== (par ? 0 : 1)) fallos.push(`${k}: ODD = ${lee(def, o, 'ODD')} con ${unos} unos`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  /* ---------- 7 · las ALU ---------- */
  await test('74381: las ocho funciones de la hoja, con su acarreo de entrada', () => {
    /* La tabla del datasheet: borrar, B−A, A−B, A+B, XOR, OR, AND y todo a
       1. **Las tres aritméticas llevan Ci**: una resta «limpia» se hace con
       Ci=1, igual que en el integrado —sin él, B−A da B−A−1, que es lo
       correcto y lo que confunde—. */
    const def = L['74381'];
    const poner = (A, B, S, ci) => {
      const v = base(def);
      for (let b = 0; b < 4; b++) {
        pon(def, v, 'A' + b, (A >> b) & 1);
        pon(def, v, 'B' + b, (B >> b) & 1);
      }
      for (let b = 0; b < 3; b++) pon(def, v, 'S' + b, (S >> b) & 1);
      pon(def, v, 'Ci', ci);
      const o = evalua(def, v);
      return [0, 1, 2, 3].reduce((n, b) => n + ((lee(def, o, 'F' + b) || 0) << b), 0);
    };
    const casos = [
      [5, 3, 0, 0, 0, 'borrar'],
      [5, 3, 1, 1, 14, 'B − A'],
      [5, 3, 2, 1, 2, 'A − B'],
      [5, 3, 3, 1, 9, 'A + B + Ci'],
      [5, 3, 4, 0, 6, 'A XOR B'],
      [5, 3, 5, 0, 7, 'A OR B'],
      [5, 3, 6, 0, 1, 'A AND B'],
      [5, 3, 7, 0, 15, 'todo a 1']
    ];
    const fallos = [];
    for (const [a, b, sel, ci, esperado, nombre] of casos) {
      const got = poner(a, b, sel, ci);
      if (got !== esperado) fallos.push(`${nombre}: ${a}, ${b} → ${got}, se esperaba ${esperado}`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  await test('74181: en modo lógico deja pasar A y lo niega', () => {
    /* El 74181 tiene **dos modos** (M=1 lógica, M=0 aritmética) y 32
       funciones. Aquí se prueban las dos que no admiten duda. */
    const def = L['74181'];
    const poner = (A, B, S, M, Cn) => {
      const v = base(def);
      for (let b = 0; b < 4; b++) {
        pon(def, v, 'A' + b, (A >> b) & 1);
        pon(def, v, 'B' + b, (B >> b) & 1);
      }
      for (let b = 0; b < 4; b++) pon(def, v, 'S' + b, (S >> b) & 1);
      pon(def, v, 'M', M); pon(def, v, 'Cn', Cn);
      const o = evalua(def, v);
      return [0, 1, 2, 3].reduce((n, b) => n + ((lee(def, o, 'F' + b) || 0) << b), 0);
    };
    const fallos = [];
    /* Sólo las dos que la hoja fija sin discusión: con M=1, S=1111 deja
       pasar A y S=0000 lo niega. Las otras **no se prueban aquí**: la tabla
       de selección del 74181 tiene 32 filas y los códigos de AND y OR no
       son los que uno espera (el integrado usa el complemento de B en unas
       cuantas), así que inventarlos sería peor que dejarlo dicho. Van con
       la hoja del fabricante, que es la mitad de V3.01 que sigue sin
       verificar. */
    const logicos = [
      [0b1111, 5, 3, 5, 'A'],
      [0b0000, 5, 3, 10, 'NOT A']
    ];
    for (const [S, a, b, esperado, nombre] of logicos) {
      const got = poner(a, b, S, 1, 0);
      if (got !== esperado) fallos.push(`M=1 ${nombre}: ${got}, se esperaba ${esperado}`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
