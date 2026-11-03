'use strict';

// Run: node --experimental-vm-modules tests/component-settings.test.js
//
// V7.13 · el panel de ajustes de un componente (`js/editor/component-settings.js`).
//
// Es el panel con el que se edita una pieza YA colocada: las bandas de una
// resistencia, el color de un LED y la configuración de un transistor. No
// tenía **ninguna** prueba, y es de lo que más se usa al dibujar un esquema.
//
// Lo que se comprueba:
//   · **cuándo se abre** — sólo con la pieza seleccionada, no por elegir la
//     herramienta (eso se arregló una vez y volvió a romperse);
//   · **el valor escrito a mano** — «4k7» reparte las bandas, y «145» se
//     normaliza a «150 Ω» al salir, que es lo que las bandas pueden dar;
//   · **el cintillo de colores** y su leyenda;
//   · **el color del LED**, y que el transistor guarde su patillaje.
//
// Se carga con el doble de DOM y el traductor, que es de donde salen
// `WIREBOARD_RES` y `WIREBOARD_LED_COLORS`.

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
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'), env.context);

  const modules = new Map();
  const get = file => {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  };
  const entry = get(path.join(ROOT, 'js', 'editor', 'component-settings.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  env.modules = modules;

  const CS = entry.namespace;
  const S = modules.get(path.join(ROOT, 'js', 'editor', 'state.js')).namespace;
  const id = n => env.get(n);

  const conResistencia = (extra = {}) => {
    S.state.comps = [{ id: 'c1', type: 'resistor', ref: 'R1', x: 1, y: 1, rot: 0,
      bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' }, ...extra }];
    S.state.wires = [];
    S.state.sel = { type: 'comp', id: 'c1' };
    S.state.tool = null;
  };

  console.log('\n-- las etiquetas de multiplicador --');

  await test('el multiplicador se escribe en k, M y G', () => {
    assert.equal(CS.resMultLabel(1), '×1');
    assert.equal(CS.resMultLabel(10), '×10');
    assert.equal(CS.resMultLabel(1000), '×1k');
    assert.equal(CS.resMultLabel(4700), '×4.7k');
    assert.equal(CS.resMultLabel(1e6), '×1M');
    assert.equal(CS.resMultLabel(1e9), '×1G');
  });

  console.log('\n-- cuándo se abre el panel de la resistencia --');

  await test('sin nada seleccionado el panel se esconde', () => {
    S.state.sel = null;
    S.state.tool = null;
    const panel = id('resPanel');
    panel.hidden = false;
    CS.syncResPanel();
    assert.equal(panel.hidden, true, 'el panel siguió abierto sin selección');
  });

  await test('con una resistencia seleccionada se abre y enseña sus bandas', () => {
    conResistencia();
    const panel = id('resPanel');
    CS.syncResPanel();
    assert.equal(panel.hidden, false, 'no se abrió');
    assert.equal(id('rb1').value, 'rojo');
    assert.equal(id('rb3').value, 'marron');
    assert.equal(id('rb4').value, 'oro');
    assert.match(id('resTitle').textContent, /R1/, 'el título no nombra la resistencia');
  });

  await test('elegir la HERRAMIENTA no abre el panel: sólo la pieza colocada', () => {
    /* Ésta es la regla que se arregló una vez: el panel salía solo por ir a
       colocar una resistencia. */
    S.state.comps = [];
    S.state.sel = null;
    S.state.tool = 'resistor';
    const panel = id('resPanel');
    panel.hidden = false;
    CS.syncResPanel();
    assert.equal(panel.hidden, true, 'el panel se abrió por elegir la herramienta');
  });

  console.log('\n-- las bandas y el valor --');

  await test('el cintillo pinta cuatro colores y la leyenda dice el valor', () => {
    conResistencia();
    CS.renderResReadout({ d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' });
    const sw = id('resSwatch');
    assert.equal((sw.innerHTML.match(/<i /g) || []).length, 4, 'no pintó cuatro bandas');
    assert.match(id('resValue').textContent, /220/, 'no dijo 220 Ω: ' + id('resValue').textContent);
  });

  await test('una tolerancia «sin» se pinta con el borde a rayas, no con color', () => {
    conResistencia();
    CS.renderResReadout({ d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'sin' });
    assert.match(id('resSwatch').innerHTML, /dashed/, 'no marcó la banda sin tolerancia');
  });

  await test('aplicar el panel guarda las bandas en la pieza', () => {
    conResistencia();
    id('rb1').value = 'marron';
    id('rb2').value = 'negro';
    id('rb3').value = 'rojo';
    id('rb4').value = 'oro';
    CS.applyResPanel();
    const c = S.state.comps[0];
    assert.equal(c.bands.d1, 'marron');
    assert.equal(c.bands.mult, 'rojo');
    assert.match(id('resValue').textContent, /1/, 'la leyenda no se actualizó');
  });

  await test('escribir «4k7» reparte las bandas solo', () => {
    conResistencia();
    id('resInput').value = '4k7';
    CS.applyResFromInput();
    const c = S.state.comps[0];
    assert.equal(c.bands.mult, 'rojo', '4k7 debería llevar multiplicador rojo (×100)');
    assert.equal(c.bands.d1, 'amarillo', '4k7 empieza por amarillo (4)');
    assert.equal(id('resInput').classList.contains('bad'), false, 'marcó como malo un valor bueno');
  });

  await test('un valor imposible se marca en rojo y no toca las bandas', () => {
    conResistencia();
    const antes = { ...S.state.comps[0].bands };
    id('resInput').value = 'patata';
    CS.applyResFromInput();
    assert.equal(id('resInput').classList.contains('bad'), true, 'no marcó el valor imposible');
    assert.deepEqual({ ...S.state.comps[0].bands }, antes, 'cambió las bandas con un valor imposible');
  });

  await test('al salir del campo, «145» se normaliza a lo que las bandas pueden dar', () => {
    conResistencia();
    id('resInput').value = '145';
    CS.normalizeResInput();
    assert.match(id('resInput').value, /150/, 'no normalizó 145: ' + id('resInput').value);
  });

  console.log('\n-- el LED --');

  await test('el LED seleccionado abre su panel con su color', () => {
    S.state.comps = [{ id: 'c9', type: 'led', ref: 'D1', x: 1, y: 1, rot: 0, color: 'rojo' }];
    S.state.sel = { type: 'comp', id: 'c9' };
    S.state.tool = null;
    const panel = id('ledPanel');
    CS.syncLedPanel();
    assert.equal(panel.hidden, false, 'no se abrió el panel del LED');
    assert.equal(id('ledColor').value, 'rojo');
    assert.match(id('ledTitle').textContent, /D1/, 'el título no nombra el LED');
  });

  await test('la muestra del LED toma su color de la paleta', () => {
    CS.renderLedReadout('rojo');
    const c = CS.LED.colorOf('rojo');
    assert.ok(c, 'la paleta no conoce el rojo');
    assert.equal(id('ledSwatch').style.background, c.hex, 'la muestra no cogió el color');
    assert.equal(typeof id('ledValue').textContent, 'string');
  });

  await test('un color que no está en la paleta cae al color por defecto', () => {
    /* `colorOf` no devuelve null con una clave desconocida: devuelve el color
       por defecto de la paleta. El gris del módulo es sólo la guarda por si
       la paleta no estuviera —de ahí que sea difícil de alcanzar—. Se deja
       escrito el comportamiento real, no el que yo suponía. */
    CS.renderLedReadout('chartreuse');
    const porDefecto = CS.LED.colorOf(CS.LED.defaultKey);
    assert.ok(porDefecto, 'la paleta no tiene color por defecto');
    assert.equal(id('ledSwatch').style.background, porDefecto.hex,
      'no cayó al color por defecto');
  });

  console.log('\n-- el transistor --');

  await test('un transistor seleccionado enseña su patillaje, y se puede cambiar', () => {
    S.state.comps = [{ id: 'q1', type: 'transistor', ref: 'Q1', x: 1, y: 1, rot: 0,
      subtype: 'NPN', package: 'TO-92', pinout: ['E', 'B', 'C'] }];
    S.state.sel = { type: 'comp', id: 'q1' };
    S.state.tool = null;
    CS.syncTransPanel();
    assert.equal(id('tpSubtype').value, 'NPN');
    assert.equal(id('tpPinout').value, 'E-B-C');
    assert.match(id('tpTitle').textContent, /Q1/, 'el título no nombra el transistor');

    id('tpPinout').value = 'C-B-E';
    CS.applyTransPanel();
    const q = S.state.comps[0];
    assert.deepEqual([...q.pinout], ['C', 'B', 'E'], 'no guardó el patillaje nuevo');
    assert.equal(q.pinoutCustomized, true, 'no marcó el patillaje como propio');
  });

  await test('sin transistor seleccionado el panel se esconde', () => {
    S.state.sel = null;
    S.state.tool = null;
    const panel = id('transPanel');
    panel.hidden = false;
    CS.syncTransPanel();
    assert.equal(panel.hidden, true, 'el panel del transistor siguió abierto');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
