'use strict';

// Run: node --experimental-vm-modules tests/export.test.js
//
// Lo que se lleva el usuario en un archivo: las dos hojas de cálculo que
// genera el entorno digital.
//
//   · la tabla de verdad en CSV, que ya existía;
//   · la traza del osciloscopio en CSV, que es nueva: la ventana del
//     osciloscopio mide 56 px de alto y ahí un flanco se adivina, no se
//     mira. En una hoja de cálculo sí.
//
// Se comprueba el formato exacto (separador, BOM, fin de línea) porque es
// lo que hace que Excel abra el archivo en columnas y con las tildes bien,
// y no una sola columna con caracteres raros.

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
  const E = await import(mod('export-files.js'));

  const filas = csv => csv.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean);

  test('la traza sale con una fila por muestra y una columna por canal', () => {
    const csv = E.scopeCsv([[0, 1, 1, 0], [1, 1, 0, 0]], 2);
    const f = filas(csv);
    assert.equal(f.length, 5, 'cabecera + cuatro muestras');
    assert.equal(f[0], 'muestra;ch1;ch2');
    assert.equal(f[1], '1;0;1');
    assert.equal(f[4], '4;0;0');
  });

  test('el CSV lleva BOM y CRLF, como el de la tabla', () => {
    const csv = E.scopeCsv([[1, 0]], 1);
    assert.equal(csv.charCodeAt(0), 0xFEFF, 'BOM para que Excel lea las tildes');
    assert.ok(csv.includes('\r\n'), 'fin de línea de Windows');
  });

  test('un canal sin muestras deja su columna vacía, no un cero', () => {
    /* Pasa de verdad: se añade un canal al osciloscopio a mitad de la
       toma y las muestras viejas no lo tienen. Un 0 inventado sería una
       señal que no existió. */
    const csv = E.scopeCsv([[1, 1, 1]], 3);
    const f = filas(csv);
    assert.equal(f[0], 'muestra;ch1;ch2;ch3');
    assert.equal(f[1], '1;1;;');
    assert.equal(f[3], '3;1;;');
  });

  test('sin muestras sale sólo la cabecera', () => {
    const csv = E.scopeCsv([], 4);
    const f = filas(csv);
    assert.equal(f.length, 1);
    assert.equal(f[0], 'muestra;ch1;ch2;ch3;ch4');
  });

  test('las muestras más largas mandan: no se corta ninguna', () => {
    const csv = E.scopeCsv([[1, 1, 1, 1], [0]], 2);
    assert.equal(filas(csv).length, 5, 'cabecera + cuatro filas');
  });

  test('la tabla de verdad sigue saliendo igual', () => {
    const cells = [[0], [1], ['x'], [0]];
    const csv = E.tableCsv({ vars: ['A', 'B'], outs: ['Y'], cells, impl: 'sop' });
    const f = filas(csv);
    assert.equal(f[0], 'A;B;Y;m');
    assert.equal(f[1], '0;0;0;0');
    assert.equal(f[2], '0;1;1;1');
    assert.equal(f[3], '1;0;X;2', 'la indiferencia se escribe X');
    assert.equal(f[4], '1;1;0;3');
    assert.equal(f[5], '# implementación;sop');
  });

  /* ---------- V5.21 · lo que exporta Análisis ---------- */

  const M = await import(pathToFileURL(path.resolve(__dirname, '..', 'js', 'sim', 'model.js')).href);
  const AN = await import(pathToFileURL(path.resolve(__dirname, '..', 'js', 'circuitos', 'analysis.js')).href);
  const X = await import(pathToFileURL(path.resolve(__dirname, '..', 'js', 'circuitos', 'exportar.js')).href);

  /* Un divisor de 9 V con dos 1 kΩ, que es el circuito de siempre. */
  function divisor() {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vsource', 0, 0, { value: 9 });
    const r1 = M.addComp(c, 'resistor', 0, 100, { value: 1000 });
    const r2 = M.addComp(c, 'resistor', 0, 200, { value: 1000 });
    const g = M.addComp(c, 'ground', 0, 300);
    const l = (a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
    l(v, 0, r1, 0); l(r1, 1, r2, 0); l(r2, 1, g, 0); l(v, 1, g, 0);
    return { c, v, r1, r2 };
  }

  test('el CSV de Análisis lleva BOM, CRLF y una fila por pieza', () => {
    const { c, r1 } = divisor();
    const res = AN.analyze(c, { mode: 'dc' });
    const csv = X.aCSV(c, res);
    assert.equal(csv.charCodeAt(0), 0xFEFF, 'BOM para Excel');
    assert.ok(csv.includes('\r\n'), 'CRLF');
    const f = filas(csv);
    assert.equal(f[0].split(';')[0], 'Referencia');
    assert.equal(f.length, c.comps.length + 1, 'cabecera + una por pieza');
    const fila = f.find(l => l.startsWith('R1;'));
    assert.ok(fila, 'no está la fila de R1');
    const col = fila.split(';');
    assert.equal(col[1], 'resistor');
    assert.ok(Math.abs(Number(col[6]) - 4.5) < 1e-9, 'la tensión de R1 no es 4,5 V: ' + col[6]);
  });

  test('el netlist lleva el formato de ngspice y termina en .end', () => {
    const { c } = divisor();
    const net = X.aNetlist(c, { from: 1, to: 1e6, points: 100 });
    const ls = net.split('\n').filter(Boolean);
    assert.ok(ls[0].startsWith('* breadwire'), 'no empieza por el comentario de cabecera');
    assert.ok(ls.some(l => /^R\w+ \d+ \d+ 1000$/.test(l)), 'no hay una resistencia con sus dos nodos y su valor');
    assert.ok(ls.some(l => /^V\w+ \d+ \d+ dc 9$/.test(l)), 'no hay la fuente de continua');
    assert.equal(ls[ls.length - 1], '.end', 'no termina en .end');
    /* Sin fuente de alterna no se escribe .ac, y se dice. */
    assert.ok(!ls.some(l => l.startsWith('.ac')), 'no debería haber .ac sin fuente de alterna');
    assert.ok(ls.some(l => /no hay fuente de alterna/.test(l)), 'no avisa de que falta la fuente de alterna');
  });

  test('con fuente de alterna sí hay .ac, con su barrido', () => {
    const c = M.newCircuit();
    const v = M.addComp(c, 'vac', 0, 0, { value: 10, phase: 30 });
    const r = M.addComp(c, 'resistor', 0, 100, { value: 100 });
    const g = M.addComp(c, 'ground', 0, 300);
    const l = (a, ap, b, bp) => M.addWire(c, { comp: a.id, pin: ap }, { comp: b.id, pin: bp });
    l(v, 0, r, 0); l(r, 1, g, 0); l(v, 1, g, 0);
    const net = X.aNetlist(c, { from: 10, to: 1e5, points: 50 });
    assert.ok(/^V\w+ \d+ \d+ ac 10 30$/m.test(net), 'la fuente de alterna no lleva magnitud y fase');
    assert.ok(/^\.ac dec 50 10 100000$/m.test(net), 'el .ac no es el que se pidió:\n' + net);
  });

  test('el PDF es un PDF de verdad: cabecera, xref y fin', () => {
    const bytes = X.aPDF([{ titulo: 'breadwire', lineas: ['hola', 'R1 = 1000 ohm'] }]);
    const txt = Buffer.from(bytes).toString('latin1');
    assert.ok(txt.startsWith('%PDF-1.4'), 'no empieza por la cabecera');
    assert.ok(txt.trimEnd().endsWith('%%EOF'), 'no termina en %%EOF');
    assert.ok(txt.includes('/Type /Catalog'), 'no hay catálogo');
    assert.ok(txt.includes('/Type /Page'), 'no hay página');
    assert.ok(txt.includes('(hola)'), 'el texto no está en el flujo');
    assert.ok(txt.includes('(R1 = 1000 ohm)'), 'la segunda línea no está');
  });

  test('la tabla de referencias apunta a la posición exacta de cada objeto', () => {
    /* Es lo que hace que un PDF se abra o no: si los índices están
       desplazados un byte, el visor lo rechaza. Se comprueba leyendo el
       xref y mirando que en cada posición empieza el objeto que dice. */
    const bytes = X.aPDF([{ titulo: 't', lineas: ['a'] }, { titulo: 't2', lineas: ['b'] }]);
    const txt = Buffer.from(bytes).toString('latin1');
    const m = /startxref\s+(\d+)\s+%%EOF/.exec(txt);
    assert.ok(m, 'no hay startxref');
    const inicio = Number(m[1]);
    assert.equal(txt.slice(inicio, inicio + 4), 'xref', 'startxref no apunta a la tabla');
    const lineas = txt.slice(inicio).split('\n');
    const cuenta = Number(lineas[1].split(' ')[1]);
    assert.ok(cuenta >= 6, 'la tabla no tiene los objetos de dos páginas');
    for (let i = 1; i < cuenta; i++) {
      const pos = Number(lineas[2 + i].slice(0, 10));
      const esperado = `${i} 0 obj`;
      assert.equal(txt.slice(pos, pos + esperado.length), esperado,
        `la entrada ${i} de la tabla no apunta a su objeto (dice ${JSON.stringify(txt.slice(pos, pos + 8))})`);
    }
  });

  test('el PDF aguanta tildes y grados sin romperse', () => {
    const bytes = X.aPDF([{ titulo: 'Medición', lineas: ['ángulo de 30°', 'µF y Ω'] }]);
    const txt = Buffer.from(bytes).toString('latin1');
    assert.ok(txt.includes('(Medición)'), 'la tilde del título se perdió');
    assert.ok(txt.includes('30°'), 'el grado no se escribió');
    assert.ok(txt.includes('ohm'), 'el ohmio no se sustituyó por texto');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  process.exitCode = failed ? 1 : 0;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
