/* ============================================================
   Simulador · símbolos del esquemático
   ------------------------------------------------------------
   Geometría de cada símbolo en coordenadas locales (centro en 0,0).
   El llamador lo envuelve en <g transform="translate(x,y) rotate(r)">,
   así que girar un componente es girar el grupo: los pines se calculan
   con la misma rotación.

   Se dibujan con las clases .lead / .body / .sym-ink, que visten el
   tema (css/sim.css), para que el esquema cambie de color con la app.
   ============================================================ */

import { LED_COLORS } from './model.js';

/* Radio de enganche de un pin, en unidades del dibujo. */
export const PIN_R = 7;

export const SYM = {
  resistor: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -22, y: -12, w: 44, h: 24 },
    body: () => `
      <path class="lead" d="M-30 0h10M20 0h10"/>
      <rect class="body" x="-20" y="-9" width="40" height="18" rx="2.5"/>`
  },

  vsource: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -24, y: -14, w: 48, h: 28 },
    body: () => `
      <path class="lead" d="M-30 0h24M6 0h24"/>
      <path class="body-line" d="M-6-13v26"/>
      <path class="body-line thin" d="M6-6.5v13"/>
      <path class="sym-mark" d="M-14-13h6M-11-16v6"/>`
  },

  isource: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -22, y: -18, w: 44, h: 36 },
    body: () => `
      <path class="lead" d="M-30 0h15M15 0h15"/>
      <circle class="body" cx="0" cy="0" r="15"/>
      <path class="sym-mark" d="M-6 0h12M3-3.5 6.5 0 3 3.5"/>`
  },

  diode: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -18, y: -13, w: 36, h: 26 },
    body: () => `
      <path class="lead" d="M-30 0h22M10 0h20"/>
      <path class="body-fill" d="M-8-11 10 0-8 11z"/>
      <path class="body-line" d="M10-11v22"/>`
  },

  led: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -18, y: -16, w: 40, h: 32 },
    body: (comp) => {
      const c = LED_COLORS[comp.color] || LED_COLORS.red;
      return `
      <circle class="led-glow" cx="0" cy="0" r="24" fill="${c.rgb}" opacity="0"/>
      <path class="lead" d="M-30 0h22M10 0h20"/>
      <path class="body-fill" d="M-8-11 10 0-8 11z"/>
      <path class="body-line" d="M10-11v22"/>
      <path class="sym-mark thin" d="M2-14 8-20M-3-12 3-18M8-20h-4M8-20v4"/>`;
    }
  },

  switch: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -22, y: -16, w: 44, h: 26 },
    body: (comp) => `
      <path class="lead" d="M-30 0h12M18 0h12"/>
      <circle class="pin-dot" cx="-18" cy="0" r="3"/>
      <circle class="pin-dot" cx="18" cy="0" r="3"/>
      ${comp.closed
        ? '<path class="body-line" d="M-15 0h30"/>'
        : '<path class="body-line" d="M-15 0 14-13"/>'}`
  },

  ground: {
    pins: [[0, -22]],
    box: { x: -16, y: -22, w: 32, h: 36 },
    body: () => `
      <path class="lead" d="M0-22v22"/>
      <path class="body-line" d="M-14 0h28"/>
      <path class="body-line" d="M-9 5h18"/>
      <path class="body-line" d="M-4 10h8"/>`
  }
};

export function pinsOfType(type) {
  return SYM[type] ? SYM[type].pins : [];
}

/* Posición de un pin en coordenadas del lienzo (aplica la rotación). */
export function pinWorld(comp, i) {
  const p = SYM[comp.type].pins[i];
  if (!p) return { x: comp.x, y: comp.y };
  const a = (comp.rot || 0) * Math.PI / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  return {
    x: comp.x + p[0] * cos - p[1] * sin,
    y: comp.y + p[0] * sin + p[1] * cos
  };
}

/* Caja del símbolo en coordenadas del lienzo (para selección y para
   encuadrar). Con rotación de 90° los ejes se intercambian. */
export function compBox(comp) {
  const b = SYM[comp.type].box;
  const swap = ((comp.rot || 0) % 180) !== 0;
  const w = swap ? b.h : b.w;
  const h = swap ? b.w : b.h;
  return { x: comp.x - w / 2, y: comp.y - h / 2, w, h };
}

export function symbolMarkup(comp) {
  const def = SYM[comp.type];
  if (!def) return '';
  return def.body(comp);
}
