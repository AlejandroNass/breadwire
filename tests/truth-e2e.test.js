'use strict';

// Run: node tests/truth-e2e.test.js
//
// La prueba que faltaba: no un puñado de ejemplos fijos, sino tablas al
// azar (con «no importa» incluidos) que se convierten en circuito y se
// vuelven a simular fila por fila, en los cuatro modos de
// implementación. Si el esquemático, el 2D y el 3D enseñan el mismo
// circuito, es porque todos salen de aquí.
//
//   tabla  →  fromTable  →  compuertas y cables  →  simulación  →  tabla
//
// Además: la expresión escrita a mano vuelve a dar la misma tabla, los
// subcircuitos se anidan con la lógica correcta y una tabla de 9
// variables (512 filas) se genera en un tiempo razonable.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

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

/* Generador reproducible: dos pasadas tienen que dar lo mismo, si no
   un fallo intermitente no se puede reproducir. */
function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
}

async function run() {
  const T = await import(mod('table.js'));
  const C = await import(mod('circuit.js'));
  const E = await import(mod('expr.js'));

  const MODES = ['sop', 'pos', 'two', 'nand'];

  /* Tabla al azar: 1 con probabilidad p, «x» con probabilidad q. */
  const randomCells = (nVars, nOuts, p, q, rand) => {
    const cells = T.makeCells(nVars, nOuts);
    for (let r = 0; r < cells.length; r++) {
      for (let o = 0; o < nOuts; o++) {
        const u = rand();
        cells[r][o] = u < p ? 1 : (u < p + q ? 'x' : 0);
      }
    }
    return cells;
  };

  /* ============================================================
     1 · Ida y vuelta con tablas al azar, en los cuatro modos
     ============================================================ */
  test('tabla → circuito → tabla coincide en 60 tablas al azar', () => {
    const rand = rng(20261021);
    let casos = 0;
    for (let n = 0; n < 60; n++) {
      const nVars = 1 + (n % 4);
      const nOuts = 1 + (n % 3);
      const cells = randomCells(nVars, nOuts, 0.2 + (n % 6) * 0.12, n % 3 === 0 ? 0.2 : 0, rand);
      for (const mode of MODES) {
        const c = C.fromTable(cells, nVars, nOuts, mode);
        const chk = C.compareWithTable(c, cells, nVars, nOuts);
        assert.deepEqual(chk.bad, [],
          'n=' + n + ' vars=' + nVars + ' outs=' + nOuts + ' modo=' + mode +
          ' → ' + JSON.stringify(chk.bad.slice(0, 3)));
        casos++;
      }
    }
    assert.equal(casos, 240, 'se probaron los cuatro modos en cada tabla');
  });

  test('todo circuito generado está entero: sin patas al aire ni salidas sueltas', () => {
    const rand = rng(777);
    for (let n = 0; n < 24; n++) {
      const nVars = 2 + (n % 3);
      const cells = randomCells(nVars, 1, 0.5, 0, rand);
      for (const mode of MODES) {
        const c = C.fromTable(cells, nVars, 1, mode);
        const a = C.analyze(c);
        assert.ok(a.ok, 'vars=' + nVars + ' modo=' + mode + ': ' + JSON.stringify(a.problems.slice(0, 3)));
      }
    }
  });

  test('la tabla sin «x» vuelve idéntica (no sólo equivalente)', () => {
    const rand = rng(4242);
    for (let n = 0; n < 20; n++) {
      const nVars = 2 + (n % 3);
      const nOuts = 1 + (n % 2);
      const cells = randomCells(nVars, nOuts, 0.5, 0, rand);
      const c = C.fromTable(cells, nVars, nOuts, 'sop');
      assert.deepEqual(C.tableFromCircuit(c, nVars, nOuts), cells, 'tabla ' + n);
    }
  });

  /* ============================================================
     2 · Cada modo cumple lo que promete
     ============================================================ */
  test('modo NAND: sólo compuertas NAND y NOT', () => {
    const rand = rng(99);
    for (let n = 0; n < 12; n++) {
      const cells = randomCells(3, 1, 0.5, 0, rand);
      const c = C.fromTable(cells, 3, 1, 'nand');
      for (const g of c.comps) {
        if (g.kind !== 'gate') continue;
        assert.ok(g.type === 'nand' || g.type === 'not', 'salió una ' + g.type);
      }
    }
  });

  test('modo de dos entradas: ninguna compuerta pasa de dos', () => {
    const rand = rng(1234);
    for (let n = 0; n < 12; n++) {
      const cells = randomCells(4, 1, 0.5, 0, rand);
      const c = C.fromTable(cells, 4, 1, 'two');
      for (const g of c.comps) {
        if (g.kind !== 'gate') continue;
        assert.ok(g.nIns <= 2, 'una ' + g.type + ' con ' + g.nIns + ' entradas');
      }
    }
  });

  test('POS y SOP dan expresiones distintas pero la misma función', () => {
    const cells = T.makeCells(3, 1);
    for (const m of [1, 2, 5]) cells[m][0] = 1;
    const sop = T.expressionOf(cells, 0, 3, 'sop');
    const pos = T.expressionOf(cells, 0, 3, 'pos');
    assert.notEqual(sop.expression, pos.expression, 'las dos formas se escriben distinto');
    for (const res of [sop, pos]) {
      const rows = E.truthTableFromAst(res.ast, T.makeVars ? T.makeVars(3) : ['A', 'B', 'C']);
      rows.forEach((row, r) => assert.equal(row.out, cells[r][0], res.format + ' fila ' + r));
    }
  });

  /* ============================================================
     3 · La ecuación escrita a mano
     ============================================================ */
  test('ecuación → tabla → circuito → misma tabla', () => {
    const casos = [
      { src: 'A·B + ~C', vars: ['A', 'B', 'C'] },
      { src: '(A + B)·(B + C)', vars: ['A', 'B', 'C'] },
      { src: 'A ^ B ^ C', vars: ['A', 'B', 'C'] },
      { src: 'NAND(A, B) + NOR(C, D)', vars: ['A', 'B', 'C', 'D'] },
      { src: 'AND(A, B, C) + XOR(A, C)', vars: ['A', 'B', 'C'] },
      { src: "A B' + C", vars: ['A', 'B', 'C'] }
    ];
    for (const { src, vars } of casos) {
      const ast = E.parse(src);
      assert.ok(ast, 'no se pudo leer «' + src + '»');
      const rows = E.truthTableFromAst(ast, vars);
      const cells = rows.map(r => [r.out]);
      const c = C.fromTable(cells, vars.length, 1, 'sop');
      const chk = C.compareWithTable(c, cells, vars.length, 1);
      assert.deepEqual(chk.bad, [], '«' + src + '» no coincide al simular');
    }
  });

  /* ============================================================
     4 · Subcircuitos: dos instancias, memorias separadas
     ============================================================ */
  test('subcircuito: la instancia calcula lo que la hoja', () => {
    /* Hoja interior: Y = NAND(A, B) */
    const inner = C.newCircuit();
    const ia = C.addInput(inner, 'A', 0, 0);
    const ib = C.addInput(inner, 'B', 0, 70);
    const g = C.addGate(inner, 'nand', 2, 70, 20);
    const io = C.addOutput(inner, 'Y', 150, 20);
    C.addWire(inner, { comp: ia.id, pin: 0 }, { comp: g.id, pin: 0 });
    C.addWire(inner, { comp: ib.id, pin: 0 }, { comp: g.id, pin: 1 });
    C.addWire(inner, { comp: g.id, pin: 2 }, { comp: io.id, pin: 0 });
    const def = {
      name: 'NAND2',
      inputs: [{ name: 'A', bits: 1 }, { name: 'B', bits: 1 }],
      outputs: [{ name: 'Y', bits: 1 }],
      circuit: inner
    };

    /* Dos instancias en serie: Z = NAND(NAND(A,B), NAND(A,B)) = A·B */
    const outer = C.newCircuit();
    const oa = C.addInput(outer, 'A', 0, 0);
    const ob = C.addInput(outer, 'B', 0, 70);
    const s1 = C.addSub(outer, def, 60, 0);
    const s2 = C.addSub(outer, def, 60, 90);
    const g2 = C.addGate(outer, 'nand', 2, 160, 40);
    /* La salida se llama Y0: `compareWithTable` busca las salidas por su
       nombre, y la tabla de verdad sólo conoce Y0, Y1… */
    const oz = C.addOutput(outer, 'Y0', 240, 40);
    C.addWire(outer, { comp: oa.id, pin: 0 }, { comp: s1.id, pin: 0 });
    C.addWire(outer, { comp: ob.id, pin: 0 }, { comp: s1.id, pin: 1 });
    C.addWire(outer, { comp: oa.id, pin: 0 }, { comp: s2.id, pin: 0 });
    C.addWire(outer, { comp: ob.id, pin: 0 }, { comp: s2.id, pin: 1 });
    C.addWire(outer, { comp: s1.id, pin: 2 }, { comp: g2.id, pin: 0 });
    C.addWire(outer, { comp: s2.id, pin: 2 }, { comp: g2.id, pin: 1 });
    C.addWire(outer, { comp: g2.id, pin: 2 }, { comp: oz.id, pin: 0 });

    const cells = [[0], [0], [0], [1]];   /* A·B */
    const chk = C.compareWithTable(outer, cells, 2, 1);
    assert.deepEqual(chk.bad, [], 'dos NAND anidados no dan A·B');
  });

  test('subcircuito: una hoja que se contiene a sí misma no cuelga', () => {
    const inner = C.newCircuit();
    const ia = C.addInput(inner, 'A', 0, 0);
    const io = C.addOutput(inner, 'Y', 120, 0);
    C.addWire(inner, { comp: ia.id, pin: 0 }, { comp: io.id, pin: 0 });
    const def = { name: 'SELF', inputs: [{ name: 'A', bits: 1 }], outputs: [{ name: 'Y', bits: 1 }], circuit: inner };
    /* La hoja se instancia a sí misma dentro de sí misma. */
    const self = C.addSub(inner, def, 40, 60);
    assert.ok(self, 'se pudo instanciar');
    const t0 = Date.now();
    C.outputsOf(inner, { A: 1 });
    assert.ok(Date.now() - t0 < 2000, 'la evaluación no se fue de las manos');
  });

  /* Tres niveles de anidamiento de verdad: INV dentro de DOBLE dentro de
     TOP. Hasta el 24 oct la documentación decía que un subcircuito no
     podía contener otro; esto demuestra lo contrario y lo deja clavado.
     Se prueba también la ida y vuelta por JSON, que es como se guarda en
     `localStorage` y como viajan los subcircuitos en el archivo. */
  test('subcircuito dentro de subcircuito: tres niveles y JSON de ida y vuelta', () => {
    /* Nivel 1: Y = NOT A */
    const inv = C.newCircuit();
    const ia = C.addInput(inv, 'A', 0, 0);
    const g = C.addGate(inv, 'not', 1, 70, 0);
    const iy = C.addOutput(inv, 'Y', 150, 0);
    C.addWire(inv, { comp: ia.id, pin: 0 }, { comp: g.id, pin: 0 });
    C.addWire(inv, { comp: g.id, pin: 1 }, { comp: iy.id, pin: 0 });
    const defInv = { name: 'INV', inputs: [{ name: 'A', bits: 1 }], outputs: [{ name: 'Y', bits: 1 }], circuit: inv };

    /* Nivel 2: dos INV en serie = A (contiene un subcircuito) */
    const doble = C.newCircuit();
    const da = C.addInput(doble, 'A', 0, 0);
    const d1 = C.addSub(doble, defInv, 70, 0);
    const d2 = C.addSub(doble, defInv, 170, 0);
    const dy = C.addOutput(doble, 'Y', 280, 0);
    C.addWire(doble, { comp: da.id, pin: 0 }, { comp: d1.id, pin: 0 });
    C.addWire(doble, { comp: d1.id, pin: 1 }, { comp: d2.id, pin: 0 });
    C.addWire(doble, { comp: d2.id, pin: 1 }, { comp: dy.id, pin: 0 });
    const defDoble = { name: 'DOBLE', inputs: [{ name: 'A', bits: 1 }], outputs: [{ name: 'Y', bits: 1 }], circuit: doble };

    /* Nivel 3: TOP usa DOBLE, que a su vez usa INV dos veces. */
    const top = C.newCircuit();
    const ta = C.addInput(top, 'A', 0, 0);
    const t1 = C.addSub(top, defDoble, 70, 0);
    const ty = C.addOutput(top, 'Y', 190, 0);
    C.addWire(top, { comp: ta.id, pin: 0 }, { comp: t1.id, pin: 0 });
    C.addWire(top, { comp: t1.id, pin: 1 }, { comp: ty.id, pin: 0 });

    for (const v of [0, 1]) {
      assert.equal(C.outputsOf(top, { A: v }).outputs.Y, v, 'DOBLE(DOBLE(INV)) no da la identidad con A=' + v);
    }

    /* Lo mismo después de guardar y cargar: el `sub` de la instancia
       anidada tiene que sobrevivir al JSON. */
    const copia = JSON.parse(JSON.stringify(top));
    for (const v of [0, 1]) {
      assert.equal(C.outputsOf(copia, { A: v }).outputs.Y, v, 'el anidamiento no sobrevivió al JSON con A=' + v);
    }
  });

  /* ============================================================
     5 · Nueve variables: 512 filas de verdad
     ============================================================ */
  test('9 variables: la tabla se genera y se simula en menos de 5 s', () => {
    const cells = T.makeCells(9, 1);
    for (let r = 0; r < 512; r++) {
      const b = i => (r >> (8 - i)) & 1;
      if ((b(0) && b(1) && b(2)) || (b(3) && b(4) && b(5)) || (b(6) && b(7) && b(8))) cells[r][0] = 1;
    }
    const t0 = Date.now();
    const c = C.fromTable(cells, 9, 1, 'sop');
    const chk = C.compareWithTable(c, cells, 9, 1);
    const ms = Date.now() - t0;
    assert.deepEqual(chk.bad, [], 'las 512 filas coinciden');
    assert.ok(ms < 5000, 'tardó ' + ms + ' ms');
    console.log('        9 variables: ' + ms + ' ms, ' + C.gateCount(c) + ' compuertas');
  });

  /* ============================================================
     6 · El mismo circuito, siempre igual
     ============================================================ */
  test('generar dos veces la misma tabla da el mismo dibujo', () => {
    const cells = T.makeCells(3, 2);
    for (const m of [1, 3, 6]) { cells[m][0] = 1; cells[m][1] = 0; }
    cells[5][1] = 1;
    const firma = c => c.comps.map(x => [x.kind, x.type || x.name, x.x, x.y, x.nIns].join(':')).join('|') +
      '||' + c.wires.map(w => [w.a.comp, w.a.pin, w.b.comp, w.b.pin].join(':')).sort().join('|');
    for (const mode of MODES) {
      assert.equal(firma(C.fromTable(cells, 3, 2, mode)), firma(C.fromTable(cells, 3, 2, mode)), mode);
    }
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
