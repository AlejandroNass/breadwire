/* ============================================================
   breadwire · tutorial interactivo de bienvenida
   ------------------------------------------------------------
   Se muestra la PRIMERA vez que alguien entra al traductor de
   esquemático (index.html). Es un recorrido guiado que:

     · resalta el elemento real de la interfaz de cada paso
       (lienzo, paleta, herramientas, menú Archivo, navegación,
        tuerca de configuración) con un foco recortado sobre el
        resto, no una caja genérica;
     · mueve el globo de texto al lado que deja ver el elemento
       señalado, con animación;
     · deja navegar con Siguiente / Anterior, con las flechas del
       teclado y con Esc;
     · tiene un botón claro de **Saltar tutorial** siempre visible,
       y una casilla «No volver a mostrar».

   Se recuerda en localStorage (`wireboard.tutorial.v1`) que ya se ha
   visto, así que solo aparece una vez. `openTutorial()` lo reabre a
   mano (por ejemplo desde la ayuda); `resetTutorial()` lo marca como
   no visto para que vuelva a salir.

   El tutorial NO toca el esquema ni el montaje: solo lee la posición
   de los elementos para señalar por dónde va. Todos los textos van en
   español y se traducen con `t()`.
   ============================================================ */
import { t } from './i18n.js';

export const TUTORIAL_KEY = 'wireboard.tutorial.v1';

/* Los pasos. `anchor` es un selector CSS del elemento real a señalar;
   `side` es el lado preferido del globo ('right' | 'left' | 'top' |
   'bottom'). Si el ancla no existe en esta página, el paso se salta. */
function STEPS() {
  return [
    {
      anchor: 'main',
      side: 'left',
      title: t('Te damos la bienvenida a breadwire'),
      desc: t('Un recorrido rápido por la interfaz. Puedes saltarlo cuando quieras.')
    },
    {
      anchor: '#canvasWrap, #canvasInner, #svg',
      side: 'left',
      title: t('Este es el lienzo'),
      desc: t('Aquí dibujas el circuito: colocas los componentes, los unes con cables y ves si hay algún error de conexión mientras trabajas.')
    },
    {
      anchor: '#palette, aside',
      side: 'left',
      title: t('La paleta de componentes'),
      desc: t('Toda la electrónica está aquí, por categorías. Escribe en el buscador y el componente que quieras aparece al instante.')
    },
    {
      anchor: '#toolbar',
      side: 'bottom',
      title: t('Coloca y conecta'),
      desc: t('Pulsa un componente y haz clic en el lienzo para ponerlo; con «Cable» (o W) unes un pin con otro. «Seleccionar» (V) mueve y selecciona.')
    },
    {
      anchor: '#fileMenu, #toolbar',
      side: 'bottom',
      title: t('Ejemplos listos para usar'),
      desc: t('El menú Archivo trae ejemplos montados (LED, medidor de desfase, divisor): la forma más rápida de ver breadwire en acción.')
    },
    {
      anchor: '.step-box, header',
      side: 'bottom',
      title: t('El montaje, en 2D y 3D'),
      desc: t('Los tres pasos —esquemático, protoboard 2D y 3D— están en esta caja. El traductor coloca y cablea solo lo que dibujaste.')
    },
    {
      anchor: '#themeGear',
      side: 'bottom',
      title: t('Siempre a mano'),
      desc: t('En la tuerca tienes el tema, el idioma y esta misma ayuda. ¡Ya puedes empezar a construir!')
    }
  ];
}

const CSS_ID = 'bw-tour-style';

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById(CSS_ID)) return;
  if (!document.head && !document.documentElement) return;
  if (typeof document.createElement !== 'function') return;
  const st = document.createElement('style');
  st.id = CSS_ID;
  st.textContent = `
  /* La guía es una capa fija que ocupa la pantalla y **recorta** lo que
     lleva dentro. El aro y la tarjeta van en «absolute» (no en «fixed»)
     justo por eso: un hijo fijo se sale del recorte y, si asoma un par
     de píxeles —lo normal al señalar una barra que ocupa todo el ancho de
     un móvil—, ensancha el viewport de maquetación y la página entera se
     queda con scroll horizontal. En «absolute» su sistema de coordenadas
     sigue siendo la capa, que mide exactamente la pantalla (inset:0), así
     que las posiciones que calcula placePop valen igual. El velo oscuro
     del aro (una sombra de 9999 px) se recorta al borde de la pantalla, que
     es justo lo que se quiere ver. */
  .bw-tour{position:fixed;inset:0;z-index:200;font-family:var(--sans);overflow:hidden}
  .bw-tour-spot{
    position:absolute;z-index:201;pointer-events:none;
    border-radius:12px;border:2px solid var(--accent);
    box-shadow:0 0 0 9999px rgba(4,6,10,.62), 0 0 0 4px rgba(var(--accent-rgb),calc(.18 * var(--glow,1))), 0 0 26px rgba(var(--accent-rgb),calc(.5 * var(--glow,1)));
    transition:top .38s cubic-bezier(.22,.61,.36,1),left .38s cubic-bezier(.22,.61,.36,1),
               width .38s cubic-bezier(.22,.61,.36,1),height .38s cubic-bezier(.22,.61,.36,1),
               opacity .28s ease;
  }
  .bw-tour-spot.bw-tour-noanim{transition:opacity .2s ease}
  .bw-tour-pop{
    position:absolute;z-index:202;width:min(360px,calc(100vw - 32px));
    padding:18px 18px 16px;border-radius:14px;
    background:var(--glass-solid);border:1px solid var(--glass-border-hi);
    box-shadow:var(--glass-shadow),var(--glass-specular),0 0 24px rgba(var(--accent-rgb),calc(.16 * var(--glow,1)));
    color:var(--text);
    transition:top .34s cubic-bezier(.22,.61,.36,1),left .34s cubic-bezier(.22,.61,.36,1),opacity .25s ease;
  }
  .bw-tour-pop.bw-tour-enter{animation:bwTourIn .3s cubic-bezier(.22,.61,.36,1) both}
  @keyframes bwTourIn{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){
    .bw-tour-spot,.bw-tour-pop{transition:opacity .18s ease}
    .bw-tour-pop.bw-tour-enter{animation:none}
  }
  .bw-tour-kicker{
    display:inline-flex;align-items:center;gap:6px;margin-bottom:7px;
    font:600 10.5px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--accent-ink);
  }
  .bw-tour-title{margin:0 0 6px;font-size:16.5px;font-weight:600;line-height:1.25;color:var(--text)}
  .bw-tour-desc{margin:0 0 14px;font-size:13px;line-height:1.55;color:var(--text-dim)}
  .bw-tour-bar{height:3px;border-radius:3px;background:var(--glass-control);overflow:hidden;margin-bottom:14px}
  .bw-tour-fill{height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,var(--metal-copper),var(--accent));transition:width .38s cubic-bezier(.22,.61,.36,1)}
  .bw-tour-dots{display:flex;gap:5px;align-items:center;margin-bottom:14px}
  .bw-tour-dot{width:6px;height:6px;border-radius:50%;background:var(--glass-control-hi);transition:background .25s,transform .25s}
  .bw-tour-dot.on{background:var(--accent);transform:scale(1.5)}
  .bw-tour-actions{display:flex;align-items:center;gap:8px}
  .bw-tour-actions .bw-tour-spacer{flex:1}
  .bw-tour-btn{
    padding:8px 13px;border-radius:9px;cursor:pointer;
    font:600 12.5px var(--sans);color:var(--text-dim);
    background:var(--glass-control);border:1px solid var(--glass-border);
    transition:background .16s,border-color .16s,color .16s,transform .12s;
  }
  .bw-tour-btn:hover{color:var(--text);background:var(--glass-control-hi);border-color:var(--glass-border-hi);transform:translateY(-1px)}
  .bw-tour-btn:disabled{opacity:.4;cursor:default;transform:none}
  .bw-tour-btn.primary{
    color:#04121a;background:rgba(var(--accent-rgb),.94);border-color:transparent;
    box-shadow:0 0 16px rgba(var(--accent-rgb),calc(.3 * var(--glow,1)));
  }
  .bw-tour-btn.primary:hover{background:var(--accent);color:#04121a}
  .bw-tour-skip{
    display:block;width:100%;margin-top:11px;padding:7px;
    background:transparent;border:0;border-top:1px solid var(--border);
    color:var(--text-mute);cursor:pointer;font:500 11.5px var(--sans);
    transition:color .16s;
  }
  .bw-tour-skip:hover{color:var(--err)}
  .bw-tour-check{
    display:flex;align-items:center;gap:7px;margin-top:10px;
    font-size:11.5px;color:var(--text-mute);cursor:pointer;user-select:none;
  }
  .bw-tour-check input{accent-color:var(--accent);width:13px;height:13px;cursor:pointer}
  `;
  (document.head || document.documentElement).appendChild(st);
}

/* ¿Ya se ha visto? Se guarda `{seen:true, at:timestamp}`. */
function hasSeen() {
  try {
    const raw = localStorage.getItem(TUTORIAL_KEY);
    if (!raw) return false;
    const v = JSON.parse(raw);
    return !!(v && v.seen);
  } catch (_) { return false; }
}

function markSeen() {
  try { localStorage.setItem(TUTORIAL_KEY, JSON.stringify({ seen: true, at: Date.now() })); } catch (_) {}
}

export function resetTutorial() {
  try { localStorage.removeItem(TUTORIAL_KEY); } catch (_) {}
}

function firstExisting(selector) {
  if (!selector || typeof document.querySelector !== 'function') return null;
  const parts = String(selector).split(',');
  for (let i = 0; i < parts.length; i++) {
    const el = document.querySelector(parts[i].trim());
    if (el && el.offsetWidth + el.offsetHeight > 0) return el;
  }
  return null;
}

function rectOf(el) {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

/* Coloca el globo en el lado pedido, sin salirse de la ventana. */
/* Tamaño visible real.
   `innerWidth` es el viewport de MAQUETACIÓN: si algo no cabe, Chrome lo
   ensancha para que quepa, y entonces medir contra `innerWidth` es medir
   contra el propio desbordamiento (el aro se salía 2 px, ensanchaba la
   página 2 px, y el recorte siguiente ya no lo veía). `visualViewport` da
   el ancho de la pantalla de verdad y corta el bucle. */
function viewportSize() {
  const vv = (typeof window !== 'undefined') ? window.visualViewport : null;
  return {
    vw: (vv && vv.width) ? vv.width : window.innerWidth,
    vh: (vv && vv.height) ? vv.height : window.innerHeight
  };
}

function placePop(pop, spot, side) {
  const pad = 14;
  const { vw, vh } = viewportSize();
  const pw = pop.offsetWidth || 360, ph = pop.offsetHeight || 200;
  let top, left;

  const fitsRight = spot.left + spot.width + pad + pw + pad <= vw;
  const fitsLeft = spot.left - pad - pw - pad >= 0;
  const fitsBottom = spot.top + spot.height + pad + ph + pad <= vh;
  const fitsTop = spot.top - pad - ph - pad >= 0;

  let use = side;
  if (use === 'right' && !fitsRight) use = fitsLeft ? 'left' : (fitsBottom ? 'bottom' : 'top');
  else if (use === 'left' && !fitsLeft) use = fitsRight ? 'right' : (fitsBottom ? 'bottom' : 'top');
  else if (use === 'bottom' && !fitsBottom) use = fitsTop ? 'top' : (fitsRight ? 'right' : 'left');
  else if (use === 'top' && !fitsTop) use = fitsBottom ? 'bottom' : (fitsRight ? 'right' : 'left');

  if (use === 'right') { left = spot.left + spot.width + pad; top = spot.top + spot.height / 2 - ph / 2; }
  else if (use === 'left') { left = spot.left - pad - pw; top = spot.top + spot.height / 2 - ph / 2; }
  else if (use === 'bottom') { left = spot.left + spot.width / 2 - pw / 2; top = spot.top + spot.height + pad; }
  else { left = spot.left + spot.width / 2 - pw / 2; top = spot.top - pad - ph; }

  top = Math.max(pad, Math.min(vh - ph - pad, top));
  left = Math.max(pad, Math.min(vw - pw - pad, left));
  pop.style.top = top + 'px';
  pop.style.left = left + 'px';
}

let active = null;

export function closeTutorial() {
  if (!active) return;
  const { root, onKey, onResize } = active;
  document.removeEventListener('keydown', onKey, true);
  window.removeEventListener('resize', onResize);
  window.removeEventListener('scroll', onResize, true);
  if (root && root.parentNode) root.parentNode.removeChild(root);
  try { document.body.style.removeProperty('overflow'); } catch (_) {}
  active = null;
}

export function openTutorial(opts) {
  if (typeof document === 'undefined') return null;
  /* El DOM simulado de los tests no trae `body`/`addEventListener`; ahí
     el tutorial simplemente no se abre (no hay nada que señalar). */
  if (!document.body || typeof document.body.appendChild !== 'function'
      || typeof document.addEventListener !== 'function'
      || typeof window === 'undefined' || !window.addEventListener) return null;
  const o = opts || {};
  ensureStyles();
  closeTutorial();

  const all = STEPS();
  const steps = all.filter(s => firstExisting(s.anchor) || s.anchor === 'main');
  if (!steps.length) return null;

  const root = document.createElement('div');
  root.className = 'bw-tour';

  const spot = document.createElement('div');
  spot.className = 'bw-tour-spot bw-tour-noanim';
  const pop = document.createElement('div');
  pop.className = 'bw-tour-pop bw-tour-enter';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-modal', 'false');
  pop.setAttribute('aria-label', t('Te damos la bienvenida a breadwire'));

  root.appendChild(spot);
  root.appendChild(pop);
  document.body.appendChild(root);

  let i = 0;
  /* La casilla «No volver a mostrar» nace marcada: el tutorial se
     recuerda igual al cerrarlo, y desmarcarla significa «enséñamelo
     otra vez la próxima vez». */
  let noShow = true;

  function renderStep() {
    const s = steps[i];
    const total = steps.length;
    pop.innerHTML =
      '<div class="bw-tour-kicker">' + t('Paso {n} de {total}', { n: i + 1, total }) + '</div>' +
      '<h3 class="bw-tour-title">' + s.title + '</h3>' +
      '<p class="bw-tour-desc">' + s.desc + '</p>' +
      '<div class="bw-tour-bar"><i class="bw-tour-fill" style="width:' + (((i + 1) / total) * 100) + '%"></i></div>' +
      '<div class="bw-tour-dots">' + steps.map((_, k) =>
        '<span class="bw-tour-dot' + (k === i ? ' on' : '') + '"></span>').join('') + '</div>' +
      '<div class="bw-tour-actions">' +
      '<button type="button" class="bw-tour-btn" data-prev' + (i === 0 ? ' disabled' : '') + '>' + t('Anterior') + '</button>' +
      '<span class="bw-tour-spacer"></span>' +
      '<button type="button" class="bw-tour-btn primary" data-next>' + (i === total - 1 ? t('Terminar') : t('Siguiente')) + '</button>' +
      '</div>' +
      '<label class="bw-tour-check"><input type="checkbox" data-noshow' + (noShow ? ' checked' : '') + '>' + t('No volver a mostrar') + '</label>' +
      '<button type="button" class="bw-tour-skip" data-skip>' + t('Saltar tutorial') + '</button>';

    /* Elemento señalado */
    const el = firstExisting(s.anchor);
    if (el) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = rectOf(el);
      const pad = 4;
      /* El foco se recorta a la ventana. El aro se infla unos píxeles por
         fuera del elemento, y si éste toca un borde —lo normal en un móvil,
         donde la barra ocupa todo el ancho— el aro se salía de la pantalla y
         arrastraba consigo el ancho de la página entera (scroll horizontal en
         un móvil). */
      const vw = viewportSize().vw, vh = viewportSize().vh;
      const izq = Math.max(0, r.left - pad);
      const arr = Math.max(0, r.top - pad);
      const der = Math.min(vw, r.left + r.width + pad);
      const aba = Math.min(vh, r.top + r.height + pad);
      spot.style.top = arr + 'px';
      spot.style.left = izq + 'px';
      spot.style.width = Math.max(0, der - izq) + 'px';
      spot.style.height = Math.max(0, aba - arr) + 'px';
      spot.style.opacity = '1';
      requestAnimationFrame(() => {
        spot.classList.remove('bw-tour-noanim');
        placePop(pop, spot.getBoundingClientRect(), s.side);
      });
    } else {
      spot.style.opacity = '0';
      placePop(pop, { top: innerHeight / 2 - 60, left: innerWidth / 2 - 180, width: 360, height: 120 }, 'bottom');
    }

    pop.querySelector('[data-prev]').addEventListener('click', () => { if (i > 0) { i--; renderStep(); } });
    pop.querySelector('[data-next]').addEventListener('click', () => { if (i < total - 1) { i++; renderStep(); } else finish(); });
    pop.querySelector('[data-skip]').addEventListener('click', finish);
    const cb = pop.querySelector('[data-noshow]');
    if (cb) cb.addEventListener('change', () => { noShow = cb.checked; });
  }

  function finish() {
    /* Cerrar por cualquier vía marca el tutorial como visto: si no,
       volvería a salir en cada recarga. Si el usuario DESMARCA «No
       volver a mostrar», se borra la marca para que vuelva a salir. */
    if (noShow) markSeen(); else resetTutorial();
    closeTutorial();
    if (typeof o.onDone === 'function') { try { o.onDone(); } catch (_) {} }
  }

  const onKey = e => {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); finish(); }
    else if (e.key === 'ArrowRight') { e.stopPropagation(); e.preventDefault(); if (i < steps.length - 1) { i++; renderStep(); } else finish(); }
    else if (e.key === 'ArrowLeft') { e.stopPropagation(); e.preventDefault(); if (i > 0) { i--; renderStep(); } }
  };
  const onResize = () => { const el = firstExisting(steps[i].anchor); if (el) { const r = rectOf(el); const pad = 4; spot.style.top=(r.top-pad)+'px'; spot.style.left=(r.left-pad)+'px'; spot.style.width=(r.width+pad*2)+'px'; spot.style.height=(r.height+pad*2)+'px'; placePop(pop, spot.getBoundingClientRect(), steps[i].side); } };

  active = { root, onKey, onResize };
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', onResize, true);

  renderStep();
  const first = pop.querySelector('[data-next]');
  if (first && first.focus) first.focus();
  return root;
}

/* Se llama desde el arranque del editor. Solo abre el tutorial si el
   usuario no lo ha visto nunca; si ya lo vio, no hace nada. */
export function maybeStartTutorial(view) {
  if (view && view !== 'schematic') return null;
  if (hasSeen()) return null;
  return openTutorial();
}
