/* ============================================================
   Plantillas de proyecto (plan 03 · R6)
   ------------------------------------------------------------
   Las tarjetas de Schematik, sin IA: una lista de proyectos hechos,
   con su nivel y su tiempo estimado, que se abren de un clic.

   Cada plantilla es un `.breadwire.json` de verdad en `ejemplos/`, y
   `ejemplos/index.json` dice qué hay: así la lista se edita sin tocar
   código y el día que haya plantillas analógicas no cambia nada aquí.

   Todo pasa por `applyProject`, que es el MISMO camino que abrir un
   archivo desde el engranaje: no hay una segunda forma de cargar un
   proyecto que se pueda desincronizar de la primera.
   ============================================================ */

import { t, lang } from './i18n.js';
import { askConfirm } from './ask.js';
import { applyProject, isProject, migrateProject } from './project-model.js';
import { loadChallenges, startChallenge, challengeKind, completedChallenges } from './challenge.js';
import { track } from './metrics.js';
import { elegir, rellenar } from './home-counts.js';

/* A qué página se va con cada tipo de proyecto. */
const HOME = {
  digital: 'digital.html',
  /* El proyecto analógico lleva `editor` (la clave `wireboard.v1`), que es
     lo que lee el editor de esquemas: `index.html`. El Simulador
     (`simulador.html`) tiene su propio formato y no es el destino de un
     archivo de proyecto. */
  analog: 'index.html'
};

/* Dónde mira `applyProject` si hay algo que perder. Son las claves de
   contenido de cada entorno (ver `docs/FORMATO-PROYECTO.md` §8.1). */
const CONTENT = {
  digital: ['wireboard.digital.table.v1', 'wireboard.digital.circuit.v1', 'wireboard.digital.lab.v1'],
  analog: ['wireboard.v1', 'wireboard.netlist.v1']
};

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const LEAD_TPL = 'Proyectos hechos de los cuatro entornos. Abrir uno sustituye lo que tengas en ese entorno.';
const LEAD_CH = 'Un enunciado, una tabla que completar y corrección automática. Sin cuenta.';

let items = [];
let challenges = [];
let mode = 'templates';   // 'templates' | 'challenges'
let filter = 'all';
let envFilter = 'all';   // 'all' | 'traductor' | 'digital' | 'simulador'
let root = null;

/* El entorno de una plantilla: las de `index.json` son proyectos
   (digitales), las de `entornos.json` llevan su `env`. */
const envOf = it => it.env || (it.kind === 'analog' ? 'traductor' : 'digital');
const ENV_LABEL = { traductor: 'Traductor', digital: 'Digital', simulador: 'Simulador', circuitos: 'Circuitos' };

function hasWork(kind) {
  try {
    return (CONTENT[kind] || []).some(k => localStorage.getItem(k));
  } catch (_) { return false; }
}

/* Los títulos y las notas de las tarjetas son CONTENIDO y viven en tres
   idiomas dentro de `index.json`. Se resuelve con el idioma de la
   interfaz y se cae al español, que es donde están escritos. */
function say(v) {
  if (typeof v === 'string') return v;
  if (!v) return '';
  return v[lang()] || v.es || v.en || '';
}

function levelLabel(lv) {
  return t({ beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado' }[lv] || lv);
}

function minutesLabel(m) {
  return t('{n} min', { n: m });
}

/* Una tarjeta por plantilla. El botón lleva el índice en `data-open` y
   las acciones viven en el listener del contenedor: una tarjeta no
   acumula oyentes cada vez que se repinta la lista. */
function card(it, i) {
  const env = envOf(it);
  return '<article class="tpl-card" data-env="' + env + '">' +
    '<div class="tpl-top">' +
      '<span class="tpl-env tpl-env-' + env + '">' + t(ENV_LABEL[env]) + '</span>' +
      '<span class="tpl-lv tpl-lv-' + it.level + '">' + levelLabel(it.level) + '</span>' +
      '<span class="tpl-min">' + minutesLabel(it.minutes) + '</span>' +
    '</div>' +
    '<h3 class="tpl-title">' + say(it.title) + '</h3>' +
    '<p class="tpl-note">' + say(it.note) + '</p>' +
    /* La ficha (V6.03): qué se aprende y qué pieza manda en el montaje.
       Las dos son contenido del índice, en tres idiomas, como el título. */
    (it.learn ? '<p class="tpl-learn">' + say(it.learn) + '</p>' : '') +
    (it.key ? '<p class="tpl-key"><span>' + t('Pieza clave') + '</span> ' + t(it.key) + '</p>' : '') +
    '<button class="tpl-open" type="button" data-open="' + i + '">' +
      t('Abrir') + '</button>' +
  '</article>';
}

/* Tarjeta de reto: mismo esqueleto que una plantilla, con «Empezar» en
   vez de «Abrir» y una marca si ya se resolvió. */
function challengeCard(ch, i) {
  const done = completedChallenges().indexOf(ch.id) !== -1;
  return '<article class="tpl-card' + (done ? ' done' : '') + '" data-challenge="' + i + '">' +
    '<div class="tpl-top">' +
      '<span class="tpl-lv tpl-lv-' + ch.level + '">' + levelLabel(ch.level) + '</span>' +
      '<span class="tpl-min">' + minutesLabel(ch.minutes) + '</span>' +
    '</div>' +
    '<h3 class="tpl-title">' + say(ch.title) + '</h3>' +
    '<p class="tpl-note">' + say(ch.statement) + '</p>' +
    (done ? '<span class="tpl-done">' + t('Completado') + '</span>' : '') +
    '<button class="tpl-open" type="button" data-start="' + i + '">' +
      t('Empezar') + '</button>' +
  '</article>';
}

function paint() {
  if (!root) return;
  const source = mode === 'challenges' ? challenges : items;
  const list = source
    .filter(it => filter === 'all' || it.level === filter)
    .filter(it => mode === 'challenges' || envFilter === 'all' || envOf(it) === envFilter);
  /* El índice tiene que ser el de la lista COMPLETA, no el de la
     filtrada: si no, con el filtro «Principiante» el primer botón abre
     la cuarta plantilla. Se busca el objeto en su lista original. */
  root.innerHTML = list.length
    ? list.map(it => (mode === 'challenges'
      ? challengeCard(it, challenges.indexOf(it))
      : card(it, items.indexOf(it)))).join('')
    : '<p class="tpl-empty">' + t(mode === 'challenges' ? 'No hay retos de este nivel.' : 'No hay plantillas de este nivel.') + '</p>';
  const envBar = document.getElementById('tplEnv');
  if (envBar) envBar.hidden = mode === 'challenges';
}

/* Abrir un reto: se escribe su tabla de arranque y se va al entorno
   digital, donde la barra del reto corrige. Si hay trabajo que perder,
   se pregunta con la misma clave que una plantilla. */
async function openChallenge(index) {
  const ch = challenges[index];
  if (!ch) return;
  const kind = challengeKind(ch);
  if (hasWork(kind) && !(await askConfirm(t('Se reemplazará el proyecto que tienes abierto. ¿Continuar?')))) return;
  try {
    track('reto_abierto', { file: ch.id, kind });
    startChallenge(ch);
  } catch (e) {
    const msg = document.getElementById('tplMsg');
    if (msg) msg.textContent = t('No se pudo abrir el reto: {msg}', { msg: e.message });
  }
}

async function open(index) {
  const it = items[index];
  if (!it) return;
  /* Traductor y Simulador: la página carga el ejemplo y, si hay algo que
     perder, pregunta ella (con la misma frase). */
  if (it.href) {
    track('plantilla_abierta', { file: it.href, kind: envOf(it) });
    location.href = it.href;
    return;
  }
  const kind = it.kind === 'analog' ? 'analog' : 'digital';
  /* Sólo se avisa si hay algo que perder. Preguntar siempre por sistema
     enseña a decir que sí sin leer, que es peor que no preguntar. */
  /* El aviso es la MISMA clave que usa abrir un archivo desde el
     engranaje: dos textos distintos para la misma promesa acaban
     diciendo cosas distintas. */
  if (hasWork(kind) && !(await askConfirm(t('Se reemplazará el proyecto que tienes abierto. ¿Continuar?')))) return;
  try {
    const res = await fetch('ejemplos/' + it.file, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const p = migrateProject(await res.json());
    if (!isProject(p)) throw new Error(t('La plantilla no es un proyecto válido.'));
    const out = applyProject(p);
    if (!out.ok) throw new Error(out.error || t('No se pudo abrir la plantilla.'));
    track('plantilla_abierta', { file: it.file, kind });
    location.href = HOME[kind] || HOME.digital;
  } catch (e) {
    const msg = document.getElementById('tplMsg');
    if (msg) msg.textContent = t('No se pudo abrir la plantilla: {msg}', { msg: e.message });
  }
}

/* Monta el selector. Devuelve `false` si la página no lo tiene, para que
   `home.html` no dependa de que exista. */
export async function mountTemplates() {
  const dlg = document.getElementById('tplDlg');
  const box = document.getElementById('tplList');
  if (!dlg || !box) return false;
  root = box;

  const getJson = f => fetch('ejemplos/' + f, { cache: 'no-cache' }).then(res => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  });
  const [tpl, chs, links] = await Promise.allSettled([getJson('index.json'), loadChallenges(), getJson('entornos.json')]);
  const listOf = r => (r.status === 'fulfilled' && r.value && Array.isArray(r.value.items) ? r.value.items : []);
  /* El filtro vive en `home-counts.js` porque la portada cuenta con él las
     mismas plantillas que enseña el selector: si se separan, la cifra de
     la frase y la lista dejan de contar lo mismo (V6.00). */
  items = elegir({ items: listOf(tpl) }, { items: listOf(links) });
  challenges = chs.status === 'fulfilled' && Array.isArray(chs.value.items)
    ? chs.value.items.filter(it => LEVELS.indexOf(it.level) !== -1)
    : [];

  /* Las cifras de la frase de la portada. Si los índices no cargaron, se
     quitan los huecos: una frase sin número antes que un número falso. */
  const cargaron = tpl.status === 'fulfilled' || links.status === 'fulfilled' || chs.status === 'fulfilled';
  rellenar(document.querySelector('[data-counts]'),
    cargaron ? { plantillas: items.length, retos: challenges.length } : null);
  if (!items.length && !challenges.length) {
    box.innerHTML = '<p class="tpl-empty">' + t('No hay plantillas disponibles.') + '</p>';
    return true;
  }

  paint();

  /* Selector Plantillas / Retos: el mismo diálogo, dos listas. */
  const modeBar = document.getElementById('tplMode');
  const lead = document.getElementById('tplLead');
  const setMode = next => {
    mode = next === 'challenges' ? 'challenges' : 'templates';
    if (modeBar) for (const b of modeBar.querySelectorAll('[data-mode]')) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode));
    }
    if (lead) lead.textContent = t(mode === 'challenges' ? LEAD_CH : LEAD_TPL);
    filter = 'all';
    const bar0 = document.getElementById('tplFilter');
    if (bar0) for (const x of bar0.querySelectorAll('[data-level]')) {
      x.setAttribute('aria-pressed', String(x.getAttribute('data-level') === 'all'));
    }
    paint();
  };
  if (modeBar) modeBar.addEventListener('click', ev => {
    const b = ev.target.closest('[data-mode]');
    if (b) setMode(b.getAttribute('data-mode'));
  });

  const envBar = document.getElementById('tplEnv');
  if (envBar) envBar.addEventListener('click', ev => {
    const b = ev.target.closest('[data-env]');
    if (!b) return;
    envFilter = b.getAttribute('data-env');
    for (const x of envBar.querySelectorAll('[data-env]')) x.setAttribute('aria-pressed', String(x === b));
    paint();
  });

  const bar = document.getElementById('tplFilter');
  if (bar) {
    bar.addEventListener('click', ev => {
      const b = ev.target.closest('[data-level]');
      if (!b) return;
      filter = b.getAttribute('data-level');
      for (const x of bar.querySelectorAll('[data-level]')) {
        x.setAttribute('aria-pressed', String(x === b));
      }
      paint();
    });
  }
  box.addEventListener('click', ev => {
    const b = ev.target.closest('[data-open]');
    if (b) { open(Number(b.getAttribute('data-open'))); return; }
    const s = ev.target.closest('[data-start]');
    if (s) openChallenge(Number(s.getAttribute('data-start')));
  });

  const opener = document.getElementById('btnTemplates');
  if (opener) {
    opener.addEventListener('click', () => {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    });
  }
  const closer = document.getElementById('tplClose');
  if (closer) closer.addEventListener('click', () => dlg.close());
  /* Un clic en el fondo cierra: es lo que espera cualquiera. */
  dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
  return true;
}

/* Asa para las sondas: la lista cargada, sin tocar el DOM. */
export function templateItems() {
  return items.map(it => ({ title: say(it.title), file: it.file, href: it.href, env: envOf(it), level: it.level, kind: it.kind }));
}

/* Asa para las sondas: los retos cargados. */
export function challengeItems() {
  return challenges.map(ch => ({ id: ch.id, title: say(ch.title), level: ch.level }));
}
