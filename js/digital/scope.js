/* ============================================================
   Electrónica digital · osciloscopio de señales digitales
   ------------------------------------------------------------
   El `ScopeBox` de CRUMB: una ventana flotante que se arrastra por la
   pantalla, se encoge, se estira y lleva una leyenda por canal con su
   color y sus medidas (`ScopeTool` añade canales, `ScopeLegend` los
   rotula).

   Aquí NO hay tensiones. El motor es de NIVELES LÓGICOS, así que cada
   canal es una onda cuadrada de 1 y 0 muestreada en cada paso de la
   simulación: esto es un analizador lógico, no un osciloscopio de
   verdad, y la ventana lo dice en su pie. Prometer voltios medidos con
   un motor que no los mide sería mentir en la pantalla.

   La ventana no sabe de circuitos: la aplicación le pasa
   `sample(readNet)` y ella guarda. Así la parte de cálculo se prueba
   sin navegador y el motor no depende de que haya una ventana abierta.
   ============================================================ */

import { t } from '../i18n.js';
/* El trazo escalonado y la paleta NO se reescriben aquí: son los mismos
   que usa la ventanita del panel (`lib.js`). Dos copias del mismo dibujo
   acaban separándose, y `tools/dup-report.cjs --check` lo caza. */
import { scopePath, SCOPE_COLORS } from './lib.js';

/* Muestras por canal. Las 96 de la ventanita del panel son nueve
   pantallas de un reloj: no dan para ver un contador contando. 512 se
   lee y sigue siendo barato (512 números por canal). */
export const DEPTH = 512;

export const COLORS = SCOPE_COLORS;

export const KEY = 'wireboard.digital.scope.v1';

/* ---------- piezas puras (las prueba `tests/scope.test.js`) ---------- */

/* Guarda una muestra y tira las viejas. Se hace con `splice` en sitio
   porque el bucle de simulación pasa por aquí cientos de veces por
   minuto y crear un array nuevo cada vez se nota. */
export function pushSample(series, v, depth = DEPTH) {
  series.push(v ? 1 : 0);
  const sobra = series.length - depth;
  if (sobra > 0) series.splice(0, sobra);
  return series;
}

/* Onda cuadrada que ocupa el ancho entero, tenga las muestras que tenga.
   Es `scopePath` con `max` = lo que hay: así la serie corta no se queda
   pegada a la derecha con medio lienzo vacío, que es lo que hace la
   ventanita del panel (allí el hueco es la información: cuánto falta). */
export function squarePath(series, x0, y0, w, h) {
  const n = (series || []).length;
  if (n < 2) return '';
  return scopePath(series, x0, y0, w, h, n);
}

/* Lo que mide el analizador de un canal, EN MUESTRAS y no en segundos:
   el paso lo pone quien simula y la ventana no tiene por qué saberlo.
   `edges` cuenta flancos (subidas y bajadas), `pulses` las subidas, y
   `period` el hueco entre dos subidas si hay al menos dos. */
export function channelStats(series) {
  const n = (series || []).length;
  let ones = 0;
  let edges = 0;
  let pulses = 0;
  const rises = [];
  for (let i = 0; i < n; i++) {
    if (series[i]) ones++;
    if (i && series[i] !== series[i - 1]) {
      edges++;
      if (series[i]) { pulses++; rises.push(i); }
    }
  }
  let period = 0;
  if (rises.length >= 2) {
    let sum = 0;
    for (let i = 1; i < rises.length; i++) sum += rises[i] - rises[i - 1];
    period = sum / (rises.length - 1);
  }
  return {
    n,
    edges,
    pulses,
    period,
    duty: n ? ones / n : 0,
    last: n ? (series[n - 1] ? 1 : 0) : 0
  };
}

/* Los índices donde poner un número en el eje del tiempo. Se eligen
   redondos (múltiplos de una potencia de diez) para que el eje se lea
   sin contar rayitas. */
export function axisTicks(n, want = 6) {
  const out = [];
  if (n < 2) return out;
  const raw = n / Math.max(2, want);
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
  const step = Math.max(1, Math.round(raw / pow) * pow);
  for (let i = n - 1; i >= 0; i -= step) out.push(i);
  return out.reverse();
}

/* CSV de todos los canales, una columna por canal y una fila por
   muestra. Las muestras se alinean por el FINAL: los canales añadidos
   más tarde tienen menos historia, y rellenar por delante con vacío es
   lo único honesto (no se inventa un 0 que no se midió). */
export function csvOf(channels) {
  const list = (channels || []).filter(c => c && c.series);
  if (!list.length) return '';
  const n = Math.max(...list.map(c => c.series.length));
  const head = ['muestra'].concat(list.map(c => c.label || c.id));
  const rows = [head.join(',')];
  for (let i = 0; i < n; i++) {
    const row = [i];
    for (const c of list) {
      const off = n - c.series.length;
      const k = i - off;
      row.push(k >= 0 && k < c.series.length ? c.series[k] : '');
    }
    rows.push(row.join(','));
  }
  return rows.join('\n');
}

/* ---------- la ventana ---------- */

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') return raw;
  } catch (_) { /* sin almacén: se abre con lo de siempre */ }
  return null;
}

function savePrefs(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) { /* nada */ }
}

/* `opts.onChange` se avisa cuando cambian los canales (para repintar el
   panel que los ofrece); `opts.onSample` no existe a propósito: la
   ventana no empuja nada hacia fuera, sólo guarda lo que le llega. */
export function createScope(opts = {}) {
  const maxChannels = opts.maxChannels || COLORS.length;
  const chans = [];
  let root = null;
  let bodyEl = null;
  let headEl = null;
  let axisEl = null;
  let isOpen = false;
  let collapsed = false;
  let box = { x: null, y: null, w: 540, h: 320 };
  let drag = null;
  let resize = null;

  const prefs = loadPrefs();
  if (prefs) {
    collapsed = !!prefs.collapsed;
    for (const k of ['x', 'y', 'w', 'h']) {
      if (Number.isFinite(prefs[k])) box[k] = prefs[k];
    }
  }

  const persist = () => savePrefs({ ...box, collapsed });

  function build() {
    root = document.createElement('section');
    root.className = 'dg-scope-win';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', t('Osciloscopio digital'));
    root.hidden = true;
    root.innerHTML =
      '<header class="dg-sc-head">' +
        '<span class="dg-sc-title">' + esc(t('Osciloscopio digital')) + '</span>' +
        '<span class="dg-sc-badge">' + esc(t('1 y 0 · sin tensiones')) + '</span>' +
        '<button class="dg-sc-btn" type="button" data-sc="clear" title="' +
          esc(t('Vaciar las trazas')) + '">' + esc(t('Vaciar')) + '</button>' +
        '<button class="dg-sc-btn" type="button" data-sc="csv" title="' +
          esc(t('Descargar las trazas en CSV')) + '">CSV</button>' +
        '<button class="dg-sc-btn" type="button" data-sc="fold" title="' +
          esc(t('Encoger o desplegar la ventana')) + '" aria-expanded="true">' +
          esc(t('Encoger')) + '</button>' +
        '<button class="dg-sc-btn dg-sc-x" type="button" data-sc="close" title="' +
          esc(t('Cerrar el osciloscopio')) + '">&times;</button>' +
      '</header>' +
      '<div class="dg-sc-body"></div>' +
      '<div class="dg-sc-axis"></div>' +
      '<span class="dg-sc-grip" title="' + esc(t('Estirar la ventana')) + '"></span>';
    document.body.appendChild(root);

    headEl = root.querySelector('.dg-sc-head');
    bodyEl = root.querySelector('.dg-sc-body');
    axisEl = root.querySelector('.dg-sc-axis');

    root.addEventListener('click', ev => {
      const b = ev.target.closest('[data-sc]');
      if (!b) return;
      const what = b.getAttribute('data-sc');
      if (what === 'close') close();
      else if (what === 'clear') clear();
      else if (what === 'csv') { if (opts.onCsv) opts.onCsv(csvOf(chans)); }
      else if (what === 'fold') setCollapsed(!collapsed);
    });

    /* Arrastrar por la cabecera y estirar por la esquina: es lo que hace
       `ScopeBox.Drag` / `ScopeBox.ResizeDrag` de CRUMB. El recorte a la
       ventana se hace al soltar y en cada movimiento, o la ventana se
       puede perder fuera de la pantalla y no hay forma de traerla. */
    headEl.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || ev.target.closest('[data-sc]')) return;
      const r = root.getBoundingClientRect();
      drag = { dx: ev.clientX - r.left, dy: ev.clientY - r.top };
      headEl.setPointerCapture && headEl.setPointerCapture(ev.pointerId);
      root.classList.add('dragging');
    });
    headEl.addEventListener('pointermove', ev => {
      if (!drag) return;
      place(ev.clientX - drag.dx, ev.clientY - drag.dy, box.w, box.h);
    });
    const endDrag = () => {
      if (!drag) return;
      drag = null;
      root.classList.remove('dragging');
      persist();
    };
    headEl.addEventListener('pointerup', endDrag);
    headEl.addEventListener('pointercancel', endDrag);

    const grip = root.querySelector('.dg-sc-grip');
    grip.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      const r = root.getBoundingClientRect();
      resize = { x: ev.clientX, y: ev.clientY, w: r.width, h: r.height };
      grip.setPointerCapture && grip.setPointerCapture(ev.pointerId);
    });
    grip.addEventListener('pointermove', ev => {
      if (!resize) return;
      const w = Math.max(320, resize.w + (ev.clientX - resize.x));
      const h = Math.max(180, resize.h + (ev.clientY - resize.y));
      place(box.x, box.y, w, h);
    });
    const endResize = () => {
      if (!resize) return;
      resize = null;
      persist();
    };
    grip.addEventListener('pointerup', endResize);
    grip.addEventListener('pointercancel', endResize);
  }

  /* Coloca la ventana y la mete dentro de la pantalla. `x`/`y` nulos =
     esquina de abajo a la derecha, que es donde menos estorba. */
  function place(x, y, w, h) {
    if (!root) return;
    const vw = window.innerWidth || 1200;
    const vh = window.innerHeight || 800;
    box.w = Math.max(320, Math.min(w, vw - 16));
    box.h = Math.max(180, Math.min(h, vh - 16));
    if (!Number.isFinite(x)) x = vw - box.w - 18;
    if (!Number.isFinite(y)) y = vh - box.h - 18;
    box.x = Math.max(4, Math.min(x, vw - box.w - 4));
    box.y = Math.max(4, Math.min(y, vh - (collapsed ? 44 : box.h) - 4));
    root.style.left = box.x + 'px';
    root.style.top = box.y + 'px';
    root.style.width = box.w + 'px';
    root.style.height = collapsed ? 'auto' : box.h + 'px';
  }

  function setCollapsed(on) {
    collapsed = !!on;
    if (!root) return;
    root.classList.toggle('folded', collapsed);
    const b = root.querySelector('[data-sc="fold"]');
    if (b) {
      b.setAttribute('aria-expanded', String(!collapsed));
      b.textContent = t(collapsed ? 'Desplegar' : 'Encoger');
    }
    place(box.x, box.y, box.w, box.h);
    persist();
  }

  /* Un carril por canal: leyenda (color, nombre, medidas) y la onda. */
  function render() {
    if (!root) return;
    if (!chans.length) {
      bodyEl.innerHTML = '<p class="dg-sc-empty">' +
        esc(t('No hay canales. Pulsa con el botón derecho un cable de la placa y elige «Añadir al osciloscopio».')) +
        '</p>';
      axisEl.innerHTML = '';
      return;
    }
    let html = '';
    for (const c of chans) {
      const st = channelStats(c.series);
      html += '<div class="dg-sc-lane" data-ch="' + esc(c.id) + '">' +
        '<div class="dg-sc-legend">' +
          '<i class="dg-sc-dot" style="background:' + esc(c.color) + '"></i>' +
          '<span class="dg-sc-name">' + esc(c.label) + '</span>' +
          '<span class="dg-sc-val' + (st.last ? ' on' : '') + '">' + st.last + '</span>' +
          '<span class="dg-sc-stats">' +
            esc(t('{e} flancos · {p} pulsos · periodo {per} · {duty} % alto', {
              e: st.edges, p: st.pulses,
              per: st.period ? st.period.toFixed(1) : '—',
              duty: Math.round(st.duty * 100)
            })) +
          '</span>' +
          '<button class="dg-sc-btn dg-sc-del" type="button" data-del="' + esc(c.id) + '" title="' +
            esc(t('Quitar este canal')) + '">&times;</button>' +
        '</div>' +
        '<svg class="dg-sc-wave" viewBox="0 0 512 40" preserveAspectRatio="none" aria-hidden="true">' +
          '<line class="dg-sc-mid" x1="0" y1="20" x2="512" y2="20"/>' +
          '<path class="dg-sc-trace" d="' + squarePath(c.series, 0, 0, 512, 40) + '" ' +
            'fill="none" stroke="' + esc(c.color) + '"/>' +
        '</svg>' +
      '</div>';
    }
    bodyEl.innerHTML = html;
    for (const b of bodyEl.querySelectorAll('[data-del]')) {
      b.addEventListener('click', () => removeChannel(b.getAttribute('data-del')));
    }
    /* Eje del tiempo: números de muestra, no segundos (el paso lo pone
       quien simula). Se rotula el más reciente a la derecha. */
    const n = Math.max(...chans.map(c => c.series.length));
    axisEl.innerHTML = n < 2 ? '' : axisTicks(n).map(i =>
      '<span class="dg-sc-tick" style="left:' + ((i / (n - 1)) * 100).toFixed(2) + '%">' +
      esc(String(i)) + '</span>').join('');
  }

  function addChannel(spec) {
    if (!spec || !spec.net) return null;
    const ya = chans.find(c => c.net === spec.net);
    if (ya) return ya;
    if (chans.length >= maxChannels) return null;
    const c = {
      id: spec.id || spec.net,
      net: spec.net,
      label: spec.label || spec.net,
      color: spec.color || COLORS[chans.length % COLORS.length],
      series: []
    };
    chans.push(c);
    render();
    if (opts.onChange) opts.onChange(chans.slice());
    return c;
  }

  function removeChannel(id) {
    const i = chans.findIndex(c => c.id === id);
    if (i < 0) return false;
    chans.splice(i, 1);
    render();
    if (opts.onChange) opts.onChange(chans.slice());
    return true;
  }

  function clear() {
    for (const c of chans) c.series.length = 0;
    render();
  }

  /* Una muestra por canal. `readNet` es lo único que la ventana pide al
     mundo: de qué valor está la red de este canal ahora mismo. */
  function sample(readNet) {
    if (!isOpen || !chans.length || typeof readNet !== 'function') return;
    for (const c of chans) pushSample(c.series, readNet(c.net));
    render();
  }

  function open() {
    if (!root) build();
    isOpen = true;
    root.hidden = false;
    setCollapsed(collapsed);
    place(box.x, box.y, box.w, box.h);
    render();
    persist();
  }

  function close() {
    if (!root) return;
    isOpen = false;
    root.hidden = true;
    persist();
  }

  return {
    open,
    close,
    toggle() { if (isOpen) close(); else open(); },
    isOpen() { return isOpen; },
    addChannel,
    removeChannel,
    clear,
    sample,
    render,
    channels() { return chans.slice(); },
    /* Para las sondas: el nodo y la caja, sin tener que adivinar píxeles. */
    el() { return root; },
    box() { return { ...box, collapsed }; },
    setBox(x, y, w, h) { place(x, y, w, h); persist(); }
  };
}
