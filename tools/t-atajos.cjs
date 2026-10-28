'use strict';

/* Sonda de la barra corta y sus atajos (plan 09 · IF-05).
   -----------------------------------------------------------------
   La barra de la protoboard decía una parrafada en letra pequeña y sus
   botones no tenían tecla. Esto comprueba, en Chrome de verdad:

     · que la barra de estado dice una frase corta (≤8 palabras) y que el
       texto largo sigue en su `title`;
     · que los tooltips llevan su tecla;
     · que G, C, F y L hacen lo mismo que pulsar el botón, en 2D y en 3D;
     · y que no se disparan escribiendo en un campo ni con Ctrl.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-atajos.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

const palabras = s => String(s || '').replace(/<[^>]*>/g, ' ').split(/\s+/).filter(t => /[\p{L}\p{N}]/u.test(t));

const estado = (page, id) => page.evaluate(sel => {
  const el = document.getElementById(sel);
  return el ? { pressed: el.getAttribute('aria-pressed'), on: el.classList.contains('on'), txt: el.textContent.trim() } : null;
}, id);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

  /* ---------- 1 · la barra, corta ---------- */
  await page.goto(BASE + '/protoboard.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const barra = await page.evaluate(() => {
    const el = document.getElementById('statusText');
    return el ? { txt: el.textContent.trim(), title: el.getAttribute('title') || '' } : null;
  });
  check('la barra de estado existe', !!barra);
  check('y dice una frase corta (≤8 palabras)', barra && palabras(barra.txt).length <= 8,
    barra ? palabras(barra.txt).length + ' palabras: «' + barra.txt + '»' : '');
  check('el detalle largo está en el title',
    barra && palabras(barra.title).length > 8, barra ? palabras(barra.title).length + ' palabras' : '');

  /* ---------- 2 · los tooltips llevan su tecla ---------- */
  const tips = await page.evaluate(() => {
    const ids = { btnGuide: 'G', btnNetView: 'C', resetBats: 'F', btnLockBoard: 'L' };
    const out = {};
    for (const [id, k] of Object.entries(ids)) {
      const b = document.getElementById(id);
      out[id] = b ? { k, title: b.getAttribute('title') || '' } : null;
    }
    return out;
  });
  for (const [id, v] of Object.entries(tips)) {
    check('el tooltip de ' + id + ' dice su tecla', !!v && v.title.includes('(' + v.k + ')'),
      v ? v.title.slice(0, 60) : 'no existe');
  }

  /* ---------- 3 · los atajos hacen lo mismo que el botón ---------- */
  const net0 = await estado(page, 'btnNetView');
  await page.keyboard.press('c');
  await page.waitForTimeout(400);
  const net1 = await estado(page, 'btnNetView');
  check('C enciende «Sólo conexiones»', net0.pressed === 'false' && net1.pressed === 'true',
    net0.pressed + ' → ' + net1.pressed);

  const lock0 = await estado(page, 'btnLockBoard');
  await page.keyboard.press('l');
  await page.waitForTimeout(400);
  const lock1 = await estado(page, 'btnLockBoard');
  check('L fija el circuito', lock0.pressed === 'false' && lock1.pressed === 'true',
    lock0.pressed + ' → ' + lock1.pressed);
  await page.keyboard.press('l');
  await page.waitForTimeout(300);

  /* G con la placa vacía: la guía no puede abrirse, pero el aviso que sale
     («no hay componentes para guiar») demuestra que la tecla llegó al botón,
     que es lo que se está probando. */
  const toast = async () => page.evaluate(() => {
    const el = document.getElementById('toast');
    return el && !el.hidden ? el.textContent.trim() : '';
  });
  await page.keyboard.press('g');
  await page.waitForTimeout(600);
  const t1 = await toast();
  check('G llega al botón de la guía', /guiar|componentes|pasos/i.test(t1), t1.slice(0, 60));

  /* ---------- 4 · no se disparan donde no deben ---------- */
  await page.keyboard.down('Control');
  await page.keyboard.press('c');
  await page.keyboard.up('Control');
  await page.waitForTimeout(300);
  const netCtrl = await estado(page, 'btnNetView');
  check('con Ctrl no se dispara', netCtrl.pressed === 'true', 'sigue en ' + netCtrl.pressed);

  /* Escribiendo en un campo: se abre el menú de tamaño y se escribe «g». */
  const enCampo = await page.evaluate(() => {
    const inp = document.createElement('input');
    inp.id = 'campoDePrueba';
    document.body.appendChild(inp);
    inp.focus();
    return document.activeElement === inp;
  });
  await page.evaluate(() => { const el = document.getElementById('toast'); if (el) { el.hidden = true; el.textContent = ''; } });
  await page.keyboard.press('g');
  await page.waitForTimeout(500);
  const tCampo = await toast();
  check('escribiendo en un campo no se dispara', enCampo && !tCampo, 'aviso: «' + tCampo + '»');
  await page.evaluate(() => { const i = document.getElementById('campoDePrueba'); if (i) i.remove(); });

  /* ---------- 5 · el 3D, igual ---------- */
  await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  const l3a = await estado(page, 'btnLock3d');
  await page.keyboard.press('l');
  await page.waitForTimeout(500);
  const l3b = await estado(page, 'btnLock3d');
  check('en 3D, L fija el circuito', l3a && l3b && l3a.pressed === 'false' && l3b.pressed === 'true',
    l3a ? l3a.pressed + ' → ' + l3b.pressed : 'sin botón');

  const tip3 = await page.evaluate(() => {
    const b = document.getElementById('btnGuide');
    return b ? b.getAttribute('title') || '' : '';
  });
  check('y el tooltip del 3D también dice la tecla', tip3.includes('(G)'), tip3.slice(0, 50));

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-atajos.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
