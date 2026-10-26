# AGENTS.md — breadwire

Guía de trabajo para cualquier agente (o persona) que toque este repositorio.
Si vas a cambiar código, lee esto antes: la mitad de los errores que se han
cometido aquí ya están escritos al final, en «Trampas».

---

## 1. Qué es

**breadwire** es una aplicación web **estática** que traduce un esquema
electrónico dibujado a mano a un montaje real sobre protoboard (2D y 3D), y que
además incluye un simulador analógico y un entorno de electrónica digital.

- Sin backend, sin base de datos, sin cuentas. Todo vive en el navegador.
- **Sin paso de compilación** para desarrollar: los ficheros del repo son los que
  se sirven. `dist/` es sólo el paquete de publicación.
- **Sin `package.json` ni `node_modules` en el repo.** Cero dependencias en
  ejecución. Three.js entra por `importmap` desde CDN en las páginas 3D.
- El idioma **fuente es el español**: los textos se escriben en español y se
  traducen al inglés en `js/i18n.js`.

## 2. Reglas de oro

1. **Nunca abras las páginas con `file://`.** Son módulos ES y el traductor se
   carga por `<script src>`; con `file://` no arranca nada. Siempre por HTTP.
2. **`translator.js` es un script clásico, no un módulo.** Expone
   `window.translateCircuit`, `window.verifyTranslation`, `WIREBOARD_RES`,
   `WIREBOARD_LED_COLORS`, `WIREBOARD_CABLE_COLORS`, `WIREBOARD_NET_ROLES`,
   `WIREBOARD_EASE` y `WIREBOARD_DIP_PINS`.
   Tres páginas lo cargan con `<script src="translator.js">`. Si lo conviertes en
   módulo, se rompe todo. Su lógica **está bien hecha y no se toca** sin una
   razón medida y con las 36 pruebas del traductor en verde antes y después.
3. **Todo texto visible nuevo necesita su clave en `DICT.en` de `js/i18n.js`.**
   La clave **es** la cadena en español, literal y exacta (incluidos los `…` y
   los `<b>` del marcado interno). `DICT.es` se construye solo como identidad.
   Una clave que falte no rompe: se queda en español. Por eso no se nota.
4. **La cabecera es de la marca y de la tuerca, y de nada más.** No metas botones
   ni navegación en `<header>`. Los pasos del traductor van en su caja
   (`.step-box`), fuera de la cabecera.
5. **No se cambia de entorno desde dentro de un entorno.** Se cambia pulsando el
   pan (`.brand` / `.sim-brand` → `home.html`), donde están las tres tarjetas.
6. **Antes de tocar nada estructural, haz copia** en `backup/<fecha>-<motivo>/`
   (ver §6).
7. **No borres `.workbuddy-ai/`**: guarda la memoria de trabajo del proyecto.

## 3. Cómo se arranca

```bash
node tools/serve.js            # http://localhost:3000
PORT=8080 node tools/serve.js  # otro puerto
```

Páginas:

| Página | Qué es |
| --- | --- |
| `start.html` | puerta de entrada (`entryHtml`), redirige a `home.html` |
| `home.html` | portada: las tres tarjetas de entorno |
| `index.html` | **Traductor** · editor de esquemático (paso 1) |
| `protoboard.html` | **Traductor** · montaje 2D (paso 2) |
| `protoboard3d.html` | **Traductor** · montaje 3D (paso 3) |
| `simulador.html` | **Simulador** analógico (beta) |
| `digital.html` | **Digitales** · tabla → esquemático → 2D/3D, constructor y simulador (beta) |

## 4. Mapa del árbol

```
translator.js          motor de traducción (script clásico, 111 KB) — NO tocar a la ligera
css/theme.css          variables de tema (claro/oscuro), tipografías, cristal
css/shell.css          cabecera compartida (tuerca) + caja de pasos .step-box
css/editor.css         editor de esquemático
css/protoboard.css     montaje 2D/3D
css/sim.css            simulador analógico
css/digital.css        entorno digital
css/home.css           portada

js/i18n.js             diccionarios ES→EN (672 claves) + t(), initI18n(), setLang()
js/i18n-boot.js        arranque temprano del idioma (evita el parpadeo)
js/theme.js            temas + tuerca (#themeGear dentro de div.hdr-settings)
js/shell.js            capa común: initShell() → initI18n() + tuerca si falta
js/lock.js             bloqueo «Fijar» del circuito (compartido)
js/help.js             ayuda / atajos
js/tutorial.js         tutorial guiado por pasos (una vez por navegador)
js/dropdown.js         menús desplegables compartidos
js/inspector.js        CÓDIGO MUERTO — nadie lo importa; no lo uses de ejemplo

js/editor/             editor de esquemático (22 módulos, 4 409 líneas)
js/protoboard/         montaje 2D: colocación, jumpers, MCU, exportación (23 módulos, 4 185 líneas)
js/sim/                motor y vistas del simulador analógico (10 módulos, 2 383 líneas)
js/digital/            tabla, Quine-McCluskey, compuertas, biblioteca estilo Logisim, netlist, simulación, 2D y 3D (15 módulos)
js/digital/lib.js      catálogo de componentes (buses, plexores, aritmética, memoria, E/S) y su semántica
js/digital/lab/        laboratorio del 097: catalog.js + catalog-more.js (88 integrados y la PLA) y engine.js (redes + settle)
js/digital/arduino/    el Arduino: compiler.js (sketch → JS), runtime.js (el micro), attach.js (micro ↔ laboratorio), ide.js (pestaña), examples.js

tests/                 9 suites de node (sin dependencias)
tools/                 serve.js, build-deploy.js, render-multiboard.js, t-*.cjs, shots-pasos.mjs
docs/                  DIAGRAMA-FLUJO.md (referencia), REVISION-PROYECTO-*.md, PROYECTO.md
backup/                copias fechadas del árbol completo
dist/                  paquete de publicación (generado; no editar a mano)
libros/                material de consulta, 11 GB — nunca entra en `dist/` ni en git
```

## 5. Pruebas

```bash
node tools/test.js                    # 44 suites · 1192 ok · ~4,5 min
node tools/test.js --fast             # 42 suites · 1184 ok · 18 s
node tests/arduino.test.js                          # 27 ok (compilador, micro, laboratorio)
node tests/logic-proof.test.js                      # 5 ok (QM y placa contra fuerza bruta)
node tests/datasheet.test.js                        # 19 ok (pinouts y vectores reales si hay fixture)
node tests/symbology.test.js                        # 5 ok (plano = 2D = 3D = datasheet)
node tests/catalog-097.test.js                      # 38 ok
node tests/translator.test.js                       # 36 ok
node tests/digital.test.js                          # 30 ok
node tests/lib.test.js        # 37 ok (biblioteca de componentes)
node tests/lab.test.js                              # 25 ok
node tests/appearance.test.js                       # 25 ok (símbolo y puntos de control)
node tests/sub-layout.test.js                       # 12 ok (disposición de patas)
node tests/logisim-menus.test.js                    # 16 ok (paridad de menús)
node tests/chip-595.test.js                         # 13 ok (74HC595 contra el datasheet)
node tests/vhdl.test.js                             # 14 ok (exportar .vhd)
node tests/sim-store.test.js                        # 12 ok (guardado del analógico)
node tests/rows.test.js                             # 6 ok
node tests/clock.test.js                            # 5 ok
node tests/cable-surface.test.js                    # ok
node --experimental-vm-modules tests/modules.test.js     # ok
node --experimental-vm-modules tests/multiboard.test.js  # ok
```

Las dos últimas necesitan `--experimental-vm-modules` porque simulan el DOM con
`vm`. Ninguna necesita navegador.

Para comprobar la interfaz de verdad hace falta Playwright y un Chrome
instalado. **Las sondas no lo cargan por su cuenta**: piden `tools/_pw.cjs`, que
prueba primero el paquete del proyecto y después el del espacio de trabajo, así
que `node tools/t-xxx.cjs` funciona sin configurar `NODE_PATH`:

```js
const { chromium } = require('./_pw.cjs');
const browser = await chromium.launch({ channel: 'chrome' });
```

Y ojo con `BW_URL`, que no significa lo mismo en todas: las que componen
`BASE + '/digital.html'` quieren el **host** (`http://127.0.0.1:3000`) y las que
abren `BW_URL` tal cual quieren **la página** (`…/digital.html`). Darle la página
a las primeras las deja en 404 y el fallo aparece como un `Timeout` esperando un
botón que sí existe.

Para barrer todas de una vez:

```bash
node tools/run-probes.cjs            # las 51, en serie, tabla ok/falla
node tools/run-probes.cjs menu 3d    # sólo las que encajen con esos textos
node tools/run-probes.cjs --list     # qué hay, y con qué URL
node tools/run-probes.cjs --dist dist  # las del paquete publicado
```

Cada sonda declara en esa tabla si quiere el **host** o **la página** en
`BW_URL`; el lanzador levanta los servidores que falten (3000 y, con `--dist`,
el 3110 sirviendo `dist/`), pone 240 s por sonda y sale con 1 si alguna falla.
Si hace falta una sola a mano, sigue valiendo lo de siempre: `BW_URL` con el
host si compone `BASE + '/algo.html'`, y con la página si la abre tal cual.

`tools/t-i18n-scan.cjs` es la única que **sale con 1 a propósito** cuando
encuentra algo: es un barrido de textos sin traducir, no una sonda de interfaz.
Con `BW_SELFTEST=1` se cuela un texto sin traducir y comprueba que lo caza (si
no, un «0 textos» no distingue «está traducido» de «no mira»). Ojo con el cebo:
la aplicación tiene un observador del DOM que traduce lo que se inyecta después
de cargar, así que un texto que sea clave del diccionario se traduce antes de
que el barrido lo vea.

Ejemplo completo y útil: `tools/shots-pasos.mjs` (capturas + comprobación de
posiciones). Ojo: en bash, `/tmp` es `C:\Users\ALEJAN~1\AppData\Local\Temp`; si
un script de Python recibe una ruta `/tmp/...` no la encuentra.

## 6. Recetas

**Publicar** (`dist/`): hace falta el ofuscador, que **no** está en el repo.

```bash
NODE_PATH="C:/Users/Alejandro/.workbuddy-ai/binaries/node/workspace/node_modules" \
  node tools/build-deploy.js
```

Copia los 7 `.html`, `css/`, `js/`, el logo y `vercel.json`, y ofusca
`translator.js`. Si cambias una página o un CSS, **vuelve a construir `dist/`** o
publicarás la versión anterior.

Con `--keep` no se vacía `dist/`: reescribe encima y quita sólo lo que ya no
existe en el origen. Es lo que hay que usar si un servidor está mirando `dist/`
(vaciarlo lo deja sin archivos a media faena) y evita tirar doscientos archivos
que se van a reescribir igual:

```bash
node tools/build-deploy.js --keep
```

**Copia de seguridad**: replica la estructura del repo (sin `dist` opcional, sin
`libros`, sin `.workbuddy-ai`) en `backup/AAAA-MM-DD-motivo/` y anota en la
memoria qué cambió.

**Añadir un texto**: escríbelo en español en el HTML/JS y añade
`'Texto exacto': 'English text',` en `DICT.en`. Comprueba que no existía ya
(hay 19 claves duplicadas heredadas, todas con el mismo valor; no añadas más).

**Añadir una página**: copia la cabecera de otra página (marca + tuerca),
enlaza `css/theme.css` y `css/shell.css`, añade `js/i18n-boot.js` y
`js/shell.js`, y métela en `FILES` de `tools/build-deploy.js`.

## 7. Trampas (todas han pasado ya)

- **El fantasma cuenta como componente.** Con una herramienta activa, el lienzo
  dibuja un `<g class="comp ghost" data-comp="ghost">`. Si cuentas
  `#svg .comp` sale uno de más: usa `#svg .comp:not(.ghost)`.
- **La paleta nace plegada.** Para colocar algo por script: clic en `.phead`,
  luego en `.pitem[data-tool="…"]`, y después clic en el lienzo. Un clic en el
  lienzo = un componente; para arrastrar hay que volver a `Seleccionar`
  (`Esc` o `V`), si no el clic sigue colocando.
- **El tutorial tapa los clics.** `.bw-tour` es un overlay a pantalla completa y
  Playwright se queda esperando. O pulsas `[data-skip]`, o siembras
  `localStorage['wireboard.tutorial.v1']` antes de cargar.
- **El idioma por defecto es `en`** (`DEFAULT_LANG`). Para ver la app en español
  o en japonés hay que poner `localStorage['wireboard.lang.v1'] = 'es'` (o `'ja'`).
- **Hay tres lenguas**: `DICT.en`, `DICT.es` (identidad) y `DICT.ja`, que vive en
  `js/i18n-ja.js`. Al añadir una clave hay que añadirla a `en` **y** a `ja`
  (`tests/i18n.test.js` lo exige); `lookup()` cae al inglés si falta.
- **Los textos que vienen de datos se escapan al test de i18n.** Para eso está
  `node tools/t-i18n-scan.cjs` (`BW_LANG=ja|es`): abre las siete páginas en
  Chrome y busca en el DOM lo que siga en otro idioma.
- **`i18n.js` ya NO está en CRLF** (se reescribió en LF; comprobado con
  `grep -c $'\r'` = 0). Al añadir claves, sigue usando `split(/\r?\n/)` en los
  scripts por si vuelve: no cuesta nada y ahorra el fallo clásico.
- **La tuerca se añade como último hijo del `<header>`.** Por eso la regla es
  `html header .hdr-settings{margin-left:auto}` y por eso `css/shell.css` usa
  selectores con `html` delante: tiene que ganar a `editor.css`,
  `protoboard.css` y `sim.css`, que reparten la cabecera a su manera.
- **Por debajo de 980 px la paleta deja de ser columna** (`editor.css`). La caja
  de pasos se pone en fila ahí mismo; si no, se come 134 px de alto.
- **`gateEval()` compara por familia** (`type.replace(/\d+$/,'')`) para entender
  `nand3`/`nand4`. Si vuelves a comparar el tipo exacto, toda placa sólo-NAND
  simula 0 y parece que el circuito está mal.
- **`board.js` calcula `sw.y`/`led.y`**, no `view2d.js`. Si lo mueves de vuelta al
  2D, el 3D sale vacío cuando el usuario no ha abierto antes el 2D.
- **`libros/` son 11 GB.** No lo copies a ningún sitio, no lo metas en `dist/` y
  no lo des de alta en git: el repositorio existe desde el 24 oct y `.gitignore`
  ya lo deja fuera, igual que `crumb-desencriptado/` (3,1 GB), `dist/`, `backup/`,
  `shots/`, `.workbuddy-ai/` y `SimuladorDigital_097/`. Un `git add -A` sin mirar
  se lleva 3 GB por delante.
- **`home.html` carga `i18n-boot.js` dos veces** (heredado). Es idempotente, pero
  no lo imites.
- **Las respuestas de mentira del asistente van sobre el netlist que manda el
  panel.** El que guarda el editor llama a las redes `N1`, `N2`, `N3`; un mock
  que invente `VCC`/`GND` se pasa los tres intentos fallando con «net VCC
  connects only R2.1». Y si pulsas «Aplicar al lienzo» dos veces, coge el último
  botón habilitado (`.bot-btn.primary:not([disabled])`): el primero se queda
  deshabilitado y Playwright espera 30 s.
- **No compares piezas con `JSON.stringify` para saber qué cambió.** El netlist
  del editor trae `bands` (las bandas del resistor) y el de `applyChanges` no, así
  que toda pieza con bandas salía como «Cambia». Para eso está la firma de
  `diffNetlists()`, que sólo mira tipo, valor, color y patas.
- **`dist/` no se puede vaciar si un servidor lo está mirando** (la página se
  queda sin archivos a media faena). Usa `node tools/build-deploy.js --keep`:
  reescribe encima y quita sólo lo que ya no existe en el origen.

## 8. Estado actual (25 oct 2026)

- El esquemático del entorno digital tiene la biblioteca de componentes estilo
  Logisim Evolution: buses de 1–32 bits, plexores, aritmética, memoria,
  biestables, contadores, RAM/ROM y E/S. Cobertura y límites: `docs/LOGISIM.md`.
- La tabla se puede reconstruir desde el circuito dibujado («Tabla desde el
  circuito»), además del camino inverso que ya existía.
- El esquemático dibujado a mano persiste en `wireboard.digital.circuit.v1` y
  en el JSON de Guardar, con el estado de memorias y biestables.
- **Sí hay** subcircuitos guardados —y **anidados**, probado con tres niveles y
  con ida y vuelta por JSON—, hojas múltiples con árbol, editor de apariencia,
  importación de `.circ` de Logisim y exportación de **VHDL**
  (`js/digital/vhdl.js`).
- **Buses en la placa** (desde el 24 oct, `docs/PROYECTO.md` §4.27): un grupo de
  cables en paralelo se dibuja como una línea gruesa con derivaciones y rótulo
  `×N`, en 2D y en 3D. No cambia ninguna red: el bus es cómo se ve el cable
  plano, no otra conexión.
- **El 3D es un entorno de montaje** (§4.28): las piezas se arrastran de la
  paleta y caen donde se sueltan (`dropAt()` en las dos vistas) y el botón
  derecho abre el menú de la placa (girar, duplicar, borrar, agrupar en bus).
  CRUMB no se porta: es Unity IL2CPP y sus assets son de un juego de Steam.
- La placa monta los **119** integrados del catálogo, `74HC595` incluido.
- El simulador analógico **guarda** en `wireboard.sim.v1` (`js/sim/store.js`).
- **Arduino Uno** (§4.30 de `docs/PROYECTO.md`): pieza `mcu` de la placa, pestaña
  **Arduino** con el IDE, compilador propio en `js/digital/arduino/` (tipos del
  ATmega328P, errores con línea) y micro con reloj virtual. El sketch viaja en
  `comp.code`; el micro en `comp._mcu` (no se guarda). Sonda `window.__bwide`.
- La lógica está probada **sin el código que se prueba** en
  `tests/logic-proof.test.js` (QM exhaustivo hasta 4 variables contra fuerza
  bruta, cadena tabla → placa → patas y pinouts contra el datasheet).

- 7 páginas sirviendo 200 por HTTP, **0 errores de consola** en Chrome real.
- **42 suites · 1172 comprobaciones** en verde; `--fast`, 40 · 1164.
- Sonda del Arduino: `tools/t-arduino.cjs` (24, contra el árbol y contra `dist/`).
- `t-3d-parity` dice «REVISAR» por 2 px cian sin nada señalado: **ya pasaba antes**
  del 24 oct (comprobado sirviendo `backup/2026-10-24-pre-arduino/`); no es del Arduino.
- Sondas de navegador con Playwright en `tools/t-*.cjs` (el bus en
  `tools/t-bus.cjs`, 20 comprobaciones; arrastrar y soltar y menú contextual en
  `tools/t-3d-edit.cjs`, 19; las dos contra el árbol y contra `dist/`).
- `dist/` se regenera con `tools/build-deploy.js` (no editar a mano).
- Repositorio `git` desde el 24 oct (primer commit `420077b`).
- Detalle funcional y deuda pendiente: `docs/PROYECTO.md` §8 y §9.
- Diagramas y flujo interno: `docs/DIAGRAMA-FLUJO.md`.

### Traductor v10 (25 oct 2026)

- **Rieles por placa**: cada placa trae sus 4 rieles (`railNodeId(rid, mi)` en
  `js/protoboard/board.js`; placa 0 = `rail-top+`, las demás `rail-top+@1`…).
  Antes todas compartían un único nodo y el traductor creía unidas placas que
  no lo están. 2D y 3D usan el mismo id.
- **Cableado único** (`routeAssembly`): árbol mínimo (Kruskal) con el riel como
  nodo y distancias físicas; al final se rutean dos cableados (vuelo de pájaro y
  distancia real) y se queda el mejor. Medidor en 2×2: 56 cables, 644 de
  longitud, rodeo máx. +16 (v9.5: 64 cables, 1703, +68).
- **Densidad**: 10 % = compacto (valor de serie), crece sin saltos hasta 95 %,
  medida por placa. Configuraciones viejas (sin `densityV`) ≤ 60 % migran a 10 %.
- **Worker**: registra `onmessage` antes del `import()` (antes el primer pedido se
  perdía y el mando se quedaba en «Calculando…»); si falla, se traduce en línea.
  El 3D también pide al Worker y su clave de caché incluye filas × columnas.
- Comprobador físico independiente: `tests/helpers/physical-check.js`; suite
  `tests/translator-v10.test.js` (13) y sonda `tools/t-translator-v10.cjs` (23).
- Verde: translator 36, v10 13, cable-surface 5, multiboard, modules.
- Copia previa: `backup/2026-10-25-pre-traductor-v10/`. `dist/` regenerado con
  `node tools/build-deploy.js --keep` (sin vaciar; ver más abajo).
