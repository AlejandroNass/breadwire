// @ts-check
/* ============================================================
   Arduino · placas (plan 06 · N-07, plan 02 · P2-12) — BASE
   ------------------------------------------------------------
   Qué patas tiene cada placa, cuáles leen tensión (ADC), cuáles dan PWM
   y qué constantes ve el sketch. El compilador (`compile(src, { board })`)
   y el micro (`createMcu(compiled, io, { board })`) leen de aquí, así
   que una placa nueva es una entrada más en `BOARDS`.

   Estado: el Uno es la placa de siempre (sin cambios). ESP32 y
   Raspberry Pi Pico (RP2040) son BASE: el sketch compila con sus
   constantes y corre con sus patas, su PWM y su ADC de 12 bits; falta
   dibujarlas en la placa 2D/3D, el selector en el IDE y comprobar cada
   pata contra su hoja de datos (ver `planes/ESTADO.md`).

   Numeración: la del núcleo de Arduino de cada placa.
     · Uno (núcleo AVR): D0–D13 = 0–13, A0–A5 = 14–19.
     · ESP32 DevKit v1 (núcleo arduino-esp32): número de GPIO; A0 = 36.
     · Pico (núcleo arduino-pico de Earle Philhower): GPIO 0–28;
       A0–A2 = 26–28 (A3 = 29 mide VSYS/3 dentro de la placa).
   ============================================================ */

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const BOARDS = {
  uno: {
    id: 'uno',
    name: 'Arduino Uno',
    mcu: 'ATmega328P',
    vcc: 5,
    clockMHz: 16,
    ramBytes: 2048,
    nIO: 20,
    digital: range(0, 19),
    pwm: [3, 5, 6, 9, 10, 11],
    adc: range(14, 19),
    /* analogRead(0…5) es analogRead(A0…A5), como en el núcleo AVR. */
    adcAlias: 14,
    adcBits: 10,
    inputOnly: [],
    interrupts: [2, 3],
    constants: { LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19 }
  },
  esp32: {
    id: 'esp32',
    name: 'ESP32 DevKit v1',
    mcu: 'ESP32-D0WD (Xtensa LX6, doble núcleo)',
    vcc: 3.3,
    clockMHz: 240,
    ramBytes: 327680,
    nIO: 40,
    /* Patas que saca la DevKit de 30 pines (6–11 son de la flash). */
    digital: [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39],
    /* `analogWrite()` usa el LEDC: cualquier pata de salida da PWM. */
    pwm: [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33],
    adc: [0, 2, 4, 12, 13, 14, 15, 25, 26, 27, 32, 33, 34, 35, 36, 39],
    adcAlias: null,
    adcBits: 12,
    /* 34–39 sólo son entradas (sin salida ni pull-up). */
    inputOnly: [34, 35, 36, 39],
    interrupts: 'all',
    constants: {
      LED_BUILTIN: 2,
      A0: 36, A3: 39, A4: 32, A5: 33, A6: 34, A7: 35, A10: 4, A11: 0, A12: 2,
      A13: 15, A14: 13, A15: 12, A16: 14, A17: 27, A18: 25, A19: 26
    }
  },
  pico: {
    id: 'pico',
    name: 'Raspberry Pi Pico',
    mcu: 'RP2040 (Cortex-M0+, doble núcleo)',
    vcc: 3.3,
    clockMHz: 133,
    ramBytes: 270336,
    nIO: 30,
    digital: range(0, 28),
    /* Ocho cortes de PWM con dos canales: todas las GPIO pueden dar PWM. */
    pwm: range(0, 28),
    adc: [26, 27, 28, 29],
    adcAlias: null,
    /* El núcleo arduino-pico lee a 10 bits por defecto, como el Uno
       (`analogReadResolution(12)` daría 0–4095). */
    adcBits: 10,
    inputOnly: [29],
    interrupts: 'all',
    constants: { LED_BUILTIN: 25, A0: 26, A1: 27, A2: 28, A3: 29 }
  }
};

export const BOARD_IDS = Object.keys(BOARDS);

export function getBoard(id) {
  return BOARDS[id] || BOARDS.uno;
}

/* Lo que el micro necesita para no recorrer listas en cada llamada. */
export function boardRuntime(id) {
  const b = getBoard(id);
  return {
    board: b,
    nIO: b.nIO,
    exists: new Set(b.digital),
    pwm: new Set(b.pwm),
    adc: new Set(b.adc),
    inputOnly: new Set(b.inputOnly),
    adcMax: (1 << b.adcBits) - 1
  };
}
