/* ============================================================
   Electrónica digital · editor de esquemático
   ------------------------------------------------------------
   Espacio de construcción libre, como el del traductor de
   esquemático pero con piezas lógicas:

     · paleta → clic en el lienzo para colocar;
     · arrastrar una pieza para moverla;
     · tirar de un pin de salida y soltar en uno de entrada para
       cablear (también vale clic y clic);
     · rueda para acercar, arrastrar el fondo para desplazarse;
     · el widget de zoom del traductor: lupas, porcentaje, encuadrar y
       zoom a una zona arrastrando un recuadro;
     · Supr borra lo seleccionado.

   El módulo no guarda el circuito: lo pide y lo modifica a través de
   `getCircuit()` / `onChange()`. Así la tabla, el 2D y el 3D ven
   siempre el mismo objeto.
   ============================================================ */

import {
  GATE_W, PIN_STEP, LIB_HEAD, LIB_STEP, SCOPE_H, VIS_BAND, SEG_BAND,
  gateSize, pinPoint, pinCount, pinKind, pinWidth,
  compBox, compRot, compMirror, rotateComp, flipComp,
  addGate, addLib, addSub, addInput, addOutput, addWire, removeComp, removeWire,
  moveComp, compAt, pinAt, circuitBounds, compById, netNameForOut, outIndexOfPin,
  buildNets, netAt, addChipComp, cloneComp, libPinSlots
} from './circuit.js';
import { GATES, gateLabel, gateHasBubble } from './gates.js';
import { parseArt, artToSvg } from './appearance.js';
import {
  LIB_DEFS, libPins, libInputs, libOutputs, valueLabel, libGlyph, maskOf,
  matrixBand, matrixCells, scopeSeries, scopePath, SCOPE_COLORS,
  SEG_LETTERS, segmentsOf
} from './lib.js';
import { SEG_LINES } from './board.js';
import { chipMeta, chipOutIndex } from './chip-symbols.js';
import { t } from '../i18n.js';

const GRID = 10;

/* Los mismos topes que el traductor: 25 % para ver el circuito entero y
   400 % para trabajar en una compuerta. Las lupas suman 10 puntos
   porcentuales exactos; la rueda multiplica, para que el gesto sea
   suave. */
const MIN_K = 0.25, MAX_K = 4, ZOOM_PCT = 0.1;
const clampK = k => Math.max(MIN_K, Math.min(MAX_K, k));

export function createEditor(svg, opts = {}) {
  const getCircuit = opts.getCircuit || (() => ({ comps: [], wires: [] }));
  const onChange = opts.onChange || (() => {});
  const onSelect = opts.onSelect || (() => {});
  /* Un espejo enseña el mismo circuito pero no lo edita: se puede
     desplazar, acercar y accionar entradas, nada más. El candado de la
     aplicación («Fijar») lo pone y lo quita en caliente, por eso no es
     una constante. */
  let readOnly = !!opts.readOnly;
  /* Redes en cortocircuito del último dibujo: las usa la sonda («E») y
     el color del cable. Se recalcula en cada `render()`. */
  let badNets = new Set();
  /* `isActive()` dice si el plano está a la vista. El teclado se calla
     cuando no lo está (ver `onKey`). */
  const isActive = opts.isActive || (() => true);

  let view = { x: 40, y: 20, k: 1 };
  let sel = null;            /* pieza principal: {kind:'comp'|'wire', id} */
  /* La selección múltiple del traductor: un conjunto de claves
     «comp:id» / «wire:id». `sel` es siempre la última pulsada, que es la
     que enseñan el panel lateral y los botones de una sola pieza. */
  let selSet = new Set();
  let drag = null;           /* {id, dx, dy, moved, grupo} */
  let marquee = null;        /* recuadro de selección, en mundo */
  let bendDrag = null;       /* {id, i} arrastre del quiebro de un cable */
  let lastWireDown = null;   /* {id, t, x, y}: para el doble clic en un cable */
  let lastBendDown = null;   /* {id, i, t, x, y}: doble clic en una bolita */
  /* Cuándo se atendió un doble clic en `pointerdown`. Si el navegador
     llega a mandar el `dblclick` de ese mismo gesto (unos milisegundos
     después), no debe tocar nada: acaba de nacer una bolita justo bajo
     el puntero y la borraría, o añadiría un segundo quiebro. La ventana
     es corta a propósito: quitar un quiebro recién puesto —doble clic en
     su bolita— tiene que seguir funcionando. */
  let bendHandledAt = -1e9;
  let spaceDown = false;     /* con Espacio, arrastrar el fondo desplaza */
  let pan = null;            /* {sx, sy, vx, vy} */
  let zoneRect = null;       /* recuadro del zoom por zona, en mundo */
  let zoneMode = false;
  let wireFrom = null;       /* {comp, pin, point} */
  let hoverPin = null;
  let armed = null;          /* {kind:'gate'|'in'|'out', type, nIns} */
  let clipboard = null;      /* copia de las piezas marcadas, para pegar */
  let values = new Map();
  let lastPointer = null;
  let live = null;           /* {comp, pin, x, y} preview del cable */

  /* ---------- coordenadas ---------- */
  function toWorld(ev) {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = pt.matrixTransform(m.inverse());
    return { x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k };
  }

  function snap(v) { return Math.round(v / GRID) * GRID; }

  /* ---------- dibujo de compuertas ---------- */
  function gatePath(type, x, y, w, h) {
    const cy = y + h / 2;
    const top = y + 2;
    const bot = y + h - 2;
    const bulge = (h - 4) / 2;
    const nose = x + w - 9;

    if (type === 'not') {
      return {
        path: `M${x} ${top} L${nose} ${cy} L${x} ${bot} Z`,
        bubble: { x: nose + 3.4, y: cy, r: 3.4 },
        extra: null
      };
    }
    if (type === 'and' || type === 'nand') {
      const flat = x + w * 0.52;
      return {
        path: `M${x} ${top} H${flat} A${bulge} ${bulge} 0 0 1 ${flat} ${bot} H${x} Z`,
        bubble: { x: flat + bulge + 3.4, y: cy, r: 3.4 },
        extra: null
      };
    }

    /* OR / NOR / XOR / XNOR: dos curvas y, si toca, el arco de entrada. */
    const back = x + 11;
    const path = `M${back} ${top} Q${x + w * 0.56} ${cy} ${back} ${bot} ` +
      `Q${x + w * 0.72} ${cy + bulge * 0.5} ${nose} ${cy} ` +
      `Q${x + w * 0.72} ${cy - bulge * 0.5} ${back} ${top} Z`;
    const extra = (type === 'xor' || type === 'xnor')
      ? `M${back - 6} ${top} Q${x + w * 0.5} ${cy} ${back - 6} ${bot}`
      : null;
    return {
      path,
      bubble: (type === 'nor' || type === 'xnor') ? { x: nose + 3.4, y: cy, r: 3.4 } : null,
      extra
    };
  }

  function gateMarkup(comp) {
    const { w, h } = gateSize(comp);
    const shape = gatePath(comp.type, comp.x, comp.y, w, h);
    const neg = gateHasBubble(comp.type);
    const bubble = neg && shape.bubble
      ? `<circle class="dg-bubble" cx="${shape.bubble.x}" cy="${shape.bubble.y}" r="${shape.bubble.r}"/>`
      : '';
    const extra = shape.extra ? `<path class="dg-gate-edge" d="${shape.extra}"/>` : '';
    const on = values.get(comp.id);
    const cls = on ? ' on' : '';

    return `<g class="dg-gate${cls}" data-comp="${comp.id}">
      <path class="dg-body" d="${shape.path}"/>
      ${extra}
      ${bubble}
      <text class="dg-tag" x="${comp.x + 13}" y="${comp.y + h / 2 + 4}">${gateLabel(comp.type, comp.nIns)}</text>
    </g>`;
  }

  function inputMarkup(comp) {
    const on = values.get(comp.name);
    return `<g class="dg-io${on ? ' on' : ''}" data-comp="${comp.id}">
      <rect class="dg-iobox" x="${comp.x}" y="${comp.y}" width="56" height="30" rx="7"/>
      <text class="dg-ioname" x="${comp.x + 14}" y="${comp.y + 20}">${comp.name}</text>
      <circle class="dg-lamp${on ? ' on' : ''}" cx="${comp.x + 43}" cy="${comp.y + 15}" r="4.6"/>
    </g>`;
  }

  function outputMarkup(comp, nets) {
    /* El valor de una salida está en la red que llega a su pata, no en
       una clave con su nombre: el nombre es sólo la etiqueta del pin. */
    const net = netAt(getCircuit(), nets, comp, 0);
    const on = net ? (values.get(net) || 0) : 0;
    return `<g class="dg-io${on ? ' on' : ''}" data-comp="${comp.id}">
      <rect class="dg-iobox" x="${comp.x}" y="${comp.y}" width="56" height="30" rx="7"/>
      <circle class="dg-lamp${on ? ' on' : ''}" cx="${comp.x + 13}" cy="${comp.y + 15}" r="4.6"/>
      <text class="dg-ioname" x="${comp.x + 24}" y="${comp.y + 20}">${comp.name}</text>
    </g>`;
  }

  /* ---------- componentes de biblioteca ---------- */
  /* Caja con cabecera y una fila por pata, como las de Logisim. Las
     entradas van a la izquierda y las salidas a la derecha; el valor de
     cada salida se escribe en su propia fila. */
  function libMarkup(comp, nets) {
    const { w, h } = gateSize(comp);
    /* El texto libre no lleva caja ni cabecera: es una nota escrita
       sobre el plano, como la herramienta de texto de Logisim. */
    if (comp.lib === 'note') return noteMarkup(comp);
    const def = LIB_DEFS[comp.lib] || { label: comp.lib };
    const rawTitle = comp.lib === 'sub' ? (comp.subName || def.label) : def.label;
    const ins = libInputs(comp);
    const widest = Math.max(1, ...libPins(comp).map(p => p.w));
    /* El rótulo se recorta según lo ancha que sea la caja (6,4 px por
       carácter en la mono de 10 px), no por un número fijo de letras:
       con 19 fijas, «Puerta de transmisión» se salía por el borde. El
       hueco descuenta además la insignia «Nb» de la cabecera, que va
       anclada al borde derecho y se comía las últimas letras. */
    const badge = widest > 1 ? (String(widest).length + 1) * 6.4 + 4 : 0;
    const maxChars = Math.max(8, Math.floor((w - 14 - badge) / 6.4));
    const title = rawTitle.length > maxChars ? rawTitle.slice(0, maxChars - 1) + '…' : rawTitle;
    const valOf = pin => {
      const net = netAt(getCircuit(), nets, comp, pin);
      return net ? (values.get(net) || 0) : 0;
    };
    /* La sonda es la que dice qué hay en un cable, así que es la que
       tiene que decir «E» cuando dos salidas se pelean por la red y «Z»
       cuando no la mueve nadie. Antes las dos cosas se leían como 0. */
    const stateOf = pin => {
      const net = netAt(getCircuit(), nets, comp, pin);
      if (!net) return 'Z';
      return badNets.has(net) ? 'E' : (values.get(net) || 0);
    };

    let rows = '';
    /* Cada pata se pinta en el lado que le toca según el reparto
       (`libPinSlots`): sin disposición propia es lo de siempre —entradas
       a la izquierda, salidas a la derecha—, y con ella manda la lista
       del subcircuito. El nombre y su ancho se anclan al borde del lado. */
    const slots = libPinSlots(comp).slot;
    libPins(comp).forEach((p, i) => {
      const s = slots[i] || { side: p.dir === 'out' ? 'R' : 'L', row: 0 };
      const y = comp.y + LIB_HEAD + LIB_STEP / 2 + s.row * LIB_STEP;
      if (s.side === 'L') {
        rows += `<text class="dg-libpin" x="${comp.x + 7}" y="${y + 4}">${p.name}</text>`;
        if (p.w > 1) rows += `<text class="dg-libw" x="${comp.x + 7 + p.name.length * 6 + 6}" y="${y + 4}">${p.w}</text>`;
        if (p.dir === 'out') {
          const v = valOf(i);
          rows += `<text class="dg-libval${v ? ' on' : ''}" x="${comp.x + 7 + p.name.length * 6 + 12}" y="${y + 4}">${valueLabel(v, p.w)}</text>`;
        }
      } else {
        rows += `<text class="dg-libpin" x="${comp.x + w - 7}" y="${y + 4}" text-anchor="end">${p.name}</text>`;
        if (p.dir === 'out') {
          const v = valOf(i);
          rows += `<text class="dg-libval${v ? ' on' : ''}" x="${comp.x + w - 7 - p.name.length * 6 - 6}" y="${y + 4}" text-anchor="end">${valueLabel(v, p.w)}</text>`;
        } else if (p.w > 1) {
          rows += `<text class="dg-libw" x="${comp.x + w - 7 - p.name.length * 6 - 6}" y="${y + 4}" text-anchor="end">${p.w}</text>`;
        }
      }
    });

    /* Indicadores propios: LED, barra, 7 segmentos, dígito y sonda. */
    let visual = '';
    const firstIn = ins.length ? valOf(0) : 0;
    if (comp.lib === 'led') {
      visual = `<circle class="dg-libled${firstIn ? ' on' : ''}" cx="${comp.x + w / 2}" cy="${comp.y + h - 10}" r="6"/>`;
    } else if (comp.lib === 'ledbar') {
      const n = Math.min(16, comp.bits || 8);
      for (let i = 0; i < n; i++) {
        const on = (firstIn >>> i) & 1;
        visual += `<rect class="dg-libled${on ? ' on' : ''}" x="${comp.x + 10 + i * 7}" y="${comp.y + h - 12}" width="5" height="7" rx="1"/>`;
      }
    } else if (comp.lib === 'sevenseg' || comp.lib === 'hexdigit') {
      /* El visualizador de Logisim enseña el valor como un display de
         verdad, no como un número escrito: los siete segmentos. */
      visual = segMarkupOfValue(comp, w, h, firstIn);
    } else if (comp.lib === 'segdisp') {
      /* El de la placa: una pata por segmento. Con «activo a 0», un
         segmento luce cuando su pata vale 0; una pata al aire (Z) no
         enciende nada, que es lo que hace un display de verdad. */
      const low = comp.activeLow !== false;
      const lit = i => {
        const st = stateOf(i);
        if (st === 'Z') return 0;
        const v = st === 'E' ? 0 : st;
        return low ? (v ? 0 : 1) : (v ? 1 : 0);
      };
      visual = segMarkup(comp, w, h, SEG_LETTERS.map((_, i) => lit(i)), lit(7));
    } else if (comp.lib === 'probe') {
      const st = stateOf(0);
      const digits = st === 'E' || st === 'Z' ? st : valueLabel(st, comp.bits || 4);
      visual = `<text class="dg-libdisplay${st === 'E' ? ' err' : ''}" x="${comp.x + w / 2}" y="${comp.y + h - 7}" text-anchor="middle">${digits}</text>`;
    } else if (comp.lib === 'rgbled') {
      const r = valOf(0) ? 1 : 0, g = valOf(1) ? 1 : 0, b = valOf(2) ? 1 : 0;
      visual = `<circle class="dg-libled" cx="${comp.x + w / 2}" cy="${comp.y + h - 10}" r="6" fill="rgb(${r * 235},${g * 235},${b * 235})"/>`;
    } else if (comp.lib === 'oscilloscope') {
      visual = scopeMarkup(comp, w, h);
    } else if (comp.lib === 'buzzer') {
      visual = buzzerMarkup(comp, w, h, valOf(0));
    } else if (comp.lib === 'twopinled') {
      visual = twoPinLedMarkup(comp, w, h, valOf(0), valOf(1));
    } else if (comp.lib === 'matrix') {
      visual = matrixMarkup(comp, w, h);
    }
    /* Símbolo propio de las piezas de cableado, en la banda de abajo:
       la resistencia, el transistor, la tierra… se reconocen de un
       vistazo, como en el menú Wiring de Logisim. */
    const glyph = libGlyph(comp.lib);
    if (glyph) {
      const gx = comp.x + w / 2 - 11;
      const gy = comp.y + h - 13 - 11;
      visual += `<g class="dg-libglyph${firstIn ? ' on' : ''}" transform="translate(${gx} ${gy}) scale(0.92)">${glyph}</g>`;
    }

    const clk = ins.findIndex(p => p.name === 'CLK');
    const clkMark = clk >= 0
      ? `<path class="dg-clk" d="M${comp.x + 2} ${comp.y + LIB_HEAD + LIB_STEP / 2 + clk * LIB_STEP - 3} l5 3 l-5 3"/>`
      : '';

    /* Apariencia propia de un subcircuito: si la hoja tiene dibujo, se
       pinta en el sitio de la caja y se quita la cabecera, que es lo que
       hace Logisim al darle apariencia a una hoja. Las patas siguen
       donde estaban: la apariencia cambia el dibujo, no el circuito. */
    const art = comp.lib === 'sub' && comp.art ? parseArt(comp.art) : null;
    if (art && art.shapes.length) {
      return `<g class="dg-lib dg-libart" data-comp="${comp.id}">
        <rect class="dg-libbox" x="${comp.x}" y="${comp.y}" width="${w}" height="${h}" rx="6"/>
        ${artToSvg(art.shapes, { x: comp.x + 3, y: comp.y + 3, w: w - 6, h: h - 6 })}
        ${clkMark}
        ${rows}
      </g>`;
    }

    return `<g class="dg-lib" data-comp="${comp.id}">
      <rect class="dg-libbox" x="${comp.x}" y="${comp.y}" width="${w}" height="${h}" rx="6"/>
      <path class="dg-libhead" d="M${comp.x} ${comp.y + LIB_HEAD} H${comp.x + w}"/>
      <text class="dg-libname" x="${comp.x + 7}" y="${comp.y + 14}">${title}</text>
      ${widest > 1 ? `<text class="dg-libw" x="${comp.x + w - 7}" y="${comp.y + 14}" text-anchor="end">${widest}b</text>` : ''}
      ${clkMark}
      ${rows}
      ${visual}
    </g>`;
  }

  /* ---------- texto libre ---------- */
  /* Una nota del plano: sólo texto, sin caja, sin patas y sin valor. Se
     dibuja con el cuerpo de letra que tenga puesto y respeta los saltos
     de línea, porque una nota de dos renglones es lo normal. */
  function noteMarkup(comp) {
    const size = Math.max(8, Math.min(28, Math.round(Number(comp.size) || 14)));
    const lines = String(comp.text == null ? '' : comp.text).split('\n');
    let out = `<g class="dg-note" data-comp="${comp.id}">`;
    lines.forEach((ln, i) => {
      out += `<text class="dg-notetext" x="${comp.x + 5}" y="${comp.y + size + i * (size + 4)}" ` +
        `font-size="${size}">${escText(ln)}</text>`;
    });
    return out + '</g>';
  }

  /* El texto de una nota lo escribe el usuario: `<` y `&` romperían el
     SVG igual que en cualquier otro dato. */
  function escText(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- dibujo del visualizador de siete segmentos ---------- */  /* El display tal y como es: la ventana oscura, los siete segmentos y el
     punto, con los encendidos en el color de acento. Se usan las MISMAS
     coordenadas que el display de la placa (`SEG_LINES`), escaladas a la
     banda de la caja: así el del plano y el del montaje son el mismo
     dibujo y no pueden decir cosas distintas del mismo valor. */
  function segMarkup(comp, w, h, segs, dpOn) {
    const band = SEG_BAND;
    const top = comp.y + h - band;
    const k = Math.min((w - 22) / 40, (band - 8) / 62);
    const dx = comp.x + (w - 40 * k) / 2;
    const dy = top + (band - 62 * k) / 2;
    let out = `<g class="dg-segdisp" transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)}) scale(${k.toFixed(3)})">` +
      `<rect class="dg-segwin" x="1" y="2" width="38" height="58" rx="3"/>`;
    for (const [letra, [x1, y1, x2, y2]] of Object.entries(SEG_LINES)) {
      const i = SEG_LETTERS.indexOf(letra);
      const on = segs && segs[i] ? ' on' : '';
      out += `<line class="dg-seg${on}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    }
    out += `<circle class="dg-segdot${dpOn ? ' on' : ''}" cx="37" cy="56" r="2.6"/>`;
    return out + '</g>';
  }

  /* El valor de una pieza que enseña un número: los segmentos que
     corresponden a su dígito hexadecimal. Si el valor no es un dígito
     (un bus de 8 bits con 200 dentro), no se enciende nada y se dice. */
  function segMarkupOfValue(comp, w, h, value) {
    const segs = segmentsOf(value);
    let out = segMarkup(comp, w, h, segs, false);
    if (!segs) {
      out += `<text class="dg-segtip" x="${comp.x + w / 2}" y="${comp.y + h - SEG_BAND / 2 + 4}" ` +
        `text-anchor="middle">${String(value)}</text>`;
    }
    return out;
  }

  /* ---------- ventana de traza del osciloscopio ---------- */
  /* La onda se dibuja dentro de la propia caja, debajo de las filas de
     sus canales: una raya por canal, con su color. Sin muestras todavía
     no hay nada que enseñar, y se dice en vez de dejar un hueco. */
  function scopeMarkup(comp, w, h) {
    const top = comp.y + h - SCOPE_H + 4;
    const innerH = SCOPE_H - 8;
    const left = comp.x + 8;
    const span = w - 16;
    const n = Math.max(1, Math.min(8, comp.nIns || 4));
    const rowH = innerH / n;
    const tr = scopeSeries(comp);
    let out = `<rect class="dg-scope" x="${left - 4}" y="${top}" width="${span + 8}" height="${innerH}" rx="3"/>`;
    let drawn = 0;
    for (let ch = 0; ch < n; ch++) {
      const y = top + ch * rowH;
      out += `<line class="dg-scopebase" x1="${left}" y1="${(y + rowH - 2).toFixed(1)}" ` +
        `x2="${left + span}" y2="${(y + rowH - 2).toFixed(1)}"/>`;
      const d = scopePath(tr[ch] || [], left, y, span, rowH - 3);
      if (d) {
        drawn++;
        out += `<path class="dg-trace" d="${d}" stroke="${SCOPE_COLORS[ch % SCOPE_COLORS.length]}"/>`;
      }
    }
    if (!drawn) {
      out += `<text class="dg-scopetip" x="${comp.x + w / 2}" y="${top + innerH / 2 + 4}" ` +
        `text-anchor="middle">${t('Pulsa Paso')}</text>`;
    }
    return out;
  }

  /* ---------- dibujo propio del zumbador ---------- */
  /* Un altavoz: la caja, el cono y las dos ondas. Con la entrada a 1 las
     ondas laten (y suena de verdad, ver `audio.js`); es lo único que
     distingue un zumbador sonando de uno callado en una captura, porque
     el sonido no sale en la foto. */
  function buzzerMarkup(comp, w, h, on) {
    const cy = comp.y + h - VIS_BAND / 2;
    const cx = comp.x + w / 2 - 14;
    const hz = Math.max(20, Math.min(20000, Number(comp.hz) || 440));
    const cone = `<rect class="dg-spk" x="${cx - 9}" y="${cy - 4.5}" width="4.5" height="9" rx="1"/>` +
      `<path class="dg-spk" d="M${cx - 4.5} ${cy - 4.5} l7.5 -5.5 v20 l-7.5 -5.5 z"/>`;
    const wave = (r, extra) =>
      `<path class="dg-wave${extra}" d="M${(cx + 4 + r * 0.35).toFixed(1)} ${cy - r} ` +
      `a${r} ${r} 0 0 1 0 ${2 * r}"/>`;
    return `<g class="dg-buzz${on ? ' on' : ''}">${cone}${wave(4, '')}${wave(7.5, ' w2')}` +
      `<text class="dg-buzzhz" x="${comp.x + w - 7}" y="${cy + 3.5}">${hz} Hz</text></g>`;
  }

  /* ---------- dibujo propio del LED de dos patas ---------- */
  /* El diodo tal cual, con el ánodo a la izquierda y el cátodo a la
     derecha, y sus dos flechas de luz. Luce cuando A supera a K: da igual
     que la diferencia sea de un bit o de un bus de 8, porque lo que
     enciende el LED es la tensión entre sus dos patas, no un valor. */
  function twoPinLedMarkup(comp, w, h, a, k) {
    const cy = comp.y + h - VIS_BAND / 2;
    const cx = comp.x + w / 2 - 3;
    const m = maskOf(Math.max(1, Math.min(8, comp.bits || 1)));
    const on = (a & m) > (k & m);
    const glow = on ? `<circle class="dg-dglow" cx="${cx - 3}" cy="${cy}" r="10"/>` : '';
    const tri = `<path class="dg-dled${on ? ' on' : ''}" d="M${cx - 9} ${cy - 6.5} ` +
      `L${cx + 2} ${cy} L${cx - 9} ${cy + 6.5} z"/>` +
      `<path class="dg-dled${on ? ' on' : ''}" d="M${cx + 3} ${cy - 6.5} V${cy + 6.5}"/>`;
    const rays = `<path class="dg-darrow" d="M${cx + 6} ${cy - 8} l4.5 -4.5 ` +
      `M${cx + 9} ${cy - 4} l5 -2"/>`;
    return `<g class="dg-tpled">${glow}${tri}${rays}</g>`;
  }

  /* ---------- dibujo propio de la matriz de puntos ---------- */
  /* La rejilla la calcula `matrixCells` (lib.js), que no toca el DOM y se
     puede comprobar con `node`; aquí sólo se pinta. Las celdas apagadas
     van muy tenues: así una matriz recién colocada se lee como una
     rejilla de puntos y no como un rectángulo negro. */
  function matrixMarkup(comp, w, h) {
    const band = matrixBand(comp);
    const top = comp.y + h - band;
    let out = `<rect class="dg-mxbg" x="${comp.x + 6}" y="${top + 3}" ` +
      `width="${w - 12}" height="${band - 6}" rx="3"/>`;
    for (const d of matrixCells(comp, w, h, band)) {
      out += `<circle class="dg-mxdot${d.o ? ' on' : ''}" cx="${d.x}" cy="${d.y}" r="${d.r}" ` +
        `fill-opacity="${d.o || 0.13}"/>`;
    }
    return out;
  }

  function pinsMarkup(comp) {
    let out = '';
    for (let i = 0; i < pinCount(comp); i++) {
      /* Un integrado tiene patas de alimentación y patas libres: se ven
         en el dibujo, pero no se cablean (no hay red de VCC/GND en el
         plano, la pone la placa). */
      if (pinKind(comp, i) === 'none') continue;
      const p = pinPoint(comp, i);
      if (!p) continue;
      const kind = pinKind(comp, i);
      const isSel = hoverPin && hoverPin.comp === comp.id && hoverPin.pin === i;
      out += `<circle class="dg-pin${kind === 'out' ? ' out' : ''}${isSel ? ' hot' : ''}" ` +
        `cx="${p.x}" cy="${p.y}" r="4.4" data-comp="${comp.id}" data-pin="${i}"/>`;
    }
    return out;
  }

  /* ---------- integrados del catálogo ---------- */
  /* El símbolo lo calcula `chip-symbols.js`: aquí sólo se pinta. La caja
     lleva el nombre del integrado, sus patas numeradas por fuera, el
     nombre de cada pata por dentro y, en medio, la función (las cuatro
     NAND del 7400, el trapecio del 74151, la Σ del 74283…). */
  function chipMarkup(comp, nets) {
    const meta = chipMeta(comp.chip);
    if (!meta) return '';
    const x = comp.x;
    const y = comp.y;
    const w = meta.w;
    const h = meta.h;
    const c = getCircuit();
    const valOf = pin => {
      const net = netAt(c, nets, comp, pin - 1);
      return net ? (values.get(net) || 0) : 0;
    };

    let art = '';
    for (const a of meta.art) {
      if (a.k === 'path') art += `<path class="dg-chipart" d="${a.d}"/>`;
      else if (a.k === 'circle') art += `<circle class="dg-chipart" cx="${a.x}" cy="${a.y}" r="${a.r}"/>`;
      else if (a.k === 'label') {
        art += `<text class="dg-chiplabel" x="${a.x}" y="${a.y}" font-size="${a.size}">${a.s}</text>`;
      }
    }
    /* El dibujo viene en coordenadas de la caja (0,0 = esquina): se
       coloca con una traslación, no sumando x/y a cada trazado. */
    art = `<g transform="translate(${x} ${y})">${art}</g>`;

    let pins = '';
    for (let p = 1; p <= meta.pins; p++) {
      const dir = meta.dirs[p];
      if (dir === 'pwr' || dir === 'nc') continue;
      const pos = meta.pos[p];
      if (!pos) continue;
      const left = meta.side[p] === 'left';
      const isOut = dir === 'out';
      const v = isOut ? valOf(p) : 0;
      const name = String((meta.def.pinNames && meta.def.pinNames[p]) || '');
      /* La cuña del reloj: la marca que distingue una entrada de flanco
         de una de nivel, como en cualquier esquemático. */
      const esReloj = !isOut && /^(n?\d*)?(CLK|CP|CLOCK)/i.test(name);
      if (esReloj) {
        pins += `<path class="dg-chipclk" d="M${x + pos.x + (left ? 1 : -6)} ${y + pos.y - 4} l6 4 l-6 4"/>`;
      }
      /* Pata activa por nivel bajo: la burbuja de Logisim en la boca. Va
         también en las salidas: el Y0..Y7 del 74138 y los segmentos del
         7447 se activan a 0, y sin burbuja el símbolo diría lo contrario
         de lo que hace el integrado. */
      const esBaja = !!(meta.low && meta.low[p]);
      if (esBaja) {
        pins += `<circle class="dg-chiplow" cx="${x + pos.x + (left ? 3.6 : -3.6)}" ` +
          `cy="${y + pos.y}" r="3.4"/>`;
      }
      pins += `<path class="dg-chipstub${isOut && v ? ' on' : ''}" ` +
        `d="M${x + pos.x} ${y + pos.y} H${x + pos.x + (left ? -14 : 14)}"/>`;
      pins += `<text class="dg-chipnum" x="${x + pos.x + (left ? -7 : 7)}" y="${y + pos.y - 3}" ` +
        `text-anchor="middle">${p}</text>`;
      /* El nombre va ENCIMA de la línea de dentro y el valor a su
         izquierda, en la misma línea de texto: las filas de pata miden
         16 px y no caben dos renglones. Con burbuja se aparta 7 px para
         no montarse encima. */
      const hueco = esBaja ? 7 : 0;
      pins += `<text class="dg-chippin" x="${x + pos.x + (left ? 5 + hueco : -5 - hueco)}" y="${y + pos.y - 3}" ` +
        `text-anchor="${left ? 'start' : 'end'}">${name}</text>`;
      if (isOut) {
        pins += `<text class="dg-chipval${v ? ' on' : ''}" ` +
          `x="${x + w - 9 - name.length * 5.2}" y="${y + pos.y - 3}" text-anchor="end">${v}</text>`;
      }
    }

    /* Pie: sólo la alimentación. Las patas libres (NC) no se dibujan ni
       se cablean; listarlas en la cabecera alargaba la línea hasta
       salirse de la caja en el 7493, el 74293 y la PLA, que tienen seis
       patas libres cada uno. */
    const foot = (meta.foot || []).filter(f => f.kind !== 'nc')
      .map(f => `${f.name} ${f.p}`).join(' · ');
    return `<g class="dg-chip" data-comp="${comp.id}">
      <rect class="dg-chipbox" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>
      <path class="dg-chiphead" d="M${x} ${y + meta.head} H${x + w}"/>
      <text class="dg-chipname" x="${x + 7}" y="${y + 15}">${meta.name}</text>
      <text class="dg-chipfoot" x="${x + w - 6}" y="${y + 15}" text-anchor="end">${foot}</text>
      ${art}
      ${pins}
    </g>`;
  }

  /* Cable ortogonal: sale horizontal, gira en sus quiebros y entra
     horizontal. Es el trazado de un esquemático de verdad.
     Los quiebros viven en `wire.pts` (una lista de esquinas). Un cable
     sin `pts` se dibuja como siempre: un solo codo en el punto medio, o
     el zigzag de vuelta cuando el destino está a la izquierda. Doble clic
     sobre el cable añade un quiebro; doble clic sobre la bolita lo quita,
     que es el gesto de Logisim. Se acotan para que no se metan dentro de
     la pieza ni crucen el otro extremo. */
  function bendRange(a, b) {
    const lo = a.x + 18, hi = b.x - 18;
    return hi > lo ? [lo, hi] : null;
  }

  /* Las esquinas efectivas de un cable. Sin `pts`, las de siempre. */
  function wirePoints(a, b, wire) {
    if (wire && Array.isArray(wire.pts) && wire.pts.length) return wire.pts;
    const range = bendRange(a, b);
    let mid = (a.x + b.x) / 2;
    if (range && wire && Number.isFinite(wire.bendX)) {
      mid = Math.max(range[0], Math.min(range[1], wire.bendX));
    }
    if (b.x >= a.x + 20) return [{ x: mid, y: b.y }];
    const dy = b.y > a.y ? 24 : -24;
    return [{ x: a.x + 14, y: a.y + dy }, { x: b.x - 14, y: b.y }];
  }

  function wirePath(a, b, wire) {
    const pts = wirePoints(a, b, wire);
    let d = `M${a.x} ${a.y}`;
    for (const p of pts) d += ` H${p.x} V${p.y}`;
    return d + ` H${b.x} V${b.y}`;
  }

  /* Añade un quiebro a un cable en el punto dado (en coordenadas del
     mundo). Devuelve si lo hizo: un cable que vuelve hacia atrás no
     admite quiebros nuevos, porque ya trae los suyos. */
  function addBendAt(id, world) {
    const c = getCircuit();
    const wire = c.wires.find(w => w.id === id);
    const ca = wire && compById(c, wire.a.comp);
    const cb = wire && compById(c, wire.b.comp);
    if (!wire || !ca || !cb) return false;
    const a = pinPoint(ca, wire.a.pin);
    const b = pinPoint(cb, wire.b.pin);
    const range = bendRange(a, b);
    if (!range || b.x < a.x + 20) return false;

    wire.pts = wirePoints(a, b, wire).map(p => ({ x: p.x, y: p.y }));
    delete wire.bendX;
    wire.pts.push({
      x: Math.max(range[0], Math.min(range[1], snap(world.x))),
      y: snap(world.y)
    });
    /* Se ordenan por x para que el cable no se cruce a sí mismo: el
       recorrido siempre va de la salida a la entrada. */
    wire.pts.sort((p, q) => p.x - q.x);
    onChange('bend');
    render();
    return true;
  }

  /* Quita el quiebro `i` de un cable. Sin quiebros, el cable vuelve a
     su trazado corto (o al `bendX` de siempre, si era de los viejos). */
  function removeBendAt(id, i) {
    const wire = getCircuit().wires.find(w => w.id === id);
    if (!wire) return false;
    if (Array.isArray(wire.pts) && wire.pts.length > i) {
      wire.pts.splice(i, 1);
      if (!wire.pts.length) delete wire.pts;
    } else {
      delete wire.bendX;
    }
    onChange('bend');
    render();
    return true;
  }

  /* Punto del codo, donde va la bolita que se arrastra. */

  /* ---------- render ---------- */
  /* ---------- giro y espejo ----------
     El dibujo de una pieza se hace SIEMPRE sin girar; el giro se aplica
     con un `transform` al colocarla. De ahí las dos piezas:

       · `visualComp` — copia con el origen donde iría la pieza sin girar
         y con rot/mirror a cero, para que las funciones de dibujo (que
         piden `pinPoint`) devuelvan coordenadas sin girar;
       · `compTransform` — el `transform` que lleva ese dibujo a su sitio.

     El orden (espejo y después giro) es el mismo que usa `placePoint` en
     `circuit.js`. Si se cambiara en un sitio y no en el otro, los cables
     se separarían de las patas en cuanto hubiera un espejo. */
  function visualComp(comp) {
    if (!compRot(comp) && !compMirror(comp)) return comp;
    const { w, h } = gateSize(comp);
    const b = compBox(comp);
    return {
      ...comp,
      x: comp.x + b.w / 2 - w / 2,
      y: comp.y + b.h / 2 - h / 2,
      rot: 0,
      mirror: null
    };
  }

  function compTransform(comp) {
    const r = compRot(comp);
    const m = compMirror(comp) || '';
    if (!r && !m) return '';
    const b = compBox(comp);
    const cx = comp.x + b.w / 2;
    const cy = comp.y + b.h / 2;
    const sx = m.includes('h') ? -1 : 1;
    const sy = m.includes('v') ? -1 : 1;
    return `translate(${cx} ${cy}) rotate(${r}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
  }

  /* Envuelve el dibujo de una pieza en su transformación, si la tiene. */
  function withTurn(comp, markup) {
    const t = compTransform(comp);
    return t ? `<g transform="${t}">${markup}</g>` : markup;
  }

  /* ---------- foco (esquemático sincronizado) ----------
     Cuando en la placa se toca un integrado, el esquemático de al lado
     enseña QUÉ es ese integrado en el plano: sus compuertas encendidas,
     la red completa de cada pata con un flujo animado (el mismo gesto
     que el traductor al pulsar una pieza), el número de pata del
     integrado junto a cada pata del símbolo, y la vista viaja hasta
     encuadrarlo. Todo lo demás se atenúa.

     `focus` = { comps: Set(id), pins: Map('id:pata' → rótulo), color }.
     Las animaciones de CSS se rehacen en cada `render()` (el SVG se
     reescribe entero al cambiar un valor), así que llevan un retraso
     negativo igual al tiempo que ya llevan: siguen donde iban en vez de
     volver a empezar. */
  let focus = null;
  let focusKey = '';
  let focusSince = 0;
  let viewAnim = 0;

  function focusDelay() {
    return `animation-delay:-${Math.round(performance.now() - focusSince)}ms`;
  }

  function animateView(to, ms = 520) {
    cancelAnimationFrame(viewAnim);
    const from = { x: view.x, y: view.y, k: view.k };
    const t0 = performance.now();
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = now => {
      const t = Math.min(1, (now - t0) / ms);
      const e = ease(t);
      view.x = from.x + (to.x - from.x) * e;
      view.y = from.y + (to.y - from.y) * e;
      view.k = from.k + (to.k - from.k) * e;
      notifyZoom();
      render();
      if (t < 1) viewAnim = requestAnimationFrame(step);
    };
    viewAnim = requestAnimationFrame(step);
  }

  /* Encuadre de las piezas en foco, sin pasar del zoom que da el
     circuito entero por debajo ni de 2,4× por arriba: se tiene que ver
     dónde está ese integrado dentro del circuito, no solo él. */
  function focusView() {
    const c = getCircuit();
    const boxes = c.comps.filter(x => focus.comps.has(x.id)).map(compBox);
    if (!boxes.length) return null;
    const x0 = Math.min(...boxes.map(b => b.x)), y0 = Math.min(...boxes.map(b => b.y));
    const x1 = Math.max(...boxes.map(b => b.x + b.w)), y1 = Math.max(...boxes.map(b => b.y + b.h));
    const w = svg.clientWidth || 900, h = svg.clientHeight || 600;
    const all = circuitBounds(c);
    /* El espejo del 2D es bajo y ancho: un margen fijo de 60 px se comía
       media altura y el zoom no llegaba a acercarse nunca. */
    const pad = Math.min(60, h * 0.1, w * 0.1);
    const kAll = clampK(Math.min((w - pad * 2) / Math.max(1, all.w), (h - pad * 2) / Math.max(1, all.h)));
    const kFoc = clampK(Math.min((w - pad * 2) / Math.max(1, x1 - x0 + 70), (h - pad * 2) / Math.max(1, y1 - y0 + 40)));
    const k = clampK(Math.max(kAll, Math.min(kFoc, kAll * 3)));
    return { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k };
  }

  function setFocus(next) {
    const key = next ? [...next.comps].sort().join(',') + '|' + [...next.pins.keys()].sort().join(',') : '';
    if (key === focusKey) return;
    focusKey = key;
    focus = next && next.comps.size ? next : null;
    focusSince = performance.now();
    svg.classList.toggle('dg-has-focus', !!focus);
    if (focus) {
      const to = focusView();
      if (to && svg.clientWidth) animateView(to); else render();
    } else if (svg.clientWidth) {
      const c = getCircuit();
      const b = circuitBounds(c);
      const w = svg.clientWidth, h = svg.clientHeight, pad = 60;
      const k = clampK(Math.min((w - pad * 2) / Math.max(1, b.w), (h - pad * 2) / Math.max(1, b.h)));
      animateView({ k, x: (w - b.w * k) / 2 - b.x * k, y: (h - b.h * k) / 2 - b.y * k });
    } else render();
  }

  function render() {
    const c = getCircuit();
    const nets = buildNets(c);
    /* Redes de las patas en foco: se encienden enteras (todas sus ramas). */
    const focusNets = new Set();
    if (focus) {
      for (const k of focus.pins.keys()) {
        const i = k.lastIndexOf(':');
        const comp = compById(c, k.slice(0, i));
        if (!comp) continue;
        const net = netAt(c, nets, comp, Number(k.slice(i + 1)));
        if (net) focusNets.add(net);
      }
    }
    let flows = '';
    /* Redes con dos salidas: el cable se pinta en rojo y lleva una «E»,
       como el valor de error de Logisim. El diagnóstico de texto sigue
       estando, pero ahora se ve DÓNDE está el cortocircuito. */
    badNets = new Set((nets.errors || []).filter(e => e.net).map(e => e.net));
    const w = svg.clientWidth || 900;
    const h = svg.clientHeight || 600;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    let body = '';

    /* rejilla */
    const step = 20 * view.k;
    body += `<defs><pattern id="dgGrid" width="${step}" height="${step}" patternUnits="userSpaceOnUse" patternTransform="translate(${view.x} ${view.y})">` +
      `<circle cx="0" cy="0" r="1" fill="currentColor" opacity=".18"/></pattern></defs>`;
    body += `<rect class="dg-bg" x="0" y="0" width="${w}" height="${h}" fill="url(#dgGrid)"/>`;

    body += `<g transform="translate(${view.x} ${view.y}) scale(${view.k})">`;

    /* cables */
    /* Las bolitas del quiebro se apartan y se pintan al final: si van
       dentro del bucle, el cable siguiente las tapa y no hay dónde
       agarrar (el clic se lo come el otro cable). */
    let handles = '';
    for (const wire of c.wires) {
      const ca = compById(c, wire.a.comp);
      const cb = compById(c, wire.b.comp);
      if (!ca || !cb) continue;
      const a = pinPoint(ca, wire.a.pin);
      const b = pinPoint(cb, wire.b.pin);
      const src = pinKind(ca, wire.a.pin) === 'out' ? ca : cb;
      const srcPin = src === ca ? wire.a.pin : wire.b.pin;
      /* El nombre canónico sale de `buildNets`: si dos salidas comparten
         red, las dos ramas del cable dicen lo mismo y se pintan las dos. */
      const net = netAt(c, nets, src, srcPin) || netNameForOut(src, outIndexOfPin(src, srcPin));
      const shorted = net && badNets.has(net);
      const v = Number(values.get(net)) || 0;
      const on = v !== 0 && !shorted;
      const isSel = selSet.has('wire:' + wire.id);
      const bus = pinWidth(src, srcPin) > 1;
      const foc = focus && net && focusNets.has(net);
      body += `<path class="dg-wire${on ? ' on' : ''}${shorted ? ' err' : ''}${isSel ? ' sel' : ''}${bus ? ' bus' : ''}${foc ? ' focus' : ''}" d="${wirePath(a, b, wire)}" data-wire="${wire.id}"/>`;
      if (foc) flows += `<path class="dg-flow" d="${wirePath(a, b, wire)}" style="${focusDelay()}"/>`;
      if (shorted) {
        const bp = wirePoints(a, b, wire)[0];
        body += `<text class="dg-wireerr" x="${bp.x}" y="${bp.y - 6}" text-anchor="middle">E</text>`;
      }
      /* Los quiebros: una bolita en cada esquina del cable seleccionado.
         Sin ellas no habría dónde agarrar; arrastrarlas mueve la esquina
         y doble clic la quita. */
      if (isSel) {
        const pts = wirePoints(a, b, wire);
        pts.forEach((bp, i) => {
          handles += `<circle class="dg-bend" cx="${bp.x}" cy="${bp.y}" r="4.5" ` +
            `data-bend="${wire.id}" data-bend-i="${i}"/>`;
        });
      }
      if (bus) {
        body += `<text class="dg-netval" x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 - 5}">${valueLabel(v, pinWidth(src, srcPin))}</text>`;
      }
    }

    /* vista previa del cable que se está tendiendo */
    if (live) {
      body += `<path class="dg-wire ghost" d="${wirePath(live.a, live.b)}"/>`;
    }

    /* piezas */
    for (const comp of c.comps) {
      const isSel = selSet.has('comp:' + comp.id);
      if (isSel) {
        const b = compBox(comp);
        body += `<rect class="dg-selbox" x="${b.x - 7}" y="${b.y - 7}" width="${b.w + 14}" height="${b.h + 14}" rx="9"/>`;
      }
      /* El dibujo se hace con la pieza sin girar y se coloca con su
         transformación: así las cinco funciones de dibujo no saben que
         existe el giro. */
      const vc = visualComp(comp);
      let mark;
      if (comp.kind === 'in') mark = inputMarkup(vc);
      else if (comp.kind === 'out') mark = outputMarkup(vc, nets);
      else if (comp.kind === 'chip') mark = chipMarkup(vc, nets);
      else if (comp.kind === 'lib') mark = libMarkup(vc, nets);
      else mark = gateMarkup(vc);
      if (focus) {
        const inF = focus.comps.has(comp.id);
        body += `<g class="dg-fc${inF ? ' on' : ''}"${inF ? ` style="${focusDelay()}"` : ''}>${withTurn(comp, mark)}</g>`;
      } else body += withTurn(comp, mark);
    }

    body += flows;
    body += handles;

    /* pines por encima de todo */
    for (const comp of c.comps) {
      const pm = withTurn(comp, pinsMarkup(visualComp(comp)));
      body += focus && !focus.comps.has(comp.id) ? `<g class="dg-fc">${pm}</g>` : pm;
    }
    /* Número de pata del integrado junto a cada pata del símbolo: es lo
       que une el plano con la placa («esta entrada es la pata 4»). */
    if (focus) {
      for (const [k, label] of focus.pins) {
        const i = k.lastIndexOf(':');
        const comp = compById(c, k.slice(0, i));
        if (!comp || !label) continue;
        const pt = pinPoint(comp, Number(k.slice(i + 1)));
        body += `<g class="dg-fpin" style="${focusDelay()}">` +
          `<circle class="dg-fpin-ring" cx="${pt.x}" cy="${pt.y}" r="6"/>` +
          `<text class="dg-fpin-lbl" x="${pt.x}" y="${pt.y - 9}" text-anchor="middle">${label}</text></g>`;
      }
    }

    /* Recuadro del zoom por zona: va en coordenadas del mundo, así que
       el usuario ve exactamente qué va a encuadrar. */
    if (zoneRect) {
      const zx = Math.min(zoneRect.x0, zoneRect.x1);
      const zy = Math.min(zoneRect.y0, zoneRect.y1);
      body += `<rect class="dg-zoombox" x="${zx}" y="${zy}" ` +
        `width="${Math.abs(zoneRect.x1 - zoneRect.x0)}" ` +
        `height="${Math.abs(zoneRect.y1 - zoneRect.y0)}" rx="4"/>`;
    }

    /* Recuadro de selección: el mismo gesto que el zoom por zona, pero
       para marcar varias piezas a la vez. */
    if (marquee) {
      const mx = Math.min(marquee.x0, marquee.x1);
      const my = Math.min(marquee.y0, marquee.y1);
      body += `<rect class="dg-marquee" x="${mx}" y="${my}" ` +
        `width="${Math.abs(marquee.x1 - marquee.x0)}" ` +
        `height="${Math.abs(marquee.y1 - marquee.y0)}" rx="3"/>`;
    }

    body += '</g>';
    svg.innerHTML = body;
  }

  /* ---------- eventos ---------- */
  /* ---------- selección ----------
     Una pieza o muchas. `additive` (Mayús o Ctrl) suma o quita sin
     borrar el resto, como en el traductor y en cualquier editor. */
  const keyOf = it => (it ? it.kind + ':' + it.id : null);

  function selectionItems() {
    const out = [];
    for (const k of selSet) {
      const i = k.indexOf(':');
      out.push({ kind: k.slice(0, i), id: k.slice(i + 1) });
    }
    return out;
  }

  function notifySelect() {
    onSelect(sel ? (sel.kind === 'comp' ? compById(getCircuit(), sel.id) : sel) : null, selectionItems());
  }

  function select(next, additive) {
    if (!next) { sel = null; selSet.clear(); notifySelect(); render(); return; }
    const k = keyOf(next);
    if (additive) {
      if (selSet.has(k)) {
        selSet.delete(k);
        if (keyOf(sel) === k) {
          const rest = [...selSet];
          sel = rest.length ? (() => { const i = rest[rest.length - 1].indexOf(':'); return { kind: rest[rest.length - 1].slice(0, i), id: rest[rest.length - 1].slice(i + 1) }; })() : null;
        }
      } else {
        selSet.add(k);
        sel = next;
      }
    } else {
      selSet = new Set([k]);
      sel = next;
    }
    notifySelect();
    render();
  }

  function selectAll() {
    const c = getCircuit();
    selSet = new Set();
    for (const comp of c.comps) selSet.add('comp:' + comp.id);
    for (const wire of c.wires) selSet.add('wire:' + wire.id);
    const first = c.comps[0] ? { kind: 'comp', id: c.comps[0].id } : (c.wires[0] ? { kind: 'wire', id: c.wires[0].id } : null);
    sel = first;
    notifySelect();
    render();
    return selSet.size;
  }

  function place(world) {
    if (!armed) return;
    const c = getCircuit();
    const x = snap(world.x);
    const y = snap(world.y);
    let comp = null;
    if (armed.kind === 'gate') {
      comp = addGate(c, armed.type, armed.nIns, x - GATE_W / 2, y - 15);
    } else if (armed.kind === 'lib') {
      /* Una nota se escribe desde el punto donde se pincha: su ancho
         depende del texto, así que no se centra como una caja. */
      const dx = armed.key === 'note' ? 5 : 46;
      comp = addLib(c, armed.key, x - dx, y - 14, armed.params || {});
    } else if (armed.kind === 'sub') {
      comp = addSub(c, armed.def, x - 46, y - 14);
    } else if (armed.kind === 'chip') {
      const meta = chipMeta(armed.chip);
      comp = addChipComp(c, armed.chip, x - (meta ? meta.w / 2 : 88), y - 24);
    } else if (armed.kind === 'in') {
      comp = addInput(c, armed.name || nextInputName(c), x - 28, y - 15);
    } else if (armed.kind === 'out') {
      comp = addOutput(c, armed.name || nextOutputName(c), x - 28, y - 15);
    }
    armed = null;
    onChange('place');
    if (comp) select({ kind: 'comp', id: comp.id });
  }

  function nextInputName(c) {
    const used = new Set(c.comps.filter(x => x.kind === 'in').map(x => x.name));
    for (const n of ['A', 'B', 'C', 'D', 'E', 'F']) if (!used.has(n)) return n;
    return 'X' + (used.size + 1);
  }

  function nextOutputName(c) {
    const used = new Set(c.comps.filter(x => x.kind === 'out').map(x => x.name));
    for (let i = 0; i < 8; i++) if (!used.has('Y' + i)) return 'Y' + i;
    return 'Y' + used.size;
  }

  /* ---------- copiar, pegar y duplicar ---------- */
  /* La copia es independiente de verdad: id nuevo, estado inicial y, si
     es una entrada o una salida, nombre nuevo. Pegar dos veces una
     entrada «A» daría dos patas con el mismo nombre y el motor las
     fundiría en una red, que no es lo que el usuario cree haber
     dibujado. */
  function cloneOf(comp, x, y) {
    const c = getCircuit();
    const opts = { x, y };
    if (comp.kind === 'in') opts.name = nextInputName(c);
    if (comp.kind === 'out') opts.name = nextOutputName(c);
    return cloneComp(c, comp, opts);
  }

  /* Giro y espejo de lo marcado. Con varias piezas, cada una gira sobre
     sí misma y se queda donde está: girar el grupo alrededor de su centro
     descolocaría el esquemático entero con un solo atajo.
     El aviso va DESPUÉS de mutar: `onChange` guarda y apunta el estado, y
     si se llamara antes, el giro no llegaría ni al guardado ni al
     historial. */
  function turnSelection(kind, arg) {
    if (readOnly) return false;
    const comps = selectionItems().filter(it => it.kind === 'comp')
      .map(it => compById(getCircuit(), it.id)).filter(Boolean);
    if (!comps.length) return false;
    for (const comp of comps) {
      if (kind === 'rot') rotateComp(comp, arg);
      else flipComp(comp, arg);
    }
    onChange('turn');
    render();
    return true;
  }

  /* Z-order. Los cables se pintan antes que las piezas y las piezas en
     el orden del array, así que mover una pieza al final del array es
     «traerla al frente» y al principio, «mandarla al fondo». Se hace
     sobre el mismo array (no se reasigna) porque el resto del programa
     guarda la referencia.

     `up` y `down` son el escalón de Logisim (Ctrl+flecha): se cambia de
     sitio con el vecino que NO esté marcado, para que dos piezas
     marcadas seguidas suban juntas en vez de pisarse la una a la otra. */
  function reorderSelection(where) {
    if (readOnly) return false;
    const comps = selectionItems().filter(it => it.kind === 'comp')
      .map(it => compById(getCircuit(), it.id)).filter(Boolean);
    if (!comps.length) return false;
    const circuit = getCircuit();
    const ids = new Set(comps.map(c => c.id));

    if (where === 'up' || where === 'down') {
      const arr = circuit.comps;
      if (where === 'up') {
        for (let i = arr.length - 2; i >= 0; i--) {
          if (ids.has(arr[i].id) && !ids.has(arr[i + 1].id)) {
            const tmp = arr[i];
            arr[i] = arr[i + 1];
            arr[i + 1] = tmp;
          }
        }
      } else {
        for (let i = 1; i < arr.length; i++) {
          if (ids.has(arr[i].id) && !ids.has(arr[i - 1].id)) {
            const tmp = arr[i];
            arr[i] = arr[i - 1];
            arr[i - 1] = tmp;
          }
        }
      }
      onChange('order');
      render();
      return true;
    }

    const movidas = circuit.comps.filter(c => ids.has(c.id));
    const resto = circuit.comps.filter(c => !ids.has(c.id));
    const orden = where === 'front' ? [...resto, ...movidas] : [...movidas, ...resto];
    circuit.comps.length = 0;
    circuit.comps.push(...orden);
    onChange('order');
    render();
    return true;
  }

  function duplicateSelection() {
    if (readOnly) return false;
    const comps = selectionItems().filter(it => it.kind === 'comp')
      .map(it => compById(getCircuit(), it.id)).filter(Boolean);
    if (!comps.length) return false;
    /* El aviso va después de clonar, por el mismo motivo que en
       `turnSelection`: `onChange` guarda y apunta el estado, y una copia
       que no está en la foto no se puede deshacer. */
    const nuevos = comps.map(comp => cloneOf(comp, comp.x + 24, comp.y + 24));
    onChange('place');
    select({ kind: 'comp', id: nuevos[0].id });
    if (nuevos.length > 1) {
      selSet.clear();
      for (const n of nuevos) selSet.add('comp:' + n.id);
      sel = { kind: 'comp', id: nuevos[0].id };
      notifySelect();
      render();
    }
    return true;
  }

  function copySelection() {
    const comps = selectionItems().filter(it => it.kind === 'comp')
      .map(it => compById(getCircuit(), it.id)).filter(Boolean);
    if (!comps.length) return false;
    /* Copia profunda y sin id: el id se reparte al pegar. */
    clipboard = comps.map(comp => JSON.parse(JSON.stringify(comp)));
    return true;
  }

  function pasteClipboard() {
    if (readOnly || !clipboard || !clipboard.length) return false;
    /* Donde está el puntero, no donde estaba el original: pegar en el
       sitio de siempre obliga a moverlo después. */
    const at = lastPointer
      ? { x: snap(lastPointer.x - 30), y: snap(lastPointer.y - 15) }
      : { x: clipboard[0].x + 30, y: clipboard[0].y + 30 };
    const base = { x: at.x - clipboard[0].x, y: at.y - clipboard[0].y };
    const nuevos = clipboard.map(comp => cloneOf(comp, comp.x + base.x, comp.y + base.y));
    onChange('place');
    selSet.clear();
    for (const n of nuevos) selSet.add('comp:' + n.id);
    sel = nuevos[0] ? { kind: 'comp', id: nuevos[0].id } : null;
    notifySelect();
    render();
    return true;
  }

  function onPointerDown(ev) {
    const world = toWorld(ev);
    lastPointer = world;
    const target = ev.target;

    /* Botón central: desplazar la vista, como en cualquier editor. */
    if (ev.button === 1) {
      ev.preventDefault();
      pan = { sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y };
      return;
    }
    if (ev.button !== 0) return;

    /* 0. doble clic sobre un cable: un quiebro más.
       No se usa el evento `dblclick` porque el primer clic selecciona el
       cable y eso vuelve a pintar el SVG: el nodo que recibió el primer
       clic desaparece y el navegador ya no emite `dblclick` (necesita el
       mismo destino dos veces). Se cuenta aquí, sobre el modelo, y así el
       gesto funciona a la primera sobre un cable sin seleccionar. */
    if (!readOnly) {
      const wireEl = target.closest && target.closest('[data-wire]');
      const now = performance.now();
      if (wireEl) {
        const id = wireEl.getAttribute('data-wire');
        const dbl = lastWireDown && lastWireDown.id === id &&
          now - lastWireDown.t < 400 &&
          Math.abs(ev.clientX - lastWireDown.x) < 8 &&
          Math.abs(ev.clientY - lastWireDown.y) < 8;
        lastWireDown = dbl ? null : { id, t: now, x: ev.clientX, y: ev.clientY };
        if (dbl && addBendAt(id, world)) {
          bendHandledAt = now;
          ev.preventDefault();
          return;
        }
      } else {
        lastWireDown = null;
      }
    }

    /* 0. zoom por zona: el recuadro se come el clic, no coloca nada */
    if (zoneMode) {
      ev.preventDefault();
      zoneRect = { x0: world.x, y0: world.y, x1: world.x, y1: world.y };
      render();
      return;
    }

    /* 1. pin: empezar o cerrar un cable */
    const pinEl = target.closest && target.closest('.dg-pin');
    if (pinEl) {
      if (readOnly) return;
      const compId = pinEl.getAttribute('data-comp');
      const pin = Number(pinEl.getAttribute('data-pin'));
      const comp = compById(getCircuit(), compId);
      if (!comp) return;
      ev.preventDefault();
      const kind = pinKind(comp, pin);

      if (wireFrom) {
        const from = wireFrom;
        wireFrom = null;
        live = null;
        if (from.comp === compId && from.pin === pin) { render(); return; }
        const w = addWire(getCircuit(), { comp: from.comp, pin: from.pin }, { comp: compId, pin });
        if (!w) {
          onSelect({ kind: 'error', message: t('No se pueden unir dos pines del mismo tipo.') });
        } else {
          onChange('wire');
        }
        render();
        return;
      }

      if (kind === 'out') {
        wireFrom = { comp: compId, pin };
        render();
      }
      return;
    }

    /* 2. quiebro de un cable: arrastrar el codo; dos pulsaciones
       seguidas encima, quitarlo. Igual que en el cable, el `dblclick` no
       sirve: soltar la bolita repinta el SVG y el nodo que recibió el
       primer clic ya no existe cuando el navegador busca el segundo. */
    const bendEl = target.closest && target.closest('[data-bend]');
    if (bendEl && !readOnly) {
      ev.preventDefault();
      const id = bendEl.getAttribute('data-bend');
      const i = Number(bendEl.getAttribute('data-bend-i')) || 0;
      const wire = getCircuit().wires.find(w => w.id === id);
      if (!wire) return;
      const now = performance.now();
      const dbl = lastBendDown && lastBendDown.id === id && lastBendDown.i === i &&
        now - lastBendDown.t < 400 &&
        Math.abs(ev.clientX - lastBendDown.x) < 8 &&
        Math.abs(ev.clientY - lastBendDown.y) < 8;
      lastBendDown = dbl ? null : { id, i, t: now, x: ev.clientX, y: ev.clientY };
      lastWireDown = null;
      if (dbl) {
        bendHandledAt = now;
        removeBendAt(id, i);
        return;
      }
      /* Antes de mover hay que materializar las esquinas: un cable que
         sólo tenía `bendX` pasa a tener `pts` con esa esquina. */
      const ca = compById(getCircuit(), wire.a.comp);
      const cb = compById(getCircuit(), wire.b.comp);
      if (!ca || !cb) return;
      wire.pts = wirePoints(pinPoint(ca, wire.a.pin), pinPoint(cb, wire.b.pin), wire)
        .map(p => ({ x: p.x, y: p.y }));
      delete wire.bendX;
      bendDrag = { id, i };
      return;
    }
    lastBendDown = null;

    /* 2b. la bolita de una entrada se acciona con UN clic, como en
       Logisim. Antes sólo respondía al doble clic, y el primer clic de
       ese doble clic ya repinta el SVG: el navegador no llegaba a emitir
       el segundo, así que había que pulsar dos veces «para nada» antes de
       que el gesto contara. */
    const lampEl = target.closest && target.closest('.dg-lamp');
    if (lampEl && !readOnly) {
      const ioEl = lampEl.closest('[data-comp]');
      const comp = ioEl && compById(getCircuit(), ioEl.getAttribute('data-comp'));
      if (comp && comp.kind === 'in') {
        ev.preventDefault();
        if (opts.onActivate) opts.onActivate(comp);
        return;
      }
    }

    /* 3. pieza: seleccionar y arrastrar (si hay varias marcadas, se
       mueve el grupo entero) */
    const compEl = target.closest && target.closest('[data-comp]');
    if (compEl) {
      const comp = compById(getCircuit(), compEl.getAttribute('data-comp'));
      if (!comp) return;
      ev.preventDefault();
      const additive = ev.shiftKey || ev.ctrlKey || ev.metaKey;
      const yaEstaba = selSet.has('comp:' + comp.id);
      if (additive) select({ kind: 'comp', id: comp.id }, true);
      else if (!yaEstaba) select({ kind: 'comp', id: comp.id });
      if (readOnly) return;
      /* El grupo se mueve con la pieza pulsada como referencia: las
         demás guardan su distancia relativa, no se pegan a la rejilla
         por separado (eso las desalinearía). */
      const grupo = selectionItems().filter(it => it.kind === 'comp')
        .map(it => { const c2 = compById(getCircuit(), it.id); return c2 ? { id: c2.id, x: c2.x, y: c2.y } : null; })
        .filter(Boolean);
      drag = { id: comp.id, dx: world.x - comp.x, dy: world.y - comp.y, moved: false, grupo };
      return;
    }

    /* 4. cable: seleccionar */
    const wireEl = target.closest && target.closest('[data-wire]');
    if (wireEl) {
      select({ kind: 'wire', id: wireEl.getAttribute('data-wire') }, ev.shiftKey || ev.ctrlKey || ev.metaKey);
      return;
    }

    /* 5. fondo: colocar si hay pieza armada; si hay un cable a medias,
       el clic en vacío lo cancela; si no, recuadro de selección (y con
       Espacio o el botón central, desplazar la vista). */
    if (armed && !readOnly) { place(world); return; }
    if (wireFrom && !readOnly) { wireFrom = null; live = null; hoverPin = null; render(); return; }
    if (spaceDown) {
      pan = { sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y };
      return;
    }
    if (!ev.shiftKey) { sel = null; selSet.clear(); notifySelect(); }
    marquee = { x0: world.x, y0: world.y, x1: world.x, y1: world.y };
    render();
  }

  function onPointerMove(ev) {
    const world = toWorld(ev);
    lastPointer = world;

    if (zoneRect) {
      zoneRect.x1 = world.x;
      zoneRect.y1 = world.y;
      render();
      return;
    }

    if (marquee) {
      marquee.x1 = world.x;
      marquee.y1 = world.y;
      render();
      return;
    }

    if (bendDrag && !readOnly) {
      const wire = getCircuit().wires.find(w => w.id === bendDrag.id);
      if (wire) {
        const ca = compById(getCircuit(), wire.a.comp);
        const cb = compById(getCircuit(), wire.b.comp);
        if (ca && cb) {
          const a = pinPoint(ca, wire.a.pin);
          const b = pinPoint(cb, wire.b.pin);
          const range = bendRange(a, b);
          if (range && Array.isArray(wire.pts) && wire.pts[bendDrag.i]) {
            /* La esquina se mueve en las dos direcciones, pero la x se
               queda entre los dos extremos: un quiebro fuera del tramo
               da un cable que vuelve sobre sí mismo. */
            const p = wire.pts[bendDrag.i];
            p.x = Math.max(range[0], Math.min(range[1], snap(world.x)));
            p.y = snap(world.y);
            render();
          } else if (range) {
            wire.bendX = Math.max(range[0], Math.min(range[1], snap(world.x)));
            render();
          }
        }
      }
      return;
    }

    if (drag && !readOnly) {
      const comp = compById(getCircuit(), drag.id);
      if (comp) {
        const nx = snap(world.x - drag.dx);
        const ny = snap(world.y - drag.dy);
        const dx = nx - comp.x, dy = ny - comp.y;
        if (dx || dy) {
          if (drag.grupo && drag.grupo.length > 1) {
            for (const g of drag.grupo) moveComp(getCircuit(), g.id, g.x + dx, g.y + dy);
          } else {
            moveComp(getCircuit(), drag.id, nx, ny);
          }
          drag.moved = true;
          render();
        }
      }
      return;
    }

    if (pan) {
      view.x = pan.vx + (ev.clientX - pan.sx);
      view.y = pan.vy + (ev.clientY - pan.sy);
      render();
      return;
    }

    if (wireFrom) {
      const from = compById(getCircuit(), wireFrom.comp);
      if (from) {
        const a = pinPoint(from, wireFrom.pin);
        const hit = pinAt(getCircuit(), world.x, world.y, 14);
        hoverPin = hit && hit.comp.id !== from.id ? { comp: hit.comp.id, pin: hit.pin } : null;
        live = { a, b: hit ? hit.point : world };
        render();
      }
    }
  }

  function onPointerUp() {
    if (zoneRect) {
      /* Un clic sin arrastre no encuadra nada: se sale del modo sin
         mover la vista, que es lo que espera quien pulsa por error. */
      const w = Math.abs(zoneRect.x1 - zoneRect.x0);
      const h = Math.abs(zoneRect.y1 - zoneRect.y0);
      const r = zoneRect;
      zoneRect = null;
      const wasZoom = w > 12 && h > 12;
      if (wasZoom) zoomToWorldRect(r.x0, r.y0, r.x1, r.y1);
      notifyZoom();
      setZone(false);
      return;
    }
    if (marquee) {
      const m = marquee;
      marquee = null;
      const w = Math.abs(m.x1 - m.x0), h = Math.abs(m.y1 - m.y0);
      if (w > 6 || h > 6) {
        const x0 = Math.min(m.x0, m.x1), x1 = Math.max(m.x0, m.x1);
        const y0 = Math.min(m.y0, m.y1), y1 = Math.max(m.y0, m.y1);
        const c = getCircuit();
        for (const comp of c.comps) {
          const b = compBox(comp);
          /* Basta con que la caja toque el recuadro, no que quepa
             entera: así se marca una fila de piezas sin precisión. */
          if (b.x < x1 && b.x + b.w > x0 && b.y < y1 && b.y + b.h > y0) selSet.add('comp:' + comp.id);
        }
        const inside = p => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
        for (const wire of c.wires) {
          const ca = compById(c, wire.a.comp), cb = compById(c, wire.b.comp);
          if (!ca || !cb) continue;
          const a = pinPoint(ca, wire.a.pin), b = pinPoint(cb, wire.b.pin);
          if (inside(a) || inside(b)) selSet.add('wire:' + wire.id);
        }
        const items = selectionItems();
        if (items.length) sel = items[0];
        notifySelect();
      }
      render();
      return;
    }
    if (bendDrag) {
      bendDrag = null;
      onChange('bend');
      render();
      return;
    }
    if (drag) {
      if (drag.moved) onChange('move');
      drag = null;
    }
    pan = null;
    /* El cable iniciado con un clic sigue vivo hasta el segundo clic,
       hasta Escape o hasta un clic en vacío (ver onPointerDown). */
  }

  /* ---------- zoom ----------
     Tres gestos, un solo estado (`view.k`): la rueda acerca donde está
     el puntero, las lupas suman 10 puntos sobre el centro y el zoom por
     zona encuadra un recuadro. El porcentaje se avisa hacia fuera para
     que lo pinte el widget. */
  function notifyZoom() {
    if (opts.onZoom) opts.onZoom(view.k);
  }

  /* El modo «zoom por zona» también se apaga solo al terminar el
     recuadro (y con Escape): la aplicación tiene que enterarse para
     apagar su botón, o se queda encendido mintiendo. */
  function setZone(on) {
    zoneMode = !!on;
    zoneRect = null;
    if (zoneMode) { wireFrom = null; live = null; armed = null; }
    if (opts.onZoneModeChange) opts.onZoneModeChange(zoneMode);
    render();
    return zoneMode;
  }

  function zoomAtPoint(world, k2) {
    view.x = world.x - (world.x - view.x) * (k2 / view.k);
    view.y = world.y - (world.y - view.y) * (k2 / view.k);
    view.k = k2;
  }

  function zoomAtCenter(k2) {
    const w = svg.clientWidth || 900;
    const h = svg.clientHeight || 600;
    zoomAtPoint({ x: (w / 2 - view.x) / view.k, y: (h / 2 - view.y) / view.k }, k2);
  }

  function zoomToWorldRect(x0, y0, x1, y1) {
    const w = svg.clientWidth || 900;
    const h = svg.clientHeight || 600;
    const pad = 36;
    const bw = Math.max(24, Math.abs(x1 - x0));
    const bh = Math.max(24, Math.abs(y1 - y0));
    view.k = clampK(Math.min((w - pad * 2) / bw, (h - pad * 2) / bh));
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    view.x = w / 2 - cx * view.k;
    view.y = h / 2 - cy * view.k;
  }

  function onWheel(ev) {
    ev.preventDefault();
    const world = toWorld(ev);
    zoomAtPoint(world, clampK(view.k * (ev.deltaY < 0 ? 1.1 : 1 / 1.1)));
    notifyZoom();
    render();
  }

  /* Doble clic: los pines de entrada y los botones del esquemático se
     accionan como en Logisim, sin abrir el panel. */
  function onDoubleClick(ev) {
    /* Si el quiebro ya se puso al contar las dos pulsaciones, este
       `dblclick` sobra: la bolita acaba de nacer bajo el puntero. */
    if (!readOnly && performance.now() - bendHandledAt < 150) return;
    /* El destino se busca en el punto, no en `ev.target`: el primer clic
       de un doble clic selecciona y vuelve a pintar, así que el nodo que
       recibió el primero ya no existe cuando llega el `dblclick` y el
       navegador lo manda al SVG. Preguntando por el punto, el gesto
       funciona igual sobre un cable recién repintado. */
    const hit = (document.elementFromPoint(ev.clientX, ev.clientY) || ev.target);
    const pick = sel2 => (hit && hit.closest ? hit.closest(sel2) : null);

    /* Doble clic en la bolita de un quiebro: se quita ese quiebro y el
       cable vuelve a su trazado corto. Con ratón de verdad se atiende en
       `pointerdown`; esto queda para un `dblclick` suelto. */
    const bendEl = pick('[data-bend]');
    if (bendEl && !readOnly) {
      removeBendAt(bendEl.getAttribute('data-bend'),
        Number(bendEl.getAttribute('data-bend-i')) || 0);
      return;
    }
    /* Doble clic sobre un cable: añade un quiebro donde se ha pulsado.
       Es la forma de dibujar un cable que rodea una pieza, como en
       Logisim. Con ratón de verdad se atiende en `pointerdown`; esto
       queda para un `dblclick` suelto (teclado, prueba sintética). */
    const wireEl = pick('[data-wire]');
    if (wireEl && !readOnly) {
      addBendAt(wireEl.getAttribute('data-wire'), toWorld(ev));
      return;
    }
    const compEl = pick('[data-comp]');
    if (!compEl) return;
    const comp = compById(getCircuit(), compEl.getAttribute('data-comp'));
    if (comp && opts.onActivate) opts.onActivate(comp);
  }

  /* El teclado sólo manda cuando el plano se está viendo. Sin esta
     guarda, Supr en el 2D borraba dos cosas a la vez: la pieza de la
     placa (la aplicación) y la que quedara seleccionada en el
     esquemático (el editor), que ni se veía. */
  function onKey(ev) {
    if (!isActive()) return;
    const tag = (ev.target && ev.target.tagName) || '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && !ev.altKey) {
      const k = String(ev.key).toLowerCase();
      if (k === 'd') { if (duplicateSelection()) ev.preventDefault(); return; }
      if (k === 'c') { if (copySelection()) ev.preventDefault(); return; }
      if (k === 'v') { if (pasteClipboard()) ev.preventDefault(); return; }
      /* Ctrl+X corta: copia y borra, que es lo que hace en todas partes. */
      if (k === 'x') {
        if (copySelection() && deleteSelection()) ev.preventDefault();
        return;
      }
      /* Ctrl+A marca todo, como en el traductor. */
      if (k === 'a') { ev.preventDefault(); if (!readOnly) selectAll(); return; }
      /* Ctrl+flecha es un escalón del z-order y Ctrl+Mayús+flecha, al
         extremo: los mismos gestos que en Logisim. */
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        const dir = ev.key === 'ArrowUp' ? 'up' : 'down';
        reorderSelection(ev.shiftKey ? (dir === 'up' ? 'front' : 'back') : dir);
        return;
      }
      /* Ctrl+Z y Ctrl+Y los lleva el historial de la aplicación. */
      return;
    }
    if (ev.key === ' ') { spaceDown = true; return; }
    /* R gira 90° y Mayús+R al revés; H y V espejan. Son las teclas de
       Logisim, y aquí hacían falta desde el principio: sin ellas, cambiar
       de lado las entradas de una pieza obligaba a borrarla y volver a
       dibujarla. */
    if (ev.key === 'r' || ev.key === 'R') {
      if (turnSelection('rot', ev.shiftKey ? -1 : 1)) ev.preventDefault();
      return;
    }
    if (ev.key === 'h' || ev.key === 'H') {
      if (turnSelection('flip', 'h')) ev.preventDefault();
      return;
    }
    if (ev.key === 'v' || ev.key === 'V') {
      if (turnSelection('flip', 'v')) ev.preventDefault();
      return;
    }
    if (ev.key === 'Delete' || ev.key === 'Backspace') {
      if (selectionItems().length) { ev.preventDefault(); deleteSelection(); }
    } else if (ev.key === 'Escape') {
      sel = null; selSet.clear(); wireFrom = null; live = null; armed = null;
      marquee = null; bendDrag = null;
      /* Escape también sale del zoom por zona: es la salida de
         emergencia cuando el recuadro se activó sin querer. */
      if (zoneMode) setZone(false);
      zoneRect = null;
      notifySelect();
      render();
    } else if (/^Arrow(Left|Right|Up|Down)$/.test(ev.key)) {
      /* Flechas: mover lo marcado una casilla de la rejilla (con Mayús,
         una décima parte). Es la forma rápida de cuadrar un grupo. */
      if (readOnly || !selectionItems().length) return;
      ev.preventDefault();
      const step = ev.shiftKey ? GRID / 5 : GRID;
      const dx = ev.key === 'ArrowLeft' ? -step : ev.key === 'ArrowRight' ? step : 0;
      const dy = ev.key === 'ArrowUp' ? -step : ev.key === 'ArrowDown' ? step : 0;
      const c = getCircuit();
      for (const it of selectionItems()) {
        if (it.kind !== 'comp') continue;
        const comp = compById(c, it.id);
        if (comp) moveComp(c, it.id, comp.x + dx, comp.y + dy);
      }
      onChange('move');
      render();
    }
  }

  /* Espacio mantenido: arrastrar el fondo desplaza la vista en vez de
     abrir el recuadro de selección (el gesto del traductor). */
  function onKeyUp(ev) { if (ev.key === ' ') spaceDown = false; }

  /* ---------- API ---------- */
  function deleteSelection() {
    if (readOnly) return;
    const items = selectionItems();
    if (!items.length) return;
    const c = getCircuit();
    /* Primero las piezas (que se llevan sus cables) y después los
       cables sueltos que quedaran marcados. */
    for (const it of items) if (it.kind === 'comp') removeComp(c, it.id);
    for (const it of items) if (it.kind === 'wire' && c.wires.some(w => w.id === it.id)) removeWire(c, it.id);
    sel = null;
    selSet.clear();
    notifySelect();
    onChange('delete');
    render();
  }

  function fit() {
    /* Con un integrado en foco, encuadrar es encuadrar ese integrado. */
    if (focus) {
      const to = focusView();
      if (to) { Object.assign(view, to); notifyZoom(); render(); return; }
    }
    const c = getCircuit();
    const b = circuitBounds(c);
    const w = svg.clientWidth || 900;
    const h = svg.clientHeight || 600;
    const pad = 60;
    const k = clampK(Math.min((w - pad * 2) / Math.max(1, b.w), (h - pad * 2) / Math.max(1, b.h)));
    view.k = k;
    view.x = (w - b.w * k) / 2 - b.x * k;
    view.y = (h - b.h * k) / 2 - b.y * k;
    notifyZoom();
    render();
  }

  svg.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  svg.addEventListener('wheel', onWheel, { passive: false });
  svg.addEventListener('dblclick', onDoubleClick);
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKeyUp);
  /* El foco puede irse con el Espacio pulsado (cambio de pestaña del
     navegador): al volver, el estado se queda pegado y el fondo no
     selecciona. Se limpia al perder el foco. */
  window.addEventListener('blur', () => { spaceDown = false; });

  return {
    render,
    fit,
    deleteSelection,
    duplicateSelection,
    reorderSelection,
    rotateSelection: (dir = 1) => turnSelection('rot', dir),
    flipSelection: (axis = 'h') => turnSelection('flip', axis),
    copySelection,
    pasteClipboard,
    hasClipboard: () => !!clipboard,
    selectAll,
    getSelectionAll: () => selectionItems(),
    selectionCount: () => selSet.size,
    arm(spec) { if (readOnly) return; armed = spec; wireFrom = null; live = null; render(); },
    cancelArm() { armed = null; render(); },
    /* El candado: al fijarlo se sueltan el arrastre, el cable a medias y
       la pieza armada, para que no queden gestos vivos esperando. */
    setReadOnly(on) {
      readOnly = !!on;
      if (readOnly) { drag = null; wireFrom = null; live = null; armed = null; marquee = null; bendDrag = null; if (zoneMode) setZone(false); zoneRect = null; }
      render();
    },
    isReadOnly: () => readOnly,
    setValues(v) { values = v || new Map(); render(); },
    setFocus,
    getFocus: () => focus,
    getSelection() { return sel; },
    getZoom() { return view.k; },
    /* Las lupas suman puntos porcentuales exactos (100 → 110 → 120), no
       un 10 % del valor actual, que a 400 % serían 40 puntos. */
    zoomByPercent(delta) {
      const target = clampK(view.k + delta);
      if (Math.abs(target - view.k) < 1e-9) return view.k;
      zoomAtCenter(target);
      notifyZoom();
      render();
      return view.k;
    },
    /* Zoom a una zona: se activa y el siguiente arrastre encuadra. */
    setZoneMode(on) { return setZone(on); },
    isZoneMode() { return zoneMode; },
    /* `factor` sigue existiendo para la rueda y para los atajos. */
    zoom(factor) {
      const k2 = clampK(view.k * factor);
      zoomAtCenter(k2);
      notifyZoom();
      render();
      return view.k;
    }
  };
}
