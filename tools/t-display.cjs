/* Sonda del display: monta un 7447 con su display en la placa, lo lleva
   al plano y comprueba que el visualizador del esquemático enciende los
   segmentos que toca, con el dibujo de un display de verdad.

   No levanta servidor: usa `BW_URL` (por defecto el 3000). */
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

  /* 7447 + display, con los cuatro interruptores y los siete segmentos. */
  const lab = E.createLab();
  const u = E.addChip(lab, '7447', 4, true);
  const d = E.addDisplay(lab);
  for (const p of [7, 1, 2, 6]) {
    const s = E.addSwitch(lab);
    E.addWire(lab, { comp: s.id, pin: 1 }, { comp: u.id, pin: p });
  }
  [13, 12, 11, 10, 9, 15, 14].forEach((p, i) =>
    E.addWire(lab, { comp: u.id, pin: p }, { comp: d.id, pin: i + 1 }));

  const { circuit } = T.labToCircuit(lab);
  const saved = { v: 1, comps: circuit.comps, wires: circuit.wires, seq: circuit.seq || 0 };

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(data => {
    localStorage.setItem('wireboard.digital.circuit.v1', JSON.stringify(data));
    localStorage.setItem('wireboard.lang.v1', 'es');
  }, saved);

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  await page.click('#tabSch');
  await page.waitForTimeout(600);

  const disp = await page.evaluate(() => {
    const g = document.querySelector('#svgSch .dg-segdisp');
    return g ? { segs: g.querySelectorAll('.dg-seg').length, win: !!g.querySelector('.dg-segwin') } : null;
  });
  check('el plano dibuja el display con siete segmentos', disp && disp.segs === 7, disp);
  check('y su ventana oscura', disp && disp.win, disp);

  /* Encendidos con A=B=C=D=0 (dígito 0): seis segmentos y el punto no. */
  const on0 = await page.evaluate(() => document.querySelectorAll('#svgSch .dg-seg.on').length);
  check('el 0 enciende seis segmentos', on0 === 6, on0);

  /* El dibujo tiene que verse: el display mide lo suyo, no dos píxeles. */
  const box = await page.evaluate(() => {
    const g = document.querySelector('#svgSch .dg-segdisp');
    const r = g.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height) };
  });
  check('el display se dibuja con tamaño de display', box.w >= 30 && box.h >= 40, box);

  /* La barra de estado y la tabla tienen que decir lo mismo. */
  const coherente = await page.evaluate(() => {
    const st = (document.querySelector('#status') || document.querySelector('.status') || {}).textContent || '';
    const fila = document.querySelector('#dtBody tr');
    if (!fila) return { ok: false, why: 'sin tabla' };
    const celdas = [...fila.querySelectorAll('td')].map(td => td.textContent.trim());
    /* Las cuatro primeras celdas son las variables y las siete
       siguientes las salidas (la última es «m0»). */
    const tabla = celdas.slice(4, 11).join('');
    const estado = (st.match(/Y\d=(\d)/g) || []).map(s => s.slice(-1)).join('');
    return { ok: tabla === estado, tabla, estado };
  });
  check('la barra de estado dice lo mismo que la tabla', coherente.ok, coherente);

  /* Se enciende el dígito 8 (D=1, la pata 6) y tienen que lucir los siete. */
  /* Las entradas y las salidas comparten clase (`.dg-io`): las de
     entrada se reconocen por su nombre de una letra. */
  const sws = await page.evaluate(() => [...document.querySelectorAll('#svgSch .dg-io')]
    .filter(g => /^[A-F]$/.test(g.textContent.trim())).length);
  check('hay cuatro interruptores en el plano', sws === 4, sws);

  await page.screenshot({ path: path.join(SHOT, 'bw-seg0.png') });

  /* Ahora el 8: se pulsa el interruptor D (el cuarto). */
  /* La bolita de la entrada, que es lo que se pulsa (un clic basta). */
  const boxes = await page.evaluate(() => [...document.querySelectorAll('#svgSch .dg-io')]
    .filter(g => /^[A-F]$/.test(g.textContent.trim()))
    .map(g => { const l = g.querySelector('.dg-lamp'); const r = l.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
  if (boxes.length === 4) {
    await page.mouse.click(boxes[3].x, boxes[3].y);
    await page.waitForTimeout(400);
    const on8 = await page.evaluate(() => document.querySelectorAll('#svgSch .dg-seg.on').length);
    check('con D=1 (dígito 8) lucen los siete segmentos', on8 === 7, on8);
    await page.screenshot({ path: path.join(SHOT, 'bw-seg8.png') });
  }

  /* El 7 segmentos de la biblioteca, que enseña un valor de un bus. */
  await page.evaluate(() => {
    const s = document.getElementById('palSearch');
    if (s) { s.value = '7 segmentos'; s.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await page.waitForTimeout(300);
  const pal = await page.evaluate(() => [...document.querySelectorAll('#palette .pal-lib')]
    .filter(b => /segdisp|sevenseg/.test(b.getAttribute('data-lib') || ''))
    .map(b => b.getAttribute('data-lib')));
  check('la paleta ofrece el display de la placa y el de siete segmentos',
    pal.includes('segdisp') && pal.includes('sevenseg'), pal);

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3));
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
