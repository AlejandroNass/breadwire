'use strict';

// Run: node tests/portada-cifras.test.js
//
// V6.00 · la portada dice la verdad. La frase «Una lección guiada, 22
// plantillas ordenadas por nivel y 10 retos» se escribió a mano, y una
// cifra escrita a mano es una promesa que nadie comprueba: el día que se
// añada una plantilla, la portada sigue diciendo 22 y nadie se entera.
//
// Aquí se exige lo contrario: la frase lleva huecos (`{n}` y `{m}`) y las
// cifras se cuentan de los índices de verdad —`ejemplos/index.json` y
// `ejemplos/entornos.json` para las plantillas, `ejemplos/retos/index.json`
// para los retos—, con el mismo filtro que usa el selector. Si mañana hay
// 40 plantillas, la portada dirá 40 sin tocar el HTML.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const EJ = path.join(ROOT, 'ejemplos');
const MOD = pathToFileURL(path.join(ROOT, 'js', 'home-counts.js')).href;
const I18N = pathToFileURL(path.join(ROOT, 'js', 'i18n.js')).href;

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

const read = f => JSON.parse(fs.readFileSync(path.join(EJ, f), 'utf8'));
const home = fs.readFileSync(path.join(ROOT, 'home.html'), 'utf8');

/* La frase de la portada: el párrafo marcado con `data-counts`. */
const parrafo = (home.match(/<p[^>]*\bdata-counts\b[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '';

async function run() {
  const H = await import(MOD);
  const { DICT } = await import(I18N);

  /* --- el HTML no lleva cifras escritas a mano ------------------- */
  test('la portada marca la frase con data-counts', () => {
    assert.ok(parrafo, 'home.html no tiene ningún <p data-counts>');
  });

  test('la frase lleva huecos {n} y {m} y ningún dígito', () => {
    assert.match(parrafo, /\{n\}/, 'falta el hueco {n} (plantillas)');
    assert.match(parrafo, /\{m\}/, 'falta el hueco {m} (retos)');
    assert.doesNotMatch(parrafo.replace(/\{[nm]\}/g, ''), /\d/,
      'la frase todavía lleva una cifra escrita a mano: ' + parrafo.trim());
  });

  /* --- las cifras salen de los índices --------------------------- */
  /* La cuenta esperada se hace AQUÍ, a mano y por otro camino: si el módulo
     y la prueba compartieran la fórmula, la prueba diría «cuadra» siempre.
     Y no se fija un número: el día que haya 41 plantillas, esto tiene que
     seguir verde sin tocarlo —para eso se hizo V6.00—. */
  const ESPERA = (() => {
    const idx = read('index.json');
    const ent = read('entornos.json');
    const ret = read('retos/index.json');
    const niveles = ['beginner', 'intermediate', 'advanced'];
    const delIndice = idx.items.filter(it => it && it.file && it.title && niveles.includes(it.level)).length;
    const delEntorno = ent.items.filter(it => it && it.title && niveles.includes(it.level) &&
      /^(index|digital|simulador|circuitos)\.html\?/.test(it.href || '')).length;
    const retos = ret.items.filter(it => it && niveles.includes(it.level)).length;
    return { plantillas: delIndice + delEntorno, retos };
  })();

  test('contar() cuadra con la cuenta hecha a mano de los dos índices', () => {
    const c = H.contar({ index: read('index.json'), entornos: read('entornos.json'), retos: read('retos/index.json') });
    assert.equal(c.plantillas, ESPERA.plantillas, 'plantillas contadas: ' + c.plantillas + ' de ' + ESPERA.plantillas);
  });

  test('contar() cuadra con los retos del índice', () => {
    const c = H.contar({ index: read('index.json'), entornos: read('entornos.json'), retos: read('retos/index.json') });
    assert.equal(c.retos, ESPERA.retos, 'retos contados: ' + c.retos + ' de ' + ESPERA.retos);
  });

  /* El listón de la fase (V6.02): si alguien borra plantillas, se entera. */
  test('hay al menos las 40 plantillas que pide la fase 6', () => {
    const c = H.contar({ index: read('index.json'), entornos: read('entornos.json'), retos: read('retos/index.json') });
    assert.ok(c.plantillas >= 40, 'sólo hay ' + c.plantillas + ' plantillas');
  });

  /* Y el otro listón de la fase (V6.07): 20 retos. */
  test('hay al menos los 20 retos que pide la fase 6', () => {
    const c = H.contar({ index: read('index.json'), entornos: read('entornos.json'), retos: read('retos/index.json') });
    assert.ok(c.retos >= 20, 'sólo hay ' + c.retos + ' retos');
  });

  test('contar() no cuenta lo que el selector no enseña', () => {
    const c = H.contar({
      index: { items: [{ file: 'x.json', title: { es: 'x' }, level: 'beginner' }, { title: { es: 'sin fichero' }, level: 'beginner' }] },
      entornos: { items: [{ href: 'otra.html?x=1', title: { es: 'x' }, env: 'traductor', level: 'beginner' }] },
      retos: { items: [{ level: 'beginner' }, { level: 'imposible' }] }
    });
    assert.deepEqual(c, { plantillas: 1, retos: 1 });
  });

  /* --- rellenar() ------------------------------------------------- */
  test('rellenar() sustituye los huecos por las cifras', () => {
    const el = { textContent: 'Una lección guiada, {n} plantillas y {m} retos.' };
    assert.equal(H.rellenar(el, { plantillas: 40, retos: 20 }), true);
    assert.equal(el.textContent, 'Una lección guiada, 40 plantillas y 20 retos.');
  });

  test('sin cifras, rellenar() quita los huecos sin dejar dobles espacios', () => {
    const el = { textContent: 'Una lección guiada, {n} plantillas y {m} retos.' };
    H.rellenar(el, null);
    assert.equal(el.textContent, 'Una lección guiada, plantillas y retos.');
  });

  /* --- la frase, en los tres idiomas ------------------------------ */
  test('la frase tiene clave en inglés y japonés, con los mismos huecos', () => {
    const es = parrafo.replace(/\s+/g, ' ').trim();
    const en = DICT.en[es];
    assert.ok(en, 'falta en DICT.en la clave: ' + es);
    assert.match(en, /\{n\}/, 'la traducción inglesa perdió el hueco {n}');
    assert.match(en, /\{m\}/, 'la traducción inglesa perdió el hueco {m}');
    const ja = DICT.ja && DICT.ja[es];
    assert.ok(ja, 'falta la clave en el diccionario japonés');
    assert.match(ja, /\{n\}/, 'la traducción japonesa perdió el hueco {n}');
    assert.match(ja, /\{m\}/, 'la traducción japonesa perdió el hueco {m}');
  });

  console.log('\n' + passed + ' ok · ' + failed + ' fallo(s)');
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error('FALLO - la prueba no pudo correr: ' + (e && e.message));
  process.exitCode = 1;
});
