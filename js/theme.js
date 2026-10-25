/* ============================================================
   breadwire · tema compartido (Esquema, Protoboard 2D y 3D)
   ------------------------------------------------------------
   Guarda el tema base (Predeterminado / Claro / Oscuro) y el color
   de acento en localStorage, los aplica como variables CSS sobre
   <html> y sincroniza las pestañas abiertas vía eventos `storage`.

   `initTheme()` construye además el engranaje en la cabecera (a la
   derecha de la navegación) y el panel de configuración del programa:
   dentro de la tuerca viven los submenús **Tema** (tema base + color de
   acento) e **Idioma** (que aporta `js/i18n.js` con `buildLangSection()`),
   más el de **ayuda** («Cómo usar breadwire», que aporta `js/help.js`).
   `initTheme({ help: false })` deja el panel sin ese grupo: lo usa la
   portada (`home.html`), que no es una vista de trabajo. Las vistas que lo
   necesiten (por ejemplo la escena 3D) se suscriben con `onThemeChange`.
   ============================================================ */

import { buildLangSection } from './i18n.js';
import { buildHelpSection } from './help.js';

export const THEME_KEY = 'wireboard.theme.v1';
/* Paleta de acentos permitida (estricta). */
export const ACCENT_PALETTE = [
  '#E63946', '#1D3557', '#2A9D8F', '#F4A261', '#7209B7', '#4CC9F0',
  '#F72585', '#3A0CA3', '#4361EE', '#FFB703', '#52B788', '#D90429',
  '#0F172A', '#1E293B', '#334155', '#475569', '#F8FAFC', '#94A3B8',
  '#3B82F6', '#10B981', '#EF4444', '#F59E0B', '#64748B', '#00F5D4'
];

export const DEFAULT_ACCENT = '#00e0ff';
/* Acento fijo de los temas estilo Claude («Arcilla» y «Marfil»). */
export const CLAY = '#D97757';
/* Temas base. Tres oscuros cálidos/fríos y dos claros:
   · default  — charcoal cálido (la «miga»), ignora el acento.
   · dark     — negro azulado, vidrio frío.
   · midnight — azul profundo.
   · neon     — negro puro, alto contraste.
   · light    — papel blanco.
   · sepia    — papel cálido. */
export const BASE_THEMES = ['default', 'toast', 'dark', 'midnight', 'neon', 'ivory', 'light', 'sepia'];
/* Los seis temas base se agrupan por APARIENCIA. El usuario eligió el
   programa por un interruptor claro/oscuro, así que el panel empieza por
   esa decisión gruesa (Claro · Oscuro · Predeterminado) y deja los seis
   temas como afinado fino. `APPEARANCE` define a qué apariencia
   pertenece cada base; `SET_OF[apariencia]` es el tema base que se
   aplica al pulsarla (el primero de la lista). */
export const APPEARANCE = {
  default: 'default', toast: 'dark', dark: 'dark', midnight: 'dark', neon: 'dark',
  ivory: 'light', light: 'light', sepia: 'light'
};
/* Tema base que se aplica al elegir una apariencia. Claro → `light`
   (papel blanco), Oscuro → `dark` (negro azulado), Predeterminado →
   `default` (charcoal cálido, que además ignora el acento). */
export const APPEARANCE_DEFAULT = { light: 'ivory', dark: 'dark', default: 'default' };
export const APPEARANCES = ['default', 'light', 'dark'];
export function appearanceOf(base) { return APPEARANCE[base] || 'default'; }

/* Nombres de las seis tarjetas de tema. NO son «Default / Claro /
   Oscuro» a propósito: esos tres son las etiquetas del interruptor de
   APARIENCIA de arriba (`APPEARANCE_LABELS`), y repetirlas abajo
   confundía (parecían el mismo control dos veces). Cada tarjeta lleva
   un nombre propio que describe su carácter, sin invadir el
   vocabulario de la apariencia. */
const LABELS = {
  default: 'Arcilla', toast: 'Tostado', dark: 'Noche azul', midnight: 'Medianoche',
  neon: 'Neón', ivory: 'Marfil', light: 'Papel', sepia: 'Sepia'
};
const APPEARANCE_LABELS = { default: 'Predeterminado', light: 'Claro', dark: 'Oscuro' };
/* Iconos del interruptor de apariencia: sol, luna y chispa. Trazo fino,
   en la misma línea que el resto de iconos del panel. */
const AP_Icons = {
  light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.9 1.9M16.7 16.7l1.9 1.9M18.6 5.4l-1.9 1.9M7.3 16.7l-1.9 1.9"/></svg>',
  dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1z"/></svg>',
  default: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2l1.6 4.6 4.6 1.6-4.6 1.6L12 15.6l-1.6-4.6L5.8 9.4l4.6-1.6z"/><path d="M18.4 15.2l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>'
};
/* Los temas claros necesitan el acento oscurecido para leerse como texto
   (ver `accentInk`). */
const LIGHT_BASES = new Set(['ivory', 'light', 'sepia']);
export function isLightBase(base) { return LIGHT_BASES.has(base); }
/* Vista previa del selector: [fondo, superficie, metal]. Es solo la
   muestra de color de la tarjeta; los valores reales viven en theme.css. */
const PREVIEW = {
  default: ['#1f1e1d', '#2b2a27', '#d97757'],
  toast: ['#0c0a09', '#1a1614', '#c08a4e'],
  ivory: ['#f5f4ef', '#ffffff', '#d97757'],
  dark: ['#070809', '#131619', '#5b8cff'],
  midnight: ['#080b1a', '#111838', '#7aa2ff'],
  neon: ['#040406', '#0e0e16', '#2ffcb4'],
  light: ['#efe9df', '#ffffff', '#00e0ff'],
  sepia: ['#f4ead6', '#fbf5e9', '#b87333']
};

const listeners = new Set();
let current = { base: 'default', accent: DEFAULT_ACCENT };
let ui = null;

const GEAR_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<circle cx="12" cy="12" r="3.2"/>' +
  '<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 8 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3.6 15a1.65 1.65 0 0 0-1.51-1H2a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 3.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 8 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>' +
  '</svg>';

/* Icono del grupo «Tema»: medio círculo relleno (contraste claro/oscuro).
   Va en el mismo estilo de trazo que el globo del grupo «Idioma», para
   que las dos cabeceras del panel pesen lo mismo. */
const THEME_SVG =
  '<svg class="dd-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<circle cx="12" cy="12" r="8.6"/>' +
  '<path d="M12 3.4a8.6 8.6 0 0 0 0 17.2z" fill="currentColor" stroke="none"/>' +
  '</svg>';

function rootEl() { return document.documentElement || null; }

function normalize(theme) {
  const base = theme && BASE_THEMES.indexOf(theme.base) >= 0 ? theme.base : 'default';
  let accent = theme && typeof theme.accent === 'string' ? theme.accent.toUpperCase() : DEFAULT_ACCENT;
  if (ACCENT_PALETTE.indexOf(accent) < 0) accent = DEFAULT_ACCENT;
  return { base, accent };
}

function readStored() {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (_) {}
  return { base: 'default', accent: DEFAULT_ACCENT };
}

function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  if (!isFinite(n)) return { r: 0, g: 224, b: 255 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex(r, g, b) {
  const f = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + f(r) + f(g) + f(b);
}

/* Luminancia relativa (WCAG 2.1). */
function relativeLuminance(r, g, b) {
  const ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

/* Acento legible como texto.
   Sobre el sustrato oscuro el acento puro contrasta de sobra; sobre el
   vidrio claro un acento claro (el cian por defecto) se queda en 1.5:1 y
   no se lee. Aquí se oscurece la misma tonalidad por pasos hasta que
   pasa AA como texto; el acento puro se sigue usando en rellenos, bordes
   y halos. La constante sale de medir el peor caso del tema claro:
   vidrio alpha .62 sobre el extremo más oscuro del sustrato. */
const INK_MAX_LUMINANCE = 0.16;
export function accentInk(theme = current) {
  const accent = effectiveAccent(theme);
  if (!isLightBase(theme.base)) return accent;
  const { r, g, b } = hexToRgb(accent);
  let cr = r, cg = g, cb = b;
  for (let i = 0; i < 32 && relativeLuminance(cr, cg, cb) > INK_MAX_LUMINANCE; i++) {
    cr *= 0.9; cg *= 0.9; cb *= 0.9;
  }
  return rgbToHex(cr, cg, cb);
}

/* El tema "Predeterminado" ignora el acento y mantiene el color original. */
export function effectiveAccent(theme = current) {
  if (theme.base === 'default' || theme.base === 'ivory') return CLAY;
  if (theme.base === 'toast') return DEFAULT_ACCENT;
  return theme.accent;
}

function setRootVar(name, value) {
  const el = rootEl();
  if (!el || !el.style) return;
  if (typeof el.style.setProperty === 'function') el.style.setProperty(name, value);
  else el.style[name] = value;
}

export function applyThemeVars() {
  const el = rootEl();
  if (el && typeof el.setAttribute === 'function') el.setAttribute('data-theme', current.base);
  const accent = effectiveAccent();
  const { r, g, b } = hexToRgb(accent);
  setRootVar('--accent', accent);
  setRootVar('--accent-rgb', `${r}, ${g}, ${b}`);
  setRootVar('--accent-ink', accentInk());
}

function notify() {
  const snapshot = getTheme();
  listeners.forEach(cb => { try { cb(snapshot); } catch (_) {} });
}

export function getTheme() { return { base: current.base, accent: current.accent }; }

export function onThemeChange(cb) {
  if (typeof cb !== 'function') return () => {};
  listeners.add(cb);
  try { cb(getTheme()); } catch (_) {}
  return () => listeners.delete(cb);
}

export function setTheme(next) {
  current = normalize({ ...current, ...(next || {}) });
  try { localStorage.setItem(THEME_KEY, JSON.stringify(current)); } catch (_) {}
  applyThemeVars();
  syncUI();
  notify();
}

export function setBase(base) { setTheme({ base }); }

export function setAccent(accent) { setTheme({ accent }); }

/* ------------------------------------------------------------
   Interfaz: engranaje + panel de configuración del programa
   ------------------------------------------------------------
   La tuerca es el ÚNICO punto de configuración y vive en la CABECERA,
   a la derecha de la navegación (al lado de «Protoboard 3D»): solo el
   icono, con el color de acento del tema puesto sobre un fondo oscuro.
   Abre un panel con dos submenús plegables, **Tema** (los controles de
   siempre: tema base y color de acento) e **Idioma** (el grupo que
   construye `js/i18n.js`). Los grupos comparten el mismo acordeón, así
   que cualquier grupo que se cuelgue aquí dentro funciona sin tocar
   nada más, y todos nacen PLEGADOS. */
function buildUI(opts) {
  const header = typeof document.querySelector === 'function' ? document.querySelector('header') : null;
  if (!header || typeof header.appendChild !== 'function') return null;

  /* Envoltorio posicionado: el panel se cuelga de aquí para abrirse
     justo debajo de la tuerca, alineado por la derecha. */
  const wrap = document.createElement('div');
  wrap.className = 'hdr-settings';
  header.appendChild(wrap);

  const gear = document.createElement('button');
  gear.type = 'button';
  gear.id = 'themeGear';
  gear.title = 'Configuración';
  gear.setAttribute('aria-label', 'Configuración');
  gear.setAttribute('aria-expanded', 'false');
  gear.innerHTML = GEAR_SVG;
  wrap.appendChild(gear);

  const pop = document.createElement('div');
  pop.id = 'settingsPop';
  pop.className = 'settings-pop';
  pop.hidden = true;
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Configuración');
  pop.innerHTML =
    '<div class="sp-head"><h2>Configuración</h2>' +
    '<button type="button" class="sp-close" aria-label="Cerrar">✕</button></div>' +
    '<div class="sp-group" data-group="theme">' +
    '<button class="sp-group-head" type="button" aria-expanded="false">' +
    THEME_SVG +
    '<span>Tema</span><span class="sp-chev" aria-hidden="true">▾</span>' +
    '</button>' +
    '<div class="sp-group-body">' +
    '<div class="sp-sec"><label>Apariencia</label>' +
    '<div class="sp-seg sp-appearance" role="radiogroup" aria-label="Apariencia">' +
    APPEARANCES.map(a =>
      `<button type="button" data-appearance="${a}" role="radio" aria-checked="false">` +
      AP_Icons[a] + `<span>${APPEARANCE_LABELS[a]}</span></button>`).join('') +
    '</div>' +
    '<p class="sp-hint">Claro u oscuro de un toque; abajo están todos los temas.</p></div>' +
    '<div class="sp-sec"><label>Tema base</label>' +
    '<div class="sp-themes" role="radiogroup" aria-label="Tema base">' +
    BASE_THEMES.map(b => {
      const p = PREVIEW[b] || PREVIEW.default;
      return `<button type="button" class="sp-theme" data-base="${b}" role="radio">` +
        `<span class="sp-theme-dots" aria-hidden="true">` +
        p.map(c => `<i style="background:${c}"></i>`).join('') +
        `</span><span class="sp-theme-name">${LABELS[b]}</span></button>`;
    }).join('') +
    '</div></div>' +
    '<div class="sp-sec sp-accents" id="spAccents"><label>Color de acento</label>' +
    '<div class="sp-swatches"></div>' +
    '<p class="sp-hint">El acento no se aplica a Arcilla, Marfil ni Tostado: llevan el suyo.</p></div>' +
    '</div></div>';

  /* El grupo de idioma lo aporta i18n: así su lista y sus manejadores
     siguen viviendo en un solo sitio. El de ayuda lo aporta js/help.js
     (la ayuda vive DENTRO del panel, no como botón de cabecera). */
  let langGroup = null;
  try { langGroup = buildLangSection(); } catch (_) { langGroup = null; }
  if (langGroup && typeof pop.appendChild === 'function') pop.appendChild(langGroup);

  /* La portada pide el panel SIN el grupo de ayuda (`initTheme({ help:
     false })`): no hay esquema ni montaje que guiar allí. En las tres
     vistas sí se cuelga, que es la única vía a la guía desde que no hay
     botón suelto en la cabecera. */
  if (!opts || opts.help !== false) {
    let helpGroup = null;
    try { helpGroup = buildHelpSection(); } catch (_) { helpGroup = null; }
    if (helpGroup && typeof pop.appendChild === 'function') pop.appendChild(helpGroup);
  }

  wrap.appendChild(pop);

  /* A partir de aquí el panel admite grupos de fuera (la Cuenta, que
     aporta `js/auth/account-menu.js`). Se vacía la cola de los que se
     registraron antes de que existiera el panel —que es lo normal, porque
     la sesión se resuelve de forma asíncrona—. */
  sectionsHost = pop;
  flushSections();

  /* Acordeón: cada cabecera abre y cierra su grupo. El clic no debe
     llegar al `window` o el propio panel se cerraría al plegar. */
  const heads = typeof pop.querySelectorAll === 'function'
    ? Array.prototype.slice.call(pop.querySelectorAll('.sp-group-head')) : [];
  heads.forEach(head => head.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    const group = head.parentNode;
    if (!group || !group.classList) return;
    const open = !group.classList.contains('open');
    group.classList.toggle('open', open);
    head.setAttribute('aria-expanded', String(open));
  }));

  const segBtns = typeof pop.querySelectorAll === 'function'
    ? Array.prototype.slice.call(pop.querySelectorAll('.sp-themes [data-base]')) : [];
  segBtns.forEach(btn => btn.addEventListener('click', () => setBase(btn.getAttribute('data-base'))));

  /* Interruptor de apariencia (Claro / Oscuro / Predeterminado): elige el
     tema base representativo de esa apariencia. `Predeterminado` vuelve
     al charcoal cálido de siempre. */
  const appBtns = typeof pop.querySelectorAll === 'function'
    ? Array.prototype.slice.call(pop.querySelectorAll('.sp-appearance [data-appearance]')) : [];
  appBtns.forEach(btn => btn.addEventListener('click', () => {
    const app = btn.getAttribute('data-appearance');
    const base = APPEARANCE_DEFAULT[app];
    if (base) setBase(base);
  }));

  const swatchHost = typeof pop.querySelector === 'function' ? pop.querySelector('.sp-swatches') : null;
  const swBtns = [];
  if (swatchHost && typeof swatchHost.appendChild === 'function') {
    ACCENT_PALETTE.forEach(hex => {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'sp-swatch';
      sw.setAttribute('data-accent', hex);
      sw.title = hex;
      sw.setAttribute('aria-label', 'Acento ' + hex);
      sw.style.background = hex;
      sw.addEventListener('click', () => setAccent(hex));
      swatchHost.appendChild(sw);
      swBtns.push(sw);
    });
  }

  const closeBtn = typeof pop.querySelector === 'function' ? pop.querySelector('.sp-close') : null;
  if (closeBtn) closeBtn.addEventListener('click', () => togglePop(false));
  pop.addEventListener('click', e => { if (e && e.stopPropagation) e.stopPropagation(); });

  gear.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    togglePop(pop.hidden);
  });

  window.addEventListener('click', () => togglePop(false));
  window.addEventListener('keydown', e => { if (e && e.key === 'Escape') togglePop(false); });

  return { gear, pop, segBtns, appBtns, swBtns, accents: typeof pop.querySelector === 'function' ? pop.querySelector('.sp-accents') : null };
}

/* ---------- grupos de fuera ----------
   El panel nace con Tema, Idioma y Ayuda, que viven aquí mismo o en sus
   módulos. Cualquier otro grupo (hoy, la Cuenta) se cuelga con
   `registerSettingsSection(fn)`: `fn` devuelve el nodo y este módulo lo
   coloca al final del panel. Si el panel todavía no existe —lo normal,
   porque la sesión se resuelve después—, el grupo espera en la cola. */
let sectionsHost = null;
const pendingSections = [];

function attachSection(build) {
  if (!sectionsHost || typeof sectionsHost.appendChild !== 'function') return false;
  let node = null;
  try { node = build(); } catch (_) { node = null; }
  if (node) sectionsHost.appendChild(node);
  return true;
}

function flushSections() {
  while (pendingSections.length) attachSection(pendingSections.shift());
}

export function registerSettingsSection(build) {
  if (typeof build !== 'function') return;
  if (!attachSection(build)) pendingSections.push(build);
}

function togglePop(open) {
  if (!ui || !ui.pop) return;
  ui.pop.hidden = !open;
  /* Animación de aparición: se reaplica la clase (quitándola primero)
     para que el navegador reinicie la animación en cada apertura. */
  if (open && ui.pop.classList) {
    ui.pop.classList.remove('bw-pop-in');
    void ui.pop.offsetWidth;
    ui.pop.classList.add('bw-pop-in');
  }
  if (ui.gear && typeof ui.gear.setAttribute === 'function') ui.gear.setAttribute('aria-expanded', String(!!open));
}

function syncUI() {
  if (!ui) return;
  ui.segBtns.forEach(btn => btn.classList.toggle('on', btn.getAttribute('data-base') === current.base));
  /* El interruptor de apariencia se marca según la FAMILIA del tema base
     actual (light/sepia → Claro; dark/midnight/neon → Oscuro; default →
     Predeterminado), no según el tema exacto. */
  const app = appearanceOf(current.base);
  if (ui.appBtns) ui.appBtns.forEach(btn => {
    const on = btn.getAttribute('data-appearance') === app;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-checked', String(on));
  });
  ui.swBtns.forEach(btn => btn.classList.toggle('on',
    (btn.getAttribute('data-accent') || '').toUpperCase() === current.accent.toUpperCase()));
  if (ui.accents) ui.accents.classList.toggle('off', ['default', 'ivory', 'toast'].indexOf(current.base) >= 0);
}

/* ---------- la cuenta, si está configurada ----------
   `initTheme()` es la única llamada que hacen las siete páginas, así que
   es el sitio donde arrancar el bloque «Cuenta» sin tocar siete
   archivos. Va con `import()` porque `js/auth/account-menu.js` importa
   este módulo para colgarse del panel: un `import` estático sería un
   ciclo. Con la nube sin configurar, el módulo carga y no hace nada (ni
   una petición). En la pantalla de entrada no se arranca: allí el botón
   de entrar es la propia página. */
function maybeStartAccount() {
  if (typeof document === 'undefined') return;
  if (!document.body) {
    document.addEventListener('DOMContentLoaded', maybeStartAccount, { once: true });
    return;
  }
  /* El DOM de las pruebas (`tests/helpers/browser-stub.js`) no implementa
     `hasAttribute`: se pregunta solo si existe, en vez de darlo por hecho. */
  if (document.body && typeof document.body.hasAttribute === 'function'
      && document.body.hasAttribute('data-no-account')) return;
  import('./auth/account-menu.js')
    .then(m => { try { m.initAccountMenu({ projectsPage: true }); } catch (_) {} })
    .catch(() => { /* sin capa de cuenta: la app sigue en local */ });
}

/* ---------- el proyecto, si esta página tiene uno ----------
   «Guardar / Abrir un archivo» vive en el mismo panel y se arranca desde
   aquí por el mismo motivo que la cuenta: `initTheme()` es la única
   llamada que hacen las once páginas. Va con `import()` porque
   `js/project-file.js` importa este módulo para colgarse del panel: un
   `import` estático sería un ciclo. Se cuelga solo donde el `<body>`
   declara su entorno (`data-project-kind`), así que en la portada, en
   `home`, en `login`, en `projects` y en las legales no aparece. */
function maybeStartProjectFile() {
  if (typeof document === 'undefined') return;
  if (!document.body) {
    document.addEventListener('DOMContentLoaded', maybeStartProjectFile, { once: true });
    return;
  }
  if (typeof document.body.getAttribute !== 'function') return;
  const kind = document.body.getAttribute('data-project-kind');
  if (kind !== 'analog' && kind !== 'digital') return;
  import('./project-file.js')
    .then(m => { try { m.initProjectFile({ kind }); } catch (_) {} })
    .catch(() => { /* sin bloque de archivo: el resto del panel sigue */ });
}

export function initTheme(opts) {
  current = readStored();
  applyThemeVars();
  try { ui = buildUI(opts); } catch (_) { ui = null; }
  syncUI();
  maybeStartAccount();
  maybeStartProjectFile();
  window.addEventListener('storage', e => {
    if (e && e.key === THEME_KEY) {
      current = readStored();
      applyThemeVars();
      syncUI();
      notify();
    }
  });
  return getTheme();
}
