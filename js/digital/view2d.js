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
  DISPLAY, displayXY, SEG_LINES, stripBottom, UNO, unoPinXY,
  mcuPiece, mcuXY, mcuBottom
} from './board.js';
import { chipPinout } from './gates.js';
import { chipDef, PIECES_TOP } from './lab/engine.js';
import { chipBox } from '../parts/packages.js';
import { CHIP_BODY, CHIP_EDGE, CHIP_INK } from '../parts/appearance.js';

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
  chip: CHIP_BODY,
  chipEdge: CHIP_EDGE,
  chipText: CHIP_INK,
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
  return jumperWithD(jumperD(a, b, k, dir), color, width, opacity, attrs);
}

/* El mismo trazo, pero con el `d` ya hecho. Lo necesita el cable de
   varios tramos, que no sale de `jumperD` sino de sus pliegues. */
function jumperWithD(d, color, width = 2.6, opacity = 1, attrs = '') {
  return `<path${attrs} class="d2-wire" d="${d}" ` +
    `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"/>`;
}

/* Cable con pliegues. Pasa por los puntos de paso que ha puesto el
   usuario y se arquea sobre la placa
   —los dos extremos en el agujero, el centro levantado—, igual que el
   tubo del 3D, para que las dos vistas enseñen el MISMO recorrido.

   El trazo se suaviza con Catmull-Rom pasado a cúbicas: con segmentos
   rectos el cable parecía una varilla doblada a martillazos. */
function wireD(points) {
  if (!points || points.length < 2) return '';
  const n = points.length;
  let len = 0;
  for (let i = 1; i < n; i++) {
    len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  const arch = Math.min(74, 16 + len * 0.09);
  const pts = points.map((p, i) => {
    const t = n === 1 ? 0 : i / (n - 1);
    return { x: p.x, y: p.y - arch * Math.sin(Math.PI * t) };
  });
  const f = v => v.toFixed(1);
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${f(c1x)} ${f(c1y)}, ${f(c2x)} ${f(c2y)}, ${f(p2.x)} ${f(p2.y)}`;
  }
  return d;
}

/* Escapado mínimo para un atributo. Los nombres de red salen del
   laboratorio (`n3`, `VCC`…), pero un nombre raro no puede romper el SVG. */
function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ---------- integrado ---------- */
/* La caja del integrado, en unidades de dibujo, a partir de las cotas del
   encapsulado. Vive aquí y no dentro de `drawChip` para que se pueda medir
   sin pintar: `tests/model-2d.test.js` la compara con la ficha mecánica de
   cada pieza. Un encapsulado desconocido cae en la caja de un DIP de 0,3
   con su número de patas, que es lo que había antes de tener la tabla. */
export function chipBody2d(def) {
  const caja = chipBox(def, P);
  return { w: caja.w, h: caja.d, pkg: caja.pkg };
}

/* La marca de orientación del integrado: la muesca y el punto del pin 1.
   Se calcula aquí y no dentro de `drawChip` para poder medirla sin pintar
   (`tests/model-2d.test.js`), y para que el 2D y el 3D digan lo mismo.
   `flip` es el integrado girado 180°: entonces el pin 1 pasa al otro
   extremo y a la otra fila, y la marca lo acompaña. */
export function chipMark2d(caja, flip) {
  const { x, y, w, h } = caja;
  const medio = y + h / 2;
  const r = Math.min(7, h * 0.19);
  /* La muesca es un recorte en el canto del pin 1, no un bulto pegado por
     fuera: el arco entra hacia dentro del cuerpo. Antes se dibujaba con el
     sentido contrario y salía 5 unidades por fuera del plástico, que es un
     saliente y no una muesca. */
  const nx = flip ? x + w : x;
  const sentido = flip ? 0 : 1;      /* hacia dentro, en los dos extremos */
  const d = `M${nx} ${medio - r} a${r} ${r} 0 0 ${sentido} 0 ${r * 2}`;
  /* Lo que ocupa la muesca, **deducido del sentido del arco** y no puesto a
     mano: con `sentido` 1 el arco entra hacia la derecha y con 0 hacia la
     izquierda. Así, si alguien cambia el sentido, esto lo delata en vez de
     seguir diciendo que está dentro. */
  const dentro = sentido === 1 ? { x0: nx, x1: nx + r } : { x0: nx - r, x1: nx };
  /* El punto, en la esquina del pin 1: es la otra mitad de la marca que
     dice la ficha (`muesca-y-punto`), y en el 3D ya estaba. */
  const punto = {
    x: flip ? x + w - 6 : x + 6,
    y: flip ? y + h - 6 : y + 6,
    r: 2.2
  };
  return { d, dentro, punto, medio, r };
}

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

  /* El cuerpo es el del encapsulado, no el hueco entre filas: 19,3 × 6,35
     en un DIP-14. Va centrado en la tira de patas y las patas salen de sus
     lados largos hasta el agujero. Antes el cuerpo se estiraba de la fila e
     a la f —9,35 mm de ancho, 3 de más— y se quedaba corto de largo (16,97
     contra 19,3): lo mide `tests/model-2d.test.js` contra la ficha. */
  const caja = chipBody2d(def);
  const w = caja.w;
  const h = caja.h;
  const x = (e.x + e2.x) / 2 - w / 2;
  const y = (e.y + f.y) / 2 - h / 2;

  /* Patas: del lado largo del cuerpo al agujero. En un DIP de verdad las
     patas van dobladas hacia fuera, así que desde arriba se ven como un
     rabo corto que sale del cuerpo y llega al agujero. */
  const medioY = (e.y + f.y) / 2;
  let legs = '';
  for (let pin = 1; pin <= def.pins; pin++) {
    const hpos = pinHole(chip, pin);
    const p = holeXY(hpos.col, hpos.row, hpos.band || 0);
    const by = p.y < medioY ? y : y + h;
    legs += `<line class="d2-leg" x1="${p.x}" y1="${by}" x2="${p.x}" y2="${p.y}"/>`;
  }

  /* Nivel de cada pata: el punto que dice si está a 1. Un punto rojo es
     un conflicto (dos salidas en la misma red, «E») y uno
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
     montaje. Va por encima de la pata y es transparente. */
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

  /* Muesca del lado del pin 1 y punto en su esquina: la marca de
     orientación, que gira con el integrado. */
  const marca = chipMark2d({ x, y, w, h }, flip);
  const notch = `<path class="d2-notch" d="${marca.d}"/>`;
  const dot = `<circle class="d2-dot" cx="${marca.punto.x}" cy="${marca.punto.y}" r="${marca.punto.r}"/>`;

  const label = `<text class="d2-chipname" x="${x + w / 2}" y="${y + h / 2 - 4}" text-anchor="middle">${def.name}</text>`;
  const ref = `<text class="d2-chipref" x="${x + w / 2}" y="${y + h / 2 + 11}" text-anchor="middle">${chip.id}</text>`;

  return `<g class="d2-chip${selected ? ' sel' : ''}${chip.extra ? ' extra' : ''}" data-chip="${chip.id}">
    <rect class="d2-body" x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${COL.chip}" stroke="${COL.chipEdge}"/>
    ${notch}
    ${dot}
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

/* ---------- servo SG90 (plan 06 · N-08) ----------
   Un cuerpo azul con su cuerno. El cuerno apunta a la izquierda en 0°, arriba
   en 90° y a la derecha en 180°, que es como se monta el SG90 de fábrica. Las
   tres patas salen por la izquierda: GND, V+ y señal. */
const SERVO_SLOT = 62;

function drawServo(sv) {
  const w = 44, h = 34;
  const x = sv.x, y = sv.y;
  const cx = x, cy = y + h / 2;
  const a = (sv.angle * Math.PI) / 180;
  const hx = cx - Math.cos(a) * 19;
  const hy = cy - Math.sin(a) * 19;
  const pads = [['1', 'G'], ['2', '+'], ['3', 'S']];
  let out = `<g class="d2-servo" data-comp="${sv.comp}" data-angle="${sv.angle}">`;
  out += `<rect class="d2-sv-body" x="${(x - w / 2).toFixed(1)}" y="${y.toFixed(1)}" ` +
    `width="${w}" height="${h}" rx="4"/>`;
  /* La pestaña del eje, a los dos lados: es lo que lo hace parecer un servo. */
  out += `<rect class="d2-sv-tab" x="${(x - w / 2 - 5).toFixed(1)}" y="${(cy - 5).toFixed(1)}" width="5" height="10"/>`;
  out += `<rect class="d2-sv-tab" x="${(x + w / 2).toFixed(1)}" y="${(cy - 5).toFixed(1)}" width="5" height="10"/>`;
  out += `<line class="d2-sv-horn" x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" ` +
    `x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}"/>`;
  out += `<circle class="d2-sv-hub" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5"/>`;
  out += `<text class="d2-sv-name" x="${cx.toFixed(1)}" y="${(y + h + 13).toFixed(1)}" ` +
    `text-anchor="middle">${escapeXml(sv.name)}</text>`;
  for (let k = 0; k < 3; k++) {
    const py = y + 7 + k * 10;
    out += `<circle class="d2-pin d2-partpin" data-chip="${sv.comp}" data-pin="${k + 1}" ` +
      `cx="${(x - w / 2 - 11).toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="transparent"/>`;
    out += `<text class="d2-sv-pin" x="${(x - w / 2 - 11).toFixed(1)}" y="${(py + 2.5).toFixed(1)}" ` +
      `text-anchor="middle">${pads[k][0]}</text>`;
    out += `<text class="d2-sv-pinlbl" x="${(x - w / 2 + 3).toFixed(1)}" y="${(py + 2.5).toFixed(1)}" ` +
      `text-anchor="start">${pads[k][1]}</text>`;
  }
  return out + '</g>';
}

/* ---------- sensor de ultrasonidos HC-SR04 (plan 06 · N-08) ----------
   Dos transductores redondos y la distancia que mide, escrita debajo. Las
   cuatro patas salen por la izquierda: VCC, TRIG, ECHO y GND. */
function drawSonar(sn) {
  const w = 48, h = 26;
  const x = sn.x, y = sn.y;
  const pads = [['1', 'V'], ['2', 'T'], ['3', 'E'], ['4', 'G']];
  let out = `<g class="d2-sonar" data-comp="${sn.comp}" data-cm="${sn.cm}">`;
  out += `<rect class="d2-sn-body" x="${(x - w / 2).toFixed(1)}" y="${y.toFixed(1)}" ` +
    `width="${w}" height="${h}" rx="3"/>`;
  for (const dx of [-11, 11]) {
    out += `<circle class="d2-sn-eye" cx="${(x + dx).toFixed(1)}" cy="${(y + h / 2).toFixed(1)}" r="8"/>`;
    out += `<circle class="d2-sn-eyein" cx="${(x + dx).toFixed(1)}" cy="${(y + h / 2).toFixed(1)}" r="4"/>`;
  }
  out += `<text class="d2-sn-name" x="${x.toFixed(1)}" y="${(y + h + 12).toFixed(1)}" ` +
    `text-anchor="middle">${escapeXml(sn.name)} · ${sn.cm} cm</text>`;
  for (let k = 0; k < 4; k++) {
    const py = y + 4 + k * 6;
    out += `<circle class="d2-pin d2-partpin" data-chip="${sn.comp}" data-pin="${k + 1}" ` +
      `cx="${(x - w / 2 - 11).toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="transparent"/>`;
    out += `<text class="d2-sn-pin" x="${(x - w / 2 - 11).toFixed(1)}" y="${(py + 2).toFixed(1)}" ` +
      `text-anchor="middle">${pads[k][0]}</text>`;
    out += `<text class="d2-sn-pinlbl" x="${(x - w / 2 + 2).toFixed(1)}" y="${(py + 2).toFixed(1)}" ` +
      `text-anchor="start">${pads[k][1]}</text>`;
  }
  return out + '</g>';
}

/* ---------- potenciómetro, LDR y DHT11 (plan 06 · N-08) ----------
   Los tres son módulos de tres patas —VCC, señal y GND— y los tres se mueven
   con un deslizador. El potenciómetro enseña su cursor sobre una ranura; la
   LDR, su cara, más clara cuanto más luz le llega; el DHT11, su rejilla y las
   dos medidas. Las tres patas salen por la izquierda, como en el HC-SR04. */
function drawAnalog(a) {
  const w = 44, h = 26;
  const x = a.x, y = a.y;
  const pot = a.kind === 'pot';
  const dht = a.kind === 'dht';
  const pct = Math.max(0, Math.min(100, Number(a.pos) || 0));
  const pads = [['1', 'V'], ['2', dht ? 'D' : 'A'], ['3', 'G']];
  let out = `<g class="d2-analog ${pot ? 'd2-pot' : dht ? 'd2-dht' : 'd2-ldr'}" ` +
    `data-comp="${a.comp}" data-pct="${pct}" data-t="${dht ? a.temp : ''}" data-h="${dht ? a.hum : ''}">`;
  out += `<rect class="d2-an-body" x="${(x - w / 2).toFixed(1)}" y="${y.toFixed(1)}" ` +
    `width="${w}" height="${h}" rx="3"/>`;
  if (pot) {
    const x0 = x - w / 2 + 9, x1 = x + w / 2 - 9;
    const kx = x0 + ((x1 - x0) * pct) / 100;
    out += `<line class="d2-an-slot" x1="${x0.toFixed(1)}" y1="${(y + h / 2).toFixed(1)}" ` +
      `x2="${x1.toFixed(1)}" y2="${(y + h / 2).toFixed(1)}"/>`;
    out += `<circle class="d2-an-knob" cx="${kx.toFixed(1)}" cy="${(y + h / 2).toFixed(1)}" r="5"/>`;
  } else if (dht) {
    /* La rejilla por la que respira el sensor. */
    for (let k = 0; k < 4; k++) {
      out += `<line class="d2-an-grille" x1="${(x - 9).toFixed(1)}" y1="${(y + 6 + k * 5).toFixed(1)}" ` +
        `x2="${(x + 9).toFixed(1)}" y2="${(y + 6 + k * 5).toFixed(1)}"/>`;
    }
  } else {
    out += `<circle class="d2-an-eye" cx="${x.toFixed(1)}" cy="${(y + h / 2).toFixed(1)}" r="8" ` +
      `style="opacity:${(0.25 + (0.75 * pct) / 100).toFixed(2)}"/>`;
  }
  const rotulo = dht ? `${a.temp} °C · ${a.hum} %` : `${pct} %`;
  out += `<text class="d2-an-name" x="${x.toFixed(1)}" y="${(y + h + 12).toFixed(1)}" ` +
    `text-anchor="middle">${escapeXml(a.name)} · ${rotulo}</text>`;
  for (let k = 0; k < 3; k++) {
    const py = y + 4 + k * 9;
    out += `<circle class="d2-pin d2-partpin" data-chip="${a.comp}" data-pin="${k + 1}" ` +
      `cx="${(x - w / 2 - 11).toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="transparent"/>`;
    out += `<text class="d2-an-pin" x="${(x - w / 2 - 11).toFixed(1)}" y="${(py + 2).toFixed(1)}" ` +
      `text-anchor="middle">${pads[k][0]}</text>`;
    out += `<text class="d2-an-pinlbl" x="${(x - w / 2 + 2).toFixed(1)}" y="${(py + 2).toFixed(1)}" ` +
      `text-anchor="start">${pads[k][1]}</text>`;
  }
  return out + '</g>';
}


/* ---------- LCD 16×2 por I²C (plan 06 · N-08) ----------
   La placa con su pantalla y las dos líneas que el sketch ha escrito. La
   ventana enseña `cols` caracteres: lo que se escriba más allá sigue en la
   memoria del controlador y no se ve, igual que en la placa. */
function lcdWidth(lc) {
  return Math.max(60, lc.cols * 5.8 + 12);
}

function drawLcd(lc) {
  const w = lcdWidth(lc);
  const h = Math.max(28, lc.rows * 9 + 10);
  const x = lc.x - w / 2, y = lc.y;
  const on = lc.on !== false;
  const pads = [['1', 'V'], ['2', 'G'], ['3', 'D'], ['4', 'C']];
  const linea = i => (lc.lines && lc.lines[i]) || '';
  let out = `<g class="d2-lcd${lc.backlight === false ? ' no-light' : ''}" data-comp="${lc.comp}" ` +
    `data-line0="${escapeXml(linea(0))}" data-line1="${escapeXml(linea(1))}">`;
  out += `<rect class="d2-lc-body" x="${x.toFixed(1)}" y="${y.toFixed(1)}" ` +
    `width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/>`;
  out += `<rect class="d2-lc-screen" x="${(x + 6).toFixed(1)}" y="${(y + 5).toFixed(1)}" ` +
    `width="${(w - 12).toFixed(1)}" height="${(h - 10).toFixed(1)}" rx="2"/>`;
  if (on) {
    for (let r = 0; r < lc.rows; r++) {
      const txt = linea(r).slice(0, lc.cols);
      if (!txt) continue;
      /* Los espacios, en non-breaking: si no, el SVG los colapsa y la línea
         se pega a la izquierda aunque el cursor esté a la derecha. */
      out += `<text class="d2-lc-txt" x="${(x + 9).toFixed(1)}" ` +
        `y="${(y + 5 + (r + 1) * 8 - 2).toFixed(1)}" xml:space="preserve">` +
        `${escapeXml(txt.replace(/ /g, '\u00a0'))}</text>`;
    }
    /* El cursor, si el sketch lo ha encendido y cae dentro de la ventana. */
    if (lc.cursor && (lc.cy || 0) < lc.rows && (lc.cx || 0) < lc.cols) {
      const cx0 = x + 9 + (lc.cx || 0) * 5.4;
      const cy0 = y + 5 + (lc.cy || 0) * 8 + 6;
      out += `<rect class="d2-lc-cursor" x="${cx0.toFixed(1)}" y="${cy0.toFixed(1)}" ` +
        `width="4.6" height="1.6"/>`;
    }
  }
  const step = (h - 8) / 3;
  for (let k = 0; k < 4; k++) {
    const py = y + 4 + k * step;
    out += `<circle class="d2-pin d2-partpin" data-chip="${lc.comp}" data-pin="${k + 1}" ` +
      `cx="${(x - 11).toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="transparent"/>`;
    out += `<text class="d2-lc-pin" x="${(x - 11).toFixed(1)}" y="${(py + 2).toFixed(1)}" ` +
      `text-anchor="middle">${pads[k][0]}</text>`;
    out += `<text class="d2-lc-pinlbl" x="${(x + 2).toFixed(1)}" y="${(py + 2).toFixed(1)}" ` +
      `text-anchor="start">${pads[k][1]}</text>`;
  }
  out += `<text class="d2-an-name" x="${lc.x.toFixed(1)}" y="${(y + h + 12).toFixed(1)}" ` +
    `text-anchor="middle">${escapeXml(lc.name)}</text>`;
  return out + '</g>';
}

/* ---------- tira WS2812 (plan 06 · N-08, PLAN 2.1) ----------
   Una fila de cuadrados con su color. El cuadrado se encoge si la tira es
   larga: 8 píxeles caben a 12 y 60 a 5, así que nunca se come el lienzo. */
function stripSize(st) {
  return Math.max(5, Math.min(12, Math.floor(96 / Math.max(1, st.n))));
}
function stripWidth(st) {
  const s = stripSize(st);
  const gap = Math.max(1, Math.round(s * 0.18));
  return st.n * (s + gap) - gap;
}

function drawStrip(st) {
  const s = stripSize(st);
  const gap = Math.max(1, Math.round(s * 0.18));
  const w = stripWidth(st);
  const x0 = st.x - w / 2;
  const y = st.y;
  const px = i => (st.pixels && st.pixels[i]) || [0, 0, 0];
  let out = `<g class="d2-strip" data-comp="${st.comp}" data-n="${st.n}" ` +
    `data-px="${st.pixels.map(p => p.join(',')).join(';')}">`;
  /* La tira por detrás: se ve el hueco entre píxeles. */
  out += `<rect class="d2-st-body" x="${(x0 - 3).toFixed(1)}" y="${(y - 3).toFixed(1)}" ` +
    `width="${(w + 6).toFixed(1)}" height="${(s + 6).toFixed(1)}" rx="3"/>`;
  for (let i = 0; i < st.n; i++) {
    const [r, g, b] = px(i);
    const on = r + g + b > 0;
    const x = x0 + i * (s + gap);
    out += `<rect class="d2-st-px${on ? ' on' : ''}" data-i="${i}" x="${x.toFixed(1)}" ` +
      `y="${y.toFixed(1)}" width="${s}" height="${s}" rx="2" ` +
      `style="fill:rgb(${r},${g},${b})"/>`;
  }
  /* Las patas, cada 6 unidades: con menos, los círculos se pisan y el clic
     cae en la de al lado (pasó en la primera versión de esta pieza). */
  const pads = [['1', 'V'], ['2', 'D'], ['3', 'G']];
  for (let k = 0; k < 3; k++) {
    const py = y + k * 6;
    out += `<circle class="d2-pin d2-partpin" data-chip="${st.comp}" data-pin="${k + 1}" ` +
      `cx="${(x0 - 11).toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="transparent"/>`;
    out += `<text class="d2-lc-pin" x="${(x0 - 11).toFixed(1)}" y="${(py + 2).toFixed(1)}" ` +
      `text-anchor="middle">${pads[k][0]}</text>`;
    /* La letra, a la izquierda del número: dentro de la tira se comería el
       primer píxel (y el color es justo lo que hay que ver). */
    out += `<text class="d2-lc-pinlbl" x="${(x0 - 19).toFixed(1)}" y="${(py + 2).toFixed(1)}" ` +
      `text-anchor="end">${pads[k][1]}</text>`;
  }
  out += `<text class="d2-an-name" x="${st.x.toFixed(1)}" y="${(y + s + 12).toFixed(1)}" ` +
    `text-anchor="middle">${escapeXml(st.name)} · ${st.n}</text>`;
  return out + '</g>';
}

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

/* ---------- Arduino Uno ----------
   La placa del micro con sus piezas a escala (cabeceras, USB, jack, el
   ATmega328P, el botón de reset y los cuatro LED). Las patas son círculos
   `.d2-pin` como las de cualquier pieza: se cablean igual. `item.dx/dy`
   es la esquina ya con el margen de la vista. */
function drawUno(item, hlNet, netOfPin) {
  const x0 = item.dx, y0 = item.dy;
  const r = (o, cls, extra = '') => `<rect class="${cls}" x="${(x0 + o.x).toFixed(1)}" y="${(y0 + o.y).toFixed(1)}" ` +
    `width="${o.w.toFixed(1)}" height="${o.h.toFixed(1)}" ${extra}/>`;
  let s = `<path class="d2-uno-pcb" d="${unoOutline(x0, y0)}"/>`;
  /* taladros de montaje */
  for (const [hx, hy] of [[14, 2000], [550, 100], [2600, 300], [2600, 1400]]) {
    s += `<circle class="d2-uno-hole" cx="${(x0 + hx * 0.15).toFixed(1)}" cy="${(y0 + hy * 0.15).toFixed(1)}" r="4.8"/>`;
  }
  s += r(UNO.usb, 'd2-uno-usb', 'rx="2"');
  s += r(UNO.jack, 'd2-uno-jack', 'rx="3"');
  s += r(UNO.mcu, 'd2-uno-mcu', 'rx="2.5"');
  s += `<circle class="d2-uno-notch" cx="${(x0 + UNO.mcu.x + 6).toFixed(1)}" cy="${(y0 + UNO.mcu.y + UNO.mcu.h / 2).toFixed(1)}" r="4"/>`;
  s += `<text class="d2-uno-chip" x="${(x0 + UNO.mcu.x + UNO.mcu.w / 2).toFixed(1)}" y="${(y0 + UNO.mcu.y + UNO.mcu.h / 2 + 3).toFixed(1)}" text-anchor="middle">ATMEGA328P</text>`;
  /* botón de reset */
  s += `<rect class="d2-uno-rst" x="${(x0 + 30).toFixed(1)}" y="${(y0 + 90).toFixed(1)}" width="20" height="20" rx="3"/>` +
    `<circle class="d2-uno-rstcap" cx="${(x0 + 40).toFixed(1)}" cy="${(y0 + 100).toFixed(1)}" r="6"/>`;
  /* rótulos de la placa */
  s += `<text class="d2-uno-logo" x="${(x0 + 255).toFixed(1)}" y="${(y0 + 132).toFixed(1)}" text-anchor="middle">UNO</text>`;
  s += `<text class="d2-uno-name" x="${(x0 + 255).toFixed(1)}" y="${(y0 + 150).toFixed(1)}" text-anchor="middle">${escapeXml(item.name)}</text>`;
  /* LED de la placa */
  const led = (k, on, cls, label) => {
    const o = UNO.leds[k];
    return `<rect class="d2-uno-led ${cls}${on ? ' on' : ''}" x="${(x0 + o.x - 5).toFixed(1)}" y="${(y0 + o.y - 3).toFixed(1)}" width="10" height="6" rx="1"/>` +
      `<text class="d2-uno-ledlbl" x="${(x0 + o.x - 9).toFixed(1)}" y="${(y0 + o.y + 3).toFixed(1)}" text-anchor="end">${label}</text>`;
  };
  s += led('L', item.ledL, 'amber', 'L') + led('TX', item.ledTx, 'amber', 'TX') + led('RX', false, 'amber', 'RX') + led('ON', item.ledOn, 'green', 'ON');
  /* cabeceras: un bloque negro por tira y un zócalo por pata */
  const strips = [[840, 1740, 100], [1900, 2600, 100], [1040, 1740, 2000], [1900, 2400, 2000]];
  for (const [a, b, y] of strips) {
    s += `<rect class="d2-uno-hdr" x="${(x0 + a * 0.15 - 7).toFixed(1)}" y="${(y0 + y * 0.15 - 7).toFixed(1)}" ` +
      `width="${((b - a) * 0.15 + 14).toFixed(1)}" height="14" rx="1.5"/>`;
  }
  let pins = '';
  for (const p of UNO.pins) {
    const px = x0 + p.x, py = y0 + p.y;
    const lvl = !p.deco && item.level && item.level[p.pin];
    const hl = !p.deco && hlNet && netOfPin && netOfPin(p.pin) === hlNet;
    s += `<rect class="d2-uno-sock${lvl ? ' on' : ''}" x="${(px - 3).toFixed(1)}" y="${(py - 3).toFixed(1)}" width="6" height="6" rx="1"/>`;
    const ly = p.top ? py + 16 : py - 11;
    s += `<text class="d2-uno-pin${p.deco ? ' deco' : ''}" x="${px.toFixed(1)}" y="${ly.toFixed(1)}" ` +
      `text-anchor="end" transform="rotate(-90 ${px.toFixed(1)} ${ly.toFixed(1)})">${p.name.replace(/^D/, '')}</text>`;
    if (p.deco) continue;
    if (hl) pins += `<circle class="d2-nethl" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="8"/>`;
    pins += `<circle class="d2-pin d2-partpin" data-chip="${item.comp}" data-pin="${p.pin}" ` +
      `cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="transparent"><title>${p.name}</title></circle>`;
  }
  s += `<text class="d2-uno-hdrlbl" x="${(x0 + 1990 * 0.15).toFixed(1)}" y="${(y0 + 52).toFixed(1)}">DIGITAL (PWM~)</text>` +
    `<text class="d2-uno-hdrlbl" x="${(x0 + 2000 * 0.15).toFixed(1)}" y="${(y0 + 268).toFixed(1)}">ANALOG IN</text>` +
    `<text class="d2-uno-hdrlbl" x="${(x0 + 1140 * 0.15).toFixed(1)}" y="${(y0 + 268).toFixed(1)}">POWER</text>`;
  return `<g class="d2-uno${item.state === 'running' ? ' run' : ''}" data-comp="${item.comp}">${s}${pins}</g>`;
}

/* La placa que toca: el Uno tiene su dibujo de siempre, y el ESP32 y la
   Pico uno genérico que se lee de `board.js` (patas, piezas y rótulos).
   Así el Uno no cambia ni un píxel y las otras dos no duplican código. */
function drawMcu(item, hlNet, netOfPin) {
  const pc = mcuPiece(item.board);
  if (!pc.outline || pc.outline === 'uno') return drawUno(item, hlNet, netOfPin);
  return drawTall(pc, item, hlNet, netOfPin);
}

/* ---------- ESP32 y Pico ----------
   De pie y estrechas, con una columna de patas a cada lado. Todo sale de
   la pieza (`mcuPiece`): dónde va el módulo, el USB, los botones, qué
   pone en el chip y cómo se llama cada pata. Añadir una placa es añadir
   una entrada en `board.js`, no tocar esto. */
function drawTall(pc, item, hlNet, netOfPin) {
  const x0 = item.dx, y0 = item.dy;
  const f = v => v.toFixed(1);
  const box = (o, cls, extra = '') =>
    `<rect class="${cls}" x="${f(x0 + o.x)}" y="${f(y0 + o.y)}" width="${f(o.w)}" height="${f(o.h)}" ${extra}/>`;

  let s = `<rect class="d2-mcu-pcb ${pc.id}" x="${f(x0)}" y="${f(y0)}" ` +
    `width="${f(pc.w)}" height="${f(pc.h)}" rx="6"/>`;

  for (const o of pc.parts) {
    if (o.kind === 'module') {
      s += box(o, 'd2-mcu-shield', 'rx="3"');
      /* La antena del módulo: tres trazos en el borde de arriba. */
      const ay = y0 + o.y + 10;
      s += `<path class="d2-mcu-ant" d="M${f(x0 + o.x + 20)},${f(ay)} h${f(o.w - 40)} ` +
        `M${f(x0 + o.x + 20)},${f(ay + 10)} h${f(o.w - 40)} M${f(x0 + o.x + 20)},${f(ay + 20)} h${f(o.w - 40)}"/>`;
      /* Sobre el blindaje gris, el rótulo va oscuro: el color claro de los
         integrados se perdía en el metal. */
      s += `<text class="d2-mcu-shieldlbl" x="${f(x0 + o.x + o.w / 2)}" y="${f(y0 + o.y + o.h - 12)}" ` +
        `text-anchor="middle">${pc.mcuLabel}</text>`;
    } else if (o.kind === 'chip') {
      s += box(o, 'd2-uno-mcu', 'rx="2"');
      if (o.label) {
        s += `<text class="d2-uno-chip" x="${f(x0 + o.x + o.w / 2)}" y="${f(y0 + o.y + o.h / 2 + 3)}" ` +
          `text-anchor="middle">${o.label}</text>`;
      }
    } else if (o.kind === 'usb') {
      s += box(o, 'd2-uno-usb', 'rx="2"');
    } else if (o.kind === 'reg') {
      s += box(o, 'd2-uno-mcu', 'rx="1.5"');
    } else if (o.kind === 'button') {
      s += box(o, 'd2-mcu-btn', 'rx="3"');
      if (o.label) {
        s += `<text class="d2-mcu-btnlbl" x="${f(x0 + o.x + o.w / 2)}" y="${f(y0 + o.y + o.h + 11)}" ` +
          `text-anchor="middle">${o.label}</text>`;
      }
    }
  }

  /* Rótulos: el nombre de la placa y el del montaje. */
  s += `<text class="d2-mcu-logo" x="${f(x0 + pc.silk.title.x)}" y="${f(y0 + pc.silk.title.y)}" ` +
    `text-anchor="middle">${pc.title}</text>`;
  s += `<text class="d2-uno-name" x="${f(x0 + pc.silk.sub.x)}" y="${f(y0 + pc.silk.sub.y)}" ` +
    `text-anchor="middle">${escapeXml(item.name)}</text>`;

  /* LED de la placa: el de encendido y el del pin de `LED_BUILTIN`. */
  const led = (o, on, cls, label) => on === undefined ? '' :
    `<rect class="d2-uno-led ${cls}${on ? ' on' : ''}" x="${f(x0 + o.x - 5)}" y="${f(y0 + o.y - 3)}" ` +
    `width="10" height="6" rx="1"/>` +
    `<text class="d2-uno-ledlbl" x="${f(x0 + o.x - 9)}" y="${f(y0 + o.y + 3)}" text-anchor="end">${label}</text>`;
  s += led(pc.leds.ON, item.ledOn, 'green', 'ON');
  /* Sin LED de placa que enseñar (la Pico saca su LED por una pata que la
     pieza no dibuja) el hueco se queda vacío, que es la verdad. */
  if (item.ledPad) s += led(pc.leds.L, item.ledL, 'amber', 'L');

  /* Patas: zócalo, rótulo y el círculo que se cablea. */
  let pins = '';
  for (const p of pc.pins) {
    const px = x0 + p.x, py = y0 + p.y;
    const lvl = !p.deco && item.level && item.level[p.pin];
    const hl = !p.deco && hlNet && netOfPin && netOfPin(p.pin) === hlNet;
    s += `<rect class="d2-uno-sock${lvl ? ' on' : ''}" x="${f(px - 3)}" y="${f(py - 3)}" ` +
      `width="6" height="6" rx="1"/>`;
    const left = p.x < pc.w / 2;
    s += `<text class="d2-uno-pin" x="${f(left ? px + 8 : px - 8)}" y="${f(py + 2.5)}" ` +
      `text-anchor="${left ? 'start' : 'end'}">${p.label}</text>`;
    if (hl) pins += `<circle class="d2-nethl" cx="${f(px)}" cy="${f(py)}" r="8"/>`;
    pins += `<circle class="d2-pin d2-partpin" data-chip="${item.comp}" data-pin="${p.pin}" ` +
      `cx="${f(px)}" cy="${f(py)}" r="5" fill="transparent"><title>${escapeXml(p.name)}</title></circle>`;
  }

  return `<g class="d2-uno d2-mcu${item.state === 'running' ? ' run' : ''}" data-comp="${item.comp}">${s}${pins}</g>`;
}

/* Contorno del Uno: el rectángulo con la esquina recortada del lado de
   las analógicas, como el de verdad. */
function unoOutline(x0, y0) {
  const w = UNO.w, h = UNO.h, c = 14;
  return `M${x0 + 4},${y0} H${x0 + w - c} L${x0 + w},${y0 + c} V${y0 + h - 40} L${x0 + w - 16},${y0 + h - 22} ` +
    `V${y0 + h - 4} Q${x0 + w - 16},${y0 + h} ${x0 + w - 20},${y0 + h} H${x0 + 4} Q${x0},${y0 + h} ${x0},${y0 + h - 4} ` +
    `V${y0 + 4} Q${x0},${y0} ${x0 + 4},${y0} Z`;
}

function escapeXml(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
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
  /* Pliegues del cable que se está tendiendo, en coordenadas de placa.
     La goma arranca del último: si no, al poner el segundo pliegue el
     hilo elástico volvería al agujero de salida. */
  let cableVia = [];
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
     antes de soltarlo, y es la mitad del «se siente como una placa».

     La capa se repinta sola en cada `pointermove` —no se vuelve a llamar
     a `render()`—: repintar la placa entera por mover el ratón costaría
     más que dibujar los dos elementos que cambian. */
  let hover = null;        /* {x, y, kind, col, row, band} en unidades de placa */
  let hoverLayer = null;   /* <g> del último render */
  let wiresGroup = null;   /* <g class="d2-wires"> del último render */
  let wireHoverNet = null; /* red cuyo cable está bajo el puntero */

  /* Pasar el ratón por un cable enciende la red entera, que es lo que
     hace falta para seguir un cable entre dos patas de un integrado
     negro. Se hace poniendo y quitando una clase, sin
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
      const A = { x: a.x + OX, y: a.y + OY };
      const T = { x: hover.x + OX, y: hover.y + OY };
      /* Con pliegues la goma es el cable entero hasta el puntero: así se
         ve el recorrido que va a quedar, no sólo el último tramo. */
      const d = cableVia.length
        ? wireD([A, ...cableVia.map(v => ({ x: v.x + OX, y: v.y + OY })), T])
        : jumperD(A, T, 0, -1);
      out += `<path class="d2-rubber" d="${d}"/>`;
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
    const servos = board.servos || [];
    const sonars = board.sonars || [];
    const analogs = board.analogs || [];
    const lcds = board.lcds || [];
    const strips = board.strips || [];
    /* Los servos, los sensores y los módulos analógicos van en una columna
       propia a la derecha de los LED, y son más anchos que la tira: el
       lienzo tiene que darles sitio o el último queda cortado por el borde.
       El rótulo va centrado en la pieza y es más ancho que ella («DHT1 ·
       24 °C · 50 %»), así que el margen tiene que cubrirlo entero. El LCD es
       más ancho todavía: manda él cuando está. */
    const lcdW = lcds.length ? Math.max(...lcds.map(lcdWidth)) : 0;
    const stripW = strips.length ? Math.max(...strips.map(stripWidth)) : 0;
    const extraR = Math.max(
      (servos.length || sonars.length || analogs.length) ? 100 : 0,
      lcds.length ? 100 + lcdW / 2 + 14 : 0,
      strips.length ? 100 + stripW / 2 + 14 : 0);
    const W = STRIP_L + boardW + STRIP_R + extraR;
    /* El lienzo tiene que dar cabida a la tira entera: con ocho
       interruptores y ocho LED la columna pasa de la placa y antes se
       cortaba por abajo. La columna de piezas de fuera también crece: cada
       servo, sensor o módulo añade su alto, y el LCD el suyo. */
    const mcus = board.mcus || [];
    const colBottom = (servos.length || sonars.length || analogs.length || lcds.length || strips.length)
      ? PIECES_TOP + servos.length * SERVO_SLOT + (sonars.length + analogs.length) * 56 +
        lcds.length * 54 + strips.length * 44 + 40
      : 0;
    const H = Math.max(bs.h + 24,
      colBottom + 16,
      stripBottom((board.switches || []).length, bs.h) + 16,
      stripBottom((board.leds || []).length, bs.h) + 16,
      mcuBottom(mcus, bands) + 12);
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
    /* Los servos, en su propia columna a la derecha de los LED: son más
       anchos y no caben en la tira. */
    servos.forEach(sv => { sv.x = OX + boardW + 100; });
    sonars.forEach(sn => { sn.x = OX + boardW + 100; });
    analogs.forEach(an => { an.x = OX + boardW + 100; });
    lcds.forEach(lc => { lc.x = OX + boardW + 100; });
    strips.forEach(st => { st.x = OX + boardW + 100; });
    /* Los visualizadores van SOBRE la placa, en la mitad derecha, que es
       donde deja las piezas el resto del entorno: fuera del tablero quedaban al borde
       del lienzo y no se podía ni pinchar su pata. */
    displays.forEach((d, i) => {
      const o = displayXY(i);
      d.x = OX + o.x;
      d.y = OY + o.y;
    });
    /* El micro, debajo de la placa. Cada placa mide lo suyo —el ESP32 y la
       Pico son la mitad de anchos—, así que la fila se coloca sumando. */
    mcus.forEach((m, i) => {
      const o = mcuXY(mcus, i, bands);
      m.dx = OX + o.x;
      m.dy = OY + o.y;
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
    /* Los cables de un bus no se dibujan uno a uno: se dibuja el bus.
       Si se pintaran los dos, el resultado sería el de antes —ocho
       cables— con una línea gruesa encima. */
    const bused = new Set();
    for (const b of (board.buses || [])) for (const id of (b.wires || [])) bused.add(id);
    for (const w of board.wires) {
      if (w.id && bused.has(w.id)) continue;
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
      /* Cable doblado: los pliegues van en coordenadas de placa, así que
         aquí sólo hay que sumarles el margen del lienzo. */
      const via = w.via && w.via.length
        ? w.via.map(v => ({ x: v.x + OX, y: v.y + OY }))
        : null;
      const dPath = via ? wireD([a, ...via, b]) : jumperD(a, b, kk, -1);
      wires += jumperWithD(dPath, sel ? '#f4a261' : hl ? HL : color,
        sel ? 3.6 : hl ? 3.4 : on ? 2.8 : 2.2, sel || hl ? 1 : on ? 1 : 0.55, attrs);
      /* El cable es fino; el dedo no. Zona sensible invisible para poder
         seleccionarlo (y borrarlo) sin acertar al píxel. */
      if (w.id) {
        hitsW += `<path class="d2-wirehit" data-wire="${w.id}" ` +
          `data-net="${escAttr(w.net)}" d="${dPath}" ` +
          `fill="none" stroke="transparent" stroke-width="11" stroke-linecap="round"/>`;
      }
    }

    /* --- buses --- */
    /* Un bus se dibuja así: una línea gruesa del
       centro de un puerto al centro del otro y una derivación corta a
       cada pata, con el ancho en un rótulo. Los cables siguen ahí (y
       siguen siendo redes distintas): lo que cambia es que se ven como
       lo que son, un cable plano de N hilos. */
    let ribbons = '';
    const selectedBus = options.selectedBus || null;
    for (const b of (board.buses || [])) {
      const fs = (b.from || []).map(p => pointXY(p, OX, OY)).filter(Boolean);
      const ts = (b.to || []).map(p => pointXY(p, OX, OY)).filter(Boolean);
      if (fs.length < 2 || ts.length < 2) continue;
      const centro = list => ({
        x: list.reduce((s, p) => s + p.x, 0) / list.length,
        y: list.reduce((s, p) => s + p.y, 0) / list.length
      });
      const ma = centro(fs);
      const mb = centro(ts);
      const selB = b.id === selectedBus;
      const hlB = !!(highlight && (b.nets || []).some(n => n === highlight));
      const vivo = (b.nets || []).some(n => val(n) === 1);
      const color = selB ? '#f4a261' : hlB ? HL : (colors.get((b.nets || [])[0]) || '#9a8f84');
      const d = jumperD(ma, mb, 0, -1);
      const wdt = 4.2 + Math.min(8, b.bits) * 0.7;
      const fan = (from, to) => `<path class="d2-busfan" d="M${from.x.toFixed(1)} ${from.y.toFixed(1)} ` +
        `Q${to.x.toFixed(1)} ${((from.y + to.y) / 2).toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}" ` +
        `fill="none" stroke="${color}" stroke-width="1.5" opacity=".8"/>`;
      let fans = '';
      for (const p of fs) fans += fan(p, ma);
      for (const p of ts) fans += fan(mb, p);
      ribbons += `<g class="d2-bus${selB ? ' sel' : ''}" data-bus="${b.id}">${fans}` +
        `<path class="d2-bustrunk${vivo ? ' on' : ''}" d="${d}" fill="none" stroke="${color}" ` +
        `stroke-width="${wdt}" stroke-linecap="round" opacity="${selB || hlB ? 1 : 0.9}"/>` +
        `<text class="d2-buslabel" x="${((ma.x + mb.x) / 2).toFixed(1)}" ` +
        `y="${((ma.y + mb.y) / 2 - wdt * 0.5 - 4).toFixed(1)}" text-anchor="middle">×${b.bits}</text>` +
        `<path class="d2-bushit" d="${d}" fill="none" stroke="transparent" ` +
        `stroke-width="${wdt + 12}" stroke-linecap="round"/></g>`;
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
      <g class="d2-wires">${wires}${ribbons}${hitsW}</g>
      <g class="d2-chips" transform="translate(${OX} ${OY})">${chips}</g>
      <g class="d2-switches">${sws}</g>
      <g class="d2-leds">${leds}</g>
      <g class="d2-servos">${servos.map(drawServo).join('')}</g>
      <g class="d2-sonars">${sonars.map(drawSonar).join('')}</g>
      <g class="d2-analogs">${analogs.map(drawAnalog).join('')}</g>
      <g class="d2-lcds">${lcds.map(drawLcd).join('')}</g>
      <g class="d2-strips">${strips.map(drawStrip).join('')}</g>
      <g class="d2-displays">${displays.map(drawDisplay).join('')}</g>
      <g class="d2-unos">${mcus.map(m => drawMcu(m, options.highlightNet || null,
        pin => { const t = board.terms && board.terms.get(m.comp + ':' + pin); return t ? netOfTerm(board, t) : null; })).join('')}</g>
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
    markChanges(options.selectedChip || null);
  }

  /* ---------- animación de lo que cambia ----------
     El dibujo se rehace entero en cada paso de la simulación, así que una
     animación de CSS puesta sin más volvería a empezar en cada fotograma.
     Aquí se compara con la pasada anterior y solo se marca (`flip`) lo que
     de verdad cambió: la palanca que se movió, el LED que se encendió o
     apagó; y (`pop`) el integrado que se acaba de elegir. */
  let prevSw = new Map(), prevLed = new Map(), prevSel = null;
  function markChanges(selectedChip) {
    const nowSw = new Map(), nowLed = new Map();
    for (const g of svg.querySelectorAll('.d2-sw')) {
      const lev = g.querySelector('.d2-lever');
      if (!lev) continue;
      const key = g.getAttribute('data-comp') || g.getAttribute('data-var');
      const on = lev.classList.contains('on');
      nowSw.set(key, on);
      if (prevSw.has(key) && prevSw.get(key) !== on) lev.classList.add('flip');
    }
    for (const g of svg.querySelectorAll('.d2-led')) {
      const lamp = g.querySelector('.d2-lamp');
      if (!lamp) continue;
      const key = g.getAttribute('data-out');
      const on = lamp.classList.contains('on');
      nowLed.set(key, on);
      if (prevLed.has(key) && prevLed.get(key) !== on) lamp.classList.add('flip');
    }
    if (selectedChip && selectedChip !== prevSel) {
      const g = svg.querySelector(`.d2-chip[data-chip="${selectedChip}"]`);
      if (g) g.classList.add('pop');
    }
    prevSw = nowSw; prevLed = nowLed; prevSel = selectedChip;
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
       anclaje del montaje. Va antes que el interruptor para que el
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

    /* El sensor de ultrasonidos se pulsa para decir cuánto mide: es lo único
       que cambia de esa pieza, así que no hace falta un panel. */
    const snEl = target.closest && target.closest('.d2-sonar');
    if (snEl) {
      const comp = snEl.getAttribute('data-comp');
      if (comp && opts.onPart) { opts.onPart(comp); return; }
    }

    /* El potenciómetro y la LDR, lo mismo: pulsarlos saca su deslizador. */
    const anEl = target.closest && target.closest('.d2-analog');
    if (anEl) {
      const comp = anEl.getAttribute('data-comp');
      if (comp && opts.onPart) { opts.onPart(comp); return; }
    }

    /* Bus: se elige entero. Un bus no es un cable, así que no pasa por
       `onWire`: la aplicación decide si lo deshace o lo borra. */
    const busEl = target.closest && target.closest('[data-bus]');
    if (busEl && opts.onBus) {
      opts.onBus(busEl.getAttribute('data-bus'));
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

  /* Menú contextual: lo que se hace con el botón derecho. La
     vista sólo dice QUÉ se ha pulsado y dónde; qué se puede hacer con
     ello lo decide la aplicación, que es la que sabe si hay un bus o no. */
  svg.addEventListener('contextmenu', ev => {
    if (!opts.onContext) return;
    const target = ev.target;
    const bus = target.closest && target.closest('[data-bus]');
    const wire = target.closest && target.closest('[data-wire]');
    const part = target.closest && target.closest('[data-comp]');
    const chip = target.closest && target.closest('.d2-chip');
    let hit = null;
    if (bus) hit = { kind: 'bus', id: bus.getAttribute('data-bus') };
    else if (wire) hit = { kind: 'wire', id: wire.getAttribute('data-wire') };
    else if (part) hit = { kind: 'part', id: part.getAttribute('data-comp') };
    else if (chip) hit = { kind: 'chip', id: chip.getAttribute('data-chip') };
    if (!hit) return;
    ev.preventDefault();
    opts.onContext({ ...hit, clientX: ev.clientX, clientY: ev.clientY });
  });
  /* Doble clic en un agujero con el cable a medias: el cable TERMINA ahí
     (empalme). Un clic solo pone un pliegue; el doble clic, la punta. Sin
     esta salida, todo cable tendría que ir de pata a pata y no se podría
     dejar una punta en un hueco libre. */
  svg.addEventListener('dblclick', ev => {
    if (!cableMode || !opts.onHoleEnd) return;
    const p = toBoard(ev);
    const hole = holeAt(p.x, p.y);
    if (!hole) return;
    ev.preventDefault();
    opts.onHoleEnd(hole);
  });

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
      if (!cableMode) { cableFrom = null; cableVia = []; }
      svg.style.cursor = cableMode ? 'crosshair' : '';
      paintHover();
    },
    setCableFrom(hole) {
      cableFrom = hole;
      if (!cableFrom) cableVia = [];
      if (lastBoard) render(lastBoard, lastValues, lastOptions);
      else paintHover();
    },
    /* Pliegues ya puestos del cable que se tiende. La aplicación los
       manda en cuanto cambian; la goma arranca del último. */
    setCableVia(via) {
      cableVia = Array.isArray(via) ? via.slice() : [];
      paintHover();
    },
    clearCable() { cableFrom = null; cableVia = []; paintHover(); },
    /* Dónde caería una pieza soltada en este punto de la pantalla: la
       columna y la banda del agujero más cercano. Es lo que necesita
       arrastrar-y-soltar desde la paleta; sin esto, soltar en el 2D
       sólo se puede hacer a ciegas y la pieza salta al primer hueco. */
    dropAt(clientX, clientY) {
      const p = toSvg({ clientX, clientY });
      const bx = p.x - OX;
      const by = p.y - OY;
      const h = holeAt(bx, by);
      if (h) return { col: h.col, band: h.band || 0, row: h.row };
      const col = Math.round((bx - BOARD.marginX - P / 2) / P) + 1;
      if (!geom || col < 1 || col > geom.cols) return null;
      /* Fuera de un agujero pero dentro de la placa: se elige la banda
         cuya fila e queda más cerca, que es la matriz en la que se está
         soltando de verdad. */
      const bands = Math.max(1, (lastBoard && lastBoard.bands) || 1);
      let band = 0;
      let best = Infinity;
      for (let b = 0; b < bands; b++) {
        const d = Math.abs(holeXY(col, 'e', b).y - by);
        if (d < best) { best = d; band = b; }
      }
      return { col, band, row: null };
    },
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
    if (p.part === 'mcu') return unoPinXY({ x: p.item.dx, y: p.item.dy }, p.pin || 1);
    return { x: STRIP_L - 6, y: p.item.y };
  }
  if (p.kind === 'switch') return { x: STRIP_L - 6, y: p.sw.y };
  if (p.kind === 'led') return { x: p.led.x - 14, y: p.led.y };
  /* Un cable puede terminar en un agujero libre o en un riel (empalme),
     no sólo en una pata. */
  if (p.kind === 'hole') {
    const q = holeXY(p.col, p.row, p.band || 0);
    return { x: q.x + ox, y: q.y + oy };
  }
  if (p.kind === 'rail') {
    const q = railXY(p.rail, p.row === '+' ? '+' : '−', p.col, p.band || 0);
    return { x: q.x + ox, y: q.y + oy };
  }
  return null;
}

/* Red de un terminal de pieza, buscada en los puntos del montaje. */
function netOfTerm(board, t) {
  for (const [net, list] of board.points || []) {
    if (list.some(q => q.kind === 'part' && q.comp === t.comp && (q.pin || 1) === (t.pin || 1))) return net;
  }
  return null;
}
