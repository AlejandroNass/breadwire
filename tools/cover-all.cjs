/* ============================================================
   La puerta de cobertura
   ------------------------------------------------------------
   Un solo comando que dice si el proyecto está tan verificado como el
   plan exige. Corre los inventarios que ya existen y dice, sin adornos,
   cuáles faltan por escribir: un inventario que no existe no puede
   estar al 100 %, y eso hay que verlo, no suponerlo.

   Hoy existen tres de los siete:

     ✓ I-1 Ficheros   cover-files
     ✓ I-5 Suites     cover-report (cuenta) + tools/test.js (las corre)
     ✓ I-6 Sondas     cover-report (cuenta) + run-probes (las corre)
     ✗ I-2 Controles  cover-ui      (sin escribir)
     ✗ I-3 Piezas     cover-parts   (sin escribir)
     ✗ I-4 Plantillas cover-report (cuenta) — falta la prueba de que abren
     ✗ I-7 Cadenas    cover-strings (sin escribir)

   Uso:
     node tools/cover-all.cjs            informa; sale 1 sólo si algo falla
     node tools/cover-all.cjs --strict   sale 1 además si faltan inventarios
   ============================================================ */

const { execFileSync } = require('child_process');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const strict = process.argv.includes('--strict');

function corre(script, args = []) {
  try {
    const salida = execFileSync(process.execPath, [path.join(RAIZ, 'tools', script), ...args],
      { cwd: RAIZ, encoding: 'utf8' });
    return { ok: true, salida };
  } catch (e) {
    return { ok: false, salida: (e.stdout || '') + (e.stderr || '') };
  }
}

const comprobaciones = [
  { id: 'lint', nombre: 'Reglas duras', script: 'lint-rules.cjs', args: [] },
  { id: 'plan', nombre: 'Matriz F → V', script: 'cover-plan.cjs', args: [] },
  { id: 'files', nombre: 'I-1 Ficheros', script: 'cover-files.cjs', args: [] },
  { id: 'ui', nombre: 'I-2 Controles', script: 'cover-ui.cjs', args: [] },
  { id: 'parts', nombre: 'I-3 Piezas', script: 'cover-parts.cjs', args: [] },
  { id: 'strings', nombre: 'I-7 Cadenas', script: 'cover-strings.cjs', args: [] },
  { id: 'templates', nombre: 'I-4 Plantillas', script: 'cover-templates.cjs', args: [] },
  /* La escala de `docs/DISENO.md`, medida sobre lo que se pinta. */
  { id: 'estilo', nombre: 'Escala de estilo', script: 'audit-style.cjs', args: [] },
  /* V1.06: que las cajas compartan eje. */
  { id: 'alineacion', nombre: 'Alineación', script: 'audit-align.cjs', args: [] },
  /* V1.08: AA en los catorce temas. */
  { id: 'contraste', nombre: 'Contraste', script: 'audit-contrast.cjs', args: [] },
  /* V1.10: vacío, cargando, nube y sus mensajes. */
  { id: 'estados', nombre: 'Estados', script: 'audit-states.cjs', args: [] },
  /* V1.09: recorrido con Tab, alcance, trampas, orden y señal de foco. */
  { id: 'foco', nombre: 'Foco y tabulación', script: 'audit-focus.cjs', args: [] },
  /* V2.01: cada pieza con su hoja, y la hoja del fabricante. */
  { id: 'fuentes', nombre: 'Fuentes de las piezas', script: 't-fuentes.cjs', args: [] },
  /* V3.16: ningún módulo de `js/` sin dueño declarado. */
  { id: 'huerfanos', nombre: 'Módulos huérfanos', script: 'cover-orphans.cjs', args: [] },
  /* V3.01: la tabla de los 119 integrados con sus cinco comprobaciones. */
  { id: 'chips', nombre: 'V3.01 Integrados', script: 'cover-chips.cjs', args: [] },
  /* V5.24: los 168 temas del temario de Análisis, cada uno con su prueba
     existente o con su decisión escrita. */
  { id: 'temario', nombre: 'V5.24 Temario', script: 'temario-check.cjs', args: ['--quiet'] }
];

const resultados = comprobaciones.map(c => ({ ...c, ...corre(c.script, c.args) }));

/* Los inventarios que aún no tienen herramienta. Se listan para que
   nadie confunda «no falla» con «está cubierto». */
const pendientes = [
  ['I-2', 'Controles', 'cover-ui.cjs'],
  ['I-3', 'Piezas', 'cover-parts.cjs'],
  ['I-4', 'Plantillas (prueba de que abren)', 'cover-templates.cjs'],
  ['I-7', 'Cadenas', 'cover-strings.cjs']
];
const escritos = pendientes.filter(([, , f]) => {
  try { require('fs').accessSync(path.join(RAIZ, 'tools', f)); return true; } catch (_) { return false; }
});
const faltan = pendientes.filter(([, , f]) => !escritos.some(e => e[2] === f));

console.log('Puerta de cobertura\n');
for (const r of resultados) {
  const marca = r.ok ? 'ok  ' : 'FALLA';
  const lineas = r.salida.trim().split(/\r?\n/).filter(Boolean);
  const resumen = lineas[0] || '';
  console.log(`  ${marca}  ${r.nombre.padEnd(16)} ${resumen}`);
  if (!r.ok) {
    /* Sólo lo que bloquea, no las 41 que están pendientes de justificar. */
    const bloquea = lineas.filter(l => /bloqueante|dialogo-nativo|consola-depuracion|nota-sin-fecha/.test(l));
    for (const l of (bloquea.length ? bloquea : lineas).slice(0, 6)) console.log(`         ${l.trim()}`);
  }
}

const total = 7;
const listos = total - faltan.length;
console.log(`\nInventarios: ${listos}/${total}`);
if (faltan.length) {
  console.log('  sin herramienta todavía:');
  for (const [id, nombre, f] of faltan) console.log(`    ${id} ${nombre}  → tools/${f}`);
}

const fallos = resultados.filter(r => !r.ok);
if (fallos.length) {
  console.log(`\n${fallos.length} comprobación(es) en rojo.`);
  process.exitCode = 1;
} else if (strict && faltan.length) {
  console.log(`\nEstricto: faltan ${faltan.length} inventario(s). La fase no se puede cerrar.`);
  process.exitCode = 1;
} else {
  console.log('\nLo que existe, pasa. Lo que falta, está listado arriba.');
}
