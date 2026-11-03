'use strict';

// Run: node --experimental-vm-modules tests/sim-scope.test.js
//
// V7.03 · la ventana del osciloscopio analógico (`js/sim/scope.js`).
//
// `tests/scope.test.js` comprueba las tres funciones puras —qué oscila, si
// hay que disparar y qué base de tiempos cabe—, y `scope-window.test.js`
// cubre el osciloscopio DIGITAL, que es otro fichero. La ventana analógica
// —la que se abre sobre el lienzo del simulador— no tenía ninguna prueba:
// 218 de sus 271 líneas estaban a oscuras.
//
// Aquí se ejercita lo que se puede ejercitar sin navegador: que la ventana
// se monte, que los selectores digan lo que hay, que cambiar un canal vuelva
// a medir, que cerrar cierre, que un circuito que no se puede simular lo
// diga EN LA PANTALLA, y que el trazado se pinte con las llamadas que un
// canvas de verdad recibiría (el doble las apunta).
//
// Lo que NO se comprueba aquí, y por qué: que el dibujo quede bonito. Eso es
// la sonda `t-scope`, en Chrome.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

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

const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));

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
  const entry = get(path.join(ROOT, 'js', 'sim', 'scope.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  env.modules = modules;

  const S = entry.namespace;
  const M = modules.get(path.join(ROOT, 'js', 'sim', 'model.js')).namespace;

  const link = (c, a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });

  /* Un RC con generador: hay algo que oscila y el circuito se puede
     resolver, así que la ventana mide de verdad. */
  const conGenerador = () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 5 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 1e3 });
    const cap = M.addComp(c, 'capacitor', 0, 200, { value: 1e-6 });
    const g = M.addComp(c, 'ground', 0, 500);
    link(c, v, 0, r, 0); link(c, r, 1, cap, 0); link(c, cap, 1, g, 0); link(c, v, 1, g, 0);
    return c;
  };

  const conGeneradorDeFrecuencia = (f) => {
    const c = M.newCircuit();
    const fg = M.addComp(c, 'fgen', 0, 0, { value: 1, freq: f });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 1e3 });
    const g = M.addComp(c, 'ground', 0, 500);
    link(c, fg, 0, r, 0); link(c, r, 1, g, 0); link(c, fg, 1, g, 0);
    return c;
  };

  /* Un 555 astable cableado por sus patas 2, 6 y 7: entonces su frecuencia
     sale de las R y C del montaje y la base de tiempos ya no la usa. */
  const con555Cableado = () => {
    const c = M.newCircuit();
    const u = M.addComp(c, 'ne555', 0, 0, {});
    const r1 = M.addComp(c, 'resistor', 0, 100, { value: 1e3 });
    const r2 = M.addComp(c, 'resistor', 0, 200, { value: 1e3 });
    const cap = M.addComp(c, 'capacitor', 0, 300, { value: 1e-6 });
    const g = M.addComp(c, 'ground', 0, 500);
    link(c, u, 2, u, 6); link(c, u, 6, cap, 0); link(c, u, 7, r1, 0);
    link(c, r1, 1, r2, 0); link(c, r2, 1, u, 6); link(c, cap, 1, g, 0);
    link(c, u, 1, g, 0); link(c, u, 8, u, 4);
    return c;
  };

  console.log('\n-- lo que oscila y qué base de tiempos cabe --');

  await test('un generador con frecuencia cuenta como oscilador', () => {
    assert.deepEqual([...S.osciladores(conGeneradorDeFrecuencia(50))], [50]);
    assert.equal(S.hayOscilador(conGeneradorDeFrecuencia(50)), true);
    /* Una fuente de continua NO oscila: no debe arrastrar la base de
       tiempos. (Un generador a 0 Hz no sirve para probarlo: `addComp`
       rellena la frecuencia con su valor por defecto, así que el caso
       «generador mudo» no existe en el modelo.) */
    assert.equal(S.osciladores(conGenerador()).length, 0, 'una fuente de continua contó como oscilador');
  });

  await test('sin nada que oscile, la base de tiempos sale de la constante de tiempo', () => {
    const c = conGenerador();                       // 1 kΩ · 1 µF = 1 ms
    const t = S.autoTimebase(c);
    assert.ok(t > 0, 'no eligió base de tiempos');
    /* Seis constantes (6 ms) repartidas en diez divisiones: 0,6 ms/div,
       así que la primera marca que cabe es 1 ms. */
    assert.ok(t >= 5e-4 && t <= 2e-3, 'base de tiempos rara: ' + t);
  });

  await test('un 555 cableado por sus patas 2, 6 y 7 cuenta como oscilador', () => {
    const c = con555Cableado();
    assert.equal(S.hayOscilador(c), true, 'el 555 cableado no se reconoció');
  });

  console.log('\n-- la ventana --');

  const host = env.doc.createElement('section');
  let circuito = conGenerador();
  const sc = S.createScope({ host, getCircuit: () => circuito });

  await test('se monta oculta, con su etiqueta, y sabe si está abierta', () => {
    assert.equal(sc.isOpen(), false, 'empieza abierta');
    const el = host.children[0];
    assert.ok(el, 'no colgó nada del anfitrión');
    assert.equal(el.className, 'osc');
    assert.equal(el.getAttribute('aria-label'), 'Osciloscopio');
    assert.equal(el.hidden, true);
  });

  await test('al abrirse pinta los selectores y mide', () => {
    assert.equal(sc.toggle(true), true);
    const el = host.children[0];
    assert.equal(el.hidden, false);
    const html = el.innerHTML;
    /* Los mandos que un osciloscopio tiene que tener. */
    for (const k of ['data-k="ch1"', 'data-k="ch2"', 'data-k="v1"', 'data-k="v2"', 'data-k="tdiv"']) {
      assert.ok(html.includes(k), 'falta el mando ' + k);
    }
    assert.ok(html.includes('osc-screen'), 'no hay pantalla');
    assert.ok(html.includes('osc-read'), 'no hay panel de lecturas');
    /* Y ha medido: hay traza. */
    const last = sc.last();
    assert.ok(last, 'no midió nada al abrirse');
    assert.ok(!last.error, 'la medida salió con error: ' + last.error);
    assert.ok(last.t && last.t.length > 1, 'la traza no tiene puntos');
  });

  await test('la lectura dice canal, V/div, pico a pico y media', () => {
    const el = host.children[0];
    const read = el.querySelector('.osc-read');
    const texto = read.innerHTML;
    assert.match(texto, /CH1/, 'la lectura no nombra el canal');
    assert.match(texto, /Vpp/, 'la lectura no da el pico a pico');
    assert.match(texto, /\/div/, 'la lectura no da los voltios por división');
  });

  await test('el trazado se pinta de verdad: hay trazos y texto en el lienzo', () => {
    const el = host.children[0];
    const cv = el.querySelector('.osc-screen');
    const ctx = cv.getContext('2d');
    const ops = ctx._llamadas.map(l => l.op);
    assert.ok(ops.includes('moveTo') && ops.includes('lineTo'), 'no se trazó ninguna línea');
    assert.ok(ops.includes('stroke'), 'no se pintó ningún trazo');
    const textos = ctx._llamadas.filter(l => l.op === 'fillText').map(l => String(l.args[0]));
    assert.ok(textos.some(t => /\/div$/.test(t)), 'no se escribió la base de tiempos en pantalla');
  });

  await test('cambiar de canal vuelve a medir con el nodo elegido', () => {
    const el = host.children[0];
    const antes = sc.last();
    el.fire('change', { target: { dataset: { k: 'ch2' }, value: '2' } });
    const despues = sc.last();
    assert.ok(despues, 'no volvió a medir');
    assert.notEqual(despues, antes, 'no rehizo la medida');
    /* Apagar el canal 2 (valor vacío) deja ese canal sin traza. */
    el.fire('change', { target: { dataset: { k: 'ch2' }, value: '' } });
    const apagado = sc.last();
    assert.equal(apagado.ch[1], null, 'el canal 2 apagado sigue teniendo traza');
  });

  await test('cambiar la base de tiempos a un valor fijo se respeta', () => {
    const el = host.children[0];
    el.fire('change', { target: { dataset: { k: 'tdiv' }, value: '0.001' } });
    const last = sc.last();
    assert.equal(last.tdiv, 0.001, 'no se quedó con la base de tiempos elegida');
  });

  await test('un cambio que no es de un mando se ignora', () => {
    const el = host.children[0];
    const antes = sc.last();
    el.fire('change', { target: { dataset: {}, value: 'x' } });
    assert.equal(sc.last(), antes, 'un cambio suelto volvió a medir');
  });

  await test('la × cierra la ventana', () => {
    const el = host.children[0];
    const x = el.querySelector('.osc-x');
    assert.ok(x, 'no hay botón de cerrar');
    el.fire('click', { target: x });
    assert.equal(sc.isOpen(), false, 'la × no cerró');
  });

  await test('refresh vuelve a montar los mandos si hay nodos nuevos', () => {
    sc.toggle(true);
    const el = host.children[0];
    el.innerHTML = 'sucio';
    sc.refresh();
    assert.ok(el.innerHTML.includes('osc-screen'), 'refresh no volvió a montar la ventana');
    /* Y cerrada no hace nada. */
    sc.toggle(false);
    el.innerHTML = 'sucio';
    sc.refresh();
    assert.equal(el.innerHTML, 'sucio', 'refresh trabajó con la ventana cerrada');
  });

  await test('si el circuito no se puede simular, lo dice EN LA PANTALLA', async () => {
    /* Un circuito sin tierra no se resuelve: el osciloscopio no puede
       callarse, porque el usuario se queda mirando una pantalla vacía. */
    const c = M.newCircuit();
    M.addComp(c, 'resistor', 0, 100, { value: 1e3 });
    circuito = c;
    sc.toggle(true);
    await tick(5);
    const el = host.children[0];
    const ctx = el.querySelector('.osc-screen').getContext('2d');
    const textos = ctx._llamadas.filter(l => l.op === 'fillText').map(l => String(l.args[0]));
    assert.ok(textos.some(t => /No se pudo simular/i.test(t)),
      'no avisó en pantalla: ' + textos.slice(-3).join(' | '));
    /* Y la lectura se vacía: no se dejan cifras de la medida anterior. */
    assert.equal(el.querySelector('.osc-read').innerHTML, '', 'quedaron lecturas viejas');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
