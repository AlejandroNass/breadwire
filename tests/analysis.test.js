'use strict';

// Run: node tests/analysis.test.js
//
// La carga de cada red, que es lo que pinta el modo «Corriente» del 3D
// (`js/digital/lab/analysis.js`). Lo que se comprueba, sin navegador:
//
//   · la dirección de cada pata sale de `chipMeta().dirs` y NO de
//     `boardPins()` —esa es la trampa que dejaba todas las redes a cero—;
//   · una red con dos entradas cuenta dos, y una salida no cuenta como
//     entrada;
//   · los miliamperios son los del datasheet 74LS: 20 µA por entrada en
//     alta y 0,4 mA en baja;
//   · un visualizador de 7 segmentos son ocho entradas;
//   · sin montaje no se divide por cero.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = file => import(pathToFileURL(path.join(ROOT, file)).href);

let passed = 0;
let failed = 0;
const fails = [];
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; fails.push([name, e && e.message]); console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const A = await at('js/digital/lab/analysis.js');

  /* Un 7408 (cuádruple AND de 2 entradas) con las dos primeras entradas
     a dos interruptores y la salida 1Y a un LED. */
  function montaje() {
    const lab = E.createLab();
    const u = E.addChip(lab, '7408', 4, true);
    const vcc = E.addVcc(lab);
    const sw1 = E.addSwitch(lab, 'A');
    const sw2 = E.addSwitch(lab, 'B');
    const led = E.addLed(lab, 'Y0');
    E.addWire(lab, { comp: sw1.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: sw2.id, pin: 1 }, { comp: u.id, pin: 2 });
    E.addWire(lab, { comp: u.id, pin: 3 }, { comp: led.id, pin: 1 });
    E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: u.id, pin: 14 });
    E.settle(lab);
    return { lab, u, vcc, sw1, sw2, led };
  }

  const { lab, u } = montaje();
  const load = A.netLoad(lab, lab.values);

  test('cada red del montaje tiene su registro', () => {
    assert.ok(load.size > 0, 'no hay redes');
    const n1 = load.get(lab.netOf(u.id, 1));
    assert.ok(n1, 'la red de la pata 1 no está');
    assert.equal(n1.net, lab.netOf(u.id, 1));
  });

  test('una entrada sola cuenta una entrada', () => {
    const n = load.get(lab.netOf(u.id, 1));
    assert.equal(n.ins, 1, 'ins de la red de 1A');
    assert.equal(n.outs, 0, 'outs de la red de 1A');
  });

  test('la pata de salida cuenta como salida y no como entrada', () => {
    const n = load.get(lab.netOf(u.id, 3));
    assert.equal(n.outs, 1, 'outs de la red de 1Y');
    assert.equal(n.ins, 0, 'ins de la red de 1Y');
  });

  test('las patas de alimentación no cuentan como entradas', () => {
    const v = load.get(lab.netOf(u.id, 14));
    assert.ok(v, 'la red de VCC no está');
    assert.equal(v.ins, 0, 'VCC no debe tener entradas contadas');
  });

  test('el total de entradas es el del datasheet, no dos patas «nc»', () => {
    /* Un 7408 tiene OCHO entradas (1A 1B 2A 2B 3A 3B 4A 4B). Si se
       usara `boardPins()` saldrían dos patas «nc» y este número sería 0:
       es exactamente el fallo que tuvo la primera versión. */
    let ins = 0;
    for (const e of load.values()) ins += e.ins;
    assert.equal(ins, 8, 'entradas contadas en todo el integrado');
  });

  test('en baja cada entrada pide 0,4 mA', () => {
    const n = load.get(lab.netOf(u.id, 1));
    assert.equal(n.v, 0, 'la red debería estar a 0 V');
    assert.equal(n.mA, A.IIL_MA, 'mA en baja');
  });

  test('con la red en alta cada entrada pide 20 µA', () => {
    /* Se fuerza el valor de la red para no depender de los interruptores. */
    const v = new Map([[lab.netOf(u.id, 1), 1]]);
    const hi = A.netLoad(lab, v).get(lab.netOf(u.id, 1));
    assert.equal(hi.v, 5, 'v en alta');
    assert.ok(Math.abs(hi.mA - A.IIH_MA) < 1e-9, 'mA en alta: ' + hi.mA);
  });

  test('dos entradas en la misma red suman el doble', () => {
    const lab2 = E.createLab();
    const u2 = E.addChip(lab2, '7408', 4, true);
    const sw = E.addSwitch(lab2, 'A');
    /* Las dos entradas de la MISMA compuerta al mismo interruptor: la red
       lleva dos patas de entrada. */
    E.addWire(lab2, { comp: sw.id, pin: 1 }, { comp: u2.id, pin: 1 });
    E.addWire(lab2, { comp: sw.id, pin: 1 }, { comp: u2.id, pin: 2 });
    E.settle(lab2);
    const n = A.netLoad(lab2, lab2.values).get(lab2.netOf(u2.id, 1));
    assert.equal(n.ins, 2, 'ins de la red compartida');
    assert.equal(n.mA, 2 * A.IIL_MA, 'mA de la red compartida');
  });

  test('un visualizador de 7 segmentos son ocho entradas', () => {
    const lab3 = E.createLab();
    const d = E.addDisplay(lab3, null, true);
    E.settle(lab3);
    const l3 = A.netLoad(lab3, lab3.values);
    let ins = 0;
    for (const e of l3.values()) ins += e.ins;
    assert.equal(ins, 8, 'entradas del visualizador');
    assert.ok(d && d.id, 'el visualizador debería tener id');
  });

  test('un módulo de biblioteca cuenta por sus patas reales', () => {
    const lab4 = E.createLab();
    const m = E.addModule(lab4, 'adder');
    E.settle(lab4);
    const l4 = A.netLoad(lab4, lab4.values);
    let ins = 0;
    for (const e of l4.values()) ins += e.ins;
    assert.ok(ins > 0, 'el módulo no aportó ninguna entrada');
    assert.ok(m && m.id, 'el módulo debería tener id');
  });

  test('sin montaje, el fondo de escala es 1 y no se divide por cero', () => {
    const vacio = E.createLab();
    const l = A.netLoad(vacio, new Map());
    assert.equal(l.size, 0, 'una placa vacía no tiene redes');
    assert.equal(A.maxLoad(l), 1, 'fondo de escala por defecto');
  });

  test('el fondo de escala es la red más cargada', () => {
    const m = A.maxLoad(load);
    let max = 0;
    for (const e of load.values()) if (e.mA > max) max = e.mA;
    assert.equal(m, max > 0 ? max : 1);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
