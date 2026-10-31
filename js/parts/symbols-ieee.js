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
};

/* La forma de un tipo, o `null` si no es de los comunes. */
export function simbolo(tipo) {
  return SIMBOLOS[tipo] || null;
}
