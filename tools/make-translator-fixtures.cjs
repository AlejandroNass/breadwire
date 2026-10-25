'use strict';
/* Genera tests/fixtures/translator-circuits.json: los netlists REALES de los
   ejemplos del editor (y de esquema1.json), sacados con el propio analyze()
   del editor en el DOM simulado de las suites. Así las pruebas del traductor
   usan exactamente lo que el usuario ve, no netlists escritos a mano.
   Uso: node --experimental-vm-modules tools/make-translator-fixtures.cjs */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('../tests/helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');

async function editor() {
  const env = environment();
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const modules = new Map();
  const get = file => {
    if (!modules.has(file)) modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context: env.context, identifier: file }));
    return modules.get(file);
  };
  const entry = get(path.join(root, 'js', 'editor', 'main.js'));
  await entry.link((s, p) => get(path.resolve(path.dirname(p.identifier), s)));
  await entry.evaluate();
  env.mod = n => modules.get(path.join(root, 'js', 'editor', n + '.js')).namespace;
  return env;
}

(async () => {
  const out = {};
  const env = await editor();
  const ex = env.mod('examples'), st = env.mod('state').state, act = env.mod('actions');
  const grab = () => JSON.parse(env.storage.get('wireboard.netlist.v1'));
  ex.loadExample(); out.led = grab();
  ex.loadDivider(); out.divider = grab();
  ex.loadPhaseMeter(); out.phaseMeter = grab();
  const sch = JSON.parse(fs.readFileSync(path.join(root, 'esquema1.json'), 'utf8'));
  st.comps = sch.comps; st.wires = sch.wires; st.uid = sch.uid; act.commit();
  out.esquema1 = grab();
  const file = path.join(root, 'tests', 'fixtures', 'translator-circuits.json');
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  for (const [k, v] of Object.entries(out)) console.log(k, v.components.length, 'piezas', Object.keys(v.nets).length, 'redes');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
