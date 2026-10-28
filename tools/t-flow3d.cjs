'use strict';

/* Sonda de la corriente en el 3D (plan 08 · C-10).
   -----------------------------------------------------------------
   En el esquemático y en el 2D los puntos de los cables ya llevaban la
   corriente de verdad. En el 3D corrían todos igual. Ahora hay un botón
   **Corriente** y cada cable corre a la velocidad de SU corriente y en su
   sentido.

   Lo que comprueba, en Chrome y con el ejemplo del LED:

     · sin el botón no se ve ningún flujo;
     · con el botón se ven los cables y el que lleva corriente lleva la que
       toca (≈7,4 mA con 9 V, 1 kΩ y un LED);
     · la textura avanza (no es una clase CSS: son píxeles moviéndose);
     · **al subir la resistencia, avanza más despacio** — que es la prueba
       de que la velocidad sale de la corriente y no de un reloj fijo;
     · la preferencia se guarda y sigue puesta al recargar;
     · y no hay errores en la consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-flow3d.cjs
   ================================================================ */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Los puentes, con lo que lleva cada uno. */
const puentes = page => page.evaluate(() => {
  const js = (window.__wb && window.__wb.jumpers3d()) || [];
  return js.map(j => ({
    idx: j.idx,
    amps: j._flow ? j._flow.amps : null,
    dir: j._flow ? j._flow.dir : null,
    visible: !!(j.flow && j.flow.visible),
    x: j.flowTex ? j.flowTex.offset.x : null
  }));
});

/* Cuánto avanza la textura del puente con corriente en `ms` de reloj. */
async function avance(page, ms) {
  const a = await page.evaluate(() => {
    const j = ((window.__wb && window.__wb.jumpers3d()) || []).find(x => x._flow && x._flow.amps > 0 && x.flow && x.flow.visible);
    return j && j.flowTex ? j.flowTex.offset.x : null;
  });
  await page.waitForTimeout(ms);
  const b = await page.evaluate(() => {
    const j = ((window.__wb && window.__wb.jumpers3d()) || []).find(x => x._flow && x._flow.amps > 0 && x.flow && x.flow.visible);
    return j && j.flowTex ? j.flowTex.offset.x : null;
  });
  if (a == null || b == null) return null;
  return Math.abs(b - a);
}

/* Deja el ejemplo del LED montado y abre el 3D. */
async function montarLed(page) {
  await page.goto(BASE + '/index.html?ejemplo=led&ir=3d', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2800);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

  await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.removeItem('wireboard.flow3d.v1');
  });
  await montarLed(page);

  /* ---------- 1 · el botón está, y apagado no se ve nada ---------- */
  const boton = await page.evaluate(() => {
    const b = document.getElementById('btnFlow3d');
    return b ? { hay: true, pressed: b.getAttribute('aria-pressed'), txt: b.textContent.trim() } : { hay: false };
  });
  check('el 3D tiene el botón «Corriente»', boton.hay, boton.txt || '');
  check('y empieza apagado', boton.pressed === 'false', String(boton.pressed));

  const apagado = await puentes(page);
  check('hay cables en el montaje', apagado.length > 0, apagado.length + ' puentes');
  check('sin el botón no se ve ningún flujo', apagado.every(p => !p.visible));

  /* ---------- 2 · la corriente es la que toca ---------- */
  const conCorriente = apagado.filter(p => p.amps != null && p.amps > 0);
  check('el cálculo da corriente a algún cable', conCorriente.length > 0,
    conCorriente.map(p => p.idx + ':' + (p.amps * 1000).toFixed(1) + 'mA').join(' '));
  const mA = conCorriente.length ? conCorriente[0].amps * 1000 : 0;
  /* 9 V, 1 kΩ y un LED de ~1,6 V: unos 7,4 mA. */
  check('y es la del ejemplo (9 V, 1 kΩ, LED ≈ 7,4 mA)', Math.abs(mA - 7.4) < 1.2, mA.toFixed(1) + ' mA');

  /* ---------- 3 · el botón enciende los puntos ---------- */
  await page.click('#btnFlow3d');
  await page.waitForTimeout(600);
  const encendido = await puentes(page);
  check('el botón enciende los flujos', encendido.some(p => p.visible));
  check('y el botón queda marcado',
    (await page.evaluate(() => document.getElementById('btnFlow3d').getAttribute('aria-pressed'))) === 'true');

  const rapido = await avance(page, 700);
  check('la textura avanza (no es una clase CSS)', rapido != null && rapido > 0.05, 'Δ=' + (rapido == null ? '?' : rapido.toFixed(3)));

  /* ---------- 4 · al subir la resistencia, más despacio ---------- */
  /* Se cambia el valor en el netlist guardado y se vuelve a abrir: es el
     mismo camino que cuando el traductor guarda un circuito nuevo. */
  const cambiado = await page.evaluate(() => {
    const raw = localStorage.getItem('wireboard.netlist.v1');
    if (!raw) return false;
    const nl = JSON.parse(raw);
    const r = (nl.components || []).find(c => c.type === 'resistor');
    if (!r) return false;
    r.value = '10000';
    localStorage.setItem('wireboard.netlist.v1', JSON.stringify(nl));
    return true;
  });
  check('se puede cambiar la resistencia del netlist', cambiado);

  await page.reload({ waitUntil: 'networkidle' });
  /* En producción el montaje tarda un poco más en construirse: se espera a
     que haya un puente con corriente, con tope, en vez de a un tiempo fijo. */
  for (let i = 0; i < 30; i++) {
    const hay = await page.evaluate(() => ((window.__wb && window.__wb.jumpers3d()) || [])
      .some(j => j._flow && j._flow.amps > 0));
    if (hay) break;
    await page.waitForTimeout(300);
  }
  const lentoPuentes = await puentes(page);
  const mA2 = (lentoPuentes.find(p => p.amps != null && p.amps > 0) || {}).amps;
  check('con 10 kΩ la corriente baja', mA2 != null && mA2 * 1000 < mA * 0.6,
    (mA2 == null ? '?' : (mA2 * 1000).toFixed(2) + ' mA'));

  const lento = await avance(page, 700);
  check('y la textura va más despacio', lento != null && rapido != null && lento < rapido * 0.85,
    '1 kΩ Δ=' + (rapido == null ? '?' : rapido.toFixed(3)) + ' · 10 kΩ Δ=' + (lento == null ? '?' : lento.toFixed(3)));

  /* ---------- 5 · la preferencia se recuerda ---------- */
  check('«Corriente» sigue puesta tras recargar',
    (await page.evaluate(() => document.getElementById('btnFlow3d').getAttribute('aria-pressed'))) === 'true');
  check('y los flujos siguen encendidos', (await puentes(page)).some(p => p.visible));

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-flow3d.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
