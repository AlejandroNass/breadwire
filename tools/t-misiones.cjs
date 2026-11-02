'use strict';

/* Sonda de los primeros pasos (plan 09 · IF-03).
   -----------------------------------------------------------------
   Al entrar al esquema se abría el tutorial modal de siete pantallas,
   antes de ver el lienzo. Ahora hay un globo pequeño con tres misiones que
   se marcan **solas**, por hechos del modelo. Lo que comprueba esta sonda:

     · entrar con el lienzo vacío **no abre ningún modal**, y sí enseña el
       globo;
     · los tres pasos empiezan sin marcar, y el que toca va resaltado;
     · colocar una pila marca el primero, un LED el segundo, y unirlos el
       tercero — cada uno por el modelo, no por el clic;
     · al montarlo entero **el globo se va solo** y queda apuntado;
     · recargar no lo vuelve a enseñar;
     · con un circuito ya hecho no aparece;
     · y el aspa lo cierra y también lo apunta.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-misiones.cjs
   ================================================================ */
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

/* Estado del globo: existe, y qué pasos están hechos / cuál toca. */
const globo = page => page.evaluate(() => {
  const el = document.getElementById('bwMissions');
  if (!el) return null;
  const pasos = [...el.querySelectorAll('li')].map(l => ({
    id: l.getAttribute('data-paso'),
    ok: l.classList.contains('ok'),
    ahora: l.classList.contains('now')
  }));
  return { pasos, marcados: pasos.filter(p => p.ok).length };
});

/* Pone un componente: tecla del atajo y clic en el lienzo. */
async function poner(page, tecla, x, y) {
  const box = await page.locator('#svg').boundingBox();
  await page.keyboard.press(tecla);
  await page.waitForTimeout(250);
  await page.mouse.click(box.x + x, box.y + y);
  await page.waitForTimeout(500);
}

/* Los pines del lienzo, en orden de documento: primero los de la pila
   (+, −) y después los del LED (A, K). */
const pines = page => page.evaluate(() => [...document.querySelectorAll('#svg circle.pin')].map(c => {
  const r = c.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}));

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  /* ---------- 1 · entrar limpio ---------- */
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

  await page.goto(BASE + '/index.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.removeItem('wireboard.missions.v1');
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const modal = await page.evaluate(() =>
    document.querySelectorAll('.bw-tour, .bw-tour-card, .bw-help-overlay, [role="dialog"]:not([hidden])').length);
  check('entrar con el lienzo vacío no abre ningún modal', modal === 0, modal + ' capas');

  const g0 = await globo(page);
  check('y sí enseña el globo de primeros pasos', !!g0, g0 ? g0.pasos.length + ' pasos' : 'no está');
  check('con los tres pasos sin marcar', g0 && g0.marcados === 0, g0 ? String(g0.marcados) : '');
  check('y el primero resaltado', g0 && g0.pasos[0] && g0.pasos[0].ahora, JSON.stringify(g0 && g0.pasos));

  /* ---------- 1 bis · recargar no es haberlo terminado ---------- */
  /* Éste lo encontró la sonda y era un fallo de verdad: el globo se marcaba
     como visto al salir de la página, así que recargar a los dos segundos lo
     apagaba para siempre. */
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1300);
  const trasRecarga = await globo(page);
  check('recargar sin montarlo no lo da por visto', !!trasRecarga,
    trasRecarga ? 'sigue ahí' : 'desapareció');

  /* ---------- 2 · cada paso se marca por el modelo ---------- */
  await poner(page, 'b', 300, 240);
  const g1 = await globo(page);
  check('colocar la pila marca el primer paso', g1 && g1.pasos[0].ok, JSON.stringify(g1 && g1.pasos[0]));

  await poner(page, 'l', 620, 240);
  const g2 = await globo(page);
  check('colocar el LED marca el segundo', g2 && g2.pasos[1].ok, JSON.stringify(g2 && g2.pasos[1]));
  check('y el tercero pasa a ser el que toca', g2 && g2.pasos[2].ahora);

  /* El cable: de la primera pata de la pila a la primera del LED. */
  const pos = await pines(page);
  check('hay cuatro patas en el lienzo', pos.length === 4, pos.length + ' patas');
  await page.keyboard.press('w');
  await page.waitForTimeout(250);
  await page.mouse.click(pos[0].x, pos[0].y);
  await page.waitForTimeout(300);
  await page.mouse.click(pos[2].x, pos[2].y);
  /* Se mira en cuanto el modelo lo sabe: el globo se va solo 0,9 s después
     de completarse, así que esperar más aquí es una carrera perdida. Por eso
     no se duerme un rato fijo y se mira una vez —con la máquina cargada el
     paso se marcaba a los 400 ms y la sonda leía a los 350—: se pregunta
     cada 50 ms, con el mismo tope de 0,9 s que da el producto. */
  let g3 = null;
  for (let i = 0; i < 16; i++) {
    await page.waitForTimeout(50);
    g3 = await globo(page);
    if (g3 && g3.pasos[2] && g3.pasos[2].ok) break;
  }
  check('unirlos marca el tercero', g3 && g3.pasos[2].ok, JSON.stringify(g3 && g3.pasos[2]));

  /* ---------- 3 · se va solo, y no vuelve ---------- */
  await page.waitForTimeout(1600);
  check('al montarlo entero el globo se va solo', (await globo(page)) === null);
  const visto = await page.evaluate(() => localStorage.getItem('wireboard.missions.v1'));
  check('y queda apuntado', visto === '1', String(visto));

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  check('recargar no lo vuelve a enseñar', (await globo(page)) === null);

  /* ---------- 4 · con un circuito ya hecho, tampoco ---------- */
  await page.evaluate(() => localStorage.removeItem('wireboard.missions.v1'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await poner(page, 'b', 300, 240);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const conCircuito = await page.evaluate(() => ({
    globo: !!document.getElementById('bwMissions'),
    pines: document.querySelectorAll('#svg circle.pin').length
  }));
  check('con un circuito ya hecho no aparece',
    conCircuito.pines > 0 && !conCircuito.globo, JSON.stringify(conCircuito));

  /* ---------- 5 · el aspa lo cierra y lo apunta ---------- */
  await page.evaluate(() => localStorage.removeItem('wireboard.missions.v1'));
  await page.evaluate(() => localStorage.removeItem('wireboard.v1'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const hay = await globo(page);
  if (hay) {
    await page.click('#bwMissions .bw-mis-x');
    await page.waitForTimeout(400);
    check('el aspa cierra el globo', (await globo(page)) === null);
    check('y también queda apuntado',
      (await page.evaluate(() => localStorage.getItem('wireboard.missions.v1'))) === '1');
  } else {
    check('el aspa cierra el globo', false, 'no se pudo abrir (había circuito guardado)');
    check('y también queda apuntado', false, '');
  }

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-misiones.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
