'use strict';

// Run: node tests/circ-import.test.js
//
// Importar un esquemático de Logisim (`.circ`).
//
// Lo que se comprueba, y por qué:
//
//   · la GEOMETRÍA de las patas contra los tres `.circ` reales que hay en
//     `SimuladorDigital_097/…/recursos/sitio/examples/`. Es la prueba que
//     de verdad vale: si `getInputOffset` se equivoca aunque sea 10
//     unidades, las patas no tocan ningún cable y el circuito entra con
//     todo suelto SIN dar error. Aquí se cuentan las patas que caen sobre
//     un cable y se exige el 100 % en las hojas que sólo usan piezas
//     soportadas;
//   · que el lector del XML no se traga la cabecera de texto que Logisim
//     mete dentro de `<project>` (el fichero no es XML «limpio»);
//   · que el sumador de ejemplo entra con sus 5 compuertas, sus 12
//     cables y **la tabla de verdad de un sumador completo**. Eso es el
//     circuito entero: si la geometría fallara, la tabla saldría a cero;
//   · que las uniones en T (una pata en mitad de un cable) unen, y que
//     dos cables que se cruzan en aspa NO unen;
//   · que un fichero con varias hojas devuelve todas, y que la hoja que
//     se usa como pieza queda registrada como subcircuito;
//   · que lo que no se sabe colocar se AVISA por su nombre en vez de
//     dibujarse en un sitio inventado (una compuerta de 32 bits, un
//     multiplexor de Logisim).

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;
const EJEMPLOS = path.resolve(__dirname, '..', 'SimuladorDigital_097', 'LogisimApp_desencriptado',
  'recursos', 'sitio', 'examples');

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

const onSegment = (p, a, b) => {
  if (a.x === b.x && p.x === a.x) return p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
  if (a.y === b.y && p.y === a.y) return p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x);
  return false;
};

const onWire = (p, wires) => wires.some(w =>
  (w.from.x === p.x && w.from.y === p.y) || (w.to.x === p.x && w.to.y === p.y) ||
  onSegment(p, w.from, w.to));

async function run() {
  const { parseCirc, logisimPins, gateInputOffset, splitterFan, splitterGroupsOf,
    geometricNets, importCirc, parsePoint, sheetToCircuit } = await import(mod('logisim-import.js'));
  const { tableFromCircuit, buildNets, countByType } = await import(mod('circuit.js'));

  const leer = f => fs.readFileSync(path.join(EJEMPLOS, f), 'utf8');
  const SUMADOR = leer('Adder Example.circ');
  const MUX = leer('Multiplexer and Demultiplexer Example.circ');
  const ALU = leer('32 Bit ALU Example.circ');

  /* ---------- el lector ---------- */
  test('lee los puntos de Logisim', () => {
    assert.deepEqual(parsePoint('(180,180)'), { x: 180, y: 180 });
    assert.deepEqual(parsePoint('( -20 , 40 )'), { x: -20, y: 40 });
    assert.equal(parsePoint('nada'), null);
  });

  test('encuentra las tres hojas del fichero de multiplexores', () => {
    const p = parseCirc(MUX);
    assert.equal(p.source, '2.7.2');
    assert.equal(p.main, 'main');
    assert.deepEqual(p.circuits.map(c => c.name),
      ['main', 'Multiplexer Example', 'Demultiplexer Example']);
    const mux = p.circuits.find(c => c.name === 'Multiplexer Example');
    assert.ok(mux.comps.length > 5, 'la hoja del multiplexor sale vacía');
    assert.ok(mux.wires.length > 10, 'la hoja del multiplexor no tiene cables');
  });

  test('la cabecera de texto de Logisim no rompe la lectura', () => {
    /* Entre `<project>` y `<lib>` hay una frase suelta. Si el lector
       fuera un parser estricto, esto sería un error. */
    assert.ok(SUMADOR.includes('This file is intended to be loaded by Logisim'));
    const p = parseCirc(SUMADOR);
    assert.equal(p.circuits.length, 1);
    assert.equal(p.circuits[0].comps.length, 10);
  });

  test('lee los atributos anidados de cada pieza', () => {
    const p = parseCirc(SUMADOR);
    const xor = p.circuits[0].comps.find(c => c.name === 'XOR Gate');
    assert.equal(xor.lib, '1');
    assert.deepEqual(xor.loc, { x: 560, y: 220 });
    assert.equal(xor.attrs.inputs, '2');
    assert.equal(xor.attrs.label, 'XOR');
  });

  test('las entidades del XML se descodifican', () => {
    const p = parseCirc('<project source="2.7.2"><circuit name="main">' +
      '<comp lib="6" loc="(0,0)" name="Text"><a name="text" val="A &amp; B &lt; C"/></comp>' +
      '</circuit></project>');
    assert.equal(p.circuits[0].comps[0].attrs.text, 'A & B < C');
  });

  /* ---------- la geometría ---------- */
  test('las entradas de una compuerta siguen la fórmula de Logisim', () => {
    /* AND de 2 entradas, tamaño normal (50): ±20 y a 50 de la salida. */
    const a = gateInputOffset({ inputs: '2' }, 0);
    const b = gateInputOffset({ inputs: '2' }, 1);
    assert.equal(a.dy, -20);
    assert.equal(b.dy, 20);
    /* Estrecha (30): ±10. */
    assert.equal(gateInputOffset({ inputs: '2', size: '30' }, 0).dy, -10);
    /* Tres entradas: -20, 0, +20. */
    assert.deepEqual([0, 1, 2].map(i => gateInputOffset({ inputs: '3' }, i).dy), [-20, 0, 20]);
    /* Cinco entradas: -20, -10, 0, 10, 20. */
    assert.deepEqual([0, 1, 2, 3, 4].map(i => gateInputOffset({ inputs: '5' }, i).dy),
      [-20, -10, 0, 10, 20]);
    /* Una pata negada se separa 10 más. */
    assert.equal(gateInputOffset({ inputs: '2', negated: '1' }, 0).negated, 1);
  });

  test('la salida de una compuerta está en su `loc` y la NOT a 30', () => {
    const and = { name: 'AND Gate', lib: '1', loc: { x: 550, y: 300 }, attrs: { inputs: '2' } };
    const pins = logisimPins(and);
    assert.deepEqual(pins[pins.length - 1], { i: 2, x: 550, y: 300, dir: 'out' });
    assert.deepEqual([pins[0].x, pins[0].y], [500, 280]);
    assert.deepEqual([pins[1].x, pins[1].y], [500, 320]);

    const not = { name: 'NOT Gate', lib: '1', loc: { x: 1010, y: 950 }, attrs: {} };
    assert.deepEqual(logisimPins(not)[0], { i: 0, x: 980, y: 950, dir: 'in' });

    /* XOR lleva 10 más de cuerpo que AND; NAND, 10 más por el círculo:
       las dos cosas mueven la pata 10 hacia la izquierda. */
    const xor = { name: 'XOR Gate', lib: '1', loc: { x: 560, y: 220 }, attrs: { inputs: '2' } };
    assert.equal(logisimPins(xor)[0].x, 500);
    const and560 = { name: 'AND Gate', lib: '1', loc: { x: 560, y: 220 }, attrs: { inputs: '2' } };
    assert.equal(logisimPins(and560)[0].x, 510);
    const nand = { name: 'NAND Gate', lib: '1', loc: { x: 560, y: 220 }, attrs: { inputs: '2' } };
    assert.equal(logisimPins(nand)[0].x, 500);
  });

  test('el abanico del divisor arranca donde dice `appear`', () => {
    const base = { name: 'Splitter', lib: '0', loc: { x: 100, y: 250 }, attrs: { fanout: '4', incoming: '4' } };
    /* Por defecto (izquierda) el abanico va de -40 a -10, a 20 del bus. */
    assert.deepEqual(splitterFan(base)[0], { x: 120, y: 210 });
    assert.deepEqual(splitterFan(base)[3], { x: 120, y: 240 });
    /* Con `appear="right"` empieza justo debajo del bus. */
    const der = { ...base, attrs: { ...base.attrs, appear: 'right' } };
    assert.deepEqual(splitterFan(der)[0], { x: 120, y: 260 });
    /* Girado al norte, el abanico es horizontal y hacia arriba. */
    const norte = { ...base, attrs: { ...base.attrs, facing: 'north' } };
    const fan = splitterFan(norte);
    assert.equal(fan[0].y, 230);
    assert.equal(fan[1].x - fan[0].x, -10);
  });

  test('el reparto de bits de un divisor sale de los atributos `bit N`', () => {
    const simple = { name: 'Splitter', lib: '0', loc: { x: 0, y: 0 }, attrs: { fanout: '4', incoming: '4' } };
    assert.deepEqual(splitterGroupsOf(simple).map(g => [g.lo, g.w]), [[0, 1], [1, 1], [2, 1], [3, 1]]);
    /* Bits 0-3 a la rama 1 y 4-7 a la rama 2. */
    const attrs = { fanout: '2', incoming: '8' };
    for (let b = 0; b < 4; b++) attrs['bit ' + b] = '1';
    for (let b = 4; b < 8; b++) attrs['bit ' + b] = '2';
    const g = splitterGroupsOf({ name: 'Splitter', lib: '0', loc: { x: 0, y: 0 }, attrs });
    assert.deepEqual(g.map(x => [x.lo, x.w]), [[0, 4], [4, 4]]);
  });

  /* ---------- contra los ficheros de verdad ---------- */
  test('todas las patas de los tres .circ caen sobre un cable', () => {
    const cubiertas = [
      'Adder Example.circ', 'Multiplexer and Demultiplexer Example.circ',
      '32 Bit ALU Example.circ'
    ];
    let total = 0, dentro = 0;
    const hojasCien = [];
    const sinColocar = new Set();

    for (const f of cubiertas) {
      const p = parseCirc(leer(f));
      for (const sh of p.circuits) {
        let t = 0, ok = 0;
        for (const spec of sh.comps) {
          const pins = logisimPins(spec);
          if (!pins) { sinColocar.add(spec.name); continue; }
          for (const pin of pins) {
            t++;
            if (onWire(pin, sh.wires)) ok++;
          }
        }
        total += t;
        dentro += ok;
        if (t && ok === t) hojasCien.push(f + ' / ' + sh.name);
      }
    }

    /* Diez hojas usan sólo piezas soportadas: tienen que dar el 100 %. */
    for (const esperada of [
      'Adder Example.circ / main',
      'Multiplexer and Demultiplexer Example.circ / main',
      'Multiplexer and Demultiplexer Example.circ / Multiplexer Example',
      'Multiplexer and Demultiplexer Example.circ / Demultiplexer Example',
      '32 Bit ALU Example.circ / 32 bit Adder',
      '32 Bit ALU Example.circ / 32 bit Subtractor',
      '32 Bit ALU Example.circ / Full Adder',
      '32 Bit ALU Example.circ / Full Subtractor',
      '32 Bit ALU Example.circ / NOT 32 bit',
      '32 Bit ALU Example.circ / Two\'s Complement 32 bit'
    ]) {
      assert.ok(hojasCien.includes(esperada), 'no da el 100 %: ' + esperada);
    }

    /* Y en conjunto, las patas que se saben colocar caen sobre cable. Las
       que no (patas de divisor sin cablear, entradas al aire) son las
       únicas que faltan, y son pocas. */
    assert.ok(total > 1000, 'se han leído muy pocas patas: ' + total);
    const ratio = dentro / total;
    assert.ok(ratio > 0.92, 'sólo el ' + (100 * ratio).toFixed(1) + ' % de las patas toca cable');

    /* Los multiplexores y contadores de Logisim no se colocan: se avisa. */
    assert.ok(sinColocar.has('Multiplexer'));
    assert.ok(sinColocar.has('Shift Register'));
  });

  /* ---------- las redes ---------- */
  test('una pata en mitad de un cable une; un cruce en aspa no', () => {
    const hoja = {
      wires: [
        { from: { x: 0, y: 0 }, to: { x: 100, y: 0 } },
        { from: { x: 100, y: 0 }, to: { x: 100, y: 100 } },
        /* Cruza el primer cable por el medio, sin tocar ningún vértice. */
        { from: { x: 50, y: -50 }, to: { x: 50, y: 50 } }
      ]
    };
    const nets = geometricNets(hoja, [[{ x: 0, y: 0, i: 0 }, { x: 100, y: 100, i: 1 }]]);
    assert.equal(nets.rootOf({ x: 0, y: 0 }), nets.rootOf({ x: 100, y: 100 }),
      'los dos extremos del codo deberían ser la misma red');

    /* El cruce en aspa está en el interior de los dos cables: no une. */
    assert.notEqual(nets.rootOf({ x: 0, y: 0 }), nets.rootOf({ x: 50, y: 50 }),
      'un cruce en aspa no debe unir dos cables');

    /* Pero una pata clavada en (50,0) sí toca los dos. */
    const nets2 = geometricNets(hoja, [[{ x: 50, y: 0, i: 0 }]]);
    assert.equal(nets2.rootOf({ x: 0, y: 0 }), nets2.rootOf({ x: 50, y: 50 }));
  });

  /* ---------- el sumador, de punta a punta ---------- */
  test('el sumador de ejemplo entra completo', () => {
    const r = importCirc(SUMADOR);
    assert.equal(r.sheets.length, 1);
    const s = r.sheets[0];
    assert.equal(s.name, 'main');
    assert.deepEqual(countByType(s.circuit), { xor: 2, and: 2, or: 1 });
    assert.equal(s.stats.wires, 12);
    assert.equal(s.stats.floating, 0);
    assert.equal(s.stats.shorted, 0);
    assert.deepEqual(s.inputs.map(i => i.name), ['Input1', 'Carry_in', 'Input2']);
    assert.deepEqual(s.outputs.map(o => o.name), ['Sum', 'Carry_out']);
    const nets = buildNets(s.circuit);
    assert.equal(nets.errors.length, 0, 'el circuito importado tiene cortocircuitos');
  });

  test('el sumador importado da la tabla de un sumador completo', () => {
    const s = importCirc(SUMADOR).sheets[0];
    const t = tableFromCircuit(s.circuit, 3, 2, ['Sum', 'Carry_out'],
      ['Input1', 'Carry_in', 'Input2']);
    /* Filas en orden A B Ci: suma y acarreo. */
    const esperado = ['00', '10', '10', '01', '10', '01', '01', '11'];
    assert.deepEqual(t.map(r => r.join('')), esperado);
  });

  test('el fichero de multiplexores trae sus tres hojas', () => {
    const r = importCirc(MUX);
    assert.deepEqual(r.sheets.map(s => s.name).sort(),
      ['Demultiplexer Example', 'Multiplexer Example', 'main']);
    const demux = r.sheets.find(s => s.name === 'Demultiplexer Example');
    assert.deepEqual(demux.outputs.map(o => o.name).sort(),
      ['Output1', 'Output2', 'Output3', 'Output4']);
    /* La hoja del multiplexor se usa como pieza en `main`: tiene que
       existir como subcircuito con sus patas. */
    assert.equal(r.sheets.find(s => s.name === 'Multiplexer Example').inputs.length, 6);
  });

  /* ---------- lo que no se sabe, se dice ---------- */
  test('el ALU de ejemplo entra hoja por hoja y avisa de lo que no coloca', () => {
    const r = importCirc(ALU);
    assert.equal(r.sheets.length, 11, 'el ALU tiene once hojas');
    const nombres = Object.keys(r.skipped).join(' ');
    /* Los multiplexores, contadores y registros de Logisim no se saben
       colocar: tienen que salir por su nombre, no desaparecer. */
    assert.ok(/Multiplexer/.test(nombres), 'no se ha avisado de los multiplexores: ' + nombres);
    assert.ok(/Shift Register/.test(nombres), 'no se ha avisado de los registros: ' + nombres);
    /* Y las hojas de compuertas entran enteras. */
    const not32 = r.sheets.find(s => s.name === 'NOT 32 bit');
    assert.ok(not32, 'falta la hoja NOT 32 bit');
    assert.ok(not32.circuit.comps.filter(c => c.kind === 'gate').length > 10);
    const adder = r.sheets.find(s => s.name === 'Full Adder');
    assert.deepEqual(countByType(adder.circuit), { xor: 2, and: 2, or: 1 });
  });

  test('un fichero que no es de Logisim no revienta', () => {
    assert.equal(importCirc('').sheets.length, 0);
    assert.equal(importCirc('hola').sheets.length, 0);
    const r = importCirc('<project><circuit name="main"></circuit></project>');
    assert.equal(r.sheets.length, 1);
    assert.equal(r.sheets[0].circuit.comps.length, 0);
  });

  test('una hoja que se llama a sí misma no cuelga', () => {
    const txt = '<project source="2.7.2"><circuit name="main">' +
      '<comp loc="(100,100)" name="main"/>' +
      '</circuit></project>';
    const r = importCirc(txt);
    assert.equal(r.sheets.length, 1);
    assert.ok(Object.keys(r.skipped).length > 0);
  });

  test('los túneles del mismo nombre no se cablean a mano', () => {
    /* Un túnel es una etiqueta: nuestro motor los une por nombre, así que
       el importador no tiene que tender nada entre ellos. */
    const txt = '<project source="2.7.2"><circuit name="main">' +
      '<comp lib="0" loc="(100,100)" name="Tunnel"><a name="label" val="T1"/></comp>' +
      '<comp lib="0" loc="(300,100)" name="Tunnel"><a name="label" val="T1"/></comp>' +
      '</circuit></project>';
    const c = sheetToCircuit(parseCirc(txt).circuits[0]).circuit;
    const tunnels = c.comps.filter(x => x.lib === 'tunnel');
    assert.equal(tunnels.length, 2);
    assert.equal(tunnels[0].name, 'T1');
    const nets = buildNets(c);
    assert.equal(nets.errors.length, 0);
    /* Los dos túneles de la misma etiqueta caen en la misma red. */
    const red0 = nets.netOf.get(tunnels[0].id + ':0');
    const red1 = nets.netOf.get(tunnels[1].id + ':0');
    assert.equal(red0, red1);
  });

  test('un divisor se importa con sus patas y su reparto', () => {
    const txt = '<project source="2.7.2"><circuit name="main">' +
      '<comp lib="0" loc="(200,200)" name="Splitter">' +
      '<a name="fanout" val="2"/><a name="incoming" val="8"/></comp>' +
      '</circuit></project>';
    const c = sheetToCircuit(parseCirc(txt).circuits[0]).circuit;
    const sp = c.comps.find(x => x.lib === 'splitter');
    assert.ok(sp, 'no se ha colocado el divisor');
    assert.equal(sp.bits, '0-3;4-7');
    assert.equal(sp.dir, 'salida');
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
