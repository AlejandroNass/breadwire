'use strict';

// Run: node tests/scope.test.js
// El osciloscopio de señales digitales. Aquí se prueban las piezas puras:
// guardar muestras, dibujar la onda cuadrada, medir flancos y periodo,
// elegir las marcas del eje y sacar el CSV. La ventana (DOM) la prueba
// `tools/t-scope.cjs` en Chrome.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const MODULE = pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', 'scope.js')).href;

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
  const S = await import(MODULE);

  /* ---------- 1 · guardar muestras ---------- */
  test('la traza se queda con las últimas muestras', () => {
    const ser = [];
    for (let i = 0; i < 10; i++) S.pushSample(ser, i % 2, 4);
    assert.equal(ser.length, 4, 'el tope se respeta');
    assert.deepEqual(ser, [0, 1, 0, 1], 'y son las de más al final, en orden');
  });

  test('un valor raro se guarda como 1 o 0, nunca como NaN', () => {
    const ser = [];
    S.pushSample(ser, undefined);
    S.pushSample(ser, 'x');
    S.pushSample(ser, 0);
    S.pushSample(ser, 7);
    assert.equal(ser.length, 4);
    assert.ok(ser.every(v => v === 0 || v === 1),
      'sólo 1 y 0, aunque llegue undefined o una cadena: ' + JSON.stringify(ser));
    assert.equal(ser[0], 0, 'lo que no es verdadero es 0');
    assert.equal(ser[3], 1, 'y lo que sí, 1');
  });

  /* ---------- 2 · la onda cuadrada ---------- */
  test('con menos de dos muestras no hay onda que dibujar', () => {
    assert.equal(S.squarePath([], 0, 0, 100, 40), '');
    assert.equal(S.squarePath([1], 0, 0, 100, 40), '');
    assert.equal(S.squarePath(null, 0, 0, 100, 40), '');
  });

  /* Los cantos de verdad: pares de `L` en la misma x con distinta altura.
     `scopePath` (de `lib.js`) emite un par también cuando el nivel no
     cambia —dos `L` a la misma altura, un punto de más que no se ve—, así
     que aquí se cuentan sólo los que suben o bajan. */
  const flancos = d => (d.match(/L([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)/g) || [])
    .map(p => /L([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)/.exec(p))
    .filter(m => m[2] !== m[4]);

  test('la onda es escalonada: canto vertical y meseta horizontal', () => {
    const d = S.squarePath([0, 1, 1, 0], 0, 0, 300, 40);
    assert.ok(d.startsWith('M'), 'empieza en un punto');
    const f = flancos(d);
    assert.equal(f.length, 2, 'dos flancos: sube y baja');
    for (const m of f) assert.equal(m[1], m[3], 'el canto no se inclina: misma x arriba y abajo');
  });

  test('una señal que no cambia es una línea recta', () => {
    const d = S.squarePath([1, 1, 1, 1], 0, 0, 300, 40);
    assert.equal(flancos(d).length, 0, 'sin cambios no hay ningún canto');
    const ys = (d.match(/-?[\d.]+/g) || []).filter((_, i) => i % 2 === 1);
    assert.equal(new Set(ys).size, 1, 'todo el trazo va a la misma altura');
  });

  /* ---------- 3 · las medidas ---------- */
  test('un canal siempre a 1: sin flancos y 100 % alto', () => {
    const st = S.channelStats([1, 1, 1, 1, 1]);
    assert.equal(st.edges, 0);
    assert.equal(st.pulses, 0);
    assert.equal(st.duty, 1);
    assert.equal(st.last, 1);
    assert.equal(st.period, 0, 'sin dos subidas no hay periodo que dar');
  });

  test('un reloj alterno: un flanco por muestra y periodo 2', () => {
    const st = S.channelStats([0, 1, 0, 1, 0, 1]);
    assert.equal(st.edges, 5, 'cinco cambios en seis muestras');
    assert.equal(st.pulses, 3, 'tres subidas');
    assert.equal(st.period, 2, 'una subida cada dos muestras');
    assert.equal(Math.round(st.duty * 100), 50);
  });

  test('un pulso suelto se cuenta una vez', () => {
    const st = S.channelStats([0, 0, 1, 1, 0, 0]);
    assert.equal(st.pulses, 1);
    assert.equal(st.edges, 2, 'sube y baja');
    assert.equal(st.period, 0, 'con una sola subida no se inventa un periodo');
  });

  test('un canal vacío no rompe nada', () => {
    const st = S.channelStats([]);
    assert.deepEqual(
      { n: st.n, edges: st.edges, duty: st.duty, last: st.last, period: st.period },
      { n: 0, edges: 0, duty: 0, last: 0, period: 0 });
  });

  /* ---------- 4 · el eje del tiempo ---------- */
  test('las marcas del eje van de la más vieja a la última muestra', () => {
    const t = S.axisTicks(100);
    assert.ok(t.length >= 3, 'hay varias marcas');
    assert.equal(t[t.length - 1], 99, 'la última es la muestra más reciente');
    for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1], 'van en orden');
  });

  test('con muy pocas muestras no se rotula un eje', () => {
    assert.deepEqual(S.axisTicks(1), []);
    assert.deepEqual(S.axisTicks(0), []);
  });

  /* ---------- 5 · el CSV ---------- */
  test('el CSV lleva una columna por canal y se alinea por el final', () => {
    const csv = S.csvOf([
      { id: 'a', label: 'A', series: [0, 1, 1] },
      { id: 'b', label: 'B', series: [1] }
    ]);
    const rows = csv.split('\n');
    assert.equal(rows[0], 'muestra,A,B', 'cabecera con el nombre de cada canal');
    assert.equal(rows.length, 4, 'cabecera + tres muestras');
    /* B sólo tiene la última: las dos primeras filas van vacías, no con
       un 0 que no se ha medido. */
    assert.equal(rows[1], '0,0,');
    assert.equal(rows[2], '1,1,');
    assert.equal(rows[3], '2,1,1');
  });

  test('sin canales el CSV es vacío', () => {
    assert.equal(S.csvOf([]), '');
    assert.equal(S.csvOf(null), '');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
