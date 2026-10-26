# Lo que se ha traído de Logisim Evolution

Este documento dice, pieza por pieza, qué lógica de **Logisim Evolution 5.0.0**
está implementada en el entorno digital de breadwire, dónde vive y qué queda
fuera. No es una lista de deseos: cada «sí» tiene su prueba en
`tests/lib.test.js` y se puede dibujar desde la paleta del esquemático.

El material de `logimsim evolution/` ya está en claro: el JAR oficial, el árbol
de fuentes `repo/src/`, el bytecode descompilado por clase y función
(`docs/descompilado/`) y los índices `INDEX.md` / `FUNCIONES.md`. No hay nada
cifrado que desbloquear para leerlo.

---

## 1. Dónde está implementado

| Pieza | Fichero | Qué hace |
| --- | --- | --- |
| Catálogo y semántica | `js/digital/lib.js` | Definición de cada componente, patas, anchos, evaluación combinacional y estado siguiente. |
| Motor | `js/digital/circuit.js` | Redes por union-find, valores **enteros** por red (buses), punto fijo, flanco de reloj, túneles, netlist. |
| Dibujo y cableado | `js/digital/schematic-editor.js` | Cajas con cabecera, una fila por pata, valores en hexadecimal, LEDs, barras y displays. |
| Interfaz | `js/digital/app.js` | Paleta por familias, panel de parámetros, paso de reloj, reinicio, persistencia, tabla ⇄ circuito. |
| Placa y módulos | `js/digital/lab/engine.js` | `syncModules()` baja cada pieza del plano a la placa como módulo (`kind:'module'`), con sus patas y su estado; `settle()` la resuelve con el mismo `evalLib`. |
| Estilos | `css/digital.css` | `.pal-tag`, `.dg-lib*`, `.sd-field`, `.sd-tt` (tabla del panel). |
| Pruebas | `tests/lib.test.js`, `tests/bridge.test.js` | 25 pruebas de biblioteca y 8 del puente plano ⇄ placa, con el mismo motor que usa la interfaz. |

El esquemático y la tabla comparten un único objeto de circuito. La tabla se
genera con Quine-McCluskey (`table.js` + `qm.js`) y el circuito se genera con
`fromTable()`; el camino inverso es **«Tabla desde el circuito»**, que evalúa el
dibujo fila por fila y vuelve a llenar la tabla.

---

## 2. Cobertura de la biblioteca «Builtin»

### Cableado (`std/wiring`)

| Logisim | breadwire | Notas |
| --- | --- | --- |
| Pin | **sí** | Entradas A…F y salidas Y0…Y3 del editor; admiten 1–32 bits. |
| Probe | **sí** | Sonda con el valor en hexadecimal. |
| Tunnel | **sí** | Une por etiqueta, sin cable; tiene sentido entrada/salida. |
| Pull Resistor | **sí** | Tirar a 1 o a 0 cuando la entrada está al aire. |
| Clock | **sí** | Reloj de la biblioteca; el botón **Paso** lo conmuta. |
| Constant | **sí** | Valor y ancho configurables. |
| Power / Ground | **sí** | VCC y GND del ancho que se pida. |
| Transistor | **sí** | Pasa el dato cuando la puerta está a 1. |
| Transmission Gate | **sí** | Misma semántica direccional que el transistor. |
| Bit Extender | **sí** | Extensión con ceros o con signo. |
| Do Not Connect | **sí** | Marca de «no conectar», sin salida. |

### Compuertas (`std/gates`)

| Logisim | breadwire | Notas |
| --- | --- | --- |
| AND, OR, NOT, NAND, NOR, XOR, XNOR | **sí** | De 1 a 64 entradas; se dibujan con el símbolo IEEE. |
| Buffer | **sí** | Bit a bit, con ancho configurable. |
| Controlled Buffer | **sí** | Tercer estado simplificado: sale 0 cuando está deshabilitado. |
| Even / Odd Parity | **sí** | XOR de N entradas, negado o no. |
| PLA | **sí** | Dos caras de la misma pieza: caja programable en el esquemático (`pla`) e integrado programable en la placa. Los términos se editan con botones, sin escribir una tabla. |

### Plexores (`std/plexers`)

| Logisim | breadwire |
| --- | --- |
| Multiplexer | **sí** (2, 4, 8 o 16 datos; 1–4 bits de selección) |
| Demultiplexer | **sí** |
| Decoder | **sí** (con enable opcional) |
| Priority Encoder | **sí** (prioridad al bit más alto, con enable y GS) |
| Bit Selector | **sí** |
| Bit Adder | **sí** (cuenta unos) |

### Aritmética (`std/arith`)

| Logisim | breadwire | Notas |
| --- | --- | --- |
| Adder | **sí** | Acarreo de entrada y de salida. |
| Subtractor | **sí** | Préstamo de entrada y de salida. |
| Multiplier | **sí** | Resultado del doble de ancho. |
| Divider | **sí** | Cociente y resto; dividir por 0 da 0 sin romper. |
| Comparator | **sí** | `>`, `=`, `<`; con signo opcional. |
| Negator | **sí** | Complemento a dos. |
| Shifter | **sí** | Izquierda, derecha y aritmética. |
| Min / Max | **sí** | Con signo opcional. |
| Absolute | **sí** | |
| Exponentiator | **sí** | Resultado truncado al ancho. |
| Square Root | **sí** | Parte entera. |
| Bit Finder | **sí** | Bit más bajo o más alto, con señal de encontrado. |
| Coma flotante | **sí** | La familia `arith/floating` completa: constante, suma, resta, multiplicación, división, comparador, valor absoluto, negación, mín/máx, raíz, exponencial, logaritmo (natural, base 2 y base 10), trigonometría, redondeo, entero→flotante, flotante→entero y clasificador (NaN, ∞, 0, subnormal, normal). IEEE-754 de 32 bits; el cálculo se hace en doble y se vuelve a empaquetar. |

### Memoria (`std/memory`)

| Logisim | breadwire | Notas |
| --- | --- | --- |
| D Flip-Flop | **sí** | Q y Q̄, reset, ancho 1–32. |
| JK Flip-Flop | **sí** | J = K = 1 conmuta. |
| T Flip-Flop | **sí** | |
| SR Flip-Flop | **sí** | |
| Register | **sí** | Enable y reset. |
| Counter | **sí** | Arriba/abajo, enable, carga y acarreo. |
| Shift Register | **sí** | Serie → paralelo, izquierda/derecha. |
| RAM | **sí** | Dirección 1–10 bits, datos 1–31 bits, escritura por flanco. |
| ROM | **sí** | Contenido hexadecimal editable en el panel. |
| Random | **sí** | Xorshift con semilla y reset. |
| Dual RAM | **sí** | Dos puertos con dirección, dato y escritura propios sobre la misma memoria; cada uno escribe en su flanco. |

### Entrada / Salida (`std/io`)

| Logisim | breadwire | Notas |
| --- | --- | --- |
| Button | **sí** | Doble clic en el esquemático lo acciona. |
| DIP Switch | **sí** | Valor editable en el panel; doble clic lo incrementa. |
| LED | **sí** | Se enciende con el valor de la red. |
| LED Bar | **sí** | Hasta 16 bits. |
| RGB LED | **sí** | Tres entradas de color. |
| Seven Segment | **sí** | Muestra el valor; el integrado 74LS47 de la placa lo decodifica. |
| Hex Digit | **sí** | |
| Dot Matrix / LED array | **modelo, sin dibujo** | Filas y columnas configurables. Se refresca por flanco con la fila y el dato que le llegan; no reproduce el barrido en tiempo real de la ventana de Logisim. Y no se pinta: `libMarkup` sólo dibuja led, ledbar, sevenseg, hexdigit, probe y rgbled, así que la matriz se ve como una caja. |
| Joystick | **sí, modelo** | Dos ejes y botón con su valor en el panel. |
| Keyboard / Keypad | **sí, modelo** | Entregam los caracteres del texto configurado, uno por flanco, con señal de disponible. No leen el teclado del sistema. |
| TTY / Terminal | **sí, modelo** | Acumulan los caracteres que reciben y los devuelven por su pata de salida. |
| Slider y Switch | **sí** | Valor analógico convertido y conmutador de dos posiciones. |
| Buzzer, Oscilloscope | **sí, el osciloscopio; el zumbador no** | El osciloscopio guarda una muestra por canal en cada Paso y la dibuja como onda en el símbolo y en el panel, con un botón para vaciarla. El zumbador sigue sin sonar: no hay `AudioContext` en el proyecto. |
| Port I/O, RTC, Reptar Local Bus | **sí, modelo** | Puerto de E/S, reloj de tiempo real (segundos/minutos/horas con reset) y bus local; sin acceso al hardware del equipo. |
| 555 y Generador programable | **sí** | Temporizador 555 astable/monoestable y generador que recorre una tabla de datos escrita en el panel. |

### TTL (`std/ttl`)

Los 74LS tienen **las dos caras**. En la placa 2D/3D se montan como DIP con su
pinout; en el esquemático hay una caja `ttl` que pide el tipo en el panel y
dibuja esa misma pieza con sus patas y sus nombres. La caja no tiene una
segunda definición: lee el catálogo de la placa (`lab/catalog.js`), así que un
74LS138 dibujado arriba y el que se monta abajo son el mismo integrado.

El catálogo cubre **88 integrados de la serie 74LS** (puertas, decodificadores,
multiplexores, comparadores, sumadores, flip-flops, registros, contadores y
decodificadores BCD→7 segmentos), más **16 que sólo tiene Logisim**
(`lab/catalog-logisim.js`: 7413, 7414, 7418, 7419, 7424, 7434, 7436, 7438,
74266, 747266, 74240, 74241, 74244, 74245, 74541 y 74125), con simulación real
en `lab/engine.js`. Los búferes de tres estados no devuelven sus patas cuando
están deshabilitados, así que dos salidas pueden compartir un cable.

`tests/parity.test.js` compara ese catálogo **dato a dato** con la biblioteca
TTL de Logisim (`std/ttl/*.java`), y `tests/catalog-chips.test.js` con la hoja
de datos de cada integrado.
Los integrados de Logisim que aún no están aparecen en la lista `PENDIENTES` de
esa prueba, con el motivo: los monoestables necesitan RC y el motor no modela
tiempos, y el resto espera validación contra el datasheet porque el
descompilado se contradice en el pinout.

La traducción automática de la tabla a integrados usa sólo los chips de
compuerta necesarios (`js/digital/board.js`), y las compuertas anchas se parten
en árboles de dos entradas.

---

## 3. Semántica que se ha copiado de Logisim

1. **Buses de varios bits.** Cada pata tiene un ancho; cada red transporta un
   entero sin signo. Un cable de bus se dibuja más grueso y lleva su valor en
   hexadecimal. Los anchos se cambian en el panel y las patas que sobran se
   podan junto con sus cables.
2. **Reloj y flanco.** El botón **Paso** sube el reloj, asienta la lógica,
   captura **todos** los biestables con los valores ya asentados y baja el
   reloj. No hay carreras entre un registro y el contador que lo alimenta.
3. **Entrada → salida sin cable.** Los túneles unen por etiqueta; el diagnóstico
   no los cuenta como generadores, así que no producen falsos cortocircuitos.
4. **Valores a la vista.** Cada salida de una caja muestra su valor; los cables
   con 1 se encienden; los LEDs, barras y displays se pintan con el valor real.
5. **Doble clic acciona.** Un pin de entrada cambia 0 ↔ máximo de su ancho; un
   botón o un DIP conmutan sin abrir el panel.
6. **Persistencia.** El esquemático dibujado a mano se guarda en
   `wireboard.digital.circuit.v1` y viaja en el archivo JSON de **Guardar**,
   con el estado de memorias y biestables.
7. **Una pieza, cuatro vistas.** Cada componente de biblioteca del esquemático
   baja a la placa como un módulo (`syncModules`, `lab/engine.js`): mismas
   patas, mismos parámetros, misma `evalLib`. Se puede cablear en el 2D y el 3D
   lo enseña en el mismo sitio. Al borrar la pieza del plano, el módulo se
   desmonta y sus cables se van con él.
8. **La tabla, en las cuatro vistas.** El esquemático, el 2D y el 3D llevan la
   misma tabla de verdad en el panel, con la fila activa resaltada y las filas
   que no coinciden en rojo. Pulsar una fila lleva el circuito a ese estado.

---

## 4. Diferencias conscientes

- **No se importan ficheros `.circ`.** El formato de Logisim Evolution es XML
  con referencias a su propio modelo de componentes; portarlo exige un lector
  aparte y no aporta nada mientras el circuito se dibuje aquí.
- **Subcircuitos: sí, y anidados hasta seis.** Una hoja se guarda como
  subcircuito (`addSub`, botón «Subcircuito») y se instancia desde la paleta con
  sus propias memorias; una instancia puede contener otra, y el tope de
  profundidad (`MAX_SUB_DEPTH = 6`) es lo que evita que una hoja que se contiene
  a sí misma cuelgue la pestaña. Lo que no hay es el árbol de proyectos de
  Logisim ni hojas dentro de hojas sin límite: cada instancia copia la
  definición, que es lo que hace falta para que dos contadores iguales no
  compartan estado.
- **No hay simulación por eventos.** Se usa punto fijo (200 pasadas) más flanco
  de reloj. Para lógica combinacional y síncrona da el mismo resultado; no
  reproduce retardos ni carreras internas.
- **Tercer estado.** El buffer controlado deshabilitado entrega 0, no alta
  impedancia. El modelo de red de breadwire no tiene «Z».
- **Las piezas de biblioteca sí se montan en la placa**, como módulos con forma
  de integrado (ver §3.6). Lo que no hay es una protoboard física: el módulo se
  cablea a mano, pero sus patas no están atadas a un DIP comercial concreto.
- **No se portan** FPGA, VHDL/Verilog (`hdl`), TCL ni `bfh`. El vídeo y el sonido
  de Logisim se sustituyen por modelos (terminal, matriz, zumbador).

---

## 5. Lo que queda fuera, y por qué

Esto no es una lista de deseos: es lo que se ha mirado, se ha decidido no
hacer todavía y **está apuntado en las pruebas** para que no se pierda.

### 5.1 Integrados de Logisim que aún no están

Los doce viven en la lista `PENDIENTES` de `tests/parity.test.js`, con el mismo
motivo escrito al lado:

| Integrado | Por qué no está |
| --- | --- |
| **74123** | Monoestable: necesita constantes de tiempo RC y el motor no modela tiempos |
| **74173, 74182, 74299, 74381, 744060, 7443, 7444, 74670** | El descompilado de Logisim se contradice en el pinout; prefiero no inventarlos |
| **7458, 7464, 7487** | En Logisim el índice de puerto y el número de pata van desfasados en uno, y no hay segunda fuente que lo aclare |

La diferencia con los otros dieciséis (7413, 7414, 7418, 7419, 7424, 7434,
7436, 7438, 74266, 747266, 74240, 74241, 74244, 74245, 74541, 74125) es que
esos sí tienen pinout estándar confirmado y están implementados.

### 5.2 Lo que no existe, y no por descuido

- **Subcircuitos jerárquicos sin límite.** Una hoja se guarda como subcircuito y
  se instancia (la definición se copia, para que dos contadores iguales no
  compartan estado); se anidan hasta seis niveles, que es el tope que impide que
  una hoja que se contiene a sí misma cuelgue la pestaña. Lo que no hay es árbol
  de proyectos.
- **Importación de `.circ`.** El formato de Logisim Evolution es XML atado a su
  modelo de componentes; hace falta un lector aparte y no aporta nada mientras
  el circuito se dibuje aquí.
- **Tercer estado real (alta impedancia).** El buffer controlado deshabilitado
  entrega 0, no «Z»: el modelo de red de breadwire no tiene ese valor. Los
  búferes de tres estados del catálogo **no devuelven sus patas** cuando están
  deshabilitados, que es lo más cerca que se puede estar sin cambiar el motor.
- **Simulación por eventos.** Se usa punto fijo más flanco de reloj; da el
  mismo resultado en lógica combinacional y síncrona, pero no reproduce
  retardos ni carreras internas.
- **FPGA, VHDL/Verilog (`hdl`), TCL y `bfh`.** No se portan.
- **Las E/S de teclado, vídeo y TTY de Logisim.** Se sustituyen por modelos
  (terminal, matriz, zumbador).

Eso no es «una función que falta»: es otro programa.

---

## 6. Cómo comprobarlo

```bash
node tests/parity.test.js                             # paridad con la TTL de Logisim
node tests/lib.test.js                                # biblioteca
node tests/digital.test.js                            # tabla → circuito → placa
node tests/bridge.test.js                             # plano → placa (módulos)
node tests/analyze.test.js                            # minimización y expresiones
node tests/i18n.test.js                               # claves y traducciones
node --experimental-vm-modules --test "tests/*.test.js"
```

La prueba de paridad compara el catálogo dato a dato con la biblioteca TTL de
Logisim y sus `Ttl*.java`, y la de patillaje con la hoja de datos de cada
integrado. Es la que detectó el pinout
cambiado del 74151 y del 74386 y el borrado de ceros que le faltaba al 7447.

La prueba de la biblioteca monta cada familia, resuelve el circuito con el
mismo motor de la interfaz y compara con la cuenta hecha a mano. Incluye
biestables, contadores, RAM, ROM, túneles, divisores de bus y anchos de 16 bits.

En el navegador:

1. `node tools/serve.js` y abrir `digital.html`.
2. Pestaña **Esquemático** → paleta → colocar una pieza → doble clic para
   accionar entradas y botones; **Paso** para el reloj; **Reiniciar** para
   borrar memorias.
3. **Generar desde la tabla** y **Tabla desde el circuito** cierran el círculo
   en los dos sentidos.
