'use strict';

// Run: node tests/symbols.test.js
//
// Los símbolos de los 119 integrados del catálogo.
//
// Hasta hoy once familias compartían el mismo bloque redondeado y sólo se
// distinguían por la sigla de dentro: un registro, un biestable y un
// latch dibujados igual. Ahora cada familia tiene su silueta. Esta suite
// es la que impide que eso vuelva atrás sin que nadie se entere:
//
//   · ninguna familia se queda con el bloque genérico;
//   · dos familias distintas no dibujan lo mismo (si coinciden, la
//     silueta no informa de nada);
//   · ningún trazo se sale de la caja del integrado, que es el error
//     clásico al añadir una forma nueva;
//   · las burbujas de nivel bajo sólo van en patas de ENTRADA, porque una
//     burbuja de más es un dato falso en un catálogo que se coteja con el
//     datasheet;
//   · los 119 tienen símbolo y familia.

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mod = name => pathToFileURL(path.resolve(__dirname, '..', 'js', 'digital', name)).href;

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

/* Puntos de un trazado SVG. `chip-symbols.js` sólo emite comandos
   ABSOLUTOS (M, H, V, L, Q, A, Z), así que se pueden leer en orden y
   llevar la cuenta del punto actual. Partir los números por pares no vale:
   `H` y `V` llevan uno solo, y a partir de ahí todo se descuadra. */
function puntos(d) {
  const toks = String(d).match(/[MLHVAQZmlhvaqz]|-?\d+(?:\.\d+)?/g) || [];
  const out = [];
  let i = 0, cx = 0, cy = 0, cmd = null;
  const n = () => Number(toks[i++]);
  while (i < toks.length) {
    const t = toks[i];
    if (/^[A-Za-z]$/.test(t)) { cmd = t; i++; continue; }
    if (cmd === 'M' || cmd === 'L') { cx = n(); cy = n(); out.push([cx, cy]); }
    else if (cmd === 'H') { cx = n(); out.push([cx, cy]); }
    else if (cmd === 'V') { cy = n(); out.push([cx, cy]); }
    else if (cmd === 'Q') { n(); n(); cx = n(); cy = n(); out.push([cx, cy]); }
    else if (cmd === 'A') {
      /* rx ry rot grande arco x y. De un arco sólo se apunta el punto
         final: acotarlo por el radio alrededor del extremo se inventa
         puntos que el arco no toca (una media elipse salía 30 px fuera de
         su caja). El símbolo de la paridad ya no usa arcos. */
      n(); n(); n(); n(); n(); cx = n(); cy = n();
      out.push([cx, cy]);
    } else if (cmd === 'Z') { i++; }
    else { i++; }
  }
  return out;
}

/* Firma de una silueta: los trazados y los círculos, redondeados. Dos
   familias con la misma firma dibujan lo mismo. */
const firma = art => art.map(a => a.k === 'circle'
  ? 'c' + [a.x, a.y, a.r].map(v => Math.round(v * 100) / 100).join(',')
  : 'p' + String(a.d).replace(/\s+/g, ' ').trim()).join('|');

async function run() {
  const CS = await import(mod('chip-symbols.js'));
  const { LAB_CHIPS } = await import(mod('lab/catalog.js'));
  const { famArt, famShape, chipMeta, FAMILIES, ACTIVE_LOW } = CS;

  const ids = Object.keys(LAB_CHIPS);
  const familias = [...new Set(ids.map(id => (chipMeta(id) || {}).family).filter(Boolean))];

  /* ---------- 1. todas las piezas tienen símbolo ---------- */
  test('los 119 integrados del catálogo tienen símbolo y familia', () => {
    assert.equal(ids.length, 119);
    const sinSimbolo = ids.filter(id => !chipMeta(id));
    assert.deepEqual(sinSimbolo, [], 'sin símbolo: ' + sinSimbolo.join(', '));
    const sinFamilia = ids.filter(id => !(chipMeta(id) || {}).family);
    assert.deepEqual(sinFamilia, [], 'sin familia: ' + sinFamilia.join(', '));
  });

  /* ---------- 2. ninguna familia se queda en el bloque genérico ---------- */
  test('ninguna familia se queda con el bloque redondeado genérico', () => {
    const genericas = familias.filter(f => famShape(f) === 'block');
    assert.deepEqual(genericas, [],
      'estas familias vuelven al bloque genérico: ' + genericas.join(', '));
    assert.ok(familias.length >= 18, 'familias encontradas: ' + familias.length);
  });

  /* ---------- 3. dos familias no dibujan lo mismo ---------- */
  test('dos familias distintas no dibujan la misma silueta', () => {
    const porFirma = new Map();
    /* Las compuertas y los búferes dibujan una forma por unidad, no una
       silueta central: no entran en la comparación. */
    for (const f of familias.filter(x => x !== 'gate' && x !== 'buffer')) {
      const s = firma(famArt(f, 10, 10, 60, 40));
      if (!porFirma.has(s)) porFirma.set(s, []);
      porFirma.get(s).push(f);
    }
    const choques = [...porFirma.values()].filter(g => g.length > 1);
    assert.deepEqual(choques, [],
      'estas familias se dibujan igual: ' + choques.map(g => g.join('=')).join(' · '));
  });

  /* ---------- 4. ningún trazo se sale de la caja ---------- */
  test('la silueta de cada familia cabe dentro de su caja', () => {
    const cajas = [[10, 10, 60, 40], [0, 0, 42, 24], [100, 50, 90, 160], [7, 3, 120, 60]];
    const fuera = [];
    for (const f of familias) {
      for (const [x, y, w, h] of cajas) {
        const art = famArt(f, x, y, w, h);
        assert.ok(art.length > 0, f + ': no dibuja nada');
        for (const a of art) {
          const pts = a.k === 'circle'
            ? [[a.x - a.r, a.y - a.r], [a.x + a.r, a.y + a.r]]
            : a.k === 'path' ? puntos(a.d) : [];
          for (const [px, py] of pts) {
            assert.ok(Number.isFinite(px) && Number.isFinite(py), f + ': punto no numérico');
            if (px < x - 0.01 || px > x + w + 0.01 || py < y - 0.01 || py > y + h + 0.01) {
              fuera.push(f + ' (' + Math.round(px) + ',' + Math.round(py) + ') en caja ' +
                [x, y, w, h].join('x'));
            }
          }
        }
      }
    }
    assert.deepEqual(fuera.slice(0, 8), [], 'traza fuera de la caja: ' + fuera.slice(0, 6).join(' · '));
  });

  /* ---------- 5. la silueta ocupa algo ---------- */
  test('ninguna silueta sale degenerada (ancho y alto mayores que cero)', () => {
    for (const f of familias) {
      const art = famArt(f, 10, 10, 60, 40);
      const pts = [];
      for (const a of art) {
        if (a.k === 'circle') { pts.push([a.x - a.r, a.y - a.r], [a.x + a.r, a.y + a.r]); continue; }
        if (a.k === 'path') pts.push(...puntos(a.d));
      }
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const w = Math.max(...xs) - Math.min(...xs);
      const h = Math.max(...ys) - Math.min(...ys);
      assert.ok(w > 4 && h > 4, f + ': silueta de ' + Math.round(w) + 'x' + Math.round(h));
    }
  });

  /* ---------- 6. burbujas de nivel bajo ---------- */
  test('la tabla de nivel bajo no nombra patas que no existen', () => {
    const malas = [];
    for (const [id, nombres] of Object.entries(ACTIVE_LOW)) {
      const m = chipMeta(id);
      if (!m) { malas.push(id + ': integrado inexistente'); continue; }
      const suyos = new Set(Object.values(m.def.pinNames || {}).map(String));
      for (const n of nombres) {
        if (!suyos.has(n)) malas.push(id + ': no tiene la pata «' + n + '»');
      }
    }
    assert.deepEqual(malas, [], 'nombres que no existen en su integrado: ' + malas.slice(0, 8).join(', '));
  });

  test('la burbuja sale donde el datasheet dice, también en las salidas', () => {
    /* El caso que una regla por nombre dibujaría mal: el CLR del 74174 se
       activa a 0 y el del 74192 a 1. */
    const pata = (id, nombre) => {
      const m = chipMeta(id);
      const p = Object.keys(m.def.pinNames || {}).find(k => String(m.def.pinNames[k]) === nombre);
      return p ? Number(p) : null;
    };
    const baja = (id, nombre) => {
      const m = chipMeta(id);
      const p = pata(id, nombre);
      return !!(m.low && p != null && m.low[p]);
    };

    assert.equal(baja('74174', 'CLR'), true, 'el CLR del 74174 se activa a 0');
    assert.equal(baja('74192', 'CLR'), false, 'el CLR del 74192 se activa a 1');
    assert.equal(baja('74193', 'CLR'), false, 'el CLR del 74193 se activa a 1');
    assert.equal(baja('74192', 'LOAD'), true, 'el LOAD del 74192 sí va a 0');
    /* Salidas activas a 0. */
    assert.equal(baja('74138', 'Y0'), true, 'las salidas del 74138 van a 0');
    assert.equal(baja('7447', 'a'), true, 'los segmentos del 7447 van a 0');
    assert.equal(baja('74151', 'W'), true, 'la W del 74151 es la salida negada');
    /* Y las que no lo son. */
    assert.equal(baja('74160', 'ENP'), false, 'ENP es activo a 1');
    assert.equal(baja('74161', 'ENT'), false, 'ENT es activo a 1');
    assert.equal(baja('74138', 'G1'), false, 'G1 es activo a 1');
  });

  test('hay burbujas de sobra y ninguna fuera de su sitio', () => {
    let total = 0, entradas = 0, salidas = 0;
    const raras = [];
    for (const id of ids) {
      const m = chipMeta(id);
      if (!m) continue;
      for (const k of Object.keys(m.low || {})) {
        const p = Number(k);
        const d = m.dirs[p];
        total++;
        if (d === 'in') entradas++;
        else if (d === 'out') salidas++;
        else raras.push(id + ' pata ' + p + ' (' + d + ')');
      }
    }
    assert.deepEqual(raras, [], 'burbuja en una pata que no es de señal: ' + raras.join(', '));
    assert.ok(total > 100, 'se esperaban más de 100 burbujas, hay ' + total);
    assert.ok(salidas > 50, 'las salidas activas a 0 también la llevan, hay ' + salidas);
  });

  /* ---------- 7. el nombre de la familia es el que se dibuja ---------- */
  test('toda familia del catálogo está declarada en FAMILIES', () => {
    const declaradas = new Set(FAMILIES || []);
    const sobran = [...new Set(familias)].filter(f => !declaradas.has(f));
    assert.deepEqual(sobran, [], 'familias usadas y no declaradas: ' + sobran.join(', '));
  });

  console.log('\n' + passed + ' ok, ' + failed + ' fallos');
  if (failed) process.exitCode = 1;
}

run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
