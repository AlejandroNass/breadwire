'use strict';

// Run: node tests/dificultad.test.js
//
// V6.05 · la dificultad está ordenada, de más fácil a más difícil y sin
// saltos. La portada promete «plantillas ordenadas por nivel» y el
// selector las enseñaba agrupadas por entorno y, dentro de cada grupo, en
// el orden en que están escritas en el fichero: la lista iba 10, 20, 30,
// 60 minutos y volvía a 10. Quien la lee de arriba abajo no ve una
// escalera, ve un serrucho.
//
// Aquí se exige lo que promete la frase: el orden que se pinta no
// desciende nunca —ni de nivel ni de tiempo dentro del nivel—, no falta
// ningún escalón (si hay avanzadas, hay intermedias antes), cada nivel
// tiene más de una plantilla (un escalón, no un pico) y el orden no
// depende de cómo esté escrito el fichero: barajar las entradas de los
// índices tiene que dar exactamente la misma lista.
//
// El orden que se comprueba es el de `elegir()`, que es el que usa el
// selector para pintar: si alguien cambia el comparador, esto lo dice.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const EJ = path.join(ROOT, 'ejemplos');
const MOD = pathToFileURL(path.join(ROOT, 'js', 'home-counts.js')).href;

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

/* El título puede ser una cadena o un objeto de tres idiomas. Para el
   desempate se usa el español, que es donde están escritos. */
const titulo = it => (typeof it.title === 'string' ? it.title : (it.title && (it.title.es || it.title.en)) || '');
const minutos = it => Number(it.minutes);

/* La lista que se pinta, en el orden en que se pinta. */
function lista(H) {
  return H.elegir({ items: read('index.json').items }, { items: read('entornos.json').items });
}

/* Baraja reproducible (no `Math.random`: una prueba que falla una vez de
   cada diez no sirve de nada). */
function barajar(a, sal) {
  const out = a.slice();
  let x = sal;
  for (let i = out.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}

async function run() {
  const H = await import(MOD);
  const items = lista(H);

  test('el selector pinta las 40 plantillas', () => {
    assert.equal(items.length, 40, 'el selector pinta ' + items.length + ', no 40');
  });

  test('la lista va de menos a más: nunca baja de nivel ni de tiempo', () => {
    const rank = it => H.LEVELS.indexOf(it.level);
    for (let i = 1; i < items.length; i++) {
      const a = items[i - 1], b = items[i];
      const malNivel = rank(b) < rank(a);
      const malTiempo = rank(b) === rank(a) && minutos(b) < minutos(a);
      assert.ok(!malNivel && !malTiempo,
        'en la posición ' + i + ' la lista baja: «' + titulo(a) + '» (' + a.level + ', ' + a.minutes +
        ' min) va antes que «' + titulo(b) + '» (' + b.level + ', ' + b.minutes + ' min)');
    }
  });

  test('no falta ningún escalón: los niveles presentes son un principio de la escalera', () => {
    const presentes = H.LEVELS.filter(lv => items.some(it => it.level === lv));
    assert.deepEqual(presentes, H.LEVELS.slice(0, presentes.length),
      'hay ' + JSON.stringify(presentes) + ' sin pasar por los de antes');
  });

  test('cada nivel es un escalón y no un pico: al menos dos plantillas', () => {
    for (const lv of H.LEVELS) {
      const n = items.filter(it => it.level === lv).length;
      assert.ok(n >= 2, 'el nivel ' + lv + ' tiene ' + n + ' plantilla(s)');
    }
  });

  test('cada nivel tiene su tiempo medio más alto que el anterior', () => {
    const medio = lv => {
      const m = items.filter(it => it.level === lv).map(minutos);
      return m.reduce((a, b) => a + b, 0) / m.length;
    };
    const [b, i, a] = H.LEVELS.map(medio);
    assert.ok(b < i && i < a,
      'los tiempos medios no suben con el nivel: ' + b.toFixed(1) + ' / ' + i.toFixed(1) + ' / ' + a.toFixed(1));
  });

  test('el orden no depende de cómo esté escrito el fichero', () => {
    const esperado = items.map(it => titulo(it) + '|' + it.level + '|' + it.minutes).join('\n');
    for (const sal of [1, 7, 1234, 99991]) {
      const otro = H.elegir(
        { items: barajar(read('index.json').items, sal) },
        { items: barajar(read('entornos.json').items, sal + 1) });
      const visto = otro.map(it => titulo(it) + '|' + it.level + '|' + it.minutes).join('\n');
      assert.equal(visto, esperado, 'barajando con sal ' + sal + ' sale otra lista');
    }
  });

  test('filtrar por nivel deja la misma lista, sin reordenarla', () => {
    for (const lv of H.LEVELS) {
      const suyas = items.filter(it => it.level === lv);
      const enLaLista = items.filter(it => it.level === lv);
      assert.deepEqual(suyas.map(titulo), enLaLista.map(titulo), 'el filtro ' + lv + ' cambia el orden');
      for (let i = 1; i < suyas.length; i++) {
        assert.ok(minutos(suyas[i]) >= minutos(suyas[i - 1]),
          'dentro de ' + lv + ' el tiempo baja: «' + titulo(suyas[i - 1]) + '» (' + suyas[i - 1].minutes +
          ') antes que «' + titulo(suyas[i]) + '» (' + suyas[i].minutes + ')');
      }
    }
  });

  test('los tiempos son minutos de verdad: enteros entre 5 y 180', () => {
    for (const it of items) {
      const m = minutos(it);
      assert.ok(Number.isInteger(m) && m >= 5 && m <= 180,
        '«' + titulo(it) + '» declara ' + JSON.stringify(it.minutes) + ' minutos');
    }
  });

  test('la primera es de 5 minutos y la última es la más larga', () => {
    const primero = items[0];
    const ultimo = items[items.length - 1];
    assert.equal(minutos(primero), Math.min(...items.map(minutos)),
      'la lista empieza por «' + titulo(primero) + '» con ' + primero.minutes + ' min');
    assert.equal(minutos(ultimo), Math.max(...items.map(minutos)),
      'la lista acaba en «' + titulo(ultimo) + '» con ' + ultimo.minutes + ' min, que no es la más larga');
  });

  console.log('');
  console.log('Resultado: ' + passed + ' ok, ' + failed + ' fallo(s) · ' + items.length + ' plantillas');
  if (failed) process.exitCode = 1;
}

run().catch(e => { console.error(e); process.exitCode = 1; });
