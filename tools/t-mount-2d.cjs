/* Sonda de la ayuda al montaje del entorno digital.
 *
 * Lo que se comprueba:
 *
 *   · 2D: al pasar el puntero por un agujero sale un aro; al pasar por un
 *     riel, el aro cambia de sitio y dice «rail»;
 *   · 2D: con un cable a medias, del primer extremo sale un cable de goma
 *     hasta el agujero de debajo del puntero;
 *   · 2D: al salir del lienzo el aro se apaga (no se queda pegado);
 *   · 3D: el mismo aro, resuelto por rayo contra el plano de la placa;
 *   · 3D: la goma también sale al elegir la primera pata;
 *   · 3D: las cuatro vistas de la barra (diagonal, arriba, frente, lado)
 *     se aplican y el montaje sigue dibujándose.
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

/* Centro en píxeles de página de un elemento del SVG. */
async function centre(page, sel) {
  return page.evaluate(s => {
    const el = document.querySelector(s);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    if (!b.width && !b.height) return null;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, sel);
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
  await page.click('#tab2d');
  await page.waitForTimeout(600);

  check('el 2D publica su handle para las sondas',
    await page.evaluate(() => !!(window.__bw2d && window.__bw2d.hoverInfo)));
  check('al entrar no hay nada señalado',
    (await page.evaluate(() => window.__bw2d.hoverInfo())) === null);

  /* --- 2D: aro sobre un agujero de la matriz --- */
  const h1 = await centre(page, '.d2-hole[data-col="6"][data-row="e"]:not(.rail)');
  await page.mouse.move(h1.x, h1.y, { steps: 4 });
  await page.waitForTimeout(200);
  const enAgujero = await page.evaluate(() => ({
    info: window.__bw2d.hoverInfo(),
    aro: document.querySelectorAll('#svgBoard2d .d2-hover-ring').length
  }));
  check('el aro aparece sobre el agujero', enAgujero.aro === 1, enAgujero);
  check('y dice qué agujero es',
    enAgujero.info && enAgujero.info.kind === 'hole' &&
    enAgujero.info.col === 6 && enAgujero.info.row === 'e', enAgujero.info);

  /* --- 2D: aro sobre un riel --- */
  const h2 = await centre(page, '.d2-hole.rail[data-rail="top"][data-row="+"]');
  await page.mouse.move(h2.x, h2.y, { steps: 4 });
  await page.waitForTimeout(200);
  const enRiel = await page.evaluate(() => window.__bw2d.hoverInfo());
  check('el aro también se pega a un riel', enRiel && enRiel.kind === 'rail', enRiel);

  /* --- 2D: goma desde el primer extremo --- */
  const pin = await centre(page, '.d2-pin[data-pin="3"]');
  await page.mouse.move(pin.x, pin.y, { steps: 3 });
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(400);
  const pendiente = await page.evaluate(() => ({
    goma: document.querySelectorAll('#svgBoard2d .d2-rubber').length,
    marca: document.querySelectorAll('#svgBoard2d .d2-cablefrom').length
  }));
  check('elegir una pata deja la marca del primer extremo', pendiente.marca === 1, pendiente);

  const h3 = await centre(page, '.d2-hole[data-col="14"][data-row="h"]:not(.rail)');
  await page.mouse.move(h3.x, h3.y, { steps: 5 });
  await page.waitForTimeout(250);
  const goma = await page.evaluate(() => ({
    n: document.querySelectorAll('#svgBoard2d .d2-rubber').length,
    info: window.__bw2d.hoverInfo()
  }));
  check('con un cable a medias sale el cable de goma', goma.n === 1, goma);
  check('y la goma va al agujero del puntero',
    goma.info && goma.info.rubber === true && goma.info.col === 14, goma.info);
  await page.screenshot({ path: path.join(SHOT, 'bw-mount-2d.png') });

  /* --- 2D: pasar por un cable enciende su red entera --- */
  const cable = await page.evaluate(() => {
    const p = document.querySelector('#svgBoard2d .d2-wire[data-wire]');
    if (!p) return null;
    const q = p.getPointAtLength(p.getTotalLength() / 2);
    const sp = p.ownerSVGElement.createSVGPoint();
    sp.x = q.x; sp.y = q.y;
    const s = sp.matrixTransform(p.getScreenCTM());
    return { x: s.x, y: s.y, net: p.getAttribute('data-net') };
  });
  check('el 2D dibuja cables con su red', cable && cable.net, cable);
  await page.mouse.move(cable.x, cable.y, { steps: 5 });
  await page.waitForTimeout(250);
  const redHover = await page.evaluate(() => {
    const info = window.__bw2d.hoverInfo();
    const net = info && info.net;
    /* Cuántos cables hay de esa red y cuántos se han encendido: tienen
       que ser los mismos. No se compara con el cable que se apuntó, porque
       en ese punto del trazado puede pasar otro cable por encima y el
       puntero coge el de arriba, que es lo correcto. */
    return {
      net,
      hl: document.querySelectorAll('#svgBoard2d .d2-wire.hl').length,
      deLaRed: net
        ? [...document.querySelectorAll('#svgBoard2d .d2-wire')]
          .filter(e => e.getAttribute('data-net') === net).length
        : 0
    };
  });
  check('pasar por un cable enciende su red', redHover.hl > 0, redHover);
  check('y se encienden todos los cables de esa red, ni uno más',
    !!redHover.net && redHover.hl === redHover.deLaRed, redHover);
  await page.screenshot({ path: path.join(SHOT, 'bw-mount-2d-red.png') });

  /* --- 2D: salir del lienzo apaga el aro --- */
  await page.mouse.move(4, 4, { steps: 4 });
  await page.waitForTimeout(250);
  const fuera = await page.evaluate(() => ({
    info: window.__bw2d.hoverInfo(),
    aro: document.querySelectorAll('#svgBoard2d .d2-hover-ring').length
  }));
  check('al salir del lienzo el aro se apaga', fuera.info === null && fuera.aro === 0, fuera);

  /* Cancelar el cable a medias para no arrastrarlo al 3D. */
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  /* --- 3D --- */
  await page.click('#tab3d');
  await page.waitForTimeout(2000);
  check('el 3D publica su handle',
    await page.evaluate(() => !!(window.__bw3d && window.__bw3d.hoverInfo)));

  const cv = await page.evaluate(() => {
    const b = document.getElementById('threeD').getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  });
  /* Un punto del centro del lienzo: ahí está la placa. */
  await page.mouse.move(cv.x + cv.w / 2, cv.y + cv.h / 2, { steps: 6 });
  await page.waitForTimeout(300);
  const h3d = await page.evaluate(() => window.__bw3d.hoverInfo());
  check('el 3D señala el agujero de debajo del puntero',
    h3d && (h3d.kind === 'hole' || h3d.kind === 'rail'), h3d);
  check('y en el 3D no hay goma sin cable a medias', h3d && h3d.rubber === false, h3d);

  /* Elegir una pata en el 3D también deja la goma. La pata se localiza
     proyectándola con la cámara actual: en WebGL no hay DOM que pulsar. */
  const pin3 = await page.evaluate(id => window.__bw3d.pinScreen(id, 3), u.id);
  check('el 3D sabe proyectar una pata a la pantalla',
    pin3 && pin3.x > cv.x && pin3.x < cv.x + cv.w, pin3);
  await page.mouse.move(pin3.x, pin3.y, { steps: 5 });
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(600);
  /* La goma del 3D se dibuja al mover el ratón con un extremo elegido. */
  await page.mouse.move(cv.x + cv.w * 0.62, cv.y + cv.h * 0.55, { steps: 6 });
  await page.waitForTimeout(300);
  const tras3d = await page.evaluate(() => window.__bw3d.hoverInfo());
  check('en el 3D la goma sale al elegir la primera pata',
    tras3d && tras3d.rubber === true, tras3d);
  await page.screenshot({ path: path.join(SHOT, 'bw-mount-3d-goma.png') });

  /* --- 3D: pasar por un cable enciende su red ---
     Se prueba el primero cuyo punto medio **no tenga otro cable encima**.
     Antes se probaba sólo el cable 0 y bastaba; desde que el integrado mide
     lo que dice su ficha (V8.02/V8.03) los cuerpos son más grandes y el
     trazado cambió, y al punto medio del cable 0 le pasó por encima un cable
     de VCC. Eso es correcto —el puntero coge el de arriba, igual que en el
     2D—, así que lo que se busca es un cable que se pueda señalar, no bajar
     la exigencia: si ninguno de los veinte primeros se deja señalar, falla. */
  const nCables = await page.evaluate(() => {
    let i = 0;
    while (window.__bw3d.wireScreen(i)) i++;
    return i;
  });
  check('el 3D sabe proyectar el punto medio de un cable', nCables > 0, { cables: nCables });
  let cable3 = null, red3d = null, tapados = 0;
  for (let i = 0; i < Math.min(nCables, 20) && !cable3; i++) {
    const c = await page.evaluate(k => window.__bw3d.wireScreen(k), i);
    if (!c) break;
    await page.mouse.move(c.x, c.y, { steps: 4 });
    await page.waitForTimeout(150);
    const info = await page.evaluate(() => window.__bw3d.hoverInfo());
    if (info && info.net === c.net) { cable3 = c; red3d = info; }
    else tapados++;
  }
  check('en el 3D pasar por un cable enciende su red',
    !!(cable3 && red3d && red3d.net === cable3.net), { cable3, red3d, tapados });

  /* --- 3D: las cuatro vistas --- */
  const vistas = await page.evaluate(() => {
    const v = window.__bw3d;
    return ['iso', 'top', 'front', 'side'].map(n => v.setView(n));
  });
  check('las cuatro vistas se aplican', vistas.every(Boolean), vistas);
  check('una vista inventada no se aplica',
    (await page.evaluate(() => window.__bw3d.setView('nope'))) === false);

  /* La barra también las ofrece. */
  await page.selectOption('#view3Sel', 'top');
  await page.waitForTimeout(900);
  const etiqueta = await page.evaluate(() => {
    const s = document.getElementById('view3Sel');
    return { value: s.value, texto: s.options[s.selectedIndex].text };
  });
  check('el desplegable de vista dice cuál está puesta',
    etiqueta.value === 'top' && etiqueta.texto.length > 0, etiqueta);

  /* Desde arriba, la placa se ve como un plano: mucho más ancha que alta.
     Se mide la caja de lo dibujado (píxeles con alfa) y se compara su
     proporción con la de la placa, que es de 5 a 1. Desde la diagonal esa
     proporción baja a menos de 2.

     La rejilla del suelo y los ejes de la esquina se apagan para medir:
     los dos se dibujan por fuera del montaje (la rejilla, alrededor de la
     placa; los ejes, en una esquina del lienzo) y agrandarían la caja sin
     que el encuadre tenga nada que ver. */
  await page.evaluate(() => { window.__bw3d.setGrid(false); window.__bw3d.setAxis(false); });
  await page.waitForTimeout(500);
  const caja = await page.evaluate(() => {
    const c = document.getElementById('threeD');
    const cv2 = document.createElement('canvas');
    cv2.width = 300; cv2.height = 200;
    const g = cv2.getContext('2d');
    g.drawImage(c, 0, 0, 300, 200);
    const d = g.getImageData(0, 0, 300, 200).data;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 300; x++) {
        if (d[(y * 300 + x) * 4 + 3] > 20) {
          n++;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    return { n, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  });
  check('desde arriba el montaje se sigue viendo', caja.n > 800, caja);
  check('y se ve como un plano, no en escorzo',
    caja.w / Math.max(1, caja.h) > 2.5, caja);
  await page.screenshot({ path: path.join(SHOT, 'bw-mount-3d-top.png') });

  /* Se devuelven la rejilla y los ejes: la captura final tiene que
     enseñar la vista como la ve el usuario, no la versión desnuda que
     hizo falta para medir. */
  await page.evaluate(() => { window.__bw3d.setGrid(true); window.__bw3d.setAxis(true); });
  await page.selectOption('#view3Sel', 'iso');
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(SHOT, 'bw-mount-3d.png') });

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3));
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
