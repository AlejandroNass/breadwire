# breadwire — el proyecto

Documento de estado del producto: qué hace cada entorno, qué está terminado, qué
es beta, cómo se comprueba y qué queda pendiente.

- Fecha de esta revisión: **17 de octubre de 2026**
- Para el flujo interno (módulo a módulo, con diagramas): `docs/DIAGRAMA-FLUJO.md`
- Para trabajar en el código (reglas, recetas, trampas): `AGENTS.md`

---

## 1. La idea

Dibujas un circuito en una cuadrícula y breadwire te dice **cómo montarlo de
verdad**: qué agujeros de la protoboard usar, cuántos jumpers cortar y por dónde
pasarlos, y te lo enseña en 2D y en 3D con la placa real. No es un simulador
gráfico: el resultado es un montaje físico, con longitudes de cable y colores
coherentes.

Alrededor de eso hay tres entornos que comparten tema, idioma y configuración:

| Entorno | Página | Qué hace | Estado |
| --- | --- | --- | --- |
| **Traductor** | `index.html` → `protoboard.html` → `protoboard3d.html` | Esquemático → montaje 2D → montaje 3D | Sólido, es el producto |
| **Simulador** | `simulador.html` | Circuito analógico: esquemático, 2D, 3D y resolución eléctrica | Beta |
| **Digitales** | `digital.html` | Tabla de verdad / ecuación → esquemático → 2D → 3D | Beta |

Se cambia de entorno **pulsando el pan** de la cabecera, que lleva a `home.html`.
No hay conmutador dentro de las páginas, a propósito.

## 2. Traductor (el producto)

Tres pasos, y cada paso es una página. Los tres botones viven en una caja
destacada (`.step-box`): vertical encima de la paleta de componentes en el
esquemático, horizontal bajo la cabecera en las dos protoboards.

### Paso 1 · Esquemático (`index.html`)

- Paleta por categorías (Fuentes, Referencia, Básicos, Semiconductores,
  Transistores, Integrados, Digital, Actuadores), plegada al abrir y con buscador.
- Colocación por clic, arrastre, rotación (`R`), borrado (`Supr`), selección
  múltiple por recuadro, deshacer/rehacer, zoom y encuadre.
- Cableado pin a pin; un cable con los dos extremos sobre pines se estira, sin
  anclajes se mueve entero.
- Panel lateral de propiedades del componente seleccionado.
- Ejemplos listos en **Archivo** (LED, medidor de desfase, divisor de tensión),
  exportación del proyecto reimportable, **exportación a PDF** e importación.
- Botón **Fijar**: congela esquema y montajes hasta volver a pulsarlo.

### Paso 2 · Montaje 2D (`protoboard.html`)

- La placa se dibuja con sus 63 columnas y sus dos buses; el traductor coloca los
  componentes en agujeros reales y tiende los jumpers.
- Varias placas (multiplaca) con cables que cruzan de una a otra.
- Módulos/MCU, densidad de la rejilla, «Guía de montaje» paso a paso, «Reset
  fuentes», interruptor de «Rieles».
- Arrastrar fuentes sin límite, mover la vista con el botón central, zoom con la
  rueda.

### Paso 3 · Montaje 3D (`protoboard3d.html`)

- Misma geometría que el 2D, en Three.js: agujeros instanciados, cuerpos DIP,
  jumpers con `TubeGeometry`, interruptores y LED que se encienden.
- Encuadre automático 4:1 sobre la placa; la cámara no depende de que se haya
  abierto antes el 2D (`board.js` calcula `sw.y`/`led.y`).

## 3. Simulador analógico (beta)

`simulador.html` con tres vistas (esquemático, 2D, 3D) sobre el mismo modelo.
Resuelve el circuito por nodos (`js/sim/solver.js`) y muestra tensiones y
corrientes. Comprobado con: divisor 4,5 V / 4,5 mA, asociación en serie exacta,
fuente de 1 mA → 1 V, isla flotante tolerada.

## 4. Electrónica digital (beta)

`digital.html` con cuatro espacios interconectados:

1. **Tabla de verdad / ecuación** — el usuario elige número de variables (hasta
   9) y de salidas (hasta 7), y rellena celdas `0 → 1 → X` (no importa). También
   puede escribir una expresión (`A·B + ~C`) y generar la tabla. Sin paleta ni
   panel lateral: sólo la tabla, como se pidió. Por encima de 6 variables, una
   función densa no se puede minimizar de forma exacta sin congelar la pestaña:
   la expresión sale igual, cubre la función, pero lleva la etiqueta
   **«Forma aproximada»** (§4.7).
2. **Esquemático** — se genera desde la tabla (suma de productos o sólo NAND) o
   se construye a mano: paleta → clic, arrastrar, cablear pin a pin.
3. **2D** — el laboratorio sobre la protoboard. No es un dibujo: es un
   **constructor y simulador** como el del *SimuladorDigital 097*.
4. **3D** — el mismo montaje en Three.js, construible igual (arrastrar
   integrados, pulsar patas para cablear, pulsar interruptores).

### 4.1 El laboratorio (`js/digital/lab/`)

Dos módulos, y toda la lógica del constructor vive ahí:

- `catalog.js` — los integrados descritos con datos, no con código especial:
  `pins`, `vcc`, `gnd`, `pinNames`, `units` y `eval(v, s, ctx)` (o
  `init`/`update`/`outputs` si tiene estado). 24 modelos: 74LS00/02/04/08/10/11/
  20/21/30/32/86/386, 74138/139/151/153/157, 7474/74107/74161/74164/74194 y
  7447.
- `engine.js` — el modelo y el simulador:
  - `createLab()` → `{comps, wires, counters, tick, lastPins, errors}`;
  - `addChip / addSwitch / addButton / addLed / addClock / addVcc / addGnd`;
  - `buildNets()` — union-find sobre `pieza:pata`; un interruptor cerrado es un
    cable más; VCC y GND son nets fijos;
  - `settle()` — punto fijo: se evalúan las salidas, se aplican los flancos de
    los chips secuenciales y se vuelve a asentar. Detecta conflictos (dos patas
    mandando sobre el mismo net) y oscilaciones;
  - `tick()` — un paso de reloj;
  - `labFromBoard()` / `labFromNetlist()` — siembran el laboratorio desde la
    traducción del circuito;
  - `labToBoard()` — deja el laboratorio con la forma exacta que comen las
    vistas 2D y 3D, así que **las vistas no cambiaron de contrato**.

Reglas del modelo, aprendidas a base de fallos:

- Una **entrada al aire vale 1** (TTL de verdad); una salida al aire vale 0. Por
  eso un 74LS00 sin cablear da 0 y un CLR activo a 0 no borra nada hasta que se
  lleva a GND. La misma regla se usa para pintar: el dibujo y el simulador no
  pueden decir cosas distintas.
- Un **flanco** se detecta con `ctx.prev[pata] === 0` (o `=== 1`), nunca con
  `!ctx.prev[pata]`: en el primer settle no hay valor anterior y un flip-flop
  recién puesto no debe cargarse solo.
- Los contadores de id van **por prefijo** (U1, U2, U3…), no compartidos con los
  cables.

### 4.2 Convivencia tabla ↔ esquemático ↔ montaje

Las cuatro vistas (tabla, esquemático, 2D y 3D) son el mismo circuito. Lo que
cambia es por dónde entra el gesto:

| Gesto | Tabla | Esquemático | 2D / 3D |
| --- | --- | --- | --- |
| Conmutar una celda de la tabla | ✅ | ✅ se regenera | ✅ se remonta |
| Añadir o borrar en el esquemático | ✅ se recalcula sola | ✅ | ✅ se remonta |
| Añadir una pieza de biblioteca desde el 2D | ✅ | ✅ | ✅ baja como módulo |
| Cablear dos patas del circuito en el 2D o el 3D | ✅ se recalcula | ✅ aparece el cable | ✅ |
| Añadir un integrado suelto en el 2D o el 3D | — | — | ✅ |

- `S.custom` — el esquemático se tocó a mano.
- `S.labCustom` — el montaje se tocó a mano (cablear, añadir o quitar piezas).
- Mientras no se toquen, editar la tabla reconstruye las dos cosas.
- «Generar circuito» y cargar un ejemplo devuelven todo a la traducción.
- Cuando el montaje es manual, se resuelve **una copia** del laboratorio fila por
  fila y se avisa de las que no coinciden con la tabla («1 fila no coincide con
  el montaje»). Así el 2D no puede mentir sobre lo que hace.

**El camino de vuelta** (`js/digital/lab/links.js`) es lo que hace que el 2D y el
3D no sean dibujos aparte. `buildBoard()` guarda en `netBack` el mapa de la red
normalizada a la red del circuito (las compuertas se renombran `n1`, `n2`… al
partirlas), y `labFromBoard()` anota en cada pata `pinNet` (de qué red viene) y
`pinSide` (si es entrada o salida). Con eso, `linkLabToCircuit()` deja en cada
pieza un `_cpin` que apunta a la pata del circuito, y un cable tendido a mano
en el 2D o en el 3D entra en el esquemático (`wireToCircuit`) o sale de él al
borrarlo (`wireFromCircuit`).

Hay patas sin vuelta, y es correcto que no la tengan:

- las de un **integrado añadido a mano**, que no implementa ninguna compuerta
  del circuito (el panel lo dice al seleccionarlo);
- las que caen en una **red intermedia**, porque una compuerta de tres o más
  entradas se parte en dos en la placa y ese cable de en medio no existe en el
  plano.

En los dos casos el cable se queda en la placa y la barra de estado lo explica.

**Qué no se propaga, y por qué.** Un integrado suelto no se puede dibujar en el
esquemático porque el esquemático dibuja lógica, no piezas: un 7400 sin función
asignada no es ninguna compuerta. Y si el montaje se hizo a mano y después
cambia el esquemático, la placa **no** se regenera sola —eso borraría el trabajo
del usuario—; el panel avisa de que el montaje es anterior y ofrece «Volver a la
traducción».

Verificación: las 16 funciones de 2 variables, las 256 de 3 variables y la
paridad de 4, 5 y 6 variables hacen ida y vuelta exacta tabla → circuito →
netlist → montaje → simulación, en SOP y en sólo-NAND. Además, en Chrome real:
las 8 filas de la mayoría de 3 recorridas con los interruptores de la placa dan
el LED correcto, y un 74LS74 cableado a mano (D, CLK y Q) se carga sólo en el
flanco. `node tools/t-sync.cjs` hace un gesto en cada vista y mide las cuatro a
la vez (ver §7).

### 4.3 De dónde salen los integrados

`SimuladorDigital_097/desencriptado/` tiene el 097 volcado: 123 clases, 2 347
funciones y `simulador-097.json` con los 88 integrados. Cada uno es una
`ChipNNNN::Funcion(bool*)` en la que **el índice del array es el número de pata
del DIP**, así que leyendo qué índices se escriben y cuáles sólo se leen salen
las salidas y las entradas sin necesidad de datasheet. Eso hace
`tools/097-extract-chips.py`, que deja el resultado en `pines-097.json`. De ahí
salieron los 88 modelos de `catalog.js` + `catalog-more.js`. Ojo: en los
secuenciales la extracción se contamina (el 7473 lee patas 14 y 15 en un DIP-14),
así que ahí manda el datasheet y se comprueba con `tests/catalog-097.test.js`.

El menú del 097 tenía 101 hojas: 88 integrados, 6 tableros (protoboard,
interruptores, pulsadores, LEDs, LEDs de 7 segmentos, temporizador), la **PLA
4×8×4** y el menú Circuitos. La PLA no es un 74LS: es una matriz de 4 entradas,
8 términos producto y 4 salidas que se programa desde el panel lateral
(`comp.state.terms`), con el resumen en sumas de mintermos debajo. El menú
Circuitos («Almacenar en…», «Recuperar…») son los botones Guardar/Abrir, que
llevan tabla y montaje en un JSON.

El visualizador de 7 segmentos es una pieza del laboratorio (`kind: 'display'`)
con ocho patas de entrada (a…g y el punto). Se enciende con 0, como lo que saca
el 7447; sin cable, apagado.

### 4.4 El analizador, portado de Logisim-evolution

`logimsim evolution/` (en la raíz del proyecto, zona de Cline: **no se toca**)
se leyó para rehacer la lógica de tablas y la construcción del esquemático. Lo
que se portó es su subsistema **Analyzer**, no el CAD entero:

| Logisim | Aquí |
| --- | --- |
| `analyze/model/TruthTable.java` | `js/digital/table.js` |
| `analyze/model/Implicant.java` + `Expressions` | `js/digital/qm.js` (Quine-McCluskey + **Petrick** exacto) |
| `analyze/model/Expression.java` + `Parser.java` | `js/digital/expr.js` (gramática y precedencias completas) |
| `std/gates/CircuitDetermination.java` | `js/digital/build.js` (`determination`, `negate`, `toTwoInputs`, `toNands`, `repair`) |
| `std/gates/CircuitBuilder.java` | `js/digital/circuit.js` (`fromTable`, colocación del árbol) |

Qué cambia respecto de antes:

- La minimización ya no es codiciosa: reducción de filas (implicantes
  dominados), reducción de columnas (esenciales) y **Petrick** para el resto.
  El resultado es el mínimo exacto, no «uno bastante bueno».
- **Producto de sumas**: se minimizan los ceros (maxterms) y cada implicante se
  convierte en suma por De Morgan (bit 0 → variable tal cual, bit 1 → negada).
- El esquemático se construye desde un **árbol de compuertas**
  (`determination`), no desde la expresión: las compuertas iguales se funden
  (`A·B·C` es un solo AND de tres entradas), un NOT encima de una compuerta la
  convierte (AND→NAND, OR→NOR, XOR→XNOR), un NOT encima de una variable es
  gratis (un inversor por variable, compartido) y `repair()` parte las
  compuertas más anchas que `MAX_GATE_INPUTS`.
- Cuatro formas de implementar, elegibles en el desplegable: suma de productos,
  producto de sumas, sólo compuertas de dos entradas y sólo NAND.
- La gramática acepta la **forma de función** además de la infija: `NAND(A, B)`,
  `AND(A, B, C)`, `XOR(A, C)`… Los argumentos se encadenan por la izquierda y
  `determination` los vuelve a fundir, así que `AND(A,B,C)` sale como una AND
  de tres entradas, igual que `A·B·C`.

Diferencias conscientes con Logisim:

- `+` y `·` usan la precedencia de manual aquí; Logisim les da la misma, así
  que una expresión sin paréntesis puede agruparse distinto.
- NAND, NOR y XNOR **no** se funden: no son asociativas y la fusión de XNOR en
  Logisim cambia la función.

Verificación: `tests/analyze.test.js`, 20 pruebas. Incluye Petrick contra fuerza
bruta en las 256 tablas de 3 variables (SOP y POS), ida y vuelta de expresiones,
los cuatro modos comparados contra la tabla, que no quede ninguna compuerta de
más de dos entradas en el modo `two`, un solo inversor por variable y que el
circuito salga en orden topológico.

### 4.5 La biblioteca del esquemático, portada de Logisim Evolution

Además del Analyzer, el esquemático tiene ya la biblioteca **Builtin** de
Logisim Evolution con buses de 1–32 bits y estado secuencial:

| Familia | Piezas |
| --- | --- |
| Cableado | constante, túnel, divisor de bus, extensor con signo, sonda, reloj, VCC, GND, transistor, puerta de transmisión, pull, no conectar |
| Compuertas | AND/OR/NOT/NAND/NOR/XOR/XNOR de N entradas, buffer, buffer controlado, paridad par/impar |
| Plexores | multiplexor, demultiplexor, decodificador, codificador de prioridad, selector de bit, contador de unos |
| Aritmética | sumador, restador, multiplicador, divisor, comparador, negador, desplazador, mín/máx, absoluto, exponente, raíz, buscador de bit |
| Memoria | biestables D/JK/T/SR, registro, contador arriba/abajo, registro de desplazamiento, RAM, ROM, aleatorio |
| Entrada/Salida | botón, DIP, LED, barra de LED, RGB, 7 segmentos, dígito hexadecimal |

El motor pasó de valores 0/1 por red a **enteros por red**, y el botón **Paso**
captura todos los biestables a la vez con la lógica ya asentada. La tabla se
puede reconstruir desde el circuito dibujado («Tabla desde el circuito»), que
es el camino inverso al generador.

Cobertura pieza por pieza, semántica y límites: `docs/LOGISIM.md`. No hay
subcircuitos jerárquicos, importación de `.circ`, tercer estado real, FPGA,
VHDL ni las E/S de teclado/vídeo/TTY.

La paridad con los dos programas se comprueba en `tests/parity.test.js`, que no
va por familias sino dato a dato: los 88 del 097 contra `pines-097.json` (patas,
alimentación y patas que escribe cada uno) y la biblioteca TTL de Logisim
contra sus `Ttl*.java`. Esa auditoría encontró y cerró tres errores reales:

| Integrado | Qué estaba mal | Cómo es |
| --- | --- | --- |
| **74151** | Usaba el pinout del 74157: datos en 1-7 y 9, salidas en 10 y 11 | D0…D3 en 4, 3, 2, 1; Y en 5; W en 6; G en 7; A, B, C en 11, 10, 9; D4…D7 en 15…12 |
| **74386** | Reutilizaba el pinout del 7486 (salidas 3, 6, 8, 11) | Sus salidas caen en **3, 4, 10 y 11** |
| **7447 / 74247** | RBI se ignoraba y BI/RBO nunca se escribía: no había borrado de ceros | RBI borra el 0 y saca RBO por la pata 4, como en Logisim |

Los doce integrados de Logisim que aún no están quedan apuntados en la lista
`PENDIENTES` de esa prueba, con el motivo escrito, para que no se pierdan:
monoestables que necesitan RC, y piezas cuyo pinout no se puede confirmar
porque el descompilado se contradice. El detalle, junto con lo que no existe y
por qué (subcircuitos anidados, importación de `.circ`, tercer estado real,
FPGA/VHDL, E/S de teclado y vídeo), está en `docs/LOGISIM.md` §5.

### 4.6 El símbolo esquemático de cada integrado

Un integrado montado en la placa no tenía plano. Se añadía en el 2D o en el 3D
y en el esquemático no aparecía nada: el 74LS era sólo una caja con nombres en
la placa. Ahora **cada uno de los 117 integrados tiene su símbolo propio** —la
función dibujada dentro, las patas numeradas, VCC y GND en el pie— y ese
símbolo aparece tanto si se monta desde el 2D, desde el 3D o desde el plano.

`js/digital/chip-symbols.js` es el módulo que lo resuelve, y lo hace **con
datos, no con código por integrado**: una tabla `FAMILY` de 18 familias
(`gate`, `aoi`, `buffer`, `ff`, `latch`, `counter`, `shift`, `register`, `mux`,
`decoder`, `encoder`, `adder`, `alu`, `comparator`, `parity`, `display`,
`transceiver`, `pla`), la geometría de cada familia y, al final, `chipMeta(id)`,
que devuelve una ficha cacheada:

| Campo | Qué es |
| --- | --- |
| `dirs[p]` | `in`, `out`, `pwr` o `nc` para cada pata del DIP |
| `groups` | cómo se reparten las patas en filas y qué salida tiene cada fila |
| `pos` / `conn` / `side` | dónde nace la pata, dónde se pincha y de qué lado va |
| `art` | el trazado del centro en coordenadas locales (0,0 = esquina de la caja) |
| `foot` | las patas que no se dibujan como pata: `GND 7 · VCC 14` |
| `w`, `h`, `head` | la caja y la franja del nombre |

**Las salidas se descubren sondeando el modelo, no leyendo `units`.** `units`
describe el 74240/241/244 con dos unidades de cuatro entradas cuando en
realidad tiene ocho búferes, y el 74541 declara `out: 11` pero escribe de 11 a
18. `outPinsOf()` llama a `eval`/`outputs` con siete patrones y apunta qué
patas escribe; el 74245 es el único caso con trato propio, porque sus ocho
patas A son bidireccionales y el motor las simula como entradas (DIR alto =
de A a B).

Medidas: franja de nombre 22 px, fila de pata 16, rabito 14, ancho entre 176 y
320, caja mínima 100×60 y bloque central topado a 140 px de alto para que un
74181 de 24 patas no se convierta en un rectángulo vacío de 200.

El puente entre las vistas es `comp.link`:

1. Se monta el integrado en la placa (`addChip`), se dibuja en el plano
   (`addChipComp`) y se atan por id.
2. `syncChips(lab, circuit)` monta en la placa todo integrado del plano que
   falte y quita los que ya no están, **con sus cables**. Es idempotente.
3. `linkLabToCircuit` empareja pata a pata por **número de pata**, no por red:
   en `kind:'chip'` el índice de pata del circuito *es* el número del DIP menos
   uno. Así un cable tendido en la placa entre la pata 3 y una pieza vuelve al
   plano como cable de la pata 3.
4. El editor del esquemático y los dos espejos (2D y 3D) comen del mismo
   `chipMeta`, así que el mismo integrado se ve igual en las cuatro vistas.

La simulación del símbolo es la del motor, con las mismas reglas: una entrada
al aire vale 1, una salida al aire vale 0 y las patas `pullDown` valen 0 al
aire. Los secuenciales usan `update` con `prev` (flanco = `prev[pata] === 0`,
nunca `!prev[pata]`), igual que la placa.

Verificación: `tests/chip-symbols.test.js`, 19 pruebas —los 117 con familia,
sin patas solapadas, todas dentro de la caja, las de señal con punto de
conexión y VCC/GND sin él, las salidas del símbolo contra las que escribe el
modelo, NAND/XOR/7474/74161 leídos por las redes y el puente plano ⇄ placa— y
`tools/t-chips.cjs`, 16 comprobaciones en Chrome: montar el 7400 en el 2D hace
aparecer su símbolo en el plano y en el espejo, cablear en la placa dibuja el
cable en el plano, el 74151 añadido desde el plano se monta en la placa y
borrarlo en la placa lo quita de los dos sitios.

Esa sonda destapó un error de verdad: el editor del esquemático escuchaba
`Supr` aunque no estuviera a la vista, así que pulsar `Supr` en el 2D borraba
**dos** piezas —la seleccionada en la placa y la que quedara seleccionada en el
plano—. Ahora el editor se calla cuando su vista no está activa
(`isActive()`), y `app.js` no vuelve a llamar a `deleteSelection()` en el plano.

### 4.7 Las diez ausencias, cerradas (21 oct 2026)

La auditoría del 21 oct (`docs/AUDITORIA-DIGITAL-2026-10-21.md`) dejó diez
cosas verificadas en el código. Todas están cerradas. Lo que sigue es cómo, y
lo que se aprendió por el camino.

| # | Qué faltaba | Cómo está ahora |
| --- | --- | --- |
| 1 | Deshacer y rehacer | `js/digital/history.js`: pilas de fotos (tabla + circuito + montaje + subcircuitos), no acciones inversas. `Ctrl+Z` / `Ctrl+Y` / `Ctrl+Mayús+Z`, botones que se apagan cuando la pila está vacía. Un mismo gesto seguido se funde en un paso (misma etiqueta, menos de 700 ms) |
| 2 | Las patas del 2D no decían su nivel | `drawChip` pinta un punto por pata: apagado a 0, encendido con el acento a 1, cian si es la red señalada. Pulsar una pata enciende **su red entera** en el 2D (`.d2-pinlv.hl`, `.d2-nethl` y el cable en cian) |
| 3 | Copiar, pegar, duplicar | `cloneComp()` en `circuit.js` (id nuevo, estado limpio, nombre nuevo en entradas y salidas) y portapapeles en el editor del esquemático: `Ctrl+C` / `Ctrl+V` / `Ctrl+D`. En el 2D, `#btnDup2d` monta otra copia del integrado en el primer hueco libre |
| 4 | Girar un integrado | 180°, no 90°: en una protoboard de verdad un DIP **no puede** girar 90° sin que el canal una sus dos filas. `pinHole()` de `board.js` ya tenía en cuenta la fila (`e`/`f`); ahora también el extremo. La muesca y la numeración se mueven, las patas no cambian de agujero. `R` en el 2D y el 3D |
| 5 | Sólo se podía guardar en JSON | `js/digital/export-files.js`: SVG (con el CSS de la página incrustado y las variables del tema resueltas), PNG a 2× y CSV de la tabla con `;` y BOM. Botones en las tres vistas |
| 6 | 105 integrados en un desplegable sin filtro | Los tres `<select>` van agrupados por `CHIP_GROUPS` (`<optgroup>`) y llevan un campo de búsqueda al lado que filtra por id, nombre, título y categoría. Medido en Chrome: `74181` deja 117 opciones en 1 |
| 7 | El osciloscopio era una pieza muda | Tiene estado (`state.tr`), la aplicación lo muestrea en cada Paso (`sampleScopes`) y se dibuja en los dos sitios: ventana en el símbolo (`dg-scope`) y panel lateral con los canales, su nivel y un botón para vaciar la traza. Sin muestras dice «Pulsa Paso», que es lo que evita confundirlo con una caja |
| 8 | El 3D moría sin internet | `vendor/three/` con `three.module.js` (1,2 MB) y los tres addons que se usan (`OrbitControls`, `RoundedBoxGeometry`, `RoomEnvironment`); los tres importmaps apuntan ahí y `tools/build-deploy.js` copia `vendor/` a `dist/`. Comprobado con **toda** la red externa cortada: las tres páginas pintan su lienzo |
| 9 | La tabla se cortaba en 6 variables y 4 salidas | 9 y 7 (`MAX_VARS`, `MAX_OUTS`, `VAR_NAMES` hasta `I`, `OUT_NAMES` hasta `Y6`). Con eso el analizador se queda sin letras para las variables, así que el tope real lo pone él |
| 10 | Subcircuitos | Estaban construidos y **desconectados**: `addSub`, `evalSubComp`, la paleta y la colocación existían, pero nadie escribía en `S.subs`. Ahora `#btnSubSave` guarda la hoja (entradas, salidas y circuito), viaja en `localStorage` y en el archivo guardado, y la paleta la ofrece como una pieza más |

**Dos errores de verdad que salieron al conectar esto:**

- `evalSubComp` leía las salidas de la hoja por **nombre** (`res.values.get(p.name)`),
  pero el motor indexa los valores por **red**: todo subcircuito devolvía 0. Se
  arregla resolviendo la red de la pieza `out` con `netAt`.
- Había **dos numeraciones de red** —la del plano (`buildBoard`) y la del
  laboratorio (`labToBoard`)— y `highlightNet()` devolvía un nombre de la
  primera para que lo compararan los dibujos de la segunda: el resaltado no
  encendía nada. Ahora la red se busca en `S.board.points`, que es de donde
  comen las vistas.

**Lo que costó rendimiento y cómo se acotó.** Subir a 9 variables destapó que
`chooseCover()` construía el producto de sumas de Petrick **entero** y sólo
después miraba si se había pasado: con 9 variables y densidad media, entre 3 y
21 segundos de pestaña congelada antes de rendirse. Ahora, a partir de 7
variables, se mira el tamaño **antes** de construirlo (`CHART_BUDGET`: 2000,
900 y 400 para 7, 8 y 9) y `pending` se consulta con `Set` en vez de
`includes`. Medido: el peor caso de 40 funciones aleatorias de 9 variables baja
de 21 s a 265 ms. La forma que sale sigue cubriendo la función, pero puede no
ser mínima, y la tabla lo dice con la etiqueta «Forma aproximada». A 6 variables
o menos el comportamiento es exactamente el de antes.

**Verificación en Chrome** (`channel: 'chrome'`, 0 errores de consola):
deshacer lleva una celda `0 → 1 → 0` y rehacer la vuelve a 1; cerrar un
interruptor en el 2D enciende 2 patas; pulsar una pata enciende 2 patas y 1
anillo de su red; girar mueve la muesca de `x=53,4` a `x=149,6` invirtiendo el
arco; duplicar sube de 2 a 3 integrados; `#btnBoardSvg` y `#btnBoardPng`
descargan `montaje.svg` y `montaje.png`; guardar la hoja como `INV` la deja en
la paleta y colocarla en una hoja nueva la dibuja y se deshace con `Ctrl+Z`;
tres Pasos dibujan 4 trazas en el osciloscopio. Siguen verdes las 15 suites y
las sondas `t-sync` (cuatro vistas), `t-chips` (16 comprobaciones) y `t-3d`.


### 4.8 Revisión a fondo y lo que se trajo del traductor (21 oct 2026)

Las diez filas de §4.7 se volvieron a comprobar contra el código y contra
Chrome, y esta vez se añadieron tres herramientas para que la comprobación no
dependa de que alguien se acuerde:

| Qué | Dónde | Qué comprueba |
| --- | --- | --- |
| Geometría de los símbolos | `node tools/audit-symbols.mjs` | Los 117 integrados: caja de tamaño razonable, cada pata cableable colocada **una sola vez** y en su lado, la punta del rabito fuera de la caja y a la altura de su fila, sin dos patas en el mismo punto, alimentación sin punto de conexión, la cabecera (nombre + VCC/GND) cabe en el ancho y el dibujo de dentro no se sale |
| Lógica de la tabla | `node tests/truth-e2e.test.js` | 60 tablas al azar con «no importa» × 4 modos = 240 idas y vueltas `tabla → circuito → simulación → tabla`; los cuatro modos cumplen lo que prometen (NAND sólo usa NAND/NOT, «dos entradas» no pasa de dos); POS y SOP dan la misma función por caminos distintos; subcircuitos anidados y una hoja que se contiene a sí misma; 9 variables (512 filas) generadas y simuladas en 56 ms; y generar dos veces la misma tabla da el mismo dibujo |
| Dibujo dentro de la caja | sonda en Chrome | Compara el `getBoundingClientRect()` de cada trazado con el de su caja. Los 117 pasan |

**Lo que se trajo del traductor** (las tres cosas que se usan a diario y aquí no
estaban):

- **El widget de zoom** (`#zoomWidget`, el mismo de las protoboards, con su CSS
  en `css/theme.css`): dos lupas que suman 10 puntos porcentuales exactos
  (100 % → 110 % → …), el porcentaje escrito, encuadrar (`Ctrl+0`) y zoom a una
  zona arrastrando un recuadro. `createEditor()` pasa a exponer `getZoom()`,
  `zoomByPercent()`, `setZoneMode()` e `isZoneMode()`, y avisa por
  `onZoom`/`onZoneModeChange` para que el rótulo y el botón no mientan: el modo
  se apaga solo al cerrar el recuadro o con `Escape`.
- **El candado («Fijar»)**, que en el traductor bloquea el esquema y el montaje.
  Aquí `S.locked` deja el editor en sólo lectura (`setReadOnly`), apaga la
  paleta y corta las 20 funciones que cambian algo (tabla, celdas, generar,
  colocar, mover, cablear, girar, duplicar, PLA, hoja nueva, abrir archivo…).
  Se puede seguir simulando y accionando entradas, que es justo para lo que
  sirve: enseñar un montaje sin que se desmonte de un clic. El estado se guarda
  en `localStorage` y se aplica **al final** del arranque, o el ejemplo no se
  cargaría.
- **PDF A4**, reutilizando el constructor del traductor (`js/editor/pdf.js`,
  sin dependencias, JPEG con `DCTDecode`): el dibujo se rasteriza a 2× y se
  compone una hoja con título, subtítulo (`9 variables · 1 salidas · suma de
  productos`), la raya, el dibujo escalado «contain» y el pie con la fecha.
  Botones `PDF` en el esquemático y en el montaje. Comprobado el archivo: 62 KB,
  cabecera `%PDF-1.4`, 5 objetos, 1 página, `%%EOF` al final.

**Dos cosas que aparecieron al revisar, y que no eran del listado:**

- **El pie de tres símbolos se salía de la caja.** La cabecera listaba también
  las patas libres, así que el 7493, el 74293 y la PLA (seis NC cada uno)
  escribían 43 caracteres y el texto arrancaba 24–28 px a la izquierda del
  borde, encima del nombre. Ahora la cabecera lleva sólo la alimentación
  (`GND 7 · VCC 14`); las NC siguen en `foot` con `kind: 'nc'` porque las
  pruebas las necesitan, pero no se dibujan. La auditoría de geometría ya mide
  ese ancho, así que volver a meterlas falla en `node tools/audit-symbols.mjs`.
- **La gramática no aceptaba la forma de función.** `NAND(A, B)` —como se
  escribe en la pizarra y en los enunciados— daba «Símbolo no válido: «,»»;
  sólo valía la infija `A NAND B`. `expr.js` ahora acepta
  `NAND/NOR/AND/OR/XOR/XNOR(args…)` con dos o más argumentos (se encadenan por
  la izquierda y `determination` vuelve a fundirlos en una compuerta de varias
  entradas) y con uno solo (`NAND(A)` = `~A`).

**Lo que entonces se dejó fuera.** El traductor rota sus piezas de dos patas en
cuatro orientaciones y sus cables son polilíneas con quiebros que se arrastran.
Los quiebros ya están (§4.9); girar una compuerta 180° sigue fuera, porque
cambia de lado sus entradas y obliga a girar también las etiquetas del símbolo.

### 4.9 El editor del esquemático, a la altura del traductor (22 oct 2026)

El esquemático digital dibujaba bien pero se editaba de uno en uno: no había
forma de marcar varias piezas, ni de mover un grupo, ni de apartar un cable del
paso de otro. Eso es justo lo que el editor del traductor lleva haciendo desde
el principio, así que se ha traído lo que se usa a diario.

**Selección múltiple.** El editor guarda ahora un conjunto de claves
(`comp:id` / `wire:id`) y `sel` es sólo la última pulsada, que es la que enseñan
el panel y los botones de una sola pieza.

| Gesto | Qué hace |
| --- | --- |
| Arrastrar en vacío | Recuadro de selección: entra la pieza cuya caja **toca** el recuadro y el cable con un extremo dentro |
| Mayús o Ctrl + clic | Suma o quita una pieza sin perder el resto |
| Arrastrar una pieza marcada | Se mueve **el grupo entero**, conservando las distancias |
| `Ctrl+A` | Marca todo (piezas y cables) |
| `Supr` | Borra todo lo marcado (las piezas se llevan sus cables) |
| `Ctrl+C` / `Ctrl+V` / `Ctrl+D` | Copia, pega en el puntero y duplica el grupo |
| Flechas | Mueven lo marcado una casilla de rejilla (con Mayús, una décima parte) |
| `Escape` | Suelta la selección |

**Quiebro de cables.** El trazado ya era ortogonal; lo que faltaba era poder
mover el codo. Al seleccionar un cable aparece una bolita en su codo: se
arrastra y el codo se mueve (acotado para no entrar en las piezas), y doble clic
la devuelve al centro. El codo se guarda con el circuito (`wire.bendX`), así que
viaja en el archivo y en el historial. Las bolitas se pintan **al final**, por
encima de todos los cables: dentro del bucle, el cable siguiente se comía el
clic y no había dónde agarrar.

**Las entradas de una compuerta se cambian después de colocarla.** El panel
ofrece un selector de 1 a 8 entradas para la compuerta seleccionada. Al
reducirlo, `setGateInputs()` poda los cables que iban a las patas que ya no
existen (dejarlos rompía el union-find y el dibujo).

**Desplazar la vista.** El arrastre en vacío es ahora el recuadro, así que la
vista se mueve con **Espacio + arrastrar** o con el **botón central**, como en
el traductor y en cualquier editor. La rueda y las lupas siguen igual.

**Atajos que faltaban:** `Ctrl+S` guarda el archivo y `Ctrl+O` lo abre, como en
el traductor; `Ctrl+Mayús+Z` también rehace.

**Comprobado en Chrome** (`node tools/t-sch-edit.cjs`, sobre el circuito de
ejemplo): `Ctrl+A` marca 8 de 8; el recuadro marca 8; arrastrar una pieza mueve
las 8; el codo de un cable pasa de `H191` a `H220`; cambiar la compuerta de 2 a
3 entradas la deja con 4 patas; `Ctrl+Z` vuelve atrás; 0 errores de consola.

### 4.10 El menú Wiring de Logisim, pieza por pieza (22 oct 2026)

El menú «Wiring» de Logisim Evolution tiene trece piezas. Nueve ya estaban en
`LIB_DEFS` desde §4.5; lo que faltaba era la número trece (el **POR Reset**) y
—sobre todo— que las trece se reconocieran: se dibujaban como una caja con
cabecera igual que un registro o una RAM.

**El POR Reset, que no existía.** Da 1 en el primer paso y se apaga solo: es lo
que deja un contador a cero al encender, sin pulsar nada. No tiene pata de
reloj, así que `advance()` no lo habría tocado nunca (sólo actualiza a quien
tenga una pata `CLK`); por eso está en `TICKED` y se atiende en la rama sin
reloj. Dos detalles que costaron su rato:

- **Un repintado no es un paso.** El lienzo resuelve el circuito en cada cambio
  (`renderViews()` → `advance()`), y con la regla ingenua el POR se gastaba en
  el mismo fotograma en que se colocaba: la señal no llegaba a verse. `advance()`
  acepta ahora `{ step: true }`, que es lo que pasa `pulseClock()` (el botón
  Paso); el repintado llama sin él.
- **No baja a la placa.** Un POR es arranque de simulación, no un cuerpo que
  montar, así que va en `PLANO_ONLY` como el túnel, la sonda y la constante.

**La resistencia de pull sólo actúa sobre lo que está al aire.** Antes su
`eval` era `ins[0] || pull`, y con un pull-up eso convertía en 1 cualquier cero
que alguien estuviera sujetando: la resistencia no servía para nada. El motor
dice ahora, en `ins.float`, qué patas no tienen red o tienen una red sin dueño
(`!values.has(net)`), y la pieza sólo sube ésas. Es la distinción que en Logisim
separa el valor flotante del 0, y vale igual en el plano (`inputValuesOf`) que
en la placa (`moduleInputs`).

**Símbolo propio, uno solo para los dos sitios.** `LIB_GLYPHS` (en `lib.js`)
guarda el dibujo de cada pieza en un cuadro de 24×24; lo pinta el lienzo dentro
de la caja y la paleta en el botón. La caja crece **hacia abajo** (`GLYPH_BAND`,
26 px) para dejar sitio al símbolo: las patas no se mueven, que es lo que
mantiene alineados los cables ya tendidos.

| Pieza | Símbolo |
| --- | --- |
| Resistencia de pull | zigzag |
| Constante | cajita con raya |
| Túnel | etiqueta con punta |
| Divisor de bus | abanico de hilos |
| Extensor de bits | barras que crecen |
| Sonda | lupa |
| Reloj | onda cuadrada |
| Alimentación (VCC) | barra con vástago |
| Tierra (GND) | escalera de tres trazos |
| Transistor | MOS: puerta, canal, drenador y fuente |
| Puerta de transmisión | dos triángulos enfrentados |
| No conectar | aspa |
| POR Reset | «P» y pulso de arranque |

El grupo de la paleta va en el orden del menú de Logisim (resistencia primero,
POR al final) y `tests/lib.test.js` lo fija, para que no se desordene sin
querer.

**Un arreglo de paso:** `.pal-grid` pasa a `repeat(2, minmax(0,1fr))`. Con
`1fr 1fr` el mínimo de la columna es el contenido, así que un nombre largo —o el
icono de 24 px— estiraba la rejilla y sacaba la paleta de su caja en vez de
recortar el texto con puntos suspensivos (`scrollWidth` 213 = `clientWidth`).

**Otro, de paso también:** el ancho de la caja cuenta ahora el **rótulo**, no
sólo los nombres de las patas (`libTitle()`), y el recorte del título se calcula
con ese ancho (`6,4 px` por carácter). «Puerta de transmisión» se salía por el
borde derecho de una caja de 92 px; ahora la caja mide 154 y cabe entera, con el
tope de siempre en 158.

**Comprobado en Chrome** (`node tools/t-lib-wiring.cjs`): 13 piezas en el grupo
Cableado y en el orden de Logisim, 13 con dibujo propio, 13 colocadas en el
lienzo con su símbolo; el POR se lee en una sonda cableada a su salida —1 al
encender, 0 tras Paso, 1 tras Reiniciar—; la resistencia de pull deja pasar un
0 sujeto y sube a 1 la entrada al aire; 0 errores de consola.

### 4.11 Tres lenguas, y la paridad con Logisim donde se notaba (22 oct 2026)

**Japonés.** `js/i18n-ja.js` trae las **1123 claves** del diccionario. La clave
sigue siendo la frase en español y `DICT.es` es la identidad, así que un tercer
idioma es un objeto más: `LANGS` gana `{ id: 'ja', label: '日本語' }`, `initI18n()`
pone `<html lang="ja">` y `lookup()` **cae al inglés** si a ese idioma le falta
una clave — mejor media interfaz en inglés que media en español crudo.

Dos detalles de tipografía que hubo que resolver: en la paleta, dos columnas
dejaban los nombres en «バスス…», así que con `html[lang="ja"]` la rejilla pasa a
**una columna** (como el árbol de componentes de Logisim); y las etiquetas de tres
letras (`CON`, `MÍN`) se sacan ahora del nombre **ya traducido**, no del español.

**Lo que estaba sin traducir y no se veía.** El test de i18n sólo mira las claves
que el código pide con `t('…')`; lo que viene de datos se le escapa. La sonda
`tools/t-i18n-scan.cjs` abre las siete páginas en Chrome y busca en el DOM lo que
siga en otro idioma. Encontró:

- **42 etiquetas de pieza sin clave** (`RAM de dos puertos`, `Matriz de puntos`,
  las 17 de coma flotante, las categorías `TTL` y `Coma flotante`…): en inglés
  salían en español.
- **los títulos de los 117 integrados** del desplegable, que se montaban
  concatenados (`74LS00 · Cuádruple NAND…`) y por eso no había forma de traducir
  la frase entera: ahora se traduce el título y se concatena después.
- **11 atributos `title`** del entorno digital (`Fijar el circuito…`, `Un paso del
  reloj del esquemático`…) y dos `aria-label`.
- **«Let's build»** en la portada, que en español se quedaba en inglés: ahora el
  botón dice «Empezar» (clave en español, se traduce a los tres idiomas).

**Paridad con Logisim donde se notaba** (`docs/FALTA-PARA-LOGISIM.md` §4):

- **Disparo por flanco.** Biestables D/T/JK/SR, registro, contador y registro de
  desplazamiento llevan `trigger: 'subida' | 'bajada'`, como el «Trigger» de
  Logisim. Lo decide `edgeOf()` en `lib.js`, y lo consultan los dos motores
  (`advance()` del plano y la fase 2 de `settle()` de la placa), así que el
  esquemático y el montaje no pueden discrepar.
- **Rotaciones del desplazador.** Faltaban `rotar izquierda` y `rotar derecha` (lo
  que sale por un lado entra por el otro); con ellas el `shifter` tiene los cinco
  modos de Logisim.

**Comprobado:** `lib.test.js` 30 → **32** (rotación con vuelta incluida y flanco
de bajada), `i18n.test.js` 6 → **8** (cobertura del japonés y marcadores), y
`t-i18n-scan.cjs` en los tres idiomas: 0 textos en otro idioma (los 24 que
quedaban en español son «reset» dentro de nombres de integrados).

### 4.12 La placa como fuente: montar en el 2D y que salgan el plano y la tabla (23 oct 2026)

Hasta aquí el camino era de ida: tabla → esquemático → placa. El 097 hace lo
contrario y es lo que faltaba: **se construye sobre la placa** y el programa te
enseña la lógica que has montado. Ya está, en los dos sentidos.

**De la placa al plano y a la tabla** (`js/digital/lab/tocircuit.js`). Botón
**«La placa manda»** en la barra del 2D/3D. Con él encendido, cada cambio
eléctrico del montaje —cable tendido, integrado puesto, pieza borrada— rehace el
esquemático desde la placa:

- cada interruptor o pulsador pasa a ser una entrada **A, B, C…** (y se le apunta
  el nombre en la placa, que es lo que lee `checkLab`);
- cada LED, una salida **Y0, Y1…**;
- cada integrado, su símbolo, con las mismas patas y enlazado (`link`) para que
  `syncChips` no monte una copia;
- cada red de la placa, cables en estrella desde la pata que manda a cada pata
  que escucha (en el plano sólo se une salida con entrada: una red de tres patas
  son dos cables, no uno);
- VCC y GND no se dibujan: en el esquemático la alimentación es implícita.

De ahí sale la tabla sola (`syncTableFromCircuit()`), porque el circuito ya tiene
sus entradas y salidas. Lo que no se puede llevar se dice: `labToCircuit()`
devuelve `notes` con las redes sin dueño (dos entradas unidas, nada que las
mande) y los cortocircuitos (dos salidas peleando).

**Comprobado en Chrome** (`node tools/t-lab-drives.cjs`): hoja en blanco, «La
placa manda», un 7408, dos interruptores y un LED; tres cables pata a pata; el
esquemático queda con **1 integrado, A y B, Y0 y 3 cables**, y la tabla sale
**4 filas con la columna de Y = 0, 0, 0, 1** — la AND. 0 errores de consola.

**El camino de ida, verificado pata a pata** (`tests/table-to-board.test.js`): la
tabla de una AND → esquemático con la compuerta → placa con un **7408** y sus
patas **1 y 2 de entrada, 3 de salida**, cada una en su red (la de A, la de B y
la de Y0). También: dos AND comparten un 7408 (patas 1, 2, 4 y 5), la NOR de 3 se
monta con 7432 + 7404, y `chipForGate()` manda cada compuerta a su integrado
(AND→7408, OR→7432, NOT→7404, NAND→7400/7410, XOR→7486).

**Dos trampas de índices, para no repetirlas:** la pata `p` de la placa es la
pata `p−1` del plano (el esquemático cuenta desde 0), y en una compuerta la
salida es la pata `nIns`, no la 0 — las entradas son `0..nIns−1`.

### 4.13 Bancos de ocho y zoom por zona en la placa (23 oct 2026)

Lo que quedaba abierto del 097 no era lógica, era **de uso**: montar un contador
de 4 bits costaba ocho clics y ocho nombres, y para mirar una pata había que dar
vueltas a la rueda acertando el punto. Las dos cosas están cerradas.

**Bancos de ocho.** `#btnAddSwBank` y `#btnAddLedBank` (y sus gemelos `…3` del
3D) añaden **ocho piezas de verdad** de una vez, con un solo paso de deshacer:
cada interruptor conserva su pata, su nombre y su cable, así que se cablean una a
una como en el 097 y el guardado no necesita saber nada nuevo. `addBank()` en
`app.js`; `addPart('sw8' | 'led8')`.

**La tira, que era el problema de fondo.** Las piezas van fuera de la placa, en
una columna a la izquierda (interruptores) y otra a la derecha (LED). Se
apilaban a paso fijo de 44, así que **a partir de la sexta se salían del
lienzo**: no se veían ni se podían pulsar. Ahora el reparto lo hace
`stripSlots(count, boardH)` (`board.js`):

- con tres piezas el reparto es el de siempre — 46, 90, 134 y caja de 34;
- con ocho el paso se aprieta a ~29 y la caja a ~25, y la octava **cabe**;
- el paso nunca baja de 28 (por debajo la caja no se lee) y, si aun así no
  caben, `stripBottom()` hace crecer el lienzo de las dos vistas;
- en el 3D el fondo de la caja sigue el paso (`depth`), o una caja de 34 se
  comería a la siguiente; y el encuadre llega hasta la última pieza.

En el 2D, una caja apretada pone el nombre en 9,5 px, arrima la palanca al borde
y se calla el 0/1 (ya lo dice la palanca). Un LED apretado lleva su nombre al
lado, no debajo, que es donde se pisaría con el siguiente.

**Zoom por zona en el 2D y el 3D.** El mismo gesto de la lupa del esquemático:
se enciende el botón `#btnZoom2d` / `#btnZoom3d`, se arrastra un recuadro y la
vista se queda con lo que hay dentro. Se apaga solo al soltar, y con `Escape`.

- **2D**: el recuadro es un `<rect class="d2-zone">` dentro del SVG, con
  `vector-effect` para que el trazo no engorde al acercarse. La caja se ajusta a
  la proporción del hueco antes de fijar el `viewBox`, o quedan franjas.
- **3D**: no hay `viewBox` que recortar. El recuadro es una capa HTML
  (`.d3-zone`) y al soltarlo se busca su centro sobre el plano de la placa con un
  rayo, se lleva ahí el objetivo de la órbita y se acerca la cámara en la
  proporción del recuadro. La órbita se apaga mientras se arrastra, o
  `OrbitControls` se come el gesto. «Encuadrar» devuelve la vista de siempre.

**Deshacer en el 3D, con sonda.** El historial es del modelo, así que ya valía en
el 3D, pero no había nada que lo midiera: añadir un interruptor en el 3D y
deshacer devuelve la tira a como estaba, y rehacer lo vuelve a poner.

**Verificación.** `tests/board-layout.test.js` (8 comprobaciones, sin navegador):
el reparto de 3/8/16 piezas, que ninguna caja se come a otra, que el paso no baja
de 28, que un banco de ocho llega repartido y que no inventa integrados ni cables.
`tools/t-audit-features.cjs` (**31 comprobaciones** en Chrome, contra el árbol y
contra `dist/`): recorre una por una las diez ausencias de §4.7 —deshacer y
rehacer, niveles de pata, resaltado de red, copiar/pegar, girar, cuatro
exportaciones, filtro, osciloscopio con traza, three.js local, 9 variables y 7
salidas, subcircuitos— y añade los bancos, el reparto de la tira y el zoom por
zona de las dos vistas. Las suites suben a **19** (274 comprobaciones).

### 4.14 Lo que estaba a medias: piezas mudas, fuentes, duplicados y el 3D a la par (24 oct 2026)

Cinco cosas de la lista de deuda, cerradas y medidas.

**Las tres piezas mudas ya no lo son.** `buzzer`, `twopinled` y `matrix` se
colocaban y no hacían nada: no tenían dibujo propio y el zumbador no tenía voz.

- `js/digital/audio.js` (nuevo): una voz por zumbador. Onda cuadrada a 440 Hz,
  ganancia 0,09 con rampa de 12 ms (`setTargetAtTime`, no un salto, que hace
  «clic»), y **sólo suena si la red existe y vale 1**. El `AudioContext` se crea
  al primer gesto (`pointerdown`/`keydown` en captura) porque los navegadores no
  dejan sonar antes; el botón `#btnSound` de la barra de estado lo apaga y
  enciende, y se recuerda en `wireboard.sound.v1`.
- `VIS_BAND = 26` en `circuit.js`: la caja de una pieza con dibujo crece por
  debajo de sus patas, que es lo que hacía que el zumbador se saliera del
  símbolo. `matrixBand()` (30..88 px según filas) y `matrixCells()` viven en
  `lib.js` **sin DOM**, para poder probarlas en Node: agrupan en 16×16 lo que
  tenga más de 16 filas o columnas y devuelven la rejilla con su brillo.
- `schematic-editor.js` pinta el cono con dos ondas (`buzzerMarkup`), el LED de
  dos patas con sus rayos y la matriz con un punto por celda encendida
  (`fill-opacity .13` en las apagadas, que sin eso salía un rectángulo negro).

**Fuera `fonts.googleapis.com`.** `tools/fetch-fonts.mjs` bajó las ocho `woff2`
latinas (176,6 KB) a `vendor/fonts/` y escribió `css/fonts.css` con sus
`@font-face`; las siete páginas lo enlazan. `tools/t-fonts.cjs` abre cada página
y comprueba dos cosas: **0 peticiones fuera** del proyecto y las **7 familias
cargadas**. Se fuerza `document.fonts.load()` porque `check()` miente con las
caras que aún no se han usado.

**El simulador analógico tiene suite.** `tests/sim.test.js` (13 comprobaciones)
es la primera que toca `js/sim/`: divisor, LED con su resistencia, interruptor
abierto y cerrado, y el brillo. Aquí se aprendió que `solver.js` escala
`glow = min(1.35, i/0.02)`: el umbral de «luce» es 0,3, no 0,5, y un LED con
4,7 kΩ tiene que lucir **menos** que uno con 1 kΩ.

**Los duplicados, contados de verdad.** `tools/dup-report.cjs` inventaría lo que
el 3D inline y `js/protoboard/` tenían repetido: eran **18 nombres**, no 15. Se
unificaron las constantes de MCU en `js/mcu-pins.js` (un solo sitio, del que
también come `editor/components.js`) y el 3D pasó a **importar**
`boardLayout`, `boardPad`, `getStoredNetlist`, `isSourceType` e
`isExternalType` en vez de copiarlos. Quedan **13**, cada uno con su razón
escrita en el propio informe (`--check` falla si aparece una copia nueva sin
explicar).

**La minimización aproximada se avisa.** `qm.js` ya devolvía `exact: false`
cuando el producto de Petrick se pasa de `CHART_BUDGET`, pero sólo lo decía la
tabla. Ahora también: el mensaje de «Generar circuito», la barra de estado
(`{n} salidas en forma aproximada`) y el panel de ecuaciones. `fromTable()` toma
un array de notas y `translateTable`/`translateExpr` devuelven `exact`.

**Y el 3D, a la par del 2D.** Faltaba lo que sí tenía el 2D: girar, duplicar,
ordenar, exportar y **el resaltado de red**.

- `#btnRot3`, `#btnDup3` y `#btnTidy3` llaman a las mismas funciones que sus
  gemelos del 2D (`rotateChip`, `duplicateChip`, `tidyBoard`), porque el montaje
  es el mismo. `tidyBoard()` salió del manejador para poder compartirse.
- `#btnBoard3Png` descarga `montaje-3d.png`. El 3D no es un SVG, así que no vale
  `exportSvgFile`: `view3d.snapshot()` repinta y lee el lienzo. Para eso el
  `WebGLRenderer` se crea con `preserveDrawingBuffer: true` (sin él el búfer se
  vacía al acabar el fotograma y la foto sale en blanco).
- **Resaltado de red en el 3D**: las patas de la red señalada llevan un aro cian
  tumbado sobre el agujero, los cables de esa red engordan y se encienden, y las
  piezas de la tira llevan su aro. Es el mismo `#00b8d4` del 2D y del plano.
  **Y aquí apareció un fallo de verdad**: `setView('3d')` dibujaba con
  `{ selectedChip, selectedWire }` y se dejaba `highlightNet` fuera, así que el
  resaltado se perdía al cambiar de pestaña. Ahora las dos llamadas lo pasan.

**Verificación.** `tests/mute-parts.test.js` (12), `tests/export.test.js` (6,
formato exacto del CSV: BOM, CRLF y columna vacía para un canal sin muestras),
`tests/sim.test.js` (13) y `tools/t-3d-parity.cjs`, que mide el resaltado
**contando píxeles cian en el lienzo WebGL** (0 sin señalar, 17 con la pata 1
señalada), comprueba los cuatro botones nuevos, la descarga del PNG por su firma
y tamaño, y que los tres mensajes salen. Las suites suben a **23** (333
comprobaciones) —hoy **25** (369), tras §4.15—.

**Y las 117 piezas, una por una.** `tests/catalog-all.test.js` (9, nuevo) pasa
cada integrado por el banco con entradas al azar —no revienta, devuelve 0/1, no
escribe en alimentación ni en patas que no declaró—, comprueba que el símbolo
dibuja todas sus patas sin solaparlas, que símbolo y DIP miden lo mismo, que los
57 secuenciales aguantan 24 pasos con estado serializable y que **las 117 se
pueden colocar** (todas están en un grupo de la paleta). De paso destapó una
inconsistencia de verdad: el **7447 y el 74247 escriben la pata 4 (BI/RBO)**,
que el símbolo dibuja como entrada. Es correcto —en el chip de verdad es
bidireccional— pero ahora está declarado (`def.bidi`) y comprobado, en vez de
escondido.

### 4.15 Paridad con Logisim: lo que faltaba de verdad (24 oct 2026)

Con `docs/FALTA-PARA-LOGISIM.md` en la mano —el inventario medido, no de
memoria— se cerró todo lo que aquella lista tenía por valor. Lo que sigue es lo
que se hizo, por qué se hizo así y **qué prueba lo comprueba**.

**La biblioteca, al 100 %.** Faltaban las dos piezas de BFH. `bintobcd` es el
doble dabble de toda la vida: parte el binario en grupos de cuatro bits y corrige
cada grupo con el +3 cuando pasa de 4, de la cifra más significativa a la menos
(`bcdDigitsFor(bits)` decide cuántas cifras hacen falta: ⌈bits/3⌉, que es lo que
ocupa el valor máximo en decimal). `bcd7` es el decodificador de siete segmentos
como pieza de biblioteca, con el atributo **activo bajo** de Logisim; la tabla
`BCD_SEGMENTS` es la del datasheet y el 7447 del catálogo dice lo mismo, que es la
mejor prueba cruzada que hay.

**Contador: valor máximo y acción al llegar.** `counterMax(comp)` devuelve el
tope (con `max = −1` o vacío, todo el ancho) y `next` lo respeta. Las cuatro
acciones de Logisim están: `envolver` (vuelve a 0), `parar` (se queda en el tope),
`seguir` (da la vuelta al ancho completo, que es lo que hace un contador normal) y
`cargar` (vuelve al valor de carga). Con eso un contador de décadas es `max = 9`
sin añadir una sola compuerta, que era justo el motivo de tener el atributo.

**Reloj: ciclo de trabajo y fase.** `clockTiming(comp)` devuelve `{hz, duty,
period, high, low}` y `clockPhaseStart(comp)` el desfase inicial. El motor de la
placa (`tickClocks`) ya no reparte el periodo en dos mitades iguales: acumula por
semiperiodo, y el primer `tick` arranca con el desfase pedido. Un reloj con
`duty = 0,25` produce un pulso corto de verdad, no un cuadrado.

**Divisor de bus: «Bit X in» y sentido.** `bits` acepta `0;1;2-3` (grupos
separados por `;`, rangos con `-`, y el orden manda: el grupo 0 es el menos
significativo de la salida). `splitterGroups()` lo parsea y ordena —máximo 16
grupos— y `splitterWidth()` da el ancho total. El sentido (`salida`/`entrada`)
**no renombra las patas**: `E` y `S0..Sn` se quedan donde estaban, así que dar la
vuelta al divisor no rompe los cables ya dibujados. En modo entrada, `eval` funde
los grupos desplazándolos a su sitio y OR-eando: es el merge de Logisim.

**Valor de red: «Z» y «E».** El motor sigue en 0/1 a propósito (un TTL no tiene
tercer estado en una red con dueño), pero `settle()` ahora deja en el laboratorio
`lab.conflicts` y `lab.floats`, y `netState(lab, net)` los traduce a la vista:
`E` donde dos salidas se pelean, `Z` en una red con dos o más patas y ningún
driver. El plano pinta el cable en rojo con una «E» encima, la sonda dice `Z`, y
el panel cuenta las redes. Que el motor no cambia lo comprueba una prueba: todos
los valores de `lab.values` siguen siendo 0 o 1 aunque haya conflicto.

**Cables con varios quiebros.** `wire.pts` es una lista de esquinas; sin ella,
todo sigue como antes (`bendX`, un solo codo), así que los circuitos guardados
abren igual. El trazado se genera con `wirePath()` (`M … H V H V …`) y las
esquinas se ordenan por x para que el cable no se cruce a sí mismo.

Aquí hubo que aprender algo del navegador: **el `dblclick` no sirve** para estos
gestos. El primer clic selecciona y vuelve a pintar el SVG, el nodo que recibió
ese clic desaparece, y el navegador ya no emite `dblclick` (necesita el mismo
destino dos veces). Se comprobó con una sonda: un `dblclick` sintético sí añadía
el quiebro, el ratón de verdad no. La solución es contar **dos pulsaciones**
(`pointerdown`) sobre el mismo cable en 400 ms y a menos de 8 px
(`lastWireDown`), y hacer lo mismo con las bolitas de los quiebros
(`lastBendDown`), porque soltar una bolita también repinta. `bendHandledAt` evita
que el `dblclick` que llega detrás —si llega— borre la bolita recién nacida.

**Vectores de prueba (`js/digital/vectors.js`, nuevo).** Es el «Test Vector» de
Logisim, y el módulo no toca el DOM para poder probarse en Node:
`vectorsFromTable` saca los estímulos de la tabla (el índice de fila da las
entradas, MSB = A), `tableFromVectors` hace el camino de vuelta —y devuelve
`null` si la tabla está incompleta o tiene filas repetidas, para que un ejercicio
a medias no «pase»—, `parseVectors` lee `x`/`-`/`?` como «da igual», hex `0x..`,
comentarios `#` y `//` y separadores `->`/`=>`/`=`, con el error por línea, y
`runVectors` ejecuta y devuelve `{total, passed, failed, ok, results}`. Una
entrada de bus se lee **entera**, no como máscara: era el fallo que tenía la
primera versión.

**Simular en continuo desde el plano.** `#btnRunSch` es el hermano de `#btnStepSch`
y arranca un `startRun(600)` que, en la vista `sch`, hace `pulseClock` y
`sampleScopes` en vez de mover la placa. Es el «Simulate» de Logisim: ver el
circuito latir sin pulsar «Paso» cincuenta veces.

**Registro y estadísticas.** `logEvent()` guarda hasta `LOG_MAX = 40` líneas con
hora (`setStatus` ya pasa por ahí, así que sale todo lo que la barra de estado
dice) y el panel del esquemático añade `Redes` y `Profundidad`. `circuitDepth(c)`
en `circuit.js` mide la profundidad recursivamente sobre las redes de entrada, con
una pila para no colgarse en un circuito realimentado.

**Buscador en la paleta.** Un `input#palSearch` fijo arriba de la paleta filtra
por `data-search` (nombre, clave y grupo) sin repintar la lista entera. Con 117
integrados y 89 piezas era la diferencia entre encontrar el 74181 y bajar
scrolleando.

**Verificación.** Dos suites nuevas: `tests/logisim-parity.test.js` (26) y
`tests/vectors.test.js` (10). La primera recorre **los 256 valores** de `bintobcd`
contra la conversión decimal, la tabla de segmentos del 7447, las cuatro acciones
del contador, los dos semiperiodos del reloj con `duty`, el mapa de bits del
divisor y el merge, y que una red en conflicto se vea `E` sin que el motor deje
de dar 0/1. En navegador, `tools/t-logisim-parity.cjs` (19 comprobaciones) prueba
los gestos de verdad: el buscador filtra, los atributos nuevos salen en el panel,
el mapa de bits cambia las patas, los ocho vectores de una tabla de 3 variables
pasan contra el circuito generado, «Simular» enciende y apaga, el doble clic pone
y quita el quiebro, el grupo BFH está en la paleta y **no hay un solo error de
consola**. Las suites suben a **25** (369 comprobaciones).

### 4.16 El display en 3D, el encuadre y el texto libre (24 oct 2026)

Tres cosas que se veían mal en pantalla y una herramienta que faltaba.

**El display se duplicaba.** Al llevar el 7447 con su display al plano, la
placa acababa con **dos** visualizadores: el de verdad (`kind:'display'`, la
pieza que se cablea pata a pata) y una copia con forma de integrado, porque
`syncModules()` veía el `segdisp` del esquemático como un módulo más y no
encontraba ningún `module` enlazado con él. La tabla leía el que no era. Ahora
`syncModules()` trata el `segdisp` aparte: busca el `display` enlazado y, si no
lo hay, monta uno —nunca un módulo—; y el barrido de bajas también mira los
`display` con enlace, para que borrar el display del plano lo quite de la placa.
El `M2 · Display 7 segmentos` de la lista de integrados ya no existe.

**El encuadre del 3D.** `frame()` sólo movía la cámara en distancia. Visto en
diagonal, la esquina cercana de la placa se proyecta mucho más grande que la
lejana: al acercarse hasta que esa esquina tocaba el borde, el resto del montaje
se quedaba pequeño y arrimado a una esquina del lienzo (en las capturas, la
placa ocupaba un tercio del ancho). Ahora el encuadre se resuelve en dos pasos
—centrar y escalar—: se proyectan las ocho esquinas, se mueve el objetivo hasta
que el centro del montaje cae en el centro de la pantalla y luego se acerca o se
aleja hasta llenarla. El objetivo se desplaza **sobre el plano de la placa**
(y=0) y no en vertical, o la órbita giraría alrededor de un punto flotando en el
aire. Medido en la sonda: el montaje ocupa más del 60 % del ancho y queda
centrado a menos del 14 %.

**`view3d.stats()`.** El 3D es WebGL: no hay DOM que consultar para saber si un
display está encendido o si un integrado llegó a la escena. La vista publica un
recuento de lo dibujado (integrados, módulos, displays, LED encendidos,
segmentos encendidos y apagados, cables y piezas) y las sondas preguntan ahí en
vez de mirar píxeles a ojo. `window.__bw3d` es ese handle, de sólo lectura.

**Texto libre (la herramienta de texto de Logisim).** Pieza `note` de la
biblioteca: no tiene patas, no evalúa nada y **no baja a la placa**
(`PLANO_ONLY`). Se coloca desde la paleta, se escribe en el panel de
propiedades (`text`) y el cuerpo de letra es un parámetro (`size`, 8–28). Su
caja se mide por el texto y respeta los saltos de línea, así que la selección y
el arrastre cogen lo que se ve. Va en el grupo «Cableado», al final, con su
propio icono: en Logisim vive en «Base», pero aquí no hay grupo «Base» y una
nota es una ayuda de dibujo más, como el túnel o la sonda.

**Verificación.** `tests/board-views.test.js` (16) comprueba, para **los 117
integrados**, que tienen definición de patas, que son DIP de patas pares, que el
ancho en columnas es la mitad de las patas, que llegan a la vista con su cuerpo
—la vista salta en silencio un integrado sin definición— y que ninguna pata cae
en el agujero de otra; más el display (siete trazos, ocho patas en sitios
distintos, `activeLow` en los dos sentidos) y todos los módulos de biblioteca con
sus patas de verdad. `tools/t-board-views.cjs` sube a 16 comprobaciones en
navegador, incluidos los cinco segmentos del 5 en el 3D y que **se ven en
pantalla** (píxeles del rojo del segmento, no sólo mallas en la escena).
`tools/t-note.cjs` (12) recorre el texto libre entero: paleta, colocación,
edición, tamaño, que no tiene patas, que se guarda y que sigue ahí al recargar.
Las suites suben a **27** (866 comprobaciones).

### 4.17 Guía de montaje del entorno digital (24 oct 2026)

El traductor analógico tenía guía paso a paso desde el principio
(`js/protoboard/assembly-guide.js`): primero las piezas, después los cables, y el
lienzo enseña lo que toca. El entorno digital no la tenía, y es justo lo que
falta cuando el circuito sale de una tabla y el usuario no lo ha dibujado él:
«¿y ahora qué conecto?».

**Los pasos se deducen, no se escriben** (`js/digital/guide.js`). `buildGuide(lab)`
recorre el montaje y produce la lista en el orden de un montaje de verdad:

1. los **integrados** —el más ancho primero, para que quepa y no haya que
   desmontar nada— con su columna y las que ocupa;
2. las **piezas de las tiras**: interruptores, pulsadores, reloj, VCC, GND, LED
   y visualizadores;
3. los **cables, red por red**: «Cablea pata 7 (BI) (74LS47) con A (Interruptor
   A)», y si la red tiene más de dos patas lo dice;
4. una **comprobación final** contra la tabla.

Como la lista sale del montaje, no puede quedarse desfasada: añadir una pieza o
tender un cable la cambia en el mismo repintado. Un integrado ancho va primero
porque el reparto lo permite: el 74181 ocupa 12 columnas y colocarlo el último
suele obligar a mover los demás.

**Las patas se nombran como el datasheet.** `pinLabel()` lee `pinNames` del
catálogo —que va indexado por **número de pata**, no por posición: buscar
`names[pin-1]` devolvía la pata de al lado, y eso lo cazó `tests/guide.test.js`—,
así que un cable dice «pata 7 (BI)» y no «pata 7». En el visualizador nombra el
segmento (`pata 3 (c)`, `pata 8 (dp)`); en un interruptor o un LED, su nombre.

**El panel va en la columna derecha**, como una sección más de `#side`, y no
flotando sobre la placa: flotando tapaba justo la tira de interruptores y las
primeras columnas, que es donde manda poner las piezas (se vio en la primera
captura). Con la guía abierta la columna se ensancha a 336 px
(`.dig-body.guide-open`) y la sección se queda pegada arriba con `sticky`, para
no perderla al bajar a mirar los integrados.

**Qué enciende cada paso.** El paso actual resalta **una sola cosa**, con el
mismo mecanismo que ya usaba el cableado:

- un paso de cable pone su red en `S.guideNet`, y `highlightNet()` la devuelve:
  el 2D la pinta entera en cian y el 3D enciende sus cables y sus patas;
- un paso de colocación marca el integrado (`S.selChip`), que las dos vistas ya
  saben dibujar como seleccionado;
- un paso de pieza de tira enciende la red de su terminal, que es el aro cian
  que ya usaba el resaltado.

La guía manda sobre el cable seleccionado pero **no** sobre `pendingPin`: si el
usuario está a medio cablear, lo que manda es lo que está haciendo.

**Verificación.** `tests/guide.test.js` (13) comprueba el orden de los pasos, que
cada cable del montaje sea exactamente un paso y con su red, que los anchos vayan
primero, cómo se llaman las patas (con la pata 1 y la 3 del 7408, que es donde
se ve el desfase de uno), el contador y el 7447 con su display (11 cables, 5
piezas, 1 integrado). `tools/t-guide.cjs` (17) lo prueba en navegador: el botón
abre el panel, los pasos son los mismos que calcula el módulo, «Siguiente» y
«Anterior» avanzan, la red del paso se enciende en el 2D (píxeles del cian
`#00b8d4`), pulsar un paso salta a él, la misma guía sale en el 3D y cerrar
apaga el resaltado. Las suites suben a **28** (879 comprobaciones).

### 4.18 El 2D y el 3D como CRUMB: ayuda al montaje y punto de vista (24 oct 2026)

CRUMB es la referencia de cómo se siente montar en 3D: el agujero de debajo del
ratón se ilumina, el cable sale «de goma» siguiendo el puntero, pasar por un
cable enciende su red y se puede mirar la placa desde arriba para contar
columnas. Faltaban las cuatro cosas, y en el 2D faltaban tres.

**El agujero bajo el puntero se marca** (`nearestHole()` en `view3d.js`,
`holeAt()` + `holePoint()` en `view2d.js`). En el 2D es un `<circle>` de 8,5
unidades en una capa `<g class="d2-hover">` que va **por encima de todo y con
`pointer-events:none`**: si la capa recibiera clics, el aro taparía justo el
agujero que está señalando. En el 3D es un toro tumbado sobre la placa, resuelto
por rayo contra el plano `y=0` y buscando la fila o el riel más cercano en
profundidad. El radio de captura es el mismo en las dos vistas —0,62 pasos— para
que no haya tierra de nadie entre dos agujeros.

Los dos objetos de ayuda del 3D viven en un grupo colgado de la **escena** y no
de `root`: `clear()` vacía `root` en cada repintado y estos son de la vista, no
del modelo. `dispose()` los apaga a mano porque `clear()` no los alcanza.

**El cable de goma** sale del primer extremo elegido hasta ese agujero. En el 2D
es un `<path class="d2-rubber">` discontinuo en el cian del resaltado; en el 3D,
una `THREE.Line` con `LineDashedMaterial` cuyos 26 puntos se reescriben en cada
movimiento (recalcular `computeLineDistances()` es obligatorio: los guiones se
miden en distancia recorrida y si no se recalcula la goma parece un cable sólido
mal pintado). El color del aro cambia: blanco si sólo se mira, cian si hay un
cable a medias.

**Quién sabe que hay un cable a medias.** El 3D no tenía ni idea: el primer
extremo vivía en `S.pendingPin` y sólo el 2D lo recibía con `setCableFrom()`.
Ahora `renderViews()` se lo pasa también al 3D. Se sincroniza **ahí** y no en
cada sitio que pone `pendingPin` a `null` —hay media docena de caminos: borrar,
deshacer, cambiar de entorno…— porque basta con que uno se olvide para que el 3D
se quede con una goma colgando.

**Punto de vista** (`setView()` en `view3d.js` + el desplegable `#view3Sel`):
diagonal, arriba, frente y lado. Orbitar a mano nunca deja la cámara
exactamente vertical, y en la vertical el montaje se lee igual que el 2D, que es
para lo que se quiere. La vista «arriba» **no** es `(0,1,0)`: con la mirada
paralela al vector «arriba» de la cámara, `lookAt` construye una base degenerada
y el montaje salía torcido, como mirado desde el suelo. Un 5 % de inclinación
(2,9°) se lee como un plano cenital y la base queda bien definida.

**Los cables alimentados se encienden por dentro** (`emissive` del color del
cable, intensidad 0,22). Antes un cable con 1 y uno muerto se diferenciaban sólo
en un pelo de grosor.

**Pasar el ratón por un cable enciende su red entera**, en las dos vistas. Es lo
que hace falta para seguir un cable entre dos patas de un integrado negro, y no
se hace repintando: en el 2D cada cable lleva `data-net` y se le pone o se le
quita la clase `.d2-wire.hl` (una regla CSS gana siempre a un atributo de
presentación, así que el cian y el grosor entran sin `!important`); en el 3D se
cambia el color del material del tubo y se devuelve al apagar, guardando el
color y el `emissive` de partida en `userData`. Repintar la placa por cada cable
que toca el puntero costaría más que el dibujo entero.

**Trampa que costó un rato:** el desplegable de vista llevaba `class="speed-sel"`
y esa clase es el gancho que usa la velocidad de simulación
(`document.querySelectorAll('.speed-sel')`): al cambiar la velocidad, el bucle
hacía `other.value = '600'` sobre **todos** los `.speed-sel`, y el de vista se
quedaba con `selectedIndex = -1` y en blanco. El estilo lo da `.sim-pick select`;
la clase no hacía falta.

**Verificación.** `tools/t-crumb.cjs` (25): el 2D publica `hoverInfo()`, el aro
aparece sobre el agujero 6-e y sobre un riel, elegir una pata deja la marca,
mover el ratón dibuja la goma hasta el agujero 14-h, pasar por un cable enciende
**todos** los de esa red y ni uno más, salir del lienzo lo apaga, el 3D señala su
agujero por rayo, `pinScreen()` proyecta una pata y `wireScreen()` el punto medio
de un cable para poder pincharlos, la goma sale también en el 3D, las cuatro
vistas se aplican y una inventada no, y desde arriba la caja de lo dibujado
tiene proporción > 2,5 —plano, no escorzo—. Además `window.__bw2d` se publica
como `window.__bw3d` para que las sondas puedan preguntar qué se está señalando.

### 4.19 Girar y voltear en el plano, y la revisión de los símbolos (24 oct 2026)

Era el último gesto de Logisim que faltaba: sin rotación, cambiar de lado las
entradas de una pieza obligaba a borrarla y volver a dibujarla.

**El modelo** (`circuit.js`) guarda dos cosas y nada más: `comp.rot`
(0/90/180/270) y `comp.mirror` (`null`, `'h'`, `'v'` o `'hv'`). `comp.x`/`comp.y`
es siempre la esquina de la caja **ya girada**, así que arrastrar, seleccionar,
`compAt`, `circuitBounds` y el encuadre no cambian una línea.

- `pinLocal(comp, i)` da el punto de la pata **sin girar**; `placePoint` aplica
  espejo y después giro alrededor del centro de la caja; `pinPoint` es la suma de
  las dos. Con eso la simulación, el netlist y el 2D heredan el giro sin saber
  que existe.
- `compBox` cambia ancho por alto en 90° y 270°.
- `rotateComp` conserva el **centro** (recoloca la esquina, que al cambiar de
  proporción ya no vale) y `flipComp` enciende o apaga un eje; `H` seguido de `V`
  es media vuelta, como en Logisim.

**El dibujo** no sabe girar: `schematic-editor.js` construye una copia
(`visualComp`) con el origen donde iría la pieza sin girar y envuelve el
resultado en un `transform` (`withTurn`). El orden del transform —espejo y
después giro— es el mismo que el de `placePoint`; si se cambian en un sitio y no
en el otro, los cables se separan de las patas. Eso lo vigila una prueba que
compara las dos cuentas.

Teclas `R` / `Mayús+R` / `H` / `V` y botones «Girar», «Espejar H», «Espejar V».
El giro viaja en el guardado y en el historial porque son propiedades de la
pieza.

> **Trampa corregida de paso:** `duplicateSelection` avisaba del cambio *antes*
> de clonar, así que la copia no entraba ni en el historial ni en el guardado.
> Ahora `onChange` va después de mutar, en las dos.

**Los símbolos** (`chip-symbols.js`). Tres arreglos que se ven:

1. **La caja mide lo que pide su contenido.** Antes todas medían 176 px y el
   dibujo del centro quedaba escorado a la izquierda, porque la columna del medio
   empezaba donde acababan los nombres y no en el centro. Ahora el ancho es el
   mayor de cuatro mínimos (nombres a la izquierda, a la derecha, dibujo y
   cabecera) y el sobrante se reparte a los dos lados.
2. **Silueta propia para la ALU y el contador**: escudo con punta abajo y
   rectángulo con escalón, en vez del bloque redondeado con sigla.
3. **Burbuja de nivel bajo** en la boca de la pata, como Logisim. Sólo para
   CLR, LOAD, MR y OE —30 patas—, porque una burbuja de más es un dato falso en
   un catálogo que se coteja con el datasheet; el resto pide un `activeLow`
   explícito por integrado.

Y un fallo de dibujo que apareció al estrechar las cajas: el arco de una
compuerta AND tenía de radio media altura, así que en el **74133** (trece
entradas, 202 px de alto) el semicírculo se salía por la derecha. El radio se
acota ahora a lo que queda de ancho y, si no llega, el arco se dibuja elíptico.

**Verificación.** `tests/rotate.test.js` (16): identidad sin giro, el centro se
conserva, ancho por alto, cuatro giros vuelven al punto exacto, el espejo cruza
el eje, `H`+`V` = 180°, `placePoint` y el transform coinciden en las 12
combinaciones, **el mismo circuito girado da la misma tabla** y las 117 piezas
giran sin perder ni solapar una pata. En navegador, `tools/t-rotate.cjs` (16):
teclas, botones, `transform` real en el DOM, y el giro en el guardado.
`tools/audit-symbols.mjs` da además las cifras de fidelidad (familias con forma
propia, patas con burbuja, piezas que se dibujan igual dentro de su familia) y
`bench/sym-grid.html` pinta los 117 símbolos de un vistazo para compararlos con
Logisim.

### 4.20 El divisor de bus con rejilla, las 18 siluetas y la RAM con línea (24 oct 2026)

**El divisor de bus tenía un campo de texto y ahora tiene una rejilla.** El
reparto se escribía a mano (`0;1;2-3`), funcionaba y estaba probado, pero era lo
único del programa que había que explicar en la documentación en vez de en la
pantalla. Ahora `splitterEditor()` pinta una fila por rama con su **bit** de
entrada y su **ancho**, un botón para añadir y otro para quitar. La rejilla
escribe **las dos formas del modelo** (`bits` y `fan`) porque el motor lee las
dos; mientras las dos se pudieran editar por separado, la pieza quedaba en un
estado en el que no se sabía cuál manda. Por eso `renderLibParams` **salta**
esos dos parámetros cuando la pieza es el divisor: la rejilla es su único editor.

**Las 18 familias dibujan ya su propia silueta.** Once de ellas (registro,
biestable, latch, desplazamiento, sumador, comparador, paridad, display,
transceptor, PLA y AOI) eran el mismo bloque redondeado con una sigla dentro; en
un plano con un registro y un contador juntos había que leerlas una por una.
`famArt()` devuelve ahora el dibujo de cada familia y `famShape()` dice cuál es,
para que la auditoría no lleve su propia lista de familias —una lista copiada en
la herramienta se queda vieja en cuanto se toca el dibujo y el informe empieza a
mentir sin avisar—. Tres familias (desplazamiento, display y PLA) se identifican
con un dibujo (una flecha, un dígito, la rejilla) en vez de con la sigla: en un
bloque de 42 px las dos cosas se pisan.

**Dos defectos que sólo se ven dibujando las 117 piezas.** El rótulo de la
cabecera no reservaba el hueco de la insignia «Nb», así que en el divisor de bus
(108 px de caja) el nombre y la insignia se pisaban 8 px; la caja ahora se
ensancha por la insignia y el recorte del rótulo la descuenta. Y la burbuja de la
AOI estaba centrada en el borde, medio fuera de la caja.

**La RAM tiene «bits por línea» y «transparente»**, las dos que le faltaban de
Logisim. `lineSize` sigue la regla de Logisim: **la dirección cuenta bytes y cada
palabra ocupa `lineSize` bytes**, así que una dirección que no sea múltiplo está
desalineada y no lee ni escribe. `transparente` decide qué enseña `Q` en el mismo
flanco en que se escribe: el valor nuevo (encendido, por defecto) o el anterior
(apagado, el `READBEFOREWRITE` de Logisim). La lectura antes de escribir **no
necesita estado entre asentamientos**: basta con que `next` guarde el valor viejo
y `eval` lo enseñe mientras `WE` siga activo; cuando `WE` baja, `Q` vuelve a leer
la memoria y ya enseña el nuevo.

**El PLA de tamaño elegible ya estaba.** El del esquemático acepta 1–8 entradas,
1–8 salidas y tantos términos como se escriban. Lo que sigue fijo en 4 × 8 × 4 es
la **pieza de la placa**, y eso es correcto: un DIP-14 no se redimensiona.

**Verificación.** `tests/symbols.test.js` (7, nuevo): ninguna familia vuelve al
bloque genérico, dos familias no dibujan la misma silueta, ninguna silueta se
sale de su caja en cuatro tamaños distintos, ninguna sale degenerada, las
burbujas sólo van en patas de entrada y los 117 tienen símbolo y familia. El
test lleva su propio lector de trazados SVG porque `H` y `V` llevan un solo
número y emparejarlos por índice descuadra todo lo que viene después.
`tests/lib.test.js` gana la prueba de la RAM (desalineación, transparencia y que
los dos parámetros viajen en el guardado). En navegador, `tools/t-splitter.cjs`
(13) y `tools/t-head.cjs` (3, nuevo): recorre las 91 piezas de la paleta y
comprueba en el DOM que ninguna cabecera pisa su insignia ni se sale de la caja.
Total: **30 suites · 903 comprobaciones**.

### 4.21 Las burbujas de nivel bajo, por datasheet y no por nombre (24 oct 2026)

Había 30 burbujas y salían de una regla por nombre: si la pata se llamaba CLR,
LOAD, MR u OE, se le ponía burbuja. Es una regla barata y **falsa**: el CLR del
74174 se activa a 0 y el del 74192 a 1; el G del 7475 es un habilitador activo a
1 y el del 74125 activo a 0. Con la regla por nombre, el 74192 salía con una
burbuja en una pata que se activa a 1 — un dato mentiroso en un catálogo que se
coteja con el datasheet.

Ahora hay una tabla `ACTIVE_LOW` **por integrado** con la polaridad leída del
datasheet, y la burbuja se dibuja **también en las salidas**: el `Y0..Y7` del
74138, los siete segmentos del 7447 y la `W` del 74151 se activan a 0, y sin
burbuja el símbolo decía lo contrario de lo que hace el integrado. De 30 se pasa
a **145**.

Las que llevan prefijo `n` en el nombre (`nOE`, `n1G`, `n2G`, `nOE1`, `nOE2`) se
listan igual en la tabla: leer la polaridad de dos sitios distintos es pedir que
se separen. Y las que no están en la tabla caen en la regla de respaldo, que la
auditoría sigue vigilando.

**Verificación.** `tests/symbols.test.js` sube a 9: la tabla no puede nombrar una
pata que su integrado no tiene (un dedazo se ve como un fallo, no como una
burbuja que falta); el CLR del 74174 lleva burbuja y el del 74192 no; `Y0` del
74138, `a` del 7447 y `W` del 74151 la llevan; `ENP` y `ENT` no; y hay más de 50
burbujas en salidas. `tools/audit-symbols.mjs` ya no aplica la regla por nombre a
las piezas con tabla, que era justo lo que marcaba el 74192 como error.

### 4.22 Traer ejercicios de Logisim: `.circ`, hojas y apariencia (24 oct 2026)

Con esto se cierra la lista de `docs/FALTA-PARA-LOGISIM.md` §5. Son tres cosas
que se notaban y que ahora están en la pantalla, no en la documentación.

**Importar `.circ`** (`js/digital/logisim-import.js`). Botón *Importar .circ* en
la barra del esquemático y un `<input type="file">` oculto que lee con
`FileReader`. El fichero se lee **por etiquetas** —`TAG_RE`/`ATTR_RE` y
`decode()` para `&amp;`/`&lt;`/`&#n;`—, sin `DOMParser`: así el mismo módulo vale
en el navegador y en node para las pruebas. Acepta el texto suelto que Logisim
deja dentro de `<project>`, los `<a name=… val=…/>` anidados y las hojas que se
referencian entre sí (se resuelven en profundidad, con tope de 8 y sin colgarse
en un ciclo).

Lo que costó no fue el XML, fue **la geometría**. Las patas de cada compuerta no
están en el fichero: se calculan, y si se calculan mal el circuito se dibuja
igual y **la tabla sale mal en silencio**. La primera versión usaba `size` 30 por
defecto y dejaba **39 de 105** patas sobre cable. Leída la fuente 2.7.2
(`AbstractGate.getInputOffset`, `size` por defecto **50**; `bonusWidth` 10 para
XOR/XNOR; `+10` de `negateOutput` en NAND/NOR/XNOR; la `NotGate` con su caso
aparte) y `SplitterAttributes.computeDistribution` para el divisor, los tres
`.circ` reales del repo dan **10 hojas, >1000 patas y 93,4 %** de patas sobre
cable (100 % en todas las hojas soportadas; lo que resta son `Multiplexer` y
`Shift Register`, que se declaran «sin colocar» **con su nombre** en el aviso).
Las instancias de subcircuito se colocan con `DefaultAppearance`
(`subcircuitPorts()`), que era el otro sitio donde se perdían patas: 16 flotando
antes, 0 después.

Las redes se reconstruyen **por geometría**, no por nombre: unión de puntos con
`onSegment` para las T (un cable que acaba encima de otro sí une) y sin unir los
cruces. Los túneles del mismo rótulo comparten red.

**Hojas múltiples** (`sheetsPanel()`, `openSheet()`, `addSheet()`,
`setMainSheet()`). La barra lateral lista las hojas con la **principal** marcada,
y se abren, se añaden y se marcan como principal. Se guardan en
`wireboard.digital.sheets.v1` y viajan en el historial (`histCapture` /
`histApply`), así que deshacer no deja el árbol mintiendo. Las hojas que vienen
de un `.circ` se registran además como subcircuitos, de modo que se pueden
colocar como pieza.

**Apariencia del subcircuito** (`js/digital/appearance.js`). Un lenguaje de
trazos de una línea por trazo —`rect x y w h`, `circle cx cy r`,
`line x1 y1 x2 y2`, `poly x1 y1 …`, `text x y <resto>`—, con `#` para comentar.
La vista previa se dibuja **mientras se escribe**, el trazo mal escrito se
rechaza con su número de línea y la palabra culpable (`línea 2: …`), y al
aplicar el dibujo sustituye a la caja con patas en el plano (`dg-libart`). El
dibujo se guarda en la hoja y se propaga a **todas** sus instancias, incluidos
los planos de otras hojas.

**Verificación.** `tests/circ-import.test.js` (19), `tests/appearance.test.js`
(15) y `tools/t-circ.cjs` (33, en Chrome real: importa el sumador y compara las
8 filas de la tabla, abre hojas, marca principal, aplica y quita la apariencia).
Capturas: `shots/circ-import-sumador.png`, `shots/circ-import-hojas.png`.

### 4.23 La biblioteca TTL de Logisim, cerrada: 117 integrados (24 oct 2026)

«74 de 74» contaba **categorías**, no integrados, y eso tapaba un hueco real: la
biblioteca TTL de Logisim tiene **69** integrados (`Ttl*.java` del descompilado,
descontando los 17 generadores de HDL y atributos) y el catálogo no tenía **13**.
Se contaron uno a uno y se compararon; el hueco no se veía porque la tabla de §1
de `docs/FALTA-PARA-LOGISIM.md` miraba la categoría, no el integrado.

**Entran doce** en `js/digital/lab/catalog-logisim2.js`, cada uno con su tabla de
verdad escrita a mano (no generada desde el propio código) en
`tests/logisim-ttl.test.js`:

| Integrado | Qué es | Cómo se resolvió el pinout |
| --- | --- | --- |
| `7443` / `7444` | decodificadores exceso-3 y exceso-3 Gray a decimal | son `Ttl7442(_ID, 1)` y `(_ID, 2)`: mismo DIP, otra codificación de entrada |
| `7458` / `7464` | doble AND-OR (3+3 y 2+2) y AOI de 4-2-3-2 | nombres de Logisim + la regla de patas, verificada contra el 7442 del datasheet |
| `7476` | doble JK con PRE y CLR | **el pinout de Logisim**, que no es el del 7476A del 097: van los dos por separado |
| `7487` | verdadero/complemento, cero/uno de 4 bits | `portNames` del descompilado (sus constantes de pata estaban mal: ponían A3 en la 7, que es GND) |
| `74173` | registro D de 4 bits, salida de 3 estados | constantes `byte` del `.java` |
| `74182` | generador de acarreo anticipado | ídem, con la lógica literal de `propagate()` |
| `74299` | registro universal de 8 bits | ídem; las ocho IO se leen al cargar y se escriben con `nOE1`/`nOE2` a 0 |
| `74381` | ALU de 4 bits | ídem, con la tabla de función del datasheet (000 borrar … 111 todo a 1) |
| `744060` | contador de rizado de 14 etapas | ídem; cuenta con el flanco de **bajada**, como el integrado |
| `74670` | fichero de registros de 4 × 4 | ídem; escribe con el flanco de bajada de `nWE` y lee con `nOE` a 0 |

El catálogo pasa de **105 a 117 integrados** (88 del 097 + 28 de Logisim + la
PLA) y de 52 a **57 secuenciales**. Los doce entran en el grupo «De Logisim» de
la paleta, con familia de símbolo asignada (`aoi`, `decoder`, `ff`, `register`,
`shift`, `alu`, `adder`, `counter`, `buffer`), así que se dibujan con su silueta
y sus patas numeradas igual que el resto.

**El `74123` entró después**, en la séptima tanda (§4.24): el motivo por el que
estaba fuera era falso —Logisim tampoco tiene modelo RC analógico; cuenta el
ancho en ticks del simulador— y se porta su misma cuenta.

**Z-order, de paso.** Era la entrada de Edición que sí se notaba. Los cables se
pintan antes que las piezas y las piezas en el orden de `circuit.comps`, así que
«al frente» es mover la pieza al final de ese array y «al fondo», al principio:
`reorderSelection(where)` en `schematic-editor.js`, botones **Al frente** y **Al
fondo**, y `Ctrl+Mayús+↑` / `Ctrl+Mayús+↓`. Se hace sobre el mismo array (no se
reasigna) porque el resto del programa guarda la referencia, y pasa por
`onChange('order')`, así que se deshace como cualquier otra edición.

**Verificación.** `tests/logisim-ttl.test.js` (34), `tools/t-ttl.cjs` (31 en
Chrome: los doce salen en el selector, se dibujan con su nombre, se montan en el
2D y la tabla se rehace) y `tools/t-zorder.cjs` (7: el orden del DOM cambia,
deshacer lo devuelve y no se pierde ninguna pieza).

### 4.24 El símbolo de la hoja entero y los menús al 58 de 69 (24 oct 2026)

La séptima tanda cierra las tres entradas de menú que quedaban por valor y
corrige un motivo que estaba mal escrito.

**El `74123` sí entra, y el motivo de que no estuviera era falso.** Se decía que
Logisim calcula el ancho del pulso con un RC «contra un reloj de pared» que este
motor no tiene. Leyendo `Ttl74123.java`, no es así: su propio comentario dice que
*«the simulator has no analog RC model»* y que el ancho se cuenta en **ticks**,
`max(1, round(tW · f))` con `tW = 0,45 · R · C`. Es la misma discretización que
hace este motor al asentar, así que se porta la misma cuenta
(`widthTicks()`, exportada para que la prueba y el panel no tengan dos
fórmulas). Con los valores por defecto (10 kΩ, 100 nF) el pulso dura un tick a
cualquier frecuencia razonable, que es exactamente lo que pasa en Logisim. Con
esto la biblioteca TTL queda en **69 de 69** y el catálogo en **118 piezas**
(117 integrados + la PLA). Con el `74HC595` (§4.26) son **119**: 118 + la PLA.

**Puntos de control del símbolo** (`editAddControlItem` / `editRemoveControlItem`).
Son los vértices del trazo: `artControlShapes()`, `artControlPoints()`,
`artAddControl()` y `artRemoveControl()` en `appearance.js`, puras y sobre el
texto —añadir mete el vértice en medio del segmento más largo, o en el que se
pinche—. La vista previa del panel enseña un tirador por vértice y una cruz
tenue en el medio de cada segmento: pinchar la cruz añade ahí. `S.artDraft`
guarda lo escrito sin aplicar, porque repintar el panel se llevaba por delante
el texto a medias.

**Disposición del símbolo** (`projectEditCircuitLayoutItem`). Qué pata va en cada
lado y en qué orden: `comp.pinLayout = { left: [nombres], right: [nombres] }`,
con `libPinSlots()` en `circuit.js` como único reparto —lo usan `pinLocal`, el
tamaño de la caja y el dibujo, así que no hay dos versiones del símbolo—. **El
índice de la pata no cambia**: los cables guardan el índice, así que mover una
pata mueve el cable con ella y no rompe ninguna red. «Alternar disposición y
apariencia» (`projectToggleCircuitAppearanceItem`) cambia de pestaña en el panel.

**Exportar el proyecto** (`fileExportProject`). Un solo archivo con **todas las
hojas** (`.json`, con `sheets`, `main`, `open` y `order`), que es lo que hace
Logisim con su `.jar` de proyecto. Al abrirlo se recuperan las hojas, cuál era la
principal y cuál estaba abierta: el archivo de proyecto y el de una hoja suelta
son el mismo formato, así que «Abrir» sirve para los dos.

**Lo que queda en «no aplica» son once entradas, y ninguna es una función del
editor**: cerrar la ventana, salir, extraer y ejecutar el `.jar`, añadir e
importar VHDL, habilitar y generar VHDL, cargar bibliotecas `.jar` o de Logisim,
el visor de ensamblador y el sitio del proyecto. Todas existen en Logisim para
servir a Java, a una FPGA o al proceso de escritorio; en una página estática no
hay nada que ejecutar. Se quedan escritas, apagadas y con el motivo en el
`title`, que es la regla de la barra desde el principio.

**Verificación nueva, y es la que faltaba.** `tools/t-menu-all.cjs` (36
comprobaciones en Chrome) abre los cinco menús, cuenta las 69 filas, comprueba
que las 11 apagadas explican por qué, y **pulsa una por una las 52 entradas con
acción** recargando la página antes de cada una: ninguna puede contestar «esa
acción todavía no hace nada» ni dejar un error en la consola. Además comprueba
de verdad las cuatro cosas nuevas: que «Exportar proyecto» descarga un archivo
con el mapa de hojas, que añadir un punto de control escribe el vértice en el
texto y el plano pasa a dibujar el trazo, y que «cambiar de lado» mueve el punto
de la pata en el modelo. `tests/logisim-menus.test.js` sube a 16: ahora también
lee `app.js` y falla si una entrada dice «hecho» y su acción no está cableada en
el despachador —o si hay una acción cableada que ningún menú usa—.
`tests/sub-layout.test.js` (12) vigila el reparto de patas, y
`tests/appearance.test.js` sube a 25 con los puntos de control.

Suite completa: **35 suites · 1071 comprobaciones · 0 fallos · 95 s**.

### 4.25 Pasar la escoba por las sondas: cinco rojas y ninguna del programa (24 oct 2026)

Se barreron **todas** las sondas de Chrome (40 ficheros de `tools/t-*.cjs`) en vez
de fiarse de las que uno recuerda. Salieron cinco rojas. Ninguna era del
programa; cuatro eran guiones de la página antigua y una estaba mal calibrada.
Lo que importa no es el arreglo, es que desde ahora **una sonda que falle
significa algo**.

- **Tres sondas muertas.** `t-digital`, `t-digital-full` y `t-digital-zoom`
  volcaban números y hacían capturas de cuando el entorno digital era tabla de
  verdad + expresión + circuito generado. Esperaban `#svgSchD`, `#tabTruth`,
  `#dtExpr`, `#dcGates`, `#digPalette`…, que ya no existen: se quedaban
  colgadas hasta el `timeout` y salían como tres fallos en cada pasada. Se
  retiraron a `backup/2026-10-24-sondas-muertas/` con un LEEME que traduce cada
  identificador viejo al de hoy y dice qué sonda cubre lo mismo. Con ellas se va
  la deuda del puerto `4123`: eran justo esas tres.
- **`t-logisim-parity`** miraba el divisor de bus por el campo de texto `bits`,
  que se quitó a propósito cuando el reparto pasó a la rejilla (§4.20). Reescrita
  esa parte: lee las filas `[data-split]`, deja dos ramas (bit 7 de uno, bits 0-3
  de cuatro), borra las que sobran y comprueba que quedan **tres patas** y que el
  modelo escribe las dos formas (`bits: '7;0-3'`, `fan: '1,4'`). 21 ok.
- **`t-menu`** daba por hecho que subir R alarga el pulso del 74123. Con los
  valores por defecto (10 kΩ, 100 nF) y el reloj a 1 Hz el pulso es **1 tick suba
  lo que suba R**: es la cuenta de Logisim (`max(1, round(0,45·R·C·f))`), no un
  fallo. Ahora comprueba las dos caras: con 1 MΩ sigue en 1 tick y con 10 µF pasa
  a 5. 30 ok.

**El barrido de textos, de 70 avisos a 0.** `tools/t-i18n-scan.cjs` marcaba 70
textos y salía con 1 siempre, así que no servía ni de sonda ni de nada. Dos
problemas distintos:

1. **Faltaban 12 títulos de pieza** (los que entraron con la biblioteca TTL del
   §4.23): «Registro universal de 8 bits», «Monoestable doble redisparable (RC en
   ticks)», «Generador de acarreo anticipado»… Se pintan con `t(def.title)` en la
   paleta y en el selector de integrados, así que en inglés salía el español
   crudo. Traducidos al inglés y al japonés, y `tests/i18n.test.js` sube a **9**
   con una prueba que recorre `LAB_CHIPS`: la clave viaja por una tabla, así que
   el barrido estático del test no la veía.
2. **La heurística de palabras era mala de nacimiento.** Marcaba «how the cables
   run», «Del», «POR Reset» o «Number of variables» porque `cables`, `del`, `por`
   y `variables` están en la lista de palabras españolas. Ahora se comprueba
   **exacto**: la clave del diccionario *es* la cadena en español, así que un
   texto de interfaz que sigue en español es una clave que se quedó sin traducir.
   Se pasa al navegador la lista de claves cuya traducción **difiere** y se busca
   esa cadena literal; lo que no es clave (datos, marcado escrito a mano) se caza
   por acentos y `¿¡`, que no aparecen en inglés por azar. Las claves que se
   traducen a sí mismas («2D», «LED», «GND») no cuentan. Resultado: **0 textos**
   en inglés y **0** en japonés.

La sonda se autocomprueba con `BW_SELFTEST=1`: cuela un texto sin traducir y
tiene que cazarlo. Sin eso, un «0 textos» no distingue «está todo traducido» de
«el detector no mira».

Barrido completo: **37 sondas, todas en verde** (se saltan tres que van contra
`dist/`). Suite: **35 suites · 1071 comprobaciones · 0 fallos · 95 s**;
`--fast`, **33 · 1063 · 11 s**.

### 4.26 Cerrar el capítulo: VHDL, el 595, el guardado y el repositorio (24 oct 2026)

La pregunta era si el capítulo del constructor digital se podía cerrar diciendo
«está todo». Se cerró, pero antes hubo que tapar los cuatro agujeros que el
informe anterior nombraba y uno más que apareció al taparlos.

**VHDL de salida (`js/digital/vhdl.js`, ~370 líneas).** La entrada del menú
*Proyecto → Exportar VHDL* existía como `na` con el motivo «hace falta un
sintetizador». El motivo era malo: exportar no necesita sintetizador, sólo
escribir texto. Ahora genera un `.vhd` con `entity`/`architecture rtl`,
`std_logic`/`std_logic_vector`, `ieee.numeric_std` (nunca `std_logic_arith`) y
concurrentes `… when … else`. Traduce compuertas (`and`/`or`/`xor`/`nand`/`nor`/
`xnor`/`not`), `buf`, `negator`, `const`, `power`/`ground`, `mux`, `decoder`,
`adder`/`subtractor` (acarreo en señal aparte y resultado ensanchado con
`resize(unsigned(x), n)`) y `comparator` (firmado o no).

Lo que **no** se traduce no se calla: cada pieza sin traducción se declara en la
cabecera del fichero y en un comentario al final, y el estado lo dice
(«VHDL exportado en X: N piezas traducidas, M declaradas sin traducir»). Un
fichero que parece completo y no lo es sería peor que no exportar.

Tres trampas del lenguaje que costaron un rato y están en `tests/vhdl.test.js`
(14 comprobaciones): el nombre de la entidad no puede coincidir con el de un
puerto (se renombra), `clk` **no** es palabra reservada de VHDL pero `in` sí (se
prefija `p_`), y los acentos se transliteran (`Sumá` → `Suma`). El reloj se
emite como puerto y **no** cuenta como pieza sin traducir.

**`74HC595`.** El único hueco del catálogo que se notaba al montar. Registro de
desplazamiento y latch **separados** (`s.sr` y `s.lat`), que es lo que hace el
chip de verdad: `SRCLK` desplaza, `RCLK` copia, `OE` sólo apaga las salidas y
`QH'` sale del registro, no del latch. 13 comprobaciones contra el datasheet,
incluida la que más se equivoca: **encadenar dos** muestreando `QH'` **antes**
del flanco compartido. El catálogo pasa a **119 piezas** (88 del 097 + 30 de
Logisim + la PLA).

**El simulador analógico ya guarda.** `js/sim/store.js` guarda en
`wireboard.sim.v1` con lista blanca de los siete tipos de dispositivo, tira los
cables que apuntan a piezas que ya no están, renumera `seq` y devuelve `null`
ante basura (JSON roto, versión desconocida, `localStorage` de sólo lectura en
modo privado). Se guarda con retardo de 400 ms al final de `doRender()` y a la
fuerza en `pagehide`/`visibilitychange`. 12 comprobaciones de unidad con un
`localStorage` falso y 9 en Chrome real (colocar, recargar, seguir).

**`git init`.** El `.gitignore` estaba escrito desde hacía tandas, pero no había
repositorio. El primer `git add -A` metió `crumb-desencriptado/` (3,1 GB) y se
llevó por delante el shell; añadidas las reglas, `git rm -r --cached .` y
`git gc --prune=now`, el repositorio queda en **4,5 MB y 251 ficheros**
(commit `420077b`).

**Los cuatro recuentos que se quedaron atrás.** Al entrar el 595, cuatro suites
se pusieron rojas (`catalog-all`, `chip-symbols`, `rotate`, `symbols`) por
números escritos a mano: 118 → 119 y 58 → 59 secuenciales. Estaba bien que
fallaran —es lo que se les pide— pero el arreglo no es cambiar el número: en
`catalog-all` el total pasa a ser una constante `TOTAL`/`SECUENCIALES` y en
`rotate` se compara contra `Object.keys(LAB_CHIPS).length`, con un literal al
lado que avisa de que el catálogo cambió de tamaño. Cinco literales sueltos fue
justo el problema.

También se movieron a la papelera los seis guiones de depuración
(`tools/_dbg-*.mjs`, `_dbg-*.cjs`, `_prueba-vhdl.mjs`) que se habían quedado en
`tools/`: un `tools/_*` que no sea `_pw.cjs` es basura de una sesión.

Cierre medido: **38 suites · 1114 comprobaciones · 0 fallos · 86 s**;
`--fast`, **36 · 1106 · 10 s**. Menús de Logisim: **59 de 69** (10 `na`, todas
de Java, FPGA o proceso de escritorio). Las 53 entradas con acción se pulsan de
verdad en `tools/t-menu-all.cjs` (41 ok), incluida la nueva de VHDL, que
comprueba la descarga, el sufijo `.vhd`, `entity … is`, `architecture rtl of`,
las dos bibliotecas `ieee` y el mensaje de estado.

## 5. Capa compartida

- **Tema** (`js/theme.js` + `css/theme.css`): claro/oscuro y color de acento; la
  tuerca se construye en `div.hdr-settings`, último hijo del `<header>`.
- **Idioma** (`js/i18n.js` + `js/i18n-ja.js`): **tres lenguas** —English (por
  defecto), Español y 日本語— con **1152 claves** y sin duplicados. El español es
  la fuente; la clave es la cadena literal. El japonés vive en su propio módulo
  porque es el diccionario más largo, y `lookup()` cae al inglés cuando una clave
  falta: media interfaz en inglés se lee mejor que media en español crudo.
  `initI18n()` es idempotente y pone `<html lang>`; el archivo está en **LF**.
- **Shell** (`js/shell.js` + `css/shell.css`): arranca i18n y crea la tuerca si la
  página no la tiene. No pinta ningún conmutador.
- **Bloqueo** (`js/lock.js`), **ayuda** (`js/help.js`), **tutorial**
  (`js/tutorial.js`, 7 pasos, una vez por navegador) y **desplegables**
  (`js/dropdown.js`).

## 6. Dónde vive el estado

Todo en `localStorage`, con prefijo `wireboard.`:

| Clave | Qué guarda |
| --- | --- |
| `wireboard.v1` | el esquema del traductor |
| `wireboard.netlist.v1` | el netlist traducido |
| `wireboard.board` / `wireboard.source` / `wireboard.battery` | estado del montaje 2D |
| `wireboard.digital.lab.v1` | el montaje del laboratorio digital (integrados, piezas, cables y estado) |
| `wireboard.digital.circuit.v1` | el esquemático dibujado a mano (biblioteca, cables y estado de memorias) |
| `wireboard.digital.sheets.v1` | las hojas del proyecto y cuál es la principal (§4.22) |
| `wireboard.locked.v1` | el botón «Fijar» |
| `wireboard.theme.v1` / `wireboard.lang.v1` | tema e idioma |
| `wireboard.tutorial.v1` | si el tutorial ya se vio |
| `wireboard.editor` / `wireboard.statusbar` / `wireboard.inspector` | preferencias de la UI |

El simulador analógico **sí persiste** desde el 24 oct (§4.26): `wireboard.sim.v1`
en `js/sim/store.js`, con lista blanca de los siete tipos y basura descartada. El
laboratorio digital guarda el montaje en `wireboard.digital.lab.v1` y lo restaura
al recargar; mientras el montaje sea la traducción automática, la clave se borra.

## 7. Calidad

```
node tools/test.js                                    38 suites · 1114 ok
node tools/test.js --fast                             36 suites · 1106 ok   (10 s)
```

`tools/test.js` es el «npm test» del proyecto (no hay `package.json` a
propósito): un proceso por suite, `--fast` deja fuera las dos lentas, `--list`
enseña el registro y un filtro por texto ejecuta sólo las que encajen. Lo que
hay dentro, suite a suite:

```
node tests/translator.test.js                           32 ok
node tests/catalog-097.test.js                          38 ok
node --experimental-vm-modules tests/catalog-all.test.js 9 ok
node tests/digital.test.js                              30 ok
node tests/lib.test.js                                  37 ok
node tests/lab.test.js                                  25 ok
node tests/analyze.test.js                              24 ok
node --experimental-vm-modules tests/chip-symbols.test.js 19 ok
node tests/rotate.test.js                               16 ok
node tests/symbols.test.js                               9 ok
node tests/circ-import.test.js                          19 ok
node tests/logisim-ttl.test.js                          34 ok
node tests/chip-595.test.js                             13 ok
node tests/vhdl.test.js                                 14 ok
node tests/sim-store.test.js                            12 ok
node tests/appearance.test.js                           25 ok
node tests/sub-layout.test.js                           12 ok
node tests/logisim-menus.test.js                        16 ok
node tests/parity.test.js                               14 ok
node tests/bridge.test.js                               14 ok
node tests/truth-e2e.test.js                            11 ok
node tests/i18n.test.js                                  9 ok
node tests/lab-to-circuit.test.js                        8 ok
node --experimental-vm-modules tests/lab-to-table.test.js 537 ok
node tests/board-views.test.js                          16 ok
node tests/guide.test.js                                13 ok
node tests/table-to-board.test.js                        5 ok
node tests/rows.test.js                                  6 ok
node tests/board-layout.test.js                          8 ok
node tests/clock.test.js                                 5 ok
node tests/cable-surface.test.js                         5 ok
node --experimental-vm-modules tests/sim.test.js        13 ok
node --experimental-vm-modules tests/mute-parts.test.js 12 ok
node tests/export.test.js                                6 ok
node --experimental-vm-modules tests/logisim-parity.test.js 26 ok
node --experimental-vm-modules tests/vectors.test.js    10 ok
node --experimental-vm-modules tests/modules.test.js     3 escenarios ok  (49 s)
node --experimental-vm-modules tests/multiboard.test.js  5 escenarios ok  (31 s)
```

Las dos últimas son las lentas: recorren el pipeline real (editor → netlist →
traductor → reparto) con el medidor de desfase, que son 42 componentes, 106
pasos de guía y el mando de densidad sobre una placa de 126 columnas. Medidas
en esta máquina tardan **58 s y 38 s**; en otras han llegado a 4 y 2,5 minutos,
así que el tiempo no es una señal. Que `top` las vea al 100 % de CPU es lo
normal; matarlas con `timeout` corto las deja a medias y parece que se cuelgan
en otro sitio cada vez. `modules.test.js` lleva un vigilante de 15 min
(`BW_TEST_LIMIT_MS`) que, si de verdad se atasca en un `await`, imprime el
último paso alcanzado en vez de esperar en silencio.

`tests/helpers/browser-stub.js` da ahora `setTimeout`, `setInterval` y
`requestAnimationFrame` de verdad (antes devolvían `1` y el callback no llegaba
nunca, así que cualquier trozo de la app que esperase un fotograma se quedaba
esperando). `BW_STUB_TIMERS=0` recupera el comportamiento mudo.

Los textos se comprueban por los dos lados: `tests/i18n.test.js` mira las claves
que pide el código y `node tools/t-i18n-scan.cjs` abre las siete páginas en
Chrome y busca en el DOM lo que siga en otro idioma (con `BW_LANG=ja` o `es`).
Así aparecieron las 42 etiquetas de pieza que no tenían clave, los títulos de los
integrados del desplegable (se concatenaban sin traducir) y el «Let's build» de
la portada, que en español se quedaba en inglés.

El ida y vuelta placa ⇄ plano tiene sonda propia: `node tools/t-lab-drives.cjs`
monta un 7408 en el 2D, lo cablea y comprueba que el esquemático y la tabla
salen solos.

La interfaz del esquemático digital se comprueba con
`node tools/t-sch-edit.cjs` (Chrome real, servidor en el 3000): selección
múltiple, arrastre de grupo, quiebro de un cable y cambio de entradas de una
compuerta. La paridad con Logisim, con `node tools/t-logisim-parity.cjs` (19
comprobaciones: buscador, atributos nuevos, mapa de bits, vectores, simular en
continuo, registro, quiebros y grupo BFH). Las trece piezas del menú Wiring, con
`tools/t-lib-wiring.cjs` (paleta, símbolos y el POR en marcha). Los integrados,
con `tools/t-chips.cjs`; el ida y vuelta plano ⇄ placa, con `tools/t-sync.cjs`
(las dos aceptan `BW_URL`).

`tests/chip-symbols.test.js` es el vigilante del símbolo de cada integrado
(§4.6): las 119 con familia, sin patas solapadas, todas dentro de la caja, las
de señal con punto de conexión y VCC/GND sin él, las salidas del símbolo contra
las que escribe el modelo (sondeando con doce patrones), NAND/XOR/7474/74161
leídos por las redes del plano y el puente plano ⇄ placa.

`node tools/t-audit-features.cjs` es la sonda de la auditoría (§4.13): **31
comprobaciones** en Chrome que recorren una por una las diez ausencias de §4.7
—deshacer y rehacer (también en el 3D), niveles de pata, resaltado de red,
copiar/pegar, girar, SVG/PNG/PDF/CSV, filtro de integrados, osciloscopio con
traza, three.js servido del proyecto, 9 variables y 7 salidas, subcircuitos— y
añaden los bancos de ocho, el reparto de la tira y el zoom por zona de las dos
vistas de la placa. Acepta `BW_URL`, así que se pasa igual contra el árbol de
trabajo y contra `dist/`.

`tests/board-layout.test.js` vigila el reparto de las tiras (§4.13): el de
siempre con tres piezas, que ocho quepan sin solaparse, que el paso no baje de
28, que dieciséis hagan crecer el lienzo y que un banco no invente integrados ni
cables.

`tests/lab.test.js` cubre el motor del laboratorio: unión de redes, VCC/GNDimplícitos, cable duplicado, borrado en cascada, conflicto de dos salidas,
oscilación, flanco de subida del 7474 (y que **no** se cargue solo al ponerlo),
CLR/PRE asíncronos, conteo y borrado del 74161, decodificador 74138 y vuelta
redonda a nivel de pata para cinco circuitos en `sop` y en `nand`.

Comprobación en navegador real (Chrome vía Playwright, 17 oct):

- 7 páginas, HTTP 200, **0 errores de consola**.
- Cabecera de las tres pantallas del traductor: sólo marca + tuerca, sin `nav`.
- Caja de pasos: esquemático `1213×66 215×134` (encima de «Componentes»);
  protoboards `521×64 397×50` (barra centrada bajo la cabecera). Sin solapes y
  sin desbordamiento horizontal a 1440, 1024 y 900 px.
- Traductor: colocar (1 clic = 1 componente), arrastrar, cablear pin a pin,
  deshacer, cargar el ejemplo LED, recargar y conservar el circuito; el ejemplo
  llega a la protoboard (R1, D1 y BT1 colocados, 1 jumper y 2 terminales).
- 3D: canvas WebGL vivo con la placa, la pila y los cables.
- El tutorial señala la caja de pasos en su paso 6 (rect del foco = rect de la
  caja).

Comprobación del laboratorio en navegador real (19 oct):

- `node tools/t-dist-lab.cjs` sirve `dist/` en el 3110 y comprueba de punta a
  punta: las 7 páginas (200, 0 errores, 0 desborde), añadir un integrado,
  cablear dos patas, la mayoría de 3 conmutando (LED 0 → 1 → 1) y el botón
  `Paso`. Todo en verde.
- Mayoría de 3: las 8 filas recorridas con los interruptores de la placa; el LED
  coincide con la tabla en todas (`bad: 0`), sin errores de consola.
- Cableado a mano: pulsar pata → aparece el marcador `d2-cablefrom` → pulsar la
  segunda pata → el número de cables sube (15 → 16) y aparece «Volver a la
  traducción» (`S.labCustom`).
- Las cuatro implementaciones, ya en `dist/`: `sop` 4 compuertas / 10 cables,
  `pos` 4 / 10, `two` 5 / 11 y `nand` 10 / 22, con «The circuit matches the
  table» en las cuatro y 0 errores de consola. El desplegable sale traducido.
- Añadir integrados desde la paleta (2 → 3), `Paso` avanza un flanco y el reinicio
  vuelve a 2 integrados.
- Pulsar sobre la curva de un cable abre la sección «Cable» y `Supr` borra
  exactamente 1 cable.
- Aviso de comprobación del montaje: «1 fila no coincide con el montaje.»
- 74LS74 montado a mano en el navegador (SW→D, SW→CLK, Q→LED nuevo):
  `D:0,CLK:0,Q:0` → `D=1` → `CLK↑` da `Q:1` → `D=0` conserva `Q:1` →
  `CLK↓` conserva → `CLK↑` da `Q:0`. Comportamiento de libro, LED siguiendo a Q.
- 3D: canvas 938×722, raycast de pata acertado en (455,418) → estado
  «Primer extremo elegido. Pulsa otra pata.»
- Coste: 6 variables (64 filas) con montaje a mano → **7 ms** por conmutación,
  incluida la comprobación fila por fila.
- Interfaz en inglés revisada: «Parts / Basic gates / Combinational / Sequential /
  Display», «Built by hand: the table no longer rebuilds it.»,
  «The assembly does what the table says, row by row.», «Back to the
  translation».

### Auditoría de calidad (21 oct 2026)

Revisión pieza por pieza de lo implementado, con barridos automáticos en vez de
lectura a ojo:

- **Barrido de la biblioteca** (88 piezas del esquemático): `libPins()`,
  nombres únicos y no vacíos, anchos entre 1 y `BITS_MAX`, `evalLib()` con
  tantas salidas como patas de salida y cada valor dentro de su ancho, y
  `resetLibState()`/`nextLib()` en las secuenciales. **0 avisos.** Los nueve que
  salieron en la primera pasada eran del propio barrido, que metía enteros sin
  enmascarar en patas de 1 bit.
- **Barrido del catálogo** (104 integrados × 32 patrones): ninguna escritura
  fuera del DIP, ninguna sobre VCC/GND y todos los valores 0/1. **0 avisos.**
- **Auditoría estructural** de las 117 piezas: `pinNames` cubre el DIP entero,
  sin nombres repetidos ni vacíos, VCC y GND donde el catálogo dice; cada
  `unit` lee y escribe patas del DIP, no repite salida y no usa la alimentación;
  `init()` devuelve objetos distintos en dos instancias (mutar una no toca a la
  otra); `eval()` no muta ni las patas ni el estado; cada título está en
  `DICT.en`; cada pieza sale en un solo grupo de la paleta y todos los grupos
  existen. **0 problemas.**
- **Defecto encontrado y arreglado — el ancho del integrado.** La placa
  repartía cada 8 columnas porque «un DIP-14 ocupa 7». Pero ocho piezas del
  catálogo son DIP-20 (10 columnas) y el 74181 es DIP-24 (12): en el papel se
  pisaban. Ahora `chipCols()` da el ancho real de cada pieza, `placeChips()`
  reserva ese ancho y salta de banda cuando ya no cabe, y `bandsOf()` cuenta
  matrices por dónde cayó cada integrado en vez de por cuántos hay (cinco DIP-24
  son dos matrices, no una). `nextFreeSlot()` pide el ancho de la pieza que va a
  colocar: antes daba por bueno el hueco de un DIP-14 y `addChip` podía empujar
  la pieza hacia atrás, encima del vecino. Lo vigilan dos pruebas nuevas en
  `tests/digital.test.js` (ninguna pata comparte agujero).
- **Defecto encontrado y arreglado — dos cadenas sin traducir.** «Circuito
  generado desde la tabla.» y «La ecuación se convirtió en tabla y se minimizó.»
  se escribían literales, así que en inglés salía el español.
- **Defecto encontrado y arreglado — 27 claves repetidas en `DICT.en`.** En un
  objeto literal gana la última sin avisar; una de ellas metía la palabra
  «cable» en la traducción inglesa («Click a cable…»). Queda una sola
  definición por clave y lo vigila `tests/i18n.test.js`, que además comprueba
  que cada clave pedida desde el código existe, que los huecos `{n}` coinciden
  entre español e inglés y que las claves compuestas (`'riel ' + lado + signo`)
  están las cuatro.
- **Estado secuencial y guardado.** Los `init()` de las 117 piezas son JSON
  limpio (sin `Map`, `Set`, funciones ni `undefined`), así que `saveLab()` los
  conserva tal cual: un contador guardado a 5 vuelve a 5.

### Sincronía de las cuatro vistas (21 oct 2026)

`node tools/t-sync.cjs` (con el proyecto servido en el 3410) hace un gesto en
cada vista y mide **las cuatro a la vez** con su huella del DOM —celdas de la
tabla, compuertas y cables del esquemático, espejo del 2D, integrados, cables e
interruptores de la placa y valor de los LED—. No mira el estado interno: mira
lo que se ve. Salida del último pase:

| Gesto | Cambia en |
| --- | --- |
| Conmutar una celda de la tabla | tabla, esquemático, espejo, 2D, salidas |
| Añadir la entrada D en el esquemático | tabla (8 → 16 filas), esquemático, espejo, interruptor en la placa |
| Añadir una pieza de biblioteca desde el 2D | esquemático, espejo |
| Cablear dos patas del circuito en el 2D | esquemático, espejo, placa |
| Cablear una pata de red intermedia | sólo la placa, con aviso |
| Añadir un integrado en el 2D o el 3D | placa, esquemático y espejo, con su símbolo (§4.6) |
| Añadir un integrado desde el esquemático | plano y placa |
| Borrar el integrado en la placa | placa, esquemático y espejo |

Sólo queda una frontera honesta: un cable tendido entre dos patas de red
intermedia no tiene nada que dibujar en el plano, y la barra de estado lo dice.

### Copias

- `backup/2026-10-17-pre-unificacion/` — antes de unificar los tres entornos.
- `backup/2026-10-17-post-pasos/` — versión actual, con `dist/` incluido.

### Publicación

`tools/build-deploy.js` genera `dist/` con `translator.js` ofuscado
(108,3 KB → 112,8 KB, perfil «ligero»). `dist/` se regeneró tras el último
cambio: los 7 HTML y `css/` son idénticos a las fuentes, e incluye
`js/digital/lab/{catalog,catalog-more,engine}.js`, `js/digital/chip-symbols.js`
(los símbolos de los 117 integrados), **`js/digital/logisim-import.js`** y
**`js/digital/appearance.js`** (§4.22), **`vendor/three/`** (three.js y sus tres
addons servidos desde el propio sitio, §4.7) y **`vendor/fonts/`** con
`css/fonts.css` (las ocho `woff2` locales, §4.14). `tools/t-chips.cjs` se pasa
también contra el 3110: el publicado se comporta igual que el de trabajo. Último
pase sobre `dist/`: `t-circ` **33/33**, `t-audit-features` **31/31**,
`t-dist-lab` y `t-dist-extra` sin errores de consola y con los dos PDF válidos.
`t-audit-features` necesita `BW_URL` **con la página**: `…/digital.html`, no sólo
el host.

## 8. Deuda conocida

| Qué | Por qué importa |
| --- | --- |
| Sin buses en la placa | Un bus de 8 en el 2D hoy son ocho cables; el 097 y Logisim los dibujan como una línea gruesa con sus derivaciones |
| Quedan **13** nombres duplicados entre el 3D inline y `js/protoboard/` | Eran 18; los 5 que se podían unificar ya están (§4.14). Los 13 que quedan tienen su razón escrita en `node tools/dup-report.cjs --check`, que falla si aparece una copia nueva sin explicar |
| Tres sondas muertas quedaron fuera de `tools/` el 24 oct | `t-digital`, `t-digital-full` y `t-digital-zoom` volcaban números de la página antigua y esperaban `#svgSchD`/`#tabTruth`, que ya no existen: salían como tres fallos que no eran del programa. Están en `backup/2026-10-24-sondas-muertas/` con el motivo. Lo que miraban lo cubren `t-audit-features`, `t-display*`, `t-board-views`, `t-circ` y `t-menu-all` |
| Los subcircuitos no se anidan | Una hoja puede usar subcircuitos guardados y hojas importadas, pero un subcircuito no puede contener otro. El `.circ` sí se importa desde el 24 oct (§4.22) |
| El **PLA de la placa** es fijo 4 × 8 × 4 | El del esquemático ya es 1–8 × 1–8 con términos ilimitados; el de la placa es un DIP-14 y no se redimensiona, que es lo correcto |
| La biblioteca va **74/74** de categorías y **69/69** de TTL; los menús, **59/69** | Las 10 que faltan no son funciones del editor: son de Java, de la FPGA o del proceso de escritorio (cerrar la ventana, salir, cargar un `.jar`). El VHDL de salida sí se hace desde el 24 oct (§4.26). Inventario en `docs/FALTA-PARA-LOGISIM.md` §2 y §5 |
| ~~Falta `git init`~~ | **Cerrado el 24 oct (§4.26).** Repositorio creado, primer commit `420077b`, 251 ficheros y 4,5 MB. Costó un susto: el primer `git add -A` metió `crumb-desencriptado/` (3,1 GB) porque no estaba en `.gitignore`, y hubo que rehacerlo con `git rm -r --cached .` + `git gc --prune=now` |
| ~~El simulador analógico no guarda nada~~ | **Cerrado el 24 oct (§4.26).** `js/sim/store.js` guarda en `wireboard.sim.v1` con lista blanca de los siete tipos, tira los cables huérfanos y reconstruye `seq`; probado con 12 comprobaciones de unidad y 9 en Chrome real (recargar y seguir) |
| ~~No hay `74HC595`~~ | **Cerrado el 24 oct (§4.26).** Modelo con registro y latch separados, familia `shift`, grupo «Registros y contadores», 13 comprobaciones contra el datasheet (incluido el encadenado de dos). El catálogo pasa a **119 piezas** |

## 9. Siguiente paso razonable

**Logisim está cerrado** (24 oct, octava tanda, §4.24 y §4.26): biblioteca
**74/74** de categorías, **69/69** de TTL, **59/69** entradas de menú —las 10
que quedan son de Java, de la FPGA o del proceso de escritorio—, dibujar, simular
y montar al 100 %, **traerse un ejercicio de Logisim** al 100 % (`.circ`, hojas
con árbol, apariencia y disposición de la hoja) y **sacar el VHDL** de lo que se
dibuja. Cada una de las 53 entradas con acción se pulsa de verdad en
`tools/t-menu-all.cjs`. El inventario está en **`docs/FALTA-PARA-LOGISIM.md`**
§2 y §5.

Los tres agujeros que quedaban **están tapados** (§4.26): `git init`, guardar el
simulador analógico y el `74HC595`. Lo que queda de verdad son dos cosas de
fondo, y ninguna es una función que falte del editor:

- **Buses en la placa**: un bus de 8 en el 2D sigue siendo ocho cables.
- **Subcircuitos anidados**: un subcircuito no puede contener otro.

Cerrado el 24 oct (§4.14): las tres piezas mudas, las tipografías locales, la
suite del analógico, los duplicados que se podían unificar, el aviso de
minimización aproximada, `js/inspector.js`, el doble `i18n-boot` de `home.html`,
`.gitignore` y el `node tools/test.js` único.

Cerrado el 24 oct, segunda tanda (§4.15): las dos piezas de BFH, el contador con
valor máximo y acción, el reloj con ciclo y fase, el divisor con «Bit X in» y
sentido, el valor flotante «Z» y el conflicto «E», los cables con varios
quiebros, los vectores de prueba, simular en continuo desde el plano, el registro
con estadísticas y el buscador de la paleta.

Orden si se sigue:

1. Buses en la placa (una línea con derivaciones en vez de ocho cables).
2. Subcircuitos anidados.
3. Editor de apariencia del subcircuito.
4. Lo que falta del 097, por orden de uso (`docs/FALTA-DEL-097.md`).
