'use strict';

// Run: node tests/datasheet.test.js
//
// ¿Cada integrado del catálogo es el chip de verdad? Dos niveles:
//
//   1. Siempre: la alimentación y el comportamiento que el chip real
//      demostró en los integrados que se corrigieron el 24 oct (escrito
//      aquí a partir de los datasheets de TI/ON/Motorola).
//   2. Si están bajados los vectores de minipro (node tools/fetch-vectors.mjs):
//      cada integrado se monta en el MOTOR DEL LABORATORIO —el que mueve
//      el 2D y el 3D— y se le pasan los vectores del chip real, pata a
//      pata. Patillaje y lógica a la vez.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let passed = 0, failed = 0, skipped = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

async function run() {
  const { LAB_CHIPS, PIN_MIGRATION } = await at('js/digital/lab/catalog.js');
  const E = await at('js/digital/lab/engine.js');
  const { migrateLabData, migrateCircuitData } = await at('js/digital/lab/pinmap.js');

  /* Banco: un interruptor en cada entrada pedida, se resuelve y se leen
     las patas. Devuelve una función que aplica un cambio y lee. */
  function bench(id, inputs) {
    const lab = E.createLab();
    const chip = E.addChip(lab, id, 10);
    const sw = {};
    for (const p of inputs) {
      sw[p] = E.addSwitch(lab, 'P' + p);
      E.addWire(lab, { comp: sw[p].id, pin: 1 }, { comp: chip.id, pin: p });
    }
    const read = p => E.settle(lab).pinValues.get(chip.id + ':' + p);
    const set = (o, ...outs) => {
      for (const [p, v] of Object.entries(o)) sw[p].closed = !!v;
      E.settle(lab);
      return outs.map(read);
    };
    return { set, read, lab, chip };
  }
  /* Pulso de reloj: sube y baja. */
  const pulse = (t, p, extra = {}) => { t.set({ ...extra, [p]: 1 }); return t.set({ [p]: 0 }); };

  /* ---------- 1 · alimentación donde dice el datasheet ---------- */
  test('VCC y GND en su pata real (no en las esquinas del DIP)', () => {
    const want = {
      '7473': [4, 11], '7475': [5, 12], '7476': [5, 13], '7476A': [5, 13], '7483A': [5, 12],
      '7490': [5, 10], '7492': [5, 10], '7493': [5, 10], '74290': [14, 7], '74293': [14, 7],
      '74196': [14, 7], '74197': [14, 7], '7400': [14, 7], '74138': [16, 8], '74181': [24, 12]
    };
    for (const [id, [vcc, gnd]] of Object.entries(want)) {
      assert.equal(LAB_CHIPS[id].vcc, vcc, id + ' VCC');
      assert.equal(LAB_CHIPS[id].gnd, gnd, id + ' GND');
    }
  });

  test('cada integrado corregido dice de dónde sale su patillaje', () => {
    const sin = Object.entries(LAB_CHIPS)
      .filter(([, d]) => d.oldPin && !d.datasheet).map(([id]) => id);
    assert.deepEqual(sin, []);
  });

  /* ---------- 2 · comportamiento del chip real ---------- */
  test('74109: es J-K̄ — J=1 y K̄=1 pone Q a 1 en el flanco de subida', () => {
    const t = bench('74109', [1, 2, 3, 4, 5]);
    t.set({ 1: 1, 5: 1, 2: 0, 3: 1, 4: 0 });
    pulse(t, 4, { 2: 1, 3: 1 });
    assert.equal(t.read(6), 1, 'Q');
    assert.equal(t.read(7), 0, 'Q̄');
  });

  test('7495: desplaza de QA hacia QD y el dato entra por QA', () => {
    const t = bench('7495', [1, 2, 3, 4, 5, 6, 8, 9]);
    t.set({ 6: 1, 2: 0, 3: 0, 4: 0, 5: 0, 8: 0, 9: 0 });
    pulse(t, 8);                                        /* carga 0000 */
    t.set({ 6: 0, 1: 1 });
    t.set({ 9: 1 }); t.set({ 9: 0 });                   /* CLK1 baja: desplaza */
    assert.deepEqual([t.read(13), t.read(12), t.read(11), t.read(10)], [1, 0, 0, 0], 'QA..QD');
  });

  test('74195: desplaza de QA hacia QD; J-K̄ = 1-1 mete un 1', () => {
    const t = bench('74195', [1, 2, 3, 9, 10]);
    t.set({ 1: 0 }); t.set({ 1: 1, 9: 1, 2: 1, 3: 1, 10: 0 });
    t.set({ 10: 1 }); t.set({ 10: 0 });
    assert.deepEqual([t.read(15), t.read(14), t.read(13), t.read(12)], [1, 0, 0, 0]);
  });

  test('7492: el ÷6 cuenta 0, 1, 2, 4, 5, 6 (QD QC QB)', () => {
    const t = bench('7492', [1, 6, 7]);
    t.set({ 6: 1, 7: 1, 1: 1 }); t.set({ 6: 0, 7: 0 });
    const seq = [];
    for (let i = 0; i < 6; i++) {
      seq.push(t.read(8) * 4 + t.read(9) * 2 + t.read(11));
      t.set({ 1: 0 }); t.set({ 1: 1 });
    }
    assert.deepEqual(seq, [0, 1, 2, 4, 5, 6]);
  });

  test('7447: el 6 sin «a» y el 9 sin «d»; el 74247 con ellos', () => {
    for (const [id, a6, d9] of [['7447', 1, 1], ['74247', 0, 0]]) {
      const t = bench(id, [7, 1, 2, 6, 3, 4, 5]);
      t.set({ 3: 1, 4: 1, 5: 1, 7: 0, 1: 1, 2: 1, 6: 0 });   /* 6 */
      assert.equal(t.read(13), a6, id + ': segmento a del 6');
      t.set({ 7: 1, 1: 0, 2: 0, 6: 1 });                     /* 9 */
      assert.equal(t.read(10), d9, id + ': segmento d del 9');
    }
  });

  test('74168: desde 11 pasa a 4, y RCŌ baja con QA·QD', () => {
    const t = bench('74168', [1, 2, 3, 4, 5, 6, 7, 9, 10]);
    t.set({ 1: 1, 2: 0, 7: 0, 10: 0, 9: 0, 3: 1, 4: 1, 5: 0, 6: 1 });
    pulse(t, 2);                                             /* carga 11 */
    assert.equal(t.read(15), 0, 'RCŌ a 0 en 11');
    t.set({ 9: 1 });
    pulse(t, 2);
    const n = t.read(14) | (t.read(13) << 1) | (t.read(12) << 2) | (t.read(11) << 3);
    assert.equal(n, 4);
  });

  test('74148: sin ninguna entrada activa, A2-A0 a 1, GS a 1 y EO a 0', () => {
    const t = bench('74148', [1, 2, 3, 4, 5, 10, 11, 12, 13]);
    const r = t.set({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 0, 10: 1, 11: 1, 12: 1, 13: 1 }, 6, 7, 9, 14, 15);
    assert.deepEqual(r, [1, 1, 1, 1, 0]);
  });

  test('7485: palabras iguales con las dos cascadas A>B y A<B a 1 → salidas a 0', () => {
    const t = bench('7485', [1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 15]);
    const r = t.set({ 1: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 2: 1, 3: 0, 4: 1 }, 5, 6, 7);
    assert.deepEqual(r, [0, 0, 0]);
  });

  test('74259: con CLR̄ y Ē a 0 es un demultiplexor', () => {
    const t = bench('74259', [1, 2, 3, 13, 14, 15]);
    const r = t.set({ 15: 0, 14: 0, 13: 1, 1: 1, 2: 0, 3: 0 }, 4, 5, 6);
    assert.deepEqual(r, [0, 1, 0]);
  });

  test('74279: el latch 1 se pone con cualquiera de sus dos S̄', () => {
    const t = bench('74279', [1, 2, 3]);
    t.set({ 1: 0, 2: 1, 3: 1 });
    assert.equal(t.read(4), 0);
    t.set({ 1: 1, 3: 0 });
    assert.equal(t.read(4), 1);
  });

  test('74137: con GL̄ a 1 la dirección se queda latcheada', () => {
    const t = bench('74137', [1, 2, 3, 4, 5, 6]);
    t.set({ 6: 1, 5: 0, 4: 0, 1: 1, 2: 0, 3: 0 });          /* dirección 1 */
    t.set({ 4: 1 });
    t.set({ 1: 0, 2: 1 });                                  /* cambia la dirección */
    assert.equal(t.read(14), 0, 'sigue en Y1');
    assert.equal(t.read(13), 1, 'Y2 no se entera');
  });

  test('74490: SET9 pone 9 y la mitad cuenta BCD con un solo reloj', () => {
    const t = bench('74490', [1, 2, 4]);
    t.set({ 2: 0, 4: 1 });
    assert.deepEqual([t.read(3), t.read(5), t.read(6), t.read(7)], [1, 0, 0, 1]);
    t.set({ 4: 0, 1: 1 }); t.set({ 1: 0 });                 /* 9 → 0 */
    assert.deepEqual([t.read(3), t.read(5), t.read(6), t.read(7)], [0, 0, 0, 0]);
  });

  test('74196: QA con CLK1 (pata 8) y QB-QD con CLK2 (pata 6)', () => {
    const t = bench('74196', [1, 6, 8, 13]);
    t.set({ 13: 0, 1: 1, 6: 1, 8: 1 }); t.set({ 13: 1 });
    t.set({ 8: 0 });
    assert.equal(t.read(5), 1, 'QA');
    assert.equal(t.read(9), 0, 'QB no cuenta con CLK1');
    t.set({ 6: 0 });
    assert.equal(t.read(9), 1, 'QB con CLK2');
  });

  test('7487: patillaje real (B en la 8) y función verdadero/complemento/uno/cero', () => {
    const t = bench('7487', [1, 2, 8]);
    assert.equal(t.set({ 1: 0, 8: 0, 2: 0 }, 3)[0], 1, 'B=0 C=0: Ā');
    assert.equal(t.set({ 1: 1, 8: 0, 2: 0 }, 3)[0], 0, 'B=0 C=1: A');
    assert.equal(t.set({ 1: 0, 8: 1, 2: 0 }, 3)[0], 1, 'B=1 C=0: 1');
    assert.equal(t.set({ 1: 1, 8: 1, 2: 1 }, 3)[0], 0, 'B=1 C=1: 0');
  });

  /* ---------- 3 · migrar montajes viejos ---------- */
  test('un montaje guardado con el patillaje viejo del 7473 pasa al real', () => {
    /* Con el patillaje viejo, la pata 4 era 1K y la 3 1J; en el datasheet son 3 y 14. */
    const data = {
      comps: [{ id: 'U1', kind: 'chip', type: '7473' }, { id: 'SW1', kind: 'switch' }, { id: 'SW2', kind: 'switch' }],
      wires: [
        { id: 'w1', a: { comp: 'SW1', pin: 1 }, b: { comp: 'U1', pin: 4 } },
        { id: 'w2', a: { comp: 'SW2', pin: 1 }, b: { comp: 'U1', pin: 3 } }
      ]
    };
    const r = migrateLabData(data, PIN_MIGRATION);
    assert.equal(r.moved, 2);
    assert.equal(data.wires[0].b.pin, 3, '1K → 3');
    assert.equal(data.wires[1].b.pin, 14, '1J → 14');
  });

  test('en el plano (índices pata − 1) también, y lo que no existe se quita', () => {
    const data = {
      comps: [{ id: 'C1', kind: 'chip', chip: '74196' }, { id: 'I1', kind: 'in' }],
      wires: [
        { id: 'w1', a: { comp: 'I1', pin: 0 }, b: { comp: 'C1', pin: 12 } },    /* CEP (13) en el patillaje viejo */
        { id: 'w2', a: { comp: 'I1', pin: 0 }, b: { comp: 'C1', pin: 11 } }     /* CP (12) → CLK1 (8) */
      ]
    };
    const r = migrateCircuitData(data, PIN_MIGRATION);
    assert.equal(r.dropped, 1);
    assert.equal(data.wires.length, 1);
    assert.equal(data.wires[0].b.pin, 7, 'CP → CLK1, pata 8, índice 7');
  });

  /* ---------- 4 · los vectores del chip real ---------- */
  const fixture = path.join(ROOT, 'tests', 'fixtures', 'minipro-vectors.json');
  if (!fs.existsSync(fixture)) {
    skipped++;
    console.log('--    vectores de minipro no descargados: node tools/fetch-vectors.mjs (se salta el cotejo)');
  } else {
    const { ics } = JSON.parse(fs.readFileSync(fixture, 'utf8'));
    /* Los dos que no se pueden cotejar con esa base, y por qué. */
    const NO_APLICA = {
      /* La base trae el 7451 estándar (11 y 12 libres, dos AND de 2); el
         catálogo es el 74LS51 (AND de 3 en la puerta de la pata 8). */
      '7451': 'la base es el 7451 estándar, no el 74LS51'
    };
    const check = (id, seq) => {
      const def = LAB_CHIPS[id];
      const ref = [id.replace(/A$/, ''), def.name, def.name.replace(/A$/, '')].find(n => ics[n]);
      if (!ref) return null;
      const ic = ics[ref];
      if (ic.pins !== def.pins) return 'patas ' + def.pins + ' ≠ ' + ic.pins;
      const v0 = ic.vecs[0];
      if (v0.indexOf('V') + 1 !== def.vcc || v0.indexOf('G') + 1 !== def.gnd) return 'VCC/GND';
      const both = new Set();
      const isOut = [], isIn = [];
      for (const v of ic.vecs) v.forEach((t, i) => {
        if ('HLZ'.includes(t)) isOut[i + 1] = true;
        if ('01C'.includes(t)) isIn[i + 1] = true;
      });
      for (let p = 1; p <= def.pins; p++) if (isOut[p] && isIn[p]) both.add(p);
      /* Patas que cambian de papel (el 74245): un montaje por vector. */
      const build = vec => {
        const lab = E.createLab();
        const chip = E.addChip(lab, id, 10);
        const sw = {}, led = {};
        for (let p = 1; p <= def.pins; p++) {
          if (p === def.vcc || p === def.gnd) continue;
          const t = vec ? vec[p - 1] : null;
          const input = vec ? '01C'.includes(t) : (isIn[p] && !isOut[p]);
          const output = vec ? 'HLZ'.includes(t) : isOut[p];
          if (input) { sw[p] = E.addSwitch(lab, 'P' + p); E.addWire(lab, { comp: sw[p].id, pin: 1 }, { comp: chip.id, pin: p }); }
          else if (output) { led[p] = E.addLed(lab, 'O' + p); E.addWire(lab, { comp: chip.id, pin: p }, { comp: led[p].id, pin: 1 }); }
        }
        return { lab, sw, led };
      };
      let m = both.size ? null : build(null);
      if (m) E.settle(m.lab);
      for (let k = 0; k < ic.vecs.length; k++) {
        const v = ic.vecs[k];
        if (both.size) { m = build(v); E.settle(m.lab); }
        const clocks = [];
        v.forEach((t, i) => {
          const p = i + 1;
          if (!m.sw[p]) return;
          if (t === '0') m.sw[p].closed = false;
          else if (t === '1') m.sw[p].closed = true;
          else if (t === 'C') clocks.push(p);
          if (seq) E.settle(m.lab);
        });
        E.settle(m.lab);
        if (clocks.length) for (const lvl of [1, 0]) { for (const p of clocks) m.sw[p].closed = !!lvl; E.settle(m.lab); }
        for (let i = 0; i < v.length; i++) {
          const p = i + 1, t = v[i];
          if ((t !== 'H' && t !== 'L') || !m.led[p]) continue;
          const net = m.lab.netOf(m.led[p].id, 1);
          if (!m.lab.drivers.has(net) && t === 'H') continue;   /* colector abierto */
          const got = m.lab.values.get(net) ? 1 : 0;
          if (got !== (t === 'H' ? 1 : 0)) return `vector ${k}, pata ${p} (${def.pinNames[p]}) = ${got}, el chip real ${t}`;
        }
      }
      return '';
    };
    test('cada integrado con vectores se comporta como el chip real (patillaje y lógica)', () => {
      const malos = [];
      let n = 0;
      for (const id of Object.keys(LAB_CHIPS).sort()) {
        if (NO_APLICA[id]) continue;
        /* El probador puede escribir las patas a la vez o una tras otra:
           un vector vale si lo cumple de cualquiera de las dos formas (el
           74193, por ejemplo, suelta LOAD y sube UP en el mismo vector). */
        const a = check(id, false);
        if (a === null) continue;
        n++;
        if (a === '') continue;
        const b = check(id, true);
        if (b !== '') malos.push(id + ': ' + a);
      }
      console.log('        ' + n + ' integrados cotejados con los vectores del chip real');
      assert.ok(n >= 100, 'se cotejan al menos 100 integrados (' + n + ')');
      assert.deepEqual(malos, []);
    });
  }

  /* ---------- 3 · el patillaje de las piezas del catálogo (V2.02) ----------
     `tests/fixtures/hojas/<pieza>.json` es la ficha escrita a partir de la
     hoja que cita `docs/FUENTES.md`. Aquí se compara con lo que la app cree
     que es la pieza: la tabla `COMPONENT_SPECS` de `translator.js`, que es la
     que usan el editor y el montaje 2D y 3D.

     Se compara por **juego de nombres**: el orden de la tabla es el del
     dibujo y el de la hoja es el del encapsulado; cuando no coinciden se
     dice, pero no se suspende, porque no es un defecto. */
  {
    const catalogo = JSON.parse(fs.readFileSync(path.join(ROOT, 'js', 'parts', 'catalog.json'), 'utf8'));
    const dirHojas = path.join(ROOT, 'tests', 'fixtures', 'hojas');

    /* La tabla de la app se extrae del fuente: `translator.js` es un script
       clásico que necesita un navegador y no se puede importar. */
    const src = fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8');
    const marca = 'const COMPONENT_SPECS = ';
    const i = src.indexOf(marca);
    assert.ok(i > 0, 'no se encuentra `const COMPONENT_SPECS` en translator.js');
    let nivel = 0, j = src.indexOf('{', i);
    for (let k = j; k < src.length; k++) {
      if (src[k] === '{') nivel++;
      else if (src[k] === '}') { nivel--; if (!nivel) { j = k; break; } }
    }
    const specs = new Function('LED_RAIL_SPAN', 'return ' + src.slice(src.indexOf('{', i), j + 1))(8);

    const TIPO_EN_LA_APP = {
      'led-5mm-red': 'led', 'res-1-4w': 'resistor', '1n4148': 'diode', '1n4007': 'diode',
      '2n2222': 'npn', 'bc547': 'npn', 'lm7805': 'regulator', 'pot-10k': 'potentiometer'
      /* Las placas (Arduino, ESP32, Pico) no se comparan pieza a pieza: la app
         las modela como `mcu`, con las dos tiras de cabecera juntas y sus
         propios nombres. Compararlo con la hoja sería comparar dos formas de
         nombrar lo mismo; su prueba es la del modelo de la placa. */
    };
    const sinModelo = [];
    const desorden = [];
    let comparadas = 0;

    for (const pieza of catalogo.items) {
      const ruta = path.join(dirHojas, pieza.id + '.json');
      test(pieza.id + ': tiene ficha de su hoja', () => {
        assert.ok(fs.existsSync(ruta), 'falta tests/fixtures/hojas/' + pieza.id + '.json');
        const hoja = JSON.parse(fs.readFileSync(ruta, 'utf8'));
        assert.equal(hoja.pieza, pieza.id, 'la ficha dice de qué pieza es');
        if (pieza.datasheet) {
          assert.equal(hoja.fuente, pieza.datasheet, 'la ficha cita la misma hoja que el catálogo');
        } else {
          assert.ok(hoja.sinHoja, 'la pieza no tiene hoja y la ficha tiene que decirlo');
        }
      });

      const tipo = TIPO_EN_LA_APP[pieza.id];
      if (!tipo || !specs[tipo]) { sinModelo.push(pieza.id); continue; }
      comparadas++;

      test(pieza.id + ': las patas son las de la hoja', () => {
        const hoja = JSON.parse(fs.readFileSync(ruta, 'utf8'));
        const deLaApp = specs[tipo].pinNames || [];
        /* Si la hoja numera y la app nombra, la ficha trae la equivalencia. */
        const equiv = hoja.nombresEnLaApp || {};
        const deLaHoja = (hoja.pines || []).map(p => equiv[p.nombre] || p.nombre);
        const setApp = new Set(deLaApp);
        const setHoja = new Set(deLaHoja);
        const soloApp = deLaApp.filter(n => !setHoja.has(n));
        const soloHoja = deLaHoja.filter(n => !setApp.has(n));
        assert.deepEqual(soloApp, [], 'patas que la app tiene y la hoja no');
        assert.deepEqual(soloHoja, [], 'patas que la hoja tiene y la app no');
        if (deLaApp.join(',') !== deLaHoja.join(',')) {
          desorden.push(pieza.id + ' (app: ' + deLaApp.join(',') + ' · hoja: ' + deLaHoja.join(',') + ')');
        }
      });
    }

    /* ---------- 5 · la mecánica de cada pieza (V8.01) ----------
       `mecanica` es el bloque que hace **medible** el dibujo: las cotas de
       la hoja en milímetros, con su origen dicho. Sin él, el 2D y el 3D no
       tienen contra qué compararse (V8.02 y V8.03), y una pieza que sólo
       «se parece» no está verificada.

       Aquí no se mide el dibujo: eso es `model-2d` y `model-3d`. Aquí se
       comprueba que la ficha esté, que sus cotas sean plausibles y que diga
       lo que hace falta para dibujar la pieza: cómo se pincha en la placa,
       de qué lado va su marca y de qué color es. */

    const LADOS = ['catodo', 'anodo', 'pata-1', 'positivo', 'negativo', 'ninguno'];
    const ORIGENES = ['hoja', 'anexo-g', 'norma', 'estimado'];
    /* Piezas con marca que no pueden decir «ninguno». Los DIP entran por su
       encapsulado; aquí van las demás. */
    const CON_MARCA = ['led-5mm-red', 'led', 'diode', 'zener', 'photodiode',
      '1n4148', '1n4007', 'capacitor_el', 'lm7805', 'regulator',
      '2n2222', 'bc547', 'npn', 'pnp', 'transistor',
      'pot-10k', 'potentiometer', 'acs712', 'dht11'];
    /* El universo de piezas: las que el alumno puede poner en un montaje, en
       los cuatro entornos. `cover-parts` las saca de los mismos catálogos. */
    const DE_ANALISIS = ['resistor', 'inductor', 'capacitor', 'impedance',
      'vsource', 'isource', 'vac', 'iac', 'switch', 'ground'];

    const fichas = fs.readdirSync(dirHojas).filter(f => f.endsWith('.json')).sort();
    const conMecanica = [], sinCuerpo = [], estimadas = [], dudas = [], problemas = [];

    for (const f of fichas) {
      const id = f.replace(/\.json$/, '');
      const hoja = JSON.parse(fs.readFileSync(path.join(dirHojas, f), 'utf8'));
      if (hoja.pieza !== id) {
        problemas.push(`${id}: la ficha dice llamarse «${hoja.pieza}»`);
      }
      /* La primera fila de la ficha es la hoja: o se cita, o se dice por qué
         no hay. Una pieza sin hoja y sin motivo es una pieza sin papel. */
      if (!hoja.fuente && !hoja.sinHoja && !hoja.sinCuerpo) {
        problemas.push(`${id}: sin hoja citada y sin decir por qué («sinHoja»)`);
      }
      const m = hoja.mecanica;
      if (!m) {
        /* Una fuente ideal no tiene cuerpo: su 2D es el símbolo IEEE y no
           hay 3D. Pero tiene que decirlo, no quedarse en blanco. */
        if (!hoja.sinCuerpo) problemas.push(`${id}: sin «mecanica» y sin decir por qué («sinCuerpo»)`);
        else sinCuerpo.push(id);
        continue;
      }
      conMecanica.push(id);
      const fallo = t => problemas.push(id + ': ' + t);

      if (!ORIGENES.includes(m.origen)) fallo(`origen «${m.origen}» fuera de ${ORIGENES.join(' / ')}`);
      if (m.origen === 'estimado' && !m.nota) fallo('origen «estimado» sin la nota que lo dice');
      if (m.origen === 'estimado') estimadas.push(id);
      if (m.duda) dudas.push(id + ': ' + m.duda);
      if (!m.encapsulado) fallo('sin encapsulado');
      /* El encapsulado se dice dos veces —en la ficha y en la mecánica— porque
         el formato del Anexo J lo pide arriba y la mecánica necesita el ancho.
         Si se separan, una de las dos miente. */
      if (hoja.encapsulado && !String(m.encapsulado).startsWith(hoja.encapsulado)) {
        fallo(`la mecánica dice «${m.encapsulado}» y la ficha «${hoja.encapsulado}»`);
      }

      const c = m.cuerpo || {};
      for (const k of ['largo_mm', 'ancho_mm', 'alto_mm']) {
        if (!(typeof c[k] === 'number' && c[k] > 0 && c[k] <= 300)) {
          fallo(`cuerpo.${k} no es una cota en mm (${c[k]})`);
        }
      }
      if (c.forma === 'caja') {
        if (c.largo_mm < c.ancho_mm) fallo('la caja es más ancha que larga: ¿largo y ancho cambiados?');
        if (!(typeof m.esquina_mm === 'number' && m.esquina_mm >= 0)) fallo('una caja necesita radio de esquina');
      } else if (m.esquina_mm !== null) {
        fallo('sólo la caja tiene esquina: el resto va con null');
      }

      /* Cómo se pincha: o va a la placa (paso de la placa, con sus patas) o se
         conecta de otra forma (cable, broche) y entonces no hay paso. Las dos
         cosas a la vez es un dato que se contradice. */
      const con = m.conexion;
      if (!['pata', 'cable', 'broche'].includes(con)) fallo(`conexión «${con}» desconocida`);
      if ((m.paso_mm === null) !== (con !== 'pata')) {
        fallo('sin paso pero va a la placa, o con paso pero sin patas');
      }
      if (m.paso_mm !== null) {
        const pasos = m.paso_mm / 2.54;
        const dePlaca = m.paso_mm >= 2.54 && Math.abs(pasos - Math.round(pasos)) < 0.004;
        /* Los pasos que no son múltiplos de 2,54 existen, pero son pocos y
           se nombran: si sale otro, o es un error o hay que añadirlo aquí. */
        if (!dePlaca && ![1.27, 2.0, 2.5, 4.5].includes(m.paso_mm)) {
          fallo(`paso ${m.paso_mm} mm: no es múltiplo de 2,54 ni un paso propio conocido`);
        }
      }
      if (con === 'pata' && !(m.pata && m.pata.diametro_mm > 0 && m.pata.largo_mm > 0)) {
        fallo('la pata no tiene diámetro y largo');
      }
      if (con !== 'pata' && m.pata !== null) fallo('sin patas de placa, «pata» va con null');
      if (/^DIP/.test(m.encapsulado)) {
        if (m.paso_mm !== 2.54) fallo('un DIP va a 2,54 mm de paso');
        if (!(m.filas_mm > 0)) fallo('un DIP necesita la separación entre filas');
      }

      const pol = m.polaridad || {};
      if (!LADOS.includes(pol.lado)) fallo(`polaridad «${pol.lado}» desconocida`);
      if (CON_MARCA.includes(id) && pol.lado === 'ninguno') fallo('esta pieza tiene marca y dice que no');
      if (!/^#[0-9a-f]{6}$/.test((m.color || {}).cuerpo || '')) fallo('sin color de cuerpo en hexadecimal');
    }

    test('cada ficha trae la mecánica de su pieza, y es plausible', () => {
      assert.deepEqual(problemas, []);
    });

    test('las piezas con hoja del catálogo traen su bloque mecánico', () => {
      const faltan = catalogo.items.map(p => p.id).filter(id => !conMecanica.includes(id));
      assert.deepEqual(faltan, [], 'sin bloque «mecanica»');
    });

    const universo = [...new Set([
      ...catalogo.items.map(p => p.id),
      ...Object.keys(specs),
      ...Object.keys(LAB_CHIPS),
      ...DE_ANALISIS
    ])].sort();
    test('no falta ninguna pieza del universo: todas tienen ficha', () => {
      const sinFicha = universo.filter(id => !fichas.includes(id + '.json'));
      assert.deepEqual(sinFicha, [], 'piezas del catálogo, del Traductor, del digital o de análisis sin ficha');
    });

    test('no hay fichas de piezas que ya no están en ningún catálogo', () => {
      const huerfanas = fichas.map(f => f.replace(/\.json$/, '')).filter(id => !universo.includes(id));
      assert.deepEqual(huerfanas, []);
    });

    console.log('        ' + comparadas + ' pieza(s) comparadas contra su hoja · ' +
      sinModelo.length + ' sin modelo pata a pata: ' + (sinModelo.join(', ') || 'ninguna'));
    for (const d of desorden) console.log('        nota · mismo juego de patas, otro orden: ' + d);
    console.log(`        mecánica: ${conMecanica.length}/${universo.length} del universo · ` +
      `${sinCuerpo.length} sin cuerpo (fuente ideal) · ${estimadas.length} estimadas`);
    for (const d of dudas) console.log('        duda · ' + d);
  }

  console.log(`\nResultado: ${passed} ok, ${failed} fallidos${skipped ? `, ${skipped} saltada(s)` : ''}`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
