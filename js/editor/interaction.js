import { clearAll, commit, deleteSel, place, redo, refresh, rotateSel, setTool, toggleLock, toggleTool, undo, updateHint } from './actions.js';
import { DEFS, KEYS } from './components.js';
import { COLS, ROWS } from './config.js';
import { canvasWrap, svg } from './dom.js';
import { loadStatusbarHidden, saveStatusbarHidden } from './persistence.js';
import { renderCanvas } from './rendering.js';
import { state } from './state.js';
import { clientToView, setPanMode, setZoomMode, togglePanMode, zoomToViewRect } from './viewport.js';
import { clampC, eq, finishDraft, isAnchorPoint, routeWire, toGrid, wireClick } from './wiring.js';

/* ------------------------------------------------------------
   Recuadro del zoom a una zona
   ------------------------------------------------------------
   Se pinta con un div superpuesto, no redibujando el SVG entero en cada
   movimiento del ratón: antes cada `mousemove` reconstruía todo el
   lienzo (todos los componentes, cables y pines) solo para mover un
   rectángulo, y con un esquema grande el gesto iba a tirones. */
function zoomAreaRect() { return document.getElementById('zoomAreaRect'); }
function paintZoomRect() {
  const el = zoomAreaRect();
  if (!el || !state.zoomDrag) return;
  const d = state.zoomDrag;
  el.style.left = Math.min(d.x0, d.x1) + 'px';
  el.style.top = Math.min(d.y0, d.y1) + 'px';
  el.style.width = Math.abs(d.x1 - d.x0) + 'px';
  el.style.height = Math.abs(d.y1 - d.y0) + 'px';
  el.classList.add('on');
}
function hideZoomRect() {
  const el = zoomAreaRect();
  if (el) el.classList.remove('on');
}

export function initInteraction() {
  /* La ayuda de la barra de estado se puede quitar con su × y la
     preferencia se recuerda entre recargas. */
  const bar = document.getElementById('statusbar');
  const barClose = document.getElementById('statusbarClose');
  if (bar && barClose) {
    if (loadStatusbarHidden()) bar.style.display = 'none';
    barClose.addEventListener('click', () => { bar.style.display = 'none'; saveStatusbarHidden(true); });
  }

  svg.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    /* Con la lupa de zona activa el lienzo no edita: se elige el
       recuadro y se hace zoom ahí. */
    if (state.zoomMode) {
      e.preventDefault();
      const r = canvasWrap.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      state.zoomDrag = { x0: x, y0: y, x1: x, y1: y, cx0: e.clientX, cy0: e.clientY };
      paintZoomRect();
      return;
    }
    /* Con el circuito fijado el lienzo no edita: no se selecciona, no se
       arrastra, no se coloca y no se dibuja lazo. El zoom y el
       desplazamiento (rueda, botón central/derecho, H) siguen funcionando.
       No se avisa aquí a cada clic: la barra de estado ya lo explica. */
    if (state.locked) return;
    const p = toGrid(e); state.cur = p;
    if (state.tool === 'select') {
      const ce = e.target.closest('[data-comp]'), we = e.target.closest('[data-wire]');
      if (ce) {
        const c = state.comps.find(x => x.id === ce.dataset.comp);
        state.multiSel.clear();
        state.sel = { type: 'comp', id: c.id };
        state.drag = { kind: 'comp', c, dx: p.x - c.x, dy: p.y - c.y, moved: false };
      } else if (we) {
        const w = state.wires.find(x => x.id === we.dataset.wire);
        state.multiSel.clear();
        state.sel = { type: 'wire', id: w.id };
        const p0 = w.pts[0], pN = w.pts[w.pts.length - 1];
        const p0Anchor = isAnchorPoint(p0, w), pNAnchor = isAnchorPoint(pN, w);
        const stretch = p0Anchor && pNAnchor && !eq(p0, pN);
        state.drag = {
          kind: 'wire', w, stretch,
          p0: { x: p0.x, y: p0.y }, pN: { x: pN.x, y: pN.y },
          startX: p.x, startY: p.y,
          origPts: w.pts.map(pt => ({ x: pt.x, y: pt.y })),
          minX: Math.min(...w.pts.map(pt => pt.x)),
          maxX: Math.max(...w.pts.map(pt => pt.x)),
          minY: Math.min(...w.pts.map(pt => pt.y)),
          maxY: Math.max(...w.pts.map(pt => pt.y)),
          moved: false
        };
      } else { state.sel = null; state.multiSel.clear(); state.marquee = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; }
      refresh();
    } else if (state.tool === 'wire') wireClick(p);
    else if (state.tool in DEFS) place(p);
  });

  svg.addEventListener('mousemove', e => {
    if (state.zoomDrag) {
      const r = canvasWrap.getBoundingClientRect();
      state.zoomDrag.x1 = e.clientX - r.left;
      state.zoomDrag.y1 = e.clientY - r.top;
      paintZoomRect();
      return;
    }
    state.cur = toGrid(e);
    if (state.drag) {
      if (state.drag.kind === 'comp') {
        const q = clampC(state.cur.x - state.drag.dx, state.cur.y - state.drag.dy);
        if (q.x !== state.drag.c.x || q.y !== state.drag.c.y) { state.drag.c.x = q.x; state.drag.c.y = q.y; state.drag.moved = true; refresh(); return; }
      } else if (state.drag.kind === 'wire') {
        if (state.drag.stretch) {
          const newPts = routeWire(state.drag.p0, state.cur.x, state.cur.y, state.drag.pN);
          if (newPts.length >= 2) { state.drag.w.pts = newPts; state.drag.moved = true; refresh(); return; }
        } else {
          let dx = state.cur.x - state.drag.startX, dy = state.cur.y - state.drag.startY;
          dx = Math.max(1 - state.drag.minX, Math.min(COLS - 1 - state.drag.maxX, dx));
          dy = Math.max(1 - state.drag.minY, Math.min(ROWS - 1 - state.drag.maxY, dy));
          if (dx !== 0 || dy !== 0 || state.drag.moved) {
            state.drag.w.pts = state.drag.origPts.map(pt => ({ x: pt.x + dx, y: pt.y + dy }));
            state.drag.moved = true; refresh(); return;
          }
        }
      }
      return;
    }
    if (state.marquee && state.tool === 'select') { state.marquee.x1 = state.cur.x; state.marquee.y1 = state.cur.y; renderCanvas(); return; }
    const we = e.target.closest && e.target.closest('[data-wire]');
    const n = we ? state.A.wireNet.get(we.dataset.wire) : null;
    state.hoverNet = n && n.kind === 'net' ? n : null;
    renderCanvas(); updateHint();
  });

  svg.addEventListener('mouseleave', () => {
    state.cur = { ...state.cur, in: false };
    if (!state.drag) { state.hoverNet = null; renderCanvas(); }
    updateHint();
  });

  window.addEventListener('mouseup', () => {
    /* La zona elegida se convierte en el nuevo encuadre. Un clic suelto
       (o un temblor de pocos píxeles) no es una zona: se cancela. */
    if (state.zoomDrag) {
      const d = state.zoomDrag; state.zoomDrag = null;
      hideZoomRect();
      /* Un clic suelto (o un temblor de pocos píxeles) no es una zona. */
      if (Math.abs(d.x1 - d.x0) >= 12 && Math.abs(d.y1 - d.y0) >= 12) {
        const a = clientToView(d.cx0, d.cy0);
        const b = clientToView(d.cx0 + (d.x1 - d.x0), d.cy0 + (d.y1 - d.y0));
        zoomToViewRect(a.x, a.y, b.x, b.y);
      }
      setZoomMode(false);
      renderCanvas();
      return;
    }
    if (state.drag) {
      if (state.drag.moved) commit();
      state.drag = null; state.hoverNet = null; renderCanvas();
    }
    if (state.marquee) {
      const m = state.marquee; state.marquee = null;
      const x0 = Math.min(m.x0, m.x1), x1 = Math.max(m.x0, m.x1);
      const y0 = Math.min(m.y0, m.y1), y1 = Math.max(m.y0, m.y1);
      state.multiSel.clear();
      if (x1 > x0 || y1 > y0) {
        /* Un componente entra si su origen está dentro; un cable entra
           si ALGÚN punto suyo está dentro, para que los cables que
           cruzan o rozan el recuadro también se seleccionen (y se
           puedan borrar con Supr). */
        state.comps.forEach(c => { if (c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1) state.multiSel.add(c.id); });
        state.wires.forEach(w => {
          if (w.pts.some(p => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1)) state.multiSel.add(w.id);
        });
      }
      state.sel = null; refresh();
    }
  });

  window.addEventListener('keydown', e => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (state.locked && ['r', 'delete', 'backspace', ' ', 'enter'].indexOf(k) >= 0) { e.preventDefault(); return; }
    if (k === 'escape') { if (state.zoomMode) { setZoomMode(false); state.zoomDrag = null; hideZoomRect(); renderCanvas(); } else if (state.sPanMode) setPanMode(false); else if (state.draft) { state.draft = null; refresh(); } else if (state.tool !== 'select') setTool('select'); else { state.sel = null; state.multiSel.clear(); state.marquee = null; refresh(); } }
    /* Cada letra de herramienta reclama su tecla. No es un adorno: sin
       `preventDefault`, la misma letra hace además lo que haga el navegador
       —Retroceso navega atrás en un campo vacío, el espacio desplaza— y el
       atajo deja de ser un atajo para volverse dos cosas a la vez. */
    else if (k === 'v') { e.preventDefault(); setTool('select'); }
    else if (k === 'w') { e.preventDefault(); toggleTool('wire'); }
    else if (k === 'h') { e.preventDefault(); setPanMode(!state.sPanMode); }
    else if (KEYS[k]) { e.preventDefault(); setTool(KEYS[k]); }
    else if (k === 'r') { e.preventDefault(); rotateSel(); }
    else if (k === 'delete') deleteSel();
    else if (k === 'backspace') {
      e.preventDefault();
      if (state.draft) { state.draft.marks.pop(); if (!state.draft.marks.length) state.draft = null; else state.draft.pts.length = state.draft.marks[state.draft.marks.length - 1]; refresh(); }
      else deleteSel();
    }
    else if (k === ' ' && state.draft) { e.preventDefault(); state.draft.flip = !state.draft.flip; renderCanvas(); }
    else if (k === 'enter' && state.draft) finishDraft();
  });

  /* Todas las herramientas se encienden y se apagan con su propio botón:
     «Seleccionar» siempre deja el lienzo en modo selección, y «Cable» (o
     cualquier componente) vuelve a Seleccionar al pulsarlo de nuevo. */
  document.querySelectorAll('.tool[data-tool]').forEach(b => b.addEventListener('click', () => {
    toggleTool(b.dataset.tool);
  }));
  document.getElementById('btnRotate').addEventListener('click', rotateSel);
  document.getElementById('btnDelete').addEventListener('click', deleteSel);
  document.getElementById('btnClear').addEventListener('click', clearAll);
  /* Deshacer / Rehacer. Son botones, no herramientas: no entran en el
     grupo `data-tool` y no cambian el modo del lienzo. */
  const btnUndo = document.getElementById('btnUndo');
  if (btnUndo) btnUndo.addEventListener('click', undo);
  const btnRedo = document.getElementById('btnRedo');
  if (btnRedo) btnRedo.addEventListener('click', redo);
  const btnLock = document.getElementById('btnLock');
  if (btnLock) btnLock.addEventListener('click', toggleLock);
}
