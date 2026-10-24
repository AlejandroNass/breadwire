export const svg = document.getElementById('svg');

export const canvasWrap = document.getElementById('canvasWrap');

export const canvasInner = document.getElementById('canvasInner');

/* La barra de estado es la única línea de información: `$statusText` lleva
   la ayuda y, mientras hay algo aislado, su explicación. */
export const $statusText = document.getElementById('statusText');
export const $summary = document.getElementById('summary');

export const $multiBatNotice = document.getElementById('multiBatNotice');

export const $multiBatNoticeBody = document.getElementById('multiBatNoticeBody');

export const $toast = document.getElementById('toast');

/* ============================================================
   Capas cuerpo/patas dentro de cada componente
   ------------------------------------------------------------
   Reestructura cada `[data-comp]` en dos capas:

     <g data-comp>
       <g class="c-body">…cuerpo, etiquetas y marcas…</g>
       <path class="pin-lead"/> …las patas, donde estaban…

   Es solo un movimiento de nodos: no cambia ni un píxel del dibujo.
   Sirve para que el «pop» de selección pueda mover SOLO el cuerpo; si
   se moviera el grupo entero, el extremo de cada pata se saldría del
   hueco y el componente parecería desclavarse de la placa.

   Vive aquí, y no en `rendering.js`, porque la usan los dos sitios que
   pintan componentes: `rendering.js` (los componentes del montaje) y
   `external-components.js` (fuentes, pilas y el Arduino). Importarla
   desde `rendering.js` habría creado un ciclo: `rendering.js` ya
   importa `external-components.js`.

   Es idempotente: si el grupo ya tiene su `.c-body`, no hace nada. */
const LEAD_CLASSES = new Set(['pin-lead', 'wire-lead', 'diode-lead']);
export function splitBodyLayers(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  const NS = 'http://www.w3.org/2000/svg';
  root.querySelectorAll('[data-comp]').forEach(g => {
    if (g.querySelector(':scope > .c-body')) return;
    const body = document.createElementNS(NS, 'g');
    body.setAttribute('class', 'c-body');
    Array.from(g.children).forEach(ch => {
      const cls = ch.getAttribute && ch.getAttribute('class');
      if (cls && LEAD_CLASSES.has(cls)) return;   /* la pata se queda fuera */
      body.appendChild(ch);                        /* appendChild mueve el nodo */
    });
    if (body.children.length) g.insertBefore(body, g.firstChild);
  });
}
