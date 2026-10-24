'use strict';
const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');
async function loadPage(page, stored = []) {
  const env = environment();
  stored.forEach(([k, v]) => env.storage.set(k, v));
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const mods = new Map();
  const get = f => { if (!mods.has(f)) mods.set(f, new vm.SourceTextModule(fs.readFileSync(f, 'utf8'), { context: env.context, identifier: f })); return mods.get(f); };
  const e = get(path.join(root, 'js', page, 'main.js'));
  await e.link((s, p) => get(path.resolve(path.dirname(p.identifier), s)));
  await e.evaluate();
  env.module = n => mods.get(path.join(root, 'js', page, `${n}.js`)).namespace;
  env.state = env.module('state').state;
  env.click = id => env.get(id).fire('click');
  env.saved = k => JSON.parse(env.storage.get(k));
  return env;
}
(async () => {
  const ed = await loadPage('editor');
  ed.click('miPhaseMeter');
  // Poner un color a mano en el primer LED y ver si viaja
  const d1 = ed.state.comps.find(c => c.ref === 'D1');
  d1.color = 'verde';
  ed.module('actions').commit();
  const nl = ed.saved('wireboard.netlist.v1');
  console.log('netlist D1.color =', nl.components.find(c => c.ref === 'D1').color);
  console.log('exportado   D1.color =', ed.saved('wireboard.v1').comps.find(c => c.ref === 'D1').color);
  const b = await loadPage('protoboard', [...ed.storage]);
  const tr = b.state.lastTranslation;
  const pd1 = tr.placements.find(p => p.ref === 'D1');
  console.log('placement   D1.color =', pd1.color);
  const svg = b.get('svg').innerHTML;
  const i = svg.indexOf('D1');
  const seg = svg.slice(Math.max(0, svg.lastIndexOf('<g', i)), svg.indexOf('</g>', i));
  console.log('SVG LED D1:', (seg.match(/<circle class="led-body"[^>]*>/) || ['(no encontrado)'])[0]);
})().catch(e => { console.error(e); process.exitCode = 1; });
