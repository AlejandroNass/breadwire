'use strict';

/* Sonda del servo SG90 (plan 06 · N-08).
   -----------------------------------------------------------------
   La librería `Servo` no existía en el simulador: `#include <Servo.h>` daba
   «la biblioteca aún no está». Esto comprueba, en Chrome de verdad, que un
   sketch con `Servo` mueve el servo **que está en la placa**:

     · que la paleta tiene la pieza y que al añadirla aparece en el 2D;
     · que se puede cablear como cualquier otra (tres patas);
     · que al subir un barrido, el ángulo del dibujo **cambia** y recorre los
       dos extremos, no se queda en 90°;
     · que el 3D monta la pieza sin un error de consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-servo.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

const BARRIDO = `#include <Servo.h>
Servo brazo;
void setup() {
  brazo.attach(9);
}
void loop() {
  brazo.write(0);
  delay(300);
  brazo.write(180);
  delay(300);
}`;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 980 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#tab2d');
  await page.waitForTimeout(400);

  /* ---------- 1 · la pieza está y se añade ---------- */
  /* Las piezas de fuera de la placa salen de un desplegable con su «Añadir». */
  await page.selectOption('#sensorSel', 'servo');
  const hayBoton = await page.locator('#btnAddSensor').count();
  check('la paleta ofrece el servo', hayBoton === 1 &&
    await page.evaluate(() => !!document.querySelector('#sensorSel option[value="servo"]')));

  await page.click('#btnAddUno');
  await page.waitForTimeout(400);
  await page.click('#btnAddSensor');
  await page.waitForTimeout(600);

  const ids = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    const sv = lab.comps.find(c => c.kind === 'servo');
    return { mcu: mcu && mcu.id, sv: sv && sv.id };
  });
  check('hay un servo en el montaje', !!ids.sv, JSON.stringify(ids));
  check('el 2D lo dibuja con su ángulo', await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-servo').length === 1));

  /* ---------- 2 · cablearlo ---------- */
  const pin = async sel => {
    const el = page.locator(sel).first();
    if (!await el.count()) return false;
    await el.click({ force: true });
    await page.waitForTimeout(150);
    return true;
  };
  /* La señal (pata 3) a la 9 del Arduino, que es la pata 10 de la pieza. */
  await pin(`#svgBoard2d .d2-servo .d2-pin[data-chip="${ids.sv}"][data-pin="3"]`);
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="10"]`);
  await page.waitForTimeout(500);
  const cableado = await page.evaluate(({ mcu, sv }) => {
    const lab = window.__bwlab();
    const a = lab.netOf ? lab.netOf(sv, 3) : null;
    const b = lab.netOf ? lab.netOf(mcu, 10) : null;
    return { a, b, iguales: !!a && a === b };
  }, ids);
  check('la señal queda en la red de la pata 9', cableado.iguales, JSON.stringify(cableado));

  /* ---------- 3 · el sketch ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(500);
  await page.evaluate(code => {
    const ta = document.querySelector('#view-ide .ide-ta');
    ta.value = code;
    ta.dispatchEvent(new Event('input'));
  }, BARRIDO);
  await page.waitForTimeout(400);
  const compila = await page.evaluate(() => {
    const c = document.querySelector('#view-ide .ide-console');
    return c ? c.textContent : '';
  });
  check('el sketch con Servo compila sin quejarse de la biblioteca',
    !/biblioteca/i.test(compila), compila.split('\n').filter(Boolean).slice(0, 1).join(''));

  await page.click('#ctxIde [data-ide="upload"]');
  await page.waitForTimeout(800);
  await page.click('#tab2d');
  await page.waitForTimeout(700);

  /* ---------- 4 · el servo se mueve ---------- */
  const angulos = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < 18; i++) {
      const el = document.querySelector('#svgBoard2d .d2-servo');
      out.push(el ? Number(el.getAttribute('data-angle')) : null);
      await new Promise(r => setTimeout(r, 120));
    }
    return out;
  });
  const vistos = [...new Set(angulos.filter(a => a !== null))];
  check('el ángulo del servo cambia', vistos.length > 1, 'ángulos: ' + vistos.join(','));
  check('y recorre los dos extremos',
    vistos.includes(0) && vistos.includes(180), 'ángulos: ' + vistos.join(','));
  check('no se queda en los 90° de fábrica', !(vistos.length === 1 && vistos[0] === 90));

  /* ---------- 5 · el 3D lo monta ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1400);
  const tres = await page.evaluate(() => {
    const v = window.__bw3d;
    const cv = document.getElementById('threeD');
    return { hay: !!v, ancho: cv ? cv.width : 0 };
  });
  check('el 3D monta el servo sin romperse', tres.hay && tres.ancho > 0, 'ancho=' + tres.ancho);

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-servo.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
