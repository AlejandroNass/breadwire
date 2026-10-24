/* Sonda del guardado del simulador analógico, en Chrome de verdad.

   Comprueba lo que las pruebas de node no pueden: que al recargar la
   página sigue estando el circuito. Y lo hace por el camino del usuario
   —coger una pieza de la paleta, soltarla en el lienzo, recargar— no
   escribiendo el `localStorage` a mano, que probaría el formato y no la
   función.

   Uso:  node tools/t-sim-store.cjs
         BW_URL=http://127.0.0.1:3110 node tools/t-sim-store.cjs
*/
const { chromium } = require('./_pw.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0;
let fail = 0;
function check(name, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { fail++; console.log('FALLO - ' + name + (extra !== undefined ? '\n        ' + JSON.stringify(extra) : '')); }
}

const piezas = page => page.evaluate(() => document.querySelectorAll('#svgSch .comp').length);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  /* Se empieza de cero para no medir lo que dejó otra pasada. */
  await page.goto(BASE + '/simulador.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.removeItem('wireboard.sim.v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(600);

  const inicial = await piezas(page);
  check('el simulador abre con el ejemplo de siempre', inicial > 0, inicial);

  /* Se limpia y se monta una pieza nueva a mano. */
  await page.click('#btnClear');
  await page.waitForTimeout(300);
  check('«Limpiar» deja el lienzo vacío', (await piezas(page)) === 0, await piezas(page));

  await page.click('#palette .pal-item[data-type="resistor"]');
  const caja = await page.evaluate(() => {
    const r = document.querySelector('#svgSch').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(caja.x, caja.y);
  await page.waitForTimeout(400);
  check('la resistencia se coloca en el lienzo', (await piezas(page)) === 1, await piezas(page));

  /* Lo que de verdad se prueba: recargar. */
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(700);
  const trasRecargar = await piezas(page);
  check('al recargar sigue estando la resistencia', trasRecargar === 1, trasRecargar);

  const guardado = await page.evaluate(() => {
    const raw = localStorage.getItem('wireboard.sim.v1');
    if (!raw) return null;
    const d = JSON.parse(raw);
    return { v: d.v, comps: d.circuit.comps.length, tipos: d.circuit.comps.map(c => c.type) };
  });
  check('el almacén tiene la versión y una pieza', !!guardado && guardado.v === 1 && guardado.comps === 1, guardado);
  check('y la pieza es la resistencia', !!guardado && guardado.tipos[0] === 'resistor', guardado);

  /* El valor también viaja: se selecciona la pieza de verdad (clic en su
     centro), se cambia el número y se recarga. */
  const centro = await page.evaluate(() => {
    const el = document.querySelector('#svgSch .comp');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  if (centro) {
    await page.mouse.click(centro.x, centro.y);
    await page.waitForTimeout(300);
  }
  const hayValor = await page.$('#panelElem [data-field="value"]');
  if (hayValor) {
    await page.fill('#panelElem [data-field="value"]', '2200');
    await page.press('#panelElem [data-field="value"]', 'Tab');
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(800);
    const valor = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('wireboard.sim.v1') || 'null');
      return d && d.circuit.comps[0] ? d.circuit.comps[0].value : null;
    });
    check('el valor editado también se guarda', valor === 2200, valor);
  } else {
    console.log('(sin campo de valor: no se comprueba el número)');
  }

  /* Un almacén corrupto no puede dejar la página en blanco. */
  await page.evaluate(() => localStorage.setItem('wireboard.sim.v1', '{"v":1,"circuit":{'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(700);
  check('con el almacén roto vuelve al ejemplo, no a una página en blanco',
    (await piezas(page)) > 0, await piezas(page));
  check('y no hay errores en consola', errs.length === 0, errs.slice(0, 3));

  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
