/* ============================================================
   Electrónica digital · protoboard 2D
   ------------------------------------------------------------
   Dibuja el montaje del laboratorio y, además, deja CONSTRUIRLO:

     · pulsar una pata y luego otra para tender un cable;
     · arrastrar un integrado para cambiarlo de columnas;
     · pulsar un interruptor, un pulsador o el reloj;
     · pulsar un cable para seleccionarlo (y borrarlo con Supr).

   La vista no guarda estado: avisa a la aplicación con `onPin`,
   `onPart`, `onChipMove`, `onWire` y `onToggle`, y vuelve a pintarse con
   el modelo nuevo.
   ============================================================ */

import {
  BOARD, boardSize, holeXY, railXY, pinHole, netPalette,
  DISPLAY, displayXY, SEG_LINES, stripBottom
} from './board.js';
import { chipPinout } from './gates.js';
import { chipDef } from './lab/engine.js';

const P = BOARD.pitch;
const STRIP_L = 86;      /* ancho de la tira de interruptores */
const STRIP_R = 74;      /* ancho de la tira de LED */
/* Color de la red señalada. No es el acento del tema: tiene que
   distinguirse de los cables, que ya usan la paleta de redes. */
const HL = '#00b8d4';

const COL = {
  board: '#e9e3d5',
  boardEdge: '#c9bfa9',
  hole: '#3b3630',
  holeRim: '#b3a893',
  railPlus: '#d94b4b',
  railMinus: '#3f6fd1',
  chip: '#1a1a1a',
  chipEdge: '#000',
  chipText: '#e9eef2',
  pin: '#c9d4dd',
  ink: '#2a2622'
};

/* ---------- cables ---------- */
function jumperD(a, b, k, dir = 1) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const h = Math.min(74, 16 + dist * 0.11) + (k % 4) * 4.5;
  const cy = dir > 0 ? -h : h;
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} C${a.x.toFixed(1)} ${(a.y + cy).toFixed(1)}, ` +
    `${b.x.toFixed(1)} ${(b.y + cy).toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

function jumper(a, b, color, k, dir = 1, width = 2.6, opacity = 1, attrs = '') {
  return `<path${attrs} class="d2-wire" d="${jumperD(a, b, k, dir)}" ` +
    `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"/>`;
}

/* Escapado mínimo para un atributo. Los nombres de red salen del
   laboratorio (`n3`, `VCC`…), pero un nombre raro no puede romper el SVG. */
function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ---------- integrado ---------- */
/* `pinNet` dice de qué red es cada pata y `highlight`, cuál está
   señalada. Con eso cada pata enseña su nivel: un punto encendido si
   está a 1, apagado si está a 0, y un anillo en las de la red elegida.
   Antes los valores llegaban hasta aquí y se tiraban: el único sitio
   donde se veía un 1 era el LED de la salida. */
function drawChip(chip, values, netColors, selected, pinNet, highlight, netState) {
  /* Los módulos de la biblioteca traen su definición puesta: se dibujan
     igual que un DIP, con el nombre de cada pata en su fila. */
  const def = chip.def || chipDef(chip.chip);
  if (!def) return '';
  const half = def.pins / 2;
  const c0 = chip.col;
  const c1 = chip.col + half - 1;
  const flip = (chip.rot || 0) === 180;

  const band = chip.band || 0;
  const e = holeXY(c0, 'e', band);
  const f = holeXY(c0, 'f', band);
  const e2 = holeXY(c1, 'e', band);

  const inset = P * 0.34;
  const x = e.x - inset;
  const y = e.y - inset;
  const w = (e2.x - e.x) + inset * 2;
  const h = (f.y - e.y) + inset * 2;

  /* Patas: del cuerpo al agujero. */
  let legs = '';
  for (let pin = 1; pin <= def.pins; pin++) {
    const hpos = pinHole(chip, pin);
    const p = holeXY(hpos.col, hpos.row, hpos.band || 0);
    const left = pin <= half;
    const bx = left ? x : x + w;
    const by = p.y;
    legs += `<line class="d2-leg" x1="${bx}" y1="${by}" x2="${p.x}" y2="${by}"/>`;
  }

  /* Nivel de cada pata: el punto que dice si está a 1. Un punto rojo es
     un conflicto (dos salidas en la misma red, «E» en Logisim) y uno
     hueco es una red que nadie mueve («Z»): los dos casos que antes se
     disfrazaban de 1. */
  let levels = '';
  for (let pin = 1; pin <= def.pins; pin++) {
    const net = pinNet ? pinNet.get(chip.id + ':' + pin) : null;
    if (!net) continue;
    const hpos = pinHole(chip, pin);
    const p = holeXY(hpos.col, hpos.row, hpos.band || 0);
    const st = netState ? netState(net) : (values && values.get(net) ? 1 : 0);
    const on = st === 1;
    const bad = st === 'E' ? ' err' : st === 'Z' ? ' float' : '';
    const hl = highlight && net === highlight;
    levels += `<circle class="d2-pinlv${on ? ' on' : ''}${bad}${hl ? ' hl' : ''}" ` +
      `cx="${p.x}" cy="${p.y}" r="${hl ? 4.8 : 2.7}"/>`;
  }

  /* Zona sensible de cada pata: es donde se pincha para cablear en el
     constructor. Va por encima de la pata y es transparente. */
  let hits = '';
  for (let pin = 1; pin <= def.pins; pin++) {
    const hpos = pinHole(chip, pin);
    const p = holeXY(hpos.col, hpos.row, hpos.band || 0);
    hits += `<circle class="d2-pin" data-chip="${chip.id}" data-pin="${pin}" cx="${p.x}" cy="${p.y}" r="5.5" fill="transparent"/>`;
  }

  /* Números de pin, por fuera del cuerpo. Van en la columna de su
     agujero y fuera por el lado de su fila: las patas 1..7 salen por la
     fila e (arriba en el dibujo) y las 8..N por la f (abajo). Antes se
     colocaban todas a la izquierda o a la derecha del cuerpo, y como las
     siete de una fila comparten altura, se pintaban las siete encima de
     la misma coordenada: sólo se veía la última. */
  let nums = '';
  const pinInfo = chipPinout(def);
  for (const pi of pinInfo) {
    const hpos = pinHole(chip, pi.n);
    const p = holeXY(hpos.col, hpos.row, hpos.band || 0);
    const arriba = hpos.row === 'e';
    nums += `<text class="d2-pnum" x="${p.x}" y="${arriba ? y - 5 : y + h + 12}" ` +
      `text-anchor="middle">${pi.n}</text>`;
  }

  /* Muesca del lado del pin 1. Girar el integrado 180° la lleva al otro
     extremo; es lo único que cambia, porque las patas no se mueven de
     su agujero. */
  const notchX = flip ? x + w - 2 : x + 2;
  const notch = `<path class="d2-notch" d="M${notchX} ${y + h / 2 - 7} a7 7 0 0 ${flip ? 1 : 0} 0 14"/>`;

  const label = `<text class="d2-chipname" x="${x + w / 2}" y="${y + h / 2 - 4}" text-anchor="middle">${def.name}</text>`;
  const ref = `<text class="d2-chipref" x="${x + w / 2}" y="${y + h / 2 + 11}" text-anchor="middle">${chip.id}</text>`;

  return `<g class="d2-chip${selected ? ' sel' : ''}${chip.extra ? ' extra' : ''}" data-chip="${chip.id}">
    <rect class="d2-body" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>
    ${notch}
    ${legs}
    ${levels}
    ${nums}
    ${label}${ref}
    ${hits}
  </g>`;
}

/* ---------- interruptor de entrada ---------- */
function drawSwitch(sw, on, hl) {
  const y = sw.y;
  /* `sw.h` lo pone `stripSlots`: con muchas piezas el paso se aprieta y la
     caja se achica con él, para que la tira no se salga ni se solapen. */
  const bh = Math.max(18, Math.min(34, sw.h || 34));
  /* Apretada: la palanca se arrima al borde y encoge para dejar sitio al
     nombre (si no, «SW10» se mete debajo de ella) y el 0/1 se calla,
     porque ya lo dice la posición de la palanca y el punto de la pata. */
  const tight = bh < 30;
  const lev = tight ? 13 : 18;
  const levX = tight ? 58 : 52;
  const kind = sw.kind || 'switch';
  const label = kind === 'clock' ? 'CLK'
    : kind === 'button' ? 'BTN'
      : kind === 'vcc' ? 'VCC'
        : kind === 'gnd' ? 'GND'
          : sw.name;
  /* El terminal es la pata de la pieza: por ahí se tiende el cable. */
  const term = sw.comp
    ? `<circle class="d2-pin d2-partpin" data-chip="${sw.comp}" data-pin="1" ` +
      `cx="${STRIP_L - 6}" cy="${y}" r="5.5" fill="transparent"/>`
    : '';
  return `<g class="d2-sw${sw.extra ? ' extra' : ''}${tight ? ' tight' : ''}" data-var="${sw.name}" data-comp="${sw.comp || ''}" data-kind="${kind}">
    <rect class="d2-swbox" x="12" y="${y - bh / 2}" width="56" height="${bh}" rx="${Math.min(8, bh / 2)}"/>
    <text class="d2-swname" x="${tight ? 22 : 24}" y="${y + 4}">${label}</text>
    <g class="d2-lever${on ? ' on' : ''}" transform="translate(${levX} ${y})">
      <rect x="${-lev / 2}" y="${-lev / 2}" width="${lev}" height="${lev}" rx="${lev / 5}"/>
      <circle cx="${on ? lev / 4.5 : -lev / 4.5}" cy="0" r="${lev / 5.6}"/>
    </g>
    <text class="d2-swval" x="78" y="${y + 4}">${on ? '1' : '0'}</text>
    <line class="d2-term" x1="70" y1="${y}" x2="${STRIP_L - 8}" y2="${y}"/>
    ${term}
    ${hl ? `<circle class="d2-nethl" cx="${STRIP_L - 6}" cy="${y}" r="9"/>` : ''}
  </g>`;
}

/* ---------- LED de salida ---------- */
function drawLed(led, on, hl) {
  const y = led.y;
  const bh = Math.max(18, Math.min(34, led.h || 34));
  const r = Math.max(7, Math.min(12, bh / 2 - 2));
  /* Con la tira apretada el nombre no cabe debajo (se pisaría con el LED
     siguiente): se pone al lado, que es donde el ojo lo busca igual. */
  const apretado = bh < 30;
  const name = apretado
    ? `<text class="d2-ledname" x="${led.x + r + 5}" y="${y + 4}" text-anchor="start">${led.name}</text>`
    : `<text class="d2-ledname" x="${led.x}" y="${y + r + 18}" text-anchor="middle">${led.name}</text>`;
  const term = led.comp
    ? `<circle class="d2-pin d2-partpin" data-chip="${led.comp}" data-pin="1" ` +
      `cx="${led.x - 14}" cy="${y}" r="5.5" fill="transparent"/>`
    : '';
  return `<g class="d2-led${led.extra ? ' extra' : ''}" data-out="${led.name}">
    <circle class="d2-lamp${on ? ' on' : ''}" cx="${led.x}" cy="${y}" r="${r}"/>
    <text class="d2-ledtxt" x="${led.x}" y="${y + 4}">${on ? '1' : '0'}</text>
    ${name}
    ${term}
    ${hl ? `<circle class="d2-nethl" cx="${led.x - 14}" cy="${y}" r="9"/>` : ''}
  </g>`;
}

/* ---------- visualizador de 7 segmentos ---------- */
const DS_W = DISPLAY.w;
const DS_H = DISPLAY.h;

/* Las ocho patas salen por el borde derecho, repartidas. `item.x`/`item.y`
   ya vienen con el margen de la vista sumado. */
function displayPinXY(item, pin) {
  const step = (DS_H - 18) / 7;
  return { x: item.x + DS_W, y: item.y + 9 + (pin - 1) * step };
}

function drawDisplay(d) {
  let segs = '';
  for (const [k, [x1, y1, x2, y2]] of Object.entries(SEG_LINES)) {
    const on = d.segs && d.segs[k] ? ' on' : '';
    segs += `<line class="d2-seg${on}" x1="${d.x + x1}" y1="${d.y + y1}" x2="${d.x + x2}" y2="${d.y + y2}"/>`;
  }
  const dp = d.segs && d.segs.dp ? ' on' : '';
  segs += `<circle class="d2-segdot${dp}" cx="${d.x + 37}" cy="${d.y + 56}" r="2.6"/>`;

  let pins = '';
  for (let p = 1; p <= 8; p++) {
    const q = displayPinXY(d, p);
    /* Primero la pata y después el círculo: si el círculo va debajo, la
       línea se come el clic y no hay forma de cablear el display. */
    pins += `<line class="d2-leg" x1="${d.x + DS_W}" y1="${q.y}" x2="${q.x}" y2="${q.y}"/>`;
    pins += `<circle class="d2-pin d2-partpin" data-chip="${d.comp}" data-pin="${p}" ` +
      `cx="${q.x}" cy="${q.y}" r="4" fill="transparent"/>`;
  }

  return `<g class="d2-display" data-comp="${d.comp}">
    <rect class="d2-dsbox" x="${d.x}" y="${d.y}" width="${DS_W}" height="${DS_H}" rx="5"/>
    ${segs}
    ${pins}
    <text class="d2-dsname" x="${d.x + DS_W / 2}" y="${d.y + DS_H + 13}" text-anchor="middle">${d.name}</text>
  </g>`;
}

/* ---------- vista ---------- */
/* La placa se dibuja ENTERA, como en el paso 2 del traductor: 63 columnas
   siempre, con la misma serigrafía. Antes se recortaba a las columnas que
   ocupaban los integrados y el montaje quedaba flotando en una placa
   diminuta, que no se parecía a la del traductor. */
function usedCols() {
  return BOARD.cols;
}

export function createView2d(svg, opts = {}) {
  let OX = STRIP_L;
  let OY = 12;
  let geom = null;         /* {cols, boardW} del último render */
  let drag = null;
  let pan = null;
  let vb = null;           /* ventana visible: {x, y, w, h} en unidades de placa */
  let lastGeomH = 330;     /* alto de la placa del último render */
  let lastW = 0;           /* tamaño del dibujo completo, para encuadrar */
  let lastH = 0;
  let cableFrom = null;
  let cableMode = false;
  let zoneMode = false;
  let zone = null;         /* {x0, y0, el} mientras se arrastra el recuadro */
  let lastBoard = null;
  let lastValues = null;
  let lastOptions = {};

  /* ---------- ayuda al montaje ----------
     El agujero que hay debajo del puntero se marca con un aro y, si se
     está tendiendo un cable, sale uno de goma desde el primer extremo
     hasta ese agujero. Es lo que deja ver a dónde va a caer el cable
     antes de soltarlo, y es la mitad del «se siente como CRUMB».

     La capa se repinta sola en cada `pointermove` —no se vuelve a llamar
     a `render()`—: repintar la placa entera por mover el ratón costaría
     más que dibujar los dos elementos que cambian. */
  let hover = null;        /* {x, y, kind, col, row, band} en unidades de placa */
  let hoverLayer = null;   /* <g> del último render */
  let wiresGroup = null;   /* <g class="d2-wires"> del último render */
  let wireHoverNet = null; /* red cuyo cable está bajo el puntero */

  /* Pasar el ratón por un cable enciende la red entera, que es lo que
     hace CRUMB y lo que hace falta para seguir un cable entre dos patas
     de un integrado negro. Se hace poniendo y quitando una clase, sin
     volver a pintar la placa: repintar por cada cable que toca el
     puntero costaría más que el dibujo entero y el ratón no se mueve
     solo, así que la clase basta. */
  function setWireHover(net) {
    if (wireHoverNet === net) return;
    wireHoverNet = net;
    if (!wiresGroup) return;
    for (const el of wiresGroup.querySelectorAll('.d2-wire.hl')) el.classList.remove('hl');
    if (!net) return;
    for (const el of wiresGroup.querySelectorAll('.d2-wire')) {
      if (el.getAttribute('data-net') === net) el.classList.add('hl');
    }
  }

  /* Punto de placa del primer extremo elegido. Sirve para las dos cosas:
     la marca del extremo y el arranque de la goma. */
  function anchorPoint(cf) {
    if (!cf || !lastBoard) return null;
    if (cf.comp) {
      const chip = lastBoard.chips.find(c => c.id === cf.comp);
      if (!chip) return null;
      const h = pinHole(chip, cf.pin);
      return holeXY(h.col, h.row, h.band || 0);
    }
    return cf.rail
      ? railXY(cf.rail, cf.row === '+' ? '+' : '−', cf.col, cf.band || 0)
      : holeXY(cf.col, cf.row, cf.band || 0);
  }

  function paintHover() {
    if (!hoverLayer) return;
    if (!hover) { hoverLayer.innerHTML = ''; return; }
    let out = `<circle class="d2-hover-ring" cx="${(hover.x + OX).toFixed(1)}" ` +
      `cy="${(hover.y + OY).toFixed(1)}" r="8.5"/>`;
    const a = anchorPoint(cableFrom);
    if (a) {
      out += `<path class="d2-rubber" d="${jumperD(
        { x: a.x + OX, y: a.y + OY },
        { x: hover.x + OX, y: hover.y + OY }, 0, -1)}"/>`;
    }
    hoverLayer.innerHTML = out;
  }

  /* La placa se dibuja a tamaño legible y se mueve con el ratón, como en el
     paso 2 del traductor: si se encajara entera en el hueco, 63 columnas
     quedarían en una tira de 180 px de alto y no se leería nada. */
  /* Encuadre por defecto: la placa entera, como el paso 2 del traductor
     (una tira ancha centrada en el escenario). La rueda acerca y el fondo
     arrastra, pero el estado inicial es el de siempre. */
  function fitView() {
    vb = { x: 0, y: 0, w: lastW || 1866, h: lastH || 330 };
    applyView();
  }

  function applyView() {
    if (!vb) return;
    svg.setAttribute('viewBox', `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  }

  function clampView() {
    if (!vb || !lastW) return;
    const maxX = lastW - vb.w;
    const maxY = lastH - vb.h;
    vb.x = maxX <= 0 ? maxX / 2 : Math.min(Math.max(vb.x, 0), maxX);
    vb.y = maxY <= 0 ? maxY / 2 : Math.min(Math.max(vb.y, 0), maxY);
  }

  /* ---------- coordenadas ---------- */
  function toBoard(ev) {
    const p = toSvg(ev);
    return { x: p.x - OX, y: p.y - OY };
  }

  /* Coordenadas del lienzo (las del `viewBox`), sin descontar márgenes:
     es lo que necesita el recuadro del zoom por zona. */
  function toSvg(ev) {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }

  /* ---------- zoom por zona ----------
     Arrastrar un recuadro y quedarse con lo que hay dentro. El mismo gesto
     que la lupa del esquemático, pero sobre la placa: sin esto, para mirar
     la pata 7 de un DIP había que dar vueltas a la rueda acertando el
     punto. El recuadro se ajusta a la proporción del hueco para que no
     queden franjas al encajarlo. */
  function applyZone(box) {
    if (!box.w || !box.h) return;
    const cw = svg.clientWidth || 1100;
    const ch = svg.clientHeight || 400;
    const aspect = cw / ch;
    let { x, y, w, h } = box;
    if (w / h > aspect) { const nh = w / aspect; y -= (nh - h) / 2; h = nh; }
    else { const nw = h * aspect; x -= (nw - w) / 2; w = nw; }
    vb = { x, y, w: Math.max(80, w), h: Math.max(40, h) };
    clampView();
    applyView();
  }

  function setZoneMode(on) {
    zoneMode = !!on;
    if (!zoneMode && zone) {
      if (zone.el && zone.el.parentNode) zone.el.parentNode.removeChild(zone.el);
      zone = null;
    }
    svg.style.cursor = zoneMode || cableMode ? 'crosshair' : '';
    return zoneMode;
  }

  function holeAt(bx, by) {
    if (!geom) return null;
    const col = Math.round((bx - BOARD.marginX - P / 2) / P) + 1;
    if (col < 1 || col > geom.cols) return null;

    /* fila de la matriz más cercana (en cualquiera de las bandas) */
    let best = null;
    const bands = Math.max(1, (lastBoard && lastBoard.bands) || 1);
    for (let band = 0; band < bands; band++) {
      for (const row of BOARD.rows) {
        const p = holeXY(col, row, band);
        const d = Math.abs(p.y - by);
        if (!best || d < best.d) best = { row, band, d };
      }
    }
    if (best && best.d <= P * 0.55) return { col, row: best.row, band: best.band };

    /* rieles */
    for (let band = 0; band < bands; band++) {
      for (const side of ['top', 'bottom']) {
        for (const sign of ['+', '−']) {
          const p = railXY(side, sign, col, band);
          if (Math.abs(p.y - by) <= P * 0.55) {
            return { col, row: sign === '+' ? '+' : '−', rail: side, band };
          }
        }
      }
    }
    return null;
  }

  /* Coordenada de un agujero ya resuelto por `holeAt()`. */
  function holePoint(h) {
    if (!h) return null;
    const p = h.rail
      ? railXY(h.rail, h.row === '+' ? '+' : '−', h.col, h.band || 0)
      : holeXY(h.col, h.row, h.band || 0);
    return { x: p.x, y: p.y };
  }

  function chipAt(bx, by) {
    if (!lastBoard) return null;
    for (const chip of lastBoard.chips) {
      const def = chip.def || chipDef(chip.chip);
      if (!def) continue;
      const half = def.pins / 2;
      const e = holeXY(chip.col, 'e', chip.band || 0);
      const e2 = holeXY(chip.col + half - 1, 'e', chip.band || 0);
      const f = holeXY(chip.col, 'f', chip.band || 0);
      const inset = P * 0.34;
      if (bx >= e.x - inset && bx <= e2.x + inset &&
          by >= e.y - inset && by <= f.y + inset) return chip;
    }
    return null;
  }

  function render(board, values, options = {}) {
    lastBoard = board;
    lastValues = values;
    lastOptions = options;
    const bands = Math.max(1, board.bands || 1);
    const bs = boardSize(bands);
    const cols = usedCols(board);
    const boardW = cols * P + BOARD.marginX * 2;
    const displays = board.displays || [];
    const extraR = 0;
    const W = STRIP_L + boardW + STRIP_R + extraR;
    /* El lienzo tiene que dar cabida a la tira entera: con ocho
       interruptores y ocho LED la columna pasa de la placa y antes se
       cortaba por abajo. */
    const H = Math.max(bs.h + 24,
      stripBottom((board.switches || []).length, bs.h) + 16,
      stripBottom((board.leds || []).length, bs.h) + 16);
    OX = STRIP_L;
    OY = 12;
    geom = { cols, boardW };

    const val = net => (values && values.get(net) ? 1 : 0);
    const colors = netPalette(board);
    const selectedChip = options.selectedChip || null;
    const jumpers = options.jumpers || [];

    /* Posiciones de interruptores y LED en las tiras. El reparto (paso y
       alto de caja) viene de `stripSlots`; aquí sólo se fija la x, que
       depende del ancho de la placa. */
    board.leds.forEach(l => { l.x = OX + boardW + 36; });
    /* Los visualizadores van SOBRE la placa, en la mitad derecha, que es
       donde el 097 deja las piezas: fuera del tablero quedaban al borde
       del lienzo y no se podía ni pinchar su pata. */
    displays.forEach((d, i) => {
      const o = displayXY(i);
      d.x = OX + o.x;
      d.y = OY + o.y;
    });

    /* --- placa --- */
    /* Agujeros cuadrados con las esquinas redondeadas, como los pinta el
       traductor (allí son `<rect class="hole">`), no puntos. */
    const HR = 5.5;
    let holes = '';
    for (let band = 0; band < bands; band++) {
      for (let c = 1; c <= cols; c++) {
        for (const row of BOARD.rows) {
          const p = holeXY(c, row, band);
          holes += `<rect class="d2-hole" data-col="${c}" data-row="${row}" ` +
            `x="${(p.x + OX - HR).toFixed(1)}" y="${(p.y + OY - HR).toFixed(1)}" ` +
            `width="${HR * 2}" height="${HR * 2}" rx="2.5"/>`;
        }
      }
    }

    /* --- rieles (cada banda lleva los suyos) --- */
    let rails = '';
    for (let band = 0; band < bands; band++) {
      for (const side of ['top', 'bottom']) {
        for (const sign of ['+', '−']) {
          const a = railXY(side, sign, 1, band);
          const b = railXY(side, sign, cols, band);
          rails += `<line class="d2-rail${sign === '+' ? ' plus' : ' minus'}" x1="${a.x + OX}" y1="${a.y + OY}" x2="${b.x + OX}" y2="${b.y + OY}"/>`;
          for (let c = 1; c <= cols; c++) {
            const p = railXY(side, sign, c, band);
            rails += `<rect class="d2-hole rail" data-col="${c}" data-row="${sign === '+' ? '+' : '−'}" data-rail="${side}" ` +
              `x="${(p.x + OX - HR).toFixed(1)}" y="${(p.y + OY - HR).toFixed(1)}" ` +
              `width="${HR * 2}" height="${HR * 2}" rx="2.5"/>`;
          }
          const lp = railXY(side, sign, 1, band);
          rails += `<text class="d2-railsign ${sign === '+' ? 'plus' : 'minus'}" x="${lp.x + OX - 20}" y="${lp.y + OY + 5}">${sign}</text>`;
        }
      }
    }

    /* --- numeración y letras (en cada banda) --- */
    let marks = '';
    for (let band = 0; band < bands; band++) {
      for (let c = 1; c <= cols; c++) {
        if (c !== 1 && c % 5 !== 0) continue;
        const top = holeXY(c, 'a', band);
        const bot = holeXY(c, 'j', band);
        marks += `<text class="d2-colnum" x="${top.x + OX}" y="${top.y + OY - 9}" text-anchor="middle">${c}</text>`;
        marks += `<text class="d2-colnum" x="${bot.x + OX}" y="${bot.y + OY + 20}" text-anchor="middle">${c}</text>`;
      }
      for (const row of BOARD.rows) {
        const l = holeXY(1, row, band);
        const r = holeXY(cols, row, band);
        marks += `<text class="d2-rowname" x="${l.x + OX - 14}" y="${l.y + OY + 4}" text-anchor="middle">${row}</text>`;
        marks += `<text class="d2-rowname" x="${r.x + OX + 14}" y="${r.y + OY + 4}" text-anchor="middle">${row}</text>`;
      }
    }

    /* --- integrados --- */
    /* Red de cada pata: el índice inverso de `board.points`, que ya
       estaba calculado. Sin esto, `values` no tenía forma de llegar a
       una pata concreta. */
    const pinNet = new Map();
    for (const [net, list] of (board.points || new Map())) {
      for (const p of list) {
        if (p.kind === 'pin' && p.chip) pinNet.set(p.chip.id + ':' + p.pin, net);
      }
    }
    const highlight = options.highlightNet || null;
    const netState = options.netState || null;
    let chips = '';
    for (const c of board.chips) chips += drawChip(c, values, colors, c.id === selectedChip, pinNet, highlight, netState);

    /* --- cables --- */
    let wires = '';
    let hitsW = '';
    let k = 0;
    const selectedWire = options.selectedWire || null;
    for (const w of board.wires) {
      const a = pointXY(w.a, OX, OY);
      const b = pointXY(w.b, OX, OY);
      if (!a || !b) continue;
      const color = colors.get(w.net) || '#9a8f84';
      const on = val(w.net);
      const kk = k++;
      const sel = w.id && w.id === selectedWire;
      /* La red señalada se pinta entera: es lo que hace falta para
         seguir un cable de un vistazo. */
      const hl = !!(highlight && w.net === highlight);
      const attrs = (w.id ? ` data-wire="${w.id}"` : '') +
        (w.net != null ? ` data-net="${escAttr(w.net)}"` : '');
      wires += jumper(a, b, sel ? '#f4a261' : hl ? HL : color, kk, -1,
        sel ? 3.6 : hl ? 3.4 : on ? 2.8 : 2.2, sel || hl ? 1 : on ? 1 : 0.55, attrs);
      /* El cable es fino; el dedo no. Zona sensible invisible para poder
         seleccionarlo (y borrarlo) sin acertar al píxel. */
      if (w.id) {
        hitsW += `<path class="d2-wirehit" data-wire="${w.id}" ` +
          `data-net="${escAttr(w.net)}" d="${jumperD(a, b, kk, -1)}" ` +
          `fill="none" stroke="transparent" stroke-width="11" stroke-linecap="round"/>`;
      }
    }

    /* --- cables puestos a mano --- */
    for (let i = 0; i < jumpers.length; i++) {
      const j = jumpers[i];
      const a = j.a.rail
        ? railXY(j.a.rail, j.a.row === '+' ? '+' : '−', j.a.col, j.a.band || 0)
        : holeXY(j.a.col, j.a.row, j.a.band || 0);
      const b = j.b.rail
        ? railXY(j.b.rail, j.b.row === '+' ? '+' : '−', j.b.col, j.b.band || 0)
        : holeXY(j.b.col, j.b.row, j.b.band || 0);
      wires += jumper(
        { x: a.x + OX, y: a.y + OY },
        { x: b.x + OX, y: b.y + OY },
        j.color || '#f4a261', k++, -1, 2.6, 1
      );
    }

    /* Alimentación: VCC al riel de abajo, GND al de arriba. Cada banda
       lleva sus propios rieles, así que el cable va a los de su banda. */
    let power = '';
    for (const p of board.power) {
      const band = p.from.band || 0;
      const from = holeXY(p.from.col, p.from.row, band);
      const to = railXY(p.rail.side, p.rail.sign, p.from.col, band);
      const color = p.kind === 'vcc' ? COL.railPlus : '#222';
      power += jumper(
        { x: from.x + OX, y: from.y + OY },
        { x: to.x + OX, y: to.y + OY },
        0, 0, 1, 1.8, 0.9
      ).replace(/stroke="[^"]*"/, `stroke="${color}"`);
    }

    /* Puentes de alimentación entre rieles de arriba y de abajo. */
    for (let band = 0; band < bands; band++) {
      const bridgeX = OX + BOARD.marginX + P * 0.5;
      power += `<path class="d2-bridge" d="M${bridgeX} ${railXY('top', '+', 1, band).y + OY} V${railXY('bottom', '+', 1, band).y + OY}" stroke="${COL.railPlus}"/>`;
      power += `<path class="d2-bridge" d="M${bridgeX - 6} ${railXY('top', '−', 1, band).y + OY} V${railXY('bottom', '−', 1, band).y + OY}" stroke="${COL.railMinus}"/>`;
    }

    /* --- tiras --- */
    let sws = '';
    for (const sw of board.switches) {
      const on = val(sw.net);
      sws += drawSwitch(sw, on, highlight && sw.net === highlight);
      /* Cable del interruptor a su primer pin. En el montaje del
         laboratorio el cable ya está en `board.wires`, así que aquí sólo
         se dibuja para el montaje traducido del circuito. */
      const target = (board.points.get(sw.net) || []).find(p => p.kind === 'pin');
      if (target && !board.lab) {
        const hpos = pinHole(target.chip, target.pin);
        const p = holeXY(hpos.col, hpos.row, hpos.band || 0);
        sws += jumper(
          { x: STRIP_L - 6, y: sw.y },
          { x: p.x + OX, y: p.y + OY },
          colors.get(sw.net) || '#9a8f84', k++, -1, 2.4, on ? 1 : 0.55
        );
      }
    }

    let leds = '';
    for (const l of board.leds) {
      const on = val(l.net);
      leds += drawLed(l, on, highlight && l.net === highlight);
      const target = (board.points.get(l.net) || []).find(p => p.kind === 'pin' && p.side === 'out');
      if (target && !board.lab) {
        const hpos = pinHole(target.chip, target.pin);
        const p = holeXY(hpos.col, hpos.row, hpos.band || 0);
        leds += jumper(
          { x: p.x + OX, y: p.y + OY },
          { x: l.x - 14, y: l.y },
          colors.get(l.net) || '#9a8f84', k++, -1, 2.4, on ? 1 : 0.55
        );
      }
    }

    /* Marca del primer extremo elegido para un cable manual. */
    let mark = '';
    if (cableFrom) {
      let p = null;
      if (cableFrom.comp) {
        const chip = board.chips.find(c => c.id === cableFrom.comp);
        if (chip) {
          const h = pinHole(chip, cableFrom.pin);
          p = holeXY(h.col, h.row, h.band || 0);
        }
      } else {
        p = cableFrom.rail
          ? railXY(cableFrom.rail, cableFrom.row === '+' ? '+' : '−', cableFrom.col, cableFrom.band || 0)
          : holeXY(cableFrom.col, cableFrom.row, cableFrom.band || 0);
      }
      if (p) mark = `<circle class="d2-cablefrom" cx="${p.x + OX}" cy="${p.y + OY}" r="7"/>`;
    }

    /* Canal (la ranura central) de cada banda. */
    let channels = '';
    for (let band = 0; band < bands; band++) {
      channels += `<rect class="d2-channel" x="${OX + BOARD.marginX - 6}" ` +
        `y="${(holeXY(1, 'e', band).y + OY + P * 0.62).toFixed(1)}" ` +
        `width="${boardW - BOARD.marginX * 2 + 12}" height="${BOARD.channel - 2}" rx="4"/>`;
    }

    lastGeomH = bs.h;
    /* Si el dibujo cambia de tamaño (aparece un display, por ejemplo) hay
       que reencuadrar; si no, lo nuevo queda fuera de la ventana. */
    const resized = (lastW !== W || lastH !== H);
    lastW = W; lastH = H;
    if (!vb || resized) fitView();
    else applyView();
    svg.innerHTML = `
      <defs>
        <filter id="d2glow" x="-160%" y="-160%" width="420%" height="420%">
          <feGaussianBlur stdDeviation="6"/>
        </filter>
      </defs>
      <rect class="d2-board" x="${OX}" y="${OY}" width="${boardW}" height="${bs.h}" rx="10"/>
      ${channels}
      ${rails}
      ${holes}
      ${marks}
      <g class="d2-power">${power}</g>
      <g class="d2-wires">${wires}${hitsW}</g>
      <g class="d2-chips" transform="translate(${OX} ${OY})">${chips}</g>
      <g class="d2-switches">${sws}</g>
      <g class="d2-leds">${leds}</g>
      <g class="d2-displays">${displays.map(drawDisplay).join('')}</g>
      ${mark}
      <g class="d2-hover"></g>`;
    /* La capa de ayuda se recrea con el resto del dibujo, así que hay que
       volver a engancharse a la nueva y repintarla con el agujero que
       estuviera señalado (arrastrar un integrado repinta sin mover el
       ratón). */
    hoverLayer = svg.querySelector('.d2-hover');
    wiresGroup = svg.querySelector('.d2-wires');
    /* El dibujo es nuevo, así que las clases del resaltado se fueron con
       el anterior: hay que olvidar la red para que el siguiente movimiento
       la vuelva a marcar. */
    wireHoverNet = null;
    paintHover();
  }

  /* ---------- interacción ---------- */
  function onDown(ev) {
    if (ev.button !== 0) return;
    /* El recuadro del zoom manda sobre todo lo demás: mientras está
       encendido, arrastrar no cablea ni mueve piezas. */
    if (zoneMode) {
      const s = toSvg(ev);
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('class', 'd2-zone');
      rect.setAttribute('x', s.x);
      rect.setAttribute('y', s.y);
      rect.setAttribute('width', 0);
      rect.setAttribute('height', 0);
      svg.appendChild(rect);
      zone = { x0: s.x, y0: s.y, el: rect };
      svg.setPointerCapture && svg.setPointerCapture(ev.pointerId);
      return;
    }
    const board = lastBoard;
    if (!board) return;
    /* Al pulsar se deja de «estar mirando»: el aro del agujero se apaga
       y, si lo que viene es un arrastre, no se queda pegado al puntero. */
    if (hover) { hover = null; paintHover(); }
    const p = toBoard(ev);
    const target = ev.target;

    /* Pata de un integrado o terminal de una pieza: es el punto de
       anclaje del constructor. Va antes que el interruptor para que el
       terminal del interruptor cablee y el cuerpo del interruptor
       cambie el valor. */
    const pinEl = target.closest && target.closest('.d2-pin');
    if (pinEl) {
      const comp = pinEl.getAttribute('data-chip');
      if (comp && opts.onPin) {
        opts.onPin({ comp, pin: Number(pinEl.getAttribute('data-pin')) });
        return;
      }
    }

    const swEl = target.closest && target.closest('.d2-sw');
    if (swEl) {
      const comp = swEl.getAttribute('data-comp');
      /* En el montaje del laboratorio la pieza se identifica por su id y
         la aplicación decide qué hacer con ella (interruptor, pulsador,
         reloj). `data-var` sólo se usa en el montaje traducido. */
      if (comp && opts.onPart) { opts.onPart(comp); return; }
      if (opts.onToggle) opts.onToggle(swEl.getAttribute('data-var'));
      return;
    }

    /* Cable: seleccionarlo (y borrarlo con Supr). */
    const wireEl = target.closest && target.closest('[data-wire]');
    if (wireEl && opts.onWire) {
      opts.onWire(wireEl.getAttribute('data-wire'));
      return;
    }

    const chipEl = target.closest && target.closest('.d2-chip');
    if (chipEl) {
      const chip = board.chips.find(c => c.id === chipEl.getAttribute('data-chip'));
      if (!chip) return;
      if (opts.onSelectChip) opts.onSelectChip(chip.id);
      drag = { id: chip.id, col0: chip.col, x0: p.x, moved: false };
      svg.setPointerCapture && svg.setPointerCapture(ev.pointerId);
      return;
    }

    if (cableMode) {
      const hole = holeAt(p.x, p.y);
      if (hole && opts.onHole) opts.onHole(hole);
      return;
    }

    /* Nada pinchado: se arrastra la placa, como en el paso 2 del
       traductor (allí es el botón central; aquí basta el fondo). */
    pan = { cx: ev.clientX, cy: ev.clientY, x0: vb.x, y0: vb.y };
    svg.style.cursor = 'grabbing';
  }

  function onMove(ev) {
    if (zone) {
      const s = toSvg(ev);
      zone.x1 = s.x;
      zone.y1 = s.y;
      zone.el.setAttribute('x', Math.min(zone.x0, s.x));
      zone.el.setAttribute('y', Math.min(zone.y0, s.y));
      zone.el.setAttribute('width', Math.abs(s.x - zone.x0));
      zone.el.setAttribute('height', Math.abs(s.y - zone.y0));
      return;
    }
    if (pan && geom) {
      const cw = svg.clientWidth || 1100;
      const k = vb.w / cw;
      vb.x = pan.x0 - (ev.clientX - pan.cx) * k;
      vb.y = pan.y0 - (ev.clientY - pan.cy) * k;
      clampView();
      applyView();
      return;
    }
    if (!drag || !geom) {
      /* Ayuda al montaje: aro en el agujero de debajo del puntero y, si
         hay un cable a medias, goma desde el primer extremo. El
         `pointermove` va por `window` (para no perder un arrastre), así
         que hay que comprobar que el puntero está sobre el lienzo. */
      if (drag || pan) return;
      const r = svg.getBoundingClientRect();
      const inside = ev.clientX >= r.left && ev.clientX <= r.right &&
        ev.clientY >= r.top && ev.clientY <= r.bottom;
      if (!inside || !lastBoard) {
        if (hover) { hover = null; paintHover(); }
        setWireHover(null);
        return;
      }
      /* Cable bajo el puntero: se enciende su red antes que nada. La
         zona sensible del cable va por encima, así que `closest` acierta
         tanto en el cable visible como en su zona ancha. */
      const wEl = ev.target && ev.target.closest ? ev.target.closest('[data-net]') : null;
      setWireHover(wEl ? wEl.getAttribute('data-net') : null);
      const b = toBoard(ev);
      const h = holeAt(b.x, b.y);
      const q = holePoint(h);
      const next = q ? { x: q.x, y: q.y, kind: h.rail ? 'rail' : 'hole', col: h.col, row: h.row, band: h.band } : null;
      const same = (!next && !hover) || (next && hover &&
        next.col === hover.col && next.row === hover.row &&
        next.band === hover.band && next.kind === hover.kind);
      if (!same) { hover = next; paintHover(); }
      return;
    }
    const p = toBoard(ev);
    const dx = p.x - drag.x0;
    if (Math.abs(dx) < 3 && !drag.moved) return;
    drag.moved = true;
    const cols = geom.cols;
    /* Un DIP-16 ocupa 8 columnas, no 7: el tope depende del integrado. */
    const moved = lastBoard ? lastBoard.chips.find(c => c.id === drag.id) : null;
    const def = moved ? (moved.def || chipDef(moved.chip)) : null;
    const half = def ? Math.ceil(def.pins / 2) : 7;
    const col = Math.max(1, Math.min(Math.max(1, cols - half), drag.col0 + Math.round(dx / P)));
    if (col !== drag.last) {
      drag.last = col;
      if (opts.onChipMove) opts.onChipMove(drag.id, col);
    }
  }

  function onUp() {
    if (zone) {
      const z = zone;
      zone = null;
      if (z.el && z.el.parentNode) z.el.parentNode.removeChild(z.el);
      const w = Math.abs(z.x1 - z.x0);
      const h = Math.abs(z.y1 - z.y0);
      /* Un clic sin arrastre no es un zoom: se queda como estaba. */
      const aplicado = w > 12 && h > 12;
      if (aplicado) applyZone({ x: Math.min(z.x0, z.x1), y: Math.min(z.y0, z.y1), w, h });
      setZoneMode(false);
      if (opts.onZoneDone) opts.onZoneDone(aplicado);
      return;
    }
    drag = null;
    if (pan) { pan = null; svg.style.cursor = cableMode ? 'crosshair' : ''; }
  }

  /* Rueda: acercar y alejar alrededor del puntero, igual que el traductor. */
  function onWheel(ev) {
    if (!vb || !geom) return;
    ev.preventDefault();
    const pt = toBoard(ev);
    const f = ev.deltaY > 0 ? 1.15 : 1 / 1.15;
    const nw = Math.min(lastW || vb.w, Math.max(160, vb.w * f));
    const k = nw / vb.w;
    vb.x = pt.x - (pt.x - vb.x) * k;
    vb.y = pt.y - (pt.y - vb.y) * k;
    vb.w = nw;
    vb.h = vb.h * k;
    clampView();
    applyView();
  }

  svg.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  svg.addEventListener('wheel', onWheel, { passive: false });
  /* Escape cancela el recuadro, como en el esquemático. */
  window.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !zoneMode) return;
    setZoneMode(false);
    if (opts.onZoneDone) opts.onZoneDone(false);
  });
  window.addEventListener('resize', () => { if (vb && lastBoard) { clampView(); applyView(); } });

  return {
    render,
    resetView() { if (lastBoard) { vb = null; render(lastBoard, lastValues, lastOptions); } },
    /* El modo cable lo decide la aplicación (botón «Cable»); la vista
       sólo necesita saberlo para mandar los clics de agujero. */
    setCableMode(on) {
      cableMode = !!on;
      if (!cableMode) cableFrom = null;
      svg.style.cursor = cableMode ? 'crosshair' : '';
      paintHover();
    },
    setCableFrom(hole) {
      cableFrom = hole;
      if (lastBoard) render(lastBoard, lastValues, lastOptions);
      else paintHover();
    },
    clearCable() { cableFrom = null; paintHover(); },
    /* Lo que se está señalando ahora mismo. Lo usan las sondas: el aro y
       la goma son SVG normal, pero saber CUÁL es el agujero bajo el
       puntero no se puede deducir del dibujo. */
    hoverInfo() {
      if (!hover && !wireHoverNet) return null;
      return {
        kind: hover ? hover.kind : null,
        col: hover ? hover.col : null,
        row: hover ? hover.row : null,
        band: hover ? hover.band : null,
        rubber: !!(hoverLayer && hoverLayer.querySelector('.d2-rubber')),
        net: wireHoverNet
      };
    },
    /* Zoom por zona: la aplicación enciende el modo y la vista avisa con
       `onZoneDone` cuando el recuadro se cierra (también con Escape), para
       que el botón no se quede encendido. */
    setZoneMode,
    isZoneMode() { return zoneMode; }
  };
}

function pointXY(p, ox, oy) {
  if (p.kind === 'pin') {
    const h = pinHole(p.chip, p.pin);
    const q = holeXY(h.col, h.row, h.band || 0);
    return { x: q.x + ox, y: q.y + oy };
  }
  if (p.kind === 'part') {
    if (p.part === 'led') return { x: p.item.x - 14, y: p.item.y };
    if (p.part === 'display') return displayPinXY(p.item, p.pin || 1);
    return { x: STRIP_L - 6, y: p.item.y };
  }
  if (p.kind === 'switch') return { x: STRIP_L - 6, y: p.sw.y };
  if (p.kind === 'led') return { x: p.led.x - 14, y: p.led.y };
  return null;
}
