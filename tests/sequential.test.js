'use strict';

/* ============================================================
   breadwire · V3.03: los secuenciales, con su cronograma
   ------------------------------------------------------------
   Uso:  node tests/sequential.test.js

   Un biestable no se prueba con una tabla de verdad: se prueba **en el
   tiempo**. Lo que se exige aquí, para cada familia:

     · **el flanco manda**: el estado sólo cambia en el flanco que dice su
       hoja (subida o bajada), y aguantar el nivel no cambia nada;
     · **reset y preset** dejan la salida en 0 y en 1 sin reloj;
     · **J y K** hacen lo suyo: poner, borrar, conmutar y mantener;
     · **D** copia la entrada en el flanco;
     · **los contadores** recorren su secuencia completa y vuelven a
       empezar (década 0–9, binario 0–15), y su CLR los devuelve a 0.

   Se prueba el motor (`update` con su estado y su `prev`), que es lo que
   ve el laboratorio. El dibujo del cronograma es V3.12.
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

/* Pata cuyo nombre cumple el patrón, o null. */
const pata = (def, re) => {
  const hit = Object.keys(def.pinNames || {}).find(p => re.test(def.pinNames[p]));
  return hit ? Number(hit) : null;
};

function vector(def) {
  const v = {};
  for (let p = 1; p <= def.pins; p++) v[p] = 0;
  if (def.vcc) v[def.vcc] = 1;
  if (def.gnd) v[def.gnd] = 0;
  /* CLR y PRE son activos a 0: en reposo van a 1. Si se quedan a 0, el
     biestable está resetado o puesto y no hay flanco que valga —costó un
     rato darse cuenta: la prueba acusaba al motor de no conmutar—. */
  for (const p of Object.keys(def.pinNames || {})) {
    if (/CLR$|PRE$/.test(def.pinNames[p])) v[Number(p)] = 1;
  }
  return v;
}

/* Lo que el integrado conduce en cada pata: los secuenciales guardan su
   estado con nombres propios (`q1`), así que la única forma honesta de
   leer Q es preguntarle al modelo, igual que hace el motor. */
function leer(def, v, s) {
  if (def.outputs) return def.outputs(v, s) || {};
  if (def.eval) return def.eval(v, s, { tick: 0, prev: {} }) || {};
  return {};
}

/* Un pulso de reloj: `prev` con el nivel de reposo y `v` con el activo.
   Devuelve el vector con el nivel activo ya puesto. */
function pulso(def, s, v, clk, activo, reposo, tick) {
  const prev = Object.assign({}, v, { [clk]: reposo });
  const ahora = Object.assign({}, v, { [clk]: activo });
  def.update(ahora, s, { tick, prev });
  return ahora;
}

/* La familia de cada biestable, con el flanco que dice su hoja. */
const BIESTABLES = [
  { id: '7474', tipo: 'D', flanco: 'subida' },
  { id: '7473', tipo: 'JK', flanco: 'bajada' },
  { id: '7476A', tipo: 'JK', flanco: 'bajada' },
  { id: '74107', tipo: 'JK', flanco: 'bajada' },
  { id: '74109', tipo: 'JK', flanco: 'subida' },
  { id: '74112', tipo: 'JK', flanco: 'bajada' },
  { id: '74113', tipo: 'JK', flanco: 'bajada' },
  { id: '74114', tipo: 'JK', flanco: 'bajada' }
];

/* Contadores con su secuencia. */
const CONTADORES = [
  { id: '74160', modulo: 10, salidas: ['QA', 'QB', 'QC', 'QD'], resetSincrono: false },
  /* El 74163 borra en el flanco, no en cuanto CLR baja: es la diferencia
     con el 74160 y la hoja lo dice. */
  { id: '74163', modulo: 16, salidas: ['QA', 'QB', 'QC', 'QD'], resetSincrono: true },
  /* El 74162 es el hermano de década del 74163: mismo borrado síncrono y
     mismo módulo 10 que el 74160, que borra en el acto. */
  { id: '74162', modulo: 10, salidas: ['QA', 'QB', 'QC', 'QD'], resetSincrono: true },
  /* El 74161 es el binario con borrado asíncrono: el hermano del 74160. */
  { id: '74161', modulo: 16, salidas: ['QA', 'QB', 'QC', 'QD'], resetSincrono: false }
];

(async () => {
  const C = await at('js/digital/lab/catalog.js');
  const L = C.LAB_CHIPS;

  console.log('Secuenciales: flanco, estado, reset y preset (V3.03)');

  await test('cada biestable cambia en su flanco y sólo en su flanco', () => {
    const fallos = [];
    for (const b of BIESTABLES) {
      const def = L[b.id];
      if (!def) { fallos.push(`${b.id}: no está en el catálogo`); continue; }
      const clk = pata(def, /^1?CLK$/);
      const q = pata(def, /^1?Q$/);
      const j = pata(def, /^1?J$/);
      const k = pata(def, /^1?K$/);
      const d = pata(def, /^1?D$/);
      if (!clk || !q) { fallos.push(`${b.id}: sin CLK o sin Q`); continue; }
      const activo = b.flanco === 'subida' ? 1 : 0;
      const reposo = 1 - activo;

      const s = def.init();
      /* Estado de partida: 0. Poner a 1 por la entrada que toque. */
      const v = vector(def);
      if (b.tipo === 'JK') { v[j] = 1; v[k] = 0; } else { v[d] = 1; }
      let actual = pulso(def, s, v, clk, activo, reposo, 1);
      if (leer(def, actual, s)[q] !== 1) { fallos.push(`${b.id}: el primer ${b.flanco === 'subida' ? 'flanco de subida' : 'flanco de bajada'} no puso Q a 1 (Q=${leer(def, actual, s)[q]})`); continue; }

      /* Aguantar el nivel activo no cambia nada, aunque J y K digan otra cosa. */
      if (b.tipo === 'JK') { actual[j] = 0; actual[k] = 1; } else { actual[d] = 0; }
      def.update(actual, s, { tick: 2, prev: Object.assign({}, actual) });
      if (leer(def, actual, s)[q] !== 1) fallos.push(`${b.id}: sin flanco, Q cambió a ${leer(def, actual, s)[q]}`);

      /* El flanco contrario tampoco: hay que volver al reposo y salir. */
      const prev = Object.assign({}, actual, { [clk]: activo });
      const otro = Object.assign({}, actual, { [clk]: reposo });
      def.update(otro, s, { tick: 3, prev });
      if (leer(def, otro, s)[q] !== 1) fallos.push(`${b.id}: el flanco contrario cambió Q a ${leer(def, otro, s)[q]}`);

      /* Y el flanco bueno, otra vez, con J=0/K=1, lo baja. */
      const fin = pulso(def, s, otro, clk, activo, reposo, 4);
      if (leer(def, fin, s)[q] !== 0) fallos.push(`${b.id}: el flanco bueno con J=0,K=1 no bajó Q (Q=${leer(def, fin, s)[q]})`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
    console.log(`         ${BIESTABLES.length} biestables, cada uno en su flanco`);
  });

  await test('JK: mantener, conmutar, poner y borrar', () => {
    const fallos = [];
    for (const b of BIESTABLES.filter(x => x.tipo === 'JK')) {
      const def = L[b.id];
      const clk = pata(def, /^1?CLK$/);
      const q = pata(def, /^1?Q$/);
      const j = pata(def, /^1?J$/);
      const k = pata(def, /^1?K$/);
      const activo = b.flanco === 'subida' ? 1 : 0;
      const reposo = 1 - activo;
      const s = def.init();
      let v = vector(def);
      let tick = 0;

      /* J=K=0: no toca nada (Q se queda en 0). */
      v[j] = 0; v[k] = 0;
      v = pulso(def, s, v, clk, activo, reposo, ++tick);
      if (leer(def, v, s)[q] !== 0) { fallos.push(`${b.id}: con J=K=0 Q pasó a ${leer(def, v, s)[q]}`); continue; }
      /* J=K=1: conmuta a 1. */
      v[j] = 1; v[k] = 1;
      v = pulso(def, s, v, clk, activo, reposo, ++tick);
      if (leer(def, v, s)[q] !== 1) { fallos.push(`${b.id}: con J=K=1 no conmutó a 1 (Q=${leer(def, v, s)[q]})`); continue; }
      /* J=K=1 otra vez: conmuta a 0. */
      v = pulso(def, s, v, clk, activo, reposo, ++tick);
      if (leer(def, v, s)[q] !== 0) { fallos.push(`${b.id}: la segunda conmutación no volvió a 0 (Q=${leer(def, v, s)[q]})`); continue; }
      /* J=1, K=0: pone. */
      v[j] = 1; v[k] = 0;
      v = pulso(def, s, v, clk, activo, reposo, ++tick);
      if (leer(def, v, s)[q] !== 1) fallos.push(`${b.id}: con J=1,K=0 no puso (Q=${leer(def, v, s)[q]})`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  await test('D: copia la entrada en el flanco, no antes', () => {
    const fallos = [];
    for (const b of BIESTABLES.filter(x => x.tipo === 'D')) {
      const def = L[b.id];
      const clk = pata(def, /^1?CLK$/);
      const q = pata(def, /^1?Q$/);
      const d = pata(def, /^1?D$/);
      const activo = b.flanco === 'subida' ? 1 : 0;
      const reposo = 1 - activo;
      const s = def.init();
      let v = vector(def);
      let tick = 0;
      /* D=1 sin flanco: no copia. */
      v[d] = 1;
      def.update(v, s, { tick: ++tick, prev: Object.assign({}, v) });
      if (leer(def, v, s)[q] !== 0) { fallos.push(`${b.id}: copió D sin flanco (Q=${leer(def, v, s)[q]})`); continue; }
      /* Con flanco: copia. */
      v = pulso(def, s, v, clk, activo, reposo, ++tick);
      if (leer(def, v, s)[q] !== 1) { fallos.push(`${b.id}: con flanco no copió D=1 (Q=${leer(def, v, s)[q]})`); continue; }
      /* D=0 y otro flanco: copia el 0. */
      v[d] = 0;
      v = pulso(def, s, v, clk, activo, reposo, ++tick);
      if (leer(def, v, s)[q] !== 0) fallos.push(`${b.id}: con flanco no copió D=0 (Q=${leer(def, v, s)[q]})`);
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  await test('reset y preset mandan sin reloj', () => {
    const fallos = [];
    for (const b of BIESTABLES) {
      const def = L[b.id];
      const clr = pata(def, /^1?CLR$/);
      const pre = pata(def, /^1?PRE$/);
      const q = pata(def, /^1?Q$/);
      if (!q) { fallos.push(`${b.id}: sin Q`); continue; }
      /* El 74113 no tiene borrado: sólo preset. Se prueba lo que tiene. */
      if (!clr && !pre) { fallos.push(`${b.id}: ni CLR ni PRE`); continue; }
      const s = def.init();
      let v = vector(def);
      let tick = 0;
      /* Poner Q a 1 por la vía normal para que el reset tenga algo que borrar. */
      const clk = pata(def, /^1?CLK$/);
      const j = pata(def, /^1?J$/), d = pata(def, /^1?D$/);
      const activo = b.flanco === 'subida' ? 1 : 0;
      if (clk) {
        if (b.tipo === 'JK') { v[j] = 1; v[pata(def, /^1?K$/)] = 0; } else { v[d] = 1; }
        v = pulso(def, s, v, clk, activo, 1 - activo, ++tick);
      }
      if (leer(def, v, s)[q] !== 1) { fallos.push(`${b.id}: no se pudo poner a 1 antes del reset (Q=${leer(def, v, s)[q]})`); continue; }
      /* CLR a 0, sin reloj. */
      let vClr = v;
      if (clr) {
        vClr = Object.assign({}, v, { [clr]: 0 });
        def.update(vClr, s, { tick: ++tick, prev: Object.assign({}, v) });
        if (leer(def, vClr, s)[q] !== 0) { fallos.push(`${b.id}: CLR=0 no bajó Q (Q=${leer(def, vClr, s)[q]})`); continue; }
      }
      /* PRE a 0 (si lo tiene), sin reloj. */
      if (pre) {
        const vPre = Object.assign({}, v, clr ? { [clr]: 1 } : {}, { [pre]: 0 });
        def.update(vPre, s, { tick: ++tick, prev: Object.assign({}, vClr) });
        if (leer(def, vPre, s)[q] !== 1) fallos.push(`${b.id}: PRE=0 no subió Q (Q=${leer(def, vPre, s)[q]})`);
      }
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
    console.log(`         ${BIESTABLES.length} biestables, reset y preset sin reloj`);
  });

  await test('los contadores recorren su secuencia y vuelven a empezar', () => {
    const fallos = [];
    for (const c of CONTADORES) {
      const def = L[c.id];
      if (!def) { fallos.push(`${c.id}: no está en el catálogo`); continue; }
      const clk = pata(def, /^CLK$/);
      const salidas = c.salidas.map(n => pata(def, new RegExp('^' + n + '$')));
      if (!clk || salidas.some(x => !x)) { fallos.push(`${c.id}: faltan patas`); continue; }
      const s = def.init();
      let v = vector(def);
      /* Habilitar la cuenta: ENP, ENT y LOAD altos (LOAD es activo a 0). */
      const enp = pata(def, /^ENP$/), ent = pata(def, /^ENT$/), load = pata(def, /^LOAD$/), clr = pata(def, /^CLR$/);
      if (enp) v[enp] = 1;
      if (ent) v[ent] = 1;
      if (load) v[load] = 1;
      if (clr) v[clr] = 1;
      let tick = 0;
      const valor = (vv) => { const o = leer(def, vv, s); return salidas.reduce((n, p, i) => n + (o[p] ? (1 << i) : 0), 0); };
      const vistos = [];
      /* Un flanco de subida por cada paso de la secuencia. */
      for (let i = 0; i < c.modulo + 2; i++) {
        v = pulso(def, s, v, clk, 1, 0, ++tick);
        vistos.push(valor(v));
      }
      const esperado = [];
      for (let i = 1; i <= c.modulo + 2; i++) esperado.push(i % c.modulo);
      /* El primer pulso puede dejar el contador en 1 (arranca en 0). */
      const desde = vistos[0] === 0 ? 0 : 1;
      const recortado = vistos.slice(0, c.modulo);
      const ok = recortado.every((x, i) => x === (i + desde) % c.modulo);
      if (!ok) fallos.push(`${c.id}: la secuencia salió ${recortado.join(',')} (se esperaba 0..${c.modulo - 1})`);
      /* CLR lo devuelve a 0 — y para distinguir el borrado síncrono del
         asíncrono hay que llegar con la cuenta en algo que no sea 0: si
         está en 0 los dos «aciertan» y la prueba no dice nada. Se carga
         un 5 con LOAD y se mira si CLR=0 borra sin reloj. */
      if (clr && load) {
        const vL = Object.assign({}, v, { [clr]: 1, [load]: 0 });
        [['A', 1], ['B', 0], ['C', 1], ['D', 0]].forEach(([n, bit]) => {
          const p = pata(def, new RegExp('^' + n + '$'));
          if (p) vL[p] = bit;
        });
        const vCinco = pulso(def, s, vL, clk, 1, 0, ++tick);
        const cinco = valor(vCinco);
        if (cinco !== 5) { fallos.push(`${c.id}: la carga de un 5 dio ${cinco}`); continue; }
        const vClr = Object.assign({}, vCinco, { [clr]: 0 });
        def.update(vClr, s, { tick: ++tick, prev: Object.assign({}, vCinco) });
        if (c.resetSincrono) {
          /* Con reloj: es cuando borra. Sin reloj, no. */
          if (valor(vClr) !== 5) fallos.push(`${c.id}: CLR=0 borró sin reloj (${cinco} → ${valor(vClr)})`);
          const vReloj = pulso(def, s, vClr, clk, 1, 0, ++tick);
          if (valor(vReloj) !== 0) fallos.push(`${c.id}: CLR=0 con reloj no lo devolvió a 0 (${valor(vReloj)})`);
        } else if (valor(vClr) !== 0) {
          fallos.push(`${c.id}: CLR=0 no lo devolvió a 0 (${valor(vClr)})`);
        }
      }
    }
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
    console.log(`         ${CONTADORES.map(c => c.id + ' (0–' + (c.modulo - 1) + ')').join(' · ')}`);
  });

  /* ---------- los latches ---------- */
  /* Pata por su nombre exacto (en este fichero se busca con expresión
     regular, que es lo que usa el resto). */
  const porNombre = (def, nombre) => pata(def, new RegExp('^' + nombre + '$'));
  /* `pon` grita si la pata no existe. Callarse fue lo que dejó pasar un
     fallo el 1 nov: el 74137 se llama GL/G2 y no G2A/G2B, así que dos
     `pon` no hicieron nada y la prueba acusó al modelo. */
  const pon = (def, v, nombre, valor) => {
    const p = porNombre(def, nombre);
    if (p == null) throw new Error(`${def.name || 'integrado'}: no hay pata «${nombre}»`);
    v[p] = valor;
    return v;
  };
  await test('7475 y 7477: el latch D es transparente con G y mantiene con G a 0', () => {
    /* Un latch no espera flanco: con la habilitación abierta **copia** y
       con la habilitación cerrada **se queda** con lo último. Es lo que lo
       distingue de un biestable, y lo que hay que probar. */
    const fallos = [];
    const casos = [
      { id: '7475', d: '1D', g: '1G', q: '1Q', qb: '1Qb' },
      { id: '7475', d: '4D', g: '3G', q: '4Q', qb: '4Qb' },
      { id: '7477', d: '1D', g: 'G12', q: '1Q' },
      { id: '7477', d: '4D', g: 'G34', q: '4Q' }
    ];
    for (const c of casos) {
      const def = L[c.id];
      if (!def) { fallos.push(`${c.id}: no está`); continue; }
      const s = def.init();
      let v = vector(def);
      /* Abierto y con D=1: copia. */
      pon(def, v, c.g, 1); pon(def, v, c.d, 1);
      def.update(v, s, { tick: 1, prev: Object.assign({}, v) });
      if (leer(def, v, s)[porNombre(def, c.q)] !== 1) { fallos.push(`${c.id} ${c.q}: con G=1 y D=1 no copió`); continue; }
      /* Cerrado y con D=0: se queda con el 1. */
      const v2 = Object.assign({}, v); pon(def, v2, c.g, 0); pon(def, v2, c.d, 0);
      def.update(v2, s, { tick: 2, prev: Object.assign({}, v) });
      if (leer(def, v2, s)[porNombre(def, c.q)] !== 1) fallos.push(`${c.id} ${c.q}: con G=0 no mantuvo el 1`);
      /* Abierto otra vez: copia el 0. */
      const v3 = Object.assign({}, v2); pon(def, v3, c.g, 1);
      def.update(v3, s, { tick: 3, prev: Object.assign({}, v2) });
      if (leer(def, v3, s)[porNombre(def, c.q)] !== 0) fallos.push(`${c.id} ${c.q}: al reabrir no copió el 0`);
      if (c.qb && leer(def, v3, s)[porNombre(def, c.qb)] !== 1) fallos.push(`${c.id} ${c.qb}: la negada no siguió`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('74279: latch S-R con las entradas activas a 0', () => {
    const def = L['74279'];
    const fallos = [];
    const s = def.init();
    let v = vector(def);
    pon(def, v, '1R', 1); pon(def, v, '1S1', 1); pon(def, v, '1S2', 1);
    /* S a 0 pone; R a 0 borra; con las dos a 1, mantiene. */
    const vS = Object.assign({}, v); pon(def, vS, '1S1', 0);
    def.update(vS, s, { tick: 1, prev: Object.assign({}, v) });
    if (leer(def, vS, s)[porNombre(def, '1Q')] !== 1) fallos.push('S=0 no puso Q a 1');
    const vR = Object.assign({}, vS); pon(def, vR, '1S1', 1); pon(def, vR, '1R', 0);
    def.update(vR, s, { tick: 2, prev: Object.assign({}, vS) });
    if (leer(def, vR, s)[porNombre(def, '1Q')] !== 0) fallos.push('R=0 no bajó Q a 0');
    const vH = Object.assign({}, vR); pon(def, vH, '1R', 1);
    def.update(vH, s, { tick: 3, prev: Object.assign({}, vR) });
    if (leer(def, vH, s)[porNombre(def, '1Q')] !== 0) fallos.push('con S y R a 1 no mantuvo el 0');
    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  await test('74259: latch direccionable — CLR borra y sólo escribe su dirección', () => {
    const def = L['74259'];
    const fallos = [];
    const s = def.init();
    const base0 = vector(def);
    pon(def, base0, 'CLR', 0);
    def.update(base0, s, { tick: 1, prev: Object.assign({}, base0) });
    for (let i = 0; i < 8; i++) {
      if (leer(def, base0, s)[porNombre(def, 'Q' + i)] !== 0) fallos.push(`CLR=0 no borró Q${i}`);
    }
    /* Con CLR a 1 y el enable a 0, D=1 en la dirección 3: sólo Q3. */
    const v = vector(def);
    pon(def, v, 'CLR', 1); pon(def, v, 'E', 0); pon(def, v, 'D', 1);
    pon(def, v, 'A0', 1); pon(def, v, 'A1', 1); pon(def, v, 'A2', 0);
    def.update(v, s, { tick: 2, prev: Object.assign({}, v) });
    const o = leer(def, v, s);
    for (let i = 0; i < 8; i++) {
      const esperado = i === 3 ? 1 : 0;
      if (o[porNombre(def, 'Q' + i)] !== esperado) fallos.push(`Q${i} = ${o[porNombre(def, 'Q' + i)]}, se esperaba ${esperado}`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('74256: dos latches de 4 bits que comparten la dirección', () => {
    /* No espera flanco: es un latch. Con Ē a 0 escribe **sólo** la salida
       direccionada por A0/A1 —eso es lo que lo distingue de un registro de
       4 bits— y cada mitad tiene su propia entrada de datos. CLR̄ borra las
       dos mitades. */
    const def = L['74256'];
    const fallos = [];
    if (!def) { assert.fail('el 74256 no está en el catálogo'); }
    const s = def.init();
    const q = (vv, nombre) => leer(def, vv, s)[porNombre(def, nombre)];
    const direccion = (vv, d) => { pon(def, vv, 'A0', d & 1); pon(def, vv, 'A1', (d >> 1) & 1); return vv; };

    let v = vector(def);
    pon(def, v, 'CLR', 0);
    def.update(v, s, { tick: 1, prev: Object.assign({}, v) });
    for (let i = 0; i < 4; i++) {
      if (q(v, '1Q' + i) !== 0) fallos.push(`CLR=0 no borró 1Q${i}`);
      if (q(v, '2Q' + i) !== 0) fallos.push(`CLR=0 no borró 2Q${i}`);
    }

    /* Un 1 en la dirección 0 y un 0 en la 1: la 0 tiene que seguir a 1. */
    v = vector(def);
    pon(def, v, 'CLR', 1); pon(def, v, 'E', 0);
    pon(def, v, '1D', 1); pon(def, v, '2D', 1);
    direccion(v, 0);
    def.update(v, s, { tick: 2, prev: Object.assign({}, v) });
    const v2 = Object.assign({}, v);
    direccion(v2, 1); pon(def, v2, '1D', 0); pon(def, v2, '2D', 0);
    def.update(v2, s, { tick: 3, prev: Object.assign({}, v) });
    if (q(v2, '1Q0') !== 1) fallos.push('escribir en la dirección 1 pisó 1Q0');
    if (q(v2, '2Q0') !== 1) fallos.push('escribir en la dirección 1 pisó 2Q0');
    if (q(v2, '1Q1') !== 0) fallos.push('1Q1 debía quedarse a 0');
    if (q(v2, '2Q1') !== 0) fallos.push('2Q1 debía quedarse a 0');

    /* Con E a 1 no se escribe nada, aunque cambien D y la dirección. */
    const v3 = Object.assign({}, v2);
    pon(def, v3, 'E', 1); pon(def, v3, '1D', 1); direccion(v3, 2);
    def.update(v3, s, { tick: 4, prev: Object.assign({}, v2) });
    if (q(v3, '1Q2') !== 0) fallos.push('con E=1 escribió de todos modos');
    if (q(v3, '2Q2') !== 0) fallos.push('con E=1 escribió de todos modos en la segunda mitad');

    assert.deepStrictEqual(fallos, [], fallos.join(' | '));
  });

  await test('74298 baja el reloj; 74398 y 74399 lo suben', () => {
    /* Las tres son «multiplexor 2 a 1 con registro», y no son la misma
       pieza: el 298 de ON Semiconductor carga en la transición de ALTO a
       BAJO, y el 398/399 de Motorola son «fully positive edge triggered».
       El 399 además lleva el reloj en la pata 9, no en la 11. Si alguien
       «arregla» el 298 para que suba, esto se pone rojo. */
    const casos = [
      { id: '74298', flanco: 'bajada', negada: false, pataCLK: 11 },
      { id: '74398', flanco: 'subida', negada: true, pataCLK: 11 },
      { id: '74399', flanco: 'subida', negada: false, pataCLK: 9 }
    ];
    const fallos = [];
    const D0 = ['1D0', '2D0', '3D0', '4D0'];
    const D1 = ['1D1', '2D1', '3D1', '4D1'];
    for (const c of casos) {
      const def = L[c.id];
      if (!def) { fallos.push(`${c.id}: no está en el catálogo`); continue; }
      const clk = porNombre(def, 'CLK');
      if (clk !== c.pataCLK) fallos.push(`${c.id}: CLK en la pata ${clk}, su hoja dice ${c.pataCLK}`);
      const activo = c.flanco === 'subida' ? 1 : 0;
      const reposo = 1 - activo;
      const s = def.init();
      const salida = vv => ['1Q', '2Q', '3Q', '4Q']
        .map(n => (leer(def, vv, s)[porNombre(def, n)] ?? 'x')).join('');
      const meter = (vv, nombres, bits) => {
        nombres.forEach((n, i) => pon(def, vv, n, bits[i]));
        return vv;
      };
      /* Un flanco de verdad: nivel de reposo, asentar, nivel activo. */
      const flanco = (base, tick) => {
        const v0 = Object.assign({}, base, { [clk]: reposo });
        def.update(v0, s, { tick, prev: Object.assign({}, v0) });
        const v1 = Object.assign({}, base, { [clk]: activo });
        def.update(v1, s, { tick: tick + 1, prev: Object.assign({}, v0) });
        return v1;
      };

      const v = vector(def);
      meter(v, D0, [1, 0, 1, 0]); meter(v, D1, [0, 1, 0, 1]);
      pon(def, v, 'S', 0);
      const v1 = flanco(v, 1);
      if (salida(v1) !== '1010') fallos.push(`${c.id}: con S=0 no copió D0 (${salida(v1)})`);

      /* Entre flancos es un registro: si D cambia, Q no se mueve. */
      const vh = Object.assign({}, v1);
      meter(vh, D0, [0, 0, 0, 0]);
      def.update(vh, s, { tick: 10, prev: Object.assign({}, v1) });
      if (salida(vh) !== '1010') fallos.push(`${c.id}: siguió a D sin flanco (${salida(vh)})`);

      /* S a 1 elige la otra palabra. */
      const vs = Object.assign({}, vh);
      pon(def, vs, 'S', 1);
      const v2 = flanco(vs, 20);
      if (salida(v2) !== '0101') fallos.push(`${c.id}: con S=1 no copió D1 (${salida(v2)})`);

      /* El 398 saca también la negada; los otros dos no tienen esa pata. */
      const qb = porNombre(def, '1Qb');
      if (c.negada) {
        if (qb == null) fallos.push(`${c.id}: su hoja le da Q̄ y el catálogo no`);
        else if (leer(def, v2, s)[qb] !== 1) fallos.push(`${c.id}: Q̄ no es la negada de Q (Q=0)`);
      } else if (qb != null) {
        fallos.push(`${c.id}: el catálogo le inventa una pata Q̄`);
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join(' | '));
  });

  /* ---------- los registros de desplazamiento ---------- */
  /* Un pulso de reloj de verdad: se pone el nivel de reposo, se asienta y
     se sube. El motor detecta el flanco comparando con `prev`, así que hay
     que darle los dos pasos. */
  const pulsoDe = (def, s, v, pinCLK, reposo = 0, activo = 1, tick = 1) => {
    const v0 = Object.assign({}, v, { [pinCLK]: reposo });
    def.update(v0, s, { tick, prev: Object.assign({}, v0) });
    const v1 = Object.assign({}, v, { [pinCLK]: activo });
    def.update(v1, s, { tick: tick + 1, prev: Object.assign({}, v0) });
    return v1;
  };

  await test('74164: entra por A·B y sale en paralelo, un bit por flanco', () => {
    const def = L['74164'];
    const s = def.init();
    let v = vector(def);
    pon(def, v, 'CLR', 1);
    const q = vv => ['QA', 'QB', 'QC', 'QD', 'QE', 'QF', 'QG', 'QH']
      .map(n => (leer(def, vv, s)[porNombre(def, n)] || 0)).join('');
    /* Se meten 1, 0, 1 y tiene que ir corriendo hacia la derecha. */
    const patron = [1, 0, 1];
    const esperado = ['10000000', '01000000', '10100000'];
    for (let i = 0; i < patron.length; i++) {
      pon(def, v, 'A', patron[i]); pon(def, v, 'B', patron[i]);
      v = pulsoDe(def, s, v, porNombre(def, 'CLK'), 0, 1, i * 2 + 1);
      if (q(v) !== esperado[i]) { assert.fail(`tras ${i + 1} flancos: ${q(v)}, se esperaba ${esperado[i]}`); }
    }
    /* CLR a 0 lo vacía sin reloj. */
    const vc = Object.assign({}, v); pon(def, vc, 'CLR', 0);
    def.update(vc, s, { tick: 20, prev: Object.assign({}, v) });
    if (q(vc) !== '00000000') assert.fail('CLR=0 no vació el registro: ' + q(vc));
  });

  await test('74165: carga en paralelo con SH/LD y suelta por QH', () => {
    const def = L['74165'];
    const s = def.init();
    let v = vector(def);
    pon(def, v, 'CLKINH', 0);
    /* Carga: SH/LD a 0 mete A..H de golpe (H en QH, el extremo de salida). */
    pon(def, v, 'SH/LD', 0);
    /* Patrón 0,1,0,1,0,1,0,1: H=1 y G=0, para que la carga y los dos
       primeros desplazamientos se distingan (1, 0, 1). */
    const letras = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    letras.forEach((n, i) => pon(def, v, n, i % 2 === 1 ? 1 : 0));
    def.update(v, s, { tick: 1, prev: Object.assign({}, v) });
    if (leer(def, v, s)[porNombre(def, 'QH')] !== 1) assert.fail('la carga no puso H (1) en QH');
    /* Desplazar: con SH/LD a 1, cada flanco saca el siguiente por QH. */
    pon(def, v, 'SH/LD', 1);
    const salidas = [];
    for (let i = 0; i < 3; i++) {
      v = pulsoDe(def, s, v, porNombre(def, 'CLK'), 0, 1, 10 + i * 2);
      salidas.push(leer(def, v, s)[porNombre(def, 'QH')]);
    }
    /* Sale G, F, E = 0, 1, 0. */
    if (salidas.join('') !== '010') assert.fail('los bits desplazados fueron ' + JSON.stringify(salidas) + ', se esperaba 0,1,0');
  });

  await test('74194: universal — mantiene, desplaza a los dos lados y carga', () => {
    const def = L['74194'];
    const s = def.init();
    let v = vector(def);
    pon(def, v, 'CLR', 1);
    const q = vv => ['QA', 'QB', 'QC', 'QD'].map(n => (leer(def, vv, s)[porNombre(def, n)] || 0)).join('');
    /* Carga en paralelo: S1=S0=1. */
    pon(def, v, 'S0', 1); pon(def, v, 'S1', 1);
    pon(def, v, 'A', 1); pon(def, v, 'B', 0); pon(def, v, 'C', 1); pon(def, v, 'D', 0);
    v = pulsoDe(def, s, v, porNombre(def, 'CLK'), 0, 1, 1);
    if (q(v) !== '1010') assert.fail('la carga dio ' + q(v));
    /* Mantener: S1=S0=0. */
    pon(def, v, 'S0', 0); pon(def, v, 'S1', 0);
    v = pulsoDe(def, s, v, porNombre(def, 'CLK'), 0, 1, 3);
    if (q(v) !== '1010') assert.fail('con S=00 cambió a ' + q(v));
    /* Desplazar a la derecha: S1=0, S0=1; entra SR=0 → 0101. */
    pon(def, v, 'S0', 1); pon(def, v, 'S1', 0); pon(def, v, 'SR', 0);
    v = pulsoDe(def, s, v, porNombre(def, 'CLK'), 0, 1, 5);
    if (q(v) !== '0101') assert.fail('el desplazamiento a la derecha dio ' + q(v));
    /* Desplazar a la izquierda: S1=1, S0=0; entra SL=1 → 1011. */
    pon(def, v, 'S0', 0); pon(def, v, 'S1', 1); pon(def, v, 'SL', 1);
    v = pulsoDe(def, s, v, porNombre(def, 'CLK'), 0, 1, 7);
    if (q(v) !== '1011') assert.fail('el desplazamiento a la izquierda dio ' + q(v));
  });

  await test('74595: el latch de salida no cambia hasta que llega RCLK', () => {
    const def = L['74595'];
    const s = def.init();
    let v = vector(def);
    pon(def, v, 'SRCLR', 1); pon(def, v, 'OE', 0);
    const q = vv => ['QA', 'QB', 'QC'].map(n => (leer(def, vv, s)[porNombre(def, n)] || 0)).join('');
    /* Meter un 1 por SER y otro 0: el registro se llena, pero la salida
       sigue a 0 hasta que RCLK copia el latch. */
    pon(def, v, 'SER', 1);
    v = pulsoDe(def, s, v, porNombre(def, 'SRCLK'), 0, 1, 1);
    pon(def, v, 'SER', 0);
    v = pulsoDe(def, s, v, porNombre(def, 'SRCLK'), 0, 1, 3);
    if (q(v) !== '000') assert.fail('la salida cambió sin RCLK: ' + q(v));
    /* RCLK copia: QB (el primero que entró) pasa a 1. */
    v = pulsoDe(def, s, v, porNombre(def, 'RCLK'), 0, 1, 5);
    if (q(v) !== '010') assert.fail('tras RCLK la salida es ' + q(v));
  });

  await test('7490: dos relojes, ÷2 en QA y ÷5 en QB..QD', () => {
    /* El 7490 no es un contador de 4 bits con un reloj: son **dos** etapas
       —CKA mueve QA, CKB mueve QB..QD— y encadenarlas es cosa del montaje.
       Se prueban las dos por separado, que es como se enseña. */
    const def = L['7490'];
    const s = def.init();
    const lee = v => ['QA', 'QB', 'QC', 'QD'].map(n => (leer(def, v, s)[porNombre(def, n)] || 0));
    const pulso = (pin, v) => {
      const v0 = Object.assign({}, v, { [pin]: 1 });
      def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
      const v1 = Object.assign({}, v, { [pin]: 0 });
      def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
      return v1;
    };
    const cka = porNombre(def, 'CKA'), ckb = porNombre(def, 'CKB');
    let v = vector(def);
    const qa = [];
    for (let i = 0; i < 4; i++) { v = pulso(cka, v); qa.push(lee(v)[0]); }
    if (qa.join('') !== '1010') assert.fail('CKA no divide por 2: ' + qa.join(''));
    /* La etapa de ÷5 va 1,2,3,4,0 y vuelve. */
    let v2 = vector(def);
    const cuenta = [];
    for (let i = 0; i < 5; i++) {
      v2 = pulso(ckb, v2);
      const [a, b, c, d] = lee(v2);
      cuenta.push(b + 2 * c + 4 * d);
    }
    if (cuenta.join(',') !== '1,2,3,4,0') assert.fail('CKB no cuenta 1..4 y vuelve a 0: ' + cuenta.join(','));
  });

  await test('74192 y 74193: sube con UP, baja con DOWN, carga y borra', () => {
    /* Los dos tienen **dos relojes** —UP y DOWN— y una carga asíncrona.
       La diferencia es el módulo: el 74192 cuenta de 0 a 9 y el 74193 de 0
       a 15. Se prueba el ciclo entero y la vuelta. */
    const fallos = [];
    for (const [id, modulo] of [['74192', 10], ['74193', 16]]) {
      const def = L[id];
      if (!def) { fallos.push(`${id}: no está`); continue; }
      const s = def.init();
      const val = v => ['QA', 'QB', 'QC', 'QD']
        .reduce((n, nombre, i) => n + ((leer(def, v, s)[porNombre(def, nombre)] || 0) << i), 0);
      const pulso = (pin, v) => {
        const v0 = Object.assign({}, v, { [pin]: 0 });
        def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
        const v1 = Object.assign({}, v, { [pin]: 1 });
        def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
        return v1;
      };
      const up = porNombre(def, 'UP'), down = porNombre(def, 'DOWN');
      let v = vector(def);
      /* Ojo: el CLR del 74192/74193 es **activo a 1**, al revés que el de
         los biestables, y `vector()` lo deja a 1 por costumbre. Aquí se
         pone a 0 a mano. */
      pon(def, v, 'CLR', 0);
      pon(def, v, 'LOAD', 1);
      /* Tres pulsos de subida: 1, 2, 3. */
      for (let i = 1; i <= 3; i++) {
        v = pulso(up, v);
        if (val(v) !== i) { fallos.push(`${id}: tras ${i} UP vale ${val(v)}`); break; }
      }
      /* Uno de bajada: 2. */
      v = pulso(down, v);
      if (val(v) !== 2) fallos.push(`${id}: tras DOWN vale ${val(v)}`);
      /* Carga asíncrona de 7 (A=1, B=1, C=1, D=0). */
      const vl = Object.assign({}, v);
      pon(def, vl, 'LOAD', 0);
      [['A', 1], ['B', 1], ['C', 1], ['D', 0]].forEach(([n, bit]) => pon(def, vl, n, bit));
      def.update(vl, s, { tick: 3, prev: Object.assign({}, v) });
      if (val(vl) !== 7) fallos.push(`${id}: la carga dio ${val(vl)}`);
      /* Borrado asíncrono. */
      const vc = Object.assign({}, vl);
      pon(def, vc, 'LOAD', 1); pon(def, vc, 'CLR', 1);
      def.update(vc, s, { tick: 4, prev: Object.assign({}, vl) });
      if (val(vc) !== 0) fallos.push(`${id}: CLR no borró (${val(vc)})`);
      /* El módulo: desde modulo−1, un pulso más vuelve a 0. */
      const vm = Object.assign({}, vc);
      /* El valor de partida es el último del módulo: 9 en el 74192 (A y D)
         y 15 en el 74193 (las cuatro). */
      const ultimo = modulo - 1;
      [['A', 0], ['B', 1], ['C', 2], ['D', 3]].forEach(([n, bit]) => pon(def, vm, n, (ultimo >> bit) & 1));
      pon(def, vm, 'CLR', 0); pon(def, vm, 'LOAD', 0);
      def.update(vm, s, { tick: 5, prev: Object.assign({}, vc) });
      let v9 = Object.assign({}, vm); pon(def, v9, 'LOAD', 1);
      def.update(v9, s, { tick: 6, prev: Object.assign({}, vm) });
      const desde = val(v9);
      if (desde !== modulo - 1) { fallos.push(`${id}: la carga del último valor dio ${desde} y tocaba ${modulo - 1}`); continue; }
      const vf = pulso(up, v9);
      const esperado = (desde + 1) % modulo;
      if (val(vf) !== esperado) fallos.push(`${id}: desde ${desde}, un pulso dio ${val(vf)} y tocaba ${esperado}`);
    }
    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('74190 y 74191: sube, baja, carga y avisa por los dos lados', () => {
    /* El mismo contador con otro módulo: el 190 cuenta 0–9 y el 191 0–15.
       Una sola pata manda el sentido (D/U alto = cuenta abajo), CTEN̄ a 0
       habilita y LOAD̄ carga A–D sin esperar reloj.
       Los dos avisos dependen del sentido: MAX/MIN y RCŌ marcan el FINAL
       de la cuenta, que subiendo es el máximo y bajando es el **cero**.
       Escribir «MAX/MIN alto en el máximo» y dejarlo ahí es el error
       fácil: en bajada el integrado avisa al llegar a 0, no al salir. */
    const casos = [
      { id: '74190', mod: 10 },
      { id: '74191', mod: 16 }
    ];
    const fallos = [];
    for (const c of casos) {
      const def = L[c.id];
      if (!def) { fallos.push(`${c.id}: no está en el catálogo`); continue; }
      const clk = porNombre(def, 'CLK');
      const s = def.init();
      const leerBit = (vv, nombre) => leer(def, vv, s)[porNombre(def, nombre)] || 0;
      const valor = vv => leerBit(vv, 'QA') | (leerBit(vv, 'QB') << 1) | (leerBit(vv, 'QC') << 2) | (leerBit(vv, 'QD') << 3);
      const subir = vv => {
        const v0 = Object.assign({}, vv, { [clk]: 0 });
        def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
        const v1 = Object.assign({}, vv, { [clk]: 1 });
        def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
        return v1;
      };
      /* Los avisos, valor a valor: MAX/MIN alto y RCŌ bajo en el final. */
      const recorrido = (vv, final) => {
        const mm = leerBit(vv, 'MAX/MIN');
        const rco = leerBit(vv, 'RCO');
        const v = valor(vv);
        if (mm !== (v === final ? 1 : 0)) fallos.push(`${c.id}: con la cuenta en ${v}, MAX/MIN = ${mm}`);
        if (rco !== (v === final ? 0 : 1)) fallos.push(`${c.id}: con la cuenta en ${v}, RCO = ${rco}`);
      };

      /* Subiendo desde 0: 1, 2 … módulo−1 y vuelta a 0. */
      const base = vector(def);
      pon(def, base, 'LOAD', 1); pon(def, base, 'CTEN', 0); pon(def, base, 'D/U', 0);
      let v = Object.assign({}, base);
      def.update(v, s, { tick: 0, prev: Object.assign({}, v) });
      const subida = [];
      for (let i = 0; i < c.mod; i++) { v = subir(v); subida.push(valor(v)); recorrido(v, c.mod - 1); }
      const esperadoSubida = Array.from({ length: c.mod }, (_, i) => (i + 1) % c.mod);
      if (subida.join(',') !== esperadoSubida.join(',')) {
        fallos.push(`${c.id}: subiendo dio ${subida.join(',')} y tocaba ${esperadoSubida.join(',')}`);
      }

      /* Bajando desde 0: primero al último valor y luego hacia abajo. */
      const vb = Object.assign({}, base); pon(def, vb, 'D/U', 1);
      def.update(vb, s, { tick: 3, prev: Object.assign({}, vb) });
      const bajada = [];
      let vd = vb;
      for (let i = 0; i < c.mod; i++) { vd = subir(vd); bajada.push(valor(vd)); recorrido(vd, 0); }
      const esperadoBajada = Array.from({ length: c.mod }, (_, i) => (c.mod - 1 - i) % c.mod);
      if (bajada.join(',') !== esperadoBajada.join(',')) {
        fallos.push(`${c.id}: bajando dio ${bajada.join(',')} y tocaba ${esperadoBajada.join(',')}`);
      }

      /* CTEN a 1: el reloj no mueve la cuenta. */
      const ve = Object.assign({}, vd); pon(def, ve, 'CTEN', 1);
      const vq = subir(ve);
      if (valor(vq) !== valor(vd)) fallos.push(`${c.id}: con CTEN=1 siguió contando (${valor(vd)} → ${valor(vq)})`);

      /* LOAD̄ carga al momento, sin reloj, y mientras está a 0 la salida
         sigue a A–D (no es una carga de un flanco). */
      const vl = Object.assign({}, vq); pon(def, vl, 'CTEN', 0); pon(def, vl, 'LOAD', 0);
      [['A', 1], ['B', 0], ['C', 1], ['D', 0]].forEach(([n, bit]) => pon(def, vl, n, bit));
      def.update(vl, s, { tick: 4, prev: Object.assign({}, vq) });
      if (valor(vl) !== 5) fallos.push(`${c.id}: LOAD=0 con A–D=0101 dio ${valor(vl)}`);
      const vl2 = Object.assign({}, vl);
      [['A', 1], ['B', 1], ['C', 0], ['D', 0]].forEach(([n, bit]) => pon(def, vl2, n, bit));
      def.update(vl2, s, { tick: 5, prev: Object.assign({}, vl) });
      if (valor(vl2) !== 3) fallos.push(`${c.id}: con LOAD=0 no siguió a A–D (${valor(vl2)})`);
    }
    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join(' | '));
  });

  await test('74169 y 74669: arriba/abajo con las dos habilitaciones y RCO', () => {
    /* El hermano del 74190 con otras patas y otras costumbres: aquí las
       habilitaciones ENP̄ y ENT̄ son **activas a 0** (al revés que en la
       familia del 74160), LOAD̄ es **síncrona** —carga en el flanco, no
       en cuanto baja— y RCŌ baja en el final de la cuenta **sólo si ENT̄
       está a 0**, que es lo que permite encadenarlos. */
    const casos = [
      { id: '74169', mod: 16 },
      { id: '74669', mod: 16 },
      /* El 74168 es el de década: mismos 16 estados, pero sólo 0–9 son
         BCD y fuera de ahí el chip real no salta a 0 (su tabla está en
         `NEXT168_UP`/`NEXT168_DOWN`, leída de los vectores del probador). */
      { id: '74168', mod: 10 }
    ];
    const fallos = [];
    for (const c of casos) {
      const def = L[c.id];
      if (!def) { fallos.push(`${c.id}: no está en el catálogo`); continue; }
      const clk = porNombre(def, 'CLK');
      const s = def.init();
      const bit = (vv, n) => leer(def, vv, s)[porNombre(def, n)] || 0;
      const valor = vv => bit(vv, 'QA') | (bit(vv, 'QB') << 1) | (bit(vv, 'QC') << 2) | (bit(vv, 'QD') << 3);
      const subir = vv => {
        const v0 = Object.assign({}, vv, { [clk]: 0 });
        def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
        const v1 = Object.assign({}, vv, { [clk]: 1 });
        def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
        return v1;
      };
      const paso = (vv, n) => { let x = vv; for (let i = 0; i < n; i++) x = subir(x); return x; };
      const base = vector(def);
      pon(def, base, 'LOAD', 1); pon(def, base, 'ENP', 0); pon(def, base, 'ENT', 0);

      /* Subiendo desde 0: 1 … 15 y vuelta a 0. */
      let v = Object.assign({}, base); pon(def, v, 'U/D', 1);
      def.update(v, s, { tick: 0, prev: Object.assign({}, v) });
      const subida = [];
      for (let i = 0; i < c.mod; i++) { v = subir(v); subida.push(valor(v)); }
      const esperado = Array.from({ length: c.mod }, (_, i) => (i + 1) % c.mod);
      if (subida.join(',') !== esperado.join(',')) fallos.push(`${c.id}: subiendo dio ${subida.join(',')}`);

      /* Bajando desde 0 (la cuenta está en 0): 15, 14 … y vuelta al 15. */
      let vd = Object.assign({}, v); pon(def, vd, 'U/D', 0);
      def.update(vd, s, { tick: 10, prev: Object.assign({}, v) });
      const bajada = [];
      for (let i = 0; i < c.mod; i++) { vd = subir(vd); bajada.push(valor(vd)); }
      const esperadoBajada = Array.from({ length: c.mod }, (_, i) => (c.mod - 1 - i) % c.mod);
      if (bajada.join(',') !== esperadoBajada.join(',')) fallos.push(`${c.id}: bajando dio ${bajada.join(',')}`);
      /* RCŌ en el 0 bajando (la cuenta acaba de llegar ahí). */
      if (valor(vd) !== 0) fallos.push(`${c.id}: la bajada no terminó en 0 (${valor(vd)})`);
      else if (bit(vd, 'RCO') !== 0) fallos.push(`${c.id}: RCŌ no bajó en 0 bajando`);

      /* Congelar en un valor que no sea 0, que si no el «no cambia» no
         dice nada: se sube a 3 y se prueba cada habilitación por su lado. */
      let vf = Object.assign({}, vd); pon(def, vf, 'U/D', 1);
      vf = paso(vf, 3);
      if (valor(vf) !== 3) fallos.push(`${c.id}: no llegó a 3 para probar la habilitación (${valor(vf)})`);
      for (const [n, otro] of [['ENP', 'ENT'], ['ENT', 'ENP']]) {
        const vx = Object.assign({}, vf); pon(def, vx, n, 1); pon(def, vx, otro, 0);
        const vq = subir(vx);
        if (valor(vq) !== 3) fallos.push(`${c.id}: con ${n}=1 siguió contando (3 → ${valor(vq)})`);
      }

      /* LOAD̄ es síncrona: con LOAD=0 y A–D=5 no cambia hasta el flanco. */
      const vl = Object.assign({}, vf); pon(def, vl, 'LOAD', 0);
      [['A', 1], ['B', 0], ['C', 1], ['D', 0]].forEach(([n, b]) => pon(def, vl, n, b));
      def.update(vl, s, { tick: 20, prev: Object.assign({}, vl) });
      if (valor(vl) !== 3) fallos.push(`${c.id}: LOAD=0 cargó sin reloj (3 → ${valor(vl)})`);
      const vCarga = subir(vl);
      if (valor(vCarga) !== 5) fallos.push(`${c.id}: con LOAD=0 el flanco no cargó un 5 (${valor(vCarga)})`);

      /* RCŌ arriba: baja en 15 con ENT̄ a 0 y sube si ENT̄ sube. */
      const vTop = paso(Object.assign({}, vCarga, { [porNombre(def, 'LOAD')]: 1 }), c.mod - 1 - 5);
      if (valor(vTop) !== c.mod - 1) fallos.push(`${c.id}: no llegó al último valor (${valor(vTop)})`);
      else {
        if (bit(vTop, 'RCO') !== 0) fallos.push(`${c.id}: RCŌ no bajó en ${c.mod - 1} con ENT̄=0`);
        const vNoEnt = Object.assign({}, vTop); pon(def, vNoEnt, 'ENT', 1);
        def.update(vNoEnt, s, { tick: 99, prev: Object.assign({}, vTop) });
        if (bit(vNoEnt, 'RCO') !== 1) fallos.push(`${c.id}: RCŌ bajó con ENT̄=1 (no está condicionada)`);
      }

      /* Lo que sólo tiene el 74168: fuera de BCD no se salta a 0. La tabla
         es la del chip real, así que se carga el valor con LOAD y se mira
         el paso siguiente, que es donde se ve. */
      if (c.id === '74168') {
        const tras = (desde, arriba) => {
          const v0 = Object.assign({}, base, { [clk]: 0 });
          pon(def, v0, 'U/D', arriba ? 1 : 0);
          pon(def, v0, 'LOAD', 0);
          [['A', 0], ['B', 1], ['C', 2], ['D', 3]].forEach(([n, b]) => pon(def, v0, n, (desde >> b) & 1));
          const v1 = Object.assign({}, v0, { [clk]: 1 });
          def.update(v1, s, { tick: 1, prev: Object.assign({}, v0) });
          const v2 = Object.assign({}, v1, { [clk]: 0 });
          pon(def, v2, 'LOAD', 1);
          def.update(v2, s, { tick: 2, prev: Object.assign({}, v1) });
          const v3 = Object.assign({}, v2, { [clk]: 1 });
          def.update(v3, s, { tick: 3, prev: Object.assign({}, v2) });
          return valor(v3);
        };
        /* Fuera de BCD el chip hace lo que hace, y no es lo que uno
           escribiría de memoria: 10→11 pero **11→4**, y 15 vuelve a 0;
           bajando, 11→10 y 15→14. Los valores salen de los vectores del
           probador, no de un libro, así que se copian tal cual. */
        [[10, true, 11], [11, true, 4], [15, true, 0], [11, false, 10], [15, false, 14]].forEach(([d, up, esperado]) => {
          const dio = tras(d, up);
          if (dio !== esperado) fallos.push(`74168: desde ${d} ${up ? 'subiendo' : 'bajando'} dio ${dio}, tocaba ${esperado}`);
        });
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join(' | '));
  });

  await test('74174, 74375, 74378 y 74379: los cuatro registros que no probaba nadie', () => {
    /* Cuatro piezas que no aparecían en ninguna prueba, y no son la misma:
       74174 es un registro de seis con borrado asíncrono; 74375 es un
       **latch** (transparente con G, se queda con G a 0) y los otros dos
       son registros de flanco con habilitación Ḡ activa a 0. */
    const fallos = [];
    const flanco = (def, s, vv, clk, activo = 1, reposo = 0) => {
      const v0 = Object.assign({}, vv, { [clk]: reposo });
      def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
      const v1 = Object.assign({}, vv, { [clk]: activo });
      def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
      return v1;
    };

    /* ---------- 74174: seis bits, borrado asíncrono ---------- */
    {
      const def = L['74174'];
      if (!def) fallos.push('74174: no está en el catálogo');
      else {
        const s = def.init();
        const clk = porNombre(def, 'CLK');
        const q = (vv, i) => leer(def, vv, s)[porNombre(def, 'Q' + i)] || 0;
        let v = vector(def);
        pon(def, v, 'CLR', 1);
        [1, 0, 1, 0, 1, 0].forEach((bit, i) => pon(def, v, 'D' + i, bit));
        v = flanco(def, s, v, clk);
        const leido = [0, 1, 2, 3, 4, 5].map(i => q(v, i)).join('');
        if (leido !== '101010') fallos.push(`74174: el flanco no copió D (${leido})`);
        /* Entre flancos no sigue a D. */
        const vh = Object.assign({}, v);
        [0, 1, 2, 3, 4, 5].forEach(i => pon(def, vh, 'D' + i, 0));
        def.update(vh, s, { tick: 3, prev: Object.assign({}, v) });
        if ([0, 1, 2, 3, 4, 5].map(i => q(vh, i)).join('') !== '101010') fallos.push('74174: siguió a D sin flanco');
        /* CLR a 0 borra sin reloj. */
        const vc = Object.assign({}, vh); pon(def, vc, 'CLR', 0);
        def.update(vc, s, { tick: 4, prev: Object.assign({}, vh) });
        if ([0, 1, 2, 3, 4, 5].map(i => q(vc, i)).join('') !== '000000') fallos.push('74174: CLR=0 no borró sin reloj');
      }
    }

    /* ---------- 74375: latch, no registro ---------- */
    {
      const def = L['74375'];
      if (!def) fallos.push('74375: no está en el catálogo');
      else {
        const s = def.init();
        const q = (vv, n) => leer(def, vv, s)[porNombre(def, n)] || 0;
        /* Con la habilitación abierta copia sin reloj. */
        let v = vector(def);
        pon(def, v, '1D', 1); pon(def, v, '1G', 1);
        def.update(v, s, { tick: 1, prev: Object.assign({}, v) });
        if (q(v, '1Q') !== 1) fallos.push('74375: con 1G=1 no copió el 1');
        if (q(v, '1Qb') !== 0) fallos.push('74375: la negada no siguió al 1');
        /* Con la habilitación cerrada se queda con lo último. */
        const vh = Object.assign({}, v);
        pon(def, vh, '1G', 0); pon(def, vh, '1D', 0);
        def.update(vh, s, { tick: 2, prev: Object.assign({}, v) });
        if (q(vh, '1Q') !== 1) fallos.push('74375: con 1G=0 no mantuvo el 1');
        /* El otro grupo va por su cuenta: 3G manda sobre 3D/3Q. */
        const v3 = Object.assign({}, vh);
        pon(def, v3, '3G', 1); pon(def, v3, '3D', 1);
        def.update(v3, s, { tick: 3, prev: Object.assign({}, vh) });
        if (q(v3, '3Q') !== 1) fallos.push('74375: 3G no abrió el segundo grupo');
        if (q(v3, '1Q') !== 1) fallos.push('74375: abrir 3G tocó el primer grupo');
      }
    }

    /* ---------- 74378 y 74379: flanco con Ḡ ---------- */
    const registros = [
      { id: '74378', n: 6, qb: false },
      { id: '74379', n: 4, qb: true }
    ];
    for (const c of registros) {
      const def = L[c.id];
      if (!def) { fallos.push(`${c.id}: no está en el catálogo`); continue; }
      const s = def.init();
      const clk = porNombre(def, 'CLK');
      /* Los nombres: el 379 usa 1Q..4Q y el 378 1Q..6Q. */
      const qn = i => (i + 1) + 'Q';
      const dn = i => (i + 1) + 'D';
      let v = vector(def);
      pon(def, v, 'G', 0);                       /* Ḡ a 0: habilitado */
      const patron = c.n === 4 ? [1, 0, 1, 0] : [1, 0, 1, 0, 1, 0];
      patron.forEach((bit, i) => pon(def, v, dn(i), bit));
      v = flanco(def, s, v, clk);
      const leido = patron.map((_, i) => leer(def, v, s)[porNombre(def, qn(i))] || 0).join('');
      if (leido !== patron.join('')) fallos.push(`${c.id}: el flanco no copió D (${leido})`);
      if (c.qb) {
        const negada = patron.map((_, i) => leer(def, v, s)[porNombre(def, (i + 1) + 'Qb')] || 0).join('');
        if (negada !== patron.map(b => 1 - b).join('')) fallos.push(`${c.id}: la negada no es la contraria (${negada})`);
      }
      /* Con Ḡ a 1 el flanco no carga nada. */
      const vg = Object.assign({}, v); pon(def, vg, 'G', 1);
      patron.forEach((bit, i) => pon(def, vg, dn(i), 1 - bit));
      const vg2 = flanco(def, s, vg, clk);
      const tras = patron.map((_, i) => leer(def, vg2, s)[porNombre(def, qn(i))] || 0).join('');
      if (tras !== patron.join('')) fallos.push(`${c.id}: con Ḡ=1 cargó de todos modos (${tras})`);
      /* Y entre flancos se queda con lo que tiene. */
      const vh = Object.assign({}, vg2); pon(def, vh, 'G', 0);
      def.update(vh, s, { tick: 9, prev: Object.assign({}, vg2) });
      if (patron.map((_, i) => leer(def, vh, s)[porNombre(def, qn(i))] || 0).join('') !== patron.join('')) {
        fallos.push(`${c.id}: siguió a D sin flanco`);
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join(' | '));
  });

  await test('74170: fichero de cuatro palabras de 4 bits, con escritura y lectura', () => {
    /* Cuatro registros con una dirección para escribir (WA/WB) y otra para
       leer (RA/RB), que es lo que lo hace un fichero y no un registro:
       se puede escribir en una palabra y leer otra en el mismo momento.
       GW̄ manda en la escritura y GR̄ en la lectura; con GR̄ a 1 las salidas
       quedan **sueltas** (el modelo no devuelve nada, que es lo que ve el
       motor como «no conduce»). */
    const def = L['74170'];
    const fallos = [];
    if (!def) { assert.fail('el 74170 no está en el catálogo'); }
    const s = def.init();
    const bit = (vv, n) => { const o = leer(def, vv, s); const p = porNombre(def, n); return o[p] === undefined ? null : o[p]; };
    const dir = (vv, pref, d) => { pon(def, vv, pref + 'A', d & 1); pon(def, vv, pref + 'B', (d >> 1) & 1); return vv; };
    const escribir = (vv, d, bits) => {
      dir(vv, 'W', d);
      pon(def, vv, 'GW', 0);
      bits.forEach((b, i) => pon(def, vv, 'D' + (i + 1), b));
      def.update(vv, s, { tick: 1, prev: Object.assign({}, vv) });
      return vv;
    };
    const leerPalabra = (vv, d) => {
      dir(vv, 'R', d);
      pon(def, vv, 'GR', 0);
      def.update(vv, s, { tick: 2, prev: Object.assign({}, vv) });
      return [1, 2, 3, 4].map(i => bit(vv, 'Q' + i)).join('');
    };

    let v = vector(def);
    const palabras = ['1010', '0101', '1111', '0000'];
    palabras.forEach((p, d) => { escribir(v, d, p.split('').map(Number)); pon(def, v, 'GW', 1); });
    palabras.forEach((p, d) => {
      const leido = leerPalabra(v, d);
      if (leido !== p) fallos.push(`palabra ${d}: se leyó ${leido} y se escribió ${p}`);
    });
    /* Escribir en una no toca las otras: se reescribe la 2 y se releen todas. */
    escribir(v, 2, [0, 1, 0, 1]); pon(def, v, 'GW', 1);
    ['1010', '0101', '0101', '0000'].forEach((p, d) => {
      const leido = leerPalabra(v, d);
      if (leido !== p) fallos.push(`tras reescribir la 2, la palabra ${d} dio ${leido} y tocaba ${p}`);
    });
    /* Con GR̄ a 1 no conduce: el motor no debe ver ningún valor. */
    const vg = Object.assign({}, v); pon(def, vg, 'GR', 1);
    if (Object.keys(leer(def, vg, s) || {}).length !== 0) fallos.push('con GR̄=1 sigue conduciendo las salidas');
    /* Y con GW̄ a 1 no se escribe nada. */
    const vw = Object.assign({}, v); pon(def, vw, 'GR', 0); pon(def, vw, 'GW', 1);
    dir(vw, 'W', 0);
    [1, 2, 3, 4].forEach(i => pon(def, vw, 'D' + i, 1));
    def.update(vw, s, { tick: 3, prev: Object.assign({}, v) });
    if (leerPalabra(vw, 0) !== '1010') fallos.push('con GW̄=1 escribió de todos modos');

    assert.deepStrictEqual(fallos.slice(0, 5), [], fallos.slice(0, 5).join(' | '));
  });

  await test('7492, 74293 y 74490: los contadores de rizado que faltaban', () => {
    /* Los tres cuentan en el flanco de **bajada** y tienen dos etapas que
       no comparten reloj, pero no cuentan lo mismo: el 7492 hace ÷2 y ÷6
       (y su ÷6 **no es binario**: 0, 1, 2, 4, 5, 6), el 74293 hace ÷2 y
       ÷8 binario, y el 74490 lleva dos décadas independientes con borrado
       y puesta en 9 por mitad. */
    const fallos = [];
    const bajar = (def, s, vv, clk) => {
      const v0 = Object.assign({}, vv, { [clk]: 1 });
      def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
      const v1 = Object.assign({}, vv, { [clk]: 0 });
      def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
      return v1;
    };
    const q = (def, s, vv, n) => {
      const o = leer(def, vv, s); const p = porNombre(def, n);
      return o[p] === undefined ? null : o[p];
    };
    const tres = (def, s, vv, nombres) => nombres.map(n => q(def, s, vv, n)).join('');

    /* ---------- 7492: ÷2 y ÷6, con el ÷6 que no es binario ---------- */
    {
      const def = L['7492'];
      const s = def.init();
      const cka = porNombre(def, 'CKA'), ckb = porNombre(def, 'CKB');
      let v = vector(def);
      pon(def, v, 'R01', 0); pon(def, v, 'R02', 0);
      const qa = [];
      for (let i = 0; i < 4; i++) { v = bajar(def, s, v, cka); qa.push(q(def, s, v, 'QA')); }
      /* Cuatro flancos desde 0: 1, 0, 1, 0. El primero ya conmuta. */
      if (qa.join('') !== '1010') fallos.push(`7492: QA dio ${qa.join('')} y tocaba 1010 (÷2)`);
      const sec = [];
      for (let i = 0; i < 7; i++) { v = bajar(def, s, v, ckb); sec.push(tres(def, s, v, ['QD', 'QC', 'QB'])); }
      const esperado = ['001', '010', '100', '101', '110', '000', '001'];
      if (sec.join(',') !== esperado.join(',')) fallos.push(`7492: QB..QD dio ${sec.join(',')} y tocaba ${esperado.join(',')}`);
      /* R01 y R02 a 1 borran las dos etapas. */
      const vr = Object.assign({}, v); pon(def, vr, 'R01', 1); pon(def, vr, 'R02', 1);
      def.update(vr, s, { tick: 3, prev: Object.assign({}, v) });
      if (tres(def, s, vr, ['QD', 'QC', 'QB', 'QA']) !== '0000') fallos.push('7492: R01·R02 no borró');
    }

    /* ---------- 74293: ÷2 y ÷8 binario ---------- */
    {
      const def = L['74293'];
      const s = def.init();
      const cka = porNombre(def, 'CKA'), ckb = porNombre(def, 'CKB');
      let v = vector(def);
      pon(def, v, 'R01', 0); pon(def, v, 'R02', 0);
      const qa = [];
      for (let i = 0; i < 4; i++) { v = bajar(def, s, v, cka); qa.push(q(def, s, v, 'QA')); }
      if (qa.join('') !== '1010') fallos.push(`74293: QA dio ${qa.join('')} y tocaba 1010 (÷2)`);
      const sec = [];
      for (let i = 0; i < 9; i++) { v = bajar(def, s, v, ckb); sec.push(tres(def, s, v, ['QD', 'QC', 'QB'])); }
      const esperado = ['001', '010', '011', '100', '101', '110', '111', '000', '001'];
      if (sec.join(',') !== esperado.join(',')) fallos.push(`74293: QB..QD dio ${sec.join(',')} y tocaba ${esperado.join(',')}`);
      const vr = Object.assign({}, v); pon(def, vr, 'R01', 1); pon(def, vr, 'R02', 1);
      def.update(vr, s, { tick: 3, prev: Object.assign({}, v) });
      if (tres(def, s, vr, ['QD', 'QC', 'QB', 'QA']) !== '0000') fallos.push('74293: R01·R02 no borró');
    }

    /* ---------- 74490: dos décadas independientes ---------- */
    {
      const def = L['74490'];
      const s = def.init();
      const c1 = porNombre(def, '1CLK'), c2 = porNombre(def, '2CLK');
      let v = vector(def);
      /* `vector()` pone a 1 toda pata que acabe en CLR porque las de los
         biestables son activas a 0. En el 74490 el borrado es activo a 1,
         así que hay que bajarlo o el contador se queda borrado para
         siempre (costó un rato: la cuenta daba 0 y el modelo estaba bien). */
      pon(def, v, '1CLR', 0); pon(def, v, '2CLR', 0);
      const valor1 = vv => ['1QA', '1QB', '1QC', '1QD'].reduce((n, x, i) => n + ((q(def, s, vv, x) || 0) << i), 0);
      const valor2 = vv => ['2QA', '2QB', '2QC', '2QD'].reduce((n, x, i) => n + ((q(def, s, vv, x) || 0) << i), 0);
      const diez = [];
      for (let i = 0; i < 11; i++) { v = bajar(def, s, v, c1); diez.push(valor1(v)); }
      const esperado = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1];
      if (diez.join(',') !== esperado.join(',')) fallos.push(`74490: la primera década dio ${diez.join(',')}`);
      if (valor2(v) !== 0) fallos.push(`74490: contar en la primera movió la segunda (${valor2(v)})`);
      /* La segunda mitad va por su cuenta. */
      let v2 = v;
      for (let i = 0; i < 3; i++) v2 = bajar(def, s, v2, c2);
      if (valor2(v2) !== 3) fallos.push(`74490: la segunda década dio ${valor2(v2)} tras 3 pulsos`);
      if (valor1(v2) !== 1) fallos.push(`74490: contar en la segunda movió la primera (${valor1(v2)})`);
      /* Poner en 9 y borrar, por mitad. */
      const v9 = Object.assign({}, v2); pon(def, v9, '2SET9', 1);
      def.update(v9, s, { tick: 4, prev: Object.assign({}, v2) });
      if (valor2(v9) !== 9) fallos.push(`74490: 2SET9 no puso 9 (${valor2(v9)})`);
      if (valor1(v9) !== 1) fallos.push('74490: 2SET9 tocó la otra mitad');
      const vc = Object.assign({}, v9); pon(def, vc, '2SET9', 0); pon(def, vc, '2CLR', 1);
      def.update(vc, s, { tick: 5, prev: Object.assign({}, v9) });
      if (valor2(vc) !== 0) fallos.push(`74490: 2CLR no borró (${valor2(vc)})`);
    }

    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join(' | '));
  });

  await test('7495 y 74195: los dos registros de desplazamiento que faltaban', () => {
    /* El 7495 tiene **dos relojes**: uno para desplazar y otro para cargar,
       y los elige MODE. El 74195 tiene uno solo y elige con SH/LD̄; su
       primera etapa es un J-K̄, no un D, así que las cuatro combinaciones
       hacen cuatro cosas distintas. */
    const fallos = [];
    const bajar = (def, s, vv, clk) => {
      const v0 = Object.assign({}, vv, { [clk]: 1 });
      def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
      const v1 = Object.assign({}, vv, { [clk]: 0 });
      def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
      return v1;
    };
    const subir = (def, s, vv, clk) => {
      const v0 = Object.assign({}, vv, { [clk]: 0 });
      def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
      const v1 = Object.assign({}, vv, { [clk]: 1 });
      def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
      return v1;
    };

    /* ---------- 7495 ---------- */
    {
      const def = L['7495'];
      const s = def.init();
      const bit = (vv, n) => leer(def, vv, s)[porNombre(def, n)] || 0;
      const palabra = vv => ['QA', 'QB', 'QC', 'QD'].map(n => bit(vv, n)).join('');
      const clk = porNombre(def, 'CLK'), clk2 = porNombre(def, 'CLK2');
      let v = vector(def);
      pon(def, v, 'MODE', 0);
      for (const b of [1, 0, 1]) { pon(def, v, 'SER', b); v = bajar(def, s, v, clk); }
      if (palabra(v) !== '1010') fallos.push(`7495: tras meter 1, 0, 1 quedó ${palabra(v)} y tocaba 1010`);
      /* MODE a 1: carga en paralelo con el otro reloj. */
      const v2 = Object.assign({}, v);
      pon(def, v2, 'MODE', 1);
      [['A', 1], ['B', 1], ['C', 0], ['D', 1]].forEach(([n, b]) => pon(def, v2, n, b));
      const v3 = bajar(def, s, v2, clk2);
      if (palabra(v3) !== '1101') fallos.push(`7495: la carga dio ${palabra(v3)} y tocaba 1101`);
      /* Y cada reloj manda en su modo: con MODE=1 el de desplazar no hace nada. */
      const v4 = bajar(def, s, v3, clk);
      if (palabra(v4) !== '1101') fallos.push(`7495: con MODE=1 el reloj de desplazar movió el registro (${palabra(v4)})`);
      const v5 = Object.assign({}, v4);
      pon(def, v5, 'MODE', 0);
      const v6 = bajar(def, s, v5, clk2);
      if (palabra(v6) !== '1101') fallos.push(`7495: con MODE=0 el reloj de carga movió el registro (${palabra(v6)})`);
    }

    /* ---------- 74195 ---------- */
    {
      const def = L['74195'];
      const s = def.init();
      const bit = (vv, n) => leer(def, vv, s)[porNombre(def, n)] || 0;
      const palabra = vv => ['QA', 'QB', 'QC', 'QD'].map(n => bit(vv, n)).join('');
      const clk = porNombre(def, 'CLK');
      const base = () => {
        const v = vector(def);
        pon(def, v, 'CLR', 1);
        return v;
      };
      /* Carga en paralelo con SH/LD̄ a 0. */
      const vc = base();
      pon(def, vc, 'SH/LD', 0);
      [['A', 1], ['B', 1], ['C', 0], ['D', 1]].forEach(([n, b]) => pon(def, vc, n, b));
      const vL = subir(def, s, vc, clk);
      if (palabra(vL) !== '1101') fallos.push(`74195: la carga dio ${palabra(vL)} y tocaba 1101`);
      if (bit(vL, 'QHb') !== 0) fallos.push('74195: QH̄ no es la negada de QD (QD=1)');

      /* Las cuatro combinaciones de J y K̄, con QA a 0 y a 1. */
      for (const [j, kb] of [[1, 1], [0, 0], [0, 1], [1, 0]]) {
        for (const qa of [0, 1]) {
          const v = base();
          pon(def, v, 'SH/LD', 0);
          pon(def, v, 'A', qa);
          let vv = subir(def, s, v, clk);          /* carga: QA = qa */
          pon(def, vv, 'SH/LD', 1);
          pon(def, vv, 'J', j); pon(def, vv, 'Kb', kb);
          vv = subir(def, s, vv, clk);             /* desplaza */
          const esperado = j === kb ? j : (kb ? qa : 1 - qa);
          if (bit(vv, 'QA') !== esperado) {
            fallos.push(`74195: J=${j} K̄=${kb} con QA=${qa} dejó QA=${bit(vv, 'QA')}, tocaba ${esperado}`);
          }
        }
      }
      /* CLR a 0 borra sin reloj. */
      const vc2 = base(); pon(def, vc2, 'SH/LD', 0); pon(def, vc2, 'A', 1);
      let vb = subir(def, s, vc2, clk);
      vb = Object.assign({}, vb); pon(def, vb, 'CLR', 0);
      def.update(vb, s, { tick: 9, prev: Object.assign({}, vb) });
      if (palabra(vb) !== '0000') fallos.push(`74195: CLR=0 no borró sin reloj (${palabra(vb)})`);
    }

    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join(' | '));
  });

  await test('74196 y 74197: presettables, ÷2 por un lado y ÷5 o ÷8 por el otro', () => {
    /* Como el 7490, dos etapas que no comparten reloj, pero con carga:
       LOAD̄ a 0 pone A en QA y B, C, D en la otra mitad **sin reloj**, y
       mientras está a 0 la salida sigue a las entradas. */
    const casos = [{ id: '74196', mod: 5 }, { id: '74197', mod: 8 }];
    const fallos = [];
    for (const c of casos) {
      const def = L[c.id];
      if (!def) { fallos.push(`${c.id}: no está en el catálogo`); continue; }
      const s = def.init();
      const bit = (vv, n) => leer(def, vv, s)[porNombre(def, n)] || 0;
      const alto = vv => bit(vv, 'QB') | (bit(vv, 'QC') << 1) | (bit(vv, 'QD') << 2);
      const bajar = (vv, clk) => {
        const v0 = Object.assign({}, vv, { [clk]: 1 });
        def.update(v0, s, { tick: 1, prev: Object.assign({}, v0) });
        const v1 = Object.assign({}, vv, { [clk]: 0 });
        def.update(v1, s, { tick: 2, prev: Object.assign({}, v0) });
        return v1;
      };
      let v = vector(def);
      pon(def, v, 'CLR', 1); pon(def, v, 'LOAD', 1);
      const c1 = porNombre(def, 'CLK1'), c2 = porNombre(def, 'CLK2');
      /* QA divide por 2 con su reloj. */
      const qa = [];
      for (let i = 0; i < 4; i++) { v = bajar(v, c1); qa.push(bit(v, 'QA')); }
      if (qa.join('') !== '1010') fallos.push(`${c.id}: QA dio ${qa.join('')} y tocaba 1010 (÷2)`);
      /* La otra mitad cuenta 0 … mod−1 y vuelve. */
      const sec = [];
      for (let i = 0; i < c.mod + 1; i++) { v = bajar(v, c2); sec.push(alto(v)); }
      const esperado = Array.from({ length: c.mod + 1 }, (_, i) => (i + 1) % c.mod);
      if (sec.join(',') !== esperado.join(',')) fallos.push(`${c.id}: la otra mitad dio ${sec.join(',')} y tocaba ${esperado.join(',')}`);
      /* La carga: A va a QA y B, C, D a la otra mitad, sin reloj. */
      const vl = Object.assign({}, v);
      pon(def, vl, 'LOAD', 0);
      pon(def, vl, 'A', 1);
      pon(def, vl, 'B', 1); pon(def, vl, 'C', 0); pon(def, vl, 'D', 0);
      def.update(vl, s, { tick: 3, prev: Object.assign({}, v) });
      if (bit(vl, 'QA') !== 1) fallos.push(`${c.id}: LOAD=0 no puso A en QA`);
      if (alto(vl) !== 1) fallos.push(`${c.id}: LOAD=0 no puso B, C, D (dio ${alto(vl)})`);
      /* Y sigue a las entradas mientras siga a 0. */
      const vl2 = Object.assign({}, vl);
      pon(def, vl2, 'B', 0); pon(def, vl2, 'C', 1);
      def.update(vl2, s, { tick: 4, prev: Object.assign({}, vl) });
      if (alto(vl2) !== 2) fallos.push(`${c.id}: con LOAD=0 no siguió a B, C, D (dio ${alto(vl2)})`);
      /* CLR a 0 borra las dos etapas. */
      const vc = Object.assign({}, vl2); pon(def, vc, 'LOAD', 1); pon(def, vc, 'CLR', 0);
      def.update(vc, s, { tick: 5, prev: Object.assign({}, vl2) });
      if (bit(vc, 'QA') !== 0 || alto(vc) !== 0) fallos.push(`${c.id}: CLR=0 no borró (${bit(vc, 'QA')}, ${alto(vc)})`);
    }
    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join(' | '));
  });

  await test('74137: decodificador 3 a 8 con la dirección guardada por GL̄', () => {
    /* No es un 74138 con otro nombre: la dirección entra por un **latch**
       que se abre con GL̄ a 0 y se cierra con GL̄ a 1, así que después se
       puede cambiar A, B y C sin que la salida se mueva. El enable es G2̄
       (a 0) junto con G1 (a 1). Y ojo con los nombres: el chip llama GL y
       G2 a lo que otros llaman G2A y G2B. */
    const def = L['74137'];
    const fallos = [];
    if (!def) { assert.fail('el 74137 no está en el catálogo'); }
    const s = def.init();
    const bit = (vv, n) => leer(def, vv, s)[porNombre(def, n)] || 0;
    const salida = vv => [0, 1, 2, 3, 4, 5, 6, 7].map(i => bit(vv, 'Y' + i)).join('');
    /* La cadena esperada se construye, no se escribe a mano: contar
       posiciones con la vista es de donde salieron tres fallos seguidos. */
    const solo = i => [0, 1, 2, 3, 4, 5, 6, 7].map(k => (k === i ? 0 : 1)).join('');
    const dir = (vv, d) => { pon(def, vv, 'A', d & 1); pon(def, vv, 'B', (d >> 1) & 1); pon(def, vv, 'C', (d >> 2) & 1); return vv; };
    const actualiza = (vv, prev) => { def.update(vv, s, { tick: 1, prev: Object.assign({}, prev) }); return vv; };

    let v = vector(def);
    pon(def, v, 'G1', 1); pon(def, v, 'G2', 0); pon(def, v, 'GL', 0);
    dir(v, 3);
    actualiza(v, v);
    if (salida(v) !== solo(3)) fallos.push(`74137: con GL̄=0 y la dirección 3 dio ${salida(v)}`);
    /* GL̄ a 1 cierra el latch: cambiar la dirección ya no mueve la salida. */
    const v2 = Object.assign({}, v); pon(def, v2, 'GL', 1); dir(v2, 5);
    actualiza(v2, v);
    if (salida(v2) !== solo(3)) fallos.push(`74137: con GL̄=1 la dirección nueva se coló (${salida(v2)})`);
    /* Y al abrirlo otra vez, sigue a la dirección que hay. */
    const v3 = Object.assign({}, v2); pon(def, v3, 'GL', 0);
    actualiza(v3, v2);
    if (salida(v3) !== solo(5)) fallos.push(`74137: al abrir GL̄ no siguió la dirección 5 (${salida(v3)})`);
    /* Los enables: G2̄ a 1 apaga, G1 a 0 apaga. */
    const v4 = Object.assign({}, v3); pon(def, v4, 'G2', 1);
    if (salida(v4) !== '11111111') fallos.push(`74137: G2̄=1 no apagó las salidas (${salida(v4)})`);
    const v5 = Object.assign({}, v3); pon(def, v5, 'G1', 0);
    if (salida(v5) !== '11111111') fallos.push(`74137: G1=0 no apagó las salidas (${salida(v5)})`);
    /* Y una dirección de las de arriba, la 7, para que no sea sólo el 3. */
    const v6 = Object.assign({}, v3); dir(v6, 7);
    actualiza(v6, v3);
    if (salida(v6) !== solo(7)) fallos.push(`74137: con la dirección 7 dio ${salida(v6)}`);

    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join(' | '));
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
