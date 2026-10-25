# Lo que falta para «acabar Logisim»

**22 oct 2026.** Inventario del Logisim Evolution que hay en el repo
(`logimsim evolution/logisim-evolution/artifacts/descompilado`, el jar 5.0.0) contra
lo que hace hoy el entorno digital de breadwire, y estimación de lo que queda.

La fuente no es de memoria: las listas de piezas salen de `std/*/[X]Library.java`
(`ADD_TOOLS` + `DESCRIPTIONS`) y las de la aplicación, de `gui/menu/Menu*.java`.
Así el «cuánto falta» se cuenta, no se opina.

**Revisión del 22 oct (segunda pasada).** Contadas una a una las clases del
descompilado, el TTL de Logisim son **86 archivos, de los que 20 son generadores
de HDL**: quedan **66 integrados** frente a los 105 del catálogo. Las demás cifras
se confirman. Se añade además (§4) la comparación **pieza a pieza de atributos**,
que es lo que faltaba para decir «está bien según Logisim» con fundamento.

**Revisión del 24 oct (tercera pasada: se cierra la lista).** Hecho todo lo que
§5 tenía por valor salvo girar piezas: **BFH completo** (`bintobcd`, `bcd7`), el
contador con **valor máximo y acción al llegar**, el reloj con **ciclo de trabajo
y fase**, el divisor de bus con **«Bit X in» y sentido**, el **valor flotante «Z»
y el conflicto «E»** pintados en el plano y en la sonda, los **cables con varios
quiebros**, los **vectores de prueba** (importar, exportar, ejecutar y volver a la
tabla), **simular en continuo en el esquemático**, el **registro de actividad y
las estadísticas** del circuito y el **buscador de la paleta**. La biblioteca
queda en **74 de 74** y la aplicación sube de 31 a **36 de 68** entradas de menú
(vectores de prueba, registro, simulación en continuo, estadísticas y la
herramienta de texto).
Lo que sigue abierto está en §5.

**Revisión del 24 oct (cuarta pasada: giro y espejo).** Hecho **girar y voltear
piezas en el plano**, que era el número 1 de §5 y el último gesto de Logisim que
faltaba: `R` gira 90°, `Mayús+R` al revés, `H` y `V` espejan, con botones en la
barra. El modelo guarda `comp.rot` y `comp.mirror`; `pinPoint` gira el punto y
las vistas dibujan la pieza sin girar dentro de un `transform`, así que la
simulación y el netlist no se enteran. `tests/rotate.test.js` (16) y
`tools/t-rotate.cjs` (16) lo comprueban, incluido que el mismo circuito girado
da la misma tabla.
También se revisaron los **símbolos**: la caja mide lo que pide su contenido
(antes todas 176 px y el dibujo del centro quedaba escorado a la izquierda), la
ALu y el contador tienen silueta propia, y las patas activas por nivel bajo
llevan la **burbuja** de Logisim (30 patas). `tools/audit-symbols.mjs` da ahora
las cifras de fidelidad.

**Revisión del 24 oct (quinta pasada: se cierra §5 entero).** Hechas las tres
cosas que quedaban en la tabla de §5, que eran además las tres únicas entradas
del menú Proyecto que se notaban:

- **Importar `.circ`** (`js/digital/logisim-import.js`, §4.22). Lector por
  etiquetas (sin `DOMParser`, así vale igual en node y en el navegador), la
  **geometría de patas de Logisim 2.7.2 portada literal** —`getInputOffset`,
  `bonusWidth` de 10 para XOR/XNOR, `+10` de negación en NAND/NOR/XNOR, la
  `NotGate` con su caso aparte y `size` por defecto **50**, no 30—, las redes
  reconstruidas por **geometría** (unión de puntos, T sí, cruce no),
  `computeDistribution` del divisor tal cual, y las instancias de subcircuito
  colocadas con `DefaultAppearance`. Medido con los tres `.circ` reales del
  repo: **10 hojas, >1000 patas, 93,4 % de patas sobre cable** (el 100 % en
  todas las hojas soportadas; lo que resta son `Multiplexer`/`Shift Register`,
  que se declaran «sin colocar» con su nombre).
- **Apariencia del subcircuito** (`js/digital/appearance.js`, §4.22). Lenguaje
  de trazos por línea (`rect`, `circle`, `line`, `poly`, `text`), vista previa
  al escribir, y el dibujo sustituye a la caja con patas en el plano.
- **Hojas múltiples con árbol** (§4.22). Lista de hojas en la barra lateral,
  abrir, añadir y **marcar principal**, guardado en `localStorage` y dentro del
  historial.

Con esto la aplicación sube de 36 a **39 de 68** entradas de menú, y de las 29
que no están **ninguna** hace falta para dibujar, simular, montar y traer un
ejercicio hecho en Logisim. §5 queda reescrita como cerrada.

**Revisión del 24 oct (sexta pasada: la biblioteca TTL, de verdad).** Hasta aquí
«74 de 74» contaba **categorías**, no integrados, y eso tapaba un hueco real: la
biblioteca TTL de Logisim tiene **69** integrados y el catálogo no tenía **13**.
Se contaron las clases `Ttl*.java` del descompilado (descontando los 17
generadores de HDL y atributos) y se comparó con el catálogo: faltaban 74123,
74173, 74182, 74299, 74381, 744060, 7443, 7444, 7458, 7464, 74670, 7476 y 7487.

**Entran doce** (`js/digital/lab/catalog-logisim2.js`): decodificadores 7443 y
7444, las compuertas AND-OR 7458 y 7464, el JK 7476, el 7487, el registro 74173,
el acarreo anticipado 74182, el registro universal 74299, la ALU 74381, el
contador 744060 y el fichero de registros 74670. El catálogo pasa de **105 a 117
integrados**. Cada uno con su tabla de verdad a mano (`tests/logisim-ttl.test.js`,
26 comprobaciones) y su símbolo en la paleta (`tools/t-ttl.cjs`, 31 en Chrome).
Queda fuera el **74123**, con el motivo escrito en §1.

También entra el **z-order** del plano (Al frente / Al fondo, `Ctrl+Mayús+↑↓`),
que era la entrada de Edición que se notaba. La aplicación sube a **41 de 68**.


**Revisión del 24 oct (séptima pasada: el 74123 entra y los menús suben a 58).**
Se revisó el motivo por el que el **74123** estaba fuera y **era falso**:
`Ttl74123.java` dice en su propio comentario que *«the simulator has no analog RC
model»* y que el ancho del pulso se cuenta en **ticks** del simulador,
`max(1, round(tW · f))` con `tW = 0,45 · R · C`. No hay ningún reloj de pared que
este motor no tenga: es la misma discretización que hace el asentamiento. Se
porta su cuenta (`widthTicks()`) y la **biblioteca TTL queda en 69 de 69** y el
catálogo en **118 piezas**.

Entran además las tres entradas de menú que quedaban por valor, que son las dos
caras del símbolo de una hoja y el proyecto entero:

- **Añadir / quitar punto de control** (Edición): los vértices del trazo, con
  tiradores en la vista previa del panel.
- **Editar la disposición** y **Alternar disposición y apariencia** (Proyecto):
  qué pata va en cada lado del símbolo y en qué orden (`comp.pinLayout`), sin que
  cambie el índice de la pata —los cables la siguen—.
- **Exportar proyecto** (Archivo): un solo archivo con **todas las hojas**.

La aplicación sube de 41 a **58 de 69**. Las **11** que quedan no son funciones
del editor: son de Java, de VHDL, de la FPGA o del proceso de escritorio, y están
en §2 con su motivo. La verificación es nueva y es la que faltaba:
`tools/t-menu-all.cjs` **pulsa una por una las 52 entradas con acción** en Chrome
y ninguna puede contestar «esa acción todavía no hace nada».


**Revisión del 24 oct (octava pasada: 59 de 69, y el VHDL de salida entra).**
El VHDL estaba en `na` con un motivo que no aguanta: «hace falta un sintetizador».
Exportar un `.vhd` no sintetiza nada, escribe texto. Entra *Simular → Generar
ficheros de simulación VHDL* (`js/digital/vhdl.js`), con 14 comprobaciones de
unidad y una pulsación real en Chrome que comprueba la descarga. La aplicación
queda en **59 de 69** y las **10** que no aplican siguen siendo las mismas de
fuera del editor. En esa misma tanda entran el `74HC595` (catálogo, **119
piezas**), el guardado del simulador analógico y el repositorio `git`; el detalle
está en §4.26 de `docs/PROYECTO.md`.


---

## 1. La biblioteca: 74 de 74 piezas, y 69 de 69 integrados

**Cuidado con las dos cuentas, porque no son la misma.** «74 de 74» cuenta
**categorías** de la biblioteca (Wiring, Gates, Plexers…), y está bien. Pero la
biblioteca **TTL** de Logisim tiene **69 integrados** (`Ttl*.java` del
descompilado, descontando los 17 generadores de HDL y atributos), y de esos el
catálogo no tenía 13: la cuenta de categorías lo tapaba.

| Biblioteca | Logisim | Aquí | Estado |
| --- | --- | --- | --- |
| Wiring | 14 | 14 | **completa** (§4.10): divisor, pin, sonda, túnel, resistencia de pull, reloj, POR, constante, VCC, GND, no conectar, transistor, puerta de transmisión, extensor |
| Gates | 12 | 12 | **completa**: 7 compuertas + buffer, buffer controlado, paridad par/impar, PLA |
| Plexers | 5 | 5 | **completa**: mux, dmux, decodificador, codificador de prioridad, selector de bit |
| Arithmetic | 13 | 13 | **completa**: sumador, restador, multiplicador, divisor, negador, exponente, raíz, absoluto, comparador, mín/máx, desplazador, contador de unos, buscador de bit |
| Memory | 11 | 11 | **completa**: D, T, JK, SR, registro, contador, registro de desplazamiento, aleatorio, RAM, ROM, RAM doble |
| I/O | 17 | 16 | falta **Video** (pantalla de la placa SoC de Logisim; aquí no hay SoC) |
| BFH | 2 | 2 | **completa desde el 24 oct**: **BinToBcd** (doble dabble, `bintobcd`) y **BcdToSevenSegmentDisplay** (`bcd7`), con el 7447 del catálogo como alternativa TTL |
| **TTL** | **69** | **69** | **cerrada el 24 oct (séptima tanda)**: los trece que faltaban están en `catalog-logisim2.js`, el 74123 incluido |

**74 de 74 (100 %)** en categorías, contando como no aplicable la única que falta,
Video, que es la pantalla de la placa SoC virtual de Logisim: aquí no hay SoC,
así que no hay nada que pintar. Fuera del cómputo, porque Logisim no las tiene:
osciloscopio, NE555, generador de programa, zumbador, potenciómetro, interruptor
de dos posiciones, LED de dos patas, y las **17 piezas de coma flotante**.

**Los doce que entraron el 24 oct** (sexta tanda), con su tabla de verdad en
`tests/logisim-ttl.test.js` (26 comprobaciones) y su sitio en la paleta:

| Integrado | Qué es | De dónde sale el pinout |
| --- | --- | --- |
| `7443` | decodificador exceso-3 a decimal | `Ttl7442(_ID, 1)`: mismo DIP que el 7442, otra codificación |
| `7444` | decodificador exceso-3 Gray a decimal | `Ttl7442(_ID, 2)` |
| `7458` | doble AND-OR (3+3 y 2+2) | nombres de Logisim + regla de patas (abajo) |
| `7464` | AND-OR-Invert de 4-2-3-2 | ídem |
| `7476` | doble JK con PRE y CLR | ídem, y **con el pinout de Logisim**, que no es el del 7476A del 097 |
| `7487` | verdadero/complemento, cero/uno | `portNames` del descompilado (sus constantes de pata estaban mal) |
| `74173` | registro D de 4 bits, salida de 3 estados | constantes `byte` del `.java` |
| `74182` | generador de acarreo anticipado | ídem |
| `74299` | registro universal de 8 bits | ídem |
| `74381` | ALU de 4 bits | ídem, con la tabla de función del datasheet |
| `744060` | contador de rizado de 14 etapas | ídem |
| `74670` | fichero de registros de 4 × 4 | ídem |

**La regla de patas, comprobada.** Cuando el `.java` sólo trae los nombres, la
convención de `AbstractTtlGate` los asigna a las patas 1..N saltando VCC (N) y
GND (N/2). Se verificó contra el 7442 del datasheet: O0..O6 en 1..7, O7..O9 en
9..11, D=12, C=13, B=14, A=15. Coincide exacto, así que la regla vale.

**El que se quedaba fuera: 74123, y ya está dentro.** Es un monoestable doble y
se decía que necesitaba un modelo de tiempo continuo contra el que contar un RC.
Al leer `Ttl74123.java` resultó que **no**: el comentario del propio Logisim dice
que *«the simulator has no analog RC model»*, y cuenta el ancho en **ticks**,
`max(1, round(tW · f))` con `tW = 0,45 · R · C`. Es exactamente la cuenta que
puede hacer un motor de asentamiento, así que se porta tal cual
(`widthTicks()`), con los atributos REXT y CEXT en el panel. Con los valores por
defecto (10 kΩ, 100 nF) el pulso dura un tick a cualquier frecuencia razonable,
igual que allí. El motivo escrito estaba mal, no el integrado.

**Deuda que había aquí y ya no está.** Este párrafo decía que `matrix` (el
DotMatrix de Logisim) existía y simulaba pero **no tenía dibujo**, y que
`twopinled` y `buzzer` tampoco, con el zumbador además mudo. Comprobado en el
código el 24 oct: es falso desde hace tandas. `circuit.js` reserva banda a los
tres (`matrixBand()` para el DotMatrix, `HAS_VISUAL = { twopinled, buzzer }` para
los otros dos), `schematic-editor.js` los dibuja (`buzzerMarkup()`) y
`js/digital/audio.js` les da voz (`updateBuzzers` / `updateBuzzersLab`, con
interruptor de sonido). Se deja escrito para que nadie lo vuelva a apuntar como
pendiente.

## 2. La aplicación: 59 de 69 entradas de menú

Las 69 son las de Logisim (`S.get` de `Menu{File,Edit,Project,Simulate,Help}.java`:
13 + 17 + 19 + 14 + 6). De ellas **59 se pulsan** y **10 no aplican**, con el
motivo escrito y la fila apagada en la barra:

| Menú | Logisim | Aquí | Las que no aplican, y por qué |
| --- | --- | --- | --- |
| Archivo | 13 | **10** | cerrar la ventana, salir y extraer el proyecto ejecutable: son del proceso de escritorio o producen un `.jar` de Java |
| Edición | 17 | **17** | ninguna: el z-order (24 oct), los puntos de control del símbolo (24 oct) y el historial con sus menús están dentro |
| Proyecto | 19 | **15** | añadir/importar VHDL y cargar bibliotecas de Logisim o `.jar`: el VHDL de **entrada** es para una FPGA y un `.jar` son clases Java compiladas. El de **salida** sí se hace (§4.26) |
| Simular | 14 | **12** | habilitar la simulación VHDL (no hay nada que simular: aquí no hay FPGA) y el visor de ensamblador, que es del procesador que se carga en ella. «Generar ficheros de simulación VHDL» **sí** se hace desde el 24 oct |
| Ayuda | 6 | **5** | el sitio del proyecto: breadwire no se publica en un sitio, se abre con `node tools/serve.js` desde la carpeta |

**Lo que entró el 24 oct, por tandas.** En la tercera, vectores de prueba,
registro, simulación en continuo, estadísticas y la herramienta de texto; en la
quinta, importar `.circ`, las hojas con árbol y la apariencia de la hoja; en la
sexta, el z-order; y en la **séptima**, las dos caras del símbolo de una hoja y
el proyecto entero:

- **Añadir / quitar punto de control**: los vértices del trazo, con tiradores en
  la vista previa (pinchar la cruz del medio de un segmento añade ahí el
  vértice). `artAddControl` / `artRemoveControl` en `appearance.js`, puras y
  sobre el texto, con `S.artDraft` para no perder lo escrito sin aplicar.
- **Editar la disposición** y **Alternar disposición y apariencia**: qué pata va
  en cada lado y en qué orden (`comp.pinLayout`), con `libPinSlots()` como único
  reparto para `pinLocal`, el tamaño de la caja y el dibujo. Mover una pata **no
  cambia el índice**, así que los cables la siguen.
- **Exportar proyecto**: un `.json` con **todas las hojas** (`sheets`, `main`,
  `open`, `order`), y al abrirlo se recuperan; el archivo de proyecto y el de una
  hoja suelta son el mismo formato.

**Y en la octava, el VHDL de salida** (§4.26 del proyecto): *Simular → Generar
ficheros de simulación VHDL* escribe un `.vhd` con `entity`, `architecture rtl`,
`std_logic_vector` y `ieee.numeric_std`. El motivo por el que estaba en `na`
—«hace falta un sintetizador»— era falso: **exportar no es sintetizar**, sólo es
escribir texto. Se traducen compuertas, `buf`, negador, constante, VCC/GND,
multiplexores, decodificadores, sumadores, restadores y comparadores (con signo).
Lo que no se traduce **se declara** en la cabecera del fichero y en el aviso de
estado; un `.vhd` que parece completo y no lo es sería peor que no exportarlo.

**Las cuatro que se notaban ya no están**: medio paso, estado arriba/abajo,
z-order y los tres de ayuda entraron entre la tercera y la sexta tanda. Ninguna
de las 10 que quedan hace falta para dibujar, simular y montar un circuito en una
protoboard, ni para traerse un ejercicio de Logisim.

## 3. Lo que breadwire tiene y Logisim no

Conviene decirlo antes de la estimación, porque es el producto: traducir el
esquemático a un **montaje 2D/3D** con 105 integrados reales, tabla de verdad ⇄
circuito en los dos sentidos, minimización (QM + Petrick, 4 modos), analizador con
diagnóstico, CSV/PDF/SVG/PNG, candado, zoom por zona, historial con deshacer y la
comprobación de que el montaje hace lo que dice la tabla.

---

## 4. La electrónica digital, atributo a atributo

Comparar el número de piezas no dice si una pieza **hace** lo mismo. Esto es lo
que se ha mirado en el código de Logisim (`std/*/*.java`) y lo que se ha
corregido hoy.

| Pieza | Cómo es en Logisim | Aquí | Estado |
| --- | --- | --- | --- |
| Comparador | 2 entradas y tres salidas, en el orden **> · = · <** (`setPort(2, gt)`, `setPort(3, eq)`, `setPort(4, lt)`) | mismo orden y misma cuenta, con signo opcional | **igual** (Logisim arranca en 8 bits y con signo; aquí, 4 y sin signo) |
| Desplazador | cinco modos: izquierda, derecha, aritmética a la derecha, **rotar izquierda**, **rotar derecha** | tenía tres; las dos rotaciones se añadieron hoy (`shifter`, `dir: 'rotar …'`) | **igual desde hoy** |
| Biestables D/T/JK/SR, registro, contador, registro de desplazamiento | atributo **Trigger**: flanco de subida o de bajada | disparaba siempre con la subida; hoy llevan `trigger: 'subida' \| 'bajada'` y `edgeOf()` lo respeta en el plano y en la placa | **igual desde hoy** |
| Sumador | A, B, Ci → S, Co | igual | **igual** |
| Restador, negador, multiplicador, exponente, raíz, absoluto, mín/máx, buscador de bit | mismos puertos y misma aritmética de complemento a dos | igual, con pruebas de cada uno | **igual** |
| Multiplexor, demultiplexor, decodificador, codificador de prioridad, selector de bit | mismos puertos; el codificador lleva enable y «group signal» | igual (SEL + GS) | **igual** |
| Biestables y memorias | Q y Q̄ donde toca, reset asíncrono | igual | **igual** |
| PLA | tamaño configurable (entradas × términos × salidas) | fijo 4 × 8 × 4 con editor de términos | **parcial**: el tamaño no se elige |
| Contador | además del ancho, **Maximum Value** y **Action on goal** (envolver, quedarse, seguir, cargar) | `max` + `action` (`envolver`, `parar`, `seguir`, `cargar`); `max = −1` es todo el ancho | **igual desde el 24 oct** (`counterMax()`; el de décadas es `max = 9`) |
| Divisor de bus | atributo **Bit X in** por salida (qué bit entra en cada grupo) y sentido | `bits` acepta `0;1;2-3` y `dir` cambia el sentido sin renombrar las patas, así que los cables dibujados siguen valiendo | **igual desde el 24 oct** (`splitterGroups()` / `splitterWidth()`) |
| RAM | «Line size» y RAM transparente | una línea por dirección | **parcial** |
| Reloj | frecuencia, **ciclo de trabajo** y fase | `hz`, `duty` y `phase`; el motor reparte el semiperiodo en alto y bajo y arranca desfasado | **igual desde el 24 oct** (`clockTiming()` / `clockPhaseStart()`) |
| Valor de red | cuatro estados: 0, 1, **E** (conflicto) y **Z** (al aire) | `netState()` los expone a las vistas: cable rojo con «E» donde dos salidas se pelean, y la sonda dice `Z` en una red sin dueño. El motor sigue en 0/1 a propósito | **igual desde el 24 oct**, con una prueba que comprueba que el motor no cambia |

**Dos integrados con el paquete mal, corregidos el 23 oct.** El catálogo tenía el
74196 y el 74197 como DIP-16 (copiando el 74161, con ENT y RCO). Son **DIP-14**:
lo dice el binario del 097 —la clase `Chip74196` llama a la base con `0xe` = 14
patas— y lo confirma el datasheet. Ahora están con las patas del 74196 de verdad
(CLR 1, QA..QD 2..5, A 6, GND 7, LOAD 8, B..D 9..11, CP 12, CEP 13, VCC 14) y
`tests/catalog-097.test.js` compara **los 88** integrados contra
`SimuladorDigital_097/desencriptado/codigo/pines-097-verificado.json`, que sale de
los constructores descompilados. Ver `docs/INVENTARIO-FUENTES.md` §6.

Lo verificado se comprueba con `tests/lib.test.js` (32 casos),
`tests/truth-e2e.test.js` (240 idas y vueltas tabla → circuito → simulación),
`tests/logisim-parity.test.js` (26 casos de contador, reloj, divisor, BFH y redes
en E/Z) y `tests/vectors.test.js` (10 casos de vectores de prueba). En navegador,
`node tools/t-logisim-parity.cjs` comprueba los gestos y los paneles de verdad
(19 comprobaciones).

## 5. La estimación (cerrada)

Cinco números, según qué signifique «acabar»:

| Alcance | Hecho | Queda |
| --- | --- | --- |
| **La biblioteca, por categorías** | **100 %** (74 de 74) | nada que aplique (Video es de la SoC) |
| **La biblioteca TTL, por integrados** | **100 %** (69 de 69) | nada: el **74123** entró el 24 oct con la cuenta de ticks de Logisim |
| **Dibujar, simular y montar** (lo que se usa) | **100 %** | **nada pendiente** |
| **Traerse un ejercicio de Logisim** | **100 %** | `.circ` 2.7.2 → esquemático + tabla, 93,4 % de patas sobre cable, resto declarado con su nombre |
| **Las entradas de menú** | **86 %** (59 de 69) | las 10 que no son funciones del editor: ventana, proceso, `.jar` y la FPGA (§2) |
| **Logisim entero, clon incluido** | **~98 %** | nada de lo que queda se usa; ver «lo que no pienso hacer» |

Una «jornada» = lo que ha costado el menú Wiring de un día: piezas + símbolos +
pruebas + documentación + `dist`.

### Lo que quedaba por valor: cerrado el 24 oct (quinta tanda)

| # | Qué | Esfuerzo previsto | Estado |
| --- | --- | --- | --- |
| 1 | Importar `.circ` de Logisim | 2–3 j | **hecho** (`js/digital/logisim-import.js`, 19 comprobaciones en `tests/circ-import.test.js` y 33 en `tools/t-circ.cjs`) |
| 2 | Editor de apariencia del subcircuito | 2 j | **hecho** (`js/digital/appearance.js`, 15 + 8 comprobaciones) |
| 3 | Hojas múltiples con árbol (y «marcar como principal») | 1,5 j | **hecho** (`sheetsPanel()`, `openSheet()`, `setMainSheet()`, `addSheet()`) |

> **La trampa del `.circ`, que era el motivo de que valiera 2–3 j y no media:**
> las patas de cada compuerta no están en el XML, se calculan con la geometría de
> Logisim. Con `size` 30 por defecto salían **39 de 105** patas sobre cable;
> leyendo la fuente 2.7.2 (`AbstractGate.getInputOffset` con `size` **50**,
> `bonusWidth` 10 para XOR/XNOR, `+10` de `negateOutput` en NAND/NOR/XNOR, y la
> `NotGate` con su caso aparte) y `computeDistribution` del divisor, subió al
> **100 %**. Si esto se hubiera adivinado, todas las redes se habrían roto **en
> silencio**: el circuito se dibujaría igual y la tabla saldría mal.

> **Cerrado el 24 oct** (segunda tanda): la herramienta de texto (pieza `note`,
> §4.16), **girar y voltear en el plano** (`R` / `Mayús+R` / `H` / `V`, §4.19),
> el **editor visual del divisor de bus**, la **silueta propia de las 18
> familias** (ya no queda ninguna con el bloque genérico), la **RAM con «bits
> por línea» y transparente** y las **burbujas de nivel bajo por integrado**
> (§4.20: de 30 a 145, con tabla del datasheet en vez de regla por nombre, y
> también en las salidas activas a 0).
>
> El **PLA de tamaño elegible** ya estaba: el del esquemático acepta 1–8
> entradas, 1–8 salidas y tantos términos como se escriban (`parsePlaTerms` no
> tiene tope). Lo que sigue fijo en 4 × 8 × 4 es la **pieza de la placa**, y eso
> es correcto: un DIP-14 no se redimensiona.

### Lo que no pienso hacer (y por qué)

- **Importar y habilitar VHDL/Verilog**: el producto es una protoboard, no un
  FPGA. **Generar** VHDL sí está hecho desde el 24 oct (`js/digital/vhdl.js`,
  «Simular → Generar ficheros de simulación VHDL», 14 comprobaciones): lo que no
  hay es leer VHDL de vuelta ni compilarlo, que es lo que no aplica.
- **SoC, visor de ensamblador, FPGA**: ídem.
- **Video, Telnet, Reptar Local Bus**: periféricos de la placa virtual de Logisim.
- **Cerrar la ventana, salir, extraer y ejecutar el proyecto, cargar un `.jar`**:
  son del proceso de escritorio o producen un `.jar` de Java. En una página
  estática no hay nada que ejecutar, y un botón que lo fingiera mentiría.
- **Historial con menús desplegables**: aquí ya hay historial con deshacer,
  rehacer y sus submenús de pasos; lo que no hay es la ventana flotante de
  Logisim, que en una barra de menú no aporta. El **z-order** y el **exportar
  proyecto** ya no están en esta lista: entraron el 24 oct.
- **El 74123**: ya no está en esta lista. Entró el 24 oct: su motivo era falso
  (ver §1).

## 6. Recomendación

**Ya no queda nada por valor.** Lo que hay en la lista de «no pienso hacer» es
VHDL, SoC, periféricos de la placa virtual de Logisim y cosas de editor de
escritorio; ninguna cambia lo que el producto hace.

Lo que sí conviene, y no es «terminar Logisim» sino **mantener lo que ya hay**:

1. **`git init`** (media hora). Hoy lo único que protege el trabajo es `backup/`
   manual; el `.gitignore` ya está escrito y correcto.
2. **Guardar el simulador analógico** (media jornada). `js/sim/` no toca
   `localStorage`: recargar borra el circuito, y es lo único del programa que
   pierde trabajo del usuario.
3. **El 74HC595** (media jornada). Es el único hueco del catálogo que se nota al
   montar (ver `docs/CRUMB-INVENTARIO.md` §6).

Con esto el entorno digital queda **por encima de Logisim en lo que el producto
necesita** y por debajo sólo en lo que no aplica.
