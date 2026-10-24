/* Comprueba que el rótulo de la cabecera de TODA pieza de biblioteca
 * cabe sin pisar la insignia «Nb» del borde derecho. */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) { ok++; console.log('ok  - ' + n); }
  else { bad++; console.log('FALLO - ' + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); } };

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await p.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await p.waitForTimeout(900);
  await p.click('#tabSch');
  await p.waitForTimeout(400);

  /* La nota no lleva caja ni cabecera a propósito: no entra. */
  const keys = await p.evaluate(() => [...document.querySelectorAll('#palette [data-lib]')]
    .map(e => e.dataset.lib).filter(k => k !== 'note'));
  console.log('piezas de biblioteca en la paleta: ' + keys.length);

  const caja = await p.evaluate(() => {
    const r = document.getElementById('svgSch').getBoundingClientRect();
    return { x: r.x + r.width * 0.45, y: r.y + r.height * 0.5 };
  });

  const malos = [];
  for (const k of keys) {
    await p.click(`#palette [data-lib="${k}"]`);
    await p.waitForTimeout(60);
    await p.mouse.click(caja.x, caja.y);
    await p.waitForTimeout(160);
    const r = await p.evaluate(() => {
      const gs = [...document.querySelectorAll('g.dg-lib[data-comp]')];
      const g = gs[gs.length - 1];
      if (!g) return null;
      const name = g.querySelector('.dg-libname');
      const wb = g.querySelector('.dg-libw');
      const box = g.querySelector('.dg-libbox');
      const rect = e => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
      const N = name ? rect(name) : null;
      const B = wb ? rect(wb) : null;
      const X = box ? rect(box) : null;
      return { name: name && name.textContent, nameR: N && N.r, badgeL: B && B.l,
               boxR: X && X.r, nameL: N && N.l, boxL: X && X.l };
    });
    if (!r) { malos.push([k, 'sin grupo']); continue; }
    if (r.badgeL != null && r.nameR > r.badgeL + 0.5) malos.push([k, r.name, 'pisa la insignia', Math.round(r.nameR - r.badgeL)]);
    if (r.boxR != null && r.nameR > r.boxR + 0.5) malos.push([k, r.name, 'se sale de la caja', Math.round(r.nameR - r.boxR)]);
    if (r.boxL != null && r.nameL < r.boxL - 0.5) malos.push([k, r.name, 'se sale por la izquierda']);
    await p.keyboard.press('Delete');
    await p.waitForTimeout(120);
  }

  check('ninguna cabecera pisa la insignia «Nb» ni se sale de su caja', malos.length === 0, malos.slice(0, 12));
  check('se probaron todas las piezas de la paleta', keys.length > 10, keys.length);
  check('la consola quedó limpia', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  process.exitCode = bad ? 1 : 0;
})();
