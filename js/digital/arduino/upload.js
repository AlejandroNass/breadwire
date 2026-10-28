/* ============================================================
   Subir el sketch a una placa real (plan 06 · N-09) — BASE
   ------------------------------------------------------------
   Lo que SÍ se puede hacer hoy desde el navegador, y lo que no:

     · Detectar si hay Web Serial (Chrome y Edge de escritorio) y abrir
       el puerto de la placa: `serialSupport()`, `openPort()`. Con eso
       ya se puede hablar con un sketch que esté corriendo (monitor
       serie de la placa real).
     · Subir el programa NO: el compilador de breadwire produce
       JavaScript para el simulador, no código máquina. Para el Uno
       hace falta un .hex de avr-gcc (y el protocolo STK500 de su
       cargador); para la Pico, un .uf2 (se copia como a un USB); para
       el ESP32, un binario de esptool. El camino previsto: compilar en
       un servicio con arduino-cli (o un avr-gcc en WebAssembly) y subir
       con Web Serial. Ver planes/ESTADO.md.

   Sin DOM más allá de `navigator.serial`.
   ============================================================ */

export function serialSupport(nav = (typeof navigator !== 'undefined' ? navigator : null)) {
  return !!(nav && nav.serial && typeof nav.serial.requestPort === 'function');
}

/* Velocidades de cada placa para hablar con su sketch (las de su
   monitor serie por defecto) y cómo se sube el programa en cada una. */
export const UPLOAD = {
  uno: { baud: 9600, method: 'stk500v1 (115200 baudios) con un .hex de avr-gcc' },
  esp32: { baud: 115200, method: 'esptool (ROM del ESP32) con el .bin de arduino-esp32' },
  pico: { baud: 115200, method: 'arrastrar un .uf2 a la unidad RPI-RP2 (BOOTSEL)' }
};

/* Pide al usuario el puerto y lo abre. Devuelve { ok, port } o { ok:false, error }. */
export async function openPort({ board = 'uno', baud, nav } = {}) {
  const n = nav || (typeof navigator !== 'undefined' ? navigator : null);
  if (!serialSupport(n)) return { ok: false, error: 'no_web_serial' };
  try {
    const port = await n.serial.requestPort();
    await port.open({ baudRate: baud || (UPLOAD[board] || UPLOAD.uno).baud });
    return { ok: true, port };
  } catch (e) {
    return { ok: false, error: (e && e.name) || 'cancelled' };
  }
}

/* Lo que se le dice al usuario cuando pulsa «Subir a la placa». */
export function uploadPlan(board = 'uno') {
  const u = UPLOAD[board] || UPLOAD.uno;
  return { possible: false, reason: 'needs_native_compiler', method: u.method };
}
