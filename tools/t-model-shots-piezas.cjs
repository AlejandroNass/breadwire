/* ============================================================
   Las 43 piezas que faltaban de V8.07
   ------------------------------------------------------------
   `t-model-shots.cjs` captura los 119 integrados del laboratorio en el
   3D. Quedaban los 33 tipos del traductor y las 10 piezas del entorno
   de Análisis. El plan decía que hacía falta un gancho nuevo en
   `protoboard.html` para poder medirlas; **no es verdad**: las piezas
   del 2D se buscan por su grupo (`g[data-comp]`) y las del esquemático
   por `g.comp[data-id]`, y las dos son DOM. Lo que sí faltaba era
   montar el circuito, y eso ya lo sabe hacer `_tipos-traductor.cjs`.

   Dos tandas, porque son dos vistas distintas:

     · traductor → `protoboard3d.html`, la pieza montada, mirada desde
       arriba (donde se ve el cuerpo, las patas y la serigrafía). El 3D
       de la placa no tiene DOM que preguntar: la caja se saca
       proyectando las ocho esquinas del grupo con la cámara que la
       propia página expone en `window.__wb`.
     · análisis → `circuitos.html`, el símbolo esquemático, que es lo
       que esa pieza **es** en ese entorno (no hay 3D de un símbolo).

   Lo que se exige a cada captura: que el grupo exista, que su caja
   tenga área, que el recorte no salga vacío (un PNG de 400 B es un
   hueco) y que la pieza quepa en el recorte con su margen.

   Las capturas van a `shots/piezas/`, que se rehace al correr la sonda
   y no se versiona.

   Uso:
     node tools/t-model-shots-piezas.cjs             las 43
     node tools/t-model-shots-piezas.cjs led diode   sólo esas
     node tools/t-model-shots-piezas.cjs vsource     una fuente
   ============================================================ */

const { chromium } = require('./_pw.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { NOMBRES, NO_FUENTES, TIPOS, circuito, piezasDe } = require('./_tipos-traductor.cjs');

const RAIZ = path.join(__dirname, '..');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const SALIDA = path.join(RAIZ, 'shots', 'piezas');

/* Las 10 del entorno de Análisis: los tipos que `cover-parts` cuenta
   aparte y que `store.js` acepta en un circuito guardado. */
const DE_ANALISIS = ['resistor', 'inductor', 'capacitor', 'impedance',
  'vsource', 'isource', 'vac', 'iac', 'switch', 'ground'];

const pedidas = process.argv.slice(2).filter(a => !a.startsWith('--'));

/* Las cinco fuentes (`battery`, `vsource`, `isource`, `vsource_ac`,
   `isource_ac`) se montan de una en una: son cajas altas y en una tanda
   de tres se tapan unas a otras en el recorte. El resto, de tres en tres. */
const FUENTES = NOMBRES.filter(t => TIPOS[t].source);

function pngSize(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

/* Un recorte nunca se sale de la ventana ni se queda en cero. */
function recorte(x0, y0, x1, y1, margen, W, H) {
  const x = Math.max(0, Math.round(x0 - margen));
  const y = Math.max(0, Math.round(y0 - margen));
  return {
    x, y,
    width: Math.max(1, Math.min(W - x, Math.round(x1 - x0 + margen * 2))),
    height: Math.max(1, Math.min(H - y, Math.round(y1 - y0 + margen * 2)))
  };
}

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const hechas = [], problemas = [], errs = [];

  /* ================= A · los 33 tipos del traductor ================= */
  /* Dos grupos, porque no se montan igual: las piezas que no son fuente
     van de tres en tres (con las 33 a la vez la escena tarda más de un
     minuto en resolver choques y cables), y las cinco fuentes de una en
     una, que son cajas altas y en una tanda se tapan unas a otras en el
     recorte. */
  const quiere = t => !pedidas.length || pedidas.includes(t);
  const grupos = [];
  if (NO_FUENTES.some(quiere)) grupos.push({ tipos: NO_FUENTES.filter(quiere), tanda: 3, fuente: false });
  if (FUENTES.some(quiere)) grupos.push({ tipos: FUENTES.filter(quiere), tanda: 1, fuente: true });

  let tandaN = 0;
  for (const grupo of grupos) {
  const tipos = grupo.tipos, TANDA = grupo.tanda;

  for (let desde = 0; desde < tipos.length; desde += TANDA) {
    const tanda = tipos.slice(desde, desde + TANDA);
    const nl = circuito(tanda, grupo.fuente);
    const piezas = piezasDe(nl);
    process.stdout.write(`  traductor ${++tandaN}: ${tanda.join(', ')}…`);

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(n => {
      try {
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
        localStorage.setItem('wireboard.lang.v1', 'es');
        localStorage.setItem('wireboard.locked.v1', 'false');
        localStorage.setItem('wireboard.netlist.v1', JSON.stringify(n));
      } catch (_) { /* nada */ }
    }, nl);
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await page.goto(BASE + '/protoboard3d.html', { waitUntil: 'load', timeout: 150000 });
    try {
      await page.waitForFunction(() => !!(window.__wb && window.__wb.comps3d().length), { timeout: 120000 });
    } catch (_) { problemas.push(`${tanda.join(',')}: la escena no llegó a montarse`); }
    await page.waitForTimeout(900);

    let malTanda = 0;
    for (const c of piezas) {
      /* La caja de la pieza, proyectada: las ocho esquinas del grupo. */
      const caja = await page.evaluate(ref => {
        const w = window.__wb;
        if (!w) return null;
        const comp = w.comps3d().find(x => x && x.pl && x.pl.ref === ref);
        if (!comp || !comp.group) return null;
        const box = new w.THREE.Box3().setFromObject(comp.group);
        if (box.isEmpty()) return null;
        const rect = w.renderer.domElement.getBoundingClientRect();
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const px of [box.min.x, box.max.x]) {
          for (const py of [box.min.y, box.max.y]) {
            for (const pz of [box.min.z, box.max.z]) {
              const v = new w.THREE.Vector3(px, py, pz).project(w.camera);
              const sx = rect.left + (v.x + 1) / 2 * rect.width;
              const sy = rect.top + (1 - v.y) / 2 * rect.height;
              x0 = Math.min(x0, sx); x1 = Math.max(x1, sx);
              y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
            }
          }
        }
        return { x0, y0, x1, y1, w: innerWidth, h: innerHeight };
      }, c.ref);

      if (!caja) { problemas.push(`${c.type}: no está en la escena`); malTanda++; continue; }
      if (!(caja.x1 - caja.x0 > 6 && caja.y1 - caja.y0 > 6)) {
        problemas.push(`${c.type}: su caja en pantalla mide ${(caja.x1 - caja.x0).toFixed(1)}×${(caja.y1 - caja.y0).toFixed(1)} px`);
        malTanda++; continue;
      }
      const ruta = path.join(SALIDA, 'traductor-' + c.type + '.png');
      await page.screenshot({ path: ruta, clip: recorte(caja.x0, caja.y0, caja.x1, caja.y1, 18, caja.w, caja.h) });
      const buf = fs.readFileSync(ruta);
      const tam = pngSize(buf);
      if (!tam) { problemas.push(`${c.type}: el PNG no se pudo leer`); malTanda++; continue; }
      if (buf.length < 1200) { problemas.push(`${c.type}: la captura pesa ${buf.length} B, casi seguro vacía`); malTanda++; continue; }
      hechas.push({ id: 'traductor/' + c.type, bytes: buf.length, w: tam.w, h: tam.h });
    }
    await ctx.close();
    process.stdout.write(malTanda ? ` ${malTanda} problemas\n` : ' ok\n');
  }
  }

  /* ================= B · las 10 piezas de Análisis ================= */
  const analisis = pedidas.length ? DE_ANALISIS.filter(t => pedidas.includes(t)) : DE_ANALISIS;
  if (analisis.length) {
    const comps = analisis.map((t, i) => ({
      id: 'c' + i, type: t, x: 120 + (i % 5) * 150, y: 120 + Math.floor(i / 5) * 160,
      rot: 0, ref: 'A' + (i + 1), value: 1
    }));
    const circ = { v: 1, at: Date.now(), circuit: { comps, wires: [], seq: {} }, mode: 'dc', freq: 60, peak: false };

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(c => {
      try {
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
        localStorage.setItem('wireboard.lang.v1', 'es');
        localStorage.setItem('wireboard.circ.v1', JSON.stringify(c));
      } catch (_) { /* nada */ }
    }, circ);
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await page.goto(BASE + '/circuitos.html', { waitUntil: 'load', timeout: 150000 });
    await page.waitForTimeout(1500);

    for (let i = 0; i < analisis.length; i++) {
      const tipo = analisis[i];
      const caja = await page.evaluate(id => {
        const g = document.querySelector(`#svgSch g.comp[data-id="${id}"]`);
        if (!g) return null;
        const b = g.getBBox();
        if (!(b.width > 0 && b.height > 0)) return null;
        const m = g.getScreenCTM();
        if (!m) return null;
        const p1 = new DOMPoint(b.x, b.y).matrixTransform(m);
        const p2 = new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(m);
        return { x0: p1.x, y0: p1.y, x1: p2.x, y1: p2.y, w: innerWidth, h: innerHeight };
      }, 'c' + i);

      if (!caja) { problemas.push(`análisis ${tipo}: no se dibuja`); continue; }
      const ruta = path.join(SALIDA, 'analisis-' + tipo + '.png');
      await page.screenshot({ path: ruta, clip: recorte(caja.x0, caja.y0, caja.x1, caja.y1, 16, caja.w, caja.h) });
      const buf = fs.readFileSync(ruta);
      const tam = pngSize(buf);
      if (!tam) { problemas.push(`análisis ${tipo}: el PNG no se pudo leer`); continue; }
      if (buf.length < 1200) { problemas.push(`análisis ${tipo}: la captura pesa ${buf.length} B, casi seguro vacía`); continue; }
      hechas.push({ id: 'analisis/' + tipo, bytes: buf.length, w: tam.w, h: tam.h });
    }
    await ctx.close();
  }

  await browser.close();

  /* ---------- el parte ---------- */
  console.log(`\nCapturas: ${hechas.length} en shots/piezas/ (${BASE})`);
  if (hechas.length) {
    const bytes = hechas.map(h => h.bytes).sort((a, b) => a - b);
    console.log(`  peso: ${(bytes[0] / 1024).toFixed(1)} kB el más ligero · ${(bytes[bytes.length - 1] / 1024).toFixed(1)} kB el más pesado`);
    const tr = hechas.filter(h => h.id.startsWith('traductor/')).length;
    const an = hechas.filter(h => h.id.startsWith('analisis/')).length;
    console.log(`  traductor ${tr}/${NOMBRES.length} · análisis ${an}/${DE_ANALISIS.length}`);
  }
  if (errs.length) {
    console.log(`\n${errs.length} error(es) de consola:`);
    for (const e of errs.slice(0, 5)) console.log('  · ' + e);
  }
  if (problemas.length) {
    console.log(`\n${problemas.length} problema(s):`);
    for (const p of problemas.slice(0, 20)) console.log('  · ' + p);
  }
  const ok = problemas.length === 0 && errs.length === 0;
  console.log(`\nresultado: ${ok ? 'las piezas del traductor y del análisis tienen su captura' : 'REVISAR'}`);
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error('t-model-shots-piezas:', e && e.message); process.exit(1); });
