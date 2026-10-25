/* ============================================================
   El panel «Diseño» en el editor de esquemas (index.html)
   ============================================================
   Pegamento entre el editor y `panel.js`: de dónde sale el netlist,
   cómo se escriben los valores (con las tablas del traductor, que ya
   están cargadas en esta página) y qué hace «ir a la pieza».
   ============================================================ */

import { initDesignPanel } from './panel.js';
import { DEFS } from '../editor/components.js';
import { G, LS_NET } from '../editor/config.js';
import { state } from '../editor/state.js';
import { refresh } from '../editor/actions.js';
import { zoomToViewRect } from '../editor/viewport.js';
import { worldPin } from '../editor/wiring.js';
import { t } from '../i18n.js';
import { T } from './i18n.js';

function readJson(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; }
}

/* Selecciona las piezas y, si hace falta, mueve la vista hasta ellas
   sin acercar más de la cuenta (una resistencia sola llenaría la
   pantalla). */
function focus(refs, view = {}) {
  const want = new Set(refs);
  const comps = state.comps.filter(c => want.has(c.ref));
  if (!comps.length) return;
  state.multiSel.clear();
  comps.forEach(c => state.multiSel.add(c.id));
  state.sel = comps.length === 1 ? { type: 'comp', id: comps[0].id } : null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of comps) {
    const pts = (DEFS[c.type].pins.length ? DEFS[c.type].pins : [{ x: 0, y: 0 }]).map(p => worldPin(c, p));
    for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  }
  const cx = (x0 + x1) / 2 * G, cy = (y0 + y1) / 2 * G;
  const w = Math.max((x1 - x0 + 8) * G, 480), h = Math.max((y1 - y0 + 8) * G, 320);
  /* Con el panel abierto, la parte que se ve es la de su izquierda: el
     recuadro se alarga hacia la derecha lo que tapa el panel, y así la
     pieza queda centrada en el hueco visible. */
  const f = Math.min(0.6, Math.max(0, Number(view.coverRight) || 0));
  const wAll = w / (1 - f);
  zoomToViewRect(cx - w / 2, cy - h / 2, cx - w / 2 + wAll, cy + h / 2);
  refresh();
}

export function mountEditorPanel() {
  const host = document.getElementById('canvasWrap');
  if (!host) return null;
  const RES = () => window.WIREBOARD_RES;
  const LED = () => window.WIREBOARD_LED_COLORS;
  return initDesignPanel({
    kind: 'analog',
    host,
    source: () => ({ netlist: readJson(LS_NET) }),
    name: type => T((DEFS[type] && DEFS[type].name) || type),
    values: {
      resValue: b => {
        const R = RES();
        if (!R) return '';
        const ohms = R.valueOf(b);
        if (ohms == null) return '';
        const pct = R.tolerancePct ? R.tolerancePct(b) : null;
        return R.format(ohms) + (pct != null ? ' ±' + pct + '%' : '');
      },
      resOhms: b => { const R = RES(); return R ? R.valueOf(b) : null; },
      ledName: k => { const L = LED(); const c = L && L.colorOf(k); return c ? t(c.name) : ''; },
      board: () => {
        const b = readJson('wireboard.boardConfig.v1');
        if (!b) return { cols: 63, modules: 1 };
        return { cols: b.cols || 63, modules: Math.max(1, (b.layoutRows || 1) * (b.layoutCols || 1)) };
      }
    },
    focus,
    title: () => {
      const cur = readJson('wireboard.cloud.current.v1');
      return cur && cur.title ? cur.title : '';
    }
  });
}

mountEditorPanel();

/* El asistente del plan 04 (engranaje → «Asistente», o Ctrl+K). */
import('../bot/mount.js').catch(e => console.warn('[breadwire] asistente:', e && e.message));
