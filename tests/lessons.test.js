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

  /* ---------- V6.09 · cinco lecciones ---------- */
  /* La fase 6 pide cinco lecciones, y una lección que manda a un ejemplo
     que no existe no es una lección: es un enlace roto que se descubre a
     mitad. Aquí se comprueba contra los ejemplos de verdad de cada
     entorno —el módulo que los pinta, no una lista copiada— y que los
     tres idiomas están. */
  const crudo = JSON.parse(fs.readFileSync(path.join(ROOT, 'ejemplos/lecciones/index.json'), 'utf8'));

  await test('hay cinco lecciones con id único', async () => {
    const items = await L.loadLessons(async () => crudo);
    assert.equal(items.length, 5, 'hay ' + items.length + ' lecciones válidas de ' + (crudo.items || []).length);
    assert.equal(new Set(items.map(l => l.id)).size, items.length, 'ids repetidos');
  });

  await test('cada lección con nivel, minutos y al menos dos pasos', async () => {
    const items = await L.loadLessons(async () => crudo);
    for (const l of items) {
      assert.ok(['beginner', 'intermediate', 'advanced'].includes(l.level), l.id + ': nivel ' + l.level);
      assert.ok(Number(l.minutes) > 0, l.id + ': sin minutos');
      assert.ok(l.steps.length >= 2, l.id + ': ' + l.steps.length + ' paso(s)');
    }
    const niveles = new Set(items.map(l => l.level));
    assert.equal(niveles.size, 3, 'faltan niveles: ' + [...niveles].join(', '));
  });

  await test('título y texto de cada paso en los tres idiomas', async () => {
    const items = await L.loadLessons(async () => crudo);
    for (const l of items) {
      for (const lang of ['es', 'en', 'ja']) {
        assert.ok(l.title[lang], l.id + ': title.' + lang);
      }
      for (const [i, s] of l.steps.entries()) {
        for (const lang of ['es', 'en', 'ja']) {
          assert.ok(s.text[lang], l.id + ' paso ' + (i + 1) + ': text.' + lang);
        }
      }
    }
  });

  await test('cada paso abre un ejemplo que existe en su entorno', async () => {
    const items = await L.loadLessons(async () => crudo);
    const circ = (await at('js/circuitos/examples.js')).EXAMPLES.map(e => e.id);
    const sim = (await at('js/sim/examples.js')).EXAMPLES.map(e => e.id);
    const dig = (await at('js/digital/arduino/examples.js')).SKETCHES.map(e => e.id);
    /* El traductor no tiene registro de ids: los que entiende están en el
       mapa de `js/editor/main.js`. Se leen de ahí, que es la única verdad
       —si alguien añade `?ejemplo=medidor` a una lección sin engancharlo,
       esto lo dice. */
    const fuente = fs.readFileSync(path.join(ROOT, 'js/editor/main.js'), 'utf8');
    const mapa = fuente.match(/const cargar = \{([\s\S]*?)\}\[/);
    assert.ok(mapa, 'no se encuentra el mapa de ejemplos del traductor en main.js');
    const trad = [...mapa[1].matchAll(/(\w+):\s*\w+/g)].map(m => m[1]);
    assert.ok(trad.length >= 2, 'el mapa del traductor tiene ' + trad.length + ' ejemplos');

    const donde = { circuitos: circ, simulador: sim, digital: dig, traductor: trad };
    for (const l of items) {
      for (const [i, s] of l.steps.entries()) {
        const m = String(s.href).match(/\?ejemplo=([^&#]+)/);
        assert.ok(m, l.id + ' paso ' + (i + 1) + ': el href no lleva ejemplo (' + s.href + ')');
        const id = decodeURIComponent(m[1]);
        assert.ok(donde[s.env].includes(id),
          l.id + ' paso ' + (i + 1) + ': «' + id + '» no está entre los ejemplos de ' + s.env +
          ' (' + donde[s.env].join(', ') + ')');
      }
    }
  });

  await test('cada paso apunta a una página que está en el disco', async () => {
    const items = await L.loadLessons(async () => crudo);
    for (const l of items) {
      for (const [i, s] of l.steps.entries()) {
        const pagina = String(s.href).split(/[?#]/)[0];
        assert.ok(fs.existsSync(path.join(ROOT, pagina)), l.id + ' paso ' + (i + 1) + ': no existe ' + pagina);
      }
    }
  });

  await test('el entorno del paso y su página son el mismo', async () => {
    const items = await L.loadLessons(async () => crudo);
    const PAGINA = { traductor: 'index.html', digital: 'digital.html', simulador: 'simulador.html', circuitos: 'circuitos.html' };
    for (const l of items) {
      for (const [i, s] of l.steps.entries()) {
        const pagina = String(s.href).split(/[?#]/)[0];
        assert.equal(pagina, PAGINA[s.env], l.id + ' paso ' + (i + 1) + ': dice ' + s.env + ' y abre ' + pagina);
      }
    }
  });

  await test('el progreso de cada lección se guarda por separado', async () => {
    const items = await L.loadLessons(async () => crudo);
    const storage = fakeStore();
    for (const l of items) {
      L.setLessonStep(l, l.steps.length, { storage });
      assert.equal(L.lessonDone(l, { storage }), true, l.id + ' no se marca hecha');
    }
    /* Todas hechas a la vez y cada una con su paso: no se pisan. */
    const guardado = JSON.parse(storage.getItem(L.PROGRESS_KEY));
    assert.equal(Object.keys(guardado).length, items.length, 'se guardan ' + Object.keys(guardado).length + ' de ' + items.length);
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
