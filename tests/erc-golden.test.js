'use strict';

/* ============================================================
   breadwire · V2.16: la revisión no inventa problemas
   ------------------------------------------------------------
   Uso:  node tests/erc-golden.test.js

   Los 60 casos del golden son circuitos **correctos**: los cuatro ejemplos
   del editor, que llevan meses traduciéndose y montándose sin una queja.
   Si la revisión eléctrica les saca un error o un aviso, el equivocado es
   la revisión.

   Un falso positivo no es una molestia menor: enseña a ignorar los avisos,
   y con ellos se ignora el que sí importa. Por eso esto se mide con el
   mismo número que pide la ficha —**0**— y no con «pocos».

   Se comprueba además que cada aviso que salga **apunte a piezas que
   existen** en el netlist: un aviso que señala a `D9` cuando no hay `D9` es
   un falso positivo de sitio, y desde la interfaz se ve igual de roto.

   Las notas (`info`) no cuentan como falso positivo —no acusan a nadie, sólo
   sugieren— pero se listan, para que una nota nueva no pase inadvertida.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { pathToFileURL } = require('node:url');
const { matriz, clave } = require('../tools/_golden-cases.cjs');

const RAIZ = path.resolve(__dirname, '..');
const F = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'translator-circuits.json'), 'utf8'));

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

(async () => {
  const { checkAnalog } = await import(pathToFileURL(path.join(RAIZ, 'js', 'design', 'erc.js')).href);

  console.log('Revisión eléctrica sobre los 60 golden (V2.16)');

  /* Una pasada: los 60 casos, con el aviso tal cual sale. */
  const casos = matriz().map(caso => ({
    caso,
    k: clave(caso),
    netlist: F[caso.nombre],
    issues: checkAnalog(F[caso.nombre])
  }));

  await test('los 60 casos del golden están, y la revisión los mira todos', () => {
    assert.strictEqual(casos.length, 60, `la matriz da ${casos.length}`);
    const vacios = casos.filter(c => !c.netlist || !Array.isArray(c.netlist.components)).map(c => c.k);
    assert.deepStrictEqual(vacios, [], 'casos sin netlist: ' + vacios.join(' | '));
  });

  await test('cero falsos positivos: ni un error ni un aviso en los 60', () => {
    const acusan = [];
    for (const c of casos) {
      for (const i of c.issues) {
        if (i.level === 'error' || i.level === 'warning') {
          acusan.push(`${c.k} — ${i.level} ${i.code} [${(i.refs || []).join(',')}] ${i.msg}`);
        }
      }
    }
    assert.deepStrictEqual(acusan, [],
      `${acusan.length} acusación(es) sobre circuitos correctos:\n         ` + acusan.slice(0, 6).join('\n         '));
  });

  await test('cada aviso apunta a piezas que existen en su netlist', () => {
    const perdidos = [];
    for (const c of casos) {
      const refs = new Set((c.netlist.components || []).map(x => x.ref));
      for (const i of c.issues) {
        for (const r of i.refs || []) {
          if (!refs.has(r)) perdidos.push(`${c.k} — ${i.code} señala ${r}, que no está`);
        }
      }
    }
    assert.deepStrictEqual(perdidos, [], 'avisos con referencia fantasma: ' + perdidos.join(' | '));
  });

  await test('las notas que salen son las conocidas, y se listan', () => {
    const notas = new Set();
    for (const c of casos) {
      for (const i of c.issues) if (i.level === 'info') notas.add(`${i.code} [${(i.refs || []).join(',')}]`);
    }
    /* Hoy sólo hay una: el 7805 del medidor de desfase, que va sin
       condensadores. Es una sugerencia de verdad, no una acusación. */
    assert.deepStrictEqual([...notas].sort(), ['REG_NO_CAPS [U1]'],
      'notas distintas de las conocidas: ' + [...notas].join(' | '));
    console.log('         nota conocida: ' + [...notas].join(' · '));
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
