import { DARK_HEADER_PINS, DEFS, PIN_LABEL, TRANS_TYPES } from './components.js';
import { G } from './config.js';
import { svg } from './dom.js';
import { syncPanelHl } from './panel.js';
import { state } from './state.js';
import { clampC, legTo } from './wiring.js';

export function compMarkup(c, cls = '') {
  const d = DEFS[c.type], cx = c.x * G, cy = c.y * G, odd = c.rot % 2 === 1;
  /* La caja del símbolo sale de sus pines (que ya lo miden) más 20 px de
     margen para la etiqueta. Un símbolo SIN pines —la tierra, que es de
     referencia— se queda con ese mínimo, y le basta: dibuja dentro. */
  const maxPinX = d.pins.length ? Math.max(...d.pins.map(p => Math.abs(p.x))) : 0;
  const maxPinY = d.pins.length ? Math.max(...d.pins.map(p => Math.abs(p.y))) : 0;
  const halfW = maxPinX * G + 20;
  const halfH = maxPinY * G + 20;
  const svgContent = typeof d.svg === 'function' ? d.svg(c) : d.svg;
  /* `noRef`: hay símbolos que no se rotulan (la tierra). */
  const showRef = !!c.ref && !d.noRef;
  const lbl = !showRef ? '' : odd
    ? `<text class="ref" x="${cx + halfW + 6}" y="${cy + 4}">${c.ref}</text>`
    : `<text class="ref mid" x="${cx}" y="${cy - halfH - 10}">${c.ref}</text>`;
  const pinoutLbl = (!showRef || TRANS_TYPES.indexOf(c.type) < 0 || !c.pinout) ? '' : odd
    ? `<text class="ref pinout" x="${cx + halfW + 6}" y="${cy + 18}">${c.pinout.join('-')}</text>`
    : `<text class="ref pinout mid" x="${cx}" y="${cy - halfH - 24}">${c.pinout.join('-')}</text>`;
  return `<g class="comp ${cls}" data-comp="${c.id}">
    <g transform="translate(${cx} ${cy}) rotate(${c.rot * 90})"><rect class="hit" x="${-halfW}" y="${-halfH}" width="${halfW * 2}" height="${halfH * 2}"/>${svgContent}</g>${lbl}${pinoutLbl}</g>`;
}

/* ------------------------------------------------------------
   canvasMarkup(opts)
   ------------------------------------------------------------
   Devuelve el dibujo del esquema como texto SVG. Lo usan dos
   consumidores:

     · `renderCanvas()`, que lo vuelca en el lienzo vivo con toda la
       parafernalia de edición (cuadrícula, selección, borrador,
       fantasma, recuadro de selección);
     · la exportación a PDF, con `plain:true`, que quiere SOLO el
       dibujo: sin cuadrícula, sin resaltados y sin nada del cursor.
       Así la hoja del PDF sale del mismo código que la pantalla y no
       puede desincronizarse del editor.
   ------------------------------------------------------------ */
export function canvasMarkup(opts = {}) {
  const plain = !!opts.plain;
  const dimOf = net => !plain && !state.drag && state.hoverNet && net !== state.hoverNet;
  let s = '';

  if (!plain) {
    /* Cuadrícula "infinita": cubre la ventana visible actual + margen */
    const vb = svg.viewBox.baseVal;
    const gridM = 2000;
    const gx = vb.x - gridM, gy = vb.y - gridM, gw = vb.width + gridM * 2, gh = vb.height + gridM * 2;
    s += `<defs><pattern id="dots" x="-10" y="-10" width="${G}" height="${G}" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1.2" fill="var(--canvas-grid)"/></pattern></defs>
      <rect class="gridrect" x="${gx}" y="${gy}" width="${gw}" height="${gh}"/>`;

    /* Lienzo vacío: la tarjeta «Empieza por aquí» (plan 09 · IF-03). Se
       retira en cuanto hay algo, o se elige una herramienta, o el usuario
       dice «Empezar a dibujar» (`state.emptyDismissed`). */
    const card = typeof document !== 'undefined' ? document.getElementById('emptyStart') : null;
    if (card) {
      card.hidden = !!(state.comps.length || state.wires.length || (state.tool in DEFS) || state.draft || state.emptyDismissed);
    }
  }

  for (const c of state.comps) s += compMarkup(c, !plain && ((state.sel && state.sel.type === 'comp' && state.sel.id === c.id) || state.multiSel.has(c.id)) ? 'sel' : '');
  /* Los CABLES van DESPUÉS de los símbolos: el esquema es un dibujo de
     cableado y el cable manda sobre la silueta. El cuerpo del Arduino (y
     la ventana del LCD) son formas RELLENAS, así que el tramo de cable que
     entraba en ellas —el header ICSP vive dentro del encapsulado, y el
     medidor trae cables en x = 31— quedaba tapado por debajo y no se veía.
     Los pines, los nodos y las marcas sí se pintan después (más abajo):
     el puntito y la bola del pin siguen quedando por encima del cable. */
  for (const w of state.wires) {
    const net = state.A.wireNet.get(w.id), real = net && net.kind === 'net';
    const d = w.pts.map((p, i) => (i ? 'L' : 'M') + p.x * G + ' ' + p.y * G).join(' ');
    const isSel = !plain && ((state.sel && state.sel.type === 'wire' && state.sel.id === w.id) || state.multiSel.has(w.id));
    const isDragging = !plain && state.drag && state.drag.kind === 'wire' && state.drag.w.id === w.id && state.drag.moved;
    const strokeStyle = real && net.color ? `style="stroke:${net.color}"` : '';
    s += `<g class="wire ${real ? '' : 'floating'} ${isSel ? 'sel' : ''} ${isDragging ? 'dragging' : ''} ${dimOf(net) ? 'dim' : ''}" data-wire="${w.id}">
      <path class="hit" d="${d}"/><path class="ink" d="${d}" ${strokeStyle}/></g>`;
  }

  state.A.dangling.forEach(d => { s += `<circle class="dang" cx="${d.p.x * G}" cy="${d.p.y * G}" r="4.5"/>`; });

  state.A.pins.forEach(pn => {
    const net = state.A.pinNet.get(pn.ref), ok = net.kind === 'net', odd = pn.comp.rot % 2 === 1;
    /* Las etiquetas que caen sobre un header negro (el ICSP del Arduino)
       llevan su propio color claro: `--canvas-ink2` se oscurece en los
       temas claros y ahí no se leerían. */
    const over = DARK_HEADER_PINS.indexOf(pn.name) >= 0 ? ' on-dark' : '';
    s += `<circle class="pin ${ok ? '' : 'open'}" cx="${pn.x * G}" cy="${pn.y * G}" r="5" ${ok && net.color ? `style="fill:${net.color}"` : ''}/>
      <text class="pl${over}" x="${pn.x * G + (odd ? 10 : 0)}" y="${pn.y * G + (odd ? 4 : -10)}" ${odd ? '' : 'text-anchor="middle"'}>${PIN_LABEL[pn.name] || pn.name}</text>`;
  });

  /* Los NODOS (el puntito donde se juntan más de dos cables) van los
     últimos, por encima de todo: antes se pintaban antes que los pines y
     el nodo de un punto que además es pin quedaba tapado por la bola del
     pin, que es del mismo tamaño. `analyze()` ya los entrega sin
     repetir: un solo punto por nodo. */
  state.A.junctions.forEach(j => {
    const net = state.A.wireNet.get(j.wire.id);
    s += `<circle class="junc" cx="${j.p.x * G}" cy="${j.p.y * G}" r="5" style="fill:${net && net.color ? net.color : 'var(--float)'}"/>`;
  });

  if (plain) return s;

  if (state.draft) {
    const last = state.draft.pts[state.draft.pts.length - 1];
    const pd = state.draft.pts.map((p, i) => (i ? 'L' : 'M') + p.x * G + ' ' + p.y * G).join(' ');
    s += `<path class="draft" d="${pd}"/>`;
    if (state.cur.in) {
      const prev = [last, ...legTo(last, state.cur, state.draft.flip)];
      s += `<path class="draft prev" d="${prev.map((p, i) => (i ? 'L' : 'M') + p.x * G + ' ' + p.y * G).join(' ')}"/>`;
    }
    s += `<circle class="cursor" cx="${state.draft.pts[0].x * G}" cy="${state.draft.pts[0].y * G}" r="7"/>`;
  }
  if (state.tool === 'wire' && state.cur.in) s += `<circle class="cursor" cx="${state.cur.x * G}" cy="${state.cur.y * G}" r="7"/>`;
  if ((state.tool in DEFS) && state.cur.in) {
    const p = clampC(state.cur.x, state.cur.y);
    const ghostComp = { id: 'ghost', type: state.tool, x: p.x, y: p.y, rot: state.ghostRot, ref: '' };
    if (state.tool === 'transistor') {
      ghostComp.subtype = state.transDefaults.subtype;
      ghostComp.package = state.transDefaults.package;
      ghostComp.pinout = [...state.transDefaults.pinout];
    }
    s += compMarkup(ghostComp, 'ghost');
  }
  if (state.marquee) {
    const mx0 = Math.min(state.marquee.x0, state.marquee.x1), mx1 = Math.max(state.marquee.x0, state.marquee.x1);
    const my0 = Math.min(state.marquee.y0, state.marquee.y1), my1 = Math.max(state.marquee.y0, state.marquee.y1);
    s += `<rect class="marquee" x="${mx0 * G}" y="${my0 * G}" width="${(mx1 - mx0) * G}" height="${(my1 - my0) * G}"/>`;
  }
  return s;
}

export function renderCanvas() {
  svg.innerHTML = canvasMarkup();
  syncPanelHl();
}
