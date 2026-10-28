/* ============================================================
   Simulador · osciloscopio · plan 03 §R3 (paso 3)
   ------------------------------------------------------------
   Dos canales sobre el análisis transitorio (`transient.js`):
   pantalla de 10 × 8 divisiones, base de tiempos, voltios por división
   automáticos (o fijos), disparo por flanco ascendente en el CH1 y, al
   lado, lo que mide un osciloscopio de laboratorio: pico a pico, valor
   medio y frecuencia.

   No es una pieza del circuito: es un panel que se abre sobre el
   lienzo, con dos sondas que se eligen por nodo (las mismas etiquetas
   N1, N2… del panel de nodos) y la masa en la tierra del circuito.
   Con un generador en el circuito, la ventana se sincroniza con la
   señal (se deja asentar y se dispara); sin generador, se ve desde el
   encendido en t = 0, que es lo que interesa en una carga RC.
   ============================================================ */

import { transient, traceStats, triggerIndex } from './transient.js';
import { buildNets, ne555Params } from './model.js';
import { astable } from '../parts/ne555.js';
import { si } from './format.js';
import { T } from '../design/i18n.js';

const TDIV = [1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2, 0.1, 0.2, 0.5, 1];
const VDIV = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
const COL = { ch1: '#f5c518', ch2: '#22d3ee' };

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

/* Un 555 con TRIG (pata 2), THRESH (pata 6) y DISCH (pata 7) puestas está
   **cableado**: su frecuencia sale de las R y C del montaje, no del panel, así
   que para la base de tiempos no se puede usar —se queda la regla de las
   constantes de tiempo del circuito, que para un astable da unos cuatro
   periodos en pantalla—. Se mira en los cables y no en los nodos porque esto
   sólo decide un encuadre, no el comportamiento. */
function cableadoPorCables(c, circuit) {
  let visto = 0;
  for (const w of circuit.wires) {
    for (const e of [w.a, w.b]) if (e.comp === c.id && [1, 5, 6].includes(e.pin)) visto |= 1 << e.pin;
  }
  return !!(visto & (1 << 1)) && !!(visto & (1 << 5)) && !!(visto & (1 << 6));
}

/* Frecuencia de lo que oscila solo y **se sabe**: el generador por su campo y
   el 555 por sus cuentas cuando no está cableado. */
export function osciladores(circuit) {
  const fs = [];
  for (const c of circuit.comps) {
    if (c.type === 'fgen' && Number(c.freq) > 0) fs.push(Number(c.freq));
    if (c.type === 'ne555' && !cableadoPorCables(c, circuit)) {
      const p = ne555Params(c);
      const a = astable(p.r1, p.r2, p.c);
      if (a) fs.push(a.freq);
    }
  }
  return fs;
}

/* ¿Hay algo que oscila, aunque no sepamos a qué frecuencia? El 555 cableado
   cuenta: hay que disparar la ventana, o se ve el arranque y no la onda. */
export function hayOscilador(circuit) {
  return osciladores(circuit).length > 0
    || circuit.comps.some(c => c.type === 'ne555' && cableadoPorCables(c, circuit));
}

/* Base de tiempos que cabe: con algo que oscila, dos periodos y medio en
   la pantalla; sin ello, seis constantes de tiempo del RC/RL más lento. */
export function autoTimebase(circuit) {
  const fs = osciladores(circuit);
  let want;
  if (fs.length) want = 2.5 / Math.min(...fs) / 10;
  else {
    const rs = circuit.comps.filter(c => c.type === 'resistor').map(c => Number(c.value) || 0);
    const rMax = rs.length ? Math.max(...rs) : 1000;
    const rMin = rs.length ? Math.max(1e-3, Math.min(...rs)) : 1000;
    let tau = 0;
    for (const c of circuit.comps) {
      if (c.type === 'capacitor') tau = Math.max(tau, rMax * (Number(c.value) || 0));
      if (c.type === 'inductor') tau = Math.max(tau, (Number(c.value) || 0) / rMin);
    }
    want = tau ? 6 * tau / 10 : 1e-3;
  }
  return TDIV.find(d => d >= want * 0.999) || TDIV[TDIV.length - 1];
}

function autoVdiv(stats) {
  const m = Math.max(Math.abs(stats.max), Math.abs(stats.min), 1e-6);
  return VDIV.find(d => d * 3.6 >= m) || VDIV[VDIV.length - 1];
}

export function createScope({ host, getCircuit }) {
  const el = document.createElement('section');
  el.className = 'osc';
  el.hidden = true;
  el.setAttribute('aria-label', T('Osciloscopio'));
  host.appendChild(el);

  const st = { ch1: null, ch2: null, tdiv: 'auto', v1: 'auto', v2: 'auto' };
  let timer = 0;
  let last = null;

  function nodeOptions() {
    let nets = null;
    try { nets = buildNets(getCircuit()); } catch (_) { nets = null; }
    const n = nets ? nets.count : 1;
    const list = [];
    for (let k = 1; k < n; k++) list.push(k);
    return { nets, list };
  }

  /* Sondas por defecto: el + del generador (o la salida del 555, o el + de
     la fuente) en el CH1 y el nodo del primer condensador, bobina o LED en
     el CH2. */
  function defaults(nets) {
    const c = getCircuit();
    const at = (comp, pin) => nets.of.get(comp.id + ':' + pin);
    const src = c.comps.find(x => x.type === 'fgen') || c.comps.find(x => x.type === 'ne555')
      || c.comps.find(x => x.type === 'vsource');
    const load = c.comps.find(x => x.type === 'capacitor') || c.comps.find(x => x.type === 'inductor') || c.comps.find(x => x.type === 'led');
    let a = src ? at(src, src.type === 'ne555' ? 2 : 0) : null;
    let b = load ? at(load, 0) : null;
    if (!a) a = 1;
    if (b === a || b === 0) b = load ? at(load, 1) : null;
    if (b === 0) b = null;
    return { a, b };
  }

  function paintShell() {
    const { nets, list } = nodeOptions();
    if (nets && (st.ch1 == null || st.ch1 >= nets.count)) {
      const d = defaults(nets);
      st.ch1 = d.a;
      st.ch2 = d.b;
    }
    const opt = (v, sel) => `<option value="${v}"${String(v) === String(sel) ? ' selected' : ''}>N${v}</option>`;
    const tOpt = ['auto', ...TDIV].map(v => `<option value="${v}"${String(v) === String(st.tdiv) ? ' selected' : ''}>${v === 'auto' ? T('Auto') : si(v, 's')}</option>`).join('');
    const vOpt = cur => ['auto', ...VDIV].map(v => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${v === 'auto' ? T('Auto') : si(v, 'V')}</option>`).join('');
    el.innerHTML = `
      <header class="osc-head">
        <h2>${esc(T('Osciloscopio'))}</h2>
        <label class="osc-ch ch1"><span>CH1</span><select data-k="ch1" aria-label="${esc(T('Canal 1'))}">${list.map(v => opt(v, st.ch1)).join('')}</select></label>
        <label class="osc-ch ch1"><span>V/div</span><select data-k="v1">${vOpt(st.v1)}</select></label>
        <label class="osc-ch ch2"><span>CH2</span><select data-k="ch2" aria-label="${esc(T('Canal 2'))}"><option value="">${esc(T('Apagado'))}</option>${list.map(v => opt(v, st.ch2)).join('')}</select></label>
        <label class="osc-ch ch2"><span>V/div</span><select data-k="v2">${vOpt(st.v2)}</select></label>
        <label class="osc-ch"><span>${esc(T('Tiempo/div'))}</span><select data-k="tdiv">${tOpt}</select></label>
        <button type="button" class="osc-x" data-act="close" title="${esc(T('Cerrar'))}" aria-label="${esc(T('Cerrar'))}">×</button>
      </header>
      <div class="osc-body">
        <canvas class="osc-screen" aria-label="${esc(T('Pantalla del osciloscopio'))}"></canvas>
        <div class="osc-read" aria-live="polite"></div>
      </div>`;
  }

  function run() {
    const circuit = getCircuit();
    const tdiv = st.tdiv === 'auto' ? autoTimebase(circuit) : Number(st.tdiv);
    const win = tdiv * 10;
    const periodic = hayOscilador(circuit);
    const tEnd = periodic ? win * 3 : win;
    let res = null;
    try { res = transient(circuit, { tEnd, points: 6000 }); } catch (e) { res = { ok: false, error: 'crash' }; }
    if (!res || !res.ok) { last = { error: res ? res.error : 'crash', tdiv }; draw(); return; }
    /* Ventana: con generador, tras dos ventanas de asentamiento, desde
       el primer flanco ascendente del CH1 por su valor medio. */
    let i0 = 0;
    const y1 = st.ch1 != null && res.v[st.ch1] ? res.v[st.ch1] : null;
    if (periodic && y1) {
      const from = res.t.findIndex(t => t >= tEnd - 2 * win);
      const ref = traceStats(res.t, y1, Math.max(0, from));
      const k = triggerIndex(y1, ref.mean, Math.max(1, from));
      i0 = k > 0 && res.t[k] + win <= tEnd + 1e-12 ? k : Math.max(0, from);
    }
    const t0 = res.t[i0];
    let i1 = res.t.length - 1;
    while (i1 > i0 && res.t[i1] > t0 + win) i1--;
    const slice = y => (y ? y.subarray(i0, i1 + 1) : null);
    const tt = res.t.subarray(i0, i1 + 1);
    const ch = [st.ch1, st.ch2].map(n => (n != null && n !== '' && res.v[n] ? slice(res.v[n]) : null));
    last = { tdiv, t0, t: tt, ch, stats: ch.map(y => (y ? traceStats(tt, y) : null)) };
    draw();
  }

  function draw() {
    const cv = el.querySelector('.osc-screen');
    const read = el.querySelector('.osc-read');
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(200, cv.clientWidth), H = Math.max(120, cv.clientHeight);
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b0f0d';
    g.fillRect(0, 0, W, H);
    /* Retícula: 10 × 8 con marcas finas en los ejes centrales. */
    g.strokeStyle = 'rgba(160,200,170,.16)';
    g.lineWidth = 1;
    for (let k = 0; k <= 10; k++) { const x = Math.round(k * W / 10) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let k = 0; k <= 8; k++) { const y = Math.round(k * H / 8) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = 'rgba(160,200,170,.32)';
    for (let k = 0; k <= 50; k++) {
      const x = k * W / 50, y = k * H / 40;
      g.beginPath(); g.moveTo(x, H / 2 - 3); g.lineTo(x, H / 2 + 3); g.stroke();
      if (k <= 40) { g.beginPath(); g.moveTo(W / 2 - 3, y); g.lineTo(W / 2 + 3, y); g.stroke(); }
    }
    if (!last) return;
    if (last.error) {
      g.fillStyle = '#f87171';
      g.font = '600 13px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(T('No se pudo simular en el tiempo: revisa que el circuito esté cerrado y tenga tierra.'), W / 2, H / 2);
      read.innerHTML = '';
      return;
    }
    const vdivs = [];
    last.ch.forEach((y, k) => {
      if (!y) { vdivs.push(null); return; }
      const want = k === 0 ? st.v1 : st.v2;
      const vdiv = want === 'auto' ? autoVdiv(last.stats[k]) : Number(want);
      vdivs.push(vdiv);
      const span = last.tdiv * 10;
      g.strokeStyle = k === 0 ? COL.ch1 : COL.ch2;
      g.lineWidth = 2;
      g.shadowColor = g.strokeStyle;
      g.shadowBlur = 6;
      g.beginPath();
      for (let i = 0; i < y.length; i++) {
        const x = ((last.t[i] - last.t0) / span) * W;
        const py = H / 2 - (y[i] / vdiv) * (H / 8);
        if (i) g.lineTo(x, py); else g.moveTo(x, py);
      }
      g.stroke();
      g.shadowBlur = 0;
      /* Marca de masa del canal, a la izquierda. */
      g.fillStyle = g.strokeStyle;
      g.beginPath(); g.moveTo(0, H / 2 - 5); g.lineTo(7, H / 2); g.lineTo(0, H / 2 + 5); g.fill();
    });
    g.fillStyle = 'rgba(220,235,225,.75)';
    g.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
    g.textAlign = 'left';
    g.fillText(si(last.tdiv, 's') + '/div', 8, H - 8);
    const rows = last.stats.map((s, k) => {
      if (!s) return '';
      const n = k === 0 ? st.ch1 : st.ch2;
      return `<div class="osc-r ch${k + 1}"><b>CH${k + 1} · N${n}</b>
        <span>${esc(si(vdivs[k], 'V'))}/div</span>
        <span>Vpp ${esc(si(s.pp, 'V'))}</span>
        <span>${esc(T('Media'))} ${esc(si(s.mean, 'V'))}</span>
        <span>f ${s.freq ? esc(si(s.freq, 'Hz')) : '—'}</span></div>`;
    }).join('');
    read.innerHTML = rows;
  }

  function schedule() {
    if (el.hidden) return;
    clearTimeout(timer);
    timer = setTimeout(run, 180);
  }

  el.addEventListener('change', e => {
    const k = e.target && e.target.dataset && e.target.dataset.k;
    if (!k) return;
    const v = e.target.value;
    st[k] = (k === 'ch1' || k === 'ch2') ? (v === '' ? null : Number(v)) : v;
    run();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-act="close"]');
    if (b) api.toggle(false);
  });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (!el.hidden) draw(); }).observe(el);

  const api = {
    toggle(on) {
      const next = on == null ? el.hidden : !!on;
      el.hidden = !next;
      if (next) {
        paintShell();
        el.classList.remove('osc-in');
        void el.offsetWidth;
        el.classList.add('osc-in');
        run();
      }
      /* El lienzo deja sitio al osciloscopio: así el esquema se
         reencuadra encima en vez de quedar tapado por la pantalla. */
      host.classList.toggle('has-osc', next);
      if (next) host.style.setProperty('--osc-h', el.offsetHeight + 'px');
      const btn = document.getElementById('btnScope');
      if (btn) { btn.classList.toggle('on', next); btn.setAttribute('aria-pressed', next ? 'true' : 'false'); }
      return next;
    },
    /* El circuito cambió: se rehace el selector de nodos (puede haber
       nodos nuevos) y se vuelve a medir. */
    refresh() {
      if (el.hidden) return;
      paintShell();
      schedule();
    },
    isOpen: () => !el.hidden,
    last: () => last
  };
  return api;
}
