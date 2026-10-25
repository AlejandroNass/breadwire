/* Sonda del 3D como entorno de montaje (y del 2D que lo acompaña).
   -----------------------------------------------------------------
   Lo que comprueba, y por qué hay que verlo en el navegador:

     · que una pieza de la paleta se puede **arrastrar y soltar** en la
       placa, en 2D y en 3D, y que cae **donde se suelta** (no en el
       primer hueco libre, que es lo que hacía el clic);
     · que el **botón derecho** abre el menú de la placa con lo que de
       verdad se puede hacer ahí: girar, duplicar, borrar, agrupar;
     · que en el 3D el menú funciona igual aunque no haya DOM debajo del
       ratón (se resuelve con el mismo rayo que el resto de la vista);
     · que Escape cierra el menú sin tocar nada.

   Uso:  node tools/t-3d-edit.cjs            (servidor en :8123)
         BW_URL=http://localhost:3000 node tools/t-3d-edit.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://localhost:8123').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Antes de tocar nada el montaje es la traducción automática y no se
   guarda: para la sonda, «no hay nada guardado» son cero piezas. */
const lab = p => p.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null');
  if (!s) return null;
  return {
    chips: s.comps.filter(c => c.kind === 'chip').map(c => ({ id: c.id, type: c.type, col: c.col, band: c.band || 0, rot: c.rot || 0 })),
    wires: s.wires.length,
    buses: (s.buses || []).length
  };
});
const labOf = async p => (await lab(p)) || { chips: [], wires: 0, buses: 0 };

/* Arrastrar y soltar de verdad: `dragstart` en la paleta y `drop` sobre lo
   que haya en ese punto de la pantalla. Se lanza a mano porque el arrastre
   nativo de Playwright no siempre rellena `dataTransfer`. */
async function dragTo(page, sel, x, y) {
  const res = await page.evaluate(({ sel, x, y }) => {
    const src = document.querySelector(sel);
    if (!src) throw new Error('no está la pieza en la paleta: ' + sel);
    const dt = new DataTransfer();
    src.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    const box = document.elementFromPoint(x, y);
    if (!box) return { ok: false };
    for (const tipo of ['dragover', 'drop']) {
      box.dispatchEvent(new DragEvent(tipo, {
        bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt
      }));
    }
    src.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
    return { ok: true, top: box.id || box.tagName };
  }, { sel, x, y });
  await page.waitForTimeout(600);
  return res;
}

async function rightClick(page, sel, index = 0) {
  const pt = await page.evaluate(({ sel, index }) => {
    const el = document.querySelectorAll(sel)[index];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, { sel, index });
  if (!pt) throw new Error('no está el elemento ' + sel);
  await page.mouse.click(pt.x, pt.y, { button: 'right' });
  await page.waitForTimeout(300);
  return pt;
}

/* Menú de un cable. Se busca un punto del trazado en el que de verdad haya
   un cable debajo (los integrados se pintan encima y el centro de la caja
   puede caer sobre un cuerpo o sobre otro cable). */
async function wireContext(page, id) {
  await page.evaluate(wid => {
    const el = document.querySelector(`#svgBoard2d .d2-wirehit[data-wire="${wid}"]`);
    if (!el) return;
    for (const tipo of ['pointerdown', 'pointerup']) {
      el.dispatchEvent(new PointerEvent(tipo, { bubbles: true, clientX: 200, clientY: 200, button: 0, pointerId: 1 }));
    }
  }, id);
  await page.waitForTimeout(350);
  const hecho = await page.evaluate(wid => {
    const el = document.querySelector(`#svgBoard2d .d2-wirehit[data-wire="${wid}"]`);
    if (!el) return false;
    const len = el.getTotalLength();
    const m = el.getScreenCTM();
    for (const f of [0.5, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85]) {
      const p = el.getPointAtLength(len * f);
      const x = p.x * m.a + p.y * m.c + m.e;
      const y = p.x * m.b + p.y * m.d + m.f;
      const top = document.elementFromPoint(x, y);
      const hit = top && top.closest ? top.closest('[data-wire]') : null;
      if (hit && hit.getAttribute('data-wire') === wid) {
        hit.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
        return true;
      }
    }
    return false;
  }, id);
  await page.waitForTimeout(350);
  return hecho;
}

const menuItems = page => page.evaluate(() => {
  const box = document.querySelector('.ctx-menu');
  if (!box || box.hidden) return null;
  return [...box.querySelectorAll('[data-ctx]')].map(b => b.getAttribute('data-ctx') + ':' + b.textContent.trim());
});

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 980 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#tab2d');
  await page.waitForTimeout(600);

  const dibujados = await page.evaluate(() => document.querySelectorAll('#svgBoard2d .d2-chip').length);
  check('hay un montaje de partida dibujado', dibujados > 0, dibujados + ' integrados en el 2D');

  /* ---------- 1 · arrastrar una pieza al 2D, a un agujero concreto ---------- */
  const hole = await page.evaluate(() => {
    const el = document.querySelector('#svgBoard2d .d2-hole[data-col="30"][data-row="e"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  check('está el agujero de la columna 30', !!hole);
  await dragTo(page, '#palette .pal-chip[data-chip="7400"]', hole.x, hole.y);
  const tras2d = await labOf(page);
  const enTreinta = tras2d.chips.filter(c => c.type === '7400' && c.col === 30);
  const caido = enTreinta[0] || null;
  check('soltar en el 2D añade el integrado', !!caido, tras2d.chips.length + ' en total');
  check('y cae en la columna donde se suelta, una sola vez', enTreinta.length === 1,
    enTreinta.length + ' en la columna 30');

  /* ---------- 2 · el 3D: soltar en un punto lejano ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1800);
  const punto = await page.evaluate(() => {
    const r = document.querySelector('#threeD').getBoundingClientRect();
    const x = r.left + r.width * 0.72;
    const y = r.top + r.height * 0.72;
    /* Lo que la propia vista diría de ese punto, para saber qué esperar. */
    const at = window.__bw3d.dropAt(x, y);
    return { x, y, at };
  });
  const antes3 = await labOf(page);
  const ids3 = antes3.chips.map(c => c.id);
  await dragTo(page, '#palette .pal-chip[data-chip="7408"]', punto.x, punto.y);
  const tras3d = await labOf(page);
  /* El que se acaba de soltar, por id: ya había un 7408 de la traducción
     en la columna 2 y buscarlo por tipo daría con ése. */
  const nuevo3d = tras3d.chips.find(c => !ids3.includes(c.id));
  check('soltar en el 3D añade el integrado', tras3d.chips.length === antes3.chips.length + 1,
    (tras3d.chips.length - antes3.chips.length) + ' nuevo(s)');
  check('y cae donde se suelta, no en el primer hueco', !!nuevo3d && nuevo3d.col > 20,
    nuevo3d ? 'columna ' + nuevo3d.col + ' · banda ' + nuevo3d.band + ' (se soltó cerca de la ' +
      (punto.at ? punto.at.col : '?') + ')' : 'no apareció');

  /* ---------- 3 · menú contextual en 3D ---------- */
  /* El esquemático sincronizado es un recuadro flotante encima del 3D: un
     clic dentro de él no llega al lienzo, y eso es correcto (es un panel).
     Se busca un integrado cuya pata proyectada caiga FUERA del recuadro. */
  const target3 = await page.evaluate(([a, b]) => {
    const mirror = document.querySelector('#mirror3d');
    const mr = mirror ? mirror.getBoundingClientRect() : null;
    const fuera = p => p && !(mr && p.x >= mr.left && p.x <= mr.right && p.y >= mr.top && p.y <= mr.bottom);
    for (const id of [a, b]) {
      const p = window.__bw3d.pinScreen(id, 1);
      if (fuera(p)) return { id, x: p.x, y: p.y };
    }
    return null;
  }, [caido.id, nuevo3d.id]);
  if (target3) {
    await page.mouse.click(target3.x, target3.y, { button: 'right' });
    await page.waitForTimeout(450);
    const items3d = await menuItems(page);
    check('el botón derecho funciona también en el 3D', !!items3d && items3d.length >= 2,
      items3d ? items3d.join(' · ') : 'sin menú');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    check('Escape cierra el menú', (await menuItems(page)) === null);
  } else {
    check('el botón derecho funciona también en el 3D', false, 'no hay integrado fuera del recuadro del espejo');
  }

  /* ---------- 4 · menú del integrado en 2D ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(800);
  await rightClick(page, `#svgBoard2d .d2-chip[data-chip="${caido.id}"]`);
  const items = await menuItems(page);
  check('el botón derecho abre el menú del integrado', !!items && items.length >= 4,
    items ? items.join(' · ') : 'sin menú');
  check('el menú trae girar y duplicar',
    !!items && /180/.test(items.join('|')) && /Duplicar|Duplicate/.test(items.join('|')));

  /* Duplicar desde el menú (data-ctx=1). Se cuenta antes de pulsar: entre
     el soltado del 2D y este momento ha entrado también el del 3D. */
  const antesDup = (await labOf(page)).chips.length;
  await page.click('.ctx-menu [data-ctx="1"]');
  await page.waitForTimeout(600);
  const trasDup = await labOf(page);
  check('duplicar desde el menú crea otra copia', trasDup.chips.length === antesDup + 1,
    (trasDup.chips.length - antesDup) + ' nueva(s)');
  check('el menú se cierra al elegir', (await menuItems(page)) === null);

  /* Girar desde el menú (data-ctx=0). */
  await rightClick(page, `#svgBoard2d .d2-chip[data-chip="${caido.id}"]`);
  await page.click('.ctx-menu [data-ctx="0"]');
  await page.waitForTimeout(600);
  const rot = (await labOf(page)).chips.find(c => c.id === caido.id);
  check('girar desde el menú cambia la orientación', !!rot && rot.rot === 180, rot ? 'rot ' + rot.rot : 'no está');

  /* ---------- 5 · menú del cable: agrupar en bus ---------- */
  const copia = trasDup.chips.find(c => c.id !== caido.id && c.type === '7400' && c.id !== tras2d.chips[0].id);
  const otro = tras2d.chips.find(c => c.id !== caido.id) || tras2d.chips[0];
  if (copia) {
    for (let p = 1; p <= 6; p++) {
      await page.click(`#svgBoard2d .d2-pin[data-chip="${copia.id}"][data-pin="${p}"]`);
      await page.click(`#svgBoard2d .d2-pin[data-chip="${otro.id}"][data-pin="${p}"]`);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(400);
    const entre = await page.evaluate(([a, b]) => {
      const s = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1'));
      return s.wires.filter(x => (x.a.comp === a && x.b.comp === b) || (x.a.comp === b && x.b.comp === a)).map(w => w.id);
    }, [copia.id, otro.id]);
    check('hay seis cables en paralelo entre los dos integrados', entre.length === 6, entre.length + ' cables');

    if (entre.length) {
      const abierto = await wireContext(page, entre[entre.length - 1]);
      const itemsCable = await menuItems(page);
      check('el menú del cable se abre', abierto && !!itemsCable, abierto ? '' : 'no encontró un punto del cable');
      check('y ofrece agrupar en bus',
        !!itemsCable && itemsCable.some(i => /bus/i.test(i)), itemsCable ? itemsCable.join(' · ') : 'sin menú');
      if (itemsCable) {
        const idx = itemsCable.findIndex(i => /bus/i.test(i));
        await page.click(`.ctx-menu [data-ctx="${idx}"]`);
        await page.waitForTimeout(700);
        const trasBus = await labOf(page);
        check('agrupar desde el menú crea el bus', trasBus.buses === 1, trasBus.buses + ' bus');
        check('y el 2D lo dibuja',
          (await page.evaluate(() => document.querySelectorAll('#svgBoard2d .d2-bus').length)) === 1);
      }
    }
  } else {
    check('hay un duplicado con el que cablear', false, 'no se encontró');
  }

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  console.log('');
  console.log(ok + ' ok, ' + bad + ' fallidos');
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
