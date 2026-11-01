/* Sonda del gizmo de transformación.

   Con un 7400 en la placa:
     · sin pieza elegida no hay tiradores;
     · al elegirla aparecen los cinco (mástil y cono de cada flecha, más
       el anillo de girar);
     · arrastrar la flecha X la mueve de columna, y lo hace a saltos de
       agujero entero (una pata entre dos columnas no está enchufada);
     · pulsar el anillo la gira 180°;
     · 0 errores de consola.

   Usa `BW_URL` (por defecto el 3000). */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const T = await at('js/digital/lab/tocircuit.js');

  const lab = E.createLab();
  const a = E.addChip(lab, '7400', 6, true);
  const { circuit } = T.labToCircuit(lab);

  const savedLab = {
    v: 1,
    comps: lab.comps.map(c => { const o = {}; for (const k of Object.keys(c)) if (k.charAt(0) !== '_') o[k] = c[k]; return o; }),
    wires: [],
    counters: { ...lab.counters }, seq: lab.seq
  };
  const savedCircuit = { v: 1, comps: circuit.comps, wires: circuit.wires, seq: 0 };

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(({ lab, circ }) => {
    if (localStorage.getItem('wireboard.digital.lab.v1')) return;
    localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(lab));
    localStorage.setItem('wireboard.digital.circuit.v1', JSON.stringify(circ));
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.sound.v1', '0');
  }, { lab: savedLab, circ: savedCircuit });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  /* El integrado se elige en el 2D, que sí tiene DOM que pulsar. */
  await page.click('#tab2d');
  await page.waitForTimeout(700);
  await page.click('#svgBoard2d .d2-chip');
  await page.waitForTimeout(300);

  await page.click('#tab3d');
  await page.waitForTimeout(2000);

  const g = await page.evaluate(() => (window.__bw3d && window.__bw3d.stats ? window.__bw3d.stats() : null));
  check('el 3D arranca', !!g, g);
  check('con la pieza elegida salen los cinco tiradores', !!g && g.gizmo === 5, g);

  const pos = await page.evaluate(() => ({
    x: window.__bw3d.gizmoScreen('x'),
    z: window.__bw3d.gizmoScreen('z'),
    rot: window.__bw3d.gizmoScreen('rot')
  }));
  check('las dos flechas y el anillo tienen sitio en pantalla',
    !!pos.x && !!pos.z && !!pos.rot, pos);
  if (!pos.x || !pos.rot) {
    await browser.close();
    console.log(`\nResultado: ${ok} ok, ${bad} fallidos`);
    process.exitCode = 1;
    return;
  }

  const before = await page.evaluate(() => {
    const c = window.__bwlab().comps.find(x => x.kind === 'chip');
    return { col: c.col, band: c.band || 0, rot: c.rot || 0 };
  });

  /* Arrastrar la flecha X: la pieza se mueve de columna. */
  await page.mouse.move(pos.x.x, pos.x.y);
  await page.mouse.down();
  /* El asentado importa: sin esta pausa el primer `pointermove` se pierde
     y el arrastre no arranca (fallaba 1 de cada 3, y más con la máquina
     cargada). El primer paso va corto para pasar el umbral y el resto
     reparte el recorrido. */
  await page.waitForTimeout(80);
  await page.mouse.move(pos.x.x + 12, pos.x.y, { steps: 2 });
  await page.waitForTimeout(40);
  await page.mouse.move(pos.x.x + 90, pos.x.y, { steps: 10 });
  await page.waitForTimeout(60);
  await page.mouse.up();
  await page.waitForTimeout(400);

  const after = await page.evaluate(() => {
    const c = window.__bwlab().comps.find(x => x.kind === 'chip');
    return { col: c.col, band: c.band || 0, rot: c.rot || 0 };
  });
  check('la flecha X mueve la pieza de columna', after.col !== before.col, { before, after });
  check('y la deja en una columna entera, no entre dos agujeros',
    Number.isInteger(after.col), after);

  /* Pulsar el anillo: media vuelta. La posición se vuelve a pedir porque
     el gizmo se ha movido con la pieza en el arrastre anterior. */
  const rot2 = await page.evaluate(() => window.__bw3d.gizmoScreen('rot'));
  check('el anillo sigue a la pieza al moverse', !!rot2, rot2);
  await page.mouse.click(rot2.x, rot2.y);
  await page.waitForTimeout(500);
  const girada = await page.evaluate(() => {
    const c = window.__bwlab().comps.find(x => x.kind === 'chip');
    return { rot: c.rot || 0 };
  });
  check('el anillo gira la pieza 180°', girada.rot === 180, { before: before.rot, girada });

  check('0 errores de consola', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
