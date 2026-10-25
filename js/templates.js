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
import { applyProject, isProject, migrateProject } from './project-model.js';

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

let items = [];
let filter = 'all';
let root = null;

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
  return '<article class="tpl-card">' +
    '<div class="tpl-top">' +
      '<span class="tpl-lv tpl-lv-' + it.level + '">' + levelLabel(it.level) + '</span>' +
      '<span class="tpl-min">' + minutesLabel(it.minutes) + '</span>' +
    '</div>' +
    '<h3 class="tpl-title">' + say(it.title) + '</h3>' +
    '<p class="tpl-note">' + say(it.note) + '</p>' +
    '<button class="tpl-open" type="button" data-open="' + i + '">' +
      t('Abrir') + '</button>' +
  '</article>';
}

function paint() {
  if (!root) return;
  const list = filter === 'all' ? items : items.filter(it => it.level === filter);
  root.innerHTML = list.length
    ? list.map(card).join('')
    : '<p class="tpl-empty">' + t('No hay plantillas de este nivel.') + '</p>';
}

async function open(index) {
  const it = items[index];
  if (!it) return;
  const kind = it.kind === 'analog' ? 'analog' : 'digital';
  /* Sólo se avisa si hay algo que perder. Preguntar siempre por sistema
     enseña a decir que sí sin leer, que es peor que no preguntar. */
  /* El aviso es la MISMA clave que usa abrir un archivo desde el
     engranaje: dos textos distintos para la misma promesa acaban
     diciendo cosas distintas. */
  if (hasWork(kind) && !window.confirm(t('Se reemplazará el proyecto que tienes abierto. ¿Continuar?'))) return;
  try {
    const res = await fetch('ejemplos/' + it.file, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const p = migrateProject(await res.json());
    if (!isProject(p)) throw new Error(t('La plantilla no es un proyecto válido.'));
    const out = applyProject(p);
    if (!out.ok) throw new Error(out.error || t('No se pudo abrir la plantilla.'));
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

  try {
    const res = await fetch('ejemplos/index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    items = (data && Array.isArray(data.items) ? data.items : [])
      .filter(it => it && it.file && it.title)
      .filter(it => LEVELS.indexOf(it.level) !== -1);
  } catch (_) {
    items = [];
  }
  if (!items.length) {
    box.innerHTML = '<p class="tpl-empty">' + t('No hay plantillas disponibles.') + '</p>';
    return true;
  }

  paint();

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
    if (b) open(Number(b.getAttribute('data-open')));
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
  return items.map(it => ({ title: say(it.title), file: it.file, level: it.level, kind: it.kind }));
}
