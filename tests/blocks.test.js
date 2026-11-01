'use strict';

// Run: node tests/blocks.test.js
// Los bloques del Arduino (plan 03 · T2). El generador es una función pura
// sobre el JSON que serializa Blockly, así que aquí no hace falta navegador.
//
// La prueba que de verdad importa: el C++ que sale de los bloques se mete
// en el COMPILADOR DE VERDAD. Un generador que produce texto bonito que no
// compila no sirve de nada.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => pathToFileURL(path.join(ROOT, f)).href;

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

/* Un taller mínimo con las piezas que se quieran colgar del `loop`. */
const loopWith = (body, vars) => ({
  blocks: {
    languageVersion: 0,
    blocks: [{
      type: 'bw_loop',
      inputs: body ? { DO: { block: body } } : {}
    }]
  },
  variables: vars || []
});

async function run() {
  const B = await import(at('js/digital/arduino/blocks.js'));
  const C = await import(at('js/digital/arduino/compiler.js'));

  const cpp = ws => B.toCpp(ws);
  const compila = src => {
    const r = C.compile(src);
    assert.ok(r && r.ok !== false, 'no compila: ' + JSON.stringify(r && r.errors));
    return r;
  };

  /* ---------- 1 · el taller de arranque ---------- */
  test('el taller de arranque genera C++ que compila', () => {
    const src = cpp(B.starterWorkspace());
    assert.match(src, /void setup\(\)/);
    assert.match(src, /void loop\(\)/);
    assert.match(src, /pinMode\(13, OUTPUT\);/);
    assert.match(src, /digitalWrite\(13, HIGH\);/);
    assert.match(src, /delay\(500\);/);
    compila(src);
  });

  test('un taller vacío sigue dando un sketch válido', () => {
    const src = cpp(null);
    assert.match(src, /void setup\(\)\s*\{\s*\}/);
    assert.match(src, /void loop\(\)\s*\{\s*\}/);
    compila(src);
  });

  /* ---------- 2 · patas y tiempo ---------- */
  test('digitalWrite, delay y pinMode de un tirón', () => {
    const src = cpp(loopWith({
      type: 'bw_dwrite', fields: { PIN: '9', VAL: 'LOW' },
      next: { block: { type: 'bw_delay', inputs: { MS: { shadow: { type: 'math_number', fields: { NUM: 250 } } } } } }
    }));
    assert.match(src, /digitalWrite\(9, LOW\);/);
    assert.match(src, /delay\(250\);/);
    compila(src);
  });

  test('analogWrite y analogRead compilan', () => {
    const src = cpp(loopWith({
      type: 'bw_awrite', fields: { PIN: '6' },
      inputs: { VAL: { block: { type: 'bw_aread', fields: { PIN: 'A0' } } } }
    }));
    assert.match(src, /analogWrite\(6, analogRead\(A0\)\);/);
    compila(src);
  });

  test('millis se puede restar y comparar', () => {
    const src = cpp(loopWith({
      type: 'controls_if',
      inputs: {
        IF0: { block: { type: 'logic_compare', fields: { OP: 'GT' },
          inputs: {
            A: { block: { type: 'bw_millis' } },
            B: { block: { type: 'math_number', fields: { NUM: 1000 } } }
          } } },
        DO0: { block: { type: 'bw_dwrite', fields: { PIN: '13', VAL: 'HIGH' } } }
      }
    }));
    assert.match(src, /if \(\(millis\(\) > 1000\)\)/);
    compila(src);
  });

  /* ---------- 3 · lógica, bucles y variables ---------- */
  test('if / else if / else con sus tres ramas', () => {
    const src = cpp(loopWith({
      type: 'controls_if',
      inputs: {
        IF0: { block: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } },
        DO0: { block: { type: 'bw_dwrite', fields: { PIN: '2', VAL: 'HIGH' } } },
        IF1: { block: { type: 'logic_boolean', fields: { BOOL: 'FALSE' } } },
        DO1: { block: { type: 'bw_dwrite', fields: { PIN: '2', VAL: 'LOW' } } },
        ELSE: { block: { type: 'bw_dwrite', fields: { PIN: '3', VAL: 'HIGH' } } }
      }
    }));
    assert.match(src, /if \(1\)/);
    assert.match(src, /else if \(0\)/);
    assert.match(src, /else \{/);
    compila(src);
  });

  test('dos bucles anidados no comparten contador', () => {
    const inner = {
      type: 'controls_repeat_ext',
      inputs: {
        TIMES: { shadow: { type: 'math_number', fields: { NUM: 3 } } },
        DO: { block: { type: 'bw_delay', inputs: { MS: { shadow: { type: 'math_number', fields: { NUM: 10 } } } } } }
      }
    };
    const src = cpp(loopWith({
      type: 'controls_repeat_ext',
      inputs: {
        TIMES: { shadow: { type: 'math_number', fields: { NUM: 2 } } },
        DO: { block: inner }
      }
    }));
    const names = (src.match(/for \(int (_i\d+)/g) || []);
    assert.equal(names.length, 2, 'dos bucles');
    assert.notEqual(names[0], names[1], 'y con contadores distintos');
    compila(src);
  });

  test('una variable se declara y se usa', () => {
    const ws = loopWith({
      type: 'variables_set', fields: { VAR: { id: 'v1' } },
      inputs: { VALUE: { shadow: { type: 'math_number', fields: { NUM: 7 } } } },
      next: { block: { type: 'bw_awrite', fields: { PIN: '9' },
        inputs: { VAL: { block: { type: 'variables_get', fields: { VAR: { id: 'v1' } } } } } } }
    }, [{ id: 'v1', name: 'nivel' }]);
    const src = cpp(ws);
    assert.match(src, /int nivel = 0;/, 'se declara al principio');
    assert.match(src, /nivel = 7;/);
    assert.match(src, /analogWrite\(9, nivel\);/);
    compila(src);
  });

  test('un nombre de variable con acentos o espacios se sanea', () => {
    const ws = loopWith({
      type: 'variables_set', fields: { VAR: { id: 'v1' } },
      inputs: { VALUE: { shadow: { type: 'math_number', fields: { NUM: 1 } } } }
    }, [{ id: 'v1', name: 'mi nivel óptimo' }]);
    const src = cpp(ws);
    assert.match(src, /int mi_nivel_optimo = 0;/, 'sin acentos ni espacios');
    compila(src);
  });

  /* ---------- 4 · serie y sonido ---------- */
  test('Serial.begin y Serial.println compilan', () => {
    const src = cpp(loopWith({
      type: 'bw_serial_begin', fields: { BAUD: '115200' },
      next: { block: { type: 'bw_println',
        inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'hola' } } } } } }
    }));
    assert.match(src, /Serial\.begin\(115200\);/);
    assert.match(src, /Serial\.println\("hola"\);/);
    compila(src);
  });

  test('tone compila', () => {
    const src = cpp(loopWith({
      type: 'bw_tone', fields: { PIN: '8' },
      inputs: { HZ: { shadow: { type: 'math_number', fields: { NUM: 440 } } } }
    }));
    assert.match(src, /tone\(8, 440\);/);
    compila(src);
  });

  /* ---------- 5 · lo que no se sabe, se dice ---------- */
  test('un bloque desconocido no rompe: sale como 0 con su nombre', () => {
    const src = cpp(loopWith({
      type: 'bw_awrite', fields: { PIN: '5' },
      inputs: { VAL: { block: { type: 'inventado' } } }
    }));
    assert.match(src, /analogWrite\(5, 0 \/\* inventado \*\/\);/);
  });

  test('un hueco vacío no deja un argumento en blanco', () => {
    const src = cpp(loopWith({ type: 'bw_delay' }));
    assert.match(src, /delay\(0\);/, 'sin valor, 0: nunca `delay()`');
    compila(src);
  });

  test('sin bloques de placa el sketch sigue siendo válido', () => {
    const src = cpp({ blocks: { languageVersion: 0, blocks: [
      { type: 'bw_dwrite', fields: { PIN: '13', VAL: 'HIGH' } }
    ] } });
    assert.match(src, /void setup\(\)/);
    compila(src);
  });

  /* ---------- 6 · el taller vacío se reconoce ---------- */
  test('se distingue un taller vacío de uno con trabajo', () => {
    assert.equal(B.isEmptyWorkspace(null), true);
    assert.equal(B.isEmptyWorkspace({ blocks: { blocks: [{ type: 'bw_setup' }, { type: 'bw_loop' }] } }), true);
    assert.equal(B.isEmptyWorkspace(B.starterWorkspace()), false, 'el de arranque ya hace algo');
  });

  /* ---------- 7 · cada bloque del taller, y 30 programas ---------- */
  /* Un bloque con los campos por defecto (la primera opción de cada
     desplegable) y un número 1 en cada hueco de valor. */
  const conDefecto = def => {
    const fields = {};
    for (const a of def.args0 || []) {
      if (a.type === 'field_dropdown') fields[a.name] = a.options[0][1];
      else if (a.type === 'field_number') fields[a.name] = a.value != null ? a.value : 1;
    }
    const inputs = {};
    for (const a of def.args0 || []) {
      if (a.type === 'input_value') inputs[a.name] = { block: { type: 'math_number', fields: { NUM: 1 } } };
    }
    const b = { type: def.type, fields };
    if (Object.keys(inputs).length) b.inputs = inputs;
    return b;
  };
  const taller = (...cadenas) => {
    /* Encadena los bloques por `next` y mete la cadena en `loop`. */
    let cabeza = null, ultimo = null;
    for (const b of cadenas) {
      if (!cabeza) cabeza = b; else ultimo.next = { block: b };
      ultimo = b;
    }
    return { blocks: { languageVersion: 0, blocks: [{ type: 'bw_loop', inputs: cabeza ? { DO: { block: cabeza } } : {} }] }, variables: [] };
  };

  test('cada bloque del taller genera C++ que compila', () => {
    const defs = B.blockDefs();
    assert.equal(defs.length, 12, 'el taller tiene ' + defs.length + ' bloques');
    const fallos = [];
    for (const def of defs) {
      let ws;
      if (def.type === 'bw_setup' || def.type === 'bw_loop') {
        ws = { blocks: { languageVersion: 0, blocks: [conDefecto(def)] }, variables: [] };
      } else if (def.output) {
        /* Una expresión no se sostiene sola: se imprime. */
        ws = taller({ type: 'bw_println', inputs: { TEXT: { block: conDefecto(def) } } });
      } else {
        ws = taller(conDefecto(def));
      }
      const r = C.compile(cpp(ws));
      if (!r || r.ok === false) fallos.push(`${def.type}: ${JSON.stringify((r && r.errors || []).slice(0, 1))}`);
    }
    assert.deepEqual(fallos, [], fallos.join('\n         '));
  });

  test('30 programas al azar de bloques compilan', () => {
    /* Generador con semilla: si falla el 17, se puede volver a él. */
    let s = 20261031;
    const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    const sentencias = B.blockDefs().filter(d => !d.output && d.type !== 'bw_setup' && d.type !== 'bw_loop');
    const fallos = [];
    for (let i = 0; i < 30; i++) {
      const n = 2 + ((rnd() * 5) | 0);
      const cadena = [];
      for (let k = 0; k < n; k++) cadena.push(conDefecto(sentencias[(rnd() * sentencias.length) | 0]));
      const r = C.compile(cpp(taller(...cadena)));
      if (!r || r.ok === false) fallos.push(`programa ${i}: ${JSON.stringify((r && r.errors || []).slice(0, 1))}`);
    }
    assert.deepEqual(fallos, [], fallos.join('\n         '));
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
}

run().catch(error => { console.error(error); process.exitCode = 1; });
