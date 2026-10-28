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

**Estado: ✅ cerrado el 28 oct en modo COMPORTAMIENTO.** El 555 es una pieza del
Simulador, se coge de la paleta, se cablea y oscila a la frecuencia que dicen
las fórmulas. Lo que **no** hace es cargar el condensador del montaje: las R y
C son las del panel de la pieza. Eso —el 555 cableado de verdad— queda como
tarea aparte, al final de esta sección, y no se pierde nada de lo hecho: es
cambiarle el interior a la misma pieza.

`js/parts/ne555.js` tiene las fórmulas del astable y del monoestable, el diseño
inverso y el modelo de comportamiento en el tiempo. Hasta el 28 no lo tocaba
**ninguna prueba**; ahora tres suites: `ne555.test.js` 10 comprueba las cuentas
contra la hoja de datos (4 809 Hz con 1 kΩ + 1 kΩ + 100 nF), que el diseño
inverso vuelve a dar lo pedido, que el ciclo nunca baja del 50 % y que el
condensador se queda entre Vcc/3 y 2·Vcc/3.

**Decisión tomada el 28 oct: es una PIEZA del Simulador.** Un símbolo de 8 patas
que se cablea como cualquier otra, porque es lo que espera un alumno y porque el
módulo de la biblioteca digital no se puede cablear en el esquema analógico.

**Cómo se pensó primero, y qué cambió.** El plan decía «el 555 entra en
`transient.js` como dos fuentes de tensión más un biestable que se actualiza con
las tensiones del paso anterior». Eso es el **cableado**, y es verdad, pero
choca con que el transitorio factoriza la matriz una sola vez (abajo está el
detalle). Antes de eso se hizo lo que no toca el motor: las fórmulas, el
biestable aparte, la pieza y —al final— el modo comportamiento, que es una sola
fuente de tensión y por tanto no rompe nada.

**Lo que hay hecho, en orden — y por qué en ese orden:**

1. **El símbolo y `DEVICES`, juntos.** `DEVICES.ne555` (8 patas, prefijo `U`) y
   `SYM.ne555` (caja de integrado con las ocho en el orden del DIP: 1–4 a la
   izquierda de arriba abajo, 5–8 a la derecha de abajo arriba).
   `ne555-symbol.test.js` 10: el modelo y el dibujo coinciden en patas,
   `pinsOf()` las enumera, el símbolo se pinta con su «555» y **está en la
   paleta** (hasta que simuló se comprobaba lo contrario, a propósito).

   **Y hubo que añadirla a la lista blanca de `js/sim/store.js`**: lo que no está
   en `TIPOS` **se descarta al cargar, sin avisar**, así que el 555 se guardaba y
   desaparecía al recargar. Se vio mirando la página con un circuito de prueba, no
   leyendo el código.
2. **El biestable, aparte del motor.** `js/sim/ne555-model.js` (82 líneas, puro):
   los dos comparadores y el transistor de descarga, con las cuatro reglas de la
   hoja de datos **en su orden** —RESET manda; `TRIG < Vcc/3` pone y gana a
   THRESH; `THRESH > 2·Vcc/3` quita; y entre umbrales **se queda como estaba**,
   que es justo lo que hace que oscile—. `ne555-model.test.js` 12, incluido un
   ciclo entero de carga y descarga. Se hizo aparte a propósito: se prueba entero
   sin simulador y no hay forma de romper lo que hoy simula. **Sigue sin
   conectar**: es la pieza que hará falta el día del cableado.
3. **El modo comportamiento**, que es lo que cerró la tarea. `astableOut(t, p)`
   da la onda en forma cerrada (1 = Vcc, 0 = 0 V) con el **primer semiciclo más
   largo** —arranca descargado y sube de 0 a 2/3 de Vcc: τ·ln 3, no τ·ln 2—, y en
   el transitorio el 555 entra como **una fuente de tensión en OUT** referida a su
   propia pata de GND:

   ```js
   V.push({ c, p: nOut, n: nGnd, at: t => (astableOut(t, p) ? p.vcc : 0) });
   ```

   Por eso **no toca la factorización** de `linBE`/`luBE`: la matriz sigue sin
   cambiar entre pasos y el camino rápido de los circuitos que ya simulaban queda
   igual. Es la diferencia con los dos intentos fallidos.
4. **La pieza en las tres vistas.** `layout.js` colocaba **dos patas por pieza**;
   con el 555, seis de las suyas no existían en el tablero y el cable al OUT se
   perdía en silencio. Ahora coloca `pinsOf(c).length`. En 2D se dibuja como DIP
   con su muesca y su «555»; en 3D, caja negra con las ocho patas y la serigrafía.
5. **El panel con sus cuentas.** R1 (kΩ), R2 (kΩ), C (µF) y alimentación (V) en
   el panel de la pieza, y debajo **f, T y ciclo en vivo** desde `astable()`: se
   mueve R2 y la frecuencia se mueve con él, sin pulsar nada. Si algún valor no
   sirve, lo dice en vez de enseñar `NaN`.
6. **El osciloscopio.** `autoTimebase()` y la marca de «esto oscila» miran también
   los 555, o la pantalla salía con base de tiempos de continua y el 555 se veía
   como una raya. La sonda del CH1 se pone sola en la salida del 555.
7. **Pruebas.** `ne555-behaviour.test.js` 14 (node) y `tools/t-555.cjs` 24
   (Chrome): la onda medida al pasar por `transient()` coincide con la fórmula al
   1 % —y al 3 % con 1 kΩ + 1 kΩ + 100 nF, que son 4,8 kHz—, en continua da su
   nivel medio, sin GND no inventa una fuente, con OUT a masa avisa de
   cortocircuito, y en la página se coge de la paleta, se cablea, se cambia R2 y
   el osciloscopio mide lo que toca.

**Lo que se paga, y hay que decirlo en la cara del que lo use**: el condensador
del montaje **no se carga**. Si alguien cablea un condensador a THRESH y lo mira
con el osciloscopio, verá la tensión de la fuente y no la rampa. Por eso el panel
lleva el aviso escrito y la aceptación se reescribió (abajo).

**Aceptación cumplida**: se pone el 555, se cablean GND y OUT, se escribe R1, R2
y C en el panel, y la salida oscila a la frecuencia que dicen las fórmulas —en el
osciloscopio y en el número del panel—. Las R y C **no van cableadas**: viven en
el panel. Esa es la diferencia con la aceptación anterior, y es a propósito.
**Lo que queda: el 555 CABLEADO** —comparadores y biestable dentro del
solucionador, con R1, R2 y C de fuera cargando el condensador en pantalla—.
Necesita una sesión entera y **no se empieza escribiendo el modelo**: se empieza
por una traza. Es la tarea N-19.

El obstáculo, que sólo se ve leyendo el motor:

- **`OUT` sí es fácil**: una fuente de tensión a 0 o a Vcc, y su valor se lee
  del estado en cada paso. Es lo que hace hoy el modo comportamiento.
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

**Los dos intentos del 28 oct, y lo que dejaron escrito** (esto es lo que ahorra
el tercero; el código se revirtió, el conocimiento se quedó):

- **Primero**: el parche estaba escrito (fuente para OUT, diodo interruptor para
  DISCH, `advanceNe555` al principio de cada paso) y **no rompió nada**
  —`transient.test.js` 13 y `sim.test.js` 13 siguen verdes—, pero el astable de
  prueba devolvía `nothingToSolve`. Se revirtió en vez de dejarlo a medias: un
  motor que dice «nada que resolver» en cuanto hay un 555 es peor que no tener
  el modelo.
- **Segundo**: con las guardas puestas y la salida cableada **ya no daba error**:
  corría, pero el astable oscilaba a 50 Hz en vez de a 687 —un flanco donde
  tenían que salir trece—. Un 555 que simula mal y en silencio es peor que uno
  que no simula, así que fuera otra vez.
- `addWire` quiere **ids**, no objetos de pieza: `{ comp: a.id, pin }`. Con el
  objeto, todas las conexiones se pierden en silencio y el circuito queda con
  cada pata en su nodo.
- Las patas sin cablear **no tienen nodo** (`nodeOf` devuelve `undefined`), así
  que las dos ramas del 555 hay que crearlas **sólo si su pata está cableada**;
  si no, la matriz sale singular.
- Y con todo eso, el biestable **cambia de estado, pero el condensador no
  sigue**: falta comprobar que el diodo de descarga conduce de verdad
  (`Is = 1` con `nVt = 0,026` da ~1 A a 0,1 V, debería) y que `pickStep` elige
  un paso bastante fino para 687 Hz.

**Paso 0 del cableado: `tools/trace-555.cjs`** (todavía **no existe**; hay que
escribirlo, son unas 40 líneas). Imprime, paso a paso, `OUT`, la tensión del
condensador y el estado del biestable de un astable montado en memoria, y dice en
qué paso se separa de `astableOut()`. **Sin eso no se toca el motor**: los dos
intentos se hicieron escribiendo a ciegas y los dos se revirtieron.

Cuando el cableado entre, el modo comportamiento **se queda como respaldo** para
quien no quiera cablear R y C, y la prueba `ne555-behaviour` sigue valiendo tal
cual: la onda tiene que salir a la misma frecuencia por los dos caminos.

**Trampas para el que siga** (todas cobradas en esta tarea):

- `DEVICES.pins` es un **número**, no una lista de nombres; los nombres de las
  patas salen de `pinsOf()`. Y quien dibuja es `SYM`: si un tipo no está ahí,
  `symbolMarkup` devuelve `''` y la pieza existe pero no se ve.
- La paleta del Simulador se construye **a mano** (`PALETTE` en `app.js`), no
  recorriendo `DEVICES`: por eso el 555 pudo existir semanas sin ofrecerse.
- `store.js` tiene **lista blanca** (`TIPOS`) y **campos por tipo**: lo que no
  está se tira al cargar, sin avisar. Fueron dos trampas distintas con el mismo
  síntoma: «el 555 desaparece al recargar» y «el 555 pierde sus R y C».
- `layout.js` ponía **dos patas por pieza**. Cualquier pieza de más de dos patas
  necesita `pinsOf(c).length`, o sus cables se pierden en silencio en el 2D y
  en el 3D.
- El primer semiciclo del astable es **más largo** (τ·ln 3 frente a τ·ln 2). Si
  se mide la frecuencia metiendo la primera muestra en la ventana, sale baja: la
  muestra 0 del transitorio es «todo en reposo» y no un flanco. El osciloscopio
  ya dispara después de asentar; en las pruebas hay que pasar `from`.

**Cifras, corregidas contra el código**: con R1 = 10 kΩ, R2 = 47 kΩ y C = 1 µF el
periodo es **72,1 ms** (13,87 Hz) y el ciclo 54,8 %, no los 145,6 ms que decía
antes este plan —estaban calculados con 2 µF—. Con 1 kΩ + 1 kΩ + 100 nF,
**4 809 Hz**, que es el caso de la hoja de datos.

### N-19 · El 555 cableado — la otra mitad de N-17

**Estado: ❌ pendiente. Esfuerzo alto: una sesión entera, y se empieza por una
traza.** Va aquí, aunque no sea «poco esfuerzo», porque quien acabe N-17 va a
buscar esto en el mismo sitio.

- **Depende de**: N-17 (hecho) y de `tools/trace-555.cjs`, **que todavía no
  existe**: hay que escribirlo primero (~40 líneas que imprimen `OUT`, la tensión
  del condensador y el estado del biestable paso a paso, y dicen en qué paso la
  traza se separa de `astableOut()`).
- **Qué cambia**: el 555 deja de ser una fuente que sigue una fórmula y pasa a
  tener los comparadores y el biestable dentro del bucle de `transient.js`, con
  R1, R2 y C **cableadas de fuera**. Entonces el condensador se carga en pantalla
  y el osciloscopio puede mirarlo, que es la mitad que falta.
- **El obstáculo** (leído del motor, no supuesto): `transient.js` factoriza la
  matriz **una sola vez** porque R, C y L no cambian entre pasos; `DISCH` sí
  cambia —conduce o queda al aire—. La salida recomendada es meterlo en la lista
  `D` como diodo interruptor y reutilizar el bucle iterativo que ya existe.
- **Ficheros**: `js/sim/transient.js` (el modelo), `js/sim/ne555-model.js` (el
  biestable que ya está probado), `js/sim/app.js` (que el panel deje de pedir R1,
  R2 y C cuando estén cableadas).
- **Prueba**: `tests/ne555-behaviour.test.js` tiene que seguir midiendo la misma
  frecuencia con las R y C **cableadas** en vez de en el panel; se añade el caso y
  no se cambia el que hay. Sonda `tools/t-555.cjs`.
- **Aceptación**: se monta el astable con R1, R2 y C en el lienzo, se mira la
  pata del condensador con el osciloscopio y se ve la rampa entre Vcc/3 y
  2·Vcc/3, mientras OUT oscila a la misma frecuencia que antes.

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
