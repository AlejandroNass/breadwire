/* ============================================================
   Los símbolos del esquema, en un solo sitio
   ------------------------------------------------------------
   Plan de verificación · V2.03 · `planes/PLAN.md` §1.4: **IEEE Std 315-1975
   / ANSI Y32.2** para los símbolos analógicos, y **el mismo símbolo en los
   tres entornos** (Traductor, Simulador y Análisis).

   Antes de este módulo había dos tablas —la del editor y la del simulador— y
   dibujaban distinto: el editor dibujaba la fuente con su círculo y sus
   signos + y −, y el simulador, sin ellos; el inductor tenía tres arcos en
   uno y dos en el otro. Con los seis símbolos comunes aquí, los dos dibujan
   lo mismo.

   Las coordenadas son las del **editor** (de −40 a 40). El simulador dibuja
   a 0,75 y lo que hace es envolver el símbolo en un `scale(0.75)`: así hay
   una sola forma y dos escalas, en vez de dos formas.

   Lo que **no** está aquí todavía: la forma IEEE de la resistencia. Hoy es
   un rectángulo, que es **IEC 60617**; la norma del proyecto pide zigzag.
   Se queda escrito para que no se olvide: cambiarlo cambia el dibujo de
   cuatro piezas (resistencia, potenciómetro, termistor y LDR) y hay que
   hacerlo con las referencias visuales delante.
   ============================================================ */

/* La flecha de luz (la del LED, el LDR y el termistor): el tallo y su punta
   triangular, calculada a partir del ángulo para que la punta quede siempre
   en el extremo. Vivía en el editor, que la usaba tres veces; ahora vive
   aquí, que es donde está la forma canónica, y el editor la importa. */
export function lightArrow(x1, y1, x2, y2, size = 6.6, half = 3.2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const bx = x2 - ux * size, by = y2 - uy * size;     /* base de la punta */
  const f = n => Number(n.toFixed(1));
  const shaft = `<path class="body" d="M${x1} ${y1}L${f(bx + ux)} ${f(by + uy)}"/>`;
  const head = `<polygon points="${x2},${y2} ${f(bx - uy * half)},${f(by + ux * half)} `
    + `${f(bx + uy * half)},${f(by - ux * half)}" fill="#e6edf3" stroke="none"/>`;
  return shaft + head;
}

/* El símbolo, tal cual lo dibuja el editor: es la forma canónica. */
export const SIMBOLOS = {
  vsource: `<path class="body" d="M0 -40V-15M0 15V40"/>
          <circle class="body" cx="0" cy="0" r="15"/>
          <path class="body" d="M-8 0H8"/>
          <text x="-9" y="-22" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">+</text>
          <text x="-9" y="30" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">−</text>`,
  isource: `<path class="body" d="M0 -40V-15M0 15V40"/>
          <circle class="body" cx="0" cy="0" r="15"/>
          <path class="body" d="M0 9.2V5.8"/>
          <polygon points="0,1.4 -2.4,5.9 2.4,5.9" fill="#e6edf3"/>
          <text x="-9" y="-22" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">+</text>
          <text x="-9" y="30" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">−</text>`,
  diode: `<path class="body" d="M-40 0H-10M10 0H40"/>
          <path class="body" d="M-10 -10L-10 10L10 0Z" fill="#e6edf3"/>
          <path class="body thick" d="M10 -10V10"/>`,
  /* IEEE 315: **zigzag**. Hasta hoy era un rectángulo, que es IEC 60617 —
     otra norma—, y el plan daba por hecho que ya era zigzag. Tres picos, que
     es lo que dibuja la norma: del extremo de la pata sube, baja, sube, baja,
     sube y baja, y vuelve al eje. */
  resistor: `<path class="body" d="M-40 0H-24"/>
          <path class="body" d="M-24 0L-20 -9L-12 9L-4 -9L4 9L12 -9L20 9L24 0"/>
          <path class="body" d="M24 0H40"/>`,
  capacitor: `<path class="body" d="M-40 0H-8M8 0H40"/>
          <path class="body thick" d="M-8 -12V12"/>
          <path class="body thick" d="M8 -12V12"/>`,
  inductor: `<path class="body" d="M-40 0H-14"/>
          <path class="body" d="M-14 0A6 6 0 0 1 -2 0A6 6 0 0 1 10 0A6 6 0 0 1 22 0"/>
          <path class="body" d="M22 0H40"/>`,
  /* LED: el diodo con sus dos flechas de luz. Las flechas son la marca que
     lo distingue del diodo normal —si se caen, es un diodo—, así que van en
     la forma canónica y no en cada entorno. */
  led: `<path class="body" d="M-40 0H-10M10 0H40"/>
          <path class="body" d="M-10 -12V12L10 0Z" fill="#e6edf3"/>
          <path class="body thick" d="M10 -12V12"/>
          ${lightArrow(2, -15, 12, -25)}
          ${lightArrow(10, -13, 20, -23)}`,
  /* Interruptor: dos bornes y la palanca. Es el único de los ocho que
     **depende del estado** —abierto o cerrado—, así que su forma no se puede
     guardar como una cadena fija: se pide con `simbolo('switch', {cerrado})`.
     Lo que va en la tabla es la forma abierta, que es la que dibuja el
     editor mientras se coloca la pieza. */
  switch: interruptor(false),
};

/* Las dos formas del interruptor. La palanca abierta sale del borne izquierdo
   inclinada hacia arriba; la cerrada une los dos bornes. */
export function interruptor(cerrado) {
  return `<path class="body" d="M-40 0H-8M8 0H40"/>
          <circle cx="-8" cy="0" r="2.6" fill="#e6edf3" stroke="none"/>
          <circle cx="8" cy="0" r="2.6" fill="#e6edf3" stroke="none"/>
          ${cerrado ? '<path class="body" d="M-8 0H8"/>' : '<path class="body" d="M-8 -1L6 -14"/>'}`;
}

/* La forma de un tipo, o `null` si no es de los comunes. `estado` sólo lo
   miran los que dependen de él (hoy, el interruptor). */
export function simbolo(tipo, estado) {
  if (tipo === 'switch') return interruptor(!!(estado && estado.cerrado));
  return SIMBOLOS[tipo] || null;
}
