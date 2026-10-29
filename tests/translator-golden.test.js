'use strict';

// Run: node tests/translator-golden.test.js
//
// La red de seguridad de E-06 (plan 07). El traductor es la deuda más grande
// del proyecto —2 981 líneas en un script clásico— y partirlo en módulos sólo
// se puede hacer si hay una forma de saber que **no ha cambiado nada**.
// Esto es esa forma: 60 casos reales (los cuatro circuitos de los ejemplos, en
// las cinco disposiciones de placa, con las opciones que usa la aplicación) y
// la huella de lo que el traductor devolvió el día que se congeló.
//
// Lo que se comprueba:
//   · el golden tiene exactamente los 60 casos de la matriz, ni uno menos
//     —un caso que desaparece es un caso que deja de vigilar—;
//   · cada uno de los 60 sale **bit a bit igual** que el congelado;
//   · cuando uno cambia, el rojo dice cuál y qué se movió (piezas, puentes,
//     longitud o problemas), no sólo que «algo falló».
//
// Si el cambio es legítimo (una mejora del traductor, aprobada), se regenera
// con `node tools/make-translator-golden.cjs` y el diff del JSON va en el
// mismo commit. Regenerar sin mirar el diff es apagar la alarma.

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { pathToFileURL } = require('node:url');
/* `foto` y `huella` son las mismas que usa el congelador: si la prueba
   canonicalizara a su manera, un cambio en el orden de las claves daría un
   rojo falso. */
const { matriz, clave, opciones, foto, huella } = require('../tools/_golden-cases.cjs');

global.window = global;
eval(fs.readFileSync(path.join(__dirname, '..', 'translator.js'), 'utf8'));

const RAIZ = path.resolve(__dirname, '..');
const G = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'translator-golden.json'), 'utf8'));
const F = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'translator-circuits.json'), 'utf8'));

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

/* «12 → 11 puentes · longitud 84 → 91»: lo que hay que saber para empezar. */
function deltas(esperado, tr) {
  const ahora = {
    piezas: tr.placements.length,
    puentes: tr.jumpers.length,
    longitud: Math.round(tr.totalLength * 100) / 100,
    problemas: tr.problems.length
  };
  const nombres = { piezas: 'piezas', puentes: 'puentes', longitud: 'longitud', problemas: 'problemas' };
  const fuera = [];
  Object.keys(ahora).forEach(k => {
    if (ahora[k] !== esperado[k]) fuera.push(`${nombres[k]} ${esperado[k]} → ${ahora[k]}`);
  });
  return fuera.length ? fuera.join(' · ') : 'mismos recuentos: cambió la colocación o el trazado';
}

(async () => {
  const { makeBoard, modulesRect } = await import(
    pathToFileURL(path.join(RAIZ, 'js', 'protoboard', 'board.js')).href
  );

  console.log('Traductor congelado (E-06)');

  await test('el golden tiene los 60 casos de la matriz, ni uno menos', () => {
    const esperados = matriz().map(clave);
    const guardados = Object.keys(G.salida);
    assert.strictEqual(G.casos, 60, `el fichero dice ${G.casos} casos`);
    assert.strictEqual(esperados.length, 60, 'la matriz no da 60');
    const faltan = esperados.filter(k => !guardados.includes(k));
    const sobran = guardados.filter(k => !esperados.includes(k));
    assert.deepStrictEqual(faltan, [], 'faltan en el golden: ' + faltan.join(' | '));
    assert.deepStrictEqual(sobran, [], 'sobran en el golden: ' + sobran.join(' | '));
  });

  await test('cada caso sale bit a bit igual que el día que se congeló, y verifica', async () => {
    const rotos = [];
    const sinVerificar = [];
    for (const caso of matriz()) {
      const k = clave(caso);
      const board = makeBoard({ cols: 30, rails: true, modules: modulesRect(caso.R, caso.C) });
      const tr = translateCircuit(F[caso.nombre], board, opciones(caso.d));
      if (!tr.verify || tr.verify.ok !== true) sinVerificar.push(k);
      const h = huella(foto(tr));
      if (h !== G.salida[k].h) rotos.push(`${k} — ${deltas(G.salida[k], tr)}`);
    }
    assert.deepStrictEqual(sinVerificar, [], 'casos que ya no verifican: ' + sinVerificar.join(' | '));
    assert.deepStrictEqual(
      rotos, [],
      `${rotos.length} de 60 casos cambiaron:\n         ` + rotos.slice(0, 4).join('\n         ') +
      (rotos.length > 4 ? `\n         …y ${rotos.length - 4} más` : '') +
      '\n         Si el cambio es legítimo: node tools/make-translator-golden.cjs y revisar el diff.'
    );
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
