/* Sonda del paquete de clase (plan 06 · N-12 · V6.11).
   -----------------------------------------------------------------
   La ida y vuelta entera, en Chrome y por donde viajan los archivos:

     · el profesor elige tres retos y descarga el paquete;
     · el archivo descargado se lee y es un paquete con esos tres retos;
     · el alumno lo abre, ve las tres tareas con su enlace al reto y
       entrega su resultado;
     · el profesor suelta dos resultados y sale la hoja, con sus
       aciertos y sus totales, y se descarga en CSV.

   Nada de esto pasa por un servidor: son archivos.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-clase.cjs
*/
const fs = require('fs');
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.setItem('wireboard.tutorial.v1', '1');
    } catch (_) { /* nada */ }
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => { if (!esRuidoDeNavegacion(e.message)) errs.push('pageerror: ' + e.message); });
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (!esRuidoDeNavegacion(m.text())) errs.push('console: ' + m.text());
  });

  await page.goto(BASE + '/clase.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  /* ---------- 1 · crear el paquete ---------- */
  const chips = await page.$$eval('#clPick .cl-chip', els => els.map(e => e.dataset.id));
  check('la pantalla del profesor ofrece los retos', chips.length >= 20, chips.length + ' retos');

  await page.fill('#clTitle', 'Electrónica 4ºA');
  await page.fill('#clTeacher', 'Marta');
  await page.fill('#clNotes', 'Dos semanas. Se entrega el viernes.');
  const tres = chips.slice(0, 3);
  /* Todas las fichas se marcan y se desmarcan: se pulsa cada una dos veces
     —queda como estaba— y se mira que lo diga su `aria-pressed`. Así la
     sonda cubre las veinte y no sólo las tres que se llevan al paquete. */
  let mordidas = 0;
  for (const id of chips) {
    const sel = `#clPick .cl-chip[data-id="${id}"]`;
    await page.click(sel);
    if (await page.getAttribute(sel, 'aria-pressed') === 'true') mordidas++;
    await page.click(sel);
    if (await page.getAttribute(sel, 'aria-pressed') === 'false') mordidas++;
  }
  check('las veinte fichas se marcan y se desmarcan', mordidas === chips.length * 2, mordidas + '/' + chips.length * 2);
  for (const id of tres) await page.click(`#clPick .cl-chip[data-id="${id}"]`);
  await page.waitForTimeout(200);
  check('el contador dice cuántos van elegidos',
    /3 de \d+ retos elegidos/.test(await page.textContent('#clCount')),
    await page.textContent('#clCount'));

  const [bajaPack] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.click('#clBuild')
  ]);
  const rutaPack = await bajaPack.path();
  const nombrePack = bajaPack.suggestedFilename();
  const textoPack = fs.readFileSync(rutaPack, 'utf8');
  let pack = null;
  try { pack = JSON.parse(textoPack); } catch (_) { /* se dice abajo */ }
  check('el paquete se descarga con su extensión', /\.breadwire-class\.json$/.test(nombrePack), nombrePack);
  check('y es un paquete con los tres retos elegidos',
    !!pack && pack.type === 'classpack' && pack.title === 'Electrónica 4ºA'
    && pack.challenges.length === 3 && pack.challenges.every(id => tres.includes(id)),
    pack ? pack.challenges.join(', ') : 'no es JSON');
  check('con el profesor y las instrucciones dentro',
    !!pack && pack.teacher === 'Marta' && /Dos semanas/.test(pack.notes));

  /* ---------- 2 · abrirlo como alumno ---------- */
  await page.setInputFiles('#clFile', {
    name: nombrePack, mimeType: 'application/json', buffer: Buffer.from(textoPack, 'utf8')
  });
  await page.waitForTimeout(600);
  const alumno = await page.evaluate(() => {
    const caja = document.getElementById('clPack');
    const tareas = [...document.querySelectorAll('#clTasks .cl-task')];
    return {
      visible: !caja.hidden,
      titulo: (caja.querySelector('h3') || {}).textContent || '',
      tareas: tareas.length,
      enlaces: tareas.map(t => (t.querySelector('a') || {}).getAttribute ? t.querySelector('a').getAttribute('href') : ''),
      entrega: !document.getElementById('clResult').hidden,
      hoja: !document.getElementById('clSheet').hidden
    };
  });
  check('el alumno ve el título de su clase', alumno.visible && alumno.titulo === 'Electrónica 4ºA', alumno.titulo);
  check('y una tarea por reto', alumno.tareas === 3, alumno.tareas);
  check('cada tarea lleva a su reto',
    alumno.enlaces.length === 3 && alumno.enlaces.every((h, i) => h === 'digital.html#reto=' + tres[i]),
    alumno.enlaces.join(' '));
  check('y puede entregar su resultado', alumno.entrega);

  /* Se da un reto por hecho —como lo apunta la barra del entorno digital— y
     se entrega. */
  await page.evaluate(id => {
    localStorage.setItem('wireboard.challenge.done.v1', JSON.stringify([id]));
  }, tres[0]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.setInputFiles('#clFile', {
    name: nombrePack, mimeType: 'application/json', buffer: Buffer.from(textoPack, 'utf8')
  });
  await page.waitForTimeout(500);
  const hechos = await page.$$eval('#clTasks .cl-ok', els => els.length);
  check('el reto ya resuelto se marca en la lista', hechos === 1, hechos + ' marca(s)');

  await page.fill('#clName', 'Hugo');
  const [bajaHugo] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.click('#clResult')
  ]);
  const textoHugo = fs.readFileSync(await bajaHugo.path(), 'utf8');
  let resHugo = null;
  try { resHugo = JSON.parse(textoHugo); } catch (_) { /* se dice abajo */ }
  check('el resultado del alumno se descarga con su nombre',
    /\.breadwire-result\.json$/.test(bajaHugo.suggestedFilename()), bajaHugo.suggestedFilename());
  check('y lleva el id del paquete y lo que ha resuelto',
    !!resHugo && resHugo.type === 'classresult' && resHugo.packId === (pack && pack.id)
    && resHugo.student === 'Hugo' && resHugo.results.length === 3
    && resHugo.results.filter(r => r.passed).length === 1,
    resHugo ? resHugo.results.map(r => r.id + ':' + r.passed).join(' ') : 'no es JSON');

  /* ---------- 3 · la hoja del profesor ---------- */
  const otro = JSON.parse(textoHugo);
  otro.student = 'Nora';
  otro.results = otro.results.map((r, i) => ({ ...r, passed: i < 2 }));
  await page.setInputFiles('#clResults', [
    { name: 'hugo.breadwire-result.json', mimeType: 'application/json', buffer: Buffer.from(textoHugo, 'utf8') },
    { name: 'nora.breadwire-result.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(otro), 'utf8') }
  ]);
  await page.waitForTimeout(700);
  const hoja = await page.evaluate(() => {
    const t = document.getElementById('clTable');
    if (!t) return null;
    const filas = [...t.querySelectorAll('tbody tr')].map(tr =>
      [...tr.children].map(td => td.textContent.trim()));
    const cab = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
    return { cab, filas, csv: !document.getElementById('clCsv').hidden };
  });
  check('la hoja sale con una columna por reto y una fila por alumno',
    !!hoja && hoja.cab.length === 5 && hoja.filas.length === 3,
    hoja ? hoja.cab.join(' | ') : 'sin tabla');
  check('con los aciertos de cada uno',
    !!hoja && hoja.filas[0][0] === 'Hugo' && hoja.filas[0][4] === '1/3'
    && hoja.filas[1][0] === 'Nora' && hoja.filas[1][4] === '2/3',
    hoja ? hoja.filas.slice(0, 2).map(f => f.join(' ')).join(' · ') : '');
  check('y los totales por reto abajo',
    !!hoja && hoja.filas[2][0] === 'Total' && hoja.filas[2][1] === '2/2',
    hoja ? hoja.filas[2].join(' ') : '');

  const [bajaCsv] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.click('#clCsv')
  ]);
  const textoCsv = fs.readFileSync(await bajaCsv.path(), 'utf8');
  const lineas = textoCsv.trim().split('\r\n');
  check('el CSV se descarga con una línea por alumno y los totales',
    /\.csv$/.test(bajaCsv.suggestedFilename()) && lineas.length === 4
    && lineas[0].startsWith('Alumno;') && lineas[3].startsWith('Total;'),
    lineas.length + ' líneas · ' + lineas[0].slice(0, 40));

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  /* La cabecera de esta página no lleva nada más que la marca: es el único
     camino de salida, así que se pulsa y se mira que vuelva a la portada. */
  await page.click('.cl-brand');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(500);
  check('la marca vuelve a la portada', /home\.html$/.test(page.url()), page.url());

  await ctx.close();
  await browser.close();
  console.log('');
  console.log(`Resultado: ${ok} ok, ${bad} fallidos`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
