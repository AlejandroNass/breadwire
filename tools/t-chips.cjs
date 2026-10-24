/* Sonda de los integrados con símbolo propio en el entorno digital.

   Comprueba lo que el usuario pidió: que cada 74LS tenga su esquemático
   predeterminado y que aparezca al construirlo en el 2D o en el 3D.

     1) al añadir un integrado en el 2D, su SÍMBOLO aparece en el
        esquemático (y en el espejo del 2D) con su nombre, sus patas
        numeradas y su dibujo de dentro;
     2) un cable tendido en la placa entre una pata del integrado y una
        pieza vuelve al plano;
     3) al añadirlo desde el propio esquemático, se monta en la placa;
     4) al borrarlo en la placa, desaparece de los dos sitios;
     5) seleccionarlo en el plano enseña su pinout con valores.

   Uso:  node tools/t-chips.cjs        (proyecto servido en el 3410)
*/
const { chromium } = require('./_pw.cjs');

const URL = process.env.BW_URL || 'http://localhost:3410/digital.html';

const huella = page => page.evaluate(() => {
  const n = sel => document.querySelectorAll(sel).length;
  const nombres = [...document.querySelectorAll('#svgSch .dg-chip')]
    .map(g => (g.querySelector('.dg-chipname') || {}).textContent || '').join(',');
  return {
    chipsSch: n('#svgSch .dg-chip'),
    nombres,
    dibujos: n('#svgSch .dg-chip .dg-chipart'),
    patas: n('#svgSch .dg-chip .dg-chipstub'),
    pines: n('#svgSch .dg-chip + * .dg-pin'),
    chipsEspejo: n('#svgMirror2d .dg-chip'),
    chips2d: n('#svgBoard2d g.d2-chip'),
    cablesSch: n('#svgSch .dg-wire'),
    cables2d: n('#svgBoard2d .d2-wire'),
    aviso: ((document.querySelector('#status') || {}).textContent || '').trim()
  };
});

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);

  const fallos = [];
  const check = (ok, txt) => {
    if (!ok) fallos.push(txt);
    console.log((ok ? 'ok   ' : 'FALLA') + ' · ' + txt);
  };

  /* ---------- 1 · 2D: añadir un 7400 ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(500);
  const antes = await huella(page);
  await page.selectOption('#chipSel', '7400');
  await page.click('#btnAddChip');
  await page.waitForTimeout(700);
  const tras = await huella(page);

  check(tras.chips2d === antes.chips2d + 1, 'el 74LS00 se monta en la placa');
  check(tras.chipsSch === antes.chipsSch + 1, 'y aparece su símbolo en el esquemático');
  check(/74LS00/.test(tras.nombres), 'el símbolo lleva el nombre del integrado');
  check(tras.dibujos - antes.dibujos >= 12, 'el símbolo dibuja las cuatro NAND de dentro');
  check(tras.patas - antes.patas === 12, 'las 12 patas de señal tienen su rabito (VCC y GND no)');
  check(tras.chipsEspejo === antes.chipsEspejo + 1, 'el espejo del 2D también lo dibuja');

  /* ---------- 2 · cablear placa → plano ---------- */
  const idChip = await page.evaluate(() => {
    const g = [...document.querySelectorAll('#svgBoard2d g.d2-chip')];
    return g.length ? g[g.length - 1].getAttribute('data-chip') : null;
  });
  const pieza = await page.evaluate(() => {
    const c = document.querySelector('#svgBoard2d .d2-partpin');
    return c ? { comp: c.getAttribute('data-chip'), pin: c.getAttribute('data-pin') } : null;
  });
  if (idChip && pieza) {
    const a = await huella(page);
    await page.click(`#svgBoard2d .d2-partpin[data-chip="${pieza.comp}"]`);
    await page.waitForTimeout(150);
    await page.click(`#svgBoard2d circle.d2-pin[data-chip="${idChip}"][data-pin="1"]`);
    await page.waitForTimeout(600);
    const b = await huella(page);
    check(b.cables2d > a.cables2d, 'el cable se tiende en la placa');
    check(b.cablesSch > a.cablesSch, 'y el mismo cable aparece en el esquemático');
  } else {
    fallos.push('no se encontró una pieza con la que cablear el integrado');
  }

  /* ---------- 3 · el símbolo se puede ver de cerca ---------- */
  await page.click('#tabSch');
  await page.waitForTimeout(400);
  const chipBox = await page.evaluate(() => {
    const g = document.querySelector('#svgSch .dg-chip');
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + 14 };
  });
  if (chipBox) {
    await page.mouse.click(chipBox.x, chipBox.y);
    await page.waitForTimeout(350);
    const panel = await page.evaluate(() => (document.querySelector('#side') || {}).textContent || '');
    check(/74LS00/.test(panel), 'seleccionar el símbolo enseña su pinout en el panel');
    /* El nombre de la función viene del catálogo y se traduce: se busca
       la palabra que no cambia (NAND), no la frase entera. */
    check(/NAND/.test(panel), 'con su función escrita');
    await page.screenshot({ path: 'shots/chip-symbol-7400.png' });
  }

  /* ---------- 4 · añadir desde el esquemático ---------- */
  const antes4 = await huella(page);
  await page.selectOption('#chipSelSch', '74151');
  await page.click('#btnAddChipSch');
  await page.waitForTimeout(700);
  const tras4 = await huella(page);
  check(tras4.chipsSch === antes4.chipsSch + 1, 'el 74LS151 se dibuja en el esquemático');
  check(/74LS151/.test(tras4.nombres), 'con su nombre en el símbolo');
  check(tras4.chips2d === antes4.chips2d + 1, 'y se monta en la placa');

  /* ---------- 5 · borrar en la placa lo quita del plano ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  const idNuevo = await page.evaluate(() => {
    const g = [...document.querySelectorAll('#svgBoard2d g.d2-chip')];
    return g.length ? g[g.length - 1].getAttribute('data-chip') : null;
  });
  if (idNuevo) {
    await page.click(`#svgBoard2d g.d2-chip[data-chip="${idNuevo}"]`);
    await page.waitForTimeout(250);
    const antes5 = await huella(page);
    await page.keyboard.press('Delete');
    await page.waitForTimeout(600);
    const tras5 = await huella(page);
    check(tras5.chips2d === antes5.chips2d - 1, 'el integrado se va de la placa');
    check(tras5.chipsSch === antes5.chipsSch - 1, 'y su símbolo se va del esquemático');
    /* Supr en el 2D no puede tocar el plano por su cuenta: la selección
       del esquemático (el 74LS00 del paso 3) tiene que seguir ahí. */
    check(/74LS00/.test(tras5.nombres), 'y el 74LS00 sigue en el plano');
  }

  console.log('');
  if (fallos.length) console.log('FALLOS:\n  ' + fallos.join('\n  '));
  if (errs.length) console.log('ERRORES:\n  ' + errs.join('\n  '));
  if (!fallos.length && !errs.length) console.log('todo correcto, sin errores de consola');

  await browser.close();
  process.exit(fallos.length || errs.length ? 1 : 0);
})();
