# AGENTS.md — breadwire

Guía de trabajo para cualquier agente (o persona) que toque este repositorio.
Si vas a cambiar código, lee esto antes: la mitad de los errores que se han
cometido aquí ya están escritos al final, en «Trampas».

---

## 1. Qué es

**breadwire** es una aplicación web **estática** que traduce un esquema
electrónico dibujado a mano a un montaje real sobre protoboard (2D y 3D), y que
además incluye un simulador analógico y un entorno de electrónica digital.

- El proyecto funciona **sin backend, sin base de datos y sin cuenta**: todo
  vive en `localStorage`. Hay dos capas opcionales que se encienden con
  configuración: `api/bot.js` (asistente con Gemini/Groq) y Supabase
  (`js/auth/`, login con Google y proyectos en la nube). Sin claves, ninguno
  de los dos hace una sola petición.
- **Sin paso de compilación** para desarrollar: los ficheros del repo son los que
  se sirven. `dist/` es sólo el paquete de publicación.
- **Sin `package.json` ni `node_modules` en el repo.** Cero dependencias en
  ejecución. Three.js y Blockly están **vendorizados** en `vendor/` y se sirven
  desde el propio sitio: las vistas 3D ya no dependen de un CDN.
- **El paquete sí se compila, pero fuera del repositorio**: `build-deploy.js`
  ofusca `translator.js` y minifica `js/` y `css/` **si el equipo tiene** el
  ofuscador o `esbuild` (en Vercel los instala el `installCommand`). Si no
  están, publica igual sin ellos y lo dice. `node_modules/` está en
  `.gitignore`: nunca entra al árbol.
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
   pan (`.brand` / `.sim-brand` → `home.html`), donde están las cuatro tarjetas de entorno.
6. **Antes de tocar nada estructural, haz copia** en `backup/<fecha>-<motivo>/`
   (ver §6).
7. **No borres `.workbuddy-ai/`**: guarda la memoria de trabajo del proyecto.
8. **Aquí pueden trabajar dos manos a la vez.** **Desde el 30 oct, con el plan
   definitivo (`planes/PLAN.md`), WorkBuddy trabaja solo y puede tocar
   cualquier zona —interfaz incluida— cuando lo pida una tarea del plan;
   lo de abajo queda como mapa de quién conoce cada parte.** El reparto está en
   `planes/COORDINACION.md` §2 (por tarea, según el `Quién` de `planes/PLAN.md`; antes era por carpetas): la **interfaz** —páginas, `css/`, `vendor/`,
   `translator.js`, `js/i18n*.js` y **todo `js/` que una página cargue**, que
   incluye `js/auth/`, `js/bot/`, `js/design/` y `js/parts/`— la lleva Claude
   Code con el dueño; las **herramientas y la verificación** (`tools/`,
   `tests/`, `docs/VERIFICACION-*.md`, `planes/`) las lleva el otro agente.
   **La frontera, para lo que no esté en la lista: si una página lo carga, es
   interfaz; si no lo carga ninguna (los ocho de `ESTADO.md` §2), no lo es** —
   ahí se puede escribir la prueba que falta y corregir un fallo demostrado con
   ella, pero no añadir pantalla. No se edita la zona del otro: si una prueba
   falla por la interfaz, se avisa, no se arregla por cuenta propia.
9. **La puerta va antes que la página.** Las nueve páginas de la aplicación
   llevan `<script src="js/gate.js"></script>` en el `<head>`: si alguien abre
   una de ellas sin haber pasado por `login.html`, vuelve a la puerta. Es un
   **script clásico y bloqueante** a propósito — como módulo sería diferido y
   la portada se pintaría antes de saltar. Las que no lo llevan es por algo:
   `login.html` (es la puerta), `start.html` (sólo redirige),
   `privacidad.html` y `condiciones.html` (tienen que ser públicas). La marca
   vive en `sessionStorage`, así que **la puerta es el paso 1 de cada visita**;
   `breadwire.welcome.v1` (en `localStorage`) sólo decide si saluda.

10. **No todas las páginas pasan por `js/shell.js`.** Tres (`home.html`,
   `protoboard3d.html` y `projects.html`) montan la tuerca llamando a
   `initTheme()` directamente. Cualquier arranque «de toda la aplicación» va en
   `initTheme()`, **no** en `initShell()`, o se queda fuera de esas tres sin que
   nada avise. Se aprendió con el modo aula (ya retirado), que existía y en tres
   páginas no hacía nada.

## 3. Cómo se arranca

```bash
node tools/serve.js            # http://localhost:3000
PORT=8080 node tools/serve.js  # otro puerto
```

Páginas:

| Página | Qué es |
| --- | --- |
| `start.html` | puerta de entrada (`entryHtml`), redirige a `home.html` |
| `home.html` | portada: héroe con los cuatro entornos, sus tarjetas y la ficha técnica |
| `index.html` | **Traductor** · editor de esquemático (paso 1) |
| `protoboard.html` | **Traductor** · montaje 2D (paso 2) |
| `protoboard3d.html` | **Traductor** · montaje 3D (paso 3) |
| `simulador.html` | **Simulador** analógico (beta) |
| `digital.html` | **Digitales** · tabla → esquemático → 2D/3D, editor y simulador (beta) |

## 4. Mapa del árbol

```
translator.js          motor de traducción (script clásico, 127 KB) — NO tocar a la ligera
api/                   proxy opcional del asistente (`bot.js`) y su lógica (`_lib/`)
supabase/              migración SQL con tablas, bucket y políticas RLS (0001 aplicada; 0002 pendiente, `planes/PLAN.md` D-1)
css/theme.css          variables de tema (claro/oscuro), tipografías, cristal
css/shell.css          cabecera compartida (tuerca) + caja de pasos .step-box
css/editor.css         editor de esquemático
css/protoboard.css     montaje 2D/3D
css/sim.css            simulador analógico
css/digital.css        entorno digital
css/home.css           portada

js/i18n.js             diccionarios ES→EN + t(), initI18n(), setLang()
js/i18n-ja.js          diccionario japonés (la clave es la frase española)
js/i18n-boot.js        arranque temprano del idioma (evita el parpadeo)
js/gate.js             la puerta: script clásico en el <head> de las 9 páginas de la app
js/theme.js            temas + tuerca (#themeGear dentro de div.hdr-settings)
js/shell.js            capa común: initShell() → initI18n() + tuerca si falta
js/lock.js             bloqueo «Fijar» del circuito (compartido)
js/help.js             ayuda / atajos
js/tutorial.js         tutorial guiado por pasos (se abre a mano desde la tuerca)
js/missions.js         primeros pasos del esquema: tres misiones que se marcan solas por hechos del modelo (IF-03)
js/dropdown.js         menús desplegables compartidos
js/project-model.js    el proyecto como UN objeto (collect/apply/JSON)
js/templates.js        selector de plantillas y retos de la portada
js/home-hero.js        la escena animada de la portada (IF-01)
js/challenge-bar.js    la barra del reto abierto en el entorno digital
js/challenge.js        retos con corrección automática (plan 06 · N-01)
js/share-url.js        proyecto comprimido en la URL (plan 06 · N-10)
js/metrics.js          analítica opcional, sin cookies (eventos de uso; nunca datos personales)
js/pwa.js              registro del service worker (plan 06 · N-15)
sw.js                  service worker (caché de la app; la VERSION la pone el build)
manifest.webmanifest   manifest de la PWA
icons/                 iconos 192 y 512 de la PWA

js/editor/             editor de esquemático (22 módulos, 4 409 líneas)
js/protoboard/         montaje 2D: colocación, jumpers, MCU, exportación; net-view.js es «Sólo conexiones» (C-08); flow3d.js reparte la corriente de cada red entre los puentes del 3D (C-10) (25 módulos)
js/sim/                motor y vistas del simulador analógico; route.js y flow.js son el trazado sin cruces y la corriente por cable (C-10); limits.js decide qué pieza se pasa de su hoja de datos (IF-08)
js/analog/             adaptadores entre el circuito del Simulador y el netlist (E-03)
js/digital/            tabla, Quine-McCluskey, compuertas, biblioteca de componentes, netlist, simulación, 2D y 3D (28 módulos)
js/digital/lib.js      catálogo de componentes (buses, plexores, aritmética, memoria, E/S) y su semántica
js/digital/lab/        laboratorio digital: catalog.js + catalog-more.js (88 integrados y la PLA) y engine.js (redes + settle)
js/digital/arduino/    el Arduino: compiler.js (sketch → JS), runtime.js (el micro, con el depurador dentro), attach.js (micro ↔ laboratorio), ide.js (pestaña, con Pausa/Paso/puntos de ruptura y el selector de placa), boards.js (Uno/ESP32/Pico), blocks.js (Blockly), examples.js
js/bot/                asistente de circuitos (plan 04): validate.js, run.js, panel.js, apply.js, facts.js
js/auth/               cuenta y proyectos en la nube (opcional; sin config.js no se descarga nada)
js/design/             ERC, BOM y lista de la compra, diagnóstico, guía de montaje, exportación y panel de diseño
vendor/                three.js, blockly y el cliente de Supabase, servidos desde el sitio
ejemplos/              plantillas (.breadwire.json) y retos (retos/index.json)
formato/               JSON Schema del proyecto, publicado

tests/                109 suites de node (sin dependencias); `modules` y `multiboard` son lentas de verdad (14 y 3 min)
tools/                 serve.js, test.js, build-deploy.js (aborta si falta un módulo), render-multiboard.js,
                       t-*.cjs (93 sondas en run-probes), _pw.cjs, probe-noise.cjs, sw-version.cjs,
                       audit-*.cjs (las cuatro auditorías), imports.cjs (el grafo de módulos),
                       make-icons.cjs (los PNG de la PWA), shots-home.cjs (las imágenes de img/home/),
                       shots-temas.cjs (las mismas en cada tema secreto, en img/home/temas/<tema>/),
                       shots-*.cjs/.mjs (capturas para revisar a ojo; dejan sus PNG en shots/)
docs/                  PROYECTO.md, DIAGRAMA-FLUJO.md, DISENO.md, FORMATO-PROYECTO.md, BIBLIOTECA-DIGITAL.md,
                       ARDUINO-COMPAT.md, CUENTA-Y-NUBE.md; historia/ guarda revisiones y registros fechados
planes/                ESTADO.md (lo que hay, medido), PLAN.md (el único plan), COORDINACION.md
backup/                copias fechadas del árbol completo
dist/                  paquete de publicación (generado; no editar a mano)
```

## 5. Pruebas

```bash
node tools/test.js                    # todas; la última completa (29 oct): 108 · 2 012 ok · 655 s
node tools/test.js --fast             # 106 suites · 2 007 ok · ~55 s (30 oct)
node tests/arduino.test.js                          # 27 ok (compilador, micro, laboratorio)
node tests/logic-proof.test.js                      # 5 ok (QM y placa contra fuerza bruta)
node tests/datasheet.test.js                        # 18 ok (pinouts; vectores reales sólo si hay fixture)
node tests/symbology.test.js                        # 5 ok (plano = 2D = 3D = datasheet)
node tests/catalog-chips.test.js                    # 29 ok
node tests/translator.test.js                       # 36 ok
node tests/digital.test.js                          # 30 ok
node tests/lib.test.js        # 37 ok (biblioteca de componentes)
node tests/lab.test.js                              # 25 ok
node tests/appearance.test.js                       # 25 ok (símbolo y puntos de control)
node tests/sub-layout.test.js                       # 12 ok (disposición de patas)
node tests/menu-tree.test.js                    # 17 ok (paridad de menús)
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

**`_pw.cjs` siembra la puerta.** Desde que `js/gate.js` manda a `login.html` a
quien abra una página sin pasar por ella, `_pw.cjs` pone la marca
(`breadwire.gate.v1`) en cada contexto y cada pestaña antes de que cargue nada:
la sonda hace de visitante que ya pasó. Lo hace envolviendo `launch`, así que
`browser.newContext()` y `browser.newPage()` la llevan los dos. La sonda que
quiera probar la puerta de verdad usa **`pw.raw`**, el Playwright sin tocar (así
lo hace `t-gate`). Si una sonda nueva falla aterrizando en `login.html`, es que
se le coló un `require('playwright')` a pelo en vez de `./_pw.cjs`.

Para barrer todas de una vez:

```bash
node tools/run-probes.cjs            # las 93, en serie, tabla ok/falla
node tools/run-probes.cjs menu 3d    # sólo las que encajen con esos textos
node tools/run-probes.cjs --list     # qué hay, y con qué URL
node tools/run-probes.cjs --dist dist  # las del paquete publicado
```

Cada sonda declara en esa tabla si quiere el **host** o **la página** en
`BW_URL`; el lanzador levanta los servidores que falten (3000 y, con `--dist`,
el 3110 sirviendo `dist/`), pone 240 s por sonda y sale con 1 si alguna falla.
Si el 3000 ya está ocupado, comprueba que el servidor que hay sea **de hoy**
(que sirva `.webmanifest` con su tipo); si es de una sesión anterior, lo deja
quieto y levanta el suyo en el primer puerto libre. No hay que matar nada a
mano: el rojo falso de `t-pwa` del 26 oct fue justo eso, un `serve.js` viejo
en el 3000 sirviendo el manifest como `application/octet-stream`.
Si hace falta una sola a mano, sigue valiendo lo de siempre: `BW_URL` con el
host si compone `BASE + '/algo.html'`, y con la página si la abre tal cual.

**Ruido de navegación**: `css/theme.css` activa las transiciones de vista, así que
al encadenar páginas Chrome puede soltar `Transition was aborted … ViewTransition
opt-in disabled` como `pageerror`. Eso **no** es un fallo de la aplicación y se
filtra con `tools/probe-noise.cjs` (`esRuidoDeNavegacion`), que exige las dos
frases del mensaje: un error de verdad dentro de una transición sigue contando.
No copies el regex suelto en una sonda nueva, pide el módulo.

`tools/t-i18n-scan.cjs` es la única que **sale con 1 a propósito** cuando
encuentra algo: es un barrido de textos sin traducir, no una sonda de interfaz.
Con `BW_SELFTEST=1` se cuela un texto sin traducir y comprueba que lo caza (si
no, un «0 textos» no distingue «está traducido» de «no mira»). Ojo con el cebo:
la aplicación tiene un observador del DOM que traduce lo que se inyecta después
de cargar, así que un texto que sea clave del diccionario se traduce antes de
que el barrido lo vea.

### Las cuatro auditorías

Las suites prueban la lógica y las sondas la interfaz. Estas cuatro comprueban
que **lo declarado se puede usar**, que es otra cosa: que no queda un `import`
roto, ni una pieza del catálogo que no se pueda colocar, ni una página en
blanco. Las cuatro salen con 1 si algo falla.

```bash
node tools/audit-integrity.cjs   # imports/exports, HTML y rutas · 0 fallos
node tools/audit-catalog.cjs     # 119 piezas colocadas y simuladas, 58 menús, 2575 claves
node tools/audit-pages.cjs       # las 13 páginas: consola limpia y ningún 404
node tools/audit-dist.cjs        # dist/ contra el árbol: páginas, ?v=, minificado, grafo
```

`audit-pages.cjs` levanta su propio servidor en el **3210** y lo apaga al
terminar; no hace falta tener nada corriendo. `audit-integrity.cjs` resuelve los
especificadores desnudos contra el `importmap` de los HTML, así que no se queja
de `three`.

`audit-dist.cjs` quiere un `dist/` **minificado**, como el de Vercel (que
instala `esbuild` en su `installCommand`). Sin `esbuild` en el equipo, el build
publica sin minificar, los `?v=` alargan cada módulo y la auditoría da «js/ y
css/ no crecen al minificar» en rojo, que es del equipo y no del paquete. Para
reproducir el build de Vercel sin meter nada en el repositorio:

```bash
npm i --no-save --prefix D:/tmp/bwbuild esbuild
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/build-deploy.js --keep
NODE_PATH=D:/tmp/bwbuild/node_modules node tools/audit-dist.cjs
```

Ejemplo completo y útil: `tools/shots-pasos.mjs` (capturas + comprobación de
posiciones). Ojo: en bash, `/tmp` es `C:\Users\ALEJAN~1\AppData\Local\Temp`; si
un script de Python recibe una ruta `/tmp/...` no la encuentra.

## 6. Recetas

**Publicar** (`dist/`): el ofuscador es opcional. Si `javascript-obfuscator`
no está instalado, el build **sigue funcionando** y copia `translator.js` sin
ofuscar con un aviso claro; si está, se usa.

```bash
node tools/build-deploy.js            # ofusca si encuentra el paquete
NODE_PATH="C:/Users/Alejandro/.workbuddy-ai/binaries/node/workspace/node_modules" \
  node tools/build-deploy.js          # fuerza el ofuscador de este equipo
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
`.workbuddy-ai`) en `backup/AAAA-MM-DD-motivo/` y anota en la
memoria qué cambió.

**Añadir un texto**: escríbelo en español en el HTML/JS y añade
`'Texto exacto': 'English text',` en `DICT.en`. Comprueba que no existía ya
(hay 19 claves duplicadas heredadas, todas con el mismo valor; no añadas más).

**Añadir una página**: copia la cabecera de otra página (marca + tuerca),
enlaza `css/theme.css` y `css/shell.css`, añade `js/i18n-boot.js` y
`js/shell.js`, y métela en `FILES` de `tools/build-deploy.js`.

## 7. Trampas (todas han pasado ya)

### Las del 1 de noviembre (leer antes de tocar la verificación)

- **`node tools/cover-report.cjs` solo BORRA el registro.** Regenera
  `planes/REGISTRO.md` desde cero y deja fuera las secciones que rellenan
  `cover-ui` (los 1 042 controles), `cover-strings` (las 2 245 cadenas),
  `cover-templates` (las 22 plantillas) y `cover-parts` (las 162 piezas): se
  pasó de 1 042 filas de controles a 39 y de 22 plantillas a 4. Lo que hay que
  correr es **`cover-all`**, que las vuelve a escribir todas; `cover-report`
  solo, no. Si hace falta regenerar, se corre `cover-all --strict` detrás.

### Las del 27–28 de octubre (leer antes de tocar nada)

- **Un archivo que existe en el disco puede no estar en git, y eso tumba el
  sitio entero.** Pasó: `js/versions.js` y `js/lessons.js` no estaban
  confirmados, Vercel publicó sin ellos y **las diez páginas se quedaron sin
  JavaScript**. Un `import` que da 404 no falla sólo en ese archivo: deja la
  página entera muerta. Lo vigilan `tests/imports.test.js` (comprueba también
  que esté **en git**) y `tools/build-deploy.js` (aborta el despliegue).
- **Antes de commitear, mira si el trabajo es tuyo.** `git status` y
  `git diff --numstat`: en este repositorio trabaja más de una mano a la vez y
  ha habido commits con código ajeno dentro. Si un archivo tiene más líneas
  cambiadas de las que escribiste, no es tuyo.
- **`pagehide` no es «terminado».** Cualquier «estado visto» que se guarde al
  salir de la página se dispara con un F5. Separa *parar* (apagar temporizadores)
  de *cerrar* (marcar como visto). Lo cazó `t-misiones`.
- **Un `setInterval` que no se para es una fuga**, y en las páginas simuladas de
  `tests/modules.test.js` deja el proceso abierto para siempre. Párralo cuando la
  tarjeta ya no esté, y usa `timer.unref()` si existe.
- **`drawImage` de un canvas de WebGL sale vacío** si el renderer no se creó con
  `preserveDrawingBuffer: true`. Es lo que necesitan la guía en PDF y
  «Capturar imagen».
- **`modules.test.js` tarda ~14 minutos de cálculo real** (el mando de densidad
  sobre 126 columnas) y la batería completa, 19. Un `timeout` de 10 minutos lo
  mata y **parece colgado**. El vigilante de la suite son 900 s.
- **Cifras: medir primero, escribir después.** Dos veces se escribió un número
  «de memoria» en `ESTADO.md` y las dos estaba mal.
- **Cuando una sonda falla con errores de red raros** (`ERR_INSUFFICIENT_RESOURCES`),
  mira el **disco** antes que el código: con menos de ~300 MB libres, Chrome
  empieza a fallar así. El perfil de Chrome de cada sonda va a `os.tmpdir()`,
  que en Windows está en `C:` aunque el repositorio esté en `D:`: si `C:` va
  justo, `TEMP=D:\tmp TMP=D:\tmp node tools/run-probes.cjs` lo saca de ahí.
- **Un elemento que cambia entre pasos invalida la factorización del
  transitorio.** `transient.js` factoriza la matriz una vez porque R, C y L no
  cambian; si algo se abre y se cierra (la descarga del 555), hay que **volver a
  factorizar** cuando cambia, y sólo entonces. Se paga una LU de seis incógnitas
  dos veces por periodo; no se paga nada en los circuitos que no lo usan.
- **La exponencial de Shockley no perdona un voltaje grande, aunque `Is` sea
  diminuto.** Un «diodo interruptor» con `Is = 1e-12` y 9 V encima da ~1e14 A
  (el tope de `exp` está en 60, y `e^60·1e-12` sigue siendo enorme). Para un
  interruptor, una **resistencia que cambia de valor**, no un diodo al aire.
- **La muestra 0 del transitorio es «todo en reposo», no un flanco.** Medir una
  frecuencia incluyéndola sale baja (13,34 Hz donde hay 13,87). Pasa `from`, como
  hace el osciloscopio al disparar.
- **`store.js` tira dos veces**: por tipo (lista blanca `TIPOS`) y por campo
  (sólo copia los que conoce de cada tipo). Un tipo nuevo necesita las dos cosas
  o se guarda a medias y nadie se entera hasta que se recarga.
- **Las piezas de más de dos patas necesitan `pinsOf(c).length`.** `layout.js`
  ponía dos patas por pieza y los cables a las demás se perdían **en silencio**
  en el 2D y el 3D.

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
- **`.gitignore` deja fuera lo que pesa y no es código.** `dist/`, `backup/`,
  `shots/`, `bench/`, `medidor-desfase/`, `tmp-*` y `.workbuddy-ai/` no se
  versionan: un `git add -A` sin mirar se lleva gigas por delante.
- **Una pieza nueva entra con su ficha mecánica.** `tests/fixtures/hojas/<pieza>.json`
  con el bloque `mecanica` en milímetros (cuerpo, paso, patas, esquina, marca y
  color) y su `origen` dicho: `hoja`, `anexo-g`, `norma` o `estimado`.
  `tests/datasheet.test.js` exige que todas las piezas del universo tengan ficha
  y que las cotas sean plausibles. **El `pines` del fixture no se copia del
  código** que lo va a comprobar: para los integrados, el patillaje se prueba con
  los vectores del chip real, y la ficha es sólo la mecánica.
- **El universo de piezas es 172, no 162.** `cover-parts` cuenta 162 (Traductor +
  digital + análisis, con repetidas) y hay 16 fichas de pieza concreta del
  catálogo (`led-5mm-red` ≠ `led`) que suman filas propias. Cuenta antes de
  escribir la cifra.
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

## 8. Estado actual (29 oct 2026 · `1.0.0-beta.5`, publicada)

Lo de abajo es lo que se fue sumando desde el 24 oct; **las cifras medidas y
lo que falta están en `planes/ESTADO.md` y `planes/PLAN.md`**, que son los que
se mantienen al día.

- El esquemático del entorno digital tiene la biblioteca de componentes: buses
  de 1–32 bits, plexores, aritmética, memoria, biestables, contadores, RAM/ROM y
  E/S. Cobertura y límites: `docs/BIBLIOTECA-DIGITAL.md`.
- La tabla se puede reconstruir desde el circuito dibujado («Tabla desde el
  circuito»), además del camino inverso que ya existía.
- El esquemático dibujado a mano persiste en `wireboard.digital.circuit.v1` y
  en el JSON de Guardar, con el estado de memorias y biestables.
- **Sí hay** subcircuitos guardados —y **anidados**, probado con tres niveles y
  con ida y vuelta por JSON—, hojas múltiples con árbol, editor de apariencia
  y exportación de **VHDL**
  (`js/digital/vhdl.js`).
- **Buses en la placa** (desde el 24 oct, `docs/PROYECTO.md` §4.27): un grupo de
  cables en paralelo se dibuja como una línea gruesa con derivaciones y rótulo
  `×N`, en 2D y en 3D. No cambia ninguna red: el bus es cómo se ve el cable
  plano, no otra conexión.
- **El 3D es un entorno de montaje** (§4.28): las piezas se arrastran de la
  paleta y caen donde se sueltan (`dropAt()` en las dos vistas) y el botón
  derecho abre el menú de la placa (girar, duplicar, borrar, agrupar en bus).
  Las mallas y las texturas son propias: el 3D no carga ningún modelo externo.
- La placa monta los **119** integrados del catálogo, `74HC595` incluido.
- El simulador analógico **guarda** en `wireboard.sim.v1` (`js/sim/store.js`).
- **Arduino Uno** (§4.30 de `docs/PROYECTO.md`): pieza `mcu` de la placa, pestaña
  **Arduino** con el IDE, compilador propio en `js/digital/arduino/` (tipos del
  ATmega328P, errores con línea) y micro con reloj virtual. El sketch viaja en
  `comp.code`; el micro en `comp._mcu` (no se guarda). Sonda `window.__bwide`.
- La lógica está probada **sin el código que se prueba** en
  `tests/logic-proof.test.js` (QM exhaustivo hasta 4 variables contra fuerza
  bruta, cadena tabla → placa → patas y pinouts contra el datasheet).

- 13 páginas sirviendo 200 por HTTP, **0 errores de consola** en Chrome real.
- Las cifras al día están en `planes/ESTADO.md` §0 (29 oct: completa 108 · 2 012 ok; `--fast` 105 · 2 002 ok).
- **93 sondas** de Chrome en la tabla (más 4 de `dist/`); el lanzador pone el servidor y la URL de cada una, y
  la sonda que lo necesita pide su propio tope con `timeout` en la tabla (la
  auditoría de botones recarga la página por cada botón).
- **Blockly** en el IDE del Arduino (`vendor/blockly/`, `js/digital/arduino/blocks.js`):
  los bloques generan el mismo C++ que compila `compiler.js` (`blocks.test.js`, 15).
- **Asistente de circuitos** (plan 04): `api/bot.js` + `js/bot/`; 69 pruebas +
  banco de 60 casos (`tools/bot-eval.mjs`). Sin claves, el panel lo dice.
- **Cuenta y nube** (cerrado, ya no es un plan): código completo y probado con la nube simulada;
  `js/auth/config.js` vacío mantiene la app en local y sin peticiones.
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
