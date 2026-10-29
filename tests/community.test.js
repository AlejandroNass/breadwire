'use strict';

// Run: node tests/community.test.js
//
// Comunidad y clases (plan 03 · T1 y T4). Es el último de los ocho módulos que
// ninguna página carga que se puede probar de verdad: el de `upload.js` pide un
// puerto serie. Son 69 líneas que hablan con Supabase y que **no ejecutaba
// nadie** —falta el botón «Denunciar» y la página de la clase—.
//
// Aquí no se prueba Supabase: se prueba **lo que el módulo decide antes de
// llamarlo**. Por eso el cliente es un doble que apunta las llamadas, y lo que
// se comprueba es:
//
//   · sin cliente, todas las funciones dicen `offline` y **no llaman a nada**;
//   · lo que se valida en casa no viaja: un motivo de dos letras, un nombre de
//     clase vacío o un código de seis caracteres mal escrito se rechazan sin
//     hacer la petición;
//   · lo que sí viaja va **limpio**: sin espacios de sobra, el código en
//     mayúsculas, y `passed` como booleano;
//   · cada función escribe en **su** tabla y con **sus** columnas;
//   · el error del servidor se convierte en `{ ok: false, error: mensaje }` y
//     nunca se traga.

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const C = await import(pathToFileURL(path.join(__dirname, '..', 'js', 'auth', 'community.js')).href);

  /* Doble de Supabase: apunta cada llamada y devuelve lo que se le diga.
     La cadena es «thenable» para que `await sb.from(...).select(...)` funcione
     igual que con el cliente de verdad. */
  function clienteFalso(respuesta = { data: [], error: null }) {
    const llamadas = [];
    const cadena = tabla => {
      const api = {
        insert: v => { llamadas.push({ tabla, op: 'insert', v }); return api; },
        upsert: v => { llamadas.push({ tabla, op: 'upsert', v }); return api; },
        select: cols => { llamadas.push({ tabla, op: 'select', cols }); return api; },
        order: (col, opts) => { llamadas.push({ tabla, op: 'order', col, opts }); return api; },
        eq: (col, val) => { llamadas.push({ tabla, op: 'eq', col, val }); return api; },
        single: () => { llamadas.push({ tabla, op: 'single' }); return Promise.resolve(respuesta); },
        then: (ok, ko) => Promise.resolve(respuesta).then(ok, ko)
      };
      return api;
    };
    return {
      from: t => { llamadas.push({ op: 'from', tabla: t }); return cadena(t); },
      rpc: (fn, args) => { llamadas.push({ op: 'rpc', fn, args }); return Promise.resolve(respuesta); },
      llamadas
    };
  }

  const ops = sb => sb.llamadas.filter(l => l.op !== 'from');

  console.log('Comunidad y clases (isla)');

  await test('sin cliente, todas dicen `offline`', async () => {
    const fns = [
      sb => C.reportProject(sb, 'p1', 'spam'),
      sb => C.createClass(sb, 'Clase'),
      sb => C.myClasses(sb),
      sb => C.assign(sb, 'c1', 'and-2'),
      sb => C.submissionsOf(sb, 'a1'),
      sb => C.joinClass(sb, 'ABC123'),
      sb => C.myAssignments(sb, 'c1'),
      sb => C.submit(sb, 'a1', true)
    ];
    for (const f of fns) {
      const r = await f(null);
      assert.deepStrictEqual(r, { ok: false, error: 'offline' }, 'una no dijo offline sin cliente');
    }
  });

  await test('un motivo de dos letras o de 500 no viaja', async () => {
    const sb = clienteFalso();
    assert.deepStrictEqual(await C.reportProject(sb, 'p1', 'ab'), { ok: false, error: 'reason' });
    assert.deepStrictEqual(await C.reportProject(sb, 'p1', 'x'.repeat(501)), { ok: false, error: 'reason' });
    assert.deepStrictEqual(ops(sb), [], 'llamó al servidor con un motivo inválido');
  });

  await test('el motivo viaja limpio y a la tabla `reports`', async () => {
    const sb = clienteFalso({ data: null, error: null });
    const r = await C.reportProject(sb, 'proj-9', '  copia descarada  ');
    assert.strictEqual(r.ok, true);
    assert.deepStrictEqual(ops(sb), [{ tabla: 'reports', op: 'insert', v: { project: 'proj-9', reason: 'copia descarada' } }]);
  });

  await test('el nombre de la clase se valida en casa y se recorta', async () => {
    const sb = clienteFalso({ data: { id: 'c1', name: 'X', code: 'ABC123' }, error: null });
    assert.deepStrictEqual(await C.createClass(sb, '   '), { ok: false, error: 'name' });
    assert.deepStrictEqual(await C.createClass(sb, 'x'.repeat(81)), { ok: false, error: 'name' });
    assert.deepStrictEqual(ops(sb), [], 'llamó al servidor con un nombre inválido');

    const r = await C.createClass(sb, '  4ºA Tecnología  ');
    assert.strictEqual(r.ok, true);
    assert.deepStrictEqual(r.data, { id: 'c1', name: 'X', code: 'ABC123' });
    const insert = ops(sb)[0];
    assert.strictEqual(insert.tabla, 'classes');
    assert.deepStrictEqual(insert.v, { name: '4ºA Tecnología' });
    assert.ok(ops(sb).some(o => o.op === 'select' && /code/.test(o.cols)), 'no pidió el código de la clase');
  });

  await test('el código de la clase se sube a mayúsculas y se valida', async () => {
    const sb = clienteFalso({ data: { class_id: 'c1' }, error: null });
    assert.deepStrictEqual(await C.joinClass(sb, 'abc12'), { ok: false, error: 'code' });
    assert.deepStrictEqual(await C.joinClass(sb, 'ABC12-'), { ok: false, error: 'code' });
    assert.deepStrictEqual(ops(sb), [], 'llamó con un código inválido');

    const r = await C.joinClass(sb, '  ab12cd ');
    assert.strictEqual(r.ok, true);
    assert.deepStrictEqual(ops(sb), [{ op: 'rpc', fn: 'join_class', args: { join_code: 'AB12CD' } }]);
  });

  await test('cada función escribe en su tabla y con sus columnas', async () => {
    const sb = clienteFalso({ data: { id: 'a1' }, error: null });
    await C.assign(sb, 'c1', 'and-2');
    await C.submissionsOf(sb, 'a1');
    await C.myAssignments(sb, 'c1');
    await C.myClasses(sb);

    const tabla = op => sb.llamadas.filter(l => l.tabla === op && l.op !== 'from');
    assert.deepStrictEqual(tabla('assignments')[0].v, { class: 'c1', challenge: 'and-2', due: null }, 'la tarea no va como debe');
    assert.ok(sb.llamadas.some(l => l.tabla === 'submissions' && l.op === 'eq' && l.col === 'assignment' && l.val === 'a1'), 'las entregas no se filtran por tarea');
    assert.ok(sb.llamadas.some(l => l.tabla === 'classes' && l.op === 'order' && l.opts && l.opts.ascending === false), 'las clases no van de la más nueva a la más vieja');
  });

  await test('la entrega reescribe la del alumno y guarda `passed` como booleano', async () => {
    const sb = clienteFalso({ data: null, error: null });
    await C.submit(sb, 'a1', 1, { nota: 7 });
    const up = ops(sb)[0];
    assert.strictEqual(up.op, 'upsert', 'no usa upsert: se duplicarían las entregas');
    assert.strictEqual(up.v.assignment, 'a1');
    assert.strictEqual(up.v.passed, true, 'passed no se convirtió a booleano');
    assert.deepStrictEqual(up.v.result, { nota: 7 });
    assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(up.v.submitted_at), 'la fecha no es ISO');
  });

  await test('el error del servidor se cuenta, no se traga', async () => {
    const conMensaje = clienteFalso({ data: null, error: { message: 'permission denied' } });
    assert.deepStrictEqual(await C.myClasses(conMensaje), { ok: false, error: 'permission denied' });

    const sinMensaje = clienteFalso({ data: null, error: { code: 'PGRST205' } });
    const r = await C.myClasses(sinMensaje);
    assert.strictEqual(r.ok, false);
    assert.ok(/PGRST205/.test(r.error), 'el código del error se perdió: ' + r.error);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
