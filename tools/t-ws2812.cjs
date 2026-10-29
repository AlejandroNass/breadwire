'use strict';

/* Sonda de la tira de LED WS2812 (plan 06 · N-08, PLAN 2.1).
   -----------------------------------------------------------------
   La librería `Adafruit_NeoPixel` no se simula: `setPixelColor` y `fill`
   escriben en el búfer del mando y `show()` lo vuelca en la pieza. Esto lo
   comprueba en Chrome:

     · que la pieza está en el desplegable «Sensor» y se añade con sus 8 píxeles;
     · que el 2D la dibuja apagada;
     · que **sin `show()` no se enciende nada** y con `show()` sí;
     · que `setBrightness` se aplica al enseñar;
     · que el 3D la monta (`stats().strips`), sin mirar píxeles de la captura:
       el primer fotograma sale negro y eso engañó con el LCD.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-ws2812.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

const CABECERA = `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800);
`;

/* Enciende el píxel 3 en rojo SIN show(): no se tiene que ver nada. */
const SIN_SHOW = CABECERA + `void setup() {
  tira.begin();
  tira.setPixelColor(3, 255, 0, 0);
}
void loop() { }`;

/* Lo mismo con show(): el píxel 3 en rojo. */
const CON_SHOW = CABECERA + `void setup() {
  tira.begin();
  tira.setPixelColor(3, 255, 0, 0);
  tira.show();
}
void loop() { }`;

/* Y con el brillo a la mitad: 255 se queda en 128. */
const CON_BRILLO = CABECERA + `void setup() {
  tira.begin();
  tira.setBrightness(128);
  tira.setPixelColor(3, 255, 0, 0);
  tira.show();
}
void loop() { }`;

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

  check('el desplegable ofrece la tira', await page.evaluate(() =>
    !!document.querySelector('#sensorSel option[value="strip"]')));

  await page.click('#btnAddUno');
  await page.waitForTimeout(400);
  await page.selectOption('#sensorSel', 'strip');
  await page.click('#btnAddSensor');
  await page.waitForTimeout(700);

  const ids = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    const st = lab.comps.find(c => c.kind === 'strip');
    return { mcu: mcu && mcu.id, strip: st && st.id, n: st && st.n, px: st && st.pixels.length };
  });
  check('hay una tira de 8 píxeles en el montaje', !!ids.strip && ids.n === 8 && ids.px === 8, JSON.stringify(ids));
  check('el 2D la dibuja apagada', await page.evaluate(() => {
    const g = document.querySelector('#svgBoard2d .d2-strip');
    if (!g) return false;
    return g.querySelectorAll('.d2-st-px').length === 8 && g.querySelectorAll('.d2-st-px.on').length === 0;
  }));

  /* ---------- cablear el DIN a D6 ---------- */
  const pin = async sel => {
    const el = page.locator(sel).first();
    if (!await el.count()) return false;
    await el.click({ force: true });
    await page.waitForTimeout(150);
    return true;
  };
  await pin(`#svgBoard2d .d2-strip .d2-pin[data-chip="${ids.strip}"][data-pin="2"]`);
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="7"]`);
  await page.waitForTimeout(500);
  const red = await page.evaluate(({ mcu, strip }) => {
    const lab = window.__bwlab();
    const a = lab.netOf ? lab.netOf(strip, 2) : null;
    return { hay: !!a, misma: !!a && a === lab.netOf(mcu, 7) };
  }, ids);
  check('el DIN de la tira llega a D6', red.misma, JSON.stringify(red));

  /* ---------- el sketch, en tres tandas ---------- */
  const subir = async code => {
    await page.click('#tabIde');
    await page.waitForTimeout(500);
    await page.evaluate(c => {
      const ta = document.querySelector('#view-ide .ide-ta');
      ta.value = c;
      ta.dispatchEvent(new Event('input'));
    }, code);
    await page.waitForTimeout(400);
    await page.click('#ctxIde [data-ide="upload"]');
    await page.waitForTimeout(900);
    await page.click('#tab2d');
    await page.waitForTimeout(900);
  };
  const leer = () => page.evaluate(strip => {
    const lab = window.__bwlab();
    const c = lab.comps.find(x => x.id === strip);
    const g = document.querySelector('#svgBoard2d .d2-strip');
    return {
      px3: c && c.pixels[3],
      on: g ? g.querySelectorAll('.d2-st-px.on').length : null,
      attr: g ? g.getAttribute('data-px') : null
    };
  }, ids.strip);

  await subir(SIN_SHOW);
  const sin = await leer();
  check('**sin `show()` no se enciende nada**', JSON.stringify(sin.px3) === JSON.stringify([0, 0, 0]),
    JSON.stringify(sin.px3));
  check('y el 2D sigue apagado', sin.on === 0, 'encendidos=' + sin.on);

  await subir(CON_SHOW);
  const con = await leer();
  check('con `show()` el píxel 3 se pone rojo', JSON.stringify(con.px3) === JSON.stringify([255, 0, 0]),
    JSON.stringify(con.px3));
  check('y el 2D lo enseña (uno encendido de ocho)', con.on === 1, 'encendidos=' + con.on);
  check('y el dibujo lleva el color en sus datos', /^0,0,0;0,0,0;0,0,0;255,0,0/.test(String(con.attr)),
    String(con.attr).slice(0, 40));

  await subir(CON_BRILLO);
  const medio = await leer();
  check('`setBrightness(128)` deja el rojo a la mitad', JSON.stringify(medio.px3) === JSON.stringify([128, 0, 0]),
    JSON.stringify(medio.px3));

  /* ---------- el 3D ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1600);
  const tres = await page.evaluate(() => {
    const cv = document.getElementById('threeD');
    const st = window.__bw3d ? window.__bw3d.stats() : null;
    return { hay: !!window.__bw3d, ancho: cv ? cv.width : 0, strips: st ? st.strips : null };
  });
  check('el 3D monta la tira sin romperse', tres.hay && tres.ancho > 0, 'ancho=' + tres.ancho);
  check('y la escena la tiene dentro', tres.strips === 1, JSON.stringify(tres));

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-ws2812.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
