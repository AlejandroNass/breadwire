'use strict';

// Run: node tests/ne555-symbol.test.js
//
// La pieza del 555 en el modelo y en el dibujo (plan 06 · N-17), sin navegador.
//
// El 555 ya tiene sus fórmulas probadas (`ne555.test.js`) y su biestable
// (`ne555-model.test.js`). Lo que faltaba era que **exista como pieza**: una
// entrada en `DEVICES` con ocho patas y un símbolo que las dibuje en el mismo
// orden. Sin eso, `buildNets` no puede sacar sus nodos y el transitorio no
// tiene nada que enchufar.
//
// Se comprueba:
//
//   · que el modelo dice 8 patas y el símbolo dibuja 8;
//   · que coinciden en número (si no, habría patas sin dibujar o al revés);
//   · que `pinsOf()` las enumera;
//   · que el símbolo se pinta sin reventar y lleva su «555» dentro;
//   · y que **está en la paleta**, que es lo que cambió al simular (antes
//     estaba fuera a propósito: una pieza que se pone y no hace nada es
//     peor que no poder ponerla).

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

(async () => {
  const { DEVICES, pinsOf } = await at('js/sim/model.js');
  const { SYM, symbolMarkup } = await at('js/sim/symbols.js');

  await test('el modelo tiene el 555 con ocho patas', () => {
    assert.ok(DEVICES.ne555, 'no está en DEVICES');
    assert.equal(DEVICES.ne555.pins, 8);
    assert.equal(DEVICES.ne555.prefix, 'U');
  });

  await test('el símbolo dibuja ocho patas', () => {
    assert.ok(SYM.ne555, 'no tiene símbolo');
    assert.equal(SYM.ne555.pins.length, 8, 'patas dibujadas: ' + SYM.ne555.pins.length);
  });

  await test('el modelo y el dibujo coinciden en el número de patas', () => {
    /* Si no coincidieran, habría patas del modelo sin dibujar (imposibles de
       cablear) o dibujadas que el modelo no conoce. */
    assert.equal(SYM.ne555.pins.length, DEVICES.ne555.pins);
  });

  await test('`pinsOf()` enumera las ocho', () => {
    const c = { id: 'x', type: 'ne555', ref: 'U1' };
    const p = pinsOf(c);
    assert.equal(p.length, 8, 'pinsOf: ' + JSON.stringify(p));
  });

  await test('el símbolo se pinta y lleva su «555»', () => {
    const svg = symbolMarkup({ id: 'x', type: 'ne555', ref: 'U1', rot: 0 });
    assert.ok(typeof svg === 'string' && svg.length > 50, 'debería devolver SVG');
    assert.ok(/555/.test(svg), 'no dice 555: ' + svg.slice(0, 80));
    /* Ocho terminales: ocho tramos de «lead» en el cuerpo. */
    const leads = (svg.match(/M-38|M28/g) || []).length;
    assert.equal(leads, 8, 'tramos de pata: ' + leads);
  });

  await test('las ocho patas no se solapan', () => {
    const vistas = new Set(SYM.ne555.pins.map(p => p.join(',')));
    assert.equal(vistas.size, 8, 'hay patas repetidas: ' + [...vistas].join(' '));
  });

  await test('la caja del símbolo envuelve a sus patas', () => {
    /* Las patas van de -38 a 38 en x y de -30 a 30 en y; la caja tiene que
       cubrir al menos el cuerpo, no las terminales. */
    const b = SYM.ne555.box;
    assert.ok(b.w >= 40 && b.h >= 60, JSON.stringify(b));
    assert.ok(b.x <= -20 && b.y <= -30, JSON.stringify(b));
  });

  await test('está en la paleta, que es lo que cambió al simular', () => {
    /* El 28 oct se cerró N-17 en modo comportamiento: el 555 ya oscila, así
       que se ofrece. Antes se comprobaba lo contrario —que no estuviera— y
       ese candado se cambia aquí, no se borra: si alguien lo saca de la
       paleta sin querer, esta prueba lo dice. */
    const app = fs.readFileSync(path.join(ROOT, 'js/sim/app.js'), 'utf8');
    const paleta = app.slice(app.indexOf('const PALETTE'), app.indexOf('function buildPalette'));
    assert.ok(/ne555/.test(paleta), 'el 555 no se ofrece en la paleta y ya simula');
    assert.ok(/group: 'Integrados'/.test(paleta), 'debería estar en su grupo, no suelto');
  });

  await test('sobrevive a guardar y cargar el circuito', async () => {
    /* `store.js` tiene una lista blanca de tipos y lo que no está en ella
       **se descarta al cargar, sin avisar**: el 555 se guardaba y
       desaparecía al recargar. Lo encontró una prueba de verdad, mirando la
       página, no el código. */
    const { sane } = await at('js/sim/store.js');
    const limpio = sane({
      comps: [
        { id: 'a', type: 'vsource', ref: 'V1', x: 100, y: 100, rot: 0, value: 9 },
        { id: 'b', type: 'ne555', ref: 'U1', x: 300, y: 100, rot: 0, value: 9 }
      ],
      wires: [], seq: {}
    });
    assert.ok(limpio, 'sane() rechazó el circuito entero');
    assert.ok(limpio.comps.some(c => c.type === 'ne555'), 'el 555 se perdió al cargar: ' + JSON.stringify(limpio.comps.map(c => c.type)));
  });

  await test('la pieza se puede crear como cualquier otra', async () => {
    const { newCircuit, addComp } = await at('js/sim/model.js');
    const c = newCircuit();
    const u = addComp(c, 'ne555', 100, 100);
    assert.equal(u.type, 'ne555');
    assert.equal(pinsOf(u).length, 8);
    assert.equal(c.comps.length, 1);
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  process.exit(failed ? 1 : 0);
})();
