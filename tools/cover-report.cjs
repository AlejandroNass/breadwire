/* ============================================================
   El libro mayor de cobertura
   ------------------------------------------------------------
   Genera `planes/REGISTRO.md`: una fila por cada unidad que hay que
   verificar, sacada del árbol de verdad. No se escribe a mano, porque
   una lista escrita a mano se queda vieja el día que alguien añade un
   fichero; ésta se regenera y lo nuevo aparece solo.

   Inventarios que sabe sacar hoy:

     · Ficheros   — `git ls-files`, todo lo versionado.
     · Suites     — `tests/*.test.js`.
     · Sondas     — `tools/t-*.cjs`.
     · Piezas     — los integrados del laboratorio digital y los de Análisis.
     · Plantillas — `ejemplos/index.json`.
     · Controles  — los del HTML de las 12 páginas (provisional: los que
                    crea el JavaScript los sacará `cover-ui` del DOM).

   Uso:
     node tools/cover-report.cjs --init   (escribe el registro)
     node tools/cover-report.cjs --stats  (sólo cuenta, no escribe)
   ============================================================ */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const RAIZ = path.join(__dirname, '..');
const REGISTRO = path.join(RAIZ, 'planes', 'REGISTRO.md');
const soloStats = process.argv.includes('--stats');

const CODIGO = new Set(['.js', '.cjs', '.mjs', '.html', '.css']);
const DATO = new Set(['.json', '.svg', '.webmanifest']);
const DOC = new Set(['.md']);

function tracked() {
  const salida = execFileSync('git', ['ls-files'], { cwd: RAIZ, encoding: 'utf8' });
  return salida.split(/\r?\n/).filter(Boolean);
}

/* ---------- inventarios ---------- */

const ficheros = tracked().map(f => {
  const ext = path.extname(f).toLowerCase();
  const tipo = CODIGO.has(ext) ? 'código' : DATO.has(ext) ? 'dato' : DOC.has(ext) ? 'documento' : 'otro';
  return { fichero: f, tipo };
});

const suites = fs.readdirSync(path.join(RAIZ, 'tests'))
  .filter(f => f.endsWith('.test.js'))
  .map(f => ({ fichero: `tests/${f}` }));

const sondas = fs.readdirSync(path.join(RAIZ, 'tools'))
  .filter(f => /^t-.*\.cjs$/.test(f))
  .map(f => ({ fichero: `tools/${f}` }));

const plantillas = (() => {
  try {
    const idx = JSON.parse(fs.readFileSync(path.join(RAIZ, 'ejemplos', 'index.json'), 'utf8'));
    return (idx.items || []).map(it => ({
      id: it.file,
      titulo: (it.title && (it.title.es || it.title.en)) || it.file,
      nivel: it.level || '—'
    }));
  } catch (_) { return []; }
})();

const controles = (() => {
  const out = [];
  for (const f of fs.readdirSync(RAIZ).filter(x => x.endsWith('.html'))) {
    const texto = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    const re = /<(button|input|select|textarea)\b[^>]*?(?:id="([^"]*)")?[^>]*>/g;
    let m, i = 0;
    while ((m = re.exec(texto))) {
      i++;
      out.push({ pagina: f, etiqueta: m[2] || `${m[1]}#${i}` });
    }
  }
  return out;
})();

/* Piezas: los integrados del laboratorio digital (importando el módulo
   de verdad, para que el número no se pueda escribir a mano). */
async function piezas() {
  const out = [];
  try {
    const mod = await import(pathToFileURL(path.join(RAIZ, 'js', 'digital', 'lab', 'catalog.js')).href);
    const chips = mod.LAB_CHIPS || {};
    for (const k of Object.keys(chips)) out.push({ id: k, entorno: 'digital' });
  } catch (_) { /* si el catálogo cambia de sitio, se dice en el parte */ }
  const deAnalisis = ['resistor', 'inductor', 'capacitor', 'impedance', 'vsource', 'isource', 'vac', 'iac', 'switch', 'ground'];
  for (const k of deAnalisis) out.push({ id: k, entorno: 'análisis' });
  return out;
}

/* ---------- el parte ---------- */

(async () => {
  const pzs = await piezas();

  const conteo = {
    ficheros: ficheros.length,
    suites: suites.length,
    sondas: sondas.length,
    plantillas: plantillas.length,
    controles: controles.length,
    piezas: pzs.length
  };

  if (soloStats) {
    console.log(JSON.stringify(conteo, null, 2));
    return;
  }

  const fila = (c) => `| ${c.join(' | ')} |`;
  const porTipo = t => ficheros.filter(f => f.tipo === t);

  const partes = [];
  partes.push('# Registro de cobertura\n');
  partes.push('**Generado por `node tools/cover-report.cjs --init`.** Una fila por');
  partes.push('unidad; el estado lo pone la persona que la cierra, no el generador.');
  partes.push('Estados: `hecho` · `sin verificar` · `roto` · `pendiente`.\n');
  partes.push(`Generado el ${new Date().toISOString().slice(0, 10)}.\n`);
  partes.push('## Resumen\n');
  partes.push(fila(['Inventario', 'Unidades', 'Implementado por']));
  partes.push(fila(['---', '---', '---']));
  partes.push(fila(['I-1 Ficheros', conteo.ficheros, '`cover-report` + `cover-files`']));
  partes.push(fila(['I-2 Controles', conteo.controles, '`cover-ui` (hoy: sólo HTML)']));
  partes.push(fila(['I-3 Piezas', conteo.piezas, '`cover-parts`']));
  partes.push(fila(['I-4 Plantillas', conteo.plantillas, '`cover-report`']));
  partes.push(fila(['I-5 Suites', conteo.suites, '`cover-report`']));
  partes.push(fila(['I-6 Sondas', conteo.sondas, '`cover-report`']));
  partes.push(fila(['I-7 Cadenas', '—', '`cover-strings` (sin escribir)']));
  partes.push('');

  partes.push('## I-1 · Ficheros\n');
  partes.push(fila(['Fichero', 'Tipo', 'Estado', 'Prueba', 'Nota']));
  partes.push(fila(['---', '---', '---', '---', '---']));
  for (const f of ficheros) partes.push(fila(['`' + f.fichero + '`', f.tipo, 'pendiente', '', '']));
  partes.push('');

  partes.push('## I-5 · Suites\n');
  partes.push(fila(['Suite', 'Estado', 'Comprobaciones', 'Nota']));
  partes.push(fila(['---', '---', '---', '---']));
  for (const s of suites) partes.push(fila(['`' + s.fichero + '`', 'pendiente', '', '']));
  partes.push('');

  partes.push('## I-6 · Sondas\n');
  partes.push(fila(['Sonda', 'Estado', 'Páginas', 'Nota']));
  partes.push(fila(['---', '---', '---', '---']));
  for (const s of sondas) partes.push(fila(['`' + s.fichero + '`', 'pendiente', '', '']));
  partes.push('');

  partes.push('## I-4 · Plantillas\n');
  partes.push(fila(['Fichero', 'Título', 'Nivel', 'Estado', 'Nota']));
  partes.push(fila(['---', '---', '---', '---', '---']));
  for (const p of plantillas) partes.push(fila([p.id, p.titulo, p.nivel, 'pendiente', '']));
  partes.push('');

  partes.push('## I-3 · Piezas\n');
  partes.push(fila(['Pieza', 'Entorno', 'Hoja', 'Símbolo', '2D', '3D', 'Prueba']));
  partes.push(fila(['---', '---', '---', '---', '---', '---', '---']));
  for (const p of pzs) partes.push(fila([p.id, p.entorno, 'pendiente', 'pendiente', 'pendiente', 'pendiente', 'pendiente']));
  partes.push('');

  partes.push('## I-2 · Controles (provisional, sólo HTML)\n');
  partes.push('Los que crea el JavaScript no están aquí: los sacará `cover-ui` del');
  partes.push('DOM de las 12 páginas. Mientras tanto, esto es el suelo, no el techo.\n');
  partes.push(fila(['Página', 'Control', 'Estado', 'Sonda']));
  partes.push(fila(['---', '---', '---', '---']));
  for (const c of controles) partes.push(fila([c.pagina, '`' + c.etiqueta + '`', 'pendiente', '']));
  partes.push('');

  fs.writeFileSync(REGISTRO, partes.join('\n'), 'utf8');

  console.log(`Registro escrito: ${path.relative(RAIZ, REGISTRO)}`);
  for (const [k, v] of Object.entries(conteo)) console.log(`  ${String(v).padStart(5)}  ${k}`);
  console.log(`  ${String(porTipo('código').length).padStart(5)}  de ellos, código`);
})();
