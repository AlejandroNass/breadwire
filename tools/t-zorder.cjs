/* Sonda del z-order del plano (traer al frente y mandar al fondo).

   Los cables se pintan antes que las piezas y las piezas en el orden del
   array del circuito, así que «al frente» es mover la pieza al final de
   ese array. Esto comprueba en Chrome que el orden del DOM cambia de
   verdad, que se puede deshacer y que no se pierde ninguna pieza.

   Uso:  node tools/t-zorder.cjs
         BW_URL=http://127.0.0.1:3110/digital.html node tools/t-zorder.cjs
*/
const { chromium } = require('./_pw.cjs');

const URL = process.env.BW_URL || 'http://localhost:3000/digital.html';

let ok = 0;
let fail = 0;
function check(name, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { fail++; console.log('FALLO - ' + name + (extra ? '\n        ' + extra : '')); }
}

/* Los ids de las piezas del plano, en el orden en que se pintan. Se
   miran las tres formas de pieza que dibuja el editor. */
const orden = page => page.evaluate(() =>
  [...document.querySelectorAll('#svgSch .dg-lib, #svgSch .dg-chip, #svgSch .dg-gate')]
    .map(g => g.getAttribute('data-comp')));

/* Selecciona una pieza pinchando en el centro de su caja en pantalla:
   el editor escucha el ratón sobre el SVG, no sobre el modelo. */
async function seleccionar(page, id) {
  const r = await page.evaluate(pid => {
    const el = document.querySelector(`#svgSch [data-comp="${pid}"]`);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, id);
  if (!r) return false;
  await page.mouse.click(r.x, r.y);
  await page.waitForTimeout(150);
  return true;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.click('#tabSch');
  await page.waitForTimeout(200);

  /* El ejemplo que carga la página ya trae varias compuertas. */
  const antes = await orden(page);
  check('el plano trae varias piezas', antes.length >= 2, 'hay ' + antes.length);
  const primera = antes[0];
  const ultima = antes[antes.length - 1];

  /* Seleccionar la primera y traerla al frente. */
  await seleccionar(page, primera);
  await page.click('#btnFrontSch');
  await page.waitForTimeout(250);

  const trasFrente = await orden(page);
  check('«Al frente» la deja la última', trasFrente[trasFrente.length - 1] === primera,
    'orden: ' + trasFrente.join(' | '));
  check('traer al frente no cambia cuántas hay', trasFrente.length === antes.length,
    antes.length + ' → ' + trasFrente.length);

  /* Y ahora al fondo. */
  await page.click('#btnBackSch');
  await page.waitForTimeout(250);
  const trasFondo = await orden(page);
  check('«Al fondo» la deja la primera', trasFondo[0] === primera,
    'orden: ' + trasFondo.join(' | '));

  /* Deshacer devuelve el orden de partida. */
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(350);
  const trasUndo = await orden(page);
  check('deshacer devuelve el orden de partida',
    trasUndo[0] === primera && trasUndo[trasUndo.length - 1] === ultima,
    'orden: ' + trasUndo.join(' | '));

  /* El atajo de teclado hace lo mismo que el botón. */
  await seleccionar(page, primera);
  await page.keyboard.press('Control+Shift+ArrowUp');
  await page.waitForTimeout(250);
  const trasTecla = await orden(page);
  check('Ctrl+Mayús+Arriba también lo sube', trasTecla[trasTecla.length - 1] === primera,
    'orden: ' + trasTecla.join(' | '));

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
