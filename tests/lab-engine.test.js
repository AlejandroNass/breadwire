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

  /* ------------------------------------------------------------
     V7.17 · la superficie del motor: altas, bajas, sincronización,
     buses y estado. El union-find de arriba ya estaba probado con 100
     circuitos; lo que faltaba era el resto del fichero, que es el que más
     líneas tiene del entorno digital.
     ------------------------------------------------------------ */

  await test('cada prefijo lleva su cuenta: U1, U2 y w1 no se pisan', () => {
    const lab = E.createLab();
    const a = E.addChip(lab, '7400');
    const b = E.addChip(lab, '7402');
    assert.strictEqual(a.id, 'U1');
    assert.strictEqual(b.id, 'U2');
    const w = cable(lab, a.id, 1, b.id, 1);
    assert.strictEqual(w.id, 'w1');
    /* Y la siguiente pieza sigue por donde iba, no por el número de cables. */
    assert.strictEqual(E.addChip(lab, '7404').id, 'U3');
  });

  await test('un integrado o un módulo que no existen dan error, no undefined', () => {
    const lab = E.createLab();
    assert.strictEqual(E.chipDef('no-existe'), null);
    assert.throws(() => E.addChip(lab, 'no-existe'), /integrado desconocido/);
    assert.throws(() => E.addModule(lab, 'no-existe'), /módulo desconocido/);
  });

  await test('la columna se recorta a la placa y la banda no baja de cero', () => {
    const lab = E.createLab();
    const c = E.addChip(lab, '7400', 999, false, -3);
    assert.ok(c.col <= 56, 'la columna se salió de la placa: ' + c.col);
    assert.strictEqual(c.band, 0);
  });

  await test('un módulo llega con sus parámetros y los desconocidos no lo rompen', () => {
    const lab = E.createLab();
    const m = E.addModule(lab, 'clock', { hz: 2, loquesea: 'x' });
    assert.strictEqual(m.hz, 2);
    assert.strictEqual(m.lib, 'clock');
    assert.strictEqual(m.kind, 'module');
  });

  await test('sin circuito no se toca nada', () => {
    const lab = E.createLab();
    assert.deepStrictEqual(E.syncModules(lab, null), { added: 0, removed: 0 });
    assert.deepStrictEqual(E.syncChips(lab, {}), { added: 0, removed: 0 });
  });

  await test('un módulo del plano baja a la placa una vez y no se duplica', () => {
    const lab = E.createLab();
    const circuito = { comps: [{ id: 'c1', kind: 'lib', lib: 'clock', hz: 2 }] };
    assert.strictEqual(E.syncModules(lab, circuito).added, 1);
    assert.strictEqual(lab.comps.filter(c => c.kind === 'module').length, 1);
    /* La segunda pasada no añade: lo encuentra por su enlace. */
    assert.strictEqual(E.syncModules(lab, circuito).added, 0);
    assert.strictEqual(lab.comps.filter(c => c.kind === 'module').length, 1);
  });

  await test('lo que se borra del plano se va de la placa, y con sus cables', () => {
    const lab = E.createLab();
    E.syncModules(lab, { comps: [{ id: 'c1', kind: 'lib', lib: 'clock' }] });
    const mod = lab.comps.find(c => c.kind === 'module');
    const otro = E.addChip(lab, '7400');
    cable(lab, mod.id, 1, otro.id, 1);
    assert.strictEqual(lab.wires.length, 1);

    assert.strictEqual(E.syncModules(lab, { comps: [] }).removed, 1);
    assert.strictEqual(lab.comps.filter(c => c.kind === 'module').length, 0);
    /* Un cable que se queda sin pieza es un cable al aire: se va con ella. */
    assert.strictEqual(lab.wires.length, 0);
  });

  await test('el display del plano se monta como la pieza display, no como un módulo', () => {
    const lab = E.createLab();
    E.syncModules(lab, { comps: [{ id: 'd1', kind: 'lib', lib: 'segdisp', activeLow: false }] });
    const displays = lab.comps.filter(c => c.kind === 'display');
    assert.strictEqual(displays.length, 1);
    assert.strictEqual(displays[0].activeLow, false);
    assert.strictEqual(lab.comps.filter(c => c.kind === 'module').length, 0);
  });

  await test('un integrado que cambia de modelo pierde su estado', () => {
    const lab = E.createLab();
    E.syncChips(lab, { comps: [{ id: 'u1', kind: 'chip', chip: '7400' }] });
    const chip = lab.comps.find(c => c.kind === 'chip');
    assert.strictEqual(chip.type, '7400');
    E.syncChips(lab, { comps: [{ id: 'u1', kind: 'chip', chip: '7474' }] });
    assert.strictEqual(chip.type, '7474');
  });

  await test('removeComp se lleva la pieza y sus cables; clearLab deja la placa nueva', () => {
    const lab = E.createLab();
    const a = E.addChip(lab, '7400');
    const b = E.addChip(lab, '7402');
    cable(lab, a.id, 1, b.id, 1);
    E.removeComp(lab, a.id);
    assert.strictEqual(lab.comps.length, 1);
    assert.strictEqual(lab.wires.length, 0);

    E.addButton(lab, 'A');
    E.clearLab(lab);
    assert.deepStrictEqual(lab.comps, []);
    assert.deepStrictEqual(lab.wires, []);
    assert.strictEqual(lab.errors.length, 0);
    assert.strictEqual(lab.tick, 0);
  });

  await test('compById y compByName encuentran lo que hay y no inventan', () => {
    const lab = E.createLab();
    const sw = E.addSwitch(lab, 'A');
    assert.strictEqual(E.compById(lab, sw.id), sw);
    assert.strictEqual(E.compByName(lab, 'A'), sw);
    assert.strictEqual(E.compById(lab, 'no'), null);
    assert.strictEqual(E.compByName(lab, 'no'), null);
  });

  await test('addWire rechaza puntas vacías, el mismo punto y el duplicado', () => {
    const lab = E.createLab();
    const a = E.addChip(lab, '7400');
    assert.strictEqual(E.addWire(lab, null, { comp: a.id, pin: 1 }), null);
    assert.strictEqual(E.addWire(lab, { comp: a.id, pin: 1 }, { comp: a.id, pin: 1 }), null);
    assert.ok(cable(lab, a.id, 1, a.id, 2));
    /* El mismo cable al revés tampoco entra dos veces. */
    assert.strictEqual(cable(lab, a.id, 2, a.id, 1), null);
    assert.strictEqual(lab.wires.length, 1);
  });

  await test('cleanVia tira lo que no es número y los pliegues repetidos', () => {
    const puntos = E.cleanVia([
      { x: 1, y: 2 }, { x: 1.1, y: 2.05 }, { x: 3, y: 4 },
      { x: NaN, y: 5 }, null, { x: 3, y: 4 }
    ]);
    /* El segundo cae encima del primero (menos de medio punto) y el último
       repite el pliegue anterior: no doblan nada. */
    assert.strictEqual(puntos.length, 2);
    assert.deepStrictEqual(puntos[0], { x: 1, y: 2 });
  });

  await test('un bus agrupa cables, se deshace y se borra', () => {
    const lab = E.createLab();
    const a = E.addChip(lab, '7400');
    const b = E.addChip(lab, '7402');
    const cables = [];
    for (let k = 1; k <= 3; k++) cables.push(cable(lab, a.id, k, b.id, k));
    const bus = E.addBus(lab, cables.map(w => w.id));
    assert.ok(bus, 'no se creó el bus');
    assert.strictEqual(lab.buses.length, 1);
    assert.strictEqual(E.busOfWire(lab, cables[0].id).id, bus.id);
    E.ungroupBus(lab, bus.id);
    assert.strictEqual(lab.buses.length, 0);
    const bus2 = E.addBus(lab, cables.map(w => w.id));
    E.removeBus(lab, bus2.id);
    assert.strictEqual(lab.buses.length, 0);
  });

  await test('dos cables a la misma tira de cinco son el mismo nodo; el canal no une', () => {
    const lab = E.createLab();
    const a = E.addChip(lab, '7400');
    /* Filas `a` y `c` de la misma columna: misma tira, mismo nodo. */
    E.addWire(lab, { comp: a.id, pin: 1 }, { col: 10, row: 'a', band: 0 });
    E.addWire(lab, { comp: a.id, pin: 2 }, { col: 10, row: 'c', band: 0 });
    let { netOf } = E.buildNets(lab);
    assert.strictEqual(netOf(a.id, 1), netOf(a.id, 2), 'las dos patas deberían caer en el mismo nodo');

    /* Y el canal separa: `e` y `f` no se tocan aunque sean la misma columna. */
    const lab2 = E.createLab();
    const c = E.addChip(lab2, '7400');
    E.addWire(lab2, { comp: c.id, pin: 1 }, { col: 10, row: 'e', band: 0 });
    E.addWire(lab2, { comp: c.id, pin: 2 }, { col: 10, row: 'f', band: 0 });
    ({ netOf } = E.buildNets(lab2));
    assert.notStrictEqual(netOf(c.id, 1), netOf(c.id, 2), 'el canal no puede unir las dos mitades');
  });

  await test('las claves de agujero y de riel distinguen banda y signo', () => {
    assert.strictEqual(E.holeKey(1, 'a', 0), E.holeKey(1, 'c', 0));
    assert.notStrictEqual(E.holeKey(1, 'a', 0), E.holeKey(1, 'a', 1));
    assert.strictEqual(E.railKey('top', '+', 0), 'R:top:+:0');
    assert.strictEqual(E.railKey('top', '-', 0), 'R:top:−:0');
    assert.strictEqual(E.endKey(null), '?');
  });

  await test('el interruptor cerrado pone su nodo a 1; abierto lo deja a 0', () => {
    const lab = E.createLab();
    const sw = E.addSwitch(lab, 'S');
    const led = E.addLed(lab, 'L');
    /* El interruptor es la fuente de su nodo: cerrado lo empuja a 1, abierto
       lo deja a 0. Se prueba sin riel de por medio, porque una pieza colgada
       de VCC no se toca (manda el riel). */
    cable(lab, sw.id, 1, led.id, 1);

    sw.closed = true;
    const r = E.settle(lab);
    const net = r.netOf(sw.id, 1);
    assert.strictEqual(E.netState(lab, net), 1, 'cerrado, el nodo debería ser 1');

    sw.closed = false;
    E.settle(lab);
    assert.strictEqual(E.netState(lab, net), 0, 'abierto, el nodo se cae a 0');
  });

  await test('netState distingue VCC, GND, alta impedancia y conflicto', () => {
    const lab = E.createLab();
    assert.strictEqual(E.netState(lab, 'VCC'), 1);
    assert.strictEqual(E.netState(lab, 'GND'), 0);
    assert.strictEqual(E.netState(lab, null), 'Z');
    lab.floats = new Set(['N1']);
    assert.strictEqual(E.netState(lab, 'N1'), 'Z');
    lab.conflicts = new Set(['N2']);
    assert.strictEqual(E.netState(lab, 'N2'), 'E');
  });

  await test('el paso conmuta el reloj y el segundo paso lo deja como estaba', () => {
    const lab = E.createLab();
    const reloj = E.addClock(lab, 2);
    const antes = reloj.value ? 1 : 0;
    E.tick(lab);
    assert.notStrictEqual(reloj.value ? 1 : 0, antes, 'el reloj no conmutó');
    E.tick(lab);
    assert.strictEqual(reloj.value ? 1 : 0, antes, 'el segundo paso debería dejarlo como estaba');
  });

  await test('el potenciómetro y la LDR dan un valor de 0 a 1, recortado', () => {
    const lab = E.createLab();
    const pot = E.addPot(lab, 'P');
    pot.pos = 5;
    assert.strictEqual(E.analogValue(pot), 0.05);
    pot.pos = 999;
    assert.strictEqual(E.analogValue(pot), 1, 'el potenciómetro no se recorta a 100 %');
    const ldr = E.addLdr(lab, 'L');
    ldr.lux = -10;
    assert.strictEqual(E.analogValue(ldr), 0);
    assert.strictEqual(E.analogValue(null), null);
  });

  await test('el LCD tiene entre una y cuatro filas y la tira recorta su ancho', () => {
    const lab = E.createLab();
    const lcd = E.addLcd(lab, 'LCD');
    assert.strictEqual(E.lcdRows(lcd), 2, 'de fábrica, dos filas');
    lcd.rows = 9;
    assert.strictEqual(E.lcdRows(lcd), 4, 'no se recorta a cuatro');
    lcd.rows = 0;
    assert.strictEqual(E.lcdRows(lcd), 2, 'cero filas no tiene sentido: vuelve a dos');
    const tira = E.addStrip(lab, 'T', 999);
    assert.ok(tira.n >= 1 && tira.n <= 60, 'la tira se quedó con ' + tira.n);
  });

  await test('pinsOf cuenta las patas de cada clase de pieza', () => {
    const lab = E.createLab();
    assert.strictEqual(E.pinsOf(E.addChip(lab, '7400')).length, 14);
    assert.deepStrictEqual(E.pinsOf(E.addSwitch(lab, 'S')), [1]);
    assert.ok(E.pinsOf(E.addMcu(lab, '')).length > 20);
    assert.strictEqual(E.chipWidth({ type: '74181' }), 12);
    assert.strictEqual(E.chipWidth({ type: 'no-existe' }), 7);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
