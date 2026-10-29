# breadwire — el proyecto

Documento de estado del producto: qué hace cada entorno, qué está terminado, qué
es beta, cómo se comprueba y qué queda pendiente.

- Fecha de esta revisión: **26 de octubre de 2026**
- Versión: **1.0.0-beta.4** (beta funcional, verificada función por función) —
  cambios de cada versión en `CHANGELOG.md`; el informe de la verificación, en
  `docs/VERIFICACION-2026-10-26.md`
- Para el flujo interno (módulo a módulo, con diagramas): `docs/DIAGRAMA-FLUJO.md`
- Para poner en marcha (o arreglar) el login desde los paneles de Google,
  Supabase y Vercel: `docs/CUENTA-Y-NUBE.md`
- Para trabajar en el código (reglas, recetas, trampas): `AGENTS.md`

---

## 1. La idea

Dibujas un circuito en una cuadrícula y breadwire te dice **cómo montarlo de
verdad**: qué agujeros de la protoboard usar, cuántos jumpers cortar y por dónde
pasarlos, y te lo enseña en 2D y en 3D con la placa real. No es un simulador
gráfico: el resultado es un montaje físico, con longitudes de cable y colores
coherentes.

Alrededor de eso hay tres entornos que comparten tema, idioma y configuración:

| Entorno | Página | Qué hace | Estado |
| --- | --- | --- | --- |
| **Traductor** | `index.html` → `protoboard.html` → `protoboard3d.html` | Esquemático → montaje 2D → montaje 3D | Sólido, es el producto |
| **Simulador** | `simulador.html` | Circuito analógico: esquemático, 2D, 3D y resolución eléctrica | Beta |
| **Digitales** | `digital.html` | Tabla de verdad / ecuación → esquemático → 2D → 3D | Beta |

Se cambia de entorno **pulsando el pan** de la cabecera, que lleva a `home.html`.
No hay conmutador dentro de las páginas, a propósito.

## 2. Traductor (el producto)

Tres pasos, y cada paso es una página. Los tres botones viven en una caja
destacada (`.step-box`): vertical encima de la paleta de componentes en el
esquemático, horizontal bajo la cabecera en las dos protoboards.

### Paso 1 · Esquemático (`index.html`)

- Paleta por categorías (Fuentes, Referencia, Básicos, Semiconductores,
  Transistores, Integrados, Digital, Actuadores), plegada al abrir y con buscador.
- Colocación por clic, arrastre, rotación (`R`), borrado (`Supr`), selección
  múltiple por recuadro, deshacer/rehacer, zoom y encuadre.
- Cableado pin a pin; un cable con los dos extremos sobre pines se estira, sin
  anclajes se mueve entero.
- Panel lateral de propiedades del componente seleccionado.
- Ejemplos listos en **Archivo** (LED, medidor de desfase, divisor de tensión),
  exportación del proyecto reimportable, **exportación a PDF** e importación.
- Botón **Fijar**: congela esquema y montajes hasta volver a pulsarlo.

### Paso 2 · Montaje 2D (`protoboard.html`)

- La placa se dibuja con sus 63 columnas y sus dos buses; el traductor coloca los
  componentes en agujeros reales y tiende los jumpers.
- Varias placas (multiplaca) con cables que cruzan de una a otra.
- Módulos/MCU, densidad de la rejilla, «Guía de montaje» paso a paso, «Reset
  fuentes», interruptor de «Rieles».
- Arrastrar fuentes sin límite, mover la vista con el botón central, zoom con la
  rueda.

### Paso 3 · Montaje 3D (`protoboard3d.html`)

- Misma geometría que el 2D, en Three.js: agujeros instanciados, cuerpos DIP,
  jumpers con `TubeGeometry`, interruptores y LED que se encienden.
- Encuadre automático 4:1 sobre la placa; la cámara no depende de que se haya
  abierto antes el 2D (`board.js` calcula `sw.y`/`led.y`).

## 3. Simulador analógico (beta)

`simulador.html` con tres vistas (esquemático, 2D, 3D) sobre el mismo modelo.
Resuelve el circuito por nodos (`js/sim/solver.js`) y muestra tensiones y
corrientes. Comprobado con: divisor 4,5 V / 4,5 mA, asociación en serie exacta,
fuente de 1 mA → 1 V, isla flotante tolerada.

## 4. Electrónica digital (beta)

`digital.html` con cuatro espacios interconectados:

1. **Tabla de verdad / ecuación** — el usuario elige número de variables (hasta
   9) y de salidas (hasta 7), y rellena celdas `0 → 1 → X` (no importa). También
   puede escribir una expresión (`A·B + ~C`) y generar la tabla. Sin paleta ni
   panel lateral: sólo la tabla, como se pidió. Por encima de 6 variables, una
   función densa no se puede minimizar de forma exacta sin congelar la pestaña:
   la expresión sale igual, cubre la función, pero lleva la etiqueta
   **«Forma aproximada»** (§4.7).
2. **Esquemático** — se genera desde la tabla (suma de productos o sólo NAND) o
   se construye a mano: paleta → clic, arrastrar, cablear pin a pin.
3. **2D** — el laboratorio sobre la protoboard. No es un dibujo: es un
   **editor y simulador** de circuitos digitales.
4. **3D** — el mismo montaje en Three.js, construible igual (arrastrar
   integrados, pulsar patas para cablear, pulsar interruptores).

### Estado actual del entorno digital (26 oct 2026)

- **De la tabla a la placa**: tabla de verdad o expresión → minimización
  exacta (Quine–McCluskey + Petrick) → esquemático (suma de productos,
  producto de sumas, sólo dos entradas o sólo NAND) → integrados 74xx reales
  en la protoboard 2D y 3D, con su guía de montaje. Y al revés: el montaje o
  el esquemático dibujado dan su tabla.
- **Catálogo**: 119 integrados con el patillaje de su hoja de datos y la PLA;
  biblioteca de piezas del esquemático (buses de 1–32 bits, plexores,
  aritmética, memoria, E/S, coma flotante, conversión BCD).
- **Editor**: subcircuitos anidados, hojas múltiples con árbol, editor de
  apariencia, buses en la placa, gizmo de mover y girar en el 3D, menú
  contextual, cable de varios tramos.
- **Simulación**: niveles lógicos con reloj, osciloscopio y analizador de
  señales, vectores de prueba, registro. El análisis eléctrico es
  **estimado** (§8), no MNA.
- **Arduino Uno**: compilador propio del C++ de un sketch, micro con reloj
  virtual, IDE con monitor serie y trazador, bloques (Blockly). Lo que
  admite está en `docs/ARDUINO-COMPAT.md`.
- **Exportar**: VHDL, tabla en CSV, imágenes (SVG/PNG/PDF), proyecto
  `.breadwire.json` (formato en `docs/FORMATO-PROYECTO.md` y
  `formato/proyecto.schema.json`).
- **Menús**: cinco menús con 58 entradas, todas con acción (§4.49).
- **Revisión**: ERC del montaje (entradas TTL al aire, conflictos de
  salidas, integrados sin alimentar, abanico) y `tools/bw-check.cjs` para
  revisar un proyecto sin abrir la app.

### Cómo se llegó aquí

El diario completo, apartado por apartado y con sus pruebas, está en
**`docs/historia/2026-10-digital.md`** con la misma numeración:

| § | Apartado |
| --- | --- |
| §4.1 | El laboratorio (`js/digital/lab/`) |
| §4.2 | Convivencia tabla ↔ esquemático ↔ montaje |
| §4.3 | De dónde salen los integrados |
| §4.4 | El analizador: de la tabla a las compuertas |
| §4.5 | La biblioteca del esquemático |
| §4.6 | El símbolo esquemático de cada integrado |
| §4.7 | Las diez ausencias, cerradas (21 oct 2026) |
| §4.8 | Revisión a fondo y lo que se trajo del traductor (21 oct 2026) |
| §4.9 | El editor del esquemático, a la altura del traductor (22 oct 2026) |
| §4.10 | El grupo de cableado, pieza por pieza (22 oct 2026) |
| §4.11 | Tres lenguas y los atributos que faltaban (22 oct 2026) |
| §4.12 | La placa como fuente: montar en el 2D y que salgan el plano y la tabla (23 oct 2026) |
| §4.13 | Bancos de ocho y zoom por zona en la placa (23 oct 2026) |
| §4.14 | Lo que estaba a medias: piezas mudas, fuentes, duplicados y el 3D a la par (24 oct 2026) |
| §4.15 | Los atributos que faltaban de verdad (24 oct 2026) |
| §4.16 | El display en 3D, el encuadre y el texto libre (24 oct 2026) |
| §4.17 | Guía de montaje del entorno digital (24 oct 2026) |
| §4.18 | El 2D y el 3D como mesa de montaje: ayuda al montaje y punto de vista (24 oct 2026) |
| §4.19 | Girar y voltear en el plano, y la revisión de los símbolos (24 oct 2026) |
| §4.20 | El divisor de bus con rejilla, las 18 siluetas y la RAM con línea (24 oct 2026) |
| §4.21 | Las burbujas de nivel bajo, por datasheet y no por nombre (24 oct 2026) |
| §4.22 | Hojas múltiples y apariencia del subcircuito (24 oct 2026) |
| §4.23 | La biblioteca TTL, cerrada: 117 integrados (24 oct 2026) |
| §4.24 | El símbolo de la hoja entero y los menús al 58 de 69 (24 oct 2026) |
| §4.25 | Pasar la escoba por las sondas: cinco rojas y ninguna del programa (24 oct 2026) |
| §4.26 | Cerrar el capítulo: VHDL, el 595, el guardado y el repositorio (24 oct 2026) |
| §4.27 | El bus de la placa: ocho cables que se ven como un cable (24 oct 2026) |
| §4.28 | El 3D como entorno de montaje: arrastrar y soltar y menú contextual (24 oct 2026) |
| §4.29 | El 3D con proyección, análisis, rejilla y ejes (24 oct 2026) |
| §4.30 | Arduino en la placa, el IDE, los modelos del 3D y la verdad de la lógica (24 oct 2026) |
| §4.31 | Datasheets, el montaje «más fácil», los pasos del traductor y la simbología (25 oct 2026) |
| §4.32 | Aspecto 3D común, animaciones y foco del esquemático sincronizado (25 oct 2026) |
| §4.33 | Estética estilo Claude: temas «Arcilla» y «Marfil» (25 oct 2026) |
| §4.34 | Cuenta con Google: cimientos, sin tocar el modo local (25 oct 2026) |
| §4.35 | Cuenta con Google: sincronizar, compartir y cumplir (25 oct 2026) |
| §4.36 | Revisión del plan 01 y pulido de interfaz, modelos y movimiento (25 oct 2026) |
| §4.37 | Plan 02: accesibilidad y móvil (25 oct 2026) |
| §4.38 | El proyecto, en un archivo (25 oct 2026) |
| §4.39 | El cable de varios tramos (25 oct 2026) |
| §4.40 | El asistente que construye circuitos (plan 04, 25 oct 2026) |
| §4.44 | El osciloscopio de señales digitales (25 oct 2026) |
| §4.45 | El gizmo de transformación (25 oct 2026) |
| §4.46 | Las tiras de la protoboard: el motor deja de unir sólo cables (25 oct 2026) |
| §4.47 | El cable del 3D entra en el hueco a plomo (25 oct 2026) |
| §4.48 | La beta funcional: verificación completa y el árbol limpio (26 oct 2026) |
| §4.49 | Fuera los restos de otros programas (26 oct 2026) |

## 5. Capa compartida

- **Tema** (`js/theme.js` + `css/theme.css`): claro/oscuro y color de acento; la
  tuerca se construye en `div.hdr-settings`, último hijo del `<header>`.
- **Idioma** (`js/i18n.js` + `js/i18n-ja.js`): **tres lenguas** —English (por
  defecto), Español y 日本語— con **1848 claves** y sin duplicados. El español es
  la fuente; la clave es la cadena literal. El japonés vive en su propio módulo
  porque es el diccionario más largo, y `lookup()` cae al inglés cuando una clave
  falta: media interfaz en inglés se lee mejor que media en español crudo.
  `initI18n()` es idempotente y pone `<html lang>`; el archivo está en **LF**.
- **Shell** (`js/shell.js` + `css/shell.css`): arranca i18n y crea la tuerca si la
  página no la tiene. No pinta ningún conmutador.
- **Bloqueo** (`js/lock.js`), **ayuda** (`js/help.js`), **tutorial**
  (`js/tutorial.js`, 7 pasos, una vez por navegador) y **desplegables**
  (`js/dropdown.js`).

## 6. Dónde vive el estado

Todo en `localStorage`, con prefijo `wireboard.`:

| Clave | Qué guarda |
| --- | --- |
| `wireboard.v1` | el esquema del traductor |
| `wireboard.netlist.v1` | el netlist traducido |
| `wireboard.board` / `wireboard.source` / `wireboard.battery` | estado del montaje 2D |
| `wireboard.digital.lab.v1` | el montaje del laboratorio digital (integrados, piezas, cables y estado) |
| `wireboard.digital.circuit.v1` | el esquemático dibujado a mano (biblioteca, cables y estado de memorias) |
| `wireboard.digital.sheets.v1` | las hojas del proyecto y cuál es la principal (§4.22) |
| `wireboard.locked.v1` | el botón «Fijar» |
| `wireboard.theme.v1` / `wireboard.lang.v1` | tema e idioma |
| `wireboard.tutorial.v1` | si el tutorial ya se vio |
| `wireboard.editor` / `wireboard.statusbar` / `wireboard.inspector` | preferencias de la UI |

El simulador analógico **sí persiste** desde el 24 oct (§4.26): `wireboard.sim.v1`
en `js/sim/store.js`, con lista blanca de los siete tipos y basura descartada. El
laboratorio digital guarda el montaje en `wireboard.digital.lab.v1` y lo restaura
al recargar; mientras el montaje sea la traducción automática, la clave se borra.

## 7. Calidad

```
node tools/test.js                                    103 suites · 1 937 ok  (1 204 s)
node tools/test.js --fast                             91 suites · 1 822 ok  (96 s)
```

Las dos cifras son de la pasada del 28 de octubre. La diferencia son las
**tres suites lentas** —`modules` (~7 min), `multiboard` y
`translator-golden`, que traduce 60 circuitos para vigilar que el traductor no
cambie—: `--fast` las deja fuera y se queda en 91 suites y 1 822
comprobaciones. Trece de las 94 necesitan `--experimental-vm-modules` porque
levantan un DOM falso con `vm`; `tools/test.js` ya se lo pasa a las que lo
piden.

`tools/test.js` es el «npm test» del proyecto (no hay `package.json` a
propósito): un proceso por suite, `--fast` deja fuera las dos lentas, `--list`
enseña el registro y un filtro por texto ejecuta sólo las que encajen. Lo que
hay dentro, suite a suite:

```
node tests/translator.test.js                         36 ok
node tests/translator-v10.test.js                     13 ok
node tests/translator-coverage.test.js                 9 ok
node tests/translator-quality.test.js                 10 ok
node tests/catalog-chips.test.js                      29 ok
node --experimental-vm-modules tests/catalog-all.test.js 9 ok
node tests/digital.test.js                            30 ok
node tests/lib.test.js                                37 ok
node tests/lab.test.js                                25 ok
node tests/analyze.test.js                            24 ok
node --experimental-vm-modules tests/chip-symbols.test.js 19 ok
node --experimental-vm-modules tests/board-layout.test.js 8 ok
node tests/parity.test.js                             11 ok
node tests/bridge.test.js                             14 ok
node tests/truth-e2e.test.js                          12 ok
node tests/i18n.test.js                               9 ok
node tests/lab-to-circuit.test.js                     8 ok
node --experimental-vm-modules tests/lab-to-table.test.js 541 ok
node tests/board-views.test.js                        16 ok
node tests/guide.test.js                              13 ok
node tests/analysis.test.js                           12 ok
node tests/table-to-board.test.js                     5 ok
node tests/rows.test.js                               6 ok
node tests/clock.test.js                              5 ok
node tests/cable-surface.test.js                      5 ok
node tests/wire-via.test.js                           9 ok
node tests/scope.test.js                              13 ok
node tests/strips.test.js                             17 ok
node tests/templates.test.js                          10 ok
node tests/share-url.test.js                          11 ok
node tests/shopping.test.js                           8 ok
node tests/challenge.test.js                          12 ok
node tests/pwa.test.js                                8 ok
node tests/metrics.test.js                            7 ok
node tests/diagnose.test.js                           8 ok
node tests/blocks.test.js                             15 ok
node --experimental-vm-modules tests/sim.test.js      13 ok
node --experimental-vm-modules tests/mute-parts.test.js 12 ok
node tests/export.test.js                             6 ok
node tests/parity-attrs.test.js                       26 ok
node tests/vectors.test.js                            10 ok
node tests/rotate.test.js                             16 ok
node tests/symbols.test.js                            9 ok
node tests/appearance.test.js                         25 ok
node tests/sub-layout.test.js                         12 ok
node tests/ttl-extra.test.js                          34 ok
node tests/chip-595.test.js                           13 ok
node tests/vhdl.test.js                               14 ok
node tests/sim-store.test.js                          12 ok
node --experimental-vm-modules tests/project-model.test.js 17 ok
node --experimental-vm-modules tests/auth-session.test.js 15 ok
node --experimental-vm-modules tests/cloud.test.js    21 ok
node tests/thumb.test.js                              10 ok
node --experimental-vm-modules tests/import-local.test.js 19 ok
node --experimental-vm-modules tests/account-data.test.js 17 ok
node tests/menu-tree.test.js                          17 ok
node tests/bus.test.js                                13 ok
node tests/arduino.test.js                            30 ok
node tests/logic-proof.test.js                        5 ok
node tests/datasheet.test.js                          18 ok
node tests/symbology.test.js                          5 ok
node tests/design.test.js                             39 ok
node tests/design-i18n.test.js                        7 ok
node tests/transient.test.js                          13 ok
node tests/plotter.test.js                            5 ok
node tests/bot.test.js                                76 ok
node tests/bot-eval.test.js                           8 ok
node tests/analog-convert.test.js                     15 ok
node tests/sim-wires.test.js                          21 ok
node tests/net-view.test.js                           7 ok
node tests/bw-check.test.js                           10 ok
node --experimental-vm-modules tests/modules.test.js  3 ok  (lenta)
node --experimental-vm-modules tests/multiboard.test.js 5 ok  (lenta)
```

Las dos últimas son las lentas: recorren el pipeline real (editor → netlist →
traductor → reparto) con el medidor de desfase, que son 42 componentes, 106
pasos de guía y el mando de densidad sobre una placa de 126 columnas. En la
pasada del 26 de octubre (noche) tardaron **601 s y 142 s**, y son casi los 799 s
de la suite entera; en otras máquinas han llegado a 4 y 2,5 minutos, así que el
tiempo no es una señal. Que `top` las vea al 100 % de CPU es lo
normal; matarlas con `timeout` corto las deja a medias y parece que se cuelgan
en otro sitio cada vez. `modules.test.js` lleva un vigilante de 15 min
(`BW_TEST_LIMIT_MS`) que, si de verdad se atasca en un `await`, imprime el
último paso alcanzado en vez de esperar en silencio.

`tests/helpers/browser-stub.js` da ahora `setTimeout`, `setInterval` y
`requestAnimationFrame` de verdad (antes devolvían `1` y el callback no llegaba
nunca, así que cualquier trozo de la app que esperase un fotograma se quedaba
esperando). `BW_STUB_TIMERS=0` recupera el comportamiento mudo.

Los textos se comprueban por los dos lados: `tests/i18n.test.js` mira las claves
que pide el código y `node tools/t-i18n-scan.cjs` abre las once páginas en
Chrome y busca en el DOM lo que siga en otro idioma (con `BW_LANG=ja` o `es`).
Así aparecieron las 42 etiquetas de pieza que no tenían clave, los títulos de los
integrados del desplegable (se concatenaban sin traducir) y el «Let's build» de
la portada, que en español se quedaba en inglés.

El ida y vuelta placa ⇄ plano tiene sonda propia: `node tools/t-lab-drives.cjs`
monta un 7408 en el 2D, lo cablea y comprueba que el esquemático y la tabla
salen solos.

La interfaz del esquemático digital se comprueba con
`node tools/t-sch-edit.cjs` (Chrome real, servidor en el 3000): selección
múltiple, arrastre de grupo, quiebro de un cable y cambio de entradas de una
compuerta. Los menús y los atributos, con `node tools/t-menu-parity.cjs` (19
comprobaciones: buscador, atributos nuevos, mapa de bits, vectores, simular en
continuo, registro, quiebros y grupo «Conversión BCD»). Las trece piezas de cableado, con
`tools/t-lib-wiring.cjs` (paleta, símbolos y el POR en marcha). Los integrados,
con `tools/t-chips.cjs`; el ida y vuelta plano ⇄ placa, con `tools/t-sync.cjs`
(las dos aceptan `BW_URL`).

El 3D tiene tres sondas propias: `tools/t-mount-2d.cjs` (**25**: aro en el
agujero, cable de goma, resaltado de red al pasar por un cable, cuatro vistas y
el plano cenital), `tools/t-mount-3d.cjs` (**29**: proyección ortogonal —también
con vista
de arriba, que es donde se rompía—, modos de voltaje y
corriente con su leyenda, funda del cable, rejilla, ejes, contorno, huella al
arrastrar y pivote por teclado) y `tools/t-board-views.cjs` (**16**: que cada
integrado y el visualizador lleguen a las dos vistas con sus patas).

`tests/chip-symbols.test.js` es el vigilante del símbolo de cada integrado
(§4.6): las 119 con familia, sin patas solapadas, todas dentro de la caja, las
de señal con punto de conexión y VCC/GND sin él, las salidas del símbolo contra
las que escribe el modelo (sondeando con doce patrones), NAND/XOR/7474/74161
leídos por las redes del plano y el puente plano ⇄ placa.

`node tools/t-audit-features.cjs` es la sonda de la auditoría (§4.13): **31
comprobaciones** en Chrome que recorren una por una las diez ausencias de §4.7
—deshacer y rehacer (también en el 3D), niveles de pata, resaltado de red,
copiar/pegar, girar, SVG/PNG/PDF/CSV, filtro de integrados, osciloscopio con
traza, three.js servido del proyecto, 9 variables y 7 salidas, subcircuitos— y
añaden los bancos de ocho, el reparto de la tira y el zoom por zona de las dos
vistas de la placa. Acepta `BW_URL`, así que se pasa igual contra el árbol de
trabajo y contra `dist/`.

`tests/board-layout.test.js` vigila el reparto de las tiras (§4.13): el de
siempre con tres piezas, que ocho quepan sin solaparse, que el paso no baje de
28, que dieciséis hagan crecer el lienzo y que un banco no invente integrados ni
cables.

**Accesibilidad y móvil** (§4.37) tienen una sonda cada una.
`node tools/t-a11y.cjs` (**13**) mide las once páginas: nombre accesible de cada
control —contando los del panel de ajustes, que está cerrado—, barra de estado
anunciada, contraste AA en `light`/`ivory`/`sepia` (4,5:1 el texto, 3:1 los
iconos), anillo de foco al tabular de verdad, teclado del menú (el foco entra en
la opción marcada, flechas, Escape que devuelve el foco al botón) y los hitos
`main`/`banner` **leídos del árbol de accesibilidad de Chrome** por CDP, no del
DOM. `node tools/t-mobile.cjs` (**6**) abre a 390×844 con `hasTouch`: ninguna
página se desborda, ningún botón baja de 40 px en el lado corto, el pellizco de
dos dedos hace zoom y un dedo arrastra la vista —los dos gestos se miden por lo
que se ve (`#zoomLevel` y el `transform` del lienzo), no por un global—.

Las 88 sondas de Chrome se lanzan de una vez con `node tools/run-probes.cjs`
(y con `--dist`, cuatro más contra el paquete):
cada una declara si quiere el **host** o la **página** en `BW_URL`, el lanzador
levanta sólo los servidores que hacen falta (3000 y, con `--dist`, 3110 para
`dist/`), pone 240 s por sonda —y la sonda que lo necesita pide el suyo con
`timeout` en la tabla, como la auditoría de botones—, imprime tabla y sale con
1 si alguna falla. Es lo que corre el job `sondas` de la integración continua.

`tests/lab.test.js` cubre el motor del laboratorio: unión de redes, VCC/GNDimplícitos, cable duplicado, borrado en cascada, conflicto de dos salidas,
oscilación, flanco de subida del 7474 (y que **no** se cargue solo al ponerlo),
CLR/PRE asíncronos, conteo y borrado del 74161, decodificador 74138 y vuelta
redonda a nivel de pata para cinco circuitos en `sop` y en `nand`.

Comprobación en navegador real (Chrome vía Playwright, 17 oct):

- 7 páginas, HTTP 200, **0 errores de consola**.
- Cabecera de las tres pantallas del traductor: sólo marca + tuerca, sin `nav`.
- Caja de pasos: esquemático `1213×66 215×134` (encima de «Componentes»);
  protoboards `521×64 397×50` (barra centrada bajo la cabecera). Sin solapes y
  sin desbordamiento horizontal a 1440, 1024 y 900 px.
- Traductor: colocar (1 clic = 1 componente), arrastrar, cablear pin a pin,
  deshacer, cargar el ejemplo LED, recargar y conservar el circuito; el ejemplo
  llega a la protoboard (R1, D1 y BT1 colocados, 1 jumper y 2 terminales).
- 3D: canvas WebGL vivo con la placa, la pila y los cables.
- El tutorial señala la caja de pasos en su paso 6 (rect del foco = rect de la
  caja).

Comprobación del laboratorio en navegador real (19 oct):

- `node tools/t-dist-lab.cjs` sirve `dist/` en el 3110 y comprueba de punta a
  punta: las 7 páginas (200, 0 errores, 0 desborde), añadir un integrado,
  cablear dos patas, la mayoría de 3 conmutando (LED 0 → 1 → 1) y el botón
  `Paso`. Todo en verde.
- Mayoría de 3: las 8 filas recorridas con los interruptores de la placa; el LED
  coincide con la tabla en todas (`bad: 0`), sin errores de consola.
- Cableado a mano: pulsar pata → aparece el marcador `d2-cablefrom` → pulsar la
  segunda pata → el número de cables sube (15 → 16) y aparece «Volver a la
  traducción» (`S.labCustom`).
- Las cuatro implementaciones, ya en `dist/`: `sop` 4 compuertas / 10 cables,
  `pos` 4 / 10, `two` 5 / 11 y `nand` 10 / 22, con «The circuit matches the
  table» en las cuatro y 0 errores de consola. El desplegable sale traducido.
- Añadir integrados desde la paleta (2 → 3), `Paso` avanza un flanco y el reinicio
  vuelve a 2 integrados.
- Pulsar sobre la curva de un cable abre la sección «Cable» y `Supr` borra
  exactamente 1 cable.
- Aviso de comprobación del montaje: «1 fila no coincide con el montaje.»
- 74LS74 montado a mano en el navegador (SW→D, SW→CLK, Q→LED nuevo):
  `D:0,CLK:0,Q:0` → `D=1` → `CLK↑` da `Q:1` → `D=0` conserva `Q:1` →
  `CLK↓` conserva → `CLK↑` da `Q:0`. Comportamiento de libro, LED siguiendo a Q.
- 3D: canvas 938×722, raycast de pata acertado en (455,418) → estado
  «Primer extremo elegido. Pulsa otra pata.»
- Coste: 6 variables (64 filas) con montaje a mano → **7 ms** por conmutación,
  incluida la comprobación fila por fila.
- Interfaz en inglés revisada: «Parts / Basic gates / Combinational / Sequential /
  Display», «Built by hand: the table no longer rebuilds it.»,
  «The assembly does what the table says, row by row.», «Back to the
  translation».


### Copias

- `backup/2026-10-17-pre-unificacion/` — antes de unificar los tres entornos.
- `backup/2026-10-17-post-pasos/` — versión actual, con `dist/` incluido.

### Publicación

`tools/build-deploy.js` arma `dist/` en seis pasos, y los seis importan:

1. **Copia** las páginas, `css/`, `js/`, `vendor/`, `api/`, `ejemplos/`, `img/`,
   `icons/` y `formato/`, y **ofusca `translator.js`** si el equipo tiene
   `javascript-obfuscator` (126,9 → 122,8 KB, perfil «ligero»). Si no lo tiene,
   avisa y lo publica en claro.
2. **Inyecta la nube**: lee `SUPABASE_URL`/`SUPABASE_ANON_KEY` del entorno o de
   `supabase/cloud.json` y las escribe **sólo** en `dist/js/auth/config.js`. En
   el repositorio ese archivo va vacío a propósito.
3. **Comprueba el grafo de módulos** (`tools/imports.cjs`): si una página pide
   un archivo que no está en `dist/`, **aborta**. Un `import` roto no rompe ese
   archivo: deja la página entera sin JavaScript, que es lo que pasó el 27 oct.
4. **Minifica** `js/` y `css/` con `esbuild` (3 364 → 1 933 KB en 188 módulos y
   14 hojas), si está. `sw.js` y `translator.js` se quedan fuera: al primero le
   escribe la versión y la lista `CORE`, y el segundo va ofuscado. Ojo con
   `charset`: sin `utf8`, esbuild escapa el japonés a `\uXXXX` y `i18n-ja.js`
   **crecía** de 234 a 327 KB.
5. **Versiona las URLs**: saca una versión del contenido ya publicado
   (`bw-…`, la misma que el service worker) y la escribe en **608 referencias**
   —el HTML, los `import`/`import()`/`new URL(...)` de los módulos y la lista
   `CORE` del worker—. Es lo que permite servir `css/` y `js/` con un año de
   `immutable` sin que nadie se quede con la versión vieja. **Una sola versión
   para todo el despliegue**, no un hash por archivo: con hash por archivo hay
   que subir el del padre cada vez que cambia un hijo, o el padre cacheado
   sigue pidiendo el hijo viejo. Si alguna referencia versionada apunta a un
   archivo que no está, **aborta** (sería un 404 y una página muerta).
   `vendor/` no se versiona: su `importmap` mapea un **prefijo**
   (`three/addons/`), y un prefijo no admite `?v=`; va con una semana de caché.

`vercel.json` añade lo que el build no puede: `installCommand` para que Vercel
instale `esbuild` (si fallara, el build publica igual, sin minificar), las
cabeceras de seguridad por página y la caché.

Cuatro sondas miran el paquete, no las fuentes: `t-dist-lab` (el entorno digital
de punta a punta), `t-dist-extra`, **`t-dist-pages`** (las doce páginas: HTTP
200, título y cero errores de consola) y **`t-cache`** (sirve `dist/` con las
cabeceras de `vercel.json` y cuenta peticiones: la segunda visita no pide ni un
`css/` ni un `js/`). Se lanzan con `node tools/run-probes.cjs --dist`.

## 8. Deuda conocida

Revisada el 26 de octubre. La tabla de antes tenía trece filas y siete estaban
tachadas: se mezclaba lo que falta con lo que ya se cerró. Aquí sólo queda lo
que **de verdad** está abierto, con la decisión tomada o el motivo por el que no
se toca. Lo cerrado va detrás, en una lista corta.

### Lo que queda abierto

| Qué | Estado y por qué |
| --- | --- |
| El **7477** (decodificador BCD a 7 segmentos) | **Bloqueado, no es código.** No hay hoja de datos pública del 7477 ni vector propio, así que el modelo no se puede comprobar contra nada (P1-01, `planes/ESTADO.md` §3.1). Es la única pieza del catálogo que falta por esta razón |
| **Las cuentas del dueño** | En producción la nube **ya funciona** (`0001_init.sql` aplicado, login con Google, claves en `supabase/cloud.json` que el build inyecta en `dist/`); lo que falta está en `planes/ESTADO.md` §3.1: aplicar **`0002_comunidad_y_clases.sql`**, el dominio, publicar la pantalla de consentimiento de Google, la revisión legal (L-16) y las claves del asistente (§4.40). En el repo `js/auth/config.js` va vacío a propósito: sin esos valores no se descarga el SDK y la app es local, y hay una sonda que lo comprueba |
| **La isla digital**: `js/digital/{netlist,schematic,sim,translate}.js`, **713 líneas** | Ninguna página los carga: `translate.js` importa a los otros dos y a él no lo importa nadie. No es código muerto por descuido, es el resto de un camino que se sustituyó por `js/digital/lab/`. Sus suites pasan, así que no estorba; borrarlos se llevaría `tests/analyze.test.js` y parte de `tests/digital.test.js`. **Decisión pendiente del dueño** (ver §9 y `planes/ESTADO.md` §2) |
| **13 nombres duplicados** entre el 3D en línea y `js/protoboard/` | Eran 18; los 5 que se podían unificar ya están (§4.14). Los 13 que quedan tienen su razón escrita y `node tools/dup-report.cjs --check` falla si aparece una copia nueva sin explicar |
| **Herramientas modales** | Una herramienta con modo —empezar, ajustar, cerrar— en vez de un gesto suelto por acción. Hoy se arrastra de la paleta, el cable se tiende con `pendingPin` y lo demás va por menú contextual. **Se deja así a propósito:** el modo hace falta cuando no hay DOM donde colgar una paleta, y aquí la paleta está |
| **El análisis es estimado, no MNA** | Un análisis nodal resolvería MNA con una descomposición LU; aquí el motor es de niveles lógicos y los modos Voltaje/Corriente pintan 0/5 V y la carga `nº entradas × IIH/IIL` (§4.29). **Decisión del 25 oct:** se trabaja en 1 y 0, y el osciloscopio de §4.44 lo dice en su chapa |
| **El PLA de la placa** es fijo 4 × 8 × 4 | El del esquemático ya es 1–8 × 1–8 con términos ilimitados; el de la placa es un DIP-14 y no se redimensiona, que es lo correcto para esa pieza |
| **`t-3d-parity` sigue en «REVISAR»** | Por 2 px de cian en el borde del anillo de un LED. El fallo de verdad —el anillo tapado por el DIP— está cerrado desde el 25 oct (P1-02). Lo que queda es una diferencia de redondeo entre dos capturas, no un defecto del montaje |

### Lo que se cerró, y no vuelve a la tabla

Buses en la placa (§4.27) · subcircuitos anidados —nunca fueron un problema, se
comprobó con tres niveles y JSON de ida y vuelta— · `git init` (§4.26) · el
simulador analógico guarda y restaura (§4.26) · el `74HC595` (§4.26) · el
pliegue de un cable une red (§4.46) · el gizmo de transformación (§4.45) · las
tres piezas mudas, las tipografías locales, el aviso de minimización aproximada,
`js/inspector.js`, el doble `i18n-boot` de `home.html` y `.gitignore` (§4.14) ·
las tres sondas muertas, que se fueron a `backup/2026-10-24-sondas-muertas/`
porque miraban la página antigua y salían como tres fallos que no eran del
programa.

## 9. Siguiente paso razonable

**Esta es la beta funcional: `1.0.0-beta.4`.** Los cuatro entornos hacen lo que
dicen que hacen y está comprobado función por función
(`docs/VERIFICACION-2026-10-26.md`): **103 suites · 1 937 comprobaciones**,
**88 sondas de Chrome** (+5 del paquete), **12 páginas sin un error de consola**
y **`dist/` idéntico al árbol** (272 ficheros, 0 fallos). El árbol se queda en
**31 MB** con lo que la aplicación necesita y nada más.

> **El estado al día y la lista de lo que falta viven en
> `planes/ESTADO.md`**, no aquí. Este documento cuenta **cómo funciona** el
> producto (§1–§7) y su historia (§4.x); lo que queda por hacer y lo que
> depende del dueño se lee en `ESTADO.md` §3, y los diseños de lo que falta, en
> los planes `03` a `09`. Si un número de este documento no cuadra con
> `ESTADO.md`, gana `ESTADO.md`, y si no cuadra con el código, gana el código.

Lo que significa «beta» aquí, para que no se confunda con «a medias»: **el
código está terminado; lo que falta son cuentas, copias y publicación.** Todo lo
que se puede hacer desde el código de un navegador está hecho. Lo que queda
fuera es lo que necesita una cuenta de Google, un dominio, un disco que no sea
éste o una placa física.

### El orden, si se sigue

1. **Cerrar lo del dueño** (`planes/ESTADO.md` §3.1): la copia fuera del disco,
   la revisión legal de los dos textos, el dominio, publicar la pantalla de
   consentimiento de Google y aplicar `0002_comunidad_y_clases.sql`. Es lo único
   que separa «la app funciona» de «la app sirve para lo que se hizo».
2. **Conectar las bases ya escritas** (`ESTADO.md` §2): nueve módulos con su
   prueba y sin interfaz. Es el trabajo con mejor relación esfuerzo/valor del
   proyecto, porque el código ya está.
3. **Regenerar las referencias visuales** para que `t-visual` vuelva a verde
   (`ESTADO.md` §4).
4. **Decidir sobre las islas**: 713 líneas de `js/digital/` que ninguna página
   carga. Borrarlas se lleva tres suites por delante; es decisión del dueño.
5. **El 7477**, sólo si aparece una hoja de datos con la que comprobarlo. Si no,
   se queda fuera y el catálogo sigue en 119 piezas.
6. Después, los planes `03` a `09`, en el orden que fija `planes/00-LEEME.md`.

### Lo que ya no hay que hacer

**La cuenta, la nube y el reparto por prioridades están cerrados** (eran los
planes 01, 02 y 05, borrados el 27 oct; lo que sobrevive de ellos son tres
líneas de `ESTADO.md` §3.1). El CI, la migración de patas verificada contra
`dist/`, el lanzador único de sondas, la accesibilidad, el móvil, el proyecto en
un archivo con la tabla de verdad persistida y las sondas visuales están hechos.
Lo único que sigue abierto de aquel bloque es **P1-01** (el 7477).

**El entorno digital está cerrado** (§4.24 y §4.26): biblioteca **74/74** de
categorías, **69/69** de TTL, **58 entradas de menú, todas con acción**,
dibujar, simular y montar al 100 %, hojas con árbol, apariencia y disposición
de la hoja, y sacar el VHDL de lo que se dibuja. Cada una de las 58 entradas se
pulsa de verdad en `tools/t-menu-all.cjs`; el inventario está en
`js/digital/menu-tree.js` y en `docs/BIBLIOTECA-DIGITAL.md` §5.

**El entorno de montaje** (§4.28) tiene lo que se hace con el ratón: arrastrar
piezas de la paleta y soltarlas en la placa —en 2D y en 3D—, menú contextual con
girar, duplicar, borrar y agrupar, el Arduino de §4.30 (compilador, micro, IDE y
el Uno en las dos vistas) y un 3D que construye sus piezas con pocas mallas
reutilizadas. Quedan fuera, a propósito, la rotulación por textura de cada
integrado y el MNA con tensiones de verdad.

### Cómo volver a comprobarlo todo

```
node tools/audit-integrity.cjs    # import, símbolos, referencias y rutas
node tools/audit-catalog.cjs      # las 119 piezas, los 58 menús, los dos diccionarios
node tools/audit-pages.cjs        # las 12 páginas en Chrome, consola limpia
node tools/test.js                # 103 suites (--fast deja fuera las tres lentas)
node tools/run-probes.cjs         # 88 sondas de Chrome (usa -v para ver todo)
node tools/build-deploy.js --keep # regenera dist/
node tools/audit-dist.cjs         # dist/ contra el árbol, con las reglas del build
node tools/coverage-map.cjs       # qué módulos de js/ no ejecuta ninguna suite
```


**El entorno digital está cerrado** (§4.24 y §4.26): biblioteca **74/74** de
categorías, **69/69** de TTL, **58 entradas de menú, todas con acción**,
dibujar, simular y montar al 100 %, hojas con árbol, apariencia y disposición
de la hoja, y sacar el VHDL de lo que se dibuja. Cada una de las 58 entradas se
pulsa de verdad en `tools/t-menu-all.cjs`; el inventario está en
`js/digital/menu-tree.js` y en `docs/BIBLIOTECA-DIGITAL.md` §5.

**El entorno de montaje** (§4.28) tiene lo que se hace con el ratón: arrastrar
piezas de la paleta y soltarlas en la placa —en 2D y en 3D—, menú contextual con
girar, duplicar, borrar y agrupar, el Arduino de §4.30 (compilador, micro, IDE y
el Uno en las dos vistas) y un 3D que construye sus piezas con pocas mallas
reutilizadas. Quedan fuera, a propósito, la rotulación por textura de cada
integrado y el MNA con tensiones de verdad.

### Cómo volver a comprobarlo todo

```
node tools/audit-integrity.cjs    # import, símbolos, referencias y rutas
node tools/audit-catalog.cjs      # las 119 piezas, los 58 menús, los dos diccionarios
node tools/audit-pages.cjs        # las 12 páginas en Chrome, consola limpia
node tools/test.js                # 103 suites (--fast deja fuera las tres lentas)
node tools/run-probes.cjs         # 88 sondas de Chrome (usa -v para ver todo)
node tools/build-deploy.js --keep # regenera dist/
node tools/audit-dist.cjs         # dist/ contra el árbol, con las reglas del build
node tools/coverage-map.cjs       # qué módulos de js/ no ejecuta ninguna suite
```

Los cuatro auditores salen con 1 si algo falla, así que sirven tal cual en CI.
El orden importa en un solo punto: `audit-dist.cjs` va **después** de
`build-deploy.js`, o comparará el paquete de la versión anterior.
