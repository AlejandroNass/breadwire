/* ============================================================
   Portada viva · plan 09 · IF-01 (tercera versión, 27 oct)
   ------------------------------------------------------------
   · Cuatro entornos que rotan: titular, resumen, escena, pastillas de
     pasos y el enlace «Probar con un ejemplo» cambian juntos. Pulsar el
     titular (o una pestaña) pasa al entorno que toca.
   · Cada escena cuenta su historia en cinco pasos (clases on1…on5); el
     contenedor lleva `data-step`, que es lo que mira la mascota.
   · La mascota tiene tres estados:
       escena   arriba a la derecha, reacciona a la escena y, de vez en
                cuando, hace algo de electrónica (cuenta en binario, se
                carga, suelda, mide…) o se va de aventura (jetpack, buceo);
       sentada  si nadie toca nada un rato se sienta encima de la placa y
                la escena se queda quieta; al rato se duerme;
       aparcada al bajar por la página se queda abajo a la izquierda,
                pequeña y tranquila: sólo parpadea y mira.
     No se tambalea: su cuerpo está quieto salvo en las animaciones.
   · «Empezar» abre el menú y la mascota se asoma a una vista previa de
     cada entorno al pasar el ratón por él.
   · El fondo animado vive en js/home-bg.js.

   La regla de siempre: el HTML nace con la escena TERMINADA y el texto
   visible; aquí sólo se anima si se puede animar.
   ============================================================ */

import { t, setLang } from './i18n.js';
import './home-bg.js';
import { themedShot } from './theme-shots.js';

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

/* ---------- 1 · entornos y escenas ---------- */
const ENVS = ['traductor', 'digital', 'simulador', 'circuitos'];
const TRY = {
  traductor: 'index.html?ejemplo=led&ir=3d',
  digital: '#plantillas',
  simulador: 'simulador.html?ejemplo=led',
  circuitos: 'circuitos.html?ejemplo=rlc'
};
/* Cada entorno se queda unos 12 s: da tiempo a leer el resumen y a ver
   el montaje terminado antes de pasar al siguiente. */
const STEPS = [[1, 400], [2, 1900], [3, 3100], [4, 4400], [5, 5800]];
const CYCLE = 12500;

const wrap = $('lndStageWrap');
const rot = $('lndRot');
const tabs = $('lndEnvTabs');
const pills = [...document.querySelectorAll('#lndPills li')];
const tryLink = $('lndTry');
const scenes = Object.fromEntries([...document.querySelectorAll('.lnd-scene')].map(sv => [sv.dataset.env, sv]));

let env = 'traductor';
let timers = [];
let running = false;
let visible = true;
/* El recorrido automático: se para al elegir una pestaña, con la pausa o
   después de dos vueltas completas (nada se mueve para siempre). */
let auto = true;
let paused = false;
let tours = 0;
const MAX_TOURS = 2;
const REAL_AT = 6600;
const body = $('lndStageBody');
const pauseBtn = $('lndPause');
function setReal(on) {
  if (!wrap) return;
  wrap.classList.toggle('is-real', !!on);
  /* Para los lectores de pantalla sólo existe la captura que se ve. */
  for (const im of wrap.querySelectorAll('.lnd-shot')) im.setAttribute('aria-hidden', String(!(on && im.dataset.env === env)));
}
/* Mueve la tira de pestañas (sin mover la página) hasta la elegida. */
function revealTab(strip, b) {
  if (!strip || !b) return;
  const l = b.offsetLeft - 8, r = b.offsetLeft + b.offsetWidth + 8;
  if (l < strip.scrollLeft) strip.scrollLeft = l;
  else if (r > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = r - strip.clientWidth;
}

function stop() { timers.forEach(clearTimeout); timers = []; running = false; }

function showStep(n) {
  const sv = scenes[env];
  if (sv) for (let i = 1; i <= 5; i++) sv.classList.toggle('on' + i, i <= n);
  if (wrap) wrap.dataset.step = String(n);
  /* Al cablear a veces se lleva una descarga; al empezar, piensa. */
  if (running && mode === 'stage') {
    if (n === 4 && Math.random() < 0.22) mascotFx('zap');
    else if (n === 1 && Math.random() < 0.2) mascotFx('think');
    else if (n === 2 && Math.random() < 0.15) mascotFx('juggle');
    else if (n === 5 && Math.random() < 0.3) mascotFx('party');
  }
  let last = null;
  for (const li of pills) {
    const on = Number(li.dataset.s) <= n;
    li.classList.toggle('on', on);
    li.classList.remove('now');
    if (on) last = li;
  }
  if (last) last.classList.add('now');
}

function setEnv(next) {
  env = ENVS.includes(next) ? next : 'traductor';
  for (const el of [rot, wrap]) if (el) el.dataset.env = env;
  for (const [k, sv] of Object.entries(scenes)) {
    sv.classList.toggle('is-on', k === env);
    /* La que se va se queda terminada: así nunca se ve a medias. */
    if (k !== env) for (let i = 1; i <= 5; i++) sv.classList.add('on' + i);
  }
  if (tabs) for (const b of tabs.querySelectorAll('[data-env]')) {
    const on = b.dataset.env === env;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    if (on) revealTab(tabs, b);
  }
  if (body) body.setAttribute('aria-labelledby', 'lndTab-' + env);
  if (tryLink) tryLink.setAttribute('href', TRY[env]);
  mascotSay(null);
  /* A veces sale sin sombrero ni nada: sólo el pan. */
  /* En los temas secretos el accesorio es el homenaje: nunca sale sin él. */
  const secret = ['workbuddy', 'deepseek', 'ivory', 'japan'].includes(document.documentElement.getAttribute('data-theme'));
  if (mascot) mascot.classList.toggle('bare', !secret && Math.random() < 0.3);
  mascotWave();
  ctxFx(env);
}

function cycle() {
  stop();
  setReal(false);
  if (still || document.hidden || !visible || paused) { showStep(5); setReal(true); return; }
  running = true;
  const sv = scenes[env];
  /* Volver al paso 0 SIN transiciones: si no, se «desdibuja» marcha atrás. */
  if (sv) {
    sv.classList.add('reset');
    showStep(0);
    sv.getBoundingClientRect();
    sv.classList.remove('reset', 'out');
  }
  for (const [n, ms] of STEPS) timers.push(setTimeout(() => showStep(n), ms));
  /* La escena dibujada se funde con una captura real del entorno. */
  timers.push(setTimeout(() => setReal(true), REAL_AT));
  if (!auto) { timers.push(setTimeout(() => { running = false; setPaused(true, true); }, REAL_AT + 100)); return; }
  timers.push(setTimeout(() => { if (sv) sv.classList.add('out'); }, CYCLE - 450));
  timers.push(setTimeout(() => { if (sv) sv.classList.remove('out'); next(); }, CYCLE));
}

function next() {
  const i = (ENVS.indexOf(env) + 1) % ENVS.length;
  if (i === 0 && ++tours >= MAX_TOURS) {
    /* Dos vueltas: se queda quieta en la captura del último entorno. */
    auto = false; running = false;
    showStep(5); setReal(true);
    setPaused(true, true);
    return;
  }
  setEnv(ENVS[i]);
  cycle();
}

/* Elegir una pestaña para el recorrido y enseña ese entorno una vez. */
function choose(e) {
  activity();
  auto = false;
  if (paused) setPaused(false, true);
  setEnv(e);
  cycle();
}

function setPaused(on, quiet) {
  paused = !!on;
  if (pauseBtn) {
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.title = t(paused ? 'Seguir el recorrido' : 'Pausar el recorrido');
  }
  if (quiet) return;
  if (paused) { stop(); showStep(5); setReal(true); }
  else { auto = true; tours = 0; cycle(); }
}

/* ---------- 2 · la mascota ---------- */
const mascot = $('lndMascot');
const bubble = $('lndBubble');
const TIPS = {
  traductor: ['¡Hola! Pulsa una pestaña para ver otro entorno.', 'Tú dibujas el esquema; yo te digo dónde va cada cable.', 'Prueba con un ejemplo: sale montado en 3D.'],
  digital: ['Escribe una tabla de verdad y la monto con chips de verdad.', 'Hay retos con corrección automática en Plantillas.', 'También programo un Arduino, con bloques o con código.'],
  simulador: ['Pulsa «Corriente» en el simulador y verás cómo se mueve.', 'Con el osciloscopio ves la carga de un condensador.', 'El polímetro mide tensión, corriente y resistencia.'],
  circuitos: ['En alterna cada pieza es una impedancia: Z = R + jX.', 'Pulsa un nodo y te doy su equivalente de Thévenin.', 'La calculadora entiende 10∠30 + (3+4j).']
};
/* Lo que dice aparcada, mientras se baja por la página. */
const DOCK_TIPS = ['Pulsa una tarjeta y te enseño cómo se usa ese entorno.', 'En Plantillas hay proyectos listos de un clic.', '¿Eres docente? Mira «Para colegios y docentes».', 'Sube y verás los entornos en acción.'];
const IDEAS = ['V = I·R', 'P = V·I', 'Z = R + jX', 'f = 1/2πRC', 'Q = C·V', 'τ = R·C'];

let tipIx = 0;
let bubbleTimer = 0;
let waveTimer = 0;
let gagTimer = 0;
let hopTimer = 0;
/* 'stage' (en la escena), 'sit' (sentada en la placa), 'dock' (aparcada). */
let mode = 'stage';

/* Reinicia una animación de una sola vez quitando y poniendo su clase. */
function replay(cls, ms, timer) {
  if (!mascot || still) return 0;
  clearTimeout(timer);
  mascot.classList.remove(cls);
  void mascot.offsetWidth;
  mascot.classList.add(cls);
  return setTimeout(() => mascot.classList.remove(cls), ms);
}
function mascotWave() { if (mode === 'stage') waveTimer = replay('wave', 1300, waveTimer); }
function mascotHop() { hopTimer = replay('hop', 650, hopTimer); }

/* Modo secreto: sólo con la clave (siete toques seguidos, una pausa de
   un segundo y un toque más). Cada activación saca el siguiente
   vestuario; el fusil electrónico de oro va únicamente con el de
   Heisenberg. */
const OUTFITS = ['heis', 'vaquero', 'radio', 'bigote', 'explorador'];
let outfitIx = 0;
function mascotGag(ms = 9000) {
  if (!mascot) return;
  clearTimeout(gagTimer);
  endFx();
  for (const o of OUTFITS) mascot.classList.remove('gag-' + o);
  const o = OUTFITS[outfitIx++ % OUTFITS.length];
  mascot.classList.add('gag', 'gag-' + o);
  gagTimer = setTimeout(() => mascot.classList.remove('gag', 'gag-' + o), ms);
}

/* La clave, medida por los huecos entre toques y no por relojes fijos
   (cada uno toca a su ritmo): siete toques rápidos —ningún hueco de más
   de 0,75 s—, luego una pausa claramente más larga (al menos 0,65 s y
   1,6 veces el hueco más largo, hasta 4 s) y un toque. Antes de los
   siete tiene que haber otra pausa (o nada): son siete, no nueve. */
let knock = [];
function secretKnock(ts) {
  const prev = knock[knock.length - 1];
  if (prev != null && (ts - prev > 4000 || ts < prev)) knock = [];
  knock.push(ts);
  if (knock.length > 12) knock.shift();
  const n = knock.length;
  if (n < 8) return false;
  const gaps = [];
  for (let i = n - 7; i < n; i++) gaps.push(knock[i] - knock[i - 1]);
  const quick = gaps.slice(0, 6), pause = gaps[6];
  const qmax = Math.max(...quick);
  const need = Math.max(650, qmax * 1.6);
  if (qmax > 750 || pause < need || pause > 4000) return false;
  if (n > 8 && knock[n - 8] - knock[n - 9] < need) return false;
  knock = [];
  return true;
}

function mascotSay(text, ms = 4200) {
  if (!bubble) return;
  clearTimeout(bubbleTimer);
  if (!text) { bubble.hidden = true; return; }
  bubble.textContent = text;
  bubble.hidden = false;
  bubbleTimer = setTimeout(() => { bubble.hidden = true; }, ms);
}

/* Tras un toque, nada de aventuras un rato: si se va volando a mitad de
   la clave secreta, los toques no le llegan. */
let quietUntil = 0;
let lastTap = 0;

if (mascot) {
  mascot.addEventListener('click', ev => {
    const now = ev.timeStamp || performance.now();
    quietUntil = now + 8000;
    activity();
    if (!still) clickyTimer = replay('clicky', 520, clickyTimer);
    if (secretKnock(now)) { mascotSay(null); mascotGag(); lastTap = now; return; }
    if (mode === 'dock') mascotSay(t(DOCK_TIPS[tipIx++ % DOCK_TIPS.length]));
    else {
      const list = TIPS[env] || TIPS.traductor;
      /* La clave del diccionario es la frase en español. */
      mascotSay(t(list[tipIx++ % list.length]));
    }
    /* Un toque suelto a veces le da calambre; en una ráfaga sólo salta. */
    if (mode === 'stage' && now - lastTap > 1500 && Math.random() < 0.15) mascotFx('zap', true);
    else if (!fxBusy) mascotHop();
    lastTap = now;
  });
}

/* ---------- lo que le pasa ----------
   Una cosa a la vez, nunca con el vestuario secreto ni fuera de la
   escena. Duración en ms. */
const FX = {
  zap: 1300, burn: 2800, crazy: 1500, think: 2600, walk: 4400, jet: 6000, dive: 6200, dance: 3600,
  count: 3300, charge: 3000, solder: 3600, scope: 3400, short: 1800, meter: 3400, phasor: 3400,
  panic: 2400, party: 2600, juggle: 3000
};
let fxBusy = false;
let fxKind = '';
let fxTimer = 0;
let fxSpin = 0;
const eyesA = mascot ? [...mascot.querySelectorAll('.mc-eyes-a text')] : [];
const setEyes = (a, b) => { if (eyesA[0]) eyesA[0].textContent = a; if (eyesA[1]) eyesA[1].textContent = b; };

function endFx() {
  clearTimeout(fxTimer);
  clearInterval(fxSpin);
  if (mascot && fxKind) mascot.classList.remove(fxKind, 'jet-fix', 'jet-fail');
  if (wrap) wrap.classList.remove('jet-short');
  setEyes('0', '1');
  fxBusy = false;
  fxKind = '';
}

function mascotFx(kind, force) {
  if (!mascot || still || fxBusy || mode !== 'stage' || document.hidden) return;
  if (mascot.classList.contains('gag')) return;
  if (!force && performance.now() < quietUntil) return;
  fxBusy = true;
  fxKind = kind;
  mascotSay(null);
  mascot.classList.add(kind);
  /* El jetpack: vuela hasta el circuito y se pone a soldar (22 %); al
     50 % el circuito hace un corto, le da la descarga, el jetpack falla y
     sale disparado hasta estrellarse contra la pantalla (64 %). */
  if (kind === 'jet') {
    const sc = scenes[env];
    if (sc) {
      const r = sc.getBoundingClientRect(), m = mascot.getBoundingClientRect();
      if (r.width && m.width) {
        mascot.style.setProperty('--jx', Math.round(r.left + r.width * 0.3 - (m.left + m.width / 2)) + 'px');
        mascot.style.setProperty('--jy', Math.round(r.top + r.height * 0.42 - (m.top + m.height / 2) - 20) + 'px');
      }
    }
    setTimeout(() => { if (fxKind === 'jet') mascot.classList.add('jet-fix'); }, FX.jet * 0.22);
    setTimeout(() => {
      if (fxKind !== 'jet') return;
      mascot.classList.remove('jet-fix');
      mascot.classList.add('jet-fail');
      setEyes('×', '×');
      if (wrap) { wrap.classList.add('jet-short'); setTimeout(() => wrap.classList.remove('jet-short'), 700); }
    }, FX.jet * 0.5);
    setTimeout(() => { if (fxKind === 'jet') crash(); }, FX.jet * 0.64);
  }
  if (kind === 'crazy') {
    /* Los ojos binarios se vuelven locos: cifras y signos al azar. */
    const G = ['0', '1', '?', '#', '%', '@', '$', '&'];
    fxSpin = setInterval(() => setEyes(pick(G), pick(G)), 85);
  }
  if (kind === 'count') {
    /* Cuenta en binario con los ojos: 00, 01, 10, 11… */
    let n = 0;
    setEyes('0', '0');
    fxSpin = setInterval(() => { n = (n + 1) % 4; setEyes(String(n >> 1), String(n & 1)); }, 380);
  }
  if (kind === 'meter') {
    /* El polímetro busca la lectura y se asienta en 9,00. */
    const v = mascot.querySelector('.mc-meter-v');
    let k = 0;
    fxSpin = setInterval(() => {
      k++;
      if (v) v.textContent = k < 14 ? (Math.random() * 12).toFixed(2) : '9.00';
    }, 110);
  }
  if (kind === 'think') {
    const idea = mascot.querySelector('.mc-idea');
    if (idea) idea.textContent = pick(IDEAS);
  }
  fxTimer = setTimeout(() => {
    endFx();
    /* Una descarga fuerte o un corto a veces lo dejan chamuscado. */
    const r = Math.random();
    if (kind === 'zap' && r < 0.4) mascotFx('burn', true);
    else if (kind === 'short') { if (r < 0.35) mascotFx('burn', true); else if (r < 0.7) mascotFx('panic', true); }
  }, FX[kind]);
}
function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

/* ---------- el contexto y el saludo ---------- */
/* Al cambiar de pestaña, unos segundos con lo de ese entorno: los nodos de
   la barriga encendidos, los ojos contando en binario, la corriente al
   doble o las gafas oscuras para analizar. */
const CTX = ['ctx-traductor', 'ctx-digital', 'ctx-simulador', 'ctx-circuitos'];
let ctxTimer = 0, ctxSpin = 0;
function ctxFx(e) {
  if (!mascot || still) return;
  clearTimeout(ctxTimer); clearInterval(ctxSpin);
  mascot.classList.remove(...CTX);
  if (mode !== 'stage' || fxBusy || mascot.classList.contains('gag')) return;
  mascot.classList.add('ctx-' + e);
  if (e === 'digital') {
    let n = 0;
    ctxSpin = setInterval(() => { n = (n + 1) % 4; setEyes(String(n >> 1), String(n & 1)); }, 160);
  }
  ctxTimer = setTimeout(() => {
    clearInterval(ctxSpin);
    mascot.classList.remove(...CTX);
    if (!fxBusy) setEyes('0', '1');
  }, 4200);
}

let helloTimer = 0, tipHover = 0, clickyTimer = 0;
if (mascot && !still) {
  /* Al pasar el ratón: saluda con la mano y se le encienden los nodos;
     si se queda encima, un consejo rápido. */
  mascot.addEventListener('pointerenter', ev => {
    if (ev.pointerType === 'touch' || mode === 'sit' || fxBusy || mascot.classList.contains('gag')) return;
    helloTimer = replay('hello', 1700, helloTimer);
    clearTimeout(tipHover);
    tipHover = setTimeout(() => {
      const list = mode === 'dock' ? DOCK_TIPS : (TIPS[env] || TIPS.traductor);
      mascotSay(t(pick(list.concat(HOVER_TIPS))));
    }, 1400);
  });
  mascot.addEventListener('pointerleave', () => clearTimeout(tipHover));
  /* Parpadeo binario: de vez en cuando «1 0» un momento, o un apagón de
     pantalla CRT. */
  const blink = () => {
    setTimeout(() => {
      if (mode !== 'sit' && !fxBusy && !document.hidden && mascot.classList.length < 4 && !mascot.classList.contains('gag')) {
        if (Math.random() < 0.5) {
          mascot.classList.remove('crt'); void mascot.offsetWidth; mascot.classList.add('crt');
          setTimeout(() => mascot.classList.remove('crt'), 320);
        } else if (!mascot.classList.contains('ctx-digital')) {
          setEyes('1', '0');
          setTimeout(() => { if (!fxBusy && !mascot.classList.contains('ctx-digital')) setEyes('0', '1'); }, 380);
        }
      }
      blink();
    }, 5000 + Math.random() * 5000);
  };
  blink();
}
const HOVER_TIPS = ['¿Sabías que puedes analizar circuitos de corriente alterna con fasores?', 'Pulsa una tarjeta de abajo y te enseño cómo se usa.', 'En Plantillas hay proyectos listos de un clic.'];

/* La grieta del cristal donde se estrella y una sacudida. */
function crash() {
  if (!mascot || mode !== 'stage') return;
  const r = mascot.getBoundingClientRect();
  const k = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  k.setAttribute('class', 'lnd-crack');
  k.setAttribute('viewBox', '-130 -130 260 260');
  k.setAttribute('aria-hidden', 'true');
  let d = '', thin = '';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + Math.random() * 0.5;
    let x = 0, y = 0, path = 'M0 0';
    const L = 70 + Math.random() * 55;
    for (let s = 1; s <= 4; s++) {
      x = Math.cos(a + (Math.random() - 0.5) * 0.5) * L * s / 4;
      y = Math.sin(a + (Math.random() - 0.5) * 0.5) * L * s / 4;
      path += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    d += path + ' ';
  }
  for (const rr of [22, 46]) {
    let path = '';
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2, q = rr + (Math.random() - 0.5) * 8;
      path += (i ? ' L' : 'M') + (Math.cos(a) * q).toFixed(1) + ' ' + (Math.sin(a) * q).toFixed(1);
    }
    thin += path + ' ';
  }
  k.innerHTML = `<circle r="9"/><path d="${d}"/><path class="thin" d="${thin}"/>`;
  k.style.left = (r.left + r.width / 2) + 'px';
  k.style.top = (r.top + r.height / 2) + 'px';
  document.body.appendChild(k);
  setTimeout(() => k.remove(), 2000);
  const hero = document.querySelector('.lnd-hero');
  if (hero) {
    hero.classList.remove('lnd-shake'); void hero.offsetWidth; hero.classList.add('lnd-shake');
    setTimeout(() => hero.classList.remove('lnd-shake'), 420);
  }
}


/* De vez en cuando, sin motivo, hace algo. Sobre todo cosas de
   electrónica —el polímetro, el osciloscopio, la batería, el soldador, los
   malabares con una resistencia, un condensador y un integrado—, que son
   casi tres de cada cuatro; las aventuras grandes (jetpack, ola) son las
   menos frecuentes. Con el circuito funcionando (paso 5) a veces baila. */
const IDLE = [
  ['count', 14], ['charge', 14], ['solder', 14], ['scope', 16], ['meter', 16], ['phasor', 10], ['short', 8],
  ['juggle', 14], ['think', 8], ['crazy', 4], ['zap', 4], ['walk', 6], ['jet', 6], ['dive', 6], ['panic', 3]
];
let lastIdle = '';
function pickIdle() {
  if (wrap && wrap.dataset.step === '5' && Math.random() < 0.18) return 'dance';
  const pool = IDLE.filter(([k]) => k !== lastIdle);
  const total = pool.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of pool) { if ((r -= w) < 0) return (lastIdle = k); }
  return 'think';
}

/* ---------- sentarse, dormirse, aparcarse ---------- */
let lastAct = performance.now();
let sitAt = 0;
let moveTimer = 0;

function activity() {
  lastAct = performance.now();
  if (mode === 'sit') stand();
}

/* Se sienta en el borde de arriba de la ventana del producto (que
   enseña el circuito): el culo de la mascota está en y = 104 de su
   dibujo, que empieza en −30 y mide 176. */
function sitTarget() {
  const win = wrap && wrap.querySelector('.lnd-win');
  if (!win || !mascot) return null;
  const r = win.getBoundingClientRect();
  const m = mascot.getBoundingClientRect();
  if (!r.width || !m.width) return null;
  const k = m.width / 176;
  const last = tabs && tabs.lastElementChild, pz = pauseBtn;
  let tx = r.left + 0.86 * r.width;
  if (last && pz) {
    const a = last.getBoundingClientRect().right, b = pz.getBoundingClientRect().left;
    if (b - a > 40) tx = (a + b) / 2;
  }
  return { x: tx - (m.left + m.width / 2), y: r.top - (m.top + (104 + 30) * k) + 2 };
}

function sit() {
  if (!mascot || mode !== 'stage' || fxBusy || mascot.classList.contains('gag')) return;
  const to = sitTarget();
  if (!to) return;
  mode = 'sit';
  sitAt = performance.now();
  mascotSay(null);
  mascot.style.setProperty('--sx', to.x.toFixed(1) + 'px');
  mascot.style.setProperty('--sy', to.y.toFixed(1) + 'px');
  mascot.classList.add('sit', 'moving');
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => { mascot.classList.remove('moving'); mascot.classList.add('seated'); }, 1500);
}

function stand() {
  if (!mascot || mode !== 'sit') return;
  mode = 'stage';
  mascot.classList.remove('seated', 'nap');
  mascot.classList.add('moving');
  mascot.classList.remove('sit');
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => mascot.classList.remove('moving'), 1300);
  quietUntil = performance.now() + 4000;
}

/* Aparcada: pequeña, abajo a la izquierda, sin aventuras. */
function dock(on) {
  if (!mascot) return;
  if (on && mode !== 'dock') {
    if (mode === 'sit') { mascot.classList.remove('sit', 'seated', 'nap', 'moving'); clearTimeout(moveTimer); }
    endFx();
    mode = 'dock';
    mascotSay(null);
    mascot.classList.add('docked');
  } else if (!on && mode === 'dock') {
    mode = 'stage';
    mascotSay(null);
    mascot.classList.remove('docked');
    quietUntil = performance.now() + 3000;
  }
}

if (mascot && !still) {
  const idle = () => {
    setTimeout(() => {
      if (mode === 'stage' && visible && !document.hidden) mascotFx(pickIdle());
      idle();
    }, 6000 + Math.random() * 7000);
  };
  idle();
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, activity, { passive: true }));
  /* El ratón cuenta como actividad, pero de uno en uno por segundo. */
  let mvAt = 0;
  addEventListener('pointermove', () => { const n = performance.now(); if (n - mvAt > 1000) { mvAt = n; activity(); } }, { passive: true });
  setInterval(() => {
    const now = performance.now();
    if (mode === 'stage' && visible && !document.hidden && !fxBusy && now - lastAct > 20000) sit();
    else if (mode === 'sit' && now - sitAt > 26000 && !mascot.classList.contains('nap')) mascot.classList.add('nap');
  }, 2000);
  addEventListener('resize', () => {
    if (mode !== 'sit') return;
    mascot.classList.remove('sit', 'seated'); void mascot.offsetWidth;
    const to = sitTarget();
    if (!to) return;
    mascot.style.setProperty('--sx', to.x.toFixed(1) + 'px');
    mascot.style.setProperty('--sy', to.y.toFixed(1) + 'px');
    mascot.classList.add('sit', 'seated');
  });
}

/* Asa para las sondas (como `window.__bwide` del Arduino): lanzar una
   animación o un estado concreto sin esperar al azar. */
window.__bwMascot = {
  fx: k => mascotFx(k, true), gag: () => mascotGag(), sit: () => sit(), stand: () => stand(),
  mode: () => mode, knock: ts => secretKnock(ts)
};

/* Los ojos siguen al ratón (un par de píxeles, nada más). La caja de la
   mascota se mide una vez por fotograma como mucho, no en cada evento. */
let mRect = null;
const dropRect = () => { mRect = null; };
addEventListener('scroll', dropRect, { passive: true });
addEventListener('resize', dropRect);
function mascotLook(x, y) {
  if (!mascot) return;
  const r = mRect || (mRect = mascot.getBoundingClientRect());
  const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, d / 260);
  mascot.style.setProperty('--ex', (dx / d * 3 * k).toFixed(2) + 'px');
  mascot.style.setProperty('--ey', (dy / d * 2.2 * k).toFixed(2) + 'px');
}

/* ---------- 3 · visibilidad del héroe ---------- */
if (wrap) {
  if (pauseBtn) pauseBtn.addEventListener('click', () => { activity(); setPaused(!paused); });
  if (tabs) tabs.addEventListener('click', ev => {
    const b = ev.target.closest('[data-env]');
    if (b) choose(b.dataset.env);
  });
  /* Flechas sobre las pestañas, como cualquier lista de pestañas. */
  if (tabs) tabs.addEventListener('focusin', () => {
    if (!auto) return;
    auto = false;
    stop(); showStep(5); setReal(true); setPaused(true, true);
  });
  if (tabs) tabs.addEventListener('keydown', ev => {
    const k = { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' }[ev.key];
    if (!k) return;
    const cur = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.env : env;
    const i = Math.max(0, ENVS.indexOf(cur));
    const e = k === 'first' ? ENVS[0] : k === 'last' ? ENVS[ENVS.length - 1] : ENVS[(i + k + ENVS.length) % ENVS.length];
    choose(e);
    const b = tabs.querySelector(`[data-env="${e}"]`);
    if (b) b.focus();
    ev.preventDefault();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stop(); showStep(5); } else if (visible) cycle();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      document.documentElement.classList.toggle('lnd-hero-off', !visible);
      dispatchEvent(new CustomEvent('bw-hero', { detail: { on: visible } }));
      dock(!visible);
      mRect = null;
      if (visible && !running) cycle();
      if (!visible) stop();
    }, { threshold: 0.12 }).observe(wrap);
  }
}

if (tryLink) tryLink.addEventListener('click', ev => {
  if (env !== 'digital') return;
  ev.preventDefault();
  openTemplates('digital');
});
function openTemplates(envKey, mode = 'templates') {
  const b = $('btnTemplates');
  if (b) b.click();
  const m = document.querySelector(`#tplMode [data-mode="${mode}"]`);
  if (m) m.click();
  if (envKey) { const f = document.querySelector(`#tplEnv [data-env="${envKey}"]`); if (f) f.click(); }
}

/* ---------- 4 · los ojos, la luz del ratón y la onda del botón ----------
   La mascota mira al ratón y un foco de luz del color del tema lo sigue por
   la página (`.lnd-spot`, con transform: no repinta nada). Sin imán ni
   paralaje: la portada no se mueve sola detrás del ratón. */
const play = $('btnPlay');
const spot = document.querySelector('.lnd-spot');
if (!still) {
  let mx = 0, my = 0, queued = false;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    mx = e.clientX; my = e.clientY;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (spot) spot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      if (mode !== 'sit') mascotLook(mx, my);
    });
  }, { passive: true });
  if (play) {
    play.addEventListener('pointerdown', e => {
      const r = play.getBoundingClientRect();
      const s = document.createElement('span');
      s.className = 'lnd-ripple';
      s.setAttribute('aria-hidden', 'true');
      s.style.left = (e.clientX - r.left) + 'px';
      s.style.top = (e.clientY - r.top) + 'px';
      play.appendChild(s);
      setTimeout(() => s.remove(), 700);
    });
  }
}

/* ---------- 5 · «Empezar»: la vista previa de cada entorno ----------
   Con el menú abierto, a su derecha sale el entorno por el que pasa el
   ratón: sus capturas pasando solas, su nombre y una frase. Nada de
   explicaciones largas: vende la imagen. La mascota se asoma encima,
   cambia de modo (suelda, cuenta en binario, osciloscopio, fasores) y lo
   dice con una etiqueta. La entrada que se está viendo se tiñe con el
   color de su entorno desde el primer paso del ratón. */
const PEEK = {
  traductor: { t: 'Traductor de esquemático', tag: 'Dibujas el esquema. Te lo devolvemos montado.', mode: ['solder', 'Modo Traductor'] },
  digital: { t: 'Electrónica digital', tag: 'De la tabla de verdad a chips reales.', mode: ['count', 'Modo Digital'] },
  simulador: { t: 'Simulador de circuitos', tag: 'Mira la corriente antes de encender nada.', mode: ['scope', 'Modo Simulador'] },
  circuitos: { t: 'Análisis de circuitos', tag: 'Circuitos 1 y 2, resueltos y explicados.', mode: ['phasor', 'Modo Circuitos'] },
  plantillas: { t: 'Plantillas', tag: 'Empieza con algo que ya funciona.', mode: ['think', 'Modo Plantillas'] }
};
const shotsOf = k => (k === 'plantillas' ? ENVS.map(e => `img/home/${e}.jpg`) : [1, 2, 3].map(n => `img/home/guia/${k}-${n}.jpg`)).map(s => themedShot(s));
const menu = $('lndMenu');
const peek = $('lndPeek');
if (menu && peek) {
  const guideHost = $('lndPeekGuide');
  const card = $('lndPeekCard');
  const img = $('lndPeekImg');
  const img2 = $('lndPeekImg2');
  const modeEl = $('lndPeekMode');
  const body = card ? card.querySelector('.lnd-peek-body') : null;
  const items = [...menu.querySelectorAll('[data-peek]')];
  let guide = null;
  let current = '';
  let modeSpin = 0, swapT = 0, nextT = 0, slideT = 0, slide = 0;

  /* La mascota guía es una copia de la de la escena (así lleva el
     accesorio del tema), sin sus degradados: las referencias url(#…)
     siguen apuntando a los de la original. */
  function buildGuide() {
    if (guide || !mascot || !guideHost) return;
    const sv = mascot.querySelector('svg');
    if (!sv) return;
    const c = sv.cloneNode(true);
    c.querySelectorAll('defs').forEach(d => d.remove());
    c.removeAttribute('id');
    guide = document.createElement('span');
    guide.className = 'lnd-mascot mc-guide';
    guide.appendChild(c);
    guideHost.appendChild(guide);
  }

  function place(item) {
    if (!item) return;
    const r = item.getBoundingClientRect();
    const h = peek.offsetHeight || 420;
    /* La mascota (arriba del panel) queda a la altura de la entrada y
       la señala; el panel no se sale de la pantalla. */
    const y = Math.max(12, Math.min(innerHeight - h - 12, r.top + r.height / 2 - 76));
    peek.style.setProperty('--py', y.toFixed(0) + 'px');
  }

  function setMode(key) {
    if (!guide) return;
    clearInterval(modeSpin);
    for (const p of Object.values(PEEK)) guide.classList.remove(p.mode[0]);
    const [cls, name] = PEEK[key].mode;
    guide.classList.add(cls);
    if (modeEl) modeEl.textContent = t(name);
    const eyes = [...guide.querySelectorAll('.mc-eyes-a text')];
    const set = (a, b) => { if (eyes[0]) eyes[0].textContent = a; if (eyes[1]) eyes[1].textContent = b; };
    set('0', '1');
    if (cls === 'count' && !still) {
      let n = 0;
      modeSpin = setInterval(() => { n = (n + 1) % 4; set(String(n >> 1), String(n & 1)); }, 520);
    }
    if (cls === 'think') { const idea = guide.querySelector('.mc-idea'); if (idea) idea.textContent = 'V = I·R'; }
  }

  /* Una captura nueva entra encima con un fundido y después pasa a ser
     la de abajo: nunca se ve un hueco. */
  function crossTo(src) {
    if (!img) return;
    clearTimeout(nextT);
    if (!img2 || still) { img.src = src; return; }
    img2.src = src;
    img2.classList.remove('on'); void img2.offsetWidth; img2.classList.add('on');
    nextT = setTimeout(() => { img.src = src; img2.classList.remove('on'); }, 700);
  }
  function slides(key) {
    clearInterval(slideT);
    slide = 0;
    const list = shotsOf(key);
    if (still) return;
    slideT = setInterval(() => { slide = (slide + 1) % list.length; crossTo(list[slide]); }, 2800);
  }

  function show(key, item) {
    const p = PEEK[key];
    if (!p) return;
    for (const it of items) it.classList.toggle('is-peek', it === item);
    if (key !== current) {
      const first = !current;
      current = key;
      peek.dataset.env = key;
      setMode(key);
      clearTimeout(swapT);
      const fill = () => {
        $('lndPeekTitle').textContent = t(p.t);
        $('lndPeekWhat').textContent = t(p.tag);
      };
      if (body && !still && !first) {
        body.classList.add('fade');
        swapT = setTimeout(() => { fill(); body.classList.remove('fade'); }, 280);
      } else fill();
      if (first) { if (img) img.src = shotsOf(key)[0]; } else crossTo(shotsOf(key)[0]);
      slides(key);
      if (guide && !still) { guide.classList.remove('hop'); void guide.offsetWidth; guide.classList.add('hop'); }
    }
    if (item) place(item);
  }

  /* Intención: sólo cambia si el ratón se queda un momento en la entrada,
     no al cruzar el menú de arriba abajo. */
  let hoverT = 0;
  for (const it of items) {
    const go = () => show(it.dataset.peek, it);
    it.addEventListener('pointerenter', () => { clearTimeout(hoverT); hoverT = setTimeout(go, 140); });
    it.addEventListener('pointerleave', () => clearTimeout(hoverT));
    it.addEventListener('focus', go);
  }
  /* Pulsar la vista previa es pulsar su entrada del menú. */
  if (card) card.addEventListener('click', () => {
    const it = items.find(i => i.dataset.peek === current);
    if (it) it.click();
  });

  const wide = () => innerWidth >= 980;
  let hideT = 0;
  const sync = () => {
    const open = menu.classList.contains('open');
    clearTimeout(hideT);
    if (open && wide()) {
      buildGuide();
      current = '';
      peek.hidden = false;
      const first = items.find(i => i.dataset.peek === env) || items[0];
      show(first.dataset.peek, first);
      requestAnimationFrame(() => { place(first); peek.classList.add('show'); });
    } else {
      peek.classList.remove('show');
      clearInterval(modeSpin); clearInterval(slideT); clearTimeout(nextT);
      for (const it of items) it.classList.remove('is-peek');
      hideT = setTimeout(() => { if (!menu.classList.contains('open')) peek.hidden = true; }, still ? 0 : 260);
    }
  };
  new MutationObserver(sync).observe(menu, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => { if (menu.classList.contains('open')) sync(); });
}

/* ---------- 6 · guía de entornos: un recorrido por la captura ----------
   Cada entorno enseña tres pasos con su captura real. Encima de cada
   captura hay unos puntos que señalan lo que importa; se encienden uno
   tras otro con su rótulo y, al pasar el ratón (o el foco), se enciende
   el que se toca. Los pasos avanzan solos; pulsar uno lo elige y tener el
   ratón encima de la captura detiene la cuenta.
   Posición de cada punto: [x %, y %, rótulo] sobre la captura. */
const HOTS = {
  'traductor-1': [[32, 35, 'Dibuja como en el cuaderno'], [74, 91, 'La revisión avisa de lo que falta']],
  'traductor-2': [[54, 56, 'Cada pieza en su agujero'], [7, 61, 'Rieles y cables sin cruces'], [6, 17, 'Guía de montaje paso a paso']],
  'traductor-3': [[31, 58, 'Gira la placa en 3D'], [42, 49, 'La polaridad, marcada']],
  'digital-1': [[30, 33, 'La tabla de verdad'], [20, 87, 'La expresión mínima, al momento'], [78, 27, 'Te avisa si algo no cuadra']],
  'digital-2': [[47, 63, 'Las compuertas se dibujan solas'], [8, 55, 'Compuertas, entradas y salidas'], [24, 24, 'Elige el integrado: 74LS00, 74LS08…']],
  'digital-3': [[33, 54, 'Integrados 74xx reales en la placa'], [88, 40, 'Cada chip con su patillaje'], [63, 79, 'El esquema, sincronizado']],
  'simulador-1': [[47, 31, 'Tensión y corriente de cada pieza'], [25, 44, 'La corriente se mueve por el cable'], [88, 42, 'La tensión de cada nodo']],
  'simulador-2': [[43, 58, 'El mismo circuito, montado'], [38, 69, 'El LED se enciende de verdad']],
  'simulador-3': [[42, 81, 'Osciloscopio de dos canales'], [47, 33, 'La carga de un condensador']],
  'circuitos-1': [[39, 37, 'R, L, C o una impedancia Z = R + jX'], [26, 54, 'Fuente de alterna con su fasor'], [86, 40, 'V, I, Z y S de cada pieza']],
  'circuitos-2': [[37, 55, 'El diagrama fasorial'], [66, 36, 'Enciende o apaga cada fasor']],
  'circuitos-3': [[33, 40, 'Calculadora de fasores'], [62, 28, 'La impedancia de un elemento'], [87, 77, 'Thévenin desde cualquier pieza']]
};
const GDUR = 6500;
let gTimer = 0;
let gArt = null;
let gIx = 0;
let hotT = 0;
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = x => String(x).replace(/[&<>"]/g, c => ESC[c]);
function buildHots(art) {
  if (!art || art.dataset.hots) return;
  art.dataset.hots = '1';
  for (const im of art.querySelectorAll('.lnd-gimgs img')) {
    const m = (im.getAttribute('src') || '').match(/([a-z]+-\d)\.jpg$/);
    const list = (m && HOTS[m[1]]) || [];
    const layer = document.createElement('div');
    layer.className = 'lnd-hots';
    layer.dataset.g = im.dataset.g;
    layer.innerHTML = list.map(([x, y, txt], k) => {
      const side = (x > (innerWidth < 900 ? 48 : 62) ? ' left' : '') + (y > 78 ? ' up' : '');
      return `<button type="button" class="lnd-hot${side}" style="left:${x}%;top:${y}%" data-k="${k}" aria-label="${esc(t(txt))}">` +
        `<span class="lnd-hot-dot" aria-hidden="true"></span><span class="lnd-hot-tip" aria-hidden="true">${esc(t(txt))}</span></button>`;
    }).join('');
    im.parentNode.appendChild(layer);
  }
}
/* Enciende los puntos del paso uno tras otro. */
function litHots(art, n) {
  clearTimeout(hotT);
  const layer = art.querySelector(`.lnd-hots[data-g="${n}"]`);
  for (const l of art.querySelectorAll('.lnd-hots')) l.classList.toggle('on', l === layer);
  if (!layer) return;
  const hots = [...layer.querySelectorAll('.lnd-hot')];
  hots.forEach(h => h.classList.remove('lit'));
  if (still) { hots.forEach(h => h.classList.add('lit')); return; }
  let k = 0;
  const step = () => {
    hots.forEach((h, i) => h.classList.toggle('lit', i === k));
    k++;
    if (k < hots.length) hotT = setTimeout(step, Math.min(2000, (GDUR - 900) / hots.length));
  };
  hotT = setTimeout(step, 700);
}
function showGStep(art, n) {
  gIx = n;
  buildHots(art);
  let title = '';
  for (const b of art.querySelectorAll('.lnd-gsteps [data-g]')) {
    const on = Number(b.dataset.g) === n;
    b.setAttribute('aria-pressed', String(on));
    if (on) { const bt = b.querySelector('b'); title = bt ? bt.textContent : ''; }
  }
  for (const im of art.querySelectorAll('.lnd-gimgs img')) im.classList.toggle('on', Number(im.dataset.g) === n);
  const total = art.querySelectorAll('.lnd-gimgs img').length || 3;
  const cn = art.querySelector('.lnd-gcap-n'), ct = art.querySelector('.lnd-gcap-t');
  if (cn) cn.textContent = `0${n + 1} / 0${total}`;
  if (ct) ct.textContent = title;
  litHots(art, n);
}
/* Los pasos cambian a mano: el que lee decide. */
function startSteps(art) {
  gArt = art;
  if (!art) return;
  showGStep(art, 0);
}

const guideBox = $('lndGuide');
const gtabs = document.querySelector('.lnd-show-tabs');
if (guideBox) {
  const cards = [...document.querySelectorAll('.lnd-env[data-env]')];
  const select = (e, focusTab) => {
    for (const art of guideBox.querySelectorAll('.lnd-guide-env')) art.hidden = art.dataset.env !== e;
    if (gtabs) for (const b of gtabs.querySelectorAll('[data-env]')) {
      const on = b.dataset.env === e;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on) revealTab(gtabs, b);
      if (on && focusTab) b.focus({ preventScroll: focusTab === 'quiet' });
    }
    for (const c of cards) c.classList.toggle('is-open', c.dataset.env === e);
    guideBox.dataset.env = e;
    startSteps(guideBox.querySelector(`.lnd-guide-env[data-env="${e}"]`));
  };
  if (gtabs) {
    gtabs.addEventListener('click', ev => {
      const b = ev.target.closest('[data-env]');
      if (b) select(b.dataset.env);
    });
    gtabs.addEventListener('keydown', ev => {
      const k = { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' }[ev.key];
      if (!k) return;
      const i = ENVS.indexOf(guideBox.dataset.env || 'traductor');
      const e = k === 'first' ? ENVS[0] : k === 'last' ? ENVS[ENVS.length - 1] : ENVS[(i + k + ENVS.length) % ENVS.length];
      select(e, true);
      ev.preventDefault();
    });
  }
  /* Una tarjeta de entorno enseña su recorrido aquí abajo (Ctrl, ⌘ o el
     botón central la abren en otra pestaña, como un enlace normal). */
  const show = $('como-funciona');
  for (const c of cards) {
    c.addEventListener('click', ev => {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button === 1) return;
      ev.preventDefault();
      select(c.dataset.env, 'quiet');
      if (show) show.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    });
  }
  /* Tocar (o enfocar) un punto lo enciende y para la secuencia. */
  const touchHot = ev => {
    const h = ev.target.closest && ev.target.closest('.lnd-hot');
    if (!h) return;
    clearTimeout(hotT);
    for (const o of h.parentNode.querySelectorAll('.lnd-hot')) o.classList.toggle('lit', o === h);
  };
  guideBox.addEventListener('pointerover', touchHot);
  guideBox.addEventListener('focusin', touchHot);
  guideBox.addEventListener('click', ev => {
    if (ev.target.closest('.lnd-hot')) { touchHot(ev); return; }
    const a = ev.target.closest('a[href="#plantillas"]');
    if (a) {
      /* Desde la guía de un entorno, el selector ya filtrado por ése. */
      ev.preventDefault();
      openTemplates(guideBox.dataset.env || 'all');
      return;
    }
    const b = ev.target.closest('.lnd-gsteps [data-g]');
    if (!b) return;
    const art = b.closest('.lnd-guide-env');
    gArt = art;
    showGStep(art, Number(b.dataset.g));
  });
  select('traductor');
  /* Al llegar a la sección, los puntos de la captura se encienden de nuevo. */
  if (show && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting && gArt) litHots(gArt, gIx);
    }, { threshold: 0.35 }).observe(show);
  }
}

/* ---------- 7 · barra de secciones, atajos y pie ---------- */
const secnav = $('lndSecnav');
const head = document.querySelector('.lnd-head');
if (secnav && 'IntersectionObserver' in window) {
  /* La marca pequeña aparece cuando la cabecera ya no se ve. */
  if (head) new IntersectionObserver(([en]) => secnav.classList.toggle('is-stuck', !en.isIntersecting)).observe(head);
  /* «Empezar» en la barra, sólo cuando el de la portada no se ve. */
  if (play) new IntersectionObserver(([en]) => secnav.classList.toggle('show-go', !en.isIntersecting)).observe(play);
  /* La sección en la que se está queda marcada. */
  const links = [...secnav.querySelectorAll('a[href^="#"]:not(.lnd-secnav-brand)')];
  const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const hero = $('inicio');
  if (hero) new IntersectionObserver(entries => {
    for (const en of entries) if (en.isIntersecting) for (const a of links) a.removeAttribute('aria-current');
  }, { rootMargin: '-45% 0px -50% 0px' }).observe(hero);
  for (const id of byId.keys()) {
    const sec = document.getElementById(id);
    if (sec) new IntersectionObserver(entries => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        for (const a of links) a.removeAttribute('aria-current');
        byId.get(id).setAttribute('aria-current', 'location');
      }
    }, { rootMargin: '-45% 0px -50% 0px' }).observe(sec);
  }
}
const click = id => { const b = $(id); if (b) b.click(); };
const secGo = $('lndSecGo');
if (secGo) secGo.addEventListener('click', () => click('btnPlay'));
document.addEventListener('click', ev => {
  const el = ev.target.closest && ev.target.closest('[data-open-menu],[data-open-info],[data-open-about]');
  if (!el) return;
  ev.preventDefault();
  if (el.hasAttribute('data-open-menu')) click('btnPlay');
  else if (el.hasAttribute('data-open-info')) click('btnInfo');
  else click('btnAbout');
});
const schoolContact = $('btnSchoolContact');
if (schoolContact) schoolContact.addEventListener('click', () => click('btnInfo'));
const challenges = $('btnChallengesMain');
if (challenges) challenges.addEventListener('click', () => openTemplates(null, 'challenges'));
/* El idioma, también desde el pie. */
const langBtns = [...document.querySelectorAll('.lnd-foot-lang [data-lang]')];
const syncLang = () => {
  const cur = (document.documentElement.getAttribute('lang') || 'es').slice(0, 2);
  for (const b of langBtns) b.setAttribute('aria-pressed', String(b.dataset.lang === cur));
};
for (const b of langBtns) b.addEventListener('click', () => { setLang(b.dataset.lang); syncLang(); });
syncLang();
new MutationObserver(syncLang).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

/* ---------- 8 · arranque ----------
   Al final: setEnv() usa la mascota, declarada más arriba. */
if (wrap) { setEnv('traductor'); cycle(); }
