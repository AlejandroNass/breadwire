'use strict';

// Run: node tests/vhdl.test.js
//
// El exportador de VHDL es un traductor de texto: no hay navegador que lo
// salve ni simulador que lo delate. Un fichero mal escrito se lleva la
// tarde de quien lo abra en Vivado, y el error del sintetizador no dice
// «esto lo generó breadwire», dice «line 14». Por eso aquí se comprueban
// las cosas que de verdad rompen un .vhd: la entidad casa con la
// arquitectura, no hay nombres repetidos ni palabras reservadas, cada
// `when` lleva su `else`, y lo que no se traduce se declara.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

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
    console.log('        ' + (e && e.message ? e.message.split('\n')[0] : e));
  }
}

/* Comprobaciones de forma que valen para cualquier fichero generado. */
function bienFormado(text, entity) {
  assert.match(text, /library ieee;/, 'falta library ieee');
  assert.match(text, /use ieee\.std_logic_1164\.all;/, 'falta std_logic_1164');
  assert.match(text, /use ieee\.numeric_std\.all;/, 'falta numeric_std');
  assert.ok(text.includes(`entity ${entity} is`), 'la entidad no se llama ' + entity);
  assert.ok(text.includes(`end entity ${entity};`), 'falta el cierre de la entidad');
  assert.ok(text.includes(`architecture rtl of ${entity} is`), 'la arquitectura no es de ' + entity);
  assert.ok(text.includes('end architecture rtl;'), 'falta el cierre de la arquitectura');
  assert.equal((text.match(/\bbegin\b/g) || []).length, 1, 'debe haber un solo begin');
  assert.ok(!/undefined|NaN|\[object/.test(text), 'hay basura de JavaScript en el fichero');
  /* Cada línea con `when` tiene que acabar en algo: un `when` sin `else`
     o sin el valor final no compila. */
  for (const linea of text.split('\n')) {
    if (!/\bwhen\b/.test(linea) || /^\s*--/.test(linea)) continue;
    assert.ok(/\belse\b/.test(linea) || /;$/.test(linea), 'when sin else: ' + linea.trim());
  }
}

async function run() {
  const C = await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'circuit.js')).href);
  const V = await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'vhdl.js')).href);

  /* Un circuito mínimo: A y B a una AND, la AND a la salida Y. */
  const andDeDos = () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0);
    const b = C.addInput(c, 'B', 0, 40);
    const y = C.addOutput(c, 'Y', 400, 20);
    const g = C.addGate(c, 'and', 2, 200, 20);
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: g.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: g.id, pin: 1 });
    C.addWire(c, { comp: g.id, pin: 2 }, { comp: y.id, pin: 0 });
    return c;
  };

  test('una AND de dos entradas sale como una asignación concurrente', () => {
    /* La entidad no se llama «y»: chocaría con el puerto Y, y el
       generador la renombra (que es lo correcto, pero aquí se prueba el
       camino normal). */
    const r = V.toVhdl(andDeDos(), { entity: 'and2', date: '2026-10-24' });
    bienFormado(r.text, 'and2');
    assert.match(r.text, /<= A and B;/, 'no está la suma lógica');
    assert.match(r.text, /Y : out std_logic/, 'la salida no es un puerto');
    assert.match(r.text, /A : in {2}std_logic/, 'la entrada no es un puerto');
    assert.equal(r.ports, 3, 'puertos');
    assert.equal(r.translated, 1, 'piezas traducidas');
    assert.deepEqual(r.skipped, [], 'no debería quedar nada fuera');
  });

  test('si la entidad choca con un puerto, se renombra', () => {
    const r = V.toVhdl(andDeDos(), { entity: 'Y' });
    assert.notEqual(r.entity.toLowerCase(), 'y', 'la entidad sigue llamándose y');
    bienFormado(r.text, r.entity);
  });

  test('las compuertas negadas envuelven la operación en not (...)', () => {
    for (const [tipo, esperado] of [['nand', 'not (A and B)'], ['nor', 'not (A or B)'], ['xnor', 'not (A xor B)']]) {
      const c = andDeDos();
      c.comps.find(x => x.kind === 'gate').type = tipo;
      const r = V.toVhdl(c, { entity: 'p' });
      assert.ok(r.text.includes(esperado), `${tipo}: falta ${esperado}`);
    }
  });

  test('una entrada de varios bits es un std_logic_vector y la salida también', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0, 4);
    const y = C.addOutput(c, 'Y', 300, 0, 4);
    const b = C.addLib(c, 'buf', 150, 0, { bits: 4 });
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: b.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 1 }, { comp: y.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'ancho' });
    bienFormado(r.text, 'ancho');
    assert.match(r.text, /A : in {2}std_logic_vector\(3 downto 0\)/);
    assert.match(r.text, /Y : out std_logic_vector\(3 downto 0\)/);
  });

  test('el sumador lleva el acarreo en una señal del ancho de los datos', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0, 4);
    const b = C.addInput(c, 'B', 0, 40, 4);
    const s = C.addOutput(c, 'S', 500, 0, 4);
    const ad = C.addLib(c, 'adder', 200, 20, { bits: 4 });
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: ad.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: ad.id, pin: 1 });
    C.addWire(c, { comp: ad.id, pin: 3 }, { comp: s.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'suma4' });
    bienFormado(r.text, 'suma4');
    /* El acarreo entra por un vector, no por un `std_logic` suelto: es lo
       que hace falta para que `unsigned(A) + unsigned(B) + ci` compile. */
    assert.match(r.text, /\(0 => '0', others => '0'\);/, 'el acarreo no va en un vector');
    assert.match(r.text, /resize\(unsigned\(A\), 5\) \+ resize\(unsigned\(B\), 5\)/);
    assert.match(r.text, /unsigned\(4 downto 0\)/, 'la suma no reserva el bit de acarreo');
  });

  test('el restador resta, con el préstamo por el mismo camino', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0, 3);
    const b = C.addInput(c, 'B', 0, 40, 3);
    const s = C.addOutput(c, 'S', 500, 0, 3);
    const sb = C.addLib(c, 'subtractor', 200, 20, { bits: 3 });
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: sb.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: sb.id, pin: 1 });
    C.addWire(c, { comp: sb.id, pin: 3 }, { comp: s.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'resta3' });
    bienFormado(r.text, 'resta3');
    assert.match(r.text, /resize\(unsigned\(A\), 4\) - resize\(unsigned\(B\), 4\)/);
  });

  test('el multiplexor sale como cadena de when con su else final', () => {
    const c = C.newCircuit();
    const e0 = C.addInput(c, 'E0', 0, 0);
    const e1 = C.addInput(c, 'E1', 0, 40);
    const sel = C.addInput(c, 'SEL', 0, 80);
    const s = C.addOutput(c, 'S', 500, 20);
    const m = C.addLib(c, 'mux', 200, 20, { bits: 1, selBits: 1 });
    C.addWire(c, { comp: e0.id, pin: 0 }, { comp: m.id, pin: 0 });
    C.addWire(c, { comp: e1.id, pin: 0 }, { comp: m.id, pin: 1 });
    C.addWire(c, { comp: sel.id, pin: 0 }, { comp: m.id, pin: 2 });
    C.addWire(c, { comp: m.id, pin: 3 }, { comp: s.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'mux2' });
    bienFormado(r.text, 'mux2');
    assert.match(r.text, /E0 when SEL = '0' else E1;/, 'la cadena del multiplexor no está');
  });

  test('el decodificador enciende una salida y apaga el resto', () => {
    const c = C.newCircuit();
    const sel = C.addInput(c, 'SEL', 0, 0, 2);
    const en = C.addInput(c, 'EN', 0, 40);
    const s0 = C.addOutput(c, 'S0', 500, 0);
    const d = C.addLib(c, 'decoder', 200, 0, { selBits: 2, enable: true });
    C.addWire(c, { comp: sel.id, pin: 0 }, { comp: d.id, pin: 0 });
    C.addWire(c, { comp: en.id, pin: 0 }, { comp: d.id, pin: 1 });
    C.addWire(c, { comp: d.id, pin: 2 }, { comp: s0.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'dec2' });
    bienFormado(r.text, 'dec2');
    assert.match(r.text, /when SEL = "00" and EN = '1' else '0'/, 'no está la condición del decodificador');
  });

  test('el comparador saca sus tres salidas con el signo que toque', () => {
    const c = C.newCircuit();
    const a = C.addInput(c, 'A', 0, 0, 4);
    const b = C.addInput(c, 'B', 0, 40, 4);
    const gt = C.addOutput(c, 'GT', 500, 0);
    const cmp = C.addLib(c, 'comparator', 200, 0, { bits: 4, signed: true });
    C.addWire(c, { comp: a.id, pin: 0 }, { comp: cmp.id, pin: 0 });
    C.addWire(c, { comp: b.id, pin: 0 }, { comp: cmp.id, pin: 1 });
    C.addWire(c, { comp: cmp.id, pin: 2 }, { comp: gt.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'cmp4' });
    bienFormado(r.text, 'cmp4');
    assert.match(r.text, /signed\(A\) > signed\(B\)/, 'el comparador con signo no usa signed');
  });

  test('un reloj es un puerto de la entidad, no una pieza', () => {
    const c = C.newCircuit();
    const clk = C.addLib(c, 'clock', 0, 0);
    clk.name = 'CLK';
    const y = C.addOutput(c, 'Y', 400, 0);
    C.addWire(c, { comp: clk.id, pin: 0 }, { comp: y.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'reloj' });
    bienFormado(r.text, 'reloj');
    assert.match(r.text, /CLK : in {2}std_logic/, 'el reloj no es un puerto de entrada');
    assert.match(r.text, /Y <= CLK;/, 'la salida no se ata al reloj');
  });

  test('lo que no se sabe traducir se declara, no se inventa', () => {
    const c = andDeDos();
    const dff = C.addLib(c, 'dff', 200, 200);
    const q = C.addOutput(c, 'Q', 400, 200);
    C.addWire(c, { comp: dff.id, pin: 1 }, { comp: q.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'conbiestable' });
    bienFormado(r.text, 'conbiestable');
    assert.equal(r.skipped.length, 1, 'el biestable debería quedar fuera');
    assert.match(r.text, /Sin traducir/, 'el fichero no avisa de lo que falta');
    assert.ok(r.text.includes(r.skipped[0]), 'el aviso del fichero no nombra la pieza');
  });

  test('los nombres imposibles se arreglan en vez de romper el fichero', () => {
    const c = C.newCircuit();
    /* `in` es palabra reservada de VHDL; «en» no lo es (VHDL es inglés),
       pero el nombre que empieza por número y el acentuado sí rompen. */
    const raro = C.addInput(c, 'in', 0, 0);
    const conAcento = C.addInput(c, 'Señal 2', 0, 40);
    const num = C.addInput(c, '3D', 0, 80);
    const y = C.addOutput(c, 'Y', 400, 40);
    const g = C.addGate(c, 'and', 3, 200, 40);
    [raro, conAcento, num].forEach((comp, i) =>
      C.addWire(c, { comp: comp.id, pin: 0 }, { comp: g.id, pin: i }));
    C.addWire(c, { comp: g.id, pin: 3 }, { comp: y.id, pin: 0 });
    const r = V.toVhdl(c, { entity: 'nombres' });
    bienFormado(r.text, 'nombres');
    /* Ni `in` (reservada) ni nada que empiece por número ni con acentos. */
    assert.ok(!/\bin : in/.test(r.text), 'se coló la palabra reservada «in»');
    assert.match(r.text, /p_in : in/, 'la reservada no se apartó');
    assert.match(r.text, /n_3D : in/, 'el nombre que empieza por número no se arregló');
    assert.ok(!/Señal/.test(r.text), 'el acento llegó al fichero');
    assert.ok(/Senal_2|Se_2|Se_al_2/.test(r.text), 'el nombre acentuado no se transliteró');
  });

  test('el nombre del fichero acaba en .vhd y no lleva espacios', () => {
    assert.equal(V.vhdlFileName('Suma 4 bits'), 'Suma-4-bits.vhd');
    assert.equal(V.vhdlFileName('ya.vhd'), 'ya.vhd');
    assert.equal(V.vhdlFileName(''), 'circuito.vhd');
  });

  test('un circuito vacío da un fichero vacío pero válido', () => {
    const r = V.toVhdl(C.newCircuit(), { entity: 'vacio' });
    bienFormado(r.text, 'vacio');
    assert.equal(r.ports, 0);
    assert.equal(r.translated, 0);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
