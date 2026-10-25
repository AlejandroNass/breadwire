'use strict';

// Run: node tests/logisim-ttl.test.js
//
// La segunda tanda de integrados de Logisim (`catalog-logisim2.js`): los
// doce que faltaban para tener la biblioteca TTL entera. Se comprueba
// cada uno contra su tabla de verdad, no contra sí mismo: los valores
// esperados están escritos a mano a partir del datasheet (y, donde el
// datasheet no basta porque Logisim elige otro pinout, del `.java` del
// descompilado).
//
// Lo que se vigila aquí, además de la función:
//   · que las patas declaradas sean las del DIP (sin huecos ni repetidas);
//   · que VCC y GND estén donde tocan;
//   · que los que tienen salida de tres estados la suelten de verdad.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const mod = name => pathToFileURL(path.join(ROOT, 'js', 'digital', 'lab', name)).href;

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

/* Pone un número en cuatro patas, la primera como bit 0. */
function nibble(pins, n) {
  const v = {};
  pins.forEach((p, i) => { v[p] = (n >> i) & 1; });
  return v;
}

/* Un asentamiento: `update` y después `outputs`, con `prev` = el estado
   anterior, que es como lo hace el motor. */
function settle(def, v, s, prev) {
  if (def.update) def.update(v, s, { tick: 0, prev: prev || {} });
  return def.outputs ? def.outputs(v, s) : def.eval(v, s, { tick: 0, prev: prev || {} });
}

/* Varios asentamientos seguidos, para los secuenciales. */
function run(def, steps) {
  const s = def.init ? def.init() : {};
  let prev = {};
  let out = {};
  for (const v of steps) {
    out = settle(def, v, s, prev);
    prev = { ...v };
  }
  return { out, state: s };
}

async function main() {
  const { LAB_CHIPS } = await import(mod('catalog.js'));
  const sym = await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'chip-symbols.js')).href);

  const NUEVOS = [
    '7443', '7444', '7458', '7464', '7476', '7487',
    '74173', '74182', '74299', '74381', '744060', '74670', '74123'
  ];

  /* ---------- la lista y el DIP ---------- */

  test('los trece están en el catálogo', () => {
    const faltan = NUEVOS.filter(id => !LAB_CHIPS[id]);
    assert.deepEqual(faltan, [], 'faltan: ' + faltan.join(', '));
  });

  test('cada uno tiene nombre, título y familia de símbolo', () => {
    for (const id of NUEVOS) {
      const d = LAB_CHIPS[id];
      assert.ok(/^74LS\d+$/.test(d.name), id + ': nombre raro «' + d.name + '»');
      assert.ok(d.title && d.title.length > 8, id + ': sin título');
      const meta = sym.chipMeta(id);
      assert.ok(meta, id + ': sin símbolo');
      assert.notEqual(meta.family, 'generic', id + ': se dibujaría como bloque genérico');
    }
  });

  test('las patas van de 1 a N sin repetir, con VCC y GND en su sitio', () => {
    for (const id of NUEVOS) {
      const d = LAB_CHIPS[id];
      const patas = Object.keys(d.pinNames).map(Number).sort((a, b) => a - b);
      const esperadas = Array.from({ length: d.pins }, (_, i) => i + 1);
      assert.deepEqual(patas, esperadas, id + ': patas ' + patas.join(','));
      assert.equal(d.pinNames[d.vcc], 'VCC', id + ': VCC no está en la pata ' + d.vcc);
      assert.equal(d.pinNames[d.gnd], 'GND', id + ': GND no está en la pata ' + d.gnd);
    }
  });

  /* ---------- decodificadores 7443 y 7444 ---------- */

  test('7443: exceso-3, el 0011 es el cero', () => {
    const d = LAB_CHIPS['7443'];
    const out = d.eval({ 15: 1, 14: 1, 13: 0, 12: 0 });
    assert.equal(out[1], 0, 'la salida 0 tiene que caer en la pata 1');
    assert.equal(out[2], 1, 'y las demás quedarse a 1');
  });

  test('7443: el 1100 es el nueve y el 1111 no enciende nada', () => {
    const d = LAB_CHIPS['7443'];
    assert.equal(d.eval({ 15: 0, 14: 0, 13: 1, 12: 1 })[11], 0, 'el 9 va en la pata 11');
    const fuera = d.eval({ 15: 1, 14: 1, 13: 1, 12: 1 });
    for (const p of [1, 2, 3, 4, 5, 6, 7, 9, 10, 11]) {
      assert.equal(fuera[p], 1, 'con una entrada que no es dígito no debe encenderse la pata ' + p);
    }
  });

  test('7444: exceso-3 en Gray, cada dígito enciende su pata', () => {
    const d = LAB_CHIPS['7444'];
    const patas = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11];
    for (let digito = 0; digito <= 9; digito++) {
      const x = digito + 3;
      const gray = x ^ (x >> 1);
      const out = d.eval(nibble([15, 14, 13, 12], gray));
      assert.equal(out[patas[digito]], 0, 'el dígito ' + digito + ' (Gray ' + gray + ') no enciende su pata');
      const otras = patas.filter((_, i) => i !== digito);
      assert.ok(otras.every(p => out[p] === 1), 'el dígito ' + digito + ' enciende más de una pata');
    }
  });

  /* ---------- 7458 y 7464 ---------- */

  test('7458: la sección de tres y la de dos', () => {
    const d = LAB_CHIPS['7458'];
    assert.equal(d.eval({ 1: 1, 12: 1, 13: 1 })[8], 1, 'A0·B0·C0 tiene que sacar Y0');
    assert.equal(d.eval({ 9: 1, 10: 1, 11: 1 })[8], 1, 'D0·E0·F0 también');
    assert.equal(d.eval({ 1: 1, 12: 1 })[8], 0, 'con una entrada a 0 no');
    assert.equal(d.eval({ 2: 1, 3: 1 })[6], 1, 'A1·B1 saca Y1');
    assert.equal(d.eval({ 4: 1, 5: 1 })[6], 1, 'C1·D1 también');
    assert.equal(d.eval({ 2: 1, 5: 1 })[6], 0, 'pero A1·D1 no es ninguna de las dos');
  });

  test('7464: cuatro AND y el OR negado', () => {
    const d = LAB_CHIPS['7464'];
    const grupos = [[1, 11, 12, 13], [2, 3], [4, 5, 6], [9, 10]];
    for (const g of grupos) {
      const v = {};
      for (const p of g) v[p] = 1;
      assert.equal(d.eval(v)[8], 0, 'el grupo ' + g.join('-') + ' tiene que sacar 0');
    }
    assert.equal(d.eval({})[8], 1, 'sin ninguna entrada el OR negado saca 1');
    const casi = { 1: 1, 11: 1, 12: 1 };
    assert.equal(d.eval(casi)[8], 1, 'con tres de las cuatro no debe activarse');
  });

  /* ---------- 74182 ---------- */

  test('74182: con todas las P activas el bloque dice que propaga y no genera', () => {
    const d = LAB_CHIPS['74182'];
    // nP a 0 en las cuatro (P activa), nG a 1 (nadie genera), Cn a 0.
    const out = d.eval({ 4: 0, 2: 0, 15: 0, 6: 0, 3: 1, 1: 1, 14: 1, 5: 1, 13: 0 });
    assert.equal(out[7], 0, 'nP a 0: el bloque entero propaga');
    assert.equal(out[10], 1, 'nG a 1: no genera');
    assert.equal(out[12], 0, 'Cnx sin G0 ni acarreo de entrada');
    assert.equal(out[11], 0, 'Cny tampoco');
    assert.equal(out[9], 0, 'ni Cnz');
  });

  test('74182: un grupo que genera propaga el acarreo a los de arriba', () => {
    const d = LAB_CHIPS['74182'];
    // G0 activo (nG0 = 0), las cuatro P activas y Cn a 0.
    const out = d.eval({ 3: 0, 4: 0, 2: 0, 15: 0, 6: 0, 1: 1, 14: 1, 5: 1, 13: 0 });
    assert.equal(out[12], 1, 'Cnx tiene que salir con G0');
    assert.equal(out[11], 1, 'Cny también, porque P1 y G0');
    assert.equal(out[9], 1, 'y Cnz');
    assert.equal(out[7], 0, 'nP a 0: siguen propagando');
    assert.equal(out[10], 0, 'nG a 0: hay generación global');
  });

  /* ---------- 7487 ---------- */

  test('7487: B a 1 fuerza todo a uno o todo a cero según C', () => {
    /* Lógica de Logisim con sus números de pata; las patas del datasheet
       las comprueba `tests/datasheet.test.js`. */
    const d = LAB_CHIPS['7487'].legacy || LAB_CHIPS['7487'];
    const uno = d.eval({ 6: 1, 1: 0 });
    const cero = d.eval({ 6: 1, 1: 1 });
    for (const p of [3, 5, 8, 10]) {
      assert.equal(uno[p], 1, 'con B=1 y C=0 la pata ' + p + ' va a 1');
      assert.equal(cero[p], 0, 'con B=1 y C=1 la pata ' + p + ' va a 0');
    }
  });

  test('7487: con B a 0 pasa la entrada o su negada', () => {
    /* Lógica de Logisim con sus números de pata; las patas del datasheet
       las comprueba `tests/datasheet.test.js`. */
    const d = LAB_CHIPS['7487'].legacy || LAB_CHIPS['7487'];
    const v = { 6: 0, 1: 1, 2: 1, 4: 0, 9: 1, 11: 0 };
    const igual = d.eval(v);
    assert.equal(igual[3], 1, 'C=1: Y1 copia A1');
    assert.equal(igual[5], 0, 'C=1: Y2 copia A2');
    assert.equal(igual[8], 1, 'C=1: Y3 copia A3');
    assert.equal(igual[10], 0, 'C=1: Y4 copia A4');
    const negado = d.eval({ ...v, 1: 0 });
    assert.equal(negado[3], 0, 'C=0: Y1 niega A1');
    assert.equal(negado[5], 1, 'C=0: Y2 niega A2');
  });

  /* ---------- 7476 ---------- */

  test('7476: el flanco de bajada conmuta y J=K invierte', () => {
    const d = LAB_CHIPS['7476'].legacy || LAB_CHIPS['7476'];
    const { out } = run(d, [
      { 1: 1, 2: 1, 3: 1, 4: 1, 15: 1 },
      { 1: 0, 2: 1, 3: 1, 4: 1, 15: 1 },
      { 1: 1, 2: 1, 3: 1, 4: 1, 15: 1 },
      { 1: 0, 2: 1, 3: 1, 4: 1, 15: 1 }
    ]);
    assert.equal(out[14], 0, 'dos flancos con J=K=1 tienen que dejarlo a 0');
  });

  test('7476: PRE y CLR mandan sobre el reloj', () => {
    const d = LAB_CHIPS['7476'].legacy || LAB_CHIPS['7476'];
    const pre = run(d, [{ 1: 1, 2: 0, 3: 1 }]).out;
    assert.equal(pre[14], 1, 'nPRE a 0 pone Q a 1');
    const clr = run(d, [{ 1: 1, 2: 1, 3: 0 }]).out;
    assert.equal(clr[14], 0, 'nCLR a 0 pone Q a 0');
  });

  /* ---------- 74173 ---------- */

  test('74173: carga con el flanco, se queda, y CLR borra a 1', () => {
    const d = LAB_CHIPS['74173'];
    const cargar = { 1: 0, 2: 0, 9: 0, 10: 0, 7: 0, 14: 1, 13: 0, 12: 1, 11: 0 };
    const { out, state } = run(d, [cargar, { ...cargar, 7: 1 }]);
    assert.equal(out[3], 1, 'Q1 = D1');
    assert.equal(out[4], 0, 'Q2 = D2');
    assert.equal(out[5], 1, 'Q3 = D3');
    assert.equal(out[6], 0, 'Q4 = D4');
    assert.equal(state.q, 5, 'el registro tiene que valer 0101');
  });

  test('74173: sin habilitación de entrada no carga, y sin la de salida suelta el cable', () => {
    const d = LAB_CHIPS['74173'];
    /* Con una sola G a 1 no se carga: el flanco no debe entrar. */
    const { state } = run(d, [{ 9: 0, 10: 1, 7: 0, 14: 1 }, { 9: 0, 10: 1, 7: 1, 14: 1 }]);
    assert.equal(state.q, 0, 'sin las dos G a 0 no debe cargar');
    /* Y con nM a 1 las salidas quedan al aire: no devuelve las patas. */
    const soloSalida = run(d, [{ 1: 1, 2: 0, 9: 0, 10: 0, 7: 1, 14: 1 }]).out;
    assert.deepEqual(soloSalida, {}, 'con nM a 1 las salidas quedan al aire');
    /* Con las dos a 0 sí se ven. */
    const visible = run(d, [{ 1: 0, 2: 0 }]).out;
    assert.equal(visible[3], 0, 'con nM y nN a 0 se ve Q1');
  });

  test('74173: CLR a 1 borra aunque no haya reloj', () => {
    const d = LAB_CHIPS['74173'];
    const { state } = run(d, [{ 15: 1, 1: 0, 2: 0 }]);
    assert.equal(state.q, 0, 'CLR tiene que dejar el registro a 0');
  });

  /* ---------- 74299 ---------- */

  test('74299: carga en paralelo con S1 S0 = 11', () => {
    const d = LAB_CHIPS['74299'];
    const v = { 19: 1, 1: 1, 12: 0, 9: 1, 7: 1, 13: 0, 6: 1, 14: 0, 5: 0, 15: 1, 4: 0, 16: 1 };
    const { state } = run(d, [v, { ...v, 12: 1 }]);
    assert.equal(state.q, 0b10100101, 'la palabra cargada tiene que ser 10100101');
  });

  test('74299: desplaza a la izquierda y a la derecha', () => {
    const d = LAB_CHIPS['74299'];
    const base = { 9: 1, 7: 1, 13: 0, 6: 1, 14: 0, 5: 0, 15: 1, 4: 0, 16: 1 };
    const cargado = run(d, [{ ...base, 19: 1, 1: 1, 12: 0 }, { ...base, 19: 1, 1: 1, 12: 1 }]);
    assert.equal(cargado.state.q, 0b10100101);
    const s = cargado.state;
    /* Tabla de función del SN74LS299 (y los vectores de un chip real):
       S1 S0 = 10 desplaza hacia QA y el dato entra por SL en QH; 01
       desplaza hacia QH y entra por SR en QA. Logisim lo tenía al revés. */
    d.update({ ...base, 19: 1, 1: 0, 18: 1, 12: 1 }, s, { tick: 0, prev: { 12: 0 } });
    assert.equal(s.q, 0b11010010, 'S1 S0 = 10: hacia QA, entra SL por QH');
    d.update({ ...base, 19: 0, 1: 1, 11: 1, 12: 1 }, s, { tick: 0, prev: { 12: 0 } });
    assert.equal(s.q, 0b10100101, 'S1 S0 = 01: hacia QH, entra SR por QA');
  });

  test('74299: nCLR borra y las IO se sueltan sin habilitación', () => {
    const d = LAB_CHIPS['74299'];
    const { state, out } = run(d, [{ 9: 0, 12: 1, 2: 1, 3: 1 }]);
    assert.equal(state.q, 0, 'nCLR a 0 borra');
    assert.deepEqual(Object.keys(out).sort(), ['17', '8'], 'con nOE a 1 sólo quedan QA y QH');
    /* Con las dos habilitaciones a 0 se ven las ocho IO. */
    const visto = d.outputs({ 2: 0, 3: 0 }, { q: 0b10100101 });
    assert.equal(visto[7], 1, 'IOA es el bit 0');
    assert.equal(visto[16], 1, 'IOH es el bit 7');
  });

  /* ---------- 74381 ---------- */

  test('74381: las ocho funciones de la tabla', () => {
    const d = LAB_CHIPS['74381'];
    const A = 0b1010; // 10
    const B = 0b0110; // 6
    const montar = (sel, ci = 0) => {
      const v = {};
      [3, 1, 19, 17].forEach((p, i) => { v[p] = (A >> i) & 1; });
      [4, 2, 18, 16].forEach((p, i) => { v[p] = (B >> i) & 1; });
      [5, 6, 7].forEach((p, i) => { v[p] = (sel >> i) & 1; });
      v[15] = ci;
      return v;
    };
    const f = (sel, ci) => {
      const o = d.eval(montar(sel, ci));
      return o[8] | (o[9] << 1) | (o[11] << 2) | (o[12] << 3);
    };
    assert.equal(f(0), 0, '000 borrar');
    assert.equal(f(1, 1), (B + (~A & 15) + 1) & 15, '001 B menos A');
    assert.equal(f(2, 1), (A + (~B & 15) + 1) & 15, '010 A menos B');
    assert.equal(f(3), (A + B) & 15, '011 A más B');
    assert.equal(f(4), A ^ B, '100 XOR');
    assert.equal(f(5), A | B, '101 OR');
    assert.equal(f(6), A & B, '110 AND');
    assert.equal(f(7), 15, '111 todo a uno');
  });

  test('74381: el acarreo anticipado sale negado y distingue propagar de generar', () => {
    const d = LAB_CHIPS['74381'];
    const conA = (a, bb) => {
      const v = {};
      [3, 1, 19, 17].forEach((p, i) => { v[p] = (a >> i) & 1; });
      [4, 2, 18, 16].forEach((p, i) => { v[p] = (bb >> i) & 1; });
      return d.eval(v);
    };
    assert.equal(conA(0b1111, 0b1111)[14], 0, 'Pn a 0: todos los bits propagan');
    assert.equal(conA(0b1110, 0b0000)[14], 1, 'Pn a 1: el bit 0 no propaga');
    assert.equal(conA(0b1111, 0b1111)[13], 0, 'Gn a 0: el bit alto genera');
    assert.equal(conA(0b0000, 0b0000)[13], 1, 'Gn a 1: nadie genera');
  });

  /* ---------- 744060 ---------- */

  test('744060: cuenta con el flanco de bajada y Q4 es el bit 4', () => {
    const d = LAB_CHIPS['744060'];
    const s = d.init();
    const clk = (nivel) => {
      const v = { 11: nivel, 12: 0 };
      d.update(v, s, { tick: 0, prev: { 11: nivel ? 0 : 1 } });
      return d.outputs(v, s);
    };
    for (let i = 0; i < 16; i++) clk(0);
    const out = clk(1);
    assert.equal(s.n, 16, 'dieciséis bajadas dejan el contador en 16');
    assert.equal(out[7], 1, 'Q4 (bit 4) tiene que estar a 1 con 16');
    assert.equal(out[5], 0, 'Q5 (bit 5) a 0');
  });

  test('744060: MR a 1 borra sin reloj', () => {
    const d = LAB_CHIPS['744060'];
    const s = d.init();
    s.n = 1234;
    d.update({ 11: 0, 12: 1 }, s, { tick: 0, prev: {} });
    assert.equal(s.n, 0, 'MR tiene que dejar el contador a 0');
  });

  /* ---------- 74670 ---------- */

  test('74670: escribe en una dirección y lee de otra', () => {
    const d = LAB_CHIPS['74670'];
    const s = d.init();
    // Escribir 1001 en la dirección 1 (WA1 = 0, WA0 = 1): D1=1, D2=0, D3=0, D4=1.
    d.update({ 12: 0, 14: 1, 13: 0, 15: 1, 1: 0, 2: 0, 3: 1 }, s, { tick: 0, prev: { 12: 1 } });
    assert.equal(s.r[1], 0b1001, 'la palabra tiene que quedar en la dirección 1');
    assert.equal(s.r[0], 0, 'y la 0 no tocarse');
    // Leer la 1 con nOE a 0.
    const leido = d.outputs({ 11: 0, 5: 1, 4: 0 }, s);
    assert.equal(leido[10], 1, 'Q1');
    assert.equal(leido[9], 0, 'Q2');
    assert.equal(leido[7], 0, 'Q3');
    assert.equal(leido[6], 1, 'Q4');
    // Con nOE a 1 el cable se suelta.
    assert.deepEqual(d.outputs({ 11: 1, 5: 1, 4: 0 }, s), {}, 'sin nOE no debe sacar nada');
  });

  test('74670: la escritura va con el flanco de bajada, no con el nivel', () => {
    const d = LAB_CHIPS['74670'];
    const s = d.init();
    const v = { 12: 0, 14: 0, 13: 0, 15: 1, 1: 1, 2: 1, 3: 1 };
    d.update(v, s, { tick: 0, prev: { 12: 0 } });
    assert.equal(s.r[0], 0, 'con nWE ya a 0 no debe escribir otra vez');
    d.update(v, s, { tick: 0, prev: { 12: 1 } });
    assert.equal(s.r[0], 0b1111, 'con el flanco sí');
  });

  /* ---------- 74123, el monoestable ---------- */

  const { widthTicks } = await import(mod('catalog-logisim2.js'));

  /* Los cuatro valores de RC son atributos del integrado en Logisim, y su
     ancho de pulso no es «un tiempo»: son ticks del simulador, porque el
     motor no tiene tiempo continuo. Se comprueba contra la fórmula del
     descompilado (`Ttl74123.widthTicks`, factor 4,5·10⁻¹⁰ s), no contra
     la nuestra. */

  test('74123: el ancho del pulso es el de Logisim, en ticks', () => {
    /* R en kΩ, C en pF, f en Hz: t = 0,45·R·C segundos, y el pulso se
       cuenta en ticks de 1/f. Por eso los valores por defecto de Logisim
       (10 kΩ, 100 nF) no dan ni un tick a 1 Hz: 0,45 ms no llega a un
       segundo. Para ver un pulso largo hay que subir R·C o la frecuencia. */
    assert.equal(widthTicks(10, 100000, 1), 1, 'los valores por defecto no llegan a un tick');
    assert.equal(widthTicks(1000, 100000, 1), 1, '45 ms tampoco llegan a un tick a 1 Hz');
    assert.equal(widthTicks(1000, 100000, 1000), 45, '45 ms a 1 kHz son 45 ticks');
    assert.equal(widthTicks(1000, 100000, 10000), 450, 'a 10 kHz, diez veces más');
    assert.equal(widthTicks(0, 100000, 1000), 1, 'sin R no hay pulso: se queda en el mínimo');
    assert.equal(widthTicks(1000, 0, 1000), 1, 'sin C tampoco');
    assert.equal(widthTicks(1000, 100000, 0), 1, 'con frecuencia 0 no se divide por cero');
  });

  test('74123: B que sube con A a 0 dispara el pulso', () => {
    const d = LAB_CHIPS['74123'];
    const s = d.init();
    /* 1RD a 1 (no borra), 1A a 0, 1B sube. */
    const antes = { 1: 0, 2: 0, 3: 1 };
    let out = settle(d, antes, s, antes);
    assert.equal(out[13], 0, 'sin flanco, 1Q a 0');
    assert.equal(out[4], 1, 'y 1nQ a 1');
    const sube = { 1: 0, 2: 1, 3: 1 };
    out = settle(d, sube, s, antes);
    assert.equal(out[13], 1, 'con el flanco de 1B, 1Q a 1');
    assert.equal(out[4], 0, 'y 1nQ a 0');
  });

  test('74123: A que baja con B a 1 también dispara', () => {
    const d = LAB_CHIPS['74123'];
    const s = d.init();
    settle(d, { 1: 1, 2: 1, 3: 1 }, s, { 1: 1, 2: 1, 3: 1 });
    const out = settle(d, { 1: 0, 2: 1, 3: 1 }, s, { 1: 1, 2: 1, 3: 1 });
    assert.equal(out[13], 1, 'el flanco de bajada de 1A dispara');
  });

  test('74123: el pulso se acaba al cumplirse su ancho', () => {
    const d = LAB_CHIPS['74123'];
    const s = d.init();
    /* 1000 kΩ y 100 nF a 1 kHz: 45 ticks. */
    s.rc = { r1: 1000, c1: 100000, r2: 10, c2: 100000 };
    const quieto = { 1: 0, 2: 1, 3: 1 };
    const ctx = (tick, prev) => ({ tick, prev, tickHz: 1000 });
    d.update({ 1: 0, 2: 0, 3: 1 }, s, ctx(0, { 1: 0, 2: 0, 3: 1 }));
    d.update(quieto, s, ctx(1, { 1: 0, 2: 0, 3: 1 }));
    assert.equal(d.outputs(quieto, s)[13], 1, 'arranca en el tick 1');
    d.update(quieto, s, ctx(45, quieto));
    assert.equal(d.outputs(quieto, s)[13], 1, 'en el tick 45 todavía dura');
    d.update(quieto, s, ctx(46, quieto));
    assert.equal(d.outputs(quieto, s)[13], 0, 'y en el 46 ya se apagó');
  });

  test('74123: es redisparable, un disparo nuevo reinicia la cuenta', () => {
    const d = LAB_CHIPS['74123'];
    const s = d.init();
    s.rc = { r1: 1000, c1: 100000, r2: 10, c2: 100000 };
    const ctx = (tick, prev) => ({ tick, prev, tickHz: 1000 });
    d.update({ 1: 0, 2: 0, 3: 1 }, s, ctx(0, { 1: 0, 2: 0, 3: 1 }));
    d.update({ 1: 0, 2: 1, 3: 1 }, s, ctx(1, { 1: 0, 2: 0, 3: 1 }));
    assert.equal(s.h[0].start, 1, 'el pulso empieza en el tick 1');
    /* B baja en el 5 y vuelve a subir en el 6: el pulso vuelve a empezar,
       que es lo que significa «redisparable». */
    d.update({ 1: 0, 2: 0, 3: 1 }, s, ctx(5, { 1: 0, 2: 1, 3: 1 }));
    d.update({ 1: 0, 2: 1, 3: 1 }, s, ctx(6, { 1: 0, 2: 0, 3: 1 }));
    assert.equal(s.h[0].start, 6, 'el redisparo mueve el principio del pulso');
    assert.equal(d.outputs({ 1: 0, 2: 1, 3: 1 }, s)[13], 1, 'y sigue encendido');
  });

  test('74123: 1RD a 0 borra el pulso en el acto', () => {
    const d = LAB_CHIPS['74123'];
    const s = d.init();
    const ctx = (tick, prev) => ({ tick, prev, tickHz: 1 });
    d.update({ 1: 0, 2: 0, 3: 1 }, s, ctx(0, { 1: 0, 2: 0, 3: 1 }));
    d.update({ 1: 0, 2: 1, 3: 1 }, s, ctx(1, { 1: 0, 2: 0, 3: 1 }));
    assert.equal(d.outputs({ 1: 0, 2: 1, 3: 1 }, s)[13], 1, 'el pulso está vivo');
    d.update({ 1: 0, 2: 1, 3: 0 }, s, ctx(2, { 1: 0, 2: 1, 3: 1 }));
    assert.equal(d.outputs({ 1: 0, 2: 1, 3: 0 }, s)[13], 0, '1RD a 0 lo corta');
  });

  test('74123: las dos mitades son independientes y no se pisan', () => {
    const d = LAB_CHIPS['74123'];
    const s = d.init();
    const ctx = (tick, prev) => ({ tick, prev, tickHz: 1 });
    /* Dispara sólo la mitad 2 (patas 9, 10, 11) y mira la 1. */
    d.update({ 9: 0, 10: 0, 11: 1, 1: 0, 2: 0, 3: 1 }, s, ctx(0, { 9: 0, 10: 0, 11: 1, 1: 0, 2: 0, 3: 1 }));
    const v = { 9: 0, 10: 1, 11: 1, 1: 0, 2: 0, 3: 1 };
    d.update(v, s, ctx(1, { 9: 0, 10: 0, 11: 1, 1: 0, 2: 0, 3: 1 }));
    const out = d.outputs(v, s);
    assert.equal(out[5], 1, '2Q se enciende');
    assert.equal(out[12], 0, '2nQ se apaga');
    assert.equal(out[13], 0, '1Q sigue a 0');
    assert.equal(out[4], 1, '1nQ sigue a 1');
  });

  test('74123: las cuatro salidas están donde dice Logisim', () => {
    const d = LAB_CHIPS['74123'];
    const s = d.init();
    const out = d.outputs({}, s);
    assert.deepEqual(Object.keys(out).map(Number).sort((a, b) => a - b), [4, 5, 12, 13],
      '1Q en la 13, 1nQ en la 4, 2Q en la 5 y 2nQ en la 12');
  });

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
