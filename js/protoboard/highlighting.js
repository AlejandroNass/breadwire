import { P, isExternalType, isSourceType, polarityOf } from './config.js';
import { $statusText, svg } from './dom.js';
import { X, Y } from './geometry.js';
import { state } from './state.js';
import { t } from '../i18n.js';

/* ============================================================
   SELECCIÓN (cable, fuente o componente)
   ------------------------------------------------------------
   Fases 1+2+3 del resaltado para ensamblaje:
   - svg.has-selection atenúa el tablero a opacity .15 (contexto).
   - Se ilumina la RED COMPLETA de cada pata del elemento clicado:
     todas sus tiras, todos sus componentes, todos sus jumpers
     (con flujo animado) y los rieles si la red pasa por ellos.
   - .comp-hot  → resalta componentes con el color de su red.
   - .comp-clicked → el elemento clicado, con borde/blanco glow.
   - .nethl → rectángulo semitransparente del color de la red
     sobre cada tira/hueco involucrado (ver dónde se ensambla).
   ============================================================ */
export function applySelection() {
  svg.querySelectorAll('.jumper-flow').forEach(el => el.remove());
  const hasSel = (state.selectedJumper !== null) || (state.selectedSource !== null) || (state.selectedComp !== null);
  svg.classList.toggle('has-selection', hasSel);
  svg.querySelectorAll('[data-jumper]').forEach(g => g.classList.remove('jumper-hot'));
  svg.querySelectorAll('[data-comp]').forEach(g => {
    g.classList.remove('comp-hot', 'comp-clicked');
    g.style.removeProperty('--glow');
  });
  const layer = document.getElementById('netHlLayer');
  if (layer) layer.innerHTML = '';

  if (hasSel) { applyNetHighlight(); applyPolarity(); }
}

/* Signos de polaridad del componente seleccionado (+ / −), encima de su
   pata. Van en la MISMA capa que el resaltado y se pintan los últimos,
   así que quedan por encima de las tiras de color: son lo que hay que
   mirar antes de meter el componente, y no pueden quedar tapados.

   Un LED, un diodo o un electrolítico girados no funcionan (el LED no
   enciende, el condensador se hincha), y en la placa no hay ninguna
   marca que lo diga: el cuerpo es simétrico. Por eso el signo aparece
   justo al seleccionar el componente. */
function applyPolarity() {
  const ref = state.selectedSource !== null ? state.selectedSource : state.selectedComp;
  if (!ref) return;
  const pl = state.lastTranslation && state.lastTranslation.placements.find(p => p.ref === ref);
  const signs = polarityOf(pl);
  if (!signs) return;
  const layer = document.getElementById('netHlLayer');
  if (!layer) return;
  let s = '';
  Object.keys(signs).forEach(name => {
    const h = pl.pins[name];
    if (!h) return;
    const cls = signs[name] === '+' ? 'pol-plus' : 'pol-minus';
    s += `<text class="pol-mark ${cls}" x="${X(h.x)}" y="${Y(h.y) + 4.5}" text-anchor="middle">${signs[name]}</text>`;
  });
  if (s) layer.insertAdjacentHTML('beforeend', s);
}

/* Redes involucradas en la selección actual */
export function netsOfSelection() {
  if (state.selectedJumper !== null) {
    const j = state.lastTranslation && state.lastTranslation.jumpers[state.selectedJumper];
    return j && j.net ? [j.net] : [];
  }
  const ref = state.selectedSource !== null ? state.selectedSource : state.selectedComp;
  if (!ref) return [];
  const pl = state.lastTranslation && state.lastTranslation.placements.find(p => p.ref === ref);
  if (!pl) return [];
  return [...new Set(Object.values(pl.pins).map(h => h && h.net).filter(Boolean))];
}

/* Fase 2: ilumina la red completa de cada pata del elemento clicado */
export function applyNetHighlight() {
  const nets = netsOfSelection();
  if (!nets.length) return;

  const stripsByNet = {};
  state.lastTranslation.placements.forEach(pl => {
    Object.values(pl.pins).forEach(h => {
      if (!h || !h.node || !h.net) return;
      (stripsByNet[h.net] || (stripsByNet[h.net] = new Set())).add(h.node);
    });
  });

  const allStrips = new Set();
  const nodeColor = new Map();
  nets.forEach(net => {
    const col = (state.lastColors && state.lastColors[net]) || '#00e0ff';
    (stripsByNet[net] || new Set()).forEach(s => {
      allStrips.add(s);
      if (!nodeColor.has(s)) nodeColor.set(s, col);
    });
  });

  const clickedRef = state.selectedSource !== null ? state.selectedSource : state.selectedComp;

  /* Componentes con pata en las tiras de las redes seleccionadas */
  state.lastTranslation.placements.forEach(pl => {
    let glow = null, hit = false;
    Object.values(pl.pins).forEach(h => {
      if (!h || !h.node || !h.net) return;
      if (allStrips.has(h.node)) {
        hit = true;
        if (nets.indexOf(h.net) >= 0) glow = glow || nodeColor.get(h.node);
      }
    });
    if (!hit) return;
    /* Al aislar una fuente, no iluminamos otras fuentes que comparten riel */
    if (state.selectedSource !== null && pl.ref !== state.selectedSource && isSourceType(pl.type)) return;
    const g = svg.querySelector(`[data-comp="${pl.ref}"]`);
    if (!g) return;
    g.classList.add('comp-hot');
    if (glow) g.style.setProperty('--glow', glow);
    if (clickedRef === pl.ref) g.classList.add('comp-clicked');
  });

  /* Jumpers de las redes seleccionadas (cadena completa) */
  state.lastTranslation.jumpers.forEach((j, i) => {
    if (!j || !j.net || nets.indexOf(j.net) < 0) return;
    const jg = svg.querySelector(`[data-jumper="${i}"]`);
    if (!jg) return;
    jg.classList.add('jumper-hot');
    injectFlow(jg);
  });

  renderNetStripLayer(allStrips, nodeColor);
}

/* Fase 3: pinta cada tira/hueco de la red con su color */
export function renderNetStripLayer(nodes, nodeColor) {
  const layer = document.getElementById('netHlLayer');
  if (!layer) return;
  let s = '';
  nodes.forEach(nid => {
    const node = state.board.nodes.get(nid);
    if (!node || !node.holes.length) return;
    const col = nodeColor.get(nid) || '#00e0ff';
    const groups = node.kind === 'rail'
      ? groupHolesByModule(node.holes)
      : [node.holes];
    groups.forEach(holes => {
      const xs = holes.map(h => h.x), ys = holes.map(h => h.y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const padX = node.kind === 'strip' ? 0.36 : 0.4;
      const padY = node.kind === 'strip' ? 0.4 : 0.36;
      s += `<rect class="nethl" x="${X(x0) - padX * P}" y="${Y(y0) - padY * P}" width="${(x1 - x0 + 2 * padX) * P}" height="${(y1 - y0 + 2 * padY) * P}" rx="6" style="--c:${col}"/>`;
    });
  });
  layer.innerHTML = s;
}

function groupHolesByModule(holes) {
  const groups = new Map();
  holes.forEach(h => {
    const k = h.module === undefined ? 0 : h.module;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(h);
  });
  return [...groups.values()];
}

export function injectFlow(jumpGroup) {
  const path = jumpGroup.querySelector('path');
  if (!path) return;
  const d = path.getAttribute('d');
  const flow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  flow.setAttribute('class', 'jumper-flow');
  flow.setAttribute('d', d);
  jumpGroup.appendChild(flow);
}

export function setHi(hole) {
  state.lit.forEach(el => el.classList.remove('on', 'cur')); state.lit = [];
  if (!hole) { state.barEl.style.display = 'none'; return; }
  const n = state.board.nodes.get(hole.node); if (!n) return;
  n.holes.forEach(h => { const el = state.holeEls.get(h.id); if (el) { el.classList.add('on'); state.lit.push(el); } });
  const curEl = state.holeEls.get(hole.id); if (curEl) curEl.classList.add('cur');
  const holes = n.kind === 'rail' ? n.holes.filter(h => h.module === hole.module) : n.holes;
  const xs = holes.map(h => h.x), ys = holes.map(h => h.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = n.kind === 'strip' ? [0.36, 0.4] : [0.4, 0.36];
  state.barEl.setAttribute('x', X(x0) - pad[0] * P); state.barEl.setAttribute('y', Y(y0) - pad[1] * P);
  state.barEl.setAttribute('width', (x1 - x0 + 2 * pad[0]) * P); state.barEl.setAttribute('height', (y1 - y0 + 2 * pad[1]) * P);
  state.barEl.style.display = '';
}

/* La ayuda de la barra de estado, tal cual viene del HTML: se guarda para
   poder devolverla en cuanto no haya nada seleccionado.
   La barra dice **una frase corta** y el detalle vive en su `title` (plan 09
   · IF-05): antes era una parrafada de cuatro instrucciones en letra pequeña,
   que es justo lo que nadie lee. */
const HELP_HTML = $statusText ? $statusText.innerHTML : '';
const HELP_LONG = $statusText ? ($statusText.getAttribute('title') || '') : '';

/* La barra se reescribe desde muchos sitios (cada paso del puntero sobre un
   hueco pasa por aquí), así que solo se toca el DOM cuando el texto cambia
   de verdad. */
let shownHtml = null;
function setStatus(html) {
  if (html === shownHtml) return;
  shownHtml = html;
  $statusText.innerHTML = html;
  /* El `title` vuelve al de la ayuda: si estás mirando una red aislada, el
     detalle largo no tiene nada que ver con lo que se ve. */
  $statusText.setAttribute('title', HELP_LONG);
}
/* Otro módulo escribió la barra por su cuenta (los avisos de «Calculando
   el montaje…»): se olvida lo pintado para que la próxima vez se reescriba
   la ayuda. Sin esto la caché creía que la ayuda seguía a la vista y el
   aviso se quedaba para siempre. */
export function forgetStatus() { shownHtml = null; }

export function refreshView() {
  const h = state.hoverHole || state.pinnedHole;
  setHi(h);
  if (state.selectedJumper !== null) {
    setStatus(t(`<b>Cable aislado</b> · clic fuera para volver`));
    return;
  }
  if (state.selectedSource !== null) {
    const sp = state.lastTranslation && state.lastTranslation.placements.find(p => p.ref === state.selectedSource);
    const isExt = sp && isExternalType(sp.type);
    setStatus(isExt
      ? t(`<b>Arduino aislado {ref}</b> · clic fuera para volver`, { ref: state.selectedSource })
      : t(`<b>Fuente aislada {ref}</b> · clic fuera para volver`, { ref: state.selectedSource }));
    return;
  }
  if (state.selectedComp !== null) {
    setStatus(t(`<b>Componente aislado {ref}</b> · clic fuera para volver`, { ref: state.selectedComp }));
    return;
  }
  /* Sin nada seleccionado vuelve la ayuda. El hueco bajo el puntero se
     ilumina en el dibujo, pero no reescribe la barra: pasear el ratón por
     la placa no puede cambiar el texto de abajo. */
  setStatus(HELP_HTML);
}
