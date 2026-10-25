/* Capturas 2D y 3D del traductor con un circuito que reúne los símbolos
   con polaridad o patillaje (LED, diodo, electrolítico, NPN, 7805, LM358,
   op-amp DIP-8, ACS712), para revisar a ojo que coinciden con el plano.
   Uso:  BW_URL=http://127.0.0.1:3000 node tools/shots-simbolos.cjs  */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const NET = { components: [
  { ref: 'BT1', type: 'battery', pins: { '+': 'VIN', '-': 'GND' } },
  { ref: 'U1', type: 'regulator', pins: { IN: 'VIN', GND: 'GND', OUT: 'VCC' } },
  { ref: 'C1', type: 'capacitor_el', pins: { '+': 'VCC', '-': 'GND' } },
  { ref: 'U2', type: 'opamp', pins: { 'IN+': 'NI', 'IN-': 'INV', OUT: 'O', 'VCC+': 'VCC', 'VCC-': 'GND' } },
  { ref: 'R1', type: 'resistor', pins: { 1: 'O', 2: 'INV' } },
  { ref: 'R2', type: 'resistor', pins: { 1: 'INV', 2: 'GND' } },
  { ref: 'U3', type: 'lm358', pins: { OUT1: 'B1', 'IN1-': 'B1', 'IN1+': 'O', GND: 'GND', 'IN2+': 'GND', 'IN2-': 'GND', OUT2: 'X', VCC: 'VCC' } },
  { ref: 'R3', type: 'resistor', pins: { 1: 'B1', 2: 'B' } },
  { ref: 'Q1', type: 'npn', pins: { B: 'B', C: 'K1', E: 'GND' } },
  { ref: 'D1', type: 'led', pins: { A: 'L', K: 'K1' } },
  { ref: 'R4', type: 'resistor', pins: { 1: 'VCC', 2: 'L' } },
  { ref: 'D2', type: 'diode', pins: { A: 'K1', K: 'VCC' } },
  { ref: 'X1', type: 'acs712', pins: { 'IP+': 'VCC', 'IP-': 'NI', VCC: 'VCC', OUT: 'X', GND: 'GND' } } ] };
NET.nets = {};
for (const c of NET.components) for (const [p, n] of Object.entries(c.pins)) (NET.nets[n] = NET.nets[n] || []).push(c.ref + '.' + p);
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(BASE + '/protoboard.html', { waitUntil: 'networkidle' });
  await page.evaluate(n => {
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.netlist.v1', JSON.stringify(n));
  }, NET);
  for (const p of ['protoboard.html', 'protoboard3d.html']) {
    await page.goto(BASE + '/' + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(p === 'protoboard3d.html' ? 3000 : 1200);
    await page.screenshot({ path: `shots/sim-${p.replace('.html', '')}.png` });
    if (p === 'protoboard.html') await page.screenshot({ path: 'shots/sim-2d-zoom.png', clip: { x: 160, y: 380, width: 640, height: 200 } });
  }
  console.log(errs.length ? 'errores: ' + errs.join(' | ') : 'sin errores de consola');
  await browser.close();
})();
