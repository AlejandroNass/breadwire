'use strict';

// Run: node tests/bw-check.test.js
//
// Plan 08 · C-05: `tools/bw-check.cjs` revisa un proyecto sin abrir la app,
// con los mismos motores. Cada caso bueno tiene que salir limpio y cada
// caso malo tiene que dar EL error que toca, no uno cualquiera.

const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.resolve(__dirname, '..');
const { checkProject } = require(path.join(ROOT, 'tools', 'bw-check.cjs'));

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok  - ' + name); } catch (e) {
    failed++; console.log('FALLO - ' + name); console.log('        ' + (e && e.message));
  }
}

const analog = (components, nets) => ({
  app: 'breadwire', format: 1, kind: 'analog', title: 'prueba',
  analog: { netlist: { components, nets }, boardConfig: { cols: 30, rails: true } }
});

const LED_OK = analog([
  { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N3' } },
  { ref: 'R1', type: 'resistor', pins: { 1: 'N1', 2: 'N2' }, bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
  { ref: 'D1', type: 'led', pins: { A: 'N2', K: 'N3' } }
], { N1: ['BT1.+', 'R1.1'], N2: ['R1.2', 'D1.A'], N3: ['D1.K', 'BT1.-'] });

const LED_SIN_R = analog([
  { ref: 'BT1', type: 'battery', pins: { '+': 'N1', '-': 'N2' } },
  { ref: 'D1', type: 'led', pins: { A: 'N1', K: 'N2' } }
], { N1: ['BT1.+', 'D1.A'], N2: ['D1.K', 'BT1.-'] });

async function run() {
  await test('LED con resistencia: ERC, protoboard y simulación limpios', async () => {
    const r = await checkProject(LED_OK);
    assert.equal(r.errors, 0, JSON.stringify(r.checks.filter(c => c.level === 'error')));
    const por = c => r.checks.filter(x => x.check === c);
    assert.ok(por('protoboard').some(c => c.level === 'ok'), 'montado en la placa');
    const sim = por('simulacion').find(c => c.level === 'ok');
    assert.ok(sim && /D1 \d+\.\d mA/.test(sim.msg), 'da la corriente del LED: ' + (sim && sim.msg));
  });

  await test('LED sin resistencia: el ERC lo dice con su código', async () => {
    const r = await checkProject(LED_SIN_R);
    const erc = r.checks.filter(c => c.check === 'erc' && c.level !== 'ok');
    assert.ok(erc.some(c => c.code === 'LED_NO_R'), JSON.stringify(erc.map(c => c.code)));
    assert.ok(r.errors + r.warnings > 0);
    assert.ok(!/\{ref\}/.test(erc.find(c => c.code === 'LED_NO_R').msg), 'el mensaje sale con la referencia puesta');
  });

  await test('analógico sin netlist: aviso claro, no un error raro', async () => {
    const r = await checkProject({ app: 'breadwire', format: 1, kind: 'analog', analog: { editor: { comps: [], wires: [] } } });
    assert.equal(r.errors, 0);
    assert.ok(r.checks.some(c => c.check === 'netlist' && c.level === 'warning'));
  });

  await test('tabla de verdad mal formada: error con el motivo', async () => {
    const r = await checkProject({ app: 'breadwire', format: 1, kind: 'digital',
      digital: { table: { nVars: 2, nOuts: 1, cells: [[0], [1], [1]] } } });
    assert.equal(r.errors, 1);
    assert.match(r.checks.find(c => c.check === 'tabla').msg, /3 filas para 2 variables/);
  });

  await test('las cuatro plantillas de ejemplos/ salen limpias', async () => {
    for (const f of fs.readdirSync(path.join(ROOT, 'ejemplos')).filter(n => n.endsWith('.breadwire.json'))) {
      const r = await checkProject(JSON.parse(fs.readFileSync(path.join(ROOT, 'ejemplos', f), 'utf8')));
      assert.equal(r.errors, 0, f + ': ' + JSON.stringify(r.checks));
    }
  });

  await test('un sketch que no compila: error con su línea', async () => {
    const eng = await import(require('node:url').pathToFileURL(path.join(ROOT, 'js/digital/lab/engine.js')).href);
    const lab = eng.createLab();
    eng.addMcu(lab, 'void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}\n');
    const r = await checkProject({ app: 'breadwire', format: 1, kind: 'digital', digital: { lab } });
    const ard = r.checks.filter(c => c.check === 'arduino');
    assert.ok(ard.some(c => c.level === 'error' && /línea \d+/.test(c.msg)), JSON.stringify(ard));
  });

  await test('formato (C-04): un error del archivo dice dónde está', async () => {
    const malo = JSON.parse(JSON.stringify(LED_OK));
    malo.analog.netlist.components[1].type = 'resistencia';
    malo.analog.netlist.nets.N2.push('sin-punto');
    const r = await checkProject(malo);
    const f = r.checks.filter(c => c.check === 'formato' && c.level === 'error').map(c => c.msg);
    assert.ok(f.some(m => m.startsWith('analog.netlist.components[1].type')), JSON.stringify(f));
    assert.ok(f.some(m => m.startsWith('analog.netlist.nets.N2[2]')), JSON.stringify(f));
  });

  await test('formato (C-04): las plantillas cumplen el esquema publicado', () => {
    const { validate } = require(path.join(ROOT, 'tools', 'schema-lite.cjs'));
    const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'formato', 'proyecto.schema.json'), 'utf8'));
    for (const f of fs.readdirSync(path.join(ROOT, 'ejemplos')).filter(n => n.endsWith('.breadwire.json'))) {
      assert.deepEqual(validate(schema, JSON.parse(fs.readFileSync(path.join(ROOT, 'ejemplos', f), 'utf8'))), [], f);
    }
    assert.deepEqual(validate(schema, LED_OK), []);
    assert.ok(validate(schema, { kind: 'digital' }).length > 0, 'sin bloque digital no vale');
  });

  await test('un JSON que no es un proyecto se rechaza', async () => {
    const r = await checkProject({ hola: 1 });
    assert.equal(r.errors, 1);
    assert.equal(r.checks[0].check, 'formato');
  });

  await test('por la terminal: sale con 0 si todo va bien y con 1 si hay errores', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bwcheck-'));
    const ok = path.join(dir, 'ok.breadwire.json');
    const bad = path.join(dir, 'mal.breadwire.json');
    fs.writeFileSync(ok, JSON.stringify(LED_OK));
    fs.writeFileSync(bad, '{ esto no es json');
    const cli = path.join(ROOT, 'tools', 'bw-check.cjs');
    const out = execFileSync(process.execPath, [cli, '--json', ok], { encoding: 'utf8' });
    assert.equal(JSON.parse(out)[0].errors, 0);
    let code = 0;
    try { execFileSync(process.execPath, [cli, bad], { stdio: 'pipe' }); } catch (e) { code = e.status; }
    assert.equal(code, 1);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e); process.exit(1); });
