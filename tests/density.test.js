'use strict';

/* ============================================================
   breadwire · V2.12: el mando de densidad y el cable
   ------------------------------------------------------------
   Uso:  node tests/density.test.js

   Dos afirmaciones, y cada una con su forma de medirse:

   1. **El mando separa de verdad.** Se agrupan los 60 casos por circuito y
      disposición de placa (18 grupos) y se mira **cuánto ocupa el montaje**
      —la suma de los anchos de todas sus placas— a 10 %, 60 % y 95 %. Se
      suma y no se toma el máximo a propósito: con el máximo, el medidor de
      desfase en 1 × 2 salía «quieto» porque su primera placa ya está llena
      y tapaba a la segunda, que sí se abría (13 → 30 columnas). Tiene que
      crecer —nunca encogerse— y un grupo que no crezca tiene que estar
      **ya lleno**: el objetivo de cada placa es su ancho entero. Eso no es
      una excepción apuntada a mano; se comprueba contra `balance.targets` y
      `board.colsPerModule`.

   2. **El cable total no empeora frente a la versión anterior.** El total de
      los 60 casos se compara con el de v9, congelado en
      `tests/fixtures/density-baseline-v9.json` por
      `tools/make-density-baseline.cjs` (que saca `translator.js` del commit
      anterior a la reescritura y lo ejecuta igual que ésta).

   Y la guarda que hace que el total no tape nada: **ningún caso puede
   empeorar sin decirlo**. Hoy hay cinco que empeoran —el medidor de desfase
   en 2 × 1, +11 de cable (1,9 %)— y están en `EXCESOS` con su motivo medido:
   el optimizador cambió 11 de cable por 6 solapes menos (puntuación 968
   frente a 969). La tabla es cerrada en los dos sentidos: un caso que
   empeore y no esté, rojo; un caso que esté y ya no empeore, rojo también
   —entonces la tabla miente y hay que quitarlo—.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { pathToFileURL } = require('node:url');
const { matriz, clave, opciones } = require('../tools/_golden-cases.cjs');

global.window = global;
eval(fs.readFileSync(path.join(__dirname, '..', 'translator.js'), 'utf8'));

const RAIZ = path.resolve(__dirname, '..');
const B = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'density-baseline-v9.json'), 'utf8'));
const F = JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'translator-circuits.json'), 'utf8'));

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

/* Los cinco casos que hoy empeoran, con el exceso medido y su motivo. El
   margen es el medido + 0,5: no se puede quedar peor que hoy sin que la
   prueba lo diga. */
const EXCESOS = {
  'phaseMeter 2x1 0.1': { exceso: 11, motivo: 'el optimizador cambió 11 de cable por 6 solapes menos (968 frente a 969)' },
  'phaseMeter 2x1 0.4': { exceso: 11, motivo: 'el optimizador cambió 11 de cable por 6 solapes menos (968 frente a 969)' },
  'phaseMeter 2x1 0.6': { exceso: 11, motivo: 'el optimizador cambió 11 de cable por 6 solapes menos (968 frente a 969)' },
  'phaseMeter 2x1 0.8': { exceso: 11, motivo: 'el optimizador cambió 11 de cable por 6 solapes menos (968 frente a 969)' },
  'phaseMeter 2x1 0.95': { exceso: 11, motivo: 'el optimizador cambió 11 de cable por 6 solapes menos (968 frente a 969)' }
};
const MARGEN = 0.5;

/* Ancho de cada placa, en columnas locales, y suma. Las fuentes no cuentan:
   van fuera de la rejilla y su ancho no lo decide el mando. */
function anchosDePlaca(tr) {
  const spans = new Map();
  tr.placements.forEach(p => {
    if (p.external) return;
    Object.values(p.pins).forEach(h => {
      if (!h || h.rail) return;
      const m = h.module || 0;
      const s = spans.get(m);
      if (!s) spans.set(m, { lo: h.lx, hi: h.lx });
      else { s.lo = Math.min(s.lo, h.lx); s.hi = Math.max(s.hi, h.lx); }
    });
  });
  const anchos = [...spans.values()].map(s => s.hi - s.lo + 1);
  return { anchos, suma: anchos.reduce((a, b) => a + b, 0) };
}

(async () => {
  const { makeBoard, modulesRect } = await import(
    pathToFileURL(path.join(RAIZ, 'js', 'protoboard', 'board.js')).href
  );

  /* Una pasada: los 60 casos, con lo que hace falta para las dos mitades. */
  const corridas = [];
  for (const caso of matriz()) {
    const board = makeBoard({ cols: 30, rails: true, modules: modulesRect(caso.R, caso.C) });
    const tr = translateCircuit(F[caso.nombre], board, opciones(caso.d));
    const { anchos, suma } = anchosDePlaca(tr);
    corridas.push({
      caso,
      k: clave(caso),
      board,
      tr,
      longitud: Math.round(tr.totalLength * 1000) / 1000,
      anchos,
      suma
    });
  }

  console.log('Densidad y cable (V2.12)');

  await test('la matriz son 60 casos y el baseline de v9 los tiene todos', () => {
    assert.strictEqual(corridas.length, 60, `la matriz da ${corridas.length} casos`);
    assert.strictEqual(B.casos, 60, `el baseline dice ${B.casos} casos`);
    const faltan = corridas.map(c => c.k).filter(k => !B.salida[k]);
    const sobran = Object.keys(B.salida).filter(k => !corridas.some(c => c.k === k));
    assert.deepStrictEqual(faltan, [], 'faltan en el baseline: ' + faltan.join(' | '));
    assert.deepStrictEqual(sobran, [], 'sobran en el baseline: ' + sobran.join(' | '));
  });

  await test('el mando separa: 17 de los 18 grupos crecen y ninguno va hacia atrás', () => {
    const grupos = new Map();
    corridas.forEach(c => {
      const g = `${c.caso.nombre} ${c.caso.R}x${c.caso.C}`;
      if (!grupos.has(g)) grupos.set(g, []);
      grupos.get(g).push(c);
    });
    const atras = [], quietos = [], crecen = [];
    grupos.forEach((lista, g) => {
      lista.sort((a, b) => a.caso.d - b.caso.d);
      const sumas = lista.map(c => c.suma);
      for (let i = 1; i < sumas.length; i++) {
        if (sumas[i] < sumas[i - 1]) atras.push(`${g}: ${sumas.join(' → ')}`);
      }
      (sumas[sumas.length - 1] > sumas[0] ? crecen : quietos).push(g);
    });
    assert.strictEqual(grupos.size, 18, `la matriz da ${grupos.size} grupos`);
    assert.deepStrictEqual(atras, [], 'grupos donde subir el mando estrecha: ' + atras.join(' | '));
    assert.ok(crecen.length >= 17,
      `sólo ${crecen.length} de 18 grupos separan; quietos: ${quietos.join(', ')}`);
    console.log(`         ${crecen.length} grupos separan · ${quietos.length} ya estaban llenos`);
  });

  await test('un grupo que no separa está ya lleno: su objetivo es la placa entera', () => {
    const grupos = new Map();
    corridas.forEach(c => {
      const g = `${c.caso.nombre} ${c.caso.R}x${c.caso.C}`;
      if (!grupos.has(g)) grupos.set(g, []);
      grupos.get(g).push(c);
    });
    const sinRazon = [];
    let quietos = 0;
    grupos.forEach((lista, g) => {
      lista.sort((a, b) => a.caso.d - b.caso.d);
      if (lista[lista.length - 1].suma > lista[0].suma) return;
      quietos++;
      lista.forEach(c => {
        const targets = (c.tr.balance && c.tr.balance.targets) || {};
        Object.keys(targets).forEach(mi => {
          if (targets[mi] !== c.board.colsPerModule) {
            sinRazon.push(`${g} (${c.caso.d}): la placa ${mi} pide ${targets[mi]} de ${c.board.colsPerModule} columnas`);
          }
        });
      });
    });
    assert.deepStrictEqual(sinRazon, [],
      'grupos quietos que no estaban llenos: ' + sinRazon.join(' | '));
    assert.ok(quietos <= 1, `${quietos} grupos quietos: la explicación de «ya lleno» no cubre a tantos`);
  });

  await test('el cable total de los 60 casos no empeora frente a v9', () => {
    const total = corridas.reduce((s, c) => s + c.longitud, 0);
    const antes = corridas.reduce((s, c) => s + B.salida[c.k].longitud, 0);
    const pct = ((total - antes) / antes) * 100;
    assert.ok(total <= antes,
      `el cable sube: v9 ${antes.toFixed(1)} → ${total.toFixed(1)} (${pct.toFixed(2)} %)`);
    console.log(`         v9 ${antes.toFixed(1)} → ${total.toFixed(1)} (${pct.toFixed(2)} %)`);
  });

  await test('ningún caso empeora sin decirlo: los cinco del medidor, acotados', () => {
    const peores = [], caducos = [];
    let mejores = 0, iguales = 0;
    corridas.forEach(c => {
      const antes = B.salida[c.k].longitud;
      const exceso = c.longitud - antes;
      const permitido = EXCESOS[c.k];
      if (exceso > 0.001) {
        if (!permitido) peores.push(`${c.k}: ${antes} → ${c.longitud} (+${exceso.toFixed(1)})`);
        else if (exceso > permitido.exceso + MARGEN) {
          peores.push(`${c.k}: ${antes} → ${c.longitud} (+${exceso.toFixed(1)}), más de los ${permitido.exceso} declarados`);
        }
      } else if (permitido) {
        caducos.push(`${c.k}: ya no empeora (${antes} → ${c.longitud})`);
      } else if (exceso < -0.001) mejores++;
      else iguales++;
    });
    assert.deepStrictEqual(peores, [], 'casos que empeoran sin declarar: ' + peores.join(' | '));
    assert.deepStrictEqual(caducos, [],
      'casos declarados que ya no empeoran (quitar de EXCESOS): ' + caducos.join(' | '));
    console.log(`         ${mejores} mejoran · ${iguales} igual · ${Object.keys(EXCESOS).length} con exceso declarado`);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
