/* ============================================================
   Auditoría de los símbolos esquemáticos
   ------------------------------------------------------------
   Revisa la geometría de los 105 integrados del catálogo, no su
   aspecto: que ninguna pata caiga fuera de la caja, que dos patas no
   compartan punto (se taparían la una a la otra y el cable saldría
   del sitio equivocado), que cada pata cableable esté colocada una
   sola vez, y que la franja del nombre quepa.

   Contrato de `chip-symbols.js` (lo que aquí se comprueba):
     · `pos[p]`  — donde la pata toca la caja (x = 0 o x = w).
     · `conn[p]` — la punta del rabito, donde se cablea (fuera de la caja).
     · `side[p]` — 'left' | 'right', concordando con `pos[p].x`.
     · `dirs`    — objeto por número de pata: in | out | pwr | nc.
     · `foot`    — alimentación y libres: se escriben, no se cablean.

   Uso:  node tools/audit-symbols.mjs
   ============================================================ */

import { LAB_CHIPS } from '../js/digital/lab/catalog.js';
import { chipMeta, FAMILIES, famShape, ACTIVE_LOW } from '../js/digital/chip-symbols.js';

const STUB = 14;
const HEAD = 22;
const MIN_W = 150;
const MIN_H = 80;

const problemas = [];
const add = (id, txt) => problemas.push(id + ': ' + txt);

const ids = Object.keys(LAB_CHIPS);
const familias = new Map();
let sinMeta = 0;

for (const id of ids) {
  const meta = chipMeta(id);
  if (!meta) { add(id, 'sin símbolo (chipMeta devuelve null)'); sinMeta++; continue; }
  familias.set(meta.family, (familias.get(meta.family) || 0) + 1);

  /* --- 1. la caja --- */
  if (!Number.isFinite(meta.w) || !Number.isFinite(meta.h)) add(id, 'w/h no numéricos');
  if (meta.w < MIN_W) add(id, 'caja demasiado estrecha: ' + meta.w);
  if (meta.h < MIN_H) add(id, 'caja demasiado baja: ' + meta.h);
  if (meta.head !== HEAD) add(id, 'franja de nombre inesperada: ' + meta.head);

  /* --- 2. cada pata, una sola vez y en su sitio --- */
  const enGrupos = new Map();
  for (const g of meta.groups || []) {
    /* Una unidad declara su salida de una de dos formas: `out` (una
       sola) o `outs` (varias). Contar las dos a la vez marcaría como
       duplicada la salida de cada unidad, que es lo que hace el propio
       dibujo al colocar las patas. */
    const salidas = (g.outs && g.outs.length) ? g.outs : (g.out ? [g.out] : []);
    const lista = [...(g.ins || []), ...salidas];
    for (const p of lista) {
      if (enGrupos.has(p)) add(id, 'la pata ' + p + ' está en dos unidades del dibujo');
      enGrupos.set(p, g);
    }
  }

  let cableables = 0;
  const vistos = new Map();
  for (let p = 1; p <= meta.pins; p++) {
    const dir = meta.dirs[p];
    if (!dir) { add(id, 'pata ' + p + ' sin dirección'); continue; }
    const esPata = dir === 'in' || dir === 'out';
    if (!esPata) {
      /* Alimentación y libres no se cablean: si tuvieran punto, el
         usuario podría tender un cable a VCC en el plano, donde no
         existe esa red. */
      if (meta.conn[p]) add(id, 'la pata ' + p + ' (' + dir + ') tiene punto de conexión');
      if (meta.pos[p]) add(id, 'la pata ' + p + ' (' + dir + ') tiene posición de dibujo');
      if (enGrupos.has(p)) add(id, 'la pata ' + p + ' (' + dir + ') está en una unidad');
      continue;
    }
    cableables++;

    if (!enGrupos.has(p)) add(id, 'la pata ' + p + ' (' + dir + ') no está en ninguna unidad del dibujo');

    const c = meta.conn[p];
    const pos = meta.pos[p];
    if (!c) { add(id, 'la pata ' + p + ' (' + dir + ') no tiene punto de conexión'); continue; }
    if (!pos) { add(id, 'la pata ' + p + ' (' + dir + ') no tiene posición de dibujo'); continue; }

    /* La punta del rabito, fuera de la caja y a la altura de su fila. */
    const lado = meta.side[p];
    if (lado !== 'left' && lado !== 'right') add(id, 'la pata ' + p + ' no tiene lado');
    const xEsperada = lado === 'left' ? -STUB : meta.w + STUB;
    if (c.x !== xEsperada) add(id, 'la pata ' + p + ' se cablea en x=' + c.x + ' y su lado pide ' + xEsperada);
    if (pos.x !== (lado === 'left' ? 0 : meta.w)) add(id, 'la pata ' + p + ' toca la caja en x=' + pos.x);
    if (c.y !== pos.y) add(id, 'la pata ' + p + ' se cablea a una altura distinta de la que se dibuja');

    if (!(pos.y >= meta.head && pos.y <= meta.h)) {
      add(id, 'la pata ' + p + ' se sale por el alto (y=' + pos.y + ', h=' + meta.h + ')');
    }

    /* Dos patas en el mismo punto se tapan y el cable sale de la que
       no toca. */
    const clave = c.x + ',' + c.y;
    if (vistos.has(clave)) add(id, 'las patas ' + vistos.get(clave) + ' y ' + p + ' comparten el punto ' + clave);
    else vistos.set(clave, p);
  }

  if (cableables === 0) add(id, 'no tiene ninguna pata cableable');

  /* --- 3. patas de alimentación --- */
  for (const f of meta.foot || []) {
    if (f.p < 1 || f.p > meta.pins) add(id, f.name + ' apunta a una pata que no existe: ' + f.p);
    if (meta.conn[f.p]) add(id, f.name + ' (pata ' + f.p + ') está dibujada como cableable');
  }
  if (meta.vcc && !(meta.foot || []).some(f => f.name === 'VCC')) add(id, 'declara VCC=' + meta.vcc + ' y no lo dibuja');
  if (meta.gnd && !(meta.foot || []).some(f => f.name === 'GND')) add(id, 'declara GND=' + meta.gnd + ' y no lo dibuja');

  /* --- 4. el dibujo de dentro --- */
  if (!meta.art || !meta.art.length) add(id, 'no dibuja nada dentro de la caja');

  /* La cabecera lleva el nombre a la izquierda y la alimentación a la
     derecha. Si entre los dos no caben, el pie se sale por la izquierda
     y se monta encima del nombre: pasó con el 7493, el 74293 y la PLA,
     que listaban sus seis patas libres. Se estima con el mismo ancho de
     carácter que usa el dibujo (9 px ≈ 5,6 px por carácter). */
  const footTxt = (meta.foot || []).filter(f => f.kind !== 'nc')
    .map(f => `${f.name} ${f.p}`).join(' · ');
  const cabecera = meta.name.length * 5.6 + footTxt.length * 5.6 + 14;
  if (cabecera > meta.w) {
    add(id, 'la cabecera no cabe (' + Math.round(cabecera) + ' px en ' + meta.w + '): ' +
      JSON.stringify(meta.name + '  ' + footTxt));
  }

  for (const a of meta.art || []) {
    if (a.k === 'label') {
      if (!(a.x > 0 && a.x < meta.w)) add(id, 'etiqueta fuera de la caja (x=' + a.x + ')');
      if (!(a.y > meta.head && a.y < meta.h)) add(id, 'etiqueta fuera de la caja (y=' + a.y + ')');
      if (!a.s) add(id, 'etiqueta vacía');
    }
    if (a.k === 'circle') {
      if (!(a.x >= 0 && a.x <= meta.w && a.y >= 0 && a.y <= meta.h)) add(id, 'círculo fuera de la caja');
    }
    if (a.k === 'path' && !/^[Mm]/.test(a.d || '')) add(id, 'trazado que no empieza por M: ' + (a.d || '').slice(0, 20));
  }
}

/* --- 5. familias --- */
for (const id of ids) {
  const meta = chipMeta(id);
  if (meta && !FAMILIES.includes(meta.family)) add(id, 'familia desconocida: ' + meta.family);
}

/* --- 6. fidelidad del dibujo ---
   La geometría correcta no dice si el símbolo SE PARECE al de la serie.
   Estas cuatro cifras sí:

     · `familias con forma propia` — cuántas familias dibujan algo más
       que un bloque redondeado con una sigla dentro;
     · `piezas indistinguibles` — integrados de la misma familia cuyo
       dibujo del centro es idéntico: si no se distinguen, el símbolo no
       informa;
     · `patas de nivel bajo` — cuántas llevan la burbuja de negación;
     · `sin burbuja` — patas que por nombre (CLR, LOAD, MR, OE) deberían
       llevarla y no la llevan.

   Es un informe, no un veredicto: no falla la auditoría. */
const porFamilia = new Map();
for (const id of ids) {
  const m = chipMeta(id);
  if (!m) continue;
  if (!porFamilia.has(m.family)) porFamilia.set(m.family, []);
  porFamilia.get(m.family).push(m);
}

const conForma = [...porFamilia.keys()].filter(f => famShape(f) !== 'block').sort();
const genericas = [...porFamilia.keys()].filter(f => famShape(f) === 'block').sort();

/* Firma del dibujo del centro: los trazados, sin las posiciones de las
   patas (que ya cambian de por sí). Dos piezas con la misma firma se
   dibujan igual por dentro. */
const firma = m => m.art.filter(a => a.k === 'path').map(a => a.d).join('|');

const indistinguibles = [];
for (const [fam, lista] of porFamilia) {
  const grupos = new Map();
  for (const m of lista) {
    const f = firma(m);
    if (!grupos.has(f)) grupos.set(f, []);
    grupos.get(f).push(m.id);
  }
  for (const [, mismos] of grupos) {
    if (mismos.length > 1) indistinguibles.push(fam + ': ' + mismos.join(', '));
  }
}

let conBurbuja = 0;
let sinBurbuja = 0;
const faltanBurbuja = [];
for (const id of ids) {
  const m = chipMeta(id);
  if (!m) continue;
  const low = m.low || {};
  const n = Object.keys(low).length;
  conBurbuja += n;
  /* La polaridad sale del datasheet por integrado (`ACTIVE_LOW`), no del
     nombre: el CLR del 74192 se activa a 1 y el del 74174 a 0, y una
     regla por nombre marcaría el primero como error. Sólo se avisa de
     las piezas que NO tienen dato y caen en la regla de respaldo. */
  if (ACTIVE_LOW[id]) continue;
  for (let p = 1; p <= m.pins; p++) {
    const name = String((m.def.pinNames && m.def.pinNames[p]) || '');
    if (m.dirs[p] !== 'in') continue;
    if (/^(CLR|LOAD|MR|OE)/i.test(name) && !low[p]) {
      sinBurbuja++;
      faltanBurbuja.push(id + ' pata ' + p + ' (' + name + ')');
    }
  }
}

/* ---------- informe ---------- */
console.log('integrados: ' + ids.length + '   sin símbolo: ' + sinMeta);
console.log('familias: ' + [...familias.entries()].sort((a, b) => b[1] - a[1])
  .map(([k, v]) => k + ' ' + v).join(' · '));
const metas = ids.map(id => chipMeta(id)).filter(Boolean);
const anchos = metas.map(m => m.w);
const altos = metas.map(m => m.h);
console.log('caja: ' + Math.min(...anchos) + '–' + Math.max(...anchos) + ' px de ancho, ' +
  Math.min(...altos) + '–' + Math.max(...altos) + ' px de alto');

console.log('\nfidelidad del dibujo');
console.log('  familias con forma propia (' + conForma.length + '): ' + conForma.join(' · '));
console.log('  familias de bloque genérico (' + genericas.length + '): ' + genericas.join(' · '));
console.log('  patas con burbuja de nivel bajo: ' + conBurbuja);
if (sinBurbuja) {
  console.log('  patas que deberían llevarla y no la llevan: ' + sinBurbuja);
  for (const t of faltanBurbuja.slice(0, 10)) console.log('    · ' + t);
}
console.log('  piezas que se dibujan igual dentro de su familia: ' + indistinguibles.length);
for (const t of indistinguibles.slice(0, 12)) console.log('    · ' + t);

if (problemas.length) {
  console.log('\n' + problemas.length + ' PROBLEMAS');
  for (const p of problemas.slice(0, 80)) console.log('  · ' + p);
  process.exitCode = 1;
} else {
  console.log('\nGeometría correcta en los ' + ids.length + ' símbolos.');
}
