'use strict';

/* Inventario de lo que el motor 3D (el script en línea de
   `protoboard3d.html`) tiene copiado de `js/protoboard/`.

     node tools/dup-report.cjs          enseña el inventario
     node tools/dup-report.cjs --check  falla si aparece una copia NUEVA

   Por qué existe: el script de la página 3D se escribió antes que los
   módulos y se quedó con copias de media docena de funciones. Las copias
   no se rompen el día que se escriben, sino seis meses después, cuando se
   arregla un lado y el otro sigue con el fallo. Esto no las une (eso pide
   reescribir el motor 3D sobre el `state` compartido, ver PROYECTO §8),
   pero impide que la lista crezca sin que nadie se entere.

   La lista de abajo es la deuda aceptada, con su motivo. Una entrada que
   ya no exista también hace fallar: entonces hay que quitarla de aquí. */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const HTML = path.join(RAIZ, 'protoboard3d.html');
const DIR = path.join(RAIZ, 'js', 'protoboard');

/* Nombre → por qué sigue duplicado. */
const ACEPTADAS = {
  makeBoard: 'la 3D arma la placa con `step` y sin módulos; la 2D, con la rejilla 3×3',
  colorsFor: 'la 3D pasa su propia paleta; el módulo lee la del montaje',
  showToast: 'el módulo escribe en `$toast` de dom.js, que la página 3D no monta igual',
  bindZoomHold: 'el módulo cuelga de `state`; la 3D, de sus globales',
  updateZoomLabel: 'idénticas, pero el módulo arrastra dom.js entero',
  enterGuide: 'la guía del módulo vive en `state`; la de la 3D, en globales',
  exitGuide: 'la guía del módulo vive en `state`; la de la 3D, en globales',
  guideGo: 'la guía del módulo vive en `state`; la de la 3D, en globales',
  stepCard: 'la guía del módulo vive en `state`; la de la 3D, en globales',
  updateGuideUI: 'la guía del módulo vive en `state`; la de la 3D, en globales',
  buildGuideSteps: 'la guía del módulo vive en `state`; la de la 3D, en globales',
  loadBoardConfig: 'el módulo guarda en `state`; la 3D, en sus globales',
  saveBoardConfig: 'el módulo guarda en `state`; la 3D, en sus globales',
  dipIdleHoles: 'la 3D cuenta los huecos libres del DIP sobre sus globales; el módulo, sobre `state`'
};

function declaradas(src, sangriaMax) {
  const salida = new Set();
  const patrones = [
    /^( *)export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm,
    /^( *)(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm,
    /^( *)(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/gm
  ];
  for (const re of patrones) {
    for (const m of src.matchAll(re)) if (m[1].length <= sangriaMax) salida.add(m[2]);
  }
  return salida;
}

const html = fs.readFileSync(HTML, 'utf8');
const enLinea = declaradas(
  html.slice(html.indexOf('<script type="module">'), html.lastIndexOf('</script>')), 2);

const enModulos = new Map();
for (const f of fs.readdirSync(DIR)) {
  if (!f.endsWith('.js')) continue;
  for (const n of declaradas(fs.readFileSync(path.join(DIR, f), 'utf8'), 0)) {
    if (!enModulos.has(n)) enModulos.set(n, []);
    enModulos.get(n).push(f);
  }
}

const repetidas = [...enLinea].filter(n => enModulos.has(n)).sort();
const nuevas = repetidas.filter(n => !(n in ACEPTADAS));
const resueltas = Object.keys(ACEPTADAS).filter(n => !repetidas.includes(n));

console.log(`motor 3D: ${enLinea.size} declaraciones · js/protoboard: ${enModulos.size} · repetidas: ${repetidas.length}`);
for (const n of repetidas) {
  const motivo = ACEPTADAS[n];
  console.log(`  · ${n.padEnd(20)} ${enModulos.get(n).join(', ')}`);
  console.log(`    ${motivo || 'SIN MOTIVO'}`);
}

if (nuevas.length) {
  console.log('');
  console.log('NUEVAS sin motivo declarado:', nuevas.join(', '));
  console.log('Une la función o apúntala en ACEPTADAS con su razón.');
}
if (resueltas.length) {
  console.log('');
  console.log('Ya no se repiten (quita su entrada):', resueltas.join(', '));
}

if (process.argv.includes('--check')) {
  process.exitCode = nuevas.length ? 1 : 0;
}
