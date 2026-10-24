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
   manda ése. */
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

module.exports = pw;
