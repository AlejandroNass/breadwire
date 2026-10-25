import { loadLocked, refresh, syncHistoryUI } from './actions.js';
import { initComponentSettings } from './component-settings.js';
import { initFileMenu } from './file-menu.js';
import { initHistory } from './history.js';
import { initInteraction } from './interaction.js';
import { initPalette, renderPalette } from './palette.js';
import { initPanel } from './panel.js';
import { initPersistence, load, save } from './persistence.js';
import { initHelp } from '../help.js';
import { initI18n } from '../i18n.js';
import { maybeStartTutorial } from '../tutorial.js';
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

/* Tutorial de bienvenida: solo la PRIMERA vez que se entra al traductor
   de esquemático. Se abre al final del arranque, cuando la interfaz ya
   está montada, para poder señalar los elementos reales. */
maybeStartTutorial('schematic');

/* Revisión del diseño, materiales y exportar (plan 03). Se carga aparte:
   si fallara, el editor sigue entero. */
import('../design/mount-editor.js').catch(e => console.warn('[breadwire] panel de diseño:', e && e.message));
