'use strict';

// Run: node --experimental-vm-modules tests/export-tabla.test.js
//
// F1.17 · la tabla del Traductor: conexiones y lista de materiales (D-19).
//
// El Traductor entregaba el proyecto en JSON y el esquema en PDF, pero no la
// tabla —qué pata va a qué red y qué hay que comprar—, que es lo que se lleva
// a la mesa al montar. Esto la construye desde el netlist, que es el mismo
// dato que ya come `translateCircuit`.

/* `node:assert` a secas: los arrays vienen de otro contexto de `vm` y con
   la comparación estricta fallarían por el prototipo, no por el contenido. */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;

function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name + '\n        ' + (e && e.message)); }
}

(async () => {
  const get = file => new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
    context: vm.createContext({}), identifier: file
  });
  /* `tabla-traductor` importa `hoja.js`: se enlazan los dos como en la app. */
  const ctx = vm.createContext({});
  const mods = new Map();
  const cargar = file => {
    if (!mods.has(file)) mods.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context: ctx, identifier: file }));
    return mods.get(file);
  };
  const entrada = cargar(path.join(ROOT, 'js', 'export', 'tabla-traductor.js'));
  await entrada.link((spec, parent) => cargar(path.resolve(path.dirname(parent.identifier), spec)));
  await entrada.evaluate();
  const T = entrada.namespace;

  const NETLIST = {
    components: [
      { ref: 'R1', type: 'resistor' },
      { ref: 'D1', type: 'led' },
      { ref: 'R2', type: 'resistor' },
      { ref: 'BT1', type: 'battery' }
    ],
    nets: {
      N1: ['R1.1', 'D1.2'],
      N2: ['D1.1', 'R2.2'],
      GND: ['R2.1', 'BT1.2', 'R1.2'],
      VCC: ['BT1.1']
    }
  };

  console.log('\n-- conexiones --');

  await test('una fila por pata con red, ordenadas por red y por pieza', () => {
    const filas = T.conexiones(NETLIST);
    assert.strictEqual(filas.length, 8);
    assert.deepEqual(filas[0], ['GND', 'BT1', '2']);
    assert.deepEqual(filas[1], ['GND', 'R1', '2']);
    /* Y están todas las redes, ninguna de más. */
    assert.deepEqual([...new Set(filas.map(f => f[0]))], ['GND', 'N1', 'N2', 'VCC']);
  });

  await test('una pata mal escrita no se inventa', () => {
    const filas = T.conexiones({ components: [], nets: { N1: ['R1', 'R1.', '.2', 'R1.1'] } });
    assert.deepEqual(filas, [['N1', 'R1', '1']]);
  });

  await test('sin netlist no hay filas y no revienta', () => {
    assert.deepEqual(T.conexiones(null), []);
    assert.deepEqual(T.conexiones({}), []);
  });

  console.log('\n-- materiales --');

  await test('un renglón por tipo, con la cuenta y las referencias ordenadas', () => {
    const filas = T.materiales(NETLIST);
    const res = filas.find(f => f[0] === 'resistor');
    assert.deepEqual(res, ['resistor', 2, 'R1, R2']);
    const led = filas.find(f => f[0] === 'led');
    assert.deepEqual(led, ['led', 1, 'D1']);
    /* Ordenados por tipo: battery, led, resistor. */
    assert.deepEqual(filas.map(f => f[0]), ['battery', 'led', 'resistor']);
  });

  await test('las referencias se ordenan por número, no por letra', () => {
    const filas = T.materiales({ components: [{ ref: 'R10', type: 'resistor' }, { ref: 'R2', type: 'resistor' }] });
    assert.strictEqual(filas[0][2], 'R2, R10');
  });

  console.log('\n-- CSV --');

  await test('el CSV lleva BOM, CRLF y el separador de la casa', () => {
    const csv = T.csvConexiones(NETLIST);
    assert.ok(csv.startsWith('\uFEFF'));
    const filas = csv.replace('\uFEFF', '').trim().split('\r\n');
    assert.strictEqual(filas[0], 'red;pieza;pata');
    assert.strictEqual(filas[1], 'GND;BT1;2');
    assert.strictEqual(filas.length, 9, 'cabecera + 8 patas');
  });

  await test('la tabla junta las dos secciones separadas por una línea en blanco', () => {
    const csv = T.csvTabla(NETLIST).replace('\uFEFF', '');
    assert.ok(csv.includes('\r\n\r\n'), 'las dos secciones no están separadas');
    assert.ok(csv.includes('tipo;cantidad;referencias'));
    assert.ok(csv.trimEnd().endsWith('resistor;2;R1, R2'));
  });

  await test('un netlist vacío da una tabla con sus cabeceras, no un archivo roto', () => {
    const csv = T.csvTabla({ components: [], nets: {} }).replace('\uFEFF', '');
    assert.ok(csv.includes('red;pieza;pata'));
    assert.ok(csv.includes('tipo;cantidad;referencias'));
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
})();
