'use strict';

/* ============================================================
   breadwire · V3.12: el cronograma dibuja lo que calcula el motor
   ------------------------------------------------------------
   Uso:  node tests/timing.test.js

   El analizador lógico del entorno digital (`js/digital/scope.js`) no
   inventa nada: guarda una muestra por paso de la simulación y dibuja la
   serie con `squarePath`. Lo que se exige aquí es que **esa serie sea la
   que dice la teoría**, paso a paso, para diez circuitos:

     · un reloj, solo: 0101…
     · el mismo reloj por una inversora: 1010…
     · por una NAND con las dos entradas juntas (que es una inversora)
     · por una AND (0101) y por una NOR (1010)
     · por una OR con la otra entrada a 1: siempre 1
     · por el 7490, que divide por 2 en QA
     · por el 74160, que en QA da mitad y en QB un cuarto
     · por el 7474 en D, que copia en el flanco de subida

   Y se comprueba además que **la ventana mide lo que hay**: `channelStats`
   saca el periodo, el ciclo de trabajo y los flancos de esa misma serie,
   que es lo que enseñan los cursores.

   Se prueba el motor y la parte pura de la ventana, sin navegador: el
   dibujo (SVG) es `scope.test.js`.
   ============================================================ */

const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

/* Un pulso de reloj: se cambia el nivel, se asienta y se devuelve lo que
   vale cada red. Es exactamente lo que hace el botón «Paso». */
function paso(E, lab, clk) {
  clk.value = clk.value ? 0 : 1;
  return E.settle(lab);
}

/* Muestrea una pata durante `n` pasos y devuelve la serie como cadena. */
function onda(E, lab, clk, comp, pin, n) {
  /* Un asentado ANTES de empezar: es lo que hace la página al cargar, y sin
     él el primer flanco no se ve (el motor compara con el paso anterior, y
     en el primero no hay anterior). Costó un rato: la prueba acusaba al
     7474 de no copiar D en el primer pulso. */
  E.settle(lab);
  const { netOf } = E.buildNets(lab);
  const net = netOf(comp.id, pin);
  const serie = [];
  for (let i = 0; i < n; i++) {
    const r = paso(E, lab, clk);
    serie.push(r.values.get(net) ? 1 : 0);
  }
  return serie;
}

const cadena = s => s.join('');

(async () => {
  const E = await at('js/digital/lab/engine.js');
  const S = await at('js/digital/scope.js');

  console.log('Cronograma del entorno digital (V3.12)');

  /* Cada caso: un laboratorio, la pata que se mira y lo que tiene que salir. */
  const casos = [];

  /* 1 · el reloj, solo */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1);
    casos.push({ nombre: 'reloj solo', serie: onda(E, lab, clk, clk, 1, 8), esperado: '10101010' });
  }

  /* 2 · por una inversora */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1), u = E.addChip(lab, '7404');
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 1 });
    casos.push({ nombre: '7404 (NOT)', serie: onda(E, lab, clk, u, 2, 8), esperado: '01010101' });
  }

  /* 3 · por una NAND con las dos entradas juntas */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1), u = E.addChip(lab, '7400');
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 2 });
    casos.push({ nombre: '7400 (NAND con A=B)', serie: onda(E, lab, clk, u, 3, 8), esperado: '01010101' });
  }

  /* 4 · por una AND */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1), u = E.addChip(lab, '7408');
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 2 });
    casos.push({ nombre: '7408 (AND con A=B)', serie: onda(E, lab, clk, u, 3, 8), esperado: '10101010' });
  }

  /* 5 · por una NOR */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1), u = E.addChip(lab, '7402');
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 2 });
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 3 });
    casos.push({ nombre: '7402 (NOR con A=B)', serie: onda(E, lab, clk, u, 1, 8), esperado: '01010101' });
  }

  /* 6 · por una OR con la otra entrada a 1: siempre 1 */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1), u = E.addChip(lab, '7432'), vcc = E.addVcc(lab);
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 1 });
    E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: u.id, pin: 2 });
    casos.push({ nombre: '7432 (OR con 1)', serie: onda(E, lab, clk, u, 3, 8), esperado: '11111111' });
  }

  /* 7 · el 7490 divide por 2 en QA */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1), u = E.addChip(lab, '7490');
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 14 });   /* CKA */
    casos.push({ nombre: '7490 QA (÷2)', serie: onda(E, lab, clk, u, 12, 8), esperado: '01100110' });
  }

  /* 8 y 9 · el 74160: QA mitad, QB cuarto */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1), u = E.addChip(lab, '74160'), vcc = E.addVcc(lab);
    for (const p of [1, 9, 7, 10]) E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: u.id, pin: p });
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 2 });     /* CLK */
    casos.push({ nombre: '74160 QA (÷2)', serie: onda(E, lab, clk, u, 14, 8), esperado: '11001100' });
    /* El mismo laboratorio sigue contando: QB va a un cuarto de la frecuencia. */
    const { netOf } = E.buildNets(lab);
    const netB = netOf(u.id, 13);
    const serieB = [];
    for (let i = 0; i < 8; i++) { const r = paso(E, lab, clk); serieB.push(r.values.get(netB) ? 1 : 0); }
    casos.push({ nombre: '74160 QB (÷4)', serie: serieB, esperado: '00111100' });
  }

  /* 10 · el 7474 copia D en el flanco de subida */
  {
    const lab = E.createLab();
    const clk = E.addClock(lab, 1), u = E.addChip(lab, '7474'), vcc = E.addVcc(lab);
    E.addWire(lab, { comp: vcc.id, pin: 1 }, { comp: u.id, pin: 2 });     /* 1D = 1 */
    E.addWire(lab, { comp: clk.id, pin: 1 }, { comp: u.id, pin: 3 });     /* 1CLK */
    casos.push({ nombre: '7474 D=1', serie: onda(E, lab, clk, u, 5, 8), esperado: '11111111' });
  }

  await test('las diez ondas son las que dice la teoría', () => {
    const malas = [];
    for (const c of casos) {
      if (cadena(c.serie) !== c.esperado) {
        malas.push(`${c.nombre}: salió ${cadena(c.serie)}, se esperaba ${c.esperado}`);
      }
    }
    assert.deepStrictEqual(malas, [], malas.join('\n         '));
    console.log(`         ${casos.length} circuitos, ${casos[0].serie.length} muestras cada uno`);
  });

  await test('la ventana mide lo que hay: periodo, ciclo y flancos', () => {
    /* El reloj solo: 8 muestras, periodo 2, ciclo 50 %, 7 flancos. */
    const reloj = casos[0].serie;
    const st = S.channelStats(reloj);
    assert.strictEqual(st.n, 8, 'la ventana no cuenta las muestras');
    assert.strictEqual(st.period, 2, `el periodo salió ${st.period}`);
    assert.strictEqual(st.duty, 0.5, `el ciclo salió ${st.duty}`);
    assert.strictEqual(st.edges, 7, `los flancos salieron ${st.edges}`);
    /* Tres subidas, no cuatro: la serie empieza en 1 y la primera muestra
       no es un flanco (no hay nada antes con lo que compararla). */
    assert.strictEqual(st.pulses, 3, `los pulsos salieron ${st.pulses}`);
    /* La inversora es la misma onda al revés: mismo periodo y mismo ciclo. */
    const inv = S.channelStats(casos[1].serie);
    assert.strictEqual(inv.period, 2, 'la inversora cambió el periodo');
    assert.strictEqual(inv.duty, 0.5, 'la inversora cambió el ciclo');
    /* El 7490 dobla el periodo y deja el ciclo a la mitad. */
    const div = S.channelStats(casos[6].serie);
    assert.strictEqual(div.period, 4, `el 7490 debería doblar el periodo y dio ${div.period}`);
    assert.strictEqual(div.duty, 0.5, 'el 7490 debería dejar el ciclo a la mitad');
    /* Y el de la OR siempre a 1: sin flancos. */
    const fijo = S.channelStats(casos[5].serie);
    assert.strictEqual(fijo.edges, 0, 'una señal fija no puede tener flancos');
    assert.strictEqual(fijo.duty, 1, 'la OR con 1 debería estar siempre a 1');
  });

  await test('la ventana guarda las últimas muestras y no crece sin fin', () => {
    const serie = [];
    for (let i = 0; i < 300; i++) S.pushSample(serie, i % 2, 64);
    assert.strictEqual(serie.length, 64, `la serie creció a ${serie.length}`);
    /* Y lo que queda es el final de la señal, no el principio. */
    assert.strictEqual(serie[63], 1, 'la última muestra no es la última de la señal');
  });

  await test('el CSV lleva una columna por canal y una fila por muestra', () => {
    const csv = S.csvOf([
      { id: 'A', label: 'A', series: [1, 0, 1, 1] },
      { id: 'B', label: 'B', series: [0, 0, 1] }
    ]);
    /* El formato del cronograma es `,` y `\n`, y las muestras se numeran
       desde 0: es lo que fija `scope.test.js`. **No es el del otro CSV**
       (la tabla usa `;`, BOM y `\r\n`, que es lo que abre en columnas un
       Excel en español): queda apuntado como deuda B-3 en ESTADO, porque
       cambiarlo es una decisión de producto y aquí se verifica, no se
       opina. */
    const filas = csv.split('\n').filter(Boolean);
    assert.strictEqual(filas[0], 'muestra,A,B', `la cabecera salió «${filas[0]}»`);
    assert.strictEqual(filas.length, 5, `salieron ${filas.length} filas y deberían ser 5`);
    /* El canal corto se alinea por el final: la primera fila de B va vacía. */
    assert.strictEqual(filas[1], '0,1,', `la primera fila salió «${filas[1]}»`);
    assert.strictEqual(filas[4], '3,1,1', `la última fila salió «${filas[4]}»`);
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
