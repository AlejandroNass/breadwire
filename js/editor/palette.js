import { setTool } from './actions.js';
import { DEFS, KEYS } from './components.js';

/* ============================================================
   Paleta de componentes (lateral derecho)
   ============================================================ */
export const PALETTE_GROUPS = [
  { id: 'fuentes', name: 'Fuentes', icon: 'battery', items: ['battery', 'vsource', 'isource', 'vsource_ac', 'isource_ac'] },
  /* La tierra tiene su propio grupo porque no es una fuente: es un
     símbolo de referencia. Va sola, y así se encuentra de un vistazo. */
  { id: 'referencia', name: 'Referencia', icon: 'gnd', items: ['gnd'] },
  { id: 'basicos', name: 'Básicos', icon: 'resistor', items: ['resistor', 'capacitor', 'capacitor_el', 'inductor', 'fuse', 'thermistor', 'potentiometer', 'switch', 'pushbutton', 'transformer', 'bridge'] },
  { id: 'semis', name: 'Semiconductores', icon: 'led', items: ['diode', 'zener', 'led', 'photodiode', 'ldr'] },
  { id: 'transistores', name: 'Transistores', icon: 'npn', items: ['npn', 'pnp', 'transistor'] },
  { id: 'integrados', name: 'Integrados', icon: 'lm311', items: ['regulator', 'lm311', 'lm358', 'opamp', 'acs712'] },
  { id: 'digital', name: 'Digital', icon: 'mcu', items: ['mcu', 'display'] },
  { id: 'actuadores', name: 'Actuadores', icon: 'motor', items: ['motor', 'buzzer'] }
];

export const PALETTE_VIEWBOX = {
  gnd: '-30 -30 60 56',
  potentiometer: '-66 -46 132 92',
  pushbutton: '-30 -30 60 60',
  regulator: '-46 -46 92 92',
  vsource_ac: '-46 -46 92 92',
  isource_ac: '-46 -46 92 92',
  motor: '-46 -46 92 92',
  ldr: '-50 -50 100 100',
  buzzer: '-46 -46 92 92',
  lm311: '-110 -160 220 320',
  lm358: '-110 -160 220 320',
  opamp: '-90 -110 180 220',
  acs712: '-110 -130 220 260',
  transformer: '-110 -80 220 160',
  bridge: '-110 -110 220 220',
  mcu: '-120 -390 240 780',
  display: '-130 -270 260 540'
};

export function symSVG(type) {
  const d = DEFS[type];
  if (!d) return '';
  const inner = typeof d.svg === 'function' ? d.svg({ subtype: 'NPN' }) : d.svg;
  const vb = PALETTE_VIEWBOX[type] || '-46 -46 92 92';
  return `<svg class="psym" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
}

/* ============================================================
   Buscador de componentes
   ------------------------------------------------------------
   El texto de búsqueda se guarda aquí y `renderPalette()` lo aplica:
   filtra los componentes por nombre visible, id de tipo y categoría,
   ignorando acentos y mayúsculas. Cuando hay búsqueda activa las
   categorías con coincidencias se abren solas y las demás se ocultan;
   si nada coincide se enseña el aviso «sin resultados».
   ============================================================ */
let query = '';

/* Normaliza para comparar: minúsculas y sin acentos (así «potenciometro»
   encuentra «Potenciómetro»). */
function norm(s) {
  return String(s == null ? '' : s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/* ¿Coincide el componente con `q` (ya normalizado)? Se busca en el
   nombre, el id de tipo, la categoría y la tecla de atajo. */
function matches(type, groupName, q) {
  const d = DEFS[type];
  const kk = Object.keys(KEYS).find(k => KEYS[k] === type);
  const hay = [d && d.name, type, groupName, kk].map(norm).join(' ');
  return hay.includes(q);
}

export function getPaletteQuery() { return query; }

export function setPaletteQuery(v) {
  query = norm(v).trim();
  renderPalette();
}

export function renderPalette() {
  const $pb = document.getElementById('paletteBody');
  if (!$pb) return;
  const q = query;
  const searching = q.length > 0;
  let anyHit = false;

  $pb.innerHTML = PALETTE_GROUPS.map((g, gi) => {
    const items = searching ? g.items.filter(t => matches(t, g.name, q)) : g.items;
    if (searching && !items.length) return '';
    if (items.length) anyHit = true;
    /* Sin búsqueda, TODAS las categorías nacen CERRADAS: la paleta
       aparece plegada al abrir el programa (antes se desplegaba sola la
       primera, «Fuentes», y el usuario lo veía como un menú abierto
       sin haberlo pedido). Con búsqueda van abiertas las que tienen
       coincidencias, para que se vean al instante. */
    const open = searching;
    return `<div class="pgroup ${open ? 'open' : ''}">
      <button class="phead" type="button" aria-expanded="${open}">
        ${symSVG(g.icon)}
        <span class="ptxt">${g.name}</span>
        <span class="pchev">▾</span>
      </button>
      <div class="pitems">${items.map((t, i) => {
        const d = DEFS[t];
        const kk = Object.keys(KEYS).find(k => KEYS[k] === t);
        return `<button class="pitem" data-tool="${t}" type="button" style="animation-delay:${i * 45}ms">
          ${symSVG(t)}
          <span class="pname">${d.name}</span>
          ${kk ? `<kbd>${kk.toUpperCase()}</kbd>` : ''}
        </button>`;
      }).join('')}</div>
    </div>`;
  }).join('');

  const empty = document.getElementById('paletteEmpty');
  if (empty) empty.hidden = !(searching && !anyHit);
}

export function initPalette() {
  const $pb = document.getElementById('paletteBody');
  $pb.addEventListener('click', e => {
    const head = e.target.closest('.phead');
    if (head) {
      const g = head.closest('.pgroup');
      const willOpen = !g.classList.contains('open');
      g.parentElement.querySelectorAll('.pgroup.open').forEach(o => o.classList.remove('open'));
      if (willOpen) g.classList.add('open');
      head.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      return;
    }
    const item = e.target.closest('.pitem');
    if (item) setTool(item.dataset.tool);
  });

  /* Buscador. Se filtra al teclear (input) y con `Esc` se limpia. */
  const input = document.getElementById('paletteSearch');
  const clear = document.getElementById('paletteSearchClear');
  if (input) {
    input.addEventListener('input', () => {
      if (clear) clear.hidden = !input.value;
      setPaletteQuery(input.value);
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') { input.value = ''; if (clear) clear.hidden = true; setPaletteQuery(''); }
    });
  }
  if (clear) {
    clear.addEventListener('click', () => {
      if (input) { input.value = ''; input.focus(); }
      clear.hidden = true;
      setPaletteQuery('');
    });
  }
}
