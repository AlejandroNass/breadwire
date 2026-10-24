export const ROWS_TOP = ['j', 'i', 'h', 'g', 'f'];

export const ROWS_BOT = ['e', 'd', 'c', 'b', 'a'];

export const ROWS_BOTTOM_HALF = ['a', 'b', 'c', 'd', 'e'];

export const RAIL_DEFS = [
  { id: 'top+', rowKey: 'railTopOuter', pol: '+', side: 'superior' },
  { id: 'top-', rowKey: 'railTopInner', pol: '-', side: 'superior' },
  { id: 'bot-', rowKey: 'railBotInner', pol: '-', side: 'inferior' },
  { id: 'bot+', rowKey: 'railBotOuter', pol: '+', side: 'inferior' }
];

export const TRANS_TYPES = ['npn', 'pnp', 'transistor', 'regulator'];

export const DIP_TYPES = ['lm311', 'lm358', 'opamp', 'acs712', 'transformer', 'bridge', 'mcu', 'display'];

export const IC_NAMES = {
  lm311: 'LM311', lm358: 'LM358', opamp: 'OPAMP', acs712: 'ACS712',
  transformer: 'TRANSFORMADOR', bridge: 'PUENTE', mcu: 'ARDUINO', display: 'LCD 16×2'
};

export const P = 26, HS = 0.5 * P;

export const WIRE_CLEARANCE = 5;

export const LEFT_SPACE = 250;

export const RIGHT_SPACE = 140;

export const TOP_SPACE = 120;

export const BOTTOM_SPACE = 120;

export const COMP_NAMES = {
  battery: 'Batería', vsource: 'Fuente V', isource: 'Fuente A',
  vsource_ac: 'Fuente V senoidal', isource_ac: 'Fuente A senoidal',
  resistor: 'Resistencia', led: 'LED', diode: 'Diodo', zener: 'Diodo zener',
  capacitor: 'Capacitor', capacitor_el: 'Cap. electrolítico', inductor: 'Inductor',
  switch: 'Interruptor', pushbutton: 'Pulsador', potentiometer: 'Potenciómetro',
  npn: 'Transistor NPN', pnp: 'Transistor PNP', transistor: 'Transistor',
  regulator: 'Regulador 7805', lm311: 'Comparador LM311', lm358: 'Amplificador LM358', opamp: 'Op-Amp',
  acs712: 'Sensor ACS712', transformer: 'Transformador', bridge: 'Puente rectificador',
  mcu: 'Arduino', display: 'LCD 16×2', fuse: 'Fusible', thermistor: 'Termistor',
  photodiode: 'Fotodiodo', ldr: 'Fotorresistencia LDR', buzzer: 'Buzzer', motor: 'Motor DC'
};

export const MIN_ZOOM = 0.25;

export const MAX_ZOOM = 4;

export const ZOOM_STEP = 1.2;

/* Paso de las lupas: 10 puntos porcentuales exactos (100 % → 110 % → …),
   no un 10 % del valor actual. La rueda del ratón sigue multiplicando. */
export const ZOOM_PCT_STEP = 0.1;

export function isSourceType(t) { return t === 'battery' || t === 'vsource' || t === 'isource' || t === 'vsource_ac' || t === 'isource_ac'; }

export function isExternalType(t) { return t === 'mcu'; }

/* ------------------------------------------------------------
   Polaridad
   ------------------------------------------------------------
   Componentes en los que el SENTIDO importa: si se giran, no
   funcionan (el LED no enciende, el electrolítico se hincha, el
   diodo conduce al revés, el motor gira al contrario). El mapa dice
   qué signo se enseña en cada pata.

   Las fuentes no están aquí porque ya dibujan su + y su − en las dos
   vistas (letreros en la 2D, terminales rojo y negro en la 3D), y el
   LCD solo tiene polaridad en la pata de la retroiluminación (A/K),
   que no es lo que se conecta.
   ------------------------------------------------------------ */
export const POLARITY = {
  led:          { A: '+', K: '−' },
  diode:        { A: '+', K: '−' },
  zener:        { A: '+', K: '−' },
  photodiode:   { A: '+', K: '−' },
  capacitor_el: { '+': '+', '-': '−' },
  motor:        { '+': '+', '-': '−' }
};

/* Devuelve `{ pata: signo }` solo con las patas que el componente
   tiene de verdad, o `null` si el componente no tiene polaridad. */
export function polarityOf(pl) {
  const map = pl && POLARITY[pl.type];
  if (!map || !pl.pins) return null;
  const out = {};
  let n = 0;
  Object.keys(map).forEach(name => {
    if (pl.pins[name]) { out[name] = map[name]; n++; }
  });
  return n ? out : null;
}
