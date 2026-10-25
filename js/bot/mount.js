/* ============================================================
   Dónde vive el asistente · plan 04 · B-07
   ============================================================
   La cabecera es marca + engranaje (regla de la casa), así que el
   asistente se abre desde un grupo propio dentro del engranaje y con
   Ctrl+K. El panel no se crea hasta que alguien lo abre: la página no
   paga nada por tenerlo.
   ============================================================ */

import { registerSettingsSection } from '../theme.js';
import { T } from '../design/i18n.js';

const SPARK = '<svg class="dd-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 11l5.6-1.9z"/><path d="M19 3.5v3M17.5 5h3"/></svg>';

let panel = null;
async function getPanel() {
  if (!panel) {
    const { createBotPanel } = await import('./panel.js');
    panel = createBotPanel();
  }
  return panel;
}

export function openAssistant() { getPanel().then(p => p.open()); }

export function mountAssistant() {
  registerSettingsSection(() => {
    const group = document.createElement('div');
    group.className = 'sp-group';
    group.setAttribute('data-group', 'assistant');
    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'sp-group-head bot-open';
    head.innerHTML = SPARK;
    const label = document.createElement('span');
    label.textContent = T('Asistente');
    const kbd = document.createElement('kbd');
    kbd.className = 'bot-kbd';
    kbd.textContent = 'Ctrl K';
    head.append(label, kbd);
    head.title = T('Describe un circuito y breadwire lo construye y lo comprueba');
    head.addEventListener('click', e => {
      e.stopPropagation();
      /* Se cierra el panel del engranaje: el asistente ocupa su sitio. */
      const gear = document.getElementById('themeGear');
      if (gear && gear.getAttribute('aria-expanded') === 'true') gear.click();
      openAssistant();
    });
    group.appendChild(head);
    return group;
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      getPanel().then(p => p.toggle());
    }
  });
}

mountAssistant();
