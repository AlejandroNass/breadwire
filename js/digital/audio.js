/* ============================================================
   breadwire · sonido del zumbador
   ------------------------------------------------------------
   El zumbador era una caja con una pata: se colocaba y no hacía
   nada. Aquí está su voz, con el `AudioContext` del navegador.

   Tres reglas que valen la pena:

     · **Sin cable no suena.** El motor deja una entrada al aire en 1
       (regla de Logisim), así que un zumbador recién soltado, sin
       nada conectado, chillaría para siempre. Sólo suena si la pata
       está en una red de verdad y esa red vale 1.

     · **Nada suena antes de un gesto.** Los navegadores no dejan
       arrancar el audio sin interacción: el contexto se crea y se
       reanuda en el primer clic o tecla, no al cargar la página.

     · **Una voz por pieza, y se apaga con una rampa.** Arrancar y
       parar un oscilador en seco hace «clic»; la ganancia sube y baja
       con `setTargetAtTime`, y el oscilador se para un pelo después de
       haberse callado.

   La preferencia (sonido sí / no) se guarda en `localStorage`.
   ============================================================ */

import { netAt } from './circuit.js';

const PREF = 'wireboard.sound.v1';
/* Un cuadrado a 0,09 no molesta y se oye; con dos zumbadores a la vez
   sigue sin saturar. */
const VOLUME = 0.09;
const RAMP = 0.012;

let ctx = null;
let master = null;
let enabled = true;
let unlocked = false;
let hooked = false;
const voices = new Map();       /* id de pieza → { osc, gain, hz } */

function loadPref() {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(PREF) : null;
    if (v !== null) enabled = v !== '0';
  } catch (_) { /* sin almacenamiento: se queda como está */ }
}

function savePref() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(PREF, enabled ? '1' : '0');
  } catch (_) { /* nada que guardar */ }
}

function ensureCtx() {
  if (ctx) return ctx;
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
  } catch (_) {
    ctx = null;
    master = null;
  }
  return ctx;
}

function startVoice(id, hz) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'square';
    osc.frequency.value = hz;
    gain.gain.value = 0;
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    gain.gain.setTargetAtTime(VOLUME, c.currentTime, RAMP);
    voices.set(id, { osc, gain, hz });
  } catch (_) { /* el navegador dijo que no */ }
}

function stopVoice(id) {
  const v = voices.get(id);
  if (!v) return;
  voices.delete(id);
  if (!ctx) return;
  try {
    v.gain.gain.setTargetAtTime(0, ctx.currentTime, RAMP);
    v.osc.stop(ctx.currentTime + RAMP * 10);
  } catch (_) { /* ya estaba parado */ }
}

export function stopAll() {
  for (const id of Array.from(voices.keys())) stopVoice(id);
}

/* Se llama en cada dibujo: dice qué zumbadores deben sonar ahora. */
export function updateBuzzers(circuit, nets, values) {
  const alive = new Set();
  const comps = circuit && Array.isArray(circuit.comps) ? circuit.comps : [];
  for (const comp of comps) {
    if (comp.kind !== 'lib' || comp.lib !== 'buzzer') continue;
    alive.add(comp.id);
    const net = netAt(circuit, nets, comp, 0);
    drive(comp.id, comp.hz, !!net && !!netValue(values, net));
  }
  sweep(alive);
}

/* Lo mismo para un zumbador montado en la PLACA (2D/3D): allí las redes
   y los valores los lleva el motor del laboratorio, no el del plano. Sin
   esto, un zumbador puesto sobre la protoboard se quedaba mudo. */
export function updateBuzzersLab(lab) {
  const alive = new Set();
  const comps = lab && Array.isArray(lab.comps) ? lab.comps : [];
  /* Un Arduino con `tone()` en marcha no deja la pata quieta a 1: la hace
     oscilar a esa frecuencia. El motor es lógico y la ve a 1, así que la
     frecuencia viaja aparte: el zumbador de esa red suena a la del
     sketch y no a la suya. */
  const toneHz = new Map();
  if (typeof lab.netOf === 'function') {
    for (const c of comps) {
      if (c.kind !== 'mcu' || !c._mcu) continue;
      for (const [p, tn] of c._mcu.tones) toneHz.set(lab.netOf(c.id, p + 1), tn.hz);
    }
  }
  for (const comp of comps) {
    if (comp.kind !== 'module' || comp.lib !== 'buzzer') continue;
    alive.add(comp.id);
    const net = typeof lab.netOf === 'function' ? lab.netOf(comp.id, 1) : null;
    const hz = net && toneHz.has(net) ? toneHz.get(net) : comp.hz;
    drive(comp.id, hz, !!net && !!netValue(lab.values, net));
  }
  sweep(alive);
}

/* Una pieza, una voz: se arranca, se le cambia la frecuencia o se calla. */
function drive(id, hzRaw, on) {
  if (!on || !enabled || !unlocked) { stopVoice(id); return; }
  const hz = Math.max(20, Math.min(20000, Number(hzRaw) || 440));
  const v = voices.get(id);
  if (!v) { startVoice(id, hz); return; }
  if (v.hz !== hz) {
    v.hz = hz;
    try { v.osc.frequency.setTargetAtTime(hz, ctx.currentTime, 0.02); } catch (_) { /* nada */ }
  }
}

/* Una pieza borrada se lleva su voz por delante. */
function sweep(alive) {
  for (const id of Array.from(voices.keys())) if (!alive.has(id)) stopVoice(id);
}

function netValue(values, net) {
  return values && typeof values.get === 'function' ? Number(values.get(net)) || 0 : 0;
}

export function soundEnabled() { return enabled; }

export function setSound(on) {
  enabled = !!on;
  savePref();
  if (!enabled) stopAll();
  return enabled;
}

export function toggleSound() { return setSound(!enabled); }

/* El primer gesto del usuario es el permiso. Se registra una sola vez y
   en captura, para que valga aunque el clic se lo quede otra capa. */
export function initAudio() {
  loadPref();
  /* Sin documento no hay política de reproducción que respetar (es el caso
     de las pruebas en `node`): se da por desbloqueado. */
  if (typeof document === 'undefined' || !document.addEventListener) { unlocked = true; return; }
  if (hooked) return;
  hooked = true;
  const unlock = () => {
    unlocked = true;
    const c = ensureCtx();
    if (c && c.state === 'suspended' && c.resume) c.resume().catch(() => {});
  };
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
}
