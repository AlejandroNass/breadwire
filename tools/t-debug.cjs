/* Sonda del depurador del sketch (plan 08 · C-06).
   -----------------------------------------------------------------
   Lo que comprueba en Chrome de verdad:

     · que el IDE tiene los tres botones y que, sin cargar nada, están
       apagados;
     · que un clic en la canaleta pone un punto de ruptura y se ve;
     · que al subir el sketch se para EN esa línea, no después;
     · que la línea se marca en la canaleta y en el código;
     · que el panel de variables trae las globales con su valor;
     · que «Paso» avanza una sentencia y el valor cambia;
     · que «Continuar» sigue y vuelve a parar en el mismo punto;
     · que «Pausa» para un sketch que estaba corriendo;
     · y que nada de eso deja errores en la consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-debug.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

const SKETCH = `int ledState = 0;
int cuenta = 0;
void setup() {
  pinMode(13, OUTPUT);
}
void loop() {
  ledState = 1 - ledState;
  cuenta = cuenta + 1;
  digitalWrite(13, ledState);
  delay(100);
}`;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 980 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await page.reload({ waitUntil: 'networkidle' });

  await page.click('#tab2d');
  await page.waitForTimeout(400);
  await page.click('#btnAddUno');
  await page.waitForTimeout(600);
  await page.click('#tabIde');
  await page.waitForTimeout(500);

  /* ---------- 1 · el sketch ---------- */
  await page.evaluate(code => {
    const ta = document.querySelector('#view-ide .ide-ta');
    ta.value = code;
    ta.dispatchEvent(new Event('input'));
  }, SKETCH);
  await page.waitForTimeout(400);

  const LINEA = SKETCH.split('\n').findIndex(l => l.includes('digitalWrite')) + 1;

  /* ---------- 2 · los botones, antes de cargar ---------- */
  const antes = await page.evaluate(() => {
    const b = n => document.querySelector(`#view-ide .ide-debug [data-ide="${n}"]`);
    return {
      hay: !!document.querySelector('#view-ide .ide-debug'),
      pause: !!b('pause'), step: !!b('step'), cont: !!b('cont'),
      apagados: ['pause', 'step', 'cont'].every(n => b(n) && b(n).disabled)
    };
  });
  check('el IDE trae la barra del depurador con sus tres botones', antes.hay && antes.pause && antes.step && antes.cont);
  check('sin sketch cargado los tres están apagados', antes.apagados);

  /* ---------- 3 · el punto de ruptura, con el ratón en la canaleta ---------- */
  const puesto = await page.evaluate(n => {
    const ln = [...document.querySelectorAll('#view-ide .ide-gutter .ide-ln')]
      .find(el => Number(el.textContent) === n);
    if (!ln) return false;
    ln.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    return true;
  }, LINEA);
  await page.waitForTimeout(300);
  const marcado = await page.evaluate(n => {
    const ln = [...document.querySelectorAll('#view-ide .ide-gutter .ide-ln')]
      .find(el => Number(el.textContent) === n);
    return !!ln && ln.classList.contains('bp');
  }, LINEA);
  check('un clic en la canaleta pone el punto de ruptura', puesto && marcado, 'línea ' + LINEA);

  /* ---------- 4 · subir: se para ahí ---------- */
  await page.click('#ctxIde [data-ide="upload"]');
  await page.waitForTimeout(1200);

  const parado = await page.evaluate(n => {
    const cur = document.querySelector('#view-ide .ide-gutter .ide-ln.cur');
    const vars = [...document.querySelectorAll('#view-ide .ide-var')].map(el => el.textContent.trim());
    const estado = document.querySelector('#view-ide .ide-state');
    return {
      cur: cur ? Number(cur.textContent) : 0,
      banda: !!document.querySelector('#view-ide .ide-curbg'),
      vars,
      estado: estado ? estado.textContent : '',
      pausado: document.querySelector('#view-ide .ide-debug [data-ide="cont"]').disabled === false
    };
  }, LINEA);

  check('al subir se para en la línea del punto de ruptura', parado.cur === LINEA, 'parado en ' + parado.cur + ', esperaba ' + LINEA);
  check('la línea se marca también en el código', parado.banda, 'línea ' + parado.cur);
  check('el estado lo dice', /pausa/i.test(parado.estado), parado.estado);
  check('el panel de variables trae las globales', parado.vars.length >= 2, JSON.stringify(parado.vars));
  check('con su valor (ledState 1, cuenta 1)',
    parado.vars.some(v => /ledState/.test(v) && /1$/.test(v)) && parado.vars.some(v => /cuenta/.test(v) && /1$/.test(v)),
    JSON.stringify(parado.vars));
  check('y «Continuar» se enciende al estar parado', parado.pausado);

  /* ---------- 5 · un paso ---------- */
  await page.click('#view-ide .ide-debug [data-ide="step"]');
  await page.waitForTimeout(500);
  const trasPaso = await page.evaluate(() => {
    const cur = document.querySelector('#view-ide .ide-gutter .ide-ln.cur');
    return {
      cur: cur ? Number(cur.textContent) : 0,
      vars: [...document.querySelectorAll('#view-ide .ide-var')].map(el => el.textContent.trim())
    };
  });
  check('«Paso» avanza a la sentencia siguiente', trasPaso.cur === LINEA + 1, 'línea ' + trasPaso.cur);
  check('y la pata ya se ha escrito: cuenta sigue en 1 y ledState en 1',
    trasPaso.vars.some(v => /cuenta/.test(v) && /1$/.test(v)), JSON.stringify(trasPaso.vars));

  /* ---------- 6 · continuar ---------- */
  await page.click('#view-ide .ide-debug [data-ide="cont"]');
  await page.waitForTimeout(1500);
  const trasCont = await page.evaluate(n => {
    const cur = document.querySelector('#view-ide .ide-gutter .ide-ln.cur');
    return {
      cur: cur ? Number(cur.textContent) : 0,
      vars: [...document.querySelectorAll('#view-ide .ide-var')].map(el => el.textContent.trim())
    };
  }, LINEA);
  check('«Continuar» vuelve a parar en el mismo punto', trasCont.cur === LINEA, 'línea ' + trasCont.cur);
  check('y esta vez cuenta vale 2', trasCont.vars.some(v => /cuenta/.test(v) && /2$/.test(v)), JSON.stringify(trasCont.vars));

  /* ---------- 7 · pausa sobre un sketch que corre ---------- */
  await page.evaluate(() => {
    /* Se quitan los puntos de ruptura para que corra de verdad. */
    for (const el of document.querySelectorAll('#view-ide .ide-gutter .ide-ln.bp')) {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    }
  });
  await page.click('#view-ide .ide-debug [data-ide="cont"]');
  await page.waitForTimeout(600);
  await page.click('#view-ide .ide-debug [data-ide="pause"]');
  await page.waitForTimeout(500);
  const trasPausa = await page.evaluate(() => {
    const cur = document.querySelector('#view-ide .ide-gutter .ide-ln.cur');
    return {
      cur: cur ? Number(cur.textContent) : 0,
      estado: document.querySelector('#view-ide .ide-state').textContent
    };
  });
  check('«Pausa» para un sketch que estaba corriendo', trasPausa.cur > 0, 'línea ' + trasPausa.cur + ' · ' + trasPausa.estado);

  /* ---------- 8 · la consola ---------- */
  check('sin errores en la consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
