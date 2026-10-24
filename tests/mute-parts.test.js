'use strict';

// Run: node --experimental-vm-modules tests/mute-parts.test.js
//
// Las tres piezas de la paleta que se colocaban y no hacían nada:
//
//   · el zumbador no tenía voz (ni un `AudioContext` en todo el proyecto);
//   · la matriz de puntos y el LED de dos patas no tenían dibujo: eran una
//     caja con patas y nada dentro.
//
// Aquí se comprueba lo que se puede comprobar sin navegador: que la caja
// reserva su banda, que la rejilla de la matriz sale del estado con los
// puntos que toca, y que el zumbador pide una onda de su frecuencia cuando
// su pata vale 1 y la calla cuando vale 0. El dibujo en sí lo mira
// `tools/t-mute-parts.cjs` en Chrome.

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
    console.log('        ' + (e && e.message));
  }
}

/* ---------- un `AudioContext` de mentira ---------- */
/* Lo justo para que `audio.js` crea que hay tarjeta de sonido: guarda los
   osciladores que se crean para poder mirarlos después. */
class FakeGain {
  constructor() {
    this.gain = { value: 1, setTargetAtTime(v) { this.value = v; } };
  }
  connect() {}
}
class FakeOsc {
  constructor() {
    this.type = 'sine';
    this.started = false;
    this.stopped = false;
    this.frequency = { value: 0, setTargetAtTime(v) { this.value = v; } };
  }
  connect() {}
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class FakeAC {
  constructor() {
    this.state = 'running';
    this.currentTime = 0;
    this.destination = {};
    this.oscs = [];
    FakeAC.last = this;
  }
  createGain() { return new FakeGain(); }
  createOscillator() { const o = new FakeOsc(); this.oscs.push(o); return o; }
  resume() { return Promise.resolve(); }
}

async function run() {
  const L = await import(mod('lib.js'));
  const C = await import(mod('circuit.js'));

  /* ---------- 1 · la banda que pide cada pieza ---------- */
  test('la matriz pide banda según sus filas, con tope por arriba y por abajo', () => {
    assert.equal(L.matrixBand({ rows: 8 }), 54);
    assert.equal(L.matrixBand({ rows: 1 }), 30);
    assert.equal(L.matrixBand({ rows: 64 }), 88);
    assert.equal(L.matrixBand({}), 54, 'sin filas, ocho por defecto');
  });

  test('el zumbador y el LED de dos patas reservan su banda; los demás no', () => {
    const c = C.newCircuit();
    const alto = key => {
      const comp = C.addLib(c, key, 0, 0);
      return C.libBoxSize(comp).h;
    };
    /* Cabecera 20 + una fila por pata de 16. El zumbador tiene una pata y
       el LED de dos patas dos; los dos suman la banda de 26. */
    assert.equal(alto('buzzer'), 20 + 16 + 26);
    assert.equal(alto('twopinled'), 20 + 32 + 26);
    /* Una pieza de cableado ya la tenía (el glifo) y una compuerta no. */
    assert.equal(alto('pullresistor'), 20 + 16 + 26);
    assert.equal(alto('dff'), 20 + 16 * 3);
  });

  test('la caja de la matriz crece con la rejilla', () => {
    const c = C.newCircuit();
    const m = C.addLib(c, 'matrix', 0, 0, { rows: 8, cols: 8 });
    /* Cuatro patas (D, ROW, CLK, R) y la banda de 8 filas. */
    assert.equal(C.libBoxSize(m).h, 20 + 4 * 16 + 54);
    m.rows = 2;
    assert.equal(C.libBoxSize(m).h, 20 + 4 * 16 + 30);
  });

  /* ---------- 2 · la rejilla de la matriz ---------- */
  test('un punto encendido da un punto, en su celda', () => {
    const c = C.newCircuit();
    const m = C.addLib(c, 'matrix', 100, 100, { cols: 8, rows: 8 });
    const { w, h } = C.libBoxSize(m);
    m.state.pix = { '0:0': 1 };
    const dots = L.matrixDots(m, w, h, L.matrixBand(m));
    assert.equal(dots.length, 1);
    /* Primera columna y primera fila: el punto cae en el cuadrante de
       arriba a la izquierda de la rejilla, dentro de la caja. */
    assert.ok(dots[0].x > 100 && dots[0].x < 100 + w / 2, `x fuera: ${dots[0].x}`);
    assert.ok(dots[0].y > 100 + h - 54 && dots[0].y < 100 + h - 54 + 27, `y fuera: ${dots[0].y}`);
    assert.equal(dots[0].o, 1, 'un bit encendido luce entero');
  });

  test('apagado no pinta nada y varios encendidos dan varios puntos', () => {
    const c = C.newCircuit();
    const m = C.addLib(c, 'matrix', 0, 0, { cols: 8, rows: 8 });
    const { w, h } = C.libBoxSize(m);
    assert.equal(L.matrixDots(m, w, h, L.matrixBand(m)).length, 0);
    m.state.pix = { '0:0': 1, '3:5': 1, '7:7': 1 };
    assert.equal(L.matrixDots(m, w, h, L.matrixBand(m)).length, 3);
  });

  test('64×64 se agrupa en 16×16 puntos, no en 4096', () => {
    const c = C.newCircuit();
    const m = C.addLib(c, 'matrix', 0, 0, { cols: 64, rows: 64 });
    const { w, h } = C.libBoxSize(m);
    const pix = {};
    for (let r = 0; r < 64; r++) for (let col = 0; col < 64; col++) pix[r + ':' + col] = 1;
    m.state.pix = pix;
    const dots = L.matrixDots(m, w, h, L.matrixBand(m));
    assert.equal(dots.length, L.MATRIX_MAX_DOTS * L.MATRIX_MAX_DOTS);
    /* Y todos dentro de la caja, que es lo que se ve. */
    for (const d of dots) {
      assert.ok(d.x >= 0 && d.x <= w, `x fuera de la caja: ${d.x}`);
      assert.ok(d.y >= 0 && d.y <= h, `y fuera de la caja: ${d.y}`);
    }
  });

  test('una matriz vacía sigue enseñando su rejilla, toda apagada', () => {
    const c = C.newCircuit();
    const m = C.addLib(c, 'matrix', 0, 0, { cols: 8, rows: 8 });
    const { w, h } = C.libBoxSize(m);
    const band = L.matrixBand(m);
    const celdas = L.matrixCells(m, w, h, band);
    assert.equal(celdas.length, 64, '8×8 son 64 celdas, encendidas o no');
    assert.ok(celdas.every(d => d.o === 0), 'ninguna encendida');
    assert.equal(L.matrixDots(m, w, h, band).length, 0, 'y ningún punto que pintar');
    /* Al encender una, la celda sigue en su sitio y pasa a tener brillo. */
    m.state.pix = { '0:0': 1 };
    const otra = L.matrixCells(m, w, h, band).find(d => d.o > 0);
    assert.ok(otra, 'la celda encendida tiene que salir');
    assert.equal(otra.x, celdas[0].x, 'y en el mismo sitio que la apagada');
    assert.equal(otra.y, celdas[0].y);
  });

  test('con varios bits por punto, el brillo sigue al valor', () => {
    const c = C.newCircuit();
    const m = C.addLib(c, 'matrix', 0, 0, { cols: 4, rows: 4, bits: 4 });
    const { w, h } = C.libBoxSize(m);
    m.state.pix = { '0:0': 15, '0:1': 8, '0:2': 1 };
    const dots = L.matrixDots(m, w, h, L.matrixBand(m));
    const brillo = {};
    dots.forEach(d => { brillo[Math.round(d.x)] = d.o; });
    const valores = dots.map(d => d.o).sort((a, b) => a - b);
    assert.equal(valores.length, 3);
    assert.ok(valores[0] < valores[1] && valores[1] < valores[2],
      `los tres brillos tienen que crecer: ${valores.join(' < ')}`);
    assert.equal(valores[2], 1, 'el máximo de 4 bits luce entero');
    assert.ok(Math.abs(valores[1] - (0.3 + 0.7 * 8 / 15)) < 0.01, `brillo medio: ${valores[1]}`);
  });

  /* ---------- 3 · la voz del zumbador ---------- */
  globalThis.window = { AudioContext: FakeAC };
  const A = await import(mod('audio.js'));
  A.initAudio();

  const montar = hz => {
    const c = C.newCircuit();
    const src = C.addInput(c, 'A', 0, 0);
    const bz = C.addLib(c, 'buzzer', 200, 0, { hz });
    C.addWire(c, { comp: src.id, pin: 0 }, { comp: bz.id, pin: 0 });
    const nets = C.buildNets(c);
    return { c, bz, nets, values: v => C.evaluate(c, { A: v }, nets).values };
  };

  test('con la pata a 1 pide una onda cuadrada de su tono', () => {
    const { c, bz, nets, values } = montar(440);
    A.updateBuzzers(c, nets, values(1));
    const ac = FakeAC.last;
    assert.equal(ac.oscs.length, 1, 'un oscilador por zumbador');
    const o = ac.oscs[0];
    assert.equal(o.type, 'square', 'el zumbador suena a cuadrada');
    assert.equal(o.frequency.value, 440);
    assert.equal(o.started, true);
    /* Y el tono es el que se pidió en la pieza, no un 440 fijo. */
    const otro = montar(880);
    A.updateBuzzers(otro.c, otro.nets, otro.values(1));
    assert.equal(FakeAC.last.oscs[0].frequency.value, 880);
    A.setSound(false);
  });

  test('con la pata a 0 se calla', () => {
    const { c, nets, values } = montar(440);
    A.setSound(true);
    A.updateBuzzers(c, nets, values(1));
    const o = FakeAC.last.oscs[0];
    A.updateBuzzers(c, nets, values(0));
    assert.equal(o.stopped, true, 'el oscilador tiene que pararse');
  });

  test('sin cable no suena: una pata al aire vale 1 y no puede chillar sola', () => {
    const c = C.newCircuit();
    C.addLib(c, 'buzzer', 0, 0);
    const nets = C.buildNets(c);
    const values = C.evaluate(c, {}, nets).values;
    const antes = FakeAC.last ? FakeAC.last.oscs.length : 0;
    A.setSound(true);
    A.updateBuzzers(c, nets, values);
    const ahora = FakeAC.last ? FakeAC.last.oscs.length : 0;
    assert.equal(ahora, antes, 'no puede arrancar ninguna voz');
  });

  test('el interruptor de sonido calla todo y se recuerda', () => {
    const { c, nets, values } = montar(440);
    A.setSound(true);
    A.updateBuzzers(c, nets, values(1));
    const o = FakeAC.last.oscs[0];
    assert.equal(A.toggleSound(), false);
    assert.equal(o.stopped, true, 'al apagar el sonido se corta la voz');
    assert.equal(A.soundEnabled(), false);
    assert.equal(A.toggleSound(), true);
    assert.equal(A.soundEnabled(), true);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  process.exitCode = failed ? 1 : 0;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
