'use strict';

// Run: node --experimental-vm-modules tests/theme-api.test.js
//
// V7.14 · la API de `js/theme.js`, que ven las OCHO páginas.
//
// `theme.test.js` ya cubre el panel de la tuerca. Lo que faltaba es la API
// que usan las páginas para leer y cambiar el tema: qué base es clara, qué
// acento sale, cómo se guarda y quién se entera del cambio. Un fallo aquí
// no rompe una pantalla: rompe las ocho.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n        ') : e));
  }
}

async function run() {
  const env = environment();
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'), env.context);

  const modules = new Map();
  const get = file => {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  };
  const entry = get(path.join(ROOT, 'js', 'theme.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  env.modules = modules;

  const T = entry.namespace;

  console.log('\n-- qué base es clara y cuál no --');

  await test('cada base dice si es clara, y las claras son las que son', () => {
    const claras = T.BASE_THEMES.concat(T.SECRET_THEMES, T.CUSTOM_THEMES).filter(b => T.isLightBase(b));
    for (const b of claras) {
      assert.equal(T.appearanceOf(b), 'light', b + ' debería ser clara');
    }
    const oscuras = T.BASE_THEMES.concat(T.SECRET_THEMES).filter(b => !T.isLightBase(b));
    for (const b of oscuras) {
      assert.equal(T.appearanceOf(b), 'dark', b + ' debería ser oscura');
    }
    assert.ok(claras.length >= 2, 'debería haber al menos dos bases claras');
    assert.ok(oscuras.length >= 2, 'y al menos dos oscuras');
  });

  await test('una base que no existe no es «custom»', () => {
    assert.equal(T.isCustom('custom'), true);
    assert.equal(T.isCustom('custom-light'), true);
    assert.equal(T.isCustom('dark'), false);
    assert.equal(T.isCustom('inventada'), false);
  });

  console.log('\n-- el fondo --');

  await test('el fondo se guarda y se vuelve a leer', () => {
    const antes = T.getBg();
    /* `setBg` normaliza: el modo sólo se queda en `solid` si se pide, y
       cualquier otro cae a `live`. Un estilo que no está en la lista cae a
       «tema». Se prueba con lo que el módulo acepta de verdad. */
    T.setBg({ mode: 'solid', style: 'tema' });
    const ahora = T.getBg();
    assert.equal(ahora.mode, 'solid', 'no guardó el modo sólido');
    assert.equal(ahora.style, 'tema', 'no guardó el estilo');
    assert.ok(env.storage.get(T.BG_KEY), 'no lo dejó en el almacén');
    /* Y un modo inventado se normaliza a `live` en vez de guardarse. */
    T.setBg({ mode: 'inventado' });
    assert.equal(T.getBg().mode, 'live', 'un modo inventado no se normalizó');
    T.setBg(antes);
  });

  console.log('\n-- el acento --');

  await test('el acento efectivo y su tinta salen del tema', () => {
    const tema = { base: 'dark', accent: '#FF0000' };
    const acc = T.effectiveAccent(tema);
    assert.equal(typeof acc, 'string');
    assert.match(acc, /^#[0-9a-f]{6}$/i, 'el acento no es un color: ' + acc);
    const tinta = T.accentInk(tema);
    assert.equal(typeof tinta, 'string');
    assert.match(tinta, /^#[0-9a-f]{6}$/i, 'la tinta no es un color: ' + tinta);
  });

  await test('un tema sin acento cae al acento por defecto', () => {
    const acc = T.effectiveAccent({ base: 'dark', accent: null });
    assert.ok(acc, 'no devolvió acento');
    assert.match(acc, /^#[0-9a-f]{6}$/i);
  });

  console.log('\n-- cambiar el tema y avisar --');

  await test('setTheme guarda, getTheme lo devuelve y se avisa a quien escucha', () => {
    let avisos = 0;
    const quitar = T.onThemeChange(() => { avisos++; });
    /* `onThemeChange` AVISA EN EL ACTO con el tema que hay: el que se
       suscribe no tiene que esperar a que alguien cambie nada para pintar
       lo que ya está. Ése es el primer aviso. */
    assert.equal(avisos, 1, 'no avisó al suscribirse con el tema actual');
    T.setTheme({ base: 'dark', accent: '#00FF00' });
    const t = T.getTheme();
    assert.equal(t.base, 'dark');
    assert.equal(String(t.accent).toUpperCase(), '#00FF00');
    assert.ok(env.storage.get(T.THEME_KEY), 'no lo dejó en el almacén');
    assert.equal(avisos, 2, 'no avisó del cambio (o avisó de más)');
    if (typeof quitar === 'function') {
      quitar();
      T.setTheme({ base: 'dark' });
      assert.equal(avisos, 2, 'siguió avisando después de darse de baja');
    }
  });

  await test('setBase y setAccent cambian sólo lo suyo', () => {
    T.setTheme({ base: 'dark', accent: '#123456' });
    T.setBase('midnight');
    assert.equal(T.getTheme().base, 'midnight');
    assert.equal(String(T.getTheme().accent).toUpperCase(), '#123456', 'setBase pisó el acento');
    T.setAccent('#ABCDEF');
    assert.equal(T.getTheme().base, 'midnight', 'setAccent pisó la base');
    assert.equal(String(T.getTheme().accent).toUpperCase(), '#ABCDEF');
  });

  console.log('\n-- los ajustes que las páginas registran --');

  await test('registrar una sección de ajustes no revienta sin panel', () => {
    assert.equal(typeof T.registerSettingsSection(() => null), 'undefined',
      'registerSettingsSection debería no devolver nada');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
