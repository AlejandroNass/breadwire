import { buildGuideSteps, highlightGuideStep, updateGuideUI } from './assembly-guide.js';
import { boardPad, makeBoard, railNodeId } from './board.js';
import { BOTTOM_SPACE, HS, P, RAIL_DEFS, RIGHT_SPACE, TOP_SPACE } from './config.js';
import { $statusText, $summary, svg, splitBodyLayers } from './dom.js';
import { leftMarginFor, renderBatteryLayer, topSpaceFor } from './external-components.js';
import { X, Y, boardBounds, moduleOrigin } from './geometry.js';
import { applySelection, forgetStatus, refreshView } from './highlighting.js';
import { t } from '../i18n.js';
import { updateEmptyNotice, updateMultiBatNotice } from './interaction.js';
import { renderJumpers } from './jumper-rendering.js';
import { netViewData, netViewSvg } from './net-view.js';
import { getStoredNetlist } from './persistence.js';
import { renderPlacements } from './placements.js';
import { assignOffsets, componentBBoxes } from './routing.js';
import { hayWorker, pedirFacil } from './easiest.js';
import { state } from './state.js';
import { track } from '../metrics.js';

/* El reparto de colores vive en translator.js (tope de 3 cables por
   color, barajado estable para que 2D y 3D coincidan). Aquí se aplica
   y se deja el color de cada puente en `j.color`, que también viaja a
   los subconjuntos de la guía de montaje. */
/* La instrumentación no debe contar cada repintado: la traducción se
   reutiliza mientras el netlist y la placa no cambien. */
let trackedTranslation = '';

export function colorsFor(netlist, jumpers) {
  const API = typeof window !== 'undefined' && window.WIREBOARD_CABLE_COLORS;
  if (API) {
    const out = API.colorsForAssembly(netlist, jumpers || []);
    (jumpers || []).forEach((j, i) => { if (j && out.cables[i]) j.color = out.cables[i]; });
    return out.nets;
  }
  const map = {};
  Object.keys(netlist.nets).forEach(id => { map[id] = '#8899aa'; });
  return map;
}

/* La traducción (colocar, optimizar y rutear) es LO caro: varios segundos
   en un circuito de 27 componentes. Todo lo demás que hace build() es
   dibujo. Como el montaje solo depende del netlist, de la geometría de la
   placa y de la densidad, se guarda el último resultado y se reutiliza
   mientras esas entradas no cambien.

   Sin esto, cada paso de la guía de montaje volvía a traducir el circuito
   entero: la guía del medidor de desfase tiene 75 pasos y cada «▶»
   congelaba la página durante segundos. La vista 3D ya revelaba los pasos
   sin reconstruir; la 2D pasa a hacer lo mismo. */
let trKey = null, trValue = null, trColors = null;

/* Un aviso en la barra de estado. `highlighting.js` no exporta su
   `setStatus`, y aquí sólo hacen falta tres frases cortas: el siguiente
   paso del puntero por un hueco las sustituye por la ayuda, que es lo que
   el usuario espera. */
function avisoFacil(clave) {
  if ($statusText) $statusText.innerHTML = t(clave);
  forgetStatus();
}

/* Traducción pedida al Worker, sin bloquear. Se usa cuando quien llama
   dice que no puede esperar (`build({ async: true })`, que es lo que hacen
   el mando de densidad y la casilla «Más fácil»): el dibujo no se toca
   hasta que llega el resultado, y entonces se repinta. */
function pedirTraduccion(netlist, key) {
  const opciones = {
    balanceDensity: state.balanceDensity, optimize: true, optimizeIterations: 1200,
    easiest: !!state.easiest
  };
  const placa = { cols: state.cols, rails: state.rails, modules: state.modules };
  avisoFacil(state.easiest ? 'Calculando el montaje más fácil…' : 'Calculando el montaje…');
  pedirFacil(netlist, placa, opciones, (etapa, resultado) => {
    /* Si mientras se calculaba el usuario cambió el circuito, el mando o
       la placa, este resultado ya no vale. */
    if (translationKey(getStoredNetlist()) !== key) return;
    /* El Worker falló: se traduce aquí mismo (más lento, pero llega). */
    if (etapa === 'error' || !resultado) { trKey = null; trValue = null; build(); return; }
    trKey = key; trValue = resultado; trColors = colorsFor(netlist, resultado.jumpers);
    build();
    if (etapa === 'facil') avisoFacil('Montaje más fácil calculado.');
    else if (!opciones.easiest) refreshView();   /* vuelve la ayuda de siempre */
  });
}

function translationKey(netlist) {
  return JSON.stringify(netlist) + '|' + state.cols + '|' + state.rails + '|'
    + state.layoutRows + '|' + state.layoutCols + '|' + state.balanceDensity + '|' + state.easiest;
}

/* `opts.async` = no traducir aquí. Lo piden el mando de densidad y la
   casilla «Más fácil»: en vez de congelar la página 2,8 s (o 22 s con la
   búsqueda de la más fácil), se le pide al Worker y se repinta al llegar.
   El resto de llamadas siguen siendo síncronas, que es lo que necesitan la
   primera pintura, la guía y las suites. */
export function build(opts) {
  const sinBloquear = !!(opts && opts.async) && hayWorker();
  /* El netlist se lee antes de calcular el lienzo: de él depende si hay un
     Arduino que dibujar a la izquierda de la placa, y por tanto cuánta
     franja hay que reservar (V8.13). Antes se calculaba el ancho primero y
     la franja era fija, así que la placa del Arduino —que ahora mide sus
     68,6 mm de ficha y no 210 unidades— se salía del lienzo. */
  const netlist = getStoredNetlist();
  const hasNets = Object.keys(netlist.nets).length > 0;
  const isEmpty = !netlist.components.length && !hasNets;
  state.board = makeBoard({ cols: state.cols, rails: state.rails, modules: state.modules });
  const b = state.board;
  const pad = boardPad(state.rails);
  state.OX = leftMarginFor(netlist);
  /* El alto también: el Arduino va centrado en la placa y mide 549
     unidades, así que sobresale por arriba y por abajo. Se reserva lo que
     mide (ver `topSpaceFor`), no el aire de antes. */
  const topSpace = topSpaceFor(netlist, TOP_SPACE);
  const botSpace = topSpaceFor(netlist, BOTTOM_SPACE);
  state.OY = topSpace + Math.round(pad * P) + 10;
  const bounds = boardBounds();
  const W = bounds.right + RIGHT_SPACE;
  const H = bounds.bottom + 10 + botSpace;
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const rows = b.rowsPerModule;
  const colsPerModule = b.colsPerModule;
  const bodyW = (colsPerModule + 1) * P;
  const bodyH = (rows - 1 + 2 * pad) * P;

  let s = '';

  /* Placa y serigrafía de cada módulo: comparten el lado más largo cuando
     se apilan (arriba/abajo) y el lado corto cuando se unen a la derecha. */
  b.modules.forEach((m, mi) => {
    const o = moduleOrigin(m);
    const left = o.x;
    const top = o.y - pad * P;
    s += `<rect class="bd" x="${left}" y="${top}" width="${bodyW}" height="${bodyH}" rx="8"/>`;
    s += `<rect class="trench" x="${left + 0.3 * P}" y="${o.y + (b.layout.trench - 0.3) * P}" width="${(colsPerModule + 0.4) * P}" height="${0.6 * P}" rx="2"/>`;

    if (state.rails) RAIL_DEFS.forEach(d => {
      const n = b.nodes.get(railNodeId(d.id, mi));
      if (!n) return;
      const modHoles = n.holes.filter(h => h.module === mi);
      if (!modHoles.length) return;
      const ly = b.layout[d.rowKey];
      const y = o.y + ly * P;
      const x0 = modHoles[0].lx, x1 = modHoles[modHoles.length - 1].lx;
      const ys = d.side === 'superior' ? y - 0.62 * P : y + 0.62 * P;
      const cls = d.pol === '+' ? 'plus' : 'minus';
      s += `<line class="stripe ${cls}" x1="${left + (x0 - 0.4) * P}" x2="${left + (x1 + 0.4) * P}" y1="${ys}" y2="${ys}"/>
            <text class="lbl ${cls}" x="${left - 0.55 * P}" y="${y + 5}">${d.pol === '+' ? '+' : '−'}</text>`;
    });

    ['j', 'i', 'h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'].forEach(r => {
      s += `<text class="lbl" x="${left - 0.55 * P}" y="${o.y + b.layout[r] * P + 4}">${r}</text>`;
    });

    for (let c = 1; c <= colsPerModule; c++) if (c === 1 || c % 5 === 0) {
      s += `<text class="lbl" x="${left + c * P}" y="${o.y + (b.layout.j - 1) * P + 4}">${c}</text>`;
      s += `<text class="lbl" x="${left + c * P}" y="${o.y + (b.layout.a + 1) * P + 4}">${c}</text>`;
    }
  });

  s += `<rect class="bar" id="bar" style="display:none" rx="6"/>`;
  b.holes.forEach(h => {
    s += `<rect class="hole" data-id="${h.id}" x="${X(h.x) - HS / 2}" y="${Y(h.y) - HS / 2}" width="${HS}" height="${HS}" rx="2.5"/>`;
  });

  let translation;
  if (isEmpty) {
    translation = {
      placements: [], jumpers: [], problems: [], totalLength: 0,
      balance: { applied: false, densityBefore: 1, densityAfter: 1, passes: 0, vMoved: 0 },
      verify: { ok: true, errors: [] }
    };
    trKey = null; trValue = null; trColors = null;
  } else {
    const key = translationKey(netlist);
    if (key === trKey && trValue) {
      translation = trValue;
    } else if (sinBloquear) {
      /* El mando de densidad: se pide al Worker y se repinta al llegar. No
         se toca el dibujo, así que el montaje anterior sigue en pantalla
         hasta que hay uno nuevo (con el % ya actualizado en su etiqueta). */
      pedirTraduccion(netlist, key);
      return;
    } else {
      /* El montaje «más fácil» (seis traducciones completas) se pide al
         Worker y llega después: 22 s en el medidor de desfase, y con eso
         la página se congelaba al mover el mando (plan 02 · P1-05). Lo que
         se pinta AHORA es la traducción de siempre —2,8 s— y en cuanto el
         Worker contesta se repinta con la fácil. Sin Worker (el DOM
         simulado de las suites) se pide en línea, como antes. */
      const opciones = { balanceDensity: state.balanceDensity, optimize: true, optimizeIterations: 1200 };
      const enWorker = state.easiest && hayWorker();
      translation = translateCircuit(netlist, state.board,
        Object.assign({}, opciones, { easiest: state.easiest && !enWorker }));
      trKey = key; trValue = translation;
      /* Los colores solo dependen del netlist y de los puentes, así que
         viajan en la misma caché. `colorsFor` deja además el color de
         cada puente en `j.color`, que es lo que leen los subconjuntos de
         la guía. */
      trColors = colorsFor(netlist, translation.jumpers);
      if (key !== trackedTranslation && Array.isArray(translation.jumpers)) {
        trackedTranslation = key;
        track('traduccion_hecha', { components: (netlist.components || []).length });
      }
      if (enWorker) {
        avisoFacil('Calculando el montaje más fácil…');
        /* La placa no se puede mandar entera (lleva funciones): viajan sus
           tres datos y el Worker la reconstruye con el mismo `board.js`. */
        const placa = { cols: state.cols, rails: state.rails, modules: state.modules };
        pedirFacil(netlist, placa, Object.assign({}, opciones, { easiest: true }), (etapa, resultado) => {
          /* Si mientras se calculaba el usuario cambió el circuito, el
             mando o la placa, este resultado ya no vale: lo dirá la clave
             del siguiente `build()`. */
          if (translationKey(getStoredNetlist()) !== key) return;
          if (etapa === 'base' || etapa === 'error' || !resultado) return; /* ya está pintada la de siempre */
          trValue = resultado;
          trColors = colorsFor(netlist, resultado.jumpers);
          build();
          avisoFacil('Montaje más fácil calculado.');
        });
      }
    }
  }
  state.lastTranslation = translation;

  const colors = isEmpty ? {} : (trColors || colorsFor(netlist, translation.jumpers));
  state.lastColors = colors;

  if (!isEmpty) {
    let visiblePlacements = translation.placements;
    let visibleJumpers = translation.jumpers;
    let visibleMcuRevealed = null;
    if (state.guideStep !== null) {
      state.guideSteps = buildGuideSteps(translation);
      if (!state.guideSteps.length) { state.guideStep = null; }
      else {
        if (state.guideStep >= state.guideSteps.length) state.guideStep = state.guideSteps.length - 1;
        const st = state.guideSteps[state.guideStep];
        visiblePlacements = st.placements;
        visibleJumpers = st.jumpers;
        visibleMcuRevealed = st.mcuRevealed || null;
      }
    }
    state.lastVisibleTranslation = Object.assign({}, translation, {
      placements: visiblePlacements,
      jumpers: visibleJumpers,
      mcuRevealed: visibleMcuRevealed
    });
    if (state.guideStep !== null) assignOffsets(translation.placements); else assignOffsets(visiblePlacements);
    const boxes = componentBBoxes(visiblePlacements);
    s += renderJumpers(visibleJumpers, colors, boxes);
    s += renderPlacements(visiblePlacements, colors, boxes);
  } else {
    /* Sin circuito no se pinta ningún texto encima de la placa: el aviso
       va en el anuncio con × de la esquina (updateEmptyNotice). */
    state.lastVisibleTranslation = translation;
  }

  /* Vista «Sólo conexiones» (plan 08 · C-08): encima de lo anterior, cada
     red como una estrella de un color con sus patas. La placa se oculta
     por CSS (`svg.netview`), no se deja de dibujar: así volver es sólo
     quitar la clase. */
  if (state.netView && !isEmpty) {
    s += `<g id="netViewLayer">${netViewSvg(netViewData(state.lastVisibleTranslation, colors), { x: X, y: Y })}</g>`;
  }

  svg.innerHTML = `<g id="staticLayer">${s}</g><g id="netHlLayer"></g><g id="batteryLayer"></g>`;
  svg.classList.toggle('netview', !!state.netView && !isEmpty);
  splitBodyLayers(svg);

  state.holeEls = new Map(); svg.querySelectorAll('.hole').forEach(el => state.holeEls.set(el.dataset.id, el));
  state.barEl = document.getElementById('bar');

  renderBatteryLayer();
  updateMultiBatNotice();
  updateEmptyNotice(isEmpty);
  if (state.guideStep !== null) highlightGuideStep();

  /* Volcado exacto de la traducción. No se pinta: es el canal de datos
     que consultan la consola y las pruebas para comprobar que el motor
     devuelve siempre lo mismo con el mismo circuito. */
  const data = document.getElementById('translationJson');
  if (data) data.textContent = isEmpty
    ? '{}'
    : JSON.stringify({ placements: translation.placements, jumpers: translation.jumpers }, null, 2);

  /* Aviso VISIBLE del estado del montaje: la barra solo lleva la cifra
     cuando falta algo o la verificación falla. El montaje correcto no se
     anuncia. */
  const badge = document.getElementById('mountStatus');
  if (badge) {
    const total = netlist.components.length;
    const faltan = total - translation.placements.length;
    if (isEmpty || (!faltan && translation.verify && translation.verify.ok)) {
      badge.hidden = true;
      badge.className = 'vbadge';
      badge.textContent = '';
      badge.title = '';
    } else {
      badge.hidden = false;
      badge.className = 'vbadge bad';
      const errs = (translation.verify && translation.verify.errors) || [];
      badge.textContent = '✗ ' + (faltan
        ? t('{n} sin sitio · {placed}/{total} colocados', { n: faltan, placed: translation.placements.length, total })
        : t('{n} problema(s)', { n: errs.length }));
      /* El título es un voladizo con una línea por aviso: se traduce cada
         aviso por separado, que es lo que el diccionario entiende. */
      const list = (translation.problems || []).concat(errs).map(x => t(x));
      badge.title = list.length ? list.join('\n') : t('El montaje no está completo.');
    }
  }

  /* El resumen se arma con `t()` porque encadena varias frases con
     cifras: los patrones del diccionario necesitan la frase entera. */
  const moduleTxt = state.modules.length > 1
    ? ' · ' + t('<b>{n}</b> módulos', { n: state.modules.length }) : '';
  if (isEmpty) {
    $summary.innerHTML = t('<b>{cols}</b> columnas', { cols: state.cols })
      + moduleTxt + ' · ' + t('tablero vacío.');
  } else {
    let msg = t('<b>{cols}</b> columnas', { cols: state.cols }) + moduleTxt
      + ' · ' + t('<b>{n}</b> componentes', { n: translation.placements.length })
      + ' · ' + t('<b>{n}</b> jumpers', { n: translation.jumpers.length }) + '.';
    if (translation.totalLength) msg += ' ' + t('Longitud total: {n}.', { n: translation.totalLength });
    if (translation.balance && translation.balance.applied) {
      msg += ' ' + t('Densidad {a}% → {b}% en {n} pasada(s).', {
        a: Math.round(translation.balance.densityBefore * 100),
        b: Math.round(translation.balance.densityAfter * 100),
        n: translation.balance.passes
      });
    }
    if (translation.balance && translation.balance.vMoved) {
      msg += ' ' + t('{n} movidos verticalmente.', { n: translation.balance.vMoved });
    }
    if (translation.problems && translation.problems.length) {
      msg += ' ' + t('Avisos: ') + translation.problems.map(x => t(x)).join(' · ');
    }
    $summary.innerHTML = msg;
  }

  applySelection();
  refreshView();
  updateGuideUI();
}
