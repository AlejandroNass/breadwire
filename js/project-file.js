/* ============================================================
   El bloque «Proyecto» del engranaje
   ============================================================
   Guardar el proyecto entero en un archivo y volver a abrirlo. Es la
   mitad que faltaba de P1-08: el formato unificado (`.breadwire.json`,
   `js/project-model.js`) existía y solo lo usaba la nube, así que sin
   cuenta no había forma de sacar un proyecto del navegador con esa
   puerta.

   Aquí no se inventa ningún formato nuevo: se escribe el MISMO objeto
   que sube la nube (`collectProject`) y se lee con el mismo lector
   (`projectFromJson`), que acepta los tres archivos que la aplicación
   sabe producir:
     · el unificado (`.breadwire.json`, `format: 1`),
     · el que exporta el esquema analógico (Archivo → Exportar),
     · el que guarda el entorno digital (Guardar / Abrir).
   Así el usuario no tiene que saber de qué tipo es el archivo que
   tiene en la mano.

   DÓNDE APARECE. Solo en las páginas que declaran su entorno con
   `<body data-project-kind="analog|digital">`: portada, protoboard 2D,
   3D y digitales. En `home`, `login`, `projects` y las legales no hay
   proyecto que guardar y el grupo no se cuelga.

   LO QUE NO HACE. No toca el tema, ni el idioma, ni el sonido: eso son
   preferencias y no viajan en el proyecto (`PREFERENCE_KEYS`). Y no
   guarda nada por su cuenta: el estado ya está en `localStorage` porque
   cada entorno lo escribe al cambiar; esto solo lo empaqueta.
   ============================================================ */

import { t } from './i18n.js';
import { registerSettingsSection } from './theme.js';
import {
  collectProject, applyProject, projectFromJson, projectToJson,
  projectFileName, projectMeta, hasContent
} from './project-model.js';

const FILE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/>' +
  '<path d="M14 3v5h5"/></svg>';

/* El entorno de la página, o `null` si esta página no tiene proyecto. */
export function currentKind(doc) {
  const d = doc || (typeof document !== 'undefined' ? document : null);
  const body = d && d.body;
  if (!body || typeof body.getAttribute !== 'function') return null;
  const k = body.getAttribute('data-project-kind');
  return k === 'analog' || k === 'digital' ? k : null;
}

/* Nombre del archivo: el título del proyecto si lo hay; si no, uno
   genérico por entorno. `projectFileName` ya limpia lo que el sistema
   de archivos no admite. */
function fileNameFor(kind) {
  let title = '';
  try { title = projectMeta().title || ''; } catch (_) { title = ''; }
  return projectFileName(title, kind);
}

function download(text, name) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  /* El objeto URL se libera tarde a propósito: si se revoca en el mismo
     turno, algunos navegadores cancelan la descarga. */
  setTimeout(() => URL.revokeObjectURL(url), 8000);
}

function buildSection(kind) {
  const group = document.createElement('div');
  group.className = 'sp-group';
  group.setAttribute('data-group', 'project');
  group.innerHTML =
    '<button class="sp-group-head" type="button" aria-expanded="false">' +
    FILE_ICON + '<span>' + t('Proyecto') + '</span>' +
    '<span class="sp-chev" aria-hidden="true">▾</span></button>' +
    '<div class="sp-group-body">' +
    '<p class="sp-hint">' + t('Todo el proyecto en un solo archivo —esquema, montaje y protoboard—, para abrirlo en cualquier equipo.') + '</p>' +
    '<div class="sp-acts">' +
    '<button type="button" class="sp-act" data-pf="save">' + t('Guardar en un archivo') + '</button>' +
    '<button type="button" class="sp-act" data-pf="open">' + t('Abrir un archivo') + '</button>' +
    '</div><p class="sp-note" hidden></p>' +
    '<input type="file" class="sp-file" accept=".json,application/json" hidden>' +
    '</div>';

  /* El acordeón de `theme.js` escucha `.sp-group-head`, pero se enganchó
     antes de que existiera este nodo: se repite aquí, como hace el
     bloque de la cuenta. */
  const head = group.querySelector('.sp-group-head');
  head.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    const open = !group.classList.contains('open');
    group.classList.toggle('open', open);
    head.setAttribute('aria-expanded', String(open));
  });

  const note = group.querySelector('.sp-note');
  const input = group.querySelector('.sp-file');

  function say(text, kindOfNote) {
    if (!note) return;
    note.hidden = !text;
    note.textContent = text || '';
    note.className = 'sp-note' + (kindOfNote ? ' ' + kindOfNote : '');
  }

  function save() {
    const project = collectProject(kind);
    /* `empty` no vale aquí: el editor guarda `{comps: [], wires: []}` en
       cuanto arranca. Lo que decide es si hay algo dibujado. */
    if (!hasContent(project)) { say(t('No hay nada que guardar todavía.'), 'err'); return; }
    const name = fileNameFor(kind);
    try {
      download(projectToJson(project), name);
      say(t('Guardado en {file}.', { file: name }), 'ok');
    } catch (_) {
      say(t('No se pudo guardar el proyecto.'), 'err');
    }
  }

  async function open(file) {
    if (!file) return;
    let text = '';
    try { text = await file.text(); } catch (_) { say(t('No se pudo leer el archivo.'), 'err'); return; }

    const res = projectFromJson(text);
    if (!res.project) { say(t(res.error || 'No se pudo abrir el proyecto.'), 'err'); return; }

    /* Abrir un proyecto sustituye al que hubiera: se pregunta antes,
       igual que hace «Importar» en el menú Archivo del esquema. Solo se
       pregunta si de verdad hay algo que perder. */
    const current = collectProject(kind);
    if (hasContent(current)) {
      const ok = (typeof window !== 'undefined' && typeof window.confirm === 'function')
        ? window.confirm(t('Se reemplazará el proyecto que tienes abierto. ¿Continuar?'))
        : true;
      if (!ok) return;
    }

    const applied = applyProject(res.project);
    if (!applied.ok) { say(t(applied.error || 'No se pudo abrir el proyecto.'), 'err'); return; }

    /* El estado vive en memoria y en `localStorage`; `applyProject` acaba
       de escribir el segundo. Recargar es lo que hace que el primero se
       entere —y de paso deja el historial de deshacer en blanco, que es
       lo correcto: lo de antes ya no existe. */
    say(t('Abriendo el proyecto…'), 'ok');
    setTimeout(() => { try { location.reload(); } catch (_) {} }, 220);
  }

  group.addEventListener('click', e => {
    const btn = e.target && e.target.closest ? e.target.closest('[data-pf]') : null;
    if (!btn) return;
    e.stopPropagation();
    const what = btn.getAttribute('data-pf');
    if (what === 'save') save();
    else if (what === 'open' && input) input.click();
  });

  if (input) {
    input.addEventListener('change', () => {
      const f = input.files && input.files[0];
      /* Se limpia para poder abrir el mismo archivo dos veces seguidas. */
      input.value = '';
      open(f);
    });
  }

  return group;
}

/* Punto de entrada. Lo llama `js/theme.js` en cuanto el panel existe. */
export function initProjectFile(opts = {}) {
  const kind = opts.kind || currentKind();
  if (!kind) return null;
  let node = null;
  registerSettingsSection(() => (node = buildSection(kind)));
  return node;
}
