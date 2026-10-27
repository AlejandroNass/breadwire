# Plan 02 · Pendientes de breadwire: urgente, importante y opcional

Fecha: 25 oct 2026 · Basado en el estado de `docs/PROYECTO.md` §4.31 · Leer antes `00-LEEME.md`.

Prioridades: **P0** = urgente (riesgo de perder trabajo), **P1** = importante
(calidad/confianza), **P2** = se podría implementar (valor nuevo).

---

## P0 · Urgente

### P0-01 · Poner el proyecto bajo git ◑
- **Por qué**: la carpeta **no es un repositorio**; todo el trabajo del 24–25 oct
  solo existe en este disco y las copias son a mano en `backup/`.
- **Pasos**:
  1. En la raíz de la app: `git init -b main`.
  2. Crear `.gitignore` (si existe, ampliarlo) con: `dist/`, `node_modules/`,
     `shots/`, `backup/`, `*.log`, `.env*`.
     **No** ignorar `.workbuddy-ai/memory/` si se quiere conservar la memoria,
     ni `tests/fixtures/` entero: lo que sí se ignora es el volcado que se baja
     aparte con `tools/fetch-vectors.mjs`.
  3. Revisar que no se sube nada que no sea código, pruebas o documentación.
  4. `git add -A && git commit -m "Estado inicial: breadwire 2026-10-25"`.
  5. Crear repositorio **privado** en GitHub y `git push -u origin main`.
- **Aceptación**: `git status` limpio; el remoto tiene el commit; `git ls-files`
  sólo con código, pruebas y documentación.
- **Estado (25 oct, verificado)**: pasos 1–4 hechos; **el 5 no**, porque no hay
  remoto (`git remote -v` vacío) y crear el repositorio privado necesita la
  cuenta del dueño. `git ls-files` sólo tiene código, pruebas y documentación:
  correcto. Lo que falta es sólo el remoto y el `push`.

### P0-02 · Integración continua ✅
- **Depende de**: P0-01
- **Ficheros**: `.github/workflows/test.yml`
- **Pasos**: job en `ubuntu-latest` con Node 22: `node tools/test.js --fast` en
  cada push/PR; job nocturno (`schedule: cron '0 6 * * *'`) con `node tools/test.js`.
  Las sondas Playwright en un tercer job opcional (`npx playwright install chromium`,
  `node tools/serve.js &`, `BW_URL=http://127.0.0.1:3000 node tools/t-guide.cjs` …).
- **Aceptación**: un push con un test roto pone la insignia en rojo.
- **Hecho (25 oct)**: tres jobs — `rapido` (push/PR), `completo` (nocturno y a
  mano) y `sondas` (a mano, `continue-on-error`, Chrome de Playwright). El
  tercer job llama a `node tools/run-probes.cjs`, no a una sonda suelta.
  **Sin verificar la aceptación**: el repositorio no tiene remoto (`git remote -v`
  vacío), así que no hay dónde ver la insignia. Falta crear el repo privado y
  hacer el primer `push` (paso 5 de P0-01).

### P0-03 · Borrar el fichero suelto `C:\ALEJAN~1\nope` ✅
- Creado por error en una sesión anterior. Borrarlo a mano.
- **Hecho (25 oct)**: `C:\ALEJAN~1\` existe y está vacío.

### P0-04 · Verificar el despliegue tras el cambio de pinouts ✅
- `node tools/build-deploy.js`, desplegar en un *preview* de Vercel, abrir un
  montaje digital antiguo guardado y comprobar que sale el aviso de migración y
  que los cables siguen en su sitio.
- **Hecho (25 oct)**: la migración se verifica sin Vercel, contra `dist/` servido
  en local, con la sonda nueva `tools/t-migrate.cjs` (busca un caso real
  importando `catalog.js` en la página, escribe un laboratorio `pinmap: 1` en
  `localStorage`, recarga y comprueba aviso, cable y `pinmap: 2`). Caso medido:
  7413, pata «1C» pasa de 3 a 4 y el otro extremo sigue en la 1 («1A»).
  `dist/` regenerado y verificado con `tools/run-probes.cjs --dist dist`
  (`t-dist-lab` 15 ok, `t-dist-extra` ok). Lo que queda es el *preview* real de
  Vercel, que necesita el dominio de L-18.

---

## P1 · Importante

### P1-01 · Verificar el 7477 ⛔
- **Ficheros**: `js/digital/lab/datasheet.js` o `catalog-fixes.js`, `tests/datasheet.test.js`.
- Conseguir el datasheet (TI SN7477 / Motorola) en texto legible, comparar
  pinout (DIP-14, latch de 4 bits sin Q̄) y añadir la entrada. Prueba: vector a mano.
- **Bloqueado (25 oct)**: no hay datasheet público del SN7477 (TI lo retiró sin
  sustituto documentado) y el chip **no está** en
  `tests/fixtures/minipro-vectors.json` (289 circuitos; el 7475 sí, el 7477 no).
  Inventar el pinout sería peor que dejarlo sin verificar: la ficha se queda
  marcada como pendiente hasta tener el PDF o un chip en la mano.

### P1-02 · `t-3d-parity` en «REVISAR» ✅
- Viene de antes (2 píxeles cian). Abrir la captura, decidir si es
  antialiasing: si sí, subir la tolerancia con comentario; si no, buscar la malla.
- **Hecho (25 oct)**: **no era antialiasing, era un fallo del producto**. El
  anillo de red del 3D sí se creaba, pero el cuerpo del DIP mide 16 unidades de
  alto y lo tapaba a la altura de la placa. Arreglado en `js/digital/view3d.js`
  con `depthTest: false` y `renderOrder = 20` (sin subir el anillo, que se veía
  flotando). La sonda tenía **dos** trampas propias, ya documentadas en su
  cabecera: el hex `#00b8d4` nunca aparece en el lienzo por el *tone mapping*
  ACES (el anillo sale `(76,195,209)`), y hay que medir una caja de 60 px
  alrededor de la pata (`__bw3d.pinScreen`), no el lienzo entero, o entran los
  raíles azules `(98,147,222)`.

### P1-03 · Un lanzador único de sondas ✅
- **Ficheros**: `tools/run-probes.cjs` (nuevo).
- Lista de sondas con su URL correcta (host o página), ejecuta en serie con
  tiempo máximo por sonda, imprime tabla ok/falla y sale con 1 si alguna falla.
- **Hecho (25 oct)**: `tools/run-probes.cjs` con 48 sondas. Cada una declara si
  abre `BW_URL` tal cual (`page`) o compone `BASE + '/digital.html'` (host);
  `dist: true` para las dos del paquete. Levanta solo los servidores que hacen
  falta (3000 y 3110), 240 s por sonda, `--list`, `--dist`, `-v`, filtro por
  subcadena. De paso `tools/serve.js` acepta `--root=` para servir `dist/`.
  Verificado: 46 sondas del repo y las 2 del paquete, todas en verde.

### P1-04 · `modules.test.js` tarda 216 s ✅
- Perfilar (`node --cpu-prof`). Probable: el mando de densidad con «Más fácil»
  (6 traducciones × 6 posiciones). Opción: probar «Más fácil» solo en 3
  posiciones, o en un tablero más pequeño. Mantener la misma cobertura.
- **Hecho (25 oct)**: el perfilado dio tres puntos calientes en `translator.js`
  (`getBodyFromObj` 32 %, `proximityPenalty` 11 %, `jumperCostScore` 4,7 %), no
  el bucle de densidades. Reescritos los dos primeros (una pasada, sin arrays
  intermedios, sin `Math.min(...)`; índice `ROW_IX` para las filas) y recortado
  el barrido de «más fácil» de 6 a 3 posiciones (cada posición son seis
  traducciones completas × 1200 iteraciones; el barrido fino con el algoritmo
  normal sigue cubriendo las seis). De 4 m 35 s a ~2 m; `translator.test.js`
  sigue en 36 ok y `--fast` en 48 suites · 1279 comprobaciones.

### P1-05 · «Más fácil» sin congelar la interfaz ✅
- ~1,3 s por circuito frente a 0,24 s. Opciones (elegir una):
  a) Web Worker que cargue `translator.js` con `importScripts` y devuelva el
     resultado; b) mostrar primero la traducción normal y cambiarla al llegar la
     fácil (con una transición discreta).
- **Aceptación**: arrastrar el mando de densidad no bloquea más de 100 ms.
- **Hecho (25 oct)**: **las dos**, porque se complementan.
  `js/protoboard/easiest-worker.js` (Worker de módulo) hace la fácil fuera del
  hilo; `js/protoboard/easiest.js` es solo transporte (una cuenta a la vez, se
  queda con la última petición y tira las viejas) y `build({ async: true })`
  pinta primero la normal y repinta cuando llega la fácil. Tres trampas
  resueltas y anotadas en el código: `importScripts` **no existe** en un Worker
  de módulo (hay que `await import()` con `self.window = self`), el tablero no
  se puede clonar por `postMessage` (lleva `holeById`, `holeAt`, `moduleOfCol`:
  se manda `{ cols, rails, modules }` y se reconstruye con `makeBoard`), y la
  densidad **no** se puede mandar si vale lo mismo que la cacheada o no hay
  traducción. Medido con `PerformanceObserver` (`tools/t-easiest.cjs`):
  arrastrar 0 ms de tarea larga, soltar 4 ms, ventana del Worker 0 ms, la fácil
  llega a los 23,7 s sin congelar nada.

### P1-06 · Accesibilidad ✅
- Tabulación por pestañas de pasos (`.step-tabs`), paleta y menús; `aria-live`
  en la barra de estado; contraste AA en tema claro; probar con lector de pantalla.
- **Hecho (25 oct)** con sonda nueva `tools/t-a11y.cjs` (13 comprobaciones), que
  mide las once páginas. Lo que encontró y se arregló:
  - **El mando de densidad no tenía nombre**: `<input type="range" id="balance">`
    iba suelto, sin `label` ni `aria-label`; un lector anunciaba «control
    deslizante» y nada más. Ahora lleva `aria-label="Densidad"` en las dos
    vistas de placa (la clave ya existía en los dos diccionarios).
  - **Los menús declaraban el patrón WAI-ARIA y no lo cumplían**: `aria-haspopup`
    decía «menú» y las opciones eran `menuitem`/`menuitemradio`, pero al abrir
    el foco se quedaba en el botón y Escape cerraba dejando el foco en un nodo
    que acababa de desaparecer (el siguiente Tab volvía al principio del
    documento). `js/dropdown.js` ahora mete el foco en la opción marcada al
    abrir, mueve con ↑/↓/Inicio/Fin **sólo entre opciones** (en las columnas,
    − y + del submenú las flechas siguen siendo del control), y Escape cierra
    devolviendo el foco al botón.
  - **La matriz de protoboards no era un `grid`**: tenía `role="grid"` con
    `gridcell` sueltos, sin `role="row"` en medio, que es estructura inválida.
    Es un selector de una sola opción, así que pasa a `role="menu"` con
    `menuitemradio` y `aria-checked` **en una sola casilla** (la esquina de la
    matriz confirmada); antes marcaba `aria-selected` en las nueve de la
    previsualización del ratón.
  - **Las pestañas de pasos cambiaban de nombre según la página**: la activa se
    anunciaba «2D» y las otras «Protoboard», «Protoboard 3D». Ahora las tres
    llevan `aria-label` con el destino.
  - **`protoboard3d.html` no tenía hito `main`**: se le puso `role="main"` al
    `#stage` (atributo solo, sin tocar CSS).
  - Verificado además: 0 controles sin nombre en las once páginas (contando los
    del panel de ajustes, que está cerrado), anillo de foco en todas las
    paradas del tabulador, las cuatro barras de estado con `aria-live`, AA de
    texto (4,5:1) e iconos (3:1) en `light`, `ivory` y `sepia`, y el árbol de
    accesibilidad de Chrome con `main`/`banner` en todas.
  - **Tres trampas de la sonda, anotadas en su cabecera**: el nombre accesible
    no es `textContent` (las pestañas esconden el rótulo con `display:none`);
    el fondo de la pastilla del engranaje es `rgba(12,10,9,.84)` y hay que
    **componer el alfa** con los ancestros, no quedarse con el primer opaco; y
    el tema se cambia con `setBase` de la app, porque poner `data-theme` a mano
    deja una mezcla de temas que no existe en pantalla.

### P1-07 · Móvil y tableta ✅
- Gestos (pellizco = zoom, un dedo = mover), botones ≥ 40 px, vistas < 768 px.
  Sonda con `viewport: 390×844` y `hasTouch: true`.
- **Hecho (25 oct)** con sonda nueva `tools/t-mobile.cjs` (6 comprobaciones).
  Lo que encontró y se arregló:
  - **La placa 2D no tenía gestos**: `initViewport` sólo escuchaba `mousedown`,
    `mousemove` y `mouseup`. En una tableta no hay botón central ni derecho, así
    que la placa no se podía recorrer ni acercar. Ahora hay gesto táctil (un dedo
    mueve, dos dedos acercan, y al levantar un dedo el que queda sigue
    moviendo) y `touch-action:none` en el lienzo para que el navegador no se
    quede el gesto. El toque sin arrastrar **no** se intercepta: sigue
    seleccionando cables y fuentes. La 3D ya iba bien porque usa OrbitControls.
  - **Botones de 26–33 px**: con el dedo se fallan. Bloque nuevo en
    `css/theme.css` bajo `@media (pointer: coarse)` — la señal correcta, porque
    cubre tabletas aunque la pantalla sea ancha y **no cambia nada en un
    escritorio con ratón**, así que las capturas y las sondas de siempre no se
    mueven. De 14 a 0 controles pequeños en la placa, 22 a 0 en el Esquema, 28
    a 0 en Digitales. Se sube con `min-height`/`min-width`, no con `height`,
    para no romper los botones que se estiran.
  - **Desbordamiento horizontal en un móvil** (scroll lateral), tres causas
    distintas:
    1. `.sim-tabs` (Esquema · Tabla · Ecuación · Arduino…) medía 430 px: ahora
       envuelve por debajo de 700 px.
    2. Los hijos de `body` son ítems de un flex en columna y no bajaban de su
       `min-content` (`min-width:auto`): la barra del Esquema ensanchaba la
       página 12 px aunque su caja midiera 390. Arreglado con `min-width:0`.
    3. La página se quedaba con el viewport de maquetación **ensanchado para
       siempre** por un desbordamiento de un instante durante la carga (Chrome
       lo ensancha y no lo vuelve a estrechar). Guardado con `overflow-x:clip`
       en `html`, que a diferencia de `hidden` no crea contenedor de desplazamiento
       y por tanto no rompe `position:sticky`.
  - El aro de la guía de montaje se salía de la pantalla al señalar una barra
    que ocupa todo el ancho: ahora se recorta a la ventana, se mide con
    `visualViewport` (medir con `innerWidth` era medir contra el propio
    desbordamiento) y la guía es una capa que recorta a sus hijos.
  - **Trampa de la sonda, anotada en su cabecera**: `page.touchscreen` sólo sabe
    tocar; para dos dedos hay que ir por CDP (`Input.dispatchTouchEvent`), y el
    gesto se mide por lo que se ve (`#zoomLevel` y el `transform` del lienzo),
    no por un global que la app no expone.

### P1-08 · Modelo de proyecto único (base para nube, exportar, chatbot) ✅
- **Ficheros**: `js/project-model.js` (nuevo), `js/project-file.js` (nuevo,
  **retirado el 25 oct por la tarde** a petición del dueño: el grupo «Proyecto»
  del engranaje sobraba en un panel de preferencias). `project-model.js` sigue.
- Reunir en un objeto las claves de proyecto de `localStorage` (lista en
  `00-LEEME.md`) con `collectProject(kind)` / `applyProject(p)` y campo `format`.
  Documentar el esquema en `docs/FORMATO-PROYECTO.md` con ejemplos reales.
- **Aceptación**: ida y vuelta idéntica (prueba unitaria); exportar/importar
  fichero `.breadwire.json` desde el engranaje.
- **Hecho (25 oct)**: la mitad del engranaje, cerrada en §4.38 de
  `docs/PROYECTO.md`. Grupo «Proyecto» con «Guardar / Abrir un archivo»
  (`js/project-file.js`), solo en las páginas con `<body data-project-kind>`.
  Al probarlo salieron tres cosas de fondo: `format` como etiqueta de texto en
  el archivo analógico (se rechazaba un archivo de la propia app), el `pinmap`
  y el `v` del montaje en sitios distintos según el archivo, y —la gorda— la
  **tabla de verdad no se guardaba en ninguna parte**, así que recargar devolvía
  el ejemplo de fábrica y la nube subía proyectos digitales sin tabla. Nueva
  clave `wireboard.digital.table.v1` y registro `liveProject` en
  `js/project-events.js` para lo que el entorno solo tiene en memoria.
  Sondas: `tools/t-project-file.cjs` (27). Pruebas: `project-model` 13 → 17.

### P1-09 · Documentar el formato de cada clave ✅
- En `docs/FORMATO-PROYECTO.md`: para cada clave, tipo, quién la escribe, quién
  la lee, versión y migraciones. Lo necesitan el login (01) y el chatbot (04).
- **Hecho (25 oct)**: `docs/FORMATO-PROYECTO.md` §8, «Todas las claves, una por
  una». Tres familias —**contenido** (viaja), **preferencia** (no viaja) y
  **estado de la máquina** (no viaja)— y una tabla por familia con tipo, `v`,
  quién escribe, quién lee y migración. Al medirlo aparecieron **cinco claves
  que no estaban documentadas en ninguna parte**:
  `wireboard.design.tab.v1`, `wireboard.digital.scope.v1`,
  `wireboard.cloud.current.v1`, `wireboard.cloud.queue.v1` y
  `wireboard.cloud.imported.v1`. Las tres de la nube se documentan como estado
  de la máquina (borrarlas no pierde trabajo), con sus topes (cola de 20,
  importados de 10). Además `PREFERENCE_KEYS` (`js/project-model.js`) no
  incluía `design.tab` ni `digital.scope`: se añadieron, que es la lista que
  usan las pruebas para comprobar que abrir un proyecto no toca preferencias.
  §8.4 dice qué hacer al añadir una clave nueva.

---

## P2 · Se podría implementar

Cada idea tiene su diseño detallado en el plan indicado.

La columna **Estado** se añadió el 26 oct (noche) contrastando con el código.

| ID | Idea | Plan | Esfuerzo | Estado |
| --- | --- | --- | --- | --- |
| P2-01 | Login con Google + proyectos en la nube | 01 | 2 semanas | ✅ código · 🟠 faltan las claves (`js/auth/config.js` vacío) |
| P2-02 | Comprobador de errores de diseño (sin IA) | 03 §R1 | 3–4 días | ✅ `js/design/erc.js` |
| P2-03 | Lista de materiales (BOM) + CSV | 03 §R2 | 2 días | ✅ `js/design/bom.js` |
| P2-04 | Instrumentos: multímetro, osciloscopio, generador, analizador lógico | 03 §R3 | 1–2 semanas | ✅ `js/sim/` y `js/digital/scope.js` |
| P2-05 | Trazador serie en el IDE Arduino | 03 §T3 | 1–2 días | ✅ `plotter.test.js` |
| P2-06 | Bloques (Blockly) para Arduino | 03 §T2 | 1–2 semanas | ✅ `js/digital/arduino/blocks.js` |
| P2-07 | Galería pública + «Copiar y editar» | 03 §T1 | 3 días tras 01 | ◑ falta moderación; necesita la nube |
| P2-08 | Clases para profesores con corrección automática | 03 §T4 | 1–2 semanas | ❌ necesita la nube (los retos de N-01 cubren la corrección sin cuenta) |
| P2-09 | Proyectos guiados (piezas, pines, código, pasos) | 03 §S2 | 1 semana | ✅ `js/design/guide.js` |
| P2-10 | Chatbot texto → circuito | 04 | 2–4 semanas | ◑ fases 0–2 hechas; B-10, B-11 y B-12 pendientes |
| P2-11 | Exportar a KiCad (netlist) y SPICE (`.cir`) | 03 §R4 | 3–5 días | ✅ `js/design/export.js` |
| P2-12 | Más microcontroladores (ESP32, Pico) en el IDE | 03 §S3 | semanas | ❌ sólo Arduino Uno |
| P2-13 | PWA instalable y sin conexión | — | 1–2 días | ✅ `manifest.webmanifest`, `sw.js` (plan 06 · N-15) |
| P2-14 | Insertar circuito en otra web (`?embed=1`) | 03 §T5 | 1–2 días | ❌ no hay `?embed=1` en ninguna página |
| P2-15 | Del protoboard a PCB de una cara | 03 §R5 | semanas | ❌ |

### P2-13 · PWA (detalle corto, no tiene plan propio)
- `manifest.webmanifest` (nombre, iconos 192/512 desde el logo, `display: standalone`,
  `start_url: /start.html`), `sw.js` con *cache-first* para `css/`, `js/`, `vendor/`
  y *network-first* para HTML; versión de caché ligada a `build-deploy.js`.
- Aceptación: Lighthouse «instalable»; abre sin conexión tras la primera visita.

## Orden recomendado

1. P0-01 → P0-02 → P0-03 → P0-04 (1 día)
2. P1-08 + P1-09 (2–3 días): base para todo lo demás
3. P2-02 reglas de diseño (sirve sola y la usa el chatbot)
4. P2-01 login (plan 01)
5. P2-03 BOM, P2-05 trazador serie
6. P2-10 chatbot fase 1 (digital)
7. P2-07 galería, P2-04 instrumentos, P2-06 Blockly, P2-08 clases
8. P2-11 KiCad/SPICE, P2-12 más micros, P2-15 PCB

## Verificación de integridad (25 oct, tarde)

Encargo: «verifica la integridad, la funcionalidad y todo del plan 02». Esto no
es leer el plan: es comprobar cada ✅ contra el disco y contra la app.

| ID | Qué se comprobó | Resultado |
| --- | --- | --- |
| P0-01 | `git rev-parse`, `git remote -v`, `git ls-files` con el filtro de lo que no debe versionarse | repo sí, remoto **no**; índice limpio |
| P0-02 | `.github/workflows/test.yml` en disco **y en el índice** | el fichero era correcto pero **no estaba commiteado** |
| P0-03 | `C://ALEJAN~1//` | vacío |
| P0-04 | `tools/t-migrate.cjs`; `dist/` regenerado y sus sondas | sonda sí; **el paquete estaba viejo** (ver abajo) |
| P1-01 | `tests/fixtures/minipro-vectors.json` y el catálogo | sigue bloqueado: sin datasheet del 7477 |
| P1-02 | `t-3d-parity` | verde |
| P1-03 | `run-probes --list` | **55** sondas (el plan decía 48/50/51) |
| P1-04 | `modules.test.js` | verde, ~2 min |
| P1-05 | `js/protoboard/easiest{,-worker}.js` | los dos presentes |
| P1-06 | `t-a11y` | 13 ok |
| P1-07 | `t-mobile` | 6 ok |
| P1-08 | `t-project-file` | 27 ok |
| P1-09 | claves usadas en `js/` contra las documentadas | **faltaban 5** |

**Lo que estaba roto y se ha arreglado:**

1. **`dist/` no se podía publicar.** Estaba generado antes de los cambios del
   día: `js/digital/app.js`, `view2d.js`, `view3d.js`, `engine.js` y
   `css/digital.css` eran versiones viejas y **`js/digital/scope.js` no
   existía**. Publicar eso daba una página digital que importa un módulo que no
   está: el 3D y el osciloscopio no habrían cargado. Regenerado con
   `tools/build-deploy.js` y verificado de tres formas: las dos sondas del
   paquete (`t-dist-lab` 15 ok, `t-dist-extra` ok), `dist/js/digital/scope.js`
   idéntico a la fuente, y `digital.html` del paquete servido en el 3111
   cargando con `scope.js` a **HTTP 200** y **0 errores de consola**.
2. **El CI existía sólo en el disco.** `.github/` estaba sin rastrear, así que
   el workflow no habría llegado al remoto ni habría insignia. Entra en el
   commit.
3. **P1-09 estaba a medias sin decirlo**: cinco claves en uso y sin documentar.
   Documentadas en §8 de `docs/FORMATO-PROYECTO.md`, con las tres familias y
   los topes de la cola de la nube.
4. **`PREFERENCE_KEYS` no incluía dos preferencias** (`design.tab`,
   `digital.scope`). No era un fallo de comportamiento —`applyProject` sólo
   escribe las claves de contenido— pero sí de la lista que usan las pruebas
   para comprobar que abrir un proyecto no toca preferencias.
5. **Los recuentos de la cabecera del CI estaban viejos** (48/50/46). Ahora
   57/59/55, con la orden de cómo volver a contarlos.

**Y un rojo que no es de este plan, pero que deja el CI en rojo igual.**
`translator.js` y `tests/translator.test.js` estaban **sin commitear** con el
salto **v9.5 → v10** (rieles por placa, distancia física, densidad por placa,
op-amp en su DIP-8 de verdad). Ese trabajo **no lo ha hecho esta sesión** y
llegó a medias: **3 de sus 36 pruebas fallan**, de forma reproducible.

| Prueba | Qué pasa |
| --- | --- |
| `M1: pata flotante + LED en tablero de 5 cols` | coloca 1 pieza donde la prueba espera 2 |
| `bus de rieles: el 5 V derivado del regulador` | 2 puentes al mismo riel donde debe haber 1 |
| `optimizador global: mantiene verify()…` | el optimizador empeora el objetivo o rompe `verify()` |

**No se han tocado a propósito.** Arreglarlos exige entender la intención de v10
dentro de un algoritmo de 120 KB con 36 pruebas de regresión, y un parche a
ciegas ahí puede romper más de lo que arregla. Lo que sí se ha hecho es **no
perderlos**: entran en el commit `7414b5a` con los tres rojos escritos en el
mensaje, para que nadie los descubra por sorpresa y para que la insignia en
rojo diga la verdad. **Queda como trabajo pendiente real**, con nombre y apellidos.

**Lo que sigue abierto, y no es código:** el remoto de P0-01 (crear el
repositorio privado y `git push`), P1-01 (el 7477, bloqueado por falta de
datasheet) y los tres rojos de `translator.test.js` de arriba.

**Cierre medido**: `node tools/test.js --fast` **57 suites · 1462
comprobaciones · 0 fallos**; las dos lentas en verde; `run-probes --dist`
2/2; `t-csp` 52; `t-i18n-scan` 0; `dup-report --check` sin duplicados nuevos.

## Registro de cambios
- 2026-10-25: versión inicial con IDs.
- 2026-10-25: **P1-08 y P1-09 hechos** (los necesitaba el plan 01).
  `js/project-model.js` con `collectProject`/`applyProject`/`format`, esquema en
  `docs/FORMATO-PROYECTO.md` y `tests/project-model.test.js` (13). Falta de
  P1-08 la mitad del engranaje: exportar/importar `.breadwire.json` desde el
  panel (las funciones ya están: `projectToJson`/`projectFromJson`).
  P0-01 (git) estaba hecho desde el 24 oct; P0-03 y P0-04, pendientes.
- 2026-10-25: **P0-02, P0-03, P0-04, P1-02, P1-03, P1-04 y P1-05 hechos.**
  Nuevos: `.github/workflows/test.yml` (3 jobs), `tools/run-probes.cjs` (48
  sondas), `tools/t-migrate.cjs`, `tools/t-easiest.cjs`,
  `js/protoboard/easiest.js` y `js/protoboard/easiest-worker.js`. Tocado:
  `translator.js` (dos puntos calientes), `tools/serve.js` (`--root=`),
  `js/digital/view3d.js` (anillo de red tapado por el DIP),
  `js/protoboard/rendering.js` y `configuration.js` (`build({ async: true })`),
  `tests/modules.test.js` (barrido de densidades), `catalog.js`
  (`BEFORE_DATASHEET` exportado para que la sonda pueda comprobar por nombre de
  pata) y las dos tablas de i18n (3 claves nuevas). P1-01 sigue **bloqueado**
  por falta de datasheet. Queda P1-06 (accesibilidad) y P1-07 (móvil).
  `dist/` regenerado y verificado.
- 2026-10-25: **el plan se contradice con el código en dos sitios, gana el
  código**: P1-05 proponía `importScripts`, que no existe en un Worker de
  módulo (se usó `await import()`), y P0-02 proponía lanzar cada sonda a mano en
  el job de CI (se usa `run-probes.cjs`, que ya sabe qué URL quiere cada una).
- 2026-10-25: **P1-06 y P1-07 hechos.** Sondas nuevas `tools/t-a11y.cjs` (13) y
  `tools/t-mobile.cjs` (6), las dos en `run-probes.cjs` (50 sondas). Tocado:
  `js/dropdown.js` (teclado del patrón menú), `js/protoboard/module-picker.js`
  (roles), `js/protoboard/viewport.js` (gestos), `js/tutorial.js` (aro y
  medida con `visualViewport`), `css/theme.css` (objetivos táctiles y
  `overflow-x:clip`), `css/sim.css` (pestañas que envuelven), `css/protoboard.css`
  (`touch-action`), `protoboard.html`, `protoboard3d.html`, `index.html`
  (`aria-label` de las pestañas, nombre del mando de densidad, `aria-haspopup`).
  **El plan queda cerrado salvo P1-01**, que sigue bloqueado por falta de
  datasheet del 7477.
- 2026-10-25: **P1-08 cerrado del todo.** La mitad que faltaba («exportar/
  importar `.breadwire.json` desde el engranaje») está en `js/project-file.js`:
  grupo «Proyecto» con dos botones en las cuatro páginas que declaran
  `data-project-kind`. Al medirlo salieron tres fallos de fondo: (1)
  `migrateProject()` no reconocía el archivo del exportador analógico porque
  allí `format` es la cadena `'wireboard-project'` y aquí la versión numérica;
  (2) el `pinmap` y el `v` del montaje viajan en distinto sitio en el archivo y
  en la clave del almacén, así que al abrir se perdían en silencio; (3) **la
  tabla de verdad no se guardaba en ninguna parte** —recargar devolvía el
  ejemplo de fábrica y la nube subía proyectos digitales sin tabla—, arreglado
  con la clave `wireboard.digital.table.v1` y dos guardas de arranque
  (`custom: false` es estado derivado y no se restaura). Además,
  `collectProject()` ya no lee solo `localStorage`: `js/project-events.js` gana
  un registro `liveProject` donde el entorno digital deja su
  `projectSnapshot()`. Sonda nueva `tools/t-project-file.cjs` (27) en
  `run-probes.cjs` (51); `project-model.test.js` 13 → 17; i18n 8 claves nuevas
  en las dos tablas.
- 2026-10-25: **`t-easiest` estaba en rojo por la sonda, no por el producto.** La
  batería completa dejó dos rojos. Se instrumentó `rendering.js`/`easiest.js`
  con trazas temporales: el Worker contesta (`base`, `facil`, `base`, `facil`),
  pero al abrir la página `main.js` ya pide el montaje fácil, así que atiende
  **dos cálculos completos en serie** y el del mando llega a los 34–45 s; la
  sonda solo esperaba 25. Subida a 60 s: verde («llega a los 45,4 s · 60
  puentes»). Se descartó regresión desactivando `maybeStartProjectFile()` y con
  la traza del `translationKey`. `t-account` volvió a fallar **una vez**
  (34 ok · 1 mal) y pasa sola: tercer avistamiento del mismo intermitente.
- 2026-10-25: `design-i18n.test.js` falló **una vez** («Filtro RC paso bajo» y
  «Rectificador de media onda» sin traducir) y no ha vuelto a fallar en cuatro
  pasadas seguidas. Las dos claves **sí** están en `js/design/i18n-en.js` y
  `-ja.js`, así que no era un hueco real: queda anotado como fallo intermitente
  sin reproducir, por si vuelve.
- 2026-10-25: **`t-projects` estaba rojo desde §4.36 y lo destapó la batería
  completa**: `view-transition-name` en la cabecera la vuelve contexto de
  apilamiento y, con `z-index:auto`, se pinta antes que `main`; el panel de la
  tuerca (hijo con `z-index:45`) quedaba debajo de la rejilla y el bloque «Tu
  cuenta» era **inalcanzable con el ratón**. Arreglado con
  `position:relative;z-index:60` en la cabecera. No lo había visto ninguna sonda
  porque `t-account` mira el DOM, no pulsa a través del panel. `t-account` falló
  además **una vez** en una tanda de ocho sondas y no se ha reproducido en
  cuatro pasadas (ni sola ni detrás de `t-menu`): mismo tratamiento que el fallo
  intermitente de `design-i18n`.
- 2026-10-26 (noche, verificación): columna «Estado» en la tabla P2, contrastada con el código. P0-01 sigue ◑: `git remote -v` vacío y el árbol con cambios sin commitear. P1-01 sigue ⛔ (el 7477 está en `catalog-more.js` sin datasheet que lo confirme).
