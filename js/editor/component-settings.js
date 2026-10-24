import { commit } from './actions.js';
import { PINOUTS } from './components.js';
import { t } from '../i18n.js';
import { renderCanvas } from './rendering.js';
import { state } from './state.js';

export function currentTransTarget() {
  if (state.tool === 'transistor') return { kind: 'new' };
  if (state.sel && state.sel.type === 'comp') {
    const c = state.comps.find(x => x.id === state.sel.id);
    if (c && c.type === 'transistor') return { kind: 'edit', c };
  }
  return null;
}

export function syncTransPanel() {
  const panel = document.getElementById('transPanel');
  if (!panel) return;
  const tgt = currentTransTarget();
  if (!tgt) { panel.hidden = true; return; }
  panel.hidden = false;
  const st = tgt.kind === 'new' ? state.transDefaults.subtype : (tgt.c.subtype || 'NPN');
  const pk = tgt.kind === 'new' ? state.transDefaults.package : (tgt.c.package || 'TO-92');
  const po = tgt.kind === 'new' ? state.transDefaults.pinout : (tgt.c.pinout || ['E', 'B', 'C']);
  document.getElementById('tpSubtype').value = st;
  document.getElementById('tpPackage').value = pk;
  document.getElementById('tpPinout').value = (po || []).join('-');
  document.getElementById('tpTitle').textContent = tgt.kind === 'new'
    ? t('Nuevo transistor — configuración')
    : t('Configurar {ref}', { ref: tgt.c.ref });
}

export function applyTransPanel() {
  const tgt = currentTransTarget();
  if (!tgt) return;
  const subtype = document.getElementById('tpSubtype').value;
  const pkg = document.getElementById('tpPackage').value;
  const pinout = document.getElementById('tpPinout').value.split('-');
  if (tgt.kind === 'new') {
    state.transDefaults = { subtype, package: pkg, pinout };
    renderCanvas();
  } else {
    tgt.c.subtype = subtype;
    tgt.c.package = pkg;
    tgt.c.pinout = pinout;
    tgt.c.pinoutCustomized = true;
    commit();
  }
}

/* ============================================================
   Resistencia: código de colores de 4 bandas
   ------------------------------------------------------------
   El panel se abre SOLO al seleccionar una resistencia YA colocada
   (antes se abría también al elegir la herramienta, y salía solo por ir
   a colocar una). Se rellena de dos maneras: con los cuatro selectores
   de bandas, o escribiendo el valor arriba («14000», «14k», «4k7»,
   «1M»), que reparte las bandas solo. La conversión valor ↔ bandas vive
   en translator.js (`WIREBOARD_RES.parseOhms` / `bandsForOhms`), junto
   al resto de la aritmética de la resistencia.
   ============================================================ */
export const RES = window.WIREBOARD_RES || { colors: [], tolerances: [] };

export const RES_DIGIT_COLORS = RES.colors.filter(c => c.digit >= 0);

export const RES_MULT_COLORS = RES.colors;
 // 220 Ω ±5%

export function resMultLabel(mult) {
  if (mult >= 1e9) return '×1G';
  if (mult >= 1e6) return '×' + (mult / 1e6) + 'M';
  if (mult >= 1e3) return '×' + (mult / 1e3) + 'k';
  return '×' + mult;
}

export function currentResTarget() {
  if (state.sel && state.sel.type === 'comp') {
    const c = state.comps.find(x => x.id === state.sel.id);
    if (c && c.type === 'resistor') return { kind: 'edit', c };
  }
  return null;
}

/* Escribe el valor de las bandas en el campo de texto, salvo mientras el
   usuario está tecleando en él: si no, le borraría lo que escribe. */
function syncResInput(bands) {
  const el = document.getElementById('resInput');
  if (!el || document.activeElement === el) return;
  const ohms = RES.valueOf ? RES.valueOf(bands) : null;
  el.value = ohms == null || !RES.format ? '' : RES.format(ohms);
  el.classList.remove('bad');
}

export function renderResReadout(b) {
  const sw = document.getElementById('resSwatch'), val = document.getElementById('resValue');
  if (!sw || !val) return;
  const hex = k => { const c = RES.colorOf ? RES.colorOf(k) : null; return c ? c.hex : '#7f8c8d'; };
  const tolIsNone = b.tol === 'sin';
  const tolStyle = tolIsNone ? 'background:transparent;border-style:dashed' : 'background:' + hex(b.tol);
  sw.innerHTML =
    `<i style="background:${hex(b.d1)}"></i>` +
    `<i style="background:${hex(b.d2)}"></i>` +
    `<i style="background:${hex(b.mult)}"></i>` +
    `<i style="${tolStyle}"></i>`;
  const ohms = RES.valueOf ? RES.valueOf(b) : null;
  const pct = RES.tolerancePct ? RES.tolerancePct(b) : null;
  val.textContent = ohms == null ? '—' : (RES.format(ohms) + (pct != null ? ' ±' + pct + '%' : ''));
  syncResInput(b);
}

export function syncResPanel() {
  const panel = document.getElementById('resPanel');
  if (!panel) return;
  const tgt = currentResTarget();
  if (!tgt) { panel.hidden = true; return; }
  panel.hidden = false;
  const b = tgt.c.bands || state.resDefaults;
  const title = document.getElementById('resTitle');
  if (title) title.textContent = t('Modificando {ref}', { ref: tgt.c.ref });
  document.getElementById('rb1').value = b.d1;
  document.getElementById('rb2').value = b.d2;
  document.getElementById('rb3').value = b.mult;
  document.getElementById('rb4').value = b.tol;
  renderResReadout(b);
}

export function applyResPanel() {
  const tgt = currentResTarget();
  if (!tgt) return;
  const b = {
    d1: document.getElementById('rb1').value,
    d2: document.getElementById('rb2').value,
    mult: document.getElementById('rb3').value,
    tol: document.getElementById('rb4').value
  };
  tgt.c.bands = b;
  commit();
  renderResReadout(b);
}

/* Valor escrito a mano → bandas. Se aplica en vivo (mientras se teclea)
   para que el dibujo y el valor de abajo vayan con la escritura; el
   texto del campo NO se reescribe aquí, solo al salir de él. */
export function applyResFromInput() {
  const el = document.getElementById('resInput');
  if (!el || !currentResTarget()) return;
  const ohms = RES.parseOhms ? RES.parseOhms(el.value) : null;
  const bands = ohms == null || !RES.bandsForOhms ? null : RES.bandsForOhms(ohms);
  el.classList.toggle('bad', !bands && !!el.value.trim());
  if (!bands) return;
  document.getElementById('rb1').value = bands.d1;
  document.getElementById('rb2').value = bands.d2;
  document.getElementById('rb3').value = bands.mult;
  applyResPanel();
}

/* Al salir del campo se normaliza: «145» pasa a ser «150 Ω», que es lo
   que las bandas de dos cifras pueden dar de verdad. */
export function normalizeResInput() {
  const el = document.getElementById('resInput');
  if (!el) return;
  const ohms = RES.parseOhms ? RES.parseOhms(el.value) : null;
  const bands = ohms == null || !RES.bandsForOhms ? null : RES.bandsForOhms(ohms);
  el.classList.toggle('bad', !bands && !!el.value.trim());
  if (!bands) return;
  el.value = RES.format(RES.valueOf(bands));
}

/* ============================================================
   LED: color del cuerpo
   ------------------------------------------------------------
   El LED lleva su color en el propio componente, igual que la
   resistencia lleva sus bandas. Sirve para que el dibujo se parezca
   al montaje real y, en proyectos como el medidor de desfase, para
   que el color sea la codificación de la máquina: cada color
   identifica un rango de desfase.
   ============================================================ */
export const LED = window.WIREBOARD_LED_COLORS || { list: [], defaultKey: 'rojo', colorOf: () => null };

export function currentLedTarget() {
  if (state.tool === 'led') return { kind: 'new' };
  if (state.sel && state.sel.type === 'comp') {
    const c = state.comps.find(x => x.id === state.sel.id);
    if (c && c.type === 'led') return { kind: 'edit', c };
  }
  return null;
}

export function renderLedReadout(key) {
  const sw = document.getElementById('ledSwatch'), val = document.getElementById('ledValue');
  if (!sw || !val) return;
  const c = LED.colorOf ? LED.colorOf(key) : null;
  sw.style.background = c ? c.hex : '#7f8c8d';
  val.textContent = c ? t(c.name) : '—';
}

export function syncLedPanel() {
  const panel = document.getElementById('ledPanel');
  if (!panel) return;
  const tgt = currentLedTarget();
  if (!tgt) { panel.hidden = true; return; }
  panel.hidden = false;
  const key = tgt.kind === 'new' ? state.ledDefaults.color : (tgt.c.color || state.ledDefaults.color);
  const title = document.getElementById('ledTitle');
  if (title) title.textContent = tgt.kind === 'new' ? t('Nuevo LED') : t('Modificando {ref}', { ref: tgt.c.ref });
  document.getElementById('ledColor').value = key;
  renderLedReadout(key);
}

export function applyLedPanel() {
  const tgt = currentLedTarget();
  if (!tgt) return;
  const color = document.getElementById('ledColor').value;
  if (tgt.kind === 'new') { state.ledDefaults = { color }; renderCanvas(); }
  else { tgt.c.color = color; commit(); }
  renderLedReadout(color);
}

export function initComponentSettings() {
  document.getElementById('tpPinout').innerHTML = PINOUTS.map(p => `<option value="${p}">${p}</option>`).join('');
  document.getElementById('tpSubtype').addEventListener('change', applyTransPanel);
  document.getElementById('tpPackage').addEventListener('change', applyTransPanel);
  document.getElementById('tpPinout').addEventListener('change', applyTransPanel);
  /* Las opciones de color se traducen al construirlas: el nombre del
     color es la clave del diccionario. */
  document.getElementById('rb1').innerHTML = RES_DIGIT_COLORS.map(c => `<option value="${c.key}">${c.digit} · ${t(c.name)}</option>`).join('');
  document.getElementById('rb2').innerHTML = RES_DIGIT_COLORS.map(c => `<option value="${c.key}">${c.digit} · ${t(c.name)}</option>`).join('');
  document.getElementById('rb3').innerHTML = RES_MULT_COLORS.map(c => `<option value="${c.key}">${t(c.name)} (${resMultLabel(c.mult)})</option>`).join('');
  document.getElementById('rb4').innerHTML = RES.tolerances.map(tol => `<option value="${tol.key}">${t(tol.name)}</option>`).join('');
  ['rb1', 'rb2', 'rb3', 'rb4'].forEach(id => document.getElementById(id).addEventListener('change', applyResPanel));
  /* El campo de valor rellena las bandas al teclear y se normaliza al
     salir (así «145» acaba enseñando «150 Ω», que es lo que dan dos
     cifras). */
  const resInput = document.getElementById('resInput');
  resInput.addEventListener('input', applyResFromInput);
  resInput.addEventListener('change', normalizeResInput);
  document.getElementById('ledColor').innerHTML = LED.list.map(c => `<option value="${c.key}">${t(c.name)}</option>`).join('');
  document.getElementById('ledColor').addEventListener('change', applyLedPanel);
}
