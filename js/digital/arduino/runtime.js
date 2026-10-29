/* ============================================================
   Arduino · el microcontrolador que ejecuta el sketch
   ------------------------------------------------------------
   Toma lo que sale de `compiler.js` y lo hace correr sobre las patas
   de un Arduino Uno. El tiempo es VIRTUAL y lo lleva el propio
   micro (`vt`, en microsegundos): `delay(500)` avanza medio segundo de
   ese reloj y `millis()` lo lee. Así un sketch hace siempre lo mismo,
   vaya rápido o lento la pestaña.

   Cómo se comporta el micro, y en qué se separa de un intérprete de
   Arduino al uso:

     · La corrutina: el sketch es una corrutina con un presupuesto de
       pasos por fotograma (`frameSteps`), para que un `while(1)` no
       congele la página; los pines de salida mandan sobre su red y los
       de entrada la leen; D2 y D3 son las dos interrupciones externas.
     · El reloj: un cronómetro de pared daría un `millis()` real y un
       `micros()` de 1 ms de resolución; aquí los dos salen del reloj del
       micro (`micros()` de 4 en 4 µs, como el Uno). Tampoco se trunca
       `delay()` a `short` (más de 32,7 s se volvería negativo). Y los
       modos FALLING/RISING son los de la hoja de datos —LOW no dispara
       en alto— y se despachan solos, sin llamar a nada desde el sketch.

   El micro no sabe de redes: pide a quien lo monta (`io`) que escriba o
   lea una pata. El laboratorio resuelve el circuito en cada escritura,
   así que un `shiftOut()` produce los flancos de reloj de verdad y el
   74HC595 los ve uno a uno.
   ============================================================ */

import { boardRuntime } from './boards.js';
import { MCU_IO_PINS } from '../board.js';

/* Patas del Uno con el número que usa el núcleo de Arduino: D0–D13 son
   0–13 y A0–A5 son 14–19 (A0 = 14, igual que en `pins_arduino.h`). */
export const PWM_PINS = new Set([3, 5, 6, 9, 10, 11]);
export const N_IO = 20;

/* Coste en microsegundos de cada punto de control (vuelta de bucle o
   llamada). Un Uno hace unas 16 instrucciones por µs; una vuelta de un
   `for` sencillo son unas cuantas, así que 1 µs por vuelta es la cuenta
   redonda y honrada. */
const STEP_US = 1;
/* Pasos que se dejan correr por fotograma: si el sketch no duerme nunca,
   la simulación va más lenta que el tiempo real (y se dice). */
const FRAME_STEPS = 60000;

/* El margen del SG90: 544 µs son 0° y 2400 µs son 180°. Los servos de
   hobby aceptan 500–2500, pero el fabricante de este da estos. */
const SERVO_MIN_US = 544;
const SERVO_MAX_US = 2400;

/* La memoria de un HD44780: 40 caracteres por fila, se vean 16 o 20. */
const DDRAM_COLS = 40;

/* Mensajes como CLAVE con huecos, igual que los del compilador: el IDE
   los traduce con `t(clave, huecos)`. */
const fillMsg = (key, params) => String(key).replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? String(params[k]) : m));
const msgOf = (key, params) => ({ key, params: params || null, msg: fillMsg(key, params) });

export class SketchError extends Error {
  constructor(key, line, params) {
    super(fillMsg(key, params));
    this.key = key;
    this.params = params || null;
    this.line = line || 0;
  }
}

/* Typed array por tipo base: el almacenamiento ya envuelve como C. */
const ARRAY_OF = {
  bool: Uint8Array, char: Int8Array, uchar: Uint8Array, int: Int16Array, uint: Uint16Array,
  long: Int32Array, ulong: Uint32Array, float: Float32Array
};

function makeArray(base, dims, init) {
  const build = (d, data) => {
    const n = dims[d];
    if (d === dims.length - 1) {
      if (base === 'String') {
        const a = new Array(n).fill('');
        if (data) data.forEach((v, i) => { a[i] = String(v); });
        return a;
      }
      const a = new (ARRAY_OF[base] || Int16Array)(n);
      if (data) data.forEach((v, i) => { a[i] = base === 'bool' ? (v ? 1 : 0) : v; });
      return a;
    }
    const out = [];
    for (let i = 0; i < n; i++) out.push(build(d + 1, data ? data[i] : null));
    return out;
  };
  return build(0, init);
}

/* Formato de número de `Print.cpp`: print(x, BIN/OCT/DEC/HEX) en enteros
   (negativos en base ≠ 10 como su complemento a dos de 32 bits) y
   print(x, n) con n decimales en los float (2 por defecto). */
function fmtNum(v, kind, fmt) {
  if (kind === 'float') {
    if (Number.isNaN(v)) return 'nan';
    if (!Number.isFinite(v)) return 'inf';
    const d = fmt === undefined ? 2 : Math.max(0, fmt | 0);
    return v.toFixed(d);
  }
  const base = fmt === undefined ? 10 : fmt | 0;
  if (base === 10) return String(v);
  if (base < 2) return String(v);
  const u = kind === 'char' || kind === 'int' || kind === 'long' ? (v >>> 0) : v;
  return u.toString(base).toUpperCase();
}

function cString(arr) {
  let s = '';
  for (let i = 0; i < arr.length && arr[i] !== 0; i++) s += String.fromCharCode(arr[i] & 255);
  return s;
}

/* Cómo se escribe un valor: lo mismo para el puerto serie y para el LCD, que
   en Arduino formatean igual (`print(3.14159, 2)` son dos decimales). */
function printText(v, kind, fmt) {
  if (kind === 'str' || kind === 'String') return String(v);
  if (kind === 'chararr') return cString(v);
  if (kind === 'char' && fmt === undefined) return String.fromCharCode(v & 255);
  if (kind === 'bool') return String(v);
  return fmtNum(v, kind, fmt);
}

/* ---------- el micro ---------- */
/* `io` = {
     write(pin, level)      el micro saca 0/1 por una pata de salida
     read(pin) → 0|1        nivel de la red de esa pata (ya resuelta)
     mode(pin, mode)        cambio de modo (la red cambia de dueño)
     tone(pin, hz | 0)      empieza o calla un tono
     serial(text)           bytes que salen por el puerto serie
     touch()                «algo cambió, repinta» (el servo no escribe patas)
     pulse(pin) → µs|null   lo que dura el eco de un HC-SR04 cableado ahí
     analog(pin) → 0..1     lo que entrega un potenciómetro o una LDR
     dht(pin) → {t,h}|null  lo que mide el DHT11 cableado a esa pata
     lcd(addr) → pieza|null  el LCD que contesta en esa dirección de I²C
     neo(pin) → pieza|null   la tira de LED cableada a esa pata de datos
   } */
export function createMcu(compiled, io = {}, opts = {}) {
  /* La placa: la que diga quien monta el micro, o la del sketch
     compilado, o el Uno (js/digital/arduino/boards.js). */
  const B = boardRuntime(opts.board || (compiled && compiled.board) || 'uno');
  const N_IO = B.nIO;
  const mcu = {
    board: B.board.id,
    vt: 0,                      /* reloj del micro, µs */
    target: 0,
    steps: 0,
    budget: FRAME_STEPS,
    mode: new Array(N_IO).fill(0),       /* INPUT por defecto */
    out: new Array(N_IO).fill(0),        /* nivel que saca (PORTx) */
    pwm: new Array(N_IO).fill(-1),       /* ciclo 0–255, o -1 si no hay PWM */
    tones: new Map(),                    /* pata → { hz, until } */
    /* Interrupciones externas. En el Uno hay dos —0 → D2 y 1 → D3, como el
       ATmega328P—; en el ESP32 y la Pico cualquier GPIO interrumpe y
       `digitalPinToInterrupt(p)` devuelve la propia pata. La tabla va por
       NÚMERO DE INTERRUPCIÓN y cada entrada guarda a qué pata mira. */
    /* Un mando por cada `Servo` del sketch: en qué pata está y cuánto gira.
       Lo lee el montaje para mover el cuerno del servo que toque. */
    servos: [],
    /* Un manejador por cada `DHT` del sketch: en qué pata está su línea de
       datos. Lo que mide lo dice la pieza del montaje, no el motor. */
    dhts: [],
    /* Un manejador por cada LCD del sketch: su dirección de I²C y su tamaño.
       El texto vive en la pieza, que es lo que la vista dibuja. */
    lcds: [],
    /* Y uno por cada tira de LED: su pata, su número de píxeles y su búfer.
       El color que se ve vive en la pieza y lo copia `show()`. */
    neos: [],
    irq: new Map(),                      /* nº → { fn, mode, pin } */
    irqPrev: new Map(),                  /* nº → último nivel leído */
    irqPending: new Set(),               /* nº con una ISR esperando */
    irqOn: true,
    inIsr: false,
    serialIn: '',
    serialOut: '',
    serialOn: false,
    txBlink: 0,
    rnd: 1,
    state: 'stopped',                    /* stopped | running | error | done */
    error: null,
    gen: null,
    prog: null,
    speed: 1,                            /* tiempo virtual / tiempo real */
    lag: 1,                              /* fracción de tiempo real que se consigue */
    io,
    /* Depurador: línea actual, puntos de ruptura y pausa. */
    line: 0,
    breakpoints: new Set(),
    paused: false,
    stepping: false
  };

  const wr = (pin, level) => { if (io.write) io.write(pin, level ? 1 : 0); };
  const rd = pin => (io.read ? (io.read(pin) ? 1 : 0) : 0);
  /* Aviso de «esto ha cambiado y hay que repintar». Las escrituras de pata
     ya lo hacen solas; el servo no toca ninguna pata, así que lo pide. */
  const touch = () => { if (io.touch) io.touch(); };
  /* Lo que mide el DHT cableado a la pata de ese manejador, si lo hay. */
  const dhtOf = h => (h && io.dht ? io.dht(h.pin) : null);
  /* El LCD que contesta en esa dirección, si está cableado. */
  const lcdDev = h => (h && io.lcd ? io.lcd(h.addr) : null);
  const hexOf = h => (((h && h.addr) || 0x27) >>> 0).toString(16).toUpperCase();
  /* Un LCD que no contesta: se dice una vez y con el nombre del método, para
     no tener cinco mensajes iguales que mantener. */
  const lcdMissing = (h, what) => warn('{a}(): no hay ningún LCD en la dirección 0x{b}',
    { a: what, b: hexOf(h) });
  /* La tira cableada a la pata de datos de ese mando, si la hay. */
  const neoDev = h => (h && io.neo ? io.neo(h.pin) : null);
  const neoMissing = (h, what) => warn('{a}(): no hay ninguna tira de LED en la pata {b}',
    { a: what, b: h ? h.pin : '?' });

  /* Escribe en la memoria del controlador: 40 caracteres por fila, el cursor
     avanza y, al llegar al final de la memoria, salta a la fila siguiente.
     Devuelve cuántos caracteres se escribieron, como la librería. */
  function lcdPut(d, text, h) {
    if (!d.lines || !d.lines.length) {
      d.lines = Array.from({ length: (h && h.rows) || 2 }, () => '');
    }
    let n = 0;
    for (const ch of text) {
      if (ch === '\n') {
        d.cx = 0;
        d.cy = Math.min(d.lines.length - 1, (d.cy || 0) + 1);
        continue;
      }
      const row = Math.max(0, Math.min(d.lines.length - 1, d.cy || 0));
      const line = d.lines[row] || '';
      d.lines[row] = line.padEnd(d.cx || 0, ' ').slice(0, d.cx || 0) + ch + line.slice((d.cx || 0) + 1);
      d.cx = (d.cx || 0) + 1;
      if (d.cx >= DDRAM_COLS) {
        d.cx = 0;
        d.cy = Math.min(d.lines.length - 1, row + 1);
      }
      n++;
    }
    touch();
    return n;
  }

  const pinOk = (p, what) => {
    if (!(p >= 0 && p < N_IO) || !B.exists.has(p)) {
      /* En la placa real se ignora en silencio; aquí se avisa, que es
         justo lo que uno quiere saber cuando el LED no se enciende. */
      if (B.board.id === 'uno') warn('{a}({b}): el Uno no tiene esa pata', { a: what, b: p });
      else warn('{a}({b}): la placa {c} no tiene esa pata', { a: what, b: p, c: B.board.name });
      return false;
    }
    /* La pieza dibujada es la misma para las tres placas y saca 20 patas
       de propósito general (`MCU_IO_PINS`). En el ESP32 y en la Pico hay
       GPIO por encima de la 19, pero **no están en el dibujo**: sin este
       corte, `digitalWrite(21)` en un ESP32 iría a parar a la pata 22 de
       la pieza, que es GND, y el montaje entero se volvería loco sin que
       nadie supiera por qué. */
    if (p >= MCU_IO_PINS) {
      warn('{a}({b}): la placa dibujada sólo saca las patas 0–{c}', { a: what, b: p, c: MCU_IO_PINS - 1 });
      return false;
    }
    return true;
  };
  const warned = new Set();
  function warn(key, params) {
    const m = msgOf(key, params);
    if (warned.has(m.msg)) return;
    warned.add(m.msg);
    if (io.warn) io.warn(m);
  }

  function setOut(p, level) {
    level = level ? 1 : 0;
    if (mcu.out[p] === level && mcu.pwm[p] < 0) return;
    mcu.out[p] = level;
    mcu.pwm[p] = -1;
    if (mcu.mode[p] === 1) wr(p, level);
  }

  /* --- lo que usa el código generado --- */
  const rt = {
    $fr: Math.fround,
    $str(v, kind, base) {
      if (typeof v === 'string') return v;
      if (v && typeof v.length === 'number') return cString(v);
      if (kind === 'char') return String.fromCharCode(v & 255);
      if (kind === 'float') return fmtNum(v, 'float', base === undefined ? 2 : base);
      return fmtNum(v, kind || 'long', base);
    },
    $chr: v => String.fromCharCode(v & 255),
    $ix(i, n, line) {
      if (!(i >= 0 && i < n)) throw new SketchError('índice {a} fuera del array (tamaño {b})', line, { a: i, b: n });
      return i;
    },
    $idiv(a, b, line) {
      if (b === 0) throw new SketchError('división entera entre cero', line);
      return Math.trunc(a / b);
    },
    $imod(a, b, line) {
      if (b === 0) throw new SketchError('resto (%) de una división entre cero', line);
      return a % b;
    },
    /* Punto de control: cuenta tiempo y dice si hay que ceder el turno. */
    $tk() {
      mcu.vt += STEP_US;
      mcu.steps++;
      return mcu.vt >= mcu.target || mcu.steps >= mcu.budget || (!mcu.inIsr && pending());
    },
    $arr: makeArray,
    /* Depurador (plan 08 · C-06): sólo lo llama un sketch compilado con
       `{ debug: true }`. Apunta la línea y para si toca. */
    $ln(line) {
      mcu.line = line;
      if (mcu.stepping || mcu.breakpoints.has(line)) {
        mcu.stepping = false;
        mcu.paused = true;
        return true;
      }
      return false;
    },

    pinMode(p, m) {
      if (!pinOk(p, 'pinMode')) return;
      if (m === 1 && B.inputOnly.has(p)) warn('pinMode({a}, OUTPUT): en {c} esa pata sólo es entrada', { a: p, c: B.board.name });
      if (m > 2) warn('pinMode({a}, {b}): modo desconocido', { a: p, b: m });
      mcu.mode[p] = m === 1 ? 1 : m === 2 ? 2 : 0;
      mcu.pwm[p] = -1;
      if (io.mode) io.mode(p, mcu.mode[p]);
      if (mcu.mode[p] === 1) wr(p, mcu.out[p]);
    },
    digitalWrite(p, v) {
      if (!pinOk(p, 'digitalWrite')) return;
      if (mcu.tones.has(p)) stopTone(p);
      if (mcu.mode[p] !== 1) {
        /* En un pin de entrada, digitalWrite enciende o apaga el pull-up
           (es lo que hace el ATmega: escribe PORTx con DDRx a 0). */
        mcu.out[p] = v ? 1 : 0;
        const m = v ? 2 : 0;
        if (mcu.mode[p] !== m) { mcu.mode[p] = m; if (io.mode) io.mode(p, m); }
        return;
      }
      setOut(p, v);
    },
    digitalRead(p) {
      if (!pinOk(p, 'digitalRead')) return 0;
      if (mcu.mode[p] === 1) return mcu.out[p];
      return rd(p);
    },
    /* El motor es lógico: no hay tensiones intermedias. Una red a 1 son
       5 V (1023) y a 0 son 0 V (0). Pero un sensor analógico del montaje
       —potenciómetro o LDR— **contesta** con su valor de 0 a 1, igual que el
       HC-SR04 contesta con su eco: no se resuelve el divisor, la pieza dice
       lo que leería el ADC. Aquí se escala a la resolución de la placa. */
    analogRead(p) {
      if (B.board.adcAlias != null && p >= 0 && p <= 5) p += B.board.adcAlias;
      if (!B.adc.has(p)) {
        if (B.board.id === 'uno') warn('analogRead({a}): sólo A0–A5 son analógicas', { a: p });
        else warn('analogRead({a}): esa pata no es analógica en {c}', { a: p, c: B.board.name });
        return 0;
      }
      if (io.analog) {
        const v = io.analog(p);
        if (v != null) return Math.round(Math.max(0, Math.min(1, v)) * B.adcMax);
      }
      return rd(p) ? B.adcMax : 0;
    },
    analogWrite(p, v) {
      if (!pinOk(p, 'analogWrite')) return;
      if (mcu.mode[p] !== 1) {
        mcu.mode[p] = 1;
        if (io.mode) io.mode(p, 1);
      }
      v = Math.max(0, Math.min(255, v | 0));
      /* `wiring_analog.c`: 0 y 255 son digitalWrite; en una pata sin PWM,
         por debajo de 128 es LOW y desde 128 HIGH. */
      if (v === 0 || v === 255 || !B.pwm.has(p)) { setOut(p, v >= 128 ? 1 : 0); return; }
      mcu.pwm[p] = v;
      const level = v >= 128 ? 1 : 0;
      mcu.out[p] = level;
      wr(p, level);
    },
    analogReference() { /* sin efecto en un motor lógico */ },
    *delay(ms) {
      yield* sleepUntil(mcu.vt + Math.max(0, ms) * 1000);
    },
    *delayMicroseconds(us) {
      yield* sleepUntil(mcu.vt + Math.max(0, us));
    },
    millis: () => Math.floor(mcu.vt / 1000) >>> 0,
    micros: () => (Math.floor(mcu.vt / 4) * 4) >>> 0,
    tone(p, hz, ms) {
      if (!pinOk(p, 'tone')) return;
      if (mcu.mode[p] !== 1) { mcu.mode[p] = 1; if (io.mode) io.mode(p, 1); }
      const until = ms ? mcu.vt + ms * 1000 : Infinity;
      mcu.tones.set(p, { hz, until });
      mcu.out[p] = 1;
      wr(p, 1);
      if (io.tone) io.tone(p, hz);
    },
    noTone(p) { if (mcu.tones.has(p)) stopTone(p); },
    /* `wiring_shift.c`, línea por línea: dato y flanco de subida. */
    shiftOut(dataPin, clockPin, order, val) {
      for (let i = 0; i < 8; i++) {
        const bit = order === 0 ? (val >> i) & 1 : (val >> (7 - i)) & 1;
        rt.digitalWrite(dataPin, bit);
        rt.digitalWrite(clockPin, 1);
        rt.digitalWrite(clockPin, 0);
        mcu.vt += 8;
      }
    },
    shiftIn(dataPin, clockPin, order) {
      let v = 0;
      for (let i = 0; i < 8; i++) {
        rt.digitalWrite(clockPin, 1);
        const bit = rt.digitalRead(dataPin);
        if (order === 0) v |= bit << i; else v |= bit << (7 - i);
        rt.digitalWrite(clockPin, 0);
        mcu.vt += 8;
      }
      return v;
    },
    *pulseIn(p, level, timeout) {
      /* Un sensor del montaje que responde sin pulsos: el HC-SR04 sabe cuánto
         dura su eco —58 µs por centímetro— y lo dice aquí, en vez de que el
         motor se quede esperando un flanco que no va a llegar. Sin sensor,
         se sigue midiendo de verdad, pata a pata. */
      if (level && io.pulse) {
        const us = io.pulse(p);
        if (us != null) {
          if (us > 0) yield* sleepUntil(mcu.vt + us);
          return us >>> 0;
        }
      }
      const limit = mcu.vt + (timeout || 1000000);
      const waitFor = function* (want) {
        while (rt.digitalRead(p) !== want) {
          if (mcu.vt >= limit) return false;
          yield* sleepUntil(mcu.vt + 50);
        }
        return true;
      };
      if (!(yield* waitFor(level ? 0 : 1))) return 0;
      if (!(yield* waitFor(level ? 1 : 0))) return 0;
      const t0 = mcu.vt;
      if (!(yield* waitFor(level ? 0 : 1))) return 0;
      return Math.round(mcu.vt - t0) >>> 0;
    },
    /* En el Uno, `digitalPinToInterrupt(2)` es 0 y `(3)` es 1; en las otras
       dos, la pata misma. Devuelve -1 donde no hay interrupción, como el
       núcleo. */
    digitalPinToInterrupt: p => (B.board.interrupts === 'all'
      ? (p >= 0 && p < N_IO ? p : -1)
      : (p === 2 ? 0 : p === 3 ? 1 : -1)),
    attachInterrupt(n, fn, mode) {
      const pin = pinOfIrq(n);
      if (pin == null) {
        warn(B.board.interrupts === 'all'
          ? 'attachInterrupt: esa interrupción no existe en esta placa'
          : 'attachInterrupt: el Uno sólo tiene las interrupciones 0 (D2) y 1 (D3)');
        return;
      }
      mcu.irq.set(n, { fn, mode, pin });
      mcu.irqPrev.set(n, rd(pin));
      mcu.irqPending.delete(n);
    },
    detachInterrupt(n) { mcu.irq.delete(n); mcu.irqPrev.delete(n); mcu.irqPending.delete(n); },

    /* --- Servo (plan 06 · N-08) ---
       La librería `Servo` de Arduino, reducida a lo que hace: un mando por
       servo que sabe en qué pata está y cuánto gira. El pulso no se simula
       (el motor es de 1 y 0); lo que se guarda es el ángulo, que es lo que
       la vista necesita para mover el cuerno. Los valores del SG90: 544 µs
       a 0°, 2400 µs a 180°, que es el margen que anuncia el fabricante. */
    servoNew() {
      const h = { id: mcu.servos.length, pin: null, deg: 90, us: 1500 };
      mcu.servos.push(h);
      return h;
    },
    servoAttach(h, pin) {
      if (!h) return;
      h.pin = pin | 0;
      /* Como la librería: la pata pasa a salida y el servo se queda ahí. */
      wr(pin | 0, 0);
      mcu.mode[pin | 0] = 1;
    },
    servoWrite(h, deg) {
      if (!h) return;
      const d = Math.max(0, Math.min(180, Math.round(deg)));
      h.deg = d;
      h.us = SERVO_MIN_US + Math.round((d * (SERVO_MAX_US - SERVO_MIN_US)) / 180);
      touch();
    },
    servoWriteMicroseconds(h, us) {
      if (!h) return;
      const u = Math.max(SERVO_MIN_US, Math.min(SERVO_MAX_US, Math.round(us)));
      h.us = u;
      h.deg = Math.round(((u - SERVO_MIN_US) * 180) / (SERVO_MAX_US - SERVO_MIN_US));
      touch();
    },
    servoRead(h) { return h ? h.deg : 0; },
    servoDetach(h) { if (h) { h.pin = null; touch(); } },

    /* --- DHT11 / DHT22 (plan 06 · N-08) ---
       La librería DHT, reducida a lo que hace: un manejador por sensor con
       su pata de datos y dos lecturas que preguntan al montaje. Sin sensor
       cableado, la librería de verdad devuelve NaN; aquí se avisa y se
       devuelve 0, porque el motor es numérico y un NaN se propaga por toda
       la cuenta sin decir de dónde salió. */
    dhtNew(pin) {
      const h = { id: mcu.dhts.length, pin: pin | 0 };
      mcu.dhts.push(h);
      return h;
    },
    dhtBegin() { /* el motor no tiene línea de tiempo que arrancar */ },
    dhtReadTemperature(h) {
      const v = dhtOf(h);
      if (!v) { warn('readTemperature(): no hay ningún DHT en la pata {a}', { a: h ? h.pin : '?' }); return 0; }
      return v.t;
    },
    dhtReadHumidity(h) {
      const v = dhtOf(h);
      if (!v) { warn('readHumidity(): no hay ningún DHT en la pata {a}', { a: h ? h.pin : '?' }); return 0; }
      return v.h;
    },

    /* --- LCD 16×2 por I²C (plan 06 · N-08) ---
       La librería `LiquidCrystal_I2C`, reducida a lo que se ve: la memoria del
       HD44780 tiene 40 caracteres por fila y la ventana enseña 16, así que
       escribir en la columna 20 no se ve (y no se ve en la placa de verdad).
       Lo que se escribe va a la PIEZA, que es lo que dibuja la vista. */
    lcdNew(addr, cols, rows) {
      const h = { addr: (addr | 0) || 0x27, cols: (cols | 0) || 16, rows: (rows | 0) || 2 };
      mcu.lcds.push(h);
      return h;
    },
    lcdInit(h) {
      const d = lcdDev(h);
      if (!d) { lcdMissing(h, 'init'); return; }
      d.lines = Array.from({ length: h.rows }, () => '');
      d.cx = 0; d.cy = 0; d.on = true; d.cursor = false; d.blink = false;
      touch();
    },
    lcdBegin(h) { rt.lcdInit(h); },
    lcdBacklight(h) { const d = lcdDev(h); if (d) { d.backlight = true; touch(); } },
    lcdNoBacklight(h) { const d = lcdDev(h); if (d) { d.backlight = false; touch(); } },
    lcdDisplay(h) { const d = lcdDev(h); if (d) { d.on = true; touch(); } },
    lcdNoDisplay(h) { const d = lcdDev(h); if (d) { d.on = false; touch(); } },
    lcdCursorOn(h) { const d = lcdDev(h); if (d) { d.cursor = true; touch(); } },
    lcdNoCursor(h) { const d = lcdDev(h); if (d) { d.cursor = false; touch(); } },
    lcdBlinkOn(h) { const d = lcdDev(h); if (d) { d.blink = true; touch(); } },
    lcdNoBlink(h) { const d = lcdDev(h); if (d) { d.blink = false; touch(); } },
    lcdClear(h) {
      const d = lcdDev(h);
      if (!d) { lcdMissing(h, 'clear'); return; }
      d.lines = Array.from({ length: h.rows }, () => '');
      d.cx = 0; d.cy = 0;
      touch();
    },
    lcdHome(h) { const d = lcdDev(h); if (d) { d.cx = 0; d.cy = 0; touch(); } },
    lcdSetCursor(h, col, row) {
      const d = lcdDev(h);
      if (!d) { lcdMissing(h, 'setCursor'); return; }
      /* La ventana son `cols` caracteres, pero la memoria tiene 40: aquí se
         puede aparcar el cursor fuera de la vista, como en la placa. */
      d.cx = Math.max(0, Math.min(DDRAM_COLS - 1, col | 0));
      d.cy = Math.max(0, Math.min(h.rows - 1, row | 0));
      touch();
    },
    lcdPrint(h, v, kind, fmt, nl) {
      const d = lcdDev(h);
      if (!d) { lcdMissing(h, 'print'); return 0; }
      return lcdPut(d, printText(v, kind, fmt) + (nl ? '\n' : ''), h);
    },
    lcdWrite(h, ch) {
      const d = lcdDev(h);
      if (!d) { lcdMissing(h, 'write'); return 0; }
      return lcdPut(d, String.fromCharCode(ch & 255), h);
    },

    /* --- Tira WS2812 (plan 06 · N-08, PLAN 2.1) ---
       La librería `Adafruit_NeoPixel` reducida a lo que hace: un mando por
       tira con su búfer de píxeles. `setPixelColor` y `fill` escriben en el
       BÚFER; `show()` lo vuelca a la pieza y pide repintado. Hasta que no hay
       `show()`, la tira no se enciende: es lo que pasa en la placa.
       El color se guarda como un número, igual que la librería:
       `(r << 16) | (g << 8) | b`. */
    neoNew(n, pin) {
      const total = Math.max(1, Math.min(300, n | 0 || 8));
      const h = { n: total, pin: pin | 0, buf: new Array(total).fill(0), bright: 255 };
      mcu.neos.push(h);
      return h;
    },
    neoBegin() { /* el motor no tiene nada que arrancar */ },
    neoColor(r, g, b) { return (((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) >>> 0; },
    neoSetPixelColor(h, i, r, g, b) {
      if (!h) return;
      const k = i | 0;
      if (k < 0 || k >= h.buf.length) {
        warn('setPixelColor({a}): esa tira sólo tiene {b} píxeles', { a: k, b: h.buf.length });
        return;
      }
      h.buf[k] = rt.neoColor(r, g, b);
    },
    neoSetPixel(h, i, color) {
      if (!h) return;
      const k = i | 0;
      if (k < 0 || k >= h.buf.length) {
        warn('setPixelColor({a}): esa tira sólo tiene {b} píxeles', { a: k, b: h.buf.length });
        return;
      }
      h.buf[k] = color >>> 0;
    },
    /* `fill(color)`, `fill(color, primero)` o `fill(color, primero, cuántos)`:
       lo que deje el compilador en `first`/`count` (o undefined). */
    neoFill(h, color, first, count) {
      if (!h) return;
      const a = Math.max(0, first === undefined ? 0 : first | 0);
      const n = Math.max(0, count === undefined ? h.buf.length - a : count | 0);
      for (let k = a; k < Math.min(h.buf.length, a + n); k++) h.buf[k] = color >>> 0;
    },
    neoClear(h) { if (h) h.buf.fill(0); },
    neoBrightness(h, v) { if (h) h.bright = Math.max(0, Math.min(255, v | 0)); },
    neoGetBrightness(h) { return h ? h.bright : 0; },
    neoNumPixels(h) { return h ? h.buf.length : 0; },
    /* El pestillo: el búfer pasa a la pieza, con el brillo aplicado —como la
       librería, que lo escala al enseñar y no al guardar—. */
    neoShow(h) {
      const d = neoDev(h);
      if (!d) { neoMissing(h, 'show'); return; }
      const b = h.bright / 255;
      d.pixels = h.buf.map(px => [
        Math.round(((px >>> 16) & 255) * b),
        Math.round(((px >>> 8) & 255) * b),
        Math.round((px & 255) * b)
      ]);
      touch();
    },
    interrupts() { mcu.irqOn = true; },
    noInterrupts() { mcu.irqOn = false; },
    /* random() de avr-libc es un generador de Park–Miller; con la misma
       semilla da la misma serie, que es lo que se espera de randomSeed. */
    random(a, b) {
      let lo = 0, hi = a;
      if (b !== undefined) { lo = a; hi = b; }
      if (hi <= lo) return lo;
      mcu.rnd = (Math.imul(mcu.rnd, 16807) >>> 0) % 2147483647 || 1;
      return lo + (mcu.rnd % (hi - lo));
    },
    randomSeed(s) { mcu.rnd = (s >>> 0) % 2147483647 || 1; },
    /* `map()` de Arduino: aritmética entera de 32 bits, sin redondeo. */
    map(x, a, b, c, d) {
      if (b === a) return c;
      return (Math.trunc(Math.imul(x - a, d - c) / (b - a)) + c) | 0;
    },
    sqrt: x => Math.fround(Math.sqrt(x)), pow: (a, b) => Math.fround(Math.pow(a, b)),
    sin: x => Math.fround(Math.sin(x)), cos: x => Math.fround(Math.cos(x)), tan: x => Math.fround(Math.tan(x)),
    floor: x => Math.fround(Math.floor(x)), ceil: x => Math.fround(Math.ceil(x)),
    round: x => Math.round(x) | 0, fabs: x => Math.fround(Math.abs(x)),
    bitRead: (x, n) => (x >>> n) & 1,
    bit: n => (1 << n) >>> 0,
    lowByte: x => x & 255, highByte: x => (x >>> 8) & 255,
    isDigit: c => (c >= 48 && c <= 57 ? 1 : 0),
    isAlpha: c => ((c | 32) >= 97 && (c | 32) <= 122 ? 1 : 0),
    isSpace: c => (c === 32 || (c >= 9 && c <= 13) ? 1 : 0),
    isUpperCase: c => (c >= 65 && c <= 90 ? 1 : 0),
    isLowerCase: c => (c >= 97 && c <= 122 ? 1 : 0),
    isAlphaNumeric: c => (rt.isDigit(c) || rt.isAlpha(c) ? 1 : 0),

    Serial_begin(baud) { mcu.serialOn = true; mcu.baud = baud; },
    Serial_end() { mcu.serialOn = false; },
    serialPrint(v, kind, fmt, ln) {
      const s = printText(v, kind, fmt) + (ln ? '\r\n' : '');
      return sendSerial(s);
    },
    serialWrite(v, kind) {
      if (kind === 'chararr') return sendSerial(cString(v));
      if (kind === 'str') return sendSerial(String(v));
      return sendSerial(String.fromCharCode(v & 255));
    },
    Serial_available: () => mcu.serialIn.length,
    Serial_read() {
      if (!mcu.serialIn.length) return -1;
      const c = mcu.serialIn.charCodeAt(0);
      mcu.serialIn = mcu.serialIn.slice(1);
      return c;
    },
    Serial_peek: () => (mcu.serialIn.length ? mcu.serialIn.charCodeAt(0) : -1),
    Serial_flush() {},
    Serial_parseInt() {
      const m = /^\D*?(-?\d+)/.exec(mcu.serialIn);
      if (!m) { mcu.serialIn = ''; return 0; }
      mcu.serialIn = mcu.serialIn.slice(m.index + m[0].length);
      return parseInt(m[1], 10) | 0;
    }
  };

  function sendSerial(s) {
    if (!mcu.serialOn) { warn('Serial.print sin Serial.begin(): no sale nada'); return 0; }
    mcu.serialOut += s;
    mcu.txBlink = mcu.vt + 30000;
    if (io.serial) io.serial(s);
    return s.length;
  }

  function stopTone(p) {
    mcu.tones.delete(p);
    mcu.out[p] = 0;
    wr(p, 0);
    if (io.tone) io.tone(p, 0);
  }

  /* Dormir: avanza el reloj hasta `until` cediendo el turno cada vez que
     se agota el tiempo del fotograma. Las interrupciones se atienden
     mientras se duerme, como en el chip. */
  function* sleepUntil(until) {
    while (mcu.vt < until) {
      if (until <= mcu.target) {
        mcu.vt = until;
        expireTones();
        break;
      }
      mcu.vt = Math.max(mcu.vt, mcu.target);
      expireTones();
      yield 0;
    }
  }

  function expireTones() {
    for (const [p, tn] of mcu.tones) if (mcu.vt >= tn.until) stopTone(p);
  }

  /* --- interrupciones externas --- */
  /* Número de interrupción → pata que mira. El Uno tiene dos, en D2 y D3
     (0 y 1); el ESP32 y la Pico dejan interrumpir por cualquier GPIO y su
     `digitalPinToInterrupt(p)` devuelve la pata. `null` si no existe. */
  function pinOfIrq(n) {
    if (B.board.interrupts === 'all') return (n >= 0 && n < N_IO) ? n : null;
    return (n === 0 || n === 1) ? n + 2 : null;
  }
  /* Se miran después de cada cambio en las patas D2/D3 (lo llama el
     laboratorio al resolver) y se despachan en el siguiente punto de
     control. Modos de `Arduino.h`: CHANGE = 1, FALLING = 2, RISING = 3;
     LOW = 0 dispara mientras la pata siga a 0. */
  function sense() {
    for (const [n, h] of mcu.irq) {
      const v = rd(h.pin);
      const prev = mcu.irqPrev.get(n);
      if (h.mode === 0 ? v === 0
        : h.mode === 1 ? prev !== null && v !== prev
          : h.mode === 2 ? prev === 1 && v === 0
            : h.mode === 3 ? prev === 0 && v === 1 : false) {
        mcu.irqPending.add(n);
      }
      mcu.irqPrev.set(n, v);
    }
  }
  function pending() {
    return mcu.irqOn && mcu.irqPending.size > 0;
  }
  function runIsrs() {
    if (!pending()) return;
    for (const n of [...mcu.irqPending]) {
      const h = mcu.irq.get(n);
      if (!h) { mcu.irqPending.delete(n); continue; }
      /* En modo LOW, `sense()` la vuelve a marcar si la pata sigue a 0. */
      mcu.irqPending.delete(n);
      mcu.inIsr = true;
      try {
        /* Una ISR no puede dormir: se corre entera, con su propio tope
           para que una ISR con un bucle infinito no cuelgue la página. */
        const g = h.fn();
        let guard = 0;
        for (let r = g.next(); !r.done; r = g.next()) {
          if (++guard > 100000) throw new SketchError('la rutina de interrupción no termina');
        }
      } finally {
        mcu.inIsr = false;
      }
    }
  }

  /* --- ciclo de vida --- */
  function build() {
    const factory = new Function('rt', compiled.js);
    return factory(rt);
  }

  mcu.reset = function reset() {
    mcu.vt = 0; mcu.target = 0; mcu.steps = 0;
    mcu.mode.fill(0); mcu.out.fill(0); mcu.pwm.fill(-1);
    for (const p of [...mcu.tones.keys()]) stopTone(p);
    mcu.irq.clear(); mcu.irqPrev.clear(); mcu.irqPending.clear();
    /* Los manejadores se vuelven a crear al reconstruir el programa. */
    mcu.servos.length = 0;
    mcu.dhts.length = 0;
    mcu.lcds.length = 0;
    mcu.neos.length = 0;
    mcu.irqOn = true; mcu.inIsr = false;
    mcu.serialOn = false; mcu.serialIn = ''; mcu.serialOut = ''; mcu.txBlink = 0;
    mcu.rnd = 1;
    mcu.error = null;
    warned.clear();
    if (io.mode) for (let p = 0; p < N_IO; p++) io.mode(p, 0);
    if (!compiled || !compiled.ok) { mcu.state = 'stopped'; mcu.gen = null; return mcu; }
    mcu.prog = build();
    const prog = mcu.prog;
    mcu.gen = (function* main() {
      yield* prog.init();
      yield* prog.setup();
      for (;;) {
        yield* prog.loop();
        if (rt.$tk()) yield 0;
      }
    })();
    mcu.state = 'running';
    return mcu;
  };

  /* Avanza `dtMs` de tiempo real. Devuelve el estado. */
  mcu.run = function run(dtMs) {
    if (mcu.state !== 'running' || !mcu.gen) return mcu.state;
    if (mcu.paused) return 'paused';
    const want = Math.max(0, dtMs) * 1000 * mcu.speed;
    const start = mcu.vt;
    mcu.target = mcu.vt + want;
    mcu.steps = 0;
    mcu.budget = FRAME_STEPS;
    try {
      while (mcu.vt < mcu.target && mcu.steps < mcu.budget) {
        runIsrs();
        const r = mcu.gen.next();
        if (r.done) { mcu.state = 'done'; break; }
        if (mcu.paused) break;
      }
      runIsrs();
    } catch (e) {
      mcu.state = 'error';
      mcu.error = e instanceof SketchError
        ? { ...msgOf(e.key, e.params), line: e.line }
        : { ...msgOf('error interno: {a}', { a: e && e.message }), line: 0 };
    }
    expireTones();
    mcu.lag = want > 0 ? Math.min(1, (mcu.vt - start) / want) : 1;
    return mcu.state;
  };

  /* Depurador: seguir, avanzar una sentencia, puntos de ruptura. */
  mcu.resume = function resume() { mcu.paused = false; mcu.stepping = false; };
  mcu.step = function step() {
    if (mcu.state !== 'running' || !mcu.gen) return mcu.state;
    mcu.paused = false;
    mcu.stepping = true;
    /* Corre hasta la sentencia siguiente (como mucho, el presupuesto de
       un fotograma). */
    mcu.target = mcu.vt + 1e12;
    mcu.steps = 0;
    try {
      while (!mcu.paused && mcu.steps < FRAME_STEPS) {
        const r = mcu.gen.next();
        if (r.done) { mcu.state = 'done'; break; }
      }
    } catch (e) {
      mcu.state = 'error';
      mcu.error = e instanceof SketchError ? { ...msgOf(e.key, e.params), line: e.line } : { ...msgOf('error interno: {a}', { a: e && e.message }), line: 0 };
    }
    mcu.target = mcu.vt;
    return mcu.paused ? 'paused' : mcu.state;
  };
  mcu.setBreakpoints = lines => { mcu.breakpoints = new Set((lines || []).map(Number).filter(n => n > 0)); };
  /* Las variables globales del sketch (las que el compilador sacó como
     `v_nombre`): base para el panel de variables. */
  mcu.globals = () => (mcu.prog && mcu.prog.$globals ? mcu.prog.$globals() : null);

  mcu.stop = function stop() {
    for (const p of [...mcu.tones.keys()]) stopTone(p);
    mcu.state = 'stopped';
    mcu.gen = null;
  };

  /* El laboratorio avisa de que las patas pueden haber cambiado. */
  mcu.sense = sense;
  mcu.sendSerial = text => { mcu.serialIn += text; };
  mcu.rt = rt;
  return mcu;
}
