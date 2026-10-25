/* ============================================================
   El aviso de guardado
   ============================================================
   Un indicador único para las ocho páginas. Cada una tiene su propia
   barra de estado (`#status`, `#simStatus`, la del traductor…) y no
   todas dicen lo mismo, así que el aviso de la cuenta vive en una
   pastilla flotante abajo a la derecha: aparece solo cuando hay sesión
   y desaparece cuando no hay nada que contar.

   Estados: `saving`, `saved`, `offline`, `error`, `conflict`.
   ============================================================ */

const ID = 'bwCloudChip';

import { t } from '../i18n.js';

let chip = null;
let hideTimer = null;

const ICONS = {
  saving: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9"/></svg>',
  saved: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5 10-10"/></svg>',
  offline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3 3l18 18"/><path d="M8.5 15.5a5 5 0 0 1 5-1.2"/><path d="M5 12.2a9.5 9.5 0 0 1 3.2-2"/><path d="M12.5 8.6a9.5 9.5 0 0 1 6.5 3.6"/><circle cx="12" cy="19" r="1.2" fill="currentColor" stroke="none"/></svg>',
  error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5"/><circle cx="12" cy="16.4" r="1.1" fill="currentColor" stroke="none"/></svg>',
  conflict: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6 21 20H3z"/><path d="M12 9.5v5"/><circle cx="12" cy="17.2" r="1.1" fill="currentColor" stroke="none"/></svg>'
};

function ensure() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (chip && chip.isConnected) return chip;
  chip = document.createElement('div');
  chip.id = ID;
  chip.className = 'bw-cloud';
  chip.setAttribute('role', 'status');
  chip.setAttribute('aria-live', 'polite');
  chip.hidden = true;
  document.body.appendChild(chip);
  return chip;
}

/* `state` decide el color y el icono; `text` es lo que se lee (ya
   traducido). `ttl` en ms para que se esconda solo (0 = se queda). */
export function setCloudStatus(state, text, ttl = 0) {
  const el = ensure();
  if (!el) return;
  clearTimeout(hideTimer);
  el.className = 'bw-cloud' + (state ? ' ' + state : '');
  el.innerHTML = (ICONS[state] || '') + '<span>' + String(text == null ? '' : text) + '</span>';
  el.hidden = false;
  if (state === 'saving') el.classList.add('spin');
  if (ttl > 0) hideTimer = setTimeout(() => hideCloudStatus(), ttl);
}

export function hideCloudStatus() {
  clearTimeout(hideTimer);
  if (chip) chip.hidden = true;
}

/* Texto relativo corto: «hace 5 s», «hace 3 min». Se calcula con el
   reloj del navegador y no se guarda: es decorativo. */
export function agoText(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return t('ahora mismo');
  if (s < 60) return t('hace {n} s', { n: s });
  const m = Math.round(s / 60);
  if (m < 60) return t('hace {n} min', { n: m });
  return t('hace {n} h', { n: Math.round(m / 60) });
}
