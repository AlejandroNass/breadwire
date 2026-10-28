/* Sonda del taller de bloques del Arduino (plan 03 · T2).

   Abre el IDE, se asegura de que hay un Arduino, cambia a «Bloques» y
   comprueba que Blockly dibuja su taller y que el C++ generado llega al
   editor. Vuelve a «Texto» y comprueba que el editor se puede escribir.

   Usa `BW_URL` (por defecto el 3000). */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.sound.v1', '0');
  });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  /* Plan 07 · E-01: Blockly pesa 1,1 MB y **no** viaja con la página. Se pide
     la primera vez que se abre el taller, así que aquí tiene que NO estar. Si
     alguien vuelve a poner el `<script>` en `digital.html`, esto lo dice. */
  const antes = await page.evaluate(() => ({
    blockly: typeof window.Blockly,
    pedido: [...document.querySelectorAll('script[src]')].some(s => /blockly/.test(s.src))
  }));
  check('Blockly no se descarga con la página', antes.blockly === 'undefined' && !antes.pedido, antes);

  await page.click('#tabIde');
  await page.waitForTimeout(800);

  /* Si no hay Arduino en la placa, el IDE ofrece añadir uno. */
  const vacio = await page.locator('[data-ide="add"]:visible').count();
  if (vacio) {
    await page.click('[data-ide="add"]');
    await page.waitForTimeout(1200);
  }
  check('el IDE está disponible con un Arduino', await page.locator('[data-ide="vblocks"]').count() === 1);

  await page.click('[data-ide="vblocks"]');
  await page.waitForTimeout(1800);

  check('y aparece al abrir el taller', await page.evaluate(() => typeof window.Blockly === 'object'));

  const taller = await page.evaluate(() => {
    const box = document.querySelector('[data-ide="blocks"]');
    const ta = document.querySelector('.ide-ta');
    return {
      visible: !!(box && !box.hidden),
      svg: box ? box.querySelectorAll('svg').length : 0,
      bloques: box ? box.querySelectorAll('.blocklyDraggable').length : 0,
      codigo: ta ? ta.value : '',
      soloLectura: ta ? ta.readOnly : null
    };
  });
  check('el taller de bloques se ve', taller.visible, taller);
  check('Blockly dibuja su lienzo', taller.svg > 0, taller);
  check('con los bloques de arranque', taller.bloques >= 2, taller);
  check('el C++ generado llega al editor', /void setup\(\)/.test(taller.codigo) && /digitalWrite\(13/.test(taller.codigo), { codigo: taller.codigo.slice(0, 120) });
  check('y el editor queda de sólo lectura', taller.soloLectura === true, taller);

  /* Volver a texto: se puede escribir otra vez. */
  await page.click('[data-ide="vcode"]');
  await page.waitForTimeout(600);
  const texto = await page.evaluate(() => {
    const ta = document.querySelector('.ide-ta');
    const box = document.querySelector('[data-ide="blocks"]');
    return { soloLectura: ta.readOnly, oculto: box.hidden };
  });
  check('«Texto» devuelve el editor editable', texto.soloLectura === false, texto);
  check('y esconde el taller', texto.oculto === true, texto);

  check('0 errores de consola', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
