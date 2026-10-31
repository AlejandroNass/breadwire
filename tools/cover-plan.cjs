/* ============================================================
   La matriz F → V
   ------------------------------------------------------------
   `planes/PLAN.md` manda qué se construye: **106 tareas** con su ID
   (F0.01 … F9.9). Este plan manda cómo se demuestra. Entre los dos hay
   un hueco que nadie ve: una tarea del plan que se queda sin
   verificación. No se nota porque nadie la busca.

   Esta herramienta la busca en los dos sentidos:

     · toda F de `PLAN.md` tiene que estar en `planes/MATRIZ-F-V.md`;
     · toda fila de la matriz tiene que nombrar una F que exista;
     · toda fila tiene que nombrar la V que la comprueba, y esa V tiene
       que existir en `planes/PLAN-VERIFICACION.md`.

   Uso:
     node tools/cover-plan.cjs --init   (escribe la matriz desde PLAN.md)
     node tools/cover-plan.cjs          (la comprueba; sale 1 si falta algo)
   ============================================================ */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const PLAN = path.join(RAIZ, 'planes', 'PLAN.md');
const VERIF = path.join(RAIZ, 'planes', 'PLAN-VERIFICACION.md');
const MATRIZ = path.join(RAIZ, 'planes', 'MATRIZ-F-V.md');

/* Qué fase de verificación comprueba cada fase de construcción, y con
   qué se demuestra. La V es la misma que la F; V8 (modelos) se suma a
   las fases que dibujan piezas. */
const MAPA = {
  0: { vs: ['V0'], como: 'Los siete inventarios existen y corren' },
  1: { vs: ['V1'], como: 'cover-ui al 100 %, t-visual en las 12, capturas revisadas' },
  2: { vs: ['V2', 'V8'], como: 'Ficha de 6 filas por pieza + modelo contra la hoja' },
  3: { vs: ['V3', 'V8'], como: 'Tabla de verdad completa + ficha de 6 filas' },
  4: { vs: ['V4'], como: 'Exactitud contra ngspice y presupuestos' },
  5: { vs: ['V5', 'V8'], como: 'Banco de 60 + 168 temas + modelo contra la hoja' },
  6: { vs: ['V6'], como: 'La plantilla abre, simula y traduce' },
  7: { vs: ['V7'], como: 'Revisión del Anexo G firmada + cobertura de líneas' },
  8: { vs: ['V9'], como: 'Documento al día y comprobado' },
  9: { vs: [], como: '**Fuera de la 1.0**: se verifica cuando se construya' }
};

const soloInit = process.argv.includes('--init');

/* ---------- 1 · las tareas que manda PLAN.md ---------- */

const textoPlan = fs.readFileSync(PLAN, 'utf8');
const lineasPlan = textoPlan.split(/\r?\n/);

const tareas = new Map();   // 'F2.14' → etiqueta
const fuertes = new Map();  // etiqueta tomada de la fila de tabla (la buena)
const debiles = new Map();  // etiqueta tomada de la prosa (el último recurso)

const limpiar = s => String(s)
  .replace(/\*\*/g, '')
  .replace(/^[\s)\]},;:.·—–-]+/, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 70);

lineasPlan.forEach(linea => {
  const re = /\bF(\d)\.(\d+)\b/g;
  let m;
  while ((m = re.exec(linea))) {
    const id = `F${m[1]}.${m[2]}`;
    /* La fila de tabla es la fuente buena: `| **F2.14** | Título | …` */
    const celda = linea.match(/^\|\s*\*\*F[\d.]+\*\*\s*\|\s*\*{0,2}([^|]+)/);
    if (celda) {
      const t = limpiar(celda[1]);
      if (t && t.length > 3 && !fuertes.has(id)) fuertes.set(id, t);
      continue;
    }
    if (!debiles.has(id)) {
      const cola = linea.slice(m.index + id.length).replace(/^[\s*|:—–-]+/, '');
      const t = limpiar(cola.split(/[.|·]/)[0]);
      /* Se apunta el id aunque la etiqueta salga vacía: lo que importa
         es que la tarea exista y tenga fila, no el título. */
      debiles.set(id, t);
    }
  }
});

for (const id of new Set([...fuertes.keys(), ...debiles.keys()])) {
  /* Sin fila de tabla propia, la etiqueta se saca de la prosa y sale
     sucia: se dice tal cual en vez de inventar un título. Que una tarea
     sólo viva en prosa ya es un dato que conviene ver. */
  tareas.set(id, fuertes.get(id) || '(sólo en prosa: no tiene fila propia en PLAN.md)');
}

const orden = (a, b) => {
  const [fa, na] = a.slice(1).split('.').map(Number);
  const [fb, nb] = b.slice(1).split('.').map(Number);
  return fa - fb || na - nb;
};
const idsPlan = [...tareas.keys()].sort(orden);

/* ---------- 2 · escribir la matriz ---------- */

if (soloInit) {
  const filas = idsPlan.map(id => {
    const fase = Number(id.slice(1).split('.')[0]);
    const mapa = MAPA[fase] || { vs: [], como: 'Sin asignar' };
    const vs = mapa.vs.length ? mapa.vs.join(' + ') : '—';
    return `| \`${id}\` | ${tareas.get(id)} | ${vs} | ${mapa.como} |`;
  });
  const doc = `# Matriz F → V

**Generada por \`node tools/cover-plan.cjs --init\`** desde \`planes/PLAN.md\`.
Una fila por tarea del plan de construcción, con la verificación que la
comprueba. Las filas se afinan a mano al cerrar cada tarea (la columna «cómo se
demuestra» pasa de la puerta de la fase a la prueba concreta); lo que **no** se
toca a mano es la lista de la primera columna: si \`PLAN.md\` gana o pierde una
tarea, la matriz se regenera y el que falte salta.

Regla: una F sin fila es una tarea que nadie comprueba. Una V sin F es trabajo
inventado. \`node tools/cover-plan.cjs\` comprueba las dos cosas.

| F de \`PLAN.md\` | Qué es | La comprueba | Cómo se demuestra |
| --- | --- | --- | --- |
${filas.join('\n')}

---

Total: **${idsPlan.length} tareas** de \`PLAN.md\` en ${new Set(idsPlan.map(i => i.slice(1).split('.')[0])).size} fases.
`;
  fs.writeFileSync(MATRIZ, doc, 'utf8');
  console.log(`Matriz escrita: ${path.relative(RAIZ, MATRIZ)} · ${idsPlan.length} tareas`);
  process.exit(0);
}

/* ---------- 3 · comprobarla ---------- */

const fallos = [];

if (!fs.existsSync(MATRIZ)) {
  console.error('No existe planes/MATRIZ-F-V.md. Créala con: node tools/cover-plan.cjs --init');
  process.exit(1);
}

const textoMatriz = fs.readFileSync(MATRIZ, 'utf8');
const filas = [];
for (const linea of textoMatriz.split(/\r?\n/)) {
  const m = linea.match(/^\|\s*`?(F\d\.\d+)`?\s*\|([^|]*)\|([^|]*)\|([^|]*)\|/);
  if (m) filas.push({ id: m[1], que: m[2].trim(), vs: m[3].trim(), como: m[4].trim() });
}

const enMatriz = new Map(filas.map(f => [f.id, f]));

/* Las V que existen de verdad en el plan de verificación. */
const textoVerif = fs.readFileSync(VERIF, 'utf8');
const fasesV = new Set();
for (const m of textoVerif.matchAll(/^## §?\d*\s*·?\s*Fase (\d)/gm)) fasesV.add(`V${m[1]}`);
for (const m of textoVerif.matchAll(/\bV(\d)\b/g)) fasesV.add(`V${m[1]}`);

for (const id of idsPlan) {
  if (!enMatriz.has(id)) fallos.push(`${id} está en PLAN.md y no en la matriz`);
}
for (const f of filas) {
  if (!tareas.has(f.id)) fallos.push(`${f.id} está en la matriz y ya no en PLAN.md`);
  if (!f.vs || f.vs === '—') {
    /* Sólo la fase 9 puede no tener V. */
    if (!f.id.startsWith('F9.')) fallos.push(`${f.id} no dice qué V lo comprueba`);
    continue;
  }
  for (const v of f.vs.split('+').map(x => x.trim())) {
    if (!/^V\d$/.test(v)) { fallos.push(`${f.id}: «${v}» no es una fase de verificación`); continue; }
    if (!fasesV.has(v)) fallos.push(`${f.id} apunta a ${v}, que no existe en PLAN-VERIFICACION.md`);
  }
  if (!f.como || f.como.length < 8) fallos.push(`${f.id} no dice cómo se demuestra`);
}

const sinV = filas.filter(f => !f.vs || f.vs === '—').length;

console.log(`Matriz F → V: ${idsPlan.length} tareas del plan · ${filas.length} filas · ${sinV} sin verificación (fase 9)`);
if (fallos.length) {
  console.error(`\n${fallos.length} fallo(s):`);
  for (const f of fallos.slice(0, 40)) console.error(`  · ${f}`);
  if (fallos.length > 40) console.error(`  … y ${fallos.length - 40} más`);
  process.exit(1);
}
console.log('Matriz F → V: OK');
