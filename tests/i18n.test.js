'use strict';

// Run: node tests/i18n.test.js
//
// El diccionario tiene una regla dura: la clave ES la cadena en español,
// literal. Eso quiere decir que un `t('...')` con una letra cambiada no
// falla, no avisa y no se ve raro en español — simplemente deja de
// traducir y en inglés aparece el español crudo.
//
// Esta prueba recorre el código, saca cada clave que se pide y comprueba
// que existe. Además vigila lo contrario: que ninguna traducción se haya
// quedado vacía y que las claves con huecos (`{n}`) tengan los mismos
// huecos en inglés, que si no la frase sale a medias.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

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

/* Todos los ficheros que pueden pedir una traducción. */
function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(js|html)$/.test(name)) out.push(full);
  }
  return out;
}

/* Claves pedidas en el código, con el sitio donde se piden. */
function keysIn(file) {
  const src = fs.readFileSync(file, 'utf8');
  const found = [];
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');

  /* t('...') y t("..."). Sólo cuenta cuando la cadena es el argumento
     entero: `t('riel ' + x)` compone la clave, y esa se comprueba
     aparte con las cuatro variantes que puede dar. */
  const reCall = /\bt\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1\s*[,)]/g;
  let m;
  while ((m = reCall.exec(src))) {
    const key = m[2];
    if (key.includes('${') || !key.trim()) continue;
    const line = src.slice(0, m.index).split('\n').length;
    found.push({ key, where: rel + ':' + line });
  }

  /* data-i18n="..." y data-i18n-title="..." del HTML. */
  const reAttr = /data-i18n(?:-[a-z]+)?="([^"]+)"/g;
  while ((m = reAttr.exec(src))) {
    const key = m[1];
    if (key.includes('${') || !key.trim()) continue;
    const line = src.slice(0, m.index).split('\n').length;
    found.push({ key, where: rel + ':' + line });
  }

  return found;
}

const holes = s => (String(s).match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',');

async function run() {
  const { DICT, LANGS, DEFAULT_LANG } = await import(pathToFileURL(path.join(ROOT, 'js', 'i18n.js')).href);
  /* Los títulos de las piezas viajan por `t(...)` desde una tabla, así que
     el barrido estático de arriba no los ve: se comprueban aquí. */
  const { LAB_CHIPS } = await import(pathToFileURL(path.join(ROOT, 'js', 'digital', 'lab', 'catalog.js')).href);

  const files = [
    ...walk(path.join(ROOT, 'js')),
    ...fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).map(f => path.join(ROOT, f))
  ];

  test('el diccionario tiene las dos lenguas y ninguna traducción vacía', () => {
    assert.ok(DICT.en && DICT.es === undefined || DICT.es, 'hay diccionario');
    for (const lang of Object.keys(DICT)) {
      for (const [key, val] of Object.entries(DICT[lang])) {
        assert.ok(typeof val === 'string' && val.trim(), `${lang}: "${key}" está vacía`);
      }
    }
  });

  test('cada clave que pide el código existe en inglés', () => {
    const missing = [];
    for (const file of files) {
      for (const { key, where } of keysIn(file)) {
        if (!(key in DICT.en)) missing.push(`"${key}" en ${where}`);
      }
    }
    assert.deepEqual(missing, [], 'claves que no están en DICT.en:\n        ' + missing.join('\n        '));
  });

  test('los títulos de las piezas del catálogo están en los tres idiomas', () => {
    /* El título se pinta en la paleta y en el selector de integrados
       (`t(def.title)`), y la clave es la cadena en español: si falta, en
       inglés sale el español crudo y el barrido de Chrome lo marca. */
    const ja = DICT.ja || {};
    const falta = [];
    for (const chip of Object.values(LAB_CHIPS)) {
      if (!chip || !chip.title) continue;
      if (!(chip.title in DICT.en)) falta.push('en · ' + chip.title);
      if (!(chip.title in ja)) falta.push('ja · ' + chip.title);
    }
    assert.deepEqual([...new Set(falta)], [], 'títulos sin traducir:\n        ' + [...new Set(falta)].join('\n        '));
  });

  test('las claves con huecos conservan los mismos huecos en inglés', () => {
    const bad = [];
    for (const [key, val] of Object.entries(DICT.en)) {
      const a = holes(key);
      const b = holes(val);
      if (a !== b) bad.push(`"${key}" pide {${a}} y traduce {${b}}`);
    }
    assert.deepEqual(bad, [], 'huecos descuadrados:\n        ' + bad.join('\n        '));
  });

  test('el diccionario no tiene claves repetidas al escribirlo', () => {
    /* Un objeto literal con la misma clave dos veces no avisa: gana la
       última. Se detecta leyendo el fuente, no el objeto ya montado. */
    const src = fs.readFileSync(path.join(ROOT, 'js', 'i18n.js'), 'utf8');
    const seen = new Map();
    const dup = [];
    const re = /^\s*'((?:\\.|[^'\\])*)':/gm;
    let m;
    while ((m = re.exec(src))) {
      if (seen.has(m[1])) dup.push(`"${m[1]}" (líneas ${seen.get(m[1])} y ${src.slice(0, m.index).split('\n').length})`);
      else seen.set(m[1], src.slice(0, m.index).split('\n').length);
    }
    assert.deepEqual(dup, [], 'claves repetidas:\n        ' + dup.join('\n        '));
  });

  test('las claves compuestas también existen', () => {
    /* `holeLabel()` arma la clave pegando trozos: si alguien cambia un
       trozo, la clave deja de existir y no hay forma de verlo. */
    const compuestas = [];
    for (const lado of ['superior', 'inferior']) {
      for (const signo of [' +', ' −']) compuestas.push('riel ' + lado + signo);
    }
    const missing = compuestas.filter(k => !(k in DICT.en));
    assert.deepEqual(missing, [], 'claves compuestas que faltan: ' + missing.join(', '));
  });

  test('las lenguas declaradas son las que hay', () => {
    assert.ok(Array.isArray(LANGS) && LANGS.length >= 2, 'hay al menos dos lenguas');
    for (const l of LANGS) {
      const id = typeof l === 'string' ? l : l && l.id;
      assert.ok(id, 'cada lengua trae su id');
      assert.ok(DICT[id], 'falta el diccionario de ' + id);
      assert.ok(typeof l === 'string' || l.label, 'la lengua ' + id + ' trae etiqueta');
    }
    assert.ok(DICT[DEFAULT_LANG], 'la lengua por defecto tiene diccionario');
  });

  test('el japonés cubre todas las claves del inglés', () => {
    const ja = DICT.ja;
    assert.ok(ja, 'hay diccionario japonés');
    const missing = Object.keys(DICT.en).filter(k => !(k in ja));
    assert.deepEqual(missing, [], 'claves sin japonés:\n        ' + missing.join('\n        '));
  });

  test('los marcadores del japonés cuadran con el inglés', () => {
    /* `{n}` copiado mal deja la frase a medias: el número no se sustituye
       y en pantalla sale «{n} 個» tal cual. */
    const ja = DICT.ja || {};
    const bad = [];
    for (const [key, val] of Object.entries(ja)) {
      const en = DICT.en[key];
      if (en === undefined) { bad.push('"' + key + '" no existe en inglés'); continue; }
      if (holes(key) !== holes(val)) bad.push('"' + key + '" pide {' + holes(key) + '} y el japonés trae {' + holes(val) + '}');
      else if (holes(en) !== holes(key)) bad.push('"' + key + '": el inglés trae otros marcadores');
    }
    assert.deepEqual(bad, [], 'marcadores descuadrados:\n        ' + bad.join('\n        '));
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
