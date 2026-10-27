/* Sonda del BUS en la placa (2D y 3D), contra una página real.
   ------------------------------------------------------------
   Lo que comprueba, y por qué hay que verlo en el navegador y no en Node:

     · que «Agrupar en bus» aparece al elegir un cable que tiene vecinos
       en paralelo, y que el botón dice cuántos cables va a llevarse;
     · que tras agrupar, el 2D dibuja UN bus (con su rótulo ×N) y ya no
       dibuja esos cables uno a uno —que es justo el cambio— ni pierde
       ninguno de los demás;
     · que la electricidad no cambia: la tabla del montaje sigue
       coincidiendo, que es lo único que puede romper un cambio de dibujo;
     · que el 3D construye el mismo bus (se cuenta en `stats()` porque el
       3D es WebGL y no hay DOM que mirar);
     · que Supr sobre un bus se lleva el bus y sus cables;
     · que el bus sobrevive a una recarga.

   Uso:  node tools/t-bus.cjs            (con el servidor en :8123)
         BW_URL=http://localhost:3000 node tools/t-bus.cjs
*/
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const BASE = (process.env.BW_URL || 'http://localhost:8123').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}


/* Un cable se pulsa donde se ve: sobre su trazado. Se lanza el mismo
   `pointerdown` que lanza el dedo, sobre el elemento del cable, porque el
   centro de su caja puede caer debajo de un integrado (los integrados se
   pintan encima de los cables) y entonces el clic seleccionaría el
   integrado. */
async function clickWire(page, id) {
  const okPt = await page.evaluate(wid => {
    const el = document.querySelector(`#svgBoard2d .d2-wirehit[data-wire="${wid}"]`);
    if (!el) return false;
    const len = el.getTotalLength();
    const m = el.getScreenCTM();
    const p = el.getPointAtLength(len * 0.5);
    const x = p.x * m.a + p.y * m.c + m.e;
    const y = p.x * m.b + p.y * m.d + m.f;
    for (const tipo of ['pointerdown', 'pointerup']) {
      el.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 }));
    }
    return true;
  }, id);
  if (!okPt) throw new Error('no está el cable ' + id + ' en el 2D');
  await page.waitForTimeout(120);
}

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
  await page.waitForTimeout(500);

  /* --- dos integrados y seis cables de puerto a puerto --- */
  for (const i of [1, 2]) {
    await page.selectOption('#chipSel', '7400');
    await page.click('#btnAddChip');
    await page.waitForTimeout(250);
  }
  const ids = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null');
    return st ? st.comps.filter(c => c.kind === 'chip').map(c => c.id) : [];
  });
  check('hay dos integrados para cablear', ids.length >= 2, ids.join(' · '));
  const [A, B] = ids.slice(-2);

  for (let p = 1; p <= 6; p++) {
    await page.click(`#svgBoard2d .d2-pin[data-chip="${A}"][data-pin="${p}"]`);
    await page.click(`#svgBoard2d .d2-pin[data-chip="${B}"][data-pin="${p}"]`);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(300);

  const trasCablear = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null');
    return st ? { wires: st.wires.length, buses: (st.buses || []).length } : null;
  });
  check('los seis cables están tendidos', trasCablear && trasCablear.wires >= 6,
    trasCablear ? trasCablear.wires + ' cables' : 'sin guardado');

  /* --- elegir un cable y agrupar --- */
  const target = await page.evaluate(([a, b]) => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1'));
    const w = st.wires.find(x =>
      (x.a.comp === a && x.b.comp === b) || (x.a.comp === b && x.b.comp === a));
    return w ? w.id : null;
  }, [A, B]);
  check('hay un cable entre los dos integrados', !!target, target || '');

  await clickWire(page, target);
  await page.waitForTimeout(350);
  const btn = await page.$('[data-group-bus]');
  const btnText = btn ? (await btn.innerText()).trim() : '';
  check('el panel ofrece agrupar', !!btn, btnText);
  check('y dice cuántos cables se lleva', /6/.test(btnText), btnText);

  if (btn) await btn.click();
  await page.waitForTimeout(500);

  const modelo = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null');
    const bus = (st.buses || [])[0];
    return { buses: (st.buses || []).length, bits: bus ? bus.wires.length : 0, wires: st.wires.length };
  });
  check('el bus está guardado con sus seis cables', modelo.buses === 1 && modelo.bits === 6,
    modelo.buses + ' bus · ' + modelo.bits + ' bits');
  check('los cables siguen existiendo (el bus es dibujo)', modelo.wires >= 6, modelo.wires + ' cables');

  const dibujo = await page.evaluate(() => ({
    buses: document.querySelectorAll('#svgBoard2d .d2-bus').length,
    label: (document.querySelector('#svgBoard2d .d2-buslabel') || {}).textContent || '',
    fans: document.querySelectorAll('#svgBoard2d .d2-busfan').length,
    trunk: document.querySelectorAll('#svgBoard2d .d2-bustrunk').length,
    sueltos: document.querySelectorAll('#svgBoard2d .d2-wirehit').length
  }));
  check('el 2D dibuja un bus', dibujo.buses === 1, dibujo.buses + ' grupos');
  check('con su rótulo de ancho', dibujo.label === '×6', dibujo.label);
  check('y una derivación por pata y lado', dibujo.fans === 12, dibujo.fans + ' derivaciones');
  check('con la línea gruesa', dibujo.trunk === 1);
  check('los seis cables ya no se dibujan uno a uno', dibujo.sueltos === trasCablear.wires - 6,
    dibujo.sueltos + ' cables sueltos de ' + trasCablear.wires);

  /* --- deshacer y rehacer el grupo (historial) --- */
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  const deshecho = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1'));
    return {
      buses: s.buses.length,
      wires: s.wires.length,
      dom: document.querySelectorAll('#svgBoard2d .d2-bus').length
    };
  });
  check('deshacer quita el bus y deja los cables',
    deshecho.buses === 0 && deshecho.dom === 0 && deshecho.wires === trasCablear.wires,
    deshecho.buses + ' bus · ' + deshecho.wires + ' cables');
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(400);
  const rehecho = await page.evaluate(() => ({
    buses: JSON.parse(localStorage.getItem('wireboard.digital.lab.v1')).buses.length,
    dom: document.querySelectorAll('#svgBoard2d .d2-bus').length
  }));
  check('rehacer lo devuelve', rehecho.buses === 1 && rehecho.dom === 1,
    rehecho.buses + ' bus · ' + rehecho.dom + ' en pantalla');

  /* --- la electricidad no se ha movido --- */
  const tabla = await page.evaluate(() => {
    const el = document.querySelector('.sd-check');
    return el ? el.textContent.trim() : null;
  });
  check('la comprobación de la tabla no se rompe', !/distintas|oscila/i.test(tabla || ''), tabla || 'sin panel');

  /* --- 3D --- */
  await page.click('#tab3d');
  await page.waitForTimeout(1600);
  const tres = await page.evaluate(() => {
    const s = window.__bw3d && window.__bw3d.stats ? window.__bw3d.stats() : null;
    return s ? { buses: s.buses, wires: s.wires } : null;
  });
  check('el 3D construye el mismo bus', !!tres && tres.buses === 1,
    tres ? tres.buses + ' bus · ' + tres.wires + ' cables' : 'sin stats');
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'bw-bus-3d.png') });
  await page.click('#tab2d');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'bw-bus-2d.png') });

  /* --- pulsar el bus y borrarlo con Supr --- */
  await page.evaluate(() => {
    const el = document.querySelector('#svgBoard2d .d2-bustrunk');
    const len = el.getTotalLength();
    const m = el.getScreenCTM();
    const p = el.getPointAtLength(len * 0.5);
    const x = p.x * m.a + p.y * m.c + m.e;
    const y = p.x * m.b + p.y * m.d + m.f;
    for (const tipo of ['pointerdown', 'pointerup']) {
      el.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1 }));
    }
  });
  await page.waitForTimeout(350);
  const panelBus = await page.evaluate(() => {
    const h = [...document.querySelectorAll('#side .sd-h')].find(x => /Bus/i.test(x.textContent));
    return h ? h.textContent.trim() : '';
  });
  const marcado = await page.evaluate(() => document.querySelectorAll('#svgBoard2d .d2-bus.sel').length);
  check('el bus se puede elegir', marcado === 1 && /Bus/i.test(panelBus), panelBus || 'sin sección');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(500);
  const trasBorrar = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null');
    return { buses: (st.buses || []).length, wires: st.wires.length };
  });
  check('Supr se lleva el bus y sus seis cables',
    trasBorrar.buses === 0 && trasBorrar.wires === trasCablear.wires - 6,
    trasBorrar.buses + ' bus · ' + trasBorrar.wires + ' cables (eran ' + trasCablear.wires + ')');

  /* --- y sobrevive a la recarga (se vuelve a montar) --- */
  for (let p = 1; p <= 3; p++) {
    await page.click(`#svgBoard2d .d2-pin[data-chip="${A}"][data-pin="${p}"]`).catch(() => {});
    await page.click(`#svgBoard2d .d2-pin[data-chip="${B}"][data-pin="${p}"]`).catch(() => {});
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(300);
  /* El cable recién tendido, no el primero del montaje: los del montaje
     traducido no forman puerto con estos dos integrados. */
  const w2 = await page.evaluate(([a, b]) => {
    const st = JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null');
    if (!st) return null;
    const props = st.wires.filter(x =>
      (x.a.comp === a && x.b.comp === b) || (x.a.comp === b && x.b.comp === a));
    return props.length ? props[props.length - 1].id : null;
  }, [A, B]);
  if (w2) {
    await clickWire(page, w2);
    await page.waitForTimeout(300);
    const b2 = await page.$('[data-group-bus]');
    if (b2) await b2.click();
    await page.waitForTimeout(400);
    await page.reload({ waitUntil: 'networkidle' });
    await page.click('#tab2d');
    await page.waitForTimeout(700);
    const recargado = await page.evaluate(() => ({
      buses: document.querySelectorAll('#svgBoard2d .d2-bus').length,
      label: (document.querySelector('#svgBoard2d .d2-buslabel') || {}).textContent || ''
    }));
    check('el bus sigue ahí tras recargar', recargado.buses === 1, recargado.buses + ' · ' + recargado.label);
  } else {
    check('el bus sigue ahí tras recargar', false, 'no se pudo volver a cablear');
  }

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  console.log('');
  console.log(ok + ' ok, ' + bad + ' fallidos');
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
