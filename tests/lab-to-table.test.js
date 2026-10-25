'use strict';

// Run: node --experimental-vm-modules tests/lab-to-table.test.js
//
// La prueba que faltaba: **los 105 integrados, montados en la placa,
// pasados al esquemático y de ahí a la tabla de verdad**, y la tabla del
// plano comparada fila a fila contra lo que hace el motor de la placa.
//
// Es el camino que pide el usuario: «si los conecto en 2D o 3D, me sale
// el esquemático y la tabla de verdad bien». Aquí se comprueba de verdad,
// pieza por pieza:
//
//   · el integrado llega al plano con TODAS sus patas (ninguna se pierde
//     por el camino) y el mismo número de entradas y salidas;
//   · los interruptores de la placa son las variables A, B, C… en orden;
//   · cada LED es una salida Y0, Y1… y la tabla del plano coincide con la
//     placa en las 2^n filas.
//
// Los integrados con más de seis entradas no caben en una tabla (la
// interfaz admite A..F): las patas que sobran se atan a GND —que es lo
// que se hace en un banco de pruebas— y así las dos simulaciones ven lo
// mismo. Los secuenciales no tienen tabla (la tabla no guarda estado) y
// aquí sólo se comprueba que su esquemático sale con las patas bien.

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

/* Seis variables es el tope de la tabla (A..F). */
const MAX_VARS = 6;
/* Siete salidas es el tope (Y0..Y6). */
const MAX_OUTS = 7;

async function run() {
  const E = await at('js/digital/lab/engine.js');
  const C = await at('js/digital/circuit.js');
  const S = await at('js/digital/chip-symbols.js');
  const T = await at('js/digital/lab/tocircuit.js');
  const CAT = await at('js/digital/lab/catalog.js');

  const types = Object.keys(CAT.LAB_CHIPS).sort();
  assert.ok(types.length >= 105, 'el catálogo tiene al menos 105 piezas: ' + types.length);

  /* Monta un integrado con lo que se pueda: interruptores en las primeras
     entradas, GND en las que sobran, LED en las primeras salidas. */
  function mount(type) {
    const meta = S.chipMeta(type);
    if (!meta) return null;
    const ins = [];
    const outs = [];
    for (let p = 1; p <= meta.pins; p++) {
      if (meta.dirs[p] === 'in') ins.push(p);
      else if (meta.dirs[p] === 'out') outs.push(p);
    }
    const lab = E.createLab();
    const u = E.addChip(lab, type, 4, true);
    const sw = [];
    const leds = [];
    for (const p of ins.slice(0, MAX_VARS)) {
      const s = E.addSwitch(lab);
      E.addWire(lab, { comp: s.id, pin: 1 }, { comp: u.id, pin: p });
      sw.push(s);
    }
    const extra = ins.slice(MAX_VARS);
    if (extra.length) {
      /* A VCC, no a GND: en el plano una pata al aire vale 1 (TTL de
         verdad), así que las que sobran se atan alto para que las dos
         simulaciones vean lo mismo. */
      const v = E.addVcc(lab);
      for (const p of extra) E.addWire(lab, { comp: v.id, pin: 1 }, { comp: u.id, pin: p });
    }
    for (const p of outs.slice(0, MAX_OUTS)) {
      const l = E.addLed(lab);
      E.addWire(lab, { comp: u.id, pin: p }, { comp: l.id, pin: 1 });
      leds.push(l);
    }
    return { meta, lab, u, sw, leds, ins, outs };
  }

  /* Una fila de la placa: se ponen los interruptores y se resuelve. */
  function boardRow(lab, sw, leds, r) {
    const n = sw.length;
    for (let i = 0; i < n; i++) sw[i].closed = !!((r >> (n - 1 - i)) & 1);
    E.settle(lab);
    return leds.map(l => {
      const net = lab.netOf(l.id, 1);
      return net && lab.values.get(net) ? 1 : 0;
    });
  }

  /* ---------- 1 · todas llegan al plano con sus patas ---------- */
  let conTabla = 0;
  let secuenciales = 0;
  for (const type of types) {
    const m = mount(type);
    if (!m) { test(type + ': tiene metadatos', () => assert.fail('sin chipMeta')); continue; }
    const { meta, lab, u, sw, leds, ins, outs } = m;

    const { circuit, notes, chips } = T.labToCircuit(lab);
    const comp = circuit.comps.find(c => c.kind === 'chip');
    const insSch = circuit.comps.filter(c => c.kind === 'in').map(c => c.name);
    const outsSch = circuit.comps.filter(c => c.kind === 'out').map(c => c.name);

    test(type + ': llega al plano como integrado', () => {
      assert.equal(chips, 1, 'un integrado');
      assert.ok(comp, 'está en el circuito');
      assert.equal(comp.chip, type, 'es el mismo tipo');
    });
    test(type + ': el esquemático conserva las patas', () => {
      /* Cada pata de señal tiene su punto en el símbolo: si una se
         quedara sin sitio, el cable no se podría tender. Las de
         alimentación van en la cabecera y no se cablean. */
      let senal = 0;
      for (let p = 1; p <= meta.pins; p++) {
        const d = meta.dirs[p];
        if (d !== 'in' && d !== 'out') continue;
        const q = C.pinPoint(comp, p - 1);
        assert.ok(q && Number.isFinite(q.x) && Number.isFinite(q.y), 'la pata ' + p + ' tiene punto');
        senal++;
      }
      assert.equal(senal, ins.length + outs.length, 'todas las patas de señal están en el símbolo');
    });
    test(type + ': entradas y salidas cuadran', () => {
      assert.equal(insSch.length, Math.min(MAX_VARS, ins.length), 'entradas del plano');
      assert.equal(outsSch.length, Math.min(MAX_OUTS, outs.length), 'salidas del plano');
      assert.deepEqual(insSch, insSch.slice().sort(), 'A, B, C… en orden');
      for (const n of outsSch) assert.ok(/^Y\d$/.test(n), 'la salida se llama Y<n>: ' + n);
    });
    test(type + ': sin avisos raros al convertir', () => {
      const malos = notes.filter(n => n.kind !== 'floating');
      assert.deepEqual(malos, [], 'avisos: ' + JSON.stringify(malos));
    });

    /* ---------- 2 · la tabla del plano es la de la placa ---------- */
    if (meta.sequential || !outs.length) { secuenciales++; continue; }
    /* `syncTableFromCircuit` exige entradas A, B, C… y nada secuencial. */
    if (circuit.comps.some(x => C.compSequential && C.compSequential(x))) { secuenciales++; continue; }
    if (!insSch.length) { continue; }
    conTabla++;

    test(type + ': la tabla del plano es la de la placa (' + (1 << sw.length) + ' filas)', () => {
      const cells = C.tableFromCircuit(circuit, sw.length, outsSch.length, outsSch, insSch);
      for (let r = 0; r < cells.length; r++) {
        const placa = boardRow(lab, sw, leds, r);
        for (let o = 0; o < outsSch.length; o++) {
          assert.equal(cells[r][o], placa[o],
            'fila ' + r + ' salida ' + outsSch[o] + ': plano=' + cells[r][o] + ' placa=' + placa[o]);
        }
      }
    });
  }

  console.log('\nintegrados: ' + types.length + ' · con tabla: ' + conTabla + ' · sin tabla (secuenciales o sin salida): ' + secuenciales);

  /* ---------- 3 · un 7447 con su display: el caso que se quedaba fuera ---------- */
  /* Antes, el display de la placa no llegaba al plano: el esquemático del
     7447 salía sin display y, sin LED, tampoco había tabla. Ahora el
     display es la pieza `segdisp` del plano y sus patas a…g son las siete
     salidas de la tabla. */
  function displayLab() {
    const lab = E.createLab();
    const u = E.addChip(lab, '7447', 4, true);
    const d = E.addDisplay(lab);
    const sw = [];
    for (const p of [7, 1, 2, 6]) {
      const s = E.addSwitch(lab);
      E.addWire(lab, { comp: s.id, pin: 1 }, { comp: u.id, pin: p });
      sw.push(s);
    }
    [13, 12, 11, 10, 9, 15, 14].forEach((p, i) =>
      E.addWire(lab, { comp: u.id, pin: p }, { comp: d.id, pin: i + 1 }));
    return { lab, u, d, sw };
  }

  test('un display de la placa llega al plano como segdisp', () => {
    const { lab } = displayLab();
    const { circuit, notes } = T.labToCircuit(lab);
    const disp = circuit.comps.filter(c => c.kind === 'lib' && c.lib === 'segdisp');
    assert.equal(disp.length, 1, 'el display está en el plano');
    assert.equal(disp[0].activeLow, true, 'activo a 0, como en la placa');
    assert.deepEqual(notes, [], 'sin avisos');
  });

  test('sin LED, las siete patas del display son las siete salidas', () => {
    const { lab } = displayLab();
    const { circuit } = T.labToCircuit(lab);
    const outs = circuit.comps.filter(c => c.kind === 'out').map(c => c.name);
    assert.deepEqual(outs, ['Y0', 'Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6'], 'a…g son Y0…Y6');
    assert.equal(circuit.comps.filter(c => c.kind === 'in').length, 4, 'cuatro entradas');
  });

  test('la tabla del 7447 es la del display de la placa, fila a fila', () => {
    const { lab, d, sw } = displayLab();
    const { circuit } = T.labToCircuit(lab);
    const outs = circuit.comps.filter(c => c.kind === 'out').map(c => c.name);
    const cells = C.tableFromCircuit(circuit, sw.length, outs.length, outs, ['A', 'B', 'C', 'D']);
    for (let r = 0; r < 16; r++) {
      const n = sw.length;
      for (let i = 0; i < n; i++) sw[i].closed = !!((r >> (n - 1 - i)) & 1);
      E.settle(lab);
      for (let o = 0; o < outs.length; o++) {
        const net = lab.netOf(d.id, o + 1);
        const placa = net && lab.values.get(net) ? 1 : 0;
        assert.equal(cells[r][o], placa,
          'fila ' + r + ' (' + outs[o] + '): plano=' + cells[r][o] + ' placa=' + placa);
      }
    }
  });

  test('la tabla del 7447 es la de la hoja de datos', () => {
    /* La tabla de verdad del 74LS47, en el orden A…g y con el valor en
       binario D C B A (D es la pata 6 y el bit de más peso). */
    const { lab, sw } = displayLab();
    const { circuit } = T.labToCircuit(lab);
    const outs = circuit.comps.filter(c => c.kind === 'out').map(c => c.name);
    const cells = C.tableFromCircuit(circuit, 4, 7, outs, ['A', 'B', 'C', 'D']);
    /* Activo a 0: un 1 quiere decir segmento APAGADO. Es la tabla del
       datasheet de TI (y la de los vectores de un 7447 real): el 6 sin
       el segmento «a», el 9 sin el «d», y del 10 al 15 sus símbolos
       (el 15 apaga todo). Antes se esperaba un 6 y un 9 con «colita», que
       es el 74247, no el 7447. */
    const esperado = [
      '0000001', '1001111', '0010010', '0000110', '1001100', '0100100',
      '1100000', '0001111', '0000000', '0001100',
      '1110010', '1100110', '1011100', '0110100', '1110000', '1111111'
    ];
    for (let v = 0; v < 16; v++) {
      /* La tabla numera las filas con A de bit de más peso, pero en el
         7447 la pata A es el bit de MENOS peso (D es el de más). Así que
         la fila del dígito v es la que tiene los cuatro bits al revés. */
      const r = ((v & 1) << 3) | ((v & 2) << 1) | ((v & 4) >> 1) | ((v & 8) >> 3);
      const got = cells[r].join('');
      assert.equal(got, esperado[v], 'dígito ' + v + ' (fila ' + r + ')');
    }
  });

  /* ---------- 4 · un módulo de la placa también llega al plano ---------- */
  test('el zumbador de la placa llega al plano y suena con la red a 1', () => {
    const lab = E.createLab();
    const u = E.addChip(lab, '7408', 4, true);
    const a = E.addSwitch(lab);
    const b = E.addSwitch(lab);
    const z = E.addModule(lab, 'buzzer', { hz: 880 }, 20);
    E.addWire(lab, { comp: a.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: b.id, pin: 1 }, { comp: u.id, pin: 2 });
    E.addWire(lab, { comp: u.id, pin: 3 }, { comp: z.id, pin: 1 });
    const { circuit, notes } = T.labToCircuit(lab);
    const buzz = circuit.comps.filter(c => c.kind === 'lib' && c.lib === 'buzzer');
    assert.equal(buzz.length, 1, 'el zumbador está en el plano');
    assert.equal(buzz[0].hz, 880, 'con su frecuencia');
    assert.deepEqual(notes, [], 'sin avisos');
  });

  console.log('Resultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (fails.length) {
    console.log('\nResumen de fallos:');
    for (const [n, m] of fails) console.log('  · ' + n + ' → ' + m);
  }
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
