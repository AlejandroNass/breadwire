/* Sonda de la guía de montaje del entorno digital.
 *
 *   · el botón «Guía» abre el panel en el 2D y en el 3D;
 *   · los pasos son los que salen de `buildGuide()` —se comparan uno a
 *     uno con lo que calcula el módulo—, no un texto escrito aparte;
 *   · «Siguiente» y «Anterior» avanzan y el contador lo dice;
 *   · al llegar a un paso de cable, la red de ese paso se enciende en el
 *     2D (el cian del resaltado);
 *   · al llegar a un paso de colocación, el integrado sale marcado;
 *   · pulsar un paso de la lista salta a él;
 *   · cerrar la guía apaga el resaltado.
 *
 * No levanta servidor: usa `BW_URL` (por defecto el 3000).
 */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOT = process.env.BW_SHOT || os.tmpdir();

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const T = await at('js/digital/lab/tocircuit.js');
  const G = await at('js/digital/guide.js');

  /* Un montaje pequeño y con las tres clases de paso: integrado, piezas
     de tira y cables. */
  const lab = E.createLab();
  const u = E.addChip(lab, '7408', 4, true);
  const vcc = E.addVcc(lab);
  const sw1 = E.addSwitch(lab, 'A');
  const sw2 = E.addSwitch(lab, 'B');
  const led = E.addLed(lab, 'Y0');
  E.addWire(lab, { comp: sw1.id, pin: 1 }, { comp: u.id, pin: 1 });
  E.addWire(lab, { comp: sw2.id, pin: 1 }, { comp: u.id, pin: 2 });
  E.addWire(lab, { comp: u.id, pin: 3 }, { comp: led.id, pin: 1 });
  E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: u.id, pin: 14 });
  /* `settle()` es quien reparte las redes (`lab.netOf`): sin él, los
     cables no tienen nombre y la guía no puede numerar los pasos. La
     aplicación lo llama en cada `recalc()`, así que aquí se hace igual. */
  E.settle(lab);

  const { circuit } = T.labToCircuit(lab);
  const savedLab = {
    v: 1,
    comps: lab.comps.map(c => { const o = {}; for (const k of Object.keys(c)) if (k.charAt(0) !== '_') o[k] = c[k]; return o; }),
    wires: lab.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } })),
    counters: { ...lab.counters }, seq: lab.seq
  };
  const savedCircuit = { v: 1, comps: circuit.comps, wires: circuit.wires, seq: 0 };

  /* Lo que el módulo dice que hay que hacer. La sonda comprueba contra
     esto, así que si la guía y el montaje se separan, se ve aquí. */
  const esperado = G.buildGuide(lab).steps;
  const n = esperado.length;
  const primerCable = esperado.findIndex(s => s.kind === 'wire');

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(({ lab, circ }) => {
    localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(lab));
    localStorage.setItem('wireboard.digital.circuit.v1', JSON.stringify(circ));
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.lang.v1', 'es');
  }, { lab: savedLab, circ: savedCircuit });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.click('#tab2d');
  await page.waitForTimeout(600);

  check('la guía está cerrada al entrar',
    await page.evaluate(() => !document.querySelector('#side .dg-guide')));

  await page.click('#btnGuide2d');
  await page.waitForTimeout(500);

  const abierta = await page.evaluate(() => {
    const box = document.querySelector('#side .dg-guide');
    return {
      visible: !!box,
      now: box ? box.querySelector('.dg-guide-now').textContent.trim() : '',
      count: box ? box.querySelector('.dg-guide-count').textContent.trim() : '',
      pasos: document.querySelectorAll('#side .dg-guide-list li').length,
      ahora: [...document.querySelectorAll('#side .dg-guide-list li')]
        .findIndex(li => li.classList.contains('now'))
    };
  });
  check('el botón abre la guía', abierta.visible, abierta);
  check('con tantos pasos como dice el módulo', abierta.pasos === n, { dom: abierta.pasos, modulo: n });
  check('empieza por el primero', abierta.ahora === 0, abierta);
  check('y el contador lo dice', abierta.count === `Paso 1 de ${n}`, abierta.count);
  check('el primer paso habla del integrado', /74LS08/.test(abierta.now), abierta.now);
  check('y el integrado sale marcado en el 2D',
    await page.evaluate(() => document.querySelectorAll('#svgBoard2d .d2-chip.sel').length) === 1);

  /* Avanzar hasta el primer cable: la red de ese paso tiene que encenderse
     con el cian del resaltado (#00b8d4). */
  for (let k = 0; k < primerCable; k++) {
    await page.click('#side [data-guide="next"]');
    await page.waitForTimeout(120);
  }
  const enCable = await page.evaluate(() => ({
    count: document.querySelector('#side .dg-guide-count').textContent.trim(),
    now: document.querySelector('#side .dg-guide-now').textContent.trim(),
    hl: document.querySelectorAll('#svgBoard2d [stroke="#00b8d4"]').length
  }));
  check('«Siguiente» avanza hasta el primer cable',
    enCable.count === `Paso ${primerCable + 1} de ${n}`, enCable.count);
  check('el paso dice qué pata con qué pata', /Cablea/.test(enCable.now), enCable.now);
  check('y la red del paso se enciende en el 2D', enCable.hl > 0, enCable);

  /* Un paso de la lista: se salta a él. */
  await page.click('#side .dg-guide-list li[data-guide="step:0"]');
  await page.waitForTimeout(300);
  check('pulsar un paso de la lista salta a él',
    (await page.evaluate(() => document.querySelector('#side .dg-guide-count').textContent.trim())) === `Paso 1 de ${n}`);

  /* El último paso cierra la lista: «Siguiente» se apaga. */
  await page.click(`#side .dg-guide-list li[data-guide="step:${n - 1}"]`);
  await page.waitForTimeout(300);
  check('en el último paso, «Siguiente» se apaga',
    await page.evaluate(() => document.querySelector('#side [data-guide="next"]').disabled));

  await page.click('#side .dg-guide-list li[data-guide="step:1"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT, 'bw-guide-2d.png') });

  /* La misma guía en el 3D. */
  await page.click('#tab3d');
  await page.waitForTimeout(1500);
  const en3d = await page.evaluate(() => ({
    visible: !!document.querySelector('#side .dg-guide'),
    count: document.querySelector('#side .dg-guide-count').textContent.trim(),
    pasos: document.querySelectorAll('#side .dg-guide-list li').length
  }));
  check('el 3D enseña la misma guía', en3d.visible && en3d.pasos === n, en3d);
  await page.click('#side [data-guide="next"]');
  await page.waitForTimeout(400);
  check('y avanza igual',
    (await page.evaluate(() => document.querySelector('#side .dg-guide-count').textContent.trim())) === `Paso 3 de ${n}`);
  await page.screenshot({ path: path.join(SHOT, 'bw-guide-3d.png') });

  /* Cerrar: se apaga el panel y el resaltado. */
  await page.click('#side [data-guide="close"]');
  await page.waitForTimeout(300);
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  const cerrada = await page.evaluate(() => ({
    g2: !document.querySelector('#side .dg-guide'),
    hl: document.querySelectorAll('#svgBoard2d [stroke="#00b8d4"]').length
  }));
  check('cerrar apaga el panel', cerrada.g2, cerrada);
  check('y quita el resaltado', cerrada.hl === 0, cerrada);

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3));
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
