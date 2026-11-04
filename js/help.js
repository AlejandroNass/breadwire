/* ============================================================
   breadwire · «Cómo usar breadwire»
   ------------------------------------------------------------
   La ayuda vive DENTRO del panel de configuración (la tuerca), como un
   submenú plegable más, al lado de «Tema» e «Idioma»: el usuario pidió
   expresamente que no fuese un botón suelto de la cabecera. Al abrir el
   submenú se despliega la guía de uso paso a paso.

   `buildHelpSection(view)` devuelve el grupo ya montado y con sus
   manejadores; quien lo cuelga es `js/theme.js`, que es también quien
   conoce el acordeón de grupos del panel (igual que hace con la sección
   de idioma que aporta `js/i18n.js`).

   `openHelp(view)` sigue existiendo para abrir la guía sola (por
   ejemplo desde un enlace), pero la vía normal es el submenú de
   configuración. La portada, que comparte este mismo panel, pide
   `initTheme({ help: false })` y se queda sin el grupo: no hay esquema
   ni montaje que guiar allí.

   El módulo no toca ni el esquema ni el montaje: solo construye la capa
   de ayuda. Los textos se escriben en español y el traductor del DOM los
   pasa al inglés: `t()` cubre las frases exactas y las compuestas.

   Nada de esto altera el layout: el grupo se cuelga del panel, no del
   <header>.
   ============================================================ */
import { t } from './i18n.js';

const HELP_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.2a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.1-2.6 3.8"/>' +
  '<circle cx="12" cy="17.3" r="1.05" fill="currentColor" stroke="none"/></svg>';

/* Cuando nadie pasa la vista, se deduce del propio documento. Antes
   `buildHelpSection()` se llamaba siempre sin argumento y las ramas de
   esquema y placa nunca se usaban: todas las páginas enseñaban la guía
   genérica. Deducirla aquí arregla eso sin que cada HTML tenga que
   acordarse de decírselo. */
function viewOfDocument() {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  if (document.getElementById('digBody')) return 'digital';
  if (document.getElementById('svgSch')) return 'schematic';
  if (document.getElementById('svgBoard2d') || document.getElementById('threeD')) return 'board';
  return null;
}

/* Pasos comunes al esquema, adaptados por vista. Cada paso es
   `{ n, title, desc }`; `title` y `desc` se traducen al vuelo con `t()`. */
function stepsFor(view) {
  view = view || viewOfDocument();
  const common = [
    {
      title: t('Abre un ejemplo o dibuja el tuyo'),
      desc: t('En el esquema, usa el menú Archivo para cargar un ejemplo (LED, medidor de desfase, divisor) o coloca componentes desde la paleta de la derecha.')
    },
    {
      title: t('Busca cualquier componente'),
      desc: t('El buscador de la paleta filtra por nombre: escribe «led», «resistor» o «arduino» y aparece al instante, con su categoría abierta.')
    },
    {
      title: t('Mueve la vista sin perderte'),
      desc: t('Botón central, botón derecho, la tecla H o doble clic en el fondo para desplazarte. Rueda del ratón o las lupas para el zoom, y el recuadro para acercarte a una zona.')
    }
  ];
  const boardStep = {
    title: t('Lee el montaje'),
    desc: t('El traductor coloca y cablea solo: la placa muestra los componentes, los rieles y los cables. Arrastra las fuentes para reubicarlas y pulsa un cable o un componente para aislar su red.')
  };
  const guideStep = {
    title: t('Sigue la guía de montaje'),
    desc: t('La barra inferior te lleva paso a paso, componente a componente y cable a cable, revelando solo lo que ya está montado. Usa ← y → para avanzar.')
  };
  const endStep = {
    title: t('Guarda o comparte'),
    desc: t('Exporta el esquema en JSON desde el menú Archivo e impórtalo en otro equipo. Todo se guarda en el navegador y las vistas 2D y 3D se sincronizan solas.')
  };

  if (view === 'digital') {
    /* La guía del entorno digital: la tabla genera el circuito, el
       laboratorio es la placa y ahí se cablea, se programa la PLA y se
       hace correr. */
    return [
      {
        title: t('Empieza por la tabla de verdad'),
        desc: t('Marca las salidas de cada fila y el circuito se genera solo. «Generar desde la tabla» lo rehace cuando cambies algo; el esquemático, el 2D y el 3D se actualizan a la vez.')
      },
      {
        title: t('Elige cómo se construye'),
        desc: t('«Implementación» rehace el esquemático de cuatro maneras: suma de productos, producto de sumas, sólo compuertas de dos entradas o sólo NAND. El panel de la derecha cuenta compuertas y cables, y la comprobación avisa si el circuito deja de coincidir con la tabla fila por fila.')
      },
      {
        title: t('Elige el integrado'),
        desc: t('La paleta agrupa los 88 integrados por familias, más los complementos (búferes, compuertas conmutadas y XNOR) y la PLA. Pulsa uno y se coloca en la placa; también puedes añadirlo desde el desplegable de la barra.')
      },
      {
        title: t('Cablea pata con pata'),
        desc: t('Pulsa una pata y luego otra para tender el cable. Pulsa un cable para seleccionarlo y Supr para quitarlo. Los cables se colorean por red, así que dos patas unidas comparten color.')
      },
      {
        title: t('Mueve y ordena'),
        desc: t('Arrastra un integrado para cambiarle la columna. «Ordenar» los reparte sin solaparse y, si no caben en una fila, la placa crece hacia abajo en matrices.')
      },
      {
        title: t('Programa la PLA'),
        desc: t('La PLA 4×8×4 se programa desde el panel: pulsa una celda de entrada para pasar de «no importa» a la letra y a la letra negada, y marca las salidas de cada término. Debajo verás la función que has escrito como suma de mintermos.')
      },
      {
        title: t('Hazlo correr'),
        desc: t('«Paso» conmuta los relojes una vez. «Simular» los hace correr y «Velocidad» marca el ritmo. Cada reloj tiene además su propia frecuencia en el panel, así que dos pueden ir a distinta velocidad.')
      },
      {
        title: t('Guarda o comparte'),
        desc: t('«Guardar» baja el circuito y el montaje a un archivo, y «Abrir» lo devuelve. Además se guarda solo en el navegador: al recargar sigue donde lo dejaste.')
      }
    ];
  }
  if (view === 'schematic') {
    return [common[0], {
      title: t('Dibuja las conexiones'),
      desc: t('Pulsa «Cable» (o W) y haz clic en un pin y luego en otro para unirlos. «Seleccionar» (V) mueve y selecciona; arrastra en vacío para seleccionar en bloque y Supr para borrar.')
    }, common[1], common[2], endStep];
  }
  if (view === 'board' || view === 'board3d') {
    return [common[0], boardStep, guideStep, {
      title: t('Ajusta el tablero'),
      desc: t('Elige cuántas placas y de qué tamaño con los menús de la barra, y regula la densidad y los rieles. «Fijar» congela el circuito para que no se toque por accidente.')
    }, common[2], endStep];
  }
  return [common[0], common[1], common[2], endStep];
}

const CSS_ID = 'bw-help-style';

function ensureStyles() {
  if (document.getElementById(CSS_ID)) return;
  const st = document.createElement('style');
  st.id = CSS_ID;
  st.textContent = `
  .bw-help-overlay{
    position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:20px;
    background:rgba(0,0,0,.55);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);
    animation:bwHelpFade .18s ease both;
  }
  @keyframes bwHelpFade{from{opacity:0}to{opacity:1}}
  .bw-help-card{
    position:relative;width:min(560px,100%);max-height:86vh;overflow:auto;
    padding:26px 26px 22px;border-radius:16px;
    background:var(--glass-solid);border:1px solid var(--glass-border);
    box-shadow:var(--glass-shadow),var(--glass-specular);
    color:var(--text);
    animation:bwHelpPop .24s cubic-bezier(.22,.61,.36,1) both;
  }
  @keyframes bwHelpPop{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){.bw-help-overlay,.bw-help-card{animation:none}}
  .bw-help-head{display:flex;align-items:center;gap:11px;margin-bottom:4px}
  .bw-help-head svg{width:30px;height:30px;flex:none;color:var(--accent-ink)}
  .bw-help-head h2{margin:0;font-size:19px;font-weight:600;color:var(--text)}
  .bw-help-lead{margin:6px 0 16px;font-size:13.5px;line-height:1.55;color:var(--text-dim)}
  .bw-help-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
  .bw-help-list li{
    display:flex;gap:12px;padding:11px 13px;border-radius:11px;
    background:var(--glass-control);border:1px solid var(--glass-border);
    transition:background .2s ease,border-color .2s ease,transform .15s ease;
  }
  .bw-help-list li:hover{background:var(--glass-control-hi);border-color:var(--border-hi);transform:translateX(2px)}
  .bw-help-n{
    width:24px;height:24px;flex:none;border-radius:50%;
    display:inline-flex;align-items:center;justify-content:center;
    font:700 12px var(--mono);color:#04121a;
    background:rgba(var(--accent-rgb),.9);
  }
  .bw-help-txt{min-width:0}
  .bw-help-t{display:block;font-size:13.5px;font-weight:600;color:var(--text);margin-bottom:2px}
  .bw-help-d{display:block;font-size:12.5px;line-height:1.55;color:var(--text-dim)}
  .bw-help-close{
    position:absolute;top:14px;right:14px;
    width:30px;height:30px;padding:0;border-radius:9px;cursor:pointer;
    display:inline-flex;align-items:center;justify-content:center;
    font:700 14px/1 var(--mono);color:var(--text-dim);
    background:var(--glass-control);border:1px solid var(--glass-border);
    transition:color .2s,background .2s;
  }
  .bw-help-close:hover{color:var(--text);background:var(--glass-control-hi)}
  .bw-help-foot{margin-top:16px;padding-top:12px;border-top:1px solid var(--border);font-size:12.5px;color:var(--text-mute)}
  /* --- Variante incrustada en el panel de configuración --- */
  .bw-help-inline{gap:7px}
  .bw-help-inline li{
    padding:9px 10px;animation:bwHelpStepIn .34s cubic-bezier(.22,.61,.36,1) both;
  }
  @keyframes bwHelpStepIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){.bw-help-inline li{animation:none}}
  .bw-help-inline .bw-help-n{width:21px;height:21px;font-size:11px}
  .bw-help-inline .bw-help-t{font-size:12.5px}
  .bw-help-inline .bw-help-d{font-size:11.5px}
  .bw-help-expand{
    display:block;width:100%;margin-top:9px;padding:8px 10px;
    background:var(--glass-control);border:1px solid var(--glass-border);border-radius:8px;
    color:var(--accent-ink);cursor:pointer;font:600 12px var(--sans);
    transition:background .16s ease,border-color .16s ease,transform .12s ease;
  }
  .bw-help-expand:hover{background:var(--glass-control-hi);border-color:var(--accent);transform:translateY(-1px)}
  .bw-help-btn{
    width:34px;height:34px;padding:0;flex:none;border-radius:9px;cursor:pointer;
    display:inline-flex;align-items:center;justify-content:center;
    color:var(--text-dim);background:transparent;border:1px solid transparent;
    transition:color .18s,border-color .18s,background .18s;
  }
  .bw-help-btn svg{width:20px;height:20px;display:block}
  .bw-help-btn:hover{color:var(--accent);border-color:rgba(var(--accent-rgb),.4);background:rgba(var(--accent-rgb),.08)}
  .bw-help-btn:focus-visible{outline:2px solid var(--accent-ink);outline-offset:2px}
  `;
  (document.head || document.documentElement).appendChild(st);
}

function buildOverlay(view) {
  const steps = stepsFor(view);
  const ov = document.createElement('div');
  ov.className = 'bw-help-overlay';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-labelledby', 'bwHelpTitle');

  const card = document.createElement('div');
  card.className = 'bw-help-card';
  card.innerHTML =
    '<button class="bw-help-close" type="button" aria-label="' + t('Cerrar') + '" title="' + t('Cerrar') + '">✕</button>' +
    '<div class="bw-help-head">' + HELP_SVG.replace('aria-hidden="true"', 'aria-hidden="true"') + '<h2 id="bwHelpTitle">' + t('Cómo usar breadwire') + '</h2></div>' +
    '<p class="bw-help-lead">' + t('Los pasos para sacarle partido a breadwire.') + '</p>' +
    '<ol class="bw-help-list">' + steps.map((s, i) =>
      '<li><span class="bw-help-n">' + (i + 1) + '</span>' +
      '<span class="bw-help-txt"><b class="bw-help-t">' + s.title + '</b>' +
      '<span class="bw-help-d">' + s.desc + '</span></span></li>').join('') +
    '</ol>' +
    '<p class="bw-help-foot">' + t('Pulsa Esc o el aspa para cerrar esta ayuda.') + '</p>';
  ov.appendChild(card);

  function close() {
    ov.remove();
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }

  card.querySelector('.bw-help-close').addEventListener('click', close);
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  document.addEventListener('keydown', onKey, true);
  return ov;
}

export function openHelp(view) {
  ensureStyles();
  const existing = document.querySelector('.bw-help-overlay');
  if (existing) existing.remove();
  const ov = buildOverlay(view || 'schematic');
  document.body.appendChild(ov);
  const c = ov.querySelector('.bw-help-close');
  if (c && c.focus) c.focus();
}

let helpView = 'schematic';

/* Vista activa: la fija el `main.js` de cada página. */
export function setHelpView(view) {
  helpView = view || 'schematic';
}

/* Grupo «Cómo usar breadwire» del panel de configuración.
   Devuelve el nodo `.sp-group` ya montado, con la misma estructura que
   los grupos «Tema» e «Idioma» (cabecera plegable + cuerpo), para que
   `js/theme.js` lo cuele en el panel y el acordeón funcione sin tocar
   nada. Dentro no hay un simple texto: se despliega la guía completa
   (los mismos pasos que `openHelp`). */
const HELP_SECTION_SVG = HELP_SVG;

export function buildHelpSection(view) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;

  const group = document.createElement('div');
  group.className = 'sp-group';
  group.setAttribute('data-group', 'help');
  group.innerHTML =
    '<button class="sp-group-head" type="button" aria-expanded="false">' +
    HELP_SECTION_SVG.replace('<svg ', '<svg class="dd-ico" ') +
    '<span>' + t('Cómo usar breadwire') + '</span>' +
    '<span class="sp-chev" aria-hidden="true">▾</span>' +
    '</button>' +
    '<div class="sp-group-body">' + helpStepsHtml(view || helpView) + '</div>';

  /* Abrir el submenú despliega la guía; el botón grande de dentro abre la
     ventana completa (útil cuando el panel es estrecho y se quiere leer
     con más aire). */
  const openBtn = group.querySelector('[data-help-open]');
  if (openBtn) openBtn.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    openHelp(view || helpView);
  });
  /* Y un segundo botón vuelve a lanzar el tutorial interactivo, por si
     se saltó o se quiere repasar. */
  const tourBtn = group.querySelector('[data-help-tour]');
  if (tourBtn) tourBtn.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    resumeTutorial();
  });
  return group;
}

/* Reabre el tutorial interactivo (se importa aquí, no al revés, para no
   crear un ciclo: el tutorial no depende de la ayuda). */
function resumeTutorial() {
  try {
    const host = document.getElementById('settingsPop');
    if (host) host.hidden = true;
  } catch (_) {}
  import('./tutorial.js').then(m => {
    try { m.resetTutorial(); m.openTutorial(); } catch (_) {}
  }).catch(() => {});
}

/* Pasos como lista, para incrustar en el panel. Los mismos que la capa. */
function helpStepsHtml(view) {
  const steps = stepsFor(view);
  return '<ol class="bw-help-list bw-help-inline">' + steps.map((s, i) =>
    '<li style="animation-delay:' + (i * 60) + 'ms"><span class="bw-help-n">' + (i + 1) + '</span>' +
    '<span class="bw-help-txt"><b class="bw-help-t">' + s.title + '</b>' +
    '<span class="bw-help-d">' + s.desc + '</span></span></li>').join('') + '</ol>' +
    '<button type="button" class="bw-help-expand" data-help-tour>' + t('Ver el tutorial') + '</button>' +
    '<button type="button" class="bw-help-expand" data-help-open>' + t('Abrir en ventana') + '</button>' +
    /* F8.2 · el manual completo, en su página. Se genera desde
       `docs/manual/` con `tools/make-help.cjs`: no hay dos textos. */
    '<a class="bw-help-expand" href="ayuda.html" target="_blank" rel="noopener">' + t('Manual completo') + '</a>';
}

/* Compatibilidad: el `main.js` de las tres vistas llama a `initHelp(view)`
   desde su arranque. Ahora no cuelga nada del <header> (la ayuda vive en
   el panel de configuración), así que solo registra la vista. Se llama
   ANTES de `initTheme()`: el grupo del panel se construye ahí dentro y
   tiene que nacer con los pasos de la vista correcta. Se mantiene el
   nombre para no tocar los tres `main.js`. */
export function initHelp(view) {
  setHelpView(view);
  ensureStyles();
  return null;
}
