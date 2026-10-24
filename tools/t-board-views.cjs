/* Sonda del 2D y el 3D: monta en la placa un 7447 con su display, un 7408
   con su LED y un zumbador, y comprueba que
     · el display del 2D enciende los segmentos que toca,
     · el LED luce cuando su red vale 1,
     · el zumbador pide una voz al `AudioContext` (con un doble de prueba),
     · el 3D pinta y no suelta errores.

   Usa `BW_URL` (por defecto el 3000). */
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

  const lab = E.createLab();
  /* 1 · el 7447 con su display, con las entradas en 5 (a, f, g, c, d). */
  const u = E.addChip(lab, '7447', 4, true);
  const d = E.addDisplay(lab);
  const sw = [];
  for (const p of [7, 1, 2, 6]) {
    const s = E.addSwitch(lab);
    E.addWire(lab, { comp: s.id, pin: 1 }, { comp: u.id, pin: p });
    sw.push(s);
  }
  sw[0].closed = true;            /* A = 1 */
  sw[2].closed = true;            /* C = 1 → 5 */
  [13, 12, 11, 10, 9, 15, 14].forEach((p, i) =>
    E.addWire(lab, { comp: u.id, pin: p }, { comp: d.id, pin: i + 1 }));

  /* 2 · un 7408 con las dos entradas a VCC (la tabla manda sobre los
     interruptores con nombre, así que atarlas a VCC es la forma de que
     la salida esté en 1 de verdad), un LED y un zumbador. */
  const g = E.addChip(lab, '7408', 26, true);
  const vcc = E.addVcc(lab);
  const led = E.addLed(lab);
  const buzz = E.addModule(lab, 'buzzer', { hz: 660 }, 40);
  E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: g.id, pin: 1 });
  E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: g.id, pin: 2 });
  E.addWire(lab, { comp: g.id, pin: 3 }, { comp: led.id, pin: 1 });
  E.addWire(lab, { comp: g.id, pin: 3 }, { comp: buzz.id, pin: 1 });

  /* Primero se lleva al plano: eso deja `link` en cada integrado y cada
     módulo, y es lo que impide que `syncChips` monte una copia al
     cargar (el guardado real siempre tiene esos enlaces). */
  const { circuit } = T.labToCircuit(lab);

  const savedLab = {
    v: 1,
    comps: lab.comps.map(c => { const o = {}; for (const k of Object.keys(c)) if (k.charAt(0) !== '_') o[k] = c[k]; return o; }),
    wires: lab.wires.map(w => ({ id: w.id, a: { ...w.a }, b: { ...w.b } })),
    counters: { ...lab.counters }, seq: lab.seq
  };
  const savedCircuit = { v: 1, comps: circuit.comps, wires: circuit.wires, seq: 0 };

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(({ lab, circ }) => {
    /* Doble del AudioContext: cuenta osciladores y no hace ruido. */
    window.__osc = 0;
    window.__oscHz = [];
    class FakeParam {
      constructor(v) { this.value = v; }
      setTargetAtTime(v) { this.value = v; }
    }
    class FakeOsc {
      constructor() { this.frequency = new FakeParam(0); this.type = 'sine'; }
      connect() {} start() { window.__osc++; window.__oscHz.push(this.frequency.value); }
      stop() {}
    }
    class FakeGain {
      constructor() { this.gain = new FakeParam(1); }
      connect() {}
    }
    window.AudioContext = class {
      constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; }
      createOscillator() { return new FakeOsc(); }
      createGain() { return new FakeGain(); }
      resume() { return Promise.resolve(); }
    };
    localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(lab));
    localStorage.setItem('wireboard.digital.circuit.v1', JSON.stringify(circ));
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.sound.v1', '1');
  }, { lab: savedLab, circ: savedCircuit });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  /* Primero la pestaña del 2D: el lienzo está oculto en la vista de
     tabla y sus medidas son cero (un clic ahí acaba en la cabecera). */
  await page.click('#tab2d');
  await page.waitForTimeout(700);

  /* El primer clic es el permiso de audio: se pulsa el lienzo del 2D. */
  const svg2d = await page.evaluate(() => {
    const r = document.getElementById('svgBoard2d').getBoundingClientRect();
    return { x: r.x + Math.max(30, r.width * 0.5), y: r.y + Math.max(30, r.height * 0.5) };
  });
  await page.mouse.click(svg2d.x, svg2d.y);
  await page.waitForTimeout(700);

  const d2 = await page.evaluate(() => ({
    segs: document.querySelectorAll('#svgBoard2d .d2-seg.on').length,
    leds: document.querySelectorAll('#svgBoard2d .d2-led').length,
    /* La clase `on` va en la bombilla (`.d2-lamp`), no en el grupo. */
    ledOn: document.querySelectorAll('#svgBoard2d .d2-lamp.on').length,
    disp: document.querySelectorAll('#svgBoard2d .d2-display').length
  }));
  check('el 2D dibuja el display', d2.disp === 1, d2);
  check('y enciende los cinco segmentos del 5', d2.segs === 5, d2);
  check('el LED del 2D está encendido', d2.ledOn >= 1, d2);

  const audio = await page.evaluate(() => ({ osc: window.__osc, hz: window.__oscHz }));
  check('el zumbador de la placa pide su voz', audio.osc >= 1, audio);
  check('y a la frecuencia que tiene puesta', (audio.hz || []).includes(660), audio);

  await page.screenshot({ path: path.join(SHOT, 'bw-2d.png') });

  await page.click('#tab3d');
  await page.waitForTimeout(1400);
  const px = await page.evaluate(() => {
    const cv = document.querySelector('#view3d canvas') || document.querySelector('canvas');
    if (!cv) return null;
    const c2 = document.createElement('canvas');
    c2.width = cv.width; c2.height = cv.height;
    c2.getContext('2d').drawImage(cv, 0, 0);
    const d = c2.getContext('2d').getImageData(0, 0, c2.width, c2.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) n++;
    return { w: c2.width, h: c2.height, lit: n };
  });
  check('el 3D pinta la placa', px && px.lit > 2000, px);

  /* El 3D es WebGL: no hay DOM que consultar, así que la vista publica un
     recuento de lo que ha dibujado. Con él se comprueba que el display
     llegó a la escena con sus cinco segmentos encendidos y que el
     zumbador se dibujó como módulo. */
  const s3 = await page.evaluate(() => (window.__bw3d ? window.__bw3d.stats() : null));
  check('el 3D construye la vista', !!s3, s3);
  check('y lleva el display', s3 && s3.displays === 1, s3);
  check('con los cinco segmentos del 5 encendidos', s3 && s3.segsOn === 5, s3);
  /* Ocho mallas por display: siete segmentos y el punto decimal, que en
     el 5 va apagado. Cinco encendidos + tres apagados. */
  check('y los tres que faltan apagados', s3 && s3.segsOff === 3, s3);
  check('los dos integrados y el módulo', s3 && s3.chips === 3 && s3.modules === 1, s3);
  check('el LED del 3D está encendido', s3 && s3.leds === 1 && s3.ledsOn === 1, s3);

  /* Encuadre: el montaje tiene que ocupar el lienzo, no quedarse en una
     esquina. Se mide la caja de los píxeles de la placa (los claros). */
  const box = await page.evaluate(() => {
    const cv = document.querySelector('#view3d canvas') || document.querySelector('canvas');
    const c2 = document.createElement('canvas');
    c2.width = cv.width; c2.height = cv.height;
    c2.getContext('2d').drawImage(cv, 0, 0);
    const d = c2.getContext('2d').getImageData(0, 0, c2.width, c2.height).data;
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < c2.height; y++) {
      for (let x = 0; x < c2.width; x++) {
        const i = (y * c2.width + x) * 4;
        /* La placa es clara; el fondo es azul muy oscuro. */
        if (d[i] > 120 && d[i + 1] > 120 && d[i + 2] > 120) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    return { w: c2.width, h: c2.height, x0, x1, y0, y1 };
  });
  check('el montaje llena el lienzo a lo ancho',
    box && (box.x1 - box.x0) / box.w > 0.6, box);
  check('y queda centrado',
    box && Math.abs((box.x0 + box.x1) / 2 - box.w / 2) / box.w < 0.14, box);

  /* Y lo que de verdad importa del display: que sus segmentos encendidos
     se VEAN. Estar en la escena no es estar en pantalla —el cuerpo del
     display puede taparlos o la cámara puede dejarlos de canto—, así que
     se buscan los píxeles rojos del segmento (#ff5a4d con emisión). */
  const red = await page.evaluate(() => {
    const cv = document.querySelector('#view3d canvas') || document.querySelector('canvas');
    const c2 = document.createElement('canvas');
    c2.width = cv.width; c2.height = cv.height;
    c2.getContext('2d').drawImage(cv, 0, 0);
    const ctx = c2.getContext('2d');
    const d = ctx.getImageData(0, 0, c2.width, c2.height).data;
    let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < c2.height; y++) {
      for (let x = 0; x < c2.width; x++) {
        const i = (y * c2.width + x) * 4;
        if (d[i] > 170 && d[i + 1] < 130 && d[i + 2] < 130) {
          n++;
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    return { n, x0, x1, y0, y1, w: c2.width, h: c2.height };
  });
  check('los segmentos encendidos se ven en pantalla', red.n > 60, red);

  await page.screenshot({ path: path.join(SHOT, 'bw-3d.png') });
  /* Recorte del display, para mirarlo de cerca. */
  if (red.x1 > red.x0) {
    const cvBox = await page.evaluate(() => {
      const cv = document.querySelector('#view3d canvas') || document.querySelector('canvas');
      const r = cv.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, cw: cv.width, ch: cv.height };
    });
    const sx = cvBox.w / cvBox.cw, sy = cvBox.h / cvBox.ch;
    const pad = 40;
    const clip = {
      x: Math.max(0, cvBox.x + (red.x0 - pad) * sx),
      y: Math.max(0, cvBox.y + (red.y0 - pad) * sy),
      width: Math.min(900, (red.x1 - red.x0 + pad * 2) * sx),
      height: Math.min(600, (red.y1 - red.y0 + pad * 2) * sy)
    };
    await page.screenshot({ path: path.join(SHOT, 'bw-3d-display.png'), clip });
  }

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3));
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
