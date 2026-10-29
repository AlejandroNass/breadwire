'use strict';

/* Sonda del sensor de ultrasonidos HC-SR04 (plan 06 · N-08).
   -----------------------------------------------------------------
   El sensor tiene que hacer lo que hace uno de verdad: `pulseIn()` devuelve
   `distancia · 58` µs, y el deslizador cambia esa distancia. Esto lo
   comprueba en Chrome:

     · que la pieza está en la paleta y se añade;
     · que al pulsarla sale el deslizador de la distancia;
     · que un sketch con `pulseIn` mide lo que dice el deslizador —a 30 cm
       enciende el LED y a 100 cm lo apaga—;
     · que el 3D monta la pieza sin un error de consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-sonar.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Enciende el LED de la 13 si el obstáculo está entre 20 y 40 cm. */
const MEDIR = `const int TRIG = 9;
const int ECO = 10;
void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECO, INPUT);
  pinMode(13, OUTPUT);
  digitalWrite(TRIG, LOW);
}
void loop() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long cm = pulseIn(ECO, HIGH, 30000) / 58;
  digitalWrite(13, cm > 20 && cm < 40 ? HIGH : LOW);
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

  await page.selectOption('#sensorSel', 'sonar');
  check('la paleta ofrece el sensor', await page.evaluate(() =>
    !!document.querySelector('#sensorSel option[value="sonar"]')));

  await page.click('#btnAddUno');
  await page.waitForTimeout(400);
  await page.click('#btnAddSensor');
  await page.waitForTimeout(700);

  const ids = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    const sn = lab.comps.find(c => c.kind === 'sonar');
    return { mcu: mcu && mcu.id, sn: sn && sn.id, cm: sn && sn.cm };
  });
  check('hay un sensor en el montaje, a 30 cm de fábrica', !!ids.sn && ids.cm === 30, JSON.stringify(ids));
  check('el 2D lo dibuja', await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-sonar').length === 1));

  /* ---------- el deslizador ---------- */
  /* Se mira lo que se VE, no sólo el atributo `hidden`: `.sim-pick` trae
     `display:inline-flex` y durante un tiempo el deslizador estuvo a la vista
     con el `hidden` puesto. */
  const seVe = id => page.evaluate(i => {
    const el = document.getElementById(i);
    return !!el && el.offsetWidth > 0 && el.offsetHeight > 0;
  }, id);
  check('el deslizador no se ve hasta que se pulsa el sensor', !await seVe('sonarCtl'));
  await page.locator('#svgBoard2d .d2-sn-body').first().click({ force: true });
  await page.waitForTimeout(400);
  const ctl = await page.evaluate(() => {
    const c = document.getElementById('sonarCtl');
    const i = document.getElementById('sonarCm');
    return { oculto: c.hidden, valor: i ? i.value : null };
  });
  check('al pulsar el sensor sale el deslizador, con su distancia', !ctl.oculto && ctl.valor === '30',
    JSON.stringify(ctl));

  /* ---------- cablear ---------- */
  const pin = async sel => {
    const el = page.locator(sel).first();
    if (!await el.count()) return false;
    await el.click({ force: true });
    await page.waitForTimeout(150);
    return true;
  };
  await pin(`#svgBoard2d .d2-sonar .d2-pin[data-chip="${ids.sn}"][data-pin="2"]`);
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="10"]`);
  await page.waitForTimeout(300);
  await pin(`#svgBoard2d .d2-sonar .d2-pin[data-chip="${ids.sn}"][data-pin="3"]`);
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="11"]`);
  await page.waitForTimeout(500);
  const redes = await page.evaluate(({ mcu, sn }) => {
    const lab = window.__bwlab();
    const t = lab.netOf ? lab.netOf(sn, 2) : null;
    const e = lab.netOf ? lab.netOf(sn, 3) : null;
    return {
      trig: !!t && t === lab.netOf(mcu, 10),
      echo: !!e && e === lab.netOf(mcu, 11)
    };
  }, ids);
  check('el disparo va a la pata 9', redes.trig, JSON.stringify(redes));
  check('y el eco a la 10', redes.echo, JSON.stringify(redes));

  /* ---------- el sketch ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(500);
  await page.evaluate(code => {
    const ta = document.querySelector('#view-ide .ide-ta');
    ta.value = code;
    ta.dispatchEvent(new Event('input'));
  }, MEDIR);
  await page.waitForTimeout(400);
  await page.click('#ctxIde [data-ide="upload"]');
  await page.waitForTimeout(900);
  await page.click('#tab2d');
  await page.waitForTimeout(900);

  /* El nivel de la pata 13 (D13, pin 13 del núcleo) leído del motor, no del
     dibujo: es lo que decide el sketch. */
  const nivel13 = () => page.evaluate(mcu => {
    const lab = window.__bwlab();
    const c = lab.comps.find(x => x.id === mcu);
    return c && c._mcu ? c._mcu.out[13] : null;
  }, ids.mcu);

  await page.waitForTimeout(400);
  check('a 30 cm el sketch enciende el LED', await nivel13() === 1, 'nivel=' + await nivel13());

  /* ---------- mover el deslizador a 100 cm ---------- */
  await page.evaluate(() => {
    const i = document.getElementById('sonarCm');
    i.value = '100';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(900);
  const tras = await page.evaluate(() => {
    const lab = window.__bwlab();
    const sn = lab.comps.find(c => c.kind === 'sonar');
    const el = document.querySelector('#svgBoard2d .d2-sonar');
    return { cm: sn && sn.cm, rotulo: el ? el.getAttribute('data-cm') : null };
  });
  check('el deslizador cambia la distancia del sensor', tras.cm === 100, JSON.stringify(tras));
  check('y el dibujo lo dice', tras.rotulo === '100', String(tras.rotulo));
  check('a 100 cm el sketch apaga el LED', await nivel13() === 0, 'nivel=' + await nivel13());

  /* ---------- el 3D ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1400);
  const tres = await page.evaluate(() => {
    const cv = document.getElementById('threeD');
    return { hay: !!window.__bw3d, ancho: cv ? cv.width : 0 };
  });
  check('el 3D monta el sensor sin romperse', tres.hay && tres.ancho > 0, 'ancho=' + tres.ancho);

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-sonar.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
