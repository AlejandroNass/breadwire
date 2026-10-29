'use strict';

// Run: node tests/estado.test.js
//
// El documento de referencia, comprobado solo.
//
// `planes/ESTADO.md` dice, en su §1, «esto está hecho y esta es su prueba».
// Si esa prueba no existe, o existe pero **no la lanza nadie**, el documento
// está mintiendo sin que nadie se entere. En dos noches ha pasado tres veces:
//
//   · `eeprom.test.js` — 6 comprobaciones en verde que no corría nadie;
//   · `t-555.cjs` — la prueba de navegador del 555, citada en §1, fuera del
//     lanzador de sondas;
//   · una fila de §1 que daba por implementado el modo aula, borrado el 27.
//
// Esto es el guardián de esa clase de error. Se comprueba, para cada nombre
// que aparece en §1 y §2:
//   · que el archivo está en el disco;
//   · que está en la tabla del lanzador (`SUITES` de `tools/test.js` o
//     `PROBES` de `tools/run-probes.cjs`), que es lo que hace que se ejecute.
// Y al revés: que lo apuntado en las dos tablas existe.
//
// Lo que **no** comprueba: los números («`t-barra` 22»). Eso exige ejecutar
// cada suite, y para eso ya está `node tools/test.js`.
//
// Lo retirado se cuenta en §5 y no entra aquí a propósito: un nombre que ya
// no existe no puede estar en la tabla de lo vigente. Si algún día hace falta
// citar uno retirado en §1, se dice sin la forma `t-algo` o `algo.test.js`.

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');

const RAIZ = path.resolve(__dirname, '..');
const ESTADO = path.join(RAIZ, 'planes', 'ESTADO.md');

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

const doc = fs.readFileSync(ESTADO, 'utf8');

/* Sólo lo vigente: de «1. Lo implementado» al final de «2. Bases». */
const desde = doc.indexOf('## 1. Lo implementado');
const hasta = doc.indexOf('## 3. Lo que falta');
assert.ok(desde > 0 && hasta > desde, 'no se encuentran las secciones 1 y 3 de ESTADO.md');
const vigente = doc.slice(desde, hasta);

const nombrados = (re, quitar) => [...new Set((vigente.match(re) || []).map(s => quitar(s)))].sort();

const testsCitados = nombrados(/[a-z0-9-]+\.test\.js/g, s => s);
const sondasCitadas = nombrados(/\bt-[a-z0-9-]+(?:\.cjs)?/g, s => s.replace(/\.cjs$/, ''));

const lanzadorTests = fs.readFileSync(path.join(RAIZ, 'tools', 'test.js'), 'utf8');
const lanzadorSondas = fs.readFileSync(path.join(RAIZ, 'tools', 'run-probes.cjs'), 'utf8');

/* Las que se quedan fuera de la tabla a propósito, y por qué. */
const SONDAS_FUERA = {
  't-all-chips': 'no comprueba el producto: monta los 119 integrados para sacar la captura del catálogo'
};

(async () => {
  console.log('El documento de referencia, comprobado');

  await test('las pruebas que cita §1 y §2 existen en el disco', () => {
    const faltan = testsCitados.filter(f => !fs.existsSync(path.join(RAIZ, 'tests', f)));
    assert.deepStrictEqual(faltan, [], 'citadas y no están: ' + faltan.join(' | '));
  });

  await test('y las lanza el lanzador, no sólo existen', () => {
    const fuera = testsCitados.filter(f => !lanzadorTests.includes("'" + f + "'"));
    assert.deepStrictEqual(fuera, [],
      'existen pero nadie las ejecuta: ' + fuera.join(' | ') + '  (añádelas a SUITES de tools/test.js)');
  });

  await test('las sondas que cita §1 y §2 existen en el disco', () => {
    const faltan = sondasCitadas.filter(p => !fs.existsSync(path.join(RAIZ, 'tools', p + '.cjs')));
    assert.deepStrictEqual(faltan, [], 'citadas y no están: ' + faltan.join(' | '));
  });

  await test('y las lanza el lanzador de sondas', () => {
    const fuera = sondasCitadas.filter(p => !SONDAS_FUERA[p] && !lanzadorSondas.includes("'" + p + '.cjs' + "'"));
    assert.deepStrictEqual(fuera, [],
      'existen pero nadie las lanza: ' + fuera.join(' | ') + '  (añádelas a PROBES de tools/run-probes.cjs)');
  });

  await test('al revés: todo lo que lanzan las dos tablas está en el disco', () => {
    const suites = [...lanzadorTests.matchAll(/file:\s*'([a-z0-9-]+\.test\.js)'/g)].map(m => m[1]);
    const sondas = [...lanzadorSondas.matchAll(/file:\s*'(t-[a-z0-9-]+\.cjs)'/g)].map(m => m[1]);
    assert.ok(suites.length > 80, 'la tabla de suites se ha leído mal (' + suites.length + ')');
    assert.ok(sondas.length > 80, 'la tabla de sondas se ha leído mal (' + sondas.length + ')');
    const faltanSuites = suites.filter(f => !fs.existsSync(path.join(RAIZ, 'tests', f)));
    const faltanSondas = sondas.filter(f => !fs.existsSync(path.join(RAIZ, 'tools', f)));
    assert.deepStrictEqual(faltanSuites, [], 'en SUITES y no en el disco: ' + faltanSuites.join(' | '));
    assert.deepStrictEqual(faltanSondas, [], 'en PROBES y no en el disco: ' + faltanSondas.join(' | '));
  });

  await test('lo retirado no se cuela en lo vigente', () => {
    /* Modo aula (IF-07) se borró entero el 27 oct: si alguien lo vuelve a
       citar en §1 como si estuviera, esto lo dice. */
    assert.ok(!/js\/aula\.js/.test(vigente), '§1/§2 vuelven a citar js/aula.js, que se borró el 27 oct');
    assert.ok(!/\bt-aula\b/.test(vigente), '§1/§2 vuelven a citar la sonda t-aula, retirada con el modo aula');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
