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
const fs = require('fs');
const path = require('path');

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

/* ------------------------------------------------------------
   El grabador de clics (V1.02)
   ------------------------------------------------------------
   Declarar a mano «este botón lo pulsa `t-projects`» es una opinión, y
   216 opiniones no valen nada. Esto lo convierte en un hecho: cada sonda
   que abra una página con este ayudante deja anotado qué controles se
   pulsaron de verdad, y `cover-ui --declarar` rellena el manifiesto con
   eso y sólo con eso.

   La clave se calcula **igual que en `cover-ui.cjs`** (id > data-* >
   texto), y se sube al ancestro que sea control de verdad: pulsar el
   `<span>` de dentro de un botón cuenta como pulsar el botón.

   No cuesta nada a la sonda: dos oyentes en captura y una escritura al
   salir. Si algo falla, se calla y la sonda sigue. */
const GRABAR = process.env.BW_SIN_GRABAR !== '1';
const pulsados = new Set();

const GRABADOR = function () {
  if (window.__bwGrabando) return;
  window.__bwGrabando = true;
  const claveDe = function (el) {
    if (!el || el.nodeType !== 1) return '';
    const id = el.id || '';
    const datos = Object.entries(el.dataset || {}).map(([k, v]) => 'data-' + k + '=' + v).join(',');
    const texto = (el.textContent || el.value || el.getAttribute('aria-label') || '')
      .replace(/\s+/g, ' ').trim().slice(0, 40);
    return id ? 'id:' + id : datos ? 'data:' + datos : 'txt:' + el.tagName.toLowerCase() + ':' + texto;
  };
  const anota = function (ev) {
    try {
      let el = ev.target;
      if (el && el.closest) {
        el = el.closest('button,a[href],input,select,textarea,[role="button"],[role="tab"]') || el;
      }
      const clave = claveDe(el);
      if (!clave) return;
      const pagina = location.pathname.replace(/^\//, '') || 'index.html';
      if (typeof window.__bwClick === 'function') window.__bwClick(pagina + '|' + clave);
    } catch (_) { /* la sonda manda */ }
  };
  document.addEventListener('click', anota, true);
  document.addEventListener('change', anota, true);
};

function grabarEn(ctx) {
  if (!GRABAR || !ctx) return;
  try {
    ctx.exposeBinding('__bwClick', (_fuente, clave) => { if (clave) pulsados.add(clave); })
      .catch(() => {});
  } catch (_) { /* contexto sin bindings */ }
  try { ctx.addInitScript(GRABADOR).catch(() => {}); } catch (_) { /* nada */ }
}

/* Al terminar, un fichero por sonda en `planes/cobertura/`. Va ahí y no en
   `shots/` porque es la **prueba** de lo que dice el manifiesto: si se
   pierde, el manifiesto pasa a afirmar cosas sin respaldo. */
if (GRABAR) {
  process.on('exit', () => {
    if (!pulsados.size) return;
    try {
      const sonda = path.basename(process.argv[1] || 'sonda', '.cjs');
      const dir = path.join(__dirname, '..', 'planes', 'cobertura');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, sonda + '.json'),
        JSON.stringify({ sonda, fecha: new Date().toISOString().slice(0, 10), claves: [...pulsados].sort() }, null, 1) + '\n');
    } catch (_) { /* nunca tumbar la sonda por esto */ }
  });
}

/* Envuelve un navegador para que todo contexto y toda pestaña nazcan con
   la marca puesta. Se tocan los dos caminos porque no son el mismo:
   `browser.newPage()` NO pasa por `newContext()`. */
function abrirConPuerta(browser) {
  const nuevoContexto = browser.newContext.bind(browser);
  const nuevaPagina = browser.newPage.bind(browser);

  browser.newContext = async function (opts) {
    const ctx = await nuevoContexto(opts);
    try { await ctx.addInitScript(PASO_LA_PUERTA); } catch (_) {}
    grabarEn(ctx);
    return ctx;
  };
  browser.newPage = async function (opts) {
    const page = await nuevaPagina(opts);
    try { await page.context().addInitScript(PASO_LA_PUERTA); } catch (_) {}
    try {
      if (GRABAR) {
        await page.exposeBinding('__bwClick', (_f, clave) => { if (clave) pulsados.add(clave); });
        await page.addInitScript(GRABADOR);
      }
    } catch (_) { /* pestaña sin grabador: la sonda sigue */ }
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

