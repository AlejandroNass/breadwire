/* Sonda del 3D del entorno digital: proyección, análisis, rejilla y ejes.
 *
 * Lo que se comprueba, una por una:
 *
 *   · proyección: se puede pasar a ortogonal y volver, y el montaje se
 *     sigue viendo en las dos;
 *   · modos de análisis: «Voltaje» y «Corriente» cambian el color de los
 *     cables y encienden la leyenda con su escala;
 *   · la leyenda dice qué mide (tensión / carga) y con qué unidades;
 *   · cada cable lleva funda (el segundo tubo);
 *   · la rejilla del suelo se enciende y se apaga;
 *   · los ejes de la esquina se pintan (píxeles de verdad, no una promesa);
 *   · al pasar el ratón por un integrado sale su contorno;
 *   · al arrastrarlo aparece la huella de dónde va a caer;
 *   · las flechas del teclado mueven el pivote de la órbita.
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

/* Píxeles con algo dibujado dentro de un rectángulo del lienzo. Se copia
   el WebGL a un canvas 2D porque `getImageData` no existe en el primero. */
async function inkIn(page, x, y, w, h) {
  return page.evaluate(({ x, y, w, h }) => {
    const c = document.getElementById('threeD');
    const b = c.getBoundingClientRect();
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w));
    cv.height = Math.max(1, Math.round(h));
    const g = cv.getContext('2d');
    /* En coordenadas del lienzo: el recuadro viene en píxeles de página. */
    g.drawImage(c,
      Math.round(x - b.x), Math.round(y - b.y), cv.width, cv.height,
      0, 0, cv.width, cv.height);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 24) n++;
    return n;
  }, { x, y, w, h });
}

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const T = await at('js/digital/lab/tocircuit.js');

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
  E.settle(lab);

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
    localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(lab));
    localStorage.setItem('wireboard.digital.circuit.v1', JSON.stringify(circ));
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.lang.v1', 'es');
  }, { lab: savedLab, circ: savedCircuit });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.click('#tab3d');
  await page.waitForTimeout(1400);

  /* ---------- el 3D está vivo ---------- */
  const base = await page.evaluate(() => window.__bw3d && window.__bw3d.stats());
  check('el 3D publica su handle y ha montado el integrado',
    !!base && base.chips === 1, base);
  check('arranca en perspectiva', base.projection === 'persp', base.projection);
  check('arranca en modo normal', base.mode === 'std', base.mode);

  /* ---------- funda del cable ---------- */
  check('cada cable lleva funda además del conductor',
    base.sheaths > 0 && base.sheaths >= base.wires, base);

  /* ---------- proyección ortográfica ---------- */
  const pxPersp = await inkIn(page, 600, 300, 500, 380);
  await page.click('#btnProj3');
  await page.waitForTimeout(900);
  const ortho = await page.evaluate(() => ({
    st: window.__bw3d.stats(),
    cam: window.__bw3d.camInfo(),
    pressed: document.getElementById('btnProj3').getAttribute('aria-pressed')
  }));
  check('el botón pasa a proyección ortogonal',
    ortho.st.projection === 'ortho', ortho.st.projection);
  check('y lo dice en el botón', ortho.pressed === 'true', ortho.pressed);
  const pxOrtho = await inkIn(page, 600, 300, 500, 380);
  check('en ortogonal el montaje se sigue viendo', pxOrtho > pxPersp * 0.5,
    { pxPersp, pxOrtho });

  /* Cambiar de proyección Y de vista a la vez es el caso que se rompía:
     `frame()` leía `camera.fov`, que en la cámara ortogonal no existe, el
     frustum salía NaN y el lienzo se quedaba en negro. Se comprueba que
     el encuadre sigue siendo finito y que se dibuja algo. */
  await page.selectOption('#view3Sel', 'top');
  await page.waitForTimeout(900);
  const orthoTop = await page.evaluate(() => window.__bw3d.camInfo());
  check('en ortogonal el frustum sigue siendo un número',
    orthoTop.projection === 'ortho' && Number.isFinite(orthoTop.halfH) && orthoTop.halfH > 0,
    orthoTop);
  const pxOrthoTop = await inkIn(page, 600, 300, 500, 380);
  check('y desde arriba, en ortogonal, el montaje se ve', pxOrthoTop > 400, { pxOrthoTop });
  await page.selectOption('#view3Sel', 'iso');
  await page.waitForTimeout(700);

  await page.click('#btnProj3');
  await page.waitForTimeout(700);
  check('y se vuelve a perspectiva',
    (await page.evaluate(() => window.__bw3d.stats().projection)) === 'persp');

  /* ---------- modo voltaje ---------- */
  const c0 = await page.evaluate(() => window.__bw3d.wireInfo(0));
  await page.selectOption('#viewMode3Sel', 'volt');
  await page.waitForTimeout(800);
  const volt = await page.evaluate(() => ({
    st: window.__bw3d.stats(),
    w: window.__bw3d.wireInfo(0),
    legend: !document.getElementById('view3Legend').hidden,
    cap: document.getElementById('view3Cap').textContent,
    lo: document.getElementById('view3Lo').textContent,
    hi: document.getElementById('view3Hi').textContent,
    note: document.getElementById('view3Note').textContent
  }));
  check('el modo voltaje se aplica en la vista',
    volt.st.mode === 'volt', volt.st.mode);
  check('y la leyenda aparece', volt.legend === true);
  check('la leyenda dice que es tensión y en voltios',
    /tensi/i.test(volt.cap) && volt.lo === '0 V' && volt.hi === '5 V',
    { cap: volt.cap, lo: volt.lo, hi: volt.hi });
  check('la leyenda avisa de que el alto es VOH típico',
    /VOH|74LS/.test(volt.note), volt.note);
  check('los cables cambian de color al mirar la tensión',
    volt.w && volt.w.color !== c0.color, { antes: c0.color, ahora: volt.w && volt.w.color });
  check('y la funda cambia con el conductor',
    volt.w && volt.w.sheath === volt.w.color, volt.w);
  await page.screenshot({ path: path.join(SHOT, 'bw-mount3d-volt.png') });

  /* ---------- modo corriente ---------- */
  await page.selectOption('#viewMode3Sel', 'curr');
  await page.waitForTimeout(800);
  const curr = await page.evaluate(() => ({
    st: window.__bw3d.stats(),
    w: window.__bw3d.wireInfo(0),
    cap: document.getElementById('view3Cap').textContent,
    hi: document.getElementById('view3Hi').textContent,
    note: document.getElementById('view3Note').textContent
  }));
  check('el modo corriente se aplica', curr.st.mode === 'curr', curr.st.mode);
  check('la leyenda pasa a carga y a miliamperios',
    /carga/i.test(curr.cap) && /mA/.test(curr.hi), { cap: curr.cap, hi: curr.hi });
  check('y avisa de que es una estimación con los datos del 74LS',
    /estimaci/i.test(curr.note) && /74LS/.test(curr.note), curr.note);
  /* La rampa de corriente sólo se distingue de la de tensión cuando hay
     carga: con todas las redes a 0 V y sin entradas colgando, las dos
     empiezan en el mismo azul. Lo que sí prueba el modo es que la red
     MÁS cargada se va al extremo cálido de la escala. */
  const hottest = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 60; i++) {
      const w = window.__bw3d.wireInfo(i);
      if (!w) break;
      out.push(w);
    }
    const conCarga = out.filter(w => w.mA > 0).sort((a, b) => b.mA - a.mA);
    return { total: out.length, top: conCarga[0] || null, cargadas: conCarga.length };
  });
  check('la red más cargada se pinta en el extremo cálido de la escala',
    !!hottest.top && hottest.top.color === '#d64545', hottest);  await page.screenshot({ path: path.join(SHOT, 'bw-mount3d-curr.png') });

  await page.selectOption('#viewMode3Sel', 'std');
  await page.waitForTimeout(700);
  const back = await page.evaluate(() => ({
    st: window.__bw3d.stats(),
    legend: !document.getElementById('view3Legend').hidden,
    w: window.__bw3d.wireInfo(0)
  }));
  check('volver a normal esconde la leyenda', back.legend === false);
  check('y devuelve el color de la red', back.w.color === c0.color,
    { antes: c0.color, ahora: back.w.color });

  /* ---------- rejilla ---------- */
  const gridOn = await page.evaluate(() => window.__bw3d.stats().grid);
  await page.click('#btnGrid3');
  await page.waitForTimeout(600);
  const gridOff = await page.evaluate(() => window.__bw3d.stats().grid);
  check('la rejilla se apaga y se vuelve a encender',
    gridOn === true && gridOff === false, { gridOn, gridOff });
  await page.click('#btnGrid3');
  await page.waitForTimeout(500);

  /* ---------- ejes de la esquina ---------- */
  const cv = await page.evaluate(() => {
    const b = document.getElementById('threeD').getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  /* El recuadro de los ejes está abajo a la izquierda del lienzo. */
  const axisBox = { x: cv.x + 10, y: cv.y + cv.h - 110, w: 104, h: 104 };
  await page.evaluate(() => window.__bw3d.setAxis(false));
  await page.waitForTimeout(400);
  const inkNoAxis = await inkIn(page, axisBox.x, axisBox.y, axisBox.w, axisBox.h);
  await page.evaluate(() => window.__bw3d.setAxis(true));
  await page.waitForTimeout(400);
  const inkAxis = await inkIn(page, axisBox.x, axisBox.y, axisBox.w, axisBox.h);
  check('los ejes de la esquina se pintan de verdad',
    inkAxis > inkNoAxis + 40, { inkNoAxis, inkAxis });

  /* ---------- contorno al pasar por un integrado ---------- */
  const pts = await page.evaluate(() => {
    const a = window.__bw3d.pinScreen('U1', 1);
    const b = window.__bw3d.pinScreen('U1', 14);
    return { a, b };
  });
  if (pts.a && pts.b) {
    /* Entre la pata 1 y la 14 está el cuerpo del integrado. */
    const cx = (pts.a.x + pts.b.x) / 2;
    const cy = (pts.a.y + pts.b.y) / 2;
    await page.mouse.move(cx, cy, { steps: 5 });
    await page.waitForTimeout(400);
    const hov = await page.evaluate(() => window.__bw3d.hoverInfo());
    check('pasar por el integrado enciende su contorno',
      !!hov && hov.chip === 'U1', hov);

    /* ---------- huella al arrastrar ---------- */
    await page.mouse.down();
    await page.mouse.move(cx + 46, cy + 10, { steps: 6 });
    await page.waitForTimeout(350);
    const dragInfo = await page.evaluate(() => window.__bw3d.hoverInfo());
    check('al arrastrarlo aparece la huella de colocación',
      !!dragInfo && dragInfo.ghost === true, dragInfo);
    await page.screenshot({ path: path.join(SHOT, 'bw-mount3d-ghost.png') });
    await page.mouse.up();
    await page.waitForTimeout(400);
    const afterDrag = await page.evaluate(() => window.__bw3d.hoverInfo());
    check('al soltar la huella desaparece',
      !afterDrag || afterDrag.ghost !== true, afterDrag);
  } else {
    check('se pueden proyectar las patas del integrado', false, pts);
  }

  /* ---------- flechas del teclado ---------- */
  const before = await page.evaluate(() => window.__bw3d.camInfo());
  await page.mouse.move(cv.x + cv.w / 2, cv.y + cv.h / 2);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => window.__bw3d.camInfo());
  check('la flecha izquierda mueve el pivote',
    Math.abs(after.target[0] - before.target[0]) > 0.5,
    { antes: before.target, despues: after.target });

  await page.screenshot({ path: path.join(SHOT, 'bw-mount3d.png') });

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})();
