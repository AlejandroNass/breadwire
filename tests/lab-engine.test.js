'use strict';

/* ============================================================
   breadwire · V3.07: el cableado pata a pata
   ------------------------------------------------------------
   Uso:  node tests/lab-engine.test.js

   Lo que se exige al motor del laboratorio, que es lo que hay debajo de
   todo lo demás:

     1. **Un cable une sus dos patas y nada más.** Ni una más.
     2. **VCC y GND son redes fijas**: la pata de alimentación de un
        integrado cae en ellas sin que nadie la cablee.
     3. **El union-find es correcto**: con **100 circuitos aleatorios**
        (semilla fija) se compara la partición que da el motor con una
        calculada aquí a mano, pata por pata. Si el motor une de más o de
        menos, se ve en el par exacto.
     4. **Cables encadenados**: a—b y b—c dejan a los tres en la misma red.
     5. **Un cable de una pata a sí misma** no rompe nada ni inventa redes.

   La partición se compara como tal: dos patas están juntas para el motor
   si y sólo si lo están para la cuenta de aquí. No se comparan nombres de
   red (`N1`, `N2`…): el nombre es lo de menos y cambia con el orden.
   ============================================================ */

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

(async () => {
  const E = await at('js/digital/lab/engine.js');

  console.log('Cableado del laboratorio (V3.07)');

  const cable = (lab, a, pa, b, pb) => E.addWire(lab, { comp: a, pin: pa }, { comp: b, pin: pb });

  await test('un cable une sus dos patas y nada más', () => {
    const lab = E.createLab();
    const a = E.addSwitch(lab, 'A'), b = E.addSwitch(lab, 'B');
    const c = E.addSwitch(lab, 'C'), d = E.addSwitch(lab, 'D');
    cable(lab, a.id, 1, b.id, 1);
    const { netOf, nets } = E.buildNets(lab);
    assert.strictEqual(netOf(a.id, 1), netOf(b.id, 1), 'el cable no unió A y B');
    assert.notStrictEqual(netOf(a.id, 1), netOf(c.id, 1), 'C se coló en la red de A');
    assert.notStrictEqual(netOf(a.id, 1), netOf(d.id, 1), 'D se coló en la red de A');
    assert.notStrictEqual(netOf(c.id, 1), netOf(d.id, 1), 'C y D comparten red sin cable');
    assert.strictEqual(nets.size, 3, `hay ${nets.size} redes y deberían ser 3`);
  });

  await test('VCC y GND son redes fijas, sin cablearlas', () => {
    const lab = E.createLab();
    const u = E.addChip(lab, '7400');
    const vcc = E.addVcc(lab), gnd = E.addGnd(lab);
    const { netOf } = E.buildNets(lab);
    const def = E.chipDef('7400');
    assert.strictEqual(netOf(u.id, def.vcc), 'VCC', 'la pata de VCC del integrado no está en VCC');
    assert.strictEqual(netOf(u.id, def.gnd), 'GND', 'la pata de GND del integrado no está en GND');
    assert.strictEqual(netOf(vcc.id, 1), 'VCC', 'la fuente de VCC no está en VCC');
    assert.strictEqual(netOf(gnd.id, 1), 'GND', 'la masa no está en GND');
    /* Y una entrada cualquiera no cae en ninguna de las dos. */
    assert.ok(!['VCC', 'GND'].includes(netOf(u.id, 1)), 'una entrada acabó en alimentación');
  });

  await test('cables encadenados: a—b y b—c dejan a los tres juntos', () => {
    const lab = E.createLab();
    const a = E.addSwitch(lab, 'A'), b = E.addSwitch(lab, 'B'), c = E.addSwitch(lab, 'C');
    cable(lab, a.id, 1, b.id, 1);
    cable(lab, b.id, 1, c.id, 1);
    const { netOf } = E.buildNets(lab);
    assert.strictEqual(netOf(a.id, 1), netOf(c.id, 1), 'a y c no quedaron unidos por b');
  });

  await test('un cable de una pata a sí misma no inventa nada', () => {
    const lab = E.createLab();
    const a = E.addSwitch(lab, 'A');
    cable(lab, a.id, 1, a.id, 1);
    const { netOf, nets } = E.buildNets(lab);
    assert.strictEqual(nets.size, 1, `quedaron ${nets.size} redes`);
    assert.strictEqual(netOf(a.id, 1), netOf(a.id, 1), 'la pata no está consigo misma');
  });

  await test('el union-find coincide con la cuenta a mano en 100 circuitos', () => {
    const rand = mulberry32(20261031);
    const fallos = [];
    let patasComparadas = 0, cablesTotales = 0, conVariasRedes = 0;

    for (let caso = 0; caso < 100; caso++) {
      const lab = E.createLab();
      const piezas = [];
      const n = 6 + ((rand() * 8) | 0);
      for (let i = 0; i < n; i++) {
        const tipo = rand();
        if (tipo < 0.55) piezas.push(E.addSwitch(lab, 'S' + i).id);
        else if (tipo < 0.8) piezas.push(E.addLed(lab, 'L' + i).id);
        else if (tipo < 0.9) piezas.push(E.addVcc(lab).id);
        else piezas.push(E.addGnd(lab).id);
      }
      const m = 4 + ((rand() * 10) | 0);
      for (let k = 0; k < m; k++) {
        const a = piezas[(rand() * piezas.length) | 0];
        const b = piezas[(rand() * piezas.length) | 0];
        cable(lab, a, 1, b, 1);
        cablesTotales++;
      }

      /* La cuenta de aquí: union-find sobre patas, más VCC y GND fijos. */
      const padre = new Map();
      const halla = x => {
        if (!padre.has(x)) padre.set(x, x);
        let r = x;
        while (padre.get(r) !== r) r = padre.get(r);
        while (padre.get(x) !== r) { const s = padre.get(x); padre.set(x, r); x = s; }
        return r;
      };
      const une = (x, y) => { const rx = halla(x), ry = halla(y); if (rx !== ry) padre.set(rx, ry); };
      for (const id of piezas) halla(id + ':1');
      for (const w of lab.wires) une(w.a.comp + ':' + w.a.pin, w.b.comp + ':' + w.b.pin);
      for (const c of lab.comps) {
        if (c.kind === 'vcc') une(c.id + ':1', 'VCC');
        if (c.kind === 'gnd') une(c.id + ':' + 1, 'GND');
      }

      const { netOf, nets } = E.buildNets(lab);
      if (nets.size > 1) conVariasRedes++;
      /* La partición: dos patas juntas para el motor si y sólo si lo están
         en la cuenta. Se compara por raíz, no por nombre de red. */
      const raizMotor = new Map();
      for (const id of piezas) {
        const net = netOf(id, 1);
        if (!raizMotor.has(net)) raizMotor.set(net, []);
        raizMotor.get(net).push(id);
      }
      for (let i = 0; i < piezas.length; i++) {
        for (let j = i + 1; j < piezas.length; j++) {
          const juntosMotor = netOf(piezas[i], 1) === netOf(piezas[j], 1);
          const juntosCuenta = halla(piezas[i] + ':1') === halla(piezas[j] + ':1');
          patasComparadas++;
          if (juntosMotor !== juntosCuenta) {
            fallos.push(`caso ${caso}: ${piezas[i]} y ${piezas[j]} — motor ${juntosMotor ? 'junta' : 'separa'}, la cuenta ${juntosCuenta ? 'junta' : 'separa'}`);
          }
        }
      }
    }
    assert.deepStrictEqual(fallos.slice(0, 6), [], fallos.slice(0, 6).join('\n         '));
    /* Que la comparación no sea la de «todo unido con todo»: si casi todos
       los casos acabaran en una sola red, comparar la partición no diría
       nada. Se exige variedad, y se dice cuánta. */
    assert.ok(conVariasRedes >= 70,
      `sólo ${conVariasRedes} de 100 circuitos tienen más de una red: la comparación no mira nada`);
    console.log(`         100 circuitos · ${cablesTotales} cables · ${patasComparadas} pares comparados · ${conVariasRedes} con varias redes`);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
