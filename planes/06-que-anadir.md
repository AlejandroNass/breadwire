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
