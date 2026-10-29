'use strict';

/* Sonda del LCD 16×2 por I²C (plan 06 · N-08).
   -----------------------------------------------------------------
   La librería `LiquidCrystal_I2C` no se simula: `print()` escribe en la
   memoria del controlador, que vive en la pieza. Esto lo comprueba en Chrome:

     · que la pieza está en la paleta de «Piezas» y se añade;
     · que se cablea —SDA y SCL a A4 y A5, como en el Uno— y el 2D la dibuja;
     · que un sketch con `lcd.print()` escribe lo que se ve en el 2D;
     · que lo que cae fuera de la ventana de 16 no se ve (la memoria tiene 40);
     · que el 3D la monta sin un error de consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-lcd.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

const SALUDO = `#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Hola");
  lcd.setCursor(0, 1);
  lcd.print(21.5, 1);
}
void loop() { }`;

/* Lo mismo, pero escribiendo en la columna 20: no se ve. */
const FUERA = `#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(20, 0);
  lcd.print("X");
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

  check('la paleta de piezas tiene el LCD', await page.locator('[data-add="lcd"]').count() === 1);

  await page.click('#btnAddUno');
  await page.waitForTimeout(400);
  await page.click('[data-add="lcd"]');
  await page.waitForTimeout(700);

  const ids = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    const lc = lab.comps.find(c => c.kind === 'lcd');
    return { mcu: mcu && mcu.id, lcd: lc && lc.id, addr: lc && lc.addr, cols: lc && lc.cols, rows: lc && lc.rows };
  });
  check('hay un LCD en el montaje, de 16×2 en 0x27',
    !!ids.lcd && ids.addr === 0x27 && ids.cols === 16 && ids.rows === 2, JSON.stringify(ids));
  check('el 2D lo dibuja', await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-lcd').length === 1));

  /* ---------- cablear SDA y SCL a A4 y A5 ---------- */
  const pin = async sel => {
    const el = page.locator(sel).first();
    if (!await el.count()) return false;
    await el.click({ force: true });
    await page.waitForTimeout(150);
    return true;
  };
  await pin(`#svgBoard2d .d2-lcd .d2-pin[data-chip="${ids.lcd}"][data-pin="3"]`);
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="19"]`);
  await page.waitForTimeout(300);
  await pin(`#svgBoard2d .d2-lcd .d2-pin[data-chip="${ids.lcd}"][data-pin="4"]`);
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="20"]`);
  await page.waitForTimeout(500);
  const red = await page.evaluate(({ mcu, lcd }) => {
    const lab = window.__bwlab();
    const sda = lab.netOf ? lab.netOf(lcd, 3) : null;
    const scl = lab.netOf ? lab.netOf(lcd, 4) : null;
    return {
      sda: !!sda && sda === lab.netOf(mcu, 19),
      scl: !!scl && scl === lab.netOf(mcu, 20)
    };
  }, ids);
  check('el SDA va a A4', red.sda, JSON.stringify(red));
  check('y el SCL a A5', red.scl, JSON.stringify(red));

  /* ---------- el sketch ---------- */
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

  await subir(SALUDO);

  const leido = await page.evaluate(lcd => {
    const lab = window.__bwlab();
    const c = lab.comps.find(x => x.id === lcd);
    const el = document.querySelector('#svgBoard2d .d2-lcd');
    return {
      lines: c ? c.lines : null,
      l0: el ? el.getAttribute('data-line0') : null,
      l1: el ? el.getAttribute('data-line1') : null,
      luz: c ? c.backlight : null
    };
  }, ids.lcd);
  check('el sketch escribe en la pieza', JSON.stringify(leido.lines) === JSON.stringify(['Hola', '21.5']),
    JSON.stringify(leido.lines));
  check('y el 2D lo enseña', leido.l0 === 'Hola' && leido.l1 === '21.5', leido.l0 + ' / ' + leido.l1);
  check('con la luz de fondo encendida', leido.luz === true);

  /* ---------- lo que cae fuera de la ventana ---------- */
  await subir(FUERA);
  const fuera = await page.evaluate(lcd => {
    const lab = window.__bwlab();
    const c = lab.comps.find(x => x.id === lcd);
    const el = document.querySelector('#svgBoard2d .d2-lcd');
    const txt = el ? [...el.querySelectorAll('.d2-lc-txt')].map(t => t.textContent) : [];
    return { lines: c ? c.lines : null, visible: txt };
  }, ids.lcd);
  check('la memoria guarda la columna 20', !!fuera.lines && fuera.lines[0].length === 21,
    JSON.stringify(fuera.lines));
  check('y la ventana de 16 no lo enseña',
    !fuera.visible.some(t => t.includes('X')), JSON.stringify(fuera.visible));

  /* ---------- el 3D ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1600);
  const tres = await page.evaluate(() => {
    const cv = document.getElementById('threeD');
    const st = window.__bw3d ? window.__bw3d.stats() : null;
    return { hay: !!window.__bw3d, ancho: cv ? cv.width : 0, lcds: st ? st.lcds : null, mcus: st ? st.mcus : null };
  });
  check('el 3D monta el LCD sin romperse', tres.hay && tres.ancho > 0, 'ancho=' + tres.ancho);
  check('y la escena lo tiene dentro', tres.lcds === 1 && tres.mcus === 1, JSON.stringify(tres));

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-lcd.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
