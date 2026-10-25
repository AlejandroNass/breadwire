/* ============================================================
   Subir lo que ya había en este equipo
   ============================================================
   Quien lleva meses usando breadwire sin cuenta tiene circuitos
   guardados en el navegador. Al entrar por primera vez hay que
   ofrecerle llevarlos a la cuenta —una vez, sin insistir— porque si no
   los pierde al cambiar de equipo, que es justo lo que viene a buscar.

   Tres reglas:

   - **No se sube nada sin permiso.** El diálogo pregunta y «Ahora no»
     es una respuesta de verdad: se apunta y no se vuelve a preguntar.
   - **Lo de este equipo no se borra.** Subir es copiar, no mover.
   - **Se sube cada entorno por su lado.** El esquema analógico y el
     montaje digital son dos proyectos distintos; juntarlos daría un
     proyecto que se abre mal en cualquier equipo.

   `importPlan()` es la parte pura (se prueba en node); el resto es
   diálogo y red.
   ============================================================ */

import { t } from '../i18n.js';
import { collectProject, hasLocalProject } from '../project-model.js';
import { LS_IMPORTED, cloud } from './cloud.js';

/* ------------------------------------------------------------
   Decidir si hay que preguntar
   ------------------------------------------------------------
   `record` es lo que quedó apuntado la última vez. Basta con que
   exista para no volver a preguntar: ni «subido» ni «ahora no» se
   repiten. Insistir en cada entrada es la manera más rápida de que
   alguien odie el diálogo.
   ------------------------------------------------------------ */
export function importPlan(opts = {}) {
  const hasUser = !!opts.hasUser;
  const record = opts.record && typeof opts.record === 'object' ? opts.record : null;
  if (!hasUser || record) return { ask: false, kinds: [] };
  const kinds = [];
  if (opts.hasAnalog) kinds.push('analog');
  if (opts.hasDigital) kinds.push('digital');
  return { ask: kinds.length > 0, kinds };
}

/* Lo apuntado, o `null`. Nunca lanza: sin almacenamiento se comporta
   como si no hubiera nada apuntado (y se preguntará una vez más). */
export function readImported(storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st || typeof st.getItem !== 'function') return null;
  try {
    const raw = st.getItem(LS_IMPORTED);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? v : null;
  } catch (_) { return null; }
}

export function markImported(record, storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st || typeof st.setItem !== 'function') return false;
  const clean = {
    at: new Date().toISOString(),
    dismissed: !!(record && record.dismissed),
    uploaded: Array.isArray(record && record.uploaded) ? record.uploaded.slice(0, 10) : []
  };
  try { st.setItem(LS_IMPORTED, JSON.stringify(clean)); return true; } catch (_) { return false; }
}

/* ------------------------------------------------------------
   El diálogo
   ------------------------------------------------------------ */
function askImport(kinds) {
  return new Promise(resolve => {
    if (typeof document === 'undefined' || !document.body) { resolve(false); return; }
    const what = kinds.length > 1
      ? t('Tienes un esquema y un montaje digital guardados en este equipo')
      : kinds[0] === 'digital'
        ? t('Tienes un montaje digital guardado en este equipo')
        : t('Tienes un esquema guardado en este equipo');

    const back = document.createElement('div');
    back.className = 'bw-cloud-dlg';
    back.innerHTML =
      '<div class="bw-cloud-card" role="dialog" aria-modal="true" aria-labelledby="bwImportT">' +
      '<h2 id="bwImportT">' + what + '</h2>' +
      '<p>' + t('¿Lo subo a tu cuenta? Así lo tendrás en cualquier equipo. Lo de este equipo no se borra.') + '</p>' +
      '<div class="bw-cloud-acts">' +
      '<button type="button" data-pick="yes" class="primary">' + t('Subir a mi cuenta') + '</button>' +
      '<button type="button" data-pick="no">' + t('Ahora no') + '</button>' +
      '</div></div>';

    const done = yes => { back.remove(); resolve(yes); };
    back.addEventListener('click', e => {
      const b = e.target && e.target.closest ? e.target.closest('[data-pick]') : null;
      if (b) done(b.getAttribute('data-pick') === 'yes');
      else if (e.target === back) done(false);
    });
    document.addEventListener('keydown', function esc(ev) {
      if (ev.key === 'Escape') { document.removeEventListener('keydown', esc); done(false); }
    });
    document.body.appendChild(back);
    const first = back.querySelector('[data-pick="yes"]');
    if (first && first.focus) first.focus();
  });
}

/* ------------------------------------------------------------
   Subir
   ------------------------------------------------------------ */
export async function uploadLocal(kinds, opts = {}) {
  const where = opts.storage ? { storage: opts.storage } : undefined;
  const out = [];
  const failed = [];
  for (const kind of kinds) {
    let project;
    try { project = collectProject(kind, where); } catch (_) { failed.push(kind); continue; }
    if (!project || project.empty) continue;
    const title = String(project.title || '').trim()
      || (kind === 'analog' ? t('Mi circuito') : t('Mi circuito digital'));
    let res;
    try {
      res = await (opts.cloud || cloud()).saveProject({ title, kind, project });
    } catch (_) { res = { ok: false }; }
    if (res && res.ok) out.push({ kind, id: res.id, title });
    else failed.push(kind);
  }
  return { uploaded: out, failed };
}

/* ------------------------------------------------------------
   Punto de entrada: lo llama la capa de cuenta cuando hay sesión
   ------------------------------------------------------------ */
export async function maybeImportLocal(opts = {}) {
  if (typeof document === 'undefined' || !document.body) return null;
  const where = opts.storage ? { storage: opts.storage } : undefined;
  const hasAnalog = (() => { try { return hasLocalProject('analog', where); } catch (_) { return false; } })();
  const hasDigital = (() => { try { return hasLocalProject('digital', where); } catch (_) { return false; } })();
  const plan = importPlan({
    hasUser: !!opts.user,
    hasAnalog,
    hasDigital,
    record: readImported(opts.storage)
  });
  if (!plan.ask) return { asked: false };

  const yes = await askImport(plan.kinds);
  if (!yes) {
    markImported({ dismissed: true }, opts.storage);
    return { asked: true, uploaded: [] };
  }
  const res = await uploadLocal(plan.kinds, opts);
  markImported({ uploaded: res.uploaded.map(u => u.id) }, opts.storage);

  /* El proyecto de este entorno queda vinculado: así lo que se siga
     editando se guarda en la cuenta sin tener que abrirlo antes desde
     «Mis proyectos». */
  try {
    const pageKind = document.body.getAttribute && document.body.getAttribute('data-project-kind');
    const mine = res.uploaded.find(u => u.kind === pageKind) || res.uploaded[0];
    if (mine) (opts.cloud || cloud()).setCurrent({ id: mine.id, title: mine.title, kind: mine.kind, updated_at: null });
  } catch (_) {}

  return { asked: true, uploaded: res.uploaded, failed: res.failed };
}
