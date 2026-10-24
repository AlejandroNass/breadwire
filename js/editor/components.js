/* Pines del Arduino UNO R3 (referencia arduino.png).
   Se modelan TODOS los terminales, se usen o no, para referencia.
   Las listas viven en `js/mcu-pins.js`: son las mismas que dibuja la placa
   en la vista 2D, y tenerlas dos veces acababa desincronizándolas. */
import {
  MCU_DIGITAL, MCU_POWER, MCU_ANALOG, MCU_ICSP_L, MCU_ICSP_R, MCU_PIN_LABEL
} from '../mcu-pins.js';

export { MCU_DIGITAL, MCU_POWER, MCU_ANALOG, MCU_ICSP_L, MCU_ICSP_R, MCU_PIN_LABEL };

/* Dónde va el header ICSP 2×3 en el símbolo del Arduino: ARRIBA y
   CENTRADO, y ENTERO sobre el cuerpo verde, como el conector soldado de
   la placa real (antes colgaba del canto derecho; después quedó flotando
   por encima del cuerpo, y el bloque tiene que apoyarse en la placa).
   Está en CELDAS, y lo usan a la vez el dibujo (`mcuSymbolSVG`) y los
   pines de `DEFS.mcu`: así no pueden separarse. La columna izquierda es
   MISO/SCK/RESET y la derecha VCC/MOSI/GND, que es el orden del conector
   de verdad.
   Las columnas van a ±2 celdas (y no a ±1) porque a ±1 los pines caen
   encima de cables que suben por dentro del símbolo —el medidor de
   desfase trae uno en x = 31— y el netlist los uniría a esa red. */
export const MCU_ICSP_COLS = [-2, 2];
export const MCU_ICSP_ROWS = [-16, -14, -12];

/* Caja del bloque negro del ICSP, en píxeles. Va pegada al borde de
   arriba del cuerpo (que empieza en y = −372) pero DENTRO de él, y sube
   lo justo para tapar las etiquetas de las bocas, que se dibujan 10 px
   por encima de cada pin. */
export const MCU_ICSP_BOX = { x: -58, y: -346, w: 116, h: 118 };

/* Pines que quedan dibujados ENCIMA del header negro del Arduino: su
   etiqueta necesita un color claro propio, porque `--canvas-ink2` (que
   sirve para el resto) es oscuro en los temas claros y ahí no se lee. */
export const DARK_HEADER_PINS = MCU_ICSP_L.concat(MCU_ICSP_R);

export function mcuSymbolSVG() {
  const lead = (x0, x1, y) => `<path class="body" d="M${x0} ${y}H${x1}"/>`;
  let s = '';
  MCU_DIGITAL.forEach((n, i) => { s += lead(-92, -100, (-17 + i * 2) * 20); });
  MCU_POWER.forEach((n, i) => { s += lead(92, 100, (-12 + i * 2) * 20); });
  MCU_ANALOG.forEach((n, i) => { s += lead(92, 100, (2 + i * 2) * 20); });
  /* ICSP 2×3: las seis bocas del header, en las MISMAS coordenadas que
     sus pines. El bloque negro las envuelve y se apoya en el cuerpo
     verde (se pinta después de él, así que lo tapa). */
  const socket = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="4" style="fill:#0a0e14;stroke:#4b6078;stroke-width:1"/>`;
  let icspSockets = '';
  MCU_ICSP_ROWS.forEach(r => MCU_ICSP_COLS.forEach(c => {
    icspSockets += socket(c * 20, r * 20);
  }));
  const B = MCU_ICSP_BOX;
  return `<rect x="-92" y="-372" width="184" height="744" rx="8" style="fill:#0d7377;stroke:#0a5d61;stroke-width:2"/>
    <rect x="-92" y="-356" width="8" height="712" rx="2" style="fill:#151a21;stroke:#0a0e14;stroke-width:1"/>
    <rect x="84" y="-356" width="8" height="712" rx="2" style="fill:#151a21;stroke:#0a0e14;stroke-width:1"/>
    <rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" rx="3" style="fill:#151a21;stroke:#0a0e14;stroke-width:1"/>
    ${icspSockets}
    <rect x="-104" y="-46" width="12" height="44" rx="3" style="fill:#c8ccd4;stroke:#8a9099;stroke-width:1"/>
    <circle cx="-98" cy="40" r="10" style="fill:#151a21;stroke:#0a0e14;stroke-width:1"/>
    <text x="0" y="2" text-anchor="middle" style="fill:#e6edf3;stroke:none" font-family="JetBrains Mono, monospace" font-weight="700" font-size="22">UNO</text>
    <text x="0" y="26" text-anchor="middle" style="fill:#9fd4ff;stroke:none" font-family="JetBrains Mono, monospace" font-weight="500" font-size="12">ARDUINO</text>
    ${s}`;
}

/* Flecha de luz: emisión del LED e incidencia en fotodiodo y LDR.
   Antes cada símbolo dibujaba su propia punta con dos rayitas en ángulo
   («M5 -25H10V-20»), que a tamaño de esquema se leía como un borrón. Aquí
   se calcula una punta triangular RELLENA a partir del eje de la flecha,
   así las tres salen con la misma forma, el mismo grosor de asta y el
   mismo ángulo — y el LED deja de ser el único con el triángulo hueco.
   `x2,y2` es la PUNTA. */
function lightArrow(x1, y1, x2, y2, size = 6.6, half = 3.2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const bx = x2 - ux * size, by = y2 - uy * size;     /* base de la punta */
  const f = n => Number(n.toFixed(1));
  const shaft = `<path class="body" d="M${x1} ${y1}L${f(bx + ux)} ${f(by + uy)}"/>`;
  const head = `<polygon points="${x2},${y2} ${f(bx - uy * half)},${f(by + ux * half)} `
    + `${f(bx + uy * half)},${f(by - ux * half)}" fill="#e6edf3" stroke="none"/>`;
  return shaft + head;
}

export const DEFS = {
  battery: {
    name: 'Batería', prefix: 'BT',
    pins: [{ n: '+', x: -2, y: 0 }, { n: '-', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-6M6 0H40"/>
          <path class="body" d="M-6 -14V14"/>
          <path class="body thick" d="M6 -8V8"/>`
  },
  /* Los signos + y − van a la IZQUIERDA del eje de la pata (x = -9),
     no encima: el símbolo ya dibuja la pata sobre x = 0 y el signo
     centrado en x = 0 se le montaba encima y no se leía. */
  vsource: {
    name: 'Fuente V', prefix: 'V',
    pins: [{ n: '+', x: 0, y: -2 }, { n: '-', x: 0, y: 2 }],
    svg: `<path class="body" d="M0 -40V-15M0 15V40"/>
          <circle class="body" cx="0" cy="0" r="15"/>
          <path class="body" d="M-8 0H8"/>
          <text x="-9" y="-22" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">+</text>
          <text x="-9" y="30" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">−</text>`
  },
  isource: {
    name: 'Fuente A', prefix: 'I',
    pins: [{ n: '+', x: 0, y: -2 }, { n: '-', x: 0, y: 2 }],
    svg: `<path class="body" d="M0 -40V-15M0 15V40"/>
          <circle class="body" cx="0" cy="0" r="15"/>
          <path class="body" d="M0 9.2V5.8"/>
          <polygon points="0,1.4 -2.4,5.9 2.4,5.9" fill="#e6edf3"/>
          <text x="-9" y="-22" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">+</text>
          <text x="-9" y="30" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">−</text>`
  },
  /* Fuente de voltaje senoidal (CA): círculo con la onda seno en
     el centro, signo + en el polo superior y − en el polo inferior.
     La onda lleva su propio grosor (1.4, frente a los 2.2 del
     cuerpo) para que se lea como una onda y no como un trazo macizo. */
  vsource_ac: {
    name: 'Fuente V senoidal', prefix: 'VAC',
    pins: [{ n: '+', x: 0, y: -2 }, { n: '-', x: 0, y: 2 }],
    svg: `<path class="body" d="M0 -40V-15M0 15V40"/>
          <circle class="body" cx="0" cy="0" r="15"/>
          <path class="body" style="stroke-width:1.4" d="M-7 0Q-5.25 -3.6 -3.5 0Q-1.75 3.6 0 0Q1.75 -3.6 3.5 0Q5.25 3.6 7 0"/>
          <text x="-9" y="-22" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">+</text>
          <text x="-9" y="30" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">−</text>`
  },
  /* Fuente de corriente senoidal (CA): la flecha de corriente COMPLETA
     (asta + punta) con la onda seno atravesándola, como estaba, solo que
     la onda lleva su propio grosor (1.4, frente a los 2.2 del cuerpo)
     para que la flecha se lea por encima del trazo. */
  isource_ac: {
    name: 'Fuente A senoidal', prefix: 'IAC',
    pins: [{ n: '+', x: 0, y: -2 }, { n: '-', x: 0, y: 2 }],
    svg: `<path class="body" d="M0 -40V-15M0 15V40"/>
          <circle class="body" cx="0" cy="0" r="15"/>
          <path class="body" style="stroke-width:1.4" d="M-6 0Q-4.5 -5 -3 0Q-1.5 5 0 0Q1.5 -5 3 0Q4.5 5 6 0"/>
          <path class="body" d="M0 8V-6"/>
          <polygon points="0,-11 -3.2,-4 3.2,-4" fill="#e6edf3"/>
          <text x="-9" y="-22" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">+</text>
          <text x="-9" y="30" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">−</text>`
  },
  /* Tierra: símbolo de REFERENCIA, no un componente eléctrico.
     No tiene pines A PROPÓSITO: así no entra en el netlist ni llega al
     traductor, que no lo conoce (no está en `COMPONENT_SPECS`) y lo
     reclamaría como «componente no colocado en la protoboard». Tampoco
     lleva etiqueta de referencia (`noRef`): en un esquema real las
     tierras no se numeran, y el rótulo se montaría encima del cable.
     Se dibuja colgando de su punto de unión, que es (x, y−1) —una celda
     por encima del origen, o sea un punto de la cuadrícula—, con las
     tres barras bajando desde ahí. El símbolo entero cabe en el
     recuadro de toque mínimo (20 px), que es lo que `compMarkup()`
     calcula cuando no hay pines de los que deducir la caja. */
  gnd: {
    name: 'Tierra', prefix: 'GND', pins: [], noRef: true, decorative: true,
    svg: `<path class="body" d="M0 -20V0"/>
          <path class="body" d="M-18 0H18"/>
          <path class="body" d="M-11 8H11"/>
          <path class="body" d="M-4 16H4"/>`
  },
  diode: {
    name: 'Diodo', prefix: 'DD',
    pins: [{ n: 'A', x: -2, y: 0 }, { n: 'K', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-10M10 0H40"/>
          <path class="body" d="M-10 -10L-10 10L10 0Z" fill="#e6edf3"/>
          <path class="body thick" d="M10 -10V10"/>`
  },
  led: {
    name: 'LED', prefix: 'D',
    pins: [{ n: 'A', x: -2, y: 0 }, { n: 'K', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-10M10 0H40"/>
          <path class="body" d="M-10 -12V12L10 0Z" fill="#e6edf3"/>
          <path class="body thick" d="M10 -12V12"/>
          ${lightArrow(2, -15, 12, -25)}
          ${lightArrow(10, -13, 20, -23)}`
  },
  resistor: {
    name: 'Resistencia', prefix: 'R',
    pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-24M24 0H40"/>
          <rect class="body" x="-24" y="-9" width="48" height="18"/>`
  },
  potentiometer: {
    name: 'Potenciómetro', prefix: 'P',
    pins: [{ n: 'A', x: -3, y: 0 }, { n: 'W', x: 0, y: -2 }, { n: 'B', x: 3, y: 0 }],
    svg: `<path class="body" d="M-60 0H-30M30 0H60M0 -40V-26"/>
          <rect class="body" x="-30" y="-10" width="60" height="20"/>
          <path class="body" d="M0 -26V-11"/>
          <path d="M-7 -17L0 -10L7 -17Z" fill="#e6edf3" stroke="none"/>`
  },
  pushbutton: {
    name: 'Pulsador', prefix: 'SW',
    pins: [
      { n: '1a', x: -1, y: -1 },
      { n: '1b', x: -1, y:  1 },
      { n: '2a', x:  1, y: -1 },
      { n: '2b', x:  1, y:  1 }
    ],
    internalPairs: [['1a', '1b'], ['2a', '2b']],
    svg: `<path class="body" d="M-20 -20H-14M-20 20H-14M-14 -20V20M-14 0H-8"/>
          <path class="body" d="M20 -20H14M20 20H14M14 -20V20M8 0H14"/>
          <circle cx="-8" cy="0" r="2.6" fill="#e6edf3" stroke="none"/>
          <circle cx="8" cy="0" r="2.6" fill="#e6edf3" stroke="none"/>
          <path class="body" d="M-8 -12H8"/>
          <path class="body" d="M0 -12V-24M-9 -24H9"/>`
  },
  switch: {
    name: 'Interruptor', prefix: 'INT',
    pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-8M8 0H40"/>
          <circle cx="-8" cy="0" r="2.6" fill="#e6edf3" stroke="none"/>
          <circle cx="8" cy="0" r="2.6" fill="#e6edf3" stroke="none"/>
          <path class="body" d="M-8 -1L6 -14"/>`
  },
  /* NPN fijo (TO-92, E-B-C)
     Pines en coordenadas enteras para que el snap de toGrid() funcione.
     SVG según el símbolo estándar: placa vertical, diagonales hacia
     colector (arriba) y emisor (abajo), flecha en el emisor apuntando
     hacia afuera (NPN). */
  npn: {
    name: 'Transistor NPN', prefix: 'Q',
    pins: [
      { n: 'B', x: -2, y: 0 },
      { n: 'C', x: 2, y: -2 },
      { n: 'E', x: 2, y: 2 }
    ],
    subtype: 'NPN', package: 'TO-92', pinout: ['E', 'B', 'C'],
    svg: `<path class="body" d="M-40 0H-14"/>
          <path class="body" d="M-14 -18V18"/>
          <path class="body" d="M-14 -8L16 -30V-40H40"/>
          <path class="body" d="M-14 8L16 30V40H40"/>
          <polygon points="8.5,24.5 -2,22 3,15" fill="#e6edf3"/>`
  },
  /* PNP fijo (TO-92, E-B-C)
     Misma geometría, flecha en el emisor apuntando hacia la base (PNP). */
  pnp: {
    name: 'Transistor PNP', prefix: 'Q',
    pins: [
      { n: 'B', x: -2, y: 0 },
      { n: 'C', x: 2, y: -2 },
      { n: 'E', x: 2, y: 2 }
    ],
    subtype: 'PNP', package: 'TO-92', pinout: ['E', 'B', 'C'],
    svg: `<path class="body" d="M-40 0H-14"/>
          <path class="body" d="M-14 -18V18"/>
          <path class="body" d="M-14 -8L16 -30V-40H40"/>
          <path class="body" d="M-14 8L16 30V40H40"/>
          <polygon points="-8,12.4 -2.3,21.5 2.4,15.1" fill="#e6edf3"/>`
  },
  /* Configurable: NPN/PNP + TO-92/TO-220 + pinout manual */
  transistor: {
    name: 'Transistor configurable', prefix: 'Q',
    pins: [
      { n: 'B', x: -2, y: 0 },
      { n: 'C', x: 2, y: -2 },
      { n: 'E', x: 2, y: 2 }
    ],
    subtype: 'NPN', package: 'TO-92', pinout: ['E', 'B', 'C'],
    svg: (c) => {
      const isPnp = c && c.subtype === 'PNP';
      const arrow = isPnp
        ? '<polygon points="-8,12.4 -2.3,21.5 2.4,15.1" fill="#e6edf3"/>'
        : '<polygon points="8.5,24.5 -2,22 3,15" fill="#e6edf3"/>';
      return `<path class="body" d="M-40 0H-14"/>
              <path class="body" d="M-14 -18V18"/>
              <path class="body" d="M-14 -8L16 -30V-40H40"/>
              <path class="body" d="M-14 8L16 30V40H40"/>
              ${arrow}`;
    }
  },
  /* Capacitor cerámico: dos placas paralelas */
  capacitor: {
    name: 'Capacitor', prefix: 'C',
    pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-8M8 0H40"/>
          <path class="body thick" d="M-8 -12V12"/>
          <path class="body thick" d="M8 -12V12"/>`
  },
  /* Capacitor electrolítico: placa recta (+), placa curva (−) */
  capacitor_el: {
    name: 'Cap. electrolítico', prefix: 'C',
    pins: [{ n: '+', x: -2, y: 0 }, { n: '-', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-8M8 0H40"/>
          <path class="body thick" d="M-8 -12V12"/>
          <path class="body" d="M8 -12Q16 0 8 12"/>
          <text x="-14" y="-8" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="12">+</text>`
  },
  /* Inductor: bobinado (arcos) */
  inductor: {
    name: 'Inductor', prefix: 'L',
    pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-14"/>
          <path class="body" d="M-14 0A6 6 0 0 1 -2 0A6 6 0 0 1 10 0A6 6 0 0 1 22 0"/>
          <path class="body" d="M22 0H40"/>`
  },
  /* Fusible: cápsula de vidrio con hilo conductor */
  fuse: {
    name: 'Fusible', prefix: 'F',
    pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-16M16 0H40"/>
          <rect class="body" x="-16" y="-7" width="32" height="14" rx="4"/>
          <path class="body" d="M-16 0H16"/>`
  },
  /* Termistor NTC: resistencia con línea diagonal */
  thermistor: {
    name: 'Termistor', prefix: 'TH',
    pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-24M24 0H40"/>
          <rect class="body" x="-24" y="-9" width="48" height="18"/>
          <path class="body" d="M-33 15H-24L28 -15"/>`
  },
  /* Fotodiodo: diodo con dos flechas de luz entrantes, trazadas con el
     mismo lenguaje que las del LED (trazo diagonal + punta triangular
     rellena) pero al revés: la luz llega desde arriba-izquierda. */
  photodiode: {
    name: 'Fotodiodo', prefix: 'PD',
    pins: [{ n: 'A', x: -2, y: 0 }, { n: 'K', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-10M10 0H40"/>
          <path class="body" d="M-10 -10L-10 10L10 0Z" fill="#e6edf3"/>
          <path class="body thick" d="M10 -10V10"/>
          ${lightArrow(-23, -25, -12, -14)}
          ${lightArrow(-13, -29, -2, -18)}`
  },
  /* Diodo zener: cátodo con doblez (estilo Z) */
  zener: {
    name: 'Diodo zener', prefix: 'DZ',
    pins: [{ n: 'A', x: -2, y: 0 }, { n: 'K', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-10M10 0H40"/>
          <path class="body" d="M-10 -10L-10 10L10 0Z" fill="#e6edf3"/>
          <path class="body" d="M10 -10V10"/>
          <path class="body" d="M10 -10L16 -16M10 10L16 16"/>`
  },
  /* Buzzer: cúpula sonora */
  buzzer: {
    name: 'Buzzer', prefix: 'BZ',
    pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-14M14 0H40"/>
          <path class="body" d="M-14 0V-8M14 0V-8"/>
          <path class="body" d="M-14 -8A14 14 0 0 1 14 -8"/>
          <path class="body" d="M20 -26A18 18 0 0 1 20 -2"/>
          <path class="body" d="M28 -31A22 22 0 0 1 28 -2"/>`
  },
  /* Fotorresistencia LDR: resistencia con las mismas flechas de luz
     entrantes que el fotodiodo (trazo diagonal + punta triangular). */
  ldr: {
    name: 'Fotorresistencia (LDR)', prefix: 'LD',
    pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-24M24 0H40"/>
          <rect class="body" x="-24" y="-9" width="48" height="18"/>
          ${lightArrow(-21, -25, -10, -14)}
          ${lightArrow(-11, -29, 0, -18)}`
  },
  /* Motor DC: círculo con M */
  motor: {
    name: 'Motor DC', prefix: 'M',
    pins: [{ n: '+', x: -2, y: 0 }, { n: '-', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-18M18 0H40"/>
          <circle class="body" cx="0" cy="0" r="18"/>
          <text x="0" y="6" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="16">M</text>`
  },
  /* Regulador de voltaje 7805 (TO-220): IN/GND/OUT */
  regulator: {
    name: 'Regulador 7805', prefix: 'U',
    subtype: '7805', package: 'TO-220',
    pins: [{ n: 'IN', x: -2, y: 0 }, { n: 'GND', x: 0, y: 2 }, { n: 'OUT', x: 2, y: 0 }],
    svg: `<path class="body" d="M-40 0H-14M14 0H40M0 12V40"/>
          <rect class="body" x="-14" y="-12" width="28" height="24" rx="2"/>
          <text x="0" y="4" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="9">7805</text>`
  },
  /* Comparador LM311 (DIP-8): detector de cruce por cero */
  lm311: {
    name: 'Comparador LM311', prefix: 'U',
    pins: [
      { n: 'GND', x: -5, y: -6 }, { n: 'IN+', x: -5, y: -2 },
      { n: 'IN-', x: -5, y: 2 }, { n: 'VCC-', x: -5, y: 6 },
      { n: 'BAL', x: 5, y: 6 }, { n: 'STRB', x: 5, y: 2 },
      { n: 'OUT', x: 5, y: -2 }, { n: 'VCC+', x: 5, y: -6 }
    ],
    svg: `<rect class="body" x="-60" y="-150" width="120" height="300" rx="4"/>
          <path class="body" d="M-60 -120H-100M-60 -40H-100M-60 40H-100M-60 120H-100M60 120H100M60 40H100M60 -40H100M60 -120H100"/>
          <text x="0" y="5" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="14">LM311</text>`
  },
  /* Amplificador operacional doble LM358 (DIP-8): orden de patas igual
     al de translator.js (OUT1,IN1-,IN1+,GND,IN2+,IN2-,OUT2,VCC) para que
     el pin N quede en la misma posición física en los dos archivos. */
  lm358: {
    name: 'Op-amp doble LM358', prefix: 'U',
    pins: [
      { n: 'OUT1', x: -5, y: -6 }, { n: 'IN1-', x: -5, y: -2 },
      { n: 'IN1+', x: -5, y: 2 }, { n: 'GND', x: -5, y: 6 },
      { n: 'IN2+', x: 5, y: 6 }, { n: 'IN2-', x: 5, y: 2 },
      { n: 'OUT2', x: 5, y: -2 }, { n: 'VCC', x: 5, y: -6 }
    ],
    svg: `<rect class="body" x="-60" y="-150" width="120" height="300" rx="4"/>
          <path class="body" d="M-60 -120H-100M-60 -40H-100M-60 40H-100M-60 120H-100M60 120H100M60 40H100M60 -40H100M60 -120H100"/>
          <text x="0" y="5" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="14">LM358</text>`
  },
  /* Amplificador operacional genérico (TL081/LM358) */
  opamp: {
    name: 'Amplificador operacional', prefix: 'U',
    pins: [
      { n: 'IN+', x: -4, y: -3 }, { n: 'IN-', x: -4, y: 1 },
      { n: 'OUT', x: 4, y: 0 }, { n: 'VCC+', x: 0, y: -5 }, { n: 'VCC-', x: 0, y: 5 }
    ],
    svg: `<path class="body" d="M-80 -60H-40M-80 20H-40M40 0H80M0 -100V-35M0 100V35"/>
          <polygon class="body" points="-40,-70 -40,70 40,0"/>
          <text x="-30" y="-54" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">+</text>
          <text x="-30" y="26" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">−</text>`
  },
  /* Sensor de corriente por efecto Hall ACS712 */
  acs712: {
    name: 'Sensor de corriente ACS712', prefix: 'U',
    pins: [
      { n: 'IP+', x: -5, y: -3 }, { n: 'IP-', x: 5, y: -3 },
      { n: 'VCC', x: -5, y: 2 }, { n: 'GND', x: 5, y: 2 }, { n: 'OUT', x: 5, y: 6 }
    ],
    internalPairs: [['IP+', 'IP-']],
    svg: `<rect class="body" x="-60" y="-120" width="120" height="240" rx="4"/>
          <path class="body" d="M-100 -60H-60M100 -60H60M-100 40H-60M100 40H60M100 120H60"/>
          <text x="0" y="-2" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">ACS712</text>
          <path class="body" d="M-34 -60H34"/>
          <polygon points="30,-66 40,-60 30,-54" fill="#e6edf3" stroke="none"/>`
  },
  /* Transformador: primario y secundario aislados */
  transformer: {
    name: 'Transformador', prefix: 'TR',
    pins: [
      { n: 'P1', x: -5, y: -3 }, { n: 'P2', x: -5, y: 3 },
      { n: 'S1', x: 5, y: -3 }, { n: 'S2', x: 5, y: 3 }
    ],
    svg: `<path class="body" d="M-100 -60H-30M-100 60H-30M100 -60H30M100 60H30"/>
          <path class="body" d="M-30 -60A12 12 0 0 1 -30 -36A12 12 0 0 1 -30 -12A12 12 0 0 1 -30 12A12 12 0 0 1 -30 36A12 12 0 0 1 -30 60"/>
          <path class="body" d="M30 -60A12 12 0 0 0 30 -36A12 12 0 0 0 30 -12A12 12 0 0 0 30 12A12 12 0 0 0 30 36A12 12 0 0 0 30 60"/>
          <path class="body" d="M-18 -70V70M18 -70V70"/>`
  },
  /* Puente rectificador de diodos */
  bridge: {
    name: 'Puente rectificador', prefix: 'BR',
    pins: [
      { n: 'AC1', x: -5, y: 0 }, { n: 'AC2', x: 5, y: 0 },
      { n: '+', x: 0, y: -5 }, { n: '-', x: 0, y: 5 }
    ],
    svg: () => {
      /* Cada lado del rombo lleva un diodo de verdad (triángulo + barra),
         orientado hacia su salida: los dos de arriba al +, los dos de abajo
         desde el −. Antes eran cuatro rayitas y no se leía como puente. */
      const diode = (cx, cy, ux, uy, dir) => {
        const s = 13, w = 9, px = -uy, py = ux;
        const tx = cx + ux * dir * s, ty = cy + uy * dir * s;
        const ax = cx - ux * dir * s, ay = cy - uy * dir * s;
        return `<polygon points="${ax + px * w},${ay + py * w} ${ax - px * w},${ay - py * w} ${tx},${ty}" fill="#e6edf3" stroke="none"/>`
             + `<path class="body" d="M${tx + px * w} ${ty + py * w}L${tx - px * w} ${ty - py * w}"/>`;
      };
      const k = 0.7071;
      return `<path class="body" d="M-100 0H-70M100 0H70M0 -100V-70M0 100V70"/>
          <polygon class="body" points="-70,0 0,-70 70,0 0,70"/>
          ${diode(-35, -35, k, -k, 1)}
          ${diode(35, -35, k, k, -1)}
          ${diode(35, 35, -k, k, -1)}
          ${diode(-35, 35, -k, -k, 1)}
          <text x="0" y="-12" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">+</text>
          <text x="0" y="26" text-anchor="middle" fill="#e6edf3" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="13">−</text>
          <text x="-32" y="6" text-anchor="middle" fill="#8b95a8" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="500" font-size="11">~</text>
          <text x="32" y="6" text-anchor="middle" fill="#8b95a8" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="500" font-size="11">~</text>`;
    }
  },
  /* Arduino UNO R3 (referencia arduino.png):
     TODOS los terminales modelados, se usen o no.
     Izquierda: header DIGITAL (SCL..D0). Derecha: header POWER
     (IOREF..VIN) y header ANALOG IN (A0..A5). Arriba y centrado, el
     header ICSP 2×3, cuyas coordenadas salen de MCU_ICSP_COLS /
     MCU_ICSP_ROWS para que el dibujo y los pines vayan juntos. */
  mcu: {
    name: 'Arduino UNO', prefix: 'A',
    pins: MCU_DIGITAL.map((n, i) => ({ n, x: -5, y: -17 + i * 2 }))
      .concat(MCU_ICSP_L.map((n, i) => ({ n, x: MCU_ICSP_COLS[0], y: MCU_ICSP_ROWS[i] })))
      .concat(MCU_ICSP_R.map((n, i) => ({ n, x: MCU_ICSP_COLS[1], y: MCU_ICSP_ROWS[i] })))
      .concat(MCU_POWER.map((n, i) => ({ n, x: 5, y: -12 + i * 2 })))
      .concat(MCU_ANALOG.map((n, i) => ({ n, x: 5, y: 2 + i * 2 }))),
    svg: () => mcuSymbolSVG()
  },
  /* Display LCD 16x2 (modo 4 bits) */
  display: {
    name: 'Display LCD 16×2', prefix: 'LCD',
    pins: [
      { n: 'VSS', x: -6, y: -8 }, { n: 'VDD', x: -6, y: -4 },
      { n: 'V0', x: -6, y: 0 }, { n: 'RS', x: -6, y: 4 }, { n: 'E', x: -6, y: 8 },
      { n: 'D4', x: 6, y: 8 }, { n: 'D5', x: 6, y: 4 }, { n: 'D6', x: 6, y: 0 },
      { n: 'D7', x: 6, y: -4 }, { n: 'A', x: 6, y: -8 }, { n: 'K', x: 6, y: -12 }
    ],
    svg: `<rect class="body" x="-80" y="-260" width="160" height="520" rx="6"/>
          <path class="body" d="M-80 -160H-120M-80 -80H-120M-80 0H-120M-80 80H-120M-80 160H-120M80 160H120M80 80H120M80 0H120M80 -80H120M80 -160H120M80 -240H120"/>
          <rect x="-58" y="-238" width="116" height="60" rx="3" fill="#0a0e14" stroke="#3a4a5f" stroke-width="2"/>
          <text x="0" y="-206" text-anchor="middle" fill="#00e0ff" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="700" font-size="17">16×2</text>
          <text x="0" y="200" text-anchor="middle" fill="#8b95a8" stroke="none"
                font-family="JetBrains Mono, monospace" font-weight="500" font-size="11">LCD</text>`
  }
};

export const KEYS = { b: 'battery', f: 'vsource', i: 'isource', x: 'vsource_ac', c: 'isource_ac', d: 'diode', l: 'led', e: 'resistor', p: 'potentiometer', s: 'pushbutton', t: 'switch', q: 'npn', z: 'pnp', g: 'transistor', a: 'capacitor', n: 'inductor', y: 'zener', u: 'buzzer', o: 'ldr', m: 'motor', j: 'lm311', k: 'opamp', h: 'lm358' };

/* El rótulo de cada pata es el mismo mapa que usa la placa en la 2D, más
   el guion del negativo, que aquí se escribe con su signo de verdad. */
export const PIN_LABEL = Object.assign({ '-': '−' }, MCU_PIN_LABEL);

export const TRANS_TYPES = ['npn', 'pnp', 'transistor'];

export const PINOUTS = ['E-B-C', 'B-C-E', 'E-C-B', 'C-B-E', 'B-E-C', 'C-E-B'];
