/* Sonda del traductor v10 en Chrome (montaje 2D y 3D de verdad).
   Siembra el netlist REAL del medidor de desfase y del esquema1 y
   comprueba, sobre lo que la página calcula y pinta:
     A · 2D con 2 placas: el mando de densidad cambia el ancho paso a paso
         (10 → 95 %), nunca reparte el circuito entre placas, y cada
         montaje está bien conectado según la placa física (cada riel une
         sólo los huecos de SU placa);
     B · 2D: al pasar el ratón por un riel se ilumina sólo el de esa placa;
     C · 3D con 2 × 2 placas: carga sin errores y sin insignia de problema;
     D · ningún error de página en todo el recorrido.
   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-translator-v10.cjs */
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');
const { physicalCheck } = require('../tests/helpers/physical-check.js');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const F = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tests', 'fixtures', 'translator-circuits.json'), 'utf8'));

let ok = 0, fallos = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('  ok   ' + nombre + (extra ? '  · ' + extra : '')); }
  else { fallos++; console.log('  FALLA ' + nombre + (extra ? '  · ' + extra : '')); }
}

function widthAndModules(tr) {
  const spans = new Map();
  tr.placements.forEach(p => {
    if (p.external || /^(battery|vsource|isource|vsource_ac|isource_ac)$/.test(p.type)) return;
    Object.values(p.pins).forEach(h => {
      if (!h || h.rail) return;
      const m = h.module || 0, s = spans.get(m);
      if (!s) spans.set(m, { lo: h.lx, hi: h.lx }); else { s.lo = Math.min(s.lo, h.lx); s.hi = Math.max(s.hi, h.lx); }
    });
  });
  let w = 0; spans.forEach(s => { w = Math.max(w, s.hi - s.lo + 1); });
  return { w, mods: spans.size };
}

async function page(browser, cfg, netlist) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(([c, nl]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true }));
    localStorage.setItem('wireboard.boardConfig.v1', JSON.stringify(c));
    localStorage.setItem('wireboard.netlist.v1', JSON.stringify(nl));
    localStorage.removeItem('wireboard.locked.v1');
  }, [cfg, netlist]);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => { if (!esRuidoDeNavegacion(e.message)) errs.push(e.message); });
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return { ctx, p, errs };
}

const readTr = p => p.evaluate(() => JSON.parse(document.getElementById('translationJson').textContent || 'null'));

(async () => {
  const { makeBoard, modulesRect } = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'protoboard', 'board.js')).href);
  const browser = await chromium.launch({ channel: 'chrome' });

  console.log('\nA · 2D, dos placas, mando de densidad');
  {
    const cfg = { cols: 30, rails: true, balanceDensity: 0.1, easiest: false, layoutRows: 1, layoutCols: 2 };
    const { ctx, p, errs } = await page(browser, cfg, F.esquema1);
    await p.goto(BASE + '/protoboard.html', { waitUntil: 'networkidle' });
    await p.waitForFunction(() => document.getElementById('translationJson').textContent.length > 10, null, { timeout: 30000 });
    const board = makeBoard({ cols: 30, rails: true, modules: modulesRect(1, 2) });
    const widths = [];
    for (const v of [10, 30, 60, 80, 95]) {
      const before = await p.evaluate(() => document.getElementById('translationJson').textContent);
      await p.evaluate(val => { const s = document.getElementById('balance'); s.value = String(val); s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); }, v);
      if (v !== 10) await p.waitForFunction(b => document.getElementById('translationJson').textContent !== b, before, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(150);
      const tr = await readTr(p);
      const { w, mods } = widthAndModules(tr);
      widths.push(w);
      const pc = physicalCheck(F.esquema1, board, tr);
      check(`densidad ${v} %: bien conectado en la placa física`, pc.ok, pc.errors.slice(0, 2).join(' | '));
      check(`densidad ${v} %: el circuito se queda en una placa`, mods === 1, mods + ' placas');
      check(`densidad ${v} %: la etiqueta dice ${v}%`, (await p.textContent('#balanceVal')).trim() === v + '%');
    }
    const mono = widths.every((w, i) => i === 0 || w >= widths[i - 1]);
    check('el ancho crece con el mando', mono && widths[widths.length - 1] > widths[0], widths.join(' → '));

    console.log('\nB · riel iluminado sólo en su placa');
    const hole = p.locator('#svg rect.hole[data-id="0-top+:3"]');
    let lit = null;
    if (await hole.count()) {
      await hole.scrollIntoViewIfNeeded();
      const bb = await hole.boundingBox();
      await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await p.waitForTimeout(150);
      lit = await p.evaluate(() => [...document.querySelectorAll('#svg rect.hole.on')].map(e => e.getAttribute('data-id')));
    }
    if (lit === null) console.log('  (no se encontró el hueco del riel en el SVG: se salta B)');
    else check('al pasar por el riel + de la placa 1 no se enciende el de la placa 2', lit.length > 0 && lit.every(id => !/^1-/.test(id)), lit.length + ' huecos: ' + lit.slice(0, 4).join(','));
    check('2D sin errores de página', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  console.log('\nC · 3D, 2 × 2 placas');
  {
    const cfg = { cols: 30, rails: true, balanceDensity: 0.6, cables: false, layoutRows: 2, layoutCols: 2 };
    const { ctx, p, errs } = await page(browser, cfg, F.phaseMeter);
    await p.goto(BASE + '/protoboard3d.html', { waitUntil: 'networkidle' });
    await p.waitForFunction(() => window.__wb && window.__wb.comps3d().length > 0, null, { timeout: 90000 });
    const info = await p.evaluate(() => {
      const el = document.getElementById('verifyStatus');
      return { hidden: !!el.hidden, text: el.textContent, title: el.title, comps: window.__wb.comps3d().length };
    });
    check('3D: monta el medidor en varias placas sin insignia de problema', info.hidden, info.text + ' ' + info.title.slice(0, 120));
    check('3D: todas las piezas en escena', info.comps >= F.phaseMeter.components.length, info.comps + ' piezas');
    /* El mando del 3D va al Worker (con «Más fácil» son seis traducciones):
       la página tiene que seguir respondiendo justo después de soltarlo. */
    const posOf = () => p.evaluate(() => window.__wb.comps3d().filter(c => !c.draggable).map(c => c.holes.map(h => h.id).join(',')).join('|'));
    const before = await posOf();
    await p.evaluate(() => { const s = document.getElementById('balance'); s.value = '95'; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); });
    const t0 = Date.now();
    await p.evaluate(() => 1);
    const lag = Date.now() - t0;
    check('3D: soltar el mando no congela la página', lag < 500, lag + ' ms');
    await p.waitForFunction(b => window.__wb.comps3d().filter(c => !c.draggable).map(c => c.holes.map(h => h.id).join(',')).join('|') !== b, before, { timeout: 120000 }).catch(() => {});
    check('3D: el montaje cambia con el mando', (await posOf()) !== before);
    check('3D sin errores de página', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }

  await browser.close();
  console.log(fallos ? `\n${fallos} FALLOS (${ok} ok)` : `\ntodo ok  (${ok} ok, 0 fallos)`);
  process.exit(fallos ? 1 : 0);
})();
