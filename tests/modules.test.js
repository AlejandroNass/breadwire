'use strict';

// Run: node --experimental-vm-modules tests/modules.test.js
// Exercises the real module graphs with DOM doubles, without extra dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');
const root = path.resolve(__dirname, '..');

async function loadPage(page, stored = []) {
  const env = environment();
  stored.forEach(([key, value]) => env.storage.set(key, value));
  /* La interfaz se prueba en español, que es el idioma FUENTE: el
     traductor devuelve la propia frase cuando el idioma es «es». Sin
     fijarlo, `t()` respondería en inglés y las comprobaciones de texto
     (pistas, etiquetas de la guía…) fallarían. */
  if (!stored.some(([key]) => key === 'wireboard.lang.v1')) env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(root, 'translator.js'), 'utf8'), env.context);
  const modules = new Map();
  function getModule(file) {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  }
  const entry = getModule(path.join(root, 'js', page, 'main.js'));
  await entry.link((specifier, parent) => getModule(path.resolve(path.dirname(parent.identifier), specifier)));
  await entry.evaluate();
  env.module = name => modules.get(path.join(root, 'js', page, `${name}.js`)).namespace;
  env.state = env.module('state').state;
  env.click = id => env.get(id).fire('click');
  env.saved = key => JSON.parse(env.storage.get(key));
  return env;
}

/* Invariantes del montaje sobre la placa real (medidor de desfase, ejemplo):
   - ningún cable une dos huecos de la MISMA tira: la propia placa ya los
     une, así que sería un cable de adorno;
   - si los dos huecos caen en la misma columna el cable tiene motivo:
     cruza el canal (mitades f–j / a–e) o baja/sube hasta un riel;
   - ningún cable da un rodeo absurdo: como mucho 16 pasos más que el
     camino más corto que respeta los huecos ya ocupados. */
function checkAssemblyInvariants(page, label) {
  const tr = page.state.lastTranslation;
  const model = page.state.board;
  const blocked = new Set();
  tr.placements.forEach(pl => Object.values(pl.pins).forEach(h => { if (h && h.x != null) blocked.add(h.x + '|' + h.y); }));
  const shortestFreePath = (from, to) => {
    const queue = [[from.x, from.y, 0]];
    const seen = new Set([from.x + '|' + from.y]);
    while (queue.length) {
      const [x, y, dist] = queue.shift();
      if (x === to.x && y === to.y) return dist;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 1 || nx > model.cols || ny < 0 || ny > model.layout.height - 1) continue;
        const key = nx + '|' + ny;
        if (seen.has(key)) continue;
        if (blocked.has(key) && key !== to.x + '|' + to.y) continue;
        seen.add(key);
        queue.push([nx, ny, dist + 1]);
      }
    }
    return null;
  };
  /* La etiqueta del paso debe decir la mitad correcta (a–e / f–j): si no,
     un cable necesario (cruzar el canal o bajar de un riel) parece un
     cable de adorno.
     El sufijo del nodo es la fuente de verdad: colN-ae / colN-fj. */
  const halfOf = node => String(node).endsWith('-ae') ? 'a–e' : 'f–j';
  page.module('assembly-guide').buildGuideSteps(tr).filter(s => s.kind === 'jumper').forEach(s => {
    const j = tr.jumpers[s.index];
    [j.a, j.b].forEach(end => {
      if (!end.hole || end.hole.rail) return;
      const expected = `columna ${end.hole.col} (${halfOf(end.node)})`;
      assert.ok(s.label.includes(expected), `${label}: la etiqueta del cable ${s.index} no dice "${expected}" (${s.label})`);
    });
  });
  tr.jumpers.forEach((j, i) => {
    assert.notEqual(j.a.node, j.b.node, `${label}: el cable ${i} une dos huecos de la misma tira (${j.a.node})`);
    if (j.a.hole.x === j.b.hole.x) {
      const na = model.nodes.get(j.a.node), nb = model.nodes.get(j.b.node);
      const justified = (na && na.kind === 'rail') || (nb && nb.kind === 'rail') || (na && nb && na.half !== nb.half);
      assert.ok(justified, `${label}: el cable ${i} va de ${j.a.node} a ${j.b.node}, misma columna y sin motivo`);
    }
    const routed = j.path ? j.path.reduce((acc, q, k) => k ? acc + Math.abs(q.x - j.path[k - 1].x) + Math.abs(q.y - j.path[k - 1].y) : 0, 0) : null;
    const min = shortestFreePath(j.a.hole, j.b.hole);
    if (min != null && routed != null) {
      assert.ok(routed <= min + 16, `${label}: el cable ${i} da un rodeo de ${routed - min} pasos (${j.a.node} → ${j.b.node})`);
    }
  });
  /* Cables que comparten recorrido: el dibujo 2D los separa en carriles.
     Si dos cayeran en el mismo carril se pintarían uno encima de otro y
     solo se vería uno, y si un extremo se separase del hueco parecería
     que el cable no entra en la placa. */
  const jr = page.module('jumper-rendering'), geo = page.module('geometry');
  const lanes = jr.jumperLanes(tr.jumpers);
  const byCell = new Map();
  tr.jumpers.forEach((j, i) => {
    if (!j.path) return;
    new Set(j.path.map(p => p.x + '|' + p.y)).forEach(k => {
      if (!byCell.has(k)) byCell.set(k, []);
      byCell.get(k).push(i);
    });
  });
  byCell.forEach((cell, k) => {
    for (let a = 0; a < cell.length; a++) for (let b = a + 1; b < cell.length; b++) {
      assert.notEqual(lanes[cell[a]], lanes[cell[b]], `${label}: los cables ${cell[a]} y ${cell[b]} comparten la celda ${k} con el mismo carril`);
    }
  });
  tr.jumpers.forEach((j, i) => {
    const d = jr.routedPathD(j, lanes[i]);
    if (!d || !j.a.hole) return;
    const m = /^M([-\d.]+),([-\d.]+)/.exec(d);
    if (!m) return;
    const off = Math.hypot(+m[1] - geo.X(j.a.hole.x), +m[2] - geo.Y(j.a.hole.y));
    assert.ok(off <= 4.5, `${label}: el cable ${i} arranca a ${off.toFixed(1)}px de su hueco`);
  });
  return tr.jumpers.length;
}

/* Las patas de un componente entran por el borde de su cuerpo que les queda
   más cerca: la de la izquierda por el borde izquierdo y la de la derecha
   por el derecho. Cuando el dibujo las mandaba al borde contrario las dos
   se cruzaban por dentro de la carcasa —normalmente tapado— y en cuanto una
   tenía que esquivar un obstáculo salía a la luz: la pata aparecía bajando
   por la fila de agujeros y entrando por el otro extremo del cuerpo (SW_L
   del medidor de desfase con la densidad al 95 %).
   Se comprueba en los componentes de dos patas: ningún tramo horizontal de
   una pata puede recorrer más de media distancia entre las dos patas, porque
   eso ya es pasarse del centro del cuerpo. */
function checkLeadsEnterTheirOwnEdge(page, label) {
  const svg = page.get('svg').innerHTML;
  svg.split('<g data-comp="').slice(1).forEach(chunk => {
    const ref = chunk.slice(0, chunk.indexOf('"'));
    const leads = [...chunk.matchAll(/<path class="pin-lead" d="([^"]+)"/g)].map(m => {
      const n = m[1].match(/-?\d+(?:\.\d+)?/g).map(Number);
      const pts = [];
      for (let i = 0; i + 1 < n.length; i += 2) pts.push({ x: n[i], y: n[i + 1] });
      return pts;
    });
    if (leads.length !== 2) return;
    const span = Math.abs(leads[0][0].x - leads[1][0].x);
    if (span < 1) return;
    leads.forEach((pts, k) => {
      for (let i = 1; i < pts.length; i++) {
        if (Math.abs(pts[i].y - pts[i - 1].y) > 0.01) continue;
        const run = Math.abs(pts[i].x - pts[i - 1].x);
        assert.ok(run <= span / 2 + 4,
          `${label}: la pata ${k} de ${ref} recorre ${run.toFixed(0)}px en horizontal, más de media distancia entre patas (${(span / 2).toFixed(0)}px): está entrando por el borde contrario del cuerpo`);
      }
    });
  });
}

/* Perchero de progreso. La suite se colgó más de una vez sin decir dónde:
   con esto, el vigilante de abajo nombra el último paso alcanzado. */
let paso = 'arranque';
const pasoA = nombre => { paso = nombre; };

async function run() {
  assert.equal(typeof vm.SourceTextModule, 'function', 'Run with --experimental-vm-modules');
  pasoA('editor vacío');
  const editor = await loadPage('editor');
  assert.equal(editor.state.comps.length, 0);
  assert.deepEqual(editor.saved('wireboard.netlist.v1'), { components: [], nets: {} });

  editor.click('miExample');
  assert.equal(editor.state.comps.length, 3);
  assert.equal(editor.state.wires.length, 3);
  assert.equal(Object.keys(editor.saved('wireboard.netlist.v1').nets).length, 3);
  assert.match(editor.get('svg').innerHTML, /data-comp="c2"/);
  const example = [...editor.storage];

  editor.state.sel = { type: 'comp', id: 'c2' };
  editor.click('btnRotate');
  assert.equal(editor.state.comps.find(c => c.id === 'c2').rot, 1);
  for (const [id, value] of [['rb1', 'verde'], ['rb2', 'rojo'], ['rb3', 'marron'], ['rb4', 'oro']]) {
    editor.get(id).value = value;
  }
  editor.get('rb1').fire('change');
  assert.equal(editor.saved('wireboard.netlist.v1').components.find(c => c.ref === 'R1').bands.d1, 'verde');

  /* El panel de la resistencia sale SOLO al seleccionar una ya colocada.
     Elegir la herramienta para colocar una nueva no lo abre (salía solo
     por ir a poner una) y recién colocada tampoco: se abre al tocarla. */
  const act = editor.module('actions');
  const settings = editor.module('component-settings');
  const resAntes = editor.state.comps.filter(c => c.type === 'resistor').length;
  editor.state.sel = null;
  act.setTool('resistor');
  assert.equal(editor.get('resPanel').hidden, true, 'elegir la herramienta no abre el panel');
  assert.equal(settings.currentResTarget(), null, 'la herramienta no es objetivo del panel');
  act.place({ x: 40, y: 40 });
  assert.equal(editor.get('resPanel').hidden, true, 'colocarla tampoco lo abre');
  const nueva = editor.state.comps.filter(c => c.type === 'resistor').pop();
  editor.state.sel = { type: 'comp', id: nueva.id };
  act.setTool('select');
  assert.equal(editor.get('resPanel').hidden, false, 'seleccionar una colocada sí lo abre');
  assert.equal(settings.currentResTarget().c, nueva);

  /* Y arriba de las bandas se puede escribir el valor a mano: las bandas
     se rellenan solas, el guardado va detrás y lo ilegible se marca. */
  editor.get('resInput').value = '14000';
  editor.get('resInput').fire('input');
  assert.equal(editor.get('rb1').value, 'marron', '14000 → banda 1');
  assert.equal(editor.get('rb2').value, 'amarillo', '14000 → banda 2');
  assert.equal(editor.get('rb3').value, 'naranja', '14000 → multiplicador');
  assert.equal(nueva.bands.mult, 'naranja', 'las bandas llegan al componente');
  assert.match(editor.get('resValue').textContent, /14 kΩ/);
  assert.equal(editor.saved('wireboard.netlist.v1').components.find(c => c.ref === nueva.ref).bands.mult, 'naranja');
  editor.get('resInput').value = 'no vale';
  editor.get('resInput').fire('input');
  assert.equal(editor.get('resInput').classList.contains('bad'), true, 'un valor ilegible se marca');
  assert.equal(nueva.bands.mult, 'naranja', 'y no toca las bandas');
  editor.get('resInput').value = '145';
  editor.get('resInput').fire('change');
  assert.equal(editor.get('resInput').value, '150 Ω', 'al salir se normaliza al valor que dan las bandas');
  editor.state.sel = { type: 'comp', id: nueva.id };
  act.deleteSel();
  editor.state.sel = { type: 'comp', id: 'c2' };
  assert.equal(editor.state.comps.filter(c => c.type === 'resistor').length, resAntes, 'el esquema se queda como estaba');

  /* El header ICSP del Arduino va ARRIBA, CENTRADO y ENTERO dentro del
     cuerpo verde (bajado hasta apoyarse en el encapsulado, ya no flota por
     encima), y las seis bocas del dibujo caen justo en sus pines. */
  const comps = editor.module('components');
  const icsp = comps.DEFS.mcu.pins.filter(p => p.n.indexOf('ICSP') === 0);
  assert.equal(icsp.length, 6, 'el Arduino tiene los seis pines del ICSP');
  const icspCols = [...new Set(icsp.map(p => p.x))].sort((a, b) => a - b);
  const icspRows = [...new Set(icsp.map(p => p.y))].sort((a, b) => a - b);
  /* Se comparan como texto: las constantes viven en el contexto de la
     página y los arrays del test en el de Node, y `deepStrictEqual`
     distingue los dos prototipos. */
  const asText = a => a.slice().sort((x, y) => x - y).join(',');
  assert.equal(asText(icspCols), asText(comps.MCU_ICSP_COLS));
  assert.equal(asText(icspRows), asText(comps.MCU_ICSP_ROWS));
  assert.equal(icspCols[0] + icspCols[1], 0, 'las columnas del ICSP van centradas');
  /* El bloque negro se apoya ENTERO sobre el cuerpo verde del Arduino
     (cuerpo: x −92..92, y −372..372), pegado a su borde de arriba. */
  const B = comps.MCU_ICSP_BOX;
  assert.ok(B.y > -372, 'el bloque del ICSP baja hasta apoyarse en el cuerpo, no flota');
  assert.ok(B.x > -92 && B.x + B.w < 92 && B.y + B.h < 372,
    'el bloque del ICSP cabe entero sobre el encapsulado verde');
  const mcuSVG = comps.mcuSymbolSVG();
  icsp.forEach(p => {
    assert.ok(mcuSVG.indexOf(`<circle cx="${p.x * 20}" cy="${p.y * 20}"`) >= 0,
      `el dibujo tiene una boca en (${p.x * 20}, ${p.y * 20})`);
    /* La boca, con su radio, y la etiqueta (10 px por encima) caen dentro. */
    assert.ok(p.y * 20 - 4 >= B.y && p.y * 20 + 4 <= B.y + B.h, `la boca ${p.n} cae dentro del bloque`);
    assert.ok(p.y * 20 - 20 >= B.y, `la etiqueta de ${p.n} cae dentro del bloque`);
    assert.ok(Math.abs(p.x * 20) + 4 <= B.w / 2, `la boca ${p.n} cae dentro del bloque a lo ancho`);
  });

  /* El cable manda sobre la silueta: se pinta DESPUÉS de los símbolos.
     Al revés, el tramo que entra en el cuerpo relleno del Arduino —el ICSP
     vive dentro del encapsulado— quedaba tapado por debajo y no se veía.
     Los pines siguen pintándose los últimos, sobre el cable. */
  const canvas = editor.get('svg').innerHTML;
  assert.ok(canvas.lastIndexOf('data-comp="') < canvas.indexOf('data-wire="'),
    'los cables del esquema se dibujan por encima de los componentes');
  assert.ok(canvas.indexOf('data-wire="') < canvas.lastIndexOf('class="pin'),
    'los pines siguen pintándose por encima de los cables');

  editor.click('btnDelete');
  assert.equal(editor.state.comps.length, 2);
  assert.equal(editor.saved('wireboard.netlist.v1').components.length, 2);

  editor.module('actions').setTool('wire');
  const beforeWires = editor.state.wires.length;
  editor.module('wiring').wireClick({ x: 50, y: 10 });
  editor.module('wiring').wireClick({ x: 55, y: 15 });
  editor.module('wiring').finishDraft();
  assert.equal(editor.state.wires.length, beforeWires + 1);
  assert.equal(editor.saved('wireboard.v1').wires.length, beforeWires + 1);
  assert.equal(editor.state.draft, null);

  editor.click('miPhaseMeter');
  const phase = [...editor.storage];
  const restored = await loadPage('editor', phase);
  assert.equal(restored.get('svg').innerHTML, editor.get('svg').innerHTML);
  assert.deepEqual(restored.saved('wireboard.netlist.v1'), editor.saved('wireboard.netlist.v1'));

  /* Menú Archivo: el armazón desplegable se abre y se cierra con su
     botón. Se busca con el selector compuesto que usa js/dropdown.js. */
  const filePop = editor.get('#fileMenu [data-dd-pop]');
  assert.equal(filePop.hidden, true);
  editor.get('#fileMenu [data-dd-btn]').fire('click');
  assert.equal(filePop.hidden, false, 'el menú Archivo se despliega');
  editor.get('#fileMenu [data-dd-btn]').fire('click');
  assert.equal(filePop.hidden, true, 'el mismo botón lo vuelve a cerrar');

  /* Seleccionar nunca deja el lienzo sin herramienta: su botón y la tecla
     V seleccionan SIEMPRE. Antes se alternaban y dejar la herramienta en
     `null` hacía que después no se pudiera seleccionar nada («toco un
     componente y no se selecciona»). Cable y los componentes sí se apagan
     al repetirlos y vuelven a Seleccionar. */
  const actions = editor.module('actions');
  actions.setTool('select');
  assert.equal(editor.state.tool, 'select');
  actions.toggleTool('select');
  assert.equal(editor.state.tool, 'select', 'volver a pulsar Seleccionar sigue seleccionando');
  assert.match(editor.get('hint').textContent, /Arrastra para mover/);
  editor.get('window').fire('keydown', { key: 'v' });
  assert.equal(editor.state.tool, 'select', 'la V también selecciona');
  editor.get('window').fire('keydown', { key: 'v' });
  assert.equal(editor.state.tool, 'select', 'y otra vez sigue seleccionando');
  assert.equal(editor.state.tool === null, false, 'Seleccionar no deja el lienzo sin herramienta');
  actions.setTool('wire');
  editor.get('window').fire('keydown', { key: 'v' });
  assert.equal(editor.state.tool, 'select', 'desde otra herramienta la V enciende Seleccionar');
  editor.get('window').fire('keydown', { key: 'w' });
  assert.equal(editor.state.tool, 'wire', 'la W enciende Cable');
  editor.get('window').fire('keydown', { key: 'w' });
  assert.equal(editor.state.tool, 'select', 'volver a pulsar W apaga Cable y vuelve a Seleccionar');
  actions.toggleTool('wire');
  assert.equal(editor.state.tool, 'wire', 'el botón Cable enciende la herramienta');
  actions.toggleTool('wire');
  assert.equal(editor.state.tool, 'select', 'y el mismo botón la apaga');
  actions.setTool('select');

  /* Las cuatro lupas del esquema: acercar, alejar, ajustar y zoom a una
     zona. La cuarta enciende un modo de un solo uso: el lienzo deja de
     editar hasta que se elige el recuadro (o se cancela con Esc). */
  const vp = editor.module('viewport');
  assert.equal(editor.state.zoomMode, false);
  vp.setZoomMode(true);
  assert.equal(editor.state.zoomMode, true);
  assert.equal(editor.get('zoomArea').classList.contains('on'), true, 'la lupa de zona se marca');
  assert.equal(editor.get('html').classList.contains('bw-zooming'), true, 'el lienzo pasa a cursor de cruz');
  actions.setTool('wire');
  assert.equal(editor.state.zoomMode, false, 'elegir herramienta sale del modo zona');
  assert.equal(editor.get('html').classList.contains('bw-zooming'), false);
  actions.setTool('select');
  const widthOf = s => Number(String(s).split(' ')[2]);
  const vbBefore = editor.get('svg').getAttribute('viewBox');
  assert.equal(vp.zoomToViewRect(100, 100, 400, 400), true, 'la zona elegida encaja');
  const vbAfter = editor.get('svg').getAttribute('viewBox');
  assert.notEqual(vbAfter, vbBefore, 'la zona elegida cambia el encuadre');
  assert.ok(widthOf(vbAfter) < widthOf(vbBefore), 'el encuadre se acerca de verdad');
  assert.equal(vp.zoomToViewRect(10, 10, 10, 10), false, 'un rectángulo sin área se rechaza');
  assert.equal(editor.get('svg').getAttribute('viewBox'), vbAfter, 'y no toca el encuadre');
  assert.equal(vp.zoomToViewRect(40, 40, 400, 400), true);
  vp.resetView();

  /* El lazo de selección también coge los cables, y se pueden borrar. */
  const G = editor.module('config').G;
  const svgEl = editor.get('svg');
  const allX = editor.state.comps.map(c => c.x).concat(...editor.state.wires.map(w => w.pts.map(p => p.x)));
  const allY = editor.state.comps.map(c => c.y).concat(...editor.state.wires.map(w => w.pts.map(p => p.y)));
  const wireIds = new Set(editor.state.wires.map(w => w.id));
  assert.ok(wireIds.size > 0, 'el ejemplo trae cables');
  svgEl.fire('mousedown', { button: 0, clientX: (Math.min(...allX) - 1) * G, clientY: (Math.min(...allY) - 1) * G, target: svgEl });
  svgEl.fire('mousemove', { clientX: (Math.max(...allX) + 1) * G, clientY: (Math.max(...allY) + 1) * G, target: svgEl });
  editor.get('window').fire('mouseup');
  const pickedWires = [...editor.state.multiSel].filter(id => wireIds.has(id));
  assert.equal(editor.state.multiSel.size, editor.state.comps.length + editor.state.wires.length,
    'todo lo que cae dentro del recuadro queda seleccionado');
  assert.equal(pickedWires.length, editor.state.wires.length, 'el lazo también selecciona los cables');
  actions.deleteSel();
  assert.equal(editor.state.comps.length, 0, 'Supr borra los componentes del lazo');
  assert.equal(editor.state.wires.length, 0, 'Supr borra también los cables del lazo');
  assert.equal(editor.saved('wireboard.v1').wires.length, 0, 'y el guardado se queda sin cables');

  /* La ayuda «Arrastra componentes o cables…» se quita con su × y la
     preferencia se recuerda entre recargas. */
  editor.click('statusbarClose');
  assert.equal(editor.get('statusbar').style.display, 'none');
  assert.equal(editor.storage.get('wireboard.editorStatusbarHidden.v1'), '1');
  const barHidden = await loadPage('editor', [...editor.storage]);
  assert.equal(barHidden.get('statusbar').style.display, 'none', 'la barra sigue oculta al recargar');
  editor.context.localStorage.removeItem('wireboard.editorStatusbarHidden.v1');

  /* ---------- Nodos del dibujo (el puntito) ----------
     Un nodo marca dónde confluyen MÁS DE DOS cables: tres o más extremos
     en el mismo punto, o un extremo que muere sobre la malla de otro
     (una T, que también son tres ramas). Dos cables en recodo y un cruce
     sin extremos NO llevan puntito, y cada nodo se dibuja UNA sola vez. */
  const setWires = list => { editor.state.comps = []; editor.state.wires = list; editor.module('actions').refresh(); };
  const juncCount = () => (editor.get('svg').innerHTML.match(/class="junc"/g) || []).length;

  setWires([
    { id: 'j1', pts: [{ x: 10, y: 20 }, { x: 20, y: 20 }] },
    { id: 'j2', pts: [{ x: 30, y: 20 }, { x: 20, y: 20 }] },
    { id: 'j3', pts: [{ x: 20, y: 10 }, { x: 20, y: 20 }] }
  ]);
  assert.equal(editor.state.A.junctions.length, 1, 'tres cables en un punto = un solo nodo');
  assert.deepEqual(editor.state.A.junctions[0].p, { x: 20, y: 20 });
  assert.equal(juncCount(), 1, 'y se dibuja un puntito, no tres encima del mismo punto');

  setWires([
    { id: 'j1', pts: [{ x: 10, y: 20 }, { x: 30, y: 20 }] },
    { id: 'j2', pts: [{ x: 20, y: 10 }, { x: 20, y: 20 }] }
  ]);
  assert.equal(juncCount(), 1, 'un cable que muere sobre otro (T) también es nodo');

  setWires([
    { id: 'j1', pts: [{ x: 10, y: 20 }, { x: 20, y: 20 }] },
    { id: 'j2', pts: [{ x: 20, y: 20 }, { x: 20, y: 30 }] }
  ]);
  assert.equal(juncCount(), 0, 'dos cables en recodo no llevan puntito');

  setWires([
    { id: 'j1', pts: [{ x: 10, y: 20 }, { x: 30, y: 20 }] },
    { id: 'j2', pts: [{ x: 20, y: 10 }, { x: 20, y: 30 }] }
  ]);
  assert.equal(juncCount(), 0, 'un cruce sin extremos no es un nodo');
  assert.equal(editor.state.A.dangling.length, 4, 'y sus cuatro extremos quedan sueltos');

  /* ---------- Tierra: símbolo de referencia ----------
     Se coloca, se mueve, se rota y se guarda como cualquier componente,
     pero no tiene pines y NO entra en el netlist: el traductor no la
     conoce (no está en su tabla) y la reclamaría como componente sin
     montar en la placa. */
  editor.state.comps = []; editor.state.wires = [];
  const DEFS = editor.module('components').DEFS;
  assert.equal(DEFS.gnd.decorative, true, 'la tierra se declara de referencia');
  assert.equal(DEFS.gnd.pins.length, 0, 'la tierra no tiene pines');
  actions.setTool('gnd');
  actions.place({ x: 12, y: 20 });
  assert.equal(editor.state.comps.length, 1, 'la tierra se coloca en la cuadrícula');
  assert.equal(editor.state.comps[0].type, 'gnd');
  assert.match(editor.get('svg').innerHTML, /data-comp="c\d+"/, 'la tierra se dibuja en el lienzo');
  assert.equal(editor.state.A.pins.length, 0, 'la tierra no aporta pines');
  assert.equal(editor.saved('wireboard.netlist.v1').components.length, 0, 'y no aparece en el netlist guardado');
  assert.equal(editor.state.A.notes.filter(n => n.k === 'warn' || n.k === 'err').length, 0, 'la tierra no genera avisos');
  editor.module('palette').renderPalette();
  assert.match(editor.get('paletteBody').innerHTML, /data-tool="gnd"/, 'la tierra está en la paleta');
  assert.match(editor.get('paletteBody').innerHTML, /Referencia/, 'con su propio grupo');
  actions.setTool('select');
  editor.state.comps = []; editor.state.wires = []; editor.module('actions').refresh();

  /* Ejemplo nuevo: divisor de tensión. Debe dar tres redes limpias
     (V+, nudo de salida y masa) y ningún aviso eléctrico. */
  editor.click('miDivider');
  assert.equal(editor.state.comps.length, 3);
  assert.equal(editor.state.wires.length, 3);
  assert.equal(editor.state.comps.map(c => c.ref).join(','), 'BT1,R1,R2');
  const divNet = editor.saved('wireboard.netlist.v1');
  assert.equal(Object.keys(divNet.nets).length, 3, 'el divisor tiene 3 redes');
  const pinsOf = ref => divNet.components.find(c => c.ref === ref).pins;
  assert.ok(pinsOf('R1')['2'], 'la pata baja de R1 está conectada');
  assert.equal(pinsOf('R1')['2'], pinsOf('R2')['1'], 'R1.2 y R2.1 forman el nudo de salida');
  assert.equal(pinsOf('BT1')['+'], pinsOf('R1')['1'], 'el + de la pila alimenta R1');
  assert.equal(pinsOf('BT1')['-'], pinsOf('R2')['2'], 'la masa cierra por R2');
  const divWarn = editor.state.A.notes.filter(n => n.k === 'warn' || n.k === 'err');
  assert.equal(divWarn.length, 0, 'el divisor no debe dar avisos: ' + JSON.stringify(divWarn));

  editor.module('persistence').importSchematic(fs.readFileSync(path.join(root, 'esquema1.json'), 'utf8'));
  assert.ok(editor.state.comps.length > 0);
  assert.equal(editor.saved('wireboard.v1').comps.length, editor.state.comps.length);
  editor.click('btnClear');
  editor.click('btnClear');
  assert.deepEqual(editor.saved('wireboard.netlist.v1'), { components: [], nets: {} });
  console.log('ok - editor modules, actions, netlist, settings and persistence');
  pasoA('placa vacía');

  const emptyBoard = await loadPage('protoboard');
  assert.equal(emptyBoard.state.lastTranslation.placements.length, 0);
  /* Sin circuito no se pinta texto encima de la placa: sale el anuncio
     de la esquina, que además se puede quitar con su ×. */
  assert.ok(!/empty-msg/.test(emptyBoard.get('svg').innerHTML), 'la placa no lleva texto encima');
  assert.equal(emptyBoard.get('emptyNotice').style.display, 'block', 'sale el anuncio de vacía');
  emptyBoard.click('emptyNoticeClose');
  assert.equal(emptyBoard.state.emptyNoticeDismissed, true, 'la × marca el anuncio como cerrado');
  assert.equal(emptyBoard.get('emptyNotice').style.display, 'none');
  emptyBoard.module('rendering').build();
  assert.equal(emptyBoard.get('emptyNotice').style.display, 'none', 'no vuelve a salir mientras siga vacía');
  for (const [label, stored] of [['example', example], ['phase meter', phase]]) {
    pasoA('placa · ' + label);
    const board = await loadPage('protoboard', stored);
    const full = board.get('translationJson').textContent;
    assert.ok(board.state.lastTranslation.placements.length > 0);
    const jumperCount = checkAssemblyInvariants(board, label);
    board.click('btnGuide');
    assert.equal(board.state.guideStep, 0);
    const count = board.state.guideSteps.length;
    assert.ok(count > 1);
    for (let i = 1; i < count; i++) {
      board.click('guideNext');
      assert.equal(board.state.guideStep, i);
    }
    assert.equal(board.get('guideNext').disabled, true);
    board.click('guideExit');
    assert.equal(board.state.guideStep, null);
    assert.equal(board.get('translationJson').textContent, full);

    board.get('rails').checked = false;
    board.get('rails').fire('change');
    /* El tamaño ya solo se cambia desde el menú «Tamaño»: la barra no
       tiene botones − / + ni campo «Cols». Aquí se usa el + del submenú
       «Personalizada», que es el mismo camino. */
    board.module('configuration').getSizePicker().select('custom');
    board.click('#sizePick [data-size-plus]');
    const config = board.saved('wireboard.boardConfig.v1');
    assert.equal(config.rails, false);
    assert.equal(config.cols, 64);
    assert.equal(config.layoutRows, 1);
    assert.equal(config.layoutCols, 1);
    const reload = await loadPage('protoboard', [...board.storage]);
    assert.equal(reload.state.cols, 64);
    assert.equal(reload.state.rails, false);
    assert.equal(reload.get('translationJson').textContent, board.get('translationJson').textContent);
    reload.context.localStorage.setItem('wireboard.boardConfig.v1', JSON.stringify({ cols: 40, rails: true, balanceDensity: 0.35, densityV: 10 }));
    reload.get('window').fire('storage', { key: 'wireboard.boardConfig.v1' });
    assert.equal(reload.state.board.cols, 40);
    assert.equal(reload.state.board.rails, true);
    assert.equal(reload.state.balanceDensity, 0.35);
    /* Una configuración guardada con la densidad VIEJA (sin `densityV`): el
       60 % de entonces era el montaje compacto, que ahora es el 10 %. Por
       encima del 60 % el significado no cambió y se respeta. */
    reload.context.localStorage.setItem('wireboard.boardConfig.v1', JSON.stringify({ cols: 40, rails: true, balanceDensity: 0.6 }));
    reload.get('window').fire('storage', { key: 'wireboard.boardConfig.v1' });
    assert.equal(reload.state.balanceDensity, 0.1, 'el 60 % viejo pasa a 10 %');
    reload.context.localStorage.setItem('wireboard.boardConfig.v1', JSON.stringify({ cols: 40, rails: true, balanceDensity: 0.8 }));
    reload.get('window').fire('storage', { key: 'wireboard.boardConfig.v1' });
    assert.equal(reload.state.balanceDensity, 0.8, 'el 80 % viejo se respeta');
    reload.context.localStorage.setItem('wireboard.netlist.v1', JSON.stringify({ components: [], nets: {} }));
    reload.get('window').fire('storage', { key: 'wireboard.netlist.v1' });
    assert.equal(reload.state.lastTranslation.placements.length, 0);

    /* Protoboards modulares: el selector visual fija filas × columnas de
       una vez. El origen es la casilla INFERIOR IZQUIERDA (1 × 1) y la
       selección crece a la derecha (columnas) y hacia arriba (filas). */
    const mp = reload.module('module-picker');
    const dim = (vr, vc) => { const s = mp.cellSize(vr, vc); return s.rows + 'x' + s.cols; };
    assert.equal(dim(2, 0), '1x1', 'la casilla inferior izquierda es 1 × 1');
    assert.equal(dim(2, 2), '1x3', 'la fila de abajo crece solo en columnas');
    assert.equal(dim(0, 0), '3x1', 'la columna izquierda crece solo en filas');
    assert.equal(dim(0, 2), '3x3');
    assert.equal(mp.sizeLabel(2, 2), '2 × 2', 'la etiqueta es ancho × alto, como Word');
    assert.equal(mp.sizeLabel(1, 3), '3 × 1');
    assert.ok(mp.cellInRect(2, 0, 1, 1), 'el origen siempre entra en la selección');
    assert.ok(mp.cellInRect(1, 1, 2, 2));
    assert.ok(!mp.cellInRect(2, 1, 1, 1), 'una casilla fuera del rectángulo no se ilumina');
    assert.ok(!mp.cellInRect(0, 0, 2, 2));
    assert.equal(reload.module('board').modulesRect(9, 9).length, 9, 'la rejilla nunca pasa de 3 × 3');

    /* Desde IF-04 (plan 09) la cuadrícula de placas vive DENTRO del panel
       «Placa», con el tamaño y los rieles: ya no hay un desplegable aparte
       de «Módulos». Se comprueba que está ahí y que el panel se abre y se
       cierra con su botón, que es el armazón compartido. */
    assert.ok(reload.get('#sizePick [data-mod-grid]'), 'la cuadrícula de placas está en el panel «Placa»');
    assert.ok(reload.get('#sizePick [data-mod-val]'), 'con su cifra dentro del panel');
    assert.equal(reload.get('#sizePick [data-dd-pop]').hidden, true, 'el panel empieza cerrado');
    /* Abrir y cerrar el panel se prueba en Chrome (`t-barra`, `t-a11y`):
       aquí basta con que la cuadrícula esté donde tiene que estar. */

    const cfg = reload.module('configuration');

    /* Menú «Tamaño»: cuatro medidas reales y «Personalizada». Fija las
       columnas (los puntos por placa) por el mismo camino que los botones
       − / +, así que no toca el ruteo, el netlist ni el montaje. */
    const bs = reload.module('board-size');
    assert.equal(bs.BOARD_PRESETS.map(p => p.cols).join(','), '17,30,63,126', 'Mini, Mediana, Estándar y Grande');
    assert.equal(bs.presetForCols(17), 'mini');
    assert.equal(bs.presetForCols(30), 'medium');
    assert.equal(bs.presetForCols(63), 'standard');
    assert.equal(bs.presetForCols(126), 'large');
    assert.equal(bs.presetForCols(44), 'custom', 'una medida escrita a mano es Personalizada');
    assert.equal(bs.presetById('large').pts, '1660+ pts');
    const sizePop = reload.get('#sizePick [data-dd-pop]');
    assert.equal(sizePop.hidden, true);
    reload.get('#sizePick [data-dd-btn]').fire('click');
    assert.equal(sizePop.hidden, false, 'el selector de tamaño se despliega');
    reload.get('#sizePick [data-dd-btn]').fire('click');
    assert.equal(sizePop.hidden, true, 'el mismo botón lo vuelve a cerrar');
    const sizeMenu = cfg.getSizePicker();
    assert.ok(sizeMenu, 'el menú de tamaño está montado sobre el marcado real');
    assert.equal(sizeMenu.items.length, bs.BOARD_PRESETS.length + 1, 'cuatro presets y Personalizada');
    sizeMenu.select('medium');
    assert.equal(reload.state.cols, 30, 'Mediana son 30 columnas');
    assert.equal(reload.saved('wireboard.boardConfig.v1').cols, 30);
    sizeMenu.select('mini');
    assert.equal(reload.state.cols, 17, 'Mini son 17 columnas');
    sizeMenu.select('large');
    assert.equal(reload.state.cols, 126, 'Grande son 126 columnas');
    assert.equal(reload.state.board.cols, reload.state.cols * reload.state.modules.length, 'el tablero se reconstruye con la nueva medida');
    sizeMenu.select('standard');
    assert.equal(reload.state.cols, 63, 'Estándar vuelve a las 63 columnas de siempre');
    assert.equal(bs.presetForCols(reload.state.cols), 'standard');
    cfg.setBoardSize(999);
    assert.equal(reload.state.cols, 150, 'la medida personalizada se recorta a 150');
    assert.equal(reload.get('#sizePick').getAttribute('data-cols'), '150', 'el menú publica la misma cifra que el estado');
    cfg.setBoardSize(63);

    /* «Personalizada» despliega su propia página DENTRO del menú: el
       campo de columnas con sus − / + y una vuelta atrás. */
    const customPage = reload.get('#sizePick [data-size-custom]');
    const sizeList = reload.get('#sizePick [data-size-list]');
    assert.equal(sizeMenu.isCustomVisible(), false, 'el submenú arranca recogido');
    sizeMenu.open();
    assert.equal(sizePop.hidden, false, 'el menú se despliega');
    sizeMenu.select('custom');
    assert.equal(sizeMenu.isCustomVisible(), true, 'Personalizada abre el submenú');
    assert.equal(sizeList.hidden, true, 'y esconde la lista de medidas');
    assert.equal(sizePop.hidden, false, 'el submenú no cierra el menú');
    assert.equal(reload.get('#sizePick [data-size-cols]').value, 63, 'el campo trae las columnas actuales');
    assert.equal(reload.state.cols, 63, 'abrir el submenú no cambia la medida');
    reload.click('#sizePick [data-size-plus]');
    assert.equal(reload.state.cols, 64, 'el + del submenú suma una columna');
    assert.equal(reload.get('#sizePick').getAttribute('data-cols'), '64', 'y el menú publica la misma cifra');
    reload.click('#sizePick [data-size-minus]');
    assert.equal(reload.state.cols, 63, 'el − del submenú resta una columna');
    const colsInput = reload.get('#sizePick [data-size-cols]');
    colsInput.value = '45';
    colsInput.fire('change');
    assert.equal(reload.state.cols, 45, 'escribir a mano fija la medida');
    assert.equal(bs.presetForCols(reload.state.cols), 'custom', 'una medida escrita a mano es Personalizada');
    assert.equal(reload.get('#sizePick [data-dd-val]').textContent, 'Personalizada');
    reload.click('#sizePick [data-size-back]');
    assert.equal(sizeMenu.isCustomVisible(), false, 'la vuelta atrás recoge el submenú');
    assert.equal(sizeList.hidden, false, 'y devuelve la lista');
    sizeMenu.select('standard');
    assert.equal(sizePop.hidden, true, 'elegir un preset sí cierra el menú');
    assert.equal(reload.state.cols, 63, 'Estándar vuelve a las 63 columnas');
    cfg.setBoardSize(63);

    cfg.setModules(2, 1);
    assert.equal(reload.state.layoutRows, 2);
    assert.equal(reload.state.modules.length, 2);
    assert.equal(reload.state.board.cols, reload.state.cols * 2);
    assert.equal(reload.saved('wireboard.boardConfig.v1').layoutRows, 2);
    cfg.setModules(2, 2);
    assert.equal(reload.state.layoutCols, 2);
    assert.equal(reload.state.modules.length, 4);
    assert.equal(reload.saved('wireboard.boardConfig.v1').layoutCols, 2);
    cfg.setModules(1, 2);
    assert.equal(reload.state.layoutRows, 1);
    assert.equal(reload.state.modules.length, 2);
    cfg.setModules(1, 1);
    assert.equal(reload.state.layoutCols, 1);
    assert.equal(reload.state.modules.length, 1);
    cfg.setModules(0, 99);
    assert.equal(reload.state.layoutRows, 1, 'se recorta por abajo a 1');
    assert.equal(reload.state.layoutCols, 3, 'se recorta por arriba a 3');
    cfg.setModules(1, 1);
    assert.equal(reload.state.modules.length, 1);
    console.log(`ok - ${label}: 2D modules, ${count} guide steps, ${jumperCount} jumpers checked, modular boards, controls and storage events`);
  }

  /* El mando de Densidad: antes 10, 20 y 40 % daban exactamente el mismo
     tablero, porque el ancho objetivo se medía contra el tablero entero
     (`board.cols * densidad`) y el circuito compacto ya ocupaba más que
     eso, así que el bucle de balance salía a la primera. Ahora la mitad
     baja se mide desde el ancho compacto y cada paso hace algo.
     El medidor ya no es un circuito pequeño: con la ganancia del canal de
     corriente, la referencia de U4, la rama capacitiva y la grapa de las
     entradas son 42 componentes, y compactado ocupa el 68 % de un tablero
     de 63 columnas. Ahí la mitad baja del mando no tiene sitio para
     moverse, así que el mando se prueba en el tablero «Grande», que es
     donde este montaje cabe de verdad. */
  pasoA('mando de densidad');
  const dens = await loadPage('protoboard', phase);
  dens.module('configuration').setBoardSize(126);
  /* Con «Más fácil» (de serie) cada posición del mando busca el montaje más
     fácil a esa densidad: el reparto tiene que seguir creciendo con el mando.
     Se prueban TRES posiciones y no seis porque cada una lanza el recocido
     completo seis veces (base + cinco variantes con 1200 iteraciones): con
     las seis, esta suite se iba a 4 minutos y medio. El paso fino del mando
     lo comprueba el bloque de abajo, que recorre las seis posiciones con el
     algoritmo de siempre y cuesta una décima parte. */
  {
    const at = v => { dens.get('balance').value = String(v); dens.get('balance').fire('change'); return dens.state.lastTranslation.balance; };
    const easy = [10, 40, 95].map(v => Math.round(at(v).densityAfter * 100));
    assert.ok(easy.every((d, i) => !i || d > easy[i - 1]), 'más fácil: el reparto crece con el mando: ' + easy.join(' → '));
    assert.ok(easy[2] >= 90, 'más fácil: el 95 % sigue repartiendo por todo el tablero: ' + easy.join(' → '));
  }
  /* Las cifras exactas son las del algoritmo de siempre (sin «Más fácil»). */
  dens.state.easiest = false;
  const atBalance = v => {
    dens.get('balance').value = String(v);
    dens.get('balance').fire('change');
    return dens.state.lastTranslation.balance;
  };
  const bal10 = atBalance(10);
  const bal20 = atBalance(20);
  const bal40 = atBalance(40);
  const bal60 = atBalance(60);
  const bal80 = atBalance(80);
  const bal95 = atBalance(95);
  const after = [bal10, bal20, bal40, bal60, bal80, bal95].map(b => Math.round(b.densityAfter * 100));
  /* Traductor v10: el 10 % es el montaje compacto (no se separa nada) y
     cada paso del mando separa más, sin tramo muerto, hasta llenar la
     placa al 95 %. Antes el 10–60 % no hacía nada y al pasar del 60 % el
     ancho saltaba de golpe. */
  assert.ok(!bal10.applied, 'el 10 % es el montaje compacto');
  assert.equal(after[0], Math.round(bal10.densityBefore * 100), 'el 10 % se queda en el ancho compacto');
  assert.ok(after[0] < after[1] && after[1] < after[2] && after[2] < after[3] &&
    after[3] < after[4] && after[4] < after[5],
    'el reparto crece paso a paso con el mando: ' + after.join(' → '));
  assert.ok(after[5] >= 90, 'el 95 % reparte por todo el tablero: ' + after.join(' → '));
  assert.equal(Math.round(bal60.densityBefore * 100), Math.round(bal10.densityBefore * 100),
    'el ancho compacto no depende del mando');

  /* Con el mando al 95 % los componentes se reparten y algunos quedan con
     los cuerpos solapados: es donde salía a la luz el cruce de patas. */
  checkLeadsEnterTheirOwnEdge(dens, 'medidor al 95 %');
  dens.get('balance').value = '60';
  dens.get('balance').fire('change');
  checkLeadsEnterTheirOwnEdge(dens, 'medidor al 60 %');

  /* Un circuito diminuto (el ejemplo del esquema: tres componentes que
     comparten tiras). Con el traductor v10 el mando también lo separa —el
     optimizador abre el bloque y pone los cables que hagan falta— y lo
     que informa el panel tiene que ser la densidad REAL del montaje
     devuelto, medida aquí a mano sobre sus patas. */
  pasoA('circuito diminuto');
  const small = await loadPage('protoboard', example);
  small.get('balance').value = '60';
  small.get('balance').fire('change');
  const smallTr = small.state.lastTranslation;
  const smallBal = smallTr.balance;
  const xs = [];
  smallTr.placements.forEach(pl => {
    if (/^(battery|vsource|isource|vsource_ac|isource_ac)$/.test(pl.type) || pl.external) return;
    Object.values(pl.pins).forEach(h => { if (h && !h.rail) xs.push(h.col); });
  });
  const realW = Math.max(...xs) - Math.min(...xs) + 1;
  assert.equal(Math.round(smallBal.densityAfter * 100), Math.round(realW / small.state.cols * 100),
    'el panel informa de la densidad real del montaje devuelto');
  assert.ok(smallBal.densityAfter > smallBal.densityBefore, 'al 60 % hasta un circuito de tres piezas se separa');

  /* Ninguna de las tres páginas lleva ya su propio easter egg (el huevo
     se retiró del proyecto) ni los botones Centrar, Mano o zoomReset. */
  for (const file of ['index.html', 'protoboard.html', 'protoboard3d.html']) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.ok(!/easterEggBtn|easterEggOverlay|brand-egg|ee-overlay/.test(html),
      `${file} no lleva el easter egg retirado`);
    assert.ok(!/id="btnCenter"|id="btnPan"|id="zoomReset"/.test(html), `${file} ya no tiene Centrar, Mano ni zoomReset`);
    for (const id of ['zoomIn', 'zoomOut', 'zoomFit', 'zoomArea']) {
      assert.match(html, new RegExp(`id="${id}"`), `${file} tiene la lupa ${id}`);
    }
    if (file !== 'index.html') {
      assert.match(html, /data-size-custom/, `${file} lleva el submenú de Personalizada`);
      assert.match(html, /data-size-cols/, `${file} lleva el campo de columnas del submenú`);
      /* El tamaño vive SOLO en el menú «Tamaño»: la barra no vuelve a
         llevar el campo «Cols» ni sus botones − / +. */
      assert.ok(!/id="cols"/.test(html), `${file} ya no tiene el campo Cols en la barra`);
      assert.ok(!/id="minus"|id="plus"/.test(html), `${file} ya no tiene los botones − / + de columnas`);
    }
  }
  const cfg2d = fs.readFileSync(path.join(root, 'js', 'protoboard', 'configuration.js'), 'utf8');
  assert.ok(!/getElementById\('cols'\)|getElementById\('plus'\)|getElementById\('minus'\)/.test(cfg2d),
    'la vista 2D ya no busca los controles de columnas de la barra');
  assert.match(fs.readFileSync(path.join(root, 'js', 'protoboard', 'board-size.js'), 'utf8'),
    /data-cols/, 'el menú de tamaño publica la cifra viva en data-cols');
  const editorVp = fs.readFileSync(path.join(root, 'js', 'editor', 'viewport.js'), 'utf8');
  assert.ok(!/btnPan/.test(editorVp), 'el esquema ya no busca el botón Mano');
  assert.match(editorVp, /dblclick/, 'el modo mover se enciende con doble clic en el fondo');

  pasoA('fin');
  console.log('Module integration tests passed (simulated DOM; visual checks require a browser).');
}

/* Vigilante: si el bucle de eventos se queda sin trabajo y la suite no ha
   llegado al final, se avisa con el último paso en vez de esperar eternamente
   (un `await` sobre una promesa que nadie resuelve no lanza nunca).
   El tope es holgado a propósito: esta suite tarda minutos de verdad (el mando
   de densidad sobre una placa de 126 columnas es cálculo puro), así que un
   límite corto la mataría estando sana. */
const LIMITE_MS = Number(process.env.BW_TEST_LIMIT_MS || 900000);
const vigilante = setTimeout(() => {
  console.error('La suite no termina. Último paso alcanzado: «' + paso + '».');
  process.exit(1);
}, LIMITE_MS);
vigilante.unref();

run()
  .then(() => clearTimeout(vigilante))
  .catch(error => { console.error(error); process.exitCode = 1; });
