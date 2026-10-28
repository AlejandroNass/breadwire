/* ============================================================
   Simulador · vista 2D del montaje
   ------------------------------------------------------------
   La misma colocación que calcula `layout.js`, dibujada como una
   placa con las piezas puestas: resistencias con sus bandas de color
   reales, LED que se encienden con la corriente que los atraviesa,
   cables por red y el valor/medida de cada pieza al lado.

   No es el traductor de protoboard (ese vive en js/protoboard y no se
   toca): es la vista física del simulador, para ver dónde queda cada
   cosa y qué tensión hay en cada rama.
   ============================================================ */

import { LED_COLORS } from './model.js';
import { compValue, compMeasure, resistorBands, fmtV, meterText } from './format.js';
import { netColor } from './schematic.js';
import { wireCurrents, flowDuration } from './flow.js';

const BOARD_BG = '#0d4a38';
const BOARD_BG2 = '#0a3b2d';
const BOARD_HOLE = '#0b4232';
const BOARD_EDGE = '#17795c';
const INK = '#e9f4ee';
const INK_DIM = '#9dbfb1';

function pointsToPath(pts) {
  return pts.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ');
}

/* Cuerpo de cada pieza, en coordenadas locales (centro en 0,0). */
function body2d(comp, lead, reading) {
  const L = lead;
  const out = [];

  switch (comp.type) {
    case 'resistor': {
      const bands = resistorBands(comp.value);
      out.push(`<path class="ld" d="M${-L} 0h${L - 39}M39 0h${L - 39}"/>`);
      out.push('<rect x="-39" y="-13" width="78" height="26" rx="4" fill="#d9c9a3" stroke="#8a7a58" stroke-width="1.4"/>');
      /* Bandas: dos dígitos, multiplicador y tolerancia. */
      out.push(`<rect x="-26" y="-13" width="7" height="26" fill="${bands[0]}"/>`);
      out.push(`<rect x="-15" y="-13" width="7" height="26" fill="${bands[1]}"/>`);
      out.push(`<rect x="-4" y="-13" width="7" height="26" fill="${bands[2]}"/>`);
      out.push(`<rect x="20" y="-13" width="5" height="26" fill="${bands[3]}"/>`);
      break;
    }
    case 'vsource': {
      out.push(`<path class="ld" d="M${-L} 0h${L - 24}M24 0h${L - 24}"/>`);
      out.push('<rect x="-24" y="-32" width="48" height="64" rx="6" fill="#1f2937" stroke="#4b5563" stroke-width="1.6"/>');
      out.push('<rect x="-24" y="-32" width="48" height="12" rx="6" fill="#374151"/>');
      out.push('<circle cx="-12" cy="-26" r="3.4" fill="#cbd5e1"/>');
      out.push(`<text class="t2d-v" x="0" y="6">${fmtV(comp.value)}</text>`);
      out.push('<text class="t2d-plus" x="-6" y="-38">+</text>');
      break;
    }
    case 'isource': {
      out.push(`<path class="ld" d="M${-L} 0h${L - 28}M28 0h${L - 28}"/>`);
      out.push('<circle cx="0" cy="0" r="28" fill="#1f2937" stroke="#4b5563" stroke-width="1.6"/>');
      /* La flecha apunta a la pata 0, por donde sale la corriente. */
      out.push('<path d="M10 0h-20M-6-6-14 0-6 6" fill="none" stroke="#93c5fd" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');
      break;
    }
    case 'diode': {
      out.push(`<path class="ld" d="M${-L} 0h${L - 26}M26 0h${L - 26}"/>`);
      out.push('<rect x="-26" y="-11" width="52" height="22" rx="11" fill="#111827" stroke="#4b5563" stroke-width="1.4"/>');
      out.push('<rect x="12" y="-11" width="7" height="22" fill="#e5e7eb"/>');
      break;
    }
    case 'led': {
      const c = LED_COLORS[comp.color] || LED_COLORS.red;
      out.push(`<path class="ld" d="M${-L} 0h${L - 26}M26 0h${L - 26}"/>`);
      out.push('<rect x="-26" y="-9" width="52" height="18" rx="4" fill="#111827" stroke="#4b5563" stroke-width="1.4"/>');
      out.push(`<path d="M-26 0h52" stroke="${c.rgb}" stroke-width="3" opacity=".55"/>`);
      out.push(`<circle cx="0" cy="0" r="17" fill="${c.rgb}" opacity=".9" stroke="rgba(0,0,0,.35)" stroke-width="1.2"/>`);
      out.push('<circle cx="-5" cy="-5" r="4" fill="#fff" opacity=".55"/>');
      break;
    }
    case 'switch': {
      out.push(`<path class="ld" d="M${-L} 0h${L - 30}M30 0h${L - 30}"/>`);
      out.push('<rect x="-30" y="-8" width="60" height="16" rx="4" fill="#1f2937" stroke="#4b5563" stroke-width="1.4"/>');
      out.push('<circle cx="-20" cy="0" r="3.5" fill="#cbd5e1"/><circle cx="20" cy="0" r="3.5" fill="#cbd5e1"/>');
      out.push(comp.closed
        ? '<rect x="-20" y="-3" width="40" height="6" rx="3" fill="#cbd5e1"/>'
        : '<path d="M-18 0 16-16" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round"/>');
      break;
    }
    case 'ground': {
      out.push('<path class="ld" d="M0-30v20"/>');
      out.push('<path d="M-18-10h36" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/>');
      out.push('<path d="M-11-2h22" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/>');
      out.push('<path d="M-5 6h10" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/>');
      break;
    }
    case 'capacitor': {
      /* Electrolítico tumbado: lata azul con la franja del − y su valor. */
      out.push(`<path class="ld" d="M${-L} 0h${L - 30}M30 0h${L - 30}"/>`);
      out.push('<rect x="-30" y="-15" width="60" height="30" rx="7" fill="#1e3a8a" stroke="#0f1f4d" stroke-width="1.4"/>');
      out.push('<rect x="16" y="-15" width="9" height="30" fill="#c7d2fe" opacity=".85"/>');
      out.push('<path d="M18.5-6h4M18.5 0h4M18.5 6h4" stroke="#1e3a8a" stroke-width="1.6"/>');
      out.push('<rect x="-30" y="-15" width="6" height="30" rx="3" fill="#94a3b8"/>');
      break;
    }
    case 'inductor': {
      /* Bobina de núcleo de ferrita con las espiras de cobre. */
      out.push(`<path class="ld" d="M${-L} 0h${L - 30}M30 0h${L - 30}"/>`);
      out.push('<rect x="-30" y="-13" width="60" height="26" rx="5" fill="#3f3f46" stroke="#18181b" stroke-width="1.4"/>');
      for (let k = -22; k <= 22; k += 5.5) out.push(`<rect x="${k - 1.6}" y="-14" width="3.2" height="28" rx="1.4" fill="#c2773a"/>`);
      break;
    }
    case 'fgen': {
      /* Generador de banco: caja con pantalla, la forma de onda y su frecuencia. */
      const wave = comp.wave === 'square' ? 'M-20 6v-12h10v12h10v-12h10v12h10'
        : comp.wave === 'triangle' ? 'M-20 6 -10-6 0 6 10-6 20 6'
          : 'M-20 0c5-14 10-14 15 0s10 14 15 0 10-14 15 0';
      out.push(`<path class="ld" d="M${-L} 0h${L - 34}M34 0h${L - 34}"/>`);
      out.push('<rect x="-34" y="-30" width="68" height="60" rx="7" fill="#1f2937" stroke="#4b5563" stroke-width="1.6"/>');
      out.push('<rect x="-26" y="-22" width="52" height="28" rx="3" fill="#0b1a14" stroke="#14532d" stroke-width="1"/>');
      out.push(`<path d="${wave}" fill="none" stroke="#4ade80" stroke-width="2" stroke-linejoin="round" transform="translate(0 -8) scale(.95)"/>`);
      out.push('<circle cx="-18" cy="18" r="4.5" fill="#d1d5db"/><circle cx="18" cy="18" r="4.5" fill="#d1d5db"/>');
      out.push('<circle cx="-18" cy="18" r="2" fill="#e5484d"/><circle cx="18" cy="18" r="2" fill="#111"/>');
      break;
    }
    case 'ne555': {
      /* Integrado DIP de ocho patas. El cuerpo se dibuja con las medidas
         del símbolo escaladas a las del tablero (`layout` coloca las ocho
         patas, no dos), así que los cables caen donde toca. */
      const px = L * 38 / 30, bx = 46, by = 56;
      out.push(`<path class="ld" d="${[-54, -18, 18, 54].map(y => `M${-px} ${y}h${px - bx}M${px} ${y}h${bx - px}`).join('')}"/>`);
      out.push(`<rect x="${-bx}" y="${-by}" width="${bx * 2}" height="${by * 2}" rx="6" fill="#111827" stroke="#4b5563" stroke-width="1.6"/>`);
      out.push(`<path d="M-13 ${-by}a13 13 0 0 0 26 0" fill="none" stroke="#6b7280" stroke-width="2.4"/>`);
      out.push('<text x="0" y="7" text-anchor="middle" fill="#e5e7eb" style="font:700 22px var(--mono)">555</text>');
      break;
    }
    case 'meter': {
      /* Polímetro de bolsillo: cuerpo amarillo, pantalla con la lectura,
         selector y las dos puntas (roja = +). */
      out.push(`<path d="M${-L} 0h${L - 30}" stroke="#e5484d" stroke-width="3" fill="none"/>`);
      out.push(`<path d="M30 0h${L - 30}" stroke="#222" stroke-width="3" fill="none"/>`);
      out.push('<rect x="-30" y="-40" width="60" height="80" rx="9" fill="#f5c518" stroke="#a58300" stroke-width="1.6"/>');
      out.push('<rect x="-24" y="-34" width="48" height="68" rx="6" fill="#262626"/>');
      out.push('<rect x="-19" y="-29" width="38" height="18" rx="2" fill="#b7c9a8"/>');
      out.push(`<text x="0" y="-16" text-anchor="middle" fill="#1c2717" style="font:700 10px var(--mono)">${reading || '—'}</text>`);
      out.push('<circle cx="0" cy="10" r="10" fill="#3f3f46" stroke="#71717a" stroke-width="1.2"/>');
      out.push(`<path d="M0 10l${comp.mode === 'A' ? '7-7' : comp.mode === 'Ω' ? '-7-7' : '0-9'}" stroke="#f5c518" stroke-width="2.4" stroke-linecap="round"/>`);
      break;
    }
    default:
      break;
  }
  return out.join('');
}

export function createView2d(svgEl) {
  function render(lay, state) {
    if (!lay || !lay.items.length) {
      svgEl.innerHTML = '<text class="empty2d" x="50%" y="50%" text-anchor="middle">Añade componentes en el esquemático</text>';
      return;
    }

    const pad = 40;
    svgEl.setAttribute('viewBox', `${-pad} ${-pad} ${lay.W + pad * 2} ${lay.H + pad * 2}`);
    svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const res = state.result && state.result.ok ? state.result : null;

    /* Agujeros de la placa: una rejilla suave que da escala física. */
    let holes = '';
    for (let x = 26; x < lay.W; x += 26) {
      for (let y = 26; y < lay.H; y += 26) {
        holes += `<circle cx="${x}" cy="${y}" r="2.4" fill="${BOARD_HOLE}"/>`;
      }
    }

    let wires = '';
    /* La corriente moviéndose por los cables (plan 08 · C-10), igual que
       en el esquemático: el mismo reparto por cable (flow.js) y el mismo
       botón «Corriente». */
    const flows = state.showFlow !== false && res ? wireCurrents(state.circuit, res) : null;
    let flowOut = '';
    lay.routes.forEach((r, i) => {
      let color = '#8fb8a8';
      if (res && res.nets) {
        const node = res.nets.of.get(r.wire.a.comp + ':' + r.wire.a.pin);
        if (node != null) color = netColor(node);
      }
      wires += `<path d="${pointsToPath(r.points)}" fill="none" stroke="${color}"
        stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>`;
      const amps = flows ? flows.get(r.wire.id) : undefined;
      const dur = amps != null ? flowDuration(amps) : 0;
      if (dur) {
        const pts = amps >= 0 ? r.points : r.points.slice().reverse();
        flowOut += `<path class="wire-flow" d="${pointsToPath(pts)}" style="--flow-dur:${dur}s"/>`;
      }
    });
    wires += flowOut;

    let bodies = '';
    let smokes = '';
    for (const it of lay.items) {
      const c = it.comp;
      const el = res ? res.el.get(c.id) : null;
      const led = res && res.leds ? res.leds.get(c.id) : null;
      const glow = led ? Math.min(1, led.glow) : 0;

      const isGnd = c.type === 'ground';
      /* El 555 es más alto que las demás piezas: sus etiquetas van por
         fuera del cuerpo, no encima. */
      const is555 = c.type === 'ne555';
      const refY = isGnd ? 32 : is555 ? -66 : (c.type === 'vsource' || c.type === 'fgen' ? -40 : c.type === 'meter' ? -48 : -26);
      const valY = is555 ? 72 : 34;
      /* En la pila el valor ya va escrito en el cuerpo: no se repite. */
      const showVal = !isGnd && c.type !== 'vsource' && c.type !== 'meter';
      const meas = !isGnd && c.type !== 'meter' && !is555 && res && el && !el.ideal && !el.floating ? compMeasure(el, c) : '';

      /* Plan 09 · IF-08: la pieza que se pasa de su hoja de datos se marca
         aquí igual que en el esquemático —rojo y humo si es el máximo
         absoluto, ámbar si sólo pasa de lo recomendado—, con el mismo mapa
         (`state.over`) que calcula `js/sim/limits.js`. */
      const over = state && state.over ? state.over.get(c.id) : null;
      bodies += `<g class="item2d${over ? ' over-' + over : ''}" transform="translate(${it.x} ${it.y})">
        ${glow > 0.03 ? `<circle cx="0" cy="0" r="${26 + 26 * glow}" fill="${(LED_COLORS[c.color] || LED_COLORS.red).rgb}" opacity="${Math.min(0.7, 0.1 + glow * 0.55)}" filter="url(#v2dGlow)"/>` : ''}
        ${body2d(c, lay.lead, c.type === 'meter' && el ? meterText(el) : '')}
        ${over ? `<circle class="over-ring2d" cx="0" cy="0" r="30"/>` : ''}
        <text class="t2d-ref" x="0" y="${refY}">${c.ref}</text>
        ${showVal ? `<text class="t2d-val" x="0" y="${valY}">${compValue(c)}</text>` : ''}
        ${meas ? `<text class="t2d-meas" x="0" y="46">${meas}</text>` : ''}
      </g>`;
      if (over === 'error') {
        smokes += `<g class="sim-smoke" aria-hidden="true" transform="translate(${it.x} ${it.y})">
          <circle class="puff p1" cx="0" cy="-22" r="2.6"/>
          <circle class="puff p2" cx="0" cy="-22" r="2.1"/>
          <circle class="puff p3" cx="0" cy="-22" r="2.9"/>
        </g>`;
      }
    }

    svgEl.innerHTML = `
      <defs>
        <filter id="v2dGlow" x="-120%" y="-120%" width="340%" height="340%">
          <feGaussianBlur stdDeviation="9"/>
        </filter>
        <linearGradient id="v2dBoard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${BOARD_BG}"/>
          <stop offset="1" stop-color="${BOARD_BG2}"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${lay.W}" height="${lay.H}" rx="22" fill="url(#v2dBoard)" stroke="${BOARD_EDGE}" stroke-width="3"/>
      ${holes}
      <circle cx="18" cy="18" r="6" fill="#082c22" stroke="${BOARD_EDGE}" stroke-width="2"/>
      <circle cx="${lay.W - 18}" cy="18" r="6" fill="#082c22" stroke="${BOARD_EDGE}" stroke-width="2"/>
      <circle cx="18" cy="${lay.H - 18}" r="6" fill="#082c22" stroke="${BOARD_EDGE}" stroke-width="2"/>
      <circle cx="${lay.W - 18}" cy="${lay.H - 18}" r="6" fill="#082c22" stroke="${BOARD_EDGE}" stroke-width="2"/>
      <g class="wires2d">${wires}</g>
      <g class="bodies2d">${bodies}</g>
      <g class="smoke2d">${smokes}</g>`;
  }

  return { render };
}
