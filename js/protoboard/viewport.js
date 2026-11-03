import { MAX_ZOOM, MIN_ZOOM, P } from './config.js';
import { canvasInner, canvasWrap, svg } from './dom.js';
import { boardBounds } from './geometry.js';
import { state } from './state.js';

export function updateZoomLabel() {
  const lbl = document.getElementById('zoomLevel');
  if (lbl) lbl.textContent = Math.round(state.zoomLevel * 100) + '%';
}

export function applyTransform() {
  canvasInner.style.transform = `translate(${state.panOffset.x}px, ${state.panOffset.y}px) scale(${state.zoomLevel})`;
}

export function setZoomAt(clientX, clientY, newZoom) {
  newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
  if (Math.abs(newZoom - state.zoomLevel) < 1e-6) return;
  const rect = canvasWrap.getBoundingClientRect();
  const cx = clientX - rect.left;
  const cy = clientY - rect.top;
  const cs = getComputedStyle(canvasInner);
  const padL = parseFloat(cs.paddingLeft) || 0;
  const padT = parseFloat(cs.paddingTop) || 0;
  const px = (cx - state.panOffset.x) / state.zoomLevel - padL;
  const py = (cy - state.panOffset.y) / state.zoomLevel - padT;
  state.zoomLevel = newZoom;
  state.panOffset.x = cx - (padL + px) * state.zoomLevel;
  state.panOffset.y = cy - (padT + py) * state.zoomLevel;
  applyTransform();
  updateZoomLabel();
}

export function zoomAtCenter(factor) {
  const rect = canvasWrap.getBoundingClientRect();
  setZoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, state.zoomLevel * factor);
}

/* Suma (o resta) puntos porcentuales de zoom sobre el centro: es lo que
   hacen las dos lupas, para que el rótulo avance de 10 en 10. */
export function zoomByPercent(delta) {
  const rect = canvasWrap.getBoundingClientRect();
  const target = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.zoomLevel + delta));
  if (Math.abs(target - state.zoomLevel) < 1e-6) return;
  setZoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, target);
}

export function centerView() {
  const vw = canvasWrap.clientWidth;
  const vh = canvasWrap.clientHeight;
  if (!state.board) return;
  const cs = getComputedStyle(canvasInner);
  const padL = parseFloat(cs.paddingLeft) || 0;
  const padT = parseFloat(cs.paddingTop) || 0;
  const bounds = { ...boardBounds() };
  /* Las fuentes (pilas, fuentes de corriente) viven FUERA de la placa:
     con solo la placa en el encuadre, la pila y sus cables quedaban
     cortados por el borde al abrir la vista. Se suman a la caja. */
  for (const g of svg.querySelectorAll('.battery-group')) {
    let bb = null;
    try { bb = g.getBBox(); } catch (_) {}
    if (!bb || !bb.width) continue;
    bounds.left = Math.min(bounds.left, bb.x);
    bounds.right = Math.max(bounds.right, bb.x + bb.width);
    bounds.top = Math.min(bounds.top, bb.y);
    bounds.bottom = Math.max(bounds.bottom, bb.y + bb.height);
  }
  const boardW = bounds.right - bounds.left;
  const boardH = bounds.bottom - bounds.top;
  /* El encuadre puede bajar de `MIN_ZOOM`: ese tope es del zoom a mano (las
     lupas y la rueda), lo que impedía que el mando se quedara en una vista
     inservible. Encuadrar es otra cosa —«que se vea todo»—, y con el
     Arduino a su tamaño de ficha el montaje de 63 columnas pide un 15 % en
     un móvil de 375 px. Con el tope, el encuadre se quedaba en el 25 % y el
     Arduino salía cortado por la izquierda: se veía la mitad del montaje
     sin que nadie lo hubiera pedido. */
  const fit = Math.min(MAX_ZOOM, Math.min((vw - 36) / boardW, (vh - 36) / boardH));
  state.zoomLevel = Math.max(0.05, fit);
  updateZoomLabel();
  const cxLocal = padL + (bounds.left + bounds.right) / 2;
  const cyLocal = padT + (bounds.top + bounds.bottom) / 2;
  state.panOffset.x = vw / 2 - cxLocal * state.zoomLevel;
  state.panOffset.y = vh / 2 - cyLocal * state.zoomLevel;
  applyTransform();
}

export function setPanMode(on) {
  state.panMode = on;
  canvasWrap.style.cursor = on ? 'grab' : '';
  canvasWrap.style.userSelect = on ? 'none' : '';
}

export function togglePanMode() { setPanMode(!state.panMode); }

/* ------------------------------------------------------------
   Zoom a una zona (la cuarta lupa)
   ------------------------------------------------------------
   Se elige la zona arrastrando un recuadro sobre la placa; al soltar,
   ese rectángulo pasa a ocupar la ventana. `x`/`y`/`w`/`h` van en
   coordenadas locales de #canvasWrap (las mismas que usa setZoomAt).
   ------------------------------------------------------------ */
export function zoomToRect(x, y, w, h) {
  const vw = canvasWrap.clientWidth || canvasWrap.getBoundingClientRect().width;
  const vh = canvasWrap.clientHeight || canvasWrap.getBoundingClientRect().height;
  if (!vw || !vh || w <= 0 || h <= 0) return false;
  const z2 = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.zoomLevel * Math.min(vw / w, vh / h) * 0.96));
  const rect = canvasWrap.getBoundingClientRect();
  /* Primero se cambia el zoom manteniendo fijo el centro del recuadro
     (setZoomAt) y después se traslada la vista para llevar ese mismo
     centro al centro de la ventana: la transformación es un
     translate+scale puro, así que basta con sumar la diferencia. */
  setZoomAt(rect.left + x + w / 2, rect.top + y + h / 2, z2);
  state.panOffset.x += vw / 2 - (x + w / 2);
  state.panOffset.y += vh / 2 - (y + h / 2);
  applyTransform();
  updateZoomLabel();
  return true;
}

/* Enciende y apaga el modo «zoom a una zona»: el botón se marca, el
   cursor pasa a cruz y el lienzo deja de responder a los clics hasta
   que se elige la zona o se cancela con Esc. */
export function setZoomMode(on) {
  state.zoomMode = !!on;
  const btn = document.getElementById('zoomArea');
  if (btn && btn.classList) btn.classList.toggle('on', state.zoomMode);
  const el = rootClass();
  if (el) el.classList.toggle('bw-zooming', state.zoomMode);
}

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
  /* El cursor de cruz mientras se elige la zona lo pone css/theme.css
     sobre `.canvas-zoom-target`. */
  if (canvasWrap.classList) canvasWrap.classList.add('canvas-zoom-target');

  /* Mover la vista: botón central, botón derecho o botón izquierdo con el
     modo mano activo. El izquierdo, sin modo mano, queda libre para
     seleccionar cables, componentes y fuentes. */
  canvasWrap.addEventListener('mousedown', e => {
    const isMiddle = e.button === 1;
    const isRight = e.button === 2;
    const isLeft = e.button === 0 && state.panMode;
    if (!isMiddle && !isRight && !isLeft) return;
    e.preventDefault();
    e.stopPropagation();
    state.panDrag = { x: e.clientX, y: e.clientY, ox: state.panOffset.x, oy: state.panOffset.y };
    canvasWrap.style.cursor = 'grabbing';
    setMoving(true);
  }, true);

  /* El clic derecho mueve la vista, así que no debe abrir el menú del
     navegador encima de la protoboard. */
  canvasWrap.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('mousemove', e => {
    if (!state.panDrag) return;
    state.panOffset.x = state.panDrag.ox + (e.clientX - state.panDrag.x);
    state.panOffset.y = state.panDrag.oy + (e.clientY - state.panDrag.y);
    applyTransform();
  });

  window.addEventListener('mouseup', () => {
    if (!state.panDrag) return;
    state.panDrag = null;
    canvasWrap.style.cursor = state.panMode ? 'grab' : '';
    setMoving(false);
  });

  /* --- Gesto táctil: un dedo mueve, dos dedos acercan ---
     En un ratón la vista se mueve con el botón central o el derecho, y en
     una tableta no hay ninguno de los dos: sin esto la placa no se puede
     recorrer con el dedo. Se usan eventos `touch` y no `pointer` porque
     hace falta saber **cuántos dedos** hay a la vez, y `pointer` los
     reparte en eventos sueltos.

     El lienzo lleva `touch-action:none` en css/protoboard.css, así que el
     navegador no se queda el gesto para hacer scroll ni zoom de página.
     El toque **sin** arrastrar no se intercepta: sigue sirviendo para
     seleccionar un cable o una fuente, porque los eventos de ratón
     compatibles llegan igual. */
  const UMBRAL_ARRASTRE = 6;   // px: por debajo de esto sigue siendo un toque

  let gesto = null;

  const separacion = (a, c) => Math.hypot(a.clientX - c.clientX, a.clientY - c.clientY);

  canvasWrap.addEventListener('touchstart', e => {
    if (!e.touches || !e.touches.length) return;
    if (e.touches.length === 1) {
      const t = e.touches[0];
      gesto = { modo: 'mover', x: t.clientX, y: t.clientY,
        ox: state.panOffset.x, oy: state.panOffset.y, movido: false };
    } else if (e.touches.length >= 2) {
      gesto = { modo: 'pellizco', d0: separacion(e.touches[0], e.touches[1]),
        z0: state.zoomLevel };
      setMoving(true);
    }
  }, { passive: true });

  canvasWrap.addEventListener('touchmove', e => {
    if (!gesto || !e.touches) return;
    if (gesto.modo === 'mover' && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - gesto.x;
      const dy = t.clientY - gesto.y;
      if (!gesto.movido && Math.hypot(dx, dy) < UMBRAL_ARRASTRE) return;
      if (!gesto.movido) { gesto.movido = true; setMoving(true); }
      if (e.cancelable) e.preventDefault();
      state.panOffset.x = gesto.ox + dx;
      state.panOffset.y = gesto.oy + dy;
      applyTransform();
    } else if (gesto.modo === 'pellizco' && e.touches.length >= 2) {
      const d = separacion(e.touches[0], e.touches[1]);
      if (!gesto.d0 || !d) return;
      if (e.cancelable) e.preventDefault();
      const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      setZoomAt(mx, my, gesto.z0 * (d / gesto.d0));
    }
  }, { passive: false });

  /* Al levantar un dedo de los dos, el que queda sigue moviendo: si no, el
     gesto se queda muerto a mitad y hay que volver a empezar. */
  const finGesto = e => {
    if (!gesto) return;
    if (e.touches && e.touches.length === 1 && gesto.modo === 'pellizco') {
      const t = e.touches[0];
      gesto = { modo: 'mover', x: t.clientX, y: t.clientY,
        ox: state.panOffset.x, oy: state.panOffset.y, movido: true };
      return;
    }
    gesto = null;
    setMoving(false);
  };
  canvasWrap.addEventListener('touchend', finGesto, { passive: true });
  canvasWrap.addEventListener('touchcancel', finGesto, { passive: true });
}
