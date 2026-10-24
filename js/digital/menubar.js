/* ============================================================
   Barra de menús del entorno digital
   ------------------------------------------------------------
   Logisim tiene cinco menús con 69 entradas. breadwire tenía las
   acciones repartidas en botones sueltos, así que no había forma de
   ver cuánto de Logisim estaba y cuánto no. Esto pone la barra de
   verdad: Archivo, Edición, Proyecto, Simular y Ayuda, con la MISMA
   lista de `logisim-menu.js` —la que se coteja contra el Java del
   descompilado— y con cada entrada en su sitio.

   Regla de honestidad: lo que no aplica a una página web no se
   esconde. Sale en el menú, apagado, con el motivo en el `title`.
   Un menú que oculta lo que no hace se lee como si lo hiciera todo.

   Los desplegables que dependen del estado (historial, archivos
   recientes, frecuencia del reloj, bibliotecas) se piden a `data()`
   cada vez que se abre el menú: así el historial que se enseña es el
   de este momento y no el de cuando se montó la barra.
   ============================================================ */

import { t } from '../i18n.js';
import { MENUS } from './logisim-menu.js';

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/* Un diálogo modal sencillo, que comparten «Acerca de», la referencia de
   la biblioteca, el buscador de acciones, «Analizar» y «Estadísticas».
   Se construye una vez y se rellena; no se acumulan capas. */
function makeDialog() {
  const back = el('div', 'mb-back');
  back.hidden = true;
  back.setAttribute('role', 'dialog');
  back.setAttribute('aria-modal', 'true');
  const box = el('div', 'mb-dialog');
  const head = el('div', 'mb-dialog-head');
  const title = el('h2', 'mb-dialog-title');
  const close = el('button', 'mb-dialog-close', '&times;');
  close.type = 'button';
  close.setAttribute('aria-label', t('Cerrar'));
  const body = el('div', 'mb-dialog-body');
  head.append(title, close);
  box.append(head, body);
  back.append(box);
  document.body.append(back);

  const hide = () => { back.hidden = true; body.innerHTML = ''; };
  close.addEventListener('click', hide);
  back.addEventListener('pointerdown', ev => { if (ev.target === back) hide(); });

  return {
    open(titleText, html, onMount) {
      title.textContent = titleText;
      body.innerHTML = html;
      back.hidden = false;
      close.focus();
      if (typeof onMount === 'function') onMount(body, hide);
    },
    close: hide,
    isOpen: () => !back.hidden,
    body: () => body
  };
}

/* ------------------------------------------------------------------ */
export function createMenuBar(host, { run, data }) {
  if (!host) return null;

  const dialog = makeDialog();
  let openId = null;     /* qué menú está desplegado */
  let openSub = null;    /* qué submenú está abierto dentro de él */

  const getData = () => (typeof data === 'function' ? (data() || {}) : {});

  /* Las filas de un submenú dinámico. Devuelve HTML; el clic lo atiende
     el propio manejador del panel por delegación. */
  function dynamicRows(item) {
    const d = getData();
    if (item.dyn === 'undoHistory' || item.dyn === 'redoHistory') {
      const list = item.dyn === 'undoHistory' ? (d.undo || []) : (d.redo || []);
      if (!list.length) {
        return `<div class="mb-empty">${esc(t(item.dyn === 'undoHistory' ? 'No hay nada que deshacer.' : 'No hay nada que rehacer.'))}</div>`;
      }
      /* Del más reciente al más antiguo: el paso que se acaba de hacer
         es el que está más a mano. El índice que se manda es «cuántos
         pasos hay que deshacer» (1 = el último). */
      const rows = [];
      for (let i = list.length - 1; i >= 0; i--) {
        const n = list.length - i;
        const label = list[i] ? t(list[i]) : t('Paso {n}', { n });
        rows.push(`<button class="mb-item mb-subitem" type="button" data-act="${item.dyn === 'undoHistory' ? 'undoTo' : 'redoTo'}" data-n="${n}">` +
          `${esc(label)}</button>`);
      }
      return rows.join('');
    }

    if (item.dyn === 'recent') {
      const list = d.recent || [];
      if (!list.length) return `<div class="mb-empty">${esc(t('Todavía no has abierto ningún archivo.'))}</div>`;
      return list.map((r, i) =>
        `<button class="mb-item mb-subitem" type="button" data-act="openRecent" data-n="${i}">${esc(r.name)}</button>`).join('');
    }

    if (item.dyn === 'tickFreq') {
      const hz = Number(d.tickHz) || 1;
      const opts = [0.25, 0.5, 1, 2, 4, 8, 16, 32, 64];
      return opts.map(f =>
        `<button class="mb-item mb-subitem${Math.abs(f - hz) < 1e-9 ? ' on' : ''}" type="button" data-act="tickFreq" data-hz="${f}">` +
        `${f < 1 ? String(f).replace('.', ',') : f} Hz</button>`).join('');
    }

    if (item.dyn === 'loadLib') {
      const libs = d.libs || [];
      return libs.map(l =>
        `<button class="mb-item mb-subitem" type="button" data-act="loadLib" data-lib="${esc(l.id)}">${esc(t(l.label))}</button>`).join('');
    }
    return '';
  }

  function itemRow(item) {
    const na = item.st === 'na';
    const hasSub = !!item.dyn;
    const cls = 'mb-item' + (na ? ' na' : '') + (hasSub ? ' has-sub' : '') +
      (openSub === item.id ? ' open' : '');
    const attrs = [
      `class="${cls}"`,
      `type="button"`,
      `data-item="${item.id}"`,
      na ? 'disabled aria-disabled="true"' : '',
      na ? `title="${esc(t(item.why))}"` : '',
      !na && !hasSub ? `data-act="${item.act || item.id}"` : '',
      hasSub ? `aria-expanded="${openSub === item.id ? 'true' : 'false'}"` : ''
    ].filter(Boolean).join(' ');
    const key = item.key && !na ? `<kbd>${esc(item.key)}</kbd>` : '';
    const tail = na ? `<span class="mb-na">${esc(t('no aplica'))}</span>`
      : hasSub ? `<span class="mb-arrow">▸</span>` : '';
    const row = `<button ${attrs}><span class="mb-lbl">${esc(t(item.label))}</span>${tail}${key}</button>`;
    const sub = hasSub && openSub === item.id
      ? `<div class="mb-subpanel" role="menu">${dynamicRows(item)}</div>` : '';
    return row + sub;
  }

  function render() {
    host.innerHTML = '';
    const bar = el('div', 'mb-bar');
    bar.setAttribute('role', 'menubar');
    for (const menu of MENUS) {
      const wrap = el('div', 'mb-menu' + (openId === menu.id ? ' open' : ''));
      wrap.dataset.menu = menu.id;
      const top = el('button', 'mb-top', esc(t(menu.label)));
      top.type = 'button';
      top.setAttribute('role', 'menuitem');
      top.setAttribute('aria-haspopup', 'true');
      top.setAttribute('aria-expanded', openId === menu.id ? 'true' : 'false');
      wrap.append(top);
      if (openId === menu.id) {
        const panel = el('div', 'mb-panel');
        panel.setAttribute('role', 'menu');
        /* Un separador antes de los bloques que en Logisim van aparte:
           no cambia la cuenta de entradas, sólo la lectura. */
        const sepAfter = new Set(['recent', 'saveAs', 'exportImage', 'prefs',
          'clearHistory', 'paste', 'selectAll', 'lowerBottom',
          'unload', 'removeCircuit', 'revertAppearance', 'appearance',
          'reset', 'genVhdl', 'downState', 'tickFreq', 'test']);
        panel.innerHTML = menu.items.map(item => itemRow(item) +
          (sepAfter.has(item.id) ? '<div class="mb-sep"></div>' : '')).join('');
        wrap.append(panel);
      }
      bar.append(wrap);
    }
    host.append(bar);
  }

  function closeMenus() {
    if (openId === null && openSub === null) return;
    openId = null;
    openSub = null;
    render();
  }

  function openMenu(id) {
    openId = openId === id ? null : id;
    openSub = null;
    render();
  }

  host.addEventListener('click', ev => {
    const top = ev.target.closest('.mb-top');
    if (top) {
      const id = top.parentElement.dataset.menu;
      openMenu(id);
      return;
    }
    const row = ev.target.closest('.mb-item');
    if (!row || row.disabled) return;

    /* Submenú: se despliega en el sitio (mejor que un emergente para
       una lista que puede tener veinte pasos de historial). */
    if (row.classList.contains('has-sub')) {
      const id = row.dataset.item;
      openSub = openSub === id ? null : id;
      render();
      return;
    }

    const act = row.dataset.act;
    if (!act) return;
    const n = row.dataset.n;
    const hz = row.dataset.hz;
    const lib = row.dataset.lib;
    closeMenus();
    run(act, {
      n: n == null ? null : Number(n),
      hz: hz == null ? null : Number(hz),
      lib: lib || null
    });
  });

  /* Cerrar al pinchar fuera o con Escape, como cualquier menú. */
  document.addEventListener('pointerdown', ev => {
    if (!openId) return;
    if (ev.target.closest('.mb-bar')) return;
    closeMenus();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape') return;
    if (dialog.isOpen()) { dialog.close(); return; }
    closeMenus();
  });

  render();

  return {
    render,
    close: closeMenus,
    openMenu,
    isOpen: () => !!openId,
    dialog,
    /* Para las pruebas y para el buscador: cuántas filas hay y en qué
       estado, sin tener que abrir los cinco menús a mano. */
    summary() {
      const out = {};
      for (const menu of MENUS) {
        out[menu.id] = {
          total: menu.items.length,
          hecho: menu.items.filter(i => i.st !== 'na').length,
          na: menu.items.filter(i => i.st === 'na').length
        };
      }
      return out;
    }
  };
}
