'use strict';

/* Sonda del potenciómetro y la LDR (plan 06 · N-08).
   -----------------------------------------------------------------
   Las dos son módulos de tres patas —VCC, AO y GND— y las dos tienen que
   hacer lo que hacen de verdad: entregar en AO un valor que el ADC convierte
   en un número. Esto lo comprueba en Chrome:

     · que las dos piezas se añaden y el 2D las dibuja;
     · que al pulsarlas sale su deslizador, con el rótulo que toca;
     · que un sketch con `analogRead` lee lo que dice el deslizador —al 50 %
       enciende el LED y al 10 % lo apaga—;
     · que el 3D monta las dos piezas sin un error de consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-analog.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Enciende el LED de la 13 cuando el sensor pasa de la mitad. */
const LEER = `const int SENSOR = A0;
void setup() {
  pinMode(SENSOR, INPUT);
  pinMode(13, OUTPUT);
}
void loop() {
  int v = analogRead(SENSOR);
  digitalWrite(13, v > 500 ? HIGH : LOW);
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

  const ofrece = v => page.evaluate(k =>
    !!document.querySelector(`#sensorSel option[value="${k}"]`), v);
  check('la paleta ofrece el potenciómetro', await ofrece('pot'));
  check('la paleta ofrece la LDR', await ofrece('ldr'));

  await page.click('#btnAddUno');
  await page.waitForTimeout(400);
  await page.selectOption('#sensorSel', 'pot');
  await page.click('#btnAddSensor');
  await page.waitForTimeout(500);
  await page.selectOption('#sensorSel', 'ldr');
  await page.click('#btnAddSensor');
  await page.waitForTimeout(700);

  const ids = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    const pot = lab.comps.find(c => c.kind === 'pot');
    const ldr = lab.comps.find(c => c.kind === 'ldr');
    return {
      mcu: mcu && mcu.id, pot: pot && pot.id, ldr: ldr && ldr.id,
      pos: pot && pot.pos, lux: ldr && ldr.lux
    };
  });
  check('hay un potenciómetro y una LDR en el montaje', !!ids.pot && !!ids.ldr, JSON.stringify(ids));
  check('los dos nacen al 50 %', ids.pos === 50 && ids.lux === 50, `pos=${ids.pos} lux=${ids.lux}`);
  check('el 2D dibuja el potenciómetro', await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-pot').length === 1));
  check('y la LDR', await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-ldr').length === 1));

  /* ---------- el deslizador ---------- */
  /* Lo que se VE, no el atributo: `.sim-pick` trae `display:inline-flex` y el
     deslizador estuvo a la vista con el `hidden` puesto hasta que se añadió
     `.dig-ctx .sim-pick[hidden]{display:none}`. */
  const seVe = id => page.evaluate(i => {
    const el = document.getElementById(i);
    return !!el && el.offsetWidth > 0 && el.offsetHeight > 0;
  }, id);
  check('el deslizador no se ve hasta que se pulsa una pieza', !await seVe('anCtl'));
  await page.locator('#svgBoard2d .d2-pot .d2-an-body').first().click({ force: true });
  await page.waitForTimeout(400);
  const ctl = await page.evaluate(() => {
    const c = document.getElementById('anCtl');
    const i = document.getElementById('anVal');
    const l = document.getElementById('anLbl');
    return { oculto: c.hidden, valor: i ? i.value : null, rotulo: l ? l.textContent : null };
  });
  check('al pulsar el potenciómetro sale su deslizador, en «Posición»',
    !ctl.oculto && ctl.valor === '50' && ctl.rotulo === 'Posición', JSON.stringify(ctl));
  check('y se ve de verdad', await seVe('anCtl'));

  await page.locator('#svgBoard2d .d2-ldr .d2-an-body').first().click({ force: true });
  await page.waitForTimeout(400);
  const ctl2 = await page.evaluate(() => document.getElementById('anLbl').textContent);
  check('y al pulsar la LDR el rótulo pasa a «Luz»', ctl2 === 'Luz', ctl2);

  /* ---------- cablear el AO a A0 ---------- */
  const pin = async sel => {
    const el = page.locator(sel).first();
    if (!await el.count()) return false;
    await el.click({ force: true });
    await page.waitForTimeout(150);
    return true;
  };
  await pin(`#svgBoard2d .d2-pot .d2-pin[data-chip="${ids.pot}"][data-pin="2"]`);
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="15"]`);
  await page.waitForTimeout(500);
  const red = await page.evaluate(({ mcu, pot }) => {
    const lab = window.__bwlab();
    const a = lab.netOf ? lab.netOf(pot, 2) : null;
    return { hay: !!a, misma: !!a && a === lab.netOf(mcu, 15) };
  }, ids);
  check('el AO del potenciómetro llega a A0', red.misma, JSON.stringify(red));

  /* ---------- el sketch ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(500);
  await page.evaluate(code => {
    const ta = document.querySelector('#view-ide .ide-ta');
    ta.value = code;
    ta.dispatchEvent(new Event('input'));
  }, LEER);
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

  check('al 50 % el sketch enciende el LED', await nivel13() === 1, 'nivel=' + await nivel13());

  /* ---------- mover el cursor al 10 % ----------
     El deslizador escribe en la pieza que se está mirando, y ahora mismo es
     la LDR: hay que volver a pulsar el potenciómetro. */
  await page.locator('#svgBoard2d .d2-pot .d2-an-body').first().click({ force: true });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const i = document.getElementById('anVal');
    i.value = '10';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(900);
  const tras = await page.evaluate(() => {
    const lab = window.__bwlab();
    const pot = lab.comps.find(c => c.kind === 'pot');
    const el = document.querySelector('#svgBoard2d .d2-pot');
    return { pos: pot && pot.pos, rotulo: el ? el.getAttribute('data-pct') : null };
  });
  check('el deslizador cambia el cursor de la pieza', tras.pos === 10, JSON.stringify(tras));
  check('y el dibujo lo dice', tras.rotulo === '10', String(tras.rotulo));
  check('al 10 % el sketch apaga el LED', await nivel13() === 0, 'nivel=' + await nivel13());

  /* ---------- el 3D ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1400);
  const tres = await page.evaluate(() => {
    const cv = document.getElementById('threeD');
    const st = window.__bw3d ? window.__bw3d.stats() : null;
    return { hay: !!window.__bw3d, ancho: cv ? cv.width : 0, analogs: st ? st.analogs : null };
  });
  check('el 3D monta las dos piezas sin romperse', tres.hay && tres.ancho > 0, 'ancho=' + tres.ancho);
  check('y la escena las tiene dentro', tres.analogs === 2, JSON.stringify(tres));

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-analog.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
