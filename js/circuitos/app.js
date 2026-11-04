/* ============================================================
   Análisis de circuitos · aplicación (entorno 4)
   ------------------------------------------------------------
   El editor de esquemático es el del Simulador (js/sim/schematic.js);
   lo que cambia es el motor: aquí se resuelve con análisis nodal en
   complejos (analysis.js), en continua o en alterna con fasores.

   Tres vistas:
     · Esquemático: el circuito con la tensión de cada pieza encima.
     · Fasores: el diagrama fasorial y las ondas en el tiempo.
     · Calculadora: aritmética de fasores e impedancias sueltas.
   El panel de la derecha da, por pieza, V, I, Z y S en rectangular y
   polar, el Thévenin visto desde ella, los nodos y el balance de
   potencias.
   ============================================================ */

import { newCircuit, addComp, removeComp, DEVICES } from '../sim/model.js';
import { askConfirm } from '../ask.js';
import { createSchematic, netColor } from '../sim/schematic.js';
import { symbolMarkup } from '../sim/symbols.js';
import { analyze, thevenin, theveninAcross, powerFactor, impedanceOf, sweep, cutoffs, lecturaEn, ERRORS } from './analysis.js';
import { C, abs, argDeg, neg, conj, clean, fmtPolar, fmtRect, si, num } from './complex.js';
import { evaluate, elementZ, CalcError } from './calc.js';
import { tensionesLinea, corrienteDeNeutro, potencias } from './trifasica.js';
import { desdeABCD, conCarga, esReciproco, esSimetrico } from './cuadripolos.js';
import { frecuencias, resolver, enElTiempo, fasorDe } from './superposicion.js';
import { compensacion } from './teoremas.js';
import { corregirFP } from './potencia.js';
import { explicar } from './explain.js';
import { aCSV, aNetlist, aPDF, rectasDelEsquema, filaTexto } from './exportar.js';
import { escalaDe, proyectar, etiqueta, dibujable, arcoDeAngulo } from './fasores.js';
import { polosYCeros, esEstable, margen, respuestaEnFrecuencia, amortiguamiento, PLANTILLAS, plantilla } from './laplace.js';
import { EXAMPLES } from './examples.js';
import { save as saveState, load as loadState } from './store.js';
import { t } from '../i18n.js';
import { exportSvgFile, rasterize } from '../export/svg.js';
import { nombres } from '../export/hoja.js';
/* F1.17 · el diálogo de exportación, el mismo en los cuatro entornos (D-19),
   y la hoja común. */
import { abrirExportar, entregarSeleccion } from '../export/dialogo.js';
import { componerPagina, componerPaginaTexto } from '../export/pagina.js';
import { buildPdf, A4_W, A4_H } from '../editor/pdf.js';
import { svgConNodos } from './vista-nodos.js';
import { isEmbed, mountEmbedChrome, mountInsertButton } from '../embed.js';

const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

/* ------------------------------------------------------------
   Paleta
   ------------------------------------------------------------ */
const PALETTE = [
  { group: 'Fuentes de alterna', items: [
    { type: 'vac', label: 'Fuente de tensión CA', hint: 'Fasor: magnitud y fase' },
    { type: 'iac', label: 'Fuente de corriente CA', hint: 'Fasor de corriente' },
    { type: 'trifasica', label: 'Fuente trifásica', hint: 'Tres fases a 120° y el neutro' }
  ] },
  { group: 'Fuentes de continua', items: [
    { type: 'vsource', label: 'Fuente de tensión CC', hint: 'Tensión fija' },
    { type: 'isource', label: 'Fuente de corriente CC', hint: 'Corriente fija' }
  ] },
  { group: 'Elementos', items: [
    { type: 'resistor', label: 'Resistencia', hint: 'Z = R' },
    { type: 'inductor', label: 'Bobina', hint: 'Z = jωL' },
    { type: 'capacitor', label: 'Condensador', hint: 'Z = 1 / jωC' },
    { type: 'impedance', label: 'Impedancia', hint: 'Z = R + jX' },
    { type: 'admittance', label: 'Admitancia', hint: 'Y en siemens: Z = 1 / Y' }
  ] },
  /* V5.04: las cuatro fuentes dependientes y el operacional. Las
     controladas tienen cuatro patas —0 y 1 la salida, 2 y 3 el mando— y
     en las de corriente el mando es un corto de 0 V que se cablea en
     serie con la rama que se quiere medir. */
  { group: 'Controladas', items: [
    { type: 'vcvs', label: 'Tensión controlada por tensión', hint: 'E: v = μ · v_mando' },
    { type: 'vccs', label: 'Corriente controlada por tensión', hint: 'G: i = g · v_mando' },
    { type: 'ccvs', label: 'Tensión controlada por corriente', hint: 'H: v = r · i_mando (mando en serie, patas 2–3)' },
    { type: 'cccs', label: 'Corriente controlada por corriente', hint: 'F: i = β · i_mando (mando en serie, patas 2–3)' },
    { type: 'opamp', label: 'Amplificador operacional', hint: 'Ideal: v(+) = v(−)' }
  ] },
  /* V5.06: el transformador ideal. El real no es otra pieza: son dos
     bobinas acopladas con su resistencia de devanado. */
  /* V5.18: el polímetro, con sus tres modos. Es UNA pieza porque es un
     instrumento físico único: lo que cambia es dónde se conecta. */
  { group: 'Instrumentos', items: [
    { type: 'meter', label: 'Polímetro', hint: 'Voltímetro, amperímetro o vatímetro' }
  ] },
  { group: 'Magnético', items: [
    { type: 'transformer', label: 'Transformador ideal', hint: 'n = N₁/N₂; el punto cambia el signo' }
  ] },
  { group: 'Conexión', items: [
    { type: 'switch', label: 'Interruptor', hint: 'Doble clic para abrir/cerrar' },
    { type: 'ground', label: 'Tierra', hint: 'Nodo de referencia (0 V)' }
  ] }
];
const SOURCES = new Set(['vsource', 'isource', 'vac', 'iac']);

/* ------------------------------------------------------------
   Estado
   ------------------------------------------------------------ */
/* Insertado en otra web (`?embed=1`): ni se lee ni se escribe el almacén. */
const EMBED = isEmbed();
const SAVED = EMBED ? null : loadState();
const S = {
  circuit: SAVED ? SAVED.circuit : EXAMPLES[4].build(),
  mode: SAVED ? SAVED.mode : 'ac',
  freq: SAVED ? SAVED.freq : 60,
  peak: SAVED ? SAVED.peak : false,
  ana: null,            // resultado del análisis
  result: null,         // lo que pinta el esquemático
  sel: null,
  armed: null,
  mode2: 'select',
  wireFrom: null,
  showMeasures: true,
  showFlow: false,      // la animación de corriente es del Simulador (CC)
  view: 'sch',
  thev: null,           // { kind: 'node' | 'comp', id } pedido de Thévenin
  phasorKind: 'v',
  supT: 0,              // instante del valor instantáneo (V5.09)
  hidden: new Set(),    // fasores ocultos en el diagrama
  add(type, x, y) {
    const c = addComp(S.circuit, type, x, y, SOURCES.has(type) ? { rot: 90 } : {});
    return c;
  }
};
/* El editor del Simulador lee `state.mode` como herramienta
   ('select' | 'wire'); el modo del análisis va en `S.mode` y la
   herramienta en `S.mode2`. Se le da una vista con los nombres que
   espera. */
const SCH = new Proxy(S, {
  get(o, k) { return k === 'mode' ? o.mode2 : o[k]; },
  set(o, k, v) { if (k === 'mode') o.mode2 = v; else o[k] = v; return true; }
});

let sch = null;

/* ------------------------------------------------------------
   Render y guardado
   ------------------------------------------------------------ */
let pending = false;
function render() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; doRender(); });
}
let saveTimer = 0;
const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(persistNow, 400); };
const persistNow = () => { clearTimeout(saveTimer); if (!EMBED) saveState(S.circuit, { mode: S.mode, freq: S.freq, peak: S.peak }); };

function doRender() {
  if (S.view === 'sch') sch.render();
  else if (S.view === 'fas') renderPhasors();
  else if (S.view === 'bode') renderBode();
  renderPanel();
  syncTools();
  persist();
}

/* ------------------------------------------------------------
   Análisis
   ------------------------------------------------------------ */
const opts = () => ({ mode: S.mode, freq: S.freq, peak: S.peak });

function simulate() {
  try {
    S.ana = analyze(S.circuit, opts());
  } catch (err) {
    console.error(err);
    S.ana = { ok: false, error: 'singular', warnings: [], el: new Map(), v: [] };
  }
  const a = S.ana;
  const el = new Map();
  if (a.ok) {
    for (const [id, r] of a.el) {
      if (r.floating) { el.set(id, { floating: true }); continue; }
      const c = S.circuit.comps.find(x => x.id === id);
      el.set(id, { label: shortLabel(c, r) });
    }
  }
  S.result = a.ok ? { ok: true, nets: a.nets, el } : { ok: false, el: new Map() };
  updateStatus();
  render();
}

/* Rótulo corto sobre el dibujo. En una fuente de tensión la tensión ya
   es su valor de placa: se enseña la corriente. */
function shortLabel(c, r) {
  const src = c && (c.type === 'vsource' || c.type === 'vac');
  /* La de una fuente, como corriente ENTREGADA (sale por su pata +). */
  if (S.mode === 'dc') return src ? si(-r.i.re, 'A', 3) : si(r.v.re, 'V', 3) + ' · ' + si(r.i.re, 'A', 3);
  return src ? fmtPolar(neg(r.i), 'A', 3) : fmtPolar(r.v, 'V', 3);
}

function updateStatus() {
  const el = $('#status');
  if (!el) return;
  const a = S.ana;
  el.classList.remove('ok', 'err', 'warn');
  if (!a) { el.textContent = ''; return; }
  if (!a.ok) { el.classList.add('err'); el.textContent = t(ERRORS[a.error] || ERRORS.singular); return; }
  el.classList.add('ok');
  let txt = S.mode === 'dc'
    ? t('Resuelto en CC · {k} nodos', { k: a.nets.count })
    : t('Resuelto en CA a {f} · ω = {w} rad/s · {k} nodos', { f: si(S.freq, 'Hz'), w: num(a.omega, 4), k: a.nets.count });
  if (a.warnings.includes('autoGround')) { el.classList.add('warn'); txt += ' · ' + t('sin tierra: se tomó el nodo con más conexiones'); }
  if (a.warnings.some(w => String(w).startsWith('couplingClamped'))) { el.classList.add('warn'); txt += ' · ' + t('el acoplamiento no puede pasar de k = 1: se ha limitado'); }
  /* V5.09: si las fuentes no son todas de la misma frecuencia, lo que se
     está viendo es UNA de ellas; la suma se hace en el tiempo, abajo. */
  const fs = frecuencias(S.circuit, S.freq);
  if (fs.length > 1) txt += ' · ' + t('hay {n} frecuencias ({l}): esto es sólo la de {f}', { n: fs.length, l: fs.map(f => si(f, 'Hz')).join(', '), f: si(S.freq, 'Hz') });
  /* V5.11 · el factor de potencia de la carga y, si es inductiva, el
     condensador que lo lleva a 0,95. La potencia activa no cambia: lo que
     baja es la corriente. */
  if (S.mode === 'ac' && a.totals && a.totals.absorbed) {
    const carga = a.totals.absorbed;
    if (Math.abs(carga.re) > 1e-12 || Math.abs(carga.im) > 1e-12) {
      const pf = powerFactor(carga);
      txt += ' · ' + t('fp total {fp} ({k})', { fp: num(pf.pf, 3), k: pfWord(pf) });
      const src = S.circuit.comps.find(x => x.type === 'vac');
      const v = src ? Math.abs(Number(src.value) || 0) : 0;
      if (v > 0) {
        const r = corregirFP({ p: carga.re, q: carga.im, f: S.freq, v, objetivo: 0.95 });
        if (r.c > 0) txt += ' · ' + t('un condensador de {c} lo lleva a 0,95', { c: si(r.c, 'F') });
      }
    }
  }
  if (a.warnings.includes('floating')) { el.classList.add('warn'); txt += ' · ' + t('hay piezas sin conectar'); }
  el.textContent = txt;
}

/* ------------------------------------------------------------
   Panel derecho
   ------------------------------------------------------------ */
const selComp = () => (S.sel && S.sel.kind === 'comp' ? S.circuit.comps.find(c => c.id === S.sel.id) || null : null);
const unitS = () => (S.mode === 'dc' ? 'W' : 'VA');

function renderPanel() {
  const host = $('#panelElem');
  if (host) {
    const key = S.sel ? S.sel.kind + ':' + S.sel.id : 'none';
    if (host.dataset.key !== key) {
      host.dataset.key = key;
      host.innerHTML = elemEditor(selComp());
      wireEditor(host);
    }
  }
  updateReadouts();
  renderNodes();
  renderPower();
  renderThevenin();
}

/* ------------------------------------------------------------
   Acoplamiento magnético
   ------------------------------------------------------------
   Dos bobinas normales se acoplan desde el panel de una de ellas: no
   hay pieza nueva ni patas nuevas. Se guarda en UNA sola de las dos
   (`couple` = id de la otra) para que el par no se duplique:

     · `couple`: con quién está acoplada;
     · `k`: coeficiente de acoplamiento, de 0 a 1 → M = k·√(L1·L2);
     · `dot`: el punto está en la pata 0 (por omisión). Marcado, en la
       pata 1. Los dos puntos en la misma pata suman; en patas
       distintas, restan.

   El motor lo resuelve en `analysis.js` (`coupledPairs` y `mutualOf`).
   ------------------------------------------------------------ */
function coupleEditor(c) {
  const otras = S.circuit.comps.filter(x => x.type === 'inductor' && x.id !== c.id);
  if (!otras.length) return `<p class="sim-hint">${t('Pon otra bobina en la hoja para poder acoplarlas.')}</p>`;
  const cur = c.couple && otras.some(x => x.id === c.couple) ? c.couple : '';
  const lista = [`<option value="">${t('Sin acoplar')}</option>`]
    .concat(otras.map(x => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc(x.ref)}</option>`));
  let html = `<label class="fld"><span>${t('Acoplada con')}</span>
      <select data-field="couple">${lista.join('')}</select></label>`;
  if (cur) {
    const otra = otras.find(x => x.id === cur);
    const la = Math.max(0, Number(c.value) || 0);
    const lb = Math.max(0, Number(otra.value) || 0);
    const k = Number.isFinite(Number(c.k)) ? Number(c.k) : 0;
    const m = Math.min(Math.abs(k), 1) * Math.sqrt(la * lb);
    html += `<label class="fld"><span>${t('Acoplamiento k (0 a 1)')}</span>
        <input type="number" step="any" min="0" max="1" data-field="k" data-scale="1"
          value="${Number(k.toPrecision(6))}"></label>
      <label class="fld fld-row"><span>${t('Punto en la pata 1')}</span><input type="checkbox" data-field="dot"${c.dot === false ? ' checked' : ''}></label>
      <p class="sim-hint" id="coupleHint">M = ${si(m, 'H')} · ${t('los dos puntos en la misma pata suman; en patas distintas restan')}</p>`;
  }
  return html;
}

/* El rótulo de M se refresca sin rehacer el panel: reconstruirlo en cada
   tecla mataría el foco del campo que se está escribiendo. */
function refreshCoupleHint() {
  const c = selComp();
  const box = $('#coupleHint');
  if (!c || !box || !c.couple) return;
  const otra = S.circuit.comps.find(x => x.id === c.couple);
  if (!otra) return;
  const la = Math.max(0, Number(c.value) || 0);
  const lb = Math.max(0, Number(otra.value) || 0);
  const k = Math.min(Math.abs(Number(c.k) || 0), 1);
  box.textContent = 'M = ' + si(k * Math.sqrt(la * lb), 'H') + ' · ' +
    t('los dos puntos en la misma pata suman; en patas distintas restan');
}

function elemEditor(c) {
  if (!c) return `<p class="sim-hint">${t('Selecciona una pieza para ver su tensión, su corriente, su impedancia y su potencia.')}</p>`;
  const field = (label, f, val, opt = {}) => `<label class="fld"><span>${label}</span>
      <input type="number" step="any" ${opt.signed ? '' : 'min="0"'} data-field="${f}" data-scale="${opt.scale || 1}"
        value="${Number((Number(val) / (opt.scale || 1)).toPrecision(6))}"></label>`;
  let f = '';
  switch (c.type) {
    case 'resistor': f = field(t('Resistencia (Ω)'), 'value', c.value); break;
    case 'inductor': f = field(t('Inductancia (mH)'), 'value', c.value, { scale: 1e-3 })
      + field(t('Resistencia del devanado (Ω)'), 'r', c.r || 0) + coupleEditor(c); break;
    case 'capacitor': f = field(t('Capacidad (µF)'), 'value', c.value, { scale: 1e-6 }); break;
    case 'impedance': f = field(t('Resistencia R (Ω)'), 'value', c.value) + field(t('Reactancia X (Ω)'), 'reac', c.reac, { signed: true }); break;
    case 'vsource': f = field(t('Tensión (V)'), 'value', c.value, { signed: true }); break;
    case 'isource': f = field(t('Corriente (A)'), 'value', c.value, { signed: true }); break;
    case 'vac': f = field(S.peak ? t('Magnitud (V de pico)') : t('Magnitud (V eficaces)'), 'value', c.value) + field(t('Fase (°)'), 'phase', c.phase, { signed: true }); break;
    case 'iac': f = field(S.peak ? t('Magnitud (A de pico)') : t('Magnitud (A eficaces)'), 'value', c.value) + field(t('Fase (°)'), 'phase', c.phase, { signed: true }); break;
    case 'switch': f = `<label class="fld fld-row"><span>${t('Cerrado')}</span><input type="checkbox" data-field="closed"${c.closed ? ' checked' : ''}></label>`; break;
    /* V5.04. La admitancia va en milisiemens para que se pueda escribir
       «1» en vez de «0,001»; los factores de las controladas, en su
       unidad (μ y β no tienen, g en mS, r en Ω). */
    case 'admittance': f = field(t('Admitancia (mS)'), 'value', c.value, { scale: 1e-3 }); break;
    case 'vcvs': f = field(t('Ganancia μ (V/V)'), 'value', c.value, { signed: true }); break;
    case 'vccs': f = field(t('Transconductancia g (mS)'), 'value', c.value, { scale: 1e-3, signed: true }); break;
    case 'ccvs': f = field(t('Transresistencia r (Ω)'), 'value', c.value, { signed: true }); break;
    case 'cccs': f = field(t('Ganancia β (A/A)'), 'value', c.value, { signed: true }); break;
    case 'opamp': f = `<p class="sim-hint">${t('Operacional ideal: la salida hace lo que haga falta para que v(+) = v(−). Necesita realimentación para tener una tensión definida.')}</p>`; break;
    case 'trifasica': f = field(t('Tensión de fase (V eficaces)'), 'value', c.value)
      + field(t('Fase de A (°)'), 'phase', c.phase, { signed: true })
      + `<label class="fld"><span>${t('Secuencia')}</span>
          <select data-field="seq"><option value="abc"${c.seq !== 'acb' ? ' selected' : ''}>abc</option><option value="acb"${c.seq === 'acb' ? ' selected' : ''}>acb</option></select></label>`
      + `<p class="sim-hint">${t('La tensión de línea es √3 veces la de fase. Las tres fases van a 120°.')}</p>`; break;
    case 'meter': f = `<label class="fld"><span>${t('Qué mide')}</span>
        <select data-field="mode">
          <option value="V"${c.mode !== 'A' && c.mode !== 'W' ? ' selected' : ''}>${t('Voltímetro (en paralelo)')}</option>
          <option value="A"${c.mode === 'A' ? ' selected' : ''}>${t('Amperímetro (en serie)')}</option>
          <option value="W"${c.mode === 'W' ? ' selected' : ''}>${t('Vatímetro (en serie, del lado de la fuente)')}</option>
        </select></label>
        <p class="sim-hint">${t('El voltímetro lleva 10 MΩ dentro y el amperímetro 0,1 Ω: por eso la lectura se desvía un poco.')}</p>`; break;
    case 'transformer': f = field(t('Relación de espiras n = N₁/N₂'), 'value', c.value)
      + `<label class="fld fld-row"><span>${t('Punto del secundario en la pata 1')}</span><input type="checkbox" data-field="dot"${c.dot === false ? ' checked' : ''}></label>`
      + `<p class="sim-hint">${t('El transformador real son dos bobinas acopladas con su resistencia de devanado; el autotransformador, esas dos bobinas en serie.')}</p>`; break;
    default: f = `<p class="sim-hint">${t('La tierra es el nodo de referencia: 0 V.')}</p>`;
  }
  /* Thévenin «visto desde aquí» quita la pieza y mide entre sus dos patas:
     en una controlada eso cambia el circuito de sitio (el mando deja de
     existir), así que no se ofrece. */
  const SIN_THEV = new Set(['ground', 'switch', 'vcvs', 'vccs', 'ccvs', 'cccs', 'opamp', 'transformer', 'trifasica', 'meter']);
  const canThev = !SIN_THEV.has(c.type);
  return `<div class="elem-head"><b>${esc(c.ref)}</b><span>${t(DEVICES[c.type].label)}</span></div>
    <div class="elem-fields">${f}</div>
    <div class="ca-read" id="elemRead"></div>
    ${canThev ? `<button class="sim-tool ca-thev-btn" type="button" id="btnThevComp">${t('Thévenin visto desde aquí')}</button>` : ''}`;
}

function wireEditor(host) {
  host.querySelectorAll('[data-field]').forEach(input => {
    const handler = () => {
      const c = selComp();
      if (!c) return;
      const f = input.dataset.field;
      if (f === 'closed') c.closed = input.checked;
      else if (f === 'seq') c.seq = input.value === 'acb' ? 'acb' : 'abc';
      else if (f === 'mode') c.mode = ['V', 'A', 'W'].includes(input.value) ? input.value : 'V';
      else if (f === 'dot') c.dot = !input.checked;      // «punto en la pata 1» quita el de la pata 0
      else if (f === 'couple') {
        c.couple = input.value || null;
        const host2 = $('#panelElem');
        if (host2) host2.dataset.key = '';               // el panel cambia de campos
      } else {
        const v = parseFloat(input.value);
        if (!isFinite(v)) return;
        c[f] = v * (Number(input.dataset.scale) || 1);
      }
      simulate();
      if (f === 'couple') renderPanel();
      else if (f === 'k' || f === 'value' || f === 'dot') refreshCoupleHint();
    };
    input.addEventListener('input', handler);
    input.addEventListener('change', handler);
  });
  const b = host.querySelector('#btnThevComp');
  if (b) b.addEventListener('click', () => {
    const c = selComp();
    if (!c) return;
    S.thev = { kind: 'comp', id: c.id };
    render();
    const box = $('#panelThev');
    if (box) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

/* Una fila de lectura: rótulo, rectangular y polar. */
function row(label, z, unit, opts = {}) {
  const rect = S.mode === 'dc' ? si(z.re, unit) : fmtRect(z, unit);
  const pol = S.mode === 'dc' ? '' : fmtPolar(z, unit);
  return `<div class="ca-row${opts.cls ? ' ' + opts.cls : ''}"><span>${label}</span><b>${rect}</b>${pol ? `<i>${pol}</i>` : ''}</div>`;
}

function updateReadouts() {
  const read = $('#elemRead');
  if (!read) return;
  const c = selComp();
  const a = S.ana;
  if (!c || !a || !a.ok) { read.innerHTML = ''; return; }
  const r = a.el.get(c.id);
  if (!r) { read.innerHTML = c.type === 'ground' ? '' : `<p class="sim-hint">${t('Sin corriente: es una conexión ideal o está apagada en este análisis.')}</p>`; return; }
  if (r.floating) { read.innerHTML = `<p class="sim-hint">${t('Sin conectar')}</p>`; return; }
  const src = SOURCES.has(c.type);
  let html = row('V', r.v, 'V') + (src ? row(t('I entregada'), neg(r.i), 'A') : row('I', r.i, 'A'));
  const z = impedanceOf(c, a.omega);
  if (z) html += row('Z', z, 'Ω');
  /* En una fuente se enseña lo que ENTREGA (más natural que una
     potencia absorbida negativa). */
  const s = clean(src ? neg(r.s) : r.s);
  if (S.mode === 'dc') html += row(src ? t('P entregada') : t('P absorbida'), s, 'W', { cls: 'pow' });
  else {
    html += row(src ? t('S entregada') : t('S absorbida'), s, 'VA', { cls: 'pow' });
    const pf = powerFactor(s);
    html += `<div class="ca-row pow"><span>P · Q</span><b>${si(s.re, 'W')} · ${si(s.im, 'var')}</b></div>`;
    html += `<div class="ca-row"><span>${t('fp')}</span><b>${num(pf.pf, 3)} ${pfWord(pf)}</b></div>`;
  }
  /* Trifásica (V5.07): las tres fases, la de línea y lo que vuelve por el
     neutro. La teoría vive en `trifasica.js`; aquí sólo se pinta. */
  if (r.threePhase && Array.isArray(r.phases)) {
    const vf = r.phases.map(x => x.v);
    const il = r.phases.map(x => x.i);
    const p = potencias(vf, il);
    html += row(t('V de línea'), tensionesLinea(vf)[0], 'V');
    html += row(t('I de neutro'), corrienteDeNeutro(il), 'A');
    html += `<div class="ca-row pow"><span>${t('S total entregada')}</span><b>${si(-p.p, 'W')} · ${si(-p.q, 'var')}</b></div>`;
  }
  /* V5.18 · lo que MARCA el instrumento, que no es lo mismo que lo que
     disipa: el voltímetro da |V|, el amperímetro |I| y el vatímetro la
     potencia del ramal. */
  if (c.type === 'meter') {
    const que = c.mode === 'A' ? si(abs(r.i), 'A') : c.mode === 'W'
      ? si(r.watt ? r.watt.re : 0, 'W') : si(abs(r.v), 'V');
    html += `<div class="ca-row pow"><span>${t('Marca')}</span><b>${que}</b></div>`;
  }

  /* V5.10 · compensación: lo que cambiaría la corriente de ESTA pieza si su
     impedancia cambiara un 10 %, con la Z de Thévenin vista desde ella. Es
     la fórmula de siempre y sirve para ver de un vistazo si la pieza manda
     en el circuito o no. */
  const PASIVAS = new Set(['resistor', 'inductor', 'capacitor', 'impedance', 'admittance']);
  if (PASIVAS.has(c.type) && r.z && Math.hypot(r.z.re, r.z.im) > 0) {
    const th = theveninAcross(S.circuit, c.id, { mode: S.mode, freq: S.freq, peak: S.peak });
    if (th.ok) {
      const dz = { re: r.z.re * 0.1, im: r.z.im * 0.1 };
      const di = compensacion({ zth: th.zth, z: r.z, dz, i: r.i });
      html += `<div class="ca-row"><span>${t('si su impedancia cambia un 10 %')}</span><b>ΔI = ${fmtRect(di, 'A')}</b></div>`;
    }
  }

  /* V5.09 · el valor instantáneo. Con una frecuencia es √2·|V|·cos(ωt+φ);
     con varias es la SUMA EN EL TIEMPO, que no es la suma de fasores: dos
     fasores de frecuencias distintas no se suman. */
  if (S.mode === 'ac') {
    const partes = resolver(S.circuit, { mode: 'ac', freq: S.freq, peak: S.peak });
    const varias = partes.length > 1;
    const lee = res => fasorDe(res, c.id, 'v');
    const v0 = enElTiempo(partes, S.supT || 0, lee, { peak: S.peak });
    html += `<div class="ca-row"><span>${t('v(t) a t =')} <input id="supT" class="ca-supt" type="number" step="any"
      value="${Number(S.supT) || 0}" aria-label="${t('Instante (s)')}"> s</span><b id="supVal">${si(v0, 'V')}</b></div>`;
    if (varias) {
      html += partes.map(p => {
        const z = lee(p.res);
        return `<div class="ca-row"><span>${si(p.f, 'Hz')}</span><b>${z ? fmtPolar(z, 'V', 4) : '—'}</b></div>`;
      }).join('');
    }
  }
  read.innerHTML = html;

  /* El campo del instante se actualiza sin rehacer el panel: reconstruirlo
     en cada tecla mataría el foco del que está escribiendo. */
  const sup = $('#supT');
  if (sup) {
    sup.addEventListener('input', () => {
      const val = parseFloat(sup.value);
      S.supT = isFinite(val) ? val : 0;
      const out = $('#supVal');
      if (!out) return;
      const partes = resolver(S.circuit, { mode: 'ac', freq: S.freq, peak: S.peak });
      out.textContent = si(enElTiempo(partes, S.supT, res => fasorDe(res, c.id, 'v'), { peak: S.peak }), 'V');
    });
  }
}

const pfWord = pf => (pf.kind === 'lag' ? t('en atraso (inductivo)') : pf.kind === 'lead' ? t('en adelanto (capacitivo)') : t('unitario'));

function nodeName(i) { return i === 0 ? 'GND' : 'N' + i; }

function renderNodes() {
  const host = $('#panelNodes');
  if (!host) return;
  const a = S.ana;
  if (!a || !a.ok) { host.innerHTML = `<li class="muted">${a ? t(ERRORS[a.error] || ERRORS.singular) : ''}</li>`; return; }
  let html = '';
  for (let i = 0; i < a.nets.count; i++) {
    if (a.liveNodes && !a.liveNodes[i]) continue;
    const v = a.v[i] || C();
    const on = S.thev && S.thev.kind === 'node' && S.thev.id === i;
    html += `<li class="${on ? 'on' : ''}" data-node="${i}" ${i ? `role="button" tabindex="0" title="${t('Thévenin de este nodo respecto a tierra')}"` : ''}>
      <span class="ndot" style="background:${netColor(i)}"></span>
      <span class="nname">${nodeName(i)}</span>
      <b>${S.mode === 'dc' ? si(v.re, 'V') : fmtPolar(v, 'V', 4)}</b></li>`;
  }
  host.innerHTML = html;
}

function renderPower() {
  const host = $('#panelPower');
  if (!host) return;
  const a = S.ana;
  if (!a || !a.ok) { host.innerHTML = ''; return; }
  const T = a.totals;
  const ok = T.error <= 1e-6 * Math.max(1, abs(T.delivered));
  let html = row(t('Entregada'), T.delivered, unitS(), { cls: 'pow' }) + row(t('Absorbida'), T.absorbed, unitS(), { cls: 'pow' });
  if (S.mode === 'ac') {
    const pf = powerFactor(T.delivered);
    html += `<div class="ca-row"><span>|S|</span><b>${si(abs(T.delivered), 'VA')}</b></div>`;
    html += `<div class="ca-row"><span>${t('fp total')}</span><b>${num(pf.pf, 3)} ${pfWord(pf)}</b></div>`;
  }
  html += `<p class="ca-balance ${ok ? 'ok' : 'bad'}">${ok ? '✓ ' + t('Se cumple el balance: lo que entregan las fuentes es lo que absorben los demás.') : '⚠ ' + t('El balance no cierra.')}</p>`;
  host.innerHTML = html;
}

function renderThevenin() {
  const host = $('#panelThev');
  if (!host) return;
  const sec = host.closest('section');
  if (!S.thev || !S.ana || !S.ana.ok) { if (sec) sec.hidden = true; return; }
  if (sec) sec.hidden = false;
  let res, title;
  if (S.thev.kind === 'node') {
    res = thevenin(S.circuit, S.thev.id, opts());
    title = t('Entre {n} y GND', { n: nodeName(S.thev.id) });
  } else {
    const c = S.circuit.comps.find(x => x.id === S.thev.id);
    if (!c) { S.thev = null; if (sec) sec.hidden = true; return; }
    res = theveninAcross(S.circuit, c.id, opts());
    title = t('Visto desde {r} (sin {r})', { r: c.ref });
  }
  if (!res.ok) { host.innerHTML = `<p class="ca-sub">${esc(title)}</p><p class="sim-hint">${t(ERRORS[res.error] || ERRORS.singular)}</p>`; return; }
  const k = S.peak ? 8 : 4;
  const rth = clean(res.zth).re;
  const pmax = rth > 0 ? (abs(res.vth) ** 2) / (k * rth) : null;
  host.innerHTML = `<p class="ca-sub">${esc(title)}</p>`
    + row('Vth', res.vth, 'V') + row('Zth', res.zth, 'Ω') + row('In', res.in, 'A')
    + `<p class="sim-hint">${pmax == null
      ? t('Zth no tiene parte resistiva: no hay un máximo de potencia finito.')
      : S.mode === 'dc'
        ? t('Máxima potencia con RL = {z}: {p}', { z: si(rth, 'Ω'), p: si(pmax, 'W') })
        : t('Máxima potencia con ZL = Zth* = {z}: {p}', { z: fmtRect(conj(res.zth), 'Ω'), p: si(pmax, 'W') })}</p>`;
}

/* ------------------------------------------------------------
   Vista de fasores
   ------------------------------------------------------------ */
const PCOLORS = ['#ffc83d', '#5b8cff', '#2ffcb4', '#ff6b9a', '#b18cff', '#ff9f43', '#4dd4ff', '#9be15d', '#ff5a5a', '#e0e0e0'];

function phasorList() {
  const a = S.ana;
  if (!a || !a.ok || S.mode !== 'ac') return [];
  const out = [];
  let i = 0;
  for (const c of S.circuit.comps) {
    const r = a.el.get(c.id);
    if (!r || r.floating) continue;
    const z = S.phasorKind === 'v' ? r.v : r.i;
    out.push({ id: c.id, ref: c.ref, z, color: PCOLORS[i++ % PCOLORS.length], src: SOURCES.has(c.type) });
  }
  return out;
}

function renderPhasors() {
  const host = $('#view-fas');
  if (!host) return;
  const msg = host.querySelector('#fasMsg');
  const body = host.querySelector('.ca-fas-body');
  if (S.mode !== 'ac' || !S.ana || !S.ana.ok) {
    msg.hidden = false;
    msg.textContent = S.mode !== 'ac'
      ? t('Los fasores son del análisis en alterna: elige «CA» arriba.')
      : t(ERRORS[S.ana && S.ana.error] || ERRORS.singular);
    body.hidden = true;
    return;
  }
  msg.hidden = true;
  body.hidden = false;
  const list = phasorList();
  const unit = S.phasorKind === 'v' ? 'V' : 'A';

  /* Leyenda con casillas. */
  const leg = host.querySelector('#fasLegend');
  leg.innerHTML = list.map(p => `<label class="ca-leg${S.hidden.has(p.id) ? ' off' : ''}">
      <input type="checkbox" data-id="${p.id}"${S.hidden.has(p.id) ? '' : ' checked'}>
      <i style="background:${p.color}"></i><b>${esc(p.ref)}</b><span>${fmtPolar(p.z, unit, 4)}</span></label>`).join('');

  /* Diagrama (V5.16): escala REDONDA —1, 2 o 5 por década—, el ángulo
     escrito en cada fasor y el de la pieza elegida con su arco. La geometría
     vive en `fasores.js`, que es lo que se puede probar con números. */
  const shown = list.filter(p => !S.hidden.has(p.id));
  const R = 170, cx = 200, cy = 200;
  const { k, tope } = escalaDe(shown.map(p => p.z), R * 0.85);
  const selP = selComp();
  let g = '';
  for (let r = 1; r <= 4; r++) g += `<circle cx="${cx}" cy="${cy}" r="${R * r / 4}" class="ca-grid"/>`;
  g += `<path d="M${cx - R - 10} ${cy}H${cx + R + 10}M${cx} ${cy - R - 10}V${cy + R + 10}" class="ca-axis"/>`;
  g += `<text x="${cx + R + 6}" y="${cy - 6}" class="ca-ax-t">Re</text><text x="${cx + 6}" y="${cy - R - 2}" class="ca-ax-t">Im</text>`;
  g += `<text x="${cx + R * 0.85 + 4}" y="${cy + 14}" class="ca-ax-s">${si(tope, unit, 3)}</text>`;

  /* El arco del ángulo de la pieza elegida, debajo de los vectores. */
  const elegido = shown.find(p => selP && p.id === selP.id);
  if (elegido && dibujable(elegido.z)) {
    const a = arcoDeAngulo(elegido.z, k, cx, cy, 34);
    if (a) {
      g += `<path class="ca-arc" style="--c:${elegido.color}"
        d="M${a.x1} ${a.y1}A34 34 0 ${a.grande} ${a.barrido} ${a.x2.toFixed(2)} ${a.y2.toFixed(2)}"/>`;
    }
  }

  for (const p of shown) {
    if (!dibujable(p.z)) continue;
    const { x, y } = proyectar(p.z, k, cx, cy);
    const len = Math.hypot(x - cx, y - cy);
    if (len < 1) continue;
    const ang = Math.atan2(y - cy, x - cx);
    const h = Math.min(12, len * 0.35);
    const hx1 = x - h * Math.cos(ang - 0.4), hy1 = y - h * Math.sin(ang - 0.4);
    const hx2 = x - h * Math.cos(ang + 0.4), hy2 = y - h * Math.sin(ang + 0.4);
    const esSel = selP && p.id === selP.id;
    g += `<g class="ca-vec${p.src ? ' src' : ''}${esSel ? ' sel' : ''}" style="--c:${p.color}">
      <path d="M${cx} ${cy}L${x.toFixed(1)} ${y.toFixed(1)}"/>
      <path class="hd" d="M${x.toFixed(1)} ${y.toFixed(1)}L${hx1.toFixed(1)} ${hy1.toFixed(1)}L${hx2.toFixed(1)} ${hy2.toFixed(1)}Z"/>
      <text x="${(x + 8 * Math.cos(ang)).toFixed(1)}" y="${(y + 8 * Math.sin(ang) + 4).toFixed(1)}">${esc(p.ref)} ${esc(etiqueta(p.z, unit))}</text></g>`;
  }
  host.querySelector('#fasSvg').innerHTML = g;

  /* Ondas en el tiempo: la pieza elegida (o la primera fuente). */
  const sel = selComp();
  const pick = (sel && S.ana.el.get(sel.id) && !S.ana.el.get(sel.id).floating) ? sel
    : S.circuit.comps.find(c => SOURCES.has(c.type) && S.ana.el.get(c.id));
  renderWaves(pick);
}

function renderWaves(c) {
  const svg = $('#fasWave');
  const cap = $('#fasWaveCap');
  if (!svg) return;
  if (!c) { svg.innerHTML = ''; if (cap) cap.textContent = ''; return; }
  const r = S.ana.el.get(c.id);
  const W = 560, H = 170, m = 10;
  const kpk = S.peak ? 1 : Math.SQRT2;              // de eficaz a pico
  const vm = abs(r.v) * kpk, im = abs(r.i) * kpk;
  const pv = argDeg(r.v) * Math.PI / 180, pi = argDeg(r.i) * Math.PI / 180;
  const N = 160;
  const path = (amp, ph, scale) => {
    let d = '';
    for (let n = 0; n <= N; n++) {
      const th = (n / N) * 4 * Math.PI;              // dos periodos
      const x = m + (W - 2 * m) * n / N;
      const y = H / 2 - (amp ? Math.cos(th + ph) * scale : 0);
      d += (n ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return d;
  };
  const A = H / 2 - m;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<path d="M${m} ${H / 2}H${W - m}" class="ca-axis"/>
    <path d="${path(vm, pv, vm ? A : 0)}" class="ca-wv"/>
    <path d="${path(im, pi, im ? A * 0.7 : 0)}" class="ca-wi"/>`;
  if (cap) {
    const T = 1 / S.freq;
    cap.innerHTML = `<b>${esc(c.ref)}</b> · <span class="v">v(t) = ${si(vm, 'V', 4)} cos(ωt ${argDeg(r.v) < 0 ? '−' : '+'} ${num(Math.abs(argDeg(r.v)), 4)}°)</span>
      · <span class="i">i(t) = ${si(im, 'A', 4)} cos(ωt ${argDeg(r.i) < 0 ? '−' : '+'} ${num(Math.abs(argDeg(r.i)), 4)}°)</span>
      · ${t('dos periodos')} (${si(2 * T, 's', 3)})`;
  }
}

/* ------------------------------------------------------------
   Diagrama de Bode (plan 03 · R3.5)
   ------------------------------------------------------------
   Barre la frecuencia en escala logarítmica y dibuja |H| en dB y la
   fase de H = salida / fuente. La salida se elige en la lista (un
   nodo, o la tensión o la corriente de una pieza). Sólo se recalcula
   cuando cambia algo (circuito, salida o rango), no en cada repintado.
   ------------------------------------------------------------ */
let bodeKey = '';
let bodeOutSel = null;

function bodeOptions() {
  const sel = $('#bodeOut');
  if (!sel) return;
  const a = S.ana;
  const opts = [];
  if (a && a.ok) {
    for (let i = 1; i < a.nets.count; i++) if (!a.liveNodes || a.liveNodes[i]) opts.push(['node:' + i, t('Tensión del nodo {n}', { n: nodeName(i) })]);
  }
  for (const c of S.circuit.comps) {
    if (c.type === 'ground' || c.type === 'switch' || SOURCES.has(c.type)) continue;
    opts.push(['v:' + c.id, t('Tensión en {r}', { r: c.ref })]);
    opts.push(['i:' + c.id, t('Corriente por {r}', { r: c.ref })]);
  }
  const html = opts.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');
  if (sel.dataset.sig !== html) {
    sel.dataset.sig = html;
    sel.innerHTML = html;
  }
  /* Por defecto: la pieza seleccionada, o la última pieza pasiva (en los
     filtros suele ser la de la salida). */
  const sc = selComp();
  const want = bodeOutSel && opts.some(o => o[0] === bodeOutSel) ? bodeOutSel
    : (sc && opts.some(o => o[0] === 'v:' + sc.id)) ? 'v:' + sc.id
      : (opts.filter(o => o[0].startsWith('v:')).pop() || opts[0] || [''])[0];
  sel.value = want;
}

function bodeRange() {
  let a, b;
  try { a = evaluate($('#bodeFrom').value).re; b = evaluate($('#bodeTo').value).re; } catch (_) { a = NaN; b = NaN; }
  $('#bodeFrom').classList.toggle('bad', !(a > 0));
  $('#bodeTo').classList.toggle('bad', !(b > a));
  return a > 0 && b > a ? [a, b] : null;
}

function plot(svg, xs, ys, opts) {
  const W = 760, H = 190, L = 48, R = 12, T = 10, B = 24;
  const lx0 = Math.log10(xs[0]), lx1 = Math.log10(xs[xs.length - 1]);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (opts.floor != null) y0 = Math.max(y0, opts.floor);
  const step = opts.step || 20;
  y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step;
  if (y1 - y0 < step) y1 = y0 + step;
  const X = x => L + (Math.log10(x) - lx0) / (lx1 - lx0) * (W - L - R);
  const Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  let g = '';
  for (let d = Math.floor(lx0); d <= Math.ceil(lx1); d++) {
    for (let m = 1; m < 10; m++) {
      const x = Math.pow(10, d) * m;
      if (x < xs[0] || x > xs[xs.length - 1]) continue;
      g += `<path class="ca-bg${m === 1 ? ' dec' : ''}" d="M${X(x).toFixed(1)} ${T}V${H - B}"/>`;
      if (m === 1) g += `<text class="ca-tick" x="${X(x).toFixed(1)}" y="${H - 8}" text-anchor="middle">${si(x, 'Hz', 3)}</text>`;
    }
  }
  for (let v = y0; v <= y1 + 1e-9; v += step) {
    g += `<path class="ca-bg" d="M${L} ${Y(v).toFixed(1)}H${W - R}"/><text class="ca-tick" x="${L - 6}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${num(v, 3)}</text>`;
  }
  let d = '';
  xs.forEach((x, k) => { d += (k ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(Math.max(ys[k], y0)).toFixed(1); });
  g += `<path class="ca-curve${opts.cls ? ' ' + opts.cls : ''}" d="${d}"/>`;
  for (const fc of opts.marks || []) {
    g += `<path class="ca-fc" d="M${X(fc).toFixed(1)} ${T}V${H - B}"/>`;
    if (opts.label) g += `<text class="ca-fc-t" x="${(X(fc) + 4).toFixed(1)}" y="${T + 11}">fc ${si(fc, 'Hz', 3)}</text>`;
  }
  if (opts.cursor && opts.cursor >= xs[0] && opts.cursor <= xs[xs.length - 1]) {
    g += `<path class="ca-cursor" d="M${X(opts.cursor).toFixed(1)} ${T}V${H - B}"/>`;
  }
  if (opts.now && opts.now >= xs[0] && opts.now <= xs[xs.length - 1]) {
    g += `<path class="ca-fnow" d="M${X(opts.now).toFixed(1)} ${T}V${H - B}"/>`;
    if (opts.label) g += `<text class="ca-fnow-t" x="${(X(opts.now) + 4).toFixed(1)}" y="${H - B - 6}">f ${si(opts.now, 'Hz', 3)}</text>`;
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = g;
}

/* V5.17 · el último barrido y su rango, para que el cursor pueda leer sin
   volver a barrer: mover el cursor no puede costar 260 resoluciones. */
let bodeUltimo = null;

function frecuenciaDelCursor() {
  if (!bodeUltimo) return 0;
  const [a, b] = bodeUltimo.range;
  const t = Number($('#bodeCur').value) / 1000;
  return Math.pow(10, Math.log10(a) + t * (Math.log10(b) - Math.log10(a)));
}

function pintarCursor() {
  if (!bodeUltimo) return;
  const f = frecuenciaDelCursor();
  const L = lecturaEn(bodeUltimo.res, f);
  if (!L) return;
  plot($('#bodeMag'), bodeUltimo.res.f, bodeUltimo.res.db,
    { floor: bodeUltimo.top - 120, step: 20, marks: bodeUltimo.fcs, now: S.freq, label: true, cursor: f });
  plot($('#bodePh'), bodeUltimo.res.f, bodeUltimo.res.phase,
    { step: 45, cls: 'ph', marks: bodeUltimo.fcs, now: S.freq, cursor: f });
  const host = $('#bodeCurRead');
  if (host) {
    host.innerHTML = `<span>${t('Cursor')}</span><b>${si(L.f, 'Hz', 4)} · ${num(L.db, 4)} dB · ${num(L.phase, 4)}°</b>`;
  }
}

function renderBode() {
  bodeOptions();
  const msg = $('#bodeMsg'), body = document.querySelector('.ca-bode-body');
  const range = bodeRange();
  const val = $('#bodeOut').value;
  const say = txt => { bodeKey = ''; msg.hidden = false; msg.textContent = txt; body.hidden = true; };
  if (!S.circuit.comps.some(c => c.type === 'vac' || c.type === 'iac')) return say(t('El diagrama de Bode necesita una fuente de alterna en el circuito.'));
  if (!val) return say(t('Coloca una pieza para elegir qué medir a la salida.'));
  if (!range) return say(t('Revisa el rango: «Desde» tiene que ser mayor que 0 y menor que «Hasta».'));
  const [kind, id] = val.split(':');
  const out = kind === 'node' ? { kind: 'node', id: Number(id) } : { kind: 'comp', id, what: kind };
  const key = JSON.stringify([S.circuit, out, range, S.freq]);
  if (key === bodeKey) return;
  bodeKey = key;
  const res = sweep(S.circuit, { from: range[0], to: range[1], points: 260, out });
  if (!res.ok) return say(t(ERRORS[res.error] || ERRORS.singular));
  msg.hidden = true; body.hidden = false;
  const fcs = cutoffs(res);
  const top = Math.max(...res.db);
  plot($('#bodeMag'), res.f, res.db, { floor: top - 120, step: 20, marks: fcs, now: S.freq, label: true });
  plot($('#bodePh'), res.f, res.phase, { step: 45, cls: 'ph', marks: fcs, now: S.freq });
  bodeUltimo = { res, range, fcs, top };
  const k = res.db.indexOf(top);
  $('#bodeRead').innerHTML = `<div id="bodeCurRead"></div>` + `
    <div><span>${t('Máximo')}</span><b>${num(Math.abs(top) < 1e-3 ? 0 : top, 4)} dB · ${si(res.f[k], 'Hz', 4)}</b></div>
    <div><span>${t('Frecuencias de corte (−3 dB)')}</span><b>${fcs.length ? fcs.map(x => si(x, 'Hz', 4)).join(' · ') : '—'}</b></div>
    ${fcs.length === 2 ? `<div><span>${t('Ancho de banda')}</span><b>${si(fcs[1] - fcs[0], 'Hz', 4)}</b></div>` : ''}
    <div><span>${t('Referencia')}</span><b>${esc(res.ref)}</b></div>`;
  pintarCursor();
}

/* ------------------------------------------------------------
   Calculadora
   ------------------------------------------------------------ */
let ans = null;
const calcHistory = [];

function zInfo(z) {
  if (S.freq > 0 && Math.abs(z.im) > 1e-12 * abs(z)) {
    const w = 2 * Math.PI * S.freq;
    return z.im > 0
      ? t('Como impedancia a {f}: R = {r} y una bobina de {l}', { f: si(S.freq, 'Hz'), r: si(z.re, 'Ω'), l: si(z.im / w, 'H') })
      : t('Como impedancia a {f}: R = {r} y un condensador de {c}', { f: si(S.freq, 'Hz'), r: si(z.re, 'Ω'), c: si(-1 / (w * z.im), 'F') });
  }
  return '';
}

function runCalc() {
  const input = $('#calcIn');
  const out = $('#calcOut');
  if (!input || !out) return;
  const src = input.value.trim();
  if (!src) return;
  try {
    const z = evaluate(src, { f: S.freq, ans });
    ans = z;
    calcHistory.unshift({ src, z });
    if (calcHistory.length > 12) calcHistory.pop();
    out.className = 'ca-calc-out ok';
    out.innerHTML = `<div><span>${t('Rectangular')}</span><b>${fmtRect(z, '', 6)}</b></div>
      <div><span>${t('Polar')}</span><b>${fmtPolar(z, '', 6)}</b></div>
      ${zInfo(z) ? `<p>${zInfo(z)}</p>` : ''}`;
    renderHistory();
  } catch (e) {
    out.className = 'ca-calc-out err';
    out.textContent = e instanceof CalcError ? t(e.message, e.vars) : t('No se pudo calcular.');
  }
}

function renderHistory() {
  const h = $('#calcHist');
  if (!h) return;
  h.innerHTML = calcHistory.map((x, i) => `<li><button type="button" data-h="${i}"><code>${esc(x.src)}</code><b>${fmtPolar(x.z, '', 4)}</b></button></li>`).join('');
}

function runElemZ() {
  const kind = $('#zKind').value;
  const out = $('#zOut');
  let v, f;
  try {
    v = evaluate($('#zVal').value || '0').re;
    f = evaluate($('#zFreq').value || '0').re;
  } catch (e) { out.textContent = e instanceof CalcError ? t(e.message, e.vars) : ''; return; }
  const z = elementZ(kind, v, f);
  out.innerHTML = `<b>${fmtRect(z, 'Ω')}</b><i>${fmtPolar(z, 'Ω')}</i>`;
}

/* ------------------------------------------------------------
   Vistas, paleta y herramientas
   ------------------------------------------------------------ */
function setView(view) {
  S.view = view;
  S.wireFrom = null;
  document.querySelectorAll('.sim-tab').forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('.sim-view').forEach(v => v.classList.toggle('on', v.id === 'view-' + view));
  render();
}

function buildPalette() {
  const host = $('#palette');
  let html = '';
  for (const g of PALETTE) {
    html += `<h3 class="pal-h">${t(g.group)}</h3>`;
    for (const it of g.items) {
      const fake = { type: it.type, closed: true, rot: 0 };
      html += `<button class="pal-item" type="button" data-type="${it.type}" title="${t(it.hint)}">
        <span class="pal-ico"><svg viewBox="-36 -26 72 52">${symbolMarkup(fake)}</svg></span>
        <span class="pal-txt"><b>${t(it.label)}</b><i>${t(it.hint)}</i></span></button>`;
    }
  }
  host.innerHTML = html;
  host.addEventListener('click', e => {
    const b = e.target.closest('.pal-item');
    if (!b) return;
    S.armed = S.armed === b.dataset.type ? null : b.dataset.type;
    S.mode2 = 'select';
    S.wireFrom = null;
    if (S.view !== 'sch') setView('sch');
    syncTools();
    render();
  });
}

function syncTools() {
  const bs = $('#btnSelect'), bw = $('#btnWire');
  if (bs) bs.classList.toggle('on', S.mode2 === 'select' && !S.armed);
  if (bw) bw.classList.toggle('on', S.mode2 === 'wire');
  document.querySelectorAll('.pal-item').forEach(x => x.classList.toggle('on', x.dataset.type === S.armed));
  document.querySelectorAll('#caMode [data-mode]').forEach(b => {
    const on = b.dataset.mode === S.mode;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
  });
  const fr = $('#caFreqBox');
  if (fr) fr.classList.toggle('off', S.mode !== 'ac');
  const om = $('#caOmega');
  if (om) om.textContent = 'ω = ' + num(2 * Math.PI * S.freq, 4) + ' rad/s';
}

function rotateSel() { const c = selComp(); if (c) { c.rot = ((c.rot || 0) + 90) % 360; simulate(); } }
function deleteSel() {
  if (!S.sel) return;
  if (S.sel.kind === 'comp') removeComp(S.circuit, S.sel.id);
  else S.circuit.wires = S.circuit.wires.filter(w => w.id !== S.sel.id);
  if (S.thev && S.thev.kind === 'comp' && S.thev.id === S.sel.id) S.thev = null;
  S.sel = null;
  simulate();
}
function clearAll() {
  S.circuit = newCircuit();
  S.sel = null; S.armed = null; S.wireFrom = null; S.thev = null;
  simulate();
}
function loadExample(id) {
  const ex = EXAMPLES.find(e => e.id === id) || EXAMPLES[0];
  S.circuit = ex.build();
  loadedExample = { id: ex.id, sig: JSON.stringify(S.circuit) };
  S.mode = ex.mode;
  if (ex.freq) S.freq = ex.freq;
  S.sel = null; S.armed = null; S.wireFrom = null; S.thev = null; S.hidden.clear();
  const fi = $('#caFreq');
  if (fi) fi.value = String(Number(S.freq.toPrecision(6)));
  simulate();
  if (sch && sch.refit) sch.refit();
}

/* ------------------------------------------------------------
   Arranque
   ------------------------------------------------------------ */
/* Para «Insertar»: el ejemplo cargado, si no se ha tocado. */
let loadedExample = null;
const currentExample = () => (loadedExample && JSON.stringify(S.circuit) === loadedExample.sig ? loadedExample.id : null);

function boot() {
  mountEmbedChrome();
  mountInsertButton(document.querySelector('.sim-tools'), { page: 'circuitos.html', getExample: currentExample });
  sch = createSchematic({ svg: $('#svgSch'), state: SCH, render, simulate });
  buildPalette();

  document.querySelectorAll('.sim-tab').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  $('#btnSelect').addEventListener('click', () => { S.mode2 = 'select'; S.armed = null; S.wireFrom = null; render(); });
  $('#btnWire').addEventListener('click', () => { S.mode2 = S.mode2 === 'wire' ? 'select' : 'wire'; S.armed = null; S.wireFrom = null; render(); });
  $('#btnRotate').addEventListener('click', rotateSel);
  $('#btnDelete').addEventListener('click', deleteSel);
  $('#btnClear').addEventListener('click', clearAll);
  $('#btnMeasures').addEventListener('click', () => {
    S.showMeasures = !S.showMeasures;
    $('#btnMeasures').classList.toggle('on', S.showMeasures);
    render();
  });

  /* CC / CA, frecuencia y eficaces o pico. */
  $('#caMode').addEventListener('click', e => {
    const b = e.target.closest('[data-mode]');
    if (!b || b.dataset.mode === S.mode) return;
    S.mode = b.dataset.mode;
    const host = $('#panelElem'); if (host) host.dataset.key = '';
    simulate();
  });
  const fi = $('#caFreq');
  fi.value = String(Number(S.freq.toPrecision(6)));
  fi.addEventListener('input', () => {
    let v;
    try { v = evaluate(fi.value).re; } catch (_) { v = NaN; }
    if (v > 0 && isFinite(v)) { S.freq = v; fi.classList.remove('bad'); simulate(); }
    else fi.classList.add('bad');
  });
  const pk = $('#caPeak');
  pk.value = S.peak ? 'peak' : 'rms';
  pk.addEventListener('change', () => {
    S.peak = pk.value === 'peak';
    const host = $('#panelElem'); if (host) host.dataset.key = '';
    simulate();
  });

  /* Nodos: pulsar uno pide su Thévenin respecto a tierra. */
  const nodes = $('#panelNodes');
  const pickNode = li => {
    const n = Number(li.dataset.node);
    if (!(n > 0)) return;
    S.thev = { kind: 'node', id: n };
    render();
  };
  nodes.addEventListener('click', e => { const li = e.target.closest('[data-node]'); if (li) pickNode(li); });
  nodes.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const li = e.target.closest('[data-node]');
    if (li) { e.preventDefault(); pickNode(li); }
  });
  $('#btnThevClose').addEventListener('click', () => { S.thev = null; render(); });

  /* Fasores. */
  $('#fasKind').addEventListener('click', e => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    S.phasorKind = b.dataset.kind;
    $('#fasKind').querySelectorAll('[data-kind]').forEach(x => {
      x.classList.toggle('on', x === b);
      x.setAttribute('aria-checked', String(x === b));
    });
    render();
  });
  $('#fasLegend').addEventListener('change', e => {
    const cb = e.target.closest('input[data-id]');
    if (!cb) return;
    if (cb.checked) S.hidden.delete(cb.dataset.id); else S.hidden.add(cb.dataset.id);
    render();
  });

  /* Bode: la salida y el rango piden un recálculo. */
  $('#bodeOut').addEventListener('change', e => { bodeOutSel = e.target.value; render(); });
  ['#bodeFrom', '#bodeTo'].forEach(s => $(s).addEventListener('input', () => render()));

  /* Calculadora. */
  /* Cuadripolo (V5.08): las cuatro casillas aceptan cualquier expresión de
     la calculadora, así que 4/3 o j10 valen igual que 10. */
  const runCuadripolo = () => {
    const out = $('#qpOut');
    if (!out) return;
    const lee = id => {
      const el = document.getElementById(id);
      if (!el) return null;
      try { return evaluate(el.value, { f: S.freq, ans: S.ans }); }
      catch (_) { return null; }
    };
    const v = ['qpA', 'qpB', 'qpC', 'qpD'].map(lee);
    const zl = lee('qpZL');
    if (v.some(x => !x) || !zl) {
      out.className = 'ca-calc-out err';
      out.textContent = t('Revisa los números: alguno no se entiende.');
      return;
    }
    const r = desdeABCD(v[0], v[1], v[2], v[3]);
    const rc = conCarga(r.abcd, zl);
    const fila = (rot, arr) => arr
      ? `<div class="ca-row"><span>${rot}</span><b>${arr.map(x => fmtRect(x, '')).join(' · ')}</b></div>`
      : `<div class="ca-row"><span>${rot}</span><b>${t('no existe para esta red')}</b></div>`;
    out.className = 'ca-calc-out ok';
    out.innerHTML =
      fila('Z', r.z) +
      fila('Y', r.y) +
      fila('h', r.h) +
      `<div class="ca-row"><span>${t('Recíproca')}</span><b>${esReciproco(r.abcd) ? t('sí') : t('no')}</b></div>` +
      `<div class="ca-row"><span>${t('Simétrica')}</span><b>${esSimetrico(r.abcd) ? t('sí') : t('no')}</b></div>` +
      `<div class="ca-row pow"><span>${t('Zin con la carga')}</span><b>${fmtRect(rc.zin, 'Ω')}</b></div>`;
  };
  /* Polos y ceros (V5.12): coeficientes separados por comas, de mayor a
     menor grado. Se dice dónde caen, si es estable y H(jω) a la frecuencia
     del análisis, que es la relación con el fasor. */
  const runLaplace = () => {
    const out = $('#lapOut');
    if (!out) return;
    const lee = id => {
      const el = document.getElementById(id);
      if (!el) return null;
      const partes = el.value.split(/[,;\s]+/).filter(x => x.length);
      const nums = partes.map(Number);
      return nums.length && nums.every(Number.isFinite) ? nums : null;
    };
    const num = lee('lapNum'), den = lee('lapDen');
    if (!num || !den) {
      out.className = 'ca-calc-out err';
      out.textContent = t('Revisa los coeficientes: van separados por comas.');
      return;
    }
    const { polos, ceros } = polosYCeros(num, den);
    const fmt = arr => arr.length ? arr.map(z => fmtRect(z, '', 4)).join(' · ') : '—';
    const est = esEstable(polos);
    const h = respuestaEnFrecuencia(num, den, 2 * Math.PI * S.freq);
    out.className = 'ca-calc-out ok';
    out.innerHTML =
      `<div class="ca-row"><span>${t('Polos')}</span><b>${fmt(polos)}</b></div>` +
      `<div class="ca-row"><span>${t('Ceros')}</span><b>${fmt(ceros)}</b></div>` +
      `<div class="ca-row"><span>${t('Estable')}</span><b>${est ? t('sí') : t('no')} · ${t('margen')} ${si(margen(polos), '')}</b></div>` +
      (den.length === 3 ? `<div class="ca-row"><span>${t('Amortiguamiento')}</span><b>${t(amortiguamiento(den).split(' (')[0])}</b></div>` : '') +
      `<div class="ca-row pow"><span>${t('H(jω) a {f}', { f: si(S.freq, 'Hz') })}</span><b>${fmtRect(h, '', 4)}</b></div>`;
  };
  /* Las ocho plantillas de filtro (V5.13) rellenan N(s) y D(s) con sus
     coeficientes: es la forma de que estén a mano sin saberse las fórmulas. */
  const lapSel = $('#lapPlantilla');
  if (lapSel) {
    lapSel.innerHTML = `<option value="">—</option>` +
      PLANTILLAS.map(p => `<option value="${p.id}">${t(p.nombre)}</option>`).join('');
    lapSel.addEventListener('change', () => {
      if (!lapSel.value) return;
      const r = plantilla(lapSel.value);
      if (!r) return;
      const num = $('#lapNum'), den = $('#lapDen');
      if (num) num.value = r.num.join(', ');
      if (den) den.value = r.den.join(', ');
      runLaplace();
    });
  }
  const lapGo = $('#lapGo');
  if (lapGo) lapGo.addEventListener('click', runLaplace);
  if (lapGo) runLaplace();

  /* «Cómo se resuelve» (V5.15): los cinco pasos del circuito de la hoja, con
     los números puestos. Es el mismo motor con `trace`, no otra cuenta. */
  const runExplain = () => {
    const out = $('#explOut');
    if (!out) return;
    const ex = explicar(S.circuit, { mode: S.mode, freq: S.freq, peak: S.peak });
    if (!ex.ok) {
      out.className = 'ca-calc-out err';
      out.textContent = t(ERRORS[ex.error] || ERRORS.singular);
      return;
    }
    out.className = 'ca-calc-out ok';
    out.innerHTML = ex.pasos.map(p =>
      `<div class="ca-row"><span>${p.n}. ${t(p.titulo)}</span></div>` +
      p.lineas.map(l => `<div class="ca-row"><b style="text-align:left">${esc(l)}</b></div>`).join('')
    ).join('');
  };
  const explGo = $('#explGo');
  if (explGo) explGo.addEventListener('click', runExplain);

  /* Exportar (V5.21). La descarga la hace el navegador; el archivo lo
     construye `exportar.js`, que es puro y por eso se puede probar. */
  const descargar = (nombre, datos, tipo) => {
    const out = $('#expOut');
    try {
      const blob = new Blob([datos], { type: tipo });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      if (out) out.textContent = t('Descargado: {n}', { n: nombre });
    } catch (_) {
      /* Sin descargas (por ejemplo, incrustado en otra web): se dice en vez
         de fallar en silencio. */
      if (out) out.textContent = t('Este navegador no permite descargar desde aquí.');
    }
  };
  /* F1.17 · exportar (D-19). Un solo botón, tres casillas y «Todo en un PDF»,
     igual que en los otros tres entornos. Aquí el «montaje» no es una placa:
     es el esquema con el nombre y la tensión de cada nodo, que es lo que el
     análisis sabe y el dibujo no enseña. */
  const tensionDeNodo = n => (S.ana && S.ana.v ? (Number(S.ana.v[n]) || 0) : null);
  const vistaConNodos = () => svgConNodos($('#svgSch'), S.circuit, {
    nodos: S.ana && S.ana.nets ? S.ana.nets.of : null,
    tension: tensionDeNodo,
    modo: S.mode
  });
  const csvDeAnalisis = () => aCSV(S.circuit, S.ana || analyze(S.circuit, opts()));
  /* Asa de sonda: la vista con sus nodos se comprueba por lo que dibuja
     (cuántas etiquetas y con qué texto), que es lo único que un PNG no deja
     leer desde la sonda. */
  window.__bwan = { conNodos: vistaConNodos, csv: csvDeAnalisis };

  /* La hoja: esquema, vista con sus nodos y tabla de V, I, Z y fase. */
  const hojaAnalisis = async () => {
    const hojas = [];
    const sub = t('{k} nodos · {modo}', { k: S.ana && S.ana.nets ? S.ana.nets.count : 0, modo: S.mode === 'dc' ? t('CC') : t('CA') });
    const sch = await rasterize($('#svgSch'), 2);
    hojas.push({ canvas: componerPagina({ imagen: sch.canvas, w: sch.w, h: sch.h, titulo: t('Esquema'), subtitulo: sub }), width: A4_W, height: A4_H });
    const nodos = await rasterize(vistaConNodos(), 2);
    hojas.push({ canvas: componerPagina({ imagen: nodos.canvas, w: nodos.w, h: nodos.h, titulo: t('Vista con sus nodos'), subtitulo: sub }), width: A4_W, height: A4_H });
    const lineas = csvDeAnalisis().replace(/^\uFEFF/, '').trimEnd().split('\r\n');
    for (const c of componerPaginaTexto({ lineas, titulo: t('V, I, Z y fase') })) {
      hojas.push({ canvas: c, width: A4_W, height: A4_H });
    }
    return buildPdf(hojas, { quality: 0.92 });
  };

  /* El netlist para ngspice no es una de las tres cosas de D-19: sigue con su
     botón, y con el mismo nombre de siempre. */
  const expAc = $('#expAc');
  if (expAc) expAc.addEventListener('click', () => {
    const [a, b] = bodeRange() || [1, 1e6];
    descargar('breadwire.ac.cir', aNetlist(S.circuit, { freq: S.freq, from: a, to: b, points: 100 }), 'text/plain;charset=utf-8');
  });

  const bExport = $('#btnExport');
  if (bExport) bExport.addEventListener('click', () => {
    const out = $('#expOut');
    abrirExportar({
      entorno: 'analisis',
      subtitulo: t('Esquema, vista con sus nodos y tabla del circuito.'),
      pista: {
        montaje: t('El esquema con el nombre y la tensión de cada nodo.'),
        tabla: t('V, I, Z y fase de cada pieza.')
      },
      alExportar: async sel => {
        try {
          await entregarSeleccion({
            entorno: 'analisis',
            sel,
            decir: msg => { if (out) out.textContent = msg; },
            partes: {
              esquema: () => $('#svgSch'),
              montaje: () => ({ svg: vistaConNodos() }),
              tabla: () => csvDeAnalisis(),
              hoja: () => hojaAnalisis()
            }
          });
        } catch (err) {
          if (out) out.textContent = t('No se pudo exportar: {msg}', { msg: err.message });
        }
      }
    });
  });

  const qpGo = $('#qpGo');
  if (qpGo) qpGo.addEventListener('click', runCuadripolo);
  if (qpGo) runCuadripolo();
  const cur = $('#bodeCur');
  if (cur) cur.addEventListener('input', pintarCursor);

  $('#calcGo').addEventListener('click', runCalc);
  $('#calcIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runCalc(); } });
  $('#calcChips').addEventListener('click', e => {
    const b = e.target.closest('[data-ex]');
    if (!b) return;
    $('#calcIn').value = b.dataset.ex;
    runCalc();
  });
  $('#calcHist').addEventListener('click', e => {
    const b = e.target.closest('[data-h]');
    if (!b) return;
    const h = calcHistory[Number(b.dataset.h)];
    if (h) { $('#calcIn').value = h.src; $('#calcIn').focus(); }
  });
  $('#calcIns').addEventListener('click', e => {
    const b = e.target.closest('[data-ins]');
    if (!b) return;
    const inp = $('#calcIn');
    const s0 = inp.selectionStart ?? inp.value.length, s1 = inp.selectionEnd ?? s0;
    inp.value = inp.value.slice(0, s0) + b.dataset.ins + inp.value.slice(s1);
    inp.focus();
    inp.setSelectionRange(s0 + b.dataset.ins.length, s0 + b.dataset.ins.length);
  });
  ['#zKind', '#zVal', '#zFreq'].forEach(s => $(s).addEventListener('input', runElemZ));
  $('#zFreq').value = String(S.freq);
  runElemZ();

  /* Ejemplos. */
  const sel = $('#exampleSel');
  sel.innerHTML = `<option value="">${t('Elige…')}</option>` + EXAMPLES.map(e =>
    `<option value="${e.id}">${e.mode === 'ac' ? t('CA') : t('CC')} · ${t(e.name)}</option>`).join('');
  sel.addEventListener('change', () => { if (sel.value) loadExample(sel.value); });
  const pedido = new URLSearchParams(location.search).get('ejemplo');
  if (pedido && EXAMPLES.some(e => e.id === pedido)) {
    history.replaceState(null, '', location.pathname);
    (async () => {
      if (!SAVED || await askConfirm(t('Se reemplazará el proyecto que tienes abierto. ¿Continuar?'))) {
        loadExample(pedido);
        sel.value = pedido;
      }
    })();
  }

  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag) || S.view !== 'sch') return;
    /* Con Ctrl, Alt o Meta no se toca nada: pulsar Ctrl+R con una pieza
       marcada la giraba, porque `e.key` sigue siendo «r». Un atajo de una
       letra no puede dispararse con un modificador puesto. */
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); rotateSel(); }
    else if (e.key === 'Escape') { S.wireFrom = null; S.armed = null; S.sel = null; render(); }
    else if (e.key === 'v' || e.key === 'V') { S.mode2 = 'select'; S.armed = null; render(); }
    else if (e.key === 'w' || e.key === 'W') { S.mode2 = 'wire'; S.armed = null; S.wireFrom = null; render(); }
  });
  window.addEventListener('pagehide', persistNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persistNow(); });

  simulate();
  setView('sch');
  persistNow();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
