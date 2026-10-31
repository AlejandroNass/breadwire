/* ============================================================
   breadwire · tema compartido (Esquema, Protoboard 2D y 3D)
   ------------------------------------------------------------
   Guarda el tema (o el «Color propio» con su color) en localStorage, los aplica como variables CSS sobre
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
/* Las versiones del proyecto (plan 06 · N-11) se cuelgan desde aquí y no desde
   `js/shell.js` por la regla 10: `protoboard3d.html` monta la tuerca por su
   cuenta y sí tiene proyecto. `versions-ui.js` no importa este módulo. */
import { buildVersionsSection } from './versions-ui.js';
/* La barra de las lecciones guiadas (plan 06 · N-13) se monta desde aquí por
   la misma razón que las versiones: hay páginas que no pasan por `shell.js`.
   No hace nada si la URL no trae `?leccion=`. */
import { initLessonBar } from './lessons-ui.js';

export const THEME_KEY = 'wireboard.theme.v1';
/* Paleta de acentos permitida (estricta). */
export const ACCENT_PALETTE = [
  '#E63946', '#1D3557', '#2A9D8F', '#F4A261', '#7209B7', '#4CC9F0',
  '#F72585', '#3A0CA3', '#4361EE', '#FFB703', '#52B788', '#D90429',
  '#0F172A', '#1E293B', '#334155', '#475569', '#F8FAFC', '#94A3B8',
  '#3B82F6', '#10B981', '#EF4444', '#F59E0B', '#64748B', '#00F5D4'
];

export const DEFAULT_ACCENT = '#00e0ff';
/* Acento del tema secreto «Claude». */
export const CLAY = '#D97757';

/* ============================================================
   Dos formas de vestir la app (26 oct, a petición del dueño):
   · **Tema**: cada tema trae SU color y no se toca. Elegir un tema
     apaga el selector de color.
   · **Color propio**: un fondo neutro (oscuro o claro) con el color
     que se elija. Elegir un color quita el tema.
   Nunca las dos cosas a la vez: así no hay combinaciones feas ni temas
   que parezcan el mismo con otro acento.

   Los siete temas base son distintos de verdad (fondo, superficies,
   metal y acento propios); los secretos sólo aparecen al pulsar Neón →
   Medianoche → Noche azul, en ese orden, y siguen a la vista mientras
   el panel esté abierto: se esconden al cerrarlo (hay que repetir la
   combinación para volver a verlos).
   ============================================================ */
export const BASE_THEMES = ['default', 'dark', 'midnight', 'neon', 'pcb', 'light', 'sepia'];
export const SECRET_THEMES = ['workbuddy', 'deepseek', 'ivory', 'japan'];
export const CUSTOM_THEMES = ['custom', 'custom-light'];
/* «Tostado» ya no sale en el panel (era casi igual que el
   predeterminado), pero quien lo tuviera guardado lo sigue viendo. */
const LEGACY_THEMES = ['toast'];
const VALID_THEMES = BASE_THEMES.concat(SECRET_THEMES, CUSTOM_THEMES, LEGACY_THEMES);
/* La combinación que abre los temas secretos. */
const SECRET_COMBO = ['neon', 'midnight', 'dark'];

/* El color de cada tema. Los de «Color propio» usan el elegido. */
export const THEME_ACCENT = {
  default: '#FFC83D', toast: '#00E0FF', dark: '#7DD3FC', midnight: '#A78BFA',
  neon: '#2FFCB4', pcb: '#E0B04A', light: '#E5484D', sepia: '#B87333',
  ivory: CLAY, workbuddy: '#12C29B', deepseek: '#4D6BFE', japan: '#E8452C'
};
/* Cociente de contraste WCAG entre dos colores. */
function contraste(a, b) {
  const la = relativeLuminance(a.r, a.g, a.b);
  const lb = relativeLuminance(b.r, b.g, b.b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function isCustom(base) { return CUSTOM_THEMES.indexOf(base) >= 0; }

const LABELS = {
  default: 'breadwire', toast: 'Tostado', dark: 'Noche azul', midnight: 'Medianoche',
  neon: 'Neón', pcb: 'Placa', light: 'Papel', sepia: 'Sepia',
  ivory: 'Claude', workbuddy: 'WorkBuddy', deepseek: 'DeepSeek', japan: 'Japón'
};
/* Una línea por tema: lo que lo hace distinto. */
const NOTES = {
  default: 'Azul plano y amarillo',
  dark: 'Noche profunda y azul hielo',
  midnight: 'Negro total y violeta',
  neon: 'Alto contraste, verde eléctrico',
  pcb: 'Máscara verde y cobre dorado',
  light: 'Papel blanco y tinta roja',
  sepia: 'Papel viejo y cobre',
  ivory: 'Marfil y arcilla, con serifa',
  workbuddy: 'Blanco limpio y verde menta',
  deepseek: 'Azul ballena sobre blanco',
  japan: 'Tinta sumi, bermellón y sakura'
};
/* Apariencia: sólo cuenta en «Color propio» (fondo oscuro o claro). */
export function appearanceOf(base) { return isLightBase(base) ? 'light' : 'dark'; }
const AP_Icons = {
  light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.9 1.9M16.7 16.7l1.9 1.9M18.6 5.4l-1.9 1.9M7.3 16.7l-1.9 1.9"/></svg>',
  dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1z"/></svg>'
};
/* Los temas claros necesitan el acento oscurecido para leerse como texto
   (ver `accentInk`). */
const LIGHT_BASES = new Set(['ivory', 'light', 'sepia', 'deepseek', 'workbuddy', 'custom-light']);
export function isLightBase(base) { return LIGHT_BASES.has(base); }
/* Muestra de la tarjeta: [fondo, superficie, acento]. Los valores
   reales viven en theme.css. */
const PREVIEW = {
  default: ['#0b1a33', '#13284d', '#ffc83d'],
  dark: ['#05080f', '#0e1522', '#7dd3fc'],
  midnight: ['#000000', '#0d0b14', '#a78bfa'],
  neon: ['#040406', '#0e0e16', '#2ffcb4'],
  pcb: ['#06231a', '#0d3326', '#e0b04a'],
  light: ['#fbfbfa', '#ffffff', '#e5484d'],
  sepia: ['#f4ead6', '#fbf5e9', '#b87333'],
  ivory: ['#f5f4ef', '#ffffff', '#d97757'],
  workbuddy: ['#ffffff', '#f4f5f6', '#12c29b'],
  deepseek: ['#f5f7ff', '#ffffff', '#4d6bfe'],
  japan: ['#131015', '#1d181d', '#e8452c']
};

/* ---------- fondo: sólido o interactivo ----------
   Va aparte del tema (su propia clave) porque vale igual con cualquier
   tema, secreto o «Color propio». `data-bg` en <html> lo lee el CSS
   (`solid` quita el brillo y la rejilla) y `js/home-bg.js` (qué fondo
   animado pinta la portada). Con movimiento reducido el fondo animado
   no se mueve, se elija lo que se elija. */
export const BG_KEY = 'wireboard.bg.v1';

/* Qué secciones de la tuerca dejó abiertas el usuario. El panel se abre en
   cada visita: volver a desplegar lo mismo no es recordar, es olvidar. */
export const GEAR_KEY = 'wireboard.gear.v1';
/* «tema» es el de la idea de cada tema secreto (sakura, la ballena, las
   chispas, las huellas; js/home-bg.js) y, en los demás, la corriente. */
export const BG_STYLES = ['tema', 'corriente', 'osciloscopio', 'binario', 'nodos', 'ondas'];
const BG_LABELS = { tema: 'Del tema', corriente: 'Corriente', osciloscopio: 'Señal', binario: 'Binario', nodos: 'Nodos', ondas: 'Ondas' };
const BG_ICONS = {
  tema: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
  corriente: '<path d="M3 17h5v-6h6V7h7"/><circle cx="21" cy="7" r="1.6" fill="currentColor" stroke="none"/>',
  osciloscopio: '<path d="M2 12c2.5-7 5-7 7.5 0s5 7 7.5 0 3.5-5 5-3"/>',
  binario: '<path d="M6 4v6M10 4h3v6h-3zM6 14h3v6H6zM14 14v6"/>',
  nodos: '<circle cx="5" cy="7" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="12" cy="18" r="2"/><path d="M7 7.5l9-2M6.2 8.8l4.8 7.6M17 7l-4 9"/>',
  ondas: '<circle cx="12" cy="12" r="2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8"/>'
};
let bg = { mode: 'live', style: 'tema' };

function readBg() {
  try {
    const v = JSON.parse(localStorage.getItem(BG_KEY) || 'null') || {};
    return {
      mode: v.mode === 'solid' ? 'solid' : 'live',
      style: BG_STYLES.indexOf(v.style) >= 0 ? v.style : 'tema'
    };
  } catch (_) { return { mode: 'live', style: 'tema' }; }
}

function applyBg() {
  const el = rootEl();
  if (el && typeof el.setAttribute === 'function') el.setAttribute('data-bg', bg.mode === 'solid' ? 'solid' : bg.style);
}

export function getBg() { return { mode: bg.mode, style: bg.style }; }

export function setBg(next) {
  bg = { ...bg, ...(next || {}) };
  if (BG_STYLES.indexOf(bg.style) < 0) bg.style = 'tema';
  if (bg.mode !== 'solid') bg.mode = 'live';
  try { localStorage.setItem(BG_KEY, JSON.stringify(bg)); } catch (_) {}
  applyBg();
  syncUI();
}

const listeners = new Set();
let current = { base: 'default', accent: DEFAULT_ACCENT };
let ui = null;

const GEAR_SVG =
  /* 1,8 y no 2: es el trazo del juego (`docs/DISENO.md` §5). El engranaje
   estaba al doble de grosor que los iconos de al lado. */
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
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
  const base = theme && VALID_THEMES.indexOf(theme.base) >= 0 ? theme.base : 'default';
  let accent = theme && typeof theme.accent === 'string' ? theme.accent.toUpperCase() : DEFAULT_ACCENT;
  if (!/^#[0-9A-F]{6}$/.test(accent)) accent = DEFAULT_ACCENT;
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
/* Tope de luminancia de la tinta de acento en los temas claros. Estaba en
   0,16 y dejaba pasar tintas a 0,144 que, sobre el fondo teñido de `sepia` o
   `deepseek`, se quedaban en 3,8:1. El auditor de contraste mide el cociente
   de verdad; 0,11 es el techo que lo cumple en los seis temas claros. */
const INK_MAX_LUMINANCE = 0.11;
/* Suelo de luminancia de la tinta en los temas oscuros: por debajo de esto el
   acento no se lee sobre los paneles teñidos del propio tema. */
const INK_MIN_LUMINANCE = 0.5;
export function accentInk(theme = current) {
  const accent = effectiveAccent(theme);
  const { r, g, b } = hexToRgb(accent);
  const lum = relativeLuminance(r, g, b);
  /* «Color propio»: el color es el que se eligió, pero el TEXTO de ese
     color tiene que leerse. Si contra el fondo no llega a 3:1, el texto
     pasa a blanco (color muy oscuro sobre fondo oscuro) o a negro (color
     muy claro sobre fondo claro). Los rellenos siguen con el elegido. */
  if (theme.base === 'custom') return lum < 0.12 ? '#FFFFFF' : accent;
  if (theme.base === 'custom-light') return lum > 0.27 ? '#111111' : accent;

  /* La tinta se ajusta por luminancia, no contra el fondo de la página: el
     fondo más claro es el más fácil de pasar y los paneles teñidos son los que
     mandan. En los temas oscuros no se ajustaba **nada**, y el acento rojo de
     `japón` se quedaba en 2,6:1 sobre sus propios paneles; ahora se aclara
     hasta un suelo de luminancia. */
  let cr = r, cg = g, cb = b;
  if (isLightBase(theme.base)) {
    for (let i = 0; i < 32 && relativeLuminance(cr, cg, cb) > INK_MAX_LUMINANCE; i++) {
      cr *= 0.9; cg *= 0.9; cb *= 0.9;
    }
  } else {
    for (let i = 0; i < 32 && relativeLuminance(cr, cg, cb) < INK_MIN_LUMINANCE; i++) {
      cr = cr + (255 - cr) * 0.12;
      cg = cg + (255 - cg) * 0.12;
      cb = cb + (255 - cb) * 0.12;
    }
  }
  return rgbToHex(cr, cg, cb);
}

/* Un tema lleva su color; sólo «Color propio» usa el elegido. */
export function effectiveAccent(theme = current) {
  if (isCustom(theme.base)) return theme.accent;
  return THEME_ACCENT[theme.base] || THEME_ACCENT.default;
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
  const ink = accentInk();
  setRootVar('--accent-ink', ink);
  /* El degradado de los títulos acaba en la tinta, no en el acento: con
     un color propio muy oscuro, el nombre ya no se pierde en el fondo. */
  setRootVar('--head-grad-b', ink);
  setRootVar('--accent-on-dark', relativeLuminance(r, g, b) < 0.12 ? '#FFFFFF' : accent);
  /* Texto encima del acento (botones rellenos). Antes se decidía con un
     umbral de luminancia (0,42) y eso dejaba blancos sobre acentos medios que
     no llegan a AA: el menta de `workbuddy` daba 2,28:1 y el lila de
     `midnight`, 2,72:1. Ahora se prueban los dos candidatos y gana el que más
     contraste da, que es lo único que importa. */
  /* Cuatro candidatos y gana el de más contraste: con dos, un acento medio
     dejaba la tinta en 4,44 y no llegaba. El extremo siempre pasa. */
  const cands = ['#ffffff', '#0b1a33', '#000000', '#101010'];
  let mejor = cands[0], mejorC = 0;
  for (const c of cands) {
    const rgb2 = hexToRgb(c);
    const cr = contraste({ r, g, b }, rgb2);
    if (cr > mejorC) { mejorC = cr; mejor = c; }
  }
  setRootVar('--on-accent', mejor);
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

let lastTheme = null;

export function setTheme(next) {
  if (!isCustom(current.base)) lastTheme = current.base;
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
function themeCard(b) {
  const p = PREVIEW[b] || PREVIEW.default;
  return `<button type="button" class="sp-theme" data-base="${b}" role="radio" aria-checked="false" title="${NOTES[b] || ''}">` +
    `<span class="sp-theme-dots" aria-hidden="true">` +
    p.map(c => `<i style="background:${c}"></i>`).join('') +
    `</span><span class="sp-theme-name">${LABELS[b]}</span></button>`;
}

/* Últimos temas pulsados, para la combinación secreta. */
const lastPicks = [];

function hideSecret(pop) {
  const box = pop && typeof pop.querySelector === 'function' ? pop.querySelector('#spSecret') : null;
  if (box) box.hidden = true;
  lastPicks.length = 0;
}

/* ---------- color: hex ↔ HSV ---------- */
function hexToHsv(hex) {
  const { r, g, b } = hexToRgb(hex);
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}
function hsvToHex(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
    : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255).toUpperCase();
}
const QUICK = ['#FFC83D', '#FF6B35', '#E63946', '#F72585', '#7209B7', '#4361EE', '#4CC9F0', '#2A9D8F', '#52B788', '#94A3B8'];

function revealSecret(pop, celebrate) {
  const box = pop && typeof pop.querySelector === 'function' ? pop.querySelector('#spSecret') : null;
  if (!box) return;
  box.hidden = false;
  if (celebrate && box.classList) {
    box.classList.remove('sp-secret-new');
    void box.offsetWidth;
    box.classList.add('sp-secret-new');
  }
}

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
    '<div class="sp-sec"><div class="sp-seg sp-mode" role="radiogroup" aria-label="Cómo elegir">' +
    '<button type="button" data-mode="theme" role="radio" aria-checked="true"><span>Temas</span></button>' +
    '<button type="button" data-mode="custom" role="radio" aria-checked="false"><span>Color propio</span></button>' +
    '</div></div>' +
    '<div class="sp-pane" data-pane="theme">' +
    '<div class="sp-themes" role="radiogroup" aria-label="Tema">' +
    BASE_THEMES.map(themeCard).join('') +
    '</div>' +
    '<p class="sp-hint">Cada tema trae su color. Para elegir el tuyo, «Color propio».</p>' +
    '<div class="sp-secret" id="spSecret" hidden>' +
    '<label class="sp-secret-t">Temas secretos</label>' +
    '<div class="sp-themes" role="radiogroup" aria-label="Temas secretos">' +
    SECRET_THEMES.map(themeCard).join('') +
    '</div></div>' +
    '</div>' +
    '<div class="sp-pane" data-pane="custom" hidden>' +
    '<div class="sp-sec"><label>Fondo</label>' +
    '<div class="sp-seg sp-appearance" role="radiogroup" aria-label="Fondo">' +
    ['dark', 'light'].map(a =>
      `<button type="button" data-appearance="${a}" role="radio" aria-checked="false">` +
      AP_Icons[a] + `<span>${a === 'dark' ? 'Oscuro' : 'Claro'}</span></button>`).join('') +
    '</div></div>' +
    '<div class="sp-sec sp-accents" id="spAccents"><label>Color</label>' +
    '<div class="sp-picker">' +
    '<div class="sp-sv" role="slider" tabindex="0" aria-label="Saturación y brillo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><span class="sp-sv-knob"></span></div>' +
    '<input class="sp-hue" type="range" min="0" max="360" step="1" value="190" aria-label="Tono">' +
    '<div class="sp-pick-row"><span class="sp-pick-chip" aria-hidden="true"></span>' +
    '<input class="sp-hex" type="text" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Código de color"></div>' +
    '<div class="sp-swatches" aria-label="Colores rápidos"></div>' +
    '</div>' +
    '<p class="sp-hint">Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema.</p></div>' +
    '</div>' +
    /* El fondo vale para los temas, los secretos y el «Color propio»:
       por eso va fuera de los dos paneles, al final del grupo. */
    '<div class="sp-sec sp-bgsec"><label>Animación del fondo</label>' +
    '<div class="sp-seg sp-bgmode" role="radiogroup" aria-label="Animación del fondo">' +
    '<button type="button" data-bgmode="solid" role="radio" aria-checked="false"><span>Sólido</span></button>' +
    '<button type="button" data-bgmode="live" role="radio" aria-checked="true"><span>Interactivo</span></button>' +
    '</div>' +
    '<div class="sp-bgstyles" role="radiogroup" aria-label="Estilo del fondo">' +
    BG_STYLES.map(s => `<button type="button" class="sp-bgstyle" data-bgstyle="${s}" role="radio" aria-checked="false">` +
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BG_ICONS[s]}</svg>` +
      `<span>${BG_LABELS[s]}</span></button>`).join('') +
    '</div></div>' +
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

  /* Versiones del proyecto (plan 06 · N-11). Va **antes** del acordeón a
     propósito: es un grupo plegable y necesita que le enganchen el clic, o su
     cabecera no abriría nada. `buildVersionsSection()` devuelve `null` en las
     páginas sin proyecto (portada, login, proyectos, legales), y entonces no se
     cuelga nada. */
  attachSection(buildVersionsSection);

  /* Acordeón: cada cabecera abre y cierra su grupo. El clic no debe
     llegar al `window` o el propio panel se cerraría al plegar. */
  const heads = typeof pop.querySelectorAll === 'function'
    ? Array.prototype.slice.call(pop.querySelectorAll('.sp-group-head')) : [];

  /* Qué secciones quedaron abiertas la última vez. Sólo cuentan las que se
     despliegan de verdad —las que tienen cuerpo—: el grupo del asistente es
     un botón que abre otra cosa y no se pliega. */
  const abiertasAntes = (() => {
    try {
      const v = JSON.parse(localStorage.getItem(GEAR_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (_) { return []; }
  })();
  const guardarAbiertas = () => {
    try {
      const lista = heads
        .filter(h => h.parentNode && h.parentNode.classList &&
          h.parentNode.classList.contains('open') &&
          h.parentNode.querySelector('.sp-group-body'))
        .map(h => h.parentNode.getAttribute('data-group'))
        .filter(Boolean);
      localStorage.setItem(GEAR_KEY, JSON.stringify(lista));
    } catch (_) { /* sin almacén, el panel funciona igual */ }
  };

  heads.forEach(head => {
    const group = head.parentNode;
    if (group && group.getAttribute &&
        abiertasAntes.indexOf(group.getAttribute('data-group')) >= 0) {
      group.classList.add('open');
      head.setAttribute('aria-expanded', 'true');
    }
    head.addEventListener('click', e => {
      if (e && e.stopPropagation) e.stopPropagation();
      if (!group || !group.classList) return;
      const open = !group.classList.contains('open');
      group.classList.toggle('open', open);
      head.setAttribute('aria-expanded', String(open));
      guardarAbiertas();
    });
  });

  const all = sel => (typeof pop.querySelectorAll === 'function'
    ? Array.prototype.slice.call(pop.querySelectorAll(sel)) : []);

  /* Tarjetas de tema (base y secretas). Cada pulsación entra en la
     cola de la combinación Neón → Medianoche → Noche azul. */
  const segBtns = all('.sp-themes [data-base]');
  segBtns.forEach(btn => btn.addEventListener('click', () => {
    const b = btn.getAttribute('data-base');
    setBase(b);
    /* Un tema secreto trae su fondo: se pasa a «Del tema» (si el fondo
       está en sólido, se respeta). */
    if (SECRET_THEMES.indexOf(b) >= 0 && bg.mode !== 'solid' && bg.style !== 'tema') setBg({ style: 'tema' });
    lastPicks.push(b);
    if (lastPicks.length > SECRET_COMBO.length) lastPicks.shift();
    if (lastPicks.join() === SECRET_COMBO.join()) revealSecret(pop, true);
  }));

  /* Temas | Color propio. Pasar a «Color propio» aplica ya un fondo
     neutro con el último color elegido; volver a «Temas» deja el tema
     que hubiera antes (o el predeterminado). */
  const modeBtns = all('.sp-mode [data-mode]');
  modeBtns.forEach(btn => btn.addEventListener('click', () => {
    const m = btn.getAttribute('data-mode');
    if (m === 'custom' && !isCustom(current.base)) {
      setTheme({ base: isLightBase(current.base) ? 'custom-light' : 'custom' });
      fromAccent();
    } else if (m === 'theme' && isCustom(current.base)) {
      setTheme({ base: lastTheme || 'default' });
    }
  }));

  /* Fondo sólido o interactivo, y cuál de los animados. Elegir un estilo
     es pedir el fondo interactivo. */
  const bgModeBtns = all('.sp-bgmode [data-bgmode]');
  bgModeBtns.forEach(btn => btn.addEventListener('click', () => setBg({ mode: btn.getAttribute('data-bgmode') })));
  const bgStyleBtns = all('.sp-bgstyles [data-bgstyle]');
  bgStyleBtns.forEach(btn => btn.addEventListener('click', () => setBg({ mode: 'live', style: btn.getAttribute('data-bgstyle') })));

  /* Fondo oscuro o claro del «Color propio». */
  const appBtns = all('.sp-appearance [data-appearance]');
  appBtns.forEach(btn => btn.addEventListener('click', () => {
    setBase(btn.getAttribute('data-appearance') === 'light' ? 'custom-light' : 'custom');
  }));

  /* Selector de color: un cuadro de saturación y brillo, una barra de
     tono, el código y unos colores rápidos. Cualquier color vale; elegir
     uno es elegir «Color propio». Mientras se arrastra se aplica a cada
     fotograma (requestAnimationFrame), no en cada evento. */
  const one = sel => (typeof pop.querySelector === 'function' ? pop.querySelector(sel) : null);
  const sv = one('.sp-sv'), knob = one('.sp-sv-knob'), hue = one('.sp-hue'), hexIn = one('.sp-hex'), chip = one('.sp-pick-chip');
  const swatchHost = one('.sp-swatches');
  const swBtns = [];
  const pick = { h: 190, s: 1, v: 1 };
  let queued = null;
  const pushColor = hex => {
    queued = hex;
    requestAnimationFrame(() => {
      if (!queued) return;
      const h = queued; queued = null;
      setTheme({ accent: h, base: isCustom(current.base) ? current.base : (isLightBase(current.base) ? 'custom-light' : 'custom') });
    });
  };
  const paintPicker = () => {
    const hex = hsvToHex(pick.h, pick.s, pick.v);
    if (sv) sv.style.setProperty('--hue', String(Math.round(pick.h)));
    if (knob) { knob.style.left = (pick.s * 100) + '%'; knob.style.top = ((1 - pick.v) * 100) + '%'; }
    if (hue) hue.value = String(Math.round(pick.h));
    if (chip) chip.style.background = hex;
    if (hexIn && document.activeElement !== hexIn) hexIn.value = hex;
    if (sv) sv.setAttribute('aria-valuetext', hex);
    return hex;
  };
  const fromAccent = () => { Object.assign(pick, hexToHsv(current.accent)); paintPicker(); };
  if (sv) {
    const at = e => {
      const r = sv.getBoundingClientRect();
      pick.s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      pick.v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      pushColor(paintPicker());
    };
    sv.addEventListener('pointerdown', e => { sv.setPointerCapture(e.pointerId); at(e); });
    sv.addEventListener('pointermove', e => { if (sv.hasPointerCapture(e.pointerId)) at(e); });
    sv.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
      if (!k) return;
      e.preventDefault();
      pick.s = Math.min(1, Math.max(0, pick.s + k[0]));
      pick.v = Math.min(1, Math.max(0, pick.v + k[1]));
      pushColor(paintPicker());
    });
  }
  if (hue) hue.addEventListener('input', () => { pick.h = Number(hue.value) % 360; pushColor(paintPicker()); });
  if (hexIn) hexIn.addEventListener('change', () => {
    let v = hexIn.value.trim().toUpperCase();
    if (!v.startsWith('#')) v = '#' + v;
    if (/^#[0-9A-F]{3}$/.test(v)) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
    if (!/^#[0-9A-F]{6}$/.test(v)) { paintPicker(); return; }
    Object.assign(pick, hexToHsv(v));
    pushColor(paintPicker());
  });
  if (swatchHost && typeof swatchHost.appendChild === 'function') {
    QUICK.forEach(hex => {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'sp-swatch';
      sw.setAttribute('data-accent', hex);
      sw.title = hex;
      sw.setAttribute('aria-label', 'Acento ' + hex);
      sw.style.background = hex;
      sw.addEventListener('click', () => { Object.assign(pick, hexToHsv(hex)); paintPicker(); pushColor(hex); });
      swatchHost.appendChild(sw);
      swBtns.push(sw);
    });
  }
  fromAccent();

  const closeBtn = typeof pop.querySelector === 'function' ? pop.querySelector('.sp-close') : null;
  if (closeBtn) closeBtn.addEventListener('click', () => togglePop(false, true));
  pop.addEventListener('click', e => { if (e && e.stopPropagation) e.stopPropagation(); });

  gear.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    togglePop(pop.hidden);
  });

  window.addEventListener('click', () => togglePop(false));
  window.addEventListener('keydown', e => {
    if (!e || e.key !== 'Escape') return;
    if (!ui || !ui.pop || ui.pop.hidden) return;   // ya estaba cerrado: no se toca el foco
    togglePop(false, true);
  });

  return { gear, pop, segBtns, appBtns, swBtns, modeBtns, bgModeBtns, bgStyleBtns, panes: all('.sp-pane'), fromAccent };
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

/* El panel se cuelga de la tuerca y se abre hacia su izquierda. En una
   cabecera donde la tuerca no está pegada al borde derecho —la de «Mis
   proyectos»— eso lo dejaba **163 px fuera de la pantalla**, y a 375 px se
   salía por la derecha. Se mide al abrirlo y se mete dentro. */
function meterEnPantalla(pop) {
  if (!pop || typeof pop.getBoundingClientRect !== 'function') return;
  pop.style.left = '';
  pop.style.right = '';
  const r = pop.getBoundingClientRect();
  const vw = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
  if (!vw) return;
  const margen = 8;
  let dx = 0;
  if (r.left < margen) dx = margen - r.left;
  else if (r.right > vw - margen) dx = (vw - margen) - r.right;
  if (!dx) return;
  const padre = pop.offsetParent || pop.parentElement;
  const base = padre && padre.getBoundingClientRect ? padre.getBoundingClientRect().left : 0;
  pop.style.right = 'auto';
  pop.style.left = Math.round(r.left + dx - base) + 'px';
}

/* `foco` sólo se pide cuando el cierre viene del teclado o del ✕: ahí el
   foco se quedaría en el vacío y quien navega con Tab no sabría dónde está.
   Al cerrar pulsando fuera, en cambio, el foco es de lo que se ha pulsado. */
function togglePop(open, foco) {
  if (!ui || !ui.pop) return;
  ui.pop.hidden = !open;
  if (!open) hideSecret(ui.pop);
  if (open) meterEnPantalla(ui.pop);
  /* Animación de aparición: se reaplica la clase (quitándola primero)
     para que el navegador reinicie la animación en cada apertura. */
  if (open && ui.pop.classList) {
    ui.pop.classList.remove('bw-pop-in');
    void ui.pop.offsetWidth;
    ui.pop.classList.add('bw-pop-in');
  }
  if (ui.gear && typeof ui.gear.setAttribute === 'function') ui.gear.setAttribute('aria-expanded', String(!!open));
  if (!open && foco && ui.gear && typeof ui.gear.focus === 'function') ui.gear.focus();
}

function syncUI() {
  if (!ui) return;
  const custom = isCustom(current.base);
  ui.segBtns.forEach(btn => {
    const on = !custom && btn.getAttribute('data-base') === current.base;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-checked', String(on));
  });
  if (ui.modeBtns) ui.modeBtns.forEach(btn => {
    const on = (btn.getAttribute('data-mode') === 'custom') === custom;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-checked', String(on));
  });
  if (ui.panes) ui.panes.forEach(p => { p.hidden = (p.getAttribute('data-pane') === 'custom') !== custom; });
  const app = current.base === 'custom-light' ? 'light' : 'dark';
  if (ui.appBtns) ui.appBtns.forEach(btn => {
    const on = custom && btn.getAttribute('data-appearance') === app;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-checked', String(on));
  });
  ui.swBtns.forEach(btn => btn.classList.toggle('on', custom &&
    (btn.getAttribute('data-accent') || '').toUpperCase() === current.accent.toUpperCase()));
  const solid = bg.mode === 'solid';
  if (ui.bgModeBtns) ui.bgModeBtns.forEach(btn => {
    const on = (btn.getAttribute('data-bgmode') === 'solid') === solid;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-checked', String(on));
  });
  if (ui.bgStyleBtns) ui.bgStyleBtns.forEach(btn => {
    const on = !solid && btn.getAttribute('data-bgstyle') === bg.style;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-checked', String(on));
  });
  if (ui.pop && typeof ui.pop.querySelector === 'function') {
    const box = ui.pop.querySelector('.sp-bgstyles');
    if (box && box.classList) box.classList.toggle('off', solid);
  }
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

/* ---------- (retirado) el bloque «Proyecto» del engranaje ----------
   Aquí se colgaba el grupo «Proyecto» —guardar y abrir el proyecto en un
   archivo— en las páginas que declaran `<body data-project-kind>`. Se
   retiró a petición del dueño: en el panel de configuración sobraba (es
   un panel de preferencias, no de archivos) y ocupaba media pantalla.
   El código sigue en el historial: `git show <commit>:js/project-file.js`.
   La nube no depende de él —`js/auth/cloud.js` usa `project-model.js`,
   que sigue aquí—, así que «Mis proyectos» funciona igual. */

export function initTheme(opts) {
  current = readStored();
  applyThemeVars();
  bg = readBg();
  applyBg();
  try { ui = buildUI(opts); } catch (_) { ui = null; }
  /* Lecciones guiadas: la barra de abajo. Si algo falla (sin JSON, sin red),
     la página sigue igual: la lección es una ayuda, no un requisito. */
  try { initLessonBar().catch(() => {}); } catch (_) { /* nada */ }
  syncUI();
  maybeStartAccount();
  window.addEventListener('storage', e => {
    if (e && e.key === THEME_KEY) {
      current = readStored();
      applyThemeVars();
      syncUI();
      notify();
    }
    if (e && e.key === BG_KEY) { bg = readBg(); applyBg(); syncUI(); }
  });
  return getTheme();
}
