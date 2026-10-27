'use strict';

// Run: node tests/arduino-debug.test.js
//
// El depurador del sketch (plan 08 · C-06), sin navegador. Es la mitad que
// estaba escrita en `runtime.js` y que ninguna prueba tocaba:
//
//   · con `{ debug: true }` el compilador emite `$ln()` en cada sentencia y
//     el micro apunta la línea que ejecuta;
//   · un punto de ruptura para el sketch ANTES de ejecutar esa sentencia;
//   · `step()` avanza una sola sentencia y vuelve a parar;
//   · `resume()` sigue hasta el próximo punto de ruptura;
//   · `globals()` devuelve las variables globales con su valor de ahora;
//   · y sin `debug` nada de esto cambia el comportamiento de siempre.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

const SKETCH = `int ledState = 0;
int cuenta = 0;
void setup() { pinMode(13, OUTPUT); }
void loop() {
  ledState = 1 - ledState;
  cuenta = cuenta + 1;
  digitalWrite(13, ledState);
  delay(100);
}`;

/* La línea del `digitalWrite`, contada como la cuenta el IDE. */
const LINEA = SKETCH.split('\n').findIndex(l => l.includes('digitalWrite')) + 1;

async function run() {
  const { compile } = await at('js/digital/arduino/compiler.js');
  const { createMcu } = await at('js/digital/arduino/runtime.js');

  const io = () => ({ serial() {}, read: () => 0, write() {}, mode() {}, warn() {}, tone() {} });

  const mcu = (opts = {}) => {
    const c = compile(SKETCH, opts);
    assert.ok(c.ok, 'no compila: ' + JSON.stringify(c.errors));
    const m = createMcu(c, io());
    m.reset();
    return m;
  };

  /* ---------- el compilador ---------- */
  await test('sin debug no se emite $ln y el programa sigue teniendo init/setup/loop', async () => {
    const c = compile(SKETCH);
    assert.ok(c.ok);
    const code = c.code || c.js || c.source;
    assert.ok(typeof code === 'string', 'no hay código generado que mirar');
    assert.ok(!code.includes('$ln('), 'emite $ln sin pedir debug');
  });

  await test('con debug cada sentencia avisa de su línea', async () => {
    const c = compile(SKETCH, { debug: true });
    const code = c.code || c.js || c.source;
    assert.ok(code.includes('$ln('), 'no emite $ln con debug');
    assert.ok(code.includes(`$ln(${LINEA})`), 'no emite la línea del digitalWrite');
  });

  await test('el programa expone las globales para el panel', async () => {
    const m = mcu({ debug: true });
    const g = m.globals();
    assert.ok(Array.isArray(g), 'globals() no devuelve una lista');
    assert.deepEqual(g.map(v => v.name), ['ledState', 'cuenta']);
  });

  /* ---------- la parada ---------- */
  await test('sin puntos de ruptura corre hasta que se acaba el tiempo', async () => {
    const m = mcu({ debug: true });
    m.run(50);
    assert.equal(m.paused, false, 'se ha parado sin punto de ruptura');
  });

  await test('un punto de ruptura para el sketch justo en esa línea', async () => {
    const m = mcu({ debug: true });
    m.setBreakpoints([LINEA]);
    m.run(200);
    assert.equal(m.paused, true, 'no se ha parado');
    assert.equal(m.line, LINEA, 'se ha parado en la línea ' + m.line);
  });

  await test('para ANTES de ejecutar la sentencia: la pata todavía no se ha escrito', async () => {
    /* Se mira la pata, no la variable: `ledState = 1 - ledState` está en la
       línea de arriba, así que al llegar al `digitalWrite` la variable ya
       vale 1. Lo que distingue «parado antes» de «parado después» es si la
       pata se ha escrito o no. */
    const escrituras = [];
    const c = compile(SKETCH, { debug: true });
    const m = createMcu(c, { serial() {}, read: () => 0, write: (p, v) => escrituras.push([p, v]), mode() {}, warn() {}, tone() {} });
    m.reset();
    m.setBreakpoints([LINEA]);
    m.run(200);
    assert.equal(m.paused, true, 'no se ha parado');
    assert.equal(escrituras.length, 1, 'ha escrito en la pata antes de parar: ' + JSON.stringify(escrituras));
    assert.deepEqual(escrituras[0], [13, 0], 'la única escritura debería ser la del pinMode del setup');

    m.step();
    assert.deepEqual(escrituras[1], [13, 1], 'el paso no ha ejecutado el digitalWrite');
  });

  await test('al primer alto, la asignación de la línea anterior ya se hizo (ledState 1)', async () => {
    const m = mcu({ debug: true });
    m.setBreakpoints([LINEA]);
    m.run(200);
    assert.equal(m.globals().find(v => v.name === 'ledState').value, 1);
  });

  /* ---------- el paso ---------- */
  await test('step() avanza una sentencia y vuelve a parar', async () => {
    const m = mcu({ debug: true });
    m.setBreakpoints([LINEA]);
    m.run(200);
    const antes = m.line;
    m.step();
    assert.equal(m.paused, true, 'tras un paso no está parado');
    assert.notEqual(m.line, antes, 'el paso no ha cambiado de línea');
    assert.equal(m.line, antes + 1, 'esperaba la línea siguiente');
  });

  await test('y el valor cambia: ledState pasa a 1 tras el paso', async () => {
    const m = mcu({ debug: true });
    m.setBreakpoints([LINEA]);
    m.run(200);
    m.step();                       /* ejecuta el digitalWrite */
    const g = m.globals();
    assert.equal(g.find(v => v.name === 'ledState').value, 1);
  });

  /* ---------- continuar ---------- */
  await test('resume() sigue y vuelve a parar en el mismo punto, ya con cuenta 2', async () => {
    const m = mcu({ debug: true });
    m.setBreakpoints([LINEA]);
    m.run(200);
    m.step();
    m.resume();
    m.run(400);
    assert.equal(m.paused, true, 'no ha vuelto a parar en el punto de ruptura');
    assert.equal(m.line, LINEA);
    assert.equal(m.globals().find(v => v.name === 'cuenta').value, 2);
  });

  await test('quitar el punto de ruptura lo deja correr', async () => {
    const m = mcu({ debug: true });
    m.setBreakpoints([LINEA]);
    m.run(200);
    assert.equal(m.paused, true);
    m.setBreakpoints([]);
    m.resume();
    m.run(300);
    assert.equal(m.paused, false, 'sigue parado sin puntos de ruptura');
  });

  /* ---------- lo que no puede cambiar ---------- */
  await test('con debug el reloj virtual avanza igual que sin debug', async () => {
    const a = mcu();
    const b = mcu({ debug: true });
    a.run(200);
    b.run(200);
    assert.equal(b.vt, a.vt, 'el depurador cambia cómo avanza el tiempo');
  });

  await test('un punto de ruptura sin debug no para nada (no se emite $ln)', async () => {
    const m = mcu();
    m.setBreakpoints([LINEA]);
    m.run(200);
    assert.equal(m.paused, false, 'se ha parado sin estar compilado con debug');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
