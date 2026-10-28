# Plan 06 · Qué añadir — lo que queda

Fecha: **27 de octubre de 2026**. Cinco de estas funciones se hicieron y se
quitaron de aquí (su prueba está en `ESTADO.md` §1): **N-01** (retos con
corrección), **N-04** (diagnóstico guiado), **N-05** (lista de la compra),
**N-10** (compartir por enlace) y **N-15** (PWA).

Lo que queda, por orden de esfuerzo. **Ojo con una cosa**: de las que están en
«esfuerzo medio», siete ya tienen el módulo escrito pero **ninguna página lo
carga y ninguna prueba lo toca** (`ESTADO.md` §2). Ahí el trabajo no es
escribir, es conectar y probar.

---

## A · Alto valor, poco esfuerzo

### N-03 · Un solo botón entre Esquema y Simulador — **decide el dueño**

- **Por qué**: hoy se dibuja en el Traductor y **no se pueden ver tensiones**;
  se dibuja en el Simulador y **no se puede montar en protoboard**. Son dos
  mitades del mismo producto separadas.
- **Lo que hay**: los adaptadores están y funcionan
  (`js/analog/convert.js`, `analog-convert.test.js` 15: los 8 ejemplos van y
  vuelven midiendo igual).
- **Lo que choca**: la regla de la casa «no se cambia de entorno desde dentro de
  un entorno» (`AGENTS.md` §2.5); se vuelve por la portada. **El dueño tiene que
  decidir si la regla cede aquí.**
- **Lo que falta además**: la vuelta Simulador → Traductor necesita dibujar el
  esquema a partir del netlist, y eso no existe: el editor guarda el **dibujo**,
  no sólo las conexiones, y al arrancar reescribe el netlist desde el dibujo.
  Hay que hacer un colocador automático, que es lo caro.
- **Aceptación**: «Simular este circuito» en `index.html` abre
  `simulador.html` con el mismo circuito; «Montar en protoboard» en el
  Simulador abre el paso 2.

### N-06 · Guía imprimible con miniaturas 3D

**Estado: ✅ cerrado el 28 de octubre de 2026.**

- Botón **PDF** en la barra de la guía del 3D (`#guidePrint`): guarda
  `guia-montaje.pdf` con **una página por paso**, en A4 horizontal, con la
  captura del 3D de ese paso y su texto debajo.
- **La pieza nueva de cada paso se enciende** en su captura (ámbar): en el papel
  no hay animación que diga cuál acaba de entrar.
- Para poder leer el canvas de WebGL fuera del fotograma, el renderer pasa a
  `preserveDrawingBuffer: true` (cuesta un poco de memoria; sin eso, la captura
  sale vacía).
- Al terminar, la guía **se queda en el paso donde estaba**.
- **Prueba**: `t-guia-pdf.cjs` 10 — el PDF es un PDF, tiene tantas páginas como
  pasos, cada una pesa lo que una captura (≈95 KB) y la guía no se mueve.

**Aceptación cumplida**: el PDF del ejemplo del LED tiene 4 páginas, una por
paso, cada una con su captura y la pieza nueva encendida.

---

## B · Alto valor, esfuerzo medio (siete con el módulo ya escrito)

### N-11 · Versiones y comparar

**Hecho el 27 oct, salvo la vista de diferencias.** `tests/versions.test.js`
(9 ok) y `tools/t-versions.cjs` (9 ok en Chrome).

- **Lo que hay**: `js/versions.js` (70 líneas) guarda, lista, restaura y borra
  versiones del proyecto, con tope de 20 por tipo. Y ahora tiene puerta:
  `js/versions-ui.js` cuelga un grupo **«Versiones»** en el engranaje, sólo en
  las páginas con proyecto (`index`, `protoboard`, `protoboard3d`, `simulador`
  y `digital`). Guardar deja una fila con su fecha; «Volver» escribe el proyecto
  y recarga (por `applyProject`, el mismo camino que abrir un proyecto) y la ×
  borra.
- **Se cuelga desde `js/theme.js`**, no desde `js/shell.js`, por la regla 10 de
  `AGENTS.md`: `protoboard3d.html` monta la tuerca por su cuenta y sí tiene
  proyecto. Va **antes** del acordeón, que es lo que hace que su cabecera
  despliegue — puesta después, el grupo se quedaba sin abrir.
- **Falta**: la vista «diferencias» que pinte en verde y rojo piezas y cables
  añadidos o quitados (el bot ya pinta un diff de ediciones: se reutiliza).
- **Aceptación cumplida** por `t-versions`: guardar, romper el montaje, volver a
  la versión y ver el montaje de antes tras recargar. Además comprueba que el
  grupo **no** aparece en la portada, que un proyecto vacío no se guarda y que
  la lista se vacía al borrar.

### N-13 · Lecciones

**Hecho el 27 oct.** `tests/lessons.test.js` (12 ok) y `tools/t-lessons.cjs`
(13 ok en Chrome).

- **Lo que hay**: el formato, **una lección real** (la ley de Ohm, en tres
  entornos), la carga, la validación y el progreso
  (`ejemplos/lecciones/index.json`, `js/lessons.js`), y ahora su cara en
  `js/lessons-ui.js`:
  - **la tarjeta de la portada**, con los pasos, los minutos y por dónde vas;
    el botón dice «Empezar», «Continuar» o «Repetir» según el caso;
  - **la barra de abajo en los entornos**, con «Paso 2 de 3», el texto del paso
    y Anterior / Siguiente / Terminar. Sólo sale si la URL trae `?leccion=`.
- **La barra va fija abajo**, no dentro de `main`: cada entorno tiene su rejilla
  (editor, simulador, digital) y un hijo más arriba rompería las columnas.
- **Dos trampas que hubo que resolver**, y conviene recordarlas:
  - `circuitos.html` limpia la query con `history.replaceState` al consumir su
    `?ejemplo=`, y se llevaba `?leccion=` y `?paso=`. Ahora `js/gate.js` —el
    primer script de la página— deja la query en `window.__bwQuery`.
  - la tarjeta enseñaba el paso **siguiente** en vez del actual; «Continuar»
    devuelve ahora a donde estabas.
- **Falta**: más lecciones (divisor, LED, transistor como interruptor, puertas y
  mapas de Karnaugh — breadwire ya hace QM, y enseñar el mapa es algo que ningún
  competidor directo tiene).
- **Aceptación cumplida**: `t-lessons` recorre la ley de Ohm desde la portada
  —empezar, siguiente— y comprueba que al volver la tarjeta recuerda el paso 2.

### N-17 · El 555

**Estado: ❌ sin conectar, con la matemática ya probada (28 oct).**

`js/parts/ne555.js` tiene las fórmulas del astable y del monoestable, el diseño
inverso y un modelo de comportamiento en el tiempo. Hasta hoy **no lo tocaba
ninguna prueba**; ahora sí: `ne555.test.js` 10 comprueba las cuentas contra la
hoja de datos (4 809 Hz con 1 kΩ + 1 kΩ + 100 nF), que el diseño inverso vuelve
a dar lo pedido, que el ciclo nunca baja del 50 % y que el condensador se queda
entre Vcc/3 y 2·Vcc/3.

**Lo que falta, y es motor**: meter el 555 dentro del solucionador
(`js/sim/solver.js`) como un elemento con **estado** —dos comparadores, un
biestable y un transistor de descarga—. El solucionador de hoy resuelve un punto
de trabajo en continua iterando; el 555 necesita que el estado sobreviva entre
pasos de tiempo, así que el sitio natural es `js/sim/transient.js`, no el
`simulate()` de continua.

**Decisión tomada el 28 oct: es una PIEZA del Simulador.** Un símbolo de 8 patas
que se cablea como cualquier otra, porque es lo que espera un alumno y porque el
módulo de la biblioteca digital no se puede cablear en el esquema analógico.

**Cómo va, en concreto** (leído el motor, no supuesto):

- `js/sim/model.js` — entrada `ne555` en `DEVICES`, con sus 8 patas
  (`GND, TRIG, OUT, RESET, CTRL, THRESH, DISCH, VCC`) y un valor por defecto.
- `js/sim/symbols.js` — el símbolo y su caja, como los demás.
- `js/sim/transient.js` — el modelo, y **aquí está el trabajo**: el 555 entra
  como **dos fuentes de tensión** (`OUT` a 0 o Vcc; `DISCH` a 0 cuando descarga)
  más un **biestable** que se actualiza **con las tensiones del paso anterior**
  (`TRIG < Vcc/3` pone a 1, `THRESH > 2·Vcc/3` pone a 0, `RESET` a 0 manda).
  El bucle de pasos ya existe; el estado se lleva en una lista aparte, como los
  condensadores.
- `js/sim/app.js` — que la pieza se pueda poner y que su panel enseñe las
  cuentas de `ne555.js` (frecuencia, ciclo) con los R y C del montaje.
- **Por qué no en `solver.js`**: `simulate()` resuelve un punto de trabajo; un
  555 oscila porque recuerda. Sin tiempo no hay oscilador.

**Orden de trabajo**: primero el modelo en el transitorio con una prueba de node
(una fuente, R1, R2 y C: la salida tiene que oscilar a la frecuencia de
`astable()`), y sólo después el símbolo y el panel. Así lo que se prueba no
depende de que el dibujo esté bien.

**Hecho el 28 oct: el cerebro del 555.** `js/sim/ne555-model.js` (82 líneas,
puro): el biestable con sus dos comparadores y el transistor de descarga, con las
cuatro reglas de la hoja de datos **en su orden** —RESET manda; `TRIG < Vcc/3`
pone y gana a THRESH; `THRESH > 2·Vcc/3` quita; y entre umbrales **se queda como
estaba**, que es justo lo que hace que oscile—. Probado con
`ne555-model.test.js` 12, incluido un ciclo entero de carga y descarga.

Se hizo aparte del motor a propósito: así se puede probar entero sin simulador y
no hay forma de romper las simulaciones que hoy funcionan.

**Lo que queda, en orden — corregido al mirar el motor:**

1. ~~**El símbolo y `DEVICES`, juntos.**~~ **Hecho el 28 oct.** `DEVICES.ne555`
   (8 patas, prefijo `U`) y `SYM.ne555` (caja de integrado con las ocho en el
   orden del DIP: 1–4 a la izquierda de arriba abajo, 5–8 a la derecha de abajo
   arriba). `ne555-symbol.test.js` 9: el modelo y el dibujo coinciden en patas,
   `pinsOf()` las enumera, el símbolo se pinta con su «555» y **no está en la
   paleta** — se comprueba leyendo la lista `PALETTE` de `app.js`.
   La pieza ya se puede crear por archivo (`addComp(c, 'ne555', …)`) y guardar;
   lo que no hace todavía es simular.

   **Y hubo que añadirla a la lista blanca de `js/sim/store.js`**: lo que no está
   en `TIPOS` **se descarta al cargar, sin avisar**, así que el 555 se guardaba y
   desaparecía al recargar. Se vio mirando la página con un circuito de prueba, no
   leyendo el código; la prueba lo vigila ahora (`ne555-symbol` 10).
2. **Enchufarlo a `transient.js`** — **y aquí está el trabajo de verdad**, con un
   obstáculo que sólo se ve leyendo el motor:

   - **`OUT` sí es fácil**: una fuente de tensión a 0 o a Vcc, y su valor se lee
     del estado en cada paso (`V.push({ p: n[2], n: 0, at: () => st.out ? vcc : 0 })`).
   - **`DISCH` no lo es.** Cuando el 555 descarga, esa pata se lleva a ~0 V; cuando
     no, queda **al aire**. Y el transitorio **factoriza la matriz una sola vez**
     (`linBE`/`luBE` se calculan antes del bucle) porque las R, C y L no cambian
     entre pasos. Un elemento que cambia de estado entre pasos —una R de 1 Ω a
     1 GΩ, o una fuente que a veces está y a veces no— **invalida esa
     factorización**: habría que rehacerla en cada paso (caro) o meterlo como
     modelo compañero en la lista `D`, que ya obliga a refactorizar por iteración
     y sólo se activa cuando hay diodos.
   - **Salidas posibles, por orden de coste**: (a) meter el 555 en la lista `D`
     como un «diodo interruptor» con tensión de codo 0 y conductancia enorme al
     conducir — reutiliza el bucle iterativo que ya existe y no toca el camino
     rápido de los circuitos sin 555; (b) refactorizar la matriz cada paso
     cuando haya un 555; (c) sacar el 555 a un bucle aparte con su propio paso de
     tiempo, que es el doble de código pero el más claro.
   - **Recomendación**: (a). Es el que menos toca el motor y el que aprovecha lo
     que ya está probado.

   Prueba de node para ese paso: fuente + R1 + R2 + C + 555, `transient()` con
   `tEnd` de unos milisegundos, y la salida tiene que oscilar a lo que dice
   `astable()` con un margen del 10 % (el primer ciclo es más largo).

   **Intentado dos veces el 28 oct y revertido las dos.** La segunda, con las
   guardas puestas y la salida cableada, **ya no daba error**: corría, pero el
   astable oscilaba a 50 Hz en vez de a 687 — un flanco donde tenían que salir
   trece—. Un 555 que simula mal y en silencio es peor que uno que no simula, así
   que fuera otra vez.

   **Lo que se aprendió en el segundo intento** (esto es lo que ahorra el
   tercero):
   - `addWire` quiere **ids**, no objetos de pieza: `{ comp: a.id, pin }`. Con el
     objeto, todas las conexiones se pierden en silencio y el circuito queda con
     cada pata en su nodo.
   - Las patas sin cablear **no tienen nodo** (`nodeOf` devuelve `undefined`), así
     que las dos ramas del 555 hay que crearlas **sólo si su pata está cableada**;
     si no, la matriz sale singular.
   - Y con todo eso, el biestable **cambia de estado, pero el condensador no
     sigue**: falta comprobar que el diodo de descarga conduce de verdad
     (`Is = 1` con `nVt = 0,026` da ~1 A a 0,1 V, debería) y que `pickStep` elige
     un paso bastante fino para 687 Hz. El siguiente intento empieza por ahí, con
     una traza de OUT y de la tensión del condensador paso a paso.

   **Primer intento, revertido a propósito.** El parche estaba escrito
   (fuente para OUT, diodo interruptor para DISCH, `advanceNe555` al principio de
   cada paso) y **no rompió nada** —`transient.test.js` 13 y `sim.test.js` 13
   siguen verdes—, pero el astable de prueba devolvía `nothingToSolve`:
   `nodeOf(id)` da un nodo por pata y **los pines sin cablear no están en ningún
   grupo**, así que `n[2]` (OUT) llegaba `undefined` y la fuente se quedaba sin
   fila. Se revirtió en vez de dejarlo a medias: un motor que dice «nada que
   resolver» en cuanto hay un 555 es peor que no tener el modelo.

   **Lo que hay que resolver antes de reintentarlo**: qué hacer con las patas al
   aire del 555 (CTRL casi siempre, OUT si no se usa). Opciones: darles un nodo
   propio en `buildNets` para las piezas de más de dos patas, o que el modelo
   ignore las patas sin nodo en vez de construir la fuente. La primera es más
   limpia y sirve para cualquier integrado futuro.
3. El panel de la pieza con las cuentas de `ne555.js` (frecuencia y ciclo).

**Trampa para el que siga**: `DEVICES.pins` es un **número**, no una lista de
nombres; los nombres de las patas salen de `pinsOf()`. Y la paleta del Simulador
se construye recorriendo `DEVICES`, así que meter el 555 ahí lo hace aparecer
aunque no sepa simular: hay que ocultarlo de la paleta hasta el paso 2.

**Aceptación**: se monta el astable con R1, R2 y C, se pulsa simular y la salida
oscila a la frecuencia que dicen las fórmulas.

- **Lo que hay**: `js/parts/ne555.js` (64 líneas) con astable y monoestable,
  fórmulas y diseño inverso, y un modelo de comportamiento en el tiempo. **Sin
  conectar y sin prueba.** El transitorio que necesita ya existe
  (`js/sim/transient.js`).
- **Falta**: la pieza en el Simulador (`js/sim/model.js` + `transient.js`) y la
  prueba: el periodo del astable tiene que dar lo que dice la fórmula
  (145,6 ms con R1 = 10 k, R2 = 47 k, C = 1 µF).
- **Aceptación**: el 555 parpadea de verdad en el Simulador y el periodo medido
  coincide con el calculado al 2 %.

### N-07 · Más placas (ESP32 y Pico)

- **Lo que hay**: `js/digital/arduino/boards.js` (105 líneas) con patas, PWM,
  ADC, patas sólo-entrada, interrupciones y constantes de cada placa. **Está
  conectado**: el compilador usa sus constantes y el micro sus patas, y
  `arduino.test.js` 30 lo comprueba (el mismo sketch saca `13, 14, 1023` en el
  Uno, `2, 36, 4095` en el ESP32 y `25, 26, 1023` en la Pico).

**Hecho el 27 oct: el selector.**

- **`Placa` en la barra del IDE** (`#ideModel`, `js/digital/arduino/ide.js`):
  Uno / ESP32 / Pico. Al cambiarla, la placa se guarda **en la pieza**
  (`comp.board`, como el sketch, así que viaja con el montaje), se recompila el
  mismo sketch con las constantes de la placa nueva y —si estaba corriendo— se
  vuelve a subir sola. La consola dice qué placa es: MCU, tensión, reloj y
  niveles de ADC.
- **La RAM que se enseña es la de la placa** (`ramBytes` en `boards.js`): antes
  decía «de 2048» aunque compilaras para un ESP32. Ahora 2 KB, 320 KB o 264 KB.
- **El corte que hacía falta** (`MCU_IO_PINS`, `js/digital/board.js`): la pieza
  dibujada es la del Uno y saca **20 patas de propósito general**. En el ESP32
  hay GPIO por encima de la 19, pero **no están en el dibujo**, y `GPIO 21`
  habría ido a parar a la pata 22 de la pieza, que es **GND**: el montaje
  entero se volvía loco sin decir por qué. Ahora el motor avisa («la placa
  dibujada sólo saca las patas 0–19») y no escribe.
- **Pruebas**: `arduino-placa.test.js` 12 ok (las tres placas, su RAM, el ADC,
  el LED integrado de cada una, el corte de las 20 patas y que el Uno no
  cambia) y `t-placa.cjs` 17 ok (montar, cablear un LED, elegir ESP32, subir el
  blink y **verlo parpadear** en el 2D; volver al Uno y ver que la que se mueve
  es la 13).

**Lo que falta**, y es lo que de verdad queda de N-07:

1. **Dibujar las placas** en el 2D y en el 3D. Hoy la pieza se llama «UNO» y
   tiene su serigrafía aunque por dentro sea un ESP32: se puede cablear y
   simular bien, pero no se parece a la placa que se elige.
2. Las interrupciones en cualquier pata (hoy dos ranuras, D2/D3).
3. Los 3,3 V en el motor: avisar si una pata recibe 5 V.
4. Comprobar cada pata contra la hoja de datos de la DevKit v1 y de la Pico.

**Aceptación**: cumplida en su primera mitad —se elige ESP32 en el IDE, se
compila un blink, se monta y el LED del pin 2 parpadea—; la placa sigue
dibujándose como un Uno.

### N-08 · Piezas de Arduino con modelo

- **Lo que hay**: 16 piezas con ficha en `js/parts/catalog.json` (límites de su
  hoja de datos) y su cargador. **Sin conectar y sin prueba.**
- **Falta**: el modelo de cada pieza en el runtime de Arduino. Las siete que
  cubren casi todo: servo SG90 (`Servo.write` → ángulo visible en 3D), HC-SR04
  (`pulseIn` devuelve `distancia · 58 µs`, con deslizador), DHT11 (lectura
  directa con deslizadores), LCD 16×2 I²C, WS2812 (colores en 3D), LDR y
  potenciómetro con deslizador.
- **Aceptación**: un sketch con `Servo.write(90)` mueve el servo en la vista 3D.

### N-18 · Exportar a Wokwi y Fritzing

**Hecho el 27 oct la mitad de Wokwi.** `tests/wokwi.test.js` (8 ok) y
`tools/t-wokwi.cjs` (6 ok en Chrome).

- **Lo que hay**: `js/design/wokwi.js` convierte el netlist a `diagram.json`
  (resistencia, LED, pulsador, potenciómetro, zumbador, Uno); lo que no existe
  en Wokwi va a `skipped`. Y ahora se puede pedir: **«Exportar esquema» →
  «Wokwi (diagram.json)»** descarga el archivo, y si quedaron piezas fuera se
  avisa con cuántas, en vez de dar un archivo incompleto en silencio.
- **El límite, y es importante**: la **fuente de tensión no tiene equivalente**
  en Wokwi y se queda fuera. Un circuito exportado lleva las piezas y los
  cables, pero la alimentación hay que ponerla a mano allí. Se decidió no
  inventar un nombre de pieza que no cargue; está comprobado en la prueba
  (`skipped` incluye `vsource`).
- **Falta**: el `.fzz` de Fritzing (XML zipeado) y el sentido inverso.
- **Aceptación**: `t-wokwi` recorre el camino entero —menú, diálogo, descarga—
  y comprueba que el archivo se llama `…-wokwi.json` y que por dentro es un
  diagrama de Wokwi (`version: 1`, `editor: wokwi`, `parts`). El ejemplo del
  divisor llega con sus 2 piezas.

### N-12 · Aula sin servidor

- **Lo que hay**: `js/classpack.js` (59 líneas): paquete de clase (retos +
  instrucciones), resultado del alumno y hoja del profesor. **Sin conectar y sin
  prueba.**
- **Falta**: las tres pantallas (crear el paquete, abrir uno, ver resultados).
- **Por qué importa**: es T4 (clases) **sin** depender de aplicar el SQL de
  `0002`. Si el dueño no quiere tocar Supabase todavía, éste es el camino: el
  profesor reparte un enlace, los alumnos le devuelven 30 archivos y una página
  los corrige todos y saca un CSV.
- **Aceptación**: 30 `.breadwire.json` arrastrados a una página dan una tabla
  con la nota de cada uno.

### N-09 · Subir a una placa real

- **Lo que hay**: `js/digital/arduino/upload.js` (50 líneas): detección de Web
  Serial y apertura del puerto. **Sin conectar y sin prueba.**
- **Lo que falta es lo difícil**: un compilador nativo. El de breadwire produce
  **JavaScript**, no código máquina, así que no hay nada que subir. Hace falta
  `arduino-cli` en un servicio o `avr-gcc` en WebAssembly.
- **Lo honesto**: empezar por «Descargar `.ino` + instrucciones» (unas horas,
  sirve de verdad) y dejar WebSerial para cuando exista el compilador.
- **Aceptación**: el `.ino` descargado se abre en el IDE de Arduino y compila.

---

## C · Apuestas a largo plazo

### N-02 · Foto del montaje real

El alumno hace una foto de su protoboard; se detectan agujeros ocupados y
colores de cable y se compara con la traducción: «el cable rojo de la fila 12
debería ir a la 14». Es la función que **nadie** tiene y la que más encaja con
el nombre del producto. Riesgo técnico alto: empezar por un prototipo que sólo
detecte la rejilla y los LEDs.

### N-14 · Colaboración en tiempo real

Supabase Realtime con presencia y cambios por pieza. Sólo cuando haya usuarios
que lo pidan.

### N-16 · Biblioteca de la comunidad

Que la gente suba piezas (símbolo + patas + modelo 3D simple). Necesita
moderación y un formato de pieza estable (plan 03 · S3).

---

## Lo que **no** recomiendo añadir

- **PCB completo con autorrutado y Gerber** (plan 03 · R5) antes de tener
  usuarios: es el terreno de EasyEDA, KiCad y Flux, con años y millones de
  ventaja. breadwire gana en **protoboard y enseñanza**, no en PCB.
- **Más cobertura de la serie 74xx**: ya está al 74/74 y 69/69. Cada hora más
  ahí es una hora que no va a lo que diferencia al producto.

## Registro de cambios

- 2026-10-25: versión inicial.
- 2026-10-26 (tarde): N-01, N-04, N-05, N-10 y N-15 cerrados; N-03 y N-06 a
  medias.
- **2026-10-27**: recortado a lo pendiente. Cada tarea que tiene módulo escrito
  lo dice ahora, con sus líneas y con la advertencia de que **no está conectado
  ni probado** (`ESTADO.md` §2). N-07 corregido: `boards.js` sí está conectado y
  probado; lo que falta es el selector y el dibujo de las placas.
