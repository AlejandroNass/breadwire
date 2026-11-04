/* ============================================================
   breadwire · build para publicar
   ------------------------------------------------------------
   Genera `dist/`: una copia de la aplicación lista para subir a
   Vercel, con **translator.js ofuscado si el ofuscador está
   disponible**. Las fuentes del proyecto no se tocan nunca: el
   original sigue legible para trabajar y para las pruebas.

   Qué hace:
     · ofusca translator.js  →  dist/translator.js
     · copia tal cual los siete .html, css/, js/, vendor/ y el logotipo
     · NO copia nada más: ni .workbuddy-ai/, ni tests/, ni bench/,
       ni medidor-desfase/, ni documentación

   Cómo se usa:

     node tools/build-deploy.js          # publica; ofusca si puede

   `javascript-obfuscator` es OPCIONAL (plan 05 · U-08): si no está
   instalado, el build copia `translator.js` tal cual y lo avisa. La
   ofuscación protege poco —cualquiera puede ejecutar la app y ver qué
   hace— y no puede ser la razón de que un CI no sepa publicar. Para
   ofuscar de verdad, con el paquete instalado:

     NODE_PATH=<carpeta de node>/node_modules node tools/build-deploy.js

   `--no-obfuscate` fuerza la copia legible aunque el paquete esté.

   Después se sube `dist/` a Vercel (o se arrastra la carpeta).

   ------------------------------------------------------------
   Sobre la ofuscación, para que no haya sorpresas:
     · Sube el coste de leer el código, no lo impide. Cualquiera
       puede ejecutar la aplicación y observar qué hace.
     · `renameGlobals` va DESACTIVADO a propósito: translator.js es
       un script clásico y el resto de la aplicación lo llama por
       sus nombres globales (`translateCircuit`, `verifyTranslation`,
       `WIREBOARD_RES`, `WIREBOARD_LED_COLORS`,
       `WIREBOARD_CABLE_COLORS`, `WIREBOARD_NET_ROLES`). Si se
       renombrasen, la aplicación dejaría de funcionar.
     · `controlFlowFlattening` va BAJO (0.25) porque el traductor es
       lo más caro de la aplicación: optimiza el montaje iterando, y
       aplanar el flujo de más lo volvería notablemente más lento.
     · `selfDefending` y `debugProtection` van desactivados: rompen
       la aplicación si alguien la reformatea o abre las herramientas
       del navegador, y eso acaba pasando siempre.
   ============================================================ */

'use strict';

const fs = require('fs');
const path = require('path');

/* El ofuscador NO es una dependencia del proyecto: vive en el espacio de
   trabajo de node de este equipo. Si falta, se publica igual sin él. */
let JavaScriptObfuscator = null;
try { JavaScriptObfuscator = require('javascript-obfuscator'); } catch (_) { /* opcional */ }

/* El minificador, igual: si está, se usa; si no, se publica sin minificar y
   se dice. `--no-minify` lo apaga a mano para poder depurar el paquete. */
let esbuild = null;
try { esbuild = require('esbuild'); } catch (_) { /* opcional */ }

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');

/* --- Qué se copia: solo la aplicación --------------------------- */
/* `home.html` es la portada: sin ella el logo de las tres vistas no
   tendría a dónde volver y el enlace «Inicio» quedaría roto. */
/* `vercel.json` viaja con el sitio porque es quien hace que la raíz `/`
   sea la portada y no el editor: sin él, arrastrar `dist/` a Vercel deja
   `index.html` como página de inicio. */
/* `vendor/` es three.js y el cliente de cuenta servidos desde el propio
   sitio: las tres vistas 3D lo pedían a `cdn.jsdelivr.net` y sin red se
   quedaban en negro, sin error visible. Va tal cual, sin ofuscar: es una
   dependencia externa. */
/* `login.html` viaja porque el engranaje enlaza a ella desde las siete
   páginas; sin el archivo, «Iniciar sesión» daría 404 en producción.
   `projects.html` y las dos legales, por lo mismo: son destinos enlazados
   desde la cuenta y desde la pantalla de entrada. */
/* `404.html` viaja porque Vercel lo sirve tal cual para cualquier ruta que no
   exista: sin él, quien se equivoque escribiendo una dirección ve la página
   en gris de Vercel en vez de la marca y un camino de vuelta. */
const FILES = ['start.html','home.html','index.html','protoboard.html','protoboard3d.html','simulador.html','digital.html','circuitos.html','login.html','projects.html','privacidad.html','condiciones.html','ayuda.html','clase.html','404.html','breadwire-logo.svg','vercel.json','llms.txt','ai-info.md','manifest.webmanifest','sw.js'];

/* Guardia de las páginas: una `.html` nueva en la raíz que no esté en `FILES`
   no viaja al paquete y el sitio publicado se queda sin ella **sin que nada
   avise** — la puerta de cobertura cuenta ficheros de git, no del paquete.
   Pasó el 2 nov con `clase.html`: el build dijo «dist/ listo» y la página no
   estaba. Se comprueba antes de tocar `dist/`. */
const SUELTAS = fs.readdirSync(root).filter(f => f.endsWith('.html') && !FILES.includes(f));
if (SUELTAS.length) {
  console.error('Abortado: hay páginas en la raíz que no viajan al paquete: ' + SUELTAS.join(', '));
  console.error('Añádelas a FILES en tools/build-deploy.js, o escribe por qué no se publican.');
  process.exit(1);
}
/* `icons/` viaja con el manifest: sin los PNG, la PWA no es instalable. */
const DIRS = ['css', 'js', 'vendor', 'api', 'ejemplos', 'img', 'icons', 'formato'];

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  fs.readdirSync(from, { withFileTypes: true }).forEach(e => {
    const src = path.join(from, e.name);
    const dst = path.join(to, e.name);
    if (e.isDirectory()) copyDir(src, dst);
    else fs.copyFileSync(src, dst);
  });
}

/* --- Ofuscación -------------------------------------------------
   Dos perfiles, porque la ofuscación se paga en velocidad: el
   traductor es lo más caro de la aplicación (optimiza el montaje
   iterando) y cada cadena pasa a ser una búsqueda en un array
   codificado.

     ligero (por defecto)  ~1,1× más lento
     fuerte                ~1,8× más lento

   El «ligero» ya quita todos los nombres y todos los textos del
   código: buscar «jumper» o «routeNet» no encuentra nada. El
   «fuerte» añade aplanado del flujo de control, que es lo que se
   nota en el cronómetro.

   Se elige con  --perfil=fuerte                                   */
const PERFILES = {
  ligero: {
    controlFlowFlattening: false,
    stringArrayThreshold: 0.6,
    splitStrings: true
  },
  fuerte: {
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.25,
    stringArrayThreshold: 0.75,
    splitStrings: true
  }
};

const perfil = (process.argv.find(a => a.startsWith('--perfil=')) || '').split('=')[1] || 'ligero';
if (!PERFILES[perfil]) {
  console.error('perfil desconocido: ' + perfil + ' (usa ligero o fuerte)');
  process.exit(1);
}

/* `--keep` no vacía `dist/`: reescribe encima y quita sólo los archivos
   que ya no existen en el origen. Sirve cuando un servidor está mirando
   `dist/` (vaciarlo lo deja sin archivos a media faena) y para no tirar
   doscientos archivos que se van a volver a escribir igual. */
const keep = process.argv.includes('--keep');
const noObfuscate = process.argv.includes('--no-obfuscate') || !JavaScriptObfuscator;

const OPTIONS = {
  target: 'browser',
  /* Los nombres globales son la interfaz con el resto de la app. */
  renameGlobals: false,
  /* Cadenas: se guardan en un array codificado y se recuperan por
     índice, así que buscando «columna» o «jumper» ya no aparece. */
  stringArray: true,
  stringArrayEncoding: ['base64'],
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayWrappersCount: 2,
  stringArrayWrappersType: 'function',
  /* Nombres internos: `_0x4a2f` en vez de `routeJumper`. */
  identifierNamesGenerator: 'mangled',
  identifiersPrefix: '',
  /* Transformaciones baratas y bastante molestas de deshacer. */
  numbersToExpressions: true,
  simplify: true,
  splitStringsChunkLength: 12,
  unicodeEscapeSequence: false,
  deadCodeInjection: false,
  /* Nada de romper la app si la reformatean o abren el inspector. */
  selfDefending: false,
  debugProtection: false,
  disableConsoleOutput: false,
  sourceMap: false,
  ...PERFILES[perfil]
};

/* Quita de `dist/` lo que ya no está en el origen (un archivo que se
   borró del proyecto, o una carpeta entera). Sin `--keep` no hace falta:
   el vaciado ya se lo lleva todo. */
function pruneStale(rel = '') {
  const abs = path.join(dist, rel);
  fs.readdirSync(abs, { withFileTypes: true }).forEach(e => {
    const r = path.join(rel, e.name);
    const src = path.join(root, r);
    if (e.isDirectory()) {
      if (fs.existsSync(src)) pruneStale(r);
      else { fs.rmSync(path.join(dist, r), { recursive: true, force: true }); console.log('  quitado   ' + r + '/'); }
    } else if (!fs.existsSync(src)) {
      fs.unlinkSync(path.join(dist, r));
      console.log('  quitado   ' + r);
    }
  });
}

/* --- Minificación (plan 07 · E-01) -------------------------------
   Se minifica `js/` y `css/` del paquete, no del repositorio: el árbol que
   se lee y se depura sigue siendo el de siempre. `sw.js` y `translator.js`
   se quedan fuera —el primero porque el build le escribe la VERSION y la
   lista CORE, y el segundo porque va ofuscado—, y `vendor/` también, que ya
   viene minificado de fábrica.

   Es opcional a propósito: si `esbuild` no está en el equipo, se publica sin
   minificar y se dice en el resumen, igual que con el ofuscador. */
function walkRel(dir, rel = '', out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) walkRel(path.join(dir, e.name), r, out);
    else out.push(r);
  }
  return out;
}

function minificar() {
  const cuentas = { js: 0, css: 0, antes: 0, despues: 0 };
  const errores = [];
  for (const rel of walkRel(dist)) {
    const esJs = rel.startsWith('js/') && rel.endsWith('.js');
    const esCss = rel.startsWith('css/') && rel.endsWith('.css');
    if (!esJs && !esCss) continue;
    const abs = path.join(dist, rel.split('/').join(path.sep));
    const antes = fs.readFileSync(abs, 'utf8');
    try {
      /* `charset: 'utf8'` no es un detalle: por defecto esbuild escapa todo lo
         que no sea ASCII a `\uXXXX`, y el japonés de `js/i18n-ja.js` pasaba de
         234 KB a 327 KB — minificar lo hacía **más grande**. */
      const r = esbuild.transformSync(antes, esJs
        ? { loader: 'js', format: 'esm', minify: true, target: 'es2020', charset: 'utf8' }
        : { loader: 'css', minify: true, charset: 'utf8' });
      cuentas.antes += Buffer.byteLength(antes);
      cuentas.despues += Buffer.byteLength(r.code);
      fs.writeFileSync(abs, r.code, 'utf8');
      if (esJs) cuentas.js++; else cuentas.css++;
    } catch (e) {
      errores.push(rel + ': ' + (e && e.message));
    }
  }
  return { cuentas, errores };
}

function main() {
  if (keep) {
    fs.mkdirSync(dist, { recursive: true });
    pruneStale();
  } else {
    fs.rmSync(dist, { recursive: true, force: true });
    fs.mkdirSync(dist, { recursive: true });
  }

  /* 1) translator.js: ofuscado si se puede, copiado si no */
  const original = fs.readFileSync(path.join(root, 'translator.js'), 'utf8');
  let published = original;
  if (noObfuscate) {
    console.warn('aviso: sin ofuscar translator.js ' +
      (noObfuscate && JavaScriptObfuscator ? '(--no-obfuscate)' : '(no se encontró javascript-obfuscator)'));
  } else {
    published = JavaScriptObfuscator.obfuscate(original, OPTIONS).getObfuscatedCode();
  }
  fs.writeFileSync(path.join(dist, 'translator.js'), published, 'utf8');

  /* 2) el resto, tal cual */
  FILES.forEach(f => fs.copyFileSync(path.join(root, f), path.join(dist, f)));
  DIRS.forEach(d => copyDir(path.join(root, d), path.join(dist, d)));

  /* 2 bis) la nube, si el entorno trae las claves.
     El repositorio viaja con `js/auth/config.js` VACÍO a propósito: así quien
     lo clone trabaja en modo local, no se descarga el SDK y `t-account` puede
     comprobar ese modo. En el despliegue, Vercel pasa SUPABASE_URL y
     SUPABASE_ANON_KEY como variables de entorno, y aquí se escriben **sólo en
     `dist/`**, que no se versiona. Las dos son públicas por diseño (viajan al
     navegador de cualquiera); lo que protege los datos son las políticas RLS.
     Si faltan, se publica en modo local y se dice en el resumen. */
  /* Las claves se pueden dar de dos formas, por orden de prioridad:
       1. variables de entorno SUPABASE_URL / SUPABASE_ANON_KEY;
       2. `supabase/cloud.json`, que viaja en el repositorio.
     La segunda existe porque el panel de Vercel no siempre deja llegar a la
     página de variables del proyecto. Da igual cuál se use: las dos claves son
     públicas por diseño y viajan al navegador de cada visitante; lo que protege
     los datos son las políticas RLS. El archivo NO se publica: `supabase/` no
     está en `FILES` ni en `DIRS`, así que se queda en el repositorio. */
  let cloudUrl = (process.env.SUPABASE_URL || '').trim();
  let cloudKey = (process.env.SUPABASE_ANON_KEY || '').trim();
  let cloudFrom = 'variables de entorno';
  if (!cloudUrl && !cloudKey) {
    const jsonPath = path.join(root, 'supabase', 'cloud.json');
    if (fs.existsSync(jsonPath)) {
      try {
        const j = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        cloudUrl = String(j.url || '').trim();
        cloudKey = String(j.anonKey || '').trim();
        cloudFrom = 'supabase/cloud.json';
      } catch (e) {
        console.error('ERROR: supabase/cloud.json no es JSON válido (' + e.message + '). Se publica sin nube.');
      }
    }
  }
  let cloud = 'sin configurar (modo local)';
  if (cloudUrl || cloudKey) {
    if (!cloudUrl || !cloudKey) {
      console.error('ERROR: hay una de las dos variables de la nube y la otra no ' +
        '(SUPABASE_URL / SUPABASE_ANON_KEY). Se publica sin nube.');
    } else if (cloudKey.includes("'")) {
      console.error('ERROR: la clave lleva una comilla simple y rompería el módulo. Se publica sin nube.');
    } else {
      const cfgPath = path.join(dist, 'js', 'auth', 'config.js');
      const antes = fs.readFileSync(cfgPath, 'utf8');
      const despues = antes
        .replace("OVERRIDE.url || ''", "OVERRIDE.url || '" + cloudUrl + "'")
        .replace("OVERRIDE.anonKey || ''", "OVERRIDE.anonKey || '" + cloudKey + "'");
      if (despues === antes) {
        console.error('ERROR: no se encontró dónde escribir la configuración en js/auth/config.js. ' +
          'Se publica sin nube.');
      } else {
        fs.writeFileSync(cfgPath, despues, 'utf8');
        cloud = cloudUrl + '  (' + cloudFrom + ')';
      }
    }
  }

  /* 2 ter) el grafo de módulos, completo.
     Un `import` que apunta a un archivo que no está **no rompe ese archivo**:
     deja la página entera sin JavaScript, porque el módulo de la página no
     llega a ejecutarse. Eso fue exactamente el 27 oct de 2026 —dos módulos
     existían en el disco y no en el repositorio— y el sitio publicado se quedó
     sin scripts: desde otro ordenador no se podía ni pasar de la puerta.
     Aquí se comprueba sobre `dist/`, que es lo que se publica de verdad, y se
     aborta en vez de servir páginas muertas. */
  const { collectMissing } = require('./imports.cjs');
  const grafo = collectMissing(dist);
  if (grafo.missing.length) {
    console.error('ERROR: el sitio pediría ' + grafo.missing.length +
      ' archivo(s) que no están en dist/. Se aborta el despliegue:');
    grafo.missing.forEach(m => console.error('  ' + m.from + '  →  ' + m.target));
    console.error('  (si el archivo existe en el proyecto, probablemente falte en git)');
    process.exit(1);
  }

  /* 2 quater) minificar, si hay minificador. Va **antes** de calcular la
     versión: la versión tiene que salir del contenido que se publica. */
  let minificado = null;
  if (esbuild && !process.argv.includes('--no-minify')) {
    const { cuentas, errores } = minificar();
    if (errores.length) {
      console.error('ERROR: no se pudo minificar ' + errores.length + ' archivo(s). Se aborta:');
      errores.slice(0, 5).forEach(e => console.error('  ' + e));
      process.exit(1);
    }
    minificado = cuentas;
  }

  /* 3) la VERSION del service worker y la de los estáticos salen del
     contenido publicado: cualquier cambio en dist/ la sube sola, y quien
     tenga la app instalada recibe el JavaScript nuevo en la siguiente
     visita, sin que nadie tenga que acordarse de editar sw.js (revisión
     26 oct, plan 06 · N-15).

     La misma versión se escribe en las URLs de `css/` y `js/` (`?v=bw-…`),
     porque esas dos carpetas se sirven con `immutable` y un año de caché
     (plan 07 · E-02): sin la marca, un archivo cambiado seguiría pegado en
     el navegador de quien ya lo visitó. Una sola versión para todo el
     despliegue, no un hash por archivo: con hash por archivo habría que
     subir el del padre cada vez que cambia un hijo, o el padre cacheado
     seguiría pidiendo el hijo viejo. */
  const swv = require('./sw-version.cjs');
  const V = swv.deriveVersion(dist, { salt: fs.readFileSync(path.join(__dirname, 'asset-version.cjs'), 'utf8') });

  const av = require('./asset-version.cjs');
  const cuentas = av.versionAssets(dist, V);
  const check = av.checkAssets(dist);
  if (check.rotas.length) {
    console.error('ERROR: ' + check.rotas.length + ' referencia(s) versionada(s) apuntan a un archivo que no está. ' +
      'Se aborta: en el navegador serían un 404 y la página se quedaría sin JavaScript.');
    check.rotas.slice(0, 8).forEach(r => console.error('  ' + r.rel + '  →  ' + r.url + '  (falta ' + r.destino + ')'));
    process.exit(1);
  }

  const swVersion = swv.stamp(path.join(dist, 'sw.js'), V);

  const kb = n => (n / 1024).toFixed(1) + ' KB';
  console.log('dist/ listo  (perfil: ' + perfil + (keep ? ', sin vaciar' : '') + ')');
  console.log('  translator.js  ' + kb(Buffer.byteLength(original)) + '  →  ' +
    kb(Buffer.byteLength(published)) + (noObfuscate ? '  (sin ofuscar)' : '  (ofuscado)'));
  console.log('  sw.js          VERSION = ' + swVersion + ' (del contenido publicado)');
  console.log('  estáticos      ' + (cuentas.html + cuentas.js + cuentas.sw) + ' referencias con ?v=' + V +
    '  (html ' + cuentas.html + ' · módulos ' + cuentas.js + ' · sw ' + cuentas.sw + ')');
  console.log('  minificado     ' + (minificado
    ? kb(minificado.antes) + ' → ' + kb(minificado.despues) +
      '  (' + minificado.js + ' js · ' + minificado.css + ' css)'
    : 'sin minificar (esbuild no está, o --no-minify)'));
  console.log('  grafo          ' + grafo.files.length + ' archivos alcanzados, ninguno falta');
  console.log('  nube           ' + cloud);
  console.log('  copiados       ' + FILES.concat(DIRS).join(', '));
  console.log('  excluidos      .workbuddy-ai/, tests/, bench/, medidor-desfase/, docs/, *.md, esquema1.json');
}

main();
