/* Sonda del 555 en el Simulador, en Chrome de verdad (plan 06 · N-17).

   Las pruebas de node ya comprueban que la onda sale a la frecuencia de las
   fórmulas. Esta sonda comprueba lo otro: que **en la página** se puede
   coger el 555 de la paleta, montarlo, cablearlo, cambiarle R1 y ver cómo
   la frecuencia se mueve en el panel y en el osciloscopio.

   El 28 oct esto no existía: la pieza se podía crear por archivo pero no
   ofrecer, porque no simulaba. Ahora sí, y por eso está en la paleta.

   Uso:  node tools/t-555.cjs
         BW_URL=http://127.0.0.1:3110 node tools/t-555.cjs
*/
const { chromium } = require('./_pw.cjs');
const { esRuidoDeNavegacion } = require('./probe-noise.cjs');

const BASE = (process.env.BW_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

let ok = 0;
let fail = 0;
function check(nombre, cond, extra) {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else {
    fail++;
    console.log('FALLO - ' + nombre + (extra !== undefined ? '\n        ' + JSON.stringify(extra) : ''));
  }
}

const centro = async (page, sel) => page.evaluate(s => {
  const r = document.querySelector(s).getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}, sel);

/* Centro de una pata concreta: `g.comp[data-id] circle.pin` en orden. */
const pata = (page, id, i) => page.evaluate(([id, i]) => {
  const g = document.querySelector(`#svgSch g.comp[data-id="${id}"]`);
  if (!g) return null;
  const p = g.querySelectorAll('circle.pin')[i];
  if (!p) return null;
  const r = p.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}, [id, i]);

const ids = page => page.evaluate(() =>
  [...document.querySelectorAll('#svgSch g.comp')].map(g => g.dataset.id));

/* Lo que el panel dice del 555: los campos y la cuenta de la frecuencia. */
const panel555 = page => page.evaluate(() => {
  const t = document.getElementById('elemTiming');
  return {
    campos: [...document.querySelectorAll('#panelElem [data-field]')].map(i => i.dataset.field),
    timing: t ? t.textContent.replace(/\s+/g, ' ').trim() : null
  };
});

const hertz = txt => {
  const m = /([\d.,]+)\s*([kmunµ]?)\s*Hz/.exec(String(txt || ''));
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  const esc = { k: 1e3, m: 1e-3, u: 1e-6, 'µ': 1e-6, n: 1e-9 }[m[2]] || 1;
  return n * esc;
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const txt = m.text();
    if (!esRuidoDeNavegacion(txt)) errs.push('console: ' + txt);
  });

  await page.goto(BASE + '/simulador.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.removeItem('wireboard.sim.v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(700);

  /* ============ 1 · Está en la paleta ============ */
  const enPaleta = await page.evaluate(() => {
    const b = document.querySelector('#palette .pal-item[data-type="ne555"]');
    if (!b) return null;
    const h = b.previousElementSibling;
    return {
      titulo: (h && h.textContent || '').trim(),
      dibujo: !!b.querySelector('svg'),
      dice555: /555/.test(b.innerHTML),
      alto: Math.round(b.getBoundingClientRect().height)
    };
  });
  check('el 555 se ofrece en la paleta', !!enPaleta, enPaleta);
  check('y su icono lo dibuja con su «555» dentro', !!enPaleta && enPaleta.dice555 && enPaleta.dibujo, enPaleta);
  check('con grupo propio, no suelto', !!enPaleta && enPaleta.titulo.length > 0, enPaleta && enPaleta.titulo);

  /* ============ 2 · Se monta ============ */
  await page.click('#btnClear');
  await page.waitForTimeout(300);
  await page.click('#palette .pal-item[data-type="ne555"]');
  const hoja = await centro(page, '#svgSch');
  await page.mouse.click(hoja.x - 180, hoja.y - 40);
  await page.waitForTimeout(450);

  const dibujo = await page.evaluate(() => {
    const g = document.querySelector('#svgSch g.comp');
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return {
      patas: g.querySelectorAll('circle.pin').length,
      ancho: Math.round(r.width),
      alto: Math.round(r.height),
      ref: (g.querySelector('.ref') || {}).textContent || '',
      valor: (g.querySelector('.val') || {}).textContent || ''
    };
  });
  check('la pieza se coloca en el lienzo', !!dibujo, dibujo);
  check('dibuja sus ocho patas', !!dibujo && dibujo.patas === 8, dibujo && dibujo.patas);
  check('ocupa sitio (no es un símbolo de 0×0)', !!dibujo && dibujo.ancho > 20 && dibujo.alto > 20, dibujo);
  check('se llama U1 y enseña su frecuencia al lado',
    !!dibujo && dibujo.ref === 'U1' && /Hz/.test(dibujo.valor), dibujo);

  /* ============ 3 · El panel trae sus cuentas ============ */
  const caja = await page.evaluate(() => {
    const g = document.querySelector('#svgSch g.comp');
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(caja.x, caja.y);
  await page.waitForTimeout(350);
  const p1 = await panel555(page);
  check('el panel tiene R1, R2, C y alimentación',
    ['r1', 'r2', 'c', 'vcc'].every(f => p1.campos.includes(f)), p1.campos);
  const f1 = hertz(p1.timing);
  check('y enseña la frecuencia de las fórmulas', f1 != null && Math.abs(f1 - 13.87) < 0.2, p1.timing);

  /* ============ 4 · Cambiar R2 mueve la frecuencia ============ */
  /* Se toca R2 y no R1 porque en el astable manda R2: 1,44/((R1+2·R2)·C).
     Con R2 = 47 k son 13,87 Hz y con 22 k, 26,67. */
  await page.fill('#panelElem [data-field="r2"]', '22');
  await page.press('#panelElem [data-field="r2"]', 'Tab');
  await page.waitForTimeout(500);
  const p2 = await panel555(page);
  const f2 = hertz(p2.timing);
  check('bajar R2 sube la frecuencia en el panel', f2 != null && f2 > f1 * 1.5, { f1, f2 });

  /* ============ 5 · Se cablea y simula ============ */
  await page.click('#palette .pal-item[data-type="resistor"]');
  await page.mouse.click(hoja.x + 170, hoja.y - 40);
  await page.waitForTimeout(400);
  await page.click('#palette .pal-item[data-type="ground"]');
  await page.mouse.click(hoja.x - 180, hoja.y + 190);
  await page.waitForTimeout(400);

  const [u, r, g] = await ids(page);
  check('hay tres piezas: 555, resistencia y tierra', !!u && !!r && !!g, { u, r, g });

  await page.click('#btnWire');
  await page.waitForTimeout(200);
  const cables = [
    [[u, 0], [g, 0]],   /* GND del 555 a tierra */
    [[u, 2], [r, 0]],   /* OUT a la resistencia */
    [[r, 1], [g, 0]]    /* la resistencia a tierra */
  ];
  for (const [[ia, pa], [ib, pb]] of cables) {
    const a = await pata(page, ia, pa);
    const b = await pata(page, ib, pb);
    if (!a || !b) { check('las patas del cable están a la vista', false, { a, b }); continue; }
    await page.mouse.click(a.x, a.y);
    await page.waitForTimeout(150);
    await page.mouse.click(b.x, b.y);
    await page.waitForTimeout(250);
  }
  const nCables = await page.evaluate(() => document.querySelectorAll('#svgSch .wire').length);
  check('los tres cables quedan tendidos', nCables === 3, nCables);

  await page.click('#btnSelect');
  await page.click('#btnSim');
  await page.waitForTimeout(500);
  const estado = await page.evaluate(() => {
    const s = document.getElementById('status');
    return { txt: s ? s.textContent.trim() : '', err: s ? s.classList.contains('err') : false };
  });
  check('«Simular» resuelve el montaje sin error', !estado.err && estado.txt.length > 0, estado);

  /* ============ 6 · El osciloscopio lo ve oscilar ============ */
  await page.click('#btnScope');
  await page.waitForTimeout(1200);
  const osc = await page.evaluate(() => {
    const el = document.querySelector('.osc');
    const read = document.querySelector('.osc-read');
    const ch1 = document.querySelector('.osc [data-k="ch1"]');
    return {
      abierto: el ? !el.hidden : false,
      texto: read ? read.textContent.replace(/\s+/g, ' ').trim() : '',
      nodo: ch1 ? ch1.value : null
    };
  });
  check('el osciloscopio se abre', osc.abierto, osc);
  const fOsc = hertz(osc.texto);
  /* Con R1 = 10 k y R2 = 22 k: 26,67 Hz. */
  check('y mide la frecuencia del 555, no una raya', fOsc != null && Math.abs(fOsc - 26.67) < 1.5, osc.texto);
  check('con la sonda puesta en la salida del 555', osc.nodo !== null, osc.nodo);

  /* ============ 7 · Las otras dos vistas ============ */
  /* `layout` colocaba sólo dos patas por pieza: con el 555, seis de las suyas
     no existían en el tablero y el cable al OUT se perdía en silencio. */
  await page.click('#tab2d');
  await page.waitForTimeout(600);
  const v2 = await page.evaluate(() => {
    const items = [...document.querySelectorAll('#svg2d g.item2d')];
    return {
      piezas: items.length,
      cables: document.querySelectorAll('#svg2d .wires2d path:not(.wire-flow)').length,
      conCuerpo: items.filter(g => g.querySelector('rect, path, circle')).length,
      dice555: items.some(g => /555/.test(g.innerHTML))
    };
  });
  check('el 2D dibuja las tres piezas', v2.piezas === 3, v2);
  check('y los tres cables (con las ocho patas colocadas)', v2.cables === 3, v2);
  check('el 555 se dibuja como integrado', v2.dice555, v2);

  await page.click('#tab3d');
  await page.waitForTimeout(1800);
  const v3 = await page.evaluate(() => {
    const cv = document.getElementById('three3d');
    return {
      lienzo: !!cv && cv.width > 0,
      aviso: (document.querySelector('#view-3d .sim-hint') || {}).textContent || ''
    };
  });
  check('el 3D pinta su lienzo con el 555 dentro', v3.lienzo && !v3.aviso, v3);

  /* ============ 8 · Y sobrevive a recargar ============ */
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  const tras = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('wireboard.sim.v1') || 'null');
    const u = d && d.circuit.comps.find(c => c.type === 'ne555');
    return u ? { r1: u.r1, r2: u.r2, c: u.c, vcc: u.vcc, piezas: d.circuit.comps.length } : null;
  });
  check('al recargar el 555 sigue con su R2 cambiada', !!tras && tras.r2 === 22000, tras);
  check('y con R1, C y alimentación', !!tras && tras.r1 === 10000 && tras.c === 1e-6 && tras.vcc === 5, tras);
  check('las tres piezas siguen ahí', !!tras && tras.piezas === 3, tras && tras.piezas);

  check('sin errores en consola', errs.length === 0, errs.slice(0, 3));

  /* ============ 9 · El 555 cableado, de verdad ============ */
  /* Aquí se siembra el circuito en vez de cablearlo a clics: son doce cables y
     el camino de la interfaz ya está probado arriba. Lo que se prueba es lo
     otro —que con R1, R2 y C **en el montaje** el panel cambie de modo y el
     osciloscopio mida la onda del condensador—. */
  const semilla = {
    v: 1,
    circuit: {
      comps: [
        { id: 'g1', type: 'ground', x: 60, y: 340, rot: 0, ref: 'GND', value: 0 },
        { id: 'v1', type: 'vsource', x: 60, y: 120, rot: 0, ref: 'V1', value: 9 },
        { id: 'u1', type: 'ne555', x: 300, y: 220, rot: 0, ref: 'U1', value: 0, r1: 10000, r2: 47000, c: 1e-6, vcc: 9 },
        { id: 'r1', type: 'resistor', x: 560, y: 110, rot: 0, ref: 'R1', value: 10000 },
        { id: 'r2', type: 'resistor', x: 720, y: 210, rot: 0, ref: 'R2', value: 47000 },
        { id: 'c1', type: 'capacitor', x: 720, y: 360, rot: 0, ref: 'C1', value: 1e-6 },
        { id: 'r3', type: 'resistor', x: 300, y: 420, rot: 0, ref: 'R3', value: 10000 }
      ],
      wires: [
        ['v1', 0, 'u1', 7], ['v1', 0, 'u1', 3], ['v1', 1, 'g1', 0], ['u1', 0, 'g1', 0],
        ['v1', 0, 'r1', 0], ['r1', 1, 'u1', 6], ['r1', 1, 'r2', 0],
        ['r2', 1, 'u1', 1], ['r2', 1, 'u1', 5], ['r2', 1, 'c1', 0], ['c1', 1, 'g1', 0],
        ['u1', 2, 'r3', 0], ['r3', 1, 'g1', 0]
      ].map(([a, pa, b, pb], i) => ({ id: 'w' + i, a: { comp: a, pin: pa }, b: { comp: b, pin: pb } })),
      seq: { V: 1, U: 1, R: 3, C: 1 }
    }
  };
  await page.addInitScript(c => {
    localStorage.setItem('wireboard.sim.v1', JSON.stringify(c));
  }, semilla);
  await page.goto(BASE + '/simulador.html', { waitUntil: 'load' });
  await page.waitForTimeout(900);

  const pieza555 = await page.evaluate(() => {
    const g = document.querySelector('#svgSch g.comp[data-id="u1"]');
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  check('el astable cableado se dibuja', !!pieza555, pieza555);
  if (pieza555) {
    await page.mouse.click(pieza555.x, pieza555.y);
    await page.waitForTimeout(400);
  }
  const cableado = await page.evaluate(() => {
    const t = document.getElementById('elemTiming');
    return {
      texto: t ? t.textContent.replace(/\s+/g, ' ').trim() : null,
      campos: [...document.querySelectorAll('#panelElem [data-field]')].map(i => i.dataset.field)
    };
  });
  check('el panel dice que está cableado', !!cableado.texto && /Wired|Cableado/.test(cableado.texto), cableado);
  check('y no pide R1, R2 ni C: están en el montaje',
    !cableado.campos.includes('r1') && !cableado.campos.includes('r2') && !cableado.campos.includes('c'), cableado.campos);

  await page.click('#btnScope');
  await page.waitForTimeout(1600);
  const osc2 = await page.evaluate(() => {
    const read = document.querySelector('.osc-read');
    const ch1 = document.querySelector('.osc [data-k="ch1"]');
    const opts = ch1 ? [...ch1.options].map(o => o.value) : [];
    return { texto: read ? read.textContent.replace(/\s+/g, ' ').trim() : '', nodos: opts };
  });
  const fCap = hertz(osc2.texto);
  /* Con R1 = 10 k, R2 = 47 k y C = 1 µF: 13,87 Hz. El motor da 13,8. */
  check('el osciloscopio mide el astable cableado', fCap != null && Math.abs(fCap - 13.87) < 0.6, osc2.texto);

  check('sin errores en consola (cableado)', errs.length === 0, errs.slice(0, 3));

  console.log('\n' + ok + ' ok, ' + fail + ' fallos');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
