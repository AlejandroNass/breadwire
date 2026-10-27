/* ============================================================
   Versiones del proyecto (plan 06 · N-11) — la cara
   ------------------------------------------------------------
   `js/versions.js` guarda fotos del proyecto y sabe volver a ellas, pero
   no tenía por dónde tocarse. Aquí está el grupo del engranaje: guardar
   una versión, ver la lista y volver a una.

   Dónde aparece: sólo en las páginas que tienen un proyecto abierto
   (`versionsKind()`), porque en la portada o en el login no hay nada que
   fotografiar.

   El grupo se cuelga desde `js/theme.js` y no desde `js/shell.js`: tres
   páginas (`home.html`, `protoboard3d.html` y `projects.html`) montan la
   tuerca por su cuenta y **`protoboard3d.html` sí tiene proyecto**. Es la
   regla 10 de `AGENTS.md`, aprendida con el modo aula.

   Volver a una versión escribe el proyecto en el almacén y recarga: es el
   único camino que ya existía para abrir un proyecto (`applyProject`), y
   así no hay dos maneras de cargar que se puedan desincronizar.
   ============================================================ */

import { saveVersion, listVersions, restoreVersion, deleteVersion } from './versions.js';

const ICON = '<svg class="dd-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3.2 2"/></svg>';

/* Qué proyecto hay en esta página: `digital.html` es el único entorno
   digital; el resto de páginas con proyecto son analógicas. `null` en las
   que no tienen proyecto (portada, login, proyectos, legales). */
export function versionsKind() {
  if (typeof location === 'undefined') return null;
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (page === 'digital.html') return 'digital';
  if (['index.html', 'protoboard.html', 'protoboard3d.html', 'simulador.html'].includes(page)) return 'analog';
  return null;
}

function fecha(at) {
  try {
    const d = new Date(at);
    return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) + ' · ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  } catch (_) { return ''; }
}

export function buildVersionsSection() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const kind = versionsKind();
  if (!kind) return null;

  const group = document.createElement('div');
  group.className = 'sp-group';
  group.setAttribute('data-group', 'versions');
  group.innerHTML =
    '<button class="sp-group-head" type="button" aria-expanded="false">' +
      ICON +
      '<span>Versiones</span>' +
      '<span class="sp-chev" aria-hidden="true">▾</span>' +
    '</button>' +
    '<div class="sp-group-body">' +
      '<button class="sim-tool bw-ver-save" type="button">Guardar versión</button>' +
      '<p class="bw-ver-note">Una foto del proyecto, en este navegador. No necesita cuenta.</p>' +
      '<ul class="bw-ver-list"></ul>' +
    '</div>';

  const listEl = group.querySelector('.bw-ver-list');
  const noteEl = group.querySelector('.bw-ver-note');

  function pintar() {
    const list = listVersions(kind);
    if (!list.length) {
      listEl.innerHTML = '<li class="bw-ver-empty">Todavía no hay ninguna versión guardada.</li>';
      return;
    }
    listEl.innerHTML = list.map(v =>
      '<li class="bw-ver-row" data-id="' + v.id + '">' +
        '<span class="bw-ver-when">' + fecha(v.at) + '</span>' +
        '<button class="sim-tool bw-ver-back" type="button" data-act="back">Volver</button>' +
        '<button class="sim-tool bw-ver-del" type="button" data-act="del" aria-label="Borrar esta versión">×</button>' +
      '</li>').join('');
  }

  group.querySelector('.bw-ver-save').addEventListener('click', ev => {
    ev.stopPropagation();
    const r = saveVersion(kind, '');
    if (r.ok) {
      noteEl.textContent = 'Versión guardada.';
      pintar();
    } else {
      noteEl.textContent = r.error === 'empty'
        ? 'No hay nada que guardar todavía: monta algo primero.'
        : 'No se ha podido guardar (el navegador no deja guardar más).';
    }
  });

  listEl.addEventListener('click', ev => {
    ev.stopPropagation();
    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!btn) return;
    const row = btn.closest('.bw-ver-row');
    const id = row && row.getAttribute('data-id');
    if (!id) return;
    if (btn.getAttribute('data-act') === 'del') {
      deleteVersion(id);
      pintar();
      return;
    }
    const r = restoreVersion(id);
    if (r && r.ok) location.reload();
    else noteEl.textContent = 'Esa versión ya no está.';
  });

  pintar();
  return group;
}
