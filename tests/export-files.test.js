'use strict';

// Run: node --experimental-vm-modules tests/export-files.test.js
//
// V7.15 · la exportación de digitales: SVG, PNG, CSV y descarga.
//
// `js/digital/export-files.js` es lo que convierte un trabajo en algo que se
// entrega: una imagen del esquemático, una del montaje y la tabla de verdad
// en una hoja de cálculo. Hasta hoy no lo tocaba ninguna prueba, y no es
// código de adorno: si el SVG sale sin sus estilos, el archivo se abre en
// blanco; si el fondo no se pone DETRÁS del dibujo, tapa el esquema.
//
// Aquí se comprueba lo que se puede comprobar sin mirar píxeles: la forma
// del CSV, la estructura del SVG (estilo delante, fondo justo detrás, tamaño
// del viewBox) y que la descarga llegue a un enlace con su nombre.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n        ') : e));
  }
}

async function run() {
  const env = environment();
  const doc = env.doc;
  /* Lo que el navegador trae y el doble no: la constante de las reglas
     `@font-face`, que la exportación salta a propósito. */
  env.sandbox.CSSRule = { STYLE_RULE: 1, FONT_FACE_RULE: 5 };

  const get = file => new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
    context: env.context, identifier: file
  });
  const entry = get(path.join(ROOT, 'js', 'digital', 'export-files.js'));
  /* Desde F1.17 el dibujo vive en `js/export/svg.js` y aquí se reexporta:
     el enlazador tiene que resolver ese import como cualquier otro. */
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  const X = entry.namespace;

  console.log('\n-- el CSV de la tabla y del osciloscopio --');

  await test('scopeCsv pone BOM, CRLF y una columna por canal', () => {
    const csv = X.scopeCsv([[1, 0, 1], [0, 1]], 2);
    assert.ok(csv.startsWith('\uFEFF'), 'falta el BOM: Excel leería mal los acentos');
    assert.ok(csv.includes('\r\n'), 'las filas van con CRLF');
    const filas = csv.replace('\uFEFF', '').trim().split('\r\n');
    assert.equal(filas[0], 'muestra;ch1;ch2');
    assert.equal(filas[1], '1;1;0');
    assert.equal(filas[2], '2;0;1');
    /* El segundo canal es más corto: la casilla que no existe va vacía, no
       con «undefined». */
    assert.equal(filas[3], '3;1;');
  });

  await test('scopeCsv sin canales no revienta y devuelve la cabecera', () => {
    const csv = X.scopeCsv([], 0);
    assert.equal(csv.replace('\uFEFF', '').trim(), 'muestra;ch1');
  });

  console.log('\n-- el SVG que se entrega --');

  await test('serializeSvg toma el tamaño del viewBox y pone estilo y fondo', () => {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 120 80');
    const hijo = doc.createElementNS('http://www.w3.org/2000/svg', 'rect');
    svg.appendChild(hijo);

    /* Se espía la creación de nodos para poder mirar dónde quedan. */
    const creados = [];
    const original = doc.createElementNS;
    doc.createElementNS = (ns, tag) => { const n = original(ns, tag); creados.push(n); return n; };

    const salida = X.serializeSvg(svg);
    doc.createElementNS = original;

    assert.equal(salida.w, 120);
    assert.equal(salida.h, 80);
    assert.ok(salida.text.startsWith('<?xml version="1.0"'), 'falta la declaración XML');
    assert.ok(salida.text.includes('xmlns="http://www.w3.org/2000/svg"'), 'falta el xmlns');

    const [estilo, fondo] = creados;
    assert.ok(estilo && fondo, 'no se crearon el estilo y el fondo');
    assert.equal(estilo.parentNode, fondo.parentNode, 'estilo y fondo deberían colgar del mismo clon');
    /* El fondo va DETRÁS del estilo y DELANTE del dibujo: si fuera delante,
       taparía el esquema. */
    assert.equal(estilo.nextSibling, fondo, 'el fondo no está justo detrás del estilo');
    /* Y el dibujo clonado queda después del fondo, no antes. */
    assert.ok(fondo.nextSibling, 'el dibujo no va después del fondo');
    assert.equal(fondo.nextSibling.tagName, hijo.tagName, 'lo que sigue al fondo no es el dibujo');
  });

  await test('sin viewBox mide el nodo, y sin fondo no mete el rectángulo', () => {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const creados = [];
    const original = doc.createElementNS;
    doc.createElementNS = (ns, tag) => { const n = original(ns, tag); creados.push(n); return n; };
    const salida = X.serializeSvg(svg, { background: null });
    doc.createElementNS = original;
    /* El doble mide 960 × 640. */
    assert.equal(salida.w, 960);
    assert.equal(salida.h, 640);
    assert.equal(creados.length, 1, 'sin fondo sólo se crea el estilo');
  });

  console.log('\n-- los estilos que viajan dentro --');

  await test('siteCss copia las reglas propias y salta las tipografías de fuera', () => {
    const reglaNormal = { type: 1, cssText: '.a{color:red}' };
    const reglaFuente = { type: 5, cssText: '@font-face{src:url(x)}' };
    const hojaProtegida = { get cssRules() { throw new Error('hoja de otro dominio'); } };
    doc.styleSheets = [
      { cssRules: [reglaNormal, reglaFuente] },
      hojaProtegida
    ];
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 10 10');
    const { text } = X.serializeSvg(svg);
    /* El doble de XMLSerializer no mete el interior del clon en el texto, así
       que se comprueba el estilo por su contenido. */
    const estilo = text.includes('.a{color:red}');
    assert.ok(estilo, 'no viajó la regla de la casa');
    assert.ok(!text.includes('@font-face'), 'viajó una tipografía que no se puede leer');
    doc.styleSheets = [];
  });

  await test('themeVars mete las variables resueltas en :root', () => {
    const original = env.sandbox.getComputedStyle;
    env.sandbox.getComputedStyle = () => {
      const nombres = ['--accent', '--bg', 'color'];
      const valores = { '--accent': ' #c2410c ', '--bg': '#ffffff', color: '#000' };
      const cs = {
        length: nombres.length,
        getPropertyValue: n => valores[n] || ''
      };
      nombres.forEach((n, i) => { cs[i] = n; });
      return cs;
    };
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 10 10');
    const { text } = X.serializeSvg(svg);
    env.sandbox.getComputedStyle = original;
    assert.ok(text.includes(':root{--accent:#c2410c;--bg:#ffffff;}'),
      'las variables de tema no llegaron al archivo: ' + text.slice(0, 200));
  });

  console.log('\n-- la descarga --');

  await test('downloadText deja un enlace con su nombre y lo pulsa', () => {
    env.cuerpo._hijos.length = 0;
    let pulsado = 0;
    let enlace = null;
    const original = doc.createElement;
    doc.createElement = tag => {
      const n = original(tag);
      if (String(tag).toLowerCase() === 'a') {
        enlace = n;
        n.click = () => { pulsado++; };
      }
      return n;
    };
    X.downloadText('hola', 'tabla.csv', 'text/csv');
    doc.createElement = original;
    assert.ok(enlace, 'no se creó el enlace de descarga');
    assert.equal(enlace.download, 'tabla.csv');
    assert.equal(enlace.href, 'blob:mock');
    assert.equal(pulsado, 1, 'el enlace no se pulsó');
    /* Y se retira: un enlace por descarga acabaría llenando el documento. */
    assert.equal(enlace.parentNode, null, 'el enlace se quedó colgado del documento');
  });

  await test('exportPngFile rasteriza, pide el PNG y lo entrega', async () => {
    env.cuerpo._hijos.length = 0;
    let enlace = null;
    const original = doc.createElement;
    doc.createElement = tag => {
      const n = original(tag);
      if (String(tag).toLowerCase() === 'a') { enlace = n; n.click = () => {}; }
      return n;
    };
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 40 20');
    await X.exportPngFile(svg, 'montaje.png', 2);
    doc.createElement = original;
    assert.ok(enlace, 'no se entregó el PNG');
    assert.equal(enlace.download, 'montaje.png');
  });

  await test('exportSvgFile entrega el .svg con su tipo', () => {
    env.cuerpo._hijos.length = 0;
    let enlace = null;
    const original = doc.createElement;
    doc.createElement = tag => {
      const n = original(tag);
      if (String(tag).toLowerCase() === 'a') { enlace = n; n.click = () => {}; }
      return n;
    };
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 10 10');
    X.exportSvgFile(svg, 'esquema.svg');
    doc.createElement = original;
    assert.ok(enlace, 'no se entregó el SVG');
    assert.strictEqual(enlace.download, 'esquema.svg');
  });

  await test('sin serie, el CSV sale sólo con la cabecera', () => {
    /* `series` a null no puede reventar: la tabla puede estar vacía. */
    assert.strictEqual(X.scopeCsv(null, 2).replace('\uFEFF', '').trim(), 'muestra;ch1;ch2');
  });

  await test('si el navegador no da PNG, se dice; no se entrega un archivo vacío', async () => {
    const original = env.sandbox.HTMLCanvasElement;
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 10 10');
    /* Se fuerza el caso: un canvas cuyo `toBlob` no devuelve nada. */
    const proto = Object.getPrototypeOf(doc.createElement('canvas'));
    const antes = proto.toBlob;
    proto.toBlob = cb => cb(null);
    let fallo = null;
    try { await X.exportPngFile(svg, 'x.png', 1); } catch (e) { fallo = e; }
    proto.toBlob = antes;
    assert.ok(fallo && /PNG/.test(fallo.message), 'no avisó de que no hubo PNG');
    assert.strictEqual(original, undefined);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run();
