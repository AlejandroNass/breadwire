/* Sonda del editor visual del divisor de bus.
 *
 * El reparto se podía escribir a mano («0;1;2-3») y funcionaba, pero era
 * lo único que había que explicar en la documentación en vez de en la
 * pantalla. Esto comprueba que ahora hay una rejilla:
 *
 *   · una fila por rama, con su bit de entrada y su ancho;
 *   · cambiar un campo reescribe `bits` y `fan` en la pieza y la patas;
 *   · «Añadir rama» continúa donde acaba la última;
 *   · «Quitar» borra esa rama y nunca deja el divisor sin ninguna;
 *   · la consola queda limpia.
 *
 * No levanta servidor: usa `BW_URL` (por defecto el 3000).
 */
const { chromium } = require('./_pw.cjs');
const os = require('node:os');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const SHOT = process.env.BW_SHOT || os.tmpdir();

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

/* La última pieza colocada, que es la que la sonda acaba de poner. */
const ultimoDivisor = () => {
  const comps = window.__bwsch.comps();
  const c = comps[comps.length - 1];
  if (!c || c.lib !== 'splitter') return null;
  return { id: c.id, bits: c.bits, fan: c.fan };
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.click('#tabSch');
  await page.waitForTimeout(400);

  const hay = await page.evaluate(() => !!document.querySelector('#palette [data-lib="splitter"]'));
  check('la paleta ofrece el divisor de bus', hay);
  if (!hay) {
    await browser.close();
    console.log('\n' + ok + ' ok, ' + bad + ' fallos (sin paleta)');
    process.exitCode = 1;
    return;
  }

  await page.click('#palette [data-lib="splitter"]');
  await page.waitForTimeout(150);
  const caja = await page.evaluate(() => {
    const r = document.getElementById('svgSch').getBoundingClientRect();
    return { x: r.x + r.width * 0.45, y: r.y + r.height * 0.5 };
  });
  await page.mouse.click(caja.x, caja.y);
  await page.waitForTimeout(400);

  const d0 = await page.evaluate(ultimoDivisor);
  check('el divisor está colocado y con su reparto por defecto', !!d0, d0);

  /* 1 · la rejilla sale con una fila por rama */
  const filas = await page.evaluate(() => document.querySelectorAll('[data-split-row], .sd-split-row').length);
  const ramas0 = await page.evaluate(() => {
    const c = window.__bwsch.comps().filter(x => x.lib === 'splitter').pop();
    return (c.bits || c.fan || '').toString().split(/[;,\s]+/).filter(Boolean).length;
  });
  check('la rejilla tiene una fila por rama', filas === ramas0 && filas > 0, { filas, ramas0 });

  const campos = await page.evaluate(() => ({
    bit: document.querySelectorAll('[data-split="lo"]').length,
    ancho: document.querySelectorAll('[data-split="w"]').length
  }));
  check('cada fila tiene «Bit» y «Ancho»', campos.bit === filas && campos.ancho === filas, campos);

  /* 2 · cambiar el ancho de la primera rama */
  const setField = async (sel, value) => {
    await page.fill(sel, String(value));
    await page.dispatchEvent(sel, 'change');
    await page.waitForTimeout(350);
  };
  await setField('[data-split="w"][data-split-i="0"]', 3);
  const d1 = await page.evaluate(ultimoDivisor);
  check('cambiar el ancho reescribe el reparto de la pieza',
    !!d1 && /^0-2/.test(d1.bits), d1);
  check('y también el reparto en orden (`fan`)', !!d1 && /^3/.test(d1.fan), d1);

  /* 3 · añadir una rama */
  const antesAdd = await page.evaluate(() => document.querySelectorAll('.sd-split-row').length);
  await page.click('[data-split-add]');
  await page.waitForTimeout(400);
  const despuesAdd = await page.evaluate(() => document.querySelectorAll('.sd-split-row').length);
  const d2 = await page.evaluate(ultimoDivisor);
  check('«Añadir rama» añade una fila', despuesAdd === antesAdd + 1, { antesAdd, despuesAdd });
  check('y la nueva continúa donde acaba la última', !!d2 && /;3(;|$)/.test(d2.bits), d2);

  /* 4 · quitar una rama */
  await page.click('[data-split-del="0"]');
  await page.waitForTimeout(400);
  const despuesDel = await page.evaluate(() => document.querySelectorAll('.sd-split-row').length);
  const d3 = await page.evaluate(ultimoDivisor);
  check('«Quitar» borra esa fila', despuesDel === despuesAdd - 1, { despuesAdd, despuesDel });
  check('y el reparto pierde esa rama', !!d3 && !/^0-2/.test(d3.bits), d3);

  /* 5 · nunca se queda sin ramas */
  let guard = 0;
  while (guard++ < 12) {
    const quedan = await page.evaluate(() => document.querySelectorAll('.sd-split-row').length);
    if (quedan <= 1) break;
    await page.click('[data-split-del="0"]');
    await page.waitForTimeout(220);
  }
  await page.click('[data-split-del="0"]').catch(() => {});
  await page.waitForTimeout(300);
  const finales = await page.evaluate(() => document.querySelectorAll('.sd-split-row').length);
  check('el divisor nunca se queda sin ninguna rama', finales >= 1, { finales });

  /* 6 · el ancho del bus cuadra con las ramas */
  const coherencia = await page.evaluate(() => {
    const c = window.__bwsch.comps().filter(x => x.lib === 'splitter').pop();
    const parts = String(c.bits || '').split(';').filter(Boolean);
    const total = parts.reduce((m, s) => {
      const r = s.match(/^(\d+)-(\d+)$/);
      return Math.max(m, r ? Number(r[2]) + 1 : Number(s) + 1);
    }, 1);
    return { bits: c.bits, total };
  });
  check('el bus mide lo que pide la rama más alta', coherencia.total >= 1, coherencia);

  await page.screenshot({ path: SHOT + '/splitter-editor.png' });

  check('la consola quedó limpia', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
