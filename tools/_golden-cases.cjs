'use strict';

/* ============================================================
   La matriz de los 60 casos de E-06, en un solo sitio.
   ------------------------------------------------------------
   La usan el congelador (`tools/make-translator-golden.cjs`) y la prueba
   (`tests/translator-golden.test.js`). Si estuviera copiada en los dos,
   el día que uno cambiara la prueba estaría comprobando otra cosa y nadie
   se enteraría: es la trampa de las dos tablas que se contradicen.

   Los cuatro circuitos son los reales de los ejemplos del editor
   (`tests/fixtures/translator-circuits.json`). Las cinco disposiciones son
   las mismas que usa `translator-v10.test.js`.
   ============================================================ */

const crypto = require('node:crypto');

const DISPOSICIONES = [[1, 1], [1, 2], [2, 1], [2, 2], [3, 3]];

/* El default del mando (0,1), un punto medio y el tope. */
const DENSIDADES = [0.1, 0.6, 0.95];

/* El medidor de desfase no cabe en una placa —el propio v10 lo dice—, así que
   sólo se congela en las disposiciones de dos o más, con dos densidades más
   para que cada circuito aporte los mismos 15 casos. */
const MEDIDOR = {
  disposiciones: [[1, 2], [2, 1], [2, 2]],
  densidades: [0.1, 0.4, 0.6, 0.8, 0.95]
};

const CIRCUITOS = ['led', 'divider', 'esquema1', 'phaseMeter'];

/* 15 por circuito = 60. */
function matriz() {
  const lista = [];
  for (const nombre of CIRCUITOS) {
    const medidor = nombre === 'phaseMeter';
    const disp = medidor ? MEDIDOR.disposiciones : DISPOSICIONES;
    const dens = medidor ? MEDIDOR.densidades : DENSIDADES;
    for (const [R, C] of disp) for (const d of dens) lista.push({ nombre, R, C, d });
  }
  return lista;
}

const clave = c => `${c.nombre} ${c.R}x${c.C} ${c.d}`;

/* Las opciones de la aplicación (`js/protoboard/rendering.js`), no las de la
   prueba: congelar una ruta que el usuario no recorre no protege nada. */
const opciones = d => ({ balanceDensity: d, optimize: true, optimizeIterations: 1200 });

/* ---------- lo que se congela ----------
   Estas tres funciones viven aquí, y no en cada fichero, porque la huella sólo
   sirve si el congelador y la prueba canonicalizan **igual**. Copiadas en los
   dos sitios, el día que una cambiara la prueba daría rojo sin que el
   traductor hubiera cambiado nada. */

/* Un Map no sobrevive a JSON: se convierte a objeto con las claves ordenadas,
   para que la huella no dependa del orden de inserción. */
function plano(v) {
  if (v instanceof Map) {
    const o = {};
    [...v.keys()].sort().forEach(k => { o[k] = plano(v.get(k)); });
    return o;
  }
  if (Array.isArray(v)) return v.map(plano);
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).sort().forEach(k => { o[k] = plano(v[k]); });
    return o;
  }
  if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
  return v;
}

/* Todo lo que el 2D y el 3D leen para pintar. */
function foto(tr) {
  return plano({
    placements: tr.placements,
    jumpers: tr.jumpers,
    problems: tr.problems,
    totalLength: tr.totalLength,
    balance: tr.balance,
    netRoles: tr.netRoles,
    netRails: tr.netRails,
    verify: tr.verify
  });
}

const huella = obj => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex').slice(0, 16);

module.exports = { matriz, clave, opciones, foto, huella, CIRCUITOS, DISPOSICIONES, DENSIDADES, MEDIDOR };
