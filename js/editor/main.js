import { loadLocked, refresh, syncHistoryUI } from './actions.js';
import { initComponentSettings } from './component-settings.js';
import { initFileMenu } from './file-menu.js';
import { initHistory } from './history.js';
import { initInteraction } from './interaction.js';
import { initPalette, renderPalette } from './palette.js';
import { initPanel } from './panel.js';
import { initPersistence, load, save } from './persistence.js';
import { initHelp } from '../help.js';
import { initI18n, t } from '../i18n.js';
import { loadDivider, loadExample } from './examples.js';
import { state } from './state.js';
import { startMissions } from '../missions.js';
import { initTheme } from '../theme.js';
import { initViewport } from './viewport.js';

// Register handlers in their original order before restoring the schematic.
initI18n();
/* Primero la vista y luego el tema: el grupo de ayuda del panel se
   construye dentro de `initTheme()` y necesita saber qué pasos mostrar. */
initHelp('schematic');
initTheme();
initPanel();
initPersistence();
loadLocked();
initFileMenu();
initInteraction();
initViewport();
initComponentSettings();
initPalette();

renderPalette();
load();
/* El historial arranca con el esquema ya restaurado: el primer cambio
   tendrá así un «antes» al que volver. */
initHistory();
refresh();
save();
syncHistoryUI();

/* Entrar con un ejemplo ya cargado (plan 09 · IF-01): la portada enlaza
   a `index.html?ejemplo=led&ir=3d`. El ejemplo se carga por el mismo
   camino que el menú «Archivo» (así se guardan el esquema y el netlist)
   y, con `ir=3d` o `ir=2d`, se salta al montaje (lo usan la portada y
   la tarjeta de la protoboard vacía, IF-03). Si ya había un esquema, se
   pregunta antes de pisarlo. */
const entrada = (() => {
  const q = new URLSearchParams(location.search);
  const cargar = { led: loadExample, divisor: loadDivider }[q.get('ejemplo')];
  if (!cargar) return null;
  history.replaceState(null, '', location.pathname);
  if (state.locked) return null;
  if (state.comps.length && !window.confirm(t('Se reemplazará el proyecto que tienes abierto. ¿Continuar?'))) return null;
  cargar();
  save();
  return { '3d': 'protoboard3d.html', '2d': 'protoboard.html' }[q.get('ir')] || null;
})();
if (entrada) location.replace(entrada);

/* Botones de la tarjeta del lienzo vacío (plan 09 · IF-03). */
const vacia = document.getElementById('emptyStart');
if (vacia) {
  vacia.addEventListener('click', ev => {
    const b = ev.target.closest('[data-empty]');
    if (!b) return;
    const accion = b.dataset.empty;
    if (accion === 'led') loadExample();
    else if (accion === 'divisor') loadDivider();
    else if (accion === 'bot') {
      import('../bot/mount.js').then(m => m.openAssistant()).catch(e => console.warn('[breadwire] asistente:', e && e.message));
    } else if (accion === 'draw') {
      state.emptyDismissed = true;
      refresh();
      const buscar = document.getElementById('paletteSearch');
      if (buscar) buscar.focus();
    }
  });
}

/* Primeros pasos (plan 09 · IF-03): en vez del tutorial de siete pantallas
   que se abría al entrar, un globo pequeño con tres misiones que se marcan
   solas —pila, LED y unirlos—. Se va al montarlo y no vuelve. El tutorial
   entero sigue disponible en la tuerca, en «Cómo usar breadwire», para
   quien lo pida. Si se viene de camino al 3D, no se enseña. */
if (!entrada) startMissions();

/* Revisión del diseño, materiales y exportar (plan 03). Se carga aparte:
   si fallara, el editor sigue entero. */
import('../design/mount-editor.js').catch(e => console.warn('[breadwire] panel de diseño:', e && e.message));
