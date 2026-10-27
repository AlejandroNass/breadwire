/* ============================================================
   breadwire · cabecera compartida de los tres entornos
   ------------------------------------------------------------
   El programa tiene tres formas de trabajar:

       Traductor   dibujar el esquema y montarlo en la protoboard
       Simulador   circuito analógico: resuelve y mide
       Digitales   lógica: tabla de verdad, compuertas, integrados

   Las tres comparten TEMA, IDIOMA y TUERCA. **No hay conmutador en la
   cabecera**: se cambia de entorno pulsando el pan (la marca), que
   lleva a la portada, y allí se elige el entorno. Así cada pantalla
   se queda con lo suyo y no arrastra botones que no son de su vista.

   Este módulo hace dos cosas y ninguna más:

     1. Arranca el traductor de idioma (`initI18n`), que es idempotente.
     2. Arranca la tuerca de configuración (`initTheme`) SOLO si la
        página no la ha construido ya. El traductor de esquemático la
        construye en `js/editor/main.js`, así que allí este paso no
        hace nada: su arranque no se toca.

   No toca el contenido de ninguna vista ni el estado de ninguna
   página. Es sólo la cabecera.
   ============================================================ */

import { initI18n } from './i18n.js';
import { initTheme } from './theme.js';
import { initAula } from './aula.js';

/**
 * Arranca la cabecera compartida: idioma y tuerca.
 *
 * @param {object} opts
 * @param {boolean} [opts.help]  añadir el grupo de ayuda a la tuerca
 * @param {boolean} [opts.theme] arrancar la tuerca si la página no lo hizo
 */
export function initShell(opts = {}) {
  initI18n();
  /* Modo aula (`?aula=1`, plan 09 · IF-07). El arranque principal vive en
     `initTheme()`, porque hay tres páginas que montan la tuerca sin pasar por
     aquí; esta llamada es la segunda puerta y no estorba: `initAula()` es
     idempotente (la tecla se instala una vez y la clase se reaplica igual). */
  try { initAula(); } catch (_) { /* sin almacén o sin DOM */ }

  if (opts.theme !== false && typeof document !== 'undefined' && !document.getElementById('themeGear')) {
    initTheme({ help: !!opts.help });
  }
}

/* ---------- arranque automático ----------
   Basta con incluir este módulo en la página: el idioma y la tuerca se
   arrancan solos. No hay una llamada distinta en cada HTML que se
   pueda olvidar al añadir una vista nueva.

   La guía de uso («Cómo usar breadwire») se cuelga del panel de la
   tuerca sólo si la página la pide con `data-help="1"` en el <body>.
   El entorno digital la pide: la guía vive dentro de la tuerca, no
   como botón de cabecera. */
if (typeof document !== 'undefined') {
  const wantsHelp = () => !!(document.body && document.body.getAttribute('data-help') === '1');
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initShell({ help: wantsHelp() }));
  } else {
    initShell({ help: wantsHelp() });
  }
}
