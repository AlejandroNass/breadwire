/* ============================================================
   Arduino · el .ino que se lleva (plan 06 · N-09)
   ------------------------------------------------------------
   breadwire compila a **JavaScript**: lo que corre en la placa
   simulada no es código máquina. Así que «subir a una placa real»
   todavía no puede ser un botón que flashea —hace falta un compilador
   nativo, `avr-gcc` en WebAssembly o `arduino-cli` en un servicio—.

   Lo que sí se puede hacer hoy, y es lo que hay aquí, es **sacar el
   sketch**: el texto que el alumno ve en el IDE es C++ de Arduino de
   verdad (`pinMode`, `digitalWrite`, `delay`…), así que se descarga
   tal cual y se abre en el IDE de Arduino. Eso es lo que el plan llama
   «lo honesto»: sirve de verdad y no promete un flasheo que no existe.

   Este módulo es **puro**: sólo compone el texto. Quien lo descarga es
   `ide.js`, y así se puede probar sin navegador.
   ============================================================ */

import { getBoard } from './boards.js';

const LINEA = '// ' + '─'.repeat(58);

/* Cabecera del archivo. Dice de dónde sale, para qué placa es y los tres
   pasos para usarlo. Nada de datos del montaje inventados: las patas están
   en la vista 2D del proyecto, y aquí se dice dónde mirarlas. */
function cabecera(board) {
  const b = board || {};
  const nombre = b.name || 'Arduino Uno';
  const chip = b.mcu ? ` (${b.mcu})` : '';
  const out = [
    LINEA,
    '//  sketch.ino · sacado de breadwire',
    `//  Placa: ${nombre}${chip}`,
    '//',
    '//  Es el mismo sketch que simulas en breadwire, en C++ de Arduino.',
    '//  Para llevarlo a una placa de verdad:',
    '//    1. Abre este archivo en el IDE de Arduino.',
    `//    2. Elige la placa (${nombre}) y el puerto.`,
    '//    3. Subir.',
    LINEA
  ];
  /* El Uno viene con el IDE; el ESP32 y la Pico no. Decirlo aquí ahorra el
     «no me sale la placa» de después. */
  if (b.id && b.id !== 'uno') {
    out.splice(9, 0, `//  Antes tendrás que instalar el paquete de placas de ${nombre} en el IDE.`);
  }
  out.push('');
  return out.join('\n');
}

/* El archivo completo: cabecera + el sketch tal cual. **No se toca el
   código**: si el alumno lo ve en pantalla, es lo que se lleva. */
export function sketchFile({ code, board } = {}) {
  const cuerpo = String(code == null ? '' : code);
  return cabecera(board) + cuerpo + (cuerpo.endsWith('\n') ? '' : '\n');
}

/* El IDE de Arduino exige que el archivo se llame igual que la carpeta, y
   el nombre no puede llevar espacios ni acentos. `U1` → `U1.ino`. */
export function inoName(ref, board) {
  const base = String(ref || '').replace(/[^A-Za-z0-9_-]/g, '') || (board && board.id) || 'sketch';
  return base + '.ino';
}

/* Atajo para quien tenga la pieza: la placa sale de `comp.board`. */
export function boardOf(comp) {
  return getBoard(comp && comp.board) || getBoard('uno');
}
