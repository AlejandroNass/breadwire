/* Sonda del Arduino en el entorno digital.
   -----------------------------------------------------------------
   Lo que comprueba en Chrome de verdad, de punta a punta:

     · que el Uno se añade a la placa y se dibuja en el 2D con sus 26
       patas cableables, y en el 3D con su modelo;
     · que se cablea como cualquier pieza (D13 → un LED de la tira);
     · que la pestaña Arduino compila, sube y EJECUTA el sketch: el LED de
       la tira y el «L» de la placa parpadean con el Blink;
     · que un error de compilación se dice con su línea y se marca;
     · que el monitor serie recibe y envía;
     · que el sketch se guarda con el montaje y sobrevive a la recarga;
     · que «Descargar .ino» se lleva el sketch en C++ de Arduino (plan 06 ·
       N-09), con su cabecera y su placa, y no el proyecto entero;
     · que el 3D cambia los cables a «grapa» y usa LOD en los integrados;
     · y que nada de eso deja errores en la consola.

   Uso:  BW_URL=http://127.0.0.1:3000 node tools/t-arduino.cjs
*/
const { chromium } = require('./_pw.cjs');
const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0, bad = 0;
function check(name, cond, extra = '') {
  if (cond) { ok++; console.log('ok  - ' + name + (extra ? ' · ' + extra : '')); }
  else { bad++; console.log('FALLO - ' + name + (extra ? ' · ' + extra : '')); }
}

const savedLab = p => p.evaluate(() => JSON.parse(localStorage.getItem('wireboard.digital.lab.v1') || 'null'));

async function clickPin(page, comp, pin) {
  const pt = await page.evaluate(({ comp, pin }) => {
    const el = document.querySelector(`#svgBoard2d .d2-pin[data-chip="${comp}"][data-pin="${pin}"]`);
    if (!el) return null;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, { comp, pin });
  if (!pt) throw new Error(`no está la pata ${comp}:${pin}`);
  /* Se pulsa con el mismo evento que usa la vista, sobre el propio
     círculo: el 2D se encuadra solo y un clic por coordenadas puede caer
     en la pieza de al lado. */
  await page.evaluate(({ comp, pin }) => {
    const el = document.querySelector(`#svgBoard2d .d2-pin[data-chip="${comp}"][data-pin="${pin}"]`);
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, pointerId: 1 };
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new PointerEvent('pointerup', o));
    el.dispatchEvent(new MouseEvent('click', o));
  }, { comp, pin });
  await page.waitForTimeout(250);
}

async function typeCode(page, code) {
  await page.evaluate(code => {
    const ta = document.querySelector('#view-ide .ide-ta');
    ta.value = code;
    ta.dispatchEvent(new Event('input'));
  }, code);
  await page.waitForTimeout(500);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1500, height: 980 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto(BASE + '/digital.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('wireboard.lang.v1', 'es');
    localStorage.setItem('wireboard.tutorial.v1', '1');
  });
  await page.reload({ waitUntil: 'networkidle' });

  /* ---------- 1 · añadir el Uno y dibujarlo ---------- */
  await page.click('#tab2d');
  await page.waitForTimeout(400);
  await page.click('#btnAddUno');
  await page.waitForTimeout(600);
  const uno = await page.evaluate(() => {
    const g = document.querySelector('#svgBoard2d .d2-uno');
    return g ? { comp: g.getAttribute('data-comp'), pins: g.querySelectorAll('.d2-pin').length } : null;
  });
  check('el Uno se dibuja en el 2D', !!uno, uno ? uno.comp : '');
  check('con sus 26 patas cableables', uno && uno.pins === 26, uno ? uno.pins + ' patas' : '');
  let lab = await savedLab(page);
  const ard = lab && lab.comps.find(c => c.kind === 'mcu');
  check('el Uno queda en el montaje guardado, con su sketch', !!(ard && /LED_BUILTIN/.test(ard.code || '')));

  /* ---------- 2 · cablear D13 a un LED ---------- */
  await page.click('#btnAddLed');
  await page.waitForTimeout(400);
  lab = await savedLab(page);
  const led = lab.comps.filter(c => c.kind === 'led').pop();
  await clickPin(page, ard.id, 14);            /* D13 */
  await clickPin(page, led.id, 1);
  lab = await savedLab(page);
  const cable = lab.wires.find(w => (w.a.comp === ard.id && w.a.pin === 14 && w.b.comp === led.id) ||
    (w.b.comp === ard.id && w.b.pin === 14 && w.a.comp === led.id));
  check('D13 queda cableado al LED', !!cable);

  /* ---------- 3 · subir el Blink y verlo parpadear ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(400);
  const code = await page.evaluate(() => document.querySelector('#view-ide .ide-ta').value);
  check('el IDE abre con el sketch del Uno', /digitalWrite\(LED_BUILTIN, HIGH\)/.test(code));
  await page.click('#ctxIde [data-ide="upload"]');
  await page.waitForTimeout(500);
  const st = await page.evaluate(() => { const m = window.__bwide.mcu(); return m && m.state; });
  check('el sketch se sube y corre', st === 'running', st);
  const consola = await page.evaluate(() => document.querySelector('#view-ide .ide-console').textContent);
  check('la consola dice que compiló', /Compilado sin errores/.test(consola));

  await page.click('#tab2d');
  const vistos = new Set();
  const vistosL = new Set();
  for (let i = 0; i < 14; i++) {
    await page.waitForTimeout(110);
    const s = await page.evaluate(id => {
      const pin = document.querySelector(`#svgBoard2d .d2-led .d2-partpin[data-chip="${id}"]`);
      const g = pin ? pin.closest('.d2-led') : null;
      const txt = g ? g.querySelector('.d2-ledtxt').textContent : '?';
      const L = document.querySelector('#svgBoard2d .d2-uno-led.amber.on') ? 1 : 0;
      return { txt, L };
    }, led.id);
    vistos.add(s.txt);
    vistosL.add(s.L);
  }
  check('el LED de la protoboard parpadea', vistos.has('1') && vistos.has('0'), [...vistos].join(','));
  check('el LED «L» de la placa parpadea con D13', vistosL.has(1) && vistosL.has(0));

  /* ---------- 4 · 3D ---------- */
  await page.click('#tab3d');
  await page.waitForTimeout(1500);
  const s3 = await page.evaluate(() => window.__bw3d && window.__bw3d.stats());
  check('el Uno está en el 3D', s3 && s3.mcus === 1, s3 ? 'mcus=' + s3.mcus : '');
  check('los integrados usan dos niveles de detalle (LOD)', s3 && s3.lod > 0, s3 ? 'lod=' + s3.lod : '');
  await page.selectOption('#cable3Sel', 'staple');
  await page.waitForTimeout(400);
  const s3b = await page.evaluate(() => window.__bw3d.stats());
  check('los cables pasan a «grapa»', s3b.cableStyle === 'staple');
  const px = await page.evaluate(() => {
    const cv = document.getElementById('threeD');
    const gl = cv.getContext('webgl2') || cv.getContext('webgl');
    return !!gl;
  });
  check('el lienzo 3D sigue vivo', px);
  const pinXY = await page.evaluate(id => window.__bw3d.pinScreen(id, 14), ard.id);
  check('la pata D13 del Uno se proyecta en el 3D', !!(pinXY && Number.isFinite(pinXY.x) && Number.isFinite(pinXY.y)));
  await page.screenshot({ path: 'shots/arduino-3d.png' });

  /* ---------- 5 · error de compilación ---------- */
  await page.click('#tabIde');
  await page.waitForTimeout(300);
  await typeCode(page, 'void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}\n');
  await page.click('#ctxIde [data-ide="verify"]');
  await page.waitForTimeout(300);
  const err = await page.evaluate(() => ({
    txt: document.querySelector('#view-ide .ide-console').textContent,
    /* La canaleta marca el error con la clase `err` en el número de línea
       (y una banda `ide-errbg` detrás del texto) desde que la misma
       canaleta lleva también los puntos de ruptura. */
    marca: !!document.querySelector('#view-ide .ide-ln.err'),
    banda: !!document.querySelector('#view-ide .ide-errbg')
  }));
  check('el error de compilación lleva su línea', /línea 3/.test(err.txt) && /se esperaba «;»/.test(err.txt), err.txt.slice(0, 110));
  check('y la línea queda marcada en el margen', err.marca && err.banda,
    'número: ' + err.marca + ' · banda: ' + err.banda);

  /* ---------- 6 · monitor serie ---------- */
  await page.selectOption('#ideExample', 'serie');
  await page.waitForTimeout(300);
  await page.click('#ctxIde [data-ide="upload"]');
  await page.waitForTimeout(600);
  let out = await page.evaluate(() => document.querySelector('#view-ide [data-ide="out"]').textContent);
  check('el monitor serie recibe lo que imprime el sketch', /Listo/.test(out), JSON.stringify(out.slice(0, 40)));
  await page.fill('#view-ide [data-ide="in"]', '1');
  await page.click('#view-ide .ide-send button');
  await page.waitForTimeout(500);
  out = await page.evaluate(() => document.querySelector('#view-ide [data-ide="out"]').textContent);
  check('y el sketch contesta a lo que se le manda', /LED encendido/.test(out));
  const baud = await page.evaluate(() => document.querySelector('#view-ide [data-ide="baud"]').textContent);
  check('se ven los baudios de Serial.begin', /9600/.test(baud), baud);
  await page.screenshot({ path: 'shots/arduino-ide.png' });

  /* ---------- 7 · «Guardar» lleva el sketch y no el micro ---------- */
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnSaveFile')]);
  const nombre = dl.suggestedFilename();
  const fs = require('node:fs');
  const ruta = await dl.path();
  const texto = fs.readFileSync(ruta, 'utf8');
  check('el archivo se llama como debe', /^circuito-digital\.json$/.test(nombre), nombre);
  check('el archivo guarda el sketch del Uno', /Escribe 1, 0 o \?/.test(texto));
  check('y no se lleva el micro en marcha (_mcu)', !/_mcu/.test(texto));

  /* ---------- 7b · «Descargar .ino» se lleva el sketch, no el proyecto ---------- */
  /* Plan 06 · N-09. No hay compilador nativo, así que no se puede flashear;
     lo que sí se puede —y sirve— es sacar el sketch en C++ de Arduino. */
  const [ino] = await Promise.all([page.waitForEvent('download'), page.click('[data-ide="ino"]')]);
  const nombreIno = ino.suggestedFilename();
  const textoIno = fs.readFileSync(await ino.path(), 'utf8');
  check('el .ino se llama como un sketch de Arduino', /^[A-Za-z0-9_-]+\.ino$/.test(nombreIno), nombreIno);
  check('y lleva dentro el sketch que se ve en el editor', /void setup\(\)/.test(textoIno) && /void loop\(\)/.test(textoIno));
  check('con su cabecera de comentarios y la placa', /^\/\//.test(textoIno) && /Arduino Uno/.test(textoIno));
  check('y no lleva el proyecto entero dentro', !/"comps"|circuito-digital/.test(textoIno));

  /* ---------- 8 · el sketch sobrevive a la recarga ---------- */
  await page.waitForTimeout(600);
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#tabIde');
  await page.waitForTimeout(400);
  const tras = await page.evaluate(() => document.querySelector('#view-ide .ide-ta').value);
  check('tras recargar, el Uno trae su sketch', /Escribe 1, 0 o \?/.test(tras));

  /* ---------- 8b · la entrada por URL de una plantilla (V6.02) ---------- */
  /* `digital.html?ejemplo=blink` es lo que enlazan las cuatro plantillas de
     Arduino de la portada: tiene que dejar la placa puesta, el sketch del
     ejemplo cargado y la pestaña del IDE abierta, sin pulsar nada. */
  const url = await (await browser.newContext()).newPage();
  const errsUrl = [];
  url.on('pageerror', e => errsUrl.push(e.message));
  await url.goto(BASE + '/digital.html?ejemplo=blink', { waitUntil: 'networkidle' });
  await url.waitForTimeout(900);
  const vistaUrl = await url.evaluate(() => document.getElementById('digBody').getAttribute('data-view'));
  const codigoUrl = await url.evaluate(() => document.querySelector('#view-ide .ide-ta').value);
  check('?ejemplo=blink abre la pestaña del IDE', vistaUrl === 'ide', vistaUrl);
  check('?ejemplo=blink deja el sketch del ejemplo cargado', /LED_BUILTIN|pinMode\(13/.test(codigoUrl));
  check('?ejemplo=blink no deja errores', errsUrl.length === 0, errsUrl.slice(0, 2).join(' | '));
  await url.close();

  /* ---------- 9 · sin errores ---------- */
  check('sin errores en la consola', errs.length === 0, errs.slice(0, 3).join(' | '));

  console.log(`\n${ok} ok · ${bad} fallos`);
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
