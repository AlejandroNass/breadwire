/* ============================================================
   Cotas de los encapsulados, en milímetros
   ------------------------------------------------------------
   Es la única tabla de medidas del código: la usan el 2D y el 3D del
   entorno digital y el Traductor. Antes cada vista se inventaba su
   caja —el 2D estiraba el cuerpo de fila a fila y el 3D lo hacía con
   `H = 16` unidades— y las dos se desviaban de la hoja sin que nada lo
   dijera. La ficha de cada pieza (`tests/fixtures/hojas/<pieza>.json`,
   bloque `mecanica`) es el registro de lo que dice el fabricante;
   `tests/model-2d.test.js` y `tests/model-3d.test.js` comprueban que
   esta tabla y el dibujo coinciden con ella.

   Los DIP son JEDEC MS-001: paso 2,54 mm y filas a 7,62 mm en los de
   0,3 in; 15,24 mm en los de 0,6 in. El largo es el del cuerpo, no el
   de la tira de patas: 19,3 mm en el DIP-14 y el DIP-16 (comparten
   cuerpo), 25,4 en el 20 y 31,75 en el 24.

   El 74181 es el único de 24 patas del catálogo y se sirve en DIP de
   0,6 in. En una placa de 0,3 in no entra: aquí se modela con el de
   0,3, que es el único que la placa admite, y su ficha lo dice en
   `mecanica.duda`. Es la única excepción declarada.
   ============================================================ */

/* El paso de la placa, en milímetros. Todo lo demás se mide contra esto. */
export const PITCH_MM = 2.54;

/* `largo` va a lo largo de las filas de patas; `ancho`, de fila a fila;
   `alto`, del cuerpo; `filas`, la separación entre las dos filas. */
export const PACKAGES = {
  'DIP-8': { largo: 9.27, ancho: 6.35, alto: 3.3, filas: 7.62 },
  'DIP-14': { largo: 19.3, ancho: 6.35, alto: 3.3, filas: 7.62 },
  'DIP-16': { largo: 19.3, ancho: 6.35, alto: 3.3, filas: 7.62 },
  'DIP-18': { largo: 22.86, ancho: 6.35, alto: 3.3, filas: 7.62 },
  'DIP-20': { largo: 25.4, ancho: 6.35, alto: 3.3, filas: 7.62 },
  'DIP-24': { largo: 31.75, ancho: 6.35, alto: 3.3, filas: 7.62 },
  'DIP-28': { largo: 35.56, ancho: 15.24, alto: 3.3, filas: 15.24 },
  'DIP-40': { largo: 52.07, ancho: 15.24, alto: 3.3, filas: 15.24 }
};

/* El encapsulado de un integrado por su número de patas. Devuelve `null`
   si no es un DIP conocido: quien dibuje decide qué hacer, pero no se
   inventa una caja. */
export function packageOf(pins) {
  return PACKAGES['DIP-' + pins] || null;
}

/* La caja del integrado en unidades de dibujo, para cualquiera de las dos
   vistas: `unidadesPorPaso` es lo que mide un paso de 2,54 mm en esa vista
   (15 en el 2D y en el 3D del entorno digital). Devuelve largo (`w`), fondo
   (`d`), alto (`h`) y la tabla que se usó, para poder decir de dónde sale. */
export function chipBox(def, unidadesPorPaso) {
  const pkg = packageOf(def.pins)
    || { largo: (def.pins / 2 - 1) * PITCH_MM + 2 * PITCH_MM, ancho: 6.35, alto: 3.3 };
  const u = unidadesPorPaso / PITCH_MM;
  return { w: pkg.largo * u, d: pkg.ancho * u, h: pkg.alto * u, u, pkg };
}

/* Las piezas cuya ficha no puede cumplirse en esta placa, con el motivo.
   Se nombran una a una: una lista vacía sería una promesa, y esta no lo
   es mientras el 74181 se sirva en 0,6 in. */
export const NO_ENTRA_EN_LA_PLACA = {
  '74181': 'se sirve en DIP-24 de 0,6 in (filas a 15,24 mm) y la placa es de 0,3; se dibuja con la de 0,3'
};
