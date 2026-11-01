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

/* Los símbolos que comparte con el editor viven en un solo módulo
   (plan V2.03). Aquí se envuelven en `scale(0.75)`: el editor dibuja de −40 a
   40 y esta vista de −30 a 30, así que hay una forma y dos escalas. */
import { SIMBOLOS } from '../parts/symbols-ieee.js';

export const SYM = {
  resistor: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -22, y: -12, w: 44, h: 24 },
    body: () => `<g transform="scale(0.75)">${SIMBOLOS.resistor}</g>`
  },

  vsource: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -24, y: -14, w: 48, h: 28 },
    body: () => `<g transform="scale(0.75)">${SIMBOLOS.vsource}</g>`
  },

  /* La flecha apunta a la pata 0: es por donde la fuente echa la
     corriente al circuito (el solucionador la inyecta en ese nodo). */
  isource: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -22, y: -18, w: 44, h: 36 },
    body: () => `<g transform="scale(0.75)">${SIMBOLOS.isource}</g>`
  },

  diode: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -18, y: -13, w: 36, h: 26 },
    body: () => `<g transform="scale(0.75)">${SIMBOLOS.diode}</g>`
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
  },

  /* ---------- plan 03 §R3 ---------- */
  capacitor: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -18, y: -15, w: 36, h: 30 },
    body: () => `<g transform="scale(0.75)">${SIMBOLOS.capacitor}</g>`
  },

  inductor: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -24, y: -12, w: 48, h: 20 },
    body: () => `<g transform="scale(0.75)">${SIMBOLOS.inductor}</g>`
  },

  /* Generador: círculo con su forma de onda dentro; la pata 0 es el +. */
  fgen: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -22, y: -18, w: 44, h: 36 },
    body: (comp) => {
      const wave = comp.wave === 'square'
        ? 'M-9 4v-8h6v8h6v-8h6v8'
        : comp.wave === 'triangle'
          ? 'M-10 3 -5-5 0 3 5-5 10 3'
          : 'M-10 0c3-9 7-9 10 0s7 9 10 0';
      return `
      <path class="lead" d="M-30 0h15M15 0h15"/>
      <circle class="body" cx="0" cy="0" r="15"/>
      <path class="sym-mark thin" d="${wave}"/>
      <path class="sym-mark" d="M-24-10h6M-21-13v6"/>`;
    }
  },

  /* Polímetro: círculo con la magnitud que mide; punta roja (+) y negra. */
  meter: {
    pins: [[-30, 0], [30, 0]],
    box: { x: -22, y: -18, w: 44, h: 36 },
    body: (comp) => `
      <path class="lead" d="M-30 0h14M16 0h14"/>
      <circle class="body" cx="0" cy="0" r="16"/>
      <g transform="rotate(${-(comp.rot || 0)})"><text class="sym-letter" x="0" y="5.5" text-anchor="middle">${comp.mode === 'A' ? 'A' : comp.mode === 'Ω' ? 'Ω' : 'V'}</text></g>
      <circle cx="-25" cy="0" r="3.2" fill="#e5484d"/>
      <circle cx="25" cy="0" r="3.2" fill="#2b2b2b" stroke="#888" stroke-width=".8"/>`
  }
};

/* ---------- Entorno «Análisis de circuitos» ----------
   Fuentes de alterna (fasor) e impedancia genérica. La pata 0 es el
   «+» de la fuente de tensión y el destino de la flecha en la de
   corriente, como en las de continua. */
SYM.vac = {
  pins: [[-30, 0], [30, 0]],
  box: { x: -22, y: -18, w: 44, h: 36 },
  body: () => `
    <path class="lead" d="M-30 0h15M15 0h15"/>
    <circle class="body" cx="0" cy="0" r="15"/>
    <path class="sym-mark thin" d="M-9 0c3-8 6-8 9 0s6 8 9 0"/>
    <path class="sym-mark" d="M-26-10h6M-23-13v6"/>`
};
SYM.iac = {
  pins: [[-30, 0], [30, 0]],
  box: { x: -22, y: -18, w: 44, h: 36 },
  body: () => `
    <path class="lead" d="M-30 0h15M15 0h15"/>
    <circle class="body" cx="0" cy="0" r="15"/>
    <path class="sym-mark" d="M7 3h-14M-3.5-.5-7 3-3.5 6.5"/>
    <path class="sym-mark thin" d="M-6-6c2-4 4-4 6 0s4 4 6 0"/>`
};
SYM.impedance = {
  pins: [[-30, 0], [30, 0]],
  box: { x: -22, y: -12, w: 44, h: 24 },
  body: (comp) => `
    <path class="lead" d="M-30 0h10M20 0h10"/>
    <rect class="body" x="-20" y="-9" width="40" height="18" rx="2.5"/>
    <g transform="rotate(${-((comp && comp.rot) || 0)})"><text class="sym-letter" x="0" y="4.5" text-anchor="middle" style="font-size:12px">Z</text></g>`
};

/* ---------- V5.04: admitancia, controladas y operacional ----------
   La admitancia es una caja con «Y». Las cuatro controladas son un rombo
   —la forma IEEE de una fuente dependiente— con la salida a los lados y
   el mando arriba y abajo; la letra de dentro dice cuál es (E, G, H, F) y
   el mando lleva flecha cuando es una corriente (H y F). El operacional
   es el triángulo de siempre, con + y −. */
SYM.admittance = {
  pins: [[-30, 0], [30, 0]],
  box: { x: -22, y: -12, w: 44, h: 24 },
  body: (comp) => `
    <path class="lead" d="M-30 0h10M20 0h10"/>
    <rect class="body" x="-20" y="-9" width="40" height="18" rx="2.5"/>
    <g transform="rotate(${-((comp && comp.rot) || 0)})"><text class="sym-letter" x="0" y="4.5" text-anchor="middle" style="font-size:12px">Y</text></g>`
};

/* El rombo de una fuente dependiente. `letra` va dentro; `flecha` pinta
   la punta en la pata de mando (corriente) en vez de nada (tensión). */
function controlledBody(letra, flecha) {
  return `
    <path class="lead" d="M-44 0h16M16 0h28M-6-20v-18M-6 20v18"/>
    <path class="body" d="M-28 0-6-20 16 0-6 20Z"/>
    <text class="sym-letter" x="-6" y="5" text-anchor="middle" style="font-size:12px">${letra}</text>
    ${flecha ? '<path class="sym-mark" d="M-6-32v9M-9.5-26.5-6-23-2.5-26.5"/>' : ''}`;
}
SYM.vcvs = {
  pins: [[-44, 0], [44, 0], [-6, -38], [-6, 38]],
  box: { x: -32, y: -24, w: 52, h: 48 },
  body: () => controlledBody('E', false)
};
SYM.vccs = {
  pins: [[-44, 0], [44, 0], [-6, -38], [-6, 38]],
  box: { x: -32, y: -24, w: 52, h: 48 },
  body: () => controlledBody('G', false)
};
SYM.ccvs = {
  pins: [[-44, 0], [44, 0], [-6, -38], [-6, 38]],
  box: { x: -32, y: -24, w: 52, h: 48 },
  body: () => controlledBody('H', true)
};
SYM.cccs = {
  pins: [[-44, 0], [44, 0], [-6, -38], [-6, 38]],
  box: { x: -32, y: -24, w: 52, h: 48 },
  body: () => controlledBody('F', true)
};
SYM.opamp = {
  pins: [[-36, -14], [-36, 14], [36, 0]],
  box: { x: -26, y: -28, w: 54, h: 56 },
  body: () => `
    <path class="lead" d="M-36-14h12M-36 14h12M28 0h8"/>
    <path class="body" d="M-24-26 28 0-24 26Z"/>
    <text x="-16" y="-9.5" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">+</text>
    <text x="-16" y="20" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">−</text>`
};

/* Transformador ideal (V5.06): dos devanados y el núcleo. Los puntos van
   en la pata 0 de cada uno —arriba— salvo que el usuario los ponga al revés,
   que es lo que cambia el signo de la relación. */
SYM.transformer = {
  pins: [[-40, -22], [-40, 22], [40, -22], [40, 22]],
  box: { x: -22, y: -28, w: 44, h: 56 },
  body: (comp) => {
    const inv = comp && comp.dot === false;
    return `
    <path class="lead" d="M-40-22h26M-40 22h26M14-22h26M14 22h26"/>
    <path class="body" d="M-14-18q-9 6 0 12q-9 6 0 12"/>
    <path class="body" d="M14-18q9 6 0 12q9 6 0 12"/>
    <path class="sym-mark thin" d="M-3-22v44M3-22v44"/>
    <circle cx="-22" cy="-15" r="2.3" fill="currentColor"/>
    <circle cx="22" cy="${inv ? 15 : -15}" r="2.3" fill="currentColor"/>`;
  }
};

/* Fuente trifásica (V5.07): una caja con las tres fases y el neutro a la
   izquierda, en el orden A, B, C, N. */
SYM.trifasica = {
  pins: [[-46, -24], [-46, -8], [-46, 8], [-46, 24]],
  box: { x: -32, y: -30, w: 64, h: 60 },
  body: () => `
    <path class="lead" d="M-46-24h16M-46-8h16M-46 8h16M-46 24h16"/>
    <rect class="body" x="-32" y="-30" width="64" height="60" rx="3"/>
    <text x="2" y="5" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">3~</text>
    <text x="-25" y="-20" font-size="8" fill="currentColor">A</text>
    <text x="-25" y="-4" font-size="8" fill="currentColor">B</text>
    <text x="-25" y="12" font-size="8" fill="currentColor">C</text>
    <text x="-25" y="28" font-size="8" fill="currentColor">N</text>`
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

/* El 555 (plan 06 · N-17). Caja de integrado con las ocho patas en el
   orden del DIP: 1–4 por la izquierda de arriba abajo (GND, TRIG, OUT,
   RESET) y 5–8 por la derecha de abajo arriba (CTRL, THRESH, DISCH, VCC).
   Todavía no simula: está aquí para poder montarlo y, cuando el modelo
   entre en el transitorio, no tener que tocar el dibujo. */
SYM.ne555 = {
  pins: [[-38, -30], [-38, -10], [-38, 10], [-38, 30], [38, 30], [38, 10], [38, -10], [38, -30]],
  box: { x: -28, y: -42, w: 56, h: 84 },
  body: () => `
    <path class="lead" d="M-38-30h10M-38-10h10M-38 10h10M-38 30h10M28-30h10M28-10h10M28 10h10M28 30h10"/>
    <rect class="body" x="-28" y="-42" width="56" height="84" rx="3"/>
    <path class="sym-mark" d="M-20-34a4 4 0 1 0 8 0"/>
    <text x="0" y="4" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">555</text>`
};

export function symbolMarkup(comp) {
  const def = SYM[comp.type];
  if (!def) return '';
  return def.body(comp);
}
