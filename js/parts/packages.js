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

/* Las piezas sueltas del Traductor, por su cápsula y en milímetros.
   ------------------------------------------------------------
   Mismo papel que `PACKAGES` para los integrados: la ficha de la pieza
   (`tests/fixtures/hojas/<pieza>.json`, `mecanica.cuerpo`) es lo que dice
   el fabricante y esta tabla es la copia que el dibujo puede leer —las
   fichas viven en `tests/` y el producto no las carga—.

   Estaba escrito a mano en cada dibujo: el cuerpo de la resistencia eran
   «30 × 11» unidades sin decir de dónde salían, y medido contra su ficha
   daba 2,93 mm donde la hoja dice 6,30. Lo mismo en las 28 piezas del
   Traductor (V8.13). Aquí el número es el de la hoja, y
   `tests/piezas-2d.test.js` comprueba que las dos tablas dicen lo mismo:
   si una ficha cambia y esto no, la prueba falla.

   `largo` va en el sentido de las patas y `ancho` en el otro.

   `anclaje` es **cuánto se aparta el centro del cuerpo del centro de la
   huella de sus patas**, en milímetros y con signo: positivo = hacia donde
   crece la fila de patas (en el montaje, hacia abajo en pantalla). Es lo
   que a un módulo no se le puede suponer: el LCD tiene las 16 patas en un
   borde de un cuerpo de 36 mm de fondo, y centrar la caja en las patas
   dibujaría una pantalla que no existe. V8.13 midió que faltaba este dato;
   aquí está, y `tests/piezas-2d.test.js` comprueba que la tabla y la ficha
   del anclaje dicen lo mismo. Sin `anclaje`, la pieza se dibuja por su
   huella y está declarada. */
export const CUERPO_PIEZA = {
  resistor:      { encapsulado: 'Axial ¼ W (DIN 0207)', largo: 6.3,  ancho: 2.3 },
  inductor:      { encapsulado: 'Axial ¼ W (misma cápsula que la resistencia)', largo: 6.3, ancho: 2.5 },
  fuse:          { encapsulado: 'Axial de vidrio (cápsula ¼ W)', largo: 6.3, ancho: 2.5 },
  diode:         { encapsulado: 'DO-35',            largo: 3.8,  ancho: 1.85 },
  zener:         { encapsulado: 'DO-35',            largo: 3.8,  ancho: 1.85 },
  led:           { encapsulado: 'T-1¾ (5 mm)',      largo: 5.8,  ancho: 5.8 },
  photodiode:    { encapsulado: 'T-1¾ (5 mm)',      largo: 5.8,  ancho: 5.8 },
  capacitor:     { encapsulado: 'Disco cerámico de 5 mm', largo: 5, ancho: 5 },
  capacitor_el:  { encapsulado: 'Radial 5 × 11 mm', largo: 5,    ancho: 5 },
  thermistor:    { encapsulado: 'Disco NTC de 5 mm', largo: 5,   ancho: 5 },
  ldr:           { encapsulado: 'LDR de 5 mm',      largo: 5,    ancho: 5 },
  switch:        { encapsulado: 'Deslizante de dos terminales', largo: 8.7, ancho: 3.5 },
  potentiometer: { encapsulado: 'Trimmer 3296W',    largo: 9.5,  ancho: 9.5 },
  pushbutton:    { encapsulado: 'Táctil de 6 × 6 mm', largo: 6,  ancho: 6 },
  buzzer:        { encapsulado: 'Zumbador piezo de 12 mm', largo: 12, ancho: 12 },
  motor:         { encapsulado: 'Motor de continua 130', largo: 15.4, ancho: 15.4 },
  regulator:     { encapsulado: 'TO-220',           largo: 10,   ancho: 4.5 },
  npn:           { encapsulado: 'TO-92',            largo: 5.2,  ancho: 4.2 },
  pnp:           { encapsulado: 'TO-92',            largo: 5.2,  ancho: 4.2 },
  transistor:    { encapsulado: 'TO-92',            largo: 5.2,  ancho: 4.2 },
  lm311:         { encapsulado: 'DIP-8 · 0,3 in',   largo: PACKAGES['DIP-8'].largo, ancho: PACKAGES['DIP-8'].ancho },
  lm358:         { encapsulado: 'DIP-8 · 0,3 in',   largo: PACKAGES['DIP-8'].largo, ancho: PACKAGES['DIP-8'].ancho },
  opamp:         { encapsulado: 'DIP-8 · 0,3 in',   largo: PACKAGES['DIP-8'].largo, ancho: PACKAGES['DIP-8'].ancho },
  bridge:        { encapsulado: 'Puente KBP',       largo: 14.5, ancho: 3.5,  anclaje: 5 },
  transformer:   { encapsulado: 'Transformador de PCB', largo: 25, ancho: 21 },
  acs712:        { encapsulado: 'Módulo ACS712 (placa de breakout)', largo: 30, ancho: 15, anclaje: 0 },
  mcu:           { encapsulado: 'Arduino Uno R3',   largo: 68.6, ancho: 53.4, anclaje: 0 },
  display:       { encapsulado: 'LCD 16×2 (HD44780)', largo: 80, ancho: 36,  anclaje: 18 }
};

/* La caja de una pieza suelta en unidades de dibujo, para la vista que la
   pinta: `unidadesPorPaso` es lo que mide un paso de 2,54 mm en esa vista
   (26 en el montaje del Traductor). Devuelve el largo y el ancho en
   unidades, y la medida en mm de la que salen, para poder decir de dónde. */
export function cuerpoPieza(tipo, unidadesPorPaso) {
  const c = CUERPO_PIEZA[tipo];
  /* Sin el paso no hay caja: no se pone uno por defecto porque una escala
     supuesta es justo el error que esto viene a cerrar (la sonda medía el
     montaje del Traductor con el paso del tablero digital). */
  if (!c || !(unidadesPorPaso > 0)) return null;
  const u = unidadesPorPaso / PITCH_MM;
  /* `dy` es el desplazamiento del centro del cuerpo respecto del centro de
     la huella, en unidades de dibujo y con signo. Cero para las piezas que
     se centran en sus patas; los 18 mm del LCD son los que evitan dibujar
     la pantalla encima de su propia hilera. */
  return { w: c.largo * u, h: c.ancho * u, dy: (c.anclaje || 0) * u, mm: c, u };
}

/* Las piezas que se dibujan por la **huella** de sus patas y no por su
   cuerpo, y por qué: son módulos enchufados y su cuerpo de verdad es mucho
   mayor que la huella (el LCD mide 80 × 36 mm y la placa entera 171 × 52),
   y su ficha no dice **dónde** caen las patas dentro del cuerpo. Están
   declaradas una a una en la deuda de V8.13 y la sonda las nombra.
   V8.13 va cerrando esta lista: el LCD (80 × 36, patas en un borde),
   el Arduino (cabezales en dos), el ACS712 y el puente ya traen su anclaje
   y se dibujan por su cuerpo. Queda el **transformador**: su nota no dice
   dónde caen las patas dentro de los 25 × 21 mm, así que no se le supone. */
export const DIBUJA_POR_HUELLA = ['transformer'];

/* La caja que el dibujo debe pintar para una pieza: la de su ficha, o
   `null` si esa pieza se dibuja por su huella (ver arriba). Un solo sitio
   decide, para que el montaje y los cables no tengan dos opiniones. */
export function cajaDibujada(tipo, unidadesPorPaso) {
  if (DIBUJA_POR_HUELLA.indexOf(tipo) >= 0) return null;
  return cuerpoPieza(tipo, unidadesPorPaso);
}

/* Las piezas cuya ficha no puede cumplirse en esta placa, con el motivo.
   Se nombran una a una: una lista vacía sería una promesa, y esta no lo
   es mientras el 74181 se sirva en 0,6 in. */
export const NO_ENTRA_EN_LA_PLACA = {
  '74181': 'se sirve en DIP-24 de 0,6 in (filas a 15,24 mm) y la placa es de 0,3; se dibuja con la de 0,3'
};
