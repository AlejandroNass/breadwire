'use strict';

// Run: node --experimental-vm-modules tests/chip-symbols.test.js
//
// El símbolo esquemático de cada integrado. Lo que el usuario pidió:
// que un 74LS dibujado en el 2D o en el 3D aparezca en el plano con su
// esquemático predeterminado —la función dentro, las patas numeradas— y
// que ese símbolo diga la verdad de lo que el motor simula.
//
// Lo que se comprueba, y por qué:
//
//   1. Los 118 integrados del catálogo tienen familia y símbolo. Una
//      pieza sin familia saldría como una caja vacía con «IC» dentro.
//   2. La geometría no miente: ninguna pata se pinta dos veces en el
//      mismo punto (se solaparían y no habría forma de cablear una de
//      las dos) y todas caen dentro de la caja.
//   3. Las patas de señal tienen punto de conexión y las de
//      alimentación no: VCC y GND no se cablean.
//   4. Cada salida del símbolo es una salida de verdad: se sondea el
//      modelo con doce patrones y el conjunto tiene que coincidir.
//   5. El símbolo dibuja: cada unidad con salida tiene su compuerta o
//      su bloque en el centro.
//   6. Simula: NAND, XOR, el biestable 7474 y el contador 74161 dan la
//      tabla que dice el datasheet, leídos por las redes del plano.
//   7. El puente: el integrado del plano se monta en la placa y, al
//      borrarlo, se va con sus cables.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

async function run() {
  const C = await import(mod('circuit.js'));
  const S = await import(mod('chip-symbols.js'));
  const CAT = await import(mod('lab/catalog.js'));
  const L = await import(mod('lab/engine.js'));

  const ids = Object.keys(CAT.LAB_CHIPS);
  const meta = id => S.chipMeta(id);

  /* Los patrones con los que se sondea el modelo. Doce, no siete: un
     búfer de tres estados sólo enseña su salida con el habilitador en
     un valor concreto, y hay integrados cuyo único patrón útil es
     justamente el que falta. */
  const SEEDS = [0xFF, 0x00, 0x55, 0xAA, 0x33, 0x0F, 0xF0, 0x3C, 0xC3, 0x0B, 0xB0, 0x7F];

  function writtenPins(id) {
    const def = CAT.LAB_CHIPS[id];
    const union = new Set();
    for (const s of SEEDS) {
      const v = {};
      for (let p = 1; p <= def.pins; p++) v[p] = (s >> ((p - 1) % 8)) & 1;
      let out = {};
      try {
        out = def.outputs
          ? def.outputs(v, def.init ? def.init() : {})
          : def.eval(v, def.init ? def.init() : {}, { tick: 0, prev: {} });
      } catch (_) { out = {}; }
      for (const k of Object.keys(out || {})) union.add(Number(k));
    }
    return union;
  }

  /* ---------- 1 · todos tienen símbolo propio ---------- */
  test('el catálogo tiene 119 integrados y todos tienen símbolo', () => {
    assert.equal(ids.length, 119, 'son los 88 del catálogo, los 30 complementos y la PLA');
    const sin = ids.filter(id => !meta(id));
    assert.deepEqual(sin, [], 'ninguno se queda sin meta');
  });

  test('ningún integrado cae en la familia comodín', () => {
    const huerfanos = ids.filter(id => meta(id).family === 'generic');
    assert.deepEqual(huerfanos, [], 'todos están clasificados');
  });

  test('las 19 familias tienen al menos un integrado', () => {
    assert.equal(S.FAMILIES.length, 19, 'hay 19 familias');
    const usadas = new Set(ids.map(id => meta(id).family));
    const vacias = S.FAMILIES.filter(f => !usadas.has(f));
    assert.deepEqual(vacias, [], 'no hay familias muertas');
  });

  /* ---------- 2 · la geometría no miente ---------- */
  test('ninguna pata de señal se pinta dos veces en el mismo punto', () => {
    const choques = [];
    for (const id of ids) {
      const m = meta(id);
      const vistos = new Map();
      for (let p = 1; p <= m.pins; p++) {
        if (!S.chipConnectable(m, p)) continue;
        const k = `${m.pos[p].x}:${m.pos[p].y}`;
        if (vistos.has(k)) choques.push(`${id}: patas ${vistos.get(k)} y ${p} en ${k}`);
        vistos.set(k, p);
      }
    }
    assert.deepEqual(choques, [], 'cada pata tiene su sitio');
  });

  test('todas las patas caben dentro de la caja', () => {
    const fuera = [];
    for (const id of ids) {
      const m = meta(id);
      for (let p = 1; p <= m.pins; p++) {
        /* VCC, GND y las libres no son patas del dibujo: van escritas en
           el pie («GND 7 · VCC 14»), no colocadas en un borde. */
        if (!S.chipConnectable(m, p)) continue;
        const pt = m.pos[p];
        if (!pt) { fuera.push(`${id}: pata ${p} sin posición`); continue; }
        if (pt.y < 0 || pt.y > m.h) fuera.push(`${id}: pata ${p} fuera de alto (${pt.y}/${m.h})`);
        if (pt.x !== 0 && pt.x !== m.w) fuera.push(`${id}: pata ${p} no está en un borde (${pt.x})`);
      }
    }
    assert.deepEqual(fuera, [], 'ni una pata se escapa');
  });

  test('la caja tiene tamaño de símbolo, no de rectángulo vacío', () => {
    const raros = ids.filter(id => {
      const m = meta(id);
      return m.w < 100 || m.h < 60;
    });
    assert.deepEqual(raros, [], 'todos miden al menos 100×60');
  });

  /* ---------- 3 · qué se puede cablear ---------- */
  test('las patas de señal tienen punto de conexión y las de alimentación no', () => {
    const mal = [];
    for (const id of ids) {
      const m = meta(id);
      for (let p = 1; p <= m.pins; p++) {
        const señal = m.dirs[p] === 'in' || m.dirs[p] === 'out';
        const pt = m.conn[p];
        if (señal && !pt) mal.push(`${id}: pata ${p} de señal sin conexión`);
        if (señal && pt && Math.abs(pt.y - m.pos[p].y) > 0.01) mal.push(`${id}: pata ${p} descuadrada`);
        if (!señal && pt) mal.push(`${id}: pata ${p} de alimentación con conexión`);
      }
    }
    assert.deepEqual(mal, [], 'VCC, GND y las libres no se cablean');
  });

  test('VCC y GND existen en todos y no se confunden con una señal', () => {
    const mal = [];
    for (const id of ids) {
      const m = meta(id);
      const def = m.def;
      if (!def.vcc || !def.gnd) { mal.push(`${id}: sin VCC o sin GND`); continue; }
      if (m.dirs[def.vcc] !== 'pwr') mal.push(`${id}: la pata ${def.vcc} debería ser VCC`);
      if (m.dirs[def.gnd] !== 'pwr') mal.push(`${id}: la pata ${def.gnd} debería ser GND`);
      if (!m.foot.some(f => f.kind === 'vcc') || !m.foot.some(f => f.kind === 'gnd')) {
        mal.push(`${id}: el pie no nombra VCC/GND`);
      }
    }
    assert.deepEqual(mal, [], 'la alimentación se dibuja como pie');
  });

  /* ---------- 4 · el símbolo dice lo que simula ---------- */
  test('las salidas del símbolo son las que escribe el modelo', () => {
    const mal = [];
    for (const id of ids) {
      const m = meta(id);
      const sym = new Set(S.chipOutPins(m));
      const real = writtenPins(id);
      const faltan = [...sym].filter(p => !real.has(p));
      let sobran = [...real].filter(p => !sym.has(p));
      /* El 74245 es el único caso a propósito: sus ocho patas A son
         bidireccionales y el motor las simula como entradas (DIR alto =
         de A a B), así que el símbolo las dibuja entrando. */
      if (id === '74245') sobran = sobran.filter(p => p < 2 || p > 9);
      if (faltan.length) mal.push(`${id}: el modelo no escribe ${faltan.join(',')}`);
      if (sobran.length) mal.push(`${id}: el modelo escribe ${sobran.join(',')} y el símbolo no las pinta`);
    }
    assert.deepEqual(mal, [], 'símbolo y motor cuentan lo mismo');
  });

  test('las salidas se numeran sin huecos ni repeticiones', () => {
    const mal = [];
    for (const id of ids) {
      const m = meta(id);
      const outs = S.chipOutPins(m);
      const vistos = outs.map(p => S.chipOutIndex(m, p)).sort((a, b) => a - b);
      for (let i = 0; i < vistos.length; i++) {
        if (vistos[i] !== i) { mal.push(`${id}: índice ${vistos[i]} donde tocaba ${i}`); break; }
      }
      if (S.chipOutIndex(m, m.def.vcc) !== -1) mal.push(`${id}: VCC cuenta como salida`);
    }
    assert.deepEqual(mal, [], 'el índice de salida numera las redes');
  });

  /* ---------- 5 · el símbolo dibuja ---------- */
  test('cada integrado dibuja algo en el centro', () => {
    const vacios = ids.filter(id => !meta(id).art.length);
    assert.deepEqual(vacios, [], 'ni una caja vacía');
  });

  test('cada unidad con salida tiene su compuerta dibujada', () => {
    const mal = [];
    for (const id of ids) {
      const m = meta(id);
      if (m.family !== 'gate') continue;
      const conSalida = m.groups.filter(g => g.out).length;
      const formas = m.art.filter(a => a.k === 'path').length;
      /* Cada compuerta son al menos dos trazos (el cuerpo y el cable de
         salida); las negadas añaden el círculo. */
      if (formas < conSalida * 2) mal.push(`${id}: ${conSalida} unidades y sólo ${formas} trazos`);
      if (conSalida < 1) mal.push(`${id}: compuerta sin ninguna salida`);
    }
    assert.deepEqual(mal, [], 'la función se ve dentro');
  });

  test('los bloques (contador, registro, ALU…) se identifican dentro', () => {
    /* Hasta hoy toda familia sin compuertas llevaba su sigla escrita. Tres
       de ellas —desplazamiento, display y PLA— se identifican mejor con
       un dibujo (una flecha, un dígito, la rejilla) y en un bloque de
       42 px la sigla y el dibujo se pisan, así que llevan una cosa o la
       otra, nunca ninguna. */
    const CON_DIBUJO = new Set(['shift', 'display', 'pla', 'mono']);
    const mal = [];
    for (const id of ids) {
      const m = meta(id);
      if (m.family === 'gate' || m.family === 'buffer') continue;
      const trazos = m.art.filter(a => a.k === 'path').length;
      const llevaEtiqueta = m.art.some(a => a.k === 'label');
      if (CON_DIBUJO.has(m.family)) {
        /* La silueta más el dibujo de dentro: al menos dos trazos. */
        if (trazos < 2) mal.push(`${id}: ${m.family} sin dibujo propio`);
        if (llevaEtiqueta) mal.push(`${id}: ${m.family} con sigla y dibujo a la vez`);
      } else if (!llevaEtiqueta) {
        mal.push(`${id}: bloque sin etiqueta`);
      }
      if (!trazos) mal.push(`${id}: bloque sin forma`);
    }
    assert.deepEqual(mal, [], 'cada familia se reconoce de un vistazo');
  });

  /* ---------- 6 · simula lo que dice el datasheet ---------- */
  /* Un 74LS00 con sus patas 1 y 2 de entrada y la 3 de salida. */
  function nandFixture() {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0);
    const b = C.addInput(c, 'B', 0, 40);
    const y = C.addOutput(c, 'Y', 400, 20);
    const u = C.addChipComp(c, '7400', 200, 20);
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: u.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: u.id, pin: 1 });
    C.addWire(c, { comp: u.id, pin: 2 }, { comp: y.id, pin: 0 });
    return { c, u };
  }

  test('74LS00: la NAND del símbolo es la NAND que simula', () => {
    const { c } = nandFixture();
    const tabla = [[0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 0]];
    for (const [a, b, esperado] of tabla) {
      const r = C.outputsOf(c, { A: a, B: b });
      assert.equal(r.outputs.Y, esperado, `A=${a} B=${b}`);
    }
  });

  test('74LS86: el símbolo lleva ⊕ y la simulación da XOR', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0);
    const b = C.addInput(c, 'B', 0, 40);
    const y = C.addOutput(c, 'Y', 400, 20);
    const u = C.addChipComp(c, '7486', 200, 20);
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: u.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: u.id, pin: 1 });
    C.addWire(c, { comp: u.id, pin: 2 }, { comp: y.id, pin: 0 });
    assert.equal(meta('7486').gate, 'xor', 'el símbolo se dibuja como XOR');
    for (const [a1, b1, esperado] of [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]]) {
      assert.equal(C.outputsOf(c, { A: a1, B: b1 }).outputs.Y, esperado, `A=${a1} B=${b1}`);
    }
  });

  /* Un 74LS74: 1CLR(1), 1D(2), 1CLK(3), 1PRE(4), 1Q(5). */
  function ffFixture() {
    const c = C.newCircuit();
    const clk = C.addInput(c, 'CLK', 0, 0);
    const d = C.addInput(c, 'D', 0, 40);
    const clr = C.addInput(c, 'CLR', 0, 80);
    const q = C.addOutput(c, 'Q', 400, 20);
    const u = C.addChipComp(c, '7474', 200, 20);
    C.addWire(c, { comp: clk.id, pin: 0 }, { comp: u.id, pin: 2 });
    C.addWire(c, { comp: d.id, pin: 0 }, { comp: u.id, pin: 1 });
    C.addWire(c, { comp: clr.id, pin: 0 }, { comp: u.id, pin: 0 });
    C.addWire(c, { comp: u.id, pin: 4 }, { comp: q.id, pin: 0 });
    return { c, u };
  }

  test('74LS74: captura en el flanco, aguanta y se limpia con CLR', () => {
    const { c } = ffFixture();
    const q = inputs => C.outputsOf(c, inputs).outputs.Q;
    const paso = inputs => { C.advance(c, inputs); return q(inputs); };

    /* En reposo con el reloj bajo. El primer paso sólo fija el nivel:
       sin un «antes» no hay flanco que detectar. */
    assert.equal(paso({ CLK: 0, D: 1, CLR: 1 }), 0, 'en reposo Q=0');

    /* Flanco de subida con D=1: captura. */
    assert.equal(paso({ CLK: 1, D: 1, CLR: 1 }), 1, 'el flanco de subida mete el 1');

    /* Mientras CLK siga alto, D puede cambiar: Q no se mueve. */
    assert.equal(paso({ CLK: 1, D: 0, CLR: 1 }), 1, 'con el reloj alto no se recalcula');

    /* Baja, cambia D, sube: ahora captura el 0. */
    paso({ CLK: 0, D: 0, CLR: 1 });
    assert.equal(paso({ CLK: 1, D: 0, CLR: 1 }), 0, 'el segundo flanco mete el 0');

    /* CLR es asíncrono: borra con el reloj como esté, sin esperar flanco.
       Se aplica en el paso de simulación (`advance`), que es lo que corre
       en cada dibujo del plano; leer las salidas no cambia el estado. */
    paso({ CLK: 0, D: 1, CLR: 1 });
    assert.equal(paso({ CLK: 1, D: 1, CLR: 1 }), 1, 'vuelve a 1');
    assert.equal(paso({ CLK: 1, D: 1, CLR: 0 }), 0, 'CLR a 0 lo borra sin reloj');

    /* Y el botón «Reiniciar» lo deja como recién comprado. */
    C.resetStates(c);
    assert.equal(q({ CLK: 1, D: 1, CLR: 1 }), 0, 'resetStates lo devuelve a 0');
  });

  test('74LS161: cuenta en cada flanco y la salida se lee por la red', () => {
    const c = C.newCircuit();
    const clk = C.addInput(c, 'CLK', 0, 0);
    const u = C.addChipComp(c, '74161', 200, 20);
    /* QA es la pata 14; CLK la 2. */
    C.addWire(c, { comp: clk.id, pin: 0 }, { comp: u.id, pin: 1 });
    const qa = C.addOutput(c, 'QA', 400, 20);
    C.addWire(c, { comp: u.id, pin: 13 }, { comp: qa.id, pin: 0 });

    const cuenta = [];
    for (let i = 0; i < 6; i++) {
      C.advance(c, { CLK: 0 });
      C.advance(c, { CLK: 1 });
      cuenta.push(C.outputsOf(c, { CLK: 1 }).outputs.QA);
    }
    assert.deepEqual(cuenta, [1, 0, 1, 0, 1, 0], 'QA alterna un flanco sí y otro no');
  });

  /* ---------- 7 · el puente plano ⇄ placa ---------- */
  test('el integrado del plano se monta en la placa y se va con sus cables', () => {
    const c = C.newCircuit();
    const u = C.addChipComp(c, '7400', 200, 20);
    const lab = L.createLab();

    const primero = L.syncChips(lab, c);
    assert.equal(primero.added, 1, 'baja a la placa');
    const chip = lab.comps.find(x => x.kind === 'chip');
    assert.ok(chip, 'hay un integrado montado');
    assert.equal(chip.link, u.id, 'y está atado al del plano');
    assert.equal(chip.type, '7400', 'con su modelo');

    /* Repetir la sincronización no lo duplica. */
    assert.equal(L.syncChips(lab, c).added, 0, 'no se duplica');

    /* Un cable de la placa que toque el integrado. */
    const sw = L.addSwitch(lab, 'A');
    L.addWire(lab, { comp: sw.id, pin: 1 }, { comp: chip.id, pin: 1 });
    assert.ok(lab.wires.length > 0, 'el cable está tendido');

    /* Al borrarlo del plano, se va de la placa y el cable se va con él. */
    C.removeComp(c, u.id);
    const fuera = L.syncChips(lab, c);
    assert.equal(fuera.removed, 1, 'se va de la placa');
    assert.equal(lab.comps.filter(x => x.kind === 'chip').length, 0, 'no queda el integrado');
    assert.equal(lab.wires.length, 0, 'ni el cable que lo tocaba');
    assert.ok(lab.comps.some(x => x.kind === 'switch'), 'pero el interruptor sigue');
  });

  test('un integrado secuencial se reconoce como tal en las cuatro vistas', () => {
    const c = C.newCircuit();
    const ff = C.addChipComp(c, '7474', 100, 100);
    const nand = C.addChipComp(c, '7400', 300, 100);
    assert.equal(C.compSequential(ff), true, 'el biestable guarda estado');
    assert.equal(C.compSequential(nand), false, 'la NAND no');
    assert.equal(meta('7474').sequential, true, 'el símbolo lo sabe');
    assert.equal(meta('7400').sequential, false, 'y la NAND también lo sabe');
  });

  console.log('');
  console.log(`${passed} correctas, ${failed} fallidas`);
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
