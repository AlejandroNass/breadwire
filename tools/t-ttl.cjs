/* Sonda de los doce integrados que cerraron la biblioteca TTL de Logisim.

   Los unitarios (`tests/logisim-ttl.test.js`) comprueban la función y las
   patas; esto comprueba lo que sólo se ve en Chrome: que los doce salen en
   el selector, que al colocarlos en el plano se dibuja su símbolo con su
   nombre y sus patas, y que al montarlos en la placa no revienta nada.

   Uso:  node tools/t-ttl.cjs
         BW_URL=http://127.0.0.1:3110/digital.html node tools/t-ttl.cjs
*/
const { chromium } = require('./_pw.cjs');

const URL = process.env.BW_URL || 'http://localhost:3000/digital.html';

const NUEVOS = [
  ['7443', '74LS43'], ['7444', '74LS44'], ['7458', '74LS58'], ['7464', '74LS64'],
  ['7476', '74LS76'], ['7487', '74LS87'], ['74173', '74LS173'], ['74182', '74LS182'],
  ['74299', '74LS299'], ['74381', '74LS381'], ['744060', '74LS4060'], ['74670', '74LS670']
];

let ok = 0;
let fail = 0;
function check(name, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { fail++; console.log('FALLO - ' + name + (extra ? '\n        ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.click('#tabSch');

  /* 1 · están en el selector del plano */
  const opciones = await page.evaluate(() => {
    const sel = document.querySelector('#chipSelSch');
    return sel ? [...sel.options].map(o => o.value) : [];
  });
  for (const [id] of NUEVOS) {
    check('el selector del plano ofrece el ' + id, opciones.includes(id), 'no está en ' + opciones.length + ' opciones');
  }

  /* 2 · cada uno se coloca y dibuja su símbolo */
  const antes = await page.evaluate(() => document.querySelectorAll('#svgSch .dg-chip').length);
  for (const [id] of NUEVOS) {
    await page.selectOption('#chipSelSch', id);
    await page.click('#btnAddChipSch');
    await page.waitForTimeout(120);
  }
  const dibujados = await page.evaluate(() => {
    const chips = [...document.querySelectorAll('#svgSch .dg-chip')];
    return {
      total: chips.length,
      nombres: chips.map(g => ((g.querySelector('.dg-chipname') || {}).textContent || '').trim()),
      stubs: document.querySelectorAll('#svgSch .dg-chip .dg-chipstub').length,
      partes: document.querySelectorAll('#svgSch .dg-chip .dg-chipart').length,
      patas: document.querySelectorAll('#svgSch .dg-chip .dg-pin').length,
      aviso: ((document.querySelector('#status') || {}).textContent || '').trim()
    };
  });
  check('se han colocado los doce', dibujados.total === antes + NUEVOS.length,
    'esperaba ' + (antes + NUEVOS.length) + ' y hay ' + dibujados.total);
  for (const [id, nombre] of NUEVOS) {
    check('el ' + id + ' se dibuja con su nombre', dibujados.nombres.includes(nombre),
      'nombres: ' + dibujados.nombres.join(' | '));
  }
  check('todos traen su dibujo de dentro', dibujados.partes >= NUEVOS.length,
    'partes: ' + dibujados.partes);
  check('todos traen sus patas numeradas', dibujados.stubs >= NUEVOS.length * 8,
    'stubs: ' + dibujados.stubs);
  check('el aviso no se queja de ninguno', !/no se pudo|error|desconocid/i.test(dibujados.aviso),
    dibujados.aviso);

  /* 3 · montarlos en la placa no rompe nada */
  await page.click('#tab2d');
  const placasAntes = await page.evaluate(() => document.querySelectorAll('#svgBoard2d g.d2-chip').length);
  for (const [id] of NUEVOS) {
    await page.selectOption('#chipSel', id);
    await page.click('#btnAddChip');
    await page.waitForTimeout(120);
  }
  const placas = await page.evaluate(() => ({
    total: document.querySelectorAll('#svgBoard2d g.d2-chip').length,
    aviso: ((document.querySelector('#status') || {}).textContent || '').trim()
  }));
  check('los doce se montan en el 2D', placas.total === placasAntes + NUEVOS.length,
    'esperaba ' + (placasAntes + NUEVOS.length) + ' y hay ' + placas.total);

  /* La captura se toma con los doce ya repartidos por la placa. */
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/ttl-logisim.png' });

  /* 4 · y la tabla sigue cuadrando con el plano */
  await page.click('#tabTable');
  const tabla = await page.evaluate(() => {
    const filas = document.querySelectorAll('#dtBody tr').length;
    const pie = ((document.querySelector('#dtFoot') || {}).textContent || '').trim();
    return { filas, pie };
  });
  check('la tabla se rehace sin quejarse', tabla.filas > 0 && !/no coincide/i.test(tabla.pie),
    tabla.filas + ' filas · ' + tabla.pie);

  check('sin errores de consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  await browser.close();
  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
