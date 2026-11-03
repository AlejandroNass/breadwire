'use strict';

// Run: node tests/lib.test.js
//
// Comprueba la biblioteca de componentes del esquemático sin navegador:
// buses de varios bits, cableado, plexores,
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

  test('el grupo Cableado va en el orden del menú de cableado', () => {
    const grupo = L.LIB_GROUPS.find(g => g.name === 'Cableado');
    /* Al final, la herramienta de texto: no es cableado, pero aquí no
       hay grupo «Base» y una nota es una ayuda de dibujo más, como el
       túnel o la sonda. */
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

  test('el desplazador también rota', () => {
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

  /* ---------- texto libre (la herramienta de texto) ----------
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

  /* ---------- 12. lo que la cobertura decía que nadie tocaba ---------- */
  /* V7.01. Estas pruebas no añaden producto: cierran líneas de `lib.js` que
     ningún caso ejercitaba. Cada bloque va con lo que la línea HACE, no con
     la lista de líneas, para que sigan valiendo si el fichero se mueve. */

  test('bits: el techo de 32 y los valores imposibles del ancho', () => {
    assert.equal(L.maskOf(32), 0xFFFFFFFF, 'a 32 bits la máscara es la palabra entera');
    assert.equal(L.maskOf(0), 0, 'a 0 bits no queda ningún bit');
    /* `clampBits` es la puerta de todo el ancho de bus: nunca devuelve algo
       que los operadores de JavaScript no puedan manejar. */
    assert.equal(L.clampBits(0), 1, 'un bus de 0 bits no existe: mínimo 1');
    assert.equal(L.clampBits(99), 32, 'nadie tiene 99 bits: máximo 32');
    assert.equal(L.clampBits(7.6), 8, 'el ancho se redondea al entero más cercano');
    assert.equal(L.clampBits('x'), 1, 'un ancho que no es número cae al mínimo');
    assert.equal(L.clampBits(NaN), 1, 'NaN no es un ancho');
    assert.equal(L.clampBits(-5), 1, 'un ancho negativo cae al mínimo');
  });

  test('bits: la etiqueta rellena hasta el ancho del bus y no más', () => {
    /* Hasta 4 bits no se rellena: «0xF» se lee mejor que «0x0F» en un bus
       corto y es lo que se ve en los cables de una compuerta. */
    assert.equal(L.valueLabel(0xF, 4), '0xF');
    assert.equal(L.valueLabel(0xF, 5), '0x0F', 'a 5 bits ya se rellena a dos dígitos');
    assert.equal(L.valueLabel(0xABCD, 16), '0xABCD');
    assert.equal(L.valueLabel(0x1, 16), '0x0001', 'un bus de 16 siempre enseña cuatro dígitos');
    /* El valor se enmascara: lo que entra de más no se pinta. */
    assert.equal(L.valueLabel(0x1FF, 8), '0xFF');
    assert.equal(L.valueLabel(undefined, 8), '0x00', 'sin valor, cero');
  });

  test('los siete segmentos de un dígito hexadecimal, y nada más', () => {
    /* Los segmentos van en el orden a b c d e f g; el 10 enciende los seis
       que forman la «A» y deja apagado el del centro. */
    assert.equal(L.segmentsOf(10).join(''), '1110111');
    assert.equal(L.segmentsOf(0).join(''), '1111110');
    assert.equal(L.segmentsOf(8).join(''), '1111111');
    assert.equal(L.segmentsOf(15).join(''), '1000111');
    assert.equal(L.segmentsOf(16), null, 'no hay dígito 16 que dibujar');
    assert.equal(L.segmentsOf(-1), null, 'ni dígito negativo');
    assert.equal(L.segmentsOf('7').join(''), L.segmentsOf(7).join(''), 'el texto se acepta');
    assert.equal(L.segmentsOf(7.4).join(''), L.segmentsOf(7).join(''), 'se redondea');
    assert.equal(L.segmentsOf(undefined).join(''), L.segmentsOf(0).join(''), 'sin valor, cero');
  });

  test('el valor de coma flotante va y vuelve sin perder un bit', () => {
    /* Los valores que un float32 representa exactos tienen que volver
       idénticos. Otros (1e-8, π) se redondean al representarlos, y eso NO
       es un defecto: es lo que hace un float32 de verdad. */
    for (const x of [0, 1, -1, 0.5, 1.5, 3.75, -2.25, 1e8, 65536 + 0.5]) {
      assert.equal(L.bitsToFloat(L.floatToBits(x)), x, 'ida y vuelta de ' + x);
    }
    /* Los que no son exactos vuelven al float32 más cercano, que es lo
       mismo que haría el hardware. */
    for (const x of [Math.PI, 1e-8, 0.1]) {
      const ida = L.bitsToFloat(L.floatToBits(x));
      assert.ok(Math.abs(ida - x) <= Math.abs(x) * 1e-6 + 1e-12,
        'vuelve cerca de ' + x + ': ' + ida);
      assert.equal(L.bitsToFloat(L.floatToBits(ida)), ida, 'y ya no se mueve más');
    }
    assert.ok(Number.isNaN(L.bitsToFloat(L.floatToBits(NaN))), 'NaN sigue siendo NaN');
    assert.equal(L.bitsToFloat(L.floatToBits(Infinity)), Infinity);
    /* Sin valor no se cuela basura: `undefined` es cero, no un NaN latente.
       Pero un NaN de verdad NO se convierte en cero: es justo lo que
       distingue una división por cero de un resultado válido. */
    assert.equal(L.bitsToFloat(undefined), 0);
    assert.equal(L.floatToBits(undefined), 0);
    assert.equal(L.floatToBits(null), 0);
    assert.equal(L.floatToBits(''), 0);
    assert.ok(Number.isNaN(L.bitsToFloat(L.floatToBits('x'))), 'un texto no numérico es NaN, como Number()');
    /* Y el NaN llega hasta allí donde tiene que llegar. */
    const b = L.floatToBits;
    assert.ok(Number.isNaN(L.bitsToFloat(L.LIB_DEFS.fpdiv.eval({ key: 'fpdiv' }, [b(0), b(0)])[0])), '0/0 es NaN');
    assert.ok(Number.isNaN(L.bitsToFloat(L.LIB_DEFS.fpsqrt.eval({ key: 'fpsqrt' }, [b(-1)])[0])), '√−1 es NaN');
    assert.ok(Number.isNaN(L.bitsToFloat(L.LIB_DEFS.fpsub.eval({ key: 'fpsub' }, [b(Infinity), b(Infinity)])[0])), '∞−∞ es NaN');
  });

  test('la ROM y la PLA leen su texto tolerando cómo se escribe', () => {
    /* ROM: el texto se lee en hexadecimal, separado por lo que sea, y los
       caracteres que no son dígito se ignoran. La ROM real se escribe a
       mano y lleva comas, espacios y saltos de línea mezclados. */
    assert.equal(L.parseRomText('A5', 8).join(','), '165');
    assert.equal(L.parseRomText('A5\n0F 00', 8).join(','), '165,15,0');
    assert.equal(L.parseRomText('A5, 0F;00', 8).join(','), '165,15,0');
    assert.equal(L.parseRomText('zz A5', 8).join(','), '165', 'las letras que no son hex se tiran');
    assert.equal(L.parseRomText('', 8).join(','), '');
    /* El texto se trocea por dígitos hexadecimales según el ancho: a 4
       bits cada dígito es una posición, así que «FF» son dos posiciones
       de 15, no una de 255. */
    assert.equal(L.parseRomText('FF', 4).join(','), '15,15');

    /* PLA: cada término es `entrada=salida`; `-` y `x` son «da igual». */
    const t = L.parsePlaTerms('1-0=1', 3, 2);
    assert.equal(t.length, 1);
    assert.equal(t[0].p.join(','), '1,-1,0', 'el guion queda como «indiferente»');
    assert.equal(t[0].o, 1, 'sale el bit 0');
    const dos = L.parsePlaTerms('10=01', 2, 2);
    assert.equal(dos.length, 1);
    assert.equal(dos[0].o, 2, 'y con dos bits de salida, el segundo término enciende el bit 1');
    /* Lo que no se puede leer se tira, no se inventa. */
    assert.equal(L.parsePlaTerms('', 3, 2).length, 0);
    assert.equal(L.parsePlaTerms('10', 3, 2).length, 0, 'sin «=» no hay término');
    assert.equal(L.parsePlaTerms('10=', 3, 2).length, 0, 'un término de 2 bits no llena 3 entradas');
    assert.equal(L.parsePlaTerms('1q0=1', 3, 2).length, 0, 'un carácter que no es 0/1/-/x invalida el término');
  });

  test('el divisor de bus reparte por mapa explícito o por reparto', () => {
    /* Mapa explícito: `bits` manda sobre `fan`, y los rangos se escriben de
       menor a mayor aunque se tecleen al revés. */
    assert.deepEqual(L.splitterGroups({ bits: '0;1;2-3' }).map(g => g.lo + ':' + g.w).join(' '), '0:1 1:1 2:2');
    assert.deepEqual(L.splitterGroups({ bits: '3-2' }).map(g => g.lo + ':' + g.w).join(' '), '2:2', 'un rango al revés se endereza');
    /* Reparto: `fan` en orden, con lo que sobre y lo que falte. */
    assert.deepEqual(L.splitterGroups({ fan: '4,4' }).map(g => g.lo + ':' + g.w).join(' '), '0:4 4:4');
    assert.deepEqual(L.splitterGroups({ fan: '2,3,1' }).map(g => g.lo + ':' + g.w).join(' '), '0:2 2:3 5:1');
    /* Sin nada escrito, el divisor es de cuatro ramas de un bit. */
    assert.deepEqual(L.splitterGroups({}).map(g => g.lo + ':' + g.w).join(' '), '0:1 1:1 2:1 3:1');
    /* El ancho del bus es el bit más alto usado, más uno. */
    assert.equal(L.splitterWidth({ bits: '0;1;2-3' }), 4);
    assert.equal(L.splitterWidth({ fan: '8' }), 8);
    assert.equal(L.splitterWidth({}), 4);
    /* Un `fan` con basura no rompe: lo que no es número vale 1. */
    assert.deepEqual(L.splitterFan({ fan: 'x,0,2' }).join(','), '1,1,2');
    assert.deepEqual(L.splitterFan({}).join(','), '1,1,1,1');
    assert.deepEqual(L.splitterFan({ fan: '0' }).join(','), '1');
  });

  test('la etiqueta de una pata sólo dice el ancho si es bus', () => {
    assert.equal(L.pinText({ name: 'A', w: 1 }), 'A');
    assert.equal(L.pinText({ name: 'A', w: 4 }), 'A·4', 'un bus enseña su ancho');
    assert.equal(L.pinText({ name: 'Q', w: 32 }), 'Q·32');
  });

  test('los parámetros de una pieza salen de su ficha, o no salen', () => {
    /* `defaultParams` es lo que rellena el editor al soltar una pieza: si
       inventara claves, la pieza nacería con parámetros que su `eval` no
       lee. */
    const d = L.defaultParams('counter');
    assert.equal(typeof d.bits, 'number');
    assert.equal(d.bits, 4, 'el contador nace de 4 bits');
    assert.deepEqual(L.defaultParams('no-existe'), {}, 'una clave que no existe no inventa parámetros');
    assert.deepEqual(L.defaultParams('note'), L.LIB_DEFS.note.params
      ? Object.fromEntries(L.LIB_DEFS.note.params.map(p => [p.key, p.def])) : {});
    /* `paramDef` es la ficha de UN parámetro, para pintar su control. */
    const def = L.paramDef('counter', 'bits');
    assert.ok(def && def.key === 'bits' && def.min === 1 && def.max === 16);
    assert.equal(L.paramDef('counter', 'no-existe'), null);
    assert.equal(L.paramDef('no-existe', 'bits'), null, 'una pieza que no existe no tiene parámetros');
  });

  test('la aritmética de coma flotante da lo que da una calculadora', () => {
    const f = x => L.bitsToFloat(x);
    const b = x => L.floatToBits(x);
    const ev = (key, params, ins) => {
      const def = L.LIB_DEFS[key];
      const comp = { key, ...L.defaultParams(key), ...params };
      const st = def.init ? def.init(comp) : null;
      if (st) comp.state = st;
      return def.eval(comp, ins);
    };
    assert.equal(f(ev('fpadd', {}, [b(1.25), b(2.5)])[0]), 3.75);
    assert.equal(f(ev('fpsub', {}, [b(1), b(4)])[0]), -3);
    assert.equal(f(ev('fpmul', {}, [b(3), b(0.5)])[0]), 1.5);
    assert.equal(f(ev('fpdiv', {}, [b(7), b(2)])[0]), 3.5);
    assert.equal(f(ev('fpabs', {}, [b(-2.5)])[0]), 2.5, 'el absoluto quita el signo');
    assert.equal(f(ev('fpneg', {}, [b(2.5)])[0]), -2.5, 'y el negador lo pone');
    assert.equal(f(ev('fpsqrt', {}, [b(9)])[0]), 3);
    assert.equal(f(ev('fpexp', {}, [b(0)])[0]), 1);
    assert.equal(f(ev('fplog', { mode: 'base 2' }, [b(8)])[0]), 3);
    assert.equal(f(ev('fplog', { mode: 'base 10' }, [b(1000)])[0]), 3);
    assert.ok(Math.abs(f(ev('fplog', {}, [b(Math.E)])[0]) - 1) < 1e-6, 'sin modo, logaritmo natural');
    assert.equal(f(ev('fpminmax', { mode: 'máximo' }, [b(3), b(9)])[0]), 9);
    assert.equal(f(ev('fpminmax', {}, [b(3), b(9)])[0]), 3, 'por defecto, el mínimo');
    assert.equal(f(ev('fptrig', { fn: 'cos' }, [b(0)])[0]), 1);
    assert.ok(Math.abs(f(ev('fptrig', { fn: 'sin' }, [b(0)])[0])) < 1e-9);
    assert.ok(Math.abs(f(ev('fptrig', { fn: 'no-existe' }, [b(0.5)])[0]) - Math.sin(0.5)) < 1e-6,
      'una función que no existe cae al seno');
    /* Redondeo: el modo por defecto redondea, no trunca. */
    assert.equal(f(ev('fpround', { mode: 'truncar' }, [b(-2.7)])[0]), -2);
    assert.equal(f(ev('fpround', {}, [b(-2.7)])[0]), -3);
    assert.equal(f(ev('fpround', {}, [b(-2.5)])[0]), -3, 'el .5 se va lejos del cero');
    /* Y el comparador da tres banderas: mayor, igual, menor. */
    assert.equal(ev('fpcmp', {}, [b(1), b(2)]).join(''), '001');
    assert.equal(ev('fpcmp', {}, [b(2), b(2)]).join(''), '010');
    assert.equal(ev('fpcmp', {}, [b(3), b(2)]).join(''), '100');
    /* Con un NaN ninguna de las tres es cierta: no es mayor, ni igual, ni
       menor que nada. Las tres banderas a 0 es la respuesta correcta. */
    assert.equal(ev('fpcmp', {}, [b(NaN), b(2)]).join(''), '000', 'un NaN no es mayor ni igual ni menor');
    assert.equal(ev('fpcmp', {}, [b(1), b(NaN)]).join(''), '000', 'ni por el otro lado');
  });

  test('flotante a entero y entero a flotante se deshacen el uno al otro', () => {
    const f = x => L.bitsToFloat(x);
    const b = x => L.floatToBits(x);
    const ev = (key, params, ins) => {
      const def = L.LIB_DEFS[key];
      const comp = { key, ...L.defaultParams(key), ...params };
      const st = def.init ? def.init(comp) : null;
      if (st) comp.state = st;
      return def.eval(comp, ins);
    };
    assert.equal(ev('fptoint', { bits: 8 }, [b(3.7)])[0], 3, 'trunca hacia cero');
    assert.equal(ev('fptoint', { bits: 8 }, [b(-3.7)])[0], 253, 'el negativo se guarda en complemento a dos');
    assert.equal(ev('fptoint', { bits: 8, mode: 'redondear' }, [b(3.7)])[0], 4);
    assert.equal(ev('fptoint', { bits: 8 }, [b(NaN)])[0], 0, 'un NaN no inventa un entero');
    assert.equal(ev('fptoint', { bits: 8 }, [b(Infinity)])[0], 0, 'ni un infinito');
    /* Con signo conserva el negativo; sin signo, el patrón tal cual. */
    assert.equal(f(ev('inttofp', { bits: 8, signed: true }, [0xFF])[0]), -1);
    assert.equal(f(ev('inttofp', { bits: 8, signed: false }, [0xFF])[0]), 255);
    assert.equal(f(ev('inttofp', { bits: 8, signed: true }, [0x7F])[0]), 127);
  });

  test('el clasificador de flotante dice la verdad de los cinco casos', () => {
    /* Las cinco banderas van en orden: NaN, ∞, 0, subnormal, normal. */
    const cls = bits => L.LIB_DEFS.fpclass.eval({ key: 'fpclass', state: {} }, [bits]).join('');
    assert.equal(cls(L.floatToBits(NaN)), '10000');
    assert.equal(cls(0x7F800000), '01000', 'infinito');
    assert.equal(cls(0xFF800000), '01000', 'infinito negativo');
    assert.equal(cls(L.floatToBits(0)), '00100', 'cero');
    assert.equal(cls(0x80000000), '00100', 'cero negativo');
    assert.equal(cls(0x00000001), '00010', 'subnormal: exponente 0 y mantisa distinta de 0');
    assert.equal(cls(L.floatToBits(1.5)), '00001', 'normal');
  });

  test('el TTY y la terminal escriben lo que les llega, sin inventarlo', () => {
    /* Las patas del TTY son D, CLK, R de entrada y Q, RDY de salida: el
       arreglo de entradas va en ese orden. */
    const tty = { lib: 'tty', key: 'tty', bits: 8 };
    const d = L.LIB_DEFS.tty;
    tty.state = d.init(tty);
    assert.equal(L.libPins(tty).map(p => p.name).join(''), 'DCLKRQRDY');
    /* Un carácter imprimible entra en el texto. [D, CLK, R] */
    d.next(tty, [65, 1, 0]);
    assert.equal(tty.state.last, 65);
    assert.equal(tty.state.buf, 'A');
    assert.equal(d.eval(tty, []).join(','), '65,1', 'Q da el último y RDY sigue listo');
    /* El mismo carácter otra vez no es un carácter nuevo. */
    assert.equal(d.next(tty, [65, 1, 0]), false, 'repetir el valor no escribe');
    assert.equal(tty.state.buf, 'A');
    /* Un control (menor que 32) no se imprime pero sí se guarda como último. */
    d.next(tty, [10, 1, 0]);
    assert.equal(tty.state.last, 10);
    assert.equal(tty.state.buf, 'A', 'el salto de línea no se pinta como letra');
    /* Reset: se borra todo. */
    assert.equal(d.next(tty, [0, 1, 1]), true);
    assert.equal(tty.state.buf, '');
    assert.equal(tty.state.last, 0);

    /* La terminal reproduce su texto letra a letra y avisa cuando se acaba.
       Patas: D, CLK, R de entrada; Q, AVL de salida. */
    const term = { lib: 'terminal', key: 'terminal', ...L.defaultParams('terminal'), text: 'hi' };
    const dt = L.LIB_DEFS.terminal;
    term.state = dt.init(term);
    assert.equal(dt.eval(term, [])[0], 'h'.charCodeAt(0));
    assert.equal(dt.eval(term, [])[1], 1, 'queda texto por salir');
    dt.next(term, [0, 1, 0]);
    assert.equal(dt.eval(term, [])[0], 'i'.charCodeAt(0));
    dt.next(term, [0, 1, 0]);
    assert.equal(dt.eval(term, [])[1], 0, 'ya no queda texto');
    assert.equal(dt.eval(term, [])[0], 0, 'agotada, entrega cero');
    assert.equal(dt.next(term, [0, 1, 1]), true, 'el reset vuelve a empezar');
    assert.equal(dt.eval(term, [])[0], 'h'.charCodeAt(0));
  });

  test('el reloj de tiempo real lleva los minutos y las horas', () => {
    const r = { lib: 'rtc', key: 'rtc' };
    const d = L.LIB_DEFS.rtc;
    r.state = d.init(r);
    assert.equal(L.libPins(r).map(p => p.name).join(''), 'CLKRSMH');
    /* [CLK, R]: 59 segundos, la hora sigue en cero. */
    for (let i = 0; i < 59; i++) d.next(r, [1, 0]);
    assert.deepEqual(d.eval(r, []), [59, 0, 0], 'a los 59 segundos aún no hay minuto');
    d.next(r, [1, 0]);
    assert.deepEqual(d.eval(r, []), [0, 1, 0], 'el segundo 60 vuelve a 0 y suma un minuto');
    /* Y 59 minutos más dan una hora. */
    for (let i = 0; i < 59 * 60; i++) d.next(r, [1, 0]);
    assert.deepEqual(d.eval(r, []), [0, 0, 1], 'la hora da la vuelta con los minutos');
    assert.equal(d.next(r, [1, 1]), true, 'el reset devuelve true');
    assert.deepEqual(d.eval(r, []), [0, 0, 0]);
  });

  test('el generador de programa lee su texto y lo recorre', () => {
    /* Los datos van en hexadecimal, como en una ROM: `data`, no `text`. */
    const p = { lib: 'programgen', key: 'programgen', ...L.defaultParams('programgen'), data: '11 22 33' };
    const d = L.LIB_DEFS.programgen;
    p.state = d.init(p);
    assert.equal(L.libPins(p).map(n => n.name + ':' + n.dir).join(' '), 'CLK:in R:in EN:in Q:out');
    assert.equal(d.eval(p, [])[0], 0x11, 'empieza por el primer byte');
    assert.equal(d.next(p, [0, 0, 1]), true, 'con EN avanza');
    assert.equal(d.eval(p, [])[0], 0x22);
    d.next(p, [0, 0, 1]);
    assert.equal(d.eval(p, [])[0], 0x33);
    /* Da la vuelta: es un generador que repite. */
    d.next(p, [0, 0, 1]);
    assert.equal(d.eval(p, [])[0], 0x11, 'vuelve al principio');
    /* Sin EN no se mueve. */
    assert.equal(d.next(p, [0, 0, 0]), false, 'sin EN no hay paso');
    assert.equal(d.eval(p, [])[0], 0x11);
    /* Un cambio de texto se recarga solo. */
    p.data = 'AA';
    assert.equal(d.eval(p, [])[0], 0xAA, 'el texto nuevo manda');
  });

  test('la matriz de puntos se agrupa cuando tiene más de 16', () => {
    /* Con 8×8 se pinta un punto por celda; con 32×32 se agrupa en bloques
       de 2×2, porque 1 024 nudos de DOM en una banda de 88 px no se
       distinguen. */
    const chica = { lib: 'matrix', key: 'matrix', cols: 8, rows: 8, bits: 1, x: 0, y: 0, state: { pix: { '0:0': 1 } } };
    const celdas = L.matrixCells(chica, 100, 100, 60);
    assert.equal(celdas.length, 64, '8×8 son 64 celdas');
    assert.equal(L.matrixDots(chica, 100, 100, 60).length, 1, 'sólo una está encendida');
    const grande = { lib: 'matrix', key: 'matrix', cols: 32, rows: 32, bits: 1, x: 0, y: 0, state: { pix: {} } };
    const cg = L.matrixCells(grande, 100, 100, 88);
    assert.ok(cg.length <= L.MATRIX_MAX_DOTS * L.MATRIX_MAX_DOTS,
      'con 32×32 no se pintan 1 024 puntos: ' + cg.length);
    assert.equal(cg.length, 256, '32×32 se agrupa en bloques de 2×2');
    /* Un píxel del bloque enciende el bloque entero. El brillo que sale es
       una OPACIDAD de 0 a 1, no el valor del píxel: 0,3 + 0,7·(v/full),
       recortado a 1. Con un bus de 1 bit, cualquier valor enciende al
       máximo. */
    grande.state = { pix: { '5:7': 9 } };
    const punto = L.matrixDots(grande, 100, 100, 88);
    assert.equal(punto.length, 1);
    assert.equal(punto[0].o, 1, 'con 1 bit de dato, encendido es opacidad máxima');
    /* Con 8 bits de dato el brillo sí gradúa. */
    const grad = { lib: 'matrix', key: 'matrix', cols: 8, rows: 8, bits: 8, x: 0, y: 0, state: { pix: { '0:0': 128 } } };
    assert.equal(L.matrixDots(grad, 100, 100, 60)[0].o, 0.65, 'a media escala la opacidad es 0,65');
    /* Y un píxel apagado no es un punto. */
    const apagada = { lib: 'matrix', key: 'matrix', cols: 8, rows: 8, bits: 1, x: 0, y: 0, state: { pix: {} } };
    assert.equal(L.matrixDots(apagada, 100, 100, 60).length, 0, 'apagada no da puntos');
    /* La banda crece con las filas y tiene techo y suelo. */
    assert.equal(L.matrixBand({ rows: 8 }), 54);
    assert.equal(L.matrixBand({ rows: 1 }), 30);
    assert.equal(L.matrixBand({ rows: 64 }), 88);
  });

  test('el osciloscopio guarda sus muestras y las dibuja escalonadas', () => {
    const comp = { lib: 'led', key: 'led', state: {} };
    const serie = L.scopeSeries(comp);
    assert.ok(Array.isArray(serie), 'devuelve una lista');
    assert.equal(serie.length, 0, 'y nace vacía');
    /* Es la MISMA lista: el motor escribe en ella sin volver a pedirla. */
    serie.push(1, 0, 1);
    assert.equal(L.scopeSeries(comp).length, 3, 'no se pierde lo apuntado');
    /* El trazo necesita al menos dos muestras para ser una onda. */
    assert.equal(L.scopePath([1], 0, 0, 100, 20), '', 'una sola muestra no dibuja nada');
    assert.equal(L.scopePath([], 0, 0, 100, 20), '', 'ni una lista vacía');
    assert.equal(L.scopePath(undefined, 0, 0, 100, 20), '', 'ni nada');
    const d = L.scopePath([0, 1, 0], 0, 0, 100, 20);
    assert.ok(/^M[\d.]+ [\d.]+/.test(d), 'empieza por un movimiento');
    /* Escalonado de verdad: dos puntos con la MISMA y seguidos, y el salto
       vertical con la misma x. Un trazo en diagonal no sería una onda
       digital. */
    const tramos = d.match(/[ML][-\d.]+ [-\d.]+/g).map(t => t.slice(1).split(' ').map(Number));
    let horizontales = 0, verticales = 0;
    for (let i = 1; i < tramos.length; i++) {
      const [x0, y0] = tramos[i - 1], [x1, y1] = tramos[i];
      if (y0 === y1 && x1 !== x0) horizontales++;
      if (x0 === x1 && y1 !== y0) verticales++;
    }
    assert.ok(verticales >= 2, 'hay al menos dos transiciones verticales');
    assert.ok(horizontales >= 1, 'y al menos una meseta horizontal');
    /* Y sólo se dibujan las últimas `max` muestras. */
    const larga = Array.from({ length: 200 }, (_, i) => i % 2);
    const corta = L.scopePath(larga, 0, 0, 100, 20, 10);
    const nTramos = (corta.match(/[ML][-\d.]+ [-\d.]+/g) || []).length;
    assert.ok(nTramos > 0 && nTramos <= 24, 'no se dibujan las 200 muestras: ' + nTramos);
  });

  test('la PLA da sus salidas sólo cuando una cláusula encaja', () => {
    const pla = {
      key: 'pla', ...L.defaultParams('pla'),
      terms: '1-0=1; 11=01', inBits: 3, outBits: 2
    };
    const d = L.LIB_DEFS.pla;
    pla.state = d.init ? d.init(pla) : {};
    /* 1-0 con el bit 0 = 1: la salida 0 se enciende. */
    assert.deepEqual(d.eval(pla, [1, 0, 0]).join(','), '1,0');
    /* 11 con 3 entradas no encaja: faltan bits, así que sólo vale si el
       término pide exactamente lo que llega. */
    const exact = { key: 'pla', ...L.defaultParams('pla'), terms: '11=01', inBits: 2, outBits: 2 };
    exact.state = d.init ? d.init(exact) : {};
    assert.deepEqual(d.eval(exact, [1, 1]).join(','), '0,1', 'sale el bit 1');
    assert.deepEqual(d.eval(exact, [1, 0]).join(','), '0,0', 'sin encaje, todo apagado');
    /* Varias cláusulas que encajan a la vez se acumulan. */
    const dos = { key: 'pla', ...L.defaultParams('pla'), terms: '1=1; 1=01', inBits: 1, outBits: 2 };
    dos.state = d.init ? d.init(dos) : {};
    assert.deepEqual(d.eval(dos, [1]).join(','), '1,1', 'las dos cláusulas suman');
  });

  test('la RAM de dos puertos escribe por uno y se lee por los dos', () => {
    /* Patas: A1 D1 WE1 CLK1 A2 D2 WE2 CLK2 de entrada, Q1 Q2 de salida. */
    const mk = (params, key = 'dualram') => {
      const d = L.LIB_DEFS[key];
      const c = { lib: key, key, ...L.defaultParams(key), ...params };
      const st = d.init ? d.init(c) : null;
      if (st && typeof st === 'object') c.state = st;
      return { c, d };
    };
    const { c: du, d: dd } = mk({});
    assert.equal(L.libPins(du).map(p => p.name).join(''), 'A1D1WE1CLK1A2D2WE2CLK2Q1Q2');
    /* Escribir 0xAA en la posición 0 por el puerto 1. */
    dd.next(du, [0, 0xAA, 1, 1, 0, 0, 0, 1]);
    /* Y leerla por los dos puertos a la vez: la memoria es una. */
    assert.deepEqual(dd.eval(du, [0, 0, 0, 1, 0, 0, 0, 1]).join(','), '170,170');
    /* Sin WE no se escribe: el byte de D se queda fuera. */
    assert.equal(dd.next(du, [0, 0xFF, 0, 1, 0, 0, 0, 1]), false, 'sin WE no hay escritura');
    assert.deepEqual(dd.eval(du, [0, 0, 0, 1, 0, 0, 0, 1]).join(','), '170,170', 'y el dato aguanta');
    /* Con `transparente: false`, mientras se escribe se sigue leyendo lo
       viejo: es el comportamiento de una RAM real, que tarda en soltar el
       dato nuevo. */
    const { c: nr, d: dn } = mk({ transparente: false });
    dn.next(nr, [0, 0x11, 1, 1, 0, 0, 0, 1]);
    assert.equal(dn.eval(nr, [0, 0x22, 1, 1, 0, 0, 0, 1])[0], 0, 'el puerto que escribe aún lee lo viejo');
    assert.equal(dn.eval(nr, [0, 0, 0, 1, 0, 0, 0, 1])[0], 0x11, 'y ya en el paso siguiente sí lo nuevo');
    /* La dirección fuera de rango no escribe en ningún sitio. */
    const { c: rg, d: dg } = mk({ addrBits: 2 });
    assert.equal(dg.next(rg, [9, 0x55, 1, 1, 0, 0, 0, 1]), false, 'una dirección imposible no escribe');
  });

  test('la RAM y la EEPROM escriben con WE y no sin él', () => {
    const mk = (key, params) => {
      const d = L.LIB_DEFS[key];
      const c = { lib: key, key, ...L.defaultParams(key), ...params };
      const st = d.init ? d.init(c) : null;
      if (st && typeof st === 'object') c.state = st;
      return { c, d };
    };
    /* RAM: A D WE CLK de entrada, Q de salida. */
    const { c: r, d: dr } = mk('ram', {});
    assert.equal(L.libPins(r).map(p => p.name).join(''), 'ADWECLKQ');
    dr.next(r, [0, 0x5A, 1, 1]);
    assert.equal(dr.eval(r, [0, 0, 0, 0])[0], 0x5A, 'lo escrito se lee');
    assert.equal(dr.next(r, [0, 0x99, 0, 1]), false, 'sin WE no escribe');
    assert.equal(dr.eval(r, [0, 0, 0, 0])[0], 0x5A, 'y el dato sigue ahí');
    /* La EEPROM tiene además CE: sin él tampoco escribe. */
    const { c: e, d: de } = mk('eeprom', {});
    assert.equal(L.libPins(e).map(p => p.name).join(''), 'ADWECECLKQ');
    de.next(e, [0, 0x21, 1, 1, 1]);
    assert.equal(de.eval(e, [0, 0, 0, 0, 0])[0], 0x21);
  });

  test('el buscador de bit dice el índice del primero que está a 1', () => {
    /* Entra A; salen IDX (el índice) y V (hay alguno). El modo es un
       parámetro, no una pata: «el más bajo» o «el más alto». */
    const mk = mode => {
      const d = L.LIB_DEFS.bitfinder;
      const c = { lib: 'bitfinder', key: 'bitfinder', ...L.defaultParams('bitfinder'), bits: 8, mode };
      const st = d.init ? d.init(c) : null;
      if (st && typeof st === 'object') c.state = st;
      return c;
    };
    const d = L.LIB_DEFS.bitfinder;
    assert.equal(L.libPins(mk()).map(p => p.name).join(''), 'AIDXV');
    /* El índice es el del bit más bajo encendido, y V dice si hay alguno. */
    assert.deepEqual(d.eval(mk(), [0b00000001]), [0, 1]);
    assert.deepEqual(d.eval(mk(), [0b00000100]), [2, 1]);
    assert.deepEqual(d.eval(mk(), [0b10000000]), [7, 1]);
    assert.deepEqual(d.eval(mk(), [0]), [0, 0], 'sin ningún bit, V es 0');
    /* Con «el más alto» busca por el otro lado. */
    assert.equal(d.eval(mk('el más alto'), [0b10000100])[0], 7);
    assert.equal(d.eval(mk('el más bajo'), [0b10000100])[0], 2);
  });

  test('el contador respeta su máximo y lo que se le pide al llegar', () => {
    /* Patas: CLK R EN LD D de entrada, Q y C de salida. */
    const mk = params => {
      const d = L.LIB_DEFS.counter;
      const c = { lib: 'counter', key: 'counter', ...L.defaultParams('counter'), ...params };
      const st = d.init ? d.init(c) : null;
      if (st && typeof st === 'object') c.state = st;
      return { c, d };
    };
    /* Envolver (por defecto): al pasar del máximo vuelve a cero. */
    const { c: a, d: da } = mk({ bits: 4, max: 5 });
    const paso = (c, d, extra = [0, 0]) => d.next(c, [1, 0, 1, extra[0], extra[1]]);
    for (let i = 0; i < 5; i++) paso(a, da);
    assert.equal(da.eval(a, [])[0], 5, 'llega al máximo');
    assert.equal(da.eval(a, [])[1], 1, 'y avisa del acarreo');
    paso(a, da);
    assert.equal(da.eval(a, [])[0], 0, 'y envuelve a cero');
    /* Parar: se queda en el máximo y no pasa de ahí. */
    const { c: b, d: db } = mk({ bits: 4, max: 5, action: 'parar' });
    for (let i = 0; i < 8; i++) paso(b, db);
    assert.equal(db.eval(b, [])[0], 5, 'parado en el máximo');
    /* Cargar: al llegar, salta al valor de D. */
    const { c: k, d: dk } = mk({ bits: 4, max: 3, action: 'cargar' });
    for (let i = 0; i < 3; i++) paso(k, dk, [0, 7]);
    assert.equal(dk.eval(k, [])[0], 3, 'llega al máximo');
    paso(k, dk, [0, 7]);
    assert.equal(dk.eval(k, [])[0], 7, 'y carga D');
    /* Sin EN no cuenta. */
    const { c: e, d: de } = mk({ bits: 4 });
    assert.equal(de.next(e, [1, 0, 0, 0, 0]), false, 'sin EN no hay paso');
    assert.equal(de.eval(e, [])[0], 0);
  });

  test('los visores y las entradas dicen lo que su estado dice', () => {
    const mk = (key, params = {}) => {
      const d = L.LIB_DEFS[key];
      const c = { lib: key, key, ...L.defaultParams(key), ...params };
      const st = d.init ? d.init(c) : null;
      if (st && typeof st === 'object') c.state = st;
      return { c, d };
    };
    /* Los visores (barra, siete segmentos, LED) tienen UNA pata de entrada
       y su `eval` no devuelve valores: lo que enseñan se pinta desde su
       estado, no se cablea. */
    for (const k of ['ledbar', 'sevenseg', 'hexdigit', 'led']) {
      const { c, d } = mk(k);
      assert.equal(L.libPins(c).length, 1, k + ' tiene una sola pata');
      assert.equal(L.libPins(c)[0].dir, 'in', 'y es de entrada');
      assert.deepEqual(d.eval(c, [1]), [], k + ' no entrega valores por pata');
    }
    /* El conmutador DIP es lo contrario: su valor SALE. */
    const dip = mk('dipswitch', { bits: 8 });
    L.libState(dip.c).v = 0b1011_0101;
    assert.deepEqual(dip.d.eval(dip.c, []), [0b1011_0101], 'el DIP entrega su posición');
    /* El zumbador tampoco devuelve valores: se pinta. */
    const bz = mk('buzzer');
    assert.deepEqual(bz.d.eval(bz.c, [1]), []);
    /* El joystick entrega X, Y y el botón, en ese orden. */
    const js = mk('joystick', { bits: 4 });
    const st = L.libState(js.c);
    st.x = 5; st.y = 9; st.btn = true;
    assert.deepEqual(js.d.eval(js.c, []), [5, 9, 1], 'X, Y y BTN');
    st.btn = false;
    assert.deepEqual(js.d.eval(js.c, []), [5, 9, 0], 'el botón suelto da 0');
  });

  test('el integrado TTL es la MISMA caja que el chip de la placa', () => {
    /* La caja del esquemático no mantiene su propia lista de patas: se la
       pregunta al catálogo de la placa, y descubre cuáles son salidas
       ejecutando el chip. Así la caja y el DIP no se pueden separar. */
    const sig = L.ttlSignals('7400');
    assert.ok(sig, 'el 7400 existe en el catálogo');
    /* Cuatro puertas NAND: 4·2 entradas + 4 salidas = 12 patas, sin contar
       alimentación. */
    assert.equal(sig.pins.filter(p => p.dir === 'in').length, 8);
    assert.equal(sig.pins.filter(p => p.dir === 'out').length, 4);
    assert.deepEqual(sig.outs.join(','), '3,6,8,11', 'las salidas son las patas 3, 6, 8 y 11');
    /* Un chip que no está en el catálogo no inventa patas. */
    assert.equal(L.ttlSignals('no-existe'), null);
    const caja = chip => {
      const d = L.LIB_DEFS.ttl;
      const c = { lib: 'ttl', key: 'ttl', chip };
      c.state = d.init(c);
      return { c, d };
    };
    const { c, d } = caja('7400');
    assert.equal(L.libPins(c).length, 12, 'la caja enseña las 12 patas de señal');
    /* NAND: con las cuatro entradas a 0 las cuatro salidas a 1, y al
       revés. El orden de las salidas es el de `sig.outs`. */
    assert.deepEqual(d.eval(c, [0, 0, 0, 0, 0, 0, 0, 0]), [1, 1, 1, 1]);
    assert.deepEqual(d.eval(c, [1, 1, 1, 1, 1, 1, 1, 1]), [0, 0, 0, 0]);
    /* Una caja con un tipo imposible no revienta: no da patas ni valores. */
    const mala = caja('no-existe');
    assert.deepEqual(L.libPins(mala.c), []);
    assert.deepEqual(mala.d.eval(mala.c, []), []);
    assert.equal(mala.d.next(mala.c, []), false, 'y no tiene paso que dar');
  });

  test('las funciones de acceso no inventan una pieza que no existe', () => {
    /* Todas estas son la puerta de entrada del motor: se llaman con piezas
       que pueden venir de un fichero guardado, así que una clave mala es un
       caso real, no un descuido de la prueba. */
    const fantasma = { lib: 'no-existe', key: 'no-existe' };
    assert.deepEqual(L.libPins(fantasma), [], 'sin ficha no hay patas');
    assert.deepEqual(L.libInputs(fantasma), []);
    assert.deepEqual(L.libOutputs(fantasma), []);
    assert.equal(L.inputIndex(fantasma, 'A'), -1);
    assert.deepEqual(L.evalLib(fantasma, [1]), [], 'sin ficha no hay valores');
    assert.equal(L.nextLib(fantasma, [1]), false, 'ni paso de reloj');
    /* Y una pieza sin `next` tampoco avanza: el registro y la compuerta
       comparten la misma puerta. */
    const buf = { lib: 'buf', key: 'buf', bits: 1 };
    assert.equal(L.nextLib(buf, [1]), false, 'un buffer no tiene estado');
    /* `evalLib` filtra lo que no es una lista: una ficha que devuelva otra
       cosa no puede romper el motor. */
    assert.deepEqual(L.evalLib({ lib: 'led', key: 'led' }, [1]), []);
  });

  test('la neurona de reloj no cuenta si el valor viene de fuera', () => {
    /* `ticksAlways` es una lista corta y a mano: son las piezas cuyo `next`
       se ejecuta aunque no llegue ningún flanco. Si alguien añade una y no
       la apunta, el motor deja de latir. */
    assert.equal(L.ticksAlways({ kind: 'lib', lib: 'por' }), true, 'el POR siempre da su paso');
    assert.equal(L.ticksAlways({ kind: 'lib', lib: 'counter' }), false, 'un contador espera su reloj');
    assert.equal(L.ticksAlways({ kind: 'wire', lib: 'por' }), false, 'un cable no es una pieza');
    assert.equal(L.ticksAlways(null), false);
    assert.equal(L.isAstable({ lib: 'ne555', mode: 'astable' }), true, 'un 555 astable late solo');
    assert.equal(L.isAstable({ lib: 'ne555', mode: 'monoestable' }), false);
    assert.equal(L.isAstable({ lib: 'ne555' }), true, 'sin modo, astable, que es el de partida');
    assert.equal(L.isAstable({ lib: 'counter' }), false, 'otra pieza no es un 555');
    assert.equal(L.isAstable(null), false);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
