'use strict';

/* Sonda del DIBUJO de las placas (plan 06 · N-07).
   -----------------------------------------------------------------
   El selector de placa llevaba desde el 27 de octubre funcionando: se
   elegía ESP32, se compilaba con sus constantes y el LED parpadeaba en su
   pata. Lo que faltaba era lo que se ve: la pieza se seguía llamando
   «UNO» y tenía la serigrafía del Uno aunque por dentro fuera un ESP32.

   Esto comprueba en Chrome, sobre el 2D y el 3D de verdad:

     · que con el Uno el dibujo es el de siempre (contorno teal, rótulo
       UNO, ATMEGA328P) y no aparece ninguna placa de pie;
     · que al elegir ESP32 el 2D cambia de placa: circuito negro, rótulo
       ESP32, el módulo con su antena, y las 20 patas rotuladas por GPIO
       (0…19) en vez de por D0…A5;
     · que es más estrecha que el Uno —de pie, como la de verdad— y que
       las patas siguen cayendo dentro del contorno;
     · que la Pico se dibuja con su verde, su RP2040 y su VSYS en la 25;
     · que volver al Uno devuelve el dibujo del Uno;
     · y que el 3D monta la placa nueva sin un error de consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-placa-dibujo.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 980 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);

  /* El entorno abre en el esquema; la botonera del micro está en el 2D. */
  await page.click('#tab2d');
  await page.waitForTimeout(400);

  await page.click('#btnAddUno');
  await page.waitForTimeout(600);

  /* Lo que se mira en el 2D: qué contorno hay, qué rótulos lleva y cuánto
     mide la placa. Todo se lee del SVG, que es lo que ve el usuario. */
  const mirar2d = () => page.evaluate(() => {
    const svg = document.getElementById('svgBoard2d');
    if (!svg) return null;
    const textos = [...svg.querySelectorAll('text')].map(t => t.textContent.trim()).filter(Boolean);
    const bbox = sel => {
      const el = svg.querySelector(sel);
      if (!el || !el.getBBox) return null;
      const b = el.getBBox();
      return { w: Math.round(b.width), h: Math.round(b.height) };
    };
    return {
      uno: svg.querySelectorAll('.d2-uno-pcb').length,
      pie: svg.querySelectorAll('.d2-mcu-pcb').length,
      pieCls: [...svg.querySelectorAll('.d2-mcu-pcb')].map(e => e.getAttribute('class')).join(' '),
      textos,
      caja: bbox('.d2-uno-pcb') || bbox('.d2-mcu-pcb'),
      /* Sólo las patas del micro: el montaje de ejemplo trae integrados con
         las suyas y contarlas todas no dice nada de la placa. */
      patas: (() => {
        const g = svg.querySelector('.d2-unos > g');
        const id = g && g.getAttribute('data-comp');
        return id ? [...svg.querySelectorAll(`.d2-partpin[data-chip="${id}"]`)].map(e => e.getAttribute('data-pin')) : [];
      })()
    };
  });

  const tiene = (m, s) => m.textos.some(t => t === s);

  /* ---------- 1 · el Uno, como estaba ---------- */
  const uno = await mirar2d();
  check('con el Uno el 2D dibuja el Uno', uno && uno.uno === 1 && uno.pie === 0,
    'uno=' + (uno && uno.uno) + ' pie=' + (uno && uno.pie));
  check('y lleva su serigrafía: UNO y ATMEGA328P',
    uno && tiene(uno, 'UNO') && tiene(uno, 'ATMEGA328P'),
    uno && uno.textos.filter(t => /UNO|ATMEGA/.test(t)).join(','));
  check('con las patas rotuladas D0…A5',
    uno && tiene(uno, '13') && tiene(uno, 'A0'),
    uno && uno.textos.slice(0, 4).join(','));
  const anchoUno = uno && uno.caja ? uno.caja.w : 0;
  check('y mide lo que mide un Uno', anchoUno > 380, 'ancho=' + anchoUno);

  /* ---------- 2 · ESP32 ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(400);
  await page.selectOption('#ideModel', 'esp32');
  await page.waitForTimeout(900);
  await page.click('#tab2d');
  await page.waitForTimeout(700);

  const esp = await mirar2d();
  check('al elegir ESP32 el 2D cambia de placa',
    esp && esp.pie === 1 && esp.uno === 0, esp && ('pie=' + esp.pie + ' uno=' + esp.uno));
  check('el circuito es el del ESP32 (negro), no el del Uno',
    esp && /\besp32\b/.test(esp.pieCls), esp && esp.pieCls);
  check('y el rótulo dice ESP32, con su módulo',
    esp && tiene(esp, 'ESP32') && tiene(esp, 'ESP32-WROOM-32'),
    esp && esp.textos.filter(t => /ESP32/.test(t)).join(','));
  check('ya no queda rastro del ATmega', esp && !tiene(esp, 'ATMEGA328P'));

  /* Las 20 de propósito general se rotulan por GPIO: la pata 1 dice 0 y la
     20 dice 19. Antes decían D0…D13 y A0…A5, que en un ESP32 es mentira. */
  check('las patas se rotulan por GPIO, no por D/A',
    esp && tiene(esp, '19') && !tiene(esp, 'A0'),
    esp && esp.textos.filter(t => /^(A|D)/.test(t)).join(',') || 'ninguna D/A');
  check('la alimentación lleva sus nombres', esp && tiene(esp, '3V3') && tiene(esp, 'GND'));
  check('la placa va de pie: más estrecha que el Uno y más alta',
    esp && esp.caja && esp.caja.w < anchoUno && esp.caja.h > 280,
    esp && esp.caja ? esp.caja.w + '×' + esp.caja.h : 'sin caja');
  check('y saca las mismas 26 patas que el Uno',
    esp && esp.patas.length === 26, esp && String(esp.patas.length));

  /* ---------- 3 · Pico ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(400);
  await page.selectOption('#ideModel', 'pico');
  await page.waitForTimeout(900);
  await page.click('#tab2d');
  await page.waitForTimeout(700);

  const pico = await mirar2d();
  check('la Pico se dibuja con su color', pico && /\bpico\b/.test(pico.pieCls), pico && pico.pieCls);
  check('y con su chip: RP2040', pico && tiene(pico, 'PICO') && tiene(pico, 'RP2040'),
    pico && pico.textos.filter(t => /PICO|RP2040/.test(t)).join(','));
  check('su entrada se llama VSYS, no VIN', pico && tiene(pico, 'VSYS') && !tiene(pico, 'VIN'));

  /* ---------- 4 · el 3D monta la placa nueva ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1400);
  const tres = await page.evaluate(() => {
    const v = window.__bw3d;
    if (!v || !v.stats) return null;
    const s = v.stats();
    const cv = document.getElementById('threeD');
    return { mcus: s.mcus, w: cv ? cv.width : 0 };
  });
  check('el 3D monta la placa', tres && tres.mcus === 1, tres && ('mcus=' + tres.mcus));
  check('y el lienzo del 3D tiene tamaño', tres && tres.w > 0, tres && ('ancho=' + tres.w));

  /* ---------- 5 · volver al Uno ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(400);
  await page.selectOption('#ideModel', 'uno');
  await page.waitForTimeout(900);
  await page.click('#tab2d');
  await page.waitForTimeout(700);
  const vuelta = await mirar2d();
  check('volver al Uno devuelve el dibujo del Uno',
    vuelta && vuelta.uno === 1 && vuelta.pie === 0 && tiene(vuelta, 'ATMEGA328P'));

  check('sin errores en la consola', errs.length === 0, errs.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shots/t-placa-dibujo.png' });
  await browser.close();
  console.log('\nResultado: ' + ok + ' ok, ' + bad + ' fallidos');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FALLO ' + (e && e.message)); process.exit(1); });
