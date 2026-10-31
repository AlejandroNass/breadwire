/* ============================================================
   Panel «Diseño»: revisión, materiales, proyecto y exportar
   ============================================================
   Una pastilla en la esquina del lienzo que dice, sin abrir nada, si
   el circuito tiene errores («2 errores · 1 aviso» o «Sin errores»).
   Al pulsarla se despliega un panel con cuatro pestañas:

     Revisión    los avisos del ERC; pulsar uno selecciona sus piezas
     Materiales  la lista de compra, y CSV (genérico o de montaje)
     Proyecto    nivel, tiempo y la hoja imprimible con pasos y patas
     Exportar    SPICE (.cir) y KiCad (.net)

   El panel no sabe nada del editor: cada página le pasa cómo leer el
   circuito (`source`) y cómo señalar piezas (`focus`). Así sirve igual
   al esquema analógico y al montaje digital, y no toca su código.
   Se recalcula con `bw:project-changed` (lo lanzan los dos editores al
   guardar) y con el evento `storage` (cambios desde otra pestaña).
   ============================================================ */

import { T } from './i18n.js';
import { checkAnalog, checkDigital, countIssues, setCatalog } from './erc.js';
/* El catálogo de piezas llega por `fetch` y `checkAnalog` es síncrono: se pide
   aquí, al cargar el módulo, y el ERC lo usará en cuanto esté para avisar de
   sobretensión (plan 03 · S3). Si no llega, el ERC funciona igual. */
import { loadCatalog } from '../parts/catalog.js';
loadCatalog().then(setCatalog).catch(() => { /* sin catálogo, sin ese aviso */ });
import { diagnose } from './diagnose.js';
import { buildBom, buildLabBom, bomCsv, bomCount, estimateBom, shopUrl, shopLocale, setShopLocale } from './bom.js';
import { toSpice, toKicad } from './export.js';
import { buildGuide, labGuide, sheetHtml, LEVEL_TEXT } from './guide.js';
import { PROJECT_EVENT } from '../project-events.js';
import { lang } from '../i18n.js';
import { collectProject } from '../project-model.js';
import { projectLink } from '../share-url.js';
import { track } from '../metrics.js';

const ICON = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.6v5.4"/><circle cx="12" cy="16.4" r="1.05" fill="currentColor" stroke="none"/></svg>',
  warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.8 21 19.6H3z"/><path d="M12 9.6v4.6"/><circle cx="12" cy="16.9" r="1.05" fill="currentColor" stroke="none"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4"/><circle cx="12" cy="7.8" r="1.05" fill="currentColor" stroke="none"/></svg>',
  review: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4.5H6.6A1.6 1.6 0 0 0 5 6.1v12.3A1.6 1.6 0 0 0 6.6 20h10.8a1.6 1.6 0 0 0 1.6-1.6V6.1a1.6 1.6 0 0 0-1.6-1.6H15"/><rect x="9" y="3" width="6" height="3.2" rx="1"/><path d="M8.6 12.6l2.2 2.2 4.6-4.6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5V15"/><path d="M8 11l4 4 4-4"/><path d="M4 16.5v3A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-3"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/></svg>'
};

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

/* La hoja de estilos se pide una vez, la primera vez que se monta. */
function ensureCss() {
  if (document.getElementById('bwDesignCss')) return;
  const link = document.createElement('link');
  link.id = 'bwDesignCss';
  link.rel = 'stylesheet';
  link.href = new URL('../../css/design.css', import.meta.url).href;
  document.head.appendChild(link);
}

function download(name, text, type) {
  const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* Nombre de fichero sin caracteres raros. */
const fileBase = s => (String(s || 'breadwire').normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'breadwire');

/* ------------------------------------------------------------
   initDesignPanel(opts)
   ------------------------------------------------------------
   opts.kind     'analog' | 'digital'
   opts.host     contenedor (con position) donde se cuelgan pastilla y panel
   opts.source() → { netlist } (analógico) | { lab } (digital)
   opts.helpers  digital: { buildNets, settle, chipMeta, chipDef, libPins, netLoad }
   opts.values   analógico: { resValue, resOhms, ledName, ledVf, board }
   opts.name(type) → nombre traducido de una pieza
   opts.focus(refs) selecciona y encuadra esas piezas en el editor
   opts.title()  → título del proyecto
   ------------------------------------------------------------ */
export function initDesignPanel(opts) {
  if (typeof document === 'undefined' || !opts || !opts.host) return null;
  ensureCss();
  const host = opts.host;
  const digital = opts.kind === 'digital';
  const values = opts.values || {};
  const name = opts.name || (t => t);
  const title = () => (opts.title && opts.title()) || T('Mi circuito');

  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'dz-chip';
  chip.id = 'bwDesignChip';
  chip.setAttribute('aria-expanded', 'false');
  chip.setAttribute('aria-controls', 'bwDesignPanel');

  const panel = document.createElement('section');
  panel.className = 'dz-panel';
  panel.id = 'bwDesignPanel';
  panel.hidden = true;
  panel.setAttribute('aria-label', T('Diseño'));
  /* `corner: 'top'`: arriba a la derecha, para las páginas que ya usan
     la esquina de abajo (el esquemático flotante del 3D digital). */
  if (opts.corner === 'top') { chip.classList.add('dz-top'); panel.classList.add('dz-top'); }
  host.appendChild(chip);
  host.appendChild(panel);

  const TABS = digital
    ? [['review', T('Revisión')], ['bom', T('Materiales')], ['guide', T('Proyecto')]]
    : [['review', T('Revisión')], ['bom', T('Materiales')], ['guide', T('Proyecto')], ['export', T('Exportar')]];
  let tab = 'review';
  try { const saved = localStorage.getItem('wireboard.design.tab.v1'); if (TABS.some(t => t[0] === saved)) tab = saved; } catch (_) {}

  let data = null;
  let issues = [];
  let timer = 0;
  let sig = '';
  /* Resultado de «Copiar enlace»: se pinta dentro de la pestaña y se
     borra al cambiar de pestaña o al repintar por un cambio del circuito. */
  let shareNote = '';
  /* Diagnóstico guiado (plan 06 · N-04): se calcula al pulsar, no en cada
     repintado, y se tira cuando el circuito cambia. */
  let diagnosis = null;

  /* ---------- cálculo ---------- */
  function compute() {
    let src = null;
    try { src = opts.source(); } catch (_) { src = null; }
    data = src || {};
    try {
      issues = digital ? checkDigital(data.lab, opts.helpers) : checkAnalog(data.netlist);
    } catch (e) {
      console.warn('[breadwire] revisión del diseño:', e && e.message);
      issues = [];
    }
  }
  const empty = () => (digital
    ? !(data.lab && data.lab.comps && data.lab.comps.length)
    : !(data.netlist && data.netlist.components && data.netlist.components.length));

  function issueText(i) { return T(i.msg, i.vars); }

  /* Qué fracción del ancho del lienzo tapa el panel abierto. */
  function coverage() {
    if (panel.hidden) return { coverRight: 0 };
    const hw = host.clientWidth || 1;
    return { coverRight: (panel.offsetWidth + 28) / hw };
  }

  /* ---------- pastilla ---------- */
  function paintChip() {
    const n = countIssues(issues);
    let cls = 'ok', icon = ICON.check, text = T('Sin errores');
    if (empty()) { cls = 'idle'; icon = ICON.review; text = T('Revisión'); }
    else if (n.error) { cls = 'err'; icon = ICON.error; text = n.error === 1 ? T('1 error') : T('{n} errores', { n: n.error }); }
    else if (n.warning) { cls = 'warn'; icon = ICON.warning; text = n.warning === 1 ? T('1 aviso') : T('{n} avisos', { n: n.warning }); }
    if (!empty() && n.error && n.warning) text += ' · ' + (n.warning === 1 ? T('1 aviso') : T('{n} avisos', { n: n.warning }));
    chip.className = 'dz-chip ' + cls + (panel.hidden ? '' : ' open') + (opts.corner === 'top' ? ' dz-top' : '');
    chip.innerHTML = icon + '<span>' + esc(text) + '</span>';
    chip.title = T('Revisión del diseño, materiales y exportar');
  }

  /* ---------- pestañas ---------- */
  function paintDiagnose() {
    if (digital) return '';
    const refs = list => list.map(r => `<button type="button" class="dz-ref" data-refs="${esc(r)}">${esc(r)}</button>`).join('');
    let html = `<div class="dz-diag"><button type="button" class="dz-btn" data-act="diagnose">` +
      `${ICON.review}<span>${esc(T(diagnosis ? 'Revisar otra vez' : '¿Por qué no funciona?'))}</span></button>`;
    if (diagnosis) {
      html += `<ul class="dz-diag-list">` + diagnosis.checks.map(c =>
        `<li class="${c.ok ? 'ok' : 'bad'}">${c.ok ? ICON.check : ICON.warning}` +
        `<span>${esc(T(c.label))}</span>${refs(c.refs)}</li>`
      ).join('') + '</ul>';
      if (diagnosis.ok) html += `<p class="dz-note">${esc(T('El circuito pasa las cinco comprobaciones.'))}</p>`;
    }
    return html + '</div>';
  }

  function paintReview() {
    if (empty()) return `<p class="dz-empty">${esc(T('Dibuja un circuito y aquí aparecerá su revisión.'))}</p>`;
    const diagBox = paintDiagnose();
    if (!issues.length) {
      return diagBox + `<div class="dz-allgood">${ICON.check}<div><b>${esc(T('Todo en orden'))}</b><p>${esc(T('Ninguna regla encuentra problemas en este circuito.'))}</p></div></div>`;
    }
    const groups = [['error', T('Errores')], ['warning', T('Avisos')], ['info', T('Notas')]];
    let html = '';
    for (const [lv, label] of groups) {
      const list = issues.filter(i => i.level === lv);
      if (!list.length) continue;
      html += `<h3 class="dz-h">${esc(label)} <span>${list.length}</span></h3><ul class="dz-list">`;
      list.forEach(i => {
        const refs = i.refs.map(r => `<button type="button" class="dz-ref" data-refs="${esc(r)}">${esc(r)}</button>`).join('');
        const k = issues.indexOf(i);
        html += `<li class="dz-issue ${lv}" data-k="${k}">${ICON[lv]}<div><p>${esc(issueText(i))}</p>${refs ? `<div class="dz-refs">${refs}</div>` : ''}</div></li>`;
      });
      html += '</ul>';
    }
    return diagBox + html;
  }

  function bomRows() {
    if (digital) return buildLabBom(data.lab, { chipMeta: opts.helpers && opts.helpers.chipMeta });
    return buildBom(data.netlist, {
      resValue: values.resValue, ledName: values.ledName, name,
      board: values.board ? values.board() : null, label: T
    });
  }

  function paintBom() {
    if (empty()) return `<p class="dz-empty">${esc(T('Sin piezas todavía.'))}</p>`;
    const rows = bomRows();
    const body = rows.map(r => `<tr class="${r.kind}"><td class="n">${r.qty}</td><td><b>${esc(T(r.name))}</b>${r.value ? ` <span class="dz-val">${esc(T(r.value))}</span>` : ''}<div class="dz-sub">${esc([r.refs.join(', '), T(r.pkg)].filter(Boolean).join(' · '))}</div>${r.note ? `<div class="dz-note">${esc(T(r.note))}</div>` : ''}</td></tr>`).join('');
    const est = estimateBom(rows);
    const shop = est.lines.map(r => {
      const label = [r.buy + ' ×', T(r.name), r.value && r.value !== r.name ? esc(T(r.value)) : '']
        .filter(Boolean).join(' ');
      const price = r.line == null ? esc(T('Precio no disponible')) : est.money(r.line);
      return `<li><span>${label}</span><span class="dz-shop-price">${price} · ` +
        `<a href="${esc(shopUrl({ ...r, name: T(r.name) }))}" target="_blank" rel="noopener">${esc(T('Buscar'))}</a></span></li>`;
    }).join('');
    const otraMoneda = est.locale === 'co' ? T('Ver los precios en euros') : T('Ver los precios en pesos colombianos');
    return `<p class="dz-lead">${esc(T('{n} piezas en {g} grupos.', { n: bomCount(rows), g: rows.filter(r => r.kind === 'part').length }))}` +
      ` · ≈ ${est.money(est.total)}</p>
      <table class="dz-bom"><tbody>${body}</tbody></table>
      <details class="dz-shop">
        <summary>${esc(T('Lista de la compra (con margen)'))} · ≈ ${est.money(est.total)}</summary>
        <ul>${shop}</ul>
        <p class="dz-note">${esc(T('Precios orientativos; no incluyen envío.'))}</p>
        <p class="dz-note"><button type="button" class="dz-link" data-act="shop-locale">${esc(otraMoneda)}</button></p>
      </details>
      <div class="dz-actions">
        <button type="button" class="dz-btn primary" data-act="csv">${ICON.download}<span>${esc(T('Descargar CSV'))}</span></button>
        <button type="button" class="dz-btn" data-act="csv-supplier" title="${esc(T('Columnas Comment, Designator y Footprint, las que piden los servicios de montaje'))}">${ICON.download}<span>${esc(T('CSV para montaje'))}</span></button>
      </div>`;
  }

  function guide() {
    const bom = bomRows();
    const ctx = { title: title(), bom, issues, label: T, name, value: c => (c.type === 'resistor' && c.bands && values.resValue ? values.resValue(c.bands) : c.type === 'led' && c.color && values.ledName ? values.ledName(c.color) : '') };
    return digital ? labGuide(data.lab, opts.helpers || {}, ctx) : buildGuide(data.netlist, ctx);
  }

  function paintGuide() {
    if (empty()) return `<p class="dz-empty">${esc(T('Sin piezas todavía.'))}</p>`;
    const g = guide();
    const preview = g.steps.slice(0, 4).map(s => `<li>${esc(s)}</li>`).join('');
    const more = g.steps.length > 4 ? `<p class="dz-sub">${esc(T('… y {n} pasos más en la hoja.', { n: g.steps.length - 4 }))}</p>` : '';
    return `<div class="dz-tags">
        <span class="dz-tag lvl-${g.level}">${esc(T(LEVEL_TEXT[g.level]))}</span>
        <span class="dz-tag">≈ ${g.minutes} min</span>
        <span class="dz-tag">${esc(T('{n} piezas', { n: g.parts }))}</span>
        <span class="dz-tag">${esc(T('{n} conexiones', { n: g.connections }))}</span>
      </div>
      <p class="dz-lead">${esc(T('La hoja reúne piezas, tabla de patas, pasos de montaje y la revisión, lista para imprimir o guardar en PDF.'))}</p>
      <ol class="dz-steps">${preview}</ol>${more}
      <div class="dz-actions">
        <button type="button" class="dz-btn primary" data-act="sheet">${ICON.open}<span>${esc(T('Abrir hoja del proyecto'))}</span></button>
      </div>
      <p class="dz-note">${esc(T('Comparte el proyecto con «Copiar enlace»: viaja comprimido y no hace falta cuenta.'))}</p>`;
  }

  function paintExport() {
    if (empty()) return `<p class="dz-empty">${esc(T('Sin piezas todavía.'))}</p>`;
    const sp = toSpice(data.netlist, { resOhms: values.resOhms, ledVf: values.ledVf, label: T, title: title() });
    const kc = toKicad(data.netlist, { resOhms: values.resOhms, title: title() });
    const note = list => (list.length ? `<p class="dz-note">${esc(T('Sin modelo, no se exportan: {refs}.', { refs: list.join(', ') }))}</p>` : '');
    const defs = sp.defaults.length ? `<p class="dz-sub">${esc(T('Con valor típico (el esquema no guarda el suyo): {refs}.', { refs: sp.defaults.join(', ') }))}</p>` : '';
    return `<div class="dz-card">
        <h3>SPICE <span class="dz-ext">.cir</span></h3>
        <p>${esc(T('Para simular en ngspice o LTspice. El − de la alimentación es el nodo 0.'))}</p>
        ${defs}${note(sp.skipped)}
        <button type="button" class="dz-btn" data-act="spice">${ICON.download}<span>${esc(T('Descargar .cir'))}</span></button>
      </div>
      <div class="dz-card">
        <h3>KiCad <span class="dz-ext">.net</span></h3>
        <p>${esc(T('Netlist con símbolos y huellas THT. En KiCad: editor de PCB → Archivo → Importar → Netlist.'))}</p>
        ${note(kc.skipped)}
        <button type="button" class="dz-btn" data-act="kicad">${ICON.download}<span>${esc(T('Descargar .net'))}</span></button>
      </div>`;
  }

  function paintPanel() {
    if (panel.hidden) return;
    const tabs = TABS.map(([id, label]) => {
      const n = id === 'review' ? countIssues(issues) : null;
      const badge = n && (n.error || n.warning) ? `<span class="dz-badge ${n.error ? 'err' : 'warn'}">${n.error + n.warning}</span>` : '';
      return `<button type="button" role="tab" class="dz-tab${id === tab ? ' on' : ''}" id="dzTab-${id}" aria-selected="${id === tab}" aria-controls="dzBody" data-tab="${id}" tabindex="${id === tab ? 0 : -1}">${esc(label)}${badge}</button>`;
    }).join('');
    const body = tab === 'bom' ? paintBom() : tab === 'guide' ? paintGuide() : tab === 'export' ? paintExport() : paintReview();
    const scroll = panel.querySelector('.dz-body');
    const top = scroll && panel.dataset.tab === tab ? scroll.scrollTop : 0;
    panel.innerHTML = `<header class="dz-head"><h2>${esc(T('Diseño'))}</h2>
        <button type="button" class="dz-x dz-share" data-act="share" title="${esc(T('Copiar enlace'))}" aria-label="${esc(T('Copiar enlace'))}">${ICON.open}</button>
        <button type="button" class="dz-x" data-act="close" title="${esc(T('Cerrar'))}" aria-label="${esc(T('Cerrar'))}">${ICON.close}</button></header>
      <div class="dz-tabs" role="tablist" aria-label="${esc(T('Diseño'))}">${tabs}</div>
      <div class="dz-body" id="dzBody" role="tabpanel" aria-labelledby="dzTab-${tab}">
        ${shareNote ? `<p class="dz-note dz-share-note" role="status">${esc(shareNote)}</p>` : ''}${body}</div>`;
    panel.dataset.tab = tab;
    const nb = panel.querySelector('.dz-body');
    if (nb) nb.scrollTop = top;
  }

  /* Firma de lo que se pinta: si no cambia, no se repinta (el
     repaso periódico del digital no debe reiniciar animaciones ni
     quitarle el ratón a nadie). */
  function signature() {
    try {
      const d = digital
        ? (data.lab ? data.lab.comps.map(c => c.id + c.type + (c.col || '') + (c.closed ? 1 : 0)).join() + '|' + data.lab.wires.map(w => w.a.comp + w.a.pin + w.b.comp + w.b.pin).join() : '')
        : JSON.stringify(data.netlist || null);
      return d + '#' + issues.map(i => i.code + i.refs.join()).join();
    } catch (_) { return String(Math.random()); }
  }

  function refresh(force) {
    compute();
    const next = signature();
    if (!force && next === sig) return;
    sig = next;
    diagnosis = null;
    paintChip();
    paintPanel();
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => refresh(), 250); };

  /* ---------- abrir y cerrar ---------- */
  function setOpen(on) {
    /* A ≤640 el panel se abre como hoja sobre la ventana entera. Dentro
       del lienzo no puede: `#canvasWrap` tiene `transform` y
       `overflow:hidden`, así que un `position:fixed` suyo se resuelve
       contra el lienzo —no contra la ventana— y la paleta, que va
       después en el documento, lo tapa. Medido el 31 oct a 375: el aviso
       quedaba detrás y su botón no se podía pulsar. En pantalla ancha se
       queda donde siempre, colgado del lienzo. */
    const hoja = on && typeof window !== 'undefined' && window.matchMedia
      && window.matchMedia('(max-width:640px)').matches;
    if (hoja && panel.parentElement !== document.body) document.body.appendChild(panel);
    else if (!hoja && panel.parentElement !== host) host.appendChild(panel);
    panel.hidden = !on;
    chip.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) {
      compute();
      paintPanel();
      panel.classList.remove('dz-in');
      void panel.offsetWidth;
      panel.classList.add('dz-in');
      const cur = panel.querySelector('.dz-tab.on');
      if (cur) cur.focus({ preventScroll: true });
    }
    paintChip();
  }

  chip.addEventListener('click', () => setOpen(panel.hidden));

  panel.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t || !panel.contains(t)) return;
    if (t.dataset.tab) {
      tab = t.dataset.tab;
      shareNote = '';
      try { localStorage.setItem('wireboard.design.tab.v1', tab); } catch (_) {}
      paintPanel();
      const cur = panel.querySelector('.dz-tab.on');
      if (cur) cur.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.refs && opts.focus) { opts.focus(t.dataset.refs.split(','), coverage()); return; }
    const act = t.dataset.act;
    if (act === 'close') { setOpen(false); chip.focus(); return; }
    const base = fileBase(title());
    if (act === 'csv') { download(base + '-materiales.csv', bomCsv(bomRows(), 'generic', { label: T }), 'text/csv;charset=utf-8'); track('proyecto_exportado', { format: 'csv' }); }
    if (act === 'csv-supplier') { download(base + '-bom-montaje.csv', bomCsv(bomRows(), 'supplier', { label: T }), 'text/csv;charset=utf-8'); track('proyecto_exportado', { format: 'csv-montaje' }); }
    if (act === 'spice') { download(base + '.cir', toSpice(data.netlist, { resOhms: values.resOhms, ledVf: values.ledVf, label: T, title: title() }).text); track('proyecto_exportado', { format: 'spice' }); }
    if (act === 'kicad') { download(base + '.net', toKicad(data.netlist, { resOhms: values.resOhms, title: title() }).text); track('proyecto_exportado', { format: 'kicad' }); }
    if (act === 'sheet') {
      const html = sheetHtml(guide(), { label: T, lang: lang(), issueText });
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      const w = window.open(url, '_blank');
      if (!w) download(base + '-hoja.html', html, 'text/html;charset=utf-8');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      track('proyecto_exportado', { format: 'hoja' });
    }
    if (act === 'share') copyShareLink();
    /* La lista de la compra en pesos colombianos o en euros (N-05,
       revisión 26 oct): se guarda y se repinta. */
    if (act === 'shop-locale') {
      setShopLocale(shopLocale() === 'co' ? 'es' : 'co');
      paintPanel();
    }
    if (act === 'diagnose') {
      try { diagnosis = diagnose(data.netlist); } catch (_) { diagnosis = null; }
      paintPanel();
    }
  });

  /* Copiar el enlace del proyecto (plan 06 · N-10). El portapapeles puede
     faltar (http sin localhost, permisos): se intenta el API moderno y,
     si no, el `textarea` clásico. Nunca se deja al usuario sin respuesta. */
  async function copyShareLink() {
    try {
      const project = collectProject(digital ? 'digital' : 'analog');
      if (!project || project.empty) {
        shareNote = T('Este proyecto está vacío.');
        paintPanel();
        return;
      }
      const link = await projectLink(project);
      /* Asa para las sondas y para depurar: el enlace generado, sin
         depender del permiso del portapapeles. */
      panel.dataset.shareLink = link;
      let copied = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(link);
          copied = true;
        }
      } catch (_) { copied = false; }
      if (!copied) copied = legacyCopy(link);
      shareNote = copied
        ? T('Enlace copiado: cualquiera con él puede ver el circuito.')
        : link;
    } catch (err) {
      shareNote = err && err.code === 'TOO_LONG'
        ? T('El proyecto no cabe en un enlace; descárgalo como archivo.')
        : T('No se pudo copiar el enlace.');
    }
    paintPanel();
  }

  function legacyCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand && document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (_) { return false; }
  }

  /* Pulsar el texto de un aviso también lleva a sus piezas. */
  panel.addEventListener('dblclick', e => {
    const li = e.target.closest('.dz-issue');
    if (!li || !opts.focus) return;
    const i = issues[Number(li.dataset.k)];
    if (i && i.refs.length) opts.focus(i.refs, coverage());
  });

  /* Flechas entre pestañas (patrón de pestañas de la WAI-ARIA). */
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') { setOpen(false); chip.focus(); return; }
    if (!e.target.classList || !e.target.classList.contains('dz-tab')) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const ids = TABS.map(t => t[0]);
    const k = ids.indexOf(tab);
    tab = ids[(k + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
    paintPanel();
    const cur = panel.querySelector('.dz-tab.on');
    if (cur) cur.focus();
    e.preventDefault();
  });

  window.addEventListener(PROJECT_EVENT, schedule);
  window.addEventListener('storage', e => { if (!e.key || /^wireboard\./.test(e.key)) schedule(); });
  /* El montaje digital cambia también sin guardarse (el automático, o un
     interruptor que se pulsa): con el panel abierto se repasa cada poco. */
  if (digital) setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 2000);

  refresh(true);
  return { refresh: () => refresh(true), open: () => setOpen(true), close: () => setOpen(false), issues: () => issues };
}
