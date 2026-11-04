'use strict';

/* Un solo comando para todas las suites: `node tools/test.js`.

   No hace falta `npm` ni `package.json` —el proyecto no tiene dependencias de
   ejecución a propósito—, así que el «npm test» es este script.

     node tools/test.js           todas las suites (las dos lentas incluidas)
     node tools/test.js --fast    sin `modules` ni `multiboard` (~4 min menos)
     node tools/test.js sim lab   sólo las que contengan «sim» o «lab»
     node tools/test.js --list    qué hay, sin ejecutar nada

   Cada suite es un proceso aparte: si una revienta, las demás siguen y el
   código de salida es 1. Las que usan `vm` para simular el DOM necesitan
   `--experimental-vm-modules`; aquí ya se les pasa.
*/
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const RAIZ = path.resolve(__dirname, '..');
const TESTS = path.join(RAIZ, 'tests');

/* `slow`: tarda minutos de cálculo real (no está colgada; ver PROYECTO §7).
   `vm`:   necesita --experimental-vm-modules. */
const SUITES = [
  { file: 'translator.test.js' },
  { file: 'translator-v10.test.js' },
  { file: 'translator-coverage.test.js' },
  { file: 'translator-quality.test.js' },
  { file: 'translator-golden.test.js', slow: true },
  /* V2.07: las invariantes del montaje, en cada traducción. */
  { file: 'invariants.test.js' },
  /* V2.10: los siete bordes del traductor. */
  { file: 'edge.test.js' },
  /* V2.06 y V2.14: cada regla del ERC, con su caso bueno y su caso malo. */
  { file: 'design-erc.test.js' },
  /* V2.16: la revisión no inventa problemas en los 60 circuitos correctos. */
  { file: 'erc-golden.test.js' },
  /* V2.18: 50 acciones, 50 deshacer, estado idéntico. */
  { file: 'editor-history.test.js' },
  /* V2.19: esquema, ida y vuelta sin pérdida, migración y PDF. */
  { file: 'project-format.test.js' },
  /* V2.11: 100 esquemas × 2 ejecuciones, byte a byte. */
  { file: 'determinism.test.js' },
  /* V2.09: el diferencial, 500 esquemas contra un segundo traductor tonto. */
  { file: 'differential.test.js', slow: true },
  /* V2.12: el mando de densidad separa y el cable no empeora frente a v9. */
  { file: 'density.test.js', slow: true },
  /* V2.13: 20 piezas < 300 ms, 80 y 100 < 2 s, con las opciones de la app. */
  { file: 'perf.test.js', slow: true },
  /* V3.02: cada puerta contra su tabla de verdad, y fuzz de los 119. */
  { file: 'truth-table.test.js' },
  /* V3.01 (función): los bloques combinacionales contra su tabla. */
  { file: 'truth-blocks.test.js' },
  /* V3.08: cada cosa que promete ARDUINO-COMPAT.md, compilada. */
  { file: 'arduino-compat.test.js' },
  /* V3.09: el tiempo del micro en veinte sketches, e interrupciones. */
  { file: 'arduino-runtime.test.js' },
  /* V7.08: la API del micro llamada directamente —analogWrite/analogRead,
     tone, shiftOut, interrupciones—, con las reglas del núcleo que un
     Serial.println no enseña. */
  { file: 'arduino-api.test.js' },
  /* V7.08: el puerto serie del micro —los formatos de `Print.cpp`, que tienen
     reglas que un sketch normal no enseña: HEX de negativos en complemento a
     dos, decimales por defecto, nan/inf, char y arrays— y la lectura. */
  { file: 'arduino-serial.test.js' },
  /* V7.08: los periféricos del micro —servo con los márgenes del SG90, DHT,
     LCD de 40 columnas y tira WS2812—, que son las librerías reducidas a lo
     que se ve en el montaje. */
  { file: 'arduino-peripherals.test.js' },
  /* V7.08: `pulseIn` con un sensor del montaje (el HC-SR04 dice cuánto dura
     su eco) y el caso de que no haya eco: tiene que rendirse con 0, no dar
     vueltas. */
  { file: 'arduino-pulsein.test.js' },
  /* V7.08: el camino de error del micro —SketchError con su línea, el sketch
     que se sale de un array, los mandos del depurador— y las globales. */
  { file: 'arduino-errors.test.js' },
  /* V3.03: flanco, estado, reset y preset de los secuenciales. */
  { file: 'sequential.test.js' },
  /* V3.07: un cable une dos patas y nada más; union-find en 100 circuitos. */
  { file: 'lab-engine.test.js' },
  /* V3.12: las ondas del cronograma son las que calcula el motor. */
  { file: 'timing.test.js' },
  { file: 'catalog-chips.test.js' },
  { file: 'catalog-all.test.js', vm: true },
  { file: 'digital.test.js' },
  { file: 'lib.test.js' },
  { file: 'lab.test.js' },
  { file: 'analyze.test.js' },
  { file: 'chip-symbols.test.js', vm: true },
  { file: 'board-layout.test.js', vm: true },
  /* V7.01: el tema compartido. Es la suite que más cubre de `js/theme.js`
     —738 líneas que ven las ocho páginas de la app y que hasta ahora no
     tenía ninguna prueba—, incluida la tinta del acento (WCAG) y el panel
     de la tuerca montado sobre un DOM de mentira. */
  { file: 'theme.test.js', vm: true },
  /* V7.14: la API de tema que ven las ocho páginas —qué base es clara, el
     acento, el fondo, el aviso de cambio—, aparte del panel que ya cubre
     `theme.test.js`. Un fallo aquí no rompe una pantalla: rompe las ocho. */
  { file: 'theme-api.test.js', vm: true },
  /* La mitad pura de `js/editor/export-project.js`: la configuración que
     viaja en el JSON y la lista de materiales agrupada. Las 902 líneas del
     módulo son casi todas canvas, pero esto otro decide qué archivo se
     lleva el usuario. Escribirla sacó que `analyze()` y `buildNetlist()`
     indexaban `DEFS[c.type]` sin comprobar que exista: un esquema guardado
     con un tipo retirado reventaba la exportación entera. */
  { file: 'export-project.test.js', vm: true },
  /* V7.15: la exportación de digitales —el SVG que se lleva sus estilos y su
     fondo, el PNG, el CSV y la descarga—, que no tocaba ninguna prueba. Un
     SVG sin estilos se abre en blanco y un fondo delante del dibujo tapa el
     esquema; las dos cosas se ven aquí. */
  { file: 'export-files.test.js', vm: true },
  /* F1.17 · la hoja común de los cuatro entornos: nombres estables, orden de
     las páginas y CSV con BOM y CRLF. Puro, sin DOM, para poder probarlo. */
  { file: 'ayuda.test.js' },
  { file: 'export-hoja.test.js', vm: true },
  /* V7.18 · las bandas de la resistencia: color → ohmios, ohmios → color y el
     valor escrito a mano, por la API que el traductor ya publica
     (window.WIREBOARD_RES). */
  { file: 'translator-bandas.test.js' },
  /* F1.17 · la tabla del Traductor: conexiones y lista de materiales desde el
     netlist, con el CSV común. */
  { file: 'export-tabla.test.js', vm: true },
  /* F1.17 · la tabla de medidas, común a Simulador y Análisis. */
  { file: 'export-medidas.test.js', vm: true },
  /* F1.17 · la hoja A4 común: la de dibujo y la de texto. */
  { file: 'export-pagina.test.js', vm: true },
  /* V7.02: `js/editor/persistence.js` entero —la importación valida, restaura
     el tablero y pregunta antes de pisar— y los atajos del editor. Es el
     módulo que decide qué entra cuando alguien abre un archivo. */
  { file: 'editor-persistence.test.js', vm: true },
  /* V7.13: el panel de ajustes de un componente —bandas de la resistencia,
     color del LED, patillaje del transistor—, que no tenía ninguna prueba. */
  { file: 'component-settings.test.js', vm: true },
  { file: 'parity.test.js' },
  { file: 'bridge.test.js' },
  { file: 'truth-e2e.test.js' },
  { file: 'i18n.test.js' },
  { file: 'lab-to-circuit.test.js' },
  { file: 'lab-to-table.test.js', vm: true },
  { file: 'board-views.test.js' },
  { file: 'help.test.js', vm: true },
  { file: 'guide.test.js' },
  { file: 'analysis.test.js' },
  { file: 'table-to-board.test.js' },
  { file: 'rows.test.js' },
  { file: 'clock.test.js' },
  { file: 'cable-surface.test.js' },
  { file: 'wire-via.test.js' },
  { file: 'scope.test.js' },
  /* V7.03: la ventana del osciloscopio ANALÓGICO (`js/sim/scope.js`), que
     no es la digital. `scope.test.js` cubre sus tres funciones puras;
     esto otro, la ventana: mandos, medida, trazado en el lienzo y el aviso
     cuando el circuito no se puede simular. */
  { file: 'sim-scope.test.js', vm: true },
  /* V7.01: la ventana del osciloscopio (`createScope`) entera. Las piezas
     puras ya las mira `scope.test.js`; aquí van canales, arrastre,
     estirado, plegado y preferencias, sobre el DOM de mentira. */
  { file: 'scope-window.test.js', vm: true },
  { file: 'strips.test.js' },
  { file: 'templates.test.js' },
  { file: 'portada-cifras.test.js' },
  { file: 'plantillas-40.test.js' },
  { file: 'dificultad.test.js' },
  { file: 'share-url.test.js' },
  { file: 'shopping.test.js' },
  { file: 'challenge.test.js' },
  { file: 'pwa.test.js' },
  { file: 'asset-version.test.js' },
  { file: 'metrics.test.js' },
  { file: 'diagnose.test.js' },
  { file: 'blocks.test.js' },
  { file: 'sim.test.js', vm: true },
  { file: 'mute-parts.test.js', vm: true },
  { file: 'export.test.js' },
  { file: 'parity-attrs.test.js' },
  { file: 'vectors.test.js' },
  { file: 'rotate.test.js' },
  { file: 'symbols.test.js' },
  { file: 'appearance.test.js' },
  { file: 'sub-layout.test.js' },
  { file: 'ttl-extra.test.js' },
  { file: 'chip-595.test.js' },
  { file: 'vhdl.test.js' },
  { file: 'sim-store.test.js' },
  { file: 'project-model.test.js', vm: true },
  { file: 'auth-session.test.js', vm: true },
  { file: 'cloud.test.js', vm: true },
  { file: 'thumb.test.js' },
  { file: 'import-local.test.js', vm: true },
  { file: 'account-data.test.js', vm: true },
  /* V7.06: la mitad de «Mis datos» que toca pantalla y nube —traer y subir
     preferencias, exportar página a página y borrar la cuenta pidiendo el
     correo—. La de arriba cubre las preferencias puras y el paquete. */
  { file: 'account-data-ui.test.js', vm: true },
  { file: 'menu-tree.test.js' },
  { file: 'bus.test.js' },
  { file: 'arduino.test.js' },
  /* V7.01: el compilador del sketch rama a rama. Es la suite que más cubre
     de `js/digital/arduino/compiler.js` (95 % de sus líneas); sin ella
     registrada, el inventario de líneas la cuenta como huérfana y miente. */
  { file: 'arduino-compilador.test.js' },
  { file: 'eeprom.test.js' },
  { file: 'ino.test.js' },
  { file: 'arduino-debug.test.js' },
  { file: 'versions.test.js' },
  { file: 'wokwi.test.js' },
  { file: 'lessons.test.js' },
  /* Estaba en el árbol desde V1.20 y nunca se ejecutaba: escrita, verde y
     fuera del test completo. Se registró al pasar por aquí (V6.05). */
  { file: 'links.test.js' },
  { file: 'catalog.test.js' },
  { file: 'classpack.test.js' },
  { file: 'pcb-board.test.js' },
  { file: 'digital-netlist.test.js' },
  { file: 'digital-schematic.test.js' },
  /* V7.05: el modelo del circuito digital por su cara pública —geometría de
     cajas y patas, giro, espejo, altas y bajas— y la estadística
     (`outputsOf`, `circuitDepth`). `digital.test.js` ya usaba la API para
     evaluar; esto mira las cuentas que deciden si el dibujo cabe. */
  { file: 'digital-circuit-api.test.js' },
  { file: 'community.test.js' },
  { file: 'circuitos.test.js' },
  { file: 'circuitos-acoplamiento.test.js' },
  { file: 'elements.test.js' },
  { file: 'units.test.js' },
  { file: 'calc.test.js' },
  { file: 'trafo.test.js' },
  { file: 'trifasica.test.js' },
  { file: 'cuadripolos.test.js' },
  { file: 'superposicion.test.js' },
  { file: 'teoremas.test.js' },
  { file: 'potencia.test.js' },
  { file: 'bode.test.js' },
  { file: 'circuitos-libro.test.js' },
  /* V5.14: el paso que le faltaba al banco —el número sale del LIBRO—, con
     tres ejemplos resueltos leídos de su página (texto y figura) y montados
     en el motor. Incluye dos avisos que costaron mirar dos veces: el libro
     redondea (9,54 V es 9,538462) y sus frecuencias de media potencia son
     49,01 y 51,01 krad/s, no 49 y 51. */
  { file: 'libro-ejemplos.test.js' },
  /* V5.14: la numeración de patas del 74LS151 contra la figura 6.50(a) de
     Floyd. El catálogo ya se comprueba a sí mismo, pero un pinout cambiado
     no rompe ninguna prueba de lógica y sí rompe un montaje real. */
  { file: 'libro-digital.test.js' },
  /* V5.15: el banco generado. Los ejemplos de libro demuestran que acierta
     en los casos que un autor eligió; esto, que acierta también en los que
     nadie eligió: 3 200 circuitos con la respuesta calculada de antemano con
     la fórmula cerrada, y una semilla fija para poder repetir el fallo. */
  { file: 'banco-generado.test.js' },
  { file: 'explain.test.js' },
  { file: 'fasores.test.js' },
  { file: 'instrumentos.test.js' },
  { file: 'circuitos-store.test.js' },
  { file: 'digital-history.test.js' },
  { file: 'mcu-placas.test.js' },
  { file: 'servo.test.js' },
  { file: 'sonar.test.js' },
  { file: 'analog-parts.test.js' },
  { file: 'dht.test.js' },
  { file: 'lcd.test.js' },
  { file: 'ws2812.test.js' },
  { file: 'estado.test.js' },
  { file: 'limits.test.js' },
  { file: 'status-text.test.js' },
  { file: 'jwt.test.js' },
  { file: 'bot-auth.test.js' },
  { file: 'flow3d.test.js' },
  { file: 'ne555.test.js' },
  { file: 'ne555-model.test.js' },
  { file: 'ne555-symbol.test.js' },
  { file: 'ne555-behaviour.test.js' },
  { file: 'imports.test.js' },
  { file: 'arduino-placa.test.js' },
  { file: 'logic-proof.test.js' },
  { file: 'datasheet.test.js' },
  { file: 'symbology.test.js' },
  { file: 'piezas-2d.test.js' },
  { file: 'design.test.js' },
  { file: 'design-i18n.test.js' },
  { file: 'transient.test.js' },
  { file: 'plotter.test.js' },
  /* V7.07: la ventana del trazador serie. `plotter.test.js` cubre las piezas
     puras (parsePlotLine, createSeriesStore); esto, el montaje, la
     reconstrucción de líneas que llegan a trozos, pausa, CSV y dibujo. */
  { file: 'plotter-window.test.js', vm: true },
  { file: 'bot.test.js' },
  { file: 'bot-eval.test.js' },
  { file: 'analog-convert.test.js' },
  { file: 'mna.test.js' },
  { file: 'solver.test.js' },
  { file: 'scope-sim.test.js' },
  { file: 'leak.test.js' },
  { file: 'sim-wires.test.js' },
  { file: 'net-view.test.js' },
  { file: 'bw-check.test.js' },
  { file: 'modules.test.js', vm: true, slow: true },
  { file: 'multiboard.test.js', vm: true, slow: true }
];

const args = process.argv.slice(2);
const soloLista = args.includes('--list');
const rapido = args.includes('--fast');
const filtros = args.filter(a => !a.startsWith('--'));

const elegidas = SUITES.filter(s =>
  (!rapido || !s.slow) && (!filtros.length || filtros.some(f => s.file.includes(f)))
);

if (soloLista) {
  for (const s of elegidas) {
    console.log(`${s.vm ? 'vm ' : '   '}${s.slow ? 'lenta ' : '      '}${s.file}`);
  }
  process.exit(0);
}

/* De la salida de cada suite se saca el número de comprobaciones. Cada una
   lo dice a su manera; estas expresiones cubren las tres formas que hay. */
function contar(texto) {
  let m = texto.match(/(\d+)\s+ok,\s+(\d+)\s+fallid/);
  if (m) return { ok: Number(m[1]), ko: Number(m[2]) };
  m = texto.match(/(\d+)\s+correctas,\s+(\d+)\s+fallidas/);
  if (m) return { ok: Number(m[1]), ko: Number(m[2]) };
  m = texto.match(/(\d+)\s+ok,\s+(\d+)\s+fallos/);
  if (m) return { ok: Number(m[1]), ko: Number(m[2]) };
  const oks = (texto.match(/^ok\b/gm) || []).length;
  if (oks) return { ok: oks, ko: (texto.match(/^FALLO\b/gm) || []).length };
  return { ok: 0, ko: 0 };
}

function correr(s) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const flags = s.vm ? ['--experimental-vm-modules'] : [];
    const p = spawn(process.execPath, [...flags, path.join(TESTS, s.file)], {
      cwd: RAIZ, stdio: ['ignore', 'pipe', 'pipe']
    });
    let salida = '';
    p.stdout.on('data', d => { salida += d.toString(); });
    p.stderr.on('data', d => { salida += d.toString(); });
    p.on('close', code => {
      const { ok, ko } = contar(salida);
      resolve({
        file: s.file, code, ok, ko,
        seg: (Date.now() - t0) / 1000,
        fallo: code !== 0,
        salida
      });
    });
  });
}

(async () => {
  console.log(`Ejecutando ${elegidas.length} suites…\n`);
  const res = [];
  for (const s of elegidas) {
    const r = await correr(s);
    res.push(r);
    const marca = r.fallo ? 'FALLA' : '  ok ';
    console.log(`${marca} ${s.file.padEnd(26)} ${String(r.ok).padStart(4)} ok` +
      `${r.ko ? ' · ' + r.ko + ' fallos' : ''}   ${r.seg.toFixed(1)} s`);
    if (r.fallo) {
      /* Se enseña el final de la suite que ha fallado, que es donde está la
         pista: el aserto y lo que salió. */
      const cola = r.salida.trim().split('\n').slice(-12).join('\n');
      console.log(cola.replace(/^/gm, '        '));
    }
  }

  const ok = res.reduce((a, r) => a + r.ok, 0);
  const ko = res.reduce((a, r) => a + r.ko, 0);
  const fallidas = res.filter(r => r.fallo);
  const seg = res.reduce((a, r) => a + r.seg, 0);
  console.log(`\n${res.length - fallidas.length}/${res.length} suites · ` +
    `${ok} comprobaciones ok · ${ko} fallos · ${seg.toFixed(0)} s`);
  if (fallidas.length) {
    console.log('Fallan: ' + fallidas.map(r => r.file).join(', '));
    process.exitCode = 1;
  }
})();
