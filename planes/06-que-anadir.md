# Plan 06 · Qué añadir — lo que queda

Fecha: **27 de octubre de 2026**, al día el 28. Estas funciones se hicieron y se
**quitaron de aquí** (su prueba y su historia están en `ESTADO.md` §1 y §7):
**N-01** (retos con corrección), **N-04** (diagnóstico guiado), **N-05** (lista
de la compra), **N-06** (guía en PDF), **N-09** (el `.ino` que se lleva),
**N-10** (compartir por enlace), **N-11** (versiones), **N-13** (lecciones),
**N-15** (PWA), **N-17** (el 555, con su cableado en N-19), **N-18** (Wokwi) y
**N-19** (el 555 cableado).

Quedan **siete tareas**, por orden de esfuerzo. **Ojo con una cosa**: tres ya
tienen el módulo escrito pero **ninguna página lo carga** (`ESTADO.md` §2). Ahí
el trabajo no es escribir, es conectar y probar.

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

**Hecho el 29 oct: las placas se dibujan, y las interrupciones.**

1. **Dibujar las placas en el 2D y en el 3D.** ✅ La pieza ya no se llama «UNO»
   pase lo que pase. `board.js` tiene una **pieza por placa** (`MCU_PIECES`:
   `uno`, `esp32`, `pico`) con sus cotas, sus patas, sus piezas y su
   serigrafía; el 2D (`drawTall`) y el 3D (`buildModule`) las leen de ahí, así
   que añadir una placa es añadir una entrada y nada más.
   - **La pieza eléctrica es la misma**: 26 patas, las 20 primeras de propósito
     general (los pines 0–19 del núcleo, el corte de `MCU_IO_PINS`) y seis de
     alimentación. Lo que cambia es dónde caen y qué pone la serigrafía.
   - **El Uno va tumbado y ancho** (2700×2100 mil), con las cabeceras arriba y
     abajo, **exactamente como estaba**: su dibujo no se ha tocado ni un píxel.
     El **ESP32** (1000×1950) y la **Pico** (850×2000) van **de pie**, con una
     columna de 13 patas a cada lado, como en la placa de verdad.
   - Cada una con lo suyo: el ESP32 negro con el módulo `ESP-WROOM-32`, su
     antena, USB abajo y los botones EN y BOOT; la Pico verde con el RP2040,
     la flash, USB arriba y BOOTSEL. Y sus patas rotuladas **como en su placa**:
     el Uno `D0…A5`, las otras dos por GPIO (`0…19`).
   - **El LED de la placa ahora es el suyo**: se enciende el que dice
     `LED_BUILTIN` en su núcleo (D13, GPIO 2), no siempre la pata 14. La Pico
     saca su LED por GPIO 25, que la pieza no dibuja: no se enciende ninguno, y
     no se inventa.
   - **Un fallo de verdad que salió al hacerlo**: al cambiar de placa, el 2D
     seguía enseñando el Uno. El IDE guardaba la placa en la pieza pero nadie
     rehacía el modelo de la vista; ahora llama a `env.refresh()`.
2. **Interrupciones en cualquier pata.** ✅ El motor tenía dos ranuras clavadas
   (`irq[0]` → D2, `irq[1]` → D3, lo del ATmega328P). Ahora la tabla va por
   número de interrupción y **cada placa dice a qué pata mira**: en el Uno
   siguen siendo 0 y 1, y en el ESP32 y la Pico cualquier GPIO interrumpe, con
   `digitalPinToInterrupt(p)` devolviendo la pata. El Uno avisa si se le pide
   otra, como antes.
   - **Pruebas**: `arduino-placa.test.js` **18** (las 12 de antes más seis de
     interrupciones: la 5 del ESP32, la 15 de la Pico, las dos del Uno, el
     aviso del Uno y que un nivel quieto no repite la ISR) y `mcu-placas.test.js`
     **12** (las piezas: 26 patas, todas dentro del contorno, los rótulos, el
     Uno sin mover y **cada placa de `boards.js` con pieza dibujada**).
     Sonda nueva `t-placa-dibujo.cjs` **19 ok**, en Chrome: el 2D cambia de
     placa al elegirla, las patas se rotulan por GPIO, la placa es más estrecha
     que el Uno, el 3D la monta y volver al Uno devuelve el dibujo del Uno.

**Lo que queda de N-07, y por qué**:

3. **Los 3,3 V en el motor**: avisar si una pata recibe 5 V. **No se puede
   hacer hoy**: el motor es de 1 y 0, no modela tensión por red (decisión del
   dueño, el MNA queda fuera). Para avisar de un 5 V en una pata de 3,3 V hay
   que saber qué tensión lleva cada red, y eso es un modelo nuevo, no un aviso.
4. **Comprobar cada pata contra la hoja de datos** de la DevKit v1 y de la Pico.
   Las listas de `boards.js` están escritas de las hojas de datos, pero
   **verificarlas pata por pata pide la hoja de datos delante** o una placa y un
   polímetro. Es el mismo bloqueo que el 7477 (P1-01): inventarlo sería peor que
   dejarlo.

**Aceptación**: **cumplida**. Se elige ESP32 en el IDE, se compila un blink, se
monta, el LED del pin 2 parpadea **y la placa que se ve es la del ESP32**, en el
2D y en el 3D.

### N-08 · Piezas de Arduino con modelo

- **Lo que hay**: 16 piezas con ficha en `js/parts/catalog.json` (límites de su
  hoja de datos) y su cargador.
- **Falta**: el modelo de **una**. De las siete que cubren casi todo, **seis ya
  están** (servo SG90, HC-SR04, potenciómetro, LDR, DHT11 y LCD 16×2 I²C);
  queda la **WS2812** (colores en 3D).

**Hecho el 29 oct: el servo SG90, de punta a punta.** ✅ La aceptación está
cumplida: **un sketch con `Servo.write(90)` mueve el servo en la vista 3D** (y
en la 2D).

- **La librería `Servo`, en el compilador**: `#include <Servo.h>` deja de ser
  «la biblioteca aún no está». `Servo brazo;` no declara una variable: pide un
  **mando** al motor (`rt.servoNew()`), y `attach(p)`, `write(g)`,
  `writeMicroseconds(µs)`, `read()` y `detach()` se compilan contra él. Un
  método que no existe se dice con su nombre, y un `Servo` no puede ser array
  ni llevar valor.
  - **La trampa**: el cuerpo de una función se genera antes que las
    declaraciones de arriba, así que `setup()` con `brazo.attach(9)` caía en
    «undefined no tiene el método attach». Los servos se apuntan en un repaso
    previo del programa.
  - **Y el nombre**: en el sketch es `brazo`, en el JavaScript generado
    `sv_brazo`; hay que resolver el símbolo o el método se compila contra un
    nombre que no existe.
- **El modelo**: cada mando guarda en qué pata está y cuánto gira, con el
  margen del SG90 —544 µs son 0° y 2400 µs son 180°—, y los topes recortan
  (`write(999)` es 180°). El pulso no se simula: el motor es de 1 y 0.
- **La pieza** (`addServo`, `kind: 'servo'`): tres patas —1 GND, 2 V+, 3
  señal—, en su columna a la derecha de los LED. En el 2D es un cuerpo azul con
  su cuerno, que apunta a la izquierda en 0°, arriba en 90° y a la derecha en
  180°; en el 3D, el cuerpo con sus pestañas, el eje y el cuerno.
- **De dónde sale el ángulo**: del `Servo` del sketch que esté atado a una pata
  cuya red sea la de la señal del servo. Sin `attach()` o sin cablear, se queda
  en los 90° de fábrica.
- **Dos cosas que costaron**: el rótulo de las patas iba encima del círculo y
  **se comía el clic** (no se podía cablear; se arregla con
  `pointer-events:none`), y el servo no escribe patas, así que **nadie pedía el
  repintado** y el cuerno se quedaba clavado: ahora el motor tiene un aviso
  `io.touch()` para eso.
- **Pruebas**: `servo.test.js` **11** (compilador y motor) · `t-servo.cjs` **10**
  (en Chrome: la pieza se añade, se cablea, el sketch compila, el ángulo recorre
  0° y 180° y el 3D la monta).

**Hecho el 29 oct (2): el HC-SR04, con su deslizador.** ✅ `pulseIn()` devuelve
`distancia · 58` µs, que es lo que mide un HC-SR04 de verdad.

- **El pulso no se simula**: el motor es de 1 y 0 y no tiene una línea de
  tiempo por red. El sensor **contesta**: `pulseIn()` pregunta primero
  `io.pulse(pata)` y, si hay un sensor cableado a esa pata, duerme lo que dura
  el eco y devuelve ese número. Sin sensor, sigue midiendo de verdad, esperando
  el flanco, y se queda en 0.
- **La pieza** (`kind: 'sonar'`): cuatro patas —1 VCC, 2 TRIG, 3 ECHO, 4 GND—,
  cuerpo azul con sus dos transductores, debajo de los servos en la misma
  columna. En el 3D, la placa con los dos cilindros mirando adelante.
- **El deslizador**: al pulsar el sensor sale en la barra (2–400 cm, de fábrica
  30) y escribe en la pieza. No cuesta un grupo en la tuerca: aparece y se va
  con la pieza.
- **Tres trampas, todas del mismo tipo —una pata que se pierde en silencio—**:
  `netOf()` quiere el **id** de la pieza, no el objeto (con el objeto concatena
  `[object Object]:11` y devuelve una red nueva); la pata del sketch es el pin
  del núcleo y hay que pasarla por `mcuLabPin`; y el cuerpo del sensor no
  estaba en el camino de `onPart`, así que pulsarlo no hacía nada.
- **Pruebas**: `sonar.test.js` **6** · `t-sonar.cjs` **13** (en Chrome: se
  cablea, el sketch mide, a 30 cm enciende el LED y al mover el deslizador a
  100 cm lo apaga).

**Hecho el 29 oct (3): el potenciómetro y la LDR, y `analogRead` con valor de
verdad.** ✅ Antes `analogRead()` sólo sabía decir 0 o 1023: cualquier sketch
con un sensor analógico leía blanco o negro.

- **La pieza contesta, no se resuelve el divisor**: el motor es de 1 y 0 y no
  modela tensiones, así que el módulo dice **lo que leería el ADC**, de 0 a 1
  (`analogValue()`), y `analogRead()` lo escala a la resolución de su placa
  —1023 en el Uno, **4095 en el ESP32**—. Es el mismo trato que el HC-SR04 con
  `pulseIn()`.
- **Las piezas** (`kind: 'pot'` y `'ldr'`, tres patas: VCC, AO, GND): el
  potenciómetro con su cursor sobre una ranura, la LDR con su cara, más clara
  cuanto más luz. Las dos comparten el deslizador de la barra y sólo cambia el
  rótulo («Posición» / «Luz»), así que no cuesta un grupo en la tuerca.
- **El valor viaja con el montaje**: `pos` y `lux` son campos de la pieza y el
  guardado los conserva sin lista blanca que tocar.
- **Dos trampas, las mismas del HC-SR04**: `netOf()` quiere el **id** de la
  pieza y la pata del sketch hay que pasarla por `mcuLabPin`. Y una de
  limpieza: `servoBottom()` se quedó sin llamantes al crecer la columna de
  piezas, y ahora es `colBottom`, que cuenta servos, sensores y módulos.
- **Pruebas**: `analog-parts.test.js` **13** (el motor, el montaje y de punta a
  punta: cablear el AO a A0 y mover el cursor cambia lo que lee el sketch) ·
  `t-analog.cjs` **17** (en Chrome: las dos piezas se añaden, el deslizador
  sale con su rótulo, al 50 % enciende el LED y al 10 % lo apaga).
  - **Lo que costó la sonda, y no era del producto**: el deslizador escribe en
    la pieza **que se está mirando**; la primera versión movía el cursor con la
    LDR seleccionada y el potenciómetro no se enteraba. La app hacía lo
    correcto.

**Hecho el 29 oct (4): el DHT11, con su librería y sus dos deslizadores.** ✅

- **La librería `DHT`**: `#include <DHT.h>` deja de ser «aún no está».
  `DHT dht(2, DHT11)` guarda su pata de datos y `begin()`,
  `readTemperature()` y `readHumidity()` se compilan contra el motor, que
  pregunta a la pieza qué está midiendo. Sin sensor cableado **avisa y devuelve
  0**; la librería de verdad devuelve `NaN`, que aquí se propagaría por toda la
  cuenta sin decir de dónde salió.
- **La pieza** (`kind: 'dht'`, tres patas: VCC, datos, GND) con su rejilla, en
  el 2D y en el 3D, y **dos deslizadores** (0–50 °C y 20–90 %) que aparecen al
  pulsarla.
- **Tres trampas de verdad**:
  1. `DHT dht(2, DHT11);` **parece una función** —tipo, nombre y paréntesis— y
     el analizador la trataba como tal: «se esperaba «)» al cerrar los
     parámetros». El tipo `dht` se aparta antes de decidir.
  2. El mando **no se puede crear con las demás globales**: si la pata es una
     constante (`const int PIN = 7; DHT dht(PIN, DHT11)`), `rt.dhtNew(v_PIN)`
     salía antes de `v_PIN = 7` y el sensor quedaba en la pata 0. Se crea en
     `$init()`, cuando las constantes ya tienen valor.
  3. Un mensaje nuevo del compilador **también es texto visible**: hay que
     ponerlo en `DICT.en` y en `js/i18n-ja.js` (lo vigila `arduino.test.js`) y
     nombrar la biblioteca en `docs/ARDUINO-COMPAT.md` (lo vigila el mismo
     fichero de pruebas). Sin eso, dos suites en rojo por la espalda.
- **Pruebas**: `dht.test.js` **11** · `t-dht.cjs` **15** (en Chrome: la pieza,
  los dos deslizadores, `dht.readTemperature()` y el LED que se enciende al
  pasar de 25 °C).

**Y la barra, de paso: un desplegable de sensores.** Con cinco piezas de fuera
de la placa la barra del 2D se partía en dos filas. Ahora hay un desplegable
**«Sensor»** y un «Añadir», como el de los integrados, y añadir la sexta —el
LCD— o la séptima —la tira— no cuesta un control más.
- **El hallazgo, y es de los que valen**: `.sim-pick` trae
  `display:inline-flex`, que **gana al atributo `hidden`**, así que los
  deslizadores de las piezas se veían siempre. Lo cazó `t-visual` al cambiar la
  referencia, no las sondas: comprobaban el atributo, no lo que se ve. Ahora las
  tres miran `offsetWidth`, y el CSS tiene
  `.dig-ctx .sim-pick[hidden]{display:none}`.

**Hecho el 29 oct (5): el LCD 16×2 por I²C, con su memoria de 40 columnas.** ✅

- **La librería `LiquidCrystal_I2C`**: `#include <LiquidCrystal_I2C.h>` deja de
  faltar. `LiquidCrystal_I2C lcd(0x27, 16, 2)` guarda su dirección y su tamaño,
  y `init`, `backlight`, `display`, `cursor`, `blink`, `clear`, `home`,
  `setCursor(col, fila)`, `print(v[, dec])`, `println(v[, dec])` y `write(c)`
  se compilan contra el motor. `print` formatea **igual que `Serial.print`**,
  con el mismo ayudante (`printText`), para que no haya dos maneras de escribir
  un número.
- **La memoria vive en la pieza**, que es lo que la vista dibuja y lo que se
  guarda con el montaje. Y es la del HD44780: **40 caracteres por fila aunque
  la ventana enseñe 16**, así que `setCursor(20, 0)` escribe donde no se ve —
  que es exactamente lo que pasa en la placa y lo que nadie entiende la primera
  vez.
- **El I²C no se simula**: lo que se comprueba es que la línea de datos del
  módulo (SDA, pata 3) llegue al micro. Sin cable, el motor avisa una vez
  («`print()`: no hay ningún LCD en la dirección 0x27») y no inventa.
- **La pieza**: placa azul con pantalla verde, dos filas de texto monoespaciado
  y el cursor si el sketch lo enciende, en el 2D; en el 3D, el cuerpo con su
  pantalla emisiva y las dos líneas encima. Con la luz de fondo apagada el
  texto se apaga.
- **Trampa de la sonda, y es del producto**: la primera captura del 3D salió
  **en negro** porque se tomaba antes del primer fotograma. La sonda ahora pide
  `stats()` y comprueba que la escena **tiene** el LCD (`lcds: 1`), que es lo
  que se quería decir con «montado». Añadidos `analogs` y `lcds` a `stats()`.
- **Pruebas**: `lcd.test.js` **15** · `t-lcd.cjs` **13**.

**Lo que queda de N-08**, y por qué no está: **la tira WS2812**. No es «la
misma tarea otra vez»: pide un modelo de **color** (tres números por píxel) que
hoy no existe en ninguna parte del motor, que es de 1 y 0, y una cadena de N
píxeles que se encienden a la vez con `show()`.

**Cómo se haría** (para que la próxima vez sea media hora y no una tarde):

1. **El mando**: `Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)` con tres
   argumentos. El tercero son **banderas opacas** (orden de bytes y velocidad):
   el motor no las distingue y el color se guarda siempre como `r, g, b`; hay
   que definir `NEO_RGB`, `NEO_GRB`, `NEO_RGBW`, `NEO_KHZ800` y `NEO_KHZ400`
   para que la expresión compile, y decirlo así en la ayuda.
2. **El búfer y el pestillo**: `setPixelColor` y `fill` escriben en el búfer del
   mando; **`show()` lo copia a la pieza** y pide repintado (`touch()`). Es lo
   que hace la tira de verdad: hasta que no hay `show()`, no se enciende nada, y
   ése es el error que más se comete.
3. **La pieza** (`kind: 'strip'`, tres patas: VCC, DIN, GND) con `pixels` —un
   `[r,g,b]` por píxel— y `brightness`. En el 2D, N cuadrados de su color; en el
   3D, una regleta con N cubos emisivos. `setBrightness` se aplica **al enseñar**
   (como en la librería), no al guardar.
4. **La sonda**: montar, cablear DIN, un sketch que encienda el píxel 3 en rojo,
   comprobar que **antes de `show()` no hay color** y después sí. Esa es la
   prueba que vale.

### N-12 · Aula sin servidor

- **Lo que hay**: `js/classpack.js` (63 líneas): paquete de clase (retos +
  instrucciones), resultado del alumno y hoja del profesor. **Sin conectar, pero
  ya con prueba** desde el 28 oct: `classpack.test.js` 11.
- **Dos cosas que salieron al probarlo**:
  - **Un fallo, arreglado**: `buildClassPack` hacía `String(id)` **antes** de
    filtrar, así que un `null` se convertía en la cadena `"null"` y entraba como
    si fuera un reto. Ahora se limpia antes y se recorta.
  - **Una limitación, sin arreglar a propósito**: los resultados se emparejan
    con la clase **por el título**, no por un id. Dos clases con el mismo título
    se mezclan (la prueba lo fija para que no sea una sorpresa). **Al hacer las
    pantallas hay que añadir un id al paquete** y emparejar por él.
- **Falta**: las tres pantallas (crear el paquete, abrir uno, ver resultados).
- **Por qué importa**: es T4 (clases) **sin** depender de aplicar el SQL de
  `0002`. Si el dueño no quiere tocar Supabase todavía, éste es el camino: el
  profesor reparte un enlace, los alumnos le devuelven 30 archivos y una página
  los corrige todos y saca un CSV.
- **Aceptación**: 30 `.breadwire.json` arrastrados a una página dan una tabla
  con la nota de cada uno.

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

- **2026-10-29 (tarde, 3)**: **N-08 avanza una más: el LCD 16×2 por I²C.** La
  librería `LiquidCrystal_I2C` en el compilador, la memoria del HD44780 (40
  columnas por fila, 16 a la vista) en la pieza, y la pieza en el 2D y en el 3D.
  Queda **una**: la tira WS2812, que pide un modelo de color. Pruebas nuevas:
  `lcd.test.js` 15 · `t-lcd.cjs` 13.
- **2026-10-29 (tarde)**: **N-08 avanza dos piezas: potenciómetro y LDR, y
  DHT11.** Las dos primeras estrenan `analogRead()` con valor de verdad (0–1
  del sensor escalado a 1023 o 4095 según la placa); el DHT11 estrena la
  librería `DHT` en el compilador. Quedan **LCD 16×2 y WS2812**, y no por
  repetir el mismo trabajo: piden pintar texto y un modelo de color.
  Pruebas nuevas: `analog-parts.test.js` 13 · `dht.test.js` 11 ·
  `t-analog.cjs` 17 · `t-dht.cjs` 15.
- 2026-10-25: versión inicial.
- 2026-10-26 (tarde): N-01, N-04, N-05, N-10 y N-15 cerrados; N-03 y N-06 a
  medias.
- **2026-10-28 (noche)**: **N-12 con prueba.** `classpack.test.js` 11 ejecuta la
  base por primera vez. Encontró un fallo real —`String(null)` metía la cadena
  `"null"` como id de reto— y dejó fijada la limitación de emparejar los
  resultados por título.
- **2026-10-27**: recortado a lo pendiente. Cada tarea que tiene módulo escrito
  lo dice ahora, con sus líneas y con la advertencia de que **no está conectado
  ni probado** (`ESTADO.md` §2). N-07 corregido: `boards.js` sí está conectado y
  probado; lo que falta es el selector y el dibujo de las placas.
