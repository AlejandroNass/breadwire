import { G } from './config.js';
import { canvasWrap, svg } from './dom.js';
import { state } from './state.js';
import { clamp } from './wiring.js';

/* ============================================================
   Zoom y mano (pan) del esquema
   ============================================================ */
export const MIN_ZOOM = 0.25, MAX_ZOOM = 5, ZOOM_STEP = 1.1;
/* Paso de las lupas: 10 puntos porcentuales exactos (100 % → 110 % → …),
   no un 10 % del valor actual (que a 400 % serían 40 puntos). La rueda
   del ratón sigue siendo multiplicativa para que el gesto sea suave. */
export const ZOOM_PCT_STEP = 0.1;

/* Ventana base visible a zoom 100% (en unidades del esquema) */
export const BASE_W = 960, BASE_H = 640;

export function applyView() {
  const vw = BASE_W / state.sZoom, vh = BASE_H / state.sZoom;
  svg.setAttribute('viewBox', `${state.vx} ${state.vy} ${vw} ${vh}`);
  const grid = svg.querySelector('.gridrect');
  if (grid) {
    const m = 2000;
    grid.setAttribute('x', state.vx - m);
    grid.setAttribute('y', state.vy - m);
    grid.setAttribute('width', vw + m * 2);
    grid.setAttribute('height', vh + m * 2);
  }
  const lbl = document.getElementById('zoomLevel');
  if (lbl) lbl.textContent = Math.round(state.sZoom * 100) + '%';
}

export function zoomAtPoint(clientX, clientY, factor) {
  const r = svg.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return;
  const mx = (clientX - r.left) / r.width;
  const my = (clientY - r.top) / r.height;
  const newZoom = clamp(state.sZoom * factor, MIN_ZOOM, MAX_ZOOM);
  const px = state.vx + mx * (BASE_W / state.sZoom);
  const py = state.vy + my * (BASE_H / state.sZoom);
  state.vx = px - mx * (BASE_W / newZoom);
  state.vy = py - my * (BASE_H / newZoom);
  state.sZoom = newZoom;
  applyView();
}

export function zoomAtCenter(factor) {
  const r = canvasWrap.getBoundingClientRect();
  zoomAtPoint(r.left + r.width / 2, r.top + r.height / 2, factor);
}

/* Suma (o resta) puntos porcentuales de zoom sobre el centro: es lo que
   hacen las dos lupas, para que el rótulo avance de 10 en 10. */
export function zoomByPercent(delta) {
  const target = clamp(state.sZoom + delta, MIN_ZOOM, MAX_ZOOM);
  if (Math.abs(target - state.sZoom) < 1e-9) return;
  zoomAtCenter(target / state.sZoom);
}

export function resetView() {
  state.sZoom = 1;
  if (state.comps.length || state.wires.length) {
    const xs = [], ys = [];
    state.comps.forEach(c => { xs.push(c.x * G); ys.push(c.y * G); });
    state.wires.forEach(w => w.pts.forEach(p => { xs.push(p.x * G); ys.push(p.y * G); }));
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const pad = 60;
    const vw = (maxX - minX) + pad * 2, vh = (maxY - minY) + pad * 2;
    const fit = clamp(Math.min(BASE_W / vw, BASE_H / vh), MIN_ZOOM, MAX_ZOOM);
    state.sZoom = fit;
    state.vx = ((minX + maxX) / 2) - (BASE_W / fit) / 2;
    state.vy = ((minY + maxY) / 2) - (BASE_H / fit) / 2;
  } else {
    state.vx = 0; state.vy = 0;
  }
  applyView();
}

/* ------------------------------------------------------------
   Zoom a una zona (la cuarta lupa)
   ------------------------------------------------------------
   Se elige la zona arrastrando un recuadro sobre el lienzo. El recuadro
   lo pinta el div `#zoomAreaRect` (fuera del SVG) para no reconstruir el
   lienzo entero en cada movimiento; aquí solo queda pasar ese rectángulo
   de píxeles a coordenadas del esquema y encajarlo.
   ------------------------------------------------------------ */

/* Pasa un punto de la ventana a coordenadas del esquema usando el
   viewBox vigente (no cambia mientras se arrastra). */
export function clientToView(clientX, clientY) {
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  if (!r.width || !r.height || !vb) return { x: 0, y: 0 };
  return {
    x: vb.x + (clientX - r.left) / r.width * vb.width,
    y: vb.y + (clientY - r.top) / r.height * vb.height
  };
}

/* Encaja el rectángulo (coordenadas del esquema) en la ventana. */
export function zoomToViewRect(x0, y0, x1, y1) {
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
  if (w <= 0 || h <= 0) return false;
  const z = clamp(Math.min(BASE_W / w, BASE_H / h) * 0.94, MIN_ZOOM, MAX_ZOOM);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  state.sZoom = z;
  state.vx = cx - (BASE_W / z) / 2;
  state.vy = cy - (BASE_H / z) / 2;
  applyView();
  return true;
}

/* Enciende y apaga el modo «zoom a una zona»: el botón se marca, el
   cursor pasa a cruz y el lienzo deja de responder a las herramientas
   hasta que se elige la zona o se cancela con Esc. */
export function setZoomMode(on) {
  state.zoomMode = !!on;
  const btn = document.getElementById('zoomArea');
  if (btn && btn.classList) btn.classList.toggle('on', state.zoomMode);
  const el = rootClass();
  if (el) el.classList.toggle('bw-zooming', state.zoomMode);
}

export function setPanMode(on) {
  state.sPanMode = on;
  canvasWrap.style.cursor = on ? 'grab' : '';
}

/* Doble clic en el fondo: enciende y apaga el modo mover. Sustituye al
   botón «Mano» de la barra, que ya no existe. */
export function togglePanMode() { setPanMode(!state.sPanMode); }

/* ============================================================
   Gesto en curso
   ------------------------------------------------------------
   Mientras se arrastra o se hace zoom el fondo del lienzo cambia en
   cada frame, así que el `backdrop-filter` del vidrio flotante
   tendría que recomponerse entero cada vez. Durante el gesto se
   marca <html> con `bw-moving` y css/theme.css apaga el desenfoque;
   al soltar, vuelve el cristal.
   ============================================================ */
let moveTimer = 0;
function rootClass() {
  const el = document.documentElement;
  return el && el.classList ? el : null;
}
export function setMoving(on) {
  const el = rootClass();
  if (!el) return;
  clearTimeout(moveTimer);
  if (on) el.classList.add('bw-moving');
  else moveTimer = setTimeout(() => el.classList.remove('bw-moving'), 140);
}
/* Para gestos cortos y repetidos (rueda del ratón): se enciende y se
   apaga solo cuando pasa un momento sin nuevos eventos. */
export function bumpMoving() {
  const el = rootClass();
  if (!el) return;
  el.classList.add('bw-moving');
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => el.classList.remove('bw-moving'), 140);
}

export function initViewport() {
  applyView();

  /* El cursor de cruz mientras se elige la zona lo pone css/theme.css
     sobre `.canvas-zoom-target`. */
  if (svg.classList) svg.classList.add('canvas-zoom-target');

  canvasWrap.addEventListener('wheel', e => {
    e.preventDefault();
    bumpMoving();
    const factor = e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
    zoomAtPoint(e.clientX, e.clientY, factor);
  }, { passive: false });

  /* Mover la vista: botón central, botón derecho o botón izquierdo con el
     modo mano activo. El izquierdo, sin modo mano, queda libre para
     seleccionar y colocar (lo lleva el listener de #svg). */
  canvasWrap.addEventListener('mousedown', e => {
    const isMiddle = e.button === 1;
    const isRight = e.button === 2;
    const isLeft = e.button === 0 && state.sPanMode;
    if (!isMiddle && !isRight && !isLeft) return;
    e.preventDefault();
    e.stopPropagation();
    state.sPanDrag = { x: e.clientX, y: e.clientY, vx0: state.vx, vy0: state.vy };
    canvasWrap.style.cursor = 'grabbing';
    setMoving(true);
  }, true);

  /* El clic derecho mueve la vista, así que no debe abrir el menú del
     navegador encima del lienzo. */
  canvasWrap.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('mousemove', e => {
    if (!state.sPanDrag) return;
    const r = svg.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    state.vx = state.sPanDrag.vx0 - (e.clientX - state.sPanDrag.x) / r.width * (BASE_W / state.sZoom);
    state.vy = state.sPanDrag.vy0 - (e.clientY - state.sPanDrag.y) / r.height * (BASE_H / state.sZoom);
    applyView();
  });

  window.addEventListener('mouseup', () => {
    if (!state.sPanDrag) return;
    state.sPanDrag = null;
    canvasWrap.style.cursor = state.sPanMode ? 'grab' : '';
    setMoving(false);
  });

  /* Doble clic en el fondo: entra y sale del modo mover (el botón
     «Mano» se retiró de la barra). Sobre un componente no hace nada. */
  canvasWrap.addEventListener('dblclick', e => {
    const t = e.target;
    if (t && typeof t.closest === 'function' && (t.closest('[data-comp]') || t.closest('[data-wire]'))) return;
    e.preventDefault();
    togglePanMode();
  });

  bindZoomHold(document.getElementById('zoomIn'), () => zoomByPercent(ZOOM_PCT_STEP));
  bindZoomHold(document.getElementById('zoomOut'), () => zoomByPercent(-ZOOM_PCT_STEP));
  document.getElementById('zoomFit').addEventListener('click', resetView);
  document.getElementById('zoomArea').addEventListener('click', () => setZoomMode(!state.zoomMode));
}

/* Una lupa que se mantiene pulsada sigue acercando o alejando: un primer
   paso inmediato y, tras una pausa corta, un paso cada 70 ms. La
   repetición se encadena con setTimeout en vez de setInterval para no
   depender de nada que el DOM simulado de los tests no traiga. */
const HOLD_DELAY = 300, HOLD_REPEAT = 70;
function bindZoomHold(btn, step) {
  if (!btn) return;
  let timer = 0;
  const stop = () => { clearTimeout(timer); timer = 0; };
  const tick = () => { step(); timer = setTimeout(tick, HOLD_REPEAT); };
  btn.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    e.preventDefault();
    stop();
    step();
    timer = setTimeout(tick, HOLD_DELAY);
  });
  btn.addEventListener('mouseup', stop);
  btn.addEventListener('mouseleave', stop);
  btn.addEventListener('blur', stop);
  window.addEventListener('mouseup', stop);
}
