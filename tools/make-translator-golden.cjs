'use strict';

/* ============================================================
   Congela la salida del traductor para la red de seguridad de E-06.
   ------------------------------------------------------------
   Plan 07 · E-06 dice, con estas palabras: «Red de seguridad obligatoria
   antes de empezar: congelar la salida de los 60 casos de la comparación
   v9/v10 como *golden files*. La refactorización es correcta si los 60
   salen bit a bit iguales. Sin eso, no se toca.»

   Esto es ese congelador. Escribe `tests/fixtures/translator-golden.json`
   y **no** lo toca nadie más: la prueba (`tests/translator-golden.test.js`)
   sólo lee. Si un cambio en el traductor es legítimo, se vuelve a correr
   esto a mano y se revisa el diff del JSON en el mismo commit.

   La matriz son 60 casos, 15 por circuito: los cuatro circuitos reales de los
   ejemplos, con las cinco disposiciones de placa que usa
   `translator-v10.test.js` y tres o cinco densidades. El medidor de desfase va
   sólo en las disposiciones de dos o más placas porque **no cabe en una**: eso
   no es un fallo, es el caso que el propio v10 documenta («el medidor no cabe
   en una placa de 30: tiene que usar varias»). Las opciones son **las que usa
   la aplicación** (`js/protoboard/rendering.js`): `optimize: true`,
   `optimizeIterations: 1200` y el ruteo geométrico, que va por defecto.
   Congelar una ruta que el usuario no recorre no protegería nada.

   **Qué se guarda, y por qué no se guarda entero.** El volcado completo de
   los 60 casos son 2 MB —cada hueco lleva ocho campos derivados de su fila y
   su columna—, y un fichero así no se lee ni se revisa. Se guarda, por caso,
   la **huella SHA-256 de ese volcado canónico** (que es la igualdad bit a bit
   que pide el plan) más cuatro invariantes que dicen *qué* se movió cuando la
   huella cambia: piezas, puentes, longitud total y problemas. Con eso, un
   rojo dice «el caso X cambió: 12 → 11 puentes, longitud 84 → 91» y se sabe
   por dónde empezar. Para ver el volcado de un caso concreto:
     node tools/make-translator-golden.cjs --dump "esquema1 3x3 0.95"

     node tools/make-translator-golden.cjs            escribe el golden
     node tools/make-translator-golden.cjs --dry-run  sólo dice cuánto pesa
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const SALIDA = path.join(RAIZ, 'tests', 'fixtures', 'translator-golden.json');

global.window = global;
eval(fs.readFileSync(path.join(RAIZ, 'translator.js'), 'utf8'));

const F = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'translator-circuits.json'), 'utf8'));

/* La matriz vive en `_golden-cases.cjs` para que la prueba y el congelador no
   puedan separarse. */
const { matriz, clave, opciones, foto, huella } = require('./_golden-cases.cjs');

/* Traduce un caso de la matriz. Devuelve la foto completa. */
async function traducir(caso, makeBoard, modulesRect) {
  const board = makeBoard({ cols: 30, rails: true, modules: modulesRect(caso.R, caso.C) });
  return translateCircuit(F[caso.nombre], board, opciones(caso.d));
}

(async () => {
  const { makeBoard, modulesRect } = await import(
    pathToFileURL(path.join(RAIZ, 'js', 'protoboard', 'board.js')).href
  );

  const iDump = process.argv.indexOf('--dump');
  if (iDump >= 0) {
    const buscado = process.argv[iDump + 1];
    const caso = matriz().find(c => clave(c) === buscado);
    if (!caso) {
      console.error('No hay tal caso. Los que hay:');
      matriz().forEach(c => console.error('  ' + clave(c)));
      process.exit(1);
    }
    const tr = await traducir(caso, makeBoard, modulesRect);
    console.log(JSON.stringify(foto(tr), null, 1));
    return;
  }

  const casos = {};
  const t0 = Date.now();

  for (const caso of matriz()) {
    const tr = await traducir(caso, makeBoard, modulesRect);
    if (!tr.verify || tr.verify.ok !== true) {
      const errs = (tr.verify && tr.verify.errors) || [];
      console.error(`ABORTA: ${clave(caso)} no verifica — ${errs.slice(0, 3).join(' | ')}`);
      process.exit(1);
    }
    casos[clave(caso)] = {
      h: huella(foto(tr)),
      piezas: tr.placements.length,
      puentes: tr.jumpers.length,
      longitud: Math.round(tr.totalLength * 100) / 100,
      problemas: tr.problems.length
    };
  }

  const doc = {
    que: 'Traductor congelado para E-06 (plan 07). No editar a mano: se regenera.',
    como: 'node tools/make-translator-golden.cjs',
    opciones: 'optimize: true · optimizeIterations: 1200 · ruteo geométrico (el de la app)',
    casos: Object.keys(casos).length,
    salida: casos
  };

  const texto = JSON.stringify(doc, null, 1) + '\n';
  const kb = Math.round(texto.length / 1024);

  if (process.argv.includes('--dry-run')) {
    console.log(`${doc.casos} casos · ${kb} KB · ${((Date.now() - t0) / 1000).toFixed(1)} s (sin escribir)`);
    return;
  }

  fs.writeFileSync(SALIDA, texto);
  console.log(`${doc.casos} casos · ${kb} KB · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(`escrito en ${path.relative(RAIZ, SALIDA)}`);
})();
