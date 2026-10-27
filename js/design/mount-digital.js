/* ============================================================
   El panel «Diseño» en el entorno digital (digital.html)
   ============================================================
   Lee el montaje vivo con `window.__bwlab()` (lo expone app.js, de
   sólo lectura) y le pasa al ERC las funciones del motor de verdad.
   Pulsar una referencia la enciende en la placa 2D con el mismo
   resaltado que usa la página al pasar el ratón (clase `d2-focus`).
   ============================================================ */

import { initDesignPanel } from './panel.js';
import { buildNets, settle, chipDef } from '../digital/lab/engine.js';
import { chipMeta } from '../digital/chip-symbols.js';
import { libPins } from '../digital/lib.js';
import { netLoad } from '../digital/lab/analysis.js';
import { T } from './i18n.js';

/* `settle` escribe en el montaje (valores, `lastPins`, `netOf`): se
   trabaja sobre una copia para no tocar el estado de la página. */
function snapshot(lab) {
  if (!lab) return null;
  return {
    comps: lab.comps.map(c => ({ ...c, state: c.state ? JSON.parse(JSON.stringify(c.state)) : c.state })),
    wires: lab.wires.map(w => ({ ...w, a: { ...w.a }, b: { ...w.b } })),
    buses: lab.buses || [],
    counters: { ...(lab.counters || {}) },
    seq: lab.seq || 0,
    tick: lab.tick || 0,
    tickHz: lab.tickHz || 1,
    lastPins: new Map(lab.lastPins || []),
    errors: []
  };
}

function flash(refs) {
  const svg = document.getElementById('svgBoard2d');
  if (!svg) return;
  for (const g of svg.querySelectorAll('.dz-focus')) g.classList.remove('dz-focus');
  for (const r of refs) {
    const g = svg.querySelector(`[data-comp="${CSS.escape(r)}"]`) || svg.querySelector(`[data-chip="${CSS.escape(r)}"]`);
    if (g) {
      g.classList.add('dz-focus');
      setTimeout(() => g.classList.remove('dz-focus'), 2400);
    }
  }
}

export function mountDigitalPanel() {
  const host = document.querySelector('.dig-stage');
  if (!host) return null;
  return initDesignPanel({
    kind: 'digital',
    host,
    corner: 'top',
    source: () => ({ lab: snapshot(typeof window.__bwlab === 'function' ? window.__bwlab() : null) }),
    helpers: { buildNets, settle, chipMeta, chipDef, libPins, netLoad },
    focus: refs => {
      const tab = document.getElementById('tab2d');
      if (tab && document.getElementById('digBody').dataset.view !== '2d') tab.click();
      setTimeout(() => flash(refs), 120);
    },
    title: () => T('Montaje digital')
  });
}

mountDigitalPanel();

/* El asistente del plan 04 (engranaje → «Asistente», o Ctrl+K). */
import('../bot/mount.js').catch(e => console.warn('[breadwire] asistente:', e && e.message));

/* Reto abierto desde la portada (`digital.html#reto=<id>`). */
import('../challenge-bar.js')
  .then(m => m.mountChallengeBar())
  .catch(e => console.warn('[breadwire] reto:', e && e.message));
