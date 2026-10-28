/* ============================================================
   Simulador · editor de esquemático (SVG)
   ------------------------------------------------------------
   Dibuja el circuito y gestiona el ratón y el teclado:
     · paleta → clic en el lienzo coloca el componente;
     · arrastrar mueve; R gira; Supr borra; doble clic en un
       interruptor lo abre/cierra;
     · con la herramienta Cable se pulsa un pin y luego otro.

   El dibujo se rehace entero en cada cambio (`innerHTML`): con los
   circuitos de una práctica (decenas de piezas) es instantáneo y evita
   todo el libro de cuentas de actualizar nodos sueltos.
   ============================================================ */

import { LED_COLORS } from './model.js';
import { compValue, compMeasure } from './format.js';
import { pinWorld, symbolMarkup, compBox, SYM, PIN_R } from './symbols.js';
import { routeWires } from './route.js';
import { wireCurrents, flowDuration } from './flow.js';
import { t } from '../i18n.js';

const GRID = 10;
const VB_W = 1200;      /* encuadre de respaldo (lienzo vacío) */
const VB_H = 760;
const FIT_MARGIN = 64;  /* aire alrededor del dibujo al encuadrar */

/* Color por nodo: tonos suaves que no compiten con el dibujo. */
export function netColor(index) {
  const hues = [190, 275, 145, 32, 330, 210, 95, 0, 255, 60];
  const h = hues[index % hues.length];
  return `hsl(${h} 62% 58%)`;
}

function route(a, b) {
  if (Math.abs(a.x - b.x) < 1.5 || Math.abs(a.y - b.y) < 1.5) return [a, b];
  const mx = (a.x + b.x) / 2;
  return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
}

function pointsToPath(pts) {
  return pts.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ');
}

/* El humo de una pieza que se pasa de su hoja de datos (plan 09 · IF-08).
   Son tres bocanadas que suben y se apagan, con su retraso cada una; la
   animación va en `css/sim.css` y se apaga sola con
   `prefers-reduced-motion`. Se dibuja **fuera** del grupo de la pieza para
   que no herede su rotación. */
function smokeMarkup(x, y, box) {
  const top = box.y - 2;
  return `<g class="sim-smoke" aria-hidden="true" transform="translate(${x} ${y})">
    <circle class="puff p1" cx="0" cy="${top}" r="2.6"/>
    <circle class="puff p2" cx="0" cy="${top}" r="2.1"/>
    <circle class="puff p3" cx="0" cy="${top}" r="2.9"/>
  </g>`;
}

export function createSchematic(opts) {
  const { svg, state, render, simulate } = opts;

  let drag = null;
  let hover = null;

  /* ---------- encuadre ----------
     El lienzo se ajusta solo al contenido: el circuito queda centrado y
     nada se sale del marco. Se recalcula cuando cambia el juego de
     piezas (añadir, borrar, cargar un ejemplo, girar el contenedor) y al
     soltar un arrastre — nunca DURANTE el arrastre, porque mover el
     marco bajo el cursor hace que la pieza se escape. */
  let view = { x: 0, y: 0, w: VB_W, h: VB_H };
  let fitSig = '';

  function contentBox() {
    const comps = state.circuit.comps;
    if (!comps.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const c of comps) {
      const b = compBox(c);
      minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + b.h);
      const n = SYM[c.type].pins.length;
      for (let i = 0; i < n; i++) {
        const p = pinWorld(c, i);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
    }
    return { minX, minY, maxX, maxY };
  }

  function fit() {
    const box = contentBox();
    if (!box) { view = { x: 0, y: 0, w: VB_W, h: VB_H }; return; }
    const w0 = Math.max(box.maxX - box.minX, 260) + FIT_MARGIN * 2;
    const h0 = Math.max(box.maxY - box.minY, 170) + FIT_MARGIN * 2;
    /* Se respeta la proporción del hueco real para no deformar el dibujo. */
    const r = svg.getBoundingClientRect();
    const ar = (r.width > 8 && r.height > 8) ? r.width / r.height : VB_W / VB_H;
    let w = w0, h = h0;
    if (w / h < ar) w = h * ar; else h = w / ar;
    view = {
      x: (box.minX + box.maxX) / 2 - w / 2,
      y: (box.minY + box.maxY) / 2 - h / 2,
      w, h
    };
  }

  /* ---------- coordenadas ---------- */
  function toLocal(ev) {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }

  const snap = v => Math.round(v / GRID) * GRID;

  function pinAt(pos) {
    let best = null;
    for (const c of state.circuit.comps) {
      const n = SYM[c.type].pins.length;
      for (let i = 0; i < n; i++) {
        const p = pinWorld(c, i);
        const d = Math.hypot(p.x - pos.x, p.y - pos.y);
        if (d <= PIN_R + 4 && (!best || d < best.d)) best = { d, comp: c.id, pin: i };
      }
    }
    return best ? { comp: best.comp, pin: best.pin } : null;
  }

  /* ---------- dibujo ---------- */
  function renderWires() {
    const { circuit, result, sel, wireFrom } = state;
    const nets = result && result.ok ? result.nets : null;
    let out = '';
    /* Trazado que esquiva piezas y no monta un cable sobre otra red
       (route.js), y la corriente de cada cable para animarla (flow.js,
       plan 08 · C-10). Mientras se arrastra no se anima: el dibujo se
       rehace en cada movimiento y la animación volvería a empezar. */
    const routes = routeWires(circuit);
    const flows = state.showFlow !== false && !drag && result && result.ok ? wireCurrents(circuit, result) : null;
    let flowOut = '';

    for (const w of circuit.wires) {
      const ca = circuit.comps.find(c => c.id === w.a.comp);
      const cb = circuit.comps.find(c => c.id === w.b.comp);
      if (!ca || !cb) continue;
      const a = pinWorld(ca, w.a.pin);
      const b = pinWorld(cb, w.b.pin);
      const pts = routes.get(w.id) || route(a, b);
      const d = pointsToPath(pts);
      const amps = flows ? flows.get(w.id) : undefined;
      const dur = amps != null ? flowDuration(amps) : 0;
      if (dur) {
        /* Los puntos avanzan en el sentido del trazado: si la corriente va
           al revés, se dibuja el trazado al revés. */
        const dir = amps >= 0 ? pts : pts.slice().reverse();
        flowOut += `<path class="wire-flow" d="${pointsToPath(dir)}" style="--flow-dur:${dur}s"/>`;
      }

      let color = 'var(--wire-ink)';
      if (nets) {
        const node = nets.of.get(w.a.comp + ':' + w.a.pin);
        if (node != null) color = netColor(node);
      }
      const on = sel && sel.kind === 'wire' && sel.id === w.id;
      out += `<g class="wire${on ? ' sel' : ''}" data-id="${w.id}">
        <path class="wire-line" d="${d}" stroke="${color}"/>
        <path class="wire-hit" d="${d}"/>
        <circle class="wire-node" cx="${a.x}" cy="${a.y}" r="3"/>
        <circle class="wire-node" cx="${b.x}" cy="${b.y}" r="3"/>
      </g>`;
    }

    out += flowOut;

    if (wireFrom && hover) {
      const c = circuit.comps.find(x => x.id === wireFrom.comp);
      if (c) {
        const a = pinWorld(c, wireFrom.pin);
        out += `<path class="wire-preview" d="${pointsToPath(route(a, hover))}"/>`;
      }
    }
    return out;
  }

  function renderComps() {
    const { circuit, result, sel, showMeasures } = state;
    let out = '';
    let glowOut = '';
    let smokeOut = '';

    for (const c of circuit.comps) {
      const box = SYM[c.type].box;
      const on = sel && sel.kind === 'comp' && sel.id === c.id;
      const el = result && result.ok ? result.el.get(c.id) : null;
      const led = result && result.ok && result.leds ? result.leds.get(c.id) : null;
      const rot = c.rot || 0;
      const counter = rot ? ` transform="rotate(${-rot})"` : '';
      const glow = led ? Math.min(1, led.glow) : 0;
      const meas = showMeasures && el && !el.ideal && !el.floating ? compMeasure(el, c) : '';
      const pins = SYM[c.type].pins;
      /* Plan 09 · IF-08: si la pieza se pasa de su hoja de datos se marca.
         `error` (máximo absoluto) va en rojo y echa humo; `warn` (por encima
         de lo recomendado) en ámbar. Lo dice `js/sim/limits.js`, el mismo
         mapa que usa el 2D, así que las dos vistas no pueden contradecirse. */
      const over = state.over ? state.over.get(c.id) : null;

      out += `<g class="comp${on ? ' sel' : ''}${over ? ' over-' + over : ''}" data-id="${c.id}"
          transform="translate(${c.x} ${c.y}) rotate(${rot})">
        <rect class="hit" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/>
        ${over ? `<rect class="over-ring" x="${box.x - 3}" y="${box.y - 3}"
          width="${box.w + 6}" height="${box.h + 6}" rx="7"/>` : ''}
        ${symbolMarkup(c)}
        ${pins.map(p => `<circle class="pin" cx="${p[0]}" cy="${p[1]}" r="2.6"/>`).join('')}
        <g${counter}>
          <text class="ref" x="0" y="${box.y - 7}">${c.ref}</text>
          <text class="val" x="0" y="${box.y + box.h + 13}">${compValue(c)}</text>
          ${meas ? `<text class="meas" x="0" y="${box.y + box.h + 25}">${meas}</text>` : ''}
        </g>
      </g>`;

      if (over === 'error') smokeOut += smokeMarkup(c.x, c.y, box);

      if (glow > 0.02 && c.type === 'led') {
        const rgb = (LED_COLORS[c.color] || LED_COLORS.red).rgb;
        glowOut += `<circle class="led-light" cx="${c.x}" cy="${c.y}"
          r="${14 + 18 * glow}" fill="${rgb}"
          opacity="${Math.min(0.8, 0.12 + glow * 0.62)}"/>`;
      }
    }
    return out + glowOut + smokeOut;
  }

  function renderAll() {
    /* Firma del contenido + del hueco: si no cambia, el encuadre se
       respeta tal cual (así el arrastre no mueve el mundo). */
    const sig = state.circuit.comps.map(c => c.id).join(',') + '|' + svg.clientWidth + 'x' + svg.clientHeight;
    if (sig !== fitSig) { fitSig = sig; fit(); }

    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    svg.innerHTML = `
      <defs>
        <pattern id="simGrid" width="${GRID * 2}" height="${GRID * 2}" patternUnits="userSpaceOnUse">
          <path d="M${GRID * 2} 0H0V${GRID * 2}" fill="none" stroke="var(--canvas-grid)" stroke-width="1" opacity=".5"/>
        </pattern>
        <filter id="simGlow" x="-140%" y="-140%" width="380%" height="380%">
          <feGaussianBlur stdDeviation="7"/>
        </filter>
      </defs>
      <rect class="sheet" x="${view.x}" y="${view.y}" width="${view.w}" height="${view.h}" fill="url(#simGrid)"/>
      <g class="wires">${renderWires()}</g>
      <g class="comps">${renderComps()}</g>
      ${state.circuit.comps.length ? '' : `<text class="empty-hint" x="${view.x + view.w / 2}" y="${view.y + view.h / 2}" text-anchor="middle">${t('Elige una pieza a la izquierda y púlsala en la hoja.')}</text>`}`;
    const glows = svg.querySelectorAll('.led-light');
    for (const g of glows) g.setAttribute('filter', 'url(#simGlow)');
  }

  /* ---------- interacción ---------- */
  function onDown(ev) {
    if (ev.button !== 0) return;
    const pos = toLocal(ev);

    /* 1) Herramienta cable: manda el pin. */
    if (state.mode === 'wire') {
      const pin = pinAt(pos);
      if (!state.wireFrom) {
        if (pin) { state.wireFrom = pin; render(); }
        return;
      }
      if (pin) {
        if (!(pin.comp === state.wireFrom.comp && pin.pin === state.wireFrom.pin)) {
          state.circuit.wires.push({
            id: 'w' + Math.random().toString(36).slice(2, 9),
            a: { ...state.wireFrom },
            b: { ...pin }
          });
        }
        state.wireFrom = null;
        simulate();
        render();
        return;
      }
      state.wireFrom = null;
      render();
      return;
    }

    /* 2) Colocar el componente armado en la paleta. */
    if (state.armed) {
      const comp = state.add(state.armed, snap(pos.x), snap(pos.y));
      if (comp) {
        state.sel = { kind: 'comp', id: comp.id };
        state.armed = null;
        simulate();
        render();
      }
      return;
    }

    /* 3) Seleccionar / arrastrar. */
    const g = ev.target.closest ? ev.target.closest('.comp') : null;
    if (g) {
      const comp = state.circuit.comps.find(c => c.id === g.dataset.id);
      if (!comp) return;
      state.sel = { kind: 'comp', id: comp.id };
      drag = { id: comp.id, dx: comp.x - pos.x, dy: comp.y - pos.y, moved: false };
      render();
      return;
    }
    const wg = ev.target.closest ? ev.target.closest('.wire') : null;
    if (wg) {
      state.sel = { kind: 'wire', id: wg.dataset.id };
      render();
      return;
    }
    state.sel = null;
    render();
  }

  function onMove(ev) {
    const pos = toLocal(ev);
    if (drag) {
      const comp = state.circuit.comps.find(c => c.id === drag.id);
      if (!comp) return;
      comp.x = snap(pos.x + drag.dx);
      comp.y = snap(pos.y + drag.dy);
      drag.moved = true;
      render();
      return;
    }
    if (state.wireFrom) {
      hover = pos;
      render();
    }
  }

  function onUp() {
    /* Al soltar se reencuadra: la pieza puede haber quedado fuera del
       marco y el usuario debe seguir viéndola. */
    if (drag && drag.moved) { fitSig = ''; simulate(); }
    drag = null;
  }

  function onDblClick(ev) {
    const g = ev.target.closest ? ev.target.closest('.comp') : null;
    if (!g) return;
    const comp = state.circuit.comps.find(c => c.id === g.dataset.id);
    if (!comp) return;
    if (comp.type === 'switch') {
      comp.closed = !comp.closed;
      simulate();
      render();
    }
  }

  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  svg.addEventListener('dblclick', onDblClick);
  svg.addEventListener('contextmenu', e => {
    if (state.wireFrom) { e.preventDefault(); state.wireFrom = null; render(); }
  });

  /* Al cambiar el tamaño del hueco se reencuadra (la firma de renderAll
     incluye el tamaño, así que basta con volver a pintar). */
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => render()).observe(svg);
  }

  return { render: renderAll, refit() { fitSig = ''; render(); } };
}
