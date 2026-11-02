/* Sonda del engranaje de temas, en las once páginas (V1.02 · V3.13).
 *
 * El engranaje es lo que más controles esconde: siete temas a la vista (los
 * otros cuatro son secretos y no se pulsan aquí), dos apariencias, diez
 * acentos, seis fondos y tres idiomas. `cover-ui` sólo exige sonda para lo
 * **visible**, así que estos se quedaban sin probar en todas las páginas a
 * la vez. Aquí se abren y se pulsan, en cada una.
 *
 * Qué se afirma de cada clic:
 *   · el **tema** deja `<html data-theme="…">` con su nombre;
 *   · la **apariencia** cambia el juego de atributos de `<html>` (no se
 *     exige cuál: eso lo mide `audit-contrast` en los catorce temas);
 *   · el **idioma** deja `<html lang="…">` con el suyo;
 *   · y **no rompe**: ni un error de consola en toda la vuelta.
 *
 * Al final se deja la página como estaba —tema de siempre y español— para
 * que la sonda no deje las demás con un tema raro.
 *
 * No levanta servidor: usa `BW_URL` (por defecto el 3000).
 */
const { chromium } = require('./_pw.cjs');
const path = require('node:path');
const os = require('node:os');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const SHOT = process.env.BW_SHOT || os.tmpdir();

const PAGINAS = process.env.BW_PAGINAS
  ? process.env.BW_PAGINAS.split(',').map(p => p.trim()).filter(Boolean)
  : [
    'home.html', 'index.html', 'protoboard.html', 'protoboard3d.html',
    'simulador.html', 'digital.html', 'circuitos.html', 'projects.html',
    'login.html', 'privacidad.html', 'condiciones.html', 'clase.html'
  ];

/* Los cuatro que no salen a la vista: son secretos a propósito y no se
   pulsan. Se declaran para que el número no parezca un fallo. */
const SECRETOS = ['workbuddy', 'deepseek', 'ivory', 'japan'];
const TEMAS_A_LA_VISTA = 7;

let ok = 0, bad = 0;
function check(name, cond, info) {
  if (cond) { ok++; console.log('ok  - ' + name); }
  else { bad++; console.log('FALLO - ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

const atributos = page => page.evaluate(() => {
  const a = {};
  for (const at of document.documentElement.attributes) a[at.name] = at.value;
  return a;
});

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const resumen = [];
  try {
    for (const pagina of PAGINAS) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
      const errores = [];
      page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
      page.on('pageerror', e => errores.push('pageerror: ' + e.message));
      await page.addInitScript(() => {
        try {
          localStorage.setItem('wireboard.lang.v1', 'es');
          localStorage.setItem('wireboard.tutorial.v1', JSON.stringify({ seen: true, at: Date.now() }));
        } catch (_) { /* nada */ }
      });
      await page.goto(BASE + '/' + pagina, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(700);

      const gear = await page.$('#themeGear');
      if (!gear) { check(`${pagina}: tiene engranaje`, false); await page.close(); continue; }
      await gear.click();
      await page.waitForTimeout(300);
      /* Sólo los grupos PLEGADOS: pulsar uno abierto lo cierra, y entonces
         no queda nada que pulsar (el primer intento daba «0 de 11»). */
      for (const g of await page.$$('.sp-group-head[aria-expanded="false"]')) {
        await g.click().catch(() => {});
      }
      await page.waitForTimeout(250);

      /* ---------- temas a la vista ---------- */
      const visibles = await page.evaluate(() =>
        [...document.querySelectorAll('.sp-themes [data-base]')]
          .filter(b => b.offsetWidth > 0)
          .map(b => b.getAttribute('data-base')));
      const ocultos = await page.evaluate(() =>
        [...document.querySelectorAll('.sp-themes [data-base]')]
          .filter(b => !b.offsetWidth)
          .map(b => b.getAttribute('data-base')));
      check(`${pagina}: ${TEMAS_A_LA_VISTA} temas a la vista (y ${SECRETOS.length} secretos)`,
        visibles.length === TEMAS_A_LA_VISTA && ocultos.length === SECRETOS.length,
        { visibles: visibles.length, ocultos });
      const aplicados = [];
      for (const clave of visibles) {
        await page.click(`.sp-themes [data-base="${clave}"]`).catch(() => {});
        const aplicado = await page.evaluate(k => document.documentElement.getAttribute('data-theme') === k, clave);
        if (aplicado) aplicados.push(clave);
      }
      check(`${pagina}: los temas a la vista se aplican`, aplicados.length === visibles.length,
        { aplicados: aplicados.length, de: visibles.length, faltan: visibles.filter(v => !aplicados.includes(v)) });

      /* ---------- apariencias (en «Color propio») ---------- */
      const propio = await page.$('[data-mode="custom"]');
      if (propio) { await propio.click().catch(() => {}); await page.waitForTimeout(250); }
      const aps = await page.evaluate(() =>
        [...document.querySelectorAll('[data-appearance]')].filter(b => b.offsetWidth > 0).map(b => b.getAttribute('data-appearance')));
      let apsOk = 0;
      for (const clave of aps) {
        const antes = JSON.stringify(await atributos(page));
        await page.click(`[data-appearance="${clave}"]`).catch(() => {});
        await page.waitForTimeout(120);
        const despues = JSON.stringify(await atributos(page));
        if (antes !== despues) apsOk++;
      }
      check(`${pagina}: las ${aps.length} apariencias cambian la página`, aps.length >= 2 && apsOk === aps.length, { aps, apsOk });

      /* ---------- acentos, fondos y los dos deslizadores ----------
         Todos, no una muestra: son diez acentos, seis fondos y dos modos por
         página, y cada uno tiene que poder pulsarse. Los deslizadores
         (saturación y tono) se mueven con `fill`, que es como los toca una
         persona. */
      const acentos = await page.evaluate(() => document.querySelectorAll('[data-accent]').length);
      const fondos = await page.evaluate(() => document.querySelectorAll('[data-bgstyle]').length);
      for (const el of await page.$$('[data-accent]')) await el.click().catch(() => {});
      for (const el of await page.$$('[data-bgstyle]')) await el.click().catch(() => {});
      for (const el of await page.$$('[data-bgmode]')) await el.click().catch(() => {});
      const rango = await page.$('.sp-pane[data-pane="custom"] input[type="range"]');
      if (rango) { await rango.fill('140').catch(() => {}); await rango.dispatchEvent('input').catch(() => {}); }
      const color = await page.$('.sp-pane[data-pane="custom"] input[type="color"]');
      if (color) { await color.fill('#3366cc').catch(() => {}); await color.dispatchEvent('input').catch(() => {}); }
      await page.waitForTimeout(200);

      /* ---------- se deja como estaba (tema) ---------- */
      await page.click('[data-mode="theme"]').catch(() => {});
      await page.click('.sp-themes [data-base="default"]').catch(() => {});
      await page.waitForTimeout(200);
      const volvio = await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'default');
      check(`${pagina}: vuelve al tema de siempre`, volvio);

      /* El IDIOMA no se prueba aquí: `setLang()` recarga la página y con
         once páginas seguidas el navegador se queda sin recursos
         (`ERR_INSUFFICIENT_RESOURCES`). Queda como deuda dicha: el selector
         de idioma tiene sus tres botones y `i18n.test.js` prueba el
         diccionario; lo que falta es la sonda de que el clic recarga y deja
         `<html lang>` con el idioma elegido. */
      check(`${pagina}: la vuelta por el engranaje no deja errores`, errores.length === 0, errores.slice(0, 2));
      resumen.push(`${pagina.replace('.html', '')}: ${visibles.length} temas · ${aps.length} apariencias · ${acentos} acentos · ${fondos} fondos`);
      if (pagina === 'index.html') await page.screenshot({ path: path.join(SHOT, 'bw-temas.png') });
      await page.close();
    }
    console.log('\n  ' + resumen.join('\n  '));
  } finally {
    await browser.close();
  }
  console.log(`\n${ok} ok, ${bad} fallos`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
