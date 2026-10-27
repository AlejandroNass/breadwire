'use strict';

/* Modo reto (plan 06 · N-01), de punta a punta en Chrome:
   portada → Retos → Empezar → tabla a cero → Comprobar (falla) →
   pista → tabla correcta → Comprobar (pasa) → progreso guardado. */

const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, ko = 0;
const check = (name, cond, extra = '') => {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { ko++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
      localStorage.setItem('wireboard.lang.v1', 'es');
    } catch (_) { /* nada */ }
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e && e.message)));

  await page.goto(BASE + '/home.html', { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('#btnTemplatesMain', { timeout: 15000 });
  await page.click('#btnTemplatesMain');
  await page.waitForSelector('#tplDlg[open]', { timeout: 5000 });
  await page.click('#tplMode [data-mode="challenges"]');
  await page.waitForSelector('.tpl-card[data-challenge]', { timeout: 8000 });

  const cards = await page.locator('.tpl-card[data-challenge]').count();
  check('el selector muestra los retos', cards >= 10, 'tarjetas=' + cards);

  await page.locator('[data-start="0"]').click();
  await page.waitForURL(/#reto=/, { timeout: 20000 });
  await page.waitForSelector('#bwChallengeBar', { timeout: 15000 });
  check('el reto se abre en el entorno digital', /digital\.html#reto=and-2/.test(page.url()), page.url());

  const statement = await page.locator('#bwChallengeBar .ch-stmt').textContent();
  check('se lee el enunciado', /AND|salida/i.test(statement), statement.slice(0, 60));

  await page.click('#bwChallengeBar .ch-check');
  await page.waitForSelector('#bwChallengeBar .ch-fail', { timeout: 5000 });
  const fail = await page.locator('#bwChallengeBar .ch-fail').textContent();
  check('la tabla a cero no aprueba', /Casi|%/.test(fail), fail);
  const faults = await page.locator('#bwChallengeBar .ch-faults li').count();
  check('el fallo dice qué fila está mal', faults >= 1, 'avisos=' + faults);

  await page.click('#bwChallengeBar .ch-hint');
  await page.waitForTimeout(150);
  const hints = await page.locator('#bwChallengeBar .ch-hints li').count();
  check('las pistas se revelan de una en una', hints >= 2, 'pistas=' + hints);

  /* Poner la solución y recargar: es lo que hace un alumno que acierta. */
  await page.evaluate(async () => {
    const data = await (await fetch('ejemplos/retos/index.json')).json();
    const ch = data.items.find(x => x.id === 'and-2');
    const table = { v: 1, nVars: ch.check.nVars, nOuts: ch.check.nOuts, impl: 'sop', cells: ch.check.cells, exprs: [] };
    localStorage.setItem('wireboard.digital.table.v1', JSON.stringify(table));
    location.reload();
  }).catch(() => {});
  await page.waitForSelector('#bwChallengeBar', { timeout: 20000 });
  await page.click('#bwChallengeBar .ch-check');
  await page.waitForSelector('#bwChallengeBar .ch-pass', { timeout: 5000 });
  const pass = await page.locator('#bwChallengeBar .ch-pass').textContent();
  check('la solución correcta aprueba', /Correcto/i.test(pass), pass);

  const done = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('wireboard.challenge.done.v1') || '[]'); } catch (_) { return []; }
  });
  check('el reto queda marcado como hecho', done.includes('and-2'), JSON.stringify(done));

  await page.click('#bwChallengeBar .ch-x');
  check('la barra se puede cerrar', await page.locator('#bwChallengeBar').count() === 0);
  check('sin errores de página', errors.length === 0, errors.join(' | '));

  console.log('');
  console.log('Resultado: ' + ok + ' ok, ' + ko + ' fallos');
  await browser.close();
  if (ko) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
