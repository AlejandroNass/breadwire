# Registro de `planes/ESTADO.md` hasta el 29 oct 2026

> Archivado el 29 oct al fundir los planes en `planes/PLAN.md`. Es historia: las cifras
> de aquí son las del día de cada entrada. El estado al día está en `planes/ESTADO.md`.

- **2026-10-29 (tarde, 3)**: **el LCD 16×2 por I²C, con su memoria de 40
  columnas (06 · N-08).** `#include <LiquidCrystal_I2C.h>` deja de faltar:
  `LiquidCrystal_I2C lcd(0x27, 16, 2)` guarda su dirección y su tamaño, y
  `init`, `backlight`, `display`, `cursor`, `blink`, `clear`, `home`,
  `setCursor`, `print`, `println` y `write` van al motor.
  - **La memoria vive en la pieza** —es lo que la vista dibuja y lo que se
    guarda— y es la del HD44780: **40 caracteres por fila aunque se vean 16**,
    así que `setCursor(20, 0)` escribe donde no se ve. Eso es lo que pasa en la
    placa, y es la mitad de los «no me sale nada» de un taller.
  - **El I²C no se simula**: se comprueba que el SDA del módulo llegue al
    micro. Sin cable, avisa una vez y no inventa.
  - **Trampa de la sonda**: la primera captura del 3D salió en negro (se tomaba
    antes del primer fotograma) y la prueba daba verde porque sólo miraba que el
    lienzo existiera. Ahora `stats()` cuenta `lcds` y `analogs`, y las sondas
    comprueban que la escena **tiene** la pieza.
  - **Pruebas**: `lcd.test.js` **15** · `t-lcd.cjs` **13**.

- **2026-10-29 (tarde, 2)**: **la barra del digital, con un desplegable de
  sensores — y un `hidden` que no ocultaba nada.** Con cinco piezas de fuera de
  la placa (servo, sonar, potenciómetro, LDR y DHT11) la barra se partía en dos
  filas; ahora hay un desplegable **«Sensor»** y un «Añadir», como el de los
  integrados. Lo cazó `t-visual` al regenerar la referencia: **`.sim-pick` trae
  `display:inline-flex` y eso gana al atributo `hidden`**, así que los
  deslizadores de las piezas se veían siempre —el de la distancia, desde la
  mañana—. Las sondas no lo veían porque comprobaban el atributo, no lo que se
  ve; ahora las tres miran `offsetWidth`. Arreglado en `css/digital.css` con
  `.dig-ctx .sim-pick[hidden]{display:none}`.
  - **Pruebas**: `t-servo` 10 · `t-sonar` 13 · `t-analog` **17** · `t-dht`
    **14** · `t-visual` digital y digital2d a **0,00 %** (referencias de
    `digital2d` regeneradas: el cambio de barra es a propósito).

- **2026-10-29 (tarde)**: **el DHT11, con su librería y sus dos deslizadores
  (06 · N-08).** `#include <DHT.h>` deja de ser «la biblioteca aún no está»:
  `DHT dht(2, DHT11)` guarda su pata y `begin`, `readTemperature` y
  `readHumidity` preguntan a la pieza del montaje. Sin sensor cableado **avisa
  y devuelve 0** —la librería de verdad devuelve `NaN`, que aquí se propagaría
  por toda la cuenta sin decir de dónde salió—.
  - Pieza de tres patas —VCC, datos, GND— con su rejilla en el 2D y en el 3D, y
    **dos deslizadores** (0–50 °C y 20–90 %) que aparecen al pulsarla.
  - **Tres trampas**: `DHT dht(2, DHT11);` **parece una función** y el
    analizador la trataba como tal; el mando **no se puede crear con las demás
    globales** (si la pata es una constante, `rt.dhtNew(v_PIN)` salía antes de
    `v_PIN = 7` y el sensor quedaba en la pata 0 — va en `$init()`); y un
    mensaje nuevo del compilador **es texto visible**: va en `DICT.en` y en
    `js/i18n-ja.js` y su biblioteca se nombra en `docs/ARDUINO-COMPAT.md`, o
    `arduino.test.js` se pone en rojo por dos sitios.
  - **Pruebas**: `dht.test.js` **11** · `t-dht.cjs` **15**.

- **2026-10-29 (tarde)**: **el potenciómetro y la LDR, y `analogRead` con valor
  de verdad (06 · N-08).** Hasta hoy `analogRead()` sólo sabía decir 0 o 1023:
  cualquier sketch con un sensor analógico leía blanco o negro.
  - **La pieza contesta, no se resuelve el divisor**: el módulo dice lo que
    leería el ADC, de 0 a 1 (`analogValue()`), y el motor lo escala a la
    resolución de su placa —**1023 en el Uno y 4095 en el ESP32**—. Es el mismo
    trato que el HC-SR04 con `pulseIn()`.
  - Las dos piezas son módulos de tres patas —VCC, AO, GND— y comparten el
    deslizador de la barra, que cambia de rótulo («Posición» / «Luz»): no cuesta
    un grupo en la tuerca. `pos` y `lux` viajan con el montaje.
  - **Dos trampas, las mismas del HC-SR04**: `netOf()` quiere el **id** de la
    pieza y la pata del sketch hay que pasarla por `mcuLabPin`. Y `servoBottom()`
    se quedó sin llamantes al crecer la columna: ahora es `colBottom`, que cuenta
    servos, sensores y módulos.
  - **Pruebas**: `analog-parts.test.js` **13** · `t-analog.cjs` **17**. La
    primera versión de la sonda fallaba por un error **mío**: el deslizador
    escribe en la pieza que se está mirando, y yo lo movía con la LDR
    seleccionada. La app hacía lo correcto.

- **2026-10-29 (mediodía)**: **el HC-SR04, con su deslizador (06 · N-08).**
  `pulseIn()` devuelve `distancia · 58` µs, que es lo que mide el sensor de
  verdad. El pulso no se simula —el motor es de 1 y 0—: el sensor **contesta**
  a `io.pulse(pata)` y `pulseIn` duerme lo que dura el eco. Sin sensor sigue
  midiendo de verdad y se queda en 0.
  - Pieza de cuatro patas con sus dos transductores, en el 2D y en el 3D, y un
    **deslizador** de 2–400 cm que aparece al pulsarla (sin grupo nuevo en la
    tuerca).
  - **Tres trampas del mismo tipo**: `netOf()` quiere el id y no el objeto (con
    el objeto devuelve una red nueva en silencio), la pata del sketch hay que
    pasarla por `mcuLabPin`, y el cuerpo del sensor no estaba en el camino de
    `onPart`.
  - **Pruebas**: `sonar.test.js` **6** · `t-sonar.cjs` **13**.

- **2026-10-29 (mañana, 2)**: **el servo SG90, de punta a punta (06 · N-08).**
  La aceptación de la tarea era «un sketch con `Servo.write(90)` mueve el servo
  en la vista 3D», y ya lo hace.
  - **Compilador**: `Servo.h` deja de ser una biblioteca que falta. `Servo
    brazo;` pide un mando al motor y sus métodos se compilan contra él.
  - **Motor**: cada mando sabe su pata y su ángulo, con el margen del SG90
    (544 µs = 0°, 2400 µs = 180°) y los topes recortando.
  - **Pieza**: tres patas en su columna, cuerpo azul y cuerno que gira, en el
    2D y en el 3D. El ángulo sale del `Servo` atado a la pata de la señal.
  - **Dos trampas**: los rótulos de las patas se comían el clic (no se podía
    cablear) y el servo no escribía patas, así que nadie pedía el repintado y
    el cuerno se quedaba clavado.
  - **Pruebas**: `servo.test.js` **11** · `t-servo.cjs` **10**.

- **2026-10-29 (mañana)**: **N-07 cerrada: cada placa se dibuja como es.** El
  selector llevaba desde el 27 compilando y simulando bien, pero la pieza se
  seguía llamando «UNO»: se cableaba un ESP32 sobre el dibujo de un Uno.
  - `board.js` estrena **una pieza por placa** (`MCU_PIECES`: `uno`, `esp32`,
    `pico`) con cotas, patas, piezas de la placa y serigrafía, y `mcuPiece`,
    `mcuPin`, `mcuXY` y `mcuBottom` para leerla. El **Uno no se ha tocado** ni
    un píxel; el **ESP32** (1000×1950 mil) y la **Pico** (850×2000) van de pie,
    con una columna de 13 patas a cada lado.
  - El 2D (`drawTall`) y el 3D (`buildModule`) leen las dos de la misma pieza:
    módulo con antena, USB, botones EN/BOOT y chip RP2040 con su flash. Las
    patas se rotulan **como en su placa** (el Uno `D0…A5`, las otras por GPIO) y
    el LED de la placa es el de `LED_BUILTIN` de su núcleo, no siempre la 14.
  - **El fallo de verdad**: al cambiar de placa el 2D seguía enseñando el Uno
    porque nadie rehacía el modelo de la vista; el IDE ahora llama a
    `env.refresh()`.
  - **Interrupciones por pata**: la tabla del motor pasa de dos ranuras fijas
    (D2/D3) a un mapa por número de interrupción, y cada placa dice a qué pata
    mira. En el ESP32 y la Pico cualquier GPIO interrumpe y
    `digitalPinToInterrupt(p)` devuelve la pata; el Uno sigue con 0 y 1 y avisa
    si se le pide otra.
  - **Pruebas**: `mcu-placas.test.js` **12** (nueva) · `arduino-placa.test.js`
    **18** (seis de interrupciones) · `t-placa-dibujo.cjs` **19** (nueva, en
    Chrome: el 2D cambia de placa, las patas se rotulan por GPIO, la placa es
    más estrecha, el 3D la monta y volver al Uno devuelve el dibujo del Uno).
  - **Queda fuera de N-07, y va a §3.1**: el aviso de 5 V en una pata de 3,3 V
    (pide un modelo de tensión por red) y comprobar el patillaje contra la hoja
    de datos (pide la hoja delante). La tarea se cierra con la aceptación
    cumplida: **la placa que se ve es la que se elige**.

- **2026-10-29 (madrugada, 9)**: **pasada completa con las 101 suites: 1 908
  comprobaciones, 0 fallos, 742 s.** Los números de §0 llevaban toda la noche
  siendo una proyección —lo rápido medido más lo que aportan las tres lentas—;
  ahora están medidos de una pasada. `modules` sola tarda 475 s, así que sigue
  siendo la que manda en el reloj.

- **2026-10-29 (madrugada, 8)**: **deshacer y rehacer del digital, probado.**
  `js/digital/history.js` (169 líneas) sólo se monta desde la página, así que no
  lo ejecutaba ninguna suite — y es de los códigos que casi nunca revientan y
  casi siempre se equivocan en los bordes. `digital-history.test.js` **12**, con
  el módulo montado sobre un modelo de mentira (es inyectable: le entran
  `capture()` y `apply()`): un cambio de verdad apila **el estado anterior** y un
  clic que no cambia nada no apila; deshacer aplica la foto y la deja para
  rehacer; **un cambio nuevo tira el rehacer**; `limit` olvida lo viejo y no lo
  nuevo (con 2 pasos y cinco cambios, deshacer dos veces deja el modelo en 3, no
  en 0); los cambios de la misma clase se funden **sólo dentro de la ventana de
  700 ms** (con `Date.now` falseado); `undoSteps` no se pasa de la pila y un
  número negativo no hace nada; `entries()` devuelve copias y `silently()` no
  apunta.
  **Un fallo mío, el de siempre**: esperaba que la etiqueta de cada entrada
  fuera la del estado, y es la de **la acción que se deshace** —lo dice el
  comentario del módulo—: «Deshacer cable».

- **2026-10-29 (madrugada, 7)**: **el guardado del cuarto entorno, probado.**
  `js/circuitos/store.js` (98 líneas) decide si un circuito sobrevive a
  recargar, y es de las cosas que fallan callando: se guarda «algo» y al volver
  ya no está. `circuitos-store.test.js` **12**, con un `localStorage` de mentira:
  `sane()` rechaza entero lo que no tiene forma de circuito; se caen los tipos
  desconocidos, los ids repetidos y los cables que apuntan a una pieza que no
  está; los campos se normalizan (`rot` sólo 0/90/180/270, números donde toca, y
  `phase`/`reac`/`closed` **sólo** en las piezas que los tienen); `seq` sale de
  las referencias para no repetir número; ida y vuelta devuelve lo mismo; y
  **sin almacén o con uno que lanza** —el modo privado del navegador— `save` dice
  que no y `load` devuelve null, en vez de reventar.
  Esta vez **no hubo fallo mío**: leer el módulo entero antes de escribir la
  prueba ahorró las tres vueltas de las suites anteriores.

- **2026-10-29 (madrugada, 6)**: **el cuarto entorno tenía cero pruebas; ya
  no.** `js/circuitos/` son 1 791 líneas —números complejos, la calculadora y el
  análisis nodal en CC y CA— y **ninguna suite las ejecutaba**: sólo se miraban
  de refilón desde las sondas de Chrome. `circuitos.test.js` **13**:
  complejos (identidades, `div` deshace `mul`, `Z·Z⁻¹ = 1`, ángulos en grados);
  la calculadora (precedencia, potencia por la derecha, producto implícito,
  sufijos SI, `j`, `w`, `ans`, y un nombre desconocido lanza `CalcError` **con
  el nombre en `vars.s`**, porque el mensaje es una plantilla que sustituye la
  pantalla); y el análisis: impedancias en CC y CA, y **los ocho ejemplos de
  clase**, que traen su respuesta escrita al lado —el divisor da **4 V** y el
  filtro RC a su frecuencia de corte deja **1/√2 y −45°**—, con el balance de
  potencias cerrando en los ocho.
  **Los cuatro fallos fueron míos**, una vez más: `evaluate` devuelve un
  complejo y no un número, su `env` no son variables libres (sólo `f` y `ans`) y
  el ejemplo del RC usa una fuente `vac`, no `vsource`.

- **2026-10-29 (madrugada, 5)**: **`community.js`, la última isla que se puede
  probar.** 69 líneas que hablan con Supabase y que no ejecutaba nadie.
  `community.test.js` **8**, con un doble que apunta las llamadas: sin cliente
  todas dicen `offline` **sin llamar a nada**; un motivo de dos letras, un
  nombre de clase vacío o un código de seis mal escrito se rechazan **antes** de
  viajar; lo que viaja va limpio (recortado, el código en mayúsculas, `passed`
  como booleano); cada función escribe en su tabla y con sus columnas; y
  `submit` usa `upsert`, que es lo que evita una entrega duplicada por alumno y
  tarea.
  **Un fallo real, arreglado**: cuando el error del servidor no trae `message`
  —un `PGRST205` llega con `code` y sin mensaje—, el usuario veía
  `[object Object]`. Ahora cae a `code`, luego a `details` y luego a un JSON
  corto. Con esto **7 de los 8** módulos sin página tienen prueba; el que
  queda, `upload.js`, pide un puerto serie y no se puede probar sin hardware.

- **2026-10-29 (madrugada, 4)**: **las dos islas puras del entorno digital,
  probadas.** `js/digital/netlist.js` (232 líneas) y `js/digital/schematic.js`
  (260) no los ejecutaba nadie. Ahora `digital-netlist.test.js` **12** y
  `digital-schematic.test.js` **7**. En el netlist la prueba no mira la forma
  del circuito sino **la tabla de verdad**: cada netlist se evalúa con
  `gateEval` sobre las 2ⁿ combinaciones y se compara con la función escrita a
  mano. Así se comprobó que `fromAst` aplana `A·(B·C)` a una AND de tres
  entradas, que con más de cuatro se encadena **sin cambiar la función**, que
  `fromNAND` da lo mismo con sólo NAND, y que el 0 y el 1 se fabrican con una
  variable y su negada (sin inventar pines de alimentación). En el dibujo se
  comprueba lo que sí se puede afirmar: nada se coloca a la izquierda de lo que
  lo alimenta, la caja crece con el circuito y con valores se encienden los
  cables y las cajas de las redes a 1.
  **Los dos fallos fueron míos otra vez** —la tabla de `A·B + C'` y cuántas
  combinaciones tiene cinco variables—, no del módulo.

- **2026-10-29 (madrugada, 3)**: **la base de la placa (R5) tiene prueba.**
  `js/pcb/board.js` eran 138 líneas que no ejecutaba nadie —ninguna página lo
  carga—, así que nadie sabía si funcionaban. `pcb-board.test.js` **12 ok**:
  huellas con taladro y tamaño, los DIP con una pata por pad y en dos filas,
  colocación en rejilla con los pads en absoluto y su red sacada del netlist,
  lo que no tiene huella apartado en `skipped`, el ratsnest por **árbol
  mínimo** (no por el orden de la lista), los cruces sólo entre redes distintas
  y no los que comparten extremo, y el SVG con dos círculos por pad, una línea
  por tramo y la referencia de cada pieza.
  **Lo que salió fue una expectativa mía mal, no un fallo del módulo**: la placa
  no reserva columnas vacías —una pieza ocupa una, cuatro llenan la fila y la
  quinta abre fila—. Es lo razonable, y ahora está escrito en la prueba en vez
  de en la cabeza de quien lo escribió.

- **2026-10-29 (madrugada, 2)**: **las cuatro auditorías, pasadas y en verde.**
  `audit-integrity` **0 fallos** (188 módulos, 490 `import`, 1 151 símbolos; los
  8 inalcanzables son exactamente los ocho de §2, ni uno más) ·
  `audit-catalog` **0 fallos** (119 piezas colocadas y simuladas, 58 entradas de
  menú, 2 525 claves en inglés y otras 2 525 en japonés) · `audit-pages`
  **12/12**, 0 errores de consola y 0 peticiones 404 · `audit-dist` **8 ok**
  (reescrito, arriba). Comprobado además que **los cuatro salen con 1 si algo
  falla**, que es lo que `docs/PROYECTO.md` promete para poder usarlos en CI:
  sin eso serían cuatro adornos.
- **2026-10-29 (madrugada)**: **`audit-dist` vuelve a decir la verdad, y el
  resolvedor de imports tenía un agujero.** La minificación y el versionado
  dejaron el auditor comparando byte a byte un paquete que ya no es una copia
  del árbol: habría dado cientos de fallos falsos. Ahora comprueba lo que tiene
  que seguir siendo cierto —están las doce páginas, no sobra nada, lo que el
  build no toca es idéntico, cada página es su fuente **con los `?v=` y nada
  más**, `js/` y `css/` **no crecen** al minificar, el worker es su fuente con
  la `VERSION` y el `CORE` sellados, y el grafo del paquete resuelve—. Y va en
  el lanzador como sonda de `dist/` (8 ok, 1 s), para que no vuelva a quedarse
  sin ejecutar nadie.
  Al mirarlo salió el agujero de verdad: `imports.cjs` **no reconocía la forma
  minificada** (`import{a}from"./x.js"`, sin un espacio), así que sobre el
  paquete alcanzaba **73 archivos donde el árbol alcanza 205**, sin avisar. El
  build no lo sufría porque comprueba antes de minificar; cualquiera que lo
  usara después, sí. Corregido: los dos dan 205.
- **2026-10-28 (noche, 9)**: **pasada completa de sondas: 87/90 · 1 127
  comprobaciones · 3 458 s**, y un rojo que el documento no sabía:
  **`t-pwa` fallaba desde el rediseño de la portada**, pero no por la PWA. La
  sonda exigía que `#lndTitle` dijera literalmente «breadwire»; la portada
  nueva lo cambió por una frase y la sonda lo denunciaba como si la página no
  abriera sin conexión —abría—. Ahora comprueba que el héroe está, tiene texto
  y la portada lleva su `#lndBg`: la PWA en verde (6 ok) y la copia libre de
  ataduras. Quedan dos rojos, los dos de la portada en obras: `t-visual` (sólo
  `home` y `home-menu`) y `t-mobile`.
- **2026-10-28 (noche, 8)**: **la minificación llega a producción.**
  `vercel.json` estrena `installCommand` (`npm i --no-save esbuild`): Vercel
  instala el minificador en el build y el sitio publicado deja de servir el
  JavaScript en claro. Comprobado antes que `npm i --no-save` funciona **sin
  `package.json`** —crea sólo `node_modules/`, que pasa a `.gitignore`—. El
  **ofuscador no** se instala a propósito: cambia el `translator.js` que
  reciben todos y la versión que instalaría Vercel no es la que se probó aquí;
  queda como decisión en §3.1.
- **2026-10-28 (noche, 7)**: **el paquete se minifica: 3 364 → 1 933 KB.** E-01
  tenía «minificar» en la lista desde el principio y ya está: `build-deploy.js`
  pasa `js/` y `css/` por `esbuild` (opcional, como el ofuscador) después de
  copiar y antes de calcular la versión. Medido en el paquete servido: `index`
  1 430 → **1 299 KB** · `simulador` 1 176 → 1 055 · `protoboard3d` 2 908 →
  2 793. **Trampa**: sin `charset: 'utf8'`, esbuild escapa el japonés a
  `\uXXXX` y `js/i18n-ja.js` pasaba de 234 a 327 KB — minificar lo hacía más
  grande. **La red**: `t-dist-pages.cjs` (24 ok) carga las doce páginas del
  paquete y falla si alguna no da 200, se queda sin título o escribe un error
  en consola; es lo que caza un minificador que rompe una línea. Y un hallazgo
  que no es de esta tarea: **218 KB del SDK de Supabase en todas las páginas**,
  porque la cuenta se monta al arrancar (§4).
- **2026-10-28 (noche, 6)**: **este documento tiene quien lo vigile.**
  `tests/estado.test.js` (6 ok) lee §1 y §2 y comprueba que cada `*.test.js` y
  cada sonda que citan **existen y los lanza un lanzador**, y al revés: que lo
  apuntado en `SUITES` y en `PROBES` está en el disco. También vigila que no
  vuelva a colarse lo retirado (`js/aula.js`, `t-aula`). Es el guardián de los
  tres huérfanos que salieron en dos noches —`eeprom.test.js`, `t-555.cjs` y la
  fila del modo aula—; se probó en rojo quitando `t-555` de la tabla y la
  denuncia fue exacta. **No comprueba los números** («`t-barra` 22»): eso pide
  ejecutar cada suite, y para eso ya está `node tools/test.js`.
- **2026-10-28 (noche, 5)**: **E-02 cerrada: `css/` y `js/` a un año, sin
  quedarse pegados.** `immutable` sin versión en la URL es una trampa —deja el
  archivo viejo un año—, así que el build escribe la versión del despliegue (la
  misma del service worker) en **610 referencias**: HTML, módulos (`from`,
  `import()`, `new URL(...)`) y la lista `CORE` del worker. **Una sola versión
  para todo**, no un hash por archivo: con hash por archivo hay que subir el del
  padre cada vez que cambia un hijo, o el padre cacheado sigue pidiendo el hijo
  viejo. **`vendor/` se queda en una semana** porque su importmap mapea un
  **prefijo** (`three/addons/`) y un prefijo no admite `?v=`. El build **aborta**
  si una referencia versionada apunta a un archivo que no está, y la sonda nueva
  **`t-cache`** (7 ok, de `dist/`) lo mide contando peticiones en el servidor:
  segunda visita, **0 archivos** de `css/` y `js/`. Trampa cobrada: bloquear el
  service worker con `context.route` apaga la caché HTTP del contexto entero y
  la prueba mediría cero siempre.
- **2026-10-28 (noche, 4)**: **la sonda del 555 llevaba dos días sin lanzarse.**
  `tools/t-555.cjs` existía, pasaba (**29 ok** en 25 s) y §1.1 la citaba como
  prueba de N-17, pero **no estaba en la tabla de `tools/run-probes.cjs`**: la
  batería no la ejecutaba nunca. Es el mismo patrón que `eeprom.test.js` esta
  misma noche. Añadida: **86 sondas activas**. Queda escrito en la tabla por qué
  `t-all-chips.cjs` no está: no comprueba el producto, monta los 119 integrados
  para sacar la captura del catálogo.
- **2026-10-28 (noche, 3)**: **`t-visual` vuelve a mirar la app: seis pantallas a
  0,00 %.** El rojo de esta sonda no era rasterizado, como se creía: las
  referencias eran del **26** y el diseño había cambiado de verdad —el acento
  pasó de coral a ámbar (ya en un commit) y el globo de misiones de IF-03 entró
  en el esquema—. Se regeneraron las **12 referencias de las seis pantallas de
  la app** (index, protoboard, protoboard3d, digital, digital2d, simulador) y
  dan 0,00 % en dos pasadas seguidas. Las **cuatro de la portada** siguen rojas
  a propósito: `home.html` y `css/home.css` están en obras y regenerarlas ahora
  bendeciría un diseño a medias. La sonda estrena **`BW_VISUAL_ONLY`** para
  mirar o regenerar una pantalla suelta (`BW_VISUAL_ONLY=index node
  tools/t-visual.cjs`); un nombre mal escrito es un error, no un verde.
- **2026-10-28 (noche, 2)**: **el traductor queda congelado (E-06) y el paquete
  de clase, probado (N-12).** E-06 pedía, con esas palabras, congelar los 60
  casos antes de tocar una línea. Ya está:
  `tests/fixtures/translator-golden.json` (8 KB) guarda la huella de **60 casos
  reales** —cuatro circuitos × cinco disposiciones de placa × tres o cinco
  densidades, con las opciones de la **app**, no las de la prueba— y
  `translator-golden.test.js` 2 lo comprueba en 61 s (marcada `slow`: `--fast`
  no la corre). **La red se probó en rojo a propósito**: desactivando el ruteo
  geométrico, la prueba nombra los casos afectados con su delta («longitud 600 →
  405»); después se restauró `translator.js` bit a bit, con el md5 comprobado.
  El corte en módulos **no se ha hecho**: `translator.js` es de la otra mano.
  Y `js/classpack.js` eran 59 líneas que no ejecutaba nadie: `classpack.test.js`
  11 las ejecuta, encontró un fallo real —`String(null)` metía la cadena
  `"null"` como id de reto, ya arreglado— y dejó fijada la limitación de que los
  resultados se emparejan con la clase **por el título**; al hacer las pantallas
  habrá que añadir un id. Batería: **93 suites · 1 826 ok · 0 fallos**
  (`--fast` 90 · 1 816 · 98 s).
- **2026-10-28 (noche)**: **reporte de los planes, y cinco cosas que no
  cuadraban.** `planes/REPORTE-2026-10-28.md` deja en una página las **22
  tareas** que quedan: **9** esperan una decisión o una clave del dueño, **1** a
  la otra mano (los diccionarios de E-01), **3** son a largo plazo y **9** se
  pueden hacer ya. Al contrastarlas con el código salieron cinco correcciones:
  **`tests/eeprom.test.js` no estaba en la tabla de `tools/test.js`** —existía,
  versionado y con 6 comprobaciones en verde, y no lo corría nadie—, así que la
  batería pasa de 90 a **91 suites**; §1.1 **daba el modo aula como
  implementado** cuando el módulo se borró el 27; §0 decía **nueve** módulos sin
  interfaz cuando son **ocho**; §3.2 listaba como pendientes tres cosas ya
  hechas (conectar el catálogo y Wokwi, el selector de placa, la corriente en el
  3D); y el plan 03 seguía contando **S3** entre lo que queda. De paso, el plan
  09 decía que IF-06 «no ha empezado» con la captura hecha desde el 28.
  Batería: **91 suites · 1 813 ok · 0 fallos · 561 s** (`--fast` 89 · 1 805 ·
  72 s). El fallo ajeno de `i18n` ya no está: la otra mano puso la clave.
- **2026-10-28 (tarde, 2)**: **N-09 cerrado por su mitad honesta: el `.ino` que
  se lleva.** El IDE del entorno digital tiene **«Descargar .ino»**: baja el
  sketch en C++ de Arduino, con una cabecera de comentarios que dice la placa,
  el chip y los tres pasos para subirlo, y avisa de instalar el paquete de placas
  cuando no es el Uno. El código llega **tal cual** —lo que se ve es lo que se
  lleva— y la cabecera es sólo `//`, así que no puede romper el sketch.
  `js/digital/arduino/ino.js` (nuevo, puro) · `ino.test.js` 9 · `t-arduino` 28.
  **Lo que no hay, y se dice**: flashear. El compilador de breadwire produce
  JavaScript, no código máquina; `upload.js` sigue sin conectar **a propósito**
  (§2). Subir de verdad es un compilador nativo (`arduino-cli` o `avr-gcc` en
  WebAssembly), que es un proyecto, no una tarea de este plan.
- **2026-10-28 (tarde)**: **E-01 empezada: Blockly fuera de la primera carga.**
  `digital.html` lo traía con un `<script>` en el `<head>` y eran **1,1 MB** para
  todo el mundo, también para quien nunca abre un bloque. Ahora lo pide el IDE la
  primera vez que se pulsa «Bloques» (promesa guardada, y el propio IDE ya sabía
  decir «no se pudo cargar»). `digital.html` pasa de **≈3,3 MB a 2,2 MB**,
  medido con las `performance entries`. `t-blocks` 11: comprueba que **no** está
  al cargar y que **sí** está al abrir el taller, así que si alguien devuelve el
  `<script>` al HTML se entera.
  Lo que sigue pesando son los **diccionarios: 224 + 230 KB en todas las
  páginas**; ese bocado espera a que la otra mano suelte `js/i18n.js`, que está
  en vuelo con la portada nueva. Pesos de hoy: digital 2 235 KB · index 1 430 ·
  simulador 1 116 · protoboard3d 2 439 (1 243 de three.js) · home 1 632.
- **2026-10-28 (mediodía)**: **N-19 cerrado: el 555 cableado.** Con TRIG, THRESH
  y DISCH puestas, el 555 es el de verdad: comparadores y biestable dentro del
  bucle del transitorio y el **condensador de fuera cargándose entre Vcc/3 y
  2·Vcc/3**. La regla de cuándo es cableado y cuándo caja negra vive en un solo
  sitio (`ne555Cableado()` en `model.js`) y la usan el transitorio, la continua y
  el panel: **lo decide el montaje, no un ajuste**, y el panel dice cuál está
  activo (en cableado no enseña R1, R2 ni C, porque no mandan).
  Lo que costó: `DISCH` cambia de estado entre pasos y la matriz estaba
  factorizada una sola vez. **El «diodo interruptor» que recomendaba el plan no
  vale** —al aire esa pata ve los 9 V y la exponencial de Shockley se dispara—;
  lo que vale es una **resistencia a masa que cambia de valor** (1 Ω / 1 GΩ) y
  **volver a factorizar al abrirse y cerrarse**, que son seis incógnitas dos
  veces por periodo. Sin 555 se sigue factorizando una sola vez.
  Medido con `tools/trace-555.cjs` (nuevo, el instrumento que faltaba): **13,82 Hz
  donde la fórmula dice 13,87** (−0,4 %) y el condensador entre **2,997 y
  6,004 V** con Vcc = 9. A 4,8 kHz, −1,9 %: `pickStep` ahora ata el paso a la
  constante de tiempo más corta del montaje cuando hay un 555.
  `ne555-behaviour` 18 · `t-555` 29. El 555 ya no es deuda: `ne555-model.js` sale
  de §2. Batería: **89 suites · 1 797 ok** y un fallo **ajeno** (`i18n.test.js`,
  la clave de `¡Hola!` que la otra mano metió en `js/home-hero.js`).
- **2026-10-28 (mañana)**: **N-17 cerrado en modo comportamiento.** El 555 es una
  pieza del Simulador que oscila: se coge de la paleta (grupo «Integrados»), se
  cablean GND y OUT, y sus **R1, R2 y C se escriben en el panel**, con f, T y
  ciclo en vivo. La onda sale de `astableOut()` —forma cerrada, con el primer
  semiciclo más largo (τ·ln 3)— y en el transitorio el 555 entra como **una fuente
  de tensión en OUT referida a su GND**, así que **no toca la factorización** que
  hizo fracasar los dos intentos anteriores. En continua vale su nivel medio
  (Vcc · ciclo), como el generador. De paso: `layout.js` colocaba **dos patas por
  pieza** y ahora coloca todas (con el 555, seis patas no existían en el tablero y
  el cable al OUT se perdía en silencio); 2D y 3D dibujan el DIP. `store.js`
  conserva R1, R2, C y Vcc (misma trampa que la lista blanca: se perdían al
  recargar). `ne555-behaviour.test.js` 14 · `ne555-symbol` 10 · `t-555` 24.
  Batería: **89 suites · 1 794 ok · 0 fallos**.
- **2026-10-28 (madrugada, 3)**: **N-17, el modelo del 555 escrito y probado**.
  `js/sim/ne555-model.js` (nuevo, puro): el biestable con sus dos comparadores y
  el transistor de descarga, con las cuatro reglas de la hoja de datos en su
  orden (RESET manda; TRIG < Vcc/3 pone y gana a THRESH; THRESH > 2·Vcc/3 quita;
  entre umbrales se queda como estaba —que es lo que hace que oscile—).
  `ne555-model.test.js` 12, incluido un ciclo completo de carga y descarga.
  **Falta enchufarlo a `transient.js`**, que es lo que toca el motor.
- **2026-10-28 (madrugada, 2)**: **IF-06 a medias: «Capturar imagen»**. Botón en
  el desplegable «Editar» del 3D que guarda `montaje-3d.png` con la escena y
  nada más. Sale gratis gracias a `preserveDrawingBuffer` (puesto para la guía
  en PDF). `t-captura` 8. **Falta la transición automática de cámara**, y no se
  hace sin el dueño: cambia a dónde te lleva la app al traducir y pide un ajuste
  nuevo en la tuerca para poder desactivarlo.
- **2026-10-28 (madrugada)**: **N-06 cerrado**. La guía del 3D tiene un botón
  **PDF** que guarda una página por paso, en A4 horizontal, con la captura del
  3D de ese paso y **la pieza nueva encendida** en ámbar (en el papel no hay
  animación que diga cuál acaba de entrar). Para poder leer el canvas de WebGL
  fuera del fotograma, el renderer pasa a `preserveDrawingBuffer: true`. Al
  terminar, la guía se queda donde estaba. `t-guia-pdf` 10. De paso, el 2D
  **recuerda** si tenías «Corriente» puesta, como el 3D (`t-brillo` 14).
- **2026-10-27 (noche, 19)**: **C-10 cerrado y el plan 08 borrado**. La
  corriente llega al 3D: `js/protoboard/flow3d.js` (nuevo, puro) reparte la
  corriente de cada red entre los puentes con la ley de nudos —los que no están
  en el árbol llevan 0 A, y si las corrientes no cuadran no se inventa nada—, y
  cada cable corre a la velocidad de SU corriente y en su sentido, con su propia
  textura. Botón **Corriente** en la barra y atajo **C**; la preferencia se
  guarda. Dos cosas que hubo que arreglar: el flujo sólo se veía en el cable
  elegido (`setHot` pisaba el modo), y el suelo de velocidad estaba en 1 mA, así
  que a 0,76 mA los puntos se paraban. `flow3d.test.js` 10 y `t-flow3d` 15.
  **Plan 08 cerrado entero** (diez tareas) y borrado: queda en §5.
- **2026-10-27 (noche, 18)**: **B-11, la mitad del cliente**. El panel del
  asistente ya manda `Authorization: Bearer <sesión>`: `session.token()` es API
  pública y `createProxyCall({ getToken })` pide el token **en cada llamada**
  (un token renovado se usa; si falla, se sigue sin cabecera y se cuenta por
  IP, como antes). Con eso, el servidor —que ya lo sabía hacer— cuenta la cuota
  **por usuario** y dos personas tras la misma IP dejan de comerse el límite.
  Y `api/_lib/jwt.js`, que es seguridad y **no tenía ni una prueba**, ya tiene
  las suyas: `jwt.test.js` 12 (caducado, `alg: none`, firma ajena, anónimo,
  basura, sin secreto) y `bot-auth.test.js` 8. **Sigue ◑**: falta poner
  `SUPABASE_JWT_SECRET` en Vercel (dueño); hasta entonces no se ejerce.
- **2026-10-27 (noche, 17)**: **IF-03 cerrado**. Al entrar al esquema ya no se
  abre el tutorial modal de siete pantallas: sale un **globo pequeño** con tres
  misiones —pila (B), LED (L) y unirlos (W)— que **se marcan solas por hechos del
  modelo** (hay una `battery`, hay un `led`, y sus patas comparten red según
  `analyze()`), no por clics. Al montarlo entero se va solo y queda apuntado en
  `breadwire.missions.v1`; el aspa hace lo mismo; con un circuito hecho no
  aparece. El tutorial entero sigue en la tuerca. `t-misiones` 16. Plan 09 se
  queda con **IF-02 e IF-06**, las dos caras.
- **2026-10-27 (noche, 16)**: **IF-04 cerrado**. La barra de la protoboard pasa
  de nueve controles a **seis** en el 2D y **cinco** en el 3D: un desplegable
  **«Placa»** con el tamaño, el número de placas (las nueve casillas, en línea) y
  los rieles —más los cables en el 3D—, la zona **«Montaje»** y un desplegable
  **«Editar»** con recolocar fuentes y fijar. Los nombres dejan de ser jerga:
  «Tamaño» → **Placa**, «Módulos» → **Nº de placas**, «Rieles» → **Rieles de
  alimentación**. Para meter la cuadrícula dentro del panel, `module-picker.js`
  aprende a montarse **en línea** (`{ grid, valEl }`) sin su propio desplegable.
  `t-barra` 22 en las dos páginas; `t-a11y` 14 (el panel nuevo tiene dos grupos
  de opciones y la sonda ahora los cuenta por separado).
- **2026-10-27 (noche, 15)**: **IF-05 cerrado**. La barra de la protoboard decía
  una parrafada de cuatro instrucciones en letra pequeña; ahora dice **«Clic
  aísla · H mueve · Rueda acerca»** (6 palabras) y el detalle vive en el `title`.
  Los avisos de «cable aislado» y compañía también se acortaron. Y los botones
  tienen **atajo y lo dicen**: G guía, C sólo conexiones, F recolocar fuentes, L
  fijar (en el 3D, G/F/L). El atajo **pulsa el botón** en vez de llamar a su
  función, así que la lógica sigue en un solo sitio; no cuenta escribiendo en un
  campo, ni con Ctrl, ni con un desplegable abierto. `status-text.test.js` 7 (la
  regla de las 8 palabras en los tres idiomas) y `t-atajos` 15. Trampa: el
  `title` del botón «Fijar» se reescribe desde `configuration.js`, así que
  cambiarlo en el HTML no bastaba.
- **2026-10-27 (noche, 14)**: **IF-08 cerrado**. El plan decía que el halo del
  LED era fijo y no: `glow = i / 0,02` estaba en `solver.js` desde el principio
  y lo usan las tres vistas. Lo que se ha hecho es **medirlo** (`t-brillo`: 4,7
  kΩ → 15,4 · 1 kΩ → 20,7 · 100 Ω → 32 de radio) y añadir lo que sí faltaba:
  `js/sim/limits.js` (nuevo, puro) convierte la hoja de datos en un mapa
  `id → warn|error` que las **dos** vistas pintan igual — **rojo y humo** al
  pasar el máximo absoluto, **ámbar** de trazos al pasar el recomendado. El humo
  se queda quieto con `prefers-reduced-motion`. `limits.test.js` 12 y
  `t-brillo` 12. Matiz: marca por la hoja de datos, no por el ERC del Traductor.
- **2026-10-27 (noche, 13)**: **el selector de placa, hecho (06 · N-07)**. La
  barra del IDE tiene «Placa» con Uno / ESP32 / Pico: al cambiarla, la placa se
  guarda **en la pieza** (viaja con el montaje), se recompila el mismo sketch
  con sus constantes y, si estaba corriendo, se vuelve a subir sola. La consola
  dice MCU, tensión, reloj y niveles de ADC, y **la RAM que compara es la de la
  placa** (antes decía «de 2048» compilando para un ESP32). Añadido el corte que
  hacía falta: la pieza dibujada saca **20 patas** (`MCU_IO_PINS`), así que en
  un ESP32 `GPIO 21` **no se escribe** y se avisa — sin eso iría a la pata 22,
  que es **GND**. `arduino-placa.test.js` 12 y `t-placa` 17 (montar, cablear un
  LED, elegir ESP32, subir el blink y verlo parpadear en el 2D). **N-07 sigue ◑**:
  falta **dibujar** las dos placas en el 2D y el 3D; hoy la pieza se llama «UNO»
  aunque por dentro sea un ESP32.
- **2026-10-27 (noche, 12)**: **el sitio publicado no dejaba entrar, y era
  grave**. Desde un ordenador sin caché, ni «Entrar» ni «Seguir sin cuenta»
  hacían nada. Causa: `js/versions.js` y `js/lessons.js` estaban en el disco
  pero **no en git**, así que Vercel publicó las páginas sin ellos; un `import`
  con 404 deja la página **entera** sin JavaScript. Con ellos faltaban
  `js/parts/catalog.js` + `catalog.json` (Simulador y ERC), `api/_lib/jwt.js`
  (el bot, 500) y las cinco islas sin conectar: **trece archivos confirmados**.
  Tres defensas nuevas: `tests/imports.test.js` (el grafo, y que cada archivo
  esté en git), la misma comprobación en `tools/build-deploy.js` —que ahora
  **aborta el despliegue**— y una puerta que no puede encerrar a nadie
  (`t-puerta-rota` 9: el enlace marca desde un script clásico y `gate.js` deja
  pasar a la tercera vuelta). Verificado en producción: las nueve páginas sin
  un solo 404 y el recorrido puerta → portada → Simulador, entero.
- **2026-10-27 (tarde, 11)**: **S3 cerrado**. La otra mitad era el ERC: nuevo
  código **`V_SUPPLY`** que compara la tensión de la fuente con el `vccmax` de la
  pieza (caza un 74HC alimentado con 9 V). El catálogo llega por `fetch` y
  `checkAnalog` es síncrono, así que se guarda con `setCatalog()`; el panel del
  Traductor lo pide al cargar. `catalog.test.js` sube a 17 ok. **Lo que el ERC
  sigue sin poder mirar son las corrientes**, porque no resuelve el circuito:
  eso pide llevarle los valores medidos y es otra tarea. El mapa baja a
  **30 tareas**; §2, a **nueve bases y 1 093 líneas**.
- **2026-10-27 (tarde, 10)**: **S3, la ficha de la pieza, en el panel**. Al
  seleccionar algo en el Simulador sale su hoja de datos (nombre, límites y
  nota) y, debajo, el aviso cuando lo medido se pasa: «disipa 1,1 W, más que
  los 250 mW que aguanta». `catalog.test.js` 14 ok y `t-ficha` 9 ok. **Falta la
  otra mitad de S3**: el ERC sigue sin usar `checkLimits` (trabaja sobre el
  esquema del Traductor, no sobre el del Simulador), así que el mapa sigue en
  **31 tareas**. El N-08 del plan 06 —piezas de Arduino con modelo— no se ha
  tocado.
- **2026-10-27 (tarde, 9)**: **N-13, lecciones, hecho**. Tarjeta en la portada
  con el progreso y barra «Paso 2 de 3» en los entornos. `lessons.test.js` 12 ok
  y `t-lessons` 13 ok. Dos trampas: `circuitos.html` limpia la query al consumir
  su `?ejemplo=` (ahora `js/gate.js` la guarda en `window.__bwQuery`) y la
  tarjeta enseñaba el paso siguiente en vez del actual. Se confirmó
  `ejemplos/lecciones/index.json`, que estaba sin versionar. §2 baja a **diez
  bases y 1 135 líneas**; el mapa, a **31**.
- **2026-10-27 (tarde, 8)**: **N-18 hecho en su mitad de Wokwi**. «Exportar
  esquema» ofrece **Wokwi (diagram.json)** y descarga el archivo; si quedaron
  piezas fuera, lo dice. `wokwi.test.js` 8 ok y `t-wokwi` 6 ok (menú → diálogo →
  descarga → diagrama válido). **Límite escrito**: la fuente de tensión no tiene
  equivalente en Wokwi y se queda fuera, en vez de inventar un nombre de pieza
  que no cargue. §2 baja a **once bases y 1 191 líneas**; el mapa, a **32**.
- **2026-10-27 (tarde, 7)**: **N-11, versiones, hecho** (falta sólo la vista de
  diferencias). Grupo «Versiones» en el engranaje, sólo donde hay proyecto:
  guardar una foto, listar con su fecha, volver a una y borrarla.
  `versions.test.js` 9 ok y `t-versions` 9 ok. Se cuelga desde `initTheme()` por
  la regla 10 y **antes** del acordeón (puesto después, la cabecera no
  desplegaba). §2 baja a **doce bases y 1 251 líneas**; el mapa, a **33 tareas**.
- **2026-10-27 (tarde, 6)**: **C-06, el depurador, hecho**. Pausa, paso a paso,
  puntos de ruptura (clic en la canaleta o Ctrl+B), línea actual marcada y panel
  de variables en el IDE de Arduino. `arduino-debug.test.js` 13 ok y `t-debug`
  15 ok. Dos cosas que el plan daba por hechas y no lo estaban: el compilador
  **no emitía `$globals`** (el panel no tenía de dónde leer) y el IDE compilaba
  **sin `debug`**, así que los puntos de ruptura no paraban nada. El mapa baja a
  **34 tareas**; del plan 08 queda sólo C-10. Cifras medidas hoy: 74 suites ·
  1 636 ok (519 s), 72 sondas.
- **2026-10-27 (tarde, 5)**: **el modo aula se retira y se borra**, a petición
  del dueño. Fuera `js/aula.js`, sus dos bloques de CSS, cuatro claves de idioma,
  la sonda `t-aula` y su entrada en la tabla, y la sección IF-07 del plan 09. El
  mapa baja a **35 tareas** y el plan 09 a seis. Documentado en §5 para que no se
  vuelva a proponer sin saber qué costó. `--fast` sigue en 71 suites · 1 615 ok y
  `t-a11y` en 13 ok: no se llevó nada por delante.
- **2026-10-27 (tarde, 4)**: **corregido un ✅ que no era**. IF-07 se marcó
  cerrado el mismo día, pero el plan pedía **seis** cosas y hay tres: faltan
  ocultar el inspector y el contraste con mucha luz, y la aceptación de «una pata
  legible a 3 m» nunca se midió. Vuelve a ◑ en `09-interfaces.md` §7, con la
  tabla de las seis y lo que haría falta para cerrarlas. La paleta sí se queda
  fuera a propósito.
- **2026-10-27 (tarde, 3)**: **el modo aula no existía en tres páginas**.
  `home.html`, `protoboard3d.html` y `projects.html` montan la tuerca con
  `initTheme()` directo y no pasan por `js/shell.js`, que es donde estaba el
  arranque: ni interruptor ni tecla `F`. Ahora `initAula()` se llama desde
  `initTheme()` y `js/aula.js` no importa nada. `t-aula` sube a **26** con una
  sección §E que recorre las ocho páginas — el fallo era de «una página nueva
  que se olvida», así que la prueba tenía que ser por página.
- **2026-10-27 (tarde, 2)**: **IF-07 cerrado**. El interruptor «Modo aula» vive
  al final del engranaje (la cabecera del grupo *es* el interruptor, con píldora
  «Encendido/Apagado»); la tecla `F` y el
  interruptor se avisan entre sí. `t-aula` pasa de 14 a **23**. Y un fallo de
  despliegue que valía la pena anotar: el commit anterior llevaba `js/aula.js`
  pero **no** la línea de `js/shell.js` que lo arranca, así que en Vercel el
  modo no hacía nada mientras en local sí. Regla: al conectar un módulo nuevo,
  el commit tiene que incluir **quien lo llama**, no sólo el módulo.

- **2026-10-27 (mediodía)**: **IF-07 hecho salvo el interruptor**. Tecla `F` en
  `js/aula.js`, rótulos del lienzo agrandados en `css/shell.css` (`.ref` 13→17,
  `.pinout` 10.5→15, `.lbl` 11→14, `.pin-lbl` 7→11) y `t-aula` nueva con 14
  comprobaciones. Dos desvíos del plan, razonados en `09-interfaces.md`: no se
  sale con `Esc` y no se esconde la paleta. Sondas: 72 activas.

- **2026-10-27 (mañana)**: nuevo §3.0, el mapa de los seis planes vivos con sus
  36 tareas y el estado de cada una, porque había que abrir seis ficheros para
  responder «¿cómo están los planes?».
- **2026-10-27**: reescrito entero tras contrastarlo con el código. Planes 01,
  02 y 05 eliminados y documentados en §5. Nuevo §2 (bases sin conectar,
  contadas con `grep`), nuevo §4 (errores conocidos). Cifras medidas hoy:
  73 suites · 1 622 ok, 70 sondas (69 en verde), 263 ficheros en `dist/`.
- **2026-10-27 (tarde)**: cerrado el repaso de los planes 08 y 09. Dos
  correcciones: **C-06 tiene el motor hecho** (`runtime.js` 547–572: `step`,
  `setBreakpoints`, `globals`, sin una sola llamada ni prueba) y **IF-07 tiene
  base** (`?aula=1` → `zoom: 1.12` y asistente escondido). Añadidas a §3.2 las
  filas de IF-06 e IF-07, y a `AGENTS.md` las cifras que estaban mal.
- **2026-10-26 (noche)**: versión inicial, escrita por Claude Code, con las
  bases de lo que faltaba.
