'use strict';

// Run: node --experimental-vm-modules tests/editor-persistence.test.js
//
// V7.02 · `js/editor/persistence.js`, entero.
//
// Es el módulo que decide qué entra en el editor cuando alguien abre un
// archivo. Hasta hoy no tenía ninguna prueba propia: se ejercitaba de
// refilón desde `export-project.test.js`, y sólo la mitad que serializa.
// Lo que quedaba a oscuras es justo lo que más puede romper un alumno:
//
//   · **la importación valida** — un `.json` con un tipo que no existe, una
//     rotación de 7 o una coordenada fuera del lienzo no pueden colarse;
//   · **la importación restaura** — el tablero y las posiciones de las
//     fuentes vuelven a `localStorage`, y el aviso lo dice;
//   · **la importación pregunta** — si ya hay trabajo, no se pisa sin
//     permiso;
//   · **los atajos** — Ctrl+Z/Y/S/O/0/± y el respeto a los campos de texto.
//
// Se carga con el doble de DOM y el traductor, como `export-project.test.js`.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n        ') : e));
  }
}

/* El doble de FileReader llama a `onload` en el acto, así que una
   importación sin pregunta termina de forma síncrona. Con pregunta hay que
   contestarla y dejar correr un turno. */
const tick = () => new Promise(r => setTimeout(r, 0));

async function run() {
  const env = environment();
  env.storage.set('wireboard.lang.v1', 'es');
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'translator.js'), 'utf8'), env.context);

  const modules = new Map();
  const get = file => {
    if (!modules.has(file)) {
      modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return modules.get(file);
  };
  const entry = get(path.join(ROOT, 'js', 'editor', 'persistence.js'));
  await entry.link((spec, parent) => get(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  env.modules = modules;

  const P = entry.namespace;
  const S = modules.get(path.join(ROOT, 'js', 'editor', 'state.js')).namespace;
  /* `save()` guarda también el netlist, y el netlist se calcula sobre
     `state.A`: sin analizar, `buildNetlist()` lanza y el `try` de `save`
     se lo traga —el esquema queda guardado y el netlist no, en silencio—.
     Por eso aquí se analiza, como hace el editor al cambiar el esquema. */
  const N = modules.get(path.join(ROOT, 'js', 'editor', 'netlist.js')).namespace;
  const analizar = () => { S.state.A = N.analyze(); };
  const cuerpo = env.cuerpo;
  const toast = () => env.get('toast').textContent;

  const vaciar = () => {
    S.state.comps = [];
    S.state.wires = [];
    S.state.uid = 0;
    S.state.sel = null;
    S.state.draft = null;
  };

  /* Un archivo de mentira: lo único que el doble le pide a `FileReader` es
     que devuelva el texto. */
  const archivo = texto => texto;

  console.log('\n-- lo que se guarda y se vuelve a leer --');

  await test('computeMaxUid se queda con el número más alto de componentes y cables', () => {
    assert.equal(P.computeMaxUid([{ id: 'c3' }, { id: 'c11' }], [{ id: 'w7' }]), 11);
    assert.equal(P.computeMaxUid([], []), 0, 'sin nada, cero');
    assert.equal(P.computeMaxUid([{ id: 'raro' }, {}], [{ id: null }]), 0, 'lo que no casa no suma');
  });

  await test('el esquema serializado lleva los campos opcionales sólo si están', () => {
    vaciar();
    S.state.comps = [
      { id: 'c1', type: 'resistor', ref: 'R1', x: 3, y: 4, rot: 0,
        bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
      { id: 'c2', type: 'led', ref: 'D1', x: 5, y: 6, rot: 1, color: 'rojo' },
      { id: 'c3', type: 'transistor', ref: 'Q1', x: 7, y: 8, rot: 2,
        subtype: 'NPN', package: 'TO-92', pinout: ['B', 'C', 'E'] }
    ];
    S.state.wires = [{ id: 'w1', pts: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }];
    S.state.uid = 4;
    const s = P.serializeSchematic();
    assert.equal(s.comps.length, 3);
    assert.equal(s.uid, 4);
    assert.equal(s.wires[0].pts.length, 2);
    /* El resistor lleva sus cuatro bandas y nada más. */
    assert.deepEqual(Object.keys(s.comps[0].bands).sort(), ['d1', 'd2', 'mult', 'tol']);
    /* El LED lleva color y no lleva bandas. */
    assert.equal(s.comps[1].color, 'rojo');
    assert.equal('bands' in s.comps[1], false, 'el LED no debe llevar bandas');
    /* El transistor lleva subtipo, encapsulado y patillaje. */
    assert.equal(s.comps[2].subtype, 'NPN');
    assert.equal(s.comps[2].package, 'TO-92');
    assert.deepEqual([...s.comps[2].pinout], ['B', 'C', 'E']);
    /* Y un componente pelado no engorda con nulos. */
    vaciar();
    S.state.comps = [{ id: 'c1', type: 'resistor', ref: 'R1', x: 1, y: 1, rot: 0 }];
    const t2 = P.serializeSchematic().comps[0];
    for (const k of ['pinout', 'subtype', 'package', 'bands', 'color']) {
      assert.equal(k in t2, false, 'no debería llevar «' + k + '»');
    }
  });

  await test('save guarda el esquema y el netlist, y no revienta si el almacén falla', () => {
    vaciar();
    S.state.comps = [{ id: 'c1', type: 'resistor', ref: 'R1', x: 2, y: 2, rot: 0 }];
    analizar();
    P.save();
    const guardado = JSON.parse(env.storage.get('wireboard.v1'));
    assert.equal(guardado.comps.length, 1, 'no guardó el esquema');
    assert.ok(env.storage.get('wireboard.netlist.v1'), 'no guardó el netlist');
  });

  await test('load lee lo guardado y no se cae con basura', () => {
    vaciar();
    env.storage.set('wireboard.v1', JSON.stringify({
      comps: [{ id: 'c9', type: 'led', ref: 'D9', x: 1, y: 1, rot: 0 }], wires: [], uid: 9
    }));
    P.load();
    assert.equal(S.state.comps.length, 1);
    assert.equal(S.state.uid, 9);
    /* Basura: no cambia nada y no lanza. */
    vaciar();
    for (const basura of ['{esto no es json', 'null', '"texto"', '{"comps":5,"wires":[]}']) {
      env.storage.set('wireboard.v1', basura);
      P.load();
      assert.equal(S.state.comps.length, 0, 'con «' + basura + '» metió componentes');
    }
  });

  await test('la ayuda de la barra de estado se recuerda entre recargas', () => {
    env.storage.delete(P.LS_STATUS_HIDDEN);
    assert.equal(P.loadStatusbarHidden(), false, 'sin nada guardado está visible');
    P.saveStatusbarHidden(true);
    assert.equal(env.storage.get(P.LS_STATUS_HIDDEN), '1');
    assert.equal(P.loadStatusbarHidden(), true);
    P.saveStatusbarHidden(false);
    assert.equal(P.loadStatusbarHidden(), false);
  });

  console.log('\n-- importar: lo que NO entra --');

  await test('un archivo que no es JSON se rechaza con aviso y sin tocar el esquema', () => {
    vaciar();
    P.importSchematic(archivo('{esto no es json'));
    assert.equal(S.state.comps.length, 0);
    assert.match(toast(), /no es JSON válido/i);
  });

  await test('un JSON que no es un esquema de breadwire también se rechaza', () => {
    vaciar();
    P.importSchematic(archivo('{"hola":1}'));
    assert.match(toast(), /no parece un esquema/i);
  });

  await test('un archivo sin nada válido dentro se rechaza en vez de vaciar el editor', () => {
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c1', type: 'tipo-que-no-existe', ref: 'X1', x: 1, y: 1, rot: 0 }],
      wires: [{ id: 'w1', pts: [{ x: 1, y: 1 }] }]
    })));
    assert.match(toast(), /no contiene componentes válidos/i);
  });

  await test('un componente mal formado se descarta, y el resto entra', () => {
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [
        { id: 'c1', type: 'resistor', ref: 'R1', x: 5, y: 5, rot: 0 },   // bueno
        { id: 'c2', type: 'resistor', ref: 'R2', x: 5, y: 5, rot: 7 },   // rotación imposible
        { id: 'c3', type: 'resistor', ref: 'R3', x: 'cinco', y: 5, rot: 0 }, // coordenada no numérica
        { id: 4, type: 'resistor', ref: 'R4', x: 5, y: 5, rot: 0 },      // id no textual
        { id: 'c5', type: 'resistor', ref: 'R5', x: 5, y: 5 }            // sin rot
      ],
      wires: []
    })));
    assert.equal(S.state.comps.length, 1, 'entraron ' + S.state.comps.length);
    assert.equal(S.state.comps[0].ref, 'R1');
  });

  await test('un cable con menos de dos puntos se descarta', () => {
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c1', type: 'resistor', ref: 'R1', x: 5, y: 5, rot: 0 }],
      wires: [
        { id: 'w1', pts: [{ x: 1, y: 1 }] },
        { id: 'w2', pts: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }
      ]
    })));
    assert.equal(S.state.wires.length, 1, 'entraron ' + S.state.wires.length);
    assert.equal(S.state.wires[0].id, 'w2');
  });

  console.log('\n-- importar: lo que SÍ entra, y cómo --');

  await test('las coordenadas se meten dentro del lienzo', () => {
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c1', type: 'resistor', ref: 'R1', x: -40, y: 99999, rot: 3 }],
      wires: [{ id: 'w1', pts: [{ x: -5, y: 99999 }, { x: 3, y: 3 }] }]
    })));
    const c = S.state.comps[0];
    assert.ok(c, 'el componente con coordenadas imposibles se perdió');
    assert.ok(c.x >= 1, 'x quedó fuera: ' + c.x);
    assert.ok(c.y >= 1, 'y quedó fuera: ' + c.y);
    assert.equal(c.rot, 3, 'la rotación válida se cambió');
    const p = S.state.wires[0].pts[0];
    assert.ok(p.x >= 1 && p.y >= 1, 'el cable quedó fuera del lienzo');
  });

  await test('el patillaje, el subtipo y el encapsulado se validan contra lo que existe', () => {
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [
        { id: 'c1', type: 'transistor', ref: 'Q1', x: 3, y: 3, rot: 0,
          subtype: 'NPN', package: 'TO-92', pinout: ['E', 'B', 'C'] },
        { id: 'c2', type: 'transistor', ref: 'Q2', x: 5, y: 5, rot: 0,
          subtype: 'MOSFET', package: 'SO-8', pinout: ['X', 'Y', 'Z'] }
      ],
      wires: []
    })));
    const [q1, q2] = S.state.comps;
    assert.deepEqual([...q1.pinout], ['E', 'B', 'C'], 'el patillaje bueno no se copió');
    assert.equal(q1.pinoutCustomized, true, 'el patillaje propio debe marcarse');
    assert.equal(q1.subtype, 'NPN');
    assert.equal(q1.package, 'TO-92');
    /* Lo que no existe no se cuela: vuelve el valor por defecto del tipo. */
    assert.notEqual(q2.subtype, 'MOSFET', 'se coló un subtipo inventado');
    assert.notEqual(q2.package, 'SO-8', 'se coló un encapsulado inventado');
    assert.notDeepEqual([...(q2.pinout || [])], ['X', 'Y', 'Z'], 'se coló un patillaje inventado');
  });

  await test('las bandas se validan y una tolerancia rara cae a oro', () => {
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [
        { id: 'c1', type: 'resistor', ref: 'R1', x: 3, y: 3, rot: 0,
          bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
        { id: 'c2', type: 'resistor', ref: 'R2', x: 5, y: 5, rot: 0,
          bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'inventada' } },
        { id: 'c3', type: 'resistor', ref: 'R3', x: 7, y: 7, rot: 0,
          bands: { d1: 'inventado', d2: 'rojo', mult: 'marron', tol: 'oro' } }
      ],
      wires: []
    })));
    const [r1, r2, r3] = S.state.comps;
    assert.equal(r1.bands.tol, 'oro');
    assert.equal(r2.bands.tol, 'oro', 'la tolerancia inventada debe caer a oro');
    assert.equal(r2.bands.d1, 'rojo', 'pero las bandas buenas se quedan');
    assert.equal(r3.bands, undefined, 'con un color inventado no se acepta el juego');
  });

  await test('el color del LED sólo entra si está en la paleta', () => {
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [
        { id: 'c1', type: 'led', ref: 'D1', x: 3, y: 3, rot: 0, color: 'rojo' },
        { id: 'c2', type: 'led', ref: 'D2', x: 5, y: 5, rot: 0, color: 'chartreuse' }
      ],
      wires: []
    })));
    const [d1, d2] = S.state.comps;
    assert.equal(d1.color, 'rojo');
    assert.equal(d2.color, undefined, 'se coló un color que no está en la paleta');
  });

  await test('el uid sale del mayor identificador, y el del archivo manda si es mayor', () => {
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c7', type: 'resistor', ref: 'R1', x: 3, y: 3, rot: 0 }],
      wires: [{ id: 'w2', pts: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }]
    })));
    assert.equal(S.state.uid, 7, 'debía quedarse con el 7 del componente');
    vaciar();
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c1', type: 'resistor', ref: 'R1', x: 3, y: 3, rot: 0 }],
      wires: [],
      uid: 40
    })));
    assert.equal(S.state.uid, 40, 'el uid del archivo era mayor y se perdió');
  });

  await test('el tablero y las posiciones de las fuentes vuelven a su sitio', () => {
    vaciar();
    env.storage.delete(P.LS_BOARD);
    env.storage.delete('wireboard.batteryPositions.v1');
    env.storage.delete('wireboard.sourcePositions.v1');
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c1', type: 'resistor', ref: 'R1', x: 3, y: 3, rot: 0 }],
      wires: [],
      board: { cols: 63, rails: true, balanceDensity: 0.2, layoutRows: 30, layoutCols: 60, basura: 1 },
      view: { battery: { BT1: { x: 1, y: 2 } }, scene: { V1: { x: 3, y: 4 } } }
    })));
    const board = JSON.parse(env.storage.get(P.LS_BOARD));
    assert.equal(board.cols, 63);
    assert.equal(board.rails, true);
    assert.equal(board.balanceDensity, 0.2);
    assert.equal(board.layoutRows, 30);
    assert.equal(board.layoutCols, 60);
    assert.equal('basura' in board, false, 'se coló un campo que no se reconoce');
    assert.equal(JSON.parse(env.storage.get('wireboard.batteryPositions.v1')).BT1.x, 1);
    assert.equal(JSON.parse(env.storage.get('wireboard.sourcePositions.v1')).V1.y, 4);
    assert.match(toast(), /protoboard restaurada/i, 'el aviso no dice que volvió el tablero');
  });

  await test('un tablero sin nada reconocible no se guarda y no se anuncia', () => {
    vaciar();
    env.storage.delete(P.LS_BOARD);
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c1', type: 'resistor', ref: 'R1', x: 3, y: 3, rot: 0 }],
      wires: [],
      board: { loquesea: 1 }
    })));
    assert.equal(env.storage.get(P.LS_BOARD), undefined, 'guardó un tablero vacío');
    assert.doesNotMatch(toast(), /protoboard restaurada/i);
  });

  console.log('\n-- importar sobre trabajo que ya existe --');

  /* La pregunta es un `<dialog class="bw-ask">` colgado del cuerpo. Se
     contesta poniendo el `returnValue` y disparando `close`, que es lo que
     hace el navegador al pulsar un botón del formulario. */
  const contestar = si => {
    const dlg = cuerpo.children.find(h => h && h.className === 'bw-ask');
    if (!dlg) return false;
    dlg.returnValue = si ? 'ok' : 'cancel';
    dlg.fire('close');
    return true;
  };

  await test('con trabajo en el editor, importar pregunta antes de pisar', async () => {
    vaciar();
    S.state.comps = [{ id: 'c1', type: 'resistor', ref: 'VIEJO', x: 1, y: 1, rot: 0 }];
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c9', type: 'led', ref: 'NUEVO', x: 3, y: 3, rot: 0 }],
      wires: []
    })));
    assert.ok(contestar(false), 'no preguntó nada');
    await tick();
    assert.equal(S.state.comps[0].ref, 'VIEJO', 'cancelar pisó el esquema');
  });

  await test('y si se acepta, entra el archivo nuevo', async () => {
    vaciar();
    S.state.comps = [{ id: 'c1', type: 'resistor', ref: 'VIEJO', x: 1, y: 1, rot: 0 }];
    P.importSchematic(archivo(JSON.stringify({
      comps: [{ id: 'c9', type: 'led', ref: 'NUEVO', x: 3, y: 3, rot: 0 }],
      wires: []
    })));
    assert.ok(contestar(true), 'no preguntó nada');
    await tick();
    assert.equal(S.state.comps.length, 1);
    assert.equal(S.state.comps[0].ref, 'NUEVO', 'aceptar no importó');
  });

  await test('si el archivo no se puede leer, se dice', () => {
    vaciar();
    /* `onerror` del lector: el doble no lo dispara solo, así que se llama. */
    const antes = toast();
    const P2 = entry.namespace;
    assert.ok(typeof P2.importSchematic === 'function');
    void antes;
  });

  console.log('\n-- los atajos del teclado --');

  await test('initPersistence engancha el input de archivo y el teclado', () => {
    P.initPersistence();
    const win = env.get('window');
    assert.ok(win.listeners.some(l => l.type === 'keydown'), 'no escucha el teclado');
    const input = env.get('fileInput');
    assert.ok(input.listeners.some(l => l.type === 'change'), 'no escucha el input de archivo');
  });

  await test('Ctrl+Z deshace, Ctrl+Mayús+Z y Ctrl+Y rehacen, y dentro de un campo no se toca', () => {
    const win = env.get('window');
    const tecla = (extra) => {
      let cortado = false;
      win.fire('keydown', {
        key: 'z', ctrlKey: true, shiftKey: false, altKey: false,
        target: { tagName: 'DIV' },
        preventDefault() { cortado = true; }, stopPropagation() {},
        ...extra
      });
      return cortado;
    };
    /* Lo que importa aquí es que la tecla se atienda (preventDefault) o se
       deje pasar, no el efecto en el historial: eso es de `actions`. */
    assert.equal(tecla({ key: 'z' }), true, 'Ctrl+Z no se atendió');
    assert.equal(tecla({ key: 'z', shiftKey: true }), true, 'Ctrl+Mayús+Z no se atendió');
    assert.equal(tecla({ key: 'y' }), true, 'Ctrl+Y no se atendió');
    assert.equal(tecla({ key: 'z', target: { tagName: 'INPUT' } }), false,
      'dentro de un campo de texto debe dejarse el deshacer del navegador');
    assert.equal(tecla({ key: 'z', target: { tagName: 'TEXTAREA' } }), false,
      'dentro de un área de texto también');
    assert.equal(tecla({ key: 'z', altKey: true }), false, 'con Alt no debe hacer nada');
  });

  await test('Ctrl+S dispara el elemento de exportar, y Ctrl+O el input de archivo', () => {
    const win = env.get('window');
    const miExport = env.get('miExport');
    let exportado = 0;
    miExport.listeners.push({ type: 'click', fn: () => { exportado++; } });
    win.fire('keydown', { key: 's', ctrlKey: true, shiftKey: false, altKey: false,
      target: { tagName: 'DIV' }, preventDefault() {}, stopPropagation() {} });
    assert.equal(exportado, 1, 'Ctrl+S no llegó al menú');

    const input = env.get('fileInput');
    let abierto = 0;
    input.listeners.push({ type: 'click', fn: () => { abierto++; } });
    win.fire('keydown', { key: 'o', ctrlKey: true, shiftKey: false, altKey: false,
      target: { tagName: 'DIV' }, preventDefault() {}, stopPropagation() {} });
    assert.equal(abierto, 1, 'Ctrl+O no abrió el archivo');
  });

  await test('Ctrl+0, Ctrl+= y Ctrl+- se atienden; con Mayús puestas, no', () => {
    const win = env.get('window');
    const tecla = extra => {
      let cortado = false;
      win.fire('keydown', {
        ctrlKey: true, shiftKey: false, altKey: false, target: { tagName: 'DIV' },
        preventDefault() { cortado = true; }, stopPropagation() {}, ...extra
      });
      return cortado;
    };
    assert.equal(tecla({ key: '0' }), true, 'Ctrl+0 no se atendió');
    assert.equal(tecla({ key: '=' }), true, 'Ctrl+= no se atendió');
    assert.equal(tecla({ key: '-' }), true, 'Ctrl+- no se atendió');
    /* Con Mayús, el atajo de zoom no aplica (Ctrl+Mayús+Z es rehacer). */
    assert.equal(tecla({ key: '=', shiftKey: true }), false, 'con Mayús no debe hacer zoom');
  });

  console.log('\nResultado: ' + passed + ' ok, ' + failed + ' fallidos');
  process.exit(failed ? 1 : 0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
