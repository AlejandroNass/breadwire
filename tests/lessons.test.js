'use strict';

// Run: node tests/lessons.test.js
//
// Las lecciones guiadas (plan 06 · N-13), sin navegador:
//
//   · `validLesson` acepta una lección bien formada y rechaza lo que no lo está
//     (sin pasos, con un entorno que no existe, con un href que se sale);
//   · `loadLessons` filtra las que no valen en vez de reventar;
//   · el progreso se guarda, se lee y se acota al número de pasos;
//   · `lessonDone` sólo dice que sí al llegar al último paso.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

function fakeStore() {
  const d = {};
  return {
    d,
    getItem: k => (k in d ? d[k] : null),
    setItem: (k, v) => { d[k] = String(v); },
    removeItem: k => { delete d[k]; }
  };
}

const BUENA = {
  id: 'demo', minutes: 10,
  title: { es: 'Demo', en: 'Demo' },
  steps: [
    { env: 'circuitos', href: 'circuitos.html?ejemplo=divisor', text: { es: 'Uno' } },
    { env: 'traductor', href: 'index.html?ejemplo=divisor', text: { es: 'Dos' } }
  ]
};

async function run() {
  const L = await at('js/lessons.js');

  /* ---------- validación ---------- */
  await test('una lección bien formada vale', () => {
    assert.equal(L.validLesson(BUENA), true);
  });

  await test('sin pasos no vale', () => {
    assert.equal(L.validLesson({ ...BUENA, steps: [] }), false);
  });

  await test('un entorno que no existe no vale', () => {
    const mala = { ...BUENA, steps: [{ env: 'photoshop', href: 'index.html', text: { es: 'x' } }] };
    assert.equal(L.validLesson(mala), false);
  });

  await test('un href que se sale de la aplicación no vale', () => {
    const mala = { ...BUENA, steps: [{ env: 'traductor', href: 'https://ejemplo.com/x.html', text: { es: 'x' } }] };
    assert.equal(L.validLesson(mala), false);
  });

  await test('un paso sin texto no vale', () => {
    const mala = { ...BUENA, steps: [{ env: 'traductor', href: 'index.html' }] };
    assert.equal(L.validLesson(mala), false);
  });

  /* ---------- carga ---------- */
  await test('loadLessons se queda con las buenas y tira las malas', async () => {
    const items = await L.loadLessons(async () => ({ items: [BUENA, { id: 'rota' }, null] }));
    assert.equal(items.length, 1);
    assert.equal(items[0].id, 'demo');
  });

  await test('el JSON de verdad del proyecto pasa la validación', async () => {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'ejemplos/lecciones/index.json'), 'utf8'));
    const items = await L.loadLessons(async () => raw);
    assert.ok(items.length >= 1, 'el index.json no trae ninguna lección válida');
    const ohm = items.find(l => l.id === 'ley-de-ohm');
    assert.ok(ohm, 'falta la lección de la ley de Ohm');
    assert.ok(ohm.steps.length >= 3);
  });

  /* ---------- progreso ---------- */
  await test('sin almacén el paso es 0 y no revienta', () => {
    assert.equal(L.lessonStep('demo', { storage: null }), 0);
    assert.equal(L.setLessonStep(BUENA, 1, { storage: null }), 1);
  });

  await test('el paso se guarda y se lee', () => {
    const storage = fakeStore();
    assert.equal(L.lessonStep('demo', { storage }), 0);
    L.setLessonStep(BUENA, 1, { storage });
    assert.equal(L.lessonStep('demo', { storage }), 1);
  });

  await test('el paso se acota: no pasa de los pasos que hay ni baja de 0', () => {
    const storage = fakeStore();
    assert.equal(L.setLessonStep(BUENA, 99, { storage }), BUENA.steps.length);
    assert.equal(L.setLessonStep(BUENA, -5, { storage }), 0);
  });

  await test('lessonDone sólo al llegar al último paso', () => {
    const storage = fakeStore();
    L.setLessonStep(BUENA, 1, { storage });
    assert.equal(L.lessonDone(BUENA, { storage }), false);
    L.setLessonStep(BUENA, 2, { storage });
    assert.equal(L.lessonDone(BUENA, { storage }), true);
  });

  await test('dos lecciones no comparten el paso', () => {
    const storage = fakeStore();
    const otra = { ...BUENA, id: 'otra' };
    L.setLessonStep(BUENA, 2, { storage });
    assert.equal(L.lessonStep('otra', { storage }), 0);
    L.setLessonStep(otra, 1, { storage });
    assert.equal(L.lessonStep('demo', { storage }), 2);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
