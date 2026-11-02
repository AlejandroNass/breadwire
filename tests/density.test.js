'use strict';

/* ============================================================
   breadwire · V2.12 / V8.14b: el mando de densidad y el cable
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
      **ya lleno**. «Lleno» se mide: el ancho de la primera parada llega a
      la capacidad de la disposición (R × C placas de `colsPerModule`
      columnas). Si no llega, el grupo tiene que crecer, y si no crece se
      mira `balance.targets` para ver si pedía la placa entera.

   2. **El cable cuesta lo que cuesta.** El total de los 60 casos se compara
      con el de v9, congelado en `tests/fixtures/density-baseline-v9.json`
      por `tools/make-density-baseline.cjs` (que saca `translator.js` del
      commit anterior a la reescritura y lo ejecuta igual que ésta).

   V8.14 cambió la regla de colocación: el montaje reserva **el cuerpo
   dibujado** de cada pieza, no el rectángulo de sus patas. Un cuerpo no
   puede quedar dentro de otro, así que el cable ya no cruza por encima de
   una pieza: la rodea. Eso tiene un precio medido, y está aquí con su
   número en vez de escondido:

   - El total de los 60 casos pasa de 11 366 a 12 209 de cable: **+7,42 %**.
     A cambio, los solapes de cuerpo bajan de 15 a **0** en 117 piezas
     (`tools/t-mount-overlap.cjs`), el peor de 113,64 mm² —el 79 % del
     cuerpo pequeño—. Un cable de más no se ve; una pieza dibujada encima
     de otra sí.
   - 41 casos empeoran y 9 mejoran. Los nueve que mejoran, con su número:
     los cinco de `divider` a 10 % bajan **12**; `phaseMeter 2x1` a 10 % y
     40 % bajan **18** y **35**; `phaseMeter 2x2` a 10 % y 60 % bajan **22** y
     **3**. Los 41 están en `EXCESOS` con su exceso medido y su motivo.

   Las dos tablas de abajo van cerradas en los dos sentidos: un caso que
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

/* Lo que cuesta reservar el cuerpo, medido: 11 366 de v9 → 12 209 ahora. Se
   guarda el porcentaje y no el total porque el total se mueve con cualquier
   caso nuevo en la matriz; el porcentaje se compara con el medido ±0,05 y así
   la prueba avisa tanto si empeora como si mejora sin decirlo. */
const COSTE_CUERPO = 7.42;
const COSTE_TOL = 0.05;

/* Un grupo que arranca lleno no puede crecer, y aun así el optimizador lo
   mueve unas columnas al subir el mando: las cambia por menos solapes. La
   tabla lleva el hueco medido y va cerrada como `EXCESOS`. */
const LLENOS_QUE_SE_MUEVEN = {
  'phaseMeter 2x1': {
    hueco: 3,
    motivo: 'arranca en 60 de 60 columnas (42 piezas en dos placas): no cabe más, ' +
            'y el optimizador cambia 3 columnas por menos solapes (60 → 59 → 57 → 60 → 60)'
  }
};

/* El motivo es uno por circuito; el número, uno por caso. 41 casos empeoran
   frente a v9 y 9 mejoran, todos por la misma causa: el cuerpo reservado. El
   margen es el medido + 0,5, así que nadie puede quedarse peor sin que la
   prueba lo diga. */
const MOTIVO = {
  led: 'el LED va al riel y se dibuja entre su pata y el riel, así que el resistor ya ' +
       'no puede pasarle por encima (el solape medido era `R1 pisa a D1`, 0,97 × 2,30 mm): ' +
       'el cable rodea el cuerpo (3 piezas)',
  esquema1: 'las 12 piezas del esquema —4 pilas, 6 resistencias y 2 condensadores— reservan ' +
            'su cuerpo dibujado: el cable rodea en vez de cruzar (12 piezas)',
  phaseMeter: 'las 42 piezas del medidor de desfase reservan su cuerpo dibujado: ' +
              'el cable rodea en vez de cruzar, y el optimizador cambia cable por solapes (42 piezas)'
};

const EXCESOS = {
  'led 1x1 0.1': { exceso: 11, motivo: MOTIVO.led },
  'led 1x1 0.6': { exceso: 11, motivo: MOTIVO.led },
  'led 1x1 0.95': { exceso: 11, motivo: MOTIVO.led },
  'led 1x2 0.1': { exceso: 11, motivo: MOTIVO.led },
  'led 1x2 0.6': { exceso: 11, motivo: MOTIVO.led },
  'led 1x2 0.95': { exceso: 13, motivo: MOTIVO.led },
  'led 2x1 0.1': { exceso: 11, motivo: MOTIVO.led },
  'led 2x1 0.6': { exceso: 11, motivo: MOTIVO.led },
  'led 2x1 0.95': { exceso: 11, motivo: MOTIVO.led },
  'led 2x2 0.1': { exceso: 11, motivo: MOTIVO.led },
  'led 2x2 0.6': { exceso: 11, motivo: MOTIVO.led },
  'led 2x2 0.95': { exceso: 11, motivo: MOTIVO.led },
  'led 3x3 0.1': { exceso: 11, motivo: MOTIVO.led },
  'led 3x3 0.6': { exceso: 11, motivo: MOTIVO.led },
  'led 3x3 0.95': { exceso: 11, motivo: MOTIVO.led },
  'esquema1 1x1 0.1': { exceso: 19, motivo: MOTIVO.esquema1 },
  'esquema1 1x1 0.6': { exceso: 23, motivo: MOTIVO.esquema1 },
  'esquema1 1x1 0.95': { exceso: 21, motivo: MOTIVO.esquema1 },
  'esquema1 1x2 0.1': { exceso: 19, motivo: MOTIVO.esquema1 },
  'esquema1 1x2 0.6': { exceso: 23, motivo: MOTIVO.esquema1 },
  'esquema1 1x2 0.95': { exceso: 11, motivo: MOTIVO.esquema1 },
  'esquema1 2x1 0.1': { exceso: 19, motivo: MOTIVO.esquema1 },
  'esquema1 2x1 0.6': { exceso: 23, motivo: MOTIVO.esquema1 },
  'esquema1 2x1 0.95': { exceso: 18, motivo: MOTIVO.esquema1 },
  'esquema1 2x2 0.1': { exceso: 19, motivo: MOTIVO.esquema1 },
  'esquema1 2x2 0.6': { exceso: 23, motivo: MOTIVO.esquema1 },
  'esquema1 2x2 0.95': { exceso: 31, motivo: MOTIVO.esquema1 },
  'esquema1 3x3 0.1': { exceso: 19, motivo: MOTIVO.esquema1 },
  'esquema1 3x3 0.6': { exceso: 23, motivo: MOTIVO.esquema1 },
  'esquema1 3x3 0.95': { exceso: 31, motivo: MOTIVO.esquema1 },
  'phaseMeter 1x2 0.1': { exceso: 71, motivo: MOTIVO.phaseMeter },
  'phaseMeter 1x2 0.4': { exceso: 63, motivo: MOTIVO.phaseMeter },
  'phaseMeter 1x2 0.6': { exceso: 16, motivo: MOTIVO.phaseMeter },
  'phaseMeter 1x2 0.8': { exceso: 2, motivo: MOTIVO.phaseMeter },
  'phaseMeter 1x2 0.95': { exceso: 67, motivo: MOTIVO.phaseMeter },
  'phaseMeter 2x1 0.6': { exceso: 25, motivo: MOTIVO.phaseMeter },
  'phaseMeter 2x1 0.8': { exceso: 37, motivo: MOTIVO.phaseMeter },
  'phaseMeter 2x1 0.95': { exceso: 23, motivo: MOTIVO.phaseMeter },
  'phaseMeter 2x2 0.4': { exceso: 73, motivo: MOTIVO.phaseMeter },
  'phaseMeter 2x2 0.8': { exceso: 46, motivo: MOTIVO.phaseMeter },
  'phaseMeter 2x2 0.95': { exceso: 69, motivo: MOTIVO.phaseMeter }
};
const MARGEN = 0.5;

/* Capacidad de la disposición: cuántas columnas caben en total, contando
   todas sus placas. Es el techo del ancho medido. */
function capacidad(c) {
  return c.caso.R * c.caso.C * c.board.colsPerModule;
}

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

  await test('el mando separa: 17 de los 18 grupos crecen y sólo el lleno se mueve hacia atrás', () => {
    const grupos = new Map();
    corridas.forEach(c => {
      const g = `${c.caso.nombre} ${c.caso.R}x${c.caso.C}`;
      if (!grupos.has(g)) grupos.set(g, []);
      grupos.get(g).push(c);
    });
    const atras = [], crecen = [], quietos = [], llenos = [];
    grupos.forEach((lista, g) => {
      lista.sort((a, b) => a.caso.d - b.caso.d);
      const sumas = lista.map(c => c.suma);
      const cap = capacidad(lista[0]);
      const baja = sumas.some((s, i) => i > 0 && s < sumas[i - 1]);
      if (sumas[0] >= cap) {
        /* Arranca lleno: no hay sitio para crecer. Su vaivén se mide aparte,
           contra la tabla, porque no es lo mismo que «ir hacia atrás». */
        llenos.push({ g, hueco: cap - Math.min(...sumas), sumas, cap });
      } else if (baja) {
        atras.push(`${g}: ${sumas.join(' → ')} (capacidad ${cap})`);
      }
      (sumas[sumas.length - 1] > sumas[0] ? crecen : quietos).push(g);
    });
    assert.strictEqual(grupos.size, 18, `la matriz da ${grupos.size} grupos`);
    assert.deepStrictEqual(atras, [], 'grupos con sitio que estrechan al subir el mando: ' + atras.join(' | '));
    assert.ok(crecen.length >= 17,
      `sólo ${crecen.length} de 18 grupos separan; quietos: ${quietos.join(', ')}`);

    /* El único grupo que arranca lleno puede moverse, pero no más de lo que
       la tabla dice. Cerrada en los dos sentidos, como `EXCESOS`. */
    const sinDeclarar = [], pasados = [], caducos = [];
    llenos.forEach(l => {
      if (!l.hueco) return;
      const d = LLENOS_QUE_SE_MUEVEN[l.g];
      if (!d) sinDeclarar.push(`${l.g}: ${l.sumas.join(' → ')} de ${l.cap} (hueco ${l.hueco})`);
      else if (l.hueco > d.hueco) {
        pasados.push(`${l.g}: ${l.sumas.join(' → ')} de ${l.cap}, hueco ${l.hueco} > ${d.hueco} declarado`);
      }
    });
    Object.keys(LLENOS_QUE_SE_MUEVEN).forEach(g => {
      if (!llenos.some(l => l.g === g && l.hueco > 0)) {
        caducos.push(`${g}: ya no se mueve (quitar de LLENOS_QUE_SE_MUEVEN)`);
      }
    });
    assert.deepStrictEqual(sinDeclarar, [], 'grupos llenos que se mueven sin declarar: ' + sinDeclarar.join(' | '));
    assert.deepStrictEqual(pasados, [], 'grupos llenos que se mueven más de lo declarado: ' + pasados.join(' | '));
    assert.deepStrictEqual(caducos, [], caducos.join(' | '));

    console.log(`         ${crecen.length} grupos separan · ${llenos.length} arrancan llenos` +
      (llenos.length ? ` (${llenos.map(l => `${l.g} hueco ${l.hueco}`).join(', ')})` : ''));
  });

  await test('un grupo que no separa está lleno: su ancho medido llega a la capacidad', () => {
    const grupos = new Map();
    corridas.forEach(c => {
      const g = `${c.caso.nombre} ${c.caso.R}x${c.caso.C}`;
      if (!grupos.has(g)) grupos.set(g, []);
      grupos.get(g).push(c);
    });
    const sinRazon = [];
    let quietos = 0, porMedida = 0;
    grupos.forEach((lista, g) => {
      lista.sort((a, b) => a.caso.d - b.caso.d);
      if (lista[lista.length - 1].suma > lista[0].suma) return;
      quietos++;
      /* Primero la medida: si ya en la parada más baja ocupa la capacidad
         entera, no había sitio y el mando no puede hacer nada. Es más fuerte
         que mirar el objetivo, que es un deseo del balance. */
      const cap = capacidad(lista[0]);
      if (lista[0].suma >= cap) { porMedida++; return; }
      lista.forEach(c => {
        const targets = (c.tr.balance && c.tr.balance.targets) || {};
        Object.keys(targets).forEach(mi => {
          if (targets[mi] !== c.board.colsPerModule) {
            sinRazon.push(`${g} (${c.caso.d}): ocupa ${c.suma} de ${cap} y la placa ${mi} pide ${targets[mi]} de ${c.board.colsPerModule} columnas`);
          }
        });
      });
    });
    assert.deepStrictEqual(sinRazon, [],
      'grupos quietos que no estaban llenos: ' + sinRazon.join(' | '));
    assert.ok(quietos <= 1, `${quietos} grupos quietos: la explicación de «ya lleno» no cubre a tantos`);
    console.log(`         ${quietos} quieto(s), ${porMedida} justificado(s) por el ancho medido`);
  });

  await test('el cable sube lo que cuesta reservar el cuerpo: +7,42 % frente a v9', () => {
    const total = corridas.reduce((s, c) => s + c.longitud, 0);
    const antes = corridas.reduce((s, c) => s + B.salida[c.k].longitud, 0);
    const pct = ((total - antes) / antes) * 100;
    assert.ok(Math.abs(pct - COSTE_CUERPO) <= COSTE_TOL,
      `el coste medido era ${COSTE_CUERPO} % y ahora es ${pct.toFixed(2)} % ` +
      `(v9 ${antes.toFixed(1)} → ${total.toFixed(1)}); si es mejor, baja COSTE_CUERPO y dilo en el comentario`);
    console.log(`         v9 ${antes.toFixed(1)} → ${total.toFixed(1)} (${pct.toFixed(2)} %, el cuerpo reservado)`);
  });

  await test('ningún caso empeora sin decirlo: los 41 medidos, acotados', () => {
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
