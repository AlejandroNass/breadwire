#!/usr/bin/env node
'use strict';
/* ============================================================
   Servidor estático de desarrollo, SIN dependencias.
   ------------------------------------------------------------
   Sirve la RAÍZ DEL REPOSITORIO (donde viven index.html, home.html,
   css/, js/ y docs/), que es justo lo que necesita esta aplicación:
   son módulos ES nativos y con `file://` el navegador los bloquea.

   Uso:
     node tools/serve.js            → http://localhost:3000
     node tools/serve.js 8080       → otro puerto
     PORT=8080 node tools/serve.js  → el puerto por variable

   No es un servidor de producción: es el atajo para abrir el editor,
   las vistas y el visor de diagramas en local sin instalar nada.
   ============================================================ */
const http = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const port = Number(process.argv[2] || process.env.PORT || 3000);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf'
};

function reply(res, code, type, body) {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache' });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch (_) {
    reply(res, 400, 'text/plain; charset=utf-8', '400 URL no válida');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';

  const file = path.normalize(path.join(root, pathname));
  if (!file.startsWith(root + path.sep) && file !== root) {
    reply(res, 403, 'text/plain; charset=utf-8', '403 fuera de la raíz del proyecto');
    return;
  }

  try {
    const data = await readFile(file);
    reply(res, 200, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', data);
  } catch (_) {
    reply(res, 404, 'text/plain; charset=utf-8',
      '404 ' + pathname + '\n\nno está en el repositorio.\n' +
      'Este servidor sirve la raíz del proyecto: ' + root + '\n' +
      'Páginas: /home.html · /index.html · /protoboard.html · /protoboard3d.html\n' +
      'Diagramas: /docs/diagrama-flujo.html');
  }
});

server.on('error', err => {
  if (err && err.code === 'EADDRINUSE') {
    console.error('El puerto ' + port + ' está ocupado. Prueba: node tools/serve.js ' + (port + 1));
  } else {
    console.error(err);
  }
  process.exit(1);
});

server.listen(port, () => {
  const base = 'http://localhost:' + port;
  console.log('breadwire sirviéndose desde ' + root);
  console.log('  portada     ' + base + '/home.html');
  console.log('  editor      ' + base + '/index.html');
  console.log('  montaje 2D  ' + base + '/protoboard.html');
  console.log('  montaje 3D  ' + base + '/protoboard3d.html');
  console.log('  diagramas   ' + base + '/docs/diagrama-flujo.html');
  console.log('(Ctrl+C para parar)');
});
