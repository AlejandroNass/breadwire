'use strict';

// Run: node tests/design-i18n.test.js
//
// Los textos del plan 03 viven en su propio diccionario
// (`js/design/i18n-en.js`, `js/design/i18n-ja.js`). Esta suite hace por
// ellos lo que `i18n.test.js` hace por el principal: cada frase que el
// código pide con `T('…')` o `L('…')`, cada mensaje del ERC y cada
// encapsulado o nota de la lista de materiales tiene que estar en
// inglés y en japonés, con los mismos huecos `{x}`.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'js', 'design');
const mod = rel => pathToFileURL(path.join(ROOT, rel)).href;

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); } catch (e) {
    failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message));
  }
}

/* Códigos que no se traducen: encapsulados, modelos, valores y códigos
   ISO de moneda (EUR, COP). */
const NOT_TEXT = /^(NPN|PNP|DO-\d+|TO-\d+|DIP-\d*|74LS\d+|EUR|COP|USD|\d+(,\d+)? ?[kMµm]?Ω|\d+ V · \d+ A|[A-Za-z_]+:[A-Za-z].*)$/;
const holes = s => (String(s).match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',');

function wanted(B, G) {
  const keys = new Map();
  const add = (k, where) => { if (k && /[a-záéíóúñ]/i.test(k) && !NOT_TEXT.test(k) && !keys.has(k)) keys.set(k, where); };
  for (const name of fs.readdirSync(DIR)) {
    if (!/\.js$/.test(name) || /^i18n/.test(name)) continue;
    const src = fs.readFileSync(path.join(DIR, name), 'utf8');
    for (const m of src.matchAll(/\b[TL]\(\s*'((?:\\.|[^'\\])*)'/g)) add(m[1], name);
    /* Los mensajes del ERC van como argumento de `push(...)`: son las
       frases con espacio que terminan en punto. */
    if (name === 'erc.js') for (const m of src.matchAll(/'([^'\n]*[a-záéíóúñ][^'\n]* [^'\n]*[.!?])'/g)) add(m[1], name);
    if (name === 'bom.js') {
      for (const m of src.matchAll(/(?:name|note|pkg|value): '([^']+)'/g)) add(m[1], name);
      for (const m of src.matchAll(/\? '([^']+)' : '([^']+)'/g)) { add(m[1], name); add(m[2], name); }
    }
  }
  for (const v of Object.values(B.PACKAGE)) add(v, 'bom.js PACKAGE');
  for (const v of Object.values(G.LEVEL_TEXT)) add(v, 'guide.js LEVEL_TEXT');
  return keys;
}

/* El simulador (plan 03 §R3) pinta con `T()` lo nuevo y con `t()` lo de
   siempre. De él se piden las llamadas a `T('…')` y las etiquetas de
   tablas (paleta, ejemplos, piezas): estas pueden estar en el
   diccionario propio o en el principal. */
function simWanted() {
  const keys = new Map();
  const add = (k, where) => { if (k && /[a-záéíóúñ]/i.test(k) && !NOT_TEXT.test(k) && !keys.has(k)) keys.set(k, where); };
  const files = ['sim/app.js', 'sim/scope.js', 'sim/examples.js', 'sim/model.js',
    'digital/arduino/plotter.js', 'digital/arduino/ide.js', 'bot/panel.js', 'bot/mount.js'];
  for (const name of files) {
    const src = fs.readFileSync(path.join(ROOT, 'js', name), 'utf8');
    for (const m of src.matchAll(/\bT\(\s*'((?:\\.|[^'\\])*)'/g)) add(m[1], name);
    if (name.startsWith('sim/')) for (const m of src.matchAll(/(?:label|hint|group|name): '([^']+)'/g)) add(m[1], name);
    /* Las sugerencias y los mensajes de error del asistente son tablas. */
    if (name === 'bot/panel.js') for (const m of src.matchAll(/^\s+(?:[a-z_]+: )?'([^']+)',?$/gm)) add(m[1], name);
    /* El CSV del trazador pide sus cabeceras con `label('…')`. */
    for (const m of src.matchAll(/\blabel\('([^']+)'\)/g)) add(m[1], name);
  }
  return keys;
}

async function run() {
  const { EN } = await import(mod('js/design/i18n-en.js'));
  const { JA } = await import(mod('js/design/i18n-ja.js'));
  const B = await import(mod('js/design/bom.js'));
  const G = await import(mod('js/design/guide.js'));
  const keys = wanted(B, G);
  const { DICT } = await import(mod('js/i18n.js'));
  const simKeys = simWanted();

  test('el barrido encuentra las frases (no está mirando un directorio vacío)', () => {
    assert.ok(keys.size > 120, 'solo ' + keys.size);
  });

  test('cada frase del plan 03 está en inglés', () => {
    const missing = [...keys].filter(([k]) => !(k in EN)).map(([k, w]) => `"${k}" (${w})`);
    assert.deepEqual(missing, [], '\n        ' + missing.join('\n        '));
  });

  test('cada frase del plan 03 está en japonés', () => {
    const missing = [...keys].filter(([k]) => !(k in JA)).map(([k, w]) => `"${k}" (${w})`);
    assert.deepEqual(missing, [], '\n        ' + missing.join('\n        '));
  });

  test('el simulador: cada texto nuevo está en inglés y en japonés (propio o principal)', () => {
    assert.ok(simKeys.size > 20, 'solo ' + simKeys.size);
    const miss = [];
    for (const [k, w] of simKeys) {
      if (!(k in EN) && !(k in DICT.en)) miss.push(`en: "${k}" (${w})`);
      if (!(k in JA) && !(k in DICT.ja)) miss.push(`ja: "${k}" (${w})`);
    }
    assert.deepEqual(miss, [], '\n        ' + miss.join('\n        '));
  });

  test('inglés y japonés tienen las mismas claves', () => {
    const a = Object.keys(EN).filter(k => !(k in JA));
    const b = Object.keys(JA).filter(k => !(k in EN));
    assert.deepEqual([a, b], [[], []]);
  });

  test('los huecos {x} cuadran en los dos idiomas y ninguna traducción está vacía', () => {
    for (const [table, name] of [[EN, 'en'], [JA, 'ja']]) {
      for (const [k, v] of Object.entries(table)) {
        assert.ok(typeof v === 'string' && v.trim(), `${name}: "${k}" vacía`);
        assert.equal(holes(v), holes(k), `${name}: "${k}"`);
      }
    }
  });

  test('el japonés no deja frases en español', () => {
    const spanish = Object.entries(JA).filter(([, v]) => /\b(el|la|los|las|con|sin|para|está|están)\b/.test(v));
    assert.deepEqual(spanish.map(([k]) => k), []);
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
