'use strict';

// Run: node tests/lib.test.js
//
// Comprueba la biblioteca de componentes del esquemático (estilo Logisim
// Evolution) sin navegador: buses de varios bits, cableado, plexores,
// aritmética, memoria y biestables.
//
// Cada prueba monta un circuito mínimo, lo resuelve con el mismo motor
// que usa la interfaz y compara la salida con la cuenta hecha a mano.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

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
    console.log('        ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n        ') : e));
  }
}

async function run() {
  const C = await import(mod('circuit.js'));
  const L = await import(mod('lib.js'));
  const T = await import(mod('table.js'));

  /* ---------- utilidades ---------- */
  const input = (c, name, bits = 1) => C.addInput(c, name, 0, 0, bits);
  const output = (c, name, bits = 1) => C.addOutput(c, name, 400, 0, bits);
  const lib = (c, key, params = {}) => C.addLib(c, key, 120, 40, params);

  const wire = (c, a, pa, b, pb) => {
    const w = C.addWire(c, { comp: a.id, pin: pa }, { comp: b.id, pin: pb });
    assert.ok(w, 'el cable ' + a.id + ':' + pa + ' → ' + b.id + ':' + pb + ' se tendió');
    return w;
  };

  const inPin = (comp, name) => {
    const pins = L.libPins(comp);
    return pins.findIndex(p => p.dir === 'in' && p.name === name);
  };

  const outPin = (comp, name) => {
    const pins = L.libPins(comp);
    const ins = pins.filter(p => p.dir === 'in').length;
    return ins + pins.filter(p => p.dir === 'out').findIndex(p => p.name === name);
  };

  /* Valor de la salida `name` del componente con las entradas dadas. */
  const outVal = (c, comp, name, inputs = {}) => {
    const nets = C.buildNets(c);
    const res = C.evaluate(c, inputs, nets);
    return res.values.get(C.netNameForOut(comp, outPin(comp, name) - insCount(comp))) || 0;
  };

  const insCount = comp => L.libPins(comp).filter(p => p.dir === 'in').length;

  /* Monta `key` con sus entradas conectadas a pines de entrada A, B… y
     devuelve el componente. */
  const harness = (c, key, params, names) => {
    const comp = lib(c, key, params);
    const pins = L.libPins(comp).filter(p => p.dir === 'in');
    const srcs = {};
    names.forEach((name, i) => {
      if (!name) return;
      const src = input(c, name, pins[i].w);
      wire(c, src, 0, comp, i);
      srcs[name] = src;
    });
    return comp;
  };

  /* ---------- 1. valores y anchos ---------- */
  test('bits: máscara, signo y extensión', () => {
    assert.equal(L.maskOf(1), 1);
    assert.equal(L.maskOf(8), 255);
    assert.equal(L.toSigned(255, 8), -1);
    assert.equal(L.toSigned(128, 8), -128);
    assert.equal(L.extendValue(0b1111, 4, 8, false), 15);
    assert.equal(L.extendValue(0b1111, 4, 8, true), 255);
    assert.equal(L.extendValue(0b0111, 4, 8, true), 7);
  });

  test('bits: la etiqueta de un bus sale en hexadecimal', () => {
    assert.equal(L.valueLabel(0, 1), '0');
    assert.equal(L.valueLabel(1, 1), '1');
    assert.equal(L.valueLabel(10, 8), '0x0A');
    assert.equal(L.valueLabel(255, 8), '0xFF');
  });

  /* ---------- 2. cableado ---------- */
  test('constante y VCC/GND entregan su valor', () => {
    const c = C.newCircuit();
    const k = C.addLib(c, 'const', 0, 0, { bits: 8, value: 0xA5 });
    const vcc = C.addLib(c, 'power', 0, 0, { bits: 4 });
    const gnd = C.addLib(c, 'ground', 0, 0, { bits: 4 });
    assert.equal(outVal(c, k, 'Y'), 0xA5);
    assert.equal(outVal(c, vcc, 'Y'), 15);
    assert.equal(outVal(c, gnd, 'Y'), 0);
  });

  test('un túnel une dos puntos por nombre, sin cable', () => {
    const c = C.newCircuit();
    const a = input(c, 'A');
    const t1 = C.addLib(c, 'tunnel', 0, 0, { name: 'BUS', bits: 1, dir: 'entrada' });
    const t2 = C.addLib(c, 'tunnel', 100, 0, { name: 'BUS', bits: 1, dir: 'salida' });
    const y = output(c, 'Y');
    wire(c, a, 0, t1, 0);
    wire(c, t2, 0, y, 0);
    assert.equal(C.outputsOf(c, { A: 1 }).outputs.Y, 1);
    assert.equal(C.outputsOf(c, { A: 0 }).outputs.Y, 0);
  });

  test('el divisor de bus reparte los bits y el extensor los recompone', () => {
    const c = C.newCircuit();
    const a = input(c, 'A', 8);
    const sp = C.addLib(c, 'splitter', 100, 0, { fan: '4,4' });
    wire(c, a, 0, sp, 0);
    assert.equal(outVal(c, sp, 'S0', { A: 0xAF }), 0x0F, 'S0 se queda con los 4 bits bajos');
    assert.equal(outVal(c, sp, 'S1', { A: 0xAF }), 0x0A, 'S1 se queda con los 4 altos');

    const ext = C.addLib(c, 'extender', 100, 200, { inBits: 4, outBits: 8, sign: true });
    wire(c, sp, 2, ext, 0);
    assert.equal(outVal(c, ext, 'S', { A: 0xAF }), 0xFA, '0xA es negativo en 4 bits: se extiende con unos');
    assert.equal(outVal(c, ext, 'S', { A: 0x7F }), 0x07, '0x7 es positivo: se extiende con ceros');
  });

  /* ---------- 3. compuertas ---------- */
  test('compuertas: buffer, controlado y paridad', () => {
    const c = C.newCircuit();
    const buf = harness(c, 'buf', { bits: 4 }, ['A']);
    assert.equal(outVal(c, buf, 'S', { A: 9 }), 9);

    const ctrl = C.addLib(c, 'controlled', 100, 100, { bits: 4 });
    const en = input(c, 'EN');
    const a2 = input(c, 'A2', 4);
    wire(c, a2, 0, ctrl, 0);
    wire(c, en, 0, ctrl, 1);
    assert.equal(outVal(c, ctrl, 'S', { A2: 12, EN: 1 }), 12);
    assert.equal(outVal(c, ctrl, 'S', { A2: 12, EN: 0 }), 0);

    const par = C.addLib(c, 'evenparity', 100, 200, { bits: 3, nIns: 3 });
    const x = input(c, 'X', 3), y = input(c, 'Y', 3), z = input(c, 'Z', 3);
    wire(c, x, 0, par, 0); wire(c, y, 0, par, 1); wire(c, z, 0, par, 2);
    assert.equal(outVal(c, par, 'S', { X: 1, Y: 2, Z: 4 }), 0, 'tres unos distintos: XOR = 7, paridad par = 0');
    assert.equal(outVal(c, par, 'S', { X: 1, Y: 2, Z: 0 }), 4, '1^2 = 3, negado = 4 en 3 bits');
  });

  test('transistor, puerta de transmisión y «no conectar»', () => {
    const c = C.newCircuit();
    const tr = C.addLib(c, 'transistor', 100, 0, { bits: 4 });
    const g = input(c, 'G'), d = input(c, 'D', 4);
    wire(c, g, 0, tr, 0); wire(c, d, 0, tr, 1);
    assert.equal(outVal(c, tr, 'S', { G: 1, D: 9 }), 9);
    assert.equal(outVal(c, tr, 'S', { G: 0, D: 9 }), 0);

    const tg = C.addLib(c, 'transmission', 100, 100, { bits: 4 });
    const g2 = input(c, 'G2'), d2 = input(c, 'D2', 4);
    wire(c, g2, 0, tg, 0); wire(c, d2, 0, tg, 1);
    assert.equal(outVal(c, tg, 'S', { G2: 1, D2: 6 }), 6);

    const nc = C.addLib(c, 'donotconnect', 100, 200, { bits: 4 });
    assert.equal(L.libPins(nc).length, 1);
    assert.equal(L.libPins(nc)[0].dir, 'in');
    const a = input(c, 'A', 4);
    wire(c, a, 0, nc, 0);
    assert.equal(C.pinCount(nc), 1, 'la marca no tiene salida');
  });

  test('la resistencia de pull sólo sube lo que está al aire', () => {
    const c = C.newCircuit();
    const r = C.addLib(c, 'pullresistor', 100, 0, { bits: 1, pull: '1' });
    const y = output(c, 'Y');
    wire(c, r, 1, y, 0);
    /* Sin nada en la entrada la red está flotante: la resistencia la sube. */
    assert.equal(C.outputsOf(c, {}).outputs.Y, 1, 'al aire con pull-up: 1');

    /* Sujeta a 0 por una entrada: es un cero de verdad y no se sube. */
    const a = input(c, 'A');
    wire(c, a, 0, r, 0);
    assert.equal(C.outputsOf(c, { A: 0 }).outputs.Y, 0, 'un cero sujeto no se sube');
    assert.equal(C.outputsOf(c, { A: 1 }).outputs.Y, 1);

    const down = C.addLib(c, 'pullresistor', 100, 200, { bits: 4, pull: '0' });
    const y2 = output(c, 'Y2', 4);
    wire(c, down, 1, y2, 0);
    assert.equal(C.outputsOf(c, {}).outputs.Y2, 0, 'pull-down deja el bus a cero');
  });

  test('el POR da 1 en el primer paso y se apaga solo', () => {
    const c = C.newCircuit();
    const por = C.addLib(c, 'por', 100, 0);
    const y = output(c, 'RST');
    wire(c, por, 0, y, 0);
    assert.equal(C.outputsOf(c, {}).outputs.RST, 1, 'al encender, en 1');
    /* Repintar no es un paso: el lienzo resuelve el circuito en cada
       cambio y la señal tiene que seguir ahí. */
    C.advance(c, {});
    assert.equal(C.outputsOf(c, {}).outputs.RST, 1, 'un repintado no la gasta');
    C.advance(c, {}, null, { step: true });
    assert.equal(C.outputsOf(c, {}).outputs.RST, 0, 'tras el primer paso, en 0');
    C.advance(c, {}, null, { step: true });
    assert.equal(C.outputsOf(c, {}).outputs.RST, 0, 'y ya no vuelve');
    C.resetStates(c);
    assert.equal(C.outputsOf(c, {}).outputs.RST, 1, '«Reiniciar» lo vuelve a encender');
  });

  test('el grupo Cableado es el menú Wiring de Logisim, en su orden', () => {
    const grupo = L.LIB_GROUPS.find(g => g.name === 'Cableado');
    /* Al final, la herramienta de texto: en Logisim vive en «Base», pero
       aquí no hay grupo «Base» y una nota es una ayuda de dibujo más,
       como el túnel o la sonda. */
    assert.deepEqual(grupo.keys, ['pullresistor', 'const', 'tunnel', 'splitter', 'extender',
      'probe', 'clock', 'power', 'ground', 'transistor', 'transmission', 'donotconnect', 'por',
      'note']);
    for (const key of grupo.keys) {
      assert.ok(L.LIB_DEFS[key], 'la pieza «' + key + '» existe');
      assert.ok(L.libGlyph(key).length > 10, 'la pieza «' + key + '» tiene símbolo propio');
    }
  });

  test('el símbolo de cableado no mueve las patas', () => {
    const c = C.newCircuit();
    const r = C.addLib(c, 'pullresistor', 100, 0, { bits: 1, pull: '1' });
    const { h } = C.gateSize(r);
    assert.equal(h, C.LIB_HEAD + C.LIB_STEP + C.GLYPH_BAND, 'la caja crece por abajo, no por arriba');
    assert.deepEqual(C.pinPoint(r, 0), { x: 100, y: C.LIB_HEAD + C.LIB_STEP / 2 });
    assert.deepEqual(C.pinPoint(r, 1), { x: 100 + C.gateSize(r).w, y: C.LIB_HEAD + C.LIB_STEP / 2 });
  });

  test('el rótulo largo cabe en su caja, sin estirarla sin freno', () => {
    const c = C.newCircuit();
    const tg = C.addLib(c, 'transmission', 0, 0, { bits: 1 });
    assert.equal(C.libTitle(tg), 'Puerta de transmisión');
    const { w } = C.gateSize(tg);
    /* 6,4 px por carácter en la mono de 10 px, más el margen del rótulo. */
    assert.ok(14 + C.libTitle(tg).length * 6.4 <= w,
      'la caja mide lo que pide el rótulo (' + w + ' px)');
    assert.ok(w <= 158, 'pero no se estira sin freno');
    /* Una pieza corta sigue con la caja mínima de siempre. */
    assert.equal(C.gateSize(C.addLib(c, 'clock', 0, 0)).w, 92);
  });

  test('el desplazador también rota, como el de Logisim', () => {
    const c = C.newCircuit();
    const sh = C.addLib(c, 'shifter', 0, 0, { bits: 4, dir: 'rotar izquierda' });
    const a = input(c, 'A', 4), d = input(c, 'D', 4);
    wire(c, a, 0, sh, 0);
    wire(c, d, 0, sh, 1);
    assert.equal(outVal(c, sh, 'S', { A: 0b1001, D: 1 }), 0b0011, 'lo que sale por la izquierda entra por la derecha');
    sh.dir = 'rotar derecha';
    assert.equal(outVal(c, sh, 'S', { A: 0b1001, D: 1 }), 0b1100);
    /* Una distancia mayor que el ancho da la vuelta en vez de perderse. */
    assert.equal(outVal(c, sh, 'S', { A: 0b1001, D: 5 }), 0b1100);
    sh.dir = 'izquierda';
    assert.equal(outVal(c, sh, 'S', { A: 0b1001, D: 1 }), 0b0010, 'desplazar no rota');
  });

  test('el 555 en astable late con el paso, como un reloj', () => {
    /* No tiene pata CLK: si el motor no lo trata aparte, es una pieza muda. */
    const c = C.newCircuit();
    const t = C.addLib(c, 'ne555', 100, 0, { hz: 1, mode: 'astable' });
    const y = output(c, 'Y0');
    wire(c, t, 3, y, 0);
    const leer = () => C.outputsOf(c, {}).outputs.Y0;
    assert.equal(leer(), 0, 'arranca a 0');
    C.pulseClock(c, {});
    assert.equal(leer(), 1, 'un paso lo enciende');
    C.pulseClock(c, {});
    assert.equal(leer(), 0, 'otro paso lo apaga');
    /* En monoestable no late solo: sólo con TRIG. */
    const m = C.addLib(c, 'ne555', 100, 200, { hz: 1, mode: 'monoestable' });
    const y2 = output(c, 'Y1');
    wire(c, m, 3, y2, 0);
    const leer2 = () => C.outputsOf(c, {}).outputs.Y1;
    C.pulseClock(c, {});
    assert.equal(leer2(), 0, 'el monoestable no oscila solo');
  });

  test('el biestable dispara con el flanco que se le pida', () => {
    const c = C.newCircuit();
    const ff = C.addLib(c, 'dff', 100, 0, { bits: 1, trigger: 'bajada' });
    const d = input(c, 'D'), clk = input(c, 'CLK');
    wire(c, d, 0, ff, 0);
    wire(c, clk, 0, ff, 1);
    /* Con el reloj a 1 no ha habido flanco de bajada: no captura. */
    C.advance(c, { D: 1, CLK: 1 }, null, { step: true });
    assert.equal(outVal(c, ff, 'Q', { D: 1, CLK: 1 }), 0, 'la subida no lo captura');
    /* Al bajar, sí. */
    C.advance(c, { D: 1, CLK: 0 }, null, { step: true });
    assert.equal(outVal(c, ff, 'Q', { D: 1, CLK: 0 }), 1, 'la bajada lo captura');

    /* Y con el disparo de subida (el de siempre) hace lo contrario. */
    const ff2 = C.addLib(c, 'dff', 100, 200, { bits: 1, trigger: 'subida' });
    const d2 = input(c, 'D2'), clk2 = input(c, 'CLK2');
    wire(c, d2, 0, ff2, 0);
    wire(c, clk2, 0, ff2, 1);
    C.advance(c, { D: 1, CLK: 0, D2: 1, CLK2: 0 }, null, { step: true });
    C.advance(c, { D: 1, CLK: 0, D2: 1, CLK2: 1 }, null, { step: true });
    assert.equal(outVal(c, ff2, 'Q', { D2: 1, CLK2: 1 }), 1, 'la subida lo captura');
  });

  /* ---------- 4. plexores ---------- */
  test('multiplexor de 8 a 1 con selección de 3 bits', () => {
    const c = C.newCircuit();
    const mux = C.addLib(c, 'mux', 100, 0, { bits: 8, selBits: 3 });
    const data = [];
    for (let i = 0; i < 8; i++) {
      const s = input(c, 'E' + i, 8);
      wire(c, s, 0, mux, i);
      data.push(s);
    }
    const sel = input(c, 'S', 3);
    wire(c, sel, 0, mux, 8);
    for (let i = 0; i < 8; i++) {
      assert.equal(outVal(c, mux, 'S', { ['E' + i]: (i + 1) * 10, S: i }), (i + 1) * 10);
    }
    void data;
  });

  test('demultiplexor, decodificador y codificador de prioridad', () => {
    const c = C.newCircuit();
    const dx = C.addLib(c, 'dmux', 100, 0, { bits: 4, selBits: 2 });
    const e = input(c, 'E', 4), sel = input(c, 'SEL', 2);
    wire(c, e, 0, dx, 0); wire(c, sel, 0, dx, 1);
    assert.equal(outVal(c, dx, 'S2', { E: 9, SEL: 2 }), 9);
    assert.equal(outVal(c, dx, 'S0', { E: 9, SEL: 2 }), 0);

    const dec = C.addLib(c, 'decoder', 100, 100, { selBits: 3 });
    const dsel = input(c, 'DSEL', 3), den = input(c, 'DEN');
    wire(c, dsel, 0, dec, 0); wire(c, den, 0, dec, 1);
    assert.equal(outVal(c, dec, 'S5', { DSEL: 5, DEN: 1 }), 1);
    assert.equal(outVal(c, dec, 'S4', { DSEL: 5, DEN: 1 }), 0);
    assert.equal(outVal(c, dec, 'S5', { DSEL: 5, DEN: 0 }), 0);

    const enc = C.addLib(c, 'prioenc', 100, 200, { selBits: 3, enable: false });
    const e0 = input(c, 'P0'), e3 = input(c, 'P3'), e6 = input(c, 'P6');
    wire(c, e0, 0, enc, 0); wire(c, e3, 0, enc, 3); wire(c, e6, 0, enc, 6);
    /* La prioridad es la más alta: P6 gana a P3 y a P0. */
    assert.equal(outVal(c, enc, 'SEL', { P0: 1, P3: 1, P6: 1 }), 6);
    assert.equal(outVal(c, enc, 'GS', { P0: 1, P3: 1, P6: 1 }), 1);
    assert.equal(outVal(c, enc, 'GS', {}), 0);
  });

  test('selector de bit y contador de unos', () => {
    const c = C.newCircuit();
    const bs = C.addLib(c, 'bitsel', 100, 0, { bits: 8, selBits: 3 });
    const a = input(c, 'A', 8), s = input(c, 'S', 3);
    wire(c, a, 0, bs, 0); wire(c, s, 0, bs, 1);
    assert.equal(outVal(c, bs, 'S', { A: 0b10110010, S: 1 }), 1);
    assert.equal(outVal(c, bs, 'S', { A: 0b10110010, S: 0 }), 0);

    const ba = C.addLib(c, 'bitadder', 100, 100, { nIns: 5 });
    for (let i = 0; i < 5; i++) {
      const e = input(c, 'B' + i);
      wire(c, e, 0, ba, i);
    }
    assert.equal(outVal(c, ba, 'S', { B0: 1, B1: 1, B2: 0, B3: 1, B4: 1 }), 4);
  });

  /* ---------- 5. aritmética ---------- */
  test('sumador y restador con acarreo y préstamo', () => {
    const c = C.newCircuit();
    const ad = C.addLib(c, 'adder', 100, 0, { bits: 4 });
    const a = input(c, 'A', 4), b = input(c, 'B', 4), ci = input(c, 'CI');
    wire(c, a, 0, ad, 0); wire(c, b, 0, ad, 1); wire(c, ci, 0, ad, 2);
    assert.equal(outVal(c, ad, 'S', { A: 9, B: 6 }), 15);
    assert.equal(outVal(c, ad, 'Co', { A: 9, B: 6 }), 0);
    assert.equal(outVal(c, ad, 'S', { A: 15, B: 1 }), 0);
    assert.equal(outVal(c, ad, 'Co', { A: 15, B: 1 }), 1);
    assert.equal(outVal(c, ad, 'S', { A: 1, B: 2, CI: 1 }), 4);

    const sub = C.addLib(c, 'subtractor', 100, 100, { bits: 4 });
    const sa = input(c, 'SA', 4), sb = input(c, 'SB', 4);
    wire(c, sa, 0, sub, 0); wire(c, sb, 0, sub, 1);
    assert.equal(outVal(c, sub, 'S', { SA: 9, SB: 4 }), 5);
    assert.equal(outVal(c, sub, 'S', { SA: 4, SB: 9 }), 11);
    assert.equal(outVal(c, sub, 'Bo', { SA: 4, SB: 9 }), 1);
  });

  test('multiplicador, divisor, negador y exponente', () => {
    const c = C.newCircuit();
    const mul = C.addLib(c, 'multiplier', 100, 0, { bits: 4 });
    const ma = input(c, 'MA', 4), mb = input(c, 'MB', 4);
    wire(c, ma, 0, mul, 0); wire(c, mb, 0, mul, 1);
    assert.equal(outVal(c, mul, 'S', { MA: 7, MB: 5 }), 35);

    const div = C.addLib(c, 'divider', 100, 100, { bits: 4 });
    const da = input(c, 'DA', 4), db = input(c, 'DB', 4);
    wire(c, da, 0, div, 0); wire(c, db, 0, div, 1);
    assert.equal(outVal(c, div, 'Q', { DA: 13, DB: 3 }), 4);
    assert.equal(outVal(c, div, 'R', { DA: 13, DB: 3 }), 1);
    assert.equal(outVal(c, div, 'Q', { DA: 13, DB: 0 }), 0, 'dividir por cero no rompe');

    const neg = C.addLib(c, 'negator', 100, 200, { bits: 8 });
    const na = input(c, 'NA', 8);
    wire(c, na, 0, neg, 0);
    assert.equal(outVal(c, neg, 'S', { NA: 1 }), 255);
    assert.equal(outVal(c, neg, 'S', { NA: 128 }), 128);

    const exp = C.addLib(c, 'exponent', 100, 300, { bits: 8 });
    const ea = input(c, 'EA', 4), eb = input(c, 'EB', 4);
    wire(c, ea, 0, exp, 0); wire(c, eb, 0, exp, 1);
    assert.equal(outVal(c, exp, 'S', { EA: 3, EB: 3 }), 27);
    assert.equal(outVal(c, exp, 'S', { EA: 2, EB: 5 }), 32);
  });

  test('comparador, mínimo/máximo, absoluto, raíz y buscador', () => {
    const c = C.newCircuit();
    const cmp = C.addLib(c, 'comparator', 100, 0, { bits: 4, signed: true });
    const a = input(c, 'A', 4), b = input(c, 'B', 4);
    wire(c, a, 0, cmp, 0); wire(c, b, 0, cmp, 1);
    assert.equal(outVal(c, cmp, '>', { A: 7, B: 3 }), 1);
    assert.equal(outVal(c, cmp, '<', { A: 7, B: 3 }), 0);
    assert.equal(outVal(c, cmp, '=', { A: 7, B: 7 }), 1);
    assert.equal(outVal(c, cmp, '<', { A: 15, B: 1 }), 1, 'con signo, 15 es −1');

    const mm = C.addLib(c, 'minmax', 100, 100, { bits: 8, mode: 'máximo' });
    const x = input(c, 'X', 8), y = input(c, 'Y', 8);
    wire(c, x, 0, mm, 0); wire(c, y, 0, mm, 1);
    assert.equal(outVal(c, mm, 'S', { X: 4, Y: 9 }), 9);

    const abs = C.addLib(c, 'absolute', 100, 200, { bits: 8 });
    const av = input(c, 'AV', 8);
    wire(c, av, 0, abs, 0);
    assert.equal(outVal(c, abs, 'S', { AV: 0xF0 }), 16, '|−16| = 16');

    const sq = C.addLib(c, 'sqrt', 100, 300, { bits: 8 });
    const sv = input(c, 'SV', 8);
    wire(c, sv, 0, sq, 0);
    assert.equal(outVal(c, sq, 'S', { SV: 50 }), 7);

    const bf = C.addLib(c, 'bitfinder', 100, 400, { bits: 8, mode: 'el más alto' });
    const bv = input(c, 'BV', 8);
    wire(c, bv, 0, bf, 0);
    assert.equal(outVal(c, bf, 'IDX', { BV: 0b00101000 }), 5);
    assert.equal(outVal(c, bf, 'V', { BV: 0b00101000 }), 1);
    assert.equal(outVal(c, bf, 'V', { BV: 0 }), 0);
  });

  test('desplazador en las tres direcciones', () => {
    const c = C.newCircuit();
    const iz = C.addLib(c, 'shifter', 100, 0, { bits: 8, dir: 'izquierda' });
    const a = input(c, 'A', 8), d = input(c, 'D', 8);
    wire(c, a, 0, iz, 0); wire(c, d, 0, iz, 1);
    assert.equal(outVal(c, iz, 'S', { A: 3, D: 2 }), 12);
    const de = C.addLib(c, 'shifter', 100, 100, { bits: 8, dir: 'derecha' });
    const a2 = input(c, 'A2', 8), d2 = input(c, 'D2', 8);
    wire(c, a2, 0, de, 0); wire(c, d2, 0, de, 1);
    assert.equal(outVal(c, de, 'S', { A2: 0x80, D2: 2 }), 0x20);
    const ar = C.addLib(c, 'shifter', 100, 200, { bits: 8, dir: 'aritmética' });
    const a3 = input(c, 'A3', 8), d3 = input(c, 'D3', 8);
    wire(c, a3, 0, ar, 0); wire(c, d3, 0, ar, 1);
    assert.equal(outVal(c, ar, 'S', { A3: 0x80, D3: 2 }), 0xE0);
  });

  /* ---------- 6. memoria y secuenciales ---------- */
  const clockTo = (c, comp, name = 'CLK') => {
    const clk = C.addLib(c, 'clock', 0, 300, { hz: 1 });
    wire(c, clk, 0, comp, inPin(comp, name));
    return clk;
  };

  test('biestable D: captura en el flanco y se reinicia', () => {
    const c = C.newCircuit();
    const d = C.addLib(c, 'dff', 120, 0, { bits: 8 });
    const a = input(c, 'A', 8);
    wire(c, a, 0, d, inPin(d, 'D'));
    const r = input(c, 'R');
    wire(c, r, 0, d, inPin(d, 'R'));
    clockTo(c, d);
    assert.equal(outVal(c, d, 'Q', { A: 42 }), 0);
    C.pulseClock(c, { A: 42, R: 0 });
    assert.equal(outVal(c, d, 'Q', { A: 42, R: 0 }), 42);
    assert.equal(outVal(c, d, 'Qn', { A: 42, R: 0 }), 213);
    C.pulseClock(c, { A: 7, R: 0 });
    assert.equal(outVal(c, d, 'Q', { A: 7, R: 0 }), 7);
    C.pulseClock(c, { A: 7, R: 1 });
    assert.equal(outVal(c, d, 'Q', { A: 7, R: 1 }), 0);
  });

  test('biestables JK, T y SR', () => {
    const c = C.newCircuit();
    const jk = C.addLib(c, 'jkff', 120, 0, { bits: 1 });
    const j = input(c, 'J'), k = input(c, 'K');
    wire(c, j, 0, jk, inPin(jk, 'J')); wire(c, k, 0, jk, inPin(jk, 'K'));
    clockTo(c, jk);
    C.pulseClock(c, { J: 1, K: 0 });
    assert.equal(outVal(c, jk, 'Q', { J: 0, K: 0 }), 1, 'J=1 pone a 1');
    C.pulseClock(c, { J: 1, K: 1 });
    assert.equal(outVal(c, jk, 'Q', { J: 0, K: 0 }), 0, 'J=K=1 conmuta');
    C.pulseClock(c, { J: 1, K: 0 });
    C.pulseClock(c, { J: 0, K: 1 });
    assert.equal(outVal(c, jk, 'Q', { J: 0, K: 0 }), 0, 'K=1 pone a 0');

    const t = C.addLib(c, 'tff', 120, 100, { bits: 1 });
    const tv = input(c, 'T');
    wire(c, tv, 0, t, inPin(t, 'T'));
    clockTo(c, t);
    C.pulseClock(c, { T: 0 });
    assert.equal(outVal(c, t, 'Q', { T: 0 }), 0);
    C.pulseClock(c, { T: 1 });
    assert.equal(outVal(c, t, 'Q', { T: 0 }), 1);
    C.pulseClock(c, { T: 1 });
    assert.equal(outVal(c, t, 'Q', { T: 0 }), 0);

    const sr = C.addLib(c, 'srff', 120, 200, { bits: 1 });
    const s = input(c, 'S'), rr = input(c, 'R');
    wire(c, s, 0, sr, inPin(sr, 'S')); wire(c, rr, 0, sr, inPin(sr, 'R'));
    clockTo(c, sr);
    C.pulseClock(c, { S: 1, R: 0 });
    assert.equal(outVal(c, sr, 'Q', { S: 0, R: 0 }), 1);
    C.pulseClock(c, { S: 0, R: 1 });
    assert.equal(outVal(c, sr, 'Q', { S: 0, R: 0 }), 0);
  });

  test('registro con enable y reset', () => {
    const c = C.newCircuit();
    const reg = C.addLib(c, 'register', 120, 0, { bits: 8 });
    const d = input(c, 'D', 8), en = input(c, 'EN'), r = input(c, 'R');
    wire(c, d, 0, reg, inPin(reg, 'D'));
    wire(c, en, 0, reg, inPin(reg, 'EN'));
    wire(c, r, 0, reg, inPin(reg, 'R'));
    clockTo(c, reg);
    C.pulseClock(c, { D: 0x5A, EN: 0, R: 0 });
    assert.equal(outVal(c, reg, 'Q', { D: 0x5A, EN: 0 }), 0, 'con EN=0 no carga');
    C.pulseClock(c, { D: 0x5A, EN: 1, R: 0 });
    assert.equal(outVal(c, reg, 'Q', { D: 0x11, EN: 0 }), 0x5A, 'conserva el valor');
    C.pulseClock(c, { D: 0x11, EN: 1, R: 0 });
    assert.equal(outVal(c, reg, 'Q', { D: 0, EN: 0 }), 0x11);
    C.pulseClock(c, { D: 0, EN: 1, R: 1 });
    assert.equal(outVal(c, reg, 'Q', { D: 0, EN: 0 }), 0);
  });

  test('contador de 4 bits: cuenta, carga y reinicia', () => {
    const c = C.newCircuit();
    const ct = C.addLib(c, 'counter', 120, 0, { bits: 4, dir: 'arriba' });
    const en = input(c, 'EN');
    wire(c, en, 0, ct, inPin(ct, 'EN'));
    clockTo(c, ct);
    C.pulseClock(c, { EN: 1 });
    assert.equal(outVal(c, ct, 'Q', { EN: 1 }), 1);
    C.pulseClock(c, { EN: 1 });
    assert.equal(outVal(c, ct, 'Q', { EN: 1 }), 2);
    C.pulseClock(c, { EN: 0 });
    assert.equal(outVal(c, ct, 'Q', { EN: 0 }), 2, 'con EN=0 se para');
    C.resetStates(c);
    C.pulseClock(c, { EN: 1 });
    assert.equal(outVal(c, ct, 'Q', { EN: 1 }), 1, 'reiniciar lo devuelve a 0');

    const down = C.addLib(c, 'counter', 120, 200, { bits: 4, dir: 'abajo' });
    const enDown = C.addLib(c, 'const', 20, 200, { bits: 1, value: 1 });
    wire(c, enDown, 0, down, inPin(down, 'EN'));
    clockTo(c, down);
    C.pulseClock(c, {});
    assert.equal(outVal(c, down, 'Q', {}), 15, 'hacia abajo desde 0 da el máximo');
  });

  test('registro de desplazamiento serie → paralelo', () => {
    const c = C.newCircuit();
    const sr = C.addLib(c, 'shiftreg', 120, 0, { bits: 4, dir: 'izquierda' });
    const d = input(c, 'D'), en = input(c, 'EN');
    wire(c, d, 0, sr, inPin(sr, 'D'));
    wire(c, en, 0, sr, inPin(sr, 'EN'));
    clockTo(c, sr);
    for (const bit of [1, 0, 1, 1]) C.pulseClock(c, { D: bit, EN: 1 });
    assert.equal(outVal(c, sr, 'Q', { D: 0, EN: 1 }), 0b1011);
  });

  test('RAM: escribe, conserva y lee; ROM: contenido fijo', () => {
    const c = C.newCircuit();
    const ram = C.addLib(c, 'ram', 120, 0, { addrBits: 3, dataBits: 8 });
    const a = input(c, 'A', 3), d = input(c, 'D', 8), we = input(c, 'WE');
    wire(c, a, 0, ram, inPin(ram, 'A'));
    wire(c, d, 0, ram, inPin(ram, 'D'));
    wire(c, we, 0, ram, inPin(ram, 'WE'));
    clockTo(c, ram);
    assert.equal(outVal(c, ram, 'Q', { A: 2 }), 0);
    C.pulseClock(c, { A: 2, D: 0x9C, WE: 1 });
    assert.equal(outVal(c, ram, 'Q', { A: 2, D: 0, WE: 0 }), 0x9C);
    assert.equal(outVal(c, ram, 'Q', { A: 3, D: 0, WE: 0 }), 0);

    const rom = C.addLib(c, 'rom', 120, 200, { addrBits: 2, dataBits: 8, rom: '0A1F2B3C' });
    const ra = input(c, 'RA', 2);
    wire(c, ra, 0, rom, 0);
    assert.equal(outVal(c, rom, 'Q', { RA: 1 }), 0x1F);
    assert.equal(outVal(c, rom, 'Q', { RA: 3 }), 0x3C);
  });

  test('RAM: «bits por línea» desalinea y «transparente» decide qué enseña Q', () => {
    /* Una RAM cableada, con A, D, WE y reloj. */
    const montar = params => {
      const c = C.newCircuit();
      const ram = C.addLib(c, 'ram', 120, 0, params);
      wire(c, input(c, 'A', 4), 0, ram, inPin(ram, 'A'));
      wire(c, input(c, 'D', 8), 0, ram, inPin(ram, 'D'));
      wire(c, input(c, 'WE'), 0, ram, inPin(ram, 'WE'));
      clockTo(c, ram);
      return { c, ram };
    };

    /* --- desalineación: la dirección cuenta bytes --- */
    const { c: c1, ram: r1 } = montar({ addrBits: 4, dataBits: 8, lineSize: 2 });
    C.pulseClock(c1, { A: 3, D: 0x55, WE: 1 });
    assert.equal(outVal(c1, r1, 'Q', { A: 3, D: 0, WE: 0 }), 0,
      'con lineSize 2, la dirección impar no escribe');
    C.pulseClock(c1, { A: 2, D: 0x55, WE: 1 });
    assert.equal(outVal(c1, r1, 'Q', { A: 2, D: 0, WE: 0 }), 0x55,
      'la dirección par sí escribe');
    assert.equal(outVal(c1, r1, 'Q', { A: 0, D: 0, WE: 0 }), 0,
      'la dirección 0 es otra palabra (la 0, no la 1)');
    assert.equal(outVal(c1, r1, 'Q', { A: 4, D: 0, WE: 0 }), 0,
      'la dirección 4 es la palabra 2, que está vacía');

    /* --- transparente (por defecto): Q enseña lo recién escrito --- */
    const { c: c2, ram: r2 } = montar({ addrBits: 4, dataBits: 8 });
    C.pulseClock(c2, { A: 1, D: 0x11, WE: 1 });
    C.pulseClock(c2, { A: 1, D: 0x22, WE: 1 });
    assert.equal(outVal(c2, r2, 'Q', { A: 1, D: 0, WE: 1 }), 0x22,
      'la RAM transparente enseña el valor nuevo en el mismo flanco');

    /* --- lectura antes de escribir: enseña el anterior --- */
    const { c: c3, ram: r3 } = montar({ addrBits: 4, dataBits: 8, transparente: false });
    C.pulseClock(c3, { A: 1, D: 0x11, WE: 1 });
    assert.equal(outVal(c3, r3, 'Q', { A: 1, D: 0, WE: 0 }), 0x11,
      'sin WE ya se ve lo escrito');
    C.pulseClock(c3, { A: 1, D: 0x22, WE: 1 });
    assert.equal(outVal(c3, r3, 'Q', { A: 1, D: 0, WE: 1 }), 0x11,
      'con WE activo se ve lo que había antes del flanco');
    assert.equal(outVal(c3, r3, 'Q', { A: 1, D: 0, WE: 0 }), 0x22,
      'cuando WE baja se ve el valor nuevo');

    /* --- y los dos parámetros viajan con el circuito guardado --- */
    const plano = JSON.parse(JSON.stringify(r3));
    assert.equal(plano.lineSize, 1);
    assert.equal(plano.transparente, false);
  });

  test('generador aleatorio: cambia con el reloj y se reinicia', () => {
    const c = C.newCircuit();
    const rnd = C.addLib(c, 'random', 120, 0, { bits: 8, seed: 7 });
    const en = input(c, 'EN');
    wire(c, en, 0, rnd, inPin(rnd, 'EN'));
    clockTo(c, rnd);
    const a = outVal(c, rnd, 'Q', { EN: 1 });
    C.pulseClock(c, { EN: 1 });
    const b = outVal(c, rnd, 'Q', { EN: 1 });
    assert.notEqual(a, b, 'el valor cambia en cada paso');
    C.resetStates(c);
    assert.equal(outVal(c, rnd, 'Q', { EN: 1 }), 7, 'la semilla vuelve');
  });

  /* ---------- 7. geometría y cableado ---------- */
  test('geometría: cada pata cae donde dice pinPoint y se puede cablear', () => {
    const c = C.newCircuit();
    const mux = C.addLib(c, 'mux', 100, 50, { bits: 4, selBits: 2 });
    assert.equal(C.pinCount(mux), 4 + 1 + 1, 'cuatro datos + selección + salida');
    assert.equal(C.inputCount(mux), 5);
    assert.equal(C.outputCount(mux), 1);
    for (let i = 0; i < C.pinCount(mux); i++) {
      const p = C.pinPoint(mux, i);
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), 'la pata ' + i + ' tiene posición');
    }
    const a = input(c, 'A', 4);
    assert.equal(C.addWire(c, { comp: mux.id, pin: 5 }, { comp: a.id, pin: 0 }), null, 'dos salidas no se unen');
  });

  test('anchos: un bus de 16 bits conserva el valor completo', () => {
    const c = C.newCircuit();
    const a = input(c, 'A', 16), b = input(c, 'B', 16);
    const ad = C.addLib(c, 'adder', 100, 0, { bits: 16 });
    wire(c, a, 0, ad, 0); wire(c, b, 0, ad, 1);
    assert.equal(outVal(c, ad, 'S', { A: 0x1234, B: 0x0001 }), 0x1235);
  });

  test('la tabla de verdad sigue funcionando después de tocar la biblioteca', () => {
    const cells = T.makeCells(3, 1);
    for (const m of [3, 5, 6, 7]) cells[m][0] = 1;
    const c = C.fromTable(cells, 3, 1, 'sop');
    const check = C.compareWithTable(c, cells, 3, 1);
    assert.equal(check.ok, true);
    assert.equal(C.gateCount(c) > 0, true);
  });

  test('la comprobación acepta salidas con nombre propio', () => {
    const cells = T.makeCells(2, 1);
    cells[1][0] = 1; cells[2][0] = 1; cells[3][0] = 1;
    const c = C.fromTable(cells, 2, 1, 'sop');
    const out = c.comps.find(x => x.kind === 'out');
    out.name = 'SAL';
    assert.equal(C.compareWithTable(c, cells, 2, 1, ['SAL']).ok, true);
  });

  /* ---------- texto libre (herramienta de texto de Logisim) ----------
     No tiene patas ni evalúa nada, así que lo que hay que comprobar es
     que no estorba: que el circuito sigue resolviendo con una nota
     dentro y que su caja se mide por el texto, no por 92 px de caja. */
  test('la nota es una pieza de la biblioteca sin patas', () => {
    assert.ok(L.LIB_DEFS.note, 'no existe la pieza «note»');
    assert.deepEqual(L.LIB_DEFS.note.pins({}), []);
    const grupo = L.LIB_GROUPS.find(g => g.name === 'Cableado');
    assert.ok(grupo && grupo.keys.includes('note'), 'no está en la paleta');
    assert.ok(L.libGlyph('note'), 'la paleta se queda sin icono');
  });

  test('y no cambia el resultado del circuito donde se escribe', () => {
    const c = C.newCircuit();
    const a = input(c, 'A');
    const y = output(c, 'Y');
    const nota = C.addLib(c, 'note', 60, 200, { text: 'suma de A' });
    assert.ok(nota && nota.id);
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: y.id, pin: 0 });
    /* La nota no se come ni el cable ni la red: A pasa a Y igual que sin
       ella, en los dos valores. */
    assert.equal(C.outputsOf(c, { A: 1 }).outputs.Y, 1);
    assert.equal(C.outputsOf(c, { A: 0 }).outputs.Y, 0);
  });

  test('su caja crece con el texto y con el cuerpo de letra', () => {
    const c = C.newCircuit();
    const corta = C.addLib(c, 'note', 0, 0, { text: 'ab', size: 14 });
    const larga = C.addLib(c, 'note', 0, 0, { text: 'una nota bastante más larga', size: 14 });
    const grande = C.addLib(c, 'note', 0, 0, { text: 'una nota bastante más larga', size: 24 });
    const w = comp => C.gateSize(comp).w;
    const h = comp => C.gateSize(comp).h;
    assert.ok(w(larga) > w(corta), 'el ancho no sigue al texto');
    assert.ok(h(grande) > h(larga), 'el alto no sigue al cuerpo de letra');
    /* Dos renglones ocupan el doble: la nota respeta los saltos. */
    const dos = C.addLib(c, 'note', 0, 0, { text: 'uno\ndos', size: 14 });
    assert.ok(h(dos) > h(corta) * 1.6, 'no reserva el segundo renglón');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
