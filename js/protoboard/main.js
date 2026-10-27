import { initAssemblyGuide } from './assembly-guide.js';
import { autoFitBoard, initConfiguration, loadBoardConfig } from './configuration.js';
import { initControls, initNotices, initPointerInteraction } from './interaction.js';
import { initPersistence } from './persistence.js';
import { build } from './rendering.js';
import { state } from './state.js';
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
/* Vista «Sólo conexiones» (plan 08 · C-08): la placa se oculta y cada red
   pasa a ser una estrella de un color con sus patas. Es un estado de la
   vista, no del proyecto: no se guarda ni cambia el montaje. */
const btnNetView = document.getElementById('btnNetView');
if (btnNetView) {
  btnNetView.addEventListener('click', () => {
    state.netView = !state.netView;
    btnNetView.setAttribute('aria-pressed', String(state.netView));
    build();
  });
}
initControls();
initConfiguration();

loadBoardConfig();
/* Si el circuito guardado no cabe en el tablero, se amplía antes de
   dibujar: así nunca se pierde un componente (ni sus cables). */
if (!autoFitBoard()) build();
centerView();
updateZoomLabel();
