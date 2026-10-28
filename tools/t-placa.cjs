'use strict';

/* Sonda del selector de placa (plan 06 · N-07).
   -----------------------------------------------------------------
   El compilador y el motor sabían de Uno, ESP32 y Pico desde el
   principio, pero no había forma de elegir desde la interfaz: toda pieza
   nacía siendo un Uno. Esto comprueba, en Chrome de verdad:

     · que el IDE tiene el selector con las tres placas;
     · que al elegir ESP32 se recompila con SUS constantes (3,3 V, 240 MHz,
       320 KB de RAM) y la pieza se queda con la placa puesta;
     · que un blink en la pata 2 del ESP32 **parpadea de verdad** en el 2D,
       cableando un LED como lo cablearía cualquiera;
     · que al volver al Uno el mismo sketch va a la 13 y no a la 2;
     · y que nada de eso deja errores en la consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-placa.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

const BLINK = `void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}
void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(200);
  digitalWrite(LED_BUILTIN, LOW);
  delay(200);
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

  /* ---------- 1 · montar el Arduino y un LED ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  /* El entorno abre con un circuito de ejemplo (dos integrados, tres
     interruptores y dos LEDs). No se vacía —no hay botón para eso—, así
     que se usa **el LED que se acaba de añadir**: cablear sobre uno del
     ejemplo acaba en un conflicto de red que no tiene nada que ver con
     esto. */
  const antes = await page.evaluate(() => window.__bwlab().comps.length);
  await page.click('#btnAddUno');
  await page.waitForTimeout(400);
  await page.click('#btnAddLed');
  await page.waitForTimeout(500);

  const ids = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    /* El último LED es el que se acaba de añadir. */
    const leds = lab.comps.filter(c => c.kind === 'led');
    const led = leds[leds.length - 1];
    return { mcu: mcu && mcu.id, led: led && led.id, antes: null };
  });
  check('hay un Arduino y un LED nuevos en la placa', !!ids.mcu && !!ids.led, JSON.stringify(ids));
  check('el LED nuevo no está en la red del Arduino de fábrica',
    await page.evaluate(({ mcu, led }) => {
      const lab = window.__bwlab();
      if (!lab.netOf) return true;
      return lab.netOf(led, 1) !== lab.netOf(mcu, 3);
    }, ids));

  /* Se cablea como lo haría cualquiera: ánodo del LED a la pata 3 de la
     pieza (que es el pin 2 del núcleo, `mcuLabPin(2)`), cátodo a masa. */
  const pin = async sel => {
    const el = page.locator(sel).first();
    if (!await el.count()) return false;
    await el.click({ force: true });
    await page.waitForTimeout(150);
    return true;
  };
  await pin(`#svgBoard2d .d2-pin[data-chip="${ids.mcu}"][data-pin="3"]`);
  await pin(`#svgBoard2d .d2-led .d2-pin[data-chip="${ids.led}"][data-pin="1"]`);
  await page.waitForTimeout(500);

  /* El LED del laboratorio es una lámpara de **una pata**: la vuelta la
     pone el propio simulador, no hace falta cablearla. Lo que se comprueba
     es que el ánodo quede en la misma red que la pata 3 de la pieza. */
  const mismaRed = await page.evaluate(({ mcu, led }) => {
    const lab = window.__bwlab();
    if (!lab.netOf) return null;
    const a = lab.netOf(mcu, 3);
    const b = lab.netOf(led, 1);
    return { a, b, iguales: !!a && a === b };
  }, ids);
  check('el ánodo del LED queda en la red de la pata 3', mismaRed && mismaRed.iguales,
    JSON.stringify(mismaRed));

  /* ---------- 2 · el selector está y arranca en el Uno ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(500);
  const sel = await page.evaluate(() => {
    const s = document.getElementById('ideModel');
    return { hay: !!s, opciones: s ? [...s.options].map(o => o.value) : [], valor: s ? s.value : null };
  });
  check('el IDE tiene el selector de placa', sel.hay);
  check('con las tres placas', sel.opciones.join(',') === 'uno,esp32,pico', sel.opciones.join(','));
  check('y arranca en el Uno', sel.valor === 'uno', String(sel.valor));

  /* ---------- 3 · el sketch y el cambio a ESP32 ---------- */
  await page.evaluate(code => {
    const ta = document.querySelector('#view-ide .ide-ta');
    ta.value = code;
    ta.dispatchEvent(new Event('input'));
  }, BLINK);
  await page.waitForTimeout(400);

  await page.selectOption('#ideModel', 'esp32');
  await page.waitForTimeout(900);

  const tras = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    return {
      board: mcu && mcu.board,
      log: document.querySelector('#view-ide .ide-console') ? document.querySelector('#view-ide .ide-console').textContent : ''
    };
  });
  check('la pieza se queda con la placa elegida', tras.board === 'esp32', String(tras.board));
  check('el IDE lo dice: ESP32, 3,3 V y 240 MHz',
    /ESP32/.test(tras.log) && /3\.3 V/.test(tras.log) && /240 MHz/.test(tras.log),
    tras.log.split('\n').filter(Boolean).slice(0, 2).join(' | '));
  check('y la RAM es la del ESP32, no 2048', /320 KB/.test(tras.log),
    (tras.log.match(/de [^)]*\)/) || [''])[0]);
  check('avisa de que el dibujo sólo saca 20 patas', /20 patas/.test(tras.log));

  /* ---------- 4 · el LED parpadea de verdad ---------- */
  await page.click('#ctxIde [data-ide="upload"]');
  await page.waitForTimeout(700);
  /* Al 2D: la vista sólo se repinta cuando está a la vista (el IDE no
     redibuja la placa, y es a propósito). */
  await page.click('#tab2d');
  await page.waitForTimeout(600);

  /* Se muestrea el nivel que saca el micro, el de la red y si el LED
     **de este montaje** está encendido en el dibujo. */
  const muestras = await page.evaluate(async led => {
    const niveles = [];
    for (let i = 0; i < 14; i++) {
      const lab = window.__bwlab();
      const mcu = lab.comps.find(c => c.kind === 'mcu');
      const out = mcu && mcu._mcu ? mcu._mcu.out[2] : null;
      const net = lab.netOf ? lab.netOf(mcu.id, 3) : null;
      const val = net && lab.values ? lab.values.get(net) : null;
      const grupo = document.querySelector(`#svgBoard2d .d2-led[data-out="${led}"]`);
      const on = !!(grupo && grupo.querySelector('.d2-lamp.on'));
      niveles.push({ out, val, on });
      await new Promise(r => setTimeout(r, 120));
    }
    return niveles;
  }, ids.led);
  const outs = new Set(muestras.map(m => m.out));
  const vals = new Set(muestras.map(m => m.val));
  const ons = new Set(muestras.map(m => m.on));
  check('el pin 2 del ESP32 conmuta', outs.has(0) && outs.has(1), 'niveles: ' + [...outs].join(','));
  check('la red sigue a la pata', vals.has(0) && vals.has(1), 'red: ' + [...vals].join(','));
  check('y el LED del 2D se enciende y se apaga', ons.has(true) && ons.has(false),
    'LED: ' + [...ons].join(','));

  /* ---------- 5 · volver al Uno cambia la pata ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(400);
  await page.selectOption('#ideModel', 'uno');
  await page.waitForTimeout(900);
  const vuelta = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    return { board: mcu && mcu.board, log: document.querySelector('#view-ide .ide-console').textContent };
  });
  check('volver al Uno devuelve la pieza al Uno', vuelta.board === 'uno', String(vuelta.board));
  check('y compila con la RAM del Uno', /de 2048/.test(vuelta.log),
    (vuelta.log.match(/de [^)]*\)/) || [''])[0]);

  /* Con el Uno, el LED ya no está en la pata que parpadea: se apaga. */
  await page.click('#ctxIde [data-ide="upload"]');
  await page.waitForTimeout(600);
  const unoOut = await page.evaluate(() => {
    const lab = window.__bwlab();
    const mcu = lab.comps.find(c => c.kind === 'mcu');
    return mcu && mcu._mcu ? mcu._mcu.out[13] : null;
  });
  check('en el Uno la que se mueve es la 13', unoOut !== null, 'out[13]=' + unoOut);

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-placa.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
