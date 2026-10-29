/* ============================================================
   Arduino · enchufar el micro al laboratorio
   ------------------------------------------------------------
   Une las dos mitades: el micro (`runtime.js`) escribe y lee patas, y
   el laboratorio (`lab/engine.js`) resuelve las redes. Cada escritura
   que CAMBIA una pata vuelve a resolver el circuito al momento, así que
   el sketch y los integrados ven lo mismo en el mismo instante: los
   ocho flancos de un `shiftOut()` llegan al 74HC595 de uno en uno, y un
   `digitalRead()` justo después lee lo que acaba de salir.

   Lo usan igual la aplicación y las pruebas, para que lo probado sea lo
   que corre en la página.
   ============================================================ */

import { compile } from './compiler.js';
import { createMcu } from './runtime.js';
import { settle, mcuReadPin, mcuLabPin, analogValue } from '../lab/engine.js';

/* `labOf` es el laboratorio o una función que lo devuelve: la
   aplicación cambia `S.lab` entero al deshacer o al abrir un archivo, y
   el micro tiene que seguir hablando con el que esté puesto, no con el
   de cuando se cargó el sketch. La pieza se busca por id por lo mismo.

   `hooks` = { onSettle(res), onSerial(text), onTone(ioPin, hz), onWarn(msg) } */
export function attachMcu(labOf, comp0, hooks = {}) {
  const getLab = typeof labOf === 'function' ? labOf : () => labOf;
  const id = comp0.id;
  /* La pieza actual lleva siempre este micro colgado: si el
     laboratorio se ha cambiado por otro, se le vuelve a enganchar. */
  const compOf = () => {
    const c = getLab().comps.find(x => x.id === id) || comp0;
    if (c._mcu !== mcu) c._mcu = mcu;
    return c;
  };
  /* La placa va en la pieza (`comp.board`: uno | esp32 | pico); sin ella,
     el Uno de siempre (js/digital/arduino/boards.js). Con `hooks.debug` cada
     sentencia avisa de su línea (`$ln`) y el depurador puede parar. */
  const compiled = compile(comp0.code || '', { board: comp0.board, debug: !!hooks.debug });
  let quiet = 0;          /* escrituras durante el reset: un solo settle al final */
  let dirty = false;

  const resolve = () => {
    const lab = getLab();
    compOf();
    const res = settle(lab);
    mcu.sense();
    if (hooks.onSettle) hooks.onSettle(res);
    return res;
  };

  const io = {
    write() {
      if (quiet) { dirty = true; return; }
      resolve();
    },
    read: p => mcuReadPin(getLab(), compOf(), p),
    /* El servo no escribe patas: pide el repintado él mismo, o el cuerno se
       quedaría clavado hasta la siguiente escritura de una pata. */
    touch() {
      if (quiet) { dirty = true; return; }
      resolve();
    },
    /* Cuánto dura el eco que llega por esa pata, si hay un sensor de
       ultrasonidos cableado a ella. `pulseIn()` lo pregunta antes de ponerse
       a esperar un flanco. */
    pulse(p) {
      const lab = getLab();
      if (!lab || !lab.netOf) return null;
      /* La pata del sketch es el pin del núcleo y el montaje cuenta patas de
         la pieza (1–26): hay que pasarla por `mcuLabPin`. Y `netOf` quiere el
         **id** de la pieza, no el objeto: con el objeto concatena
         «[object Object]:11» y devuelve una red nueva, en silencio. */
      const net = lab.netOf(compOf().id, mcuLabPin(p));
      if (!net) return null;
      for (const c of lab.comps) {
        if (c.kind !== 'sonar') continue;
        if (lab.netOf(c.id, 3) !== net) continue;
        return Math.round((c.cm || 30) * 58);
      }
      return null;
    },
    /* Lo que entrega el sensor analógico cableado a esa pata —un
       potenciómetro o una LDR—, de 0 a 1; `null` si no hay ninguno.
       `analogRead()` lo escala a la resolución de su placa. Mismas dos
       trampas que el pulso del HC-SR04: `netOf` quiere el **id** de la pieza
       y la pata del sketch hay que pasarla por `mcuLabPin`. */
    analog(p) {
      const lab = getLab();
      if (!lab || !lab.netOf) return null;
      const net = lab.netOf(compOf().id, mcuLabPin(p));
      if (!net) return null;
      for (const c of lab.comps) {
        if (c.kind !== 'pot' && c.kind !== 'ldr') continue;
        if (lab.netOf(c.id, 2) !== net) continue;
        return analogValue(c);
      }
      return null;
    },
    /* Lo que mide el DHT11 cableado a esa pata, si hay uno. `readTemperature`
       y `readHumidity` lo preguntan; sin sensor devuelven 0 y avisan. */
    dht(p) {
      const lab = getLab();
      if (!lab || !lab.netOf) return null;
      const net = lab.netOf(compOf().id, mcuLabPin(p));
      if (!net) return null;
      for (const c of lab.comps) {
        if (c.kind !== 'dht') continue;
        if (lab.netOf(c.id, 2) !== net) continue;
        return { t: c.temp ?? 24, h: c.hum ?? 50 };
      }
      return null;
    },
    /* El LCD que contesta en esa dirección de I²C, si está cableado. El I²C
       no se simula, así que lo que se comprueba es lo que hace falta en la
       placa: que la línea de datos del módulo llegue al micro. Si no llega,
       se comporta como si no hubiera módulo y el motor avisa una vez. */
    lcd(addr) {
      const lab = getLab();
      if (!lab || !lab.netOf) return null;
      const mcuId = compOf().id;
      for (const c of lab.comps) {
        if (c.kind !== 'lcd') continue;
        if ((c.addr ?? 0x27) !== (addr | 0)) continue;
        const sda = lab.netOf(c.id, 3);
        if (!sda) continue;
        let llega = false;
        for (let p = 1; p <= 26 && !llega; p++) if (lab.netOf(mcuId, p) === sda) llega = true;
        if (!llega) continue;
        /* La memoria vive en la pieza: es lo que la vista dibuja y lo que se
           guarda con el montaje. */
        if (!c.lines || !c.lines.length) {
          c.lines = Array.from({ length: Math.max(1, c.rows || 2) }, () => '');
          c.cx = 0; c.cy = 0;
        }
        return c;
      }
      return null;
    },
    /* La tira de LED cableada a esa pata de datos, si la hay. El protocolo de
       un solo hilo no se simula: lo que se comprueba es que el DIN del módulo
       llegue al micro, igual que con el LCD. */
    neo(p) {
      const lab = getLab();
      if (!lab || !lab.netOf) return null;
      const net = lab.netOf(compOf().id, mcuLabPin(p));
      if (!net) return null;
      for (const c of lab.comps) {
        if (c.kind !== 'strip') continue;
        if (lab.netOf(c.id, 2) !== net) continue;
        /* La tira guarda sus píxeles en la pieza: es lo que se dibuja. */
        if (!c.pixels || !c.pixels.length) {
          c.pixels = Array.from({ length: Math.max(1, Math.min(60, c.n | 0 || 8)) }, () => [0, 0, 0]);
        }
        return c;
      }
      return null;
    },
    mode() {
      if (quiet) { dirty = true; return; }
      resolve();
    },
    tone: (p, hz) => { if (hooks.onTone) hooks.onTone(p, hz); },
    serial: text => { if (hooks.onSerial) hooks.onSerial(text); },
    warn: msg => { if (hooks.onWarn) hooks.onWarn(msg); }
  };

  const mcu = createMcu(compiled, io, { board: comp0.board });
  comp0._mcu = mcu;
  mcu.compId = id;
  mcu.compiled = compiled;

  /* Reset con las escrituras agrupadas: al reiniciar se ponen las 20
     patas en INPUT y no hace falta resolver 20 veces. */
  const reset = mcu.reset;
  mcu.reset = () => {
    quiet++;
    try { reset(); } finally { quiet--; }
    if (dirty) { dirty = false; resolve(); }
    return mcu;
  };
  mcu.labPin = mcuLabPin;
  return mcu;
}

export function detachMcu(comp) {
  if (comp && comp._mcu) {
    comp._mcu.stop();
    comp._mcu = null;
  }
}
