/* Sonda de sincronía de las cuatro vistas del entorno digital.

   La pregunta que responde: si toco UNA vista, ¿cambian las otras tres?
   Se mide con la huella de cada representación, no con el estado interno:

     tabla      las celdas de #dtBody (0 / 1 / x)
     esquema    compuertas y cables de #svgSch
     espejo     compuertas del espejo del esquemático en el 2D
     placa 2D   integrados y cables de #svgBoard2d
     salidas    los LED de la placa (1 / 0)

   Uso:  node tools/t-sync.cjs          (necesita el proyecto servido en el 3410)
*/
const { chromium } = require('./_pw.cjs');

const URL = process.env.BW_URL || 'http://localhost:3410/digital.html';

const huella = page => page.evaluate(() => {
  const n = sel => document.querySelectorAll(sel).length;
  const cells = [...document.querySelectorAll('#dtBody tr')]
    .map(tr => [...tr.querySelectorAll('.dt-y')].map(b => (b.textContent || '').trim()).join(''));
  const outs = [...document.querySelectorAll('#svgBoard2d .d2-led')]
    .map(g => g.getAttribute('data-out') + '=' + ((g.querySelector('.d2-ledtxt') || {}).textContent || '').trim())
    .join(' ');
  return {
    tabla: cells.join('|'),
    gates: n('#svgSch .dg-gate'),
    piezas: n('#svgSch [data-id], #svgSch [data-comp]'),
    cablesSch: n('#svgSch .dg-wire'),
    espejo: n('#svgMirror2d [data-id], #svgMirror2d [data-comp]'),
    cablesEspejo: n('#svgMirror2d .dg-wire'),
    chips2d: n('#svgBoard2d g.d2-chip'),
    sws2d: n('#svgBoard2d .d2-sw'),
    cables2d: n('#svgBoard2d .d2-wire'),
    salidas: outs,
    aviso: ((document.querySelector('#status') || {}).textContent || '').trim()
  };
});

const cambia = (a, b, k) => a[k] !== b[k];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  const filas = [];
  const mide = async (nombre, gesto, espera = 350) => {
    const antes = await huella(page);
    await gesto();
    await page.waitForTimeout(espera);
    const despues = await huella(page);
    const dif = Object.keys(antes).filter(k => cambia(antes, despues, k));
    filas.push({ nombre, dif, antes, despues });
    return { antes, despues, dif };
  };

  /* ---------- 1 · TABLA ---------- */
  await page.click('#tabTable');
  await page.waitForTimeout(200);
  await mide('tabla: conmutar una celda', async () => {
    await page.click('#dtBody tr:nth-child(1) .dt-y');
  });

  /* ---------- 2 · ESQUEMÁTICO ---------- */
  /* Un cambio de lógica que deje el circuito entero: añadir una entrada
     D sin cablear. La función no cambia, pero la tabla pasa a tener 16
     filas en vez de 8, así que se ve si el plano manda sobre la tabla. */
  await page.click('#tabSch');
  await page.waitForTimeout(300);
  await mide('esquema: añadir la entrada D', async () => {
    await page.click('[data-add="in"][data-name="D"]');
    await page.waitForTimeout(150);
    const caja = await page.locator('#svgSch').boundingBox();
    await page.mouse.click(caja.x + 160, caja.y + 90);
  });

  /* ---------- 3 · 2D ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(400);

  /* Una pieza de biblioteca desde la paleta del 2D: tiene que nacer en
     el esquemático y bajar a la placa como módulo. */
  const hayLib = await page.$('#palette [data-lib]');
  if (hayLib) {
    await mide('2D: añadir una pieza de biblioteca', async () => {
      await page.click('#palette [data-lib]');
    }, 500);
  }

  await mide('2D: añadir un integrado', async () => {
    await page.selectOption('#chipSel', '7400');
    await page.click('#btnAddChip');
  });

  /* Cablear dos patas que no estén ya unidas. Se prueban parejas hasta
     dar con una que además llegue al esquemático: las patas que caen en
     una red intermedia (una compuerta de 3 entradas que la placa parte
     en dos) no tienen equivalente en el plano, y eso es correcto. */
  const pataDe = (chip, pin) => `#svgBoard2d circle.d2-pin[data-chip="${chip}"][data-pin="${pin}"]`;
  const parejas = [[3, 4], [3, 5], [6, 9], [8, 12], [11, 1], [6, 4], [3, 12], [8, 4], [11, 5]];
  let cableado = false;
  for (const [pa, pb] of parejas) {
    if (cableado) break;
    if (!(await page.$(pataDe('U1', pa))) || !(await page.$(pataDe('U1', pb)))) continue;
    const antes = await huella(page);
    await page.click(pataDe('U1', pa));
    await page.waitForTimeout(120);
    await page.click(pataDe('U1', pb));
    await page.waitForTimeout(450);
    const despues = await huella(page);
    if (despues.cables2d === antes.cables2d) continue;          /* no entró */
    cableado = despues.cablesSch !== antes.cablesSch;            /* ¿llegó al plano? */
    filas.push({
      nombre: `2D: cablear la pata ${pa} con la ${pb} de U1`,
      dif: Object.keys(antes).filter(k => antes[k] !== despues[k]),
      antes, despues
    });
  }

  /* ---------- 4 · 3D ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(2600);
  await mide('3D: añadir un integrado', async () => {
    await page.selectOption('#chipSel3', '7402');
    await page.click('#btnAddChip3');
  }, 900);

  /* ---------- informe ---------- */
  console.log('');
  for (const f of filas) {
    console.log(f.nombre);
    console.log('   cambian: ' + (f.dif.length ? f.dif.join(', ') : '(nada)'));
    for (const k of Object.keys(f.antes)) {
      if (f.antes[k] !== f.despues[k]) {
        console.log(`     ${k}: ${f.antes[k]}  →  ${f.despues[k]}`);
      }
    }
  }
  if (errs.length) console.log('\nERRORES:\n  ' + errs.join('\n  '));
  else console.log('\nsin errores de consola');

  await browser.close();
  process.exit(errs.length ? 1 : 0);
})();
