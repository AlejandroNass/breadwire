/* ============================================================
   Simulador de circuitos (beta) · aplicación
   ------------------------------------------------------------
   Une las piezas: estado, paleta, editor de esquemático, panel de
   medidas y las tres vistas (esquemático, 2D y 3D).

   Todo lo que se ve aquí es NUEVO: no comparte estado con el
   traductor de esquemático (js/editor) ni toca su código. Lo único
   que reutiliza es el tema (css/theme.css), el idioma (js/i18n.js) y
   el logotipo.
   ============================================================ */

import { newCircuit, addComp, removeComp, DEVICES, LED_COLORS, WAVES, METER_MODES, ne555Params } from './model.js';
import { askConfirm } from '../ask.js';
import { save as saveCircuit, load as loadCircuit } from './store.js';
import { simulate as solve, errorText } from './solver.js';
import { createSchematic, netColor } from './schematic.js';
import { createView2d } from './view2d.js';
import { layout } from './layout.js';
import { EXAMPLES } from './examples.js';
import { fmtV, fmtI, fmtP, meterText, si } from './format.js';
import { createScope } from './scope.js';
import { T } from '../design/i18n.js';
import { symbolMarkup, SYM } from './symbols.js';
import { exportSvgFile, exportPngFile } from '../export/svg.js';
import { nombres } from '../export/hoja.js';
import { csvMedidas } from '../export/tabla-medidas.js';
import { rasterize, downloadBlob } from '../export/svg.js';
import { componerPagina, componerPaginaTexto } from '../export/pagina.js';
import { buildPdf, A4_W, A4_H } from '../editor/pdf.js';
import { t } from '../i18n.js';
/* Las cuentas del 555 (plan 06 · N-17): el panel enseña frecuencia y ciclo
   con los R1, R2 y C que se escriben ahí mismo. */
import { astable } from '../parts/ne555.js';
/* Ficha de la pieza (plan 03 · S3, plan 06 · N-08): los límites de la hoja de
   datos, para avisar antes de quemar algo. */
import { loadCatalog, checkLimits } from '../parts/catalog.js';
/* Qué piezas se están pasando de su hoja de datos (plan 09 · IF-08):
   un mapa que las dos vistas pintan igual. */
import { overLimits } from './limits.js';
import { isEmbed, mountEmbedChrome, mountInsertButton } from '../embed.js';

const $ = sel => document.querySelector(sel);

/* ------------------------------------------------------------
   Paleta
   ------------------------------------------------------------ */
const PALETTE = [
  {
    group: 'Fuentes', items: [
      { type: 'vsource', label: 'Pila / fuente', hint: 'Tensión continua' },
      { type: 'isource', label: 'Fuente de corriente', hint: 'Corriente fija' },
      { type: 'fgen', label: 'Generador de funciones', hint: 'Seno, cuadrada o triangular' }
    ]
  },
  {
    group: 'Pasivos', items: [
      { type: 'resistor', label: 'Resistencia', hint: 'Ley de Ohm' },
      { type: 'capacitor', label: 'Condensador', hint: 'Se carga y se descarga' },
      { type: 'inductor', label: 'Bobina', hint: 'Se opone a los cambios de corriente' }
    ]
  },
  {
    group: 'Semiconductores', items: [
      { type: 'diode', label: 'Diodo', hint: '0,7 V en directa' },
      { type: 'led', label: 'LED', hint: 'Se enciende con la corriente' }
    ]
  },
  {
    /* El 555 entra en la paleta cuando de verdad simula (plan 06 · N-17):
       hasta hoy se podía montar por archivo pero no ofrecer, porque una
       pieza que se pone y no hace nada es peor que no poder ponerla. */
    group: 'Integrados', items: [
      { type: 'ne555', label: 'Temporizador 555', hint: 'Onda cuadrada con R1, R2 y C' }
    ]
  },
  {
    group: 'Conexión', items: [
      { type: 'switch', label: 'Interruptor', hint: 'Doble clic para abrir/cerrar' },
      { type: 'ground', label: 'Tierra', hint: 'Nodo de referencia (0 V)' }
    ]
  },
  {
    group: 'Instrumentos', items: [
      { type: 'meter', label: 'Polímetro', hint: 'Mide tensión, corriente o resistencia' }
    ]
  }
];

/* ------------------------------------------------------------
   Estado
   ------------------------------------------------------------ */
/* Lo guardado, si lo hay: decide si abrir un ejemplo por la URL tiene
   que preguntar antes (ver `boot`). */
/* Insertado en otra web (`?embed=1`): ni se lee ni se escribe el
   almacén, para no pisar el circuito de quien lo mira. */
const EMBED = isEmbed();
const SAVED = EMBED ? null : loadCircuit();

const S = {
  /* Se arranca con lo que hubiera guardado: recargar ya no borra el
     trabajo. Si lo guardado no tiene forma de circuito (versión vieja,
     escritura a medias), `loadCircuit()` devuelve null y se abre el
     ejemplo de siempre. */
  circuit: SAVED || EXAMPLES[0].build(),
  result: null,
  sel: null,
  armed: null,
  mode: 'select',
  wireFrom: null,
  showMeasures: true,
  /* Puntos que corren por los cables (plan 08 · C-10). */
  showFlow: true,
  view: 'sch',
  add(type, x, y) {
    const c = addComp(S.circuit, type, x, y);
    return c;
  }
};

let sch = null;
let scope = null;
let view2d = null;
let view3d = null;
let view3dLoading = null;

/* ------------------------------------------------------------
   Render (una vez por cuadro)
   ------------------------------------------------------------ */
let pendingRender = false;
function render() {
  if (pendingRender) return;
  pendingRender = true;
  requestAnimationFrame(() => {
    pendingRender = false;
    doRender();
  });
}

/* ---------- guardado ----------
   Todo cambio de estado acaba pidiendo un repintado, así que el guardado
   se cuelga de ahí y no de cada acción: mover, girar, tender un cable,
   borrar y cambiar un valor pasan todos por el mismo sitio. Se espera un
   poco (arrastrar una pieza pide un repintado por cuadro) y se vuelca al
   cerrar la pestaña, que si no se perdería lo de los últimos 400 ms. */
let guardarTimer = 0;
function persist() {
  if (EMBED) return;
  clearTimeout(guardarTimer);
  guardarTimer = setTimeout(() => { saveCircuit(S.circuit); }, 400);
}
function persistNow() {
  if (EMBED) return;
  clearTimeout(guardarTimer);
  saveCircuit(S.circuit);
}

function doRender() {
  if (S.view === 'sch') {
    sch.render();
  } else if (S.view === '2d') {
    view2d.render(layout(S.circuit), S);
    } else if (S.view === '3d' && view3d) {
      view3d.render(layout(S.circuit), S);
    }
  /* El panel se rehace aquí y no sólo al seleccionar: cualquier cambio
     (mover, girar, tender un cable) puede cambiar la pieza activa. */
  renderPanel();
  /* Las marcas de las herramientas se sincronizan en cada repintado. Antes
     sólo se hacían al pulsar un botón, así que al soltar una pieza de la
     paleta el botón se quedaba encendido aunque ya no hubiera nada armado:
     parecía que el siguiente clic iba a poner otra. */
  syncTools();
  persist();
}

/* ------------------------------------------------------------
   Simulación
   ------------------------------------------------------------ */
function simulate() {
  try {
    S.result = solve(S.circuit);
  } catch (err) {
    console.error(err);
    S.result = { ok: false, error: 'crash', warnings: [], el: new Map(), leds: new Map() };
  }
  /* Lo que se pasa de la hoja de datos: rojo y humo en las dos vistas. */
  S.over = overLimits(S.circuit, S.result, CAT);
  updateStatus();
  render();
  renderPanel();
  if (scope) scope.refresh();
}

function updateStatus() {
  const el = $('#status');
  if (!el) return;
  const r = S.result;
  el.classList.remove('ok', 'err', 'warn');

  if (!r) { el.textContent = ''; return; }
  if (!r.ok) {
    el.classList.add('err');
    el.textContent = t(errorText(r.error));
    return;
  }
  el.classList.add('ok');
  const k = r.liveCount != null ? r.liveCount : r.nets.count;
  let txt = r.iterations === 1
    ? t('Resuelto en 1 iteración · {k} nodos', { k })
    : t('Resuelto en {n} iteraciones · {k} nodos', { n: r.iterations, k });
  if (r.warnings.includes('autoGround')) {
    el.classList.add('warn');
    txt += ' · ' + t('sin tierra: se tomó el nodo con más conexiones');
  }
  if (r.floating) {
    el.classList.add('warn');
    txt += ' · ' + t('{n} sin conectar', { n: r.floating });
  }
  el.textContent = txt;
}

/* ------------------------------------------------------------
   Panel de medidas y propiedades
   ------------------------------------------------------------ */
function selComp() {
  if (!S.sel || S.sel.kind !== 'comp') return null;
  return S.circuit.comps.find(c => c.id === S.sel.id) || null;
}

/* Cableado o comportamiento: lo dice el solucionador, que es quien mira qué
   patas están puestas. El panel sólo lo cuenta. */
function modo555(c) {
  const m = S.result && S.result.modos555 ? S.result.modos555.get(c && c.id) : null;
  return m || 'comportamiento';
}

function renderPanel() {
  const c = selComp();
  const modo = c && c.type === 'ne555' ? modo555(c) : '';
  /* La clave lleva el modo: al cablear TRIG, THRESH y DISCH el panel tiene que
     rehacerse, o seguiría enseñando los campos de R1, R2 y C de un 555 que ya
     no los usa. */
  const key = (S.sel ? S.sel.kind + ':' + S.sel.id : 'none') + (modo ? ':' + modo : '');
  const host = $('#panelElem');
  if (!host) return;
  if (host.dataset.key !== key) {
    host.dataset.key = key;
    host.innerHTML = elemEditor(c, modo);
    wireEditor(host);
  }
  updateReadouts();
}

/* ---------- ficha de la pieza (plan 06 · N-08) ----------
   `catalog.json` se carga una vez; hasta que llega, el panel sale sin ficha
   y se repinta cuando está. Se busca por tipo: la primera pieza del catálogo
   de ese tipo es la de referencia (la resistencia de 1/4 W, el LED de 5 mm). */
let CAT = [];
const partFor = type => CAT.find(p => p && p.type === type) || null;

function cargarCatalogo() {
  loadCatalog()
    .then(items => {
      CAT = items || [];
      const host = $('#panelElem');
      if (host) { host.dataset.key = ''; renderPanel(); }
      /* El catálogo llega después de la primera simulación, así que las
         piezas que se pasan no se sabían todavía: se vuelve a mirar. */
      S.over = overLimits(S.circuit, S.result, CAT);
      render();
    })
    .catch(() => { /* sin catálogo el panel funciona igual, sólo sin ficha */ });
}

/* Los límites que se enseñan, en corto. */
function limitesTexto(p) {
  const trozos = [];
  if (p.imax) trozos.push(t('máx {x} A', { x: p.imax }));
  if (p.iabs) trozos.push(t('absoluto {x} A', { x: p.iabs }));
  if (p.pmax) trozos.push(t('máx {x} W', { x: p.pmax }));
  if (p.vccmax) trozos.push(t('hasta {x} V', { x: p.vccmax }));
  if (p.vrmax) trozos.push(t('inversa {x} V', { x: p.vrmax }));
  if (p.icmax) trozos.push(t('Ic máx {x} A', { x: p.icmax }));
  return trozos.join(' · ');
}

function fichaHtml(c) {
  const p = partFor(c.type);
  if (!p) return '';
  const lim = limitesTexto(p);
  return `<div class="elem-sheet">
      <b>${p.name}</b>
      ${lim ? `<span class="elem-sheet-lim">${lim}</span>` : ''}
      ${p.notes ? `<p>${p.notes}</p>` : ''}
    </div>`;
}

function elemEditor(c, modo = 'comportamiento') {
  if (!c) {
    return `<p class="sim-hint">${t('Selecciona un componente para ver y cambiar sus valores.')}</p>`;
  }
  const unit = DEVICES[c.type].unit;
  let fields = '';

  if (c.type === 'resistor' || c.type === 'vsource' || c.type === 'isource' || c.type === 'diode') {
    fields += `<label class="fld">
      <span>${c.type === 'resistor' ? t('Resistencia') : c.type === 'diode' ? t('Tensión directa') : t('Valor')} (${unit})</span>
      <input type="number" step="any" min="0" data-field="value" value="${c.value}">
    </label>`;
  }
  if (c.type === 'led') {
    fields += `<label class="fld"><span>${t('Color')}</span>
      <select data-field="color">${Object.entries(LED_COLORS).map(([k, v]) =>
        `<option value="${k}"${c.color === k ? ' selected' : ''}>${t(v.label)} · ${v.vf} V</option>`).join('')}
      </select></label>`;
  }
  if (c.type === 'switch') {
    fields += `<label class="fld fld-row"><span>${t('Cerrado')}</span>
      <input type="checkbox" data-field="closed"${c.closed ? ' checked' : ''}></label>`;
  }
  /* Plan 03 §R3. Los campos llevan su escala (`data-scale`): se escribe
     en µF o mH y se guarda en faradios o henrios. */
  const num = (label, field, val, scale = 1, step = 'any') => `<label class="fld">
      <span>${label}</span>
      <input type="number" step="${step}" min="0" data-field="${field}" data-scale="${scale}" value="${Number((Number(val) / scale).toPrecision(6))}">
    </label>`;
  if (c.type === 'capacitor') fields += num(T('Capacidad (µF)'), 'value', c.value, 1e-6);
  if (c.type === 'inductor') fields += num(T('Inductancia (mH)'), 'value', c.value, 1e-3);
  if (c.type === 'fgen') {
    const names = { sine: T('Seno'), square: T('Cuadrada'), triangle: T('Triangular') };
    fields += `<label class="fld"><span>${T('Forma de onda')}</span>
      <select data-field="wave">${WAVES.map(w => `<option value="${w}"${c.wave === w ? ' selected' : ''}>${names[w]}</option>`).join('')}</select></label>`;
    fields += num(T('Frecuencia (Hz)'), 'freq', c.freq);
    fields += num(T('Amplitud de pico (V)'), 'amp', c.amp != null ? c.amp : c.value);
    fields += `<label class="fld"><span>${T('Nivel medio (V)')}</span>
      <input type="number" step="any" data-field="offset" data-signed="1" value="${Number(c.offset) || 0}"></label>`;
  }
  if (c.type === 'meter') {
    const names = { V: T('Tensión (V)'), A: T('Corriente (A)'), 'Ω': T('Resistencia (Ω)') };
    fields += `<label class="fld"><span>${T('Mide')}</span>
      <select data-field="mode">${METER_MODES.map(m => `<option value="${m}"${c.mode === m ? ' selected' : ''}>${names[m]}</option>`).join('')}</select></label>
      <p class="sim-hint">${c.mode === 'A' ? T('En serie: la corriente pasa por dentro del polímetro.')
        : c.mode === 'Ω' ? T('Mide con las fuentes apagadas, como uno de verdad.')
          : T('En paralelo: punta roja al punto, negra a la referencia.')}</p>`;
  }

  /* El 555 (plan 06 · N-17 y N-19). Tiene dos modos y **los decide el
     montaje**: con TRIG, THRESH y DISCH puestas es el 555 de verdad, con las
     R y C de fuera cargando el condensador, y aquí no hay nada que ajustar.
     Sin esas tres patas, la onda sale de las fórmulas con las R y C del
     panel. En los dos casos queda la alimentación, que es lo que compara el
     biestable y lo que da la media en continua. */
  if (c.type === 'ne555') {
    const p = ne555Params(c);
    if (modo === 'cableado') {
      fields += `<p class="sim-hint">${T('Cableado: R1, R2 y C son los del montaje y el condensador se carga de verdad. La frecuencia se mide en el osciloscopio.')}</p>`;
    } else {
      fields += num(T('R1 (kΩ)'), 'r1', p.r1, 1e3);
      fields += num(T('R2 (kΩ)'), 'r2', p.r2, 1e3);
      fields += num(T('C (µF)'), 'c', p.c, 1e-6);
      fields += `<p class="sim-hint">${T('La onda sale de R1, R2 y C: el condensador no se carga en el montaje. Para verla, abre el osciloscopio.')}</p>`;
    }
    fields += num(T('Alimentación (V)'), 'vcc', p.vcc, 1);
  }

  return `<div class="elem-head">
      <b>${c.ref}</b><span>${T(DEVICES[c.type].label)}</span>
    </div>
    <div class="elem-fields">${fields}</div>
    ${c.type === 'ne555' ? '<div class="elem-read" id="elemTiming"></div>' : ''}
    <div class="elem-read" id="elemRead"></div>
    <div class="elem-warn" id="elemWarn"></div>
    ${fichaHtml(c)}`;
}

/* Los campos se escuchan una sola vez por panel. */
function wireEditor(host) {
  host.querySelectorAll('[data-field]').forEach(input => {
    const handler = () => {
      const c = selComp();
      if (!c) return;
      const f = input.dataset.field;
      if (f === 'closed') c.closed = input.checked;
      else if (f === 'color') c.color = input.value;
      else if (f === 'wave') c.wave = input.value;
      else if (f === 'mode') {
        c.mode = input.value;
        /* El símbolo cambia de letra y el texto de ayuda también. */
        const host = document.getElementById('panelElem');
        if (host) host.dataset.key = '';
      } else {
        const v = parseFloat(input.value);
        const scale = Number(input.dataset.scale) || 1;
        if (isFinite(v) && (v >= 0 || input.dataset.signed)) {
          if (f === 'value') c.value = v * scale;
          else c[f] = v * scale;
          if (c.type === 'fgen' && f === 'amp') c.value = c.amp;
        }
      }
      simulate();
    };
    input.addEventListener('change', handler);
    input.addEventListener('input', handler);
  });
}

function updateReadouts() {
  const r = S.result;
  const c = selComp();

  const nodes = $('#panelNodes');
  if (nodes) {
    if (!r || !r.ok) {
      nodes.innerHTML = `<li class="muted">${r ? t(errorText(r.error)) : ''}</li>`;
    } else {
      let html = '';
      for (let i = 0; i < r.nets.count; i++) {
        if (r.liveNodes && !r.liveNodes[i]) continue;
        const label = i === 0 ? 'GND' : 'N' + i;
        html += `<li><span class="ndot" style="background:${netColor(i)}"></span>
          <span class="nname">${label}</span><b>${fmtV(r.v[i])}</b></li>`;
      }
      nodes.innerHTML = html;
    }
  }

  const read = $('#elemRead');
  if (read) {
    if (!c || !r || !r.ok) {
      read.innerHTML = '';
    } else {
      const el = r.el.get(c.id);
      if (!el) read.innerHTML = '';
      else if (el.meter) {
        read.innerHTML = `<div class="rd big"><span>${c.mode === 'A' ? 'A' : c.mode === 'Ω' ? 'Ω' : 'V'}</span><b>${meterText(el)}</b></div>`;
      } else if (el.floating) read.innerHTML = `<span class="muted">${t('Sin conectar')}</span>`;
      else if (el.ideal) read.innerHTML = `<span class="muted">${t('Conexión ideal')}</span>`;
      else {
        read.innerHTML = `
          <div class="rd"><span>V</span><b>${fmtV(el.v)}</b></div>
          <div class="rd"><span>I</span><b>${fmtI(el.i)}</b></div>
          <div class="rd"><span>P</span><b>${fmtP(el.p)}</b></div>`;
      }
    }
  }

  /* Las cuentas del 555, en vivo: se mueve R1 y la frecuencia cambia sin
     pulsar nada. Es lo que hace que el panel enseñe algo en vez de sólo
     guardar números. */
  const timing = $('#elemTiming');
  if (timing) {
    if (!c || c.type !== 'ne555') timing.innerHTML = '';
    else if (modo555(c) === 'cableado') {
      /* Cableado: las R y C del panel no mandan, así que no se enseña una
         frecuencia calculada con ellas —sería un número inventado—. */
      timing.innerHTML = `<div class="rd"><span>${T('Modo')}</span><b>${T('Cableado')}</b></div>`;
    } else {
      const p = ne555Params(c);
      const a = astable(p.r1, p.r2, p.c);
      timing.innerHTML = a
        ? `<div class="rd"><span>f</span><b>${si(a.freq, 'Hz')}</b></div>
           <div class="rd"><span>T</span><b>${si(a.period, 's')}</b></div>
           <div class="rd"><span>${T('Ciclo')}</span><b>${Math.round(a.duty * 100)} %</b></div>`
        : `<span class="muted">${T('Con R1, R2 y C mayores que cero hay onda.')}</span>`;
    }
  }

  /* Avisos contra la hoja de datos (plan 06 · N-08): lo que se mide ahora
     mismo contra lo que la pieza aguanta. */
  const warn = $('#elemWarn');
  if (warn) {
    const p = c ? partFor(c.type) : null;
    const el = (c && r && r.ok) ? r.el.get(c.id) : null;
    if (p && el && !el.meter && !el.floating && !el.ideal) {
      const avisos = checkLimits(p, { i: Math.abs(el.i || 0), v: Math.abs(el.v || 0), p: Math.abs(el.p || 0) });
      warn.innerHTML = avisos.map(a => {
        /* Cada aviso se mide en su unidad: corriente en A, potencia en W,
           tensión en V. Sin esto salía «disipa 1.1», sin decir de qué. */
        const fmt = /^I|^IC/.test(a.code) ? fmtI : /^P/.test(a.code) ? fmtP : fmtV;
        const vars = {};
        for (const k of Object.keys(a.vars || {})) {
          const v = a.vars[k];
          vars[k] = (k === 'i' || k === 'p' || k === 'v' || k === 'max') && typeof v === 'number' ? fmt(v) : v;
        }
        return `<p class="elem-warn-${a.level}">${t(a.msg, vars)}</p>`;
      }).join('');
    } else {
      warn.innerHTML = '';
    }
  }
}

/* ------------------------------------------------------------
   Vistas
   ------------------------------------------------------------ */
function setView(view) {
  S.view = view;
  S.wireFrom = null;
  document.querySelectorAll('.sim-tab').forEach(b => {
    b.classList.toggle('on', b.dataset.view === view);
    b.setAttribute('aria-selected', b.dataset.view === view ? 'true' : 'false');
  });
  document.querySelectorAll('.sim-view').forEach(v => {
    v.classList.toggle('on', v.id === 'view-' + view);
  });

  if (view === '3d') {
    if (view3d) { view3d.setActive(true); view3d.render(layout(S.circuit), S); }
    else if (!view3dLoading) {
      view3dLoading = import('./view3d.js').then(mod => {
        view3d = mod.createView3d($('#three3d'));
        view3d.render(layout(S.circuit), S);
      }).catch(err => {
        console.error(err);
        $('#view-3d').innerHTML = `<p class="sim-hint">${t('No se pudo cargar la vista 3D.')}</p>`;
      });
    }
  } else if (view3d) {
    view3d.setActive(false);
  }

  render();
}

/* ------------------------------------------------------------
   Paleta
   ------------------------------------------------------------ */
function buildPalette() {
  const host = $('#palette');
  let html = '';
  for (const g of PALETTE) {
    html += `<h3 class="pal-h">${T(g.group)}</h3>`;
    for (const it of g.items) {
      const fake = { type: it.type, color: 'red', closed: true, wave: 'sine', mode: 'V' };
      html += `<button class="pal-item" type="button" data-type="${it.type}" title="${T(it.hint)}">
        <span class="pal-ico"><svg viewBox="-36 -26 72 52">${symbolMarkup(fake)}</svg></span>
        <span class="pal-txt"><b>${T(it.label)}</b><i>${T(it.hint)}</i></span>
      </button>`;
    }
  }
  host.innerHTML = html;

  host.addEventListener('click', e => {
    const b = e.target.closest('.pal-item');
    if (!b) return;
    S.armed = S.armed === b.dataset.type ? null : b.dataset.type;
    S.mode = 'select';
    S.wireFrom = null;
    host.querySelectorAll('.pal-item').forEach(x => x.classList.toggle('on', x.dataset.type === S.armed));
    syncTools();
    render();
  });
}

function syncTools() {
  const bs = $('#btnSelect');
  const bw = $('#btnWire');
  if (bs) bs.classList.toggle('on', S.mode === 'select' && !S.armed);
  if (bw) bw.classList.toggle('on', S.mode === 'wire');
  document.querySelectorAll('.pal-item').forEach(x => {
    x.classList.toggle('on', x.dataset.type === S.armed);
  });
}

/* ------------------------------------------------------------
   Acciones
   ------------------------------------------------------------ */
function rotateSel() {
  const c = selComp();
  if (!c) return;
  c.rot = ((c.rot || 0) + 90) % 360;
  simulate();
}

function deleteSel() {
  if (!S.sel) return;
  if (S.sel.kind === 'comp') removeComp(S.circuit, S.sel.id);
  else S.circuit.wires = S.circuit.wires.filter(w => w.id !== S.sel.id);
  S.sel = null;
  simulate();
  renderPanel();
}

function clearAll() {
  S.circuit = newCircuit();
  S.sel = null;
  S.armed = null;
  S.wireFrom = null;
  simulate();
  renderPanel();
}

function loadExample(id) {
  const ex = EXAMPLES.find(e => e.id === id) || EXAMPLES[0];
  S.circuit = ex.build();
  loadedExample = { id: ex.id, sig: JSON.stringify(S.circuit) };
  S.sel = null;
  S.armed = null;
  S.wireFrom = null;
  simulate();
  renderPanel();
}

/* ------------------------------------------------------------
   Arranque
   ------------------------------------------------------------ */
/* Para «Insertar»: el ejemplo cargado, si no se ha tocado. */
let loadedExample = null;
const currentExample = () => (loadedExample && JSON.stringify(S.circuit) === loadedExample.sig ? loadedExample.id : null);

function boot() {
  mountEmbedChrome();
  mountInsertButton(document.querySelector('.sim-tools'), { page: 'simulador.html', getExample: currentExample });
  /* La ficha de la pieza llega de un JSON; hasta que esté, el panel sale sin
     ella y se repinta solo cuando termina. */
  cargarCatalogo();
  sch = createSchematic({
    svg: $('#svgSch'),
    state: S,
    render,
    simulate
  });
  view2d = createView2d($('#svg2d'));

  buildPalette();
  syncTools();

  $('#tabSch').addEventListener('click', () => setView('sch'));
  $('#tab2d').addEventListener('click', () => setView('2d'));
  $('#tab3d').addEventListener('click', () => setView('3d'));

  $('#btnSelect').addEventListener('click', () => {
    S.mode = 'select'; S.armed = null; S.wireFrom = null; syncTools(); render();
  });
  $('#btnWire').addEventListener('click', () => {
    S.mode = S.mode === 'wire' ? 'select' : 'wire';
    S.armed = null; S.wireFrom = null; syncTools(); render();
  });
  $('#btnRotate').addEventListener('click', rotateSel);
  $('#btnDelete').addEventListener('click', deleteSel);
  $('#btnClear').addEventListener('click', clearAll);
  $('#btnSim').addEventListener('click', () => simulate());
  scope = createScope({ host: document.querySelector('.sim-stage'), getCircuit: () => S.circuit });
  /* F1.17 · exportar. El Simulador no entregaba nada: ni el esquema ni el
     montaje. Los dos dibujos ya están en la página (`#svgSch` y `#svg2d`), así
     que basta serializarlos con el módulo común —que se lleva los estilos y
     las variables de tema DENTRO— y descargarlos con su nombre estable. */
  const decir = (msg, malo) => {
    const out = $('#status');
    if (!out) return;
    out.textContent = msg;
    out.classList.toggle('bad', !!malo);
  };
  const bExpSvg = $('#btnExportSvg');
  if (bExpSvg) {
    bExpSvg.textContent = T('Esquema SVG');
    bExpSvg.title = T('El esquema como SVG, con sus estilos dentro');
    bExpSvg.addEventListener('click', () => {
      try {
        const n = nombres('simulador').esquema;
        exportSvgFile($('#svgSch'), n);
        decir(T('Descargado: {n}', { n }));
      } catch (_) {
        decir(T('Este navegador no permite descargar desde aquí.'), true);
      }
    });
  }
  const bExpPng = $('#btnExportPng');
  if (bExpPng) {
    bExpPng.textContent = T('Montaje PNG');
    bExpPng.title = T('El montaje en 2D como imagen, a doble resolución');
    bExpPng.addEventListener('click', async () => {
      try {
        const n = nombres('simulador').montaje;
        await exportPngFile($('#svg2d'), n, 2);
        decir(T('Descargado: {n}', { n }));
      } catch (_) {
        decir(T('Este navegador no permite descargar desde aquí.'), true);
      }
    });
  }

  const bExpCsv = $('#btnExportCsv');
  if (bExpCsv) {
    bExpCsv.textContent = T('Tabla CSV');
    bExpCsv.title = T('Las medidas de cada elemento, en una hoja de cálculo');
    bExpCsv.addEventListener('click', () => {
      try {
        /* Una fila por pieza con lo que mide el motor. La potencia se
           multiplica aquí porque el motor da tensión y corriente, no
           potencia: inventarla en otro sitio sería tener dos versiones. */
        const items = (S.circuit.comps || []).map(c => {
          const el = S.result && S.result.el ? S.result.el.get(c.id) : null;
          const v = el && typeof el.v === 'number' ? el.v : null;
          const i = el && typeof el.i === 'number' ? el.i : null;
          return { ref: c.ref || c.id, tipo: c.type, v, i, p: (v != null && i != null) ? v * i : null };
        });
        const n = nombres('simulador').tabla;
        const blob = new Blob([csvMedidas(items)], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a2 = document.createElement('a');
        a2.href = url; a2.download = n;
        document.body.appendChild(a2);
        a2.click();
        a2.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        decir(T('Descargado: {n}', { n }));
      } catch (_) {
        decir(T('Este navegador no permite descargar desde aquí.'), true);
      }
    });
  }

  const medidasDe = () => (S.circuit.comps || []).map(c => {
    const el = S.result && S.result.el ? S.result.el.get(c.id) : null;
    const v = el && typeof el.v === 'number' ? el.v : null;
    const i = el && typeof el.i === 'number' ? el.i : null;
    return { ref: c.ref || c.id, tipo: c.type, v, i, p: (v != null && i != null) ? v * i : null };
  });
  const bExpPdf = $('#btnExportPdf');
  if (bExpPdf) {
    bExpPdf.textContent = T('PDF de la hoja');
    bExpPdf.title = T('Esquema, montaje y medidas en una hoja');
    bExpPdf.addEventListener('click', async () => {
      try {
        const hojas = [];
        /* Las tres cosas de D-19, en el orden en que se leen: esquema,
           montaje y medidas. Las dos primeras son dibujos; la tercera, la
           tabla en texto. */
        const sch = await rasterize($('#svgSch'), 2);
        hojas.push({ canvas: componerPagina({ imagen: sch.canvas, w: sch.w, h: sch.h, titulo: T('Esquema') }), width: A4_W, height: A4_H });
        const dosD = await rasterize($('#svg2d'), 2);
        hojas.push({ canvas: componerPagina({ imagen: dosD.canvas, w: dosD.w, h: dosD.h, titulo: T('Montaje') }), width: A4_W, height: A4_H });
        const lineas = csvMedidas(medidasDe()).replace(/^\uFEFF/, '').trimEnd().split('\r\n');
        for (const c of componerPaginaTexto({ lineas, titulo: T('Medidas') })) {
          hojas.push({ canvas: c, width: A4_W, height: A4_H });
        }
        downloadBlob(buildPdf(hojas, { quality: 0.92 }), nombres('simulador').hoja);
        decir(T('Descargado: {n}', { n: nombres('simulador').hoja }));
      } catch (_) {
        decir(T('Este navegador no permite descargar desde aquí.'), true);
      }
    });
  }

  const bScope = $('#btnScope');
  if (bScope) {
    /* Texto desde aquí: el botón es del plan 03 y su traducción vive en
       el diccionario propio (`js/design/i18n.js`), no en el principal. */
    bScope.textContent = T('Osciloscopio');
    bScope.title = T('Ver las tensiones en el tiempo con dos canales');
    bScope.addEventListener('click', () => scope.toggle());
  }
  $('#btnMeasures').addEventListener('click', () => {
    S.showMeasures = !S.showMeasures;
    $('#btnMeasures').classList.toggle('on', S.showMeasures);
    render();
  });
  $('#btnMeasures').classList.toggle('on', S.showMeasures);
  const bFlow = $('#btnFlow');
  if (bFlow) {
    /* «Corriente» se recuerda entre visitas (plan 08 · C-10): el 3D ya
       guardaba la suya y el 2D no, así que al cambiar de vista el mismo
       ajuste parecía otro. */
    const FLOW_KEY = 'wireboard.flow2d.v1';
    try {
      const guardado = localStorage.getItem(FLOW_KEY);
      if (guardado === '1' || guardado === '0') S.showFlow = guardado === '1';
    } catch (_) { /* sin almacén, se queda como está */ }
    const pintarFlow = () => {
      bFlow.classList.toggle('on', S.showFlow);
      bFlow.setAttribute('aria-pressed', S.showFlow ? 'true' : 'false');
    };
    bFlow.addEventListener('click', () => {
      S.showFlow = !S.showFlow;
      pintarFlow();
      try { localStorage.setItem(FLOW_KEY, S.showFlow ? '1' : '0'); } catch (_) { /* nada */ }
      render();
    });
    pintarFlow();
  }

  const sel = $('#exampleSel');
  sel.innerHTML = EXAMPLES.map(e => `<option value="${e.id}">${T(e.name)}</option>`).join('');
  sel.addEventListener('change', () => loadExample(sel.value));

  /* Entrar con un ejemplo ya cargado: la portada y las plantillas enlazan
     a `simulador.html?ejemplo=rcCharge`. Si había un circuito guardado,
     se pregunta antes de pisarlo, con la misma frase que el editor. */
  const pedido = new URLSearchParams(location.search).get('ejemplo');
  if (pedido && EXAMPLES.some(e => e.id === pedido)) {
    history.replaceState(null, '', location.pathname);
    (async () => {
      if (!SAVED || await askConfirm(t('Se reemplazará el proyecto que tienes abierto. ¿Continuar?'))) {
        loadExample(pedido);
        sel.value = pedido;
      }
    })();
  }

  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
    /* Con Ctrl, Alt o Meta no se toca nada: pulsar Ctrl+R con una pieza
       marcada la giraba, porque `e.key` sigue siendo «r». Un atajo de una
       letra no puede dispararse con un modificador puesto. */
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); rotateSel(); }
    else if (e.key === 'Escape') {
      S.wireFrom = null; S.armed = null; S.sel = null; syncTools(); render(); renderPanel();
    } else if (e.key === 'v' || e.key === 'V') { S.mode = 'select'; S.armed = null; syncTools(); render(); }
    else if (e.key === 'w' || e.key === 'W') { S.mode = 'wire'; S.armed = null; S.wireFrom = null; syncTools(); render(); }
  });

  /* El guardado se vuelca al cerrar o al esconder la pestaña: el retardo
     de 400 ms está bien para arrastrar, pero no para despedirse. */
  window.addEventListener('pagehide', persistNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistNow();
  });

  simulate();
  renderPanel();
  setView('sch');
  /* Se guarda ya lo que hay en pantalla: así el primer «recargar» abre
     esto y no el ejemplo, que es lo que espera quien acaba de mover una
     pieza. */
  persistNow();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
