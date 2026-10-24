/* Sonda del texto libre: la «herramienta de texto» de Logisim.
 *
 *   · la paleta ofrece la pieza «Texto»;
 *   · al colocarla sale una nota escrita, sin caja ni cabecera;
 *   · el texto y el cuerpo de letra se editan en el panel de propiedades
 *     y el dibujo se entera;
 *   · la nota no tiene patas, así que no se puede cablear;
 *   · se guarda y se vuelve a cargar con el circuito;
 *   · no ensucia la consola.
 *
 * No levanta servidor: usa `BW_URL` (por defecto el 3000).
 */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const os = require('node:os');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOT = process.env.BW_SHOT || os.tmpdir();

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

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
  await page.waitForTimeout(1000);
  await page.click('#tabSch');
  await page.waitForTimeout(500);

  /* 1 · la pieza está en la paleta */
  const enPaleta = await page.evaluate(() => {
    const b = document.querySelector('#palette [data-lib="note"]');
    return b ? { label: b.textContent.trim(), ico: !!b.querySelector('.pal-ico') } : null;
  });
  check('la paleta ofrece la pieza «Texto»', !!enPaleta && /Texto/.test(enPaleta.label), enPaleta);
  check('y con su icono, no con una sigla', !!enPaleta && enPaleta.ico, enPaleta);

  /* 2 · se arma y se coloca en el lienzo */
  await page.click('#palette [data-lib="note"]');
  await page.waitForTimeout(200);
  const caja = await page.evaluate(() => {
    const r = document.getElementById('svgSch').getBoundingClientRect();
    return { x: r.x + r.width * 0.35, y: r.y + r.height * 0.4 };
  });
  await page.mouse.click(caja.x, caja.y);
  await page.waitForTimeout(400);

  const nota = await page.evaluate(() => {
    const g = document.querySelector('#svgSch .dg-note');
    if (!g) return null;
    const t = g.querySelector('.dg-notetext');
    const r = t ? t.getBoundingClientRect() : null;
    return {
      texto: t ? t.textContent : null,
      caja: !!g.querySelector('rect'),
      w: r ? Math.round(r.width) : 0,
      h: r ? Math.round(r.height) : 0
    };
  });
  check('al colocarla sale una nota escrita', !!nota && nota.texto === 'Nota', nota);
  check('sin caja de pieza alrededor', !!nota && !nota.caja, nota);
  check('y se ve, no son dos píxeles', !!nota && nota.w > 20 && nota.h > 8, nota);

  /* 3 · el texto se escribe en el panel de propiedades.
     El panel escucha `change` (no `input`): redibujar en cada tecla
     mandaría el cursor al principio del campo. Así que se escribe y se
     avisa del cambio, que es lo que hace el navegador al salir del
     campo. */
  const setParam = async (key, value) => {
    const sel = `[data-lib-param="${key}"]`;
    await page.fill(sel, String(value));
    await page.dispatchEvent(sel, 'change');
    await page.waitForTimeout(350);
  };

  const campo = await page.evaluate(() => {
    const ta = document.querySelector('[data-lib-param="text"]');
    return ta ? { tag: ta.tagName, val: ta.value } : null;
  });
  check('el panel de propiedades tiene el campo del texto',
    !!campo && /INPUT|TEXTAREA/.test(campo.tag), campo);

  await setParam('text', 'sumador de 4 bits');
  const escrito = await page.evaluate(() => {
    const t = document.querySelector('#svgSch .dg-note .dg-notetext');
    return t ? t.textContent : null;
  });
  check('y lo escrito sale en el plano', escrito === 'sumador de 4 bits', escrito);

  /* 4 · el cuerpo de letra manda en el dibujo */
  const antes = await page.evaluate(() => {
    const r = document.querySelector('#svgSch .dg-note .dg-notetext').getBoundingClientRect();
    return Math.round(r.width);
  });
  await setParam('size', 24);
  const despues = await page.evaluate(() => {
    const r = document.querySelector('#svgSch .dg-note .dg-notetext').getBoundingClientRect();
    return { w: Math.round(r.width), size: r.height };
  });
  check('el tamaño agranda la letra', despues.w > antes * 1.3, { antes, despues });

  /* 5 · no tiene patas: no se puede cablear ni sale en la placa */
  const patas = await page.evaluate(() => {
    const g = document.querySelector('#svgSch .dg-note');
    return {
      pines: g ? g.querySelectorAll('.dg-pin').length : -1,
      enPlaca: [...document.querySelectorAll('#labList .lab-item, #labList li')].length
    };
  });
  check('la nota no tiene patas', patas.pines === 0, patas);

  await page.screenshot({ path: path.join(SHOT, 'bw-note.png') });

  /* 6 · se guarda y se vuelve a cargar */
  const guardado = await page.evaluate(() => {
    const raw = localStorage.getItem('wireboard.digital.circuit.v1');
    if (!raw) return null;
    const data = JSON.parse(raw);
    const n = (data.comps || []).find(c => c.lib === 'note');
    return n ? { text: n.text, size: n.size } : null;
  });
  check('la nota se guarda con el circuito',
    !!guardado && guardado.text === 'sumador de 4 bits' && Number(guardado.size) === 24, guardado);

  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1000);
  await page.click('#tabSch');
  await page.waitForTimeout(500);
  const recargada = await page.evaluate(() => {
    const t = document.querySelector('#svgSch .dg-note .dg-notetext');
    return t ? t.textContent : null;
  });
  check('y sigue ahí al volver a abrir', recargada === 'sumador de 4 bits', recargada);

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3));
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
