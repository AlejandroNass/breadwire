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

/* ============================================================
   Atajos de la barra (plan 09 · IF-05)
   ============================================================
   Una tecla, el mismo botón: se pulsa el botón en vez de llamar a su
   función para que la lógica siga viviendo en un solo sitio y los dos
   caminos no se puedan separar con el tiempo.

     G  Guía paso a paso
     C  Sólo conexiones
     F  Recolocar fuentes
     L  Fijar (bloquear el circuito)

   No se disparan escribiendo en un campo, ni con Ctrl/Alt/Meta, ni cuando
   hay un desplegable abierto (ahí las letras son para buscar). */
const ATAJOS = [
  ['g', 'btnGuide'],
  ['c', 'btnNetView'],
  ['f', 'resetBats'],
  ['l', 'btnLockBoard']
];
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const el = e.target;
  if (el && /INPUT|SELECT|TEXTAREA/.test(el.tagName)) return;
  if (el && el.isContentEditable) return;
  if (document.querySelector('.dd-pop:not([hidden])')) return;
  const k = String(e.key || '').toLowerCase();
  const par = ATAJOS.find(a => a[0] === k);
  if (!par) return;
  const btn = document.getElementById(par[1]);
  if (!btn || btn.disabled) return;
  e.preventDefault();
  btn.click();
});
