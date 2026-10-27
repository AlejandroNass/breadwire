/* ============================================================
   Portada viva · plan 09 · IF-01 (segunda versión, 26 oct)
   ------------------------------------------------------------
   · Tres entornos que rotan: titular, resumen, escena, pastillas de
     pasos y el enlace «Probar con un ejemplo» cambian juntos. Pulsar el
     titular (o una pestaña) pasa al entorno que toca.
   · Cada escena cuenta su historia en cinco pasos (clases on1…on5); el
     contenedor lleva `data-step`, que es lo que mira la mascota.
   · La mascota reacciona a cada paso, saluda al cambiar de entorno y, si
     se la pulsa, dice algo útil.
   · Fondo de huecos con pulsos de corriente, foco que sigue al ratón e
     imán del botón Empezar.
   · Guía de entornos: una tarjeta explica su entorno en vez de saltar.

   RENDIMIENTO (la primera versión iba a tirones):
     · la rejilla del fondo es una imagen CSS fija; el lienzo sólo pinta
       los pulsos, a 30 fps y sin multiplicar por la densidad de píxeles;
     · el foco del ratón se mueve con `transform` (no repinta nada);
     · todo se para con la pestaña oculta o con el héroe fuera de la
       vista, y con movimiento reducido no se anima nada.
   La regla de siempre: el HTML nace con la escena TERMINADA y el texto
   visible; aquí sólo se anima si se puede animar.
   ============================================================ */

import { t } from './i18n.js';

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

/* ---------- 1 · entornos y escenas ---------- */
const ENVS = ['traductor', 'digital', 'simulador', 'circuitos'];
const TRY = {
  traductor: 'index.html?ejemplo=led&ir=3d',
  digital: 'digital.html',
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

function stop() { timers.forEach(clearTimeout); timers = []; running = false; }

function showStep(n) {
  const sv = scenes[env];
  if (sv) for (let i = 1; i <= 5; i++) sv.classList.toggle('on' + i, i <= n);
  if (wrap) wrap.dataset.step = String(n);
  /* Al cablear a veces se lleva una descarga; al empezar, piensa. */
  if (running && n === 4 && Math.random() < 0.3) mascotFx('zap');
  else if (running && n === 1 && Math.random() < 0.25) mascotFx('think');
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
    b.setAttribute('aria-selected', String(b.dataset.env === env));
  }
  if (tryLink) tryLink.setAttribute('href', TRY[env]);
  mascotSay(null);
  mascotWave();
}

function cycle() {
  stop();
  if (still || document.hidden || !visible) { showStep(5); return; }
  running = true;
  const sv = scenes[env];
  /* Volver al paso 0 SIN transiciones: si no, se «desdibuja» marcha atrás. */
  if (sv) {
    sv.classList.add('reset');
    showStep(0);
    sv.getBoundingClientRect();
    sv.classList.remove('reset', 'out');
  }
  for (const [n, t] of STEPS) timers.push(setTimeout(() => showStep(n), t));
  timers.push(setTimeout(() => { if (sv) sv.classList.add('out'); }, CYCLE - 450));
  timers.push(setTimeout(() => { if (sv) sv.classList.remove('out'); next(); }, CYCLE));
}

function next() {
  setEnv(ENVS[(ENVS.indexOf(env) + 1) % ENVS.length]);
  cycle();
}

function choose(e) {
  if (e === env && running) return;
  setEnv(e);
  cycle();
}

if (wrap) {
  const lead = $('lndLead');
  if (lead) lead.addEventListener('click', next);
  if (tabs) tabs.addEventListener('click', ev => {
    const b = ev.target.closest('[data-env]');
    if (b) choose(b.dataset.env);
  });
  /* Flechas sobre las pestañas, como cualquier lista de pestañas. */
  if (tabs) tabs.addEventListener('keydown', ev => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    const i = ENVS.indexOf(env) + (ev.key === 'ArrowRight' ? 1 : -1);
    const e = ENVS[(i + ENVS.length) % ENVS.length];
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
      if (visible && !running) cycle();
      if (!visible) stop();
    }, { threshold: 0.15 }).observe(wrap);
  }
}

/* ---------- 2 · la mascota ---------- */
const mascot = $('lndMascot');
const bubble = $('lndBubble');
const TIPS = {
  traductor: ['¡Hola! Pulsa el titular para ver otro entorno.', 'Tú dibujas el esquema; yo te digo dónde va cada cable.', 'Prueba con un ejemplo: sale montado en 3D.'],
  digital: ['Escribe una tabla de verdad y la monto con chips de verdad.', 'Hay retos con corrección automática en Plantillas.', 'También programo un Arduino, con bloques o con código.'],
  simulador: ['Pulsa «Corriente» en el simulador y verás cómo se mueve.', 'Con el osciloscopio ves la carga de un condensador.', 'El polímetro mide tensión, corriente y resistencia.'],
  circuitos: ['En alterna cada pieza es una impedancia: Z = R + jX.', 'Pulsa un nodo y te doy su equivalente de Thévenin.', 'La calculadora entiende 10∠30 + (3+4j).']
};
let tipIx = 0;
let bubbleTimer = 0;
let waveTimer = 0;
let gagTimer = 0;
let hopTimer = 0;
let clicks = [];

/* Reinicia una animación de una sola vez quitando y poniendo su clase. */
function replay(cls, ms, timer) {
  if (!mascot || still) return 0;
  clearTimeout(timer);
  mascot.classList.remove(cls);
  void mascot.offsetWidth;
  mascot.classList.add(cls);
  return setTimeout(() => mascot.classList.remove(cls), ms);
}
function mascotWave() { waveTimer = replay('wave', 1300, waveTimer); }
function mascotHop() { hopTimer = replay('hop', 650, hopTimer); }

/* Modo secreto: sólo con la clave (siete toques seguidos, un segundo
   de pausa y un toque más). Cada activación saca el siguiente vestuario;
   el fusil electrónico de oro va únicamente con el de Heisenberg. */
const OUTFITS = ['heis', 'vaquero', 'radio', 'bigote', 'explorador'];
let outfitIx = 0;
function mascotGag(ms = 9000) {
  if (!mascot) return;
  clearTimeout(gagTimer);
  for (const o of OUTFITS) mascot.classList.remove('gag-' + o);
  const o = OUTFITS[outfitIx++ % OUTFITS.length];
  mascot.classList.add('gag', 'gag-' + o);
  gagTimer = setTimeout(() => mascot.classList.remove('gag', 'gag-' + o), ms);
}
/* La clave: 7 toques con menos de 0,7 s entre ellos, una pausa de entre
   0,9 y 3 s, y un toque. */
function secretKnock(now) {
  const prev = clicks;
  clicks = prev.concat(now).slice(-9);
  if (prev.length < 7) return false;
  const seven = prev.slice(-7);
  const quick = seven.every((t, i) => i === 0 || t - seven[i - 1] < 700);
  const before = prev[prev.length - 8];
  const exact = before == null || seven[0] - before >= 700;
  const pause = now - seven[6];
  if (quick && exact && pause >= 900 && pause <= 3000) { clicks = []; return true; }
  return false;
}

function mascotSay(text) {
  if (!bubble) return;
  clearTimeout(bubbleTimer);
  if (!text) { bubble.hidden = true; return; }
  bubble.textContent = text;
  bubble.hidden = false;
  bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 4200);
}

if (mascot) {
  mascot.addEventListener('click', () => {
    const list = TIPS[env] || TIPS.traductor;
    /* La clave del diccionario es la frase en español. */
    mascotSay(t(list[tipIx++ % list.length]));
    if (Math.random() < 0.18) mascotFx('zap'); else mascotHop();
    if (secretKnock(Date.now())) { mascotSay(null); mascotGag(); }
  });
}

/* ---------- lo que le pasa ----------
   Una cosa a la vez y nunca durante el sombrero. Duración en ms. */
const FX = { zap: 1300, burn: 2800, crazy: 1500, think: 2600, walk: 4400, jet: 4200, dive: 6200, dance: 3600 };
let fxBusy = false;
let fxTimer = 0;
function mascotFx(kind) {
  if (!mascot || still || fxBusy || mascot.classList.contains('gag') || mascot.classList.contains('nap') || document.hidden) return;
  fxBusy = true;
  mascotSay(null);
  mascot.classList.add(kind);
  /* El jetpack se estrella contra la pantalla al 62 % del vuelo. */
  if (kind === 'jet') setTimeout(crash, FX.jet * 0.62);
  /* El buceo abre el mar y lo cierra antes de salir. */
  if (kind === 'dive' && wrap) {
    seaBuild();
    wrap.classList.add('diving');
    setTimeout(() => wrap.classList.remove('diving'), FX.dive * 0.86);
  }
  let spin = 0;
  if (kind === 'crazy') {
    /* Los ojos binarios se vuelven locos: cifras y signos al azar. */
    const eyes = mascot.querySelectorAll('.mc-eyes-a text');
    const G = ['0', '1', '?', '#', '%', '@', '$', '&'];
    spin = setInterval(() => eyes.forEach(e => { e.textContent = G[(Math.random() * G.length) | 0]; }), 85);
  }
  fxTimer = setTimeout(() => {
    clearInterval(spin);
    if (kind === 'crazy') {
      const eyes = mascot.querySelectorAll('.mc-eyes-a text');
      if (eyes[0]) eyes[0].textContent = '0';
      if (eyes[1]) eyes[1].textContent = '1';
    }
    mascot.classList.remove(kind);
    fxBusy = false;
    /* Una descarga fuerte a veces lo deja chamuscado. */
    if (kind === 'zap' && Math.random() < 0.45) mascotFx('burn');
  }, FX[kind]);
}
/* Asa para las sondas (como `window.__bwide` del Arduino): lanzar una
   animación concreta sin esperar al azar. */
window.__bwMascot = { fx: k => mascotFx(k), gag: () => mascotGag() };

/* La grieta del cristal donde se estrella y una sacudida. */
function crash() {
  if (!mascot) return;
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

/* El mar de ceros y unos: se crea la primera vez que hace falta. */
let sea = null;
function seaBuild() {
  if (sea || !wrap) return;
  sea = document.createElement('div');
  sea.className = 'lnd-sea';
  sea.setAttribute('aria-hidden', 'true');
  let cols = '';
  for (let c = 0; c < 16; c++) {
    let txt = '';
    for (let r = 0; r < 26; r++) txt += (Math.random() < 0.5 ? '0' : '1') + '\n';
    cols += `<div class="lnd-sea-col" style="--d:${(4 + Math.random() * 5).toFixed(1)}s;opacity:${(0.35 + Math.random() * 0.6).toFixed(2)}">${txt}${txt}</div>`;
  }
  let bubbles = '';
  for (let b = 0; b < 9; b++) {
    bubbles += `<i style="left:${(5 + Math.random() * 90).toFixed(0)}%;--d:${(2.4 + Math.random() * 2).toFixed(1)}s;--w:${(Math.random() * 2).toFixed(1)}s;transform:scale(${(0.6 + Math.random()).toFixed(2)})"></i>`;
  }
  sea.innerHTML = `<div class="lnd-sea-cols">${cols}</div>
    <svg class="lnd-sea-wave" viewBox="0 0 400 22" preserveAspectRatio="none"><path d="M0 10 Q25 0 50 10 T100 10 T150 10 T200 10 T250 10 T300 10 T350 10 T400 10 V22 H0 Z"/></svg>${bubbles}`;
  wrap.appendChild(sea);
}

/* De vez en cuando, sin motivo, hace algo. Con el circuito funcionando
   (paso 5) le da por bailar; las aventuras grandes (jetpack, buceo) son
   las menos frecuentes. */
const IDLE = [['crazy', 16], ['think', 14], ['walk', 22], ['jet', 12], ['dive', 12]];
function pickIdle() {
  if (wrap && wrap.dataset.step === '5' && Math.random() < 0.4) return 'dance';
  const total = IDLE.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of IDLE) { if ((r -= w) < 0) return k; }
  return 'think';
}
if (mascot && !still) {
  const idle = () => {
    setTimeout(() => {
      if (visible && !document.hidden) mascotFx(pickIdle());
      idle();
    }, 8000 + Math.random() * 8000);
  };
  idle();

  /* Siesta: sin tocar nada 30 s, se duerme; cualquier gesto lo despierta. */
  let lastAct = Date.now();
  const wake = () => { lastAct = Date.now(); if (mascot.classList.contains('nap')) mascot.classList.remove('nap'); };
  ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel'].forEach(ev => addEventListener(ev, wake, { passive: true }));
  setInterval(() => {
    if (!fxBusy && visible && !document.hidden && Date.now() - lastAct > 30000 && !mascot.classList.contains('gag')) mascot.classList.add('nap');
  }, 5000);
}

/* Los ojos siguen al ratón (un par de píxeles, nada más). */
function mascotLook(x, y) {
  if (!mascot) return;
  const r = mascot.getBoundingClientRect();
  const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, d / 260);
  mascot.style.setProperty('--ex', (dx / d * 3 * k).toFixed(2) + 'px');
  mascot.style.setProperty('--ey', (dy / d * 2.2 * k).toFixed(2) + 'px');
}

/* ---------- 3 · el fondo de pulsos ---------- */
const cv = $('lndBg');
if (cv && cv.getContext && !still) {
  const ctx = cv.getContext('2d', { alpha: true });
  const GAP = 28;
  let W = 0, H = 0, cols = 0, rows = 0, agents = [], rgb = '217,119,87';
  const readColor = () => {
    rgb = (getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb') || '217,119,87').trim();
  };
  const spawn = () => ({
    x: (Math.random() * cols) | 0, y: (Math.random() * rows) | 0,
    dx: Math.random() < 0.5 ? 1 : -1, dy: 0, trail: [], life: 40 + ((Math.random() * 60) | 0)
  });
  function size() {
    W = innerWidth; H = innerHeight;
    cv.width = W; cv.height = H;
    cols = Math.ceil(W / GAP) + 1; rows = Math.ceil(H / GAP) + 1;
    readColor();
    agents = Array.from({ length: Math.max(4, Math.round((W * H) / 170000)) }, spawn);
  }
  function step(a) {
    if (Math.random() < 0.22) [a.dx, a.dy] = Math.random() < 0.5 ? [a.dy, a.dx] : [-a.dy, -a.dx];
    if (!a.dx && !a.dy) a.dx = 1;
    a.x += a.dx; a.y += a.dy;
    a.trail.push([a.x * GAP, a.y * GAP]);
    if (a.trail.length > 10) a.trail.shift();
    if (--a.life < 0 || a.x < -1 || a.y < -1 || a.x > cols + 1 || a.y > rows + 1) Object.assign(a, spawn());
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineWidth = 2;
    for (const a of agents) {
      const t = a.trail;
      if (t.length < 2) continue;
      ctx.strokeStyle = `rgba(${rgb},.32)`;
      ctx.beginPath();
      ctx.moveTo(t[0][0], t[0][1]);
      for (let i = 1; i < t.length; i++) ctx.lineTo(t[i][0], t[i][1]);
      ctx.stroke();
      const h = t[t.length - 1];
      ctx.fillStyle = `rgba(${rgb},.9)`;
      ctx.fillRect(h[0] - 2.5, h[1] - 2.5, 5, 5);
    }
  }
  size();
  let resizeT = 0;
  addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(size, 150); });
  new MutationObserver(readColor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
  let last = 0;
  const loop = ts => {
    if (!document.hidden && visible && ts - last > 100) { last = ts; agents.forEach(step); draw(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  cv.classList.add('ready');
}

/* ---------- 4 · foco, imán y onda ---------- */
const play = $('btnPlay');
const scenesBox = document.querySelector('.lnd-scenes');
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
      if (visible) {
        mascotLook(mx, my);
        /* La escena se desplaza un poco hacia el ratón (profundidad). */
        if (scenesBox) {
          const px = (mx / innerWidth - 0.5) * 10, py = (my / innerHeight - 0.5) * 6;
          scenesBox.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
        }
      }
      if (!play) return;
      const r = play.getBoundingClientRect();
      const dx = mx - (r.left + r.width / 2);
      const dy = my - (r.top + r.height / 2);
      const near = Math.hypot(dx, dy) < 150;
      play.style.setProperty('--tx', near ? (dx * 0.1).toFixed(1) + 'px' : '0px');
      play.style.setProperty('--ty', near ? (dy * 0.15).toFixed(1) + 'px' : '0px');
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

/* ---------- 5 · guía de entornos ----------
   Cada entorno enseña tres pasos con su captura. Avanzan solos cada
   pocos segundos (con una barra de progreso); pulsar un paso lo elige y
   pasar el ratón por la captura detiene la cuenta. */
const GDUR = 5000;
let gTimer = 0;
let gArt = null;
let gIx = 0;
function showGStep(art, n) {
  gIx = n;
  for (const b of art.querySelectorAll('.lnd-gsteps [data-g]')) b.setAttribute('aria-selected', String(Number(b.dataset.g) === n));
  for (const im of art.querySelectorAll('.lnd-gimgs img')) im.classList.toggle('on', Number(im.dataset.g) === n);
  const fig = art.querySelector('.lnd-gshots');
  if (fig && !still) {
    fig.style.setProperty('--gdur', GDUR + 'ms');
    fig.classList.remove('run'); void fig.offsetWidth; fig.classList.add('run');
  }
}
function tickSteps() {
  clearTimeout(gTimer);
  if (!gArt || still) return;
  gTimer = setTimeout(() => {
    const fig = gArt.querySelector('.lnd-gshots');
    if (fig && fig.matches(':hover')) { tickSteps(); return; }
    const n = gArt.querySelectorAll('.lnd-gimgs img').length || 1;
    showGStep(gArt, (gIx + 1) % n);
    tickSteps();
  }, GDUR);
}
function startSteps(art) {
  gArt = art;
  if (!art) return;
  showGStep(art, 0);
  tickSteps();
}
function stopSteps() { clearTimeout(gTimer); gArt = null; }

const guide = $('lndGuide');
if (guide) {
  const cards = [...document.querySelectorAll('.lnd-env[data-env]')];
  const open = e => {
    guide.hidden = false;
    for (const art of guide.querySelectorAll('.lnd-guide-env')) art.hidden = art.dataset.env !== e;
    for (const c of cards) {
      const on = c.dataset.env === e;
      c.classList.toggle('is-open', on);
      c.setAttribute('aria-expanded', String(on));
    }
    guide.dataset.env = e;
    startSteps(guide.querySelector(`.lnd-guide-env[data-env="${e}"]`));
    guide.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' });
  };
  const close = () => {
    stopSteps();
    guide.hidden = true;
    for (const c of cards) { c.classList.remove('is-open'); c.setAttribute('aria-expanded', 'false'); }
  };
  for (const c of cards) {
    c.addEventListener('click', ev => {
      /* Ctrl/⌘/clic central: abrir el entorno en otra pestaña, como un
         enlace normal. Un clic sin más: la guía. */
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button === 1) return;
      ev.preventDefault();
      if (c.classList.contains('is-open')) close(); else open(c.dataset.env);
    });
  }
  const x = $('lndGuideClose');
  if (x) x.addEventListener('click', close);
  guide.addEventListener('click', ev => {
    const b = ev.target.closest('.lnd-gsteps [data-g]');
    if (!b) return;
    const art = b.closest('.lnd-guide-env');
    gArt = art;
    showGStep(art, Number(b.dataset.g));
    tickSteps();
  });
  /* Al pasar el ratón por la captura, la cuenta se reinicia al salir. */
  guide.addEventListener('pointerleave', ev => {
    if (gArt && ev.target && ev.target.classList && ev.target.classList.contains('lnd-gshots')) { showGStep(gArt, gIx); tickSteps(); }
  }, true);
  guide.addEventListener('click', ev => {
    const a = ev.target.closest('a[href="#plantillas"]');
    if (!a) return;
    ev.preventDefault();
    const b = $('btnTemplates');
    if (b) b.click();
    /* Desde la guía de un entorno, el selector ya filtrado por ése. */
    const f = document.querySelector('#tplEnv [data-env="' + (guide.dataset.env || 'all') + '"]');
    if (f) f.click();
  });
}

/* ---------- 6 · las tarjetas, al bajar ---------- */
if (!still && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }
  }, { threshold: 0.2 });
  document.querySelectorAll('.lnd-env, .lnd-tpls, .lnd-school, .lnd-h2, .lnd-sub').forEach(c => io.observe(c));
}

/* ---------- 7 · arranque ----------
   Al final: setEnv() usa la mascota, declarada más arriba. */
if (wrap) { setEnv('traductor'); cycle(); }
