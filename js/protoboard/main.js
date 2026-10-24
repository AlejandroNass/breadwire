import { initAssemblyGuide } from './assembly-guide.js';
import { autoFitBoard, initConfiguration, loadBoardConfig } from './configuration.js';
import { initControls, initNotices, initPointerInteraction } from './interaction.js';
import { initPersistence } from './persistence.js';
import { build } from './rendering.js';
import { initHelp } from '../help.js';
import { initI18n } from '../i18n.js';
import { initTheme } from '../theme.js';
import { centerView, initViewport, updateZoomLabel } from './viewport.js';

// Preserve storage loading and handler order before the first board render.
initI18n();
/* Primero la vista y luego el tema: el grupo de ayuda del panel se
   construye dentro de `initTheme()` y necesita saber qué pasos mostrar. */
initHelp('board');
initTheme();
initPersistence();
initNotices();
initViewport();
initPointerInteraction();
initAssemblyGuide();
initControls();
initConfiguration();

loadBoardConfig();
/* Si el circuito guardado no cabe en el tablero, se amplía antes de
   dibujar: así nunca se pierde un componente (ni sus cables). */
if (!autoFitBoard()) build();
centerView();
updateZoomLabel();
