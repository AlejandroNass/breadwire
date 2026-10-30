'use strict';

/* ============================================================
   Versión del service worker sacada del contenido publicado
   ------------------------------------------------------------
   `sw.js` sirve los estáticos «caché primero» y la caché sólo se
   invalida cuando cambia `VERSION`. Si la versión se sube a mano,
   publicar una corrección deja a quien ya tiene la app instalada con
   el JavaScript viejo hasta que alguien se acuerde de editar el
   worker (revisión del 26 oct, plan 06 · N-15).

   `build-deploy.js` la deriva aquí: un hash corto de TODOS los
   ficheros publicados (nombre + contenido, en orden estable). Cualquier
   cambio en `dist/` cambia la versión y los clientes se actualizan
   solos en la siguiente visita.

   `sw.js` mismo queda fuera del hash: si entrara, la versión dependería
   de la versión y no habría punto fijo.
   ============================================================ */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/* `salt`: lo que, sin estar en dist/, cambia lo que se publica. El build
   pasa el texto de asset-version.cjs: si cambia cómo se ponen los `?v=`,
   cambia la versión, y nadie se queda con un módulo viejo guardado bajo una
   URL que ahora sirve otro contenido (pasó el 30 oct: dos despliegues con
   la misma bw-… y distinto home-hero.js). */
function deriveVersion(distDir, { skip = ['sw.js'], salt = '' } = {}) {
  const hash = crypto.createHash('sha256');
  if (salt) hash.update(salt + '\0');
  for (const file of walk(distDir)) {
    const rel = path.relative(distDir, file).split(path.sep).join('/');
    if (skip.includes(rel)) continue;
    hash.update(rel);
    hash.update('\0');
    hash.update(fs.readFileSync(file));
    hash.update('\0');
  }
  return 'bw-' + hash.digest('hex').slice(0, 12);
}

const VERSION_RE = /const VERSION = 'bw-[^']*';/;

/* Sustituye la línea `const VERSION = 'bw-…';` del worker. Si no la
   encuentra, falla: mejor que el build se queje a publicar un worker
   cuya caché ya no se invalida nunca. */
function stamp(swPath, version) {
  const src = fs.readFileSync(swPath, 'utf8');
  if (!VERSION_RE.test(src)) {
    throw new Error(path.basename(swPath) + " no tiene la línea const VERSION = 'bw-…';");
  }
  fs.writeFileSync(swPath, src.replace(VERSION_RE, `const VERSION = '${version}';`), 'utf8');
  return version;
}

module.exports = { deriveVersion, stamp, VERSION_RE };
