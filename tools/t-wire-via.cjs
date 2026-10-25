/* Sonda del cable de varios tramos (el `WiringTool` de CRUMB).

   Monta un 7400 y otro 7400 en la placa, y en el 2D:
     1. pulsa la pata 1 del primero  → primer extremo;
     2. pulsa el agujero de en medio → un PLIEGUE;
     3. pulsa la pata 1 del segundo  → el cable se cierra, con el pliegue.

   Comprueba que el pliegue llega al modelo (`__bwlab`), que el 2D lo
   dibuja como un trazo doblado (más de una cúbica) y que el 3D lo pinta
   sin un solo error de consola.

   Usa `BW_URL` (por defecto el 3000). */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const T = await at('js/digital/lab/tocircuit.js');

  const lab = E.createLab();
  /* Dos integrados separados: el cable que los una tiene sitio para
     doblarse por el medio. */
  E.addChip(lab, '7400', 4, true);
  E.addChip(lab, '7400', 24, true);

  /* Primero se lleva al plano: eso deja `link` en cada integrado, y un
     guardado sin esos enlaces no es un guardado real —`syncChips` monta
     entonces una copia al cargar y la placa no es la misma. */
  const { circuit } = T.labToCircuit(lab);

  const savedLab = {
    v: 1,
    comps: lab.comps.map(c => { const o = {}; for (const k of Object.keys(c)) if (k.charAt(0) !== '_') o[k] = c[k]; return o; }),
    wires: [],
    counters: { ...lab.counters }, seq: lab.seq
  };
  const savedCircuit = { v: 1, comps: circuit.comps, wires: circuit.wires, seq: 0 };

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

  await page.addInitScript(({ lab, circ }) => {
    /* `addInitScript` se ejecuta en CADA navegación, también al recargar.
       Sin esta guarda, la recarga volvería a sembrar el almacén y se
       llevaría por delante el cable que se acaba de tender: la sonda se
       sabotearía a sí misma y el fallo parecería del programa. */
    if (localStorage.getItem('wireboard.digital.lab.v1')) return;
    localStorage.setItem('wireboard.digital.lab.v1', JSON.stringify(lab));
    localStorage.setItem('wireboard.digital.circuit.v1', JSON.stringify(circ));
    localStorage.setItem('wireboard.tutorial.v1', '1');
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.sound.v1', '0');
  }, { lab: savedLab, circ: savedCircuit });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  await page.click('#tab2d');
  await page.waitForTimeout(800);

  /* Centro en pantalla de una pata. */
  const pinAt = (chip, pin) => page.evaluate(({ chip, pin }) => {
    const el = document.querySelector(`#svgBoard2d [data-chip="${chip}"][data-pin="${pin}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, { chip, pin });

  const p1 = await pinAt('U1', 1);
  const p3 = await pinAt('U1', 3);
  const q1 = await pinAt('U2', 1);
  check('el 2D dibuja las dos patas del primer integrado', !!p1 && !!p3, { p1, p3 });
  check('y la pata del segundo', !!q1, q1);
  if (!p1 || !p3 || !q1) {
    await browser.close();
    console.log(`\nResultado: ${ok} ok, ${bad} fallidos`);
    process.exitCode = 1;
    return;
  }

  /* 1 · primer extremo. */
  await page.mouse.click(p1.x, p1.y);
  await page.waitForTimeout(250);
  const pend = await page.evaluate(() =>
    document.querySelectorAll('#svgBoard2d .d2-cablefrom').length);
  check('al pulsar una pata aparece la marca del primer extremo', pend === 1, { pend });

  /* 2 · el pliegue, en un agujero LIBRE.
     No vale cualquier agujero: el que queda entre la pata 1 y la 3 es la
     pata 2, y ahí manda el pin (un DIP ocupa su agujero y no admite un
     puente encima, igual que en una protoboard de verdad). Se dobla por
     la columna 17, que está entre los dos integrados, dos filas más
     arriba. La escala se saca de la separación entre la pata 1 y la 3,
     que son dos pasos exactos. */
  const BOARD = (await at('js/digital/board.js')).BOARD;
  const k = Math.abs(p3.x - p1.x) / (2 * BOARD.pitch);
  const viaX = p1.x + 13 * BOARD.pitch * k;
  const viaY = p1.y - 2 * BOARD.pitch * k;
  await page.mouse.click(viaX, viaY);
  await page.waitForTimeout(250);

  /* 3 · cerrar en la otra pata del OTRO integrado. */
  await page.mouse.click(q1.x, q1.y);
  await page.waitForTimeout(500);

  const wires = await page.evaluate(() => {
    const lab = window.__bwlab ? window.__bwlab() : null;
    if (!lab) return null;
    return lab.wires.map(w => ({ id: w.id, via: w.via || null }));
  });
  check('el cable se ha creado', !!wires && wires.length === 1, wires);
  check('y lleva un pliegue', !!wires && wires.length === 1 && Array.isArray(wires[0].via) && wires[0].via.length === 1,
    wires);
  check('el pliegue es un punto con número', !!wires && wires.length === 1 &&
    !!wires[0].via && Number.isFinite(wires[0].via[0].x) && Number.isFinite(wires[0].via[0].y), wires);

  /* El trazo del 2D: un cable recto es UNA cúbica (el `jumperD` mete una);
     uno doblado por un punto intermedio mete dos o más, una por tramo.
     Se busca el cable CON id (`[data-wire]`): los de alimentación, que van
     del VCC de cada integrado al riel, también son `.d2-wire` y salen
     antes en el DOM. */
  const d = await page.evaluate(() => {
    const el = document.querySelector('#svgBoard2d .d2-wire[data-wire]');
    return el ? el.getAttribute('d') : null;
  });
  const cubics = d ? (d.match(/C/g) || []).length : 0;
  check('el 2D lo dibuja doblado, no como un arco de un solo tramo', cubics >= 2, { cubics, d });

  /* Escape con un cable a medias cancela y no deja pliegues sueltos. */
  await page.mouse.click(q1.x, q1.y);
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const tras = await page.evaluate(() => ({
    marca: document.querySelectorAll('#svgBoard2d .d2-cablefrom').length,
    cables: (window.__bwlab() || { wires: [] }).wires.length
  }));
  check('Escape quita la marca del primer extremo', tras.marca === 0, tras);
  check('y no inventa cables', tras.cables === 1, tras);

  /* 4 · empalme: doble clic en un agujero libre y el cable TERMINA ahí.
     Un clic dobla; el doble clic clava la punta. */
  await page.mouse.click(p3.x, p3.y);
  await page.waitForTimeout(250);
  await page.mouse.dblclick(viaX, viaY);
  await page.waitForTimeout(500);
  const empalme = await page.evaluate(() => {
    const ws = window.__bwlab().wires;
    const w = ws[ws.length - 1];
    return { n: ws.length, b: w ? w.b : null };
  });
  check('el doble clic crea el cable', empalme.n === 2, empalme);
  check('y su punta es un agujero, no una pata',
    !!empalme.b && empalme.b.comp === undefined && Number.isFinite(empalme.b.col), empalme);

  /* 4 · el 3D pinta el mismo montaje. */
  await page.click('#tab3d');
  await page.waitForTimeout(1800);
  const s3 = await page.evaluate(() => {
    const v = window.__bw3d;
    if (!v || !v.stats) return null;
    try { return v.stats(); } catch (e) { return { error: String(e) }; }
  });
  check('el 3D arranca con el montaje', !!s3 && !s3.error, s3);
  check('el 3D dibuja el cable doblado', !!s3 && s3.wires >= 1, s3);
  check('0 errores de consola', errs.length === 0, errs.slice(0, 3));

  /* 5 · el pliegue sobrevive a la recarga. Es la prueba de que viaja por
     el guardado: `saveLab` lo escribe y el arranque lo vuelve a leer. */
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1400);
  const trasRecarga = await page.evaluate(() => {
    const raw = localStorage.getItem('wireboard.digital.lab.v1') || '';
    let guardado = null;
    try { guardado = JSON.parse(raw); } catch (_) {}
    const lab = window.__bwlab ? window.__bwlab() : null;
    const w = lab && lab.wires.length ? lab.wires[0] : null;
    return {
      n: lab ? lab.wires.length : -1,
      comps: lab ? lab.comps.length : -1,
      via: w ? (w.via || null) : null,
      guardadoCables: guardado && guardado.wires ? guardado.wires.length : -1,
      guardadoVia: guardado && guardado.wires && guardado.wires[0] ? (guardado.wires[0].via || null) : null
    };
  });
  check('tras recargar el cable sigue con su pliegue', !!trasRecarga &&
    trasRecarga.n === 2 && Array.isArray(trasRecarga.via) && trasRecarga.via.length === 1,
    trasRecarga);

  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
