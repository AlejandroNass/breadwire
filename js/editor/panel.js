import { commit } from './actions.js';
import { DEFS, PINOUTS, PIN_LABEL, TRANS_TYPES } from './components.js';
import { buildDrawing, buildNetlist } from './netlist.js';
import { renderCanvas } from './rendering.js';
import { state } from './state.js';
import { worldPin } from './wiring.js';

export const $notes = document.getElementById('notes'), $tab = document.getElementById('tabbody');

export const chipHTML = t => `<span class="chip">${t}</span>`;

/* Etiqueta del rol de red que calcula el traductor (net.role). */
const ROLE_LABEL = { 'power+': 'Alimentación +', 'power-': 'Masa −', signal: 'Señal' };
const ROLE_TINT = { 'power+': '#d94040', 'power-': '#8a8f98', signal: '' };
function roleChip(role) {
  const tint = ROLE_TINT[role] || '';
  const style = tint ? ` style="border-color:${tint};color:${tint}"` : '';
  return `<span class="chip"${style}>${ROLE_LABEL[role] || ROLE_LABEL.signal}</span>`;
}

export function transistorEditorHTML(c) {
  if (TRANS_TYPES.indexOf(c.type) < 0) return '';
  const def = DEFS[c.type];
  const subtype = c.subtype || def.subtype || 'NPN';
  const pkg = c.package || def.package || 'TO-92';
  const pinout = (c.pinout || def.pinout || ['E','B','C']).join('-');

  if (c.type === 'transistor') {
    return `<div class="editor">
      <label>Tipo
        <select data-trans-edit="${c.id}" data-field="subtype">
          <option value="NPN" ${subtype === 'NPN' ? 'selected' : ''}>NPN</option>
          <option value="PNP" ${subtype === 'PNP' ? 'selected' : ''}>PNP</option>
        </select>
      </label>
      <label>Encapsulado
        <select data-trans-edit="${c.id}" data-field="package">
          <option value="TO-92" ${pkg === 'TO-92' ? 'selected' : ''}>TO-92</option>
          <option value="TO-220" ${pkg === 'TO-220' ? 'selected' : ''}>TO-220</option>
        </select>
      </label>
      <label>Pinout
        <select data-trans-edit="${c.id}" data-field="pinout">
          ${PINOUTS.map(p => `<option value="${p}" ${pinout === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
      </label>
    </div>`;
  }
  return `<div class="editor readonly">
    <div class="row"><span>Tipo:</span><b>${subtype}</b></div>
    <div class="row"><span>Encapsulado:</span><b>${pkg}</b></div>
    <div class="row"><span>Pinout:</span><b>${pinout}</b></div>
  </div>`;
}

export function renderPanel() {
  /* El panel «Lo que hay detrás del dibujo» se retiró de la interfaz:
     sin `#notes`/`#tabbody` no hay nada que pintar y esto queda inerte.
     Se conserva el resto de la función por si algún día vuelve. */
  if (!$notes || !$tab) return;
  /* Las notas llevan marcado interno (<b>R1</b>…), así que se traducen
     enteras con `data-i18n-html` en vez de por trozos. */
  $notes.innerHTML = state.A.notes.map(n => `<li class="${n.k}"><i></i><span data-i18n-html>${n.t}</span></li>`).join('');
  let h = '';
  if (state.tab === 'nets') {
    h += `<p class="lead" data-i18n-html>Una <b>red</b> es el conjunto de puntos unidos por cable. La protoboard solo necesita saber esto: qué patas comparten red.</p>`;
    const nets = state.A.nets.filter(n => n.kind === 'net');
    if (!nets.length) h += `<p class="lead">Todavía no hay redes. Une al menos dos pines con un cable.</p>`;
    nets.forEach(n => {
      h += `<div class="net" data-net="${n.id}" style="--c:${n.color}">
        <div class="h"><b>${n.id}</b>${roleChip(n.role)}<span>${n.pins.length} patas · ${n.wireIds.length} ${n.wireIds.length === 1 ? 'cable' : 'cables'}</span></div>
        <div class="chips">${n.pins.map(chipHTML).join('')}</div>
        <p>En la protoboard: estas ${n.pins.length} patas deben quedar en huecos unidos entre sí (una misma tira, o con un jumper).</p></div>`;
    });
    state.A.nets.filter(n => n.kind !== 'net').forEach(n => {
      h += `<div class="net"><div class="h"><b>Incompleta</b><span>${n.kind === 'stub' ? n.pins[0] : 'cable ' + n.wireIds.join(', ')}</span></div>
        <p>${n.kind === 'stub' ? 'Un pin solo no forma una red: hace falta conectarlo a otro.' : 'Un cable que no toca ningún pin no aporta nada.'}</p></div>`;
    });
  } else if (state.tab === 'comps') {
    h += `<p class="lead">Cada componente tiene una posición en el esquema y pines con nombre.</p>`;
    if (!state.comps.length) h += `<p class="lead">No hay componentes todavía.</p>`;
    state.comps.forEach(c => {
      const d = DEFS[c.type];
      h += `<div class="cc"><div class="h"><b>${c.ref}</b><span>${d.name}</span><span class="pos">(${c.x}, ${c.y}) · ${c.rot * 90}°</span></div><table>
        ${d.pins.map(pd => {
          const w = worldPin(c, pd), net = state.A.pinNet.get(c.ref + '.' + pd.n);
          return `<tr><td>${PIN_LABEL[pd.n] || pd.n}</td><td>(${w.x}, ${w.y})</td><td>${net.kind === 'net' ? `<span class="chip" style="border-color:${net.color}">${net.id}</span>` : '<span style="color:var(--err)">sin conectar</span>'}</td></tr>`;
        }).join('')}</table>${transistorEditorHTML(c)}</div>`;
    });
  } else {
    h += `<p class="lead">Estos dos bloques son el resultado completo.</p>
      <h3>1. Netlist (conexiones)</h3><pre id="jsonNet">${JSON.stringify(buildNetlist(), null, 2)}</pre>
      <h3>2. Dibujo (geometría)</h3><pre>${JSON.stringify(buildDrawing(), null, 2)}</pre>
      <button class="copy" data-copy>Copiar netlist</button>`;
  }
  $tab.innerHTML = h;
  syncPanelHl();
}

export function syncPanelHl() {
  document.querySelectorAll('.net[data-net]').forEach(el => el.classList.toggle('hl', !!state.hoverNet && el.dataset.net === state.hoverNet.id));
}

export function initPanel() {
  /* Sin panel no hay pestañas que enganchar (ver `renderPanel`). */
  const tabs = document.querySelector('.tabs');
  if (!$tab || !tabs) return;
  tabs.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    state.tab = b.dataset.tab;
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    renderPanel();
  });
  $tab.addEventListener('mouseover', e => {
    const el = e.target.closest('.net[data-net]');
    const next = el ? state.A.nets.find(n => n.id === el.dataset.net) : null;
    if (next !== state.hoverNet) { state.hoverNet = next; renderCanvas(); }
  });
  $tab.addEventListener('mouseleave', () => { if (state.hoverNet) { state.hoverNet = null; renderCanvas(); } });
  $tab.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    const txt = JSON.stringify(buildNetlist(), null, 2);
    const done = ok => { b.textContent = ok ? 'Copiado' : 'No se pudo copiar'; setTimeout(() => { b.textContent = 'Copiar netlist'; }, 1500); };
    try { navigator.clipboard.writeText(txt).then(() => done(true), () => done(false)); } catch (_) { done(false); }
  });

  /* Editor de transistores (subtype/package/pinout) */
  $tab.addEventListener('change', e => {
    const sel2 = e.target.closest('[data-trans-edit]');
    if (!sel2) return;
    const c = state.comps.find(x => x.id === sel2.dataset.transEdit);
    if (!c) return;
    const field = sel2.dataset.field;
    const val = sel2.value;
    if (field === 'pinout') {
      c.pinout = val.split('-');
      c.pinoutCustomized = true;
    } else if (field === 'package') {
      c.package = val;
      if (!c.pinoutCustomized) {
        c.pinout = val === 'TO-220' ? ['B','C','E'] : ['E','B','C'];
      }
    } else if (field === 'subtype') {
      c.subtype = val;
    }
    commit();
  });
}
