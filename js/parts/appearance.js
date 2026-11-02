/* ============================================================
   Cómo se pinta una pieza
   ------------------------------------------------------------
   Los colores con los que se dibuja la pieza van aquí, una sola vez.
   Estaban en tres sitios —la paleta del 2D, la del 3D y la hoja de
   estilos— y por eso el mismo integrado salía de tres negros distintos:
   `#1a1a1a` en las paletas, `#211f1c` en el CSS y `#1b1b1b` en la textura
   de la cara del 3D. Ninguno de los tres era «el de la pieza», porque no
   había uno: había tres.

   La referencia es la ficha mecánica de cada pieza
   (`tests/fixtures/hojas/<pieza>.json`, bloque `mecanica.color`), y
   `tests/model-3d.test.js` comprueba que lo pintado es lo que dice la
   ficha. El color es una decisión de dibujo, no una cota: no sale de
   ninguna hoja de datos, y por eso la ficha lo llama `color` y no lo mete
   en el bloque de medidas.
   ============================================================ */

/* Plástico del integrado. Es el mismo en las 164 piezas con cuerpo. */
export const CHIP_BODY = '#1a1a1a';

/* Lo que va escrito encima: la referencia y el nombre, y los números de
   pata, que van más apagados para no competir con el nombre. */
export const CHIP_INK = '#cfc9bd';
export const CHIP_INK_DIM = '#948d84';

/* El canto del plástico: negro, para que el cuerpo se recorte sobre la
   placa clara. */
export const CHIP_EDGE = '#000000';

/* `0x1a1a1a`, que es como lo pide three.js. */
export function hexToInt(hex) {
  return parseInt(hex.replace('#', ''), 16);
}
