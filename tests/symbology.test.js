'use strict';

// Run: node tests/symbology.test.js
//
// Plano, 2D y 3D enseñan el MISMO integrado: mismas patas, mismos
// nombres, la alimentación en el mismo sitio. Para los 119 del catálogo:
//
//   · el símbolo del plano (`chipMeta`) rotula cada pata con el nombre del
//     catálogo —que desde el 24 oct es el del datasheet— y marca como
//     alimentación justo VCC y GND;
//   · en la placa (lo que dibujan el 2D y el 3D) cada pata cae en un
//     agujero distinto, la 1 en el extremo de la muesca, y los cables de
//     alimentación salen de las patas VCC y GND del datasheet;
//   · el número de pata que pinta el 2D es el de esa pata (chipPinout).

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

async function run() {
  const { LAB_CHIPS } = await at('js/digital/lab/catalog.js');
  const { chipMeta } = await at('js/digital/chip-symbols.js');
  const { chipPinout } = await at('js/digital/gates.js');
  const B = await at('js/digital/board.js');
  const E = await at('js/digital/lab/engine.js');
  const ids = Object.keys(LAB_CHIPS).filter(id => id !== 'PLA').sort();

  test('el plano marca como alimentación exactamente VCC y GND del datasheet', () => {
    const malos = [];
    for (const id of ids) {
      const d = LAB_CHIPS[id], m = chipMeta(id);
      const pwr = Object.keys(m.dirs).filter(p => m.dirs[p] === 'pwr').map(Number).sort((a, b) => a - b);
      const want = [d.vcc, d.gnd].sort((a, b) => a - b);
      if (pwr.join() !== want.join()) malos.push(`${id}: plano ${pwr} · datasheet ${want}`);
      if (!/VCC|VDD/.test(d.pinNames[d.vcc]) || !/GND/.test(d.pinNames[d.gnd])) malos.push(`${id}: VCC/GND mal rotuladas`);
    }
    assert.deepEqual(malos, []);
  });

  test('el 2D numera cada pata con su número y su nombre del catálogo', () => {
    const malos = [];
    for (const id of ids) {
      const d = LAB_CHIPS[id];
      for (const pi of chipPinout(d)) {
        if ((d.pinNames[pi.n] || '—') !== pi.name) malos.push(`${id}: pata ${pi.n} «${pi.name}» ≠ «${d.pinNames[pi.n]}»`);
      }
      if (chipPinout(d).length !== d.pins) malos.push(`${id}: ${chipPinout(d).length} patas en el 2D`);
    }
    assert.deepEqual(malos, []);
  });

  test('en la placa: un agujero por pata, la 1 junto a la muesca y las dos filas a caballo del canal', () => {
    const malos = [];
    for (const id of ids) {
      const d = LAB_CHIPS[id];
      const chip = { chip: id, col: 5, band: 0, def: d };
      const seen = new Set();
      for (let p = 1; p <= d.pins; p++) {
        const h = B.pinHole(chip, p);
        const k = h.col + h.row;
        if (seen.has(k)) malos.push(`${id}: dos patas en ${k}`);
        seen.add(k);
        const want = p <= d.pins / 2 ? 'e' : 'f';
        if (h.row !== want) malos.push(`${id}: pata ${p} en la fila ${h.row}`);
      }
      const p1 = B.pinHole(chip, 1), pN = B.pinHole(chip, d.pins);
      if (p1.col !== 5 || pN.col !== 5) malos.push(`${id}: la pata 1 y la ${d.pins} no están en la columna de la muesca`);
    }
    assert.deepEqual(malos, []);
  });

  test('2D y 3D tiran VCC y GND desde las patas del datasheet (no de las esquinas)', () => {
    const malos = [];
    for (const id of ids) {
      const d = LAB_CHIPS[id];
      const lab = E.createLab();
      E.addChip(lab, id, 5);
      E.settle(lab);
      const board = E.labToBoard(lab, lab.values);
      const chip = board.chips[0];
      for (const pw of board.power) {
        const want = B.pinHole(chip, pw.kind === 'vcc' ? d.vcc : d.gnd);
        if (pw.from.col !== want.col || pw.from.row !== want.row) malos.push(`${id}: ${pw.kind} sale de ${pw.from.col}${pw.from.row}`);
      }
    }
    assert.deepEqual(malos, []);
  });

  test('ejemplos que antes estaban mal: 7473 (VCC 4, GND 11) y 74290 (VCC 14, GND 7) en la placa', () => {
    for (const [id, vcc, gnd] of [['7473', 4, 11], ['74290', 14, 7], ['7476', 5, 13], ['7483A', 5, 12]]) {
      const lab = E.createLab();
      E.addChip(lab, id, 5);
      E.settle(lab);
      const board = E.labToBoard(lab, lab.values);
      const chip = board.chips[0];
      const v = board.power.find(p => p.kind === 'vcc').from;
      const g = board.power.find(p => p.kind === 'gnd').from;
      assert.deepEqual([v.col, v.row], [B.pinHole(chip, vcc).col, B.pinHole(chip, vcc).row], id + ' VCC');
      assert.deepEqual([g.col, g.row], [B.pinHole(chip, gnd).col, B.pinHole(chip, gnd).row], id + ' GND');
    }
  });

  /* ---------- los símbolos analógicos: uno solo, y de la norma (V2.03) ----------
     `planes/PLAN.md` §1.4 fija **IEEE Std 315-1975 / ANSI Y32.2** y pide **el
     mismo símbolo en los tres entornos**. Desde V2.03 los seis símbolos
     comunes viven en `js/parts/symbols-ieee.js`: el editor los usa tal cual y
     el simulador los envuelve en `scale(0.75)` (dibuja de −30 a 30 y el
     editor de −40 a 40). Una forma, dos escalas.

     Antes había dos tablas que dibujaban distinto: el editor ponía el círculo
     y los signos + y − en la fuente, y el simulador no; el inductor tenía tres
     arcos en uno y dos en el otro. */
  {
    const modulo = await at('js/parts/symbols-ieee.js');
    const SIMBOLOS = modulo.SIMBOLOS || {};

    const srcEditor = fs.readFileSync(path.join(ROOT, 'js', 'editor', 'components.js'), 'utf8');
    const srcSim = fs.readFileSync(path.join(ROOT, 'js', 'sim', 'symbols.js'), 'utf8');

    const comunes = Object.keys(SIMBOLOS);
    test('el módulo de símbolos trae los ocho comunes', () => {
      assert.deepEqual(comunes.sort(),
        ['capacitor', 'diode', 'inductor', 'isource', 'led', 'resistor', 'switch', 'vsource']);
    });

    /* Los dos entornos tienen que **apuntar al módulo**, no a su propia copia.
       El interruptor es el único que no se puede pedir como cadena fija: su
       forma depende del estado, así que el simulador lo pide con
       `simbolo('switch', { cerrado })`. */
    for (const tipo of comunes) {
      test(tipo + ': el editor toma el símbolo del módulo', () => {
        assert.ok(new RegExp('svg: SIMBOLOS\\.' + tipo + '\\b').test(srcEditor),
          'el editor no usa SIMBOLOS.' + tipo);
      });
      test(tipo + ': el simulador toma el símbolo del módulo', () => {
        assert.ok(new RegExp('\\$\\{SIMBOLOS\\.' + tipo + '\\}').test(srcSim)
          || new RegExp("simbolo\\(\\s*'" + tipo + "'").test(srcSim),
          'el simulador no usa el símbolo del módulo para ' + tipo);
      });
    }

    /* El estado: abierto y cerrado son dos formas del mismo símbolo, y las
       dos salen del módulo. Un interruptor que se dibuja siempre igual deja
       de decir si el circuito está cerrado. */
    test('el interruptor cambia de forma con el estado, y las dos salen del módulo', () => {
      const abierto = modulo.simbolo('switch', { cerrado: false });
      const cerrado = modulo.simbolo('switch', { cerrado: true });
      assert.ok(abierto && cerrado, 'simbolo() no devuelve el interruptor');
      assert.notEqual(abierto, cerrado, 'abierto y cerrado se dibujan igual');
      assert.equal(abierto, SIMBOLOS.switch, 'SIMBOLOS.switch no es la forma abierta');
      assert.ok(/L6 -14/.test(abierto), 'la palanca abierta no está inclinada');
      assert.ok(!/L6 -14/.test(cerrado), 'el cerrado sigue con la palanca inclinada');
      assert.ok(/H8/.test(cerrado), 'el cerrado no une los dos bornes');
    });

    /* Y que la luz del LED sea la misma en los dos entornos: las dos flechas
       viven en el módulo, no en el editor. */
    test('el LED lleva sus dos flechas de luz en el módulo', () => {
      const flechas = (SIMBOLOS.led.match(/<polygon/g) || []).length;
      assert.equal(flechas, 2, 'el LED del módulo dibuja ' + flechas + ' flechas');
      assert.ok(!/lightArrow\(2, -15/.test(srcEditor), 'el editor todavía dibuja sus propias flechas para el LED');
    });

    /* Y cada uno tiene que dibujar lo que lo identifica en la norma. */
    const RASGOS = {
      resistor: { que: 'zigzag (IEEE 315; el rectángulo sería IEC 60617)', re: /L-?[\d.]+ -?[\d.]+L/ },
      capacitor: { que: 'dos placas', re: /V-?[\d.]+[\s\S]*V-?[\d.]+/ },
      diode: { que: 'triángulo y barra', re: /L[^"]*Z/ },
      inductor: { que: 'arcos', re: /A[\d. ]/ },
      vsource: { que: 'círculo y los signos + y −', re: /<circle[\s\S]*\+[\s\S]*−/ },
      isource: { que: 'círculo y la flecha de la corriente', re: /<circle[\s\S]*polygon/ },
      led: { que: 'triángulo, barra y las dos flechas de luz', re: /Z[\s\S]*<polygon[\s\S]*<polygon/ },
      switch: { que: 'los dos bornes y la palanca', re: /circle[\s\S]*circle[\s\S]*<path/ }
    };
    for (const [tipo, regla] of Object.entries(RASGOS)) {
      test(tipo + ': dibuja ' + regla.que, () => {
        assert.ok(regla.re.test(SIMBOLOS[tipo]), 'el símbolo del módulo no trae el rasgo de la norma');
      });
    }

    /* Lo que sigue en dos tablas se cuenta: es la deuda de F2.1. */
    const enEditor = [...srcEditor.slice(srcEditor.indexOf('export const DEFS = {'))
      .matchAll(/^ {2}([a-z_0-9]+): \{/gm)].map(m => m[1]).length;
    console.log('        módulo: ' + comunes.length + ' símbolos · tipos en el editor: ' + enEditor +
      ' · los demás siguen sólo en su tabla');
  }

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
