/* ============================================================
   breadwire · arranque temprano del idioma
   ------------------------------------------------------------
   Se carga en el <head> de las tres vistas, ANTES del módulo de la
   página. Es un módulo de una sola dependencia (js/i18n.js), así que
   corre mucho antes que el módulo de la página —que arrastra medio
   proyecto y, en la vista 3D, three.js desde la CDN— y la interfaz
   aparece ya traducida en vez de verse primero en español y luego en
   inglés.

   El <script> en línea del <head> deja `html.i18n-pending` mientras
   tanto, que oculta la interfaz (css/theme.css) hasta que `initI18n()`
   la retira. `initI18n()` se llama también desde el módulo de la
   página; la segunda llamada no hace nada.
   ============================================================ */
import { initI18n } from './i18n.js';

initI18n();
