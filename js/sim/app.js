/* ============================================================
   Simulador de circuitos (beta) · aplicación
   ------------------------------------------------------------
   Une las piezas: estado, paleta, editor de esquemático, panel de
   medidas y las tres vistas (esquemático, 2D y 3D).

   Todo lo que se ve aquí es NUEVO: no comparte estado con el
   traductor de esquemático (js/editor) ni toca su código. Lo único
   que reutiliza es el tema (css/theme.css), el idioma (js/i18n.js) y
   el logotipo.
   ============================================================ */

import { newCircuit, addComp, removeComp, DEVICES, LED_COLORS } from './model.js';
import { save as saveCircuit, load as loadCircuit } from './store.js';
import { simulate as solve, errorText } from './solver.js';
import { createSchematic, netColor } from './schematic.js';
import { createView2d } from './view2d.js';
import { layout } from './layout.js';
import { EXAMPLES } from './examples.js';
import { fmtV, fmtI, fmtP } from './format.js';
import { symbolMarkup, SYM } from './symbols.js';
import { t } from '../i18n.js';

const $ = sel => document.querySelector(sel);

/* ------------------------------------------------------------
   Paleta
   ------------------------------------------------------------ */
const PALETTE = [
  {
    group: 'Fuentes', items: [
      { type: 'vsource', label: 'Pila / fuente', hint: 'Tensión continua' },
      { type: 'isource', label: 'Fuente de corriente', hint: 'Corriente fija' }
    ]
  },
  {
    group: 'Pasivos', items: [
      { type: 'resistor', label: 'Resistencia', hint: 'Ley de Ohm' }
    ]
  },
  {
    group: 'Semiconductores', items: [
      { type: 'diode', label: 'Diodo', hint: '0,7 V en directa' },
      { type: 'led', label: 'LED', hint: 'Se enciende con la corriente' }
    ]
  },
  {
    group: 'Conexión', items: [
      { type: 'switch', label: 'Interruptor', hint: 'Doble clic para abrir/cerrar' },
      { type: 'ground', label: 'Tierra', hint: 'Nodo de referencia (0 V)' }
    ]
  }
];

/* ------------------------------------------------------------
   Estado
   ------------------------------------------------------------ */
const S = {
  /* Se arranca con lo que hubiera guardado: recargar ya no borra el
     trabajo. Si lo guardado no tiene forma de circuito (versión vieja,
     escritura a medias), `loadCircuit()` devuelve null y se abre el
     ejemplo de siempre. */
  circuit: loadCircuit() || EXAMPLES[0].build(),
  result: null,
  sel: null,
  armed: null,
  mode: 'select',
  wireFrom: null,
  showMeasures: true,
  view: 'sch',
  add(type, x, y) {
    const c = addComp(S.circuit, type, x, y);
    return c;
  }
};

let sch = null;
let view2d = null;
let view3d = null;
let view3dLoading = null;

/* ------------------------------------------------------------
   Render (una vez por cuadro)
   ------------------------------------------------------------ */
let pendingRender = false;
function render() {
  if (pendingRender) return;
  pendingRender = true;
  requestAnimationFrame(() => {
    pendingRender = false;
    doRender();
  });
}

/* ---------- guardado ----------
   Todo cambio de estado acaba pidiendo un repintado, así que el guardado
   se cuelga de ahí y no de cada acción: mover, girar, tender un cable,
   borrar y cambiar un valor pasan todos por el mismo sitio. Se espera un
   poco (arrastrar una pieza pide un repintado por cuadro) y se vuelca al
   cerrar la pestaña, que si no se perdería lo de los últimos 400 ms. */
let guardarTimer = 0;
function persist() {
  clearTimeout(guardarTimer);
  guardarTimer = setTimeout(() => { saveCircuit(S.circuit); }, 400);
}
function persistNow() {
  clearTimeout(guardarTimer);
  saveCircuit(S.circuit);
}

function doRender() {
  if (S.view === 'sch') {
    sch.render();
  } else if (S.view === '2d') {
    view2d.render(layout(S.circuit), S);
    } else if (S.view === '3d' && view3d) {
      view3d.render(layout(S.circuit), S);
    }
  /* El panel se rehace aquí y no sólo al seleccionar: cualquier cambio
     (mover, girar, tender un cable) puede cambiar la pieza activa. */
  renderPanel();
  persist();
}

/* ------------------------------------------------------------
   Simulación
   ------------------------------------------------------------ */
function simulate() {
  try {
    S.result = solve(S.circuit);
  } catch (err) {
    console.error(err);
    S.result = { ok: false, error: 'crash', warnings: [], el: new Map(), leds: new Map() };
  }
  updateStatus();
  render();
  renderPanel();
}

function updateStatus() {
  const el = $('#status');
  if (!el) return;
  const r = S.result;
  el.classList.remove('ok', 'err', 'warn');

  if (!r) { el.textContent = ''; return; }
  if (!r.ok) {
    el.classList.add('err');
    el.textContent = t(errorText(r.error));
    return;
  }
  el.classList.add('ok');
  const k = r.liveCount != null ? r.liveCount : r.nets.count;
  let txt = r.iterations === 1
    ? t('Resuelto en 1 iteración · {k} nodos', { k })
    : t('Resuelto en {n} iteraciones · {k} nodos', { n: r.iterations, k });
  if (r.warnings.includes('autoGround')) {
    el.classList.add('warn');
    txt += ' · ' + t('sin tierra: se tomó el nodo con más conexiones');
  }
  if (r.floating) {
    el.classList.add('warn');
    txt += ' · ' + t('{n} sin conectar', { n: r.floating });
  }
  el.textContent = txt;
}

/* ------------------------------------------------------------
   Panel de medidas y propiedades
   ------------------------------------------------------------ */
function selComp() {
  if (!S.sel || S.sel.kind !== 'comp') return null;
  return S.circuit.comps.find(c => c.id === S.sel.id) || null;
}

function renderPanel() {
  const key = S.sel ? S.sel.kind + ':' + S.sel.id : 'none';
  const host = $('#panelElem');
  if (!host) return;
  if (host.dataset.key !== key) {
    host.dataset.key = key;
    host.innerHTML = elemEditor(selComp());
    wireEditor(host);
  }
  updateReadouts();
}

function elemEditor(c) {
  if (!c) {
    return `<p class="sim-hint">${t('Selecciona un componente para ver y cambiar sus valores.')}</p>`;
  }
  const unit = DEVICES[c.type].unit;
  let fields = '';

  if (c.type === 'resistor' || c.type === 'vsource' || c.type === 'isource' || c.type === 'diode') {
    fields += `<label class="fld">
      <span>${c.type === 'resistor' ? t('Resistencia') : c.type === 'diode' ? t('Tensión directa') : t('Valor')} (${unit})</span>
      <input type="number" step="any" min="0" data-field="value" value="${c.value}">
    </label>`;
  }
  if (c.type === 'led') {
    fields += `<label class="fld"><span>${t('Color')}</span>
      <select data-field="color">${Object.entries(LED_COLORS).map(([k, v]) =>
        `<option value="${k}"${c.color === k ? ' selected' : ''}>${t(v.label)} · ${v.vf} V</option>`).join('')}
      </select></label>`;
  }
  if (c.type === 'switch') {
    fields += `<label class="fld fld-row"><span>${t('Cerrado')}</span>
      <input type="checkbox" data-field="closed"${c.closed ? ' checked' : ''}></label>`;
  }

  return `<div class="elem-head">
      <b>${c.ref}</b><span>${t(DEVICES[c.type].label)}</span>
    </div>
    <div class="elem-fields">${fields}</div>
    <div class="elem-read" id="elemRead"></div>`;
}

/* Los campos se escuchan una sola vez por panel. */
function wireEditor(host) {
  host.querySelectorAll('[data-field]').forEach(input => {
    const handler = () => {
      const c = selComp();
      if (!c) return;
      const f = input.dataset.field;
      if (f === 'closed') c.closed = input.checked;
      else if (f === 'color') c.color = input.value;
      else {
        const v = parseFloat(input.value);
        if (isFinite(v) && v >= 0) c.value = v;
      }
      simulate();
    };
    input.addEventListener('change', handler);
    input.addEventListener('input', handler);
  });
}

function updateReadouts() {
  const r = S.result;
  const c = selComp();

  const nodes = $('#panelNodes');
  if (nodes) {
    if (!r || !r.ok) {
      nodes.innerHTML = `<li class="muted">${r ? t(errorText(r.error)) : ''}</li>`;
    } else {
      let html = '';
      for (let i = 0; i < r.nets.count; i++) {
        if (r.liveNodes && !r.liveNodes[i]) continue;
        const label = i === 0 ? 'GND' : 'N' + i;
        html += `<li><span class="ndot" style="background:${netColor(i)}"></span>
          <span class="nname">${label}</span><b>${fmtV(r.v[i])}</b></li>`;
      }
      nodes.innerHTML = html;
    }
  }

  const read = $('#elemRead');
  if (read) {
    if (!c || !r || !r.ok) {
      read.innerHTML = '';
    } else {
      const el = r.el.get(c.id);
      if (!el) read.innerHTML = '';
      else if (el.floating) read.innerHTML = `<span class="muted">${t('Sin conectar')}</span>`;
      else if (el.ideal) read.innerHTML = `<span class="muted">${t('Conexión ideal')}</span>`;
      else {
        read.innerHTML = `
          <div class="rd"><span>V</span><b>${fmtV(el.v)}</b></div>
          <div class="rd"><span>I</span><b>${fmtI(el.i)}</b></div>
          <div class="rd"><span>P</span><b>${fmtP(el.p)}</b></div>`;
      }
    }
  }
}

/* ------------------------------------------------------------
   Vistas
   ------------------------------------------------------------ */
function setView(view) {
  S.view = view;
  S.wireFrom = null;
  document.querySelectorAll('.sim-tab').forEach(b => {
    b.classList.toggle('on', b.dataset.view === view);
    b.setAttribute('aria-selected', b.dataset.view === view ? 'true' : 'false');
  });
  document.querySelectorAll('.sim-view').forEach(v => {
    v.classList.toggle('on', v.id === 'view-' + view);
  });

  if (view === '3d') {
    if (view3d) { view3d.setActive(true); view3d.render(layout(S.circuit), S); }
    else if (!view3dLoading) {
      view3dLoading = import('./view3d.js').then(mod => {
        view3d = mod.createView3d($('#three3d'));
        view3d.render(layout(S.circuit), S);
      }).catch(err => {
        console.error(err);
        $('#view-3d').innerHTML = `<p class="sim-hint">${t('No se pudo cargar la vista 3D.')}</p>`;
      });
    }
  } else if (view3d) {
    view3d.setActive(false);
  }

  render();
}

/* ------------------------------------------------------------
   Paleta
   ------------------------------------------------------------ */
function buildPalette() {
  const host = $('#palette');
  let html = '';
  for (const g of PALETTE) {
    html += `<h3 class="pal-h">${t(g.group)}</h3>`;
    for (const it of g.items) {
      const fake = { type: it.type, color: 'red', closed: true };
      html += `<button class="pal-item" type="button" data-type="${it.type}" title="${t(it.hint)}">
        <span class="pal-ico"><svg viewBox="-36 -26 72 52">${symbolMarkup(fake)}</svg></span>
        <span class="pal-txt"><b>${t(it.label)}</b><i>${t(it.hint)}</i></span>
      </button>`;
    }
  }
  host.innerHTML = html;

  host.addEventListener('click', e => {
    const b = e.target.closest('.pal-item');
    if (!b) return;
    S.armed = S.armed === b.dataset.type ? null : b.dataset.type;
    S.mode = 'select';
    S.wireFrom = null;
    host.querySelectorAll('.pal-item').forEach(x => x.classList.toggle('on', x.dataset.type === S.armed));
    syncTools();
    render();
  });
}

function syncTools() {
  const bs = $('#btnSelect');
  const bw = $('#btnWire');
  if (bs) bs.classList.toggle('on', S.mode === 'select' && !S.armed);
  if (bw) bw.classList.toggle('on', S.mode === 'wire');
  document.querySelectorAll('.pal-item').forEach(x => {
    x.classList.toggle('on', x.dataset.type === S.armed);
  });
}

/* ------------------------------------------------------------
   Acciones
   ------------------------------------------------------------ */
function rotateSel() {
  const c = selComp();
  if (!c) return;
  c.rot = ((c.rot || 0) + 90) % 360;
  simulate();
}

function deleteSel() {
  if (!S.sel) return;
  if (S.sel.kind === 'comp') removeComp(S.circuit, S.sel.id);
  else S.circuit.wires = S.circuit.wires.filter(w => w.id !== S.sel.id);
  S.sel = null;
  simulate();
  renderPanel();
}

function clearAll() {
  S.circuit = newCircuit();
  S.sel = null;
  S.armed = null;
  S.wireFrom = null;
  simulate();
  renderPanel();
}

function loadExample(id) {
  const ex = EXAMPLES.find(e => e.id === id) || EXAMPLES[0];
  S.circuit = ex.build();
  S.sel = null;
  S.armed = null;
  S.wireFrom = null;
  simulate();
  renderPanel();
}

/* ------------------------------------------------------------
   Arranque
   ------------------------------------------------------------ */
function boot() {
  sch = createSchematic({
    svg: $('#svgSch'),
    state: S,
    render,
    simulate
  });
  view2d = createView2d($('#svg2d'));

  buildPalette();
  syncTools();

  $('#tabSch').addEventListener('click', () => setView('sch'));
  $('#tab2d').addEventListener('click', () => setView('2d'));
  $('#tab3d').addEventListener('click', () => setView('3d'));

  $('#btnSelect').addEventListener('click', () => {
    S.mode = 'select'; S.armed = null; S.wireFrom = null; syncTools(); render();
  });
  $('#btnWire').addEventListener('click', () => {
    S.mode = S.mode === 'wire' ? 'select' : 'wire';
    S.armed = null; S.wireFrom = null; syncTools(); render();
  });
  $('#btnRotate').addEventListener('click', rotateSel);
  $('#btnDelete').addEventListener('click', deleteSel);
  $('#btnClear').addEventListener('click', clearAll);
  $('#btnSim').addEventListener('click', () => simulate());
  $('#btnMeasures').addEventListener('click', () => {
    S.showMeasures = !S.showMeasures;
    $('#btnMeasures').classList.toggle('on', S.showMeasures);
    render();
  });
  $('#btnMeasures').classList.toggle('on', S.showMeasures);

  const sel = $('#exampleSel');
  sel.innerHTML = EXAMPLES.map(e => `<option value="${e.id}">${t(e.name)}</option>`).join('');
  sel.addEventListener('change', () => loadExample(sel.value));

  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); rotateSel(); }
    else if (e.key === 'Escape') {
      S.wireFrom = null; S.armed = null; S.sel = null; syncTools(); render(); renderPanel();
    } else if (e.key === 'v' || e.key === 'V') { S.mode = 'select'; S.armed = null; syncTools(); render(); }
    else if (e.key === 'w' || e.key === 'W') { S.mode = 'wire'; S.armed = null; S.wireFrom = null; syncTools(); render(); }
  });

  /* El guardado se vuelca al cerrar o al esconder la pestaña: el retardo
     de 400 ms está bien para arrastrar, pero no para despedirse. */
  window.addEventListener('pagehide', persistNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistNow();
  });

  simulate();
  renderPanel();
  setView('sch');
  /* Se guarda ya lo que hay en pantalla: así el primer «recargar» abre
     esto y no el ejemplo, que es lo que espera quien acaba de mover una
     pieza. */
  persistNow();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
