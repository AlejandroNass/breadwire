/* ============================================================
   Autoguardado en la cuenta
   ============================================================
   El plan 01 lo pide así: cada vez que una página escribe el proyecto
   en `localStorage` avisa con un evento, y aquí se sube a la cuenta con
   dos segundos y medio de calma (para no subir una versión por cada
   clic de la rejilla).

   Tres cosas que no hace, a propósito:
   - **No guarda si no hay sesión** ni si el proyecto abierto no está
     vinculado a la cuenta. Sin cuenta, la app es la de siempre.
   - **No inventa un proyecto nuevo** por su cuenta: para eso está
     «Guardar en mi cuenta», que es una decisión del usuario.
   - **No pisa la nube** si hay una versión más nueva: pregunta.

   `Ctrl+S` guarda en el acto. Al volver la conexión se vacía la cola.
   ============================================================ */

import { t } from '../i18n.js';
import { PROJECT_EVENT, announceChange } from '../project-events.js';
import { collectProject } from '../project-model.js';
import { MSG, cloud } from './cloud.js';
import { agoText, hideCloudStatus, setCloudStatus } from './cloud-status.js';
import { renderThumb } from './thumb.js';

export const DELAY = 2500;
export const RETRY_EVERY = 30000;

/* Se reexporta para que quien ya importaba de aquí no cambie. */
export { PROJECT_EVENT, announceChange };

/* Diálogo de conflicto: dos salidas claras y ninguna que borre trabajo. */
function askConflict(remoteTitle, remoteWhen) {
  return new Promise(resolve => {
    if (typeof document === 'undefined' || !document.body) { resolve('cancel'); return; }
    const back = document.createElement('div');
    back.className = 'bw-cloud-dlg';
    back.innerHTML =
      '<div class="bw-cloud-card" role="dialog" aria-modal="true" aria-labelledby="bwCloudT">' +
      '<h2 id="bwCloudT">' + t(MSG.conflict) + '</h2>' +
      '<p>' + t('«{title}» se guardó en otro equipo {when}. ¿Qué hago con lo de este equipo?', { title: remoteTitle || t('Sin título'), when: remoteWhen || '' }) + '</p>' +
      '<div class="bw-cloud-acts">' +
      '<button type="button" data-pick="load" class="primary">' + t('Cargar la de mi cuenta') + '</button>' +
      '<button type="button" data-pick="copy">' + t('Guardar la mía como copia') + '</button>' +
      '<button type="button" data-pick="cancel">' + t('Ahora no') + '</button>' +
      '</div></div>';
    const done = pick => { back.remove(); resolve(pick); };
    back.addEventListener('click', e => {
      const b = e.target && e.target.closest ? e.target.closest('[data-pick]') : null;
      if (b) done(b.getAttribute('data-pick'));
      else if (e.target === back) done('cancel');
    });
    document.addEventListener('keydown', function esc(ev) {
      if (ev.key === 'Escape') { document.removeEventListener('keydown', esc); done('cancel'); }
    });
    document.body.appendChild(back);
  });
}

/* `opts.kind`: 'analog' | 'digital'. `opts.collect`: cómo sacar el
   proyecto (por defecto, del modelo común). `opts.apply`: qué hacer al
   cargar la versión de la nube (por defecto, escribir y recargar). */
export function createAutosave(opts = {}) {
  const kind = opts.kind === 'analog' ? 'analog' : 'digital';
  const collect = opts.collect || (() => collectProject(kind));
  const apply = opts.apply || null;
  const delay = opts.delay || DELAY;
  const onState = opts.onState || null;

  let timer = null;
  let busy = false;
  let pendingAgain = false;
  let lastSavedAt = 0;
  let lastThumbAt = 0;
  let started = false;
  let retryTimer = null;

  /* La miniatura como mucho una vez por minuto: es lo más caro de todo
     el guardado y en la rejilla casi nunca se nota la diferencia. */
  async function maybeThumb(project) {
    if (Date.now() - lastThumbAt < 60000) return null;
    lastThumbAt = Date.now();
    try { return await renderThumb(project); } catch (_) { return null; }
  }

  function say(state, text, ttl) {
    setCloudStatus(state, text, ttl);
    if (onState) { try { onState(state, text); } catch (_) {} }
  }

  async function saveNow(why) {
    const cl = cloud();
    const cur = cl.current();
    if (!cur || !cur.id) return { ok: false, error: 'sin proyecto' };
    if (busy) { pendingAgain = true; return { ok: false, error: 'ocupado' }; }
    busy = true;
    say('saving', t('Guardando…'));
    try {
      const project = collect();
      const thumbBlob = await maybeThumb(project);
      const res = await cl.saveProject({ id: cur.id, title: cur.title || project.title, kind, project, thumbBlob });
      if (res.ok) {
        lastSavedAt = Date.now();
        say('saved', t('Guardado en tu cuenta · {when}', { when: agoText(0) }), 5000);
        return res;
      }
      if (res.conflict) {
        say('conflict', t(MSG.conflict));
        const pick = await askConflict(res.remote && res.remote.title, res.remote && res.remote.updated_at ? agoText(Date.now() - Date.parse(res.remote.updated_at)) : '');
        if (pick === 'load' && res.remote) {
          if (apply) apply(res.remote);
          else { const { applyProject } = await import('../project-model.js'); applyProject(res.remote.data); location.reload(); }
        } else if (pick === 'copy') {
          const copy = await cl.saveProject({
            title: (cur.title || t('Sin título')) + ' (copia)',
            kind,
            project: collect()
          });
          if (copy.ok) say('saved', t('Guardado en tu cuenta · {when}', { when: agoText(0) }), 5000);
          else say('error', t(copy.error || MSG.generic), 8000);
        } else {
          hideCloudStatus();
        }
        return res;
      }
      if (res.expired) { say('error', t(MSG.expired), 9000); return res; }
      say('offline', t(MSG.offline), 0);
      scheduleRetry();
      return res;
    } finally {
      busy = false;
      if (pendingAgain) { pendingAgain = false; touch(); }
    }
  }

  function touch() {
    clearTimeout(timer);
    timer = setTimeout(() => { saveNow('debounce'); }, delay);
  }

  function scheduleRetry() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(async () => {
      const res = await cloud().flush();
      if (res.ok && res.sent) {
        lastSavedAt = Date.now();
        say('saved', t('Guardado en tu cuenta · {when}', { when: agoText(0) }), 5000);
      }
    }, RETRY_EVERY);
  }

  function start() {
    if (started || typeof window === 'undefined') return;
    started = true;
    window.addEventListener(PROJECT_EVENT, e => {
      /* Sólo el entorno de esta página. */
      const k = e && e.detail && e.detail.kind;
      if (k && k !== kind) return;
      touch();
    });
    window.addEventListener('online', async () => {
      const res = await cloud().flush();
      if (res.ok && res.sent) {
        lastSavedAt = Date.now();
        say('saved', t('Guardado en tu cuenta · {when}', { when: agoText(0) }), 5000);
      }
    });
    window.addEventListener('offline', () => say('offline', t(MSG.offline), 0));
    window.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      if (String(e.key).toLowerCase() !== 's') return;
      const cur = cloud().current();
      if (!cur || !cur.id) return;
      e.preventDefault();
      saveNow('ctrl-s');
    });
    /* Si al abrir ya había algo en la cola (se cerró la pestaña sin red),
       se intenta subir en cuanto hay sesión. */
    cloud().flush().catch(() => {});
  }

  return { start, saveNow, touch, get lastSavedAt() { return lastSavedAt; } };
}

/* Punto de entrada de las páginas: arranca el autoguardado del entorno
   que diga el `<body data-project-kind="…">`. */
export function initAutosave(opts = {}) {
  if (typeof document === 'undefined' || !document.body) return null;
  const kind = opts.kind || document.body.getAttribute('data-project-kind');
  if (kind !== 'analog' && kind !== 'digital') return null;
  const a = createAutosave({ ...opts, kind });
  a.start();
  return a;
}
