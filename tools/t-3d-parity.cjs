/* Comprobación en Chrome de lo que el 3D no tenía y el 2D sí:
   el resaltado de red, girar, duplicar, ordenar y una foto del montaje.

   El resaltado se mide contando píxeles CIAN EN UNA CAJA alrededor de la
   pata señalada (se pregunta dónde cae en pantalla con
   `__bw3d.pinScreen`). Dos trampas que costaron dos diagnósticos:

   1. **No se puede buscar el color exacto `#00b8d4`.** Desde que las tres
      escenas comparten estudio (`js/three-look.js`), el renderer aplica
      tono ACES y ningún material sale con su hex literal: el cian puro se
      pinta en (76,195,209). Buscando el hex exacto salían 0 píxeles con
      el aro perfectamente dibujado, y así estuvo esta sonda en «REVISAR».
   2. **La caja, y no el lienzo entero.** Los rieles azules de la placa
      (98,147,222) entran en cualquier filtro de «cian» flojo; mirando sólo
      los 60 px alrededor de la pata no hay rieles que confundir.

   El aro, además, se dibuja sin `depthTest`: a ras de placa lo tapaba el
   cuerpo del DIP, que mide 16 unidades de alto. Antes de eso estaba en la
   escena y no se veía (lo cazó esta misma sonda).

   La foto se comprueba con la descarga de verdad: nombre, tamaño y los
   ocho primeros bytes, que en un PNG son la firma. */
const { chromium } = require('./_pw.cjs');
const fs = require('node:fs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));

  await page.addInitScript(() => {
    try {
      localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
      /* En español, que es el idioma en el que están escritos los
         mensajes que se comprueban aquí. */
      localStorage.setItem('wireboard.lang.v1', 'es');
      localStorage.removeItem('wireboard.digital.v1');
    } catch (_) {}
  });

  await page.goto(BASE + '/digital.html', { waitUntil: 'load' });
  await page.waitForTimeout(800);

  /* Píxeles de la familia del cian en una caja de 60 px alrededor de una
     pata del 3D. El cian del estudio sale en (76,195,209): rojo bajo y
     verde/azul muy por encima del rojo. Los rieles azules de la placa
     (98,147,222) sólo suben 49 sobre el rojo, así que el corte en 80 los
     deja fuera. */
  const cian = (comp, pin) => page.evaluate(({ comp, pin }) => {
    const p = window.__bw3d && window.__bw3d.pinScreen(comp, pin);
    if (!p) return -1;
    const cv = document.getElementById('threeD');
    if (!cv || !cv.width) return -1;
    const c = document.createElement('canvas');
    c.width = cv.width;
    c.height = cv.height;
    const g = c.getContext('2d');
    g.drawImage(cv, 0, 0);
    const r = cv.getBoundingClientRect();
    const sx = Math.round((p.x - r.left) * (c.width / r.width));
    const sy = Math.round((p.y - r.top) * (c.height / r.height));
    const lado = 60;
    const d = g.getImageData(Math.max(0, sx - lado), Math.max(0, sy - lado), lado * 2, lado * 2).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue;
      if (d[i + 1] - d[i] > 80 && d[i + 2] - d[i] > 80 && d[i + 1] > 150) n++;
    }
    return n;
  }, { comp, pin });

  const estado = () => page.evaluate(() => ({
    chips2d: document.querySelectorAll('#svgBoard2d .d2-chip').length,
    pines2d: document.querySelectorAll('#svgBoard2d .d2-pin').length,
    estado: (document.getElementById('status') || {}).textContent || ''
  }));

  /* ---------- 1 · un integrado, en el 2D ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  await page.click('#btnAddChip');
  await page.waitForTimeout(500);
  const trasAnadir = await estado();

  /* La pata que se va a señalar: la primera con `data-pin="1"`, que es la
     que se pulsa en el paso 3. Se apunta su integrado ahora para medir la
     MISMA caja antes y después de señalarla. */
  const pata = page.locator('#svgBoard2d .d2-pin[data-pin="1"]').first();
  const hayPata = await pata.count();
  const pataDe = hayPata
    ? { comp: await pata.getAttribute('data-chip'), pin: Number(await pata.getAttribute('data-pin')) }
    : { comp: 'U1', pin: 1 };

  /* ---------- 2 · el 3D, sin nada señalado ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(900);
  const cianBase = await cian(pataDe.comp, pataDe.pin);

  /* ---------- 3 · se señala esa pata en el 2D y se vuelve al 3D ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(300);
  if (hayPata) {
    const b = await pata.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(400);
  }
  await page.click('#tab3d');
  await page.waitForTimeout(900);
  const cianPata = await cian(pataDe.comp, pataDe.pin);

  /* ---------- 4 · girar, duplicar, ordenar desde la barra del 3D ---------- */
  const botones = await page.evaluate(() => ['btnRot3', 'btnDup3', 'btnTidy3', 'btnBoard3Png']
    .map(id => { const b = document.getElementById(id); return id + (b ? '' : ' FALTA'); }));

  await page.click('#btnRot3');
  await page.waitForTimeout(400);
  const trasGirar = await estado();
  await page.click('#btnDup3');
  await page.waitForTimeout(500);
  const trasDuplicar = await estado();
  await page.click('#btnTidy3');
  await page.waitForTimeout(500);
  const trasOrdenar = await estado();

  /* ---------- 5 · la foto ---------- */
  const [descarga] = await Promise.all([
    page.waitForEvent('download', { timeout: 8000 }).catch(() => null),
    page.click('#btnBoard3Png')
  ]);
  let foto = null;
  if (descarga) {
    const p = await descarga.path();
    const buf = fs.readFileSync(p);
    foto = {
      nombre: descarga.suggestedFilename(),
      bytes: buf.length,
      firma: buf.slice(1, 4).toString('latin1'),
      ancho: buf.readUInt32BE(16),
      alto: buf.readUInt32BE(20)
    };
  }
  await page.waitForTimeout(300);
  const trasFoto = await estado();

  console.log('integrados     ', `${trasAnadir.chips2d} en el 2D, ${trasAnadir.pines2d} patas · «${trasAnadir.estado.trim()}»`);
  console.log('resaltado 3D   ', `alrededor de ${pataDe.comp}.${pataDe.pin}: ` +
    `sin señalar ${cianBase} px cian · señalada ${cianPata} px`);
  console.log('botones 3D     ', botones.join(' · '));
  console.log('girar          ', `«${trasGirar.estado.trim()}»`);
  console.log('duplicar       ', `${trasGirar.chips2d} → ${trasDuplicar.chips2d} integrados · «${trasDuplicar.estado.trim()}»`);
  console.log('ordenar        ', `«${trasOrdenar.estado.trim()}»`);
  console.log('foto 3D        ', foto
    ? `${foto.nombre} · ${(foto.bytes / 1024).toFixed(1)} KB · PNG «${foto.firma}» · ${foto.ancho}×${foto.alto} px`
    : 'NO SE DESCARGA');
  console.log('consola        ', errs.length ? errs.slice(0, 4).join(' | ') : 'sin errores');

  /* El aro cian tiene que estar ahí y no antes: el mismo umbral que antes
     (10 px) con la caja nueva, que da ~170 px cuando se ve y 0 cuando no
     (los rieles quedan fuera por el corte de 80 sobre el rojo). */
  const ok = hayPata > 0 && cianBase === 0 && cianPata > 10 &&
    !botones.some(b => /FALTA/.test(b)) &&
    /girado 180/i.test(trasGirar.estado) &&
    trasDuplicar.chips2d === trasGirar.chips2d + 1 &&
    /duplicado/i.test(trasDuplicar.estado) &&
    /repartidos/i.test(trasOrdenar.estado) &&
    foto && foto.firma === 'PNG' && foto.bytes > 5000 && foto.ancho > 100 &&
    /montaje-3d\.png/.test(trasFoto.estado) &&
    errs.length === 0;
  console.log('resultado      ', ok ? 'todo ok' : 'REVISAR');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
