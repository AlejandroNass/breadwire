'use strict';

// Run: node tests/models-source.test.js
//
// De dónde sale cada modelo 3D (V8.08 y V8.09)
//
// Dos cosas que el plan pide y que hasta ahora nadie miraba:
//
//   · **V8.08 · sin modelo inventado**: ninguna pieza se dibuja en 3D sin
//     tener su ficha. El 3D no decide qué piezas existen: las saca de tres
//     tablas —el catálogo del laboratorio, el del traductor y el del
//     análisis—, así que basta comprobar que todas las de esas tres tablas
//     tienen ficha mecánica (o dicen por qué no tienen cuerpo).
//
//   · **V8.09 · sin modelo prestado**: ninguna geometría se carga de un
//     archivo. Todo lo que se ve está construido con código —cajas,
//     cilindros, arcos— y no hay ni un `.glb` ni un cargador de mallas. Eso
//     también quiere decir que el árbol no arrastra modelos de fuera, que es
//     la regla de la casa.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const HOJAS = path.join(ROOT, 'tests', 'fixtures', 'hojas');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  - ' + name); }
  catch (e) { failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message)); }
}

/* Todos los .js del árbol, menos `vendor/` (que es de otro) y `dist/`
   (que es una copia ofuscada de esto mismo). */
function recorrer(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const rel = path.relative(ROOT, p).split(path.sep).join('/');
    if (e.isDirectory()) {
      if (e.name === 'vendor' || e.name === 'dist' || e.name === 'node_modules') continue;
      recorrer(p, out);
    } else if (e.name.endsWith('.js')) {
      out.push({ rel, texto: fs.readFileSync(p, 'utf8') });
    }
  }
  return out;
}

async function run() {
  const { LAB_CHIPS } = await at('js/digital/lab/catalog.js');

  /* El traductor y el análisis, leídos de donde los lee `cover-parts`:
     las claves de `COMPONENT_SPECS` y la lista del análisis. */
  const t = fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8');
  const i = t.indexOf('const COMPONENT_SPECS = {');
  const j = t.indexOf('\n};', i);
  const traductor = [...t.slice(i, j).matchAll(/^\s*(\w+):\s*\{/gm)].map(m => m[1]);
  const analisis = ['resistor', 'inductor', 'capacitor', 'impedance',
    'vsource', 'isource', 'vac', 'iac', 'switch', 'ground'];

  const archivos = recorrer(path.join(ROOT, 'js'));
  const fichas = fs.readdirSync(HOJAS).map(f => f.replace(/\.json$/, ''));

  /* ---------- V8.08 ---------- */
  test('toda pieza que el 3D sabe dibujar tiene su ficha', () => {
    /* Las tres tablas de las que salen las piezas. Si alguien añade un
       integrado al catálogo sin su ficha, el 3D lo dibujaría con medidas
       inventadas; aquí se ve antes. */
    const universo = [...new Set([...Object.keys(LAB_CHIPS), ...traductor, ...analisis])];
    assert.ok(universo.length > 150, `el universo son ${universo.length} piezas y debería pasar de 150`);
    const sinFicha = universo.filter(id => !fichas.includes(id));
    assert.deepEqual(sinFicha, [], 'piezas que el 3D dibuja y no tienen ficha');
  });

  test('y la ficha dice qué mide o por qué no tiene cuerpo', () => {
    /* Una ficha sin `mecanica` es una ficha que no sirve para medir nada:
       o tiene cotas, o dice que la pieza no tiene cuerpo (una fuente
       ideal). Lo que no vale es el hueco. */
    const huecos = [];
    for (const id of fichas) {
      const hoja = JSON.parse(fs.readFileSync(path.join(HOJAS, id + '.json'), 'utf8'));
      if (!hoja.mecanica && !hoja.sinCuerpo) huecos.push(id);
    }
    assert.deepEqual(huecos, [], 'fichas sin cotas y sin decir por qué');
  });

  /* ---------- V8.09 ---------- */
  test('ninguna geometría se carga de un archivo', () => {
    /* Ni `.glb`, ni `.gltf`, ni `.obj`, ni `.stl`… Todo lo que se ve está
       hecho con código. Si alguna vez entra un modelo de fuera, se verá
       aquí y no en una revisión a ojo dentro de seis meses. */
    const extensiones = /['"`][^'"`]*\.(glb|gltf|obj|fbx|stl|dae|ply|3ds)['"`]/i;
    const malos = archivos.filter(a => extensiones.test(a.texto)).map(a => a.rel);
    assert.deepEqual(malos, [], 'estos archivos nombran un modelo de fuera');
  });

  test('ni cargadores de mallas', () => {
    /* Un `GLTFLoader` es la otra forma de cargar un modelo: por código y
       sin que se vea el nombre del archivo. */
    const cargadores = /\b(GLTFLoader|OBJLoader|STLLoader|FBXLoader|ColladaLoader|PLYLoader|ObjectLoader)\b/;
    const malos = archivos.filter(a => cargadores.test(a.texto)).map(a => a.rel);
    assert.deepEqual(malos, [], 'estos archivos traen un cargador de mallas');
  });

  test('nada del 3D sale de `vendor/`', () => {
    const usa = archivos.filter(a => /from\s+['"][^'"]*vendor\//.test(a.texto)).map(a => a.rel);
    assert.deepEqual(usa, [], 'estos archivos importan de vendor/');
  });

  test('la geometría se construye en el árbol, con three.js y nada más', () => {
    /* Los únicos módulos que hablan con three.js. Si aparece uno nuevo, que
       sea a propósito y no de rebote. */
    const conThree = archivos
      .filter(a => /from\s+['"]three['"]/.test(a.texto))
      .map(a => a.rel)
      .sort();
    assert.deepEqual(conThree, ['js/digital/view3d.js', 'js/sim/view3d.js', 'js/three-look.js']);
  });

  console.log(`        ${fichas.length} fichas · ${archivos.length} módulos de js/ recorridos · `
    + `${Object.keys(LAB_CHIPS).length} del laboratorio · ${traductor.length} del traductor · ${analisis.length} del análisis`);
  console.log(`\nResultado: ${passed} ok, ${failed} fallidos`);
  process.exit(failed ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
