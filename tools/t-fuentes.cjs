#!/usr/bin/env node
/* ============================================================
   t-fuentes · cada pieza tiene su hoja, y la hoja es del fabricante
   ------------------------------------------------------------
   Una pieza dibujada «como dice su hoja» sin decir **qué hoja** es una
   promesa que nadie puede comprobar. Este auditor exige dos cosas:

   1. **Que la pieza apunte a una hoja.** `js/parts/catalog.json` tiene que
      traer `datasheet` con una URL, o —si el fabricante no publica ninguna—
      una nota que lo diga. Lo que no vale es el silencio.
   2. **Que la hoja esté en `docs/FUENTES.md`**, con su fila: fabricante,
      documento, revisión, fecha y estado. La lista y el catálogo tienen que
      decir lo mismo; si una pieza entra y no se documenta, esto lo canta.

   Y con `--red` comprueba además que **la URL abre** y que el dominio no es
   un distribuidor: se aceptan los del fabricante y se marcan los que
   bloquean a un robot (403), que abren igual en un navegador.

   Uso:
     node tools/t-fuentes.cjs              catálogo contra la lista
     node tools/t-fuentes.cjs --red        y además pide cada URL
     node tools/t-fuentes.cjs --json
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CATALOGO = path.join(RAIZ, 'js', 'parts', 'catalog.json');
const FUENTES = path.join(RAIZ, 'docs', 'FUENTES.md');

/* Dominios de fabricante. Un distribuidor (Mouser, Digi-Key, RS…) tiene la
   hoja, pero no es «la hoja del fabricante»: se marca, no se suspende. */
const FABRICANTES = [
  'ti.com', 'vishay.com', 'onsemi.com', 'kingbrightusa.com', 'bourns.com',
  'docs.arduino.cc', 'arduino.cc', 'espressif.com', 'raspberrypi.com',
  'st.com', 'microchip.com', 'nxp.com', 'infineon.com', 'analog.com',
  'aosong.com', 'diodes.com', 'toshiba.semicon-storage.com'
];
const DISTRIBUIDORES = ['mouser.com', 'digikey.com', 'rs-online.com', 'farnell.com', 'newark.com', 'aliexpress.com'];

const argv = process.argv.slice(2);
const conRed = argv.includes('--red');
const json = argv.includes('--json');

const problemas = [];
const notas = [];
const bien = [];

/* ---------- la lista ---------- */

/* `docs/FUENTES.md` es una tabla: | pieza | fabricante | documento | revisión | fecha | estado | URL |
   El orden de las columnas no importa: se leen por la cabecera. */
function leerFuentes() {
  if (!fs.existsSync(FUENTES)) return null;
  const lineas = fs.readFileSync(FUENTES, 'utf8').split(/\r?\n/);
  const filas = [];
  let cabecera = null;
  for (const l of lineas) {
    if (!/^\|/.test(l)) { cabecera = null; continue; }
    /* Las celdas vienen en Markdown: `pieza` en código, negritas… se limpian
       para poder compararlas con los identificadores del catálogo. */
    const celdas = l.split('|').slice(1, -1).map(c => c.trim().replace(/^`|`$/g, '').replace(/\*\*/g, ''));
    if (/^-{2,}/.test(celdas[0].replace(/\s/g, ''))) continue;
    if (!cabecera) { cabecera = celdas.map(c => c.toLowerCase()); continue; }
    const fila = {};
    cabecera.forEach((k, i) => { fila[k] = celdas[i] || ''; });
    if (fila.pieza) filas.push(fila);
  }
  return filas;
}

/* ---------- la red ---------- */

async function abre(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 25000);
  try {
    const r = await fetch(url, {
      method: 'GET', redirect: 'follow', signal: ctrl.signal,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; breadwire-verificacion)' }
    });
    return { status: r.status, tipo: (r.headers.get('content-type') || '').split(';')[0] };
  } catch (e) {
    return { status: 0, error: String(e && e.message || e).slice(0, 60) };
  } finally { clearTimeout(t); }
}

/* ---------- el banco ---------- */

(async () => {
  const catalogo = JSON.parse(fs.readFileSync(CATALOGO, 'utf8'));
  const piezas = catalogo.items || [];
  const filas = leerFuentes();

  if (!filas) {
    problemas.push({ pieza: '—', prueba: 'la lista', detalle: 'no existe `docs/FUENTES.md`' });
  }
  /* La primera fila de cada pieza es la buena: el documento tiene más tablas
     (la de «las cuatro sin hoja», por ejemplo) y sin esto la segunda pisaba a
     la primera y las piezas se quedaban sin fabricante ni fecha. */
  const porPieza = new Map();
  for (const f of filas || []) if (!porPieza.has(f.pieza)) porPieza.set(f.pieza, f);

  for (const p of piezas) {
    const fila = porPieza.get(p.id);
    const hoja = (p.datasheet || '').trim();
    /* Basta con que la pieza **declare** que no hay hoja; el texto del motivo
       es libre. */
    const sinHoja = !!(p.sinHoja || p.notas_hoja);

    if (!hoja && !sinHoja) {
      problemas.push({ pieza: p.id, prueba: 'apunta a una hoja', detalle: 'sin `datasheet` y sin declarar que no hay' });
    }
    if (!fila) {
      problemas.push({ pieza: p.id, prueba: 'está en la lista', detalle: 'no tiene fila en `docs/FUENTES.md`' });
      continue;
    }
    if (!fila.fabricante) problemas.push({ pieza: p.id, prueba: 'fabricante', detalle: 'la fila no dice de quién es la hoja' });
    if (!fila.fecha) problemas.push({ pieza: p.id, prueba: 'fecha', detalle: 'la fila no dice cuándo se comprobó' });
    if (hoja && fila.url && fila.url.replace(/[`\s]/g, '') !== hoja) {
      problemas.push({ pieza: p.id, prueba: 'la lista y el catálogo', detalle: `la lista dice «${fila.url}» y el catálogo «${hoja}»` });
    }
    if (!hoja && !/^sin hoja/i.test(fila.estado || '')) {
      problemas.push({ pieza: p.id, prueba: 'sin hoja declarada', detalle: 'la pieza no tiene hoja y la lista no lo dice' });
    }
    if (hoja && /^sin hoja/i.test(fila.estado || '')) {
      problemas.push({ pieza: p.id, prueba: 'la lista y el catálogo', detalle: 'la lista dice «sin hoja» y el catálogo tiene una URL' });
    }
    if (hoja && !/^https?:\/\//.test(hoja)) {
      problemas.push({ pieza: p.id, prueba: 'URL', detalle: `«${hoja}» no es una URL` });
    }

    /* Dominio: fabricante, distribuidor o desconocido. */
    if (hoja) {
      let host = '';
      try { host = new URL(hoja).hostname.replace(/^www\./, ''); } catch (_) { host = ''; }
      const esFab = FABRICANTES.some(d => host === d || host.endsWith('.' + d));
      const esDis = DISTRIBUIDORES.some(d => host === d || host.endsWith('.' + d));
      if (esDis) notas.push({ pieza: p.id, prueba: 'dominio', detalle: `${host} es un distribuidor, no el fabricante` });
      else if (!esFab) notas.push({ pieza: p.id, prueba: 'dominio', detalle: `${host} no está en la lista de fabricantes conocidos` });
      else bien.push({ pieza: p.id, prueba: 'dominio', detalle: host });
    }
  }

  /* Piezas de la lista que ya no están en el catálogo. */
  for (const f of filas || []) {
    if (!piezas.some(p => p.id === f.pieza)) {
      notas.push({ pieza: f.pieza, prueba: 'huérfana', detalle: 'está en la lista y no en el catálogo' });
    }
  }

  /* ---------- la red, sólo si se pide ---------- */
  if (conRed) {
    for (const p of piezas) {
      if (!p.datasheet) continue;
      const r = await abre(p.datasheet);
      if (r.status === 200) bien.push({ pieza: p.id, prueba: 'abre', detalle: '200' });
      else if (r.status === 403) notas.push({ pieza: p.id, prueba: 'abre', detalle: '403: bloquea al robot, abre en el navegador' });
      else problemas.push({ pieza: p.id, prueba: 'abre', detalle: `HTTP ${r.status || r.error}` });
    }
  }

  const sinHoja = piezas.filter(p => !p.datasheet).length;

  if (json) {
    console.log(JSON.stringify({ piezas: piezas.length, sinHoja, problemas, notas }, null, 2));
  } else {
    console.log(`\nFuentes: ${piezas.length} pieza(s) · ${piezas.length - sinHoja} con hoja · ${sinHoja} sin hoja declarada · ${problemas.length} problema(s) · ${notas.length} nota(s)`);
    for (const p of problemas) console.log(`  FALLA  ${p.pieza.padEnd(18)} ${p.prueba.padEnd(24)} ${p.detalle}`);
    for (const n of notas) console.log(`  nota   ${n.pieza.padEnd(18)} ${n.prueba.padEnd(24)} ${n.detalle}`);
  }
  process.exitCode = problemas.length ? 1 : 0;
})().catch(e => {
  console.error('t-fuentes:', e && e.message);
  process.exitCode = 1;
});
