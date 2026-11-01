'use strict';

// Run: node tests/pwa.test.js
//
// PWA instalable (plan 06 · N-15, V1.21). No basta con tener un manifest: el
// navegador exige nombre, iconos de 192 y 512 reales, `display` de app y un
// service worker con `fetch`. Además, las 13 páginas tienen que enlazarlo o
// la instalación sólo aparece en una. Y una actualización tiene que **llegar**:
// worker sin caché, relevo sin segunda recarga y caché vieja borrada.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PAGES = ['start.html', 'home.html', 'index.html', 'protoboard.html',
  'protoboard3d.html', 'simulador.html', 'digital.html', 'circuitos.html',
  'login.html', 'projects.html', 'privacidad.html', 'condiciones.html', '404.html'];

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

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function pngSize(file) {
  const b = fs.readFileSync(path.join(ROOT, file));
  assert.equal(b.slice(1, 4).toString('ascii'), 'PNG', file + ' no es PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const manifest = JSON.parse(read('manifest.webmanifest'));

test('el manifest tiene nombre, inicio, ámbito y modo app', () => {
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.start_url, './home.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.theme_color && manifest.background_color);
  assert.ok(manifest.lang);
});

test('los iconos 192 y 512 existen y miden lo que declaran', () => {
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(i => i.sizes === size + 'x' + size);
    assert.ok(icon, 'falta el icono ' + size);
    assert.equal(icon.type, 'image/png');
    const dim = pngSize(icon.src);
    assert.equal(dim.w, size, icon.src);
    assert.equal(dim.h, size, icon.src);
  }
  assert.ok(manifest.icons.some(i => i.purpose === 'maskable'), 'falta el maskable');
});

test('las 13 páginas enlazan el manifest y registran el worker', () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.match(html, /rel="manifest" href="manifest\.webmanifest"/, page);
    assert.match(html, /name="theme-color"/, page);
    assert.match(html, /src="\.\/js\/pwa\.js"/, page);
  }
});

/* V1.21: las tres cosas que hacen que una actualización **llegue**. Sin
   ninguna de ellas, quien ya tiene la app instalada se queda con el
   JavaScript viejo y no se entera. `t-pwa` las mide en el navegador; aquí se
   vigilan en el fuente, que es donde se rompen al editar. */
test('una actualización llega: worker sin caché, relevo solo y caché vieja fuera', () => {
  const sw = read('sw.js');
  const pwa = read('js/pwa.js');
  /* 1. el navegador nunca contesta con un worker cacheado */
  assert.match(pwa, /updateViaCache:\s*'none'/, 'sin updateViaCache: none el worker viejo sigue sirviéndose');
  /* 2. el worker nuevo toma el mando sin pedir una segunda recarga */
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  /* 3. al activar borra las cachés viejas: no queda nada de la versión
     anterior guardado bajo la misma URL */
  assert.match(sw, /caches\.delete\(/);
  assert.match(sw, /startsWith\('bw-'\)/);
});

test('el service worker instala, activa y atiende fetch', () => {
  const sw = read('sw.js');
  for (const ev of ['install', 'activate', 'fetch']) {
    assert.ok(sw.includes("addEventListener('" + ev + "'"), 'falta ' + ev);
  }
  assert.match(sw, /caches\.open/);
  assert.match(sw, /skipWaiting/);
  assert.ok(sw.includes("url.pathname.startsWith('/api/')"), 'la API no puede cachearse');
  assert.ok(sw.includes('VERSION'), 'sin versión no se puede invalidar la caché');
});

test('pwa.js no registra en localhost salvo ?pwa=1', () => {
  const js = read('js/pwa.js');
  assert.ok(js.includes('LOCAL_HOSTS'));
  assert.ok(js.includes("params.get('pwa')"));
  assert.ok(js.includes("'../sw.js'"));
});

test('el build publica manifest, worker e iconos', () => {
  const build = read('tools/build-deploy.js');
  assert.ok(build.includes("'manifest.webmanifest'"));
  assert.ok(build.includes("'sw.js'"));
  assert.ok(build.includes("'icons'"));
});

test('el manifest no apunta a rutas absolutas', () => {
  const urls = [manifest.start_url, manifest.scope]
    .concat(manifest.icons.map(i => i.src));
  for (const u of urls) assert.ok(!u.startsWith('/'), 'ruta absoluta: ' + u);
});

/* La VERSION del worker la escribe el build desde el contenido
   publicado (revisión 26 oct, N-15): si se queda en 'bw-v1' fija, quien
   tenga la app instalada no recibe el JavaScript nuevo. */
test('la VERSION del worker la deriva el build del contenido', () => {
  const os = require('node:os');
  const swv = require(path.join(ROOT, 'tools', 'sw-version.cjs'));

  /* el fuente mantiene el marcador que el build sustituye */
  assert.ok(swv.VERSION_RE.test(read('sw.js')), 'sw.js sin la línea const VERSION');
  const build = read('tools/build-deploy.js');
  assert.ok(build.includes('sw-version.cjs'), 'el build no usa sw-version');

  /* el hash cambia con el contenido y es estable */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bw-swv-'));
  try {
    fs.writeFileSync(path.join(tmp, 'a.js'), 'const a = 1;');
    fs.mkdirSync(path.join(tmp, 'css'));
    fs.writeFileSync(path.join(tmp, 'css', 'b.css'), 'body{color:red}');
    fs.writeFileSync(path.join(tmp, 'sw.js'), "const VERSION = 'bw-v1';\n");
    const v1 = swv.deriveVersion(tmp);
    assert.match(v1, /^bw-[0-9a-f]{12}$/);
    assert.equal(swv.deriveVersion(tmp), v1, 'no es estable');

    /* sw.js no participa: si lo hiciera no habría punto fijo */
    fs.writeFileSync(path.join(tmp, 'sw.js'), "const VERSION = 'bw-otra';\n");
    assert.equal(swv.deriveVersion(tmp), v1, 'sw.js entra en el hash');

    /* cualquier cambio en lo publicado sube la versión */
    fs.writeFileSync(path.join(tmp, 'a.js'), 'const a = 2;');
    const v2 = swv.deriveVersion(tmp);
    assert.notEqual(v2, v1, 'cambiar un fichero no cambió la versión');

    /* stamp reescribe y exige el marcador */
    swv.stamp(path.join(tmp, 'sw.js'), v2);
    assert.ok(fs.readFileSync(path.join(tmp, 'sw.js'), 'utf8').includes(`'${v2}'`));
    fs.writeFileSync(path.join(tmp, 'sw.js'), 'const V = 1;');
    assert.throws(() => swv.stamp(path.join(tmp, 'sw.js'), v1), /VERSION/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

console.log('');
console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
if (failed) process.exitCode = 1;
