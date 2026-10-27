# Historia del entorno digital y de la calidad (octubre de 2026)

Este fichero es el **diario** que vivía dentro de `docs/PROYECTO.md` como
§4.1–§4.49 y las auditorías fechadas de su §7. Se sacó el 26 oct 2026
(plan 07 · E-09) para que `PROYECTO.md` diga **cómo está** el proyecto en
pocas páginas; aquí queda **cómo se llegó**, sin tocar ni una línea y con la
misma numeración, así que «§4.30» sigue significando lo mismo en cualquier
documento que lo cite.

Las cifras de cada apartado son las de su día: las de hoy están en
`docs/PROYECTO.md` §7 y en `node tools/test.js --list`.

---

## Diario del entorno digital

### 4.1 El laboratorio (`js/digital/lab/`)

Dos módulos, y toda la lógica del editor vive ahí:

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

Cada uno de los 88 integrados de la paleta se define con tres datos de su
**hoja de datos**: el tamaño del DIP (14, 16, 20 o 24 patas), la tabla de
función y el nombre de cada pata. El modelo se escribe con el número de pata
como índice —las entradas se leen, las salidas se escriben—, así que el
montaje y el simulador hablan siempre del mismo integrado.

Ese patillaje se contrastó el 24 de octubre de 2026 con los **vectores de
prueba de chips reales** (base `logicic.xml` del proyecto minipro, la que usan
los probadores TL866) y con la tabla de la familia 74LS: donde no coincidía,
manda el fabricante. Los que se corrigieron están en
`js/digital/lab/catalog-fixes.js`, con su capa de reasignación de patas en
`datasheet.js`, y lo vigilan `tests/catalog-chips.test.js`,
`tests/datasheet.test.js` y `tests/parity.test.js`.

La paleta tiene 88 integrados, seis tipos de pieza (protoboard, interruptores,
pulsadores, LEDs, displays de 7 segmentos y temporizador), la **PLA 4×8×4** y
los botones de Guardar/Abrir. La PLA no es un 74LS: es una matriz de 4
entradas, 8 términos producto y 4 salidas que se programa desde el panel
lateral (`comp.state.terms`), con el resumen en sumas de mintermos debajo.

El visualizador de 7 segmentos es una pieza del laboratorio (`kind: 'display'`)
con ocho patas de entrada (a…g y el punto). Se enciende con 0, como lo que saca
el 7447; sin cable, apagado.

### 4.4 El analizador: de la tabla a las compuertas

El analizador es el subsistema que convierte una tabla de verdad en un
esquemático y al revés. Cada pieza vive en su módulo:

| Pieza del analizador | Aquí |
| --- | --- |
| Tabla de verdad, filas y columnas | `js/digital/table.js` |
| Implicantes y su combinación | `js/digital/qm.js` (Quine-McCluskey + **Petrick** exacto) |
| Expresión: gramática y precedencias | `js/digital/expr.js` (gramática y precedencias completas) |
| Árbol de compuertas y reparación | `js/digital/build.js` (`determination`, `negate`, `toTwoInputs`, `toNands`, `repair`) |
| Colocación del árbol en el plano | `js/digital/circuit.js` (`fromTable`, colocación del árbol) |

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

Decisiones conscientes del analizador:

- `+` y `·` usan la precedencia de manual aquí; si se les diera la misma, una
  expresión sin paréntesis podría agruparse distinto.
- NAND, NOR y XNOR **no** se funden: no son asociativas, y fundir un XNOR
  cambia la función.

Verificación: `tests/analyze.test.js`, 20 pruebas. Incluye Petrick contra fuerza
bruta en las 256 tablas de 3 variables (SOP y POS), ida y vuelta de expresiones,
los cuatro modos comparados contra la tabla, que no quede ninguna compuerta de
más de dos entradas en el modo `two`, un solo inversor por variable y que el
circuito salga en orden topológico.

### 4.5 La biblioteca del esquemático

Además del analizador, el esquemático tiene la biblioteca de componentes con
buses de 1–32 bits y estado secuencial:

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

Cobertura pieza por pieza, semántica y límites: `docs/BIBLIOTECA-DIGITAL.md`.
Lo que no hay: subcircuitos jerárquicos sin tope, tercer estado real, FPGA ni
síntesis de HDL.

El catálogo se comprueba en `tests/parity.test.js`, que no va por familias sino
dato a dato: cada integrado contra la tabla de la familia 74LS, y el patillaje
de los 89 contra la hoja de datos en `tests/catalog-chips.test.js`. Esa
auditoría encontró y cerró tres errores reales:

| Integrado | Qué estaba mal | Cómo es |
| --- | --- | --- |
| **74151** | Usaba el pinout del 74157: datos en 1-7 y 9, salidas en 10 y 11 | D0…D3 en 4, 3, 2, 1; Y en 5; W en 6; G en 7; A, B, C en 11, 10, 9; D4…D7 en 15…12 |
| **74386** | Reutilizaba el pinout del 7486 (salidas 3, 6, 8, 11) | Sus salidas caen en **3, 4, 10 y 11** |
| **7447 / 74247** | RBI se ignoraba y BI/RBO nunca se escribía: no había borrado de ceros | RBI borra el 0 y saca RBO por la pata 4, como el resto de la serie |

La lista `PENDIENTES` de esa prueba —los integrados que faltan, con el motivo
escrito— está vacía: entraron todos. El detalle, junto con lo que no existe y
por qué (subcircuitos anidados sin tope, tercer estado real, síntesis de HDL,
E/S de teclado y vídeo), está en `docs/BIBLIOTECA-DIGITAL.md` §5.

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
- **PDF A4**, reutilizando el generador de PDF del traductor (`js/editor/pdf.js`,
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

### 4.10 El grupo de cableado, pieza por pieza (22 oct 2026)

El grupo de cableado tiene trece piezas. Nueve ya estaban en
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
(`!values.has(net)`), y la pieza sólo sube ésas. Es la distinción entre el valor
flotante y el 0, y vale igual en el plano (`inputValuesOf`) que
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

El grupo de la paleta va en ese mismo orden (resistencia primero, POR al
final) y `tests/lib.test.js` lo fija, para que no se desordene sin querer.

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
Cableado y en ese mismo orden, 13 con dibujo propio, 13 colocadas en el
lienzo con su símbolo; el POR se lee en una sonda cableada a su salida —1 al
encender, 0 tras Paso, 1 tras Reiniciar—; la resistencia de pull deja pasar un
0 sujeto y sube a 1 la entrada al aire; 0 errores de consola.

### 4.11 Tres lenguas y los atributos que faltaban (22 oct 2026)

**Japonés.** `js/i18n-ja.js` trae las **1123 claves** del diccionario. La clave
sigue siendo la frase en español y `DICT.es` es la identidad, así que un tercer
idioma es un objeto más: `LANGS` gana `{ id: 'ja', label: '日本語' }`, `initI18n()`
pone `<html lang="ja">` y `lookup()` **cae al inglés** si a ese idioma le falta
una clave — mejor media interfaz en inglés que media en español crudo.

Dos detalles de tipografía que hubo que resolver: en la paleta, dos columnas
dejaban los nombres en «バスス…», así que con `html[lang="ja"]` la rejilla pasa a
**una columna**; y las etiquetas de tres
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

**Los atributos que faltaban:**

- **Disparo por flanco.** Biestables D/T/JK/SR, registro, contador y registro de
  desplazamiento llevan `trigger: 'subida' | 'bajada'`. Lo decide `edgeOf()`
  en `lib.js`, y lo consultan los dos motores
  (`advance()` del plano y la fase 2 de `settle()` de la placa), así que el
  esquemático y el montaje no pueden discrepar.
- **Rotaciones del desplazador.** Faltaban `rotar izquierda` y `rotar derecha` (lo
  que sale por un lado entra por el otro); con ellas el `shifter` tiene los cinco
  modos.

**Comprobado:** `lib.test.js` 30 → **32** (rotación con vuelta incluida y flanco
de bajada), `i18n.test.js` 6 → **8** (cobertura del japonés y marcadores), y
`t-i18n-scan.cjs` en los tres idiomas: 0 textos en otro idioma (los 24 que
quedaban en español son «reset» dentro de nombres de integrados).

### 4.12 La placa como fuente: montar en el 2D y que salgan el plano y la tabla (23 oct 2026)

Hasta aquí el camino era de ida: tabla → esquemático → placa. El camino
contrario es el que faltaba: **se construye sobre la placa** y el programa te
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

Lo que quedaba abierto no era lógica, era **de uso**: montar un contador
de 4 bits costaba ocho clics y ocho nombres, y para mirar una pata había que dar
vueltas a la rueda acertando el punto. Las dos cosas están cerradas.

**Bancos de ocho.** `#btnAddSwBank` y `#btnAddLedBank` (y sus gemelos `…3` del
3D) añaden **ocho piezas de verdad** de una vez, con un solo paso de deshacer:
cada interruptor conserva su pata, su nombre y su cable, así que se cablean una a
una y el guardado no necesita saber nada nuevo. `addBank()` en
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

### 4.15 Los atributos que faltaban de verdad (24 oct 2026)

Con el inventario medido en la mano —no de memoria— se cerró todo lo que
quedaba por valor. Lo que sigue es lo que se hizo, por qué se hizo así y **qué
prueba lo comprueba**.

**La biblioteca, al 100 %.** Faltaban las dos piezas de conversión BCD. `bintobcd` es el
doble dabble de toda la vida: parte el binario en grupos de cuatro bits y corrige
cada grupo con el +3 cuando pasa de 4, de la cifra más significativa a la menos
(`bcdDigitsFor(bits)` decide cuántas cifras hacen falta: ⌈bits/3⌉, que es lo que
ocupa el valor máximo en decimal). `bcd7` es el decodificador de siete segmentos
como pieza de biblioteca, con el atributo **activo bajo**; la tabla
`BCD_SEGMENTS` es la del datasheet y el 7447 del catálogo dice lo mismo, que es la
mejor prueba cruzada que hay.

**Contador: valor máximo y acción al llegar.** `counterMax(comp)` devuelve el
tope (con `max = −1` o vacío, todo el ancho) y `next` lo respeta. Las cuatro
acciones están: `envolver` (vuelve a 0), `parar` (se queda en el tope),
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
los grupos desplazándolos a su sitio y OR-eando: así se fusionan las hojas.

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

**Vectores de prueba (`js/digital/vectors.js`, nuevo).** Es la lista de casos
sueltos con lo que se espera de cada salida, y el módulo no toca el DOM para
poder probarse en Node:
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
`sampleScopes` en vez de mover la placa. Es el «Simular» del entorno: ver el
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

**Verificación.** Dos suites nuevas: `tests/parity-attrs.test.js` (26) y
`tests/vectors.test.js` (10). La primera recorre **los 256 valores** de `bintobcd`
contra la conversión decimal, la tabla de segmentos del 7447, las cuatro acciones
del contador, los dos semiperiodos del reloj con `duty`, el mapa de bits del
divisor y el merge, y que una red en conflicto se vea `E` sin que el motor deje
de dar 0/1. En navegador, `tools/t-menu-parity.cjs` (19 comprobaciones) prueba
los gestos de verdad: el buscador filtra, los atributos nuevos salen en el panel,
el mapa de bits cambia las patas, los ocho vectores de una tabla de 3 variables
pasan contra el circuito generado, «Simular» enciende y apaga, el doble clic pone
y quita el quiebro, el grupo «Conversión BCD» está en la paleta y **no hay un solo error de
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

**Texto libre (la herramienta de texto).** Pieza `note` de la
biblioteca: no tiene patas, no evalúa nada y **no baja a la placa**
(`PLANO_ONLY`). Se coloca desde la paleta, se escribe en el panel de
propiedades (`text`) y el cuerpo de letra es un parámetro (`size`, 8–28). Su
caja se mide por el texto y respeta los saltos de línea, así que la selección y
el arrastre cogen lo que se ve. Va en el grupo «Cableado», al final, con su
propio icono: no es cableado, pero aquí no hay grupo «Base» y una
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

### 4.18 El 2D y el 3D como mesa de montaje: ayuda al montaje y punto de vista (24 oct 2026)

Montar tiene que sentirse como montar en una placa de verdad: el agujero de
debajo del ratón se ilumina, el cable sale «de goma» siguiendo el puntero, pasar
por un cable enciende su red y se puede mirar la placa desde arriba para contar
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

**Verificación.** `tools/t-mount-2d.cjs` (25): el 2D publica `hoverInfo()`, el aro
aparece sobre el agujero 6-e y sobre un riel, elegir una pata deja la marca,
mover el ratón dibuja la goma hasta el agujero 14-h, pasar por un cable enciende
**todos** los de esa red y ni uno más, salir del lienzo lo apaga, el 3D señala su
agujero por rayo, `pinScreen()` proyecta una pata y `wireScreen()` el punto medio
de un cable para poder pincharlos, la goma sale también en el 3D, las cuatro
vistas se aplican y una inventada no, y desde arriba la caja de lo dibujado
tiene proporción > 2,5 —plano, no escorzo—. Además `window.__bw2d` se publica
como `window.__bw3d` para que las sondas puedan preguntar qué se está señalando.

### 4.19 Girar y voltear en el plano, y la revisión de los símbolos (24 oct 2026)

Era el último gesto que faltaba: sin rotación, cambiar de lado las entradas de
una pieza obligaba a borrarla y volver a dibujarla.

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
  es media vuelta.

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
3. **Burbuja de nivel bajo** en la boca de la pata. Sólo para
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
`bench/sym-grid.html` pinta los 117 símbolos de un vistazo para compararlos entre
sí.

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

**La RAM tiene «bits por línea» y «transparente»**, las dos que le faltaban.
`lineSize` sigue la regla de la serie: **la dirección cuenta bytes y cada palabra
ocupa `lineSize` bytes**, así que una dirección que no sea múltiplo está
desalineada y no lee ni escribe. `transparente` decide qué enseña `Q` en el mismo
flanco en que se escribe: el valor nuevo (encendido, por defecto) o el anterior
(apagado, `READBEFOREWRITE`). La lectura antes de escribir **no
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

### 4.22 Hojas múltiples y apariencia del subcircuito (24 oct 2026)

Dos cosas que se notaban y que ahora están en la pantalla, no en la
documentación. (Este apartado describía también una importación de
esquemáticos de otro programa; se retiró el 26 oct, ver §4.49.)

**Hojas múltiples** (`sheetsPanel()`, `openSheet()`, `addSheet()`,
`setMainSheet()`). La barra lateral lista las hojas con la **principal** marcada,
y se abren, se añaden y se marcan como principal. Se guardan en
`wireboard.digital.sheets.v1` y viajan en el historial (`histCapture` /
`histApply`), así que deshacer no deja el árbol mintiendo.

**Apariencia del subcircuito** (`js/digital/appearance.js`). Un lenguaje de
trazos de una línea por trazo —`rect x y w h`, `circle cx cy r`,
`line x1 y1 x2 y2`, `poly x1 y1 …`, `text x y <resto>`—, con `#` para comentar.
La vista previa se dibuja **mientras se escribe**, el trazo mal escrito se
rechaza con su número de línea y la palabra culpable (`línea 2: …`), y al
aplicar el dibujo sustituye a la caja con patas en el plano (`dg-libart`). El
dibujo se guarda en la hoja y se propaga a **todas** sus instancias, incluidos
los planos de otras hojas.

**Verificación.** `tests/appearance.test.js` (15) y las sondas de hojas y
apariencia de `tools/t-menu-all.cjs`.

### 4.23 La biblioteca TTL, cerrada: 117 integrados (24 oct 2026)

«74 de 74» contaba **categorías**, no integrados, y eso tapaba un hueco real: la
familia TTL de la serie 74LS tiene **69** integrados y el catálogo no tenía
**13**. Se contaron uno a uno y se compararon; el hueco no se veía porque la
tabla de §1 miraba la categoría, no el integrado.

**Entran doce** en `js/digital/lab/catalog-extra2.js`, cada uno con su tabla de
verdad escrita a mano (no generada desde el propio código) en
`tests/ttl-extra.test.js`:

| Integrado | Qué es | Cómo se resolvió el pinout |
| --- | --- | --- |
| `7443` / `7444` | decodificadores exceso-3 y exceso-3 Gray a decimal | el mismo DIP que el 7442, con otra codificación de entrada |
| `7458` / `7464` | doble AND-OR (3+3 y 2+2) y AOI de 4-2-3-2 | los nombres de la serie + la regla de patas, verificada contra el 7442 del datasheet |
| `7476` | doble JK con PRE y CLR | **el pinout de la serie**, que no es el del 7476A: van los dos por separado |
| `7487` | verdadero/complemento, cero/uno de 4 bits | `portNames` de la serie (sus constantes de pata estaban mal: ponían A3 en la 7, que es GND) |
| `74173` | registro D de 4 bits, salida de 3 estados | las constantes de pata de la serie |
| `74182` | generador de acarreo anticipado | ídem, con la lógica de `propagate()` |
| `74299` | registro universal de 8 bits | ídem; las ocho IO se leen al cargar y se escriben con `nOE1`/`nOE2` a 0 |
| `74381` | ALU de 4 bits | ídem, con la tabla de función del datasheet (000 borrar … 111 todo a 1) |
| `744060` | contador de rizado de 14 etapas | ídem; cuenta con el flanco de **bajada**, como el integrado |
| `74670` | fichero de registros de 4 × 4 | ídem; escribe con el flanco de bajada de `nWE` y lee con `nOE` a 0 |

El catálogo pasa de **105 a 117 integrados** (88 de la serie + 28 complementos
+ la PLA) y de 52 a **57 secuenciales**. Los doce entran en el grupo
«Complementos» de la paleta, con familia de símbolo asignada (`aoi`, `decoder`, `ff`, `register`,
`shift`, `alu`, `adder`, `counter`, `buffer`), así que se dibujan con su silueta
y sus patas numeradas igual que el resto.

**El `74123` entró después**, en la séptima tanda (§4.24): el motivo por el que
estaba fuera era falso —la serie tampoco tiene modelo RC analógico; cuenta el
ancho en ticks del simulador— y se porta su misma cuenta.

**Z-order, de paso.** Era la entrada de Edición que sí se notaba. Los cables se
pintan antes que las piezas y las piezas en el orden de `circuit.comps`, así que
«al frente» es mover la pieza al final de ese array y «al fondo», al principio:
`reorderSelection(where)` en `schematic-editor.js`, botones **Al frente** y **Al
fondo**, y `Ctrl+Mayús+↑` / `Ctrl+Mayús+↓`. Se hace sobre el mismo array (no se
reasigna) porque el resto del programa guarda la referencia, y pasa por
`onChange('order')`, así que se deshace como cualquier otra edición.

**Verificación.** `tests/ttl-extra.test.js` (34), `tools/t-ttl.cjs` (31 en
Chrome: los doce salen en el selector, se dibujan con su nombre, se montan en el
2D y la tabla se rehace) y `tools/t-zorder.cjs` (7: el orden del DOM cambia,
deshacer lo devuelve y no se pierde ninguna pieza).

### 4.24 El símbolo de la hoja entero y los menús al 58 de 69 (24 oct 2026)

La séptima tanda cierra las tres entradas de menú que quedaban por valor y
corrige un motivo que estaba mal escrito.

**El `74123` sí entra, y el motivo de que no estuviera era falso.** Se decía que
la pieza calcula el ancho del pulso con un RC «contra un reloj de pared» que
este motor no tiene. No es así: la hoja de datos de la serie dice que *«the
simulator has no analog RC model»* y que el ancho se cuenta en **ticks**,
`max(1, round(tW · f))` con `tW = 0,45 · R · C`. Es la misma discretización que
hace este motor al asentar, así que se porta la misma cuenta
(`widthTicks()`, exportada para que la prueba y el panel no tengan dos
fórmulas). Con los valores por defecto (10 kΩ, 100 nF) el pulso dura un tick a
cualquier frecuencia razonable, que es exactamente lo que pasa aquí. Con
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
un proyecto empaquetado. Al abrirlo se recuperan las hojas, cuál era la
principal y cuál estaba abierta: el archivo de proyecto y el de una hoja suelta
son el mismo formato, así que «Abrir» sirve para los dos.

**Lo que queda en «no aplica» son once entradas, y ninguna es una función del
editor**: cerrar la ventana, salir, extraer y ejecutar el proyecto, añadir e
importar VHDL, habilitar y generar VHDL, cargar bibliotecas externas, el visor
de ensamblador y el sitio del proyecto. Todas existen en un editor de
escritorio porque sirven a la placa, a una FPGA o al propio escritorio; en una
página estática no hay nada que ejecutar. Se quedan escritas, apagadas y con el
motivo en el `title`, que es la regla de la barra desde el principio.

**Verificación nueva, y es la que faltaba.** `tools/t-menu-all.cjs` (36
comprobaciones en Chrome) abre los cinco menús, cuenta las 69 filas, comprueba
que las 11 apagadas explican por qué, y **pulsa una por una las 52 entradas con
acción** recargando la página antes de cada una: ninguna puede contestar «esa
acción todavía no hace nada» ni dejar un error en la consola. Además comprueba
de verdad las cuatro cosas nuevas: que «Exportar proyecto» descarga un archivo
con el mapa de hojas, que añadir un punto de control escribe el vértice en el
texto y el plano pasa a dibujar el trazo, y que «cambiar de lado» mueve el punto
de la pata en el modelo. `tests/menu-tree.test.js` sube a 16: ahora también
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
- **`t-menu-parity`** miraba el divisor de bus por el campo de texto `bits`,
  que se quitó a propósito cuando el reparto pasó a la rejilla (§4.20). Reescrita
  esa parte: lee las filas `[data-split]`, deja dos ramas (bit 7 de uno, bits 0-3
  de cuatro), borra las que sobran y comprueba que quedan **tres patas** y que el
  modelo escribe las dos formas (`bits: '7;0-3'`, `fan: '1,4'`). 21 ok.
- **`t-menu`** daba por hecho que subir R alarga el pulso del 74123. Con los
  valores por defecto (10 kΩ, 100 nF) y el reloj a 1 Hz el pulso es **1 tick suba
  lo que suba R**: es la cuenta de la serie (`max(1, round(0,45·R·C·f))`), no un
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

La pregunta era si el capítulo del entorno digital se podía cerrar diciendo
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
del flanco compartido. El catálogo pasa a **119 piezas** (88 de la serie + 30
complementos + la PLA).

**El simulador analógico ya guarda.** `js/sim/store.js` guarda en
`wireboard.sim.v1` con lista blanca de los siete tipos de dispositivo, tira los
cables que apuntan a piezas que ya no están, renumera `seq` y devuelve `null`
ante basura (JSON roto, versión desconocida, `localStorage` de sólo lectura en
modo privado). Se guarda con retardo de 400 ms al final de `doRender()` y a la
fuerza en `pagehide`/`visibilitychange`. 12 comprobaciones de unidad con un
`localStorage` falso y 9 en Chrome real (colocar, recargar, seguir).

**`git init`.** El `.gitignore` estaba escrito desde hacía tandas, pero no había
repositorio. El primer `git add -A` metió el material de consulta (3,1 GB) y se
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
`--fast`, **36 · 1106 · 10 s**. Menús: **59 de 69** (10 `na`, todas
del escritorio o de la FPGA). Las 53 entradas con acción se pulsan de
verdad en `tools/t-menu-all.cjs` (41 ok), incluida la nueva de VHDL, que
comprueba la descarga, el sufijo `.vhd`, `entity … is`, `architecture rtl of`,
las dos bibliotecas `ieee` y el mensaje de estado.

### 4.27 El bus de la placa: ocho cables que se ven como un cable (24 oct 2026)

Quedaba una sola cosa de fondo en el 2D: un bus de 8 era **ocho cables**. Ya
no: un grupo de cables en paralelo se dibuja como una línea gruesa con una
derivación corta a cada pata y un rótulo `×N`, igual que un cable de varios
bits.

**Qué es y qué no es.** El bus **no cambia la electricidad**: son los mismos
cables, con las mismas redes, y `buildNets()` no sabe que existe. Lo único que
cambia es cómo se pintan. Eso se comprueba en la suite comparando el reparto
pata → red antes y después de agrupar: tiene que ser idéntico, pata por pata
(`tests/bus.test.js`). Si algún día alguien convierte el bus en «una conexión»
que une ocho patas, esa prueba se pone roja, que es exactamente lo que hay que
evitar: un bus de 8 no es un cortocircuito de 8.

**Qué cables forman un bus.** Los que van entre **los mismos dos componentes**
con el **mismo desplazamiento de pata** en los dos extremos y forman una racha
contigua (`busRun()`). Así, de un integrado a otro, las patas 3..10 se agrupan
y una pata suelta que va a otro sitio no entra por error; un hueco en medio corta
el bus en dos. El tope son **8** cables, que es el ancho de un puerto de datos
razonable en una placa (recortando el lado que más sobre para no perder el cable
pulsado).

**Cómo se usa.** Se elige un cable en el 2D o en el 3D y el panel ofrece
*Agrupar N cables en bus*, con el número delante para que nadie se lleve la
sorpresa después. El bus se elige entero (una pulsación sobre la línea gruesa),
*Supr* lo borra con sus cables y *Deshacer bus* los deja sueltos. Sobrevive al
guardado (`buses` dentro de `wireboard.digital.lab.v1`) y, si se borra un cable
suelto del grupo, el bus **se encoge**; con menos de dos deja de ser un bus y
desaparece.

**Las tres trampas que costaron el rato.**

1. **`recalc()` o no hay nada.** Agrupar tocaba el modelo pero no volvía a
   pasarlo a las vistas ni a `localStorage`: el mensaje decía «6 cables
   agrupados» y en pantalla no había ningún bus. Es el fallo más tonto y más
   difícil de ver de todos, y lo cazó la sonda del navegador, no la de Node.
2. **Los integrados se pintan encima de los cables.** Un clic «en el centro del
   cable» puede caer sobre el cuerpo de un integrado y seleccionar el integrado.
   La sonda tiene que pulsar sobre el trazado, no sobre la caja; y el mismo
   aviso sirve para quien depure a mano.
3. **El 3D es WebGL.** Ahí no hay DOM que consultar, así que el recuento de
   buses se publica en `stats()` (`__bw3d.stats().buses`), que es lo que ya se
   hacía con cables, patas y segmentos.
4. **El historial también había que tocarlo.** `labForHistory()` copiaba
   comps, cables, contadores y `seq`, y de los buses no sabía nada: deshacer
   cualquier cosa devolvía los cables y **deshacía el grupo de paso** (o lo
   dejaba huérfano al rehacer). Ahora viajan con el paso, y se descartan los
   buses del historial cuyos cables ya no estén, con la misma regla que al
   cargar del disco. Lo comprueba la sonda: `Ctrl+Z` quita el bus y deja los 17
   cables; `Ctrl+Y` lo devuelve.

Cierre medido: **39 suites · 1128 comprobaciones · 0 fallos · 85 s**;
`--fast`, **37 · 1120**. La suite nueva es `tests/bus.test.js` (13
comprobaciones) y la sonda nueva es `tools/t-bus.cjs` (**20**, contra el árbol y
contra `dist/`): agrupar, redes intactas, deshacer/rehacer, encogerse, borrarse,
recargar, 2D y 3D, sin un solo error de consola.

### 4.28 El 3D como entorno de montaje: arrastrar y soltar y menú contextual (24 oct 2026)

Montar en 3D con comodidad son **gestos**, no modelos: lo que se hace con el
ratón. Faltaban dos, y son la mitad del trabajo:

**Arrastrar una pieza de la paleta y soltarla en la placa.** Antes el único
camino era pulsar la pieza y que cayera en el primer hueco libre, que está bien
cuando da igual dónde, y es un estorbo cuando no. Ahora cada pieza de la paleta
es `draggable` y lleva `data-drag-kind` / `data-drag-id`; las vistas saben decir
**dónde cae** un punto de la pantalla (`dropAt()`): en el 2D por el agujero más
cercano —columna y banda— y en el 3D con el mismo rayo contra el plano del
banco que ya usa el resto de la vista. Si ahí no cabe, la pieza va al primer
hueco libre **y el estado lo dice**: colocarla encima de otra sería conectar
patas que nadie ha cableado.

**Menú contextual con el botón derecho.** Girar 180°, duplicar, seleccionar y
borrar en un integrado; agrupar en bus, deshacer el bus y borrar en un cable;
deshacer o borrar en un bus; cambiar el valor y borrar en una pieza. La vista
sólo dice **qué** se ha pulsado y **dónde**; la lista de acciones se arma en la
aplicación, que es la única que sabe si ese cable tiene un bus al lado. En el 2D
se resuelve con `closest()`; en el 3D, con el rayo y el mismo orden de
prioridad que el clic normal.

**Las tres trampas, que costaron más que el código.**

1. **El esquemático sincronizado es un recuadro flotante encima del lienzo** y
   se come los clics de la esquina inferior derecha del 3D. Para el usuario es
   lo correcto (es un panel), pero una sonda que pulse «en el 3D» ahí está
   pulsando el panel: hay que elegir un punto fuera del recuadro.
2. **La pata está fuera del cuerpo.** Con el botón derecho sobre el pin 1 el
   rayo no tocaba `chipMeshes` y no salía menú, como si el 3D no tuviera
   ninguno. Ahora `pinMeshes` se comprueba también y devuelve su integrado.
3. **Los elementos se van con cada repintado.** Seleccionar un cable vuelve a
   pintar el SVG, así que el elemento que se acaba de pulsar ya no está en el
   documento: el `contextmenu` que se lanza después sobre él no llega a nadie.
   La sonda tiene que volver a buscarlo (y a buscar un punto del trazado donde
   de verdad haya cable debajo: los integrados se pintan encima).

Cierre medido: **39 suites · 1128 comprobaciones · 0 fallos** (la suite de Node
no cambia: esto es interacción de navegador) y la sonda nueva
`tools/t-3d-edit.cjs`, **19 comprobaciones** contra el árbol y contra `dist/`:
soltar en la columna 30 del 2D y en la 55 del 3D, menú del integrado en las dos
vistas, duplicar, girar, menú del cable con «Agrupar 6 cables en bus», Escape y
cero errores de consola.

Lo que **sigue quedando fuera**, para no vender humo: arrastrar una pieza a la
tira lateral no tiene sentido (las piezas no viven en la matriz, su posición es
la tira), la selección múltiple con recuadro sigue siendo cosa del esquemático, y
no hay equivalente de Arduino, ni texturas de cara por integrado, ni audio de
montaje.

### 4.29 El 3D con proyección, análisis, rejilla y ejes (24 oct 2026)

Un 3D de montaje no se termina con las piezas: falta todo lo que ayuda a mirar.
Se hizo el inventario de lo que hace falta para trabajar cómodo sobre la placa y
se reprodujo comportamiento a comportamiento.

Las piezas de la lista, una por una:

| Pieza | Qué hace | Cómo está aquí |
| --- | --- | --- |
| Cámara | órbita, zoom, pivote por teclado y cambio de proyección | órbita y zoom ya estaban; **faltaban pivote por teclado y proyección** |
| Modos de vista | normal · por tensión · por corriente | **modo de análisis de tres estados** |
| Análisis | suelo en rayos X y rampa de color por red | suelo en rayos X + rampa de color por red |
| Cable | conductor **y** funda, con sus radios y su corriente nominal | **funda translúcida** sobre el conductor |
| Tubo del cable | tramos que se cruzan sin solaparse | el tubo ya se generaba; la funda es el segundo tubo |
| Resaltado del agujero | aro en el agujero y contorno de la pieza | el aro ya estaba; **faltaba el contorno del integrado** |
| Rejilla del suelo | línea gruesa cada cinco pasos | **rejilla del suelo** con línea gruesa cada cinco |
| Ejes | tres ejes que giran con la cámara | **ejes X/Y/Z** en una esquina del lienzo |
| Guía de enganche | huella de la pieza al colocarla | **huella** de la pieza mientras se arrastra |
| Pieza base | contorno, puntos de enganche y guía | contorno y enganche, como arriba |
| Captura | imagen de la vista | ya estaba (`PNG`) |
| Deshacer y portapapeles | pila de estados | ya estaban en la aplicación |

**Proyección ortográfica.** El botón «Ortogonal» cambia entre
`PerspectiveCamera` y `OrthographicCamera` conservando ángulo y pivote. No es un
capricho: sin escorzo, dos columnas separadas se ven separadas en **toda** la
placa, y es la forma de comprobar de un vistazo que un integrado está donde toca.
El encuadre (`frame()`) se escribió para las dos: en perspectiva escala la
distancia, en ortogonal **abre o cierra el frustum**, que es lo que cambia el
tamaño aparente. El bucle de centrado es el mismo; sólo cambia qué se multiplica.

**Modos de análisis.** «Voltaje» y «Corriente» pintan cada cable con una rampa y
apagan la placa a rayos X para que el color se lea, con una leyenda que dice qué
mide y con qué escala.

- *Voltaje*: 0 V azul → 2,5 V gris → 5 V rojo. En un motor de niveles lógicos
  sólo hay dos valores, y el alto es el **VOH típico de la serie 74LS**.
- *Corriente*: la rampa va de azul a naranja a rojo sobre la **carga estimada**
  de cada red. El laboratorio digital **no resuelve MNA**, así que no hay
  amperios medidos: lo que se calcula es `nº de entradas × IIH/IIL` con los
  valores del datasheet 74LS de TI (20 µA en alta, 0,4 mA en baja). La leyenda lo
  rotula como *estimación*; prometer amperios medidos con un motor que no los
  mide sería mentir en la pantalla.

**El resto de la lista.** Funda del cable (el segundo tubo), contorno del
integrado bajo el puntero (caja de caras traseras algo mayor que el cuerpo: sólo
asoma el filo, que es lo que se lee como contorno), rejilla del
suelo con línea gruesa cada cinco pasos, ejes X/Y/Z pintados en un recuadro con
`setViewport` sobre el mismo lienzo, huella translúcida de la pieza que se
arrastra y flechas del teclado para mover el pivote.

**Las cuatro trampas.**

1. **`boardPins()` no sirve para un integrado.** Es la función de los módulos de
   biblioteca: para un chip del catálogo devuelve **dos patas «nc»**, así que la
   primera versión del cálculo de carga daba cero entradas en todas las redes y
   el modo corriente se quedaba en azul. La dirección de cada pata está en
   `chipMeta().dirs`, que es el dato con el que se dibuja el símbolo. Lo cazó
   `tests/analysis.test.js` contando las ocho entradas de un 7408.
2. **`maxMA` empezaba en 1.** Con un máximo real de 0,4 mA, la red más cargada
   se quedaba a media escala y la rampa no decía nada. Hay que buscar el máximo
   de verdad y sólo caer a 1 si no hay ninguna carga (para no dividir por cero).
3. **`setGrid(false)` no apagaba nada.** Cambiaba la bandera, pero el grupo de la
   rejilla ya estaba en la escena: el botón parecía muerto. Hay que guardar la
   referencia del grupo y tocar su `visible`.
4. **La rejilla y los ejes estropean cualquier medida del encuadre.** Se dibujan
   por fuera del montaje (alrededor de la placa y en una esquina del lienzo), así
   que la caja de «píxeles con algo dibujado» crece y la comprobación de «desde
   arriba se ve como un plano» pasó de 2,5:1 a 2,09:1 **sin que el encuadre
   hubiera cambiado**. La sonda apaga los dos antes de medir y los vuelve a
   encender para la captura.
5. **`camera.fov` y `camera.aspect` no existen en la cámara ortográfica.** Al
   pasar a ortogonal y elegir una vista de la barra, `frame()` leía `camera.fov`
   (`undefined`) y `camera.aspect` (`undefined`): el frustum y el objetivo se
   llenaban de `NaN` y **el lienzo se quedaba en negro**. El campo de visión hay
   que pedírselo siempre a la cámara en perspectiva, y la relación de aspecto de
   una ortogonal se saca de su propio frustum
   (`(right−left)/(top−bottom)`). Costó dos pasadas porque la primera sonda
   cambiaba de proyección **sin** cambiar de vista, y el fallo sólo aparece al
   hacer las dos cosas. La sonda ahora hace las dos y comprueba que el frustum
   sigue siendo un número finito.

Cierre medido: **40 suites · 1140 comprobaciones · 0 fallos** (94 s), con
`tests/analysis.test.js` (**12**) nuevo y `tools/t-mount-3d.cjs` (**29**) nuevo;
`t-mount-2d` sube a **25** y siguen verdes `t-guide` (17), `t-board-views` (16),
`t-note` (12), `t-display` (9), `t-audit-features` (31) y `t-menu` (30).

**Lo que NO se ha hecho, y por qué** — para no vender humo:

- **Corrientes de verdad.** Un análisis nodal resuelve MNA; aquí se estima la
  carga de entrada. Es la única pieza que exigiría un núcleo aparte (está en la
  deuda de §8).
- ~~**El IDE y el compilador de Arduino.**~~ **Hecho en §4.30**: compilador
  propio del subconjunto de C++ de un sketch, micro con reloj virtual, IDE con
  monitor serie y el Uno en el 2D y en el 3D.
- **Bloom, oclusión ambiental, sombras por calidad y escala de render.**
  `setShadows()` existe en la API, pero la barra no los ofrece porque en WebGL
  el coste no compensa.
- ~~**El gizmo de transformar**~~ **Hecho en §4.45**, sólo con mover en X/Z y
  girar: un gizmo de tres ejes sobre una placa de agujeros sería más estorbo
  que ayuda.
- ~~**El osciloscopio y el analizador dentro del 3D**~~ **Hecho en §4.44**: la
  ventana flotante del osciloscopio, con canales por red, leyendas
  y medidas, en 1 y 0. Sigue fuera de esto: el texto libre en 3D y las texturas
  de cara por integrado.

### 4.30 Arduino en la placa, el IDE, los modelos del 3D y la verdad de la lógica (24 oct 2026)

Encargo: «revisa todo; usa todo lo que sabemos del 3D digital —su lógica, cómo
construye sus modelos, su Arduino y el IDE—, y confírmame que el 2D, la tabla y
el esquemático dicen la verdad según sus inspiraciones».

**1 · La lógica, comprobada sin el código que se prueba**
(`tests/logic-proof.test.js`, nuevo). La respuesta se calcula por fuerza bruta
y se compara con la de la aplicación:

- **QM contra un buscador exhaustivo propio**: las 13 302 combinaciones de
  1–3 variables con 0/1/X y las **65 536 funciones de 4**, en SOP y en POS. Se
  exige forma correcta **y mínima** (términos, y a igualdad, literales).
- **Cadena entera**: tabla → `fromTable` (4 modos) → `buildBoard` (lo que pintan
  el 2D y el 3D) → `labFromBoard` → `settle` **pata a pata** con el pinout del
  catálogo → tabla. En la sesión se pasaron 480 circuitos (hasta 6 variables y
  4 salidas, con X) y 600 funciones de 4–6 variables con X; la suite deja una
  muestra de 40 tablas × 4 modos para que tarde 2,5 s.
- **Pinouts contra el datasheet**, escritos a mano en la prueba (13 integrados).

Lo que destapó, y se arregló:

| Defecto | Dónde | Efecto |
| --- | --- | --- |
| La reducción de filas borraba el primo de índice mayor entre dos que cubrían lo mismo, **sin mirar los literales** | `qm.js`, `chooseCover` | Unos {0} con X {1,2,3,4} daba `B'·C'` en vez de `A'`; 1 922 de las 65 536 funciones de 4 variables salían con un literal de más (nº de términos siempre mínimo, nunca una forma errónea) |
| El **74266** tenía las salidas de un 7486 (3/6/8/11) | `catalog-extra.js` | Su datasheet las pone en **3/4/10/11**, como el 74386. Venía heredado de la tabla de la serie (`outputPorts = {3, 6, 8, 11}`); el 747266 igual |
| La definición del **7430** en `gates.js` tenía G/H en 12/13 | `gates.js` | Muerta (el catálogo la sobrescribe con 11/12, que es lo bueno), pero mentía a quien la leyera |

**2 · El Arduino** (`js/digital/arduino/`, nuevo, ~2 600 líneas):

- `compiler.js` — el «Verificar» del IDE. Subconjunto de C++ de un sketch a
  funciones generadoras de JS, **con los tipos del ATmega328P**: `int` de 16
  bits (32767 + 1 = −32768, `300 * 200` = −5536), `byte` de 8, `long` de 32,
  `float` = `double` de 32, división entera que trunca, promociones y
  conversiones de C. Preprocesador (`#define` de objeto y de función,
  `#if/#ifdef`), arrays 1D/2D con comprobación de límites, `String` básico,
  `static` locales, `enum`, `switch` con caída, recursión y prototipos
  implícitos (como el IDE). Los errores salen con **línea y columna** y como
  clave traducible (97 mensajes en tres idiomas). No hay punteros, `struct` ni
  clases: se dice, no se finge.
- `runtime.js` — el micro. Reloj **virtual** en µs: `delay()` lo avanza y
  `millis()`/`micros()` lo leen (`micros` de 4 en 4, como el Uno). Presupuesto
  de pasos por fotograma (`frameSteps`) para que un `while(1)` no
  cuelgue la página, y se informa del % de tiempo real que se consigue.
  `pinMode/digitalWrite/digitalRead/analogRead/analogWrite` (con la regla de
  `wiring_analog.c` para patas sin PWM), `shiftOut/shiftIn` línea por línea de
  `wiring_shift.c`, `pulseIn`, `tone/noTone`, `map/constrain/random`,
  `bit*`, `Serial` (print con BIN/HEX/decimales, `available/read/parseInt`)
  e **interrupciones en D2/D3**.
- `attach.js` — lo engancha al laboratorio: cada escritura que cambia una pata
  resuelve el circuito al momento, así los ocho flancos de un `shiftOut()`
  llegan al 74HC595 uno a uno. En `engine.js` el Uno es la pieza `mcu` (26 patas;
  5V/3V3 a VCC y los tres GND a GND) y sus salidas mandan sobre su red con el
  mismo control de conflictos que un integrado.
- `ide.js` + pestaña **Arduino** — editor con números de línea y coloreado del
  IDE 2, Verificar/Subir/Detener/Reiniciar (Ctrl+R / Ctrl+U), consola, monitor
  serie con fin de línea y baudios, nueve ejemplos propios (Blink, pulsador,
  semáforo, contador, **74HC595 con shiftOut**, melodía con `tone()`,
  interrupción, órdenes por serie y **el Arduino que prueba un 74LS08**) y
  velocidad (tiempo real, ×0,5, ×0,25, ×0,1). El sketch va en `comp.code`: se
  guarda con el montaje, dentro de la propia pieza.
- `tone()` hace sonar el **zumbador** de la red a la frecuencia del sketch
  (`audio.js`).

Lo que se hace distinto **a propósito** de un intérprete de Arduino al uso:

| Lo habitual | breadwire |
| --- | --- |
| `millis()` de un cronómetro de pared; `micros()` = `ms·1000` | reloj del micro; `micros()` de 4 µs |
| `delay()` trunca a `short`: más de 32,7 s se vuelve negativo | sin truncar (hay prueba) |
| `FALLING` dispara en subida, `RISING` en bajada y `LOW` en alto | los de la hoja de datos (2/2/4 disparos en la prueba) |
| `CheckInterrupts` lo tiene que llamar el sketch | se despachan solos |
| sin comprobación de tipos ni de aridad | errores con línea, como `avr-gcc` |
| `analogRead` sobre MNA (tensiones de verdad) | motor lógico: 0 o 1023, y se dice |

**3 · Los modelos del 3D.** Pocas mallas reutilizadas (55 para todo el
catálogo) y las posiciones en mm sobre paso de 2,54, con cada cable como
**cuatro puntos**: sube, cruza a 9,7 mm y baja. Sin copiar ninguna malla ni
textura:

- **Dos niveles de detalle** en los integrados: cuerpo con aristas redondeadas
  de cerca, caja de lejos.
- **Todas las patas en dos `InstancedMesh`**: una placa con diez integrados pasa
  de 140 mallas a 2 llamadas de dibujo.
- **LED de 5 mm** con patas, reborde con el lado plano del cátodo, epoxi
  translúcido, cúpula y dado.
- **Cables en «grapa»** (selector «Cables» del 3D) y **puntas metálicas** en
  cada extremo.
- **El Uno** modelado pieza a pieza a escala (placa extruida con sus taladros,
  cabeceras hembra de 8,5 mm, USB-B, jack, regulador, condensadores, el
  ATmega328P en DIP-28 con su cara rotulada, cristal, reset y los LED L/TX/RX/ON;
  el L sigue a D13, como en la placa real). En el 2D, con las cotas del R3 en milésimas
  —incluido el desfase de 160 mil entre D7 y D8—, compartidas por las dos vistas
  (`UNO` en `board.js`).

**Verificación**: `tests/arduino.test.js` (**27**), `tests/logic-proof.test.js`
(**5**, con 144 000+ funciones dentro) y la sonda `tools/t-arduino.cjs` (**21**
en Chrome: añadir el Uno, cablear D13, subir el Blink y ver parpadear el LED de
la protoboard y el L de la placa, el Uno en el 3D, cables en grapa, error con
su línea marcada, monitor serie de ida y vuelta, el sketch tras recargar y 0
errores de consola).

### 4.31 Datasheets, el montaje «más fácil», los pasos del traductor y la simbología (25 oct 2026)

Encargo: «que cada integrado sea verídico en 2D, 3D, esquemático y tabla según
los datasheets; que el traductor me dé la forma más fácil de montar sin
destruir nada; las pestañas Esquema · 2D · 3D del traductor como las del
entorno digital, fijas a la derecha; y confírmame la simbología».

**1 · Los integrados contra el datasheet.** El catálogo arrastraba varios
pinouts y comportamientos que no son los del chip real.

- `js/digital/lab/datasheet.js` (nuevo): capa de **reasignación de patas** que
  deja la lógica intacta y traduce números de pata (7473, 7475, 7476, 74107,
  74112, 74153, 74165, 74190–74193, 74290, 74293…, 29 en total).
- `js/digital/lab/catalog-fixes.js` (nuevo): lógica reescrita donde el
  comportamiento era otro (74109 J‑K̄, 74113, 74114, 74137, 74148, 74155,
  74168/169/669, 74195, 74241, 74259, 74279, 74299, 7447/74247, 7485, 74490,
  7492, 7495, 7451, 74298, 74196/197, 74170).
- **Montajes guardados**: `pinmap.js` (`PINMAP_VERSION = 2`) migra al cargar los
  cables del laboratorio y del esquemático a la pata nueva, y la barra de estado
  lo avisa.
- **Cotejo con vectores reales** (`tests/datasheet.test.js`): si existe
  `tests/fixtures/minipro-vectors.json` (se baja con `node tools/fetch-vectors.mjs`
  y **no** va al repositorio) se pasan los vectores de un programador de
  integrados a 101 piezas. De 44/87 que coincidían se pasó a todos menos 7451
  (la base trae el estándar, el catálogo el AOI del SN74LS51). 7477 sigue sin
  fuente legible.

**2 · Simbología, la misma en todas las vistas**
(`tests/symbology.test.js`, nuevo): para los 119 integrados, el plano marca como
alimentación exactamente VCC/GND del datasheet, el 2D rotula cada pata con su
nombre del catálogo, en la placa cada pata cae en su agujero (la 1 junto a la
muesca) y los cables de alimentación salen de las patas del datasheet.

En el **traductor** se corrigieron tres mentiras:

| Pieza | Antes | Ahora |
| --- | --- | --- |
| Op-amp genérico | «DIP» de 5 patas (3 + 2) que no existe | DIP‑8 del TL081/741: 1 offset, 2 IN−, 3 IN+, 4 VCC−, 5 offset, 6 OUT, 7 VCC+, 8 NC |
| ACS712 | cabecera VCC · GND · OUT | VCC · OUT · GND, como el módulo |
| DIP en 2D/3D | solo las patas conectadas; punto de la pata 1 siempre arriba a la izquierda y muesca en el lado largo | todas las patas (las libres sin red), muesca en el lado corto de la pata 1 y punto junto a ella, girando con el integrado |

El orden de patas se publica como `window.WIREBOARD_DIP_PINS` (LM311, LM358,
op-amp) para que el 2D y el 3D pinten las libres. Captura de comprobación:
`node tools/shots-simbolos.cjs`.

**3 · «Más fácil» en el traductor** (casilla en 2D y 3D, encendida de serie).
`translateCircuit(…, { easiest: true })` prueba seis variantes (la de siempre,
tres semillas del optimizador con peso a los cables, «tiras» y «compacto»), y
se queda con la de menor **coste de montaje** (`WIREBOARD_EASE.easeOf`: cables,
longitud, cruces, solapes, ancho y cables largos) solo si verifica, no trae más
avisos y **ningún cable da más rodeo** que el peor de la de siempre. Sin la
casilla, la salida es byte a byte la de antes. Banco de 30 circuitos al azar:
cables 15,6 → 13,1 (−16 %), longitud 102,8 → 79,9 (−22 %), solapes 9,7 → 5,8.

Se probó elegir la variante sin el reparto del mando de densidad (para que el
ancho compacto no dependiera del mando), pero baja el beneficio a 14,6 cables:
la mejor colocación depende de la densidad pedida. Así que con «Más fácil» cada
posición del mando busca el montaje más fácil a esa densidad;
`modules.test.js` comprueba que el reparto sigue creciendo paso a paso, y las
cifras exactas del mando (60 %, 96 %, ancho compacto fijo) con la casilla
apagada.

**4 · Del traductor al entorno digital.** El digital ya tenía «Fijar» y la
guía de montaje. Faltaba la idea de **proximidad**: `assignChips`
(`js/digital/board.js`) colocaba los integrados por número de compuertas, sin
mirar cuáles se cablean entre sí. Ahora `orderByNets` los reordena para que los
que comparten redes queden juntos (intercambio de parejas mientras baje la
suma de separaciones por red). No toca las compuertas de cada integrado ni sus
nombres U1…Un, respeta las columnas puestas a mano y se queda con el orden de
siempre si no gana. En 300 tablas al azar de 4–6 variables: cable entre
integrados 793,6 → 613,1 (−23 %).

**5 · Pestañas de pasos.** En `index.html`, `protoboard.html` y
`protoboard3d.html` la caja de pasos es ahora `<nav class="step-box step-tabs">`
con los mismos iconos y estilo que `.sim-tabs` del digital: la activa con
nombre y color de acento, las otras solo icono. Van fijas en el extremo derecho
de la barra (la barra les reserva el hueco con `padding-right`) y por debajo de
1100 px pasan al final de la barra. Captura: `node tools/shots-traductor.cjs`.

### 4.32 Aspecto 3D común, animaciones y foco del esquemático sincronizado (25 oct 2026)

Encargo: «modelos 3D más bonitos, consistentes y reales en todos los entornos,
mejores animaciones (también en el digital) y que al tocar un integrado el
esquemático de arriba enseñe sus conexiones, como la animación del traductor».

**1 · Estudio común (`js/three-look.js`, nuevo).** El traductor tenía tono ACES,
entorno (RoomEnvironment) y sombras suaves; el digital y el simulador, luz plana.
Ahora las tres escenas usan `setupRenderer` + `addStudio` (entorno, luz principal
con sombra que sigue al montaje con `aimKey`, relleno cálido y contraluz), la
tabla de colores `LOOK`, un animador por clave (`createAnimator`: el valor vive
fuera de la malla, así sobrevive a las reconstrucciones), `cameraFlight` y
`haloTexture` (halo del LED por color, compartido y nunca liberado).

**2 · Simulador 3D (`js/sim/view3d.js`, reescrito).** PCB de FR-4 con máscara
brillante, cantos redondeados, serigrafía y pads de cobre; piezas apoyadas
sobre la placa (antes medio hundidas) con patas dobladas que entran en su pad;
resistencia con perfil real y **las bandas de su valor** (`resistorBands`); pila
de 9 V con broches; LED de 5 mm; interruptor de palanca. Arreglos: los cables
salían todos blancos porque `netColor` da `hsl(190 62% 58%)` y `THREE.Color` no
entiende esa sintaxis (`cssColor`); y la cámara se reencuadraba de golpe con
cada cambio (ahora solo cuando cambia el tamaño de la placa). Sonda:
`window.__bwsim3d`.

**3 · Animaciones.**
- Digital 3D: el LED se enciende y se apaga con fundido (material, halo y luz);
  la palanca y el pulsador se mueven; un cable destella cuando su red cambia de
  valor; el halo de selección y los anillos de red laten; la escena sube al aparecer.
- Simulador 3D: brillo del LED y palanca animados, subida de entrada, vuelo de cámara.
- Traductor 3D: al cambiar el circuito las piezas caen en la placa una tras otra
  y los cables crecen después (`tickDrops`). No se dispara con los mandos.
- Digital 2D: `markChanges` (view2d.js) compara con la pasada anterior y marca solo
  lo que cambió: palanca (`flip`), LED (`flip`, destello al encender) e integrado
  recién elegido (`pop`). Respeta `prefers-reduced-motion`.

**4 · Foco del esquemático sincronizado.** `schematic-editor.js` expone
`setFocus({ comps, pins })`. `app.js` (`syncMirrorFocus`) lo alimenta con el
integrado elegido en la placa 2D/3D, usando `_cpin` de `lab/links.js` (pata de la
placa → compuerta y pata del plano). En el espejo: lo demás se atenúa, las
compuertas del integrado se encienden con destello, la red completa de cada pata
se ilumina con flujo animado, cada pata lleva el número físico («U1·3») y la
vista viaja hasta encuadrarlo (`animateView`). Las animaciones CSS llevan un
retraso negativo para no reiniciarse en cada repintado.

Capturas de comparación: `node tools/shots-3d.cjs <sufijo>` (digital 2D con y
sin foco, espejo ampliado, digital 3D, simulador 3D, traductor 3D). Copia previa:
`backup/2026-10-25-pre-3d-look/`.

### 4.33 Estética estilo Claude: temas «Arcilla» y «Marfil» (25 oct 2026)

Encargo: «mejora la estética de las interfaces y los temas, todo breadwire a
modo Claude profesional, y optimiza lo que veas».

- **«Arcilla» es el nuevo Predeterminado** (`:root` de `css/theme.css`): carbón
  cálido `#1f1e1d`, texto marfil, acento fijo arcilla `#D97757`, superficies casi
  opacas con bordes finos y sombras discretas. El predeterminado anterior sigue
  como tema **«Tostado»** (`data-theme="toast"`, con su cian).
- **«Marfil»** (`ivory`), tema claro nuevo y el que aplica el botón «Claro»:
  papel `#f5f4ef`, tinta `#1f1e1d`, bordes oscuros finos, arcilla `#c96442` en
  los rellenos con texto blanco.
- **Resplandores con `--glow`**: los 97 halos `0 0 Npx rgba(var(--accent-rgb),A)`
  de todos los CSS llevan ahora `calc(A * var(--glow,1))`. Vale 1 en los temas de
  siempre (sin cambios) y .28/.22 en Arcilla/Marfil.
- **Bloque «Estilo Claude»** al final de `theme.css`: títulos con serifa del
  sistema (`--serif`: Iowan/Palatino/Georgia, sin descargar fuentes) en la
  portada, paneles y tutorial; botón principal plano; engranaje plano; selección
  y barras de desplazamiento a juego.
- `js/theme.js`: `BASE_THEMES` con `toast` e `ivory`, `CLAY`, `effectiveAccent`
  fija el acento en Arcilla/Marfil (cian en Tostado). El script de arranque en
  línea de las seis páginas conoce los temas nuevos (sin destello al cargar).
  `SCENE_THEME` del traductor 3D tiene los tres. Textos y nombres en ES/EN/JA.
- Los lienzos 3D del digital y del simulador usan `--stage-bg` del tema en vez de
  un azul fijo.
- **Optimización**: el 3D digital y el del simulador repintaban a 60 fps aunque
  no se moviera nada; ahora, en reposo, a 10 fps como mucho, y a velocidad
  completa con cámara, animación, puntero o cambio (`fastUntil`).

Capturas: `node tools/shots-ui.cjs <sufijo> default,ivory` (las seis páginas por
tema). Copia previa: `backup/2026-10-25-pre-tema-claude/`.

### 4.34 Cuenta con Google: cimientos, sin tocar el modo local (25 oct 2026)

Plan 01, **fases 1 y 2** y la base que faltaba. El plan pide que la app siga
funcionando entera sin cuenta, y eso manda sobre todo lo demás: con
`js/auth/config.js` vacío no se descarga el SDK, no se hace ni una petición y el
engranaje es exactamente el de antes.

**Lo que había antes y no se podía saltar.** El plan 01 da por hecho un «modelo
de proyecto» (tarea `02/P1-08`) que no existía: un proyecto eran catorce claves
sueltas de `localStorage`. Sin él no hay nada que subir a una cuenta ni que
meter en un archivo. Así que se hizo primero:

- **`js/project-model.js`** — `collectProject(kind)` / `applyProject(p)` con
  `format: 1`, más `migrateProject()`, `isProject()`, `projectFromJson()` y
  `projectFileName()`. Documentado en **`docs/FORMATO-PROYECTO.md`** (qué clave
  escribe quién, qué viaja y qué no, y las dos numeraciones de versión).
  - Dos decisiones que valen la pena: **abrir un proyecto no toca el otro
    entorno** (un esquema analógico no puede borrar el montaje digital a medias)
    y **`sim` se escribe pero no se borra** si el proyecto no lo trae.
  - `tests/project-model.test.js` (**13**): la ida y vuelta deja `localStorage`
    idéntico, un proyecto del mismo tipo borra lo que no trae, el otro entorno
    sobrevive, las preferencias no viajan y un archivo que no es un proyecto se
    rechaza sin tocar nada.

**El SDK, vendorizado y perezoso.** `vendor/supabase-js/supabase.mjs` (217,5 KB,
sha256 `a6eb850d…`) es `@supabase/supabase-js@2.118.0` empaquetado con esbuild
(`--platform=browser --format=esm --minify`), así que **no tiene ni un import
externo**. `js/auth/client.js` lo pide con `import()` la primera vez que alguien
pulsa «Iniciar sesión»: las siete páginas no cargan 217 KB que la mayoría no usa.

**`js/auth/session.js`** — `signInWithGoogle`, `signInWithEmail`, `signOut`,
`currentUser`, `onAuth`, `ready`. Tres cosas que hace y no el SDK: nunca lanza
(devuelve `{ok, error}` con la clave de traducción ya puesta), limpia el `?code=`
de la URL al volver (si se queda, recargar canjea un código gastado) y no toca
`wireboard.*` al cerrar sesión. Usa **redirección, no ventana emergente**, porque
los bloqueadores y Safari iOS cierran las emergentes. `createSession(resolveClient)`
permite probarlo con un cliente falso: `tests/auth-session.test.js` (**15**).

**`login.html`** (`css/login.css`) — botón oficial de Google (logo «G» de cuatro
colores, texto oficial en los tres idiomas, fondo `#fff`/`#131314` según el tema
claro u oscuro), enlace mágico por correo, «Seguir sin cuenta» y un aviso claro
cuando no hay proyecto de Supabase configurado, en vez de un botón que no hace
nada. Sin scroll horizontal a 360 px. La guía de marca pide Roboto Medium; se usa
la tipografía de la casa para no volver a depender de un CDN.

**El bloque «Cuenta»** (`js/auth/account-menu.js`) — se cuelga del engranaje con
un **`registerSettingsSection(fn)`** nuevo en `js/theme.js`, que encola el grupo
si el panel aún no existe (lo normal: la sesión se resuelve después). La cabecera
**no gana ni un botón**. El grupo se llama «Tu cuenta» porque **«Cuenta» ya era la
clave de «Count»** de los contadores; el test de i18n lo cazó.

**`supabase/migrations/0001_init.sql`** — `profiles`, `projects`, índices,
`touch()`, alta de perfil al registrarse, RLS y políticas (cada uno lo suyo, los
públicos solo lectura) y el bucket privado `thumbs` con cuatro políticas por
carpeta. Es lo que el dueño pega en el SQL Editor.

**Verificación.** `tools/t-account.cjs` (**35 ok**): sin configuración no aparece
el grupo, **no se descarga el SDK** (0 peticiones) y 0 errores de consola; con una
configuración de mentira el grupo aparece, se abre, lleva a `login.html?next=…` y
**el cliente del SDK se construye de verdad**; `login.html` en es/en/ja con el
texto oficial, 0 px de scroll a 360 px y los colores de marca en tema claro y
oscuro. `t-i18n-scan` en `en` y `ja`: **0**. `t-menu-all`: 41 ok. Suites:
**46 · 1220** (44 rápidas · 1212) al cerrar las fases 1–2; **50 · 1283**
(48 rápidas · 1275) al cerrar el plan entero (§4.35).

**Lo que quedaba del plan 01** (fases 3–5) se cerró el mismo día: ver §4.35.
Las fases manuales **L-01/L-02** (Google Cloud y Supabase) siguen pendientes de
quien tiene las cuentas; el código está listo para que solo haya que pegar dos
valores en `js/auth/config.js` y correr el SQL.

### 4.35 Cuenta con Google: sincronizar, compartir y cumplir (25 oct 2026)

Plan 01, **fases 3, 4 y 5**. Ya está todo lo que se puede hacer desde el código:
subir y bajar proyectos, autoguardado, «Mis proyectos», miniaturas, subir lo
local la primera vez, exportar los datos, borrar la cuenta, textos legales y CSP.
Quedan fuera solo **L-01** (cliente OAuth de Google) y **L-02** (proyecto de
Supabase), que necesitan las cuentas del dueño, y **L-18** (dominio y copias),
que es despliegue.

**`js/auth/cloud.js` (L-09)** — el CRUD de proyectos con las tres reglas que
importan: **sin sesión no se ejecuta nada** (la copia primaria sigue siendo
`localStorage`), **sin red no se pierde nada** (cola en
`wireboard.cloud.queue.v1`, tope de 20, y un guardado del mismo proyecto
sustituye al anterior porque subir cinco versiones intermedias no sirve de nada)
y **no se pisa trabajo ajeno** (el `update` se pide con el `updated_at` que se
recordaba; si PostgREST no encuentra la fila devuelve `null`, y eso es un
conflicto, no un error). `duplicateProject`, `restoreProject` —volver a meter una
fila con su mismo id, que es lo que hace posible el «Deshacer»— y `setPublic`.
`js/auth/db-supabase.js` traduce a llamadas del SDK y **no decide nada**: toda la
lógica que se puede romper en silencio vive en `cloud.js`, que sí tiene pruebas.
`tests/cloud.test.js` (**17**): alta y edición, sin sesión, conflicto (se devuelve
la remota, no se sobrescribe), cola y vaciado, fallo parcial, colapso de
operaciones, tope de 20, sesión caducada que no se apila, listar con filtros,
duplicar, borrar, renombrar, miniatura que falla sin tumbar el guardado y el
origen de una copia.

**Autoguardado (L-10)** — `js/auth/autosave.js`: 2,5 s de calma tras el último
cambio, `Ctrl+S`, `online`/`offline`, reintento cada 30 s, miniatura como mucho
una vez por minuto y **diálogo de conflicto** con dos salidas que no borran
trabajo («Cargar la de mi cuenta» / «Guardar la mía como copia»). No crea un
proyecto por su cuenta ni guarda sin sesión. Las páginas avisan con un evento
(`js/project-events.js`, `bw:project-changed`) en vez de que el editor arrastre
toda la capa de cuenta: lo lanzan `editor/persistence.js` y los cuatro `save*`
de `digital/app.js`, y el `<body>` dice de qué entorno es con
`data-project-kind`. El aviso vive en una **pastilla flotante**
(`js/auth/cloud-status.js`) porque cada página ya tiene su barra de estado y no
todas dicen lo mismo.

**«Mis proyectos» (L-11)** — `projects.html` + `css/projects.css` +
`js/auth/projects-page.js`. Rejilla de tarjetas 16:10 con tipo, «editado hace
2 h», marca de público, buscador (250 ms de espera), filtro por tipo, orden por
fecha o nombre, carpetas como filtros, «Ver más» por páginas de 60 y menú por
tarjeta con Abrir, Renombrar, Duplicar, Mover a carpeta, Compartir y Borrar con
seis segundos de «Deshacer». Sin sesión no hay rejilla: hay **puerta**, con el
botón que toca según el caso (entrar o volver). Los cuadros de texto son propios
(`askText`), no `prompt()`: el del navegador se puede bloquear y no sigue el tema.

**Miniaturas (L-12)** — `js/auth/thumb.js`. **No es una captura**: es un dibujo
del proyecto sobre `canvas` (placas, integrados, cables) porque una captura del
SVG saldría sin estilos —se pinta con clases de CSS— y porque hay que poder
hacerla también desde «Mis proyectos», donde no hay montaje dibujado. 480×300,
WebP 0.8 con PNG de reserva. `thumbShapes()` es puro y se prueba en node
(`tests/thumb.test.js`, **10**), que es donde salieron dos defectos reales: el
laboratorio digital solo dibujaba los integrados (los LED no aparecían) y una
coordenada `NaN`/`Infinity` de un proyecto importado sacaba el resto del dibujo
fuera del lienzo.

**Subir lo local (L-13)** — `js/auth/import-local.js`. La primera vez que hay
sesión, si quedaban circuitos en este equipo, se ofrece subirlos. Se pregunta
**una sola vez**: «subido» y «ahora no» se apuntan igual en
`wireboard.cloud.imported.v1`, porque un diálogo que sale en cada entrada es la
forma más rápida de que alguien lo odie. Cada entorno se sube por su lado (juntar
el esquema y el montaje daría un proyecto que se abre mal) y lo de este equipo no
se borra. `tests/import-local.test.js` (**19**).

**Mis datos (L-14)** — `js/auth/account-data.js`. Idioma y tema se guardan
también en `profiles`, con una regla que evita sorpresas: **lo local manda**; lo
de la cuenta solo se adopta donde este equipo no había elegido nada (la clave no
está, que es el caso de un navegador nuevo), y solo se sube lo que difiere.
«Exportar mis datos» descarga un JSON con la cuenta, el perfil y todos los
proyectos con su contenido, de cien en cien hasta que una página venga corta.
«Eliminar mi cuenta» pide **escribir el correo** y llama a la Edge Function.
`tests/account-data.test.js` (**17**).

**La Edge Function (L-15)** — `supabase/functions/delete-account/index.ts`. Es la
**única** pieza que usa `service_role`, y por eso vive en el servidor. Saca el
`uid` del **token**, nunca del cuerpo (si se aceptara un id del cliente,
cualquiera borraría a cualquiera), borra `thumbs/<uid>/` y luego
`auth.admin.deleteUser()`. Las filas de `projects` y `profiles` no se tocan a
mano: las dos tienen `on delete cascade`. Si falla el borrado de ficheros se
sigue: dejar cuatro WebP huérfanos es molesto, no borrar la cuenta cuando se ha
pedido sería peor.

**Legal (L-16)** — `privacidad.html` y `condiciones.html` con `css/legal.css`,
enlazadas desde `login.html` y desde el modal de información de la portada. Los
dos textos están traducidos a los tres idiomas como el resto de la app. **Falta
que los revise alguien de derecho antes de publicar en producción.**

**Cabeceras (L-17)** — `vercel.json` sirve CSP, `Referrer-Policy`,
`X-Content-Type-Options`, `X-Frame-Options` y `Permissions-Policy`. La CSP se
midió contra el código, no se copió: `'unsafe-eval'` porque el compilador de
Arduino usa `new Function` (`runtime.js`), `'unsafe-inline'` porque los arranques
de tema e idioma van en línea en las once páginas, `blob:` en `img-src` porque
exportar a PNG pasa por ahí, y `googleusercontent` para las fotos de Google.
`tools/t-csp.cjs` (**52 ok**) inyecta la cabecera real en cada respuesta y
comprueba las once páginas: **ni un «Refused to»**, cero errores y la página
pinta; además compila un sketch de Arduino bajo CSP, que es lo primero que se
rompería en silencio.

**Compartir (L-19)** — `setPublic(id, true)` da un enlace
`projects.html?p=<id>` que se abre **sin cuenta** (la política
`projects_public_read` lo permite) en solo lectura, con «Copiar en mi cuenta»
—que guarda una copia con `remix_of` apuntando al original— y «Solo ver». Si el
proyecto ya no es público, la vista lo dice con sus palabras: «no está en tu
cuenta» no significa nada para quien mira y puede que ni tenga cuenta.

**Verificación.** Suites: **50 · 1283** (48 rápidas · 1275). Sondas nuevas:
`t-projects.cjs` (**79 ok** en su día, **81** hoy, con sesión falsa y
REST/Storage simulados por
`page.route`: rejilla, filtros, carpetas, menú, renombrar, borrar y deshacer,
vista pública, miniaturas y los tres idiomas) y `t-csp.cjs` (**52 ok**).
`t-account` 35 ok, `t-dist-lab` 11 páginas sin errores ni desborde,
`t-i18n-scan` **0** en `en` y en `ja` en las once páginas.
`dist/` regenerado y comprobado.

### 4.36 Revisión del plan 01 y pulido de interfaz, modelos y movimiento (25 oct 2026)

**Fallos del plan 01 encontrados al revisarlo** (todos con prueba que los caza):

- **El login con Google se habría quedado a medias.** `cleanAuthUrl(href,
  history, location)` tenía parámetros con el nombre de los globales: llamada
  sin argumentos no limpiaba nada. Y si se hubiera arreglado así, `ready()` la
  llamaba **antes** de crear el cliente, que es cuando el SDK lee el `?code=` de
  PKCE: lo habría borrado antes del canje. Ahora se limpia **después** de
  `getSession()`. Prueba: `auth-session.test.js` (la que había era `async`
  dentro de un `test` síncrono y pasaba sin mirar).
- **«Mis proyectos» y «Exportar mis datos» mezclaban proyectos ajenos.** La RLS
  deja leer los públicos de cualquiera (`projects_public_read`) y los listados no
  filtraban por dueño. `db-supabase.js` añade `owner=eq.<uid>`. La nube de
  mentira de `t-projects.cjs` imita ahora la RLS y lleva un proyecto público de
  otra persona (**81 ok**).
- **Conflicto con uno mismo.** Apuntar la miniatura (y compartir) mueve
  `updated_at` por el trigger `touch`, pero se recordaba el sello anterior: el
  siguiente guardado decía «Hay una versión más reciente en tu cuenta».
- **La cola sin red era del navegador, no de la persona.** Cada operación
  apilada lleva su `uid`; la de otra cuenta espera a su dueña y un proyecto que
  ya no existe (404) sale de la cola en vez de reintentarse para siempre.
  `cloud.test.js` **21 ok** (4 nuevas).
- SQL: `touch()` con `search_path` fijo (lo pide el linter de Supabase) y
  política `thumbs_public_read` para que la vista compartida tenga miniatura.
  La Edge Function borra miniaturas por páginas (antes, como mucho 1000).
- **`--glass` no existía**: login, «Mis proyectos» y las páginas legales tenían
  la tarjeta sin fondo. Es ahora alias de `--glass-2` en `:root`.

**Interfaz.** Login: título con serifa, aro de carga (el logo «G» no se toca),
etiqueta para lectores de pantalla (el `hidden` se la quitaba), flecha que se
vuelve botón principal al escribir el correo, `aria-invalid` y mensajes con los
colores del tema. Portada: «Empezar →» con la flecha detrás y sin la coletilla
repetida. Protoboard 2D: el encuadre inicial incluye las fuentes (la pila salía
cortada por el borde).

**Modelos 3D.** Traductor: la mesa era pizarra fija (`#1d222b`), azul en
«Arcilla» y oscura en los temas claros; ahora la veta es neutra y el color y el
cielo de la luz ambiente vienen de `SCENE_THEME`. Simulador: la máscara de la
placa deja de deslumbrar (clearcoat 0,8 → 0,42), la pila lleva la tensión
impresa y la tierra es un punto de prueba de verdad (base negra y anilla).

**Movimiento** (bloque al final de `theme.css`): tres duraciones y dos curvas
comunes; transición entre documentos (`@view-transition`) con cabecera y
pestañas quietas, así que Esquema · 2D · 3D ya no parpadean; hundimiento de 1 px
al pulsar; avisos que suben al aparecer. Todo se apaga con
`prefers-reduced-motion`.

**No tocado a propósito**: `js/three-look.js` y `js/digital/view3d.js` (la sonda
`t-3d-parity` mide colores después del tono ACES del estudio común), ni
`translator.js`.

### 4.37 Plan 02: accesibilidad y móvil (25 oct 2026)

**Accesibilidad** (`tools/t-a11y.cjs`, 13 comprobaciones sobre las once páginas):

- El **mando de densidad** (`#balance`) era un `<input type="range">` suelto,
  sin `label` ni `aria-label`: un lector anunciaba «control deslizante» y nada
  más. Lleva `aria-label="Densidad"` en las dos vistas de placa.
- Los **menús declaraban el patrón WAI-ARIA y no lo cumplían**: `aria-haspopup`
  decía «menú» y las opciones eran `menuitem`/`menuitemradio`, pero al abrir el
  foco se quedaba en el botón y Escape cerraba dejando el foco en un nodo que
  acababa de desaparecer (el Tab siguiente volvía al principio del documento).
  `js/dropdown.js` mete el foco en la opción marcada al abrir, mueve con
  ↑/↓/Inicio/Fin **sólo entre opciones** (en las columnas, − y + del submenú,
  las flechas siguen siendo del control) y Escape cierra devolviendo el foco al
  botón. El mismo código sirve a `#fileMenu`, `#sizePick` y `#modPick`.
- La **matriz de protoboards** era `role="grid"` con `gridcell` sueltos, sin
  `role="row"` en medio: estructura inválida. Es un selector de una sola
  opción, así que pasa a `role="menu"` con `menuitemradio` y `aria-checked` en
  **una** casilla (la esquina de la matriz confirmada); antes marcaba
  `aria-selected` en las nueve de la previsualización del ratón.
- Las **pestañas de pasos** cambiaban de nombre según la página (la activa se
  anunciaba «2D», las otras «Protoboard», «Protoboard 3D»): las tres llevan
  `aria-label` con el destino. `protoboard3d.html` no tenía hito `main` y se le
  puso `role="main"` al `#stage`.
- Verificado además: 0 controles sin nombre en las once páginas (contando los
  del panel de ajustes, que está cerrado), anillo de foco en todas las paradas
  del tabulador, las cuatro barras de estado con `aria-live`, AA de texto
  (4,5:1) e iconos (3:1) en `light`, `ivory` y `sepia`, y el árbol de
  accesibilidad de Chrome con `main`/`banner` en todas.

**Móvil** (`tools/t-mobile.cjs`, 390×844 con táctil):

- La **placa 2D no tenía gestos** (`initViewport` sólo escuchaba eventos de
  ratón). Ahora un dedo mueve, dos dedos acercan, al levantar un dedo el que
  queda sigue moviendo, y el lienzo lleva `touch-action:none`. El toque sin
  arrastrar **no** se intercepta: sigue seleccionando cables y fuentes. La 3D
  ya iba bien porque usa `OrbitControls`.
- **Objetivos táctiles**: bloque nuevo en `css/theme.css` bajo
  `@media (pointer: coarse)`. Se elige esa señal y no el ancho porque cubre
  tabletas aunque la pantalla sea grande y **no cambia nada en un escritorio con
  ratón**, así que las capturas y las sondas de siempre no se mueven ni un
  píxel. De 14 a 0 controles por debajo de 40 px en la placa, de 22 a 0 en el
  Esquema y de 28 a 0 en Digitales. Se sube con `min-height`/`min-width` y no
  con `height`, para no romper los botones que se estiran.
- **Desbordamiento horizontal**, tres causas distintas: `.sim-tabs` medía 430 px
  y ahora envuelve por debajo de 700 px; los hijos de `body` son ítems de un
  flex en columna y no bajaban de su `min-content` (`min-width:auto`), así que
  la barra del Esquema ensanchaba la página 12 px aunque su caja midiera 390
  (arreglado con `min-width:0`); y la página se quedaba con el viewport de
  maquetación ensanchado para siempre por un desbordamiento de un instante
  durante la carga, guardado con `overflow-x:clip` en `html` (a diferencia de
  `hidden` no crea contenedor de desplazamiento y no rompe `position:sticky`).
- El **aro de la guía de montaje** se salía de la pantalla al señalar una barra
  que ocupa todo el ancho: se recorta a la ventana, se mide con
  `visualViewport` —medir con `innerWidth` era medir contra el propio
  desbordamiento— y la guía es una capa que recorta a sus hijos.

**Fallo de apilamiento encontrado de paso** (lo destapó `t-projects.cjs` al
volver a pasar la batería completa): `view-transition-name` en la cabecera la
convierte en contexto de apilamiento y, con `z-index:auto`, ese contexto se
pinta **antes** que `main`. El panel de la tuerca cuelga de la cabecera con
`z-index:45`, así que en «Mis proyectos» quedaba **debajo de la rejilla** y el
clic sobre «Tu cuenta» lo interceptaba la miniatura de una tarjeta: el bloque de
cuenta era inalcanzable con el ratón. La cabecera pasa a
`position:relative;z-index:60` (por encima del contenido, por debajo de los
avisos). Venía de §4.36 y ninguna sonda lo había vuelto a mirar.

### 4.38 El proyecto, en un archivo (25 oct 2026)

> **RETIRADO el 25 oct 2026, por la tarde.** El dueño pidió quitar el grupo
> «Proyecto» del panel de configuración: es un panel de preferencias, no de
> archivos, y la tarjeta ocupaba media pantalla. Se borraron
> `js/project-file.js` y `tools/t-project-file.cjs` y se quitó el gancho de
> `js/theme.js`. `js/project-model.js` **se queda** (lo usa la nube), así que
> «Mis proyectos», la exportación del esquema y el guardado del entorno digital
> siguen igual. Lo de abajo queda como historia; el código está en
> `git show 0908e09:js/project-file.js`.

Cierra la mitad que faltaba de P1-08. El formato unificado
(`js/project-model.js`, `format: 1`) existía desde el plan 01, pero **solo lo
usaba la nube**: sin cuenta no había ninguna puerta para sacar un proyecto del
navegador en ese formato. Ahora hay un grupo **«Proyecto»** en el engranaje con
dos botones, «Guardar en un archivo» y «Abrir un archivo»
(`js/project-file.js`). Aparece **solo** en las páginas que declaran su entorno
con `<body data-project-kind>` —portada, placa 2D, 3D y digitales—; en `home`,
`login`, `projects` y las legales no hay proyecto que guardar.

**Un solo lector para los tres archivos.** `projectFromJson()` acepta el
unificado, el que exporta el esquema analógico (Archivo → Exportar) y el que
guarda el entorno digital (Guardar / Abrir), así que el usuario no tiene que
saber de qué tipo es el archivo que tiene en la mano. Al probarlo aparecieron
dos fallos de verdad, los dos por el mismo motivo —campos que se llaman igual y
significan cosas distintas—:

- **`format`.** En el proyecto unificado es la **versión**, un número. En el
  archivo del esquema analógico es una **etiqueta de texto**
  (`'wireboard-project'`). `migrateProject()` solo miraba
  `format === undefined` para reconocer un volcado plano, así que **un archivo
  exportado por la propia aplicación se rechazaba** con «esto no es un proyecto
  de breadwire». Ahora una cadena también cuenta como volcado plano.
- **`pinmap` y `v`.** La clave del almacén guarda el montaje con `v: 1` y la
  versión del patillaje **dentro** (`saveLab()`); el archivo la lleva **arriba**
  y no pone `v`. `applyProject()` escribe el valor tal cual, así que al abrir un
  archivo digital el montaje se descartaba en silencio al recargar
  (`readSavedLab()` exige `v === 1`) y el patillaje se perdía. Se normaliza al
  migrar (`labParaLaClave`, `tablaParaLaClave`).

**La tabla de verdad no se guardaba en ninguna parte.** Es el hallazgo del día:
en el entorno digital, al recargar, volvía siempre el ejemplo «mayoría»
(3 entradas, 1 salida) porque `saveCircuit()`/`saveLab()` **borran** sus claves
mientras el circuito y el montaje son la traducción automática de la tabla. O
sea que quien cambiaba la tabla y refrescaba —o abría su proyecto en otro
equipo— perdía justo lo que define el circuito; la nube subía proyectos
digitales sin tabla. Se añade la clave `wireboard.digital.table.v1`
(`saveTable`/`readSavedTable`/`applySavedTable`, escrita en `recalc()`), y al
arrancar se aplica **después** de montar el ejemplo y **antes** del circuito
guardado. Con dos guardas: un circuito o un montaje con `custom: false` son
estado **derivado** y no se restauran (aplicarlos pondría `S.custom = true`,
congelaría el montaje y `syncTableFromCircuit()` se llevaría por delante la
tabla recién restaurada); los archivos que escribe la propia página no llevan
`custom`, así que para ellos nada cambia.

**Lo que el entorno tiene solo en memoria.** Con la tabla ya persistida quedaba
el otro lado: `collectProject()` leía únicamente `localStorage`, y el circuito y
el montaje automáticos no están allí. `js/project-events.js` gana un registro
(`registerProjectSnapshot` / `liveProject`): cada entorno deja una función que
devuelve su proyecto con la forma del archivo, y `collectProject()` la usa para
rellenar lo que falte —lo escrito manda—. El entorno digital registra
`projectSnapshot()`. Esto arregla de paso el autoguardado de la nube, que
subía proyectos digitales vacíos.

**Detalles de interfaz.** `hasContent()` decide si hay algo que guardar o que
avisar antes de pisar: `empty` no sirve, porque el editor escribe
`{comps: [], wires: []}` en cuanto arranca. Abrir pregunta con un `confirm`
—como «Importar» del menú Archivo— solo si hay contenido, y después recarga: el
estado vive en memoria y en `localStorage`, y el historial de deshacer debe
empezar en blanco. Los botones reutilizan el estilo del bloque de cuenta
(`.sp-act`/`.sp-note` son los nombres genéricos, con `.sp-acc-*` en la misma
regla) y suben a 40 px en pantalla táctil como el resto.

**Verificación.** `tools/t-project-file.cjs` (27 comprobaciones): el grupo
aparece donde toca y no donde no, «Guardar» descarga un JSON que se abre y se
mira (`format: 1`, `kind`, piezas, tabla), «Abrir» devuelve el proyecto tras
**borrarlo** del almacén —con la recarga incluida—, avisa antes de pisar y no
avisa con el almacén vacío; la tabla sobrevive a la recarga. En node,
`tests/project-model.test.js` pasa de 13 a 17 comprobaciones con los tres
archivos de la aplicación y la ida y vuelta de la tabla. Batería completa: 51
sondas, 785 s.

**De paso, `t-easiest` estaba en rojo por la sonda.** El Worker del «más fácil»
sí contesta (`base`, `facil`), pero al abrir la placa `main.js` ya pide el
montaje fácil, así que atiende **dos cálculos completos en serie** y el del
mando llegaba a los 34–45 s cuando la sonda solo esperaba 25. Se comprobó con
trazas temporales en `rendering.js`/`easiest.js` que no era una regresión
—desactivar el grupo nuevo no cambiaba nada, y el primer resultado se descarta
a propósito porque `translationKey` cambió con el mando— y la espera sube a
60 s. `t-account` volvió a fallar una vez (34 ok · 1 mal) y pasa sola: tercer
avistamiento del mismo intermitente, aún sin reproducir.

### 4.39 El cable de varios tramos (25 oct 2026)

Encargo: que el entorno digital estuviera implementado del todo y que el cable
de varios tramos se pudiera tender igual en el 3D que en el 2D.

**Lo que se ha hecho en esta tanda: el cable de varios tramos**, que es el gesto
central del montaje. El cable guarda sus puntos de paso y el tubo se rehace
en cada clic: el hilo no va del primer agujero al último, se dobla donde el que
monta lo ha doblado. Antes el cable iba de pata a pata con un arco fijo
(`cableCurve` / `jumperD`).

Cómo queda:

| Dónde | Qué |
| --- | --- |
| `lab/engine.js` | `addWire(lab, a, b, via)` guarda `w.via`; `cleanVia()` sanea. `labToBoard` lo pasa a la vista (`via: w.via \|\| null`) |
| `view2d.js` | `wireD()` dibuja el recorrido con Catmull-Rom pasado a cúbicas, arqueado sobre la placa. `setCableMode` / `onHole` —que ya existían y **nadie llamaba**— se encienden |
| `view3d.js` | `wireCurve()` levanta un tubo por los mismos puntos. `setCableVia()` y la goma que arranca del **último** pliegue |
| `app.js` | `S.wireVia`, `addWireVia(hole)`, `pickPin` cierra con los pliegues, Escape cancela el cable entero |
| guardado | los **cinco** sitios que escriben `lab.wires` llevan `via` |

**El pliegue era un doblez, y desde §4.46 es también una conexión.** Cuando se
escribió esto, el pliegue se guardaba sólo en coordenadas de placa y el cable
pasaba por encima del agujero sin tocar nada; meterlo en la unión de redes
habría exigido modelar la topología de tiras de la protoboard, que entonces no
existía. Ya existe: **§4.46**. Hoy el pliegue guarda además de qué agujero sale
y `buildNets` cuelga de él la cadena del cable, que es lo que hace un jumper de
verdad al meterlo en un hueco.

**Tres cosas que costaron.**

1. **`cableMode` y `opts.onHole` estaban muertos.** `view2d.js` los tenía desde
   siempre y `app.js` no llamaba a `setCableMode` ni pasaba `onHole`: los
   agujeros no se podían pulsar (`.d2-hole` lleva `pointer-events:none` y el
   `holeAt()` geométrico sólo corre en modo cable). El cable de varios tramos
   sólo necesitaba encender lo que ya estaba escrito.
2. **Un agujero ocupado por un DIP no admite un puente.** La primera sonda
   doblaba por el punto medio entre la pata 1 y la 3… que es la pata 2, y ahí
   manda el `.d2-pin`. No es un fallo: es lo que pasa en una protoboard de
   verdad. La sonda ahora dobla por una columna libre y saca la escala de la
   separación entre dos patas conocidas.
3. **`addInitScript` se ejecuta en cada navegación.** La comprobación de
   «recargar y que el pliegue siga» fallaba porque la propia sonda resembraba el
   almacén al recargar y borraba el cable. Con la guarda
   (`if (localStorage.getItem(KEY)) return`) pasa. Y ojo al leer el trazo: los
   cables de **alimentación** también son `.d2-wire` y salen antes en el DOM, así
   que hay que filtrar por `[data-wire]` o se mide el del VCC al riel.

**Verificación**: `tests/wire-via.test.js` (**9**: sin pliegues no hay clave,
orden y copia, NaN/Infinity fuera, dos pliegues iguales colapsan, redondeo a dos
decimales, basura, duplicado rechazado, `labToBoard` pasa `via` y `null`) y
`tools/t-wire-via.cjs` (**13** en Chrome: pata → agujero libre → pata, el modelo
con un pliegue, el 2D con dos cúbicas y no una, Escape sin residuos, el 3D
pintando, 0 errores de consola y el pliegue tras recargar). Total entonces:
**55 suites · 1429 comprobaciones · 0 fallos**; hoy, tras las suites que
llegaron después, **62 · 1505** (§7).

**Lo que queda de los cuatro frentes que se pidieron** (apuntado en §8):
gizmo de transformación, herramientas modales y análisis MNA.

### 4.40 El asistente que construye circuitos (plan 04, 25 oct 2026)

Un panel de chat dentro de breadwire: se escribe «un semáforo con Arduino»,
«un sumador de 2 bits» o «un LED que se enciende de noche» y devuelve un
circuito **ya comprobado**, con su tabla, su esquema, la lista de piezas y el
sketch si hay micro. Se abre desde el engranaje («Asistente», `Ctrl+K`) y vive
en las tres páginas de trabajo (`index.html`, `digital.html` y
`simulador.html`): lo monta `js/bot/mount.js`, que los paneles del plan 03
importan en dinámico. En móvil es una hoja inferior; en escritorio, un panel de
390 px a la derecha.

**La IA propone; breadwire comprueba.** El modelo no dibuja ni calcula: devuelve
un JSON pequeño con su intención (`digital_table`, `digital_expr`, `analog`,
`arduino`, `edit`, `explain`, `refuse`). `js/bot/validate.js` comprueba el
esquema, las piezas contra el catálogo, las patas de cada tipo, las redes, los
valores y los límites de seguridad; `js/bot/build.js` construye con lo que ya
estaba probado —Quine–McCluskey y `fromTable` para lógica, ERC y el traductor
para el analógico, el compilador propio para el sketch—. Si algo falla, los
errores concretos vuelven al modelo y se reintenta hasta tres veces
(`js/bot/run.js`). `js/bot/apply.js` dibuja el netlist con `layout.js`,
**verifica con el `analyze()` del editor** que el dibujo da exactamente esas
redes y aplica con `commit()`: `Ctrl+Z` revierte la aplicación entera. En el
entorno digital guarda el circuito de puertas y la placa se monta sola.

**El catálogo no se escribe a mano.** `tools/bot-catalog.mjs` lo genera desde
`COMPONENT_SPECS` del editor y las notas de `js/bot/catalog-notes.json`; una
prueba falla si `js/bot/catalog.json` se queda desfasado. Cabe en unos 2 000
tokens, así que el prompt de sistema (`api/_lib/prompt.js`) lleva rol, reglas
eléctricas, catálogo, ejemplos y el circuito actual sin dispararse.

**La clave no está en el navegador.** `api/bot.js` es una función de Vercel
(la sirve también `tools/serve.js`) que añade el prompt de sistema, elige
proveedor —Gemini Flash, Groq de reserva y un endpoint compatible con OpenAI
para Ollama/LM Studio—, limita a 20 KB por petición, 12 mensajes y
`BOT_DAILY_LIMIT` (30) al día por IP con hash, cachea 24 h por petición y
responde 503 si no hay ninguna clave configurada. El navegador solo habla con
`/api/bot`; el panel pinta el texto del modelo con `textContent` y lo que se
aplica es lo que construyó breadwire, nunca HTML del modelo.

**Explicar con datos, no con inventos (B-09).** El botón **«Explícame este
circuito»** aparece cuando hay algo en el lienzo y manda al modelo los datos que
breadwire ya calculó (`js/bot/facts.js`): en digital, la tabla guardada
(`wireboard.digital.table.v1`), sus expresiones mínimas y los unos de cada
salida; en analógico, las piezas, la alimentación y los avisos del ERC. El
prompt prohíbe dar cifras que no estén en ese contexto. No se envían tensiones
de nodo inventadas: el solver analógico trabaja con otro formato de circuito y
solo se añadirán cuando haya una conversión probada.

**Banco de evaluación (B-02).** `tests/bot/cases.json` tiene **60 peticiones**
(20 digitales, 25 analógicas y 15 de Arduino) con criterios verificables —unos
de la tabla, piezas, recuentos, redes, sketch—, no prosa. `tools/bot-eval.mjs`
las pasa por el mismo camino que la aplicación:

```bash
node tools/bot-eval.mjs                      # proveedor de mentira, sin red
node tools/bot-eval.mjs --provider gemini    # con GEMINI_API_KEY en el entorno
node tools/bot-eval.mjs --provider groq
node tools/bot-eval.mjs --provider proxy --url http://127.0.0.1:3000
```

Con el proveedor de mentira salen **50/60 válidas a la primera y 60/60 tras
correcciones**: diez casos traen a propósito una primera respuesta mala (filas
de menos, patas cambiadas, 90 V, un sketch que no compila) para medir el bucle.
Las cifras de un modelo de verdad necesitan su clave y se miden con el mismo
comando; el umbral de aceptación es 90 % tras correcciones y el comando sale
con 1 si no se llega.

**El diff antes de aceptar (B-08).** Una edición no se aplica a ciegas: la
tarjeta enseña qué piezas entran, cuáles salen y cuáles cambian, en verde, rojo
y ámbar, y el botón de aplicar está debajo. `diffNetlists()` compara **solo lo
que cambia el circuito** (tipo, valor, color y patas); el netlist que guarda el
editor trae además `bands` —las bandas del resistor— y puede traer las patas en
otro orden, y comparar el objeto entero marcaba «Cambia» en piezas intactas. Lo
vigila una prueba de `tests/bot.test.js`.

**Verificación de hoy.** `tests/bot.test.js` **69 ok** (validador, 300 netlists
al azar, ida y vuelta por el editor, traductor, compilador, bucle, proxy,
caché, límites, los datos de «explicar» y el diff sin falsos positivos);
`tests/bot-eval.test.js` **8 ok** (banco completo, criterios que sí detectan
fallos); `tools/t-bot.cjs` **28 ok** (panel en las páginas, corrección, aplicar
y deshacer, tabla, explicar en analógico y digital, textos como texto y los tres
idiomas). El barrido de i18n sigue en **0** en inglés y en japonés: los textos
nuevos están en `js/design/i18n-en.js` y `js/design/i18n-ja.js`.

**Para ponerlo en marcha** hacen falta claves, que **no** van al repositorio:
`GEMINI_API_KEY` y/o `GROQ_API_KEY` en las variables de entorno del proyecto de
Vercel (y `BOT_DAILY_LIMIT` si se quiere otro tope). En local:
`GEMINI_API_KEY=… node tools/serve.js`. Sin clave el panel lo dice en vez de
fallar en silencio. Quedan como mejoras del plan (fase 3): límite diario por
usuario con Supabase y el modo sin conexión con WebLLM.

### 4.44 El osciloscopio de señales digitales (25 oct 2026)

Encargo: «implementa lo del osciloscopio de señales digitales, los modelos y la
lógica, y que quede cubierto al 100 %. Dejemos lo de voltajes a un lado,
trabajemos con 1 y 0».

**Lo que había no era un osciloscopio.** Había una ventanita de 268 × 96 dentro
del panel de una pieza `oscilloscope`, con 96 muestras por canal y ocho carriles
de 12 px. Eso es un vistazo, no una traza: un flanco se adivina.

Tres piezas hacen falta para esto, y están las tres:

| Pieza | Qué hace | Aquí |
| --- | --- | --- |
| La ventana | flotante: arrastrar, estirar, plegar y meterse en pantalla | `js/digital/scope.js`, se arrastra por la cabecera, se estira por la esquina, se encoge y se mete en pantalla |
| Añadir un canal | pulsando una pieza | botón derecho sobre un **cable** de la placa → «Añadir al osciloscopio»; y el botón «Abrir en el osciloscopio» del panel de la pieza |
| La leyenda | una por canal, con su color y sus medidas | carril por canal: punto de color, nombre de la red, el 1/0 de ahora y flancos · pulsos · periodo · % alto |

**En 1 y 0, y se dice en la ventana.** El motor es de niveles lógicos, así que
cada canal es una onda cuadrada muestreada en cada paso: es un **analizador
lógico**, no un osciloscopio de verdad. La ventana lleva la chapa «1 y 0 · sin
tensiones» para que nadie lea voltios donde hay niveles. El eje del tiempo va en
**muestras**, no en segundos: el paso lo pone quien simula y la ventana no tiene
por qué saberlo.

**El canal es la RED, no el cable.** Dos cables de la misma red son el mismo
nodo; dibujarlos dos veces serían dos ondas idénticas engañando. `addChannel`
deduplica por red.

**Profundidad 512, no 96.** 96 muestras son nueve pantallas de un reloj: no dan
para ver un contador contando. 512 se lee y sigue siendo barato.

**Lo que NO se ha reescrito.** El trazo escalonado y la paleta son los de
`lib.js` (`scopePath`, `SCOPE_COLORS`), no una segunda copia: `squarePath` es
`scopePath` con `max` = lo que hay, para que una serie corta ocupe el ancho en
vez de quedarse pegada a la derecha. Dos copias del mismo dibujo acaban
separándose y `tools/dup-report.cjs --check` las caza.

**Tres cosas que costaron.**

1. **El CSV se alinea por el final, no por el principio.** Un canal añadido
   después tiene menos historia; las filas que le faltan van **vacías**, no con
   un 0 que no se ha medido. Rellenar con 0 sería inventar flancos.
2. **`scopePath` emite un canto también cuando el nivel no cambia** (dos `L` a
   la misma altura, un punto de más que no se ve). Al contar flancos en la prueba
   hay que filtrar los de altura igual, o salen tres donde hay dos.
3. **El clic derecho hay que darlo sobre el trazo, no sobre su caja.** El cable
   es un arco: el centro del `bounding box` cae en el hueco de debajo y no hay
   nada que pulsar. La sonda saca el punto con `getPointAtLength(len/2)` y lo
   pasa a pantalla con `getScreenCTM`.

**Verificación**: `tests/scope.test.js` (**13**: tope de muestras, sólo 1 y 0
aunque llegue basura, onda escalonada con cantos en la misma x, señal constante
como línea recta, medidas de un canal a 1 / de un reloj alterno / de un pulso
suelto / de un canal vacío, marcas del eje en orden y acabando en la última
muestra, CSV con cabecera y alineado por el final, CSV vacío sin canales) y
`tools/t-scope.cjs` (**16** en Chrome: el menú del cable ofrece añadirlo, la
ventana abre con un carril, el canal es la red, la chapa dice 1 y 0, cada Paso
guarda una muestra y sólo hay 0/1, la onda es escalonada, la leyenda da las
medidas, se arrastra, se encoge, se estira, el CSV descarga y la cruz cierra,
con 0 errores de consola). Total: **56 suites · 1445 comprobaciones · 0 fallos**
(`--fast`, 27 s); `t-csp` 52/52 y `t-i18n-scan` 0 textos sin traducir.

### 4.45 El gizmo de transformación (25 oct 2026)

Con la pieza elegida en el 3D aparecen **cinco tiradores** sobre ella: mástil y
cono de una flecha en X (rosa), mástil y cono de otra en Z (turquesa) y un pomo
naranja en el anillo de girar. Mover, girar y redondear a la rejilla, sin menús.

| Gesto | Aquí |
| --- | --- |
| Arrastrar una flecha | flechas X y Z; el desplazamiento es **relativo al punto donde se cogió** y se redondea a columna y banda enteras |
| Girar | el pomo del anillo: media vuelta (`rotateChip`) |
| Dibujar, refrescar y esconder | se construye en cada `build()` y sólo si `chip.id === selectedChip` |

**Por qué se mueve a saltos de agujero.** En una protoboard una pata que cae
entre dos columnas no está enchufada en ninguna parte: soltar la pieza en medio
sería un montaje que no existe. Es el mismo motivo por el que el arrastre del
cuerpo ya saltaba de columna.

**Tres cosas que costaron.**

1. **Los tiradores se prueban los primeros.** El anillo queda por encima del
   cuerpo del integrado; si se rayara después que los integrados, el cuerpo se
   comería el clic y no habría forma de girar.
2. **El centro de un toro es un agujero.** Marcar el aro como tirador no
   funciona: su centro proyectado cae en el hueco y el clic lo atraviesa. El aro
   quedó de decoración y el tirador es un **pomo sólido** encima de él.
3. **Tras mover la pieza, el gizmo se ha movido con ella.** La sonda pedía la
   posición del anillo antes del arrastre y pulsaba donde ya no estaba: hay que
   volver a preguntarla. Es el mismo error que el del `bounding box` del cable
   en §4.44, con otra cara.

**Verificación**: `tools/t-gizmo.cjs` (**8** en Chrome: sin pieza elegida no hay
tiradores y con ella salen cinco, las tres asas tienen sitio en pantalla, la
flecha X mueve de columna, la deja entera, el anillo sigue a la pieza, el pomo
gira 180° y 0 errores de consola). `stats()` publica `gizmo` para poder
comprobarlo, y `gizmoScreen(axis)` da la posición en pantalla de un tirador,
igual que `pinScreen` en el 2D. Total: **56 suites · 1445 comprobaciones · 0
fallos**; `t-3d-parity`, `t-mount-3d` (29), `t-board-views` (16) y `t-wire-via`
(13) siguen verdes.

### 4.46 Las tiras de la protoboard: el motor deja de unir sólo cables (25 oct 2026)

Encargo: «la protoboard no tiene tiras; soluciónalo». Hasta aquí `buildNets`
unía **los dos extremos de cada cable** y nada más:

```js
for (const w of lab.wires) union(endpoint(w.a.comp, w.a.pin), endpoint(w.b.comp, w.b.pin));
```

Así que dos puentes metidos en la misma columna no se enteraban el uno del otro,
una pata no veía el puente que entraba en su tira y un cable no podía terminar
en un agujero libre. Eso no es una protoboard: es un montaje con cables
explícitos.

**Lo que hay ahora.** Una protoboard no une patas, une **agujeros**:

| Tira | Qué es | Clave |
| --- | --- | --- |
| Matriz arriba | filas **a–e** de una columna | `H:col:T:band` |
| Matriz abajo | filas **f–j** de una columna (el canal las separa) | `H:col:B:band` |
| Riel | corrido de punta a punta | `R:side:sign:band` |

- **Cada pata se cuelga de su tira.** Un DIP va a caballo del canal, así que sus
  catorce patas caen en catorce columnas distintas y ninguna comparte tira con
  otra: no hay cortocircuitos nuevos. Lo que sí cambia es que un puente metido
  en esa columna ahora sí cuenta.
- **Los pliegues cuentan.** Un puente que pasa por un agujero está enchufado en
  él, así que un cable es una **cadena** de nodos, no dos. `cleanVia` guarda
  además de qué agujero sale cada pliegue.
- **Un cable puede terminar en un agujero libre o en un riel**: `addWire` acepta
  `{col, row, band}` y `{rail, row, col, band}` además de `{comp, pin}`, y el
  deduplicado va por `endKey`, no por comp/pin. En el 2D y en el 3D, **doble
  clic** en un agujero cierra el cable ahí (un clic solo dobla).

**El test que destapó que el modelo era de juguete.** `design.test.js` montaba
cuatro integrados con `addChip(lab, '7400')`, cuyo `col` por defecto es 2: los
cuatro en los mismos agujeros. Con cables explícitos daba igual; con tiras se
cortocircuitan, que es lo que pasaría en una placa de verdad. Se arregló el
**montaje de la prueba**, no el motor: dos DIP no caben en el mismo agujero.

**Riesgo y cómo se acotó.** El cambio toca `buildNets`, por donde pasan todas
las redes. Se hizo con la suite entera delante: al primer intento cayeron **22
comprobaciones en 9 suites** (todas por `pinHole` leyendo `pins` de un nulo,
porque una pieza del laboratorio guarda la definición en `type` y no en `chip`);
con eso corregido quedó **una**, la del montaje imposible. Después, verdes las
56 suites, las dos lentas y las siete sondas que tocan el motor.

**Lo que NO cambia, y es a propósito:** VCC y GND siguen siendo nets fijos por
pata (`union(pin_vcc, 'VCC')`), no por riel. Un riel es una tira y sólo lleva
VCC si algo se lo lleva; atarlo por defecto haría que media placa fuera VCC sin
que el usuario lo pidiera.

**Verificación**: `tests/strips.test.js` (**17**: las catorce patas de un DIP en
catorce redes distintas, dos integrados que no se tocan, dos puentes que doblan
por la misma columna y se unen, el canal que separa, las bandas que no se
mezclan, un puente en la tira de una pata que la alcanza y uno en la columna de
al lado que no, el riel corrido y los dos rieles separados, el empalme en un
agujero libre, dos empalmes en la misma columna, el empalme en un riel, la vista
recibiendo la punta como agujero, el pliegue sin agujero que no une, y las
claves). Total: **57 suites · 1462 comprobaciones · 0 fallos** (`--fast`, 20 s),
`modules` y `multiboard` en verde, `t-wire-via` (15, con el empalme por doble
clic y la recarga), `t-board-views` (16), `t-mount-3d` (29), `t-gizmo` (8),
`t-scope` (16), `t-3d-parity`, `t-ttl` (31), `t-csp` (52) y `t-i18n-scan` (0).

### 4.47 El cable del 3D entra en el hueco a plomo (25 oct 2026)

El dueño lo dijo así: «el cable no entra en el riel verdadero, traspasa la
protoboard, no entra en el hueco». Se midió antes de tocar nada —se recogieron
las posiciones de los **830 huecos dibujados** y la de las dos puntas de cada
cable— y las puntas **sí** caían exactamente en el centro de su hueco (distancia
0,000). Lo que estaba mal era el **último tramo**: la curva bajaba en diagonal
desde la primera celda hasta el fondo del agujero (`fromY`/`toY` en
`surfacePath`), así que el cable se metía de refilón y, como el tubo se apoyaba
justo tangente a la cara (`baseY = BOARD_TOP + CABLE_R`), medio cable quedaba
hundido en el plástico. De ahí la impresión de atravesar la placa.

Tres cambios, todos en `protoboard3d.html`:

- **Punta a plomo.** `Jumper3D.build()` antepone dos puntos en la vertical del
  hueco (uno en la cara y otro 0,9 por debajo, `PLUG_Y`) y `surfacePath()` se
  llama con `fromY = toY = REST_Y`, sin codo propio. El tubo baja recto, como un
  puente de verdad. Igual en las dos puntas del modo «Cables» (rectos).
- **El cable apoya, no se hunde.** `REST_Y = BOARD_TOP + CABLE_R + 0.06`.
- **Las etiquetas ya no cuentan como obstáculo.** `collectCableBoxes()` medía
  `Box3.setFromObject(c.group)`, que incluye el `Sprite` de la referencia
  (`R5`), así que el cable saltaba a la altura del rótulo: arcos de **20
  unidades** por encima de una resistencia tumbada. Ahora se mide sólo la malla
  (`bodyBoxOf`), y el salto más alto bajó de 25,3 a 17,7 (el condensador
  electrolítico, que sí es alto).

Comprobado en Chrome con `window.__wb`: caja del tubo de 3,60 (fondo de la
punta) a 17,7, punta centrada en el hueco y cero errores de consola. Las 60
suites siguen en verde y `t-3d-parity` / `t-mount-3d` también.

### 4.48 La beta funcional: verificación completa y el árbol limpio (26 oct 2026)

El dueño pidió dos cosas seguidas: «pruebas exhaustivas de que cada función de
los tres entornos está funcional» y «deja esta versión como una beta ya
funcional, documenta el estado y mejora lo que veas flojo». El informe completo,
capa por capa, está en `docs/VERIFICACION-2026-10-26.md`; aquí va lo que cambió
en el código y en la documentación.

**Cuatro auditores nuevos**, que son herramientas y no pruebas sueltas: cada uno
sale con 1 si algo falla y se puede colgar de la integración continua tal cual.

| Auditor | Qué mira | Resultado |
| --- | --- | --- |
| `tools/audit-integrity.cjs` | resuelve los **417 `import`** y los **980 símbolos** que se importan entre módulos, las **70 referencias** de los HTML y las **106 rutas** citadas | 0 fallos · **148 de 152** módulos alcanzables |
| `tools/audit-catalog.cjs` | coloca y simula las **119 piezas** del catálogo, revisa las **58 entradas** de menú y las **1848 claves** de los dos diccionarios | 0 fallos |
| `tools/audit-pages.cjs` | abre las **11 páginas** en Chrome con un servidor propio (3210) y mira consola y red | 11/11 · 0 errores · 0 «404» |
| `tools/audit-dist.cjs` | compara `dist/` con el árbol, byte a byte | 206 ficheros · 205 idénticos · `translator.js` ofuscado · 0 huérfanos |

Los **cuatro** módulos que el primero no alcanza son exactamente los de la isla
digital de §8: `netlist.js`, `schematic.js`, `sim.js` y `translate.js`, que se
cargan entre ellos y no desde ninguna página. No es un fallo de carga: es código
que sobra y está apuntado como deuda.

**El árbol se queda en lo que la aplicación necesita**: de **11 GB a 28 MB**.
Fuera el material de consulta, las copias de seguridad y las capturas de
trabajo —a una carpeta fuera del repositorio, no borradas—, y dentro sólo el
código, sus pruebas, su documentación y `dist/`. Con eso desaparecen también las
citas y los comentarios que hablaban de ese material: el código hace
exactamente lo mismo que hacía, pero lo que cuenta es **cómo funciona** —la
formulación, la hoja de datos de la serie 74LS, el formato de intercambio de
circuitos— y no de dónde salió.

**Tres mejoras pequeñas**, de las que se ven al usar la app:

- **«Acerca de» dice la versión.** Era el único sitio donde alguien pregunta
  «¿esto está acabado?» y no había forma de saber qué versión estaba mirando.
  Ahora `APP_VERSION` (en `js/digital/app.js`) es la única copia que hay en el
  código, y la cabecera del diálogo la enseña.
- **El auditor de catálogo ya no da un falso positivo.** La única clave del
  diccionario que lleva una barra invertida (`secuencia de escape desconocida:
  \{a}`, la del compilador de Arduino) se escribe doblada en el fuente, así que
  la búsqueda de literales no la encontraba y la daba por huérfana. Se buscan
  las dos formas.
- **Las cifras de la documentación son las medidas**, no las de la víspera:
  §7 con las 62 suites línea a línea, `AGENTS.md` y `planes/00-LEEME.md` con los
  tiempos reales, y §5 con las 1848 claves.

**Lo que no se tocó, a propósito.** La isla digital de §8 (714 líneas que
ninguna página carga): borrarla es una decisión del dueño porque se lleva dos
suites y cambia el recuento de pruebas. Y el análisis estimado en vez de MNA,
que es una decisión tomada desde el 25 oct.

### 4.49 Fuera los restos de otros programas (26 oct 2026)

El dueño pidió que en el proyecto no quede nada que venga de otros programas,
ni nombrado ni suelto. Lo que se retiró:

- **Dos nombres de la paleta** que venían de fuera: el grupo de las dos
  piezas BCD se llama ahora **«Conversión BCD»** (`bintobcd` y `bcd7`) y la
  pieza de relleno de Entrada/Salida es **«Bus local»** (`localbus`). Un
  proyecto guardado con el nombre viejo de esa pieza ya no la reconoce; como
  la beta no se publicó, no hay proyectos así.
- **La importación de esquemáticos de otro programa**, entera: el botón, el
  módulo, la acción «Fusionar» del menú Archivo, sus tres ficheros de ejemplo,
  su suite y su sonda. Abrir un archivo de breadwire sigue igual; en el historial ahora
  se rotula «Abrir un archivo» (antes reutilizaba la clave de la importación).
- **Las diez entradas de menú que no hacían nada** (cerrar, salir, extraer y
  ejecutar, añadir/importar VHDL, bibliotecas de complementos y externas,
  habilitar la simulación VHDL, visor de ensamblador y sitio del proyecto).
  Los menús quedan en **58 entradas, todas con acción** (9 + 17 + 15 + 12 + 5).
  El mecanismo de «no aplica» se queda en `menu-tree.js` por si algún día hace
  falta, pero no lo usa ninguna entrada.
- Las traducciones que sólo usaban esas piezas (31 claves en cada diccionario)
  y los comentarios y documentos que las citaban.

---

## Auditorías fechadas (antes en §7)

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
