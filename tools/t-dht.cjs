'use strict';

/* Sonda del DHT11 (plan 06 · N-08).
   -----------------------------------------------------------------
   La librería `DHT` no se simula: `readTemperature()` y `readHumidity()`
   preguntan a la pieza del montaje. Esto lo comprueba en Chrome:

     · que la pieza se añade con sus dos medidas de fábrica (24 °C, 50 %);
     · que al pulsarla salen sus dos deslizadores;
     · que un sketch con `#include <DHT.h>` y `dht.readTemperature()` lee lo
       que dicen los deslizadores —a 24 °C apaga el LED y a 30 °C lo enciende—;
     · que el 3D la monta sin un error de consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-dht.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Enciende el LED de la 13 cuando pasa de 25 °C. */
const SKETCH = `#include <DHT.h>
DHT dht(2, DHT11);
void setup() {
  dht.begin();
  pinMode(13, OUTPUT);
}
void loop() {
  float t = dht.readTemperature();
  digitalWrite(13, t > 25 ? HIGH : LOW);
  delay(50);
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

  check('la paleta ofrece el DHT11', await page.evaluate(() =>
    !!document.querySelector('#sensorSel option[value="dht"]')));

  await page.click('#btnAddUno');
  await page.waitForTimeout(400);
  await page.selectOption('#sensorSel', 'dht');
  await page.click('#btnAddSensor');
  await page.waitForTimeout(700);

  const ids = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    const d = lab.comps.find(c => c.kind === 'dht');
    return { mcu: mcu && mcu.id, dht: d && d.id, temp: d && d.temp, hum: d && d.hum };
  });
  check('hay un DHT en el montaje', !!ids.dht, JSON.stringify(ids));
  check('nace a 24 °C y 50 %', ids.temp === 24 && ids.hum === 50, `t=${ids.temp} h=${ids.hum}`);
  check('el 2D lo dibuja', await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-dht').length === 1));

  /* ---------- los dos deslizadores ---------- */
  /* Lo que se VE, no el atributo (ver la trampa de `.sim-pick` en t-analog). */
  const seVe = id => page.evaluate(i => {
    const el = document.getElementById(i);
    return !!el && el.offsetWidth > 0 && el.offsetHeight > 0;
  }, id);
  check('los deslizadores no se ven hasta que se pulsa la pieza', !await seVe('dhtCtl'));
  await page.locator('#svgBoard2d .d2-dht .d2-an-body').first().click({ force: true });
  await page.waitForTimeout(400);
  const ctl = await page.evaluate(() => {
    const c = document.getElementById('dhtCtl');
    return {
      oculto: c.hidden,
      t: document.getElementById('dhtT').value,
      h: document.getElementById('dhtH').value,
      out: document.getElementById('dhtOut').textContent
    };
  });
  check('al pulsarlo salen los dos, con lo que mide',
    !ctl.oculto && ctl.t === '24' && ctl.h === '50', JSON.stringify(ctl));
  check('y se ven de verdad', await seVe('dhtCtl'));

  /* ---------- cablear los datos a D2 ---------- */
  const pin = async sel => {
    const el = page.locator(sel).first();
    if (!await el.count()) return false;
    await el.click({ force: true });
    await page.waitForTimeout(150);
    return true;
  };
  await pin(`#svgBoard2d .d2-dht .d2-pin[data-chip="${ids.dht}"][data-pin="2"]`);
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="3"]`);
  await page.waitForTimeout(500);
  const red = await page.evaluate(({ mcu, dht }) => {
    const lab = window.__bwlab();
    const a = lab.netOf ? lab.netOf(dht, 2) : null;
    return { hay: !!a, misma: !!a && a === lab.netOf(mcu, 3) };
  }, ids);
  check('los datos del DHT llegan a D2', red.misma, JSON.stringify(red));

  /* ---------- el sketch ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(500);
  await page.evaluate(code => {
    const ta = document.querySelector('#view-ide .ide-ta');
    ta.value = code;
    ta.dispatchEvent(new Event('input'));
  }, SKETCH);
  await page.waitForTimeout(400);
  await page.click('#ctxIde [data-ide="upload"]');
  await page.waitForTimeout(900);
  await page.click('#tab2d');
  await page.waitForTimeout(900);

  const nivel13 = () => page.evaluate(mcu => {
    const lab = window.__bwlab();
    const c = lab.comps.find(x => x.id === mcu);
    return c && c._mcu ? c._mcu.out[13] : null;
  }, ids.mcu);

  check('a 24 °C el sketch apaga el LED', await nivel13() === 0, 'nivel=' + await nivel13());

  /* ---------- subir la temperatura a 30 °C ---------- */
  await page.evaluate(() => {
    const i = document.getElementById('dhtT');
    i.value = '30';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(900);
  const tras = await page.evaluate(() => {
    const lab = window.__bwlab();
    const d = lab.comps.find(c => c.kind === 'dht');
    const el = document.querySelector('#svgBoard2d .d2-dht');
    return { temp: d && d.temp, rotulo: el ? el.getAttribute('data-t') : null };
  });
  check('el deslizador cambia la temperatura de la pieza', tras.temp === 30, JSON.stringify(tras));
  check('y el dibujo lo dice', tras.rotulo === '30', String(tras.rotulo));
  check('a 30 °C el sketch enciende el LED', await nivel13() === 1, 'nivel=' + await nivel13());

  /* ---------- el 3D ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1400);
  const tres = await page.evaluate(() => {
    const cv = document.getElementById('threeD');
    return { hay: !!window.__bw3d, ancho: cv ? cv.width : 0 };
  });
  check('el 3D monta el DHT sin romperse', tres.hay && tres.ancho > 0, 'ancho=' + tres.ancho);

  /* El desplegable del 3D es otro (`sensorSel3`) y su «Añadir» también: se
     prueba aquí para que no se quede sin enganchar. */
  await page.selectOption('#sensorSel3', 'pot');
  await page.click('#btnAddSensor3');
  await page.waitForTimeout(700);
  check('y el «Añadir» del 3D añade la pieza elegida', await page.evaluate(() =>
    window.__bwlab().comps.filter(c => c.kind === 'pot').length === 1));

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-dht.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
