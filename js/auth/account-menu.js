/* ============================================================
   El bloque «Cuenta» del engranaje
   ============================================================
   La cuenta NO tiene botón en la cabecera: la cabecera es marca y
   tuerca, y ahí se queda. El bloque se cuelga del panel de
   configuración con `registerSettingsSection()` de `js/theme.js`, así
   que aparece en las siete páginas sin tocar ninguna de ellas.

   Sin configuración de nube (`CLOUD_ENABLED === false`) este módulo no
   hace absolutamente nada: el engranaje se queda como estaba y la app
   sigue siendo local. Es el requisito número uno del plan 01.

   `accountState()` es la parte pura (se prueba en node); el resto es
   DOM.
   ============================================================ */

import { t } from '../i18n.js';
import { onThemeChange, registerSettingsSection, setTheme } from '../theme.js';
import { CLOUD_ENABLED } from './config.js';
import { session } from './session.js';
import { cloud, setCloudUser } from './cloud.js';
import { initAutosave } from './autosave.js';
import { maybeImportLocal } from './import-local.js';
import { createPrefsSync, initAccountData } from './account-data.js';

const PERSON = '<svg class="dd-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<circle cx="12" cy="8.4" r="3.6"/><path d="M4.8 20c0-3.6 3.2-5.6 7.2-5.6s7.2 2 7.2 5.6"/></svg>';

/* Estado del bloque, sin DOM. `user` es lo que devuelve `session.currentUser()`.
   `projectsPage` se pone a `true` cuando exista `projects.html` (L-11). */
export function accountState(user, opts = {}) {
  const projectsPage = !!opts.projectsPage;
  if (!user || !user.id) {
    return {
      signedIn: false,
      name: '',
      email: '',
      avatar: '',
      hint: 'Entra para guardar tus circuitos en tu cuenta y abrirlos en cualquier equipo.',
      actions: [{ id: 'signin', label: 'Iniciar sesión', primary: true }]
    };
  }
  const meta = user.user_metadata || {};
  const email = String(user.email || '');
  const name = String(meta.full_name || meta.name || email.split('@')[0] || '');
  const avatar = String(meta.avatar_url || meta.picture || '');
  const actions = [];
  if (projectsPage) actions.push({ id: 'projects', label: 'Mis proyectos' });
  actions.push({ id: 'export', label: 'Exportar mis datos' });
  actions.push({ id: 'signout', label: 'Cerrar sesión' });
  actions.push({ id: 'delete', label: 'Eliminar mi cuenta', danger: true });
  return {
    signedIn: true,
    name,
    email,
    avatar,
    hint: '',
    actions
  };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* A dónde vuelve el usuario tras entrar: la página en la que está. */
function here() {
  try { return location.pathname.split('/').pop() + (location.search || ''); } catch (_) { return 'home.html'; }
}

function buildSection(opts) {
  const group = document.createElement('div');
  group.className = 'sp-group';
  group.setAttribute('data-group', 'account');
  group.innerHTML =
    '<button class="sp-group-head" type="button" aria-expanded="false">' +
    PERSON + '<span>Tu cuenta</span>' +
    '<span class="sp-chev" aria-hidden="true">▾</span></button>' +
    '<div class="sp-group-body"><div class="sp-account"></div></div>';

  /* El acordeón de `theme.js` ya escucha `.sp-group-head`, pero se
     registró antes de que existiera este nodo: se engancha aquí. */
  const head = group.querySelector('.sp-group-head');
  head.addEventListener('click', e => {
    if (e && e.stopPropagation) e.stopPropagation();
    const open = !group.classList.contains('open');
    group.classList.toggle('open', open);
    head.setAttribute('aria-expanded', String(open));
  });

  const host = group.querySelector('.sp-account');
  let data = null;
  let note = null;

  /* Exportar y borrar la cuenta viven aquí, pero no saben de DOM: el
     módulo devuelve el resultado y este bloque lo cuenta. */
  data = initAccountData({
    cloud,
    user: () => session.currentUser()
  });

  function say(text, kind) {
    if (!note) return;
    note.hidden = !text;
    note.textContent = text || '';
    note.className = 'sp-acc-note' + (kind ? ' ' + kind : '');
  }

  function render(user) {
    const st = accountState(user, opts);
    let html = '';
    if (st.signedIn) {
      html += '<div class="sp-acc-id">' +
        (st.avatar
          ? '<img class="sp-acc-av" src="' + escapeHtml(st.avatar) + '" alt="" referrerpolicy="no-referrer" width="34" height="34">'
          : '<span class="sp-acc-av sp-acc-av-txt" aria-hidden="true">' + escapeHtml((st.name || '?').slice(0, 1).toUpperCase()) + '</span>') +
        '<span class="sp-acc-txt"><b>' + escapeHtml(st.name) + '</b>' +
        '<i>' + escapeHtml(st.email) + '</i></span></div>';
    } else {
      html += '<p class="sp-hint sp-acc-hint">' + escapeHtml(t(st.hint)) + '</p>';
    }
    html += '<div class="sp-acc-acts">';
    for (const a of st.actions) {
      html += '<button type="button" class="sp-acc-btn' + (a.primary ? ' on' : '') + (a.danger ? ' danger' : '') +
        '" data-acc="' + a.id + '">' + escapeHtml(t(a.label)) + '</button>';
    }
    html += '</div><p class="sp-acc-note" hidden></p>';
    host.innerHTML = html;
    note = host.querySelector('.sp-acc-note');
  }

  host.addEventListener('click', async e => {
    const btn = e.target && e.target.closest ? e.target.closest('[data-acc]') : null;
    if (!btn) return;
    e.stopPropagation();
    const id = btn.getAttribute('data-acc');
    if (id === 'signin') {
      location.href = 'login.html?next=' + encodeURIComponent(here());
      return;
    }
    if (id === 'projects') {
      location.href = 'projects.html';
      return;
    }
    if (id === 'signout') {
      btn.disabled = true;
      await session.signOut();
      render(session.currentUser());
      return;
    }
    if (id === 'export') {
      btn.disabled = true;
      say(t('Preparando la descarga…'));
      const res = await data.exportAll();
      btn.disabled = false;
      if (res.ok) say(t('Tus datos se han descargado.'), 'ok');
      else say(res.error || t('No se pudieron descargar tus datos.'), 'err');
      return;
    }
    if (id === 'delete') {
      btn.disabled = true;
      const res = await data.deleteAccount();
      btn.disabled = false;
      if (res.ok) {
        await session.signOut();
        render(session.currentUser());
        say(t('Tu cuenta se ha eliminado.'), 'ok');
      } else if (!res.cancelled) {
        say(res.error || t('No se pudo eliminar la cuenta. Inténtalo más tarde.'), 'err');
      }
    }
  });

  render(session.currentUser());
  session.onAuth(render);
  /* `ready()` puede tardar (lee la sesión guardada): cuando llegue, se
     repinta. Si no hay sesión, esto no cambia nada visible. */
  session.ready().then(() => render(session.currentUser())).catch(() => {});
  return group;
}

/* Punto de entrada: lo llama cada página (o `js/shell.js`) una vez. */
export function initAccountMenu(opts = {}) {
  if (!CLOUD_ENABLED) return null;
  const options = {
    projectsPage: !!opts.projectsPage,
    onSignIn: opts.onSignIn
  };
  let node = null;
  registerSettingsSection(() => (node = buildSection(options)));

  /* Quién ha entrado, para el CRUD de la nube; y, con sesión, el
     autoguardado del entorno de esta página (si lo hay). */
  let autosave = null;
  let imported = null;
  const prefs = createPrefsSync({
    user: () => session.currentUser(),
    cloud,
    onAdoptTheme: th => { try { setTheme(th); } catch (_) {} }
  });
  /* `onThemeChange` avisa en el acto al suscribirse: ese primer aviso no
     es un cambio y no hay que subir nada. */
  let firstTheme = true;
  onThemeChange(() => {
    if (firstTheme) { firstTheme = false; return; }
    prefs.pushNow();
  });

  const sync = user => {
    setCloudUser(user);
    if (!user) { prefs.reset(); return; }
    if (!autosave) autosave = initAutosave();
    /* Idioma y tema: se traen de la cuenta si este equipo no eligió
       nunca, y se sube lo de aquí si difiere. */
    prefs.pull().catch(() => null);
    /* La primera vez que hay sesión se ofrece subir lo que ya había en
       este equipo. Se hace UNA vez por navegador: el propio módulo
       apunta la respuesta y no vuelve a preguntar. */
    if (!imported) imported = maybeImportLocal({ user }).catch(() => null);
  };
  session.onAuth(sync);
  session.ready().then(u => sync(session.currentUser() || u)).catch(() => {});
  return node;
}
