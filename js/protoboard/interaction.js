import { guideGo } from './assembly-guide.js';
import { ZOOM_PCT_STEP, ZOOM_STEP, isSourceType } from './config.js';
import { $multiBatNotice, $multiBatNoticeBody, $toast, canvasWrap, svg } from './dom.js';
import { renderBatteryLayer } from './external-components.js';
import { holeFromEvent, svgPoint } from './geometry.js';
import { applySelection, refreshView } from './highlighting.js';
import { loadStatusbarHidden, saveBatteryPositions, saveStatusbarHidden } from './persistence.js';
import { state } from './state.js';
import { bumpMoving, centerView, setPanMode, setZoomAt, setZoomMode, togglePanMode, zoomByPercent, zoomToRect } from './viewport.js';

export function showToast(msg, isErr) {
  $toast.textContent = msg;
  $toast.classList.toggle('err', !!isErr);
  $toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => $toast.classList.remove('show'), 2400);
}

export function updateMultiBatNotice() {
  if (!$multiBatNotice || !$multiBatNoticeBody) return;
  if (!state.lastTranslation) { $multiBatNotice.style.display = 'none'; return; }
  const sourceCount = state.lastTranslation.placements.filter(p => isSourceType(p.type)).length;

  if (sourceCount !== state.lastNoticeSourceCount) {
    state.noticeDismissed = false;
    state.lastNoticeSourceCount = sourceCount;
  }

  if (state.noticeDismissed || sourceCount <= 1) {
    if ($multiBatNotice.style.display !== 'none') $multiBatNotice.style.display = 'none';
    return;
  }

  const manualCount = Object.keys(state.batteryPositions).length;
  const head = state.rails
    ? `⚠ <b>${sourceCount} fuentes</b> · Desmarca <b>Rieles</b> para un montaje más limpio`
    : `⚠ <b>${sourceCount} fuentes</b> · Se apilan alrededor del tablero`;
  const sub = manualCount > 0
    ? `${manualCount} con posición manual · Pulsa "Reset fuentes" para volver al auto`
    : `Arrástralas para reubicarlas`;

  /* Los dos trozos llevan marcado interno y cifras, así que se traducen
     enteros (ver `data-i18n-html` en js/i18n.js).

     El HTML solo se reescribe si ha cambiado: `updateMultiBatNotice()`
     corre en cada `render()` (y por tanto en cada paso de zoom) y volver
     a asignar el mismo `innerHTML` dispara al observador de i18n y
     rehace el nodo sin motivo. Con la guarda, el aviso no se repinta si
     su contenido es idéntico, que es lo que evita el parpadeo. */
  const html = `<span data-i18n-html>${head}</span><span class="sub" data-i18n-html>${sub}</span>`;
  if ($multiBatNoticeBody.getAttribute('data-html') !== html) {
    $multiBatNoticeBody.setAttribute('data-html', html);
    $multiBatNoticeBody.innerHTML = html;
  }
  $multiBatNotice.style.display = 'block';
}

/* Aviso de «no hay circuito». Sustituye al texto que antes se pintaba
   encima de la placa: es un anuncio en la esquina que se retira con su ×
   y que vuelve cuando el tablero se queda sin circuito otra vez. */
export function updateEmptyNotice(isEmpty) {
  const box = document.getElementById('emptyNotice');
  if (!box) return;
  if (!isEmpty) state.emptyNoticeDismissed = false;
  box.style.display = (isEmpty && !state.emptyNoticeDismissed) ? 'block' : 'none';
}

export function initNotices() {
  document.getElementById('noticeClose').addEventListener('click', () => {
    state.noticeDismissed = true;
    if ($multiBatNotice) $multiBatNotice.style.display = 'none';
  });

  const emptyClose = document.getElementById('emptyNoticeClose');
  if (emptyClose) emptyClose.addEventListener('click', () => {
    state.emptyNoticeDismissed = true;
    const box = document.getElementById('emptyNotice');
    if (box) box.style.display = 'none';
  });

  /* La barra de información (estado del tablero + ayuda) lleva su propia ×
     y se recuerda para que no vuelva a aparecer en cada recarga. */
  const bar = document.getElementById('statusbar');
  const barClose = document.getElementById('statusbarClose');
  if (bar && barClose) {
    if (loadStatusbarHidden()) bar.style.display = 'none';
    barClose.addEventListener('click', () => {
      bar.style.display = 'none';
      saveStatusbarHidden(true);
    });
  }
}

export function initPointerInteraction() {
  svg.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (state.panMode) return;

    const batEl = e.target.closest('[data-battery]');
    if (batEl) {
      e.preventDefault();
      const ref = batEl.dataset.battery;
      const pt = svgPoint(e);
      if (!pt) return;
      const rect = batEl.querySelector('.bat-body') || batEl.querySelector('.psu-body') || batEl.querySelector('.mcu-board');
      if (!rect) return;
      const curX = parseFloat(rect.getAttribute('x')) + parseFloat(rect.getAttribute('width')) / 2;
      const curY = parseFloat(rect.getAttribute('y')) + parseFloat(rect.getAttribute('height')) / 2;
      state.batDrag = { ref, dx: pt.x - curX, dy: pt.y - curY, moved: false };
      return;
    }

    if (state.selectedJumper !== null || state.selectedSource !== null || state.selectedComp !== null) {
      state.selectedJumper = null;
      state.selectedSource = null;
      state.selectedComp = null;
      applySelection();
    }
    if (state.pinnedHole) { state.pinnedHole = null; refreshView(); }
    const h = holeFromEvent(e);
    if (h) { state.pinnedHole = h; refreshView(); }
  });

  svg.addEventListener('mousemove', e => {
    if (state.panMode || state.batDrag) return;
    const h = holeFromEvent(e);
    if ((h && h.id) !== (state.hoverHole && state.hoverHole.id)) { state.hoverHole = h; refreshView(); }
  });

  window.addEventListener('mousemove', e => {
    if (!state.batDrag) return;
    const pt = svgPoint(e);
    if (!pt) return;
    const nx = pt.x - state.batDrag.dx;
    const ny = pt.y - state.batDrag.dy;
    state.batteryPositions[state.batDrag.ref] = { x: nx, y: ny };
    state.batDrag.moved = true;
    renderBatteryLayer();
  });

  svg.addEventListener('mouseleave', () => {
    if (state.panMode || state.batDrag) return;
    if (state.hoverHole) { state.hoverHole = null; refreshView(); }
  });

  window.addEventListener('mouseup', () => {
    if (state.batDrag) {
      if (state.batDrag.moved) {
        saveBatteryPositions();
        updateMultiBatNotice();
        applySelection();
        state.batDragJustEnded = true;
        setTimeout(() => { state.batDragJustEnded = false; }, 80);
      }
      state.batDrag = null;
    }
  });

  svg.addEventListener('click', e => {
    if (state.panMode) return;
    if (state.batDragJustEnded) return;
    if (state.guideStep !== null) return;

    const batEl = e.target.closest('[data-battery]');
    if (batEl) {
      const ref = batEl.dataset.battery;
      if (state.selectedSource === ref) {
        state.selectedSource = null;
      } else {
        state.selectedSource = ref;
        state.selectedJumper = null;
        state.selectedComp = null;
      }
      applySelection();
      refreshView();
      return;
    }

    const compEl = e.target.closest('[data-comp]');
    if (compEl) {
      const ref = compEl.dataset.comp;
      if (state.selectedComp === ref) {
        state.selectedComp = null;
      } else {
        state.selectedComp = ref;
        state.selectedJumper = null;
        state.selectedSource = null;
      }
      applySelection();
      refreshView();
      return;
    }

    const group = e.target.closest('[data-jumper]');
    if (group) {
      const idx = parseInt(group.dataset.jumper, 10);
      if (state.selectedJumper === idx) {
        state.selectedJumper = null;
      } else {
        state.selectedJumper = idx;
        state.selectedSource = null;
        state.selectedComp = null;
      }
      applySelection();
      refreshView();
      return;
    }

    if (state.selectedJumper !== null || state.selectedSource !== null || state.selectedComp !== null) {
      state.selectedJumper = null;
      state.selectedSource = null;
      state.selectedComp = null;
      applySelection();
    }
    if (state.pinnedHole) { state.pinnedHole = null; refreshView(); }
  });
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

export function initControls() {
  document.getElementById('resetBats').addEventListener('click', () => {
    const n = Object.keys(state.batteryPositions).length;
    if (n === 0) { showToast('No hay posiciones manuales que resetear'); return; }
    state.batteryPositions = {};
    saveBatteryPositions();
    renderBatteryLayer();
    updateMultiBatNotice();
    applySelection();
    showToast(`${n} fuente${n === 1 ? '' : 's'} volvió al auto-place`);
  });

  canvasWrap.addEventListener('wheel', e => {
    e.preventDefault();
    bumpMoving();
    const factor = e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
    setZoomAt(e.clientX, e.clientY, state.zoomLevel * factor);
  }, { passive: false });

  /* Doble clic en el fondo: entra y sale del modo mover. El botón
     «Mano» se retiró de la barra; el botón central del ratón y la tecla
     H siguen funcionando igual. */
  canvasWrap.addEventListener('dblclick', e => {
    const t = e.target;
    if (t && typeof t.closest === 'function' && (t.closest('[data-comp]') || t.closest('[data-jumper]') || t.closest('[data-battery]'))) return;
    e.preventDefault();
    togglePanMode();
  });

  bindZoomHold(document.getElementById('zoomIn'),  () => zoomByPercent(ZOOM_PCT_STEP));
  bindZoomHold(document.getElementById('zoomOut'), () => zoomByPercent(-ZOOM_PCT_STEP));
  document.getElementById('zoomFit').addEventListener('click',   centerView);
  document.getElementById('zoomArea').addEventListener('click',  () => setZoomMode(!state.zoomMode));

  /* ---- Zoom a una zona: se arrastra el recuadro y al soltar encaja ---- */
  const areaRect = document.getElementById('zoomAreaRect');

  function paintZoomRect() {
    if (!areaRect || !state.zoomDrag) return;
    const d = state.zoomDrag;
    areaRect.style.left = Math.min(d.x0, d.x1) + 'px';
    areaRect.style.top = Math.min(d.y0, d.y1) + 'px';
    areaRect.style.width = Math.abs(d.x1 - d.x0) + 'px';
    areaRect.style.height = Math.abs(d.y1 - d.y0) + 'px';
    areaRect.classList.add('on');
  }

  /* En captura: mientras se elige la zona, el lienzo no debe enterarse
     del clic (ni fijar huecos, ni arrastrar fuentes). */
  canvasWrap.addEventListener('mousedown', e => {
    if (!state.zoomMode || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const r = canvasWrap.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    state.zoomDrag = { x0: x, y0: y, x1: x, y1: y };
    bumpMoving();
    paintZoomRect();
  }, true);

  window.addEventListener('mousemove', e => {
    if (!state.zoomDrag) return;
    const r = canvasWrap.getBoundingClientRect();
    state.zoomDrag.x1 = e.clientX - r.left;
    state.zoomDrag.y1 = e.clientY - r.top;
    paintZoomRect();
  });

  window.addEventListener('mouseup', () => {
    if (!state.zoomDrag) return;
    const d = state.zoomDrag;
    state.zoomDrag = null;
    if (areaRect) areaRect.classList.remove('on');
    const w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
    /* Un clic suelto (o un temblor de pocos píxeles) no es una zona. */
    if (w >= 12 && h >= 12) zoomToRect(Math.min(d.x0, d.x1), Math.min(d.y0, d.y1), w, h);
    setZoomMode(false);
  });

  window.addEventListener('keydown', e => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key === '0') { e.preventDefault(); centerView(); return; }
      if (e.key === '=' || e.key === '+') { e.preventDefault(); zoomByPercent(ZOOM_PCT_STEP); return; }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomByPercent(-ZOOM_PCT_STEP); return; }
      return;
    }
    if (e.altKey) return;
    const k = e.key.toLowerCase();
    if (state.guideStep !== null && (k === 'arrowright' || k === 'arrowleft')) {
      e.preventDefault();
      guideGo(k === 'arrowright' ? 1 : -1);
      return;
    }
    if (k === 'h') { e.preventDefault(); setPanMode(!state.panMode); }
    else if (k === 'escape') {
      if (state.zoomMode) { setZoomMode(false); state.zoomDrag = null; const ar = document.getElementById('zoomAreaRect'); if (ar) ar.classList.remove('on'); }
      else if (state.panMode) setPanMode(false);
      else if (state.selectedJumper !== null || state.selectedSource !== null || state.selectedComp !== null) {
        state.selectedJumper = null;
        state.selectedSource = null;
        state.selectedComp = null;
        applySelection();
        refreshView();
      }
      else if (state.pinnedHole) { state.pinnedHole = null; refreshView(); }
    }
  });
}
