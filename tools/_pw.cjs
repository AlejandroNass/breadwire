/* De dónde sale Playwright para las sondas.
   ------------------------------------------------------------
   Diez sondas hacían `require('playwright')` a secas, así que sólo
   arrancaban con `NODE_PATH` apuntando al espacio de trabajo de node.
   Otras llevaban la ruta absoluta escrita a mano. Las dos cosas son
   frágiles: la primera obliga a recordar una variable de entorno en cada
   terminal, y la segunda se rompe el día que el entorno cambie de sitio.

   Aquí se prueban las dos, en ese orden, y si no aparece ninguna se dice
   qué falta en vez de reventar con MODULE_NOT_FOUND a mitad de la sonda.
   El paquete del proyecto va primero: el día que haya `node_modules`,
   manda ése.

   ------------------------------------------------------------
   La puerta (desde el 27 oct de 2026)
   ------------------------------------------------------------
   `js/gate.js` manda a `login.html` a quien abra una página sin haber
   pasado por la puerta, y la marca vive en `sessionStorage`. Las sondas
   abren cada página en un contexto limpio, así que sin esto aterrizarían
   todas en la pantalla de entrada y fallarían 70 a la vez.

   Aquí se les da la marca antes de que cargue nada: la sonda hace de
   **visitante que ya pasó la puerta**, que es la precondición que ya
   tenían para el idioma (`wireboard.lang.v1`). La sonda que quiera probar
   la puerta de verdad usa `pw.raw`, que es el Playwright sin tocar. */
let pw = null;
const SITIOS = [
  'playwright',
  'C:/Users/Alejandro/.workbuddy-ai/binaries/node/workspace/node_modules/playwright'
];

for (const sitio of SITIOS) {
  try { pw = require(sitio); break; } catch (_) { /* siguiente */ }
}

if (!pw) {
  console.error('No se encuentra Playwright. Probado en:\n  ' + SITIOS.join('\n  '));
  console.error('Instálalo, o pon NODE_PATH al directorio que lo tenga.');
  process.exit(2);
}

/* La marca de la puerta, sembrada en cada documento nuevo del contexto. */
const PASO_LA_PUERTA = function () {
  try { sessionStorage.setItem('breadwire.gate.v1', '1'); } catch (_) { /* nada */ }
};

/* Envuelve un navegador para que todo contexto y toda pestaña nazcan con
   la marca puesta. Se tocan los dos caminos porque no son el mismo:
   `browser.newPage()` NO pasa por `newContext()`. */
function abrirConPuerta(browser) {
  const nuevoContexto = browser.newContext.bind(browser);
  const nuevaPagina = browser.newPage.bind(browser);

  browser.newContext = async function (opts) {
    const ctx = await nuevoContexto(opts);
    try { await ctx.addInitScript(PASO_LA_PUERTA); } catch (_) {}
    return ctx;
  };
  browser.newPage = async function (opts) {
    const page = await nuevaPagina(opts);
    try { await page.context().addInitScript(PASO_LA_PUERTA); } catch (_) {}
    return page;
  };
  return browser;
}

const chromium = Object.create(pw.chromium);
chromium.launch = async function (...args) {
  return abrirConPuerta(await pw.chromium.launch(...args));
};

/* El Playwright de verdad, para la sonda que prueba la puerta. */
const raw = pw.chromium;

module.exports = Object.assign(Object.create(pw), { chromium, raw });

