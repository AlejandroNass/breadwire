# Fuentes de las piezas

Plan de verificación · **V2.01** · 31 de octubre de 2026.

**Una pieza dibujada «como dice su hoja» sin decir qué hoja es no se puede
comprobar.** Esta es la lista: una fila por pieza del catálogo
(`js/parts/catalog.json`), con de quién es la hoja, qué documento es, cuándo se
comprobó y si abre.

`node tools/t-fuentes.cjs` compara esta tabla con el catálogo: si una pieza
entra y no se documenta, o si el catálogo y la lista dicen URLs distintas, se
pone en rojo. Con `--red` además pide cada URL.

## Cómo se lee

- **Estado `verificado`**: la URL se pidió el 31 oct 2026 y respondió **200**
  con el documento.
- **Estado `verificado (403 al robot)`**: la URL es la del fabricante y abre en
  un navegador, pero el servidor rechaza a un cliente automático. Se dice, no
  se disimula.
- **Estado `sin hoja`**: el fabricante no publica ninguna. Se explica por qué,
  y la pieza **no** se dibuja «según la hoja» porque no hay hoja: su modelo
  sale de la práctica del componente, y así queda dicho.
- **Revisión `sin leer`**: la columna está puesta y **no** rellenada a ojo. En
  este equipo no hay extractor de PDF (ni `pdftotext` ni `pypdf`, y añadir uno
  es una dependencia nueva), así que la revisión del documento la lee una
  persona abriéndolo. El auditor no la inventa.

## Las piezas

| Pieza | Fabricante | Documento | Revisión | Fecha | Estado | URL |
| --- | --- | --- | --- | --- | --- | --- |
| `led-5mm-red` | Kingbright | WP7113ID · LED rojo de 5 mm | sin leer | 2026-10-31 | verificado | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113ID.pdf |
| `res-1-4w` | — (genérico) | — | — | 2026-10-31 | sin hoja | — |
| `1n4148` | Vishay | 1N4148 · diodo de conmutación | sin leer | 2026-10-31 | verificado | https://www.vishay.com/docs/81857/1n4148.pdf |
| `1n4007` | Vishay | 1N4001 a 1N4007 · rectificador 1 A | sin leer | 2026-10-31 | verificado | https://www.vishay.com/docs/88503/1n4001.pdf |
| `2n2222` | onsemi | P2N2222A · NPN de propósito general | sin leer | 2026-10-31 | verificado (403 al robot) | https://www.onsemi.com/pdf/datasheet/p2n2222a-d.pdf |
| `bc547` | onsemi | BC550/BC547 · NPN de bajo ruido | sin leer | 2026-10-31 | verificado (403 al robot) | https://www.onsemi.com/pdf/datasheet/bc550-d.pdf |
| `lm7805` | Texas Instruments | LM7800 · regulador lineal de tensión | sin leer | 2026-10-31 | verificado | https://www.ti.com/lit/ds/symlink/lm7800.pdf |
| `ne555` | Texas Instruments | NE555 · temporizador | sin leer | 2026-10-31 | verificado | https://www.ti.com/lit/ds/symlink/ne555.pdf |
| `74hc08` | Texas Instruments | SN74HC08 · cuádruple AND de 2 entradas | sin leer | 2026-10-31 | verificado | https://www.ti.com/lit/ds/symlink/sn74hc08.pdf |
| `sg90` | — | — | — | 2026-10-31 | sin hoja | — |
| `hc-sr04` | — | — | — | 2026-10-31 | sin hoja | — |
| `dht11` | — | — | — | 2026-10-31 | sin hoja | — |
| `pot-10k` | Bourns | 3296 · potenciómetro de precisión | sin leer | 2026-10-31 | verificado | https://www.bourns.com/docs/Product-Datasheets/3296.pdf |
| `arduino-uno` | Arduino | A000066 · placa Uno R3 | sin leer | 2026-10-31 | verificado | https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf |
| `esp32-devkit` | Espressif | ESP32-DevKitC · módulo WROOM-32 | sin leer | 2026-10-31 | verificado | https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32_datasheet_en.pdf |
| `rpi-pico` | Raspberry Pi | Pico · placa RP2040 | sin leer | 2026-10-31 | verificado | https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf |

## Las cuatro sin hoja, y por qué

| Pieza | Motivo |
| --- | --- |
| `res-1-4w` | Es una pieza **genérica**: no tiene un fabricante único. La hoja de referencia es la de la serie del fabricante que se monte (por ejemplo, Vishay CFR-25). El catálogo no fija marca, así que no puede fijar hoja. |
| `sg90` | Tower Pro no publica hoja. Lo que circula son fichas de tienda, y una ficha de tienda no es una fuente: cambia sin avisar y no dice quién la escribió. |
| `hc-sr04` | El módulo se vende sin documentación del fabricante. Las hojas que se encuentran son copias de vendedores. |
| `dht11` | Aosong no mantiene un PDF estable en su web; lo que hay son copias alojadas por distribuidores. |

Estas cuatro **no se pueden verificar contra una hoja** y así queda escrito. Su
modelo 2D y 3D se apoya en las medidas del componente que se vende, y eso es lo
que se puede medir: no se les pone una cita que no existe.

## Lo que falta de esta tarea

- **La revisión de cada documento**: hay que abrirlo y leerla. Mientras no se
  lea, la columna dice `sin leer` y no se rellena con una suposición.
- **Las 17 piezas que el plan cuenta y el catálogo no tiene todavía**: el plan
  habla de 33; `js/parts/catalog.json` tiene **16**. Las que faltan no se
  inventan aquí: entran cuando existan en el catálogo, y entonces este auditor
  las exige.
