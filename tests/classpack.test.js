'use strict';

// Run: node tests/classpack.test.js
//
// Paquete de clase sin servidor (plan 06 · N-12). El módulo es la BASE: crear
// el paquete, leerlo, recoger el resultado de un alumno y sacar la hoja del
// profesor. Ninguna página lo carga todavía —la interfaz es lo que falta—, y
// por eso hasta hoy no lo tocaba ninguna prueba: 59 líneas escritas que nadie
// ejecutaba. Esto es lo que se comprueba:
//
//   · el paquete que se construye se puede volver a leer (ida y vuelta), y
//     sale con su formato, su tipo y su fecha;
//   · los retos se deduplican y los vacíos se tiran, y el texto se recorta
//     (un título de 500 caracteres no puede acabar en un fichero);
//   · un fichero que no es un paquete se rechaza con un motivo concreto, no
//     con un «error» genérico: `json`, `not_classpack`, `format` o `empty`;
//   · un paquete con retos que ya no existen se acepta **y avisa** (`missing`),
//     que es lo que hace falta cuando el catálogo cambia de un curso a otro;
//   · la hoja del profesor tiene una fila por alumno y una columna por reto,
//     con sus totales, y no se cuela lo que no es de esa clase.
//
// El emparejamiento va **por id** desde el 29 oct (PLAN 1.7): el paquete lleva
// el suyo y el resultado del alumno lo copia, así que dos clases con el mismo
// título ya no se mezclan. Un resultado viejo, de antes del id, cae al título
// —como se hacía— y su fila sale con `legacy: true` para poder decirlo.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const CP = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'classpack.js')).href);
  const { buildClassPack, parseClassPack, studentResult, readResults, CLASSPACK_FORMAT, CLASSPACK_EXT } = CP;

  console.log('Paquete de clase (N-12)');

  await test('el paquete sale con su formato, su tipo y su fecha', () => {
    const p = buildClassPack({ title: 'Electrónica 4ºA', teacher: 'Marta', challenges: ['and-2'] }, 0);
    assert.strictEqual(p.app, 'breadwire');
    assert.strictEqual(p.type, 'classpack');
    assert.strictEqual(p.format, CLASSPACK_FORMAT);
    assert.strictEqual(p.title, 'Electrónica 4ºA');
    assert.strictEqual(p.teacher, 'Marta');
    assert.deepStrictEqual(p.challenges, ['and-2']);
    assert.strictEqual(p.created, new Date(0).toISOString());
    assert.strictEqual(CLASSPACK_EXT, '.breadwire-class.json');
  });

  await test('los retos repetidos se quitan y los vacíos se tiran', () => {
    const p = buildClassPack({ title: 'X', challenges: ['and-2', 'and-2', '', null, 'bcd-7seg', 'and-2'] });
    assert.deepStrictEqual(p.challenges, ['and-2', 'bcd-7seg']);
  });

  await test('el título se recorta a 120 y las notas a 4000', () => {
    const p = buildClassPack({ title: 'a'.repeat(500), notes: 'b'.repeat(9000), challenges: ['and-2'] });
    assert.strictEqual(p.title.length, 120);
    assert.strictEqual(p.notes.length, 4000);
  });

  await test('sin título el paquete se llama «Clase»', () => {
    assert.strictEqual(buildClassPack({ challenges: ['and-2'] }).title, 'Clase');
  });

  await test('ida y vuelta: el paquete que se construye se vuelve a leer', () => {
    const p = buildClassPack({ title: 'Clase 1', teacher: 'Marta', notes: 'dos retos', challenges: ['and-2', 'bcd-7seg'] });
    const r = parseClassPack(JSON.stringify(p));
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.pack.title, 'Clase 1');
    assert.deepStrictEqual(r.pack.challenges, ['and-2', 'bcd-7seg']);
    assert.deepStrictEqual(r.missing, []);
  });

  await test('un fichero que no es un paquete se rechaza con su motivo', () => {
    assert.deepStrictEqual(parseClassPack('{roto'), { ok: false, error: 'json' });
    assert.deepStrictEqual(parseClassPack({ app: 'breadwire', type: 'otra-cosa' }), { ok: false, error: 'not_classpack' });
    assert.deepStrictEqual(parseClassPack({ app: 'breadwire', type: 'classpack', format: 99 }), { ok: false, error: 'format' });
    assert.deepStrictEqual(parseClassPack({ app: 'breadwire', type: 'classpack', format: 1, challenges: [] }), { ok: false, error: 'empty' });
    assert.deepStrictEqual(parseClassPack(null), { ok: false, error: 'not_classpack' });
  });

  await test('un reto que ya no existe se acepta y se avisa en `missing`', () => {
    const p = buildClassPack({ title: 'Vieja', challenges: ['and-2', 'reto-retirado'] });
    const r = parseClassPack(p, ['and-2', 'bcd-7seg']);
    assert.strictEqual(r.ok, true);
    assert.deepStrictEqual(r.missing, ['reto-retirado']);
  });

  await test('el alumno entrega una casilla por reto del paquete', () => {
    const p = buildClassPack({ title: 'Clase 1', challenges: ['and-2', 'bcd-7seg'] });
    const r = studentResult(p, 'Lucía', ['and-2'], 0);
    assert.strictEqual(r.type, 'classresult');
    assert.strictEqual(r.pack, 'Clase 1');
    assert.strictEqual(r.student, 'Lucía');
    assert.deepStrictEqual(r.results, [{ id: 'and-2', passed: true }, { id: 'bcd-7seg', passed: false }]);
    assert.strictEqual(r.at, new Date(0).toISOString());
  });

  await test('la hoja del profesor: una fila por alumno y totales por reto', () => {
    const p = buildClassPack({ title: 'Clase 1', challenges: ['and-2', 'bcd-7seg', 'mayoria-3'] });
    const rs = [
      studentResult(p, 'Lucía', ['and-2', 'bcd-7seg'], 0),
      studentResult(p, 'Hugo', ['and-2'], 0),
      studentResult(p, 'Nora', [], 0)
    ];
    const sheet = readResults(p, rs);
    assert.deepStrictEqual(sheet.columns, ['and-2', 'bcd-7seg', 'mayoria-3']);
    assert.deepStrictEqual(sheet.rows.map(r => r.student), ['Lucía', 'Hugo', 'Nora']);
    assert.deepStrictEqual(sheet.rows[0].passed, [true, true, false]);
    assert.deepStrictEqual(sheet.totals, [2, 1, 0]);
  });

  await test('la hoja no se traga lo que no es de esa clase ni la basura', () => {
    const p = buildClassPack({ title: 'Clase 1', challenges: ['and-2'] });
    const otra = buildClassPack({ title: 'Clase 2', challenges: ['and-2'] });
    const rs = [studentResult(p, 'Lucía', ['and-2'], 0), studentResult(otra, 'Hugo', ['and-2'], 0), null, {}, 'texto'];
    const sheet = readResults(p, rs);
    assert.deepStrictEqual(sheet.rows.map(r => r.student), ['Lucía']);
    assert.deepStrictEqual(sheet.totals, [1]);
  });

  /* ---------- el id de la clase (PLAN 1.7) ---------- */
  await test('el paquete lleva un id, y dos clases no lo comparten', () => {
    const a = buildClassPack({ title: 'X', challenges: ['and-2'] });
    const b = buildClassPack({ title: 'X', challenges: ['and-2'] });
    assert.ok(typeof a.id === 'string' && a.id.length >= 8, 'el paquete no trae id: ' + a.id);
    assert.notStrictEqual(a.id, b.id, 'dos clases con el mismo título salen con el mismo id');
  });

  await test('el resultado del alumno copia el id del paquete', () => {
    const p = buildClassPack({ title: 'Clase 1', challenges: ['and-2'] });
    assert.strictEqual(studentResult(p, 'Lucía', ['and-2'], 0).packId, p.id);
  });

  await test('dos clases con el mismo título ya no se mezclan', () => {
    const a = buildClassPack({ title: 'Tecnología', challenges: ['and-2'] });
    const b = buildClassPack({ title: 'Tecnología', challenges: ['and-2'] });
    const sheet = readResults(a, [studentResult(a, 'Lucía', ['and-2'], 0), studentResult(b, 'Hugo', [], 0)]);
    assert.deepStrictEqual(sheet.rows.map(r => r.student), ['Lucía'], 'entró el alumno de la otra clase');
    assert.deepStrictEqual(sheet.totals, [1]);
  });

  await test('un resultado viejo (sin id) cae al título y se marca `legacy`', () => {
    const p = buildClassPack({ title: 'Clase 1', challenges: ['and-2'] });
    const viejo = {
      app: 'breadwire', type: 'classresult', format: CLASSPACK_FORMAT,
      pack: 'Clase 1', student: 'Hugo', results: [{ id: 'and-2', passed: true }]
    };
    const sheet = readResults(p, [viejo]);
    assert.deepStrictEqual(sheet.rows.map(r => r.student), ['Hugo']);
    assert.strictEqual(sheet.rows[0].legacy, true, 'un resultado sin packId no se marca como viejo');
    assert.deepStrictEqual(sheet.totals, [1]);
  });

  await test('un paquete viejo (sin id) sigue emparejando por título', () => {
    const viejo = buildClassPack({ title: 'Clase 1', challenges: ['and-2'] });
    delete viejo.id;
    const r = {
      app: 'breadwire', type: 'classresult', format: CLASSPACK_FORMAT,
      pack: 'Clase 1', student: 'Nora', results: [{ id: 'and-2', passed: false }]
    };
    const sheet = readResults(viejo, [r]);
    assert.deepStrictEqual(sheet.rows.map(x => x.student), ['Nora'], 'un paquete sin id debería caer al título');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
