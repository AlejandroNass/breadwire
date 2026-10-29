# Arduino en breadwire: qué funciona y qué no

Plan 08 · C-07 · 26 oct 2026. El IDE de breadwire no usa `avr-gcc`: tiene un
compilador propio del C++ de un sketch (`js/digital/arduino/compiler.js`) y
un micro simulado con reloj virtual. Por eso no sirve **cualquier** sketch:
sirve el subconjunto de esta página. Lo que no está, el IDE lo dice con un
mensaje claro («la biblioteca «Servo.h» aún no está en el simulador»), no con
un error de sintaxis que despiste.

La lista de abajo sale del propio compilador (`supportedApi()`) y
`tests/arduino.test.js` comprueba que esta página la recoge entera: si el
compilador gana una función y aquí no se apunta, la prueba falla.

## Placa

- **Arduino Uno** (ATmega328P): pines D0–D13 y A0–A5, PWM en 3, 5, 6, 9, 10
  y 11, interrupciones externas en 2 y 3. Tipos con el tamaño del AVR (`int`
  de 16 bits, `long` de 32, `double` = `float`).

## Lenguaje

- Tipos `bool`/`boolean`, `char`, `byte`, `int`, `unsigned int`, `long`,
  `unsigned long`, `float`/`double`, `String`, `const char*`, `uint8_t`…
- Variables globales y locales, arrays, `const`, funciones propias con
  parámetros y valor de vuelta, `if`/`else`, `switch`, `for`, `while`,
  `do…while`, `break`/`continue`, operadores aritméticos, lógicos y de bits.
- Preprocesador: `#include` (de las bibliotecas de abajo), `#define` de
  objeto y de función, `#undef`, `#if 0/1`, `#ifdef`, `#ifndef`, `#else`,
  `#endif`, `#pragma` (se ignora).

## Funciones del núcleo

| Grupo | Funciones |
| --- | --- |
| Pines | `pinMode`, `digitalWrite`, `digitalRead`, `analogRead`, `analogWrite`, `analogReference` |
| Tiempo | `delay`, `delayMicroseconds`, `millis`, `micros` |
| Sonido | `tone`, `noTone` |
| Registros de desplazamiento | `shiftOut`, `shiftIn` |
| Pulsos | `pulseIn` |
| Interrupciones | `attachInterrupt`, `detachInterrupt`, `digitalPinToInterrupt`, `interrupts`, `noInterrupts` |
| Números | `random`, `randomSeed`, `map`, `constrain`, `min`, `max`, `abs`, `sq`, `sqrt`, `pow`, `sin`, `cos`, `tan`, `floor`, `ceil`, `round`, `fabs` |
| Bits y bytes | `bitRead`, `bitSet`, `bitClear`, `bitWrite`, `bit`, `lowByte`, `highByte` |
| Caracteres | `isDigit`, `isAlpha`, `isSpace`, `isUpperCase`, `isLowerCase`, `isAlphaNumeric` |
| Puerto serie | `Serial.begin`, `Serial.end`, `Serial.print`, `Serial.println`, `Serial.write`, `Serial.available`, `Serial.read`, `Serial.peek`, `Serial.flush`, `Serial.parseInt` |

Constantes: `HIGH`, `LOW`, `INPUT`, `OUTPUT`, `INPUT_PULLUP`, `LED_BUILTIN`,
`A0`–`A5`, `LSBFIRST`, `MSBFIRST`, `CHANGE`, `FALLING`, `RISING`, `DEC`,
`HEX`, `OCT`, `BIN`, `PI`, `HALF_PI`, `TWO_PI`, `DEG_TO_RAD`, `RAD_TO_DEG` y
las notas de `pitches.h` (`NOTE_C4`…).

El monitor serie tiene **trazador**: si cada línea son números separados por
comas o espacios, se dibujan como gráfica.

## Bibliotecas

| Biblioteca | Estado |
| --- | --- |
| `Arduino.h`, `stdint.h`, `stdlib.h`, `math.h`, `string.h`, `avr/pgmspace.h` | Se aceptan (lo que traen ya está dentro) |
| `pitches.h` | Se acepta: las notas están calculadas |
| `SPI.h` | Se acepta el `#include`; las funciones de `SPI` todavía no |
| `Servo.h` | **Sí**: `Servo brazo;` con `attach`, `write`, `writeMicroseconds`, `read` y `detach`. El pulso no se simula: se guarda el ángulo y la pieza del montaje lo obedece |
| `DHT.h` | **Sí**: `DHT dht(2, DHT11)` con `begin`, `readTemperature` y `readHumidity`. Sin el sensor cableado avisa y devuelve 0 (la librería de verdad devuelve `NaN`) |
| `LiquidCrystal_I2C.h` | **Sí**: `LiquidCrystal_I2C lcd(0x27, 16, 2)` con `init`/`begin`, `backlight`, `noBacklight`, `display`, `noDisplay`, `cursor`, `noCursor`, `blink`, `noBlink`, `clear`, `home`, `setCursor(col, fila)`, `print(v[, dec])`, `println(v[, dec])` y `write(c)`. La memoria tiene 40 caracteres por fila y se ven 16: lo que se escribe en la columna 20 no se ve, como en la placa |
| `Adafruit_NeoPixel.h` | **Sí**: `Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)` con `begin`, `show`, `setPixelColor(i, r, g, b)` / `setPixelColor(i, color)`, `Color(r, g, b)`, `fill`, `clear`, `setBrightness`, `getBrightness` y `numPixels`. Las banderas del constructor (`NEO_RGB`, `NEO_GRB`, `NEO_RGBW`, `NEO_KHZ800`, `NEO_KHZ400`) existen para que compile pero el motor **no las distingue**: el color se guarda siempre como `r, g, b`. `setPixelColor` y `fill` escriben en el búfer y **`show()` lo vuelca en la tira**: sin `show()`, nada se enciende |
| `Wire.h` (I²C), `LiquidCrystal.h`… | **Todavía no.** El IDE avisa en la línea donde se usa la primera cosa de la biblioteca |

`DHT_U.h` se acepta como cabecera (es la que trae el paquete del sensor); lo
que se compila es lo de `DHT.h`.

Las piezas con modelo propio (servo, sensor ultrasónico, potenciómetro, LDR,
DHT11, LCD por I²C, tira de LED…) están en el plan 06 · N-08. Cuando una entra,
su biblioteca pasa de la última fila a la de arriba. Ya han entrado las siete:
el servo, el DHT11, el LCD y la tira de LED.

## Cómo comprobar un sketch sin abrir la app

```bash
node tools/bw-check.cjs proyecto.breadwire.json
```

Compila cada sketch del proyecto con el mismo compilador del IDE y dice la
línea de cada error.
