'use strict';
/* Banco temporal (no versionado: tests/.tmp-* está en .gitignore).
   Comprueba el header ICSP del Arduino y el orden de pintado
   componentes -> cables, y deja un HTML con el SVG recortado (región del
   Arduino y primer plano del ICSP) para mirarlo en el navegador.
   Uso: node --experimental-vm-modules tests/.tmp-icsp.js */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');

async function loadEditor() {
  const env = environment();
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const modules = new Map();
  const getModule = file => {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context: env.context, identifier: file }));
    }
    return modules.get(file);
  };
  const entry = getModule(path.join(root, 'js', 'editor', 'main.js'));
  await entry.link((specifier, parent) => getModule(path.resolve(path.dirname(parent.identifier), specifier)));
  await entry.evaluate();
  env.module = name => modules.get(path.join(root, 'js', 'editor', `${name}.js`)).namespace;
  env.state = env.module('state').state;
  env.click = id => env.get(id).fire('click');
  return env;
}

(async () => {
  const env = await loadEditor();
  env.click('miPhaseMeter');
  const state = env.state;
  const comps = env.module('components');
  const G = 20;
  const mcu = state.comps.find(c => c.type === 'mcu');
  const cx = mcu.x * G, cy = mcu.y * G;
  const B = comps.MCU_ICSP_BOX;
  const body = { x0: cx - 92, x1: cx + 92, y0: cy - 372, y1: cy + 372 };
  const block = { x0: cx + B.x, x1: cx + B.x + B.w, y0: cy + B.y, y1: cy + B.y + B.h };

  console.log(`MCU ${mcu.ref} en celdas (${mcu.x}, ${mcu.y}) -> px (${cx}, ${cy})`);
  console.log(`cuerpo verde: x ${body.x0}..${body.x1}, y ${body.y0}..${body.y1}`);
  console.log(`bloque ICSP : x ${block.x0}..${block.x1}, y ${block.y0}..${block.y1}`);
  console.log(`¿bloque dentro del cuerpo? ${block.x0 > body.x0 && block.x1 < body.x1 && block.y0 > body.y0 && block.y1 < body.y1}`);

  const icsp = comps.DEFS.mcu.pins.filter(p => p.n.indexOf('ICSP') === 0);
  const other = comps.DEFS.mcu.pins.filter(p => p.n.indexOf('ICSP') !== 0);
  const key = p => `${p.x},${p.y}`;
  const others = new Set(other.map(key));
  icsp.forEach(p => {
    const px = cx + p.x * G, py = cy + p.y * G;
    const inBlock = px - 4 >= block.x0 && px + 4 <= block.x1 && py - 4 >= block.y0 && py + 4 <= block.y1;
    const labelY = py - 10;
    const labelIn = labelY >= block.y0 && labelY <= block.y1;
    console.log(`  ${p.n.padEnd(11)} celda (${p.x},${p.y}) px (${px},${py})  boca dentro: ${inBlock}  etiqueta dentro: ${labelIn}  ¿colisiona con otro pin? ${others.has(key(p))}`);
  });

  /* Orden de pintado: cada grupo de cable debe aparecer DESPUÉS del grupo
     del Arduino; los pines y los nodos, después de los cables. */
  const html = env.get('svg').innerHTML;
  const mcuAt = html.indexOf(`data-comp="${mcu.id}"`);
  const firstWire = html.indexOf('data-wire="');
  const lastComp = html.lastIndexOf('data-comp="');
  const lastPin = html.lastIndexOf('class="pin');
  const lastJunc = html.lastIndexOf('class="junc');
  console.log(`índices: mcu=${mcuAt} primer cable=${firstWire} último comp=${lastComp} último pin=${lastPin} último nodo=${lastJunc}`);
  console.log(`comps -> cables: ${lastComp < firstWire ? 'OK' : 'MAL'}   cables -> pines: ${firstWire < lastPin ? 'OK' : 'MAL'}   cables -> nodos: ${firstWire < lastJunc ? 'OK' : 'MAL'}`);

  const overlaps = state.wires.filter(w => w.pts.some(p => p.x * G >= body.x0 - 20 && p.x * G <= body.x1 + 20 && p.y * G >= body.y0 - 20 && p.y * G <= body.y1 + 20));
  overlaps.forEach(w => {
    const at = html.indexOf(`data-wire="${w.id}"`);
    console.log(`  cable ${w.id}: aparece en ${at} (> mcu ${mcuAt}? ${at > mcuAt})  puntos: ${w.pts.map(p => `(${p.x},${p.y})`).join(' ')}`);
  });

  const wrap = (id, viewBox, w, h) => `<div id="canvasWrap"><svg id="${id}" viewBox="${viewBox}" style="width:${w}px;height:${h}px">${html}</svg></div>`;
  const page = `<!doctype html><html data-theme="default" lang="es"><head><meta charset="utf-8">
<title>Comprobación temporal: ICSP del Arduino y cables por encima</title>
<link rel="stylesheet" href="../css/theme.css">
<link rel="stylesheet" href="../css/editor.css">
<style>body{margin:0;padding:14px;background:var(--bg);display:flex;flex-direction:column;gap:10px}
h1{font:600 14px var(--sans, sans-serif);color:var(--text-dim);margin:0}
#canvasWrap{flex:none}
*{animation:none !important}</style></head><body>
<h1>Primer plano del header ICSP (cables por encima del cuerpo)</h1>
${wrap('svgClose', `${block.x0 - 60} ${block.y0 - 60} 236 300`, 472, 600)}
<h1>Región del Arduino (medidor de desfase)</h1>
${wrap('svgWide', '380 740 620 1000', 620, 1000)}
</body></html>`;
  fs.writeFileSync(path.join(__dirname, '.tmp-icsp.html'), page, 'utf8');
  console.log('escrito tests/.tmp-icsp.html');
})().catch(e => { console.error(e); process.exit(1); });
