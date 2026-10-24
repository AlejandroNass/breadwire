'use strict';

// Run: node tests/guide.test.js
//
// La guía de montaje del entorno digital: los pasos NO se escriben a
// mano, se deducen del montaje (`js/digital/guide.js`). Eso es lo que se
// comprueba aquí, sin navegador:
//
//   · el orden es el de un montaje de verdad —integrados, piezas de las
//     tiras, cables y comprobación final—;
//   · los integrados anchos van primero, para que quepan;
//   · cada cable del montaje es exactamente un paso, ni uno más ni uno
//     menos, y con su red;
//   · las etiquetas nombran las patas como el datasheet, no «pata 3» a
//     secas;
//   · una placa vacía no inventa pasos.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = file => import(pathToFileURL(path.join(ROOT, file)).href);

let passed = 0;
let failed = 0;
const fails = [];
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; fails.push([name, e && e.message]); console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const G = await at('js/digital/guide.js');
  /* Las etiquetas se traducen con `t()`; en Node el idioma por defecto es
     el inglés, así que lo esperado se compone con el mismo `t()` en vez
     de escribir la frase a mano: lo que se prueba es el número, no la
     lengua. */
  const I = await at('js/i18n.js');

  /* Un montaje con las tres clases de paso: integrado, piezas de tira y
     cables. `settle()` es quien reparte las redes, así que va antes de
     pedir la guía —igual que en la aplicación, que lo hace en `recalc`. */
  const makeLab = () => {
    const lab = E.createLab();
    const u = E.addChip(lab, '7408', 4, true);
    const vcc = E.addVcc(lab);
    const a = E.addSwitch(lab, 'A');
    const b = E.addSwitch(lab, 'B');
    const led = E.addLed(lab, 'Y0');
    E.addWire(lab, { comp: a.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: b.id, pin: 1 }, { comp: u.id, pin: 2 });
    E.addWire(lab, { comp: u.id, pin: 3 }, { comp: led.id, pin: 1 });
    E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: u.id, pin: 14 });
    E.settle(lab);
    return { lab, u, vcc, a, b, led };
  };

  const { lab } = makeLab();
  const { steps } = G.buildGuide(lab);

  test('una placa vacía no tiene pasos', () => {
    const vacia = E.createLab();
    E.settle(vacia);
    assert.deepEqual(G.buildGuide(vacia).steps, []);
  });

  test('el montaje produce pasos', () => {
    assert.ok(steps.length >= 6, 'sólo ' + steps.length + ' pasos');
  });

  test('el orden es: integrados, piezas, cables y final', () => {
    const kinds = steps.map(s => s.kind);
    const firstPart = kinds.indexOf('part');
    const firstWire = kinds.indexOf('wire');
    const done = kinds.indexOf('done');
    assert.ok(kinds[0] === 'chip', 'no empieza por el integrado: ' + kinds.join(','));
    assert.ok(firstPart > 0, 'no hay pasos de piezas');
    assert.ok(firstWire > firstPart, 'los cables no van después de las piezas');
    assert.equal(done, kinds.length - 1, 'la comprobación final no cierra la lista');
    /* Y no hay ninguna colocación después del primer cable. */
    for (let i = firstWire; i < done; i++) {
      assert.equal(kinds[i], 'wire', 'hay un paso de colocación entre los cables: ' + kinds[i]);
    }
  });

  test('cada cable es un paso, con su red', () => {
    const wires = steps.filter(s => s.kind === 'wire');
    assert.equal(wires.length, lab.wires.length, 'cables del montaje: ' + lab.wires.length);
    const nets = new Set(wires.map(s => s.net));
    assert.equal(nets.size, wires.length, 'dos pasos comparten red');
    for (const s of wires) assert.ok(s.net, 'un paso de cable se quedó sin red');
  });

  test('los pasos de colocación marcan el integrado', () => {
    const chip = steps.find(s => s.kind === 'chip');
    assert.ok(chip && chip.select, 'el paso del integrado no lo marca');
    assert.equal(chip.select, lab.comps.find(c => c.kind === 'chip').id);
  });

  test('todos los pasos se pueden leer', () => {
    for (const s of steps) {
      assert.ok(typeof s.label === 'string' && s.label.length > 8, 'paso sin etiqueta: ' + s.kind);
    }
  });

  test('los integrados anchos van primero', () => {
    const lab2 = E.createLab();
    E.addChip(lab2, '7400', 2, true);          /* DIP-14: 7 columnas */
    E.addChip(lab2, '74181', 20, true);        /* DIP-24: 12 columnas */
    E.settle(lab2);
    const chips = G.buildGuide(lab2).steps.filter(s => s.kind === 'chip');
    assert.equal(chips.length, 2);
    assert.ok(/74LS181/.test(chips[0].label), 'el 74181 no va primero: ' + chips[0].label);
  });

  /* ---------- cómo se llaman las patas ---------- */
  test('la pata de un integrado se llama como en el datasheet', () => {
    const { u } = makeLab();
    /* El 7408 es un cuádruple AND de 2 entradas: la pata 1 es 1A y la 3
       es 1Y. Se comprueba la DOS, porque `pinNames` va indexado por
       número de pata y un desfase de uno devolvería la de al lado. */
    assert.ok(/1A/.test(G.pinLabel(lab, u.id, 1)), 'pata 1: ' + G.pinLabel(lab, u.id, 1));
    assert.ok(/1Y/.test(G.pinLabel(lab, u.id, 3)), 'pata 3: ' + G.pinLabel(lab, u.id, 3));
    /* VCC no es una señal pero se nombra igual de bien. */
    assert.ok(/VCC/.test(G.pinLabel(lab, u.id, 14)), 'pata 14: ' + G.pinLabel(lab, u.id, 14));
  });

  test('la pata del visualizador es su segmento', () => {
    const lab3 = E.createLab();
    const d = E.addDisplay(lab3);
    E.settle(lab3);
    assert.ok(/a/.test(G.pinLabel(lab3, d.id, 1)));
    assert.ok(/dp/.test(G.pinLabel(lab3, d.id, 8)));
  });

  test('una pieza de la tira se llama por su nombre', () => {
    const { a } = makeLab();
    assert.equal(G.pinLabel(lab, a.id, 1), 'A');
  });

  test('y una pata que no existe no rompe nada', () => {
    const { u } = makeLab();
    assert.ok(typeof G.pinLabel(lab, u.id, 99) === 'string');
    assert.ok(typeof G.pinLabel(lab, 'no-existe', 1) === 'string');
  });

  /* ---------- el contador ---------- */
  test('el contador dice el paso en el que se está', () => {
    assert.equal(G.stepCounter(0, 10), I.t('Paso {i} de {n}', { i: 1, n: 10 }));
    assert.equal(G.stepCounter(9, 10), I.t('Paso {i} de {n}', { i: 10, n: 10 }));
    /* Fuera de rango no se sale de la lista. */
    assert.equal(G.stepCounter(99, 10), I.t('Paso {i} de {n}', { i: 10, n: 10 }));
  });

  /* ---------- el montaje de verdad del 7447 ---------- */
  test('el 7447 con su display da una guía completa', () => {
    const lab4 = E.createLab();
    const u = E.addChip(lab4, '7447', 4, true);
    const d = E.addDisplay(lab4);
    for (const p of [7, 1, 2, 6]) {
      const s = E.addSwitch(lab4);
      E.addWire(lab4, { comp: s.id, pin: 1 }, { comp: u.id, pin: p });
    }
    [13, 12, 11, 10, 9, 15, 14].forEach((p, i) =>
      E.addWire(lab4, { comp: u.id, pin: p }, { comp: d.id, pin: i + 1 }));
    E.settle(lab4);
    const st = G.buildGuide(lab4).steps;
    /* 1 integrado + 1 display + 4 interruptores + 11 cables + final. */
    assert.equal(st.filter(s => s.kind === 'chip').length, 1);
    assert.equal(st.filter(s => s.kind === 'part').length, 5);
    assert.equal(st.filter(s => s.kind === 'wire').length, 11);
    assert.equal(st.filter(s => s.kind === 'done').length, 1);
    /* El paso del display existe y es el suyo. */
    assert.ok(st.some(s => s.kind === 'part' && s.comp === d.id), 'no hay paso del visualizador');
    /* Y los cables del 7447 al display nombran segmentos. */
    assert.ok(st.some(s => s.kind === 'wire' && /\(a\)|\(b\)|\(c\)/.test(s.label)),
      'ningún cable del display nombra un segmento');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) {
    console.log('\nFallos:');
    for (const [n, m] of fails) console.log('  · ' + n + ': ' + m);
    process.exit(1);
  }
})();
