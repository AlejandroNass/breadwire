'use strict';

// Run: node --experimental-vm-modules tests/catalog-all.test.js
//
// La otra cara de `catalog-chips.test.js`. Aquélla comprueba la ESTRUCTURA de
// los integrados y la LÓGICA familia por familia (JK, contadores,
// registros, codificadores, 74181…). Ésta hace lo que faltaba: pasar **una
// por una las piezas** por el banco y comprobar que ninguna miente.
//
//   · calcula sin reventar con entradas al azar, y devuelve 0/1 en patas que
//     existen, no en alimentación y no en patas que no declaró como salida;
//   · el símbolo del plano dibuja todas las patas: las de señal en el cuerpo,
//     las de alimentación y las libres en la cabecera, y ninguna dos veces en
//     el mismo sitio;
//   · símbolo y DIP miden lo mismo (si un día se añade una pieza con 16 patas
//     y el símbolo se queda en 14, aquí salta);
//   · los secuenciales aguantan 24 pasos y su estado se puede guardar
//     (`JSON.stringify` no revienta: el guardado del montaje lo necesita).
//
// No sustituye a las pruebas de familia —ésas saben qué debe salir—; esto
// garantiza que **ninguna pieza** se queda sin pasar por el motor.
//
// El total va en una constante y no repetido por el texto: cuando entró el
// 74HC595 (24 oct 2026) hubo que tocar cinco literales sueltos y uno se
// quedó atrás.

const TOTAL = 119;      // piezas del catálogo
const SECUENCIALES = 59; // de ésas, las que tienen `update`

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', 'lab', name)).href;
const jsDigital = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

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

/* Generador con semilla para que un fallo se pueda repetir tal cual. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* Las salidas que declara un integrado, probándolo con cuatro semillas: la
   misma idea que `outPins()` de `catalog-chips.test.js`, que no se puede
   importar porque aquel archivo ejecuta sus pruebas al cargarse. */
function declaredOutputs(def) {
  const s = def.init ? def.init() : null;
  const seen = new Set();
  for (const seed of [0xFF, 0x00, 0x55, 0xAA, 0x33, 0xCC]) {
    const v = {};
    for (let p = 1; p <= def.pins; p++) v[p] = (seed >> (p % 8)) & 1;
    let out = {};
    try {
      out = (def.outputs ? def.outputs(v, s) : def.eval(v, s, { tick: 0, prev: {} })) || {};
    } catch (_) { out = {}; }
    Object.keys(out).forEach(k => seen.add(Number(k)));
  }
  return seen;
}

async function run() {
  const { LAB_CHIPS, CHIP_GROUPS } = await import(mod('catalog.js'));
  const { chipMeta } = await import(jsDigital('chip-symbols.js'));

  const ids = Object.keys(LAB_CHIPS).sort();
  const declaradas = new Map(ids.map(id => [id, declaredOutputs(LAB_CHIPS[id])]));

  /* ---------- 1 · todas calculan ---------- */
  test('las '+TOTAL+' piezas calculan con entradas al azar sin reventar', () => {
    const malas = [];
    for (const id of ids) {
      const def = LAB_CHIPS[id];
      const s = def.init ? def.init() : null;
      const r = rng(id.split('').reduce((a, c) => a + c.charCodeAt(0), 7));
      for (let n = 0; n < 24; n++) {
        const v = {};
        for (let p = 1; p <= def.pins; p++) v[p] = r() < 0.5 ? 0 : 1;
        try {
          const prev = { ...v };
          if (def.update) def.update(v, s, { prev, tick: n });
          const out = def.outputs ? def.outputs(v, s) : def.eval(v, s, { prev, tick: n });
          assert.ok(out && typeof out === 'object', 'no devuelve objeto');
        } catch (e) {
          malas.push(`${id} (paso ${n}): ${e.message}`);
          break;
        }
      }
    }
    assert.deepEqual(malas, [], malas.slice(0, 5).join(' · '));
  });

  test('lo que devuelve cada pieza son patas suyas, con 0 o 1', () => {
    const malas = [];
    for (const id of ids) {
      const def = LAB_CHIPS[id];
      const bidi = new Set(def.bidi || []);
      const s = def.init ? def.init() : null;
      const r = rng(id.length * 31 + 11);
      for (let n = 0; n < 12; n++) {
        const v = {};
        for (let p = 1; p <= def.pins; p++) v[p] = r() < 0.5 ? 0 : 1;
        const prev = { ...v };
        if (def.update) def.update(v, s, { prev, tick: n });
        const out = (def.outputs ? def.outputs(v, s) : def.eval(v, s, { prev, tick: n })) || {};
        for (const [k, val] of Object.entries(out)) {
          const p = Number(k);
          if (!Number.isInteger(p) || p < 1 || p > def.pins) malas.push(`${id}: pata ${k} fuera del DIP`);
          else if (p === def.vcc || p === def.gnd) malas.push(`${id}: escribe en alimentación (pata ${p})`);
          else if (val !== 0 && val !== 1) malas.push(`${id}: pata ${p} = ${JSON.stringify(val)}`);
          else if (!declaradas.get(id).has(p) && !bidi.has(p)) {
            malas.push(`${id}: pata ${p} no declarada como salida`);
          }
        }
      }
    }
    assert.deepEqual([...new Set(malas)], [], [...new Set(malas)].slice(0, 6).join(' · '));
  });

  /* BI/RBO del 7447 y del 74247: se dibujan como entrada y el modelo las
     escribe cuando hacen de RBO. Es la única excepción del catálogo y está
     declarada (`def.bidi`), no escondida: aquí se comprueba que sigue
     siendo verdad, que son esas dos y que de verdad se escriben. */
  test('las patas bidireccionales son las dos declaradas y se usan', () => {
    const conBidi = ids.filter(id => LAB_CHIPS[id].bidi);
    assert.deepEqual(conBidi, ['74247', '7447'], 'apareció otra pata bidireccional');
    for (const id of conBidi) {
      const def = LAB_CHIPS[id];
      const p = def.bidi[0];
      let escrito = 0;
      for (let n = 0; n < 256; n++) {
        const v = {};
        for (let q = 1; q <= def.pins; q++) v[q] = (n >> (q % 8)) & 1;
        const out = def.eval(v, null, { tick: 0, prev: {} }) || {};
        if (Object.prototype.hasOwnProperty.call(out, p)) escrito++;
      }
      assert.ok(escrito > 0, `${id}: declara la pata ${p} bidireccional y no la escribe nunca`);
    }
  });

  /* ---------- 2 · el símbolo y el DIP son la misma pieza ---------- */
  test('el símbolo del plano mide lo mismo que el DIP, en todas', () => {
    const malos = ids.filter(id => {
      const meta = chipMeta(id);
      return !meta || meta.pins !== LAB_CHIPS[id].pins;
    });
    assert.deepEqual(malos, []);
  });

  test('el símbolo dibuja todas las patas: señal en el cuerpo, resto en la cabecera', () => {
    const malos = [];
    for (const id of ids) {
      const meta = chipMeta(id);
      const def = LAB_CHIPS[id];
      for (let p = 1; p <= def.pins; p++) {
        const dir = meta.dirs[p];
        if (!dir) { malos.push(`${id}: pata ${p} sin dirección`); continue; }
        if (dir === 'pwr' || dir === 'nc') {
          if (!meta.foot.some(f => f.p === p)) malos.push(`${id}: pata ${p} (${dir}) sin cabecera`);
        } else if (!meta.pos[p]) {
          malos.push(`${id}: pata ${p} (${dir}) no se dibuja`);
        }
      }
    }
    assert.deepEqual(malos, [], malos.slice(0, 6).join(' · '));
  });

  test('dos patas del símbolo no caen en el mismo sitio', () => {
    const malos = [];
    for (const id of ids) {
      const meta = chipMeta(id);
      const vistos = new Map();
      for (const [p, q] of Object.entries(meta.pos)) {
        const k = `${q.x},${q.y}`;
        if (vistos.has(k)) malos.push(`${id}: patas ${vistos.get(k)} y ${p} en ${k}`);
        else vistos.set(k, p);
      }
    }
    assert.deepEqual(malos, [], malos.slice(0, 6).join(' · '));
  });

  /* ---------- 3 · los secuenciales aguantan y se pueden guardar ---------- */
  test('los secuenciales aguantan 24 pasos y su estado se guarda', () => {
    const seq = ids.filter(id => LAB_CHIPS[id].update);
    assert.equal(seq.length, SECUENCIALES, 'la cuenta de secuenciales cambió');
    const malos = [];
    for (const id of seq) {
      const def = LAB_CHIPS[id];
      const s = def.init ? def.init() : {};
      const r = rng(id.length * 7 + 3);
      for (let n = 0; n < 24; n++) {
        const v = {};
        for (let p = 1; p <= def.pins; p++) v[p] = r() < 0.5 ? 0 : 1;
        const prev = { ...v };
        try {
          def.update(v, s, { prev, tick: n });
          def.outputs(v, s);
        } catch (e) {
          malos.push(`${id}: ${e.message}`);
          break;
        }
      }
      try {
        JSON.parse(JSON.stringify(s));
      } catch (e) {
        malos.push(`${id}: el estado no se puede guardar (${e.message})`);
      }
    }
    assert.deepEqual(malos, [], malos.slice(0, 5).join(' · '));
  });

  /* ---------- 4 · el catálogo está completo y no repite ids ---------- */
  test('los '+TOTAL+' son '+TOTAL+' ids distintos y sin huecos', () => {
    assert.equal(ids.length, TOTAL);
    assert.equal(new Set(ids.map(s => s.toUpperCase())).size, ids.length, 'hay ids repetidos');
    const sinNombre = ids.filter(id => !LAB_CHIPS[id].name && !LAB_CHIPS[id].title);
    assert.deepEqual(sinNombre, [], 'sin nombre visible: ' + sinNombre.join(' '));
  });

  /* Un integrado que está en el catálogo pero no en ningún grupo de la paleta
     no se puede colocar: existe y no se puede usar. */
  test('las '+TOTAL+' se pueden colocar: todas están en un grupo de la paleta', () => {
    const enPaleta = new Set();
    for (const g of CHIP_GROUPS) for (const id of g.chips) enPaleta.add(id);
    const fuera = ids.filter(id => !enPaleta.has(id));
    assert.deepEqual(fuera, [], 'sin grupo: ' + fuera.join(' '));
    assert.equal(enPaleta.size, ids.length, 'la paleta lista ids que no existen');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  process.exitCode = failed ? 1 : 0;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
