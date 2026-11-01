/* ============================================================
   «Mis proyectos» (projects.html)
   ============================================================
   La rejilla de proyectos de la cuenta: buscar, filtrar, ordenar,
   abrir, renombrar, duplicar, mover a carpeta, compartir y borrar (con
   cinco segundos de «Deshacer»).

   Toda la lógica está aquí y la página es solo el esqueleto: así se
   puede leer de un tirón y no hay que bucear en el HTML.

   Sin sesión no se enseña la rejilla: se enseña la puerta.
   ============================================================ */

import { t } from '../i18n.js';
import { CLOUD_ENABLED } from './config.js';
import { session } from './session.js';
import { MSG, cloud, setCloudUser } from './cloud.js';
import { agoText } from './cloud-status.js';
import { applyProject } from '../project-model.js';

const $ = id => document.getElementById(id);

const PAGE = 60;

const state = {
  rows: [],
  offset: 0,
  limit: PAGE,
  filter: 'all',
  sort: 'recent',
  search: '',
  folder: null,
  loading: false,
  more: false,
  publicId: null
};

/* ---------- utilidades ---------- */
function ago(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return agoText(Date.now() - ms);
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const KIND_LABEL = { analog: 'Analógico', digital: 'Digital' };

/* Cuadro de texto propio: `prompt()` del navegador se ve mal, se puede
   bloquear y no sigue el tema. Devuelve `null` si se cancela. */
function askText({ title, label, value = '', ok = 'Guardar' }) {
  return new Promise(resolve => {
    const back = document.createElement('div');
    back.className = 'bw-cloud-dlg';
    back.innerHTML =
      '<form class="bw-cloud-card pj-ask" role="dialog" aria-modal="true">' +
      '<h2>' + esc(t(title)) + '</h2>' +
      '<label class="pj-ask-l">' + esc(t(label)) + '</label>' +
      '<input class="lgn-input" id="pjAskInput" type="text" maxlength="120" value="' + esc(value) + '">' +
      '<div class="bw-cloud-acts">' +
      '<button type="submit" class="primary">' + esc(t(ok)) + '</button>' +
      '<button type="button" data-pick="cancel">' + esc(t('Ahora no')) + '</button>' +
      '</div></form>';
    const input = back.querySelector('#pjAskInput');
    const done = v => { back.remove(); resolve(v); };
    back.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      const v = input.value.trim();
      done(v || null);
    });
    back.addEventListener('click', e => {
      /* El velo cancela, pero no con el segundo clic de un doble clic: en
         cuanto el cuadro se abre, el velo tapa el botón que lo abrió, así
         que ese segundo clic (`detail` 2) cae aquí y cerraría en el acto lo
         que se acaba de abrir. Un clic suelto fuera sigue cancelando. */
      if (e.target === back) { if (e.detail <= 1) done(null); return; }
      const b = e.target.closest ? e.target.closest('[data-pick="cancel"]') : null;
      if (b) done(null);
    });
    document.addEventListener('keydown', function esc2(ev) {
      if (ev.key === 'Escape') { document.removeEventListener('keydown', esc2); done(null); }
    });
    document.body.appendChild(back);
    input.focus();
    input.select();
  });
}

/* Aviso con «Deshacer»: el borrado de un proyecto no puede ser
   irreversible por un clic de más. */
let undo = null;
function toast(text, undoLabel, onUndo) {
  const host = $('pjToast');
  host.hidden = false;
  host.innerHTML = '<span>' + esc(text) + '</span>' +
    (undoLabel ? '<button type="button" data-undo>' + esc(t(undoLabel)) + '</button>' : '');
  clearTimeout(undo);
  const close = () => { host.hidden = true; host.innerHTML = ''; };
  host.onclick = e => {
    if (e.target.closest && e.target.closest('[data-undo]')) {
      clearTimeout(undo);
      close();
      if (onUndo) onUndo();
      return;
    }
    close();
  };
  undo = setTimeout(close, 6000);
}

function banner(text, kind) {
  const b = $('pjBanner');
  if (!text) { b.hidden = true; b.textContent = ''; return; }
  b.hidden = false;
  b.className = 'pj-banner' + (kind ? ' ' + kind : '');
  b.textContent = text;
}

/* ---------- pintar ---------- */
function cardHtml(row) {
  const kind = row.kind === 'analog' ? 'analog' : 'digital';
  const thumb = row.thumb_path
    ? '<img class="pj-img" alt="" src="' + esc(row.thumb_url || '') + '" loading="lazy">'
    : '<span class="pj-ph" aria-hidden="true">' + (kind === 'analog'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 7h4M17 7h4"/><rect x="7" y="4.6" width="10" height="4.8" rx="1"/><path d="M3 17h6M15 17h6"/><path d="M9 14.6 12 19.4M9 19.4 12 14.6M12 17h3"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9z"/><path d="M9 2.6v1.4M15 2.6v1.4M9 20v1.4M15 20v1.4M2.6 9H4M2.6 15H4M20 9h1.4M20 15h1.4"/></svg>')
    + '</span>';
  return '<article class="pj-card" data-id="' + esc(row.id) + '">' +
    '<div class="pj-thumb">' + thumb + '</div>' +
    '<div class="pj-body">' +
    '<h3 class="pj-title" title="' + esc(row.title) + '">' + esc(row.title || t('Sin título')) + '</h3>' +
    '<p class="pj-meta"><span class="pj-kind ' + kind + '">' + esc(t(KIND_LABEL[kind])) + '</span>' +
    (row.is_public ? '<span class="pj-pub">' + esc(t('Público')) + '</span>' : '') +
    '<span class="pj-when">' + esc(t('editado {when}', { when: ago(row.updated_at) })) + '</span></p>' +
    '</div>' +
    '<button class="pj-more" type="button" aria-label="' + esc(t('Acciones')) + '" aria-expanded="false">⋯</button>' +
    '<div class="pj-pop" hidden>' +
    '<button type="button" data-act="open">' + esc(t('Abrir')) + '</button>' +
    '<button type="button" data-act="rename">' + esc(t('Renombrar')) + '</button>' +
    '<button type="button" data-act="dup">' + esc(t('Duplicar')) + '</button>' +
    '<button type="button" data-act="folder">' + esc(t('Mover a carpeta')) + '</button>' +
    '<button type="button" data-act="public">' + esc(t(row.is_public ? 'Dejar de compartir' : 'Compartir')) + '</button>' +
    '<button type="button" data-act="del" class="danger">' + esc(t('Borrar')) + '</button>' +
    '</div></article>';
}

function renderFolders() {
  const host = $('pjFolders');
  if (!host) return;
  const names = [...new Set(state.rows.map(r => r.folder).filter(Boolean))].sort();
  let html = '<button type="button" data-folder="" class="' + (state.folder ? '' : 'on') + '">' + esc(t('Todos')) + '</button>';
  for (const n of names) {
    html += '<button type="button" data-folder="' + esc(n) + '" class="' + (state.folder === n ? 'on' : '') + '">' + esc(n) + '</button>';
  }
  host.innerHTML = html;
  host.hidden = names.length === 0;
}

function renderGrid() {
  const grid = $('pjGrid');
  let rows = state.rows.slice();
  if (state.filter !== 'all') rows = rows.filter(r => r.kind === state.filter);
  if (state.folder) rows = rows.filter(r => r.folder === state.folder);
  if (state.search) {
    const q = state.search.toLowerCase();
    rows = rows.filter(r => String(r.title || '').toLowerCase().includes(q));
  }
  if (state.sort === 'name') rows.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  else rows.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));

  grid.innerHTML = rows.map(cardHtml).join('');
  grid.hidden = rows.length === 0;
  $('pjEmpty').hidden = rows.length > 0 || state.loading;
  $('pjMore').hidden = !state.more;
  $('pjCount').textContent = rows.length ? t('{n} proyectos', { n: rows.length }) : '';
  renderFolders();
}

/* ---------- cargar ---------- */
async function load(reset = true) {
  if (state.loading) return;
  state.loading = true;
  if (reset) { state.offset = 0; state.rows = []; }
  $('pjEmpty').hidden = true;
  $('pjSkel').hidden = false;
  const aviso = $('pjLoading');
  if (aviso) aviso.hidden = false;
  const res = await cloud().listProjects({
    limit: state.limit,
    offset: state.offset,
    kind: state.filter === 'all' ? null : state.filter,
    search: state.search || null
  });
  $('pjSkel').hidden = true;
  const avisoCarga = $('pjLoading');
  if (avisoCarga) avisoCarga.hidden = true;
  state.loading = false;
  if (!res.ok) {
    banner(t(res.error), 'err');
    renderGrid();
    return;
  }
  banner('');
  state.more = res.rows.length >= state.limit;
  state.offset += res.rows.length;
  /* Las miniaturas se piden aparte: son URLs firmadas y no pueden
     bloquear el listado. */
  const rows = res.rows.map(r => ({ ...r, thumb_url: null }));
  state.rows = state.rows.concat(rows);
  renderGrid();
  for (const r of rows) {
    if (!r.thumb_path) continue;
    cloud().thumbUrl(r.thumb_path).then(url => {
      if (!url) return;
      r.thumb_url = url;
      const card = document.querySelector('.pj-card[data-id="' + r.id + '"] .pj-thumb');
      if (card) card.innerHTML = '<img class="pj-img" alt="" src="' + esc(url) + '" loading="lazy">';
    }).catch(() => {});
  }
}

/* ---------- abrir ---------- */
async function openProject(id) {
  const res = await cloud().loadProject(id);
  if (!res.ok) { banner(t(res.error), 'err'); return; }
  const p = res.row.data || {};
  const applied = applyProject(p);
  if (!applied.ok) { banner(t(applied.error || 'El archivo no es un proyecto de breadwire.'), 'err'); return; }
  location.href = res.row.kind === 'analog' ? 'index.html' : 'digital.html';
}

async function newProject(kind) {
  const title = await askText({ title: 'Proyecto nuevo', label: 'Nombre', value: kind === 'analog' ? t('Circuito') : t('Circuito digital'), ok: 'Crear' });
  if (!title) return;
  const empty = kind === 'analog'
    ? { app: 'breadwire', format: 1, kind: 'analog', title, analog: {} }
    : { app: 'breadwire', format: 1, kind: 'digital', title, digital: { pinmap: null } };
  const res = await cloud().saveProject({ title, kind, project: empty });
  if (!res.ok) { banner(t(res.error), 'err'); return; }
  /* Un proyecto nuevo se abre vacío: se limpian las claves del entorno
     para no arrastrar el montaje anterior. */
  applyProject(empty);
  location.href = kind === 'analog' ? 'index.html' : 'digital.html';
}

/* ---------- acciones de tarjeta ---------- */
async function onAction(id, act) {
  const row = state.rows.find(r => r.id === id);
  if (!row) return;
  if (act === 'open') return openProject(id);
  if (act === 'rename') {
    const title = await askText({ title: 'Renombrar', label: 'Nombre', value: row.title || '' });
    if (!title) return;
    const res = await cloud().renameProject(id, title);
    if (res.ok) { row.title = title; renderGrid(); }
    else banner(t(res.error), 'err');
    return;
  }
  if (act === 'dup') {
    const res = await cloud().duplicateProject(id);
    if (res.ok) { toast(t('Proyecto duplicado.'), null); await load(); }
    else banner(t(res.error), 'err');
    return;
  }
  if (act === 'folder') {
    const folder = await askText({ title: 'Mover a carpeta', label: 'Carpeta (vacío = sin carpeta)', value: row.folder || '' });
    if (folder === null) return;
    const r2 = await moveToFolder(id, folder);
    if (r2.ok) { row.folder = folder || null; renderGrid(); }
    else banner(t(r2.error), 'err');
    return;
  }
  if (act === 'public') {
    const res = await cloud().setPublic(id, !row.is_public);
    if (res.ok) {
      row.is_public = !row.is_public;
      renderGrid();
      if (row.is_public) {
        const url = location.origin + location.pathname + '?p=' + encodeURIComponent(id);
        try { await navigator.clipboard.writeText(url); toast(t('Enlace copiado: cualquiera con él puede ver el circuito.'), null); }
        catch (_) { toast(t('Proyecto público. El enlace está en la barra de direcciones.'), null); }
      }
    } else banner(t(res.error), 'err');
    return;
  }
  if (act === 'del') {
    const res = await cloud().deleteProject(id);
    if (!res.ok) { banner(t(res.error), 'err'); return; }
    const backup = { ...row };
    state.rows = state.rows.filter(r => r.id !== id);
    renderGrid();
    toast(t('Proyecto borrado.'), 'Deshacer', async () => {
      const back = await cloud().restoreProject(backup);
      if (back.ok) { await load(); }
      else banner(t(back.error), 'err');
    });
  }
}

/* Mover a carpeta no tiene método propio en `cloud.js` porque es un
   `update` de una sola columna: se hace aquí para no engordar la API. */
async function moveToFolder(id, folder) {
  const conn = await cloud().ready();
  if (!conn) return { ok: false, error: 'La cuenta no está disponible en este equipo.' };
  try {
    const row = await conn.update(id, { folder: folder || null }, null);
    return row ? { ok: true } : { ok: false, error: 'Ese proyecto ya no existe en tu cuenta.' };
  } catch (_) {
    return { ok: false, error: 'No se pudo guardar en tu cuenta. Se reintentará.' };
  }
}

/* ---------- puerta y vista pública ---------- */
function showGate(which) {
  $('pjGate').hidden = false;
  $('pjMain').hidden = true;
  $('pjPublic').hidden = true;
  const a = $('pjGateBtn');
  if (which === 'nocloud') {
    $('pjGateText').textContent = t('La cuenta no está disponible en este equipo.');
    a.textContent = t('Volver a breadwire');
    a.setAttribute('href', 'home.html');
  } else {
    $('pjGateText').textContent = t('Entra en tu cuenta para ver tus proyectos.');
    a.textContent = t('Iniciar sesión');
    a.setAttribute('href', 'login.html?next=' + encodeURIComponent('projects.html'));
  }
}

/* Vista de un proyecto público (`?p=<id>`): solo lectura, con la opción
   de copiarlo a la cuenta propia. */
async function showPublic(id) {
  $('pjGate').hidden = true;
  $('pjMain').hidden = true;
  const host = $('pjPublic');
  host.hidden = false;
  const res = await cloud().loadProject(id);
  if (!res.ok) {
    /* En una vista pública «no está en tu cuenta» no significa nada:
       quien mira puede no tener cuenta siquiera. */
    const msg = res.error === MSG.notFound ? t('Ese proyecto no existe o ya no es público.') : t(res.error);
    host.innerHTML = '<h2>' + esc(t('Proyecto no disponible')) + '</h2>' +
      '<p class="pj-banner err">' + esc(msg) + '</p>' +
      '<p class="pj-public-acts"><a class="pj-gate-btn" href="home.html">' + esc(t('Volver a breadwire')) + '</a></p>';
    return;
  }
  const row = res.row;
  host.innerHTML =
    '<h2>' + esc(row.title || t('Sin título')) + '</h2>' +
    '<p class="pj-meta"><span class="pj-kind ' + (row.kind === 'analog' ? 'analog' : 'digital') + '">' + esc(t(KIND_LABEL[row.kind] || 'Digital')) + '</span>' +
    '<span class="pj-when">' + esc(t('editado {when}', { when: ago(row.updated_at) })) + '</span></p>' +
    '<div class="pj-public-acts">' +
    '<button type="button" class="primary" data-pub="copy">' + esc(t('Copiar en mi cuenta')) + '</button>' +
    '<button type="button" data-pub="open">' + esc(t('Solo ver')) + '</button>' +
    '</div>';
  host.addEventListener('click', async e => {
    const b = e.target.closest ? e.target.closest('[data-pub]') : null;
    if (!b) return;
    if (b.getAttribute('data-pub') === 'copy') {
      if (!session.currentUser()) {
        location.href = 'login.html?next=' + encodeURIComponent('projects.html?p=' + id);
        return;
      }
      const copy = await cloud().saveProject({
        title: (row.title || t('Sin título')) + ' (copia)',
        kind: row.kind,
        project: row.data,
        remixOf: row.id
      });
      if (copy.ok) { location.href = 'projects.html'; }
      else banner(t(copy.error), 'err');
      return;
    }
    applyProject(row.data);
    location.href = row.kind === 'analog' ? 'index.html' : 'digital.html';
  });
}

/* ---------- arranque ---------- */
async function boot() {
  const params = new URLSearchParams(location.search);
  const pub = params.get('p');

  if (!CLOUD_ENABLED) { showGate('nocloud'); return; }
  await session.ready();
  const user = session.currentUser();
  setCloudUser(user);

  if (pub) { await showPublic(pub); return; }
  if (!user) { showGate('signin'); return; }

  $('pjGate').hidden = true;
  $('pjPublic').hidden = true;
  $('pjMain').hidden = false;
  $('pjWho').textContent = (user.user_metadata && (user.user_metadata.full_name || user.email)) || user.email || '';

  $('pjSearch').addEventListener('input', e => {
    state.search = e.target.value.trim();
    clearTimeout(state.t);
    state.t = setTimeout(() => load(), 250);
  });
  $('pjFilter').addEventListener('change', e => { state.filter = e.target.value; load(); });
  $('pjSort').addEventListener('change', e => { state.sort = e.target.value; renderGrid(); });
  $('pjMore').addEventListener('click', () => load(false));
  $('pjNewAnalog').addEventListener('click', () => newProject('analog'));
  $('pjNewDigital').addEventListener('click', () => newProject('digital'));
  $('pjFolders').addEventListener('click', e => {
    const b = e.target.closest ? e.target.closest('[data-folder]') : null;
    if (!b) return;
    state.folder = b.getAttribute('data-folder') || null;
    renderGrid();
  });

  const grid = $('pjGrid');
  grid.addEventListener('click', e => {
    const card = e.target.closest ? e.target.closest('.pj-card') : null;
    if (!card) return;
    const id = card.getAttribute('data-id');
    const more = e.target.closest('.pj-more');
    if (more) {
      const pop = card.querySelector('.pj-pop');
      const open = pop.hidden;
      /* Sólo un menú abierto a la vez. */
      for (const p of grid.querySelectorAll('.pj-pop')) p.hidden = true;
      for (const m of grid.querySelectorAll('.pj-more')) m.setAttribute('aria-expanded', 'false');
      pop.hidden = !open;
      more.setAttribute('aria-expanded', String(open));
      return;
    }
    const act = e.target.closest('[data-act]');
    if (act) {
      const pop = card.querySelector('.pj-pop');
      if (pop) pop.hidden = true;
      onAction(id, act.getAttribute('data-act'));
      return;
    }
    openProject(id);
  });

  await load();
}

boot().catch(err => {
  banner(String(err && err.message ? err.message : err), 'err');
});
