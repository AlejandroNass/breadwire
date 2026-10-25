/* Capturas de los entornos 3D (y del 2D digital con su esquemático
   sincronizado) para comparar el aspecto antes y después de un cambio.
   Uso:  BW_URL=http://127.0.0.1:3000 node tools/shots-3d.cjs [sufijo]
   Deja shots/3d-<sufijo>-*.png */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const tag = process.argv[2] || 'a';

/* Circuito del traductor: los mismos símbolos que shots-simbolos. */
const NET = { components: [
  { ref: 'BT1', type: 'battery', pins: { '+': 'VIN', '-': 'GND' } },
  { ref: 'U1', type: 'regulator', pins: { IN: 'VIN', GND: 'GND', OUT: 'VCC' } },
  { ref: 'C1', type: 'capacitor_el', pins: { '+': 'VCC', '-': 'GND' } },
  { ref: 'R4', type: 'resistor', pins: { 1: 'VCC', 2: 'L' } },
  { ref: 'D1', type: 'led', pins: { A: 'L', K: 'K1' } },
  { ref: 'Q1', type: 'npn', pins: { B: 'B', C: 'K1', E: 'GND' } },
  { ref: 'R3', type: 'resistor', pins: { 1: 'VCC', 2: 'B' } },
  { ref: 'U3', type: 'lm358', pins: { OUT1: 'X', 'IN1-': 'X', 'IN1+': 'B', GND: 'GND', 'IN2+': 'GND', 'IN2-': 'GND', OUT2: 'Z', VCC: 'VCC' } }] };
NET.nets = {};
for (const c of NET.components) for (const [p, n] of Object.entries(c.pins)) (NET.nets[n] = NET.nets[n] || []).push(c.ref + '.' + p);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const shot = async name => page.screenshot({ path: `shots/3d-${tag}-${name}.png` });

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  /* Circuito digital sacado de una tabla (sumador completo): así la placa
     la monta la traducción automática y cada integrado sabe a qué
     compuertas del esquemático corresponde. */
  await page.evaluate(async n => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.netlist.v1', JSON.stringify(n));
    localStorage.removeItem('wireboard.digital.lab.v1');
    const C = await import('/js/digital/circuit.js');
    const cells = [];
    for (let r = 0; r < 8; r++) {
      const a = r >> 2 & 1, b = r >> 1 & 1, c = r & 1;
      cells.push([a ^ b ^ c, (a & b) | (c & (a ^ b))]);
    }
    const circ = C.fromTable(cells, 3, 2, 'sop');
    localStorage.setItem('wireboard.digital.circuit.v1', JSON.stringify({ v: 1, comps: circ.comps, wires: circ.wires, seq: circ.seq || 0 }));
  }, NET);
  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await page.click('#tab2d');
  await page.waitForTimeout(900);
  await shot('digital-2d');
  /* Tocar el primer integrado: el esquemático sincronizado lo señala. */
  const hit = await page.evaluate(() => {
    const g = document.querySelector('#svgBoard2d g.d2-chip');
    if (!g) return null;
    const b = g.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  if (hit) {
    await page.mouse.click(hit.x, hit.y);
    await page.waitForTimeout(700);
    await shot('digital-2d-sel');
    const m = await page.evaluate(() => { const b = document.getElementById('svgMirror2d').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });
    await page.screenshot({ path: `shots/3d-${tag}-mirror-sel.png`, clip: m });
    /* Otro integrado: el foco salta con su vuelo. */
    const hit2 = await page.evaluate(() => {
      const g = document.querySelectorAll('#svgBoard2d g.d2-chip')[3];
      if (!g) return null;
      const b = g.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    });
    if (hit2) {
      await page.mouse.click(hit2.x, hit2.y);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `shots/3d-${tag}-mirror-sel2.png`, clip: m });
    }
  }
  await page.click('#tab3d');
  await page.waitForTimeout(1800);
  await shot('digital-3d');

  await page.goto(BASE + '/simulador.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.click('#tab3d');
  await page.waitForTimeout(1800);
  await shot('sim-3d');

  await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await shot('traductor-3d');

  console.log(errs.length ? 'errores: ' + errs.join(' | ') : 'sin errores de consola');
  await browser.close();
})();
