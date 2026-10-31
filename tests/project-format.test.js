'use strict';

/* ============================================================
   breadwire · V2.19: guardar, abrir y exportar sin perder nada
   ------------------------------------------------------------
   Uso:  node tests/project-format.test.js

   Cuatro cosas, y cada una con lo que la hace falsa si se rompe:

   1. **El esquema manda.** Cada `.breadwire.json` del árbol pasa por
      `formato/proyecto.schema.json` con `tools/schema-lite.cjs`. Un
      archivo que el producto escribe y el esquema no acepta es un archivo
      que nadie más puede leer.
   2. **Ida y vuelta sin pérdida.** `projectToJson` → `projectFromJson` y el
      resultado es **igual, campo a campo**, al que entró. Se compara el
      objeto entero, no cuatro claves: una pérdida en `boardConfig` o en
      `sim` también cuenta.
   3. **Los archivos viejos migran.** Un volcado plano —`{comps, wires,
      uid, board, netlist}`, que es lo que exportaba el editor antes— se
      reconoce, se sube al formato 1 **conservando el tablero y el
      netlist**, y pasa el esquema.
   4. **El PDF está bien formado.** No se puede mirar el dibujo sin
      navegador, pero sí lo que hace que un PDF abra o no: cabecera, tabla
      `xref` con sus desplazamientos y `startxref` apuntando a ella. Un PDF
      con los desplazamientos mal abre en blanco o no abre.

   Lo que NO se prueba aquí: que el dibujo del PDF sea bonito, y que abrir
   el archivo en el editor deje el lienzo igual. Eso es la sonda
   `t-migrate`, en Chrome.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { pathToFileURL } = require('node:url');
const { validate } = require('../tools/schema-lite.cjs');

const RAIZ = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(RAIZ, f)).href);

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  - ' + name); }
  catch (e) { failed++; console.error('FAIL  - ' + name + '\n         ' + (e && e.message)); }
}

/* Todos los ficheros de ejemplo, en cualquier subcarpeta. */
function ejemplos(dir = path.join(RAIZ, 'ejemplos')) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...ejemplos(p));
    else if (e.name.endsWith('.breadwire.json')) out.push(p);
  }
  return out;
}

(async () => {
  const M = await at('js/project-model.js');
  const PDF = await at('js/editor/pdf.js');
  const ESQUEMA = JSON.parse(fs.readFileSync(path.join(RAIZ, 'formato', 'proyecto.schema.json'), 'utf8'));

  const rel = p => path.relative(RAIZ, p).replace(/\\/g, '/');
  const archivos = ejemplos();
  const proyectos = archivos.map(f => ({ f: rel(f), p: JSON.parse(fs.readFileSync(f, 'utf8')) }));

  /* Un proyecto analógico con lo que escribe el editor: dibujo, netlist y
     tablero. No hay ninguno en `ejemplos/` (los cuatro son digitales), así
     que se arma aquí con la forma exacta del exportador. */
  const analogo = {
    app: 'breadwire', format: 1, kind: 'analog', title: 'LED con resistencia',
    savedAt: '2026-10-31T00:00:00.000Z',
    analog: {
      editor: {
        comps: [
          { id: 'c1', type: 'battery', ref: 'BT1', x: 10, y: 12, rot: 1 },
          { id: 'c2', type: 'resistor', ref: 'R1', x: 18, y: 6, rot: 0 },
          { id: 'c3', type: 'led', ref: 'D1', x: 28, y: 6, rot: 0 }
        ],
        wires: [{ id: 'w1', pts: [{ x: 10, y: 10 }, { x: 10, y: 6 }, { x: 16, y: 6 }] }],
        uid: 3
      },
      netlist: {
        components: [
          { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
          { ref: 'R1', type: 'resistor', pins: { '1': 'N1', '2': 'N2' } },
          { ref: 'D1', type: 'led', pins: { A: 'N2', K: 'N3' } }
        ],
        nets: { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'D1.A'], N3: ['BT1.-', 'D1.K'] }
      },
      boardConfig: { cols: 30, rails: true }
    },
    sim: { t: 0.5 }
  };

  console.log('Formato del proyecto (V2.19)');

  await test('los cuatro ejemplos y el analógico pasan el esquema', () => {
    assert.ok(archivos.length >= 4, `sólo hay ${archivos.length} ejemplos`);
    const malos = [];
    for (const { f, p } of proyectos.concat([{ f: '(analógico de prueba)', p: analogo }])) {
      const errs = validate(ESQUEMA, p);
      if (errs.length) malos.push(`${f}: ${errs[0].path} — ${errs[0].msg}`);
    }
    assert.deepStrictEqual(malos, [], 'no pasan el esquema: ' + malos.join(' | '));
  });

  await test('ida y vuelta sin pérdida: el proyecto sale igual que entra', () => {
    const malos = [];
    for (const { f, p } of proyectos.concat([{ f: '(analógico de prueba)', p: analogo }])) {
      const { project, error } = M.projectFromJson(M.projectToJson(p));
      if (error) { malos.push(`${f}: ${error}`); continue; }
      try { assert.deepStrictEqual(project, p); } catch (_) { malos.push(`${f}: cambió al guardar y abrir`); }
    }
    assert.deepStrictEqual(malos, [], malos.join(' | '));
  });

  await test('un campo que no conocemos no se pierde al guardar', () => {
    const conExtra = JSON.parse(JSON.stringify(analogo));
    conExtra.extra = { nota: 'algo que breadwire aún no entiende', n: 3 };
    const { project } = M.projectFromJson(M.projectToJson(conExtra));
    assert.deepStrictEqual(project.extra, conExtra.extra, 'el campo desconocido se perdió');
  });

  await test('un volcado plano viejo migra conservando tablero y netlist', () => {
    const viejo = {
      comps: analogo.analog.editor.comps,
      wires: analogo.analog.editor.wires,
      uid: 3,
      board: { cols: 63, rails: false },
      netlist: analogo.analog.netlist
    };
    const { project, error } = M.projectFromJson(JSON.stringify(viejo));
    assert.strictEqual(error, null, 'el archivo viejo no se reconoce: ' + error);
    assert.strictEqual(project.kind, 'analog', 'no se migró a analógico');
    assert.deepStrictEqual(project.analog.boardConfig, { cols: 63, rails: false }, 'se perdió el tablero');
    assert.deepStrictEqual(project.analog.netlist, analogo.analog.netlist, 'se perdió el netlist');
    assert.deepStrictEqual(validate(ESQUEMA, project), [], 'el migrado no pasa el esquema');
  });

  await test('lo que no es un proyecto se rechaza con un mensaje, no con una excepción', () => {
    const raro = M.projectFromJson('{"hola":1}');
    assert.strictEqual(raro.project, null);
    assert.ok(raro.error, 'no dice por qué');
    const roto = M.projectFromJson('{esto no es json');
    assert.strictEqual(roto.project, null);
    assert.ok(roto.error, 'un JSON roto no da mensaje');
  });

  await test('el PDF sale bien formado: cabecera, xref y startxref que apunta a ella', async () => {
    /* Un canvas de mentira: lo único que el generador le pide es el JPEG. */
    const jpeg = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0xFF, 0xD9]);
    const canvas = { width: 40, height: 30, toDataURL: () => 'data:image/jpeg;base64,' + jpeg.toString('base64') };
    const blob = PDF.buildPdf([{ canvas, width: 595, height: 842 }]);
    const bytes = Buffer.from(await blob.arrayBuffer());
    const texto = bytes.toString('latin1');
    assert.ok(texto.startsWith('%PDF-1.4'), 'no empieza por %PDF-1.4');
    assert.ok(texto.trimEnd().endsWith('%%EOF'), 'no termina en %%EOF');
    const m = /startxref\n(\d+)\n%%EOF/.exec(texto);
    assert.ok(m, 'no hay startxref');
    const offset = Number(m[1]);
    assert.strictEqual(texto.slice(offset, offset + 4), 'xref', `startxref apunta a ${offset}, que no es la tabla xref`);
    /* La tabla tiene que traer una entrada por objeto, con su desplazamiento. */
    const tabla = texto.slice(offset).split('\n');
    const cuenta = Number(tabla[1].split(' ')[1]);
    assert.ok(cuenta >= 5, `la tabla dice ${cuenta} objetos`);
    for (let id = 1; id < cuenta; id++) {
      const linea = tabla[2 + id];
      const off = Number(linea.slice(0, 10));
      assert.ok(off > 0 && texto.slice(off, off + 3) === id + ' 0', `el objeto ${id} no está en su desplazamiento (${off})`);
    }
    assert.ok(texto.includes('/Filter /DCTDecode'), 'la imagen no va como JPEG');
  });

  console.log('');
  console.log(`Resultado: ${passed} ok, ${failed} fallidos`);
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
