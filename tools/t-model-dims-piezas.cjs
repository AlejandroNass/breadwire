/* ============================================================
   La pieza del traductor, medida contra su ficha (V8.13)
   ------------------------------------------------------------
   La puerta de la fase 8 pide **162 piezas con 0 desviaciones > 0,2 mm**.
   `t-model-dims.cjs` mide los **119 integrados** en el 2D y en el 3D y no
   encuentra ninguna. Las piezas sueltas del traductor —resistencia, LED,
   condensador…— se quedaron sin medir, y medidas están **fuera de
   tolerancia las 28**: su cuerpo se dibuja con números escritos a mano
   (`bodyW = 30` unidades) que nunca se compararon con el `mecanica` de su
   ficha. Una resistencia de ¼ W mide 6,3 mm y se dibuja con 5,08.

   Esta sonda es la lista de esa deuda, y **no puede crecer ni encogerse a
   escondidas**:

     · si una pieza se sale de tolerancia y no está declarada, falla;
     · si una declarada ya cabe, falla también —hay que quitarla de la
       lista, que es como se va pagando—.

   Qué se mide: el cuerpo, no el grupo entero. Del `g[data-comp]` se toma
   la figura de mayor área de las que llevan `body`, `board`, `base` o
   `pcb` en la clase, que es el cuerpo en las 28 (las patas, los puntos de
   red y los rótulos se quedan fuera). La escala es la de la placa:
   `BOARD.pitch = 15` unidades de dibujo por 2,54 mm.

   Las 10 piezas del entorno de Análisis **no se miden aquí y se dice por
   qué**: en su vista se dibuja un **símbolo esquemático**, no un cuerpo;
   comparar el zigzag de una resistencia con sus 6,3 mm de ficha sería
   comparar un dibujo con una foto. Su `mecanica` sirve para el 3D, y ahí
   no hay 3D de símbolo.

   Uso:
     node tools/t-model-dims-piezas.cjs            las 28
     node tools/t-model-dims-piezas.cjs led diode  sólo esas
   ============================================================ */

const { chromium } = require('./_pw.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { NOMBRES, NO_FUENTES, circuito, piezasDe } = require('./_tipos-traductor.cjs');

const RAIZ = path.join(__dirname, '..');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const HOJAS = path.join(RAIZ, 'tests', 'fixtures', 'hojas');

/* 2,54 mm por cada 15 unidades de dibujo (`BOARD.pitch` en
   `js/digital/board.js`). */
const U = 2.54 / 15;
const TOL = 0.2;

/* La deuda, con nombre y apellido. Cada línea es una pieza cuyo cuerpo no
   mide lo que dice su ficha; la sonda comprueba que la lista es **exacta**.
   Al arreglar una, se borra de aquí y la sonda lo exige. */
const DECLARADAS = new Set(NO_FUENTES);

const pedidas = process.argv.slice(2).filter(a => !a.startsWith('--'));

function fichaDe(tipo) {
  const r = path.join(HOJAS, tipo + '.json');
  if (!fs.existsSync(r)) return null;
  const j = JSON.parse(fs.readFileSync(r, 'utf8'));
  return (j && j.mecanica && j.mecanica.cuerpo) || null;
}

(async () => {
  const tipos = pedidas.length ? NO_FUENTES.filter(t => pedidas.includes(t)) : NO_FUENTES;
  const browser = await chromium.launch({ channel: 'chrome' });
  const medidas = {};
  const errs = [];

  /* Cuatro por carga: la traducción es lo caro y aquí no se mide nada de
     ella, sólo el dibujo. */
  for (let d = 0; d < tipos.length; d += 4) {
    const tanda = tipos.slice(d, d + 4);
    const nl = circuito(tanda, false);
    const piezas = piezasDe(nl);
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await ctx.addInitScript(n => {
      try {
        localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: 1 }));
        localStorage.setItem('wireboard.lang.v1', 'es');
        localStorage.setItem('wireboard.netlist.v1', JSON.stringify(n));
      } catch (_) { /* nada */ }
    }, nl);
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await page.goto(BASE + '/protoboard.html', { waitUntil: 'load', timeout: 150000 });
    await page.waitForTimeout(1200);

    const res = await page.evaluate(refs => refs.map(r => {
      const g = document.querySelector(`g[data-comp="${r}"]`);
      if (!g) return { r, no: true };
      let best = null;
      g.querySelectorAll('rect,circle,ellipse,polygon,path').forEach(el => {
        const cls = el.getAttribute('class') || '';
        if (!/body|board|base|pcb/.test(cls)) return;
        let bb;
        try { bb = el.getBBox(); } catch (_) { return; }
        const a = bb.width * bb.height;
        if (!best || a > best.a) best = { a, cls, w: bb.width, h: bb.height };
      });
      return { r, best };
    }), piezas.map(c => c.ref));

    res.forEach((x, i) => {
      const tipo = piezas[i].type;
      if (x.no) { medidas[tipo] = { falta: true }; return; }
      if (!x.best) { medidas[tipo] = { sinCuerpo: true }; return; }
      medidas[tipo] = { cls: x.best.cls, w: x.best.w * U, h: x.best.h * U };
    });
    await ctx.close();
  }
  await browser.close();

  /* ---------- el parte ---------- */
  const problemas = [];
  const fuera = [];
  const dentro = [];
  console.log('pieza          cuerpo dibujado   ficha          desvío (mm)');
  for (const tipo of tipos) {
    const m = medidas[tipo];
    if (!m || m.falta) { problemas.push(`${tipo}: no se dibuja en la placa`); continue; }
    if (m.sinCuerpo) { problemas.push(`${tipo}: no se le encuentra el cuerpo (ninguna figura con clase de cuerpo)`); continue; }
    const c = fichaDe(tipo);
    if (!c) { problemas.push(`${tipo}: su ficha no trae cuerpo mecánico`); continue; }
    const dw = m.w - c.largo_mm, dh = m.h - c.ancho_mm;
    const malo = Math.abs(dw) > TOL || Math.abs(dh) > TOL;
    (malo ? fuera : dentro).push(tipo);
    console.log(`${tipo.padEnd(14)} ${(m.w.toFixed(2) + '×' + m.h.toFixed(2)).padStart(14)}`
      + `   ${(c.largo_mm + '×' + c.ancho_mm).padEnd(13)}`
      + ` ${(dw >= 0 ? '+' : '') + dw.toFixed(2)} / ${(dh >= 0 ? '+' : '') + dh.toFixed(2)}`
      + `  ${malo ? 'FUERA' : 'ok'}`);
  }

  const declaradasDeMas = [...DECLARADAS].filter(t => tipos.includes(t) && dentro.includes(t));
  const sinDeclarar = fuera.filter(t => !DECLARADAS.has(t));

  console.log(`\ndentro de ±${TOL} mm: ${dentro.length} · fuera: ${fuera.length} · declaradas fuera: ${DECLARADAS.size}`);
  if (declaradasDeMas.length) {
    console.log(`  ya caben y siguen declaradas (quítalas de DECLARADAS): ${declaradasDeMas.join(', ')}`);
    problemas.push('la lista de deuda tiene piezas que ya están dentro de tolerancia');
  }
  if (sinDeclarar.length) {
    console.log(`  fuera y SIN declarar: ${sinDeclarar.join(', ')}`);
    problemas.push('hay piezas fuera de tolerancia que no están en la lista de deuda');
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
  console.log(`\nresultado: ${ok
    ? `la deuda es exactamente la declarada: ${fuera.length} de ${tipos.length} piezas fuera de ±${TOL} mm`
    : 'REVISAR'}`);
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error('t-model-dims-piezas:', e && e.message); process.exit(1); });
