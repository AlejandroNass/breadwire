/* Sonda del giro y el espejo en el esquemático (R, Mayús+R, H, V).
 *
 *   · R gira la pieza 90° y la deja en el sitio (el centro no se mueve);
 *   · las patas se mueven con ella (el cable se engancha donde toca);
 *   · el dibujo lleva un `transform` de verdad, no una caja que cambia;
 *   · H y V espejan y se pueden deshacer;
 *   · Mayús+R gira al revés;
 *   · los botones de la barra hacen lo mismo que las teclas;
 *   · se guarda y se vuelve a cargar con el circuito;
 *   · no ensucia la consola.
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

/* Estado de la primera pieza colocada: su modelo y su dibujo. El giro se
   aplica en un `<g>` ENVOLVENTE, así que hay que buscarlo subiendo desde
   la pieza; el `<g>` de la vista (translate + scale) no cuenta. */
const snapshot = () => {
  /* La hoja arranca con un circuito de ejemplo, así que la pieza que se
     acaba de colocar es la ÚLTIMA, no la primera. */
  const todas = document.querySelectorAll('#svgSch .dg-gate, #svgSch .dg-chip, #svgSch .dg-lib');
  const g = todas[todas.length - 1];
  if (!g) return null;
  let wrap = g.parentElement;
  let turn = '';
  while (wrap && wrap.tagName === 'g') {
    const tr = wrap.getAttribute('transform') || '';
    if (/rotate\(|scale\(-1/.test(tr)) { turn = tr; break; }
    wrap = wrap.parentElement;
  }
  const box = g.getBoundingClientRect();
  const id = g.getAttribute('data-comp');
  const pin = id ? document.querySelector(`#svgSch circle.dg-pin[data-comp="${id}"]`) : null;
  const pb = pin ? pin.getBoundingClientRect() : null;
  return {
    clase: g.getAttribute('class'),
    transform: turn,
    x: Math.round(box.x), y: Math.round(box.y),
    w: Math.round(box.width), h: Math.round(box.height),
    pin: pb ? { x: Math.round(pb.x + pb.width / 2), y: Math.round(pb.y + pb.height / 2) } : null
  };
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

  /* 1 · colocar una compuerta AND de la paleta */
  const selAnd = '#palette [data-add="gate"][data-type="and"]';
  const hayAnd = await page.evaluate(s => !!document.querySelector(s), selAnd);
  check('la paleta ofrece la compuerta AND', hayAnd);
  if (!hayAnd) {
    await browser.close();
    console.log('\n' + ok + ' ok, ' + bad + ' fallos (sin paleta, no se sigue)');
    process.exitCode = 1;
    return;
  }
  await page.click(selAnd);
  await page.waitForTimeout(150);
  const caja = await page.evaluate(() => {
    const r = document.getElementById('svgSch').getBoundingClientRect();
    return { x: r.x + r.width * 0.4, y: r.y + r.height * 0.45 };
  });
  await page.mouse.click(caja.x, caja.y);
  await page.waitForTimeout(350);

  const antes = await page.evaluate(snapshot);
  check('la pieza está colocada y sin girar', !!antes && antes.transform === '', antes);

  /* El modelo: la caja lógica y el giro de la última pieza. El dibujo
     incluye rabitos y rótulos asimétricos, así que para el centro se
     mira el modelo y no el `getBoundingClientRect`. */
  const modelo = () => {
    const comps = window.__bwsch.comps();
    const c = comps[comps.length - 1];
    const b = window.__bwsch.box(c.id);
    return {
      rot: c.rot || 0, mirror: c.mirror || null, id: c.id,
      cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w, h: b.h
    };
  };

  /* 2 · R gira 90° */
  await page.mouse.click(caja.x, caja.y);
  await page.waitForTimeout(150);
  const m0 = await page.evaluate(modelo);
  await page.keyboard.press('r');
  await page.waitForTimeout(350);
  const r90 = await page.evaluate(snapshot);
  const m1 = await page.evaluate(modelo);
  check('R deja un transform de giro en el dibujo',
    !!r90 && /rotate\(90/.test(r90.transform), r90);
  check('y el modelo guarda el giro', !!m1 && m1.rot === 90, m1);
  check('y la caja cambia de proporción (ancho por alto)',
    !!m0 && !!m1 && Math.abs(m1.w - m0.h) < 1 && Math.abs(m1.h - m0.w) < 1,
    { antes: m0 && [m0.w, m0.h], luego: m1 && [m1.w, m1.h] });
  check('la pieza no se va de sitio (el centro se queda)',
    !!m0 && !!m1 &&
    Math.abs(m1.cx - m0.cx) < 1 && Math.abs(m1.cy - m0.cy) < 1,
    { antes: m0 && [m0.cx, m0.cy], luego: m1 && [m1.cx, m1.cy] });
  check('las patas se mueven con la pieza',
    !!antes && !!r90 && antes.pin && r90.pin &&
    (Math.abs(antes.pin.x - r90.pin.x) > 4 || Math.abs(antes.pin.y - r90.pin.y) > 4),
    { antes: antes && antes.pin, luego: r90 && r90.pin });

  await page.screenshot({ path: SHOT + '/rot-90.png' });

  /* 3 · tres R más vuelven al punto de partida */
  for (let i = 0; i < 3; i++) { await page.keyboard.press('r'); await page.waitForTimeout(200); }
  const vuelta = await page.evaluate(snapshot);
  check('cuatro giros vuelven a la posición inicial',
    !!vuelta && vuelta.transform === '' &&
    Math.abs(vuelta.w - antes.w) < 3 && Math.abs(vuelta.h - antes.h) < 3, vuelta);

  /* 4 · Mayús+R gira al revés */
  await page.keyboard.down('Shift');
  await page.keyboard.press('r');
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  const rev = await page.evaluate(snapshot);
  check('Mayús+R gira en el otro sentido', !!rev && /rotate\(270/.test(rev.transform), rev);

  /* 5 · H y V espejan */
  await page.keyboard.press('r');       /* vuelve a 0 */
  await page.waitForTimeout(200);
  await page.keyboard.press('h');
  await page.waitForTimeout(300);
  const espejoH = await page.evaluate(snapshot);
  check('H espeja en horizontal', !!espejoH && /scale\(-1 1\)/.test(espejoH.transform), espejoH);
  await page.keyboard.press('h');
  await page.waitForTimeout(300);
  const sinEspejo = await page.evaluate(snapshot);
  check('H otra vez lo quita', !!sinEspejo && sinEspejo.transform === '', sinEspejo);
  await page.keyboard.press('v');
  await page.waitForTimeout(300);
  const espejoV = await page.evaluate(snapshot);
  check('V espeja en vertical', !!espejoV && /scale\(1 -1\)/.test(espejoV.transform), espejoV);
  await page.keyboard.press('v');
  await page.waitForTimeout(250);

  /* 6 · los botones de la barra */
  await page.mouse.click(caja.x, caja.y);
  await page.waitForTimeout(150);
  await page.click('#btnRotSch');
  await page.waitForTimeout(300);
  const boton = await page.evaluate(snapshot);
  check('el botón «Girar» hace lo mismo que R', !!boton && /rotate\(90/.test(boton.transform), boton);
  await page.click('#btnFlipHSch');
  await page.waitForTimeout(300);
  const botonH = await page.evaluate(snapshot);
  check('el botón «Espejar H» espeja', !!botonH && /scale\(-1 1\)/.test(botonH.transform), botonH);

  await page.screenshot({ path: SHOT + '/rot-botones.png' });

  /* 7 · el giro viaja en el guardado */
  const guardado = await page.evaluate(() => {
    const raw = localStorage.getItem('wireboard.digital.circuit.v1');
    if (!raw) return null;
    try {
      const s = JSON.parse(raw);
      const c = s.comps ? s : (s.circuit || null);
      if (!c || !c.comps) return null;
      return c.comps.map(x => ({ rot: x.rot || 0, mirror: x.mirror || null }));
    } catch (_) { return null; }
  });
  check('el giro y el espejo viajan en el guardado',
    !!guardado && guardado.some(c => c.rot === 90 && c.mirror === 'h'), guardado);

  check('la consola quedó limpia', errs.length === 0, errs.slice(0, 3));

  await browser.close();
  console.log('\n' + ok + ' ok, ' + bad + ' fallos');
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
