/* ============================================================
   breadwire · idioma de la interfaz
   ------------------------------------------------------------
   Tres idiomas: English (por defecto), Español y 日本語 (japonés).

   El diccionario va del TEXTO EN ESPAÑOL a su traducción. La fuente
   sigue escrita en español —es el idioma del proyecto— y aquí sólo
   se traduce lo que se ve. Así no hay que inventar una clave por
   cadena ni tocar el marcado: la propia frase es la clave.

       t('Fijar')                  -> 'Lock'   (en) / 'Fijar' (es)
       t('columna {x}, fila {y}', {x, y})

   Además de las frases exactas, el diccionario admite CLAVES CON
   MARCADORES (`{n}`, `{ref}`…). Esas claves funcionan como patrón:
   `t()` y el traductor del DOM las reconocen dentro de una frase ya
   montada, así que una cadena compuesta por el código

       `Paso ${n} de ${total}`

   se traduce sola sin tocar el JS. Cuando varias claves encajan gana
   la más específica (la que tiene más texto literal).

   `translateStatic()` recorre el documento y traduce los nodos de
   texto y los atributos `title` / `aria-label` / `placeholder` cuya
   frase esté en el diccionario. Guarda el original Y la última salida,
   así que se puede repetir sin estropear nada: si el nodo sigue con
   lo que él escribió, reaplica la traducción; si el código ha puesto
   texto nuevo, lo toma como original. Los bloques con marcado interno
   (negritas dentro de una frase) se marcan con `data-i18n-html` y se
   traducen enteros.

   `startAutoTranslate()` (lo llama `initI18n`) pone un observador
   sobre el documento: lo que el código pinta DESPUÉS del arranque
   —avisos, guía, resumen, paneles, nombres de componente…— se traduce
   en cuanto aparece. Sin él sólo se traduciría el marcado de partida.

   Cambiar de idioma RECARGA la página: todo lo que se pinta por JS
   (montaje, guía, avisos) se regenera ya en el idioma nuevo, y el
   esquema y el montaje viven en localStorage, así que no se pierde
   nada. Es la forma de que no quede media interfaz en un idioma y
   media en el otro.
   ============================================================ */

import { JA } from './i18n-ja.js';

export const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'ja', label: '日本語' }
];
export const DEFAULT_LANG = 'en';
const KEY = 'wireboard.lang.v1';

/* ---------- Diccionario ---------- */
export const DICT = {
  en: {
    /* --- navegación y cabecera --- */
    'Protoboard': 'Breadboard',
    'Protoboard 3D': 'Breadboard 3D',
    'Esquema': 'Schematic',
    /* --- nombres de los tres entornos --- */
    'Modo de operación': 'Operating mode',
    'Traductor': 'Translator',
    'Simulador': 'Simulator',
    'Digitales': 'Digital',
    'Esquema → protoboard': 'Schematic → breadboard',
    'Circuito analógico': 'Analog circuit',
    'Lógica y compuertas': 'Logic and gates',
    /* --- entorno de electrónica digital (digital.html) --- */
    'Espacio de trabajo': 'Workspace',
    'Tabla': 'Table',
    'Ecuación': 'Equation',
    'Entrada de la tabla': 'Table entry',
    'Número de variables': 'Number of variables',
    'Número de salidas': 'Number of outputs',
    'Todo 0': 'All 0',
    'Poner toda la salida a 0': 'Set the whole output to 0',
    'Poner toda la salida a 1': 'Set the whole output to 1',
    'Invertir la salida': 'Invert the output',
    'Generar circuito': 'Generate circuit',
    'Construir el circuito a partir de la tabla': 'Build the circuit from the table',
    'Borrar pieza': 'Delete part',
    'Forma de implementar el circuito': 'How the circuit is implemented',
    'Generar desde la tabla': 'Generate from the table',
    'Editor de esquemático lógico': 'Logic schematic editor',
    'Integrado': 'Chip',
    'Integrado para añadir': 'Chip to add',
    'Añadir': 'Add',
    'Ordenar': 'Arrange',
    'Repartir los integrados en la placa': 'Spread the chips across the board',
    'Arrastra un integrado para moverlo · pulsa un interruptor': 'Drag a chip to move it · click a switch',
    'Panel del circuito': 'Circuit panel',
    'Protoboard en 2D con los integrados': 'Breadboard in 2D with the chips',
    'Salidas': 'Outputs',
    'Salida': 'Output',
    'Entrada': 'Input',
    'Compuerta': 'Gate',
    'Circuito': 'Circuit',
    'Comprobación': 'Verification',
    'Aviso': 'Notice',
    'Montaje manual': 'Manual assembly',
    'Sin integrados': 'No chips',
    'Piezas': 'Parts',
    'Reloj': 'Clock',
    'Puertas básicas': 'Basic gates',
    'Combinacionales': 'Combinational',
    'Secuenciales': 'Sequential',
    'Visualización': 'Display',
    'Flip-flops y latches': 'Flip-flops and latches',
    'Registros y contadores': 'Registers and counters',
    'Contadores de rizado': 'Ripple counters',
    'Programables': 'Programmable',
    'Aritmética': 'Arithmetic',
    /* La PLA y su editor. */
    'Matriz lógica programable de 4 entradas, 8 términos y 4 salidas':
      'Programmable logic array, 4 inputs, 8 terms, 4 outputs',
    'Matriz programable': 'Programmable array',
    'Términos producto': 'Product terms',
    'Borrar matriz': 'Clear array',
    'La matriz está vacía: todas las salidas valen 0. Marca las entradas y las salidas de cada término.':
      'The array is empty: every output reads 0. Tick the inputs and outputs of each term.',
    'Un término se cumple cuando coinciden todas sus entradas. Las salidas se encienden con la OR de los términos que las marcan.':
      'A term matches when all its inputs agree. Outputs turn on with the OR of the terms that tick them.',
    'El montaje tiene una PLA programada.': 'The assembly has a programmed PLA.',
    'Tabla de verdad de la PLA': 'PLA truth table',
    /* Guardar y abrir un circuito. */
    'Guardar': 'Save',
    'Abrir': 'Open',
    'No se pudo cargar el editor de bloques.':
      'The block editor could not be loaded.',
    'HIGH (1)':
      'HIGH (1)',
    'LOW (0)':
      'LOW (0)',
    'setup':
      'setup',
    'loop':
      'loop',
    'pin %1 como %2':
      'pin %1 as %2',
    'poner %1 en %2':
      'set %1 to %2',
    'poner %1 a %2 (0–255)':
      'set %1 to %2 (0–255)',
    'leer %1':
      'read %1',
    'leer analógico %1':
      'read analog %1',
    'esperar %1 ms':
      'wait %1 ms',
    'milisegundos desde el arranque':
      'milliseconds since boot',
    'abrir el monitor serie a %1 baudios':
      'open the serial monitor at %1 baud',
    'escribir en el monitor %1':
      'print to the monitor %1',
    'hacer sonar %1 a %2 Hz':
      'play %1 at %2 Hz',
    'entrada con pull-up':
      'input with pull-up',
    'Se ejecuta una vez al arrancar.':
      'Runs once at boot.',
    'Se repite sin parar mientras el Arduino esté encendido.':
      'Repeats forever while the Arduino is on.',
    'Patas':
      'Pins',
    'Tiempo':
      'Time',
    'Serie':
      'Serial',
    'Sonido':
      'Sound',
    'Lógica':
      'Logic',
    'Bucles':
      'Loops',
    'Matemáticas':
      'Math',
    'Bloques':
      'Blocks',
    'El taller de bloques genera el código.':
      'The block workspace generates the code.',
    'De texto a bloques no se puede: Blockly no adivina la estructura.':
      'Text to blocks is not supported: Blockly cannot guess the structure.',
    'Plantillas':
      'Templates',
    'Pieza clave':
      'Key part',
    'Proyectos listos por nivel, de un clic':
      'Ready-made projects by level, one click away',
    'Filtrar por nivel':
      'Filter by level',
    'Todas':
      'All',
    'Principiante':
      'Beginner',
    'Intermedio':
      'Intermediate',
    'Avanzado':
      'Advanced',
    'Un proyecto hecho, con su tabla de verdad, su montaje y su guía. Abrirlo sustituye lo que tengas en ese entorno.':
      'A finished project, with its truth table, its build and its guide. Opening it replaces whatever you have in that environment.',
    '{n} min':
      '{n} min',
    'No hay plantillas de este nivel.':
      'No templates at this level.',
    'No hay plantillas disponibles.':
      'No templates available.',
    'La plantilla no es un proyecto válido.':
      'That template is not a valid project.',
    'No se pudo abrir la plantilla.':
      'The template could not be opened.',
    'No se pudo abrir la plantilla: {msg}':
      'The template could not be opened: {msg}',
    'el Simulador':
      'the Simulator',
    'Guardar el circuito y el montaje en un archivo': 'Save the circuit and the assembly to a file',
    'Abrir un circuito guardado': 'Open a saved circuit',
    'Circuito guardado en circuito-digital.json.': 'Circuit saved to circuito-digital.json.',
    'No se pudo guardar el archivo: {msg}': 'Could not save the file: {msg}',
    'No se pudo leer el archivo.': 'Could not read the file.',
    'Ese archivo no es un circuito de breadwire.': 'That file is not a breadwire circuit.',
    'Circuito abierto: {n} integrados y {c} cables.': 'Circuit opened: {n} chips and {c} wires.',
    'Circuito generado desde la tabla.': 'Circuit generated from the table.',
    'La ecuación se convirtió en tabla y se minimizó.': 'The expression became a table and was minimised.',
    'Cable añadido al esquemático y a la tabla.': 'Wire added to the schematic and to the table.',
    'Cable añadido a la placa. Esa pata no tiene equivalente en el esquemático, así que el plano no cambia.':
      'Wire added to the board. That pin has no equivalent in the schematic, so the drawing does not change.',
    'Añadido a mano: se cablea y se simula en la placa, pero no forma parte del circuito, así que el esquemático no lo dibuja.':
      'Added by hand: it can be wired and simulated on the board, but it is not part of the circuit, so the schematic does not draw it.',
    'El esquemático ha cambiado después de montar la placa: el montaje es anterior. Vuelve a la traducción para rehacerlo, o sigue montando a mano.':
      'The schematic changed after you built the board: the assembly is older. Go back to the translation to rebuild it, or keep building by hand.',
    /* Integrados en el esquemático: símbolo propio y enlace con la placa. */
    'Integrado {name} añadido al esquemático y a la placa, en la columna {col}.':
      'Chip {name} added to the schematic and to the board, at column {col}.',
    'Integrado {name} dibujado en el esquemático y montado en la placa.':
      'Chip {name} drawn in the schematic and assembled on the board.',
    'Dibujado en el esquemático con su símbolo: cablear aquí o allí es lo mismo.':
      'Drawn in the schematic with its own symbol: wiring here or there is the same.',
    'Añadido a mano sin símbolo en el plano: se cablea y se simula en la placa.':
      'Added by hand without a symbol in the drawing: it is wired and simulated on the board.',
    'patas': 'pins',
    /* Temporizador: velocidad de la simulación y frecuencia de cada reloj. */
    'Velocidad': 'Speed',
    'Velocidad de simulación': 'Simulation speed',
    'Frecuencia del reloj': 'Clock frequency',
    /* Guía de uso del entorno digital. */
    'Empieza por la tabla de verdad': 'Start from the truth table',
    'Marca las salidas de cada fila y el circuito se genera solo. «Generar desde la tabla» lo rehace cuando cambies algo; el esquemático, el 2D y el 3D se actualizan a la vez.':
      'Tick the outputs of each row and the circuit builds itself. “Generate from the table” rebuilds it when you change something; the schematic, 2D and 3D update together.',
    'Elige cómo se construye': 'Choose how it is built',
    '«Implementación» rehace el esquemático de cuatro maneras: suma de productos, producto de sumas, sólo compuertas de dos entradas o sólo NAND. El panel de la derecha cuenta compuertas y cables, y la comprobación avisa si el circuito deja de coincidir con la tabla fila por fila.':
      '“Implementation” rebuilds the schematic four ways: sum of products, product of sums, two-input gates only, or NAND only. The right-hand panel counts gates and wires, and the check warns when the circuit stops matching the table row by row.',
    'Elige el integrado': 'Pick the chip',
    'La paleta agrupa los 88 integrados por familias, más los complementos (búferes, compuertas conmutadas y XNOR) y la PLA. Pulsa uno y se coloca en la placa; también puedes añadirlo desde el desplegable de la barra.':
      'The palette groups the 88 chips by family, plus the extras (buffers, Schmitt gates and XNORs) and the PLA. Click one to place it on the board; you can also add it from the toolbar dropdown.',
    'Cablea pata con pata': 'Wire pin to pin',
    'Pulsa una pata y luego otra para tender el cable. Pulsa un cable para seleccionarlo y Supr para quitarlo. Los cables se colorean por red, así que dos patas unidas comparten color.':
      'Click one pin and then another to run the wire. Click a wire to select it and Delete to remove it. Wires are coloured by net, so two joined pins share a colour.',
    'Mueve y ordena': 'Move and arrange',
    'Arrastra un integrado para cambiarle la columna. «Ordenar» los reparte sin solaparse y, si no caben en una fila, la placa crece hacia abajo en matrices.':
      'Drag a chip to change its column. “Arrange” spreads them without overlap and, when they do not fit in one row, the board grows downwards in matrices.',
    'Programa la PLA': 'Program the PLA',
    'La PLA 4×8×4 se programa desde el panel: pulsa una celda de entrada para pasar de «no importa» a la letra y a la letra negada, y marca las salidas de cada término. Debajo verás la función que has escrito como suma de mintermos.':
      'The 4×8×4 PLA is programmed from the panel: click an input cell to cycle from “don’t care” to the letter and to the negated letter, and tick the outputs of each term. Below you will see the function you wrote as a sum of minterms.',
    'Hazlo correr': 'Make it run',
    '«Paso» conmuta los relojes una vez. «Simular» los hace correr y «Velocidad» marca el ritmo. Cada reloj tiene además su propia frecuencia en el panel, así que dos pueden ir a distinta velocidad.':
      '“Step” toggles the clocks once. “Run” keeps them going and “Speed” sets the pace. Each clock also has its own frequency in the panel, so two can run at different rates.',
    '«Guardar» baja el circuito y el montaje a un archivo, y «Abrir» lo devuelve. Además se guarda solo en el navegador: al recargar sigue donde lo dejaste.':
      '“Save” downloads the circuit and the assembly to a file, and “Open” brings it back. It is also saved in the browser on its own: reload and it is still there.',
    /* Títulos de los integrados del catálogo. */
    'Cuádruple NAND de 2 entradas': 'Quad 2-input NAND',
    'Cuádruple NOR de 2 entradas': 'Quad 2-input NOR',
    'Complementos': 'Extras',
    /* Los que no vienen del datasheet de la serie 74LS. */
    'Doble NAND de 4 entradas (Schmitt)': 'Dual 4-input NAND (Schmitt)',
    'Hex inversor (Schmitt)': 'Hex inverter (Schmitt)',
    'Cuádruple NAND de 2 entradas (Schmitt)': 'Quad 2-input NAND (Schmitt)',
    'Cuádruple NAND de 2 entradas (colector abierto)': 'Quad 2-input NAND (open collector)',
    'Hex búfer': 'Hex buffer',
    'Cuádruple XNOR (colector abierto)': 'Quad 2-input XNOR (open collector)',
    'Cuádruple XNOR': 'Quad 2-input XNOR',
    'Búfer octal inversor de 3 estados': 'Octal inverting buffer (3-state)',
    'Búfer octal de 3 estados': 'Octal buffer (3-state)',
    'Transceptor octal de 3 estados': 'Octal transceiver (3-state)',
    'Cuádruple búfer de 3 estados': 'Quad buffer (3-state)',
    /* Módulos de biblioteca en el esquemático. */
    'Subcircuitos': 'Subcircuits',
    'Colocar una instancia de {name}': 'Place an instance of {name}',
    'Pulsa una fila para llevar el circuito a ese estado.': 'Click a row to drive the circuit to that state.',
    'módulo': 'module',
    '{n} piezas de biblioteca bajan a la placa como módulos y se simulan con el mismo motor que el esquemático.':
      '{n} library parts drop onto the board as modules and are simulated with the same engine as the schematic.',
    'Módulo {name} añadido al esquemático y a la placa.': 'Module {name} added to the schematic and the board.',
    '{name} añadido al esquemático. Es una ayuda de dibujo: no se monta en la placa.':
      '{name} added to the schematic. It is a drawing aid: it is not built on the board.',
    'Séxtuple inversora': 'Hex inverter',
    'Cuádruple AND de 2 entradas': 'Quad 2-input AND',
    'Triple NAND de 3 entradas': 'Triple 3-input NAND',
    'Triple AND de 3 entradas': 'Triple 3-input AND',
    'Doble NAND de 4 entradas': 'Dual 4-input NAND',
    'Doble AND de 4 entradas': 'Dual 4-input AND',
    'NAND de 8 entradas': '8-input NAND',
    'Cuádruple OR de 2 entradas': 'Quad 2-input OR',
    'Cuádruple XOR de 2 entradas': 'Quad 2-input XOR',
    'Triple NOR de 3 entradas': 'Triple 3-input NOR',
    'Doble NOR de 5 entradas': 'Dual 5-input NOR',
    'Doble AND-OR-Invert (2 y 3 entradas)': 'Dual AND-OR-Invert (2 and 3 inputs)',
    'NAND de 13 entradas': '13-input NAND',
    'AND-OR-Invert de 3-2-2-3 entradas': '3-2-2-3 input AND-OR-Invert',
    'AND-OR-Invert de 4-4 entradas': '4-4 input AND-OR-Invert',
    'Decodificador 3 a 8 (salidas activas a 0)': '3-to-8 decoder (active-low outputs)',
    'Doble decodificador 2 a 4 (activas a 0)': 'Dual 2-to-4 decoder (active low)',
    'Multiplexor 8 a 1': '8-to-1 multiplexer',
    'Doble multiplexor 4 a 1': 'Dual 4-to-1 multiplexer',
    'Cuádruple multiplexor 2 a 1': 'Quad 2-to-1 multiplexer',
    'Cuádruple multiplexor 2 a 1 (inversor)': 'Quad 2-to-1 multiplexer (inverting)',
    'Doble multiplexor 4 a 1 (inversor)': 'Dual 4-to-1 multiplexer (inverting)',
    'Codificador de prioridad 10 a 4 (activo a 0)': '10-to-4 priority encoder (active low)',
    'Codificador de prioridad 8 a 3 (activo a 0)': '8-to-3 priority encoder (active low)',
    'Decodificador BCD a decimal (activo a 0)': 'BCD-to-decimal decoder (active low)',
    'Decodificador 3 a 8 con latches de dirección': '3-to-8 decoder with address latches',
    'Doble latch direccionable de 4 bits': 'Dual 4-bit addressable latch',
    'Latch direccionable de 8 bits': '8-bit addressable latch',
    'Cuádruple multiplexor 2 a 1 con registro': 'Quad 2-to-1 multiplexer with register',
    'Cuádruple multiplexor 2 a 1 con registro (Q y Q negada)': 'Quad 2-to-1 multiplexer with register (Q and Q-bar)',
    'Sumador binario de 4 bits con acarreo': '4-bit binary adder with carry',
    'Comparador de magnitud de 4 bits': '4-bit magnitude comparator',
    'Paridad par/impar de 9 bits': '9-bit even/odd parity',
    'ALU de 4 bits': '4-bit ALU',
    'Fichero de registros 4 × 4': '4 × 4 register file',
    'Doble flip-flop D (flanco de subida)': 'Dual D flip-flop (rising edge)',
    'Doble JK (flanco de bajada)': 'Dual JK (falling edge)',
    'Doble JK (flanco de subida) con CLR y PRE': 'Dual JK (rising edge) with CLR and PRE',
    'Doble JK (flanco de bajada) con CLR y PRE': 'Dual JK (falling edge) with CLR and PRE',
    'Doble JK (flanco de bajada) con CLR': 'Dual JK (falling edge) with CLR',
    'Doble JK (flanco de bajada) con PRE': 'Dual JK (falling edge) with PRE',
    'Octal flip-flop D con borrado': 'Octal D flip-flop with clear',
    'Séxtuple flip-flop D con borrado': 'Hex D flip-flop with clear',
    'Cuádruple flip-flop D con Q y Q negada': 'Quad D flip-flop with Q and Q-bar',
    'Cuádruple latch D (Q y Q negada)': 'Quad D latch (Q and Q-bar)',
    'Cuádruple latch D': 'Quad D latch',
    'Octal flip-flop D con habilitación': 'Octal D flip-flop with enable',
    'Séxtuple flip-flop D con habilitación': 'Hex D flip-flop with enable',
    'Cuádruple flip-flop D con habilitación (Q y Q negada)': 'Quad D flip-flop with enable (Q and Q-bar)',
    'Cuádruple latch S-R': 'Quad S-R latch',
    'Contador binario de 4 bits (reset asíncrono)': '4-bit binary counter (async reset)',
    'Contador de décadas (reset asíncrono)': 'Decade counter (async reset)',
    'Contador de décadas (reset síncrono)': 'Decade counter (sync reset)',
    'Contador binario de 4 bits (reset síncrono)': '4-bit binary counter (sync reset)',
    'Contador arriba/abajo de décadas': 'Up/down decade counter',
    'Contador arriba/abajo de 4 bits': 'Up/down 4-bit counter',
    'Contador arriba/abajo de décadas con carga': 'Up/down decade counter with load',
    'Contador arriba/abajo de 4 bits con carga': 'Up/down 4-bit counter with load',
    'Contador décadas arriba/abajo con carga': 'Up/down decade counter with load',
    'Contador binario de 4 bits arriba/abajo': '4-bit up/down binary counter',
    'Registro de desplazamiento serie → paralelo': 'Serial-to-parallel shift register',
    'Registro universal de 4 bits': '4-bit universal register',
    'Registro de desplazamiento de 4 bits': '4-bit shift register',
    'Registro 8 bits paralelo → serie': '8-bit parallel-to-serial register',
    'Registro 8 bits serie → paralelo': '8-bit serial-to-parallel register',
    'Registro de 4 bits con carga en paralelo': '4-bit register with parallel load',
    'Contador de décadas (÷2 y ÷5)': 'Decade counter (÷2 and ÷5)',
    'Contador ÷2 y ÷6': '÷2 and ÷6 counter',
    'Contador binario ÷2 y ÷8': '÷2 and ÷8 binary counter',
    'Doble contador de décadas (÷2 y ÷5)': 'Dual decade counter (÷2 and ÷5)',
    'Doble contador binario de 4 bits': 'Dual 4-bit binary counter',
    'Contador programable de décadas': 'Programmable decade counter',
    'Contador programable de 4 bits': 'Programmable 4-bit counter',
    'BCD a 7 segmentos (activo a 0)': 'BCD to 7-segment (active low)',
    /* Los títulos de las piezas del catálogo también se traducen: son
       texto visible en la paleta y en el selector de integrados, y el
       barrido `tools/t-i18n-scan.cjs` los caza en la interfaz inglesa. */
    'Decodificador exceso-3 a decimal (activo a 0)': 'Excess-3 to decimal decoder (active low)',
    'Decodificador exceso-3 Gray a decimal (activo a 0)': 'Excess-3 Gray to decimal decoder (active low)',
    'Doble AND-OR (3+3 y 2+2)': 'Dual AND-OR (3+3 and 2+2)',
    'AND-OR-Invert de 4-2-3-2': '4-2-3-2 AND-OR-Invert',
    'Verdadero/complemento, cero/uno de 4 bits': '4-bit true/complement, zero/one',
    'Doble JK con preajuste y borrado (patillaje alternativo)': 'Dual JK with preset and clear (alternate pinout)',
    'Registro D de 4 bits con salida de 3 estados': '4-bit D register with 3-state output',
    'Generador de acarreo anticipado': 'Look-ahead carry generator',
    'Registro universal de 8 bits': '8-bit universal shift register',
    'Contador de rizado de 14 etapas': '14-stage ripple counter',
    'Fichero de registros de 4 × 4': '4 × 4 register file',
    'Monoestable doble redisparable (RC en ticks)': 'Dual retriggerable monostable (RC in ticks)',
    'Registro de desplazamiento con latch de 8 bits': '8-bit shift register with output latch',
    'Montaje': 'Assembly',
    'Calculando el montaje más fácil…': 'Working out the easiest assembly…',
    'Calculando el montaje…': 'Working out the assembly…',
    'Montaje más fácil calculado.': 'Easiest assembly ready.',
    'Paso': 'Step',
    'Un paso de reloj': 'One clock step',
    'Simular en continuo': 'Run continuously',
    'Borrar lo seleccionado': 'Delete the selection',
    'Pulsa una pata y luego otra para tender un cable. Pulsa un interruptor para cambiarlo.': 'Click one pin and then another to run a wire. Click a switch to change it.',
    'Pulsa una pata y luego otra para cablear · arrastra un integrado para moverlo · flechas mueven la vista':
      'Click one pin and then another to wire · drag a chip to move it · arrow keys pan the view',
    'Primer extremo elegido. Pulsa otra pata.': 'First end picked. Click another pin.',
    'Primer extremo elegido. Pulsa otra pata, o un agujero para doblar el cable.':
      'First end picked. Click another pin, or a hole to bend the wire.',
    'Primer extremo elegido. Pulsa otra pata; un agujero dobla el cable y un doble clic lo termina ahí.':
      'First end picked. Click another pin; a hole bends the wire, and a double click ends it there.',
    'Cable empalmado en un agujero libre: queda unido a su tira.':
      'Wire spliced into a free hole: it joins that hole\'s strip.',
    'Pliegue {n} puesto. Sigue cableando o cierra en una pata.':
      'Bend {n} placed. Keep wiring, or close it on a pin.',
    'Cable cancelado.': 'Wire cancelled.',
    'Ese cable ya existe.': 'That wire already exists.',
    '{name} añadido.': '{name} added.',
    'Simulando. Pulsa otra vez para parar.': 'Running. Click again to stop.',
    'El montaje vuelve a ser la traducción del circuito.': 'The assembly is the circuit translation again.',
    'Montado a mano: la tabla ya no lo reconstruye.': 'Built by hand: the table no longer rebuilds it.',
    'Volver a la traducción': 'Back to the translation',
    '{n} integrados · {p} piezas · {c} cables': '{n} chips · {p} parts · {c} wires',
    'Repartido en {n} matrices: la placa crece hacia abajo.': 'Split over {n} matrices: the board grows downwards.',
    'El montaje ocupa {n} matrices; con tantos integrados cuesta leerlo. Conviene simplificar la función.': 'The assembly takes {n} matrices; with that many chips it is hard to read. Try simplifying the function.',
    'El montaje hace lo que dice la tabla, fila por fila.': 'The assembly does what the table says, row by row.',
    '1 fila no coincide con el montaje.': '1 row does not match the assembly.',
    '{n} filas no coinciden con el montaje.': '{n} rows do not match the assembly.',
    'Dos salidas están cableadas al mismo punto.': 'Two outputs are wired to the same point.',
    'El circuito oscila: no se puede resolver.': 'The circuit oscillates: it cannot be solved.',
    'El montaje tiene {n} avisos': 'The assembly has {n} warnings',
    'col.': 'col.',
    'variables': 'variables',
    'entrada': 'input',
    'entradas': 'inputs',
    'salidas': 'outputs',
    'filas': 'rows',
    'Salida de la fila {n}': 'Output of row {n}',
    'Ecuación de {name}': 'Equation for {name}',
    'Entradas de la compuerta': 'Gate inputs',
    'El circuito coincide con la tabla': 'The circuit matches the table',
    '{n} filas no coinciden': '{n} rows do not match',
    'La tabla y el circuito coinciden fila por fila.': 'The table and the circuit match row by row.',
    'Todavía hay filas distintas.': 'Some rows still differ.',
    'Haz clic en una pieza y luego en el lienzo. Arrastra desde un pin para cablear.':
      'Click a part, then click the canvas. Drag from a pin to wire it up.',
    'Arrastra un integrado para moverlo. Pulsa un interruptor para cambiar la entrada.':
      'Drag a chip to move it. Click a switch to change the input.',
    'No se pueden unir dos pines del mismo tipo.': 'Two pins of the same kind cannot be joined.',
    'No se pudo leer la ecuación: {msg}': 'The equation could not be read: {msg}',
    'No se pudo cargar la vista 3D: {msg}': 'The 3D view could not be loaded: {msg}',
    'Primer extremo elegido. Pulsa otro agujero.': 'First end picked. Click another hole.',
    'Pulsa dos agujeros para tender un cable.': 'Click two holes to run a wire.',
    'Cable desactivado.': 'Wire mode off.',
    'Integrado {name} añadido en la columna {col}.': 'Chip {name} added at column {col}.',
    'Interruptor {name} añadido.': 'Switch {name} added.',
    'LED {name} añadido.': 'LED {name} added.',
    'Integrados repartidos en la placa.': 'Chips spread across the board.',
    'Quitar lo añadido a mano': 'Remove what was added by hand',
    'Seleccionado. Pulsa Supr para quitarlo.': 'Selected. Press Del to remove it.',
    '{n} integrados añadidos · {j} cables a mano': '{n} chips added · {j} hand-run wires',
    'Añadido a mano: {n} integrados · {j} cables': 'Added by hand: {n} chips · {j} wires',
    /* diagnósticos del circuito (js/digital/circuit.js) */
    'Dos salidas están unidas en la misma red.': 'Two outputs are joined on the same net.',
    'El circuito no tiene ninguna salida.': 'The circuit has no output.',
    'Una entrada de la compuerta no está conectada.': 'A gate input is not connected.',
    'La salida {name} no está conectada.': 'Output {name} is not connected.',
    'Pasos': 'Steps',
    'Idioma': 'Language',
    'Elegir el idioma de la interfaz': 'Choose the interface language',
    'breadwire · Paso 1: dibujar el esquema': 'breadwire · Step 1: draw the schematic',
    'breadwire · Paso 2: protoboard': 'breadwire · Step 2: breadboard',
    'breadwire · Paso 3: protoboard 3D': 'breadwire · Step 3: breadboard 3D',

    /* --- barra del esquema --- */
    'Deshacer': 'Undo',
    'Rehacer': 'Redo',
    'Seleccionar': 'Select',
    'Cable': 'Wire',
    'Rotar': 'Rotate',
    'Borrar': 'Delete',
    'Supr': 'Del',
    'Fijar': 'Lock',
    'Fijado': 'Locked',
    'Archivo': 'File',
    'ejemplos y archivo': 'examples and file',
    'Circuito básico con LED': 'Basic LED circuit',
    'Medidor de desfase': 'Phase meter',
    'Divisor de tensión': 'Voltage divider',
    'Exportar esquema': 'Export schematic',
    'Importar esquema': 'Import schematic',
    /* --- exportación del proyecto (JSON + PDF) --- */
    'Esquema + montaje en protoboard': 'Schematic + breadboard assembly',
    'Esquema del circuito': 'Circuit schematic',
    'Esquema institucional (blanco y negro)': 'Institutional schematic (black and white)',
    'Dibujo normalizado del circuito, sin colores.': 'Standard circuit drawing, without colours.',
    'Esquema tal como se dibujó en el editor.': 'Schematic as drawn in the editor.',
    'Montaje en protoboard (vista 2D)': 'Breadboard assembly (2D view)',
    'Traducción automática del esquema a la protoboard.':
      'Automatic translation of the schematic to the breadboard.',
    'Colocación de los componentes y puentes generados automáticamente.':
      'Component placement and jumpers generated automatically.',
    'No se pudo generar la vista 2D; se muestra el esquema.':
      'The 2D view could not be generated; the schematic is shown instead.',
    'Lista de componentes': 'Component list',
    'Lista de componentes (continúa)': 'Component list (continued)',
    'Referencia': 'Reference',
    'Referencias': 'References',
    'Componente': 'Component',
    'Detalle': 'Detail',
    'Cant.': 'Qty',
    '{n} componentes en total': '{n} components in total',
    '{n} componentes · {k} tipos': '{n} components · {k} types',
    '{comps} componentes · {wires} cables · {nets} redes · {date}':
      '{comps} components · {wires} wires · {nets} nets · {date}',
    '¿Qué quieres exportar?': 'What do you want to export?',
    'Se genera primero y después eliges la carpeta.':
      'It is generated first, then you choose the folder.',
    'Descargar': 'Download',
    'Van a la carpeta de descargas del navegador.': 'They go to the browser downloads folder.',
    'Descargar los archivos': 'Download the files',
    'Descargar los dos': 'Download both',
    'Se guardan tal cual, sin abrir más ventanas.': 'Saved as is, without opening more windows.',
    'Listo. Elige dónde guardar.': 'Ready. Choose where to save.',
    'Proyecto (.json)': 'Project (.json)',
    'Esquema + protoboard, para volver a abrirlo aquí.':
      'Schematic + breadboard, to open it here again.',
    'PDF (.pdf)': 'PDF (.pdf)',
    'Esquema en blanco y negro, montaje y lista de componentes.':
      'Black-and-white schematic, assembly and component list.',
    'Los dos': 'Both',
    'El proyecto y el PDF, en la misma carpeta.': 'The project and the PDF, in the same folder.',
    /* exportar a Wokwi (plan 06 · N-18) */
    'Wokwi (diagram.json)': 'Wokwi (diagram.json)',
    'Para abrirlo en wokwi.com y seguir simulando allí.': 'To open it on wokwi.com and keep simulating there.',
    '{n} piezas no existen en Wokwi y se han dejado fuera del archivo.':
      '{n} parts do not exist in Wokwi and were left out of the file.',
    'Cancelar': 'Cancel',
    'Preparando el esquema…': 'Preparing the schematic…',
    'Dibujando el esquema institucional…': 'Drawing the institutional schematic…',
    'Dibujando el esquema…': 'Drawing the schematic…',
    'Montando la protoboard…': 'Assembling the breadboard…',
    'Componiendo la lista de componentes…': 'Composing the component list…',
    'Componiendo el PDF…': 'Composing the PDF…',
    'Guardando…': 'Saving…',
    'No hay nada que exportar: el esquema está vacío.':
      'Nothing to export: the schematic is empty.',
    'Generando el proyecto y el PDF…': 'Building the project and the PDF…',
    'No se pudo generar la exportación.': 'The export could not be generated.',
    'Guardados {a} y {b}': 'Saved {a} and {b}',
    'Guardado {a}': 'Saved {a}',
    'Descargados {a} y {b}': 'Downloaded {a} and {b}',
    'Descargado {a}': 'Downloaded {a}',
    'No se pudieron guardar los archivos.': 'The files could not be saved.',
    'Limpiar todo': 'Clear all',
    '¿Seguro? Clic otra vez': 'Sure? Click again',
    'Deshacer el último cambio (Ctrl+Z)': 'Undo the last change (Ctrl+Z)',
    'Rehacer el cambio deshecho (Ctrl+Y)': 'Redo the undone change (Ctrl+Y)',
    'Fijar el circuito: bloquea el esquema y el montaje 2D y 3D hasta volver a pulsarlo':
      'Lock the circuit: freezes the schematic and the 2D and 3D assembly until you press it again',
    'Circuito fijado: pulsa para poder editarlo otra vez': 'Circuit locked: press to edit it again',
    'Archivo: cargar un ejemplo, exportar o importar el esquema': 'File: load an example, export or import the schematic',

    /* --- ayudas de la barra de estado (esquema) --- */
    'Arrastra componentes o cables. Un cable con sus dos extremos sobre pines se estira; sin anclas se mueve entero. Arrastra en vacío para seleccionar en bloque (los cables también) y Supr para borrar.':
      'Drag components or wires. A wire whose two ends sit on pins stretches; with no anchors it moves as a whole. Drag on empty space to box-select (wires included) and press Del to delete.',
    'Haz clic en un pin (o en cualquier punto) para empezar un cable.':
      'Click a pin (or any point) to start a wire.',
    'Clic para fijar una esquina. Clic en un pin o en el mismo punto para terminar. Espacio cambia la esquina, Retroceso deshace, Esc cancela.':
      'Click to set a corner. Click a pin or the same point to finish. Space flips the corner, Backspace undoes, Esc cancels.',
    'Clic para colocar. Sigue haciendo clic para colocar más. R rota. Esc termina.':
      'Click to place. Keep clicking to place more. R rotates. Esc finishes.',
    'Ninguna herramienta activa: el lienzo no responde a los clics. Pulsa V (o el botón Seleccionar) para volver a mover y seleccionar.':
      'No active tool: the canvas ignores clicks. Press V (or the Select button) to move and select again.',

    /* --- paneles del esquema --- */
    'Transistor configurable': 'Configurable transistor',
    'Tipo': 'Type',
    'Encapsulado': 'Package',
    'Pinout': 'Pinout',
    'Resistencia': 'Resistor',
    'Valor': 'Value',
    'Valor de la resistencia': 'Resistor value',
    'p. ej. 220, 4k7, 14k, 1M': 'e.g. 220, 4k7, 14k, 1M',
    'Banda 1': 'Band 1',
    'Banda 2': 'Band 2',
    'Multiplicador': 'Multiplier',
    'Tolerancia': 'Tolerance',
    'Color': 'Color',
    'Nuevo transistor — configuración': 'New transistor — settings',
    'Nueva resistencia': 'New resistor',
    'Nuevo LED': 'New LED',
    'Configurar {ref}': 'Edit {ref}',
    'Modificando {ref}': 'Editing {ref}',

    /* --- inspector --- */
    'Lo que hay detrás del dibujo': 'What is behind the drawing',
    'Cada cambio en el esquema se traduce a estos datos. Es lo único que el traductor a protoboard va a leer.':
      'Every change in the schematic is translated into this data. It is the only thing the breadboard translator reads.',
    'Redes': 'Nets',
    'Componentes': 'Components',
    'Buscar componente…': 'Search component…',
    'Buscar componente': 'Search component',
    'Borrar la búsqueda': 'Clear the search',
    'Ningún componente coincide con la búsqueda.': 'No component matches the search.',
    'Despliega una categoría y haz clic en un componente para colocarlo en la cuadrícula.':
      'Open a category and click a component to place it on the grid.',
    'Mostrar el panel de detalles (redes, componentes y datos que lee el traductor)':
      'Show the details panel (nets, components and the data the translator reads)',
    'Ocultar el panel de detalles': 'Hide the details panel',
    'Panel de detalles': 'Details panel',
    'Paleta de componentes': 'Component palette',
    'Copiar netlist': 'Copy netlist',
    'Copiado': 'Copied',
    'No se pudo copiar': 'Could not copy',

    /* --- contenido del inspector --- */
    'Alimentación +': 'Power +',
    'Masa −': 'Ground −',
    'Señal': 'Signal',
    'Una <b>red</b> es el conjunto de puntos unidos por cable. La protoboard solo necesita saber esto: qué patas comparten red.':
      'A <b>net</b> is the set of points joined by wire. The breadboard only needs to know this: which pins share a net.',
    'Todavía no hay redes. Une al menos dos pines con un cable.':
      'There are no nets yet. Join at least two pins with a wire.',
    '{n} patas · {w} cable': '{n} pins · {w} wire',
    '{n} patas · {w} cables': '{n} pins · {w} wires',
    'En la protoboard: estas {n} patas deben quedar en huecos unidos entre sí (una misma tira, o con un jumper).':
      'On the breadboard: these {n} pins must sit in holes joined to each other (the same strip, or with a jumper).',
    'Incompleta': 'Incomplete',
    'cable {ids}': 'wire {ids}',
    'Cada componente tiene una posición en el esquema y pines con nombre.':
      'Every component has a position in the schematic and named pins.',
    'No hay componentes todavía.': 'There are no components yet.',
    'sin conectar': 'not connected',
    'Estos dos bloques son el resultado completo.': 'These two blocks are the complete result.',
    '1. Netlist (conexiones)': '1. Netlist (connections)',
    '2. Dibujo (geometría)': '2. Drawing (geometry)',

    /* --- notas del inspector (con marcado interno) --- */
    'Lienzo vacío. Elige <b>Batería</b> o <b>LED</b> arriba y colócalos en la cuadrícula.':
      'Empty canvas. Pick <b>Battery</b> or <b>LED</b> above and place them on the grid.',
    'Un cable sale de <b>{ref}</b> pero no llega a otro pin.':
      'A wire leaves <b>{ref}</b> but does not reach another pin.',
    '<b>{ref}</b> está sin conectar.': '<b>{ref}</b> is not connected.',
    'El cable <b>{ids}</b> no toca ningún pin.': 'Wire <b>{ids}</b> touches no pin.',
    'El cable <b>{id}</b> tiene un extremo suelto en ({x}, {y}).':
      'Wire <b>{id}</b> has a loose end at ({x}, {y}).',
    '<b>{ref}</b>: el + y el − están en la misma red. Eso es un cortocircuito.':
      '<b>{ref}</b>: + and − are on the same net. That is a short circuit.',
    '<b>{ref}</b>: sus dos patas están en la misma red, así que no hace nada (está en corto).':
      '<b>{ref}</b>: its two pins are on the same net, so it does nothing (it is shorted).',
    '<b>{ref}</b>: colector y emisor en la misma red. El transistor queda puenteado.':
      '<b>{ref}</b>: collector and emitter on the same net. The transistor is bypassed.',
    '<b>{ref}</b>: base y colector en la misma red.': '<b>{ref}</b>: base and collector on the same net.',
    '<b>{ref}</b>: base y emisor en la misma red.': '<b>{ref}</b>: base and emitter on the same net.',
    '<b>{ref}</b>: ánodo y cátodo en la misma red. El LED está en corto y no enciende.':
      '<b>{ref}</b>: anode and cathode on the same net. The LED is shorted and will not light.',
    '<b>{ref}</b> está en directa: {from} → {to}': '<b>{ref}</b> is forward-biased: {from} → {to}',
    '<b>{ref}</b> está en directa y hay una resistencia limitando la corriente. Circuito cerrado.':
      '<b>{ref}</b> is forward-biased and a resistor limits the current. Circuit closed.',
    '<b>{ref}</b> está en inversa (ánodo hacia el −): no encenderá.':
      '<b>{ref}</b> is reverse-biased (anode towards −): it will not light.',

    /* --- zoom --- */
    'Zoom': 'Zoom',
    'Acercar (rueda del ratón arriba)': 'Zoom in (mouse wheel up)',
    'Alejar (rueda del ratón abajo)': 'Zoom out (mouse wheel down)',
    'Acercar': 'Zoom in',
    'Alejar': 'Zoom out',
    'Ajustar y centrar el circuito (Ctrl+0)': 'Fit and centre the circuit (Ctrl+0)',
    'Ajustar y centrar el circuito': 'Fit and centre the circuit',
    'Ajustar la protoboard a la ventana (Ctrl+0)': 'Fit the breadboard to the window (Ctrl+0)',
    'Ajustar la protoboard a la ventana': 'Fit the breadboard to the window',
    'Ajustar y centrar la vista': 'Fit and centre the view',
    'Zoom a una zona: pulsa y arrastra un recuadro sobre el esquema': 'Zoom to an area: press and drag a box over the schematic',
    'Zoom a una zona: pulsa y arrastra un recuadro sobre la protoboard': 'Zoom to an area: press and drag a box over the breadboard',
    'Zoom a una zona': 'Zoom to an area',
    'Editor de esquema': 'Schematic editor',
    'Herramientas': 'Tools',
    'Lienzo del esquema': 'Schematic canvas',
    'Protoboard vista desde arriba': 'Breadboard seen from above',

    /* --- barra de la protoboard --- */
    'Tamaño': 'Size',
    'Estándar': 'Standard',
    'Mini': 'Mini',
    'Mediana': 'Medium',
    'Grande': 'Large',
    'Personalizada': 'Custom',
    'Proyectos micro y chips aislados': 'Micro projects and single chips',
    '30 filas (1–30) y letras a–j': '30 rows (1–30) and letters a–j',
    'La placa de siempre, 63 columnas': 'The usual board, 63 columns',
    'Dos placas de 830 unidas': 'Two 830-point boards joined',
    'Abre el submenú para escribir las columnas': 'Open the submenu to type the columns',
    '{cols} col.': '{cols} col.',
    '{cols} columnas · entre {min} y {max}': '{cols} columns · between {min} and {max}',
    'Escribe un número entre {min} y {max}': 'Type a number between {min} and {max}',
    'Elegir el tamaño de la protoboard (puntos disponibles). «Personalizada» te deja escribir las columnas a mano.':
      'Choose the breadboard size (available points). “Custom” lets you type the columns yourself.',
    'Tamaño de la protoboard': 'Breadboard size',
    'Una columna menos': 'One column fewer',
    'Una columna más': 'One column more',
    'Columnas de la protoboard personalizada': 'Columns of the custom breadboard',
    'Módulos': 'Boards',
    'protoboards': 'breadboards',
    '{size} protoboards': '{size} breadboards',
    'Elegir cuántas protoboards hay (filas × columnas, máx. 3 × 3). El origen es la casilla inferior izquierda.':
      'Choose how many breadboards there are (rows × columns, max. 3 × 3). The origin is the bottom-left cell.',
    'Tamaño de la matriz de protoboards': 'Breadboard matrix size',
    'Rieles': 'Rails',
    'Cables': 'Cables',
    'Densidad': 'Density',
    'Guía de montaje': 'Assembly guide',
    'Guía activa': 'Guide active',
    /* --- guía de montaje del entorno digital (24 oct) ---
       Las etiquetas de paso se componen con `{...}`: los huecos tienen
       que llamarse igual en las tres lenguas. */
    'Guía': 'Guide',
    'Cerrar la guía': 'Close the guide',
    'pata {n}': 'pin {n}',
    'pata {n} ({name})': 'pin {n} ({name})',
    'Interruptor {name}': 'Switch {name}',
    'Pulsador {name}': 'Button {name}',
    'LED {name}': 'LED {name}',
    'Coloca {name} en la columna {col} (ocupa {n} columnas)': 'Place {name} at column {col} (it takes {n} columns)',
    'Coloca el visualizador {n} en la placa': 'Place display {n} on the board',
    'Pon {name} en la tira de la izquierda': 'Put {name} on the left strip',
    'Cablea {a} ({ca}) con {b} ({cb})': 'Wire {a} ({ca}) to {b} ({cb})',
    'Cablea {a} ({ca}) con {b} ({cb}) y une {n} patas más a esa red': 'Wire {a} ({ca}) to {b} ({cb}) and join {n} more pins to that net',
    'Montaje terminado. Comprueba que las entradas hacen lo que dice la tabla.': 'Assembly complete. Check that the inputs do what the table says.',
    'Montaje terminado. El aviso de la barra de estado dice si el montaje hace lo que dice la tabla.': 'Assembly complete. The status bar says whether the assembly matches the table.',
    'Paso {i} de {n}': 'Step {i} of {n}',
    'No hay nada que montar todavía.': 'There is nothing to assemble yet.',
    'Guía cerrada.': 'Guide closed.',
    'La placa está vacía: no hay nada que guiar.': 'The board is empty: there is nothing to guide.',
    'Ver el montaje paso a paso': 'See the assembly step by step',
    'Reset fuentes': 'Reset sources',
    'Volver a la posición automática de las fuentes': 'Back to the automatic source positions',
    'Cerrar aviso': 'Close notice',
    'Ocultar esta barra de información': 'Hide this information bar',
    'Ocultar esta ayuda': 'Hide this help',
    'La protoboard está vacía': 'The breadboard is empty',
    'La protoboard 3D está vacía': 'The 3D breadboard is empty',
    'Dibuja algo en el <b>Esquema</b> para ver la traducción':
      'Draw something in the <b>Schematic</b> to see the translation',
    'Dibuja algo en el <b>Esquema</b> para ver la traducción en 3D':
      'Draw something in the <b>Schematic</b> to see the 3D translation',

    'Ver por dónde va la corriente: los puntos corren con la corriente de cada cable (C)':
      'See where the current goes: the dots run with each wire’s current (C)',
    'Abre la guía paso a paso para guardarla en PDF.': 'Open the step-by-step guide to save it as a PDF.',
    'Guía guardada en PDF: {n} páginas.': 'Guide saved as PDF: {n} pages.',
    'Guardar la guía en PDF, una página por paso': 'Save the guide as a PDF, one page per step',
    'Capturar imagen': 'Capture image',
    'Guardar una imagen del montaje en 3D, sin fondo ni barras': 'Save a picture of the 3D build, no background or bars',
    'Este navegador no sabe guardar la imagen.': 'This browser cannot save the image.',
    'No se pudo guardar la imagen.': 'The image could not be saved.',
    'Imagen guardada: montaje-3d.png': 'Image saved: montaje-3d.png',
    /* --- primeros pasos del esquema (plan 09 · IF-03) --- */
    'Primeros pasos': 'First steps',
    'Coloca una pila (tecla B)': 'Place a battery (key B)',
    'Coloca un LED (tecla L)': 'Place an LED (key L)',
    'Únelos con un cable (tecla W)': 'Join them with a wire (key W)',
    'Ver el montaje en 2D': 'See the build in 2D',
    /* --- «Placa»: el panel que agrupa tamaño, nº de placas y rieles
       (plan 09 · IF-04) --- */
    'Editar': 'Edit',
    'Nº de placas': 'Boards',
    'Rieles de alimentación': 'Power rails',
    'Número de protoboards (filas × columnas)': 'Number of breadboards (rows × columns)',
    'Mostrar las dos regletas de alimentación (＋ y −) arriba y abajo de cada placa':
      'Show the two power rails (＋ and −) above and below each board',
    'Recolocar las fuentes y fijar el circuito': 'Move the sources back and lock the circuit',
    /* --- barra de estado de la protoboard: frase corta y detalle al title
       (plan 09 · IF-05). Antes era una parrafada de cuatro instrucciones. --- */
    'Clic aísla · H mueve · Rueda acerca': 'Click isolates · H pans · Wheel zooms',
    'Clic en un cable, una fuente o un componente para aislarlo · H, botón central o doble clic en el fondo para mover la vista · Rueda para zoom · Arrastra las fuentes (sin límite)':
      'Click a wire, a source or a component to isolate it · H, middle button or double-click the background to pan · Wheel to zoom · Drag the sources (no limit)',
    '<b>Cable aislado</b> · clic fuera para volver': '<b>Wire isolated</b> · click outside to go back',
    '<b>Arduino aislado {ref}</b> · clic fuera para volver': '<b>Arduino {ref} isolated</b> · click outside to go back',
    '<b>Fuente aislada {ref}</b> · clic fuera para volver': '<b>Source {ref} isolated</b> · click outside to go back',
    '<b>Componente aislado {ref}</b> · clic fuera para volver': '<b>Component {ref} isolated</b> · click outside to go back',
    /* --- atajos de la barra (plan 09 · IF-05): la tecla va en el tooltip --- */
    'Ver el montaje paso a paso (G)': 'See the step-by-step assembly (G)',
    'Ocultar la placa y ver cada red como una línea de un color con sus patas (C)':
      'Hide the board and show each net as one coloured line with its pins (C)',
    'Volver a la posición automática de las fuentes (F)': 'Back to the automatic position of the sources (F)',
    'Circuito fijado: pulsa para poder cambiar el montaje otra vez (L)':
      'Circuit locked: press to change the assembly again (L)',
    'Fijar el circuito: bloquea el esquema y el montaje hasta volver a pulsarlo (L)':
      'Lock the circuit: freezes the schematic and the assembly until pressed again (L)',
    /* --- barra de estado de la protoboard --- */
    'Clic en un <b>cable</b>, una <b>fuente</b> o un <b>componente</b> para aislarlo · <b>H</b>, botón central o doble clic en el fondo para mover la vista · <b>Rueda</b> para zoom · <b>Arrastra las fuentes</b> (sin límite)':
      'Click a <b>wire</b>, a <b>source</b> or a <b>component</b> to isolate it · <b>H</b>, middle button or double-click the background to pan · <b>Wheel</b> to zoom · <b>Drag the sources</b> (no limit)',
    '<b>Cable aislado</b> · se ilumina la <b>red completa</b>: tiras (rectángulos de color), componentes y todos los jumpers de esa red. Clic afuera para volver.':
      '<b>Wire isolated</b> · the <b>whole net</b> lights up: strips (coloured rectangles), components and every jumper of that net. Click outside to go back.',
    '<b>Arduino aislado {ref}</b> · se iluminan las redes de todas sus patas: tiras, componentes y jumpers. Clic afuera para volver.':
      '<b>Arduino {ref} isolated</b> · the nets of all its pins light up: strips, components and jumpers. Click outside to go back.',
    '<b>Fuente aislada {ref}</b> · se iluminan las redes de sus terminales <b>+</b> y <b>−</b>: tiras, componentes y jumpers. Otras fuentes que comparten riel quedan ocultas. Clic afuera para volver.':
      '<b>Source {ref} isolated</b> · the nets of its <b>+</b> and <b>−</b> terminals light up: strips, components and jumpers. Other sources sharing a rail stay hidden. Click outside to go back.',
    '<b>Componente aislado {ref}</b> · se iluminan las <b>redes completas</b> de sus patas: tiras (rectángulos de color), componentes y jumpers. Clic afuera para volver.':
      '<b>Component {ref} isolated</b> · the <b>whole nets</b> of its pins light up: strips (coloured rectangles), components and jumpers. Click outside to go back.',

    /* --- resumen del tablero --- */
    '<b>{cols}</b> columnas': '<b>{cols}</b> columns',
    '<b>{n}</b> módulos': '<b>{n}</b> boards',
    '<b>{n}</b> componentes': '<b>{n}</b> components',
    '<b>{n}</b> jumpers': '<b>{n}</b> jumpers',
    'tablero vacío.': 'empty board.',
    'Longitud total: {n}.': 'Total length: {n}.',
    'Densidad {a}% → {b}% en {n} pasada(s).': 'Density {a}% → {b}% in {n} pass(es).',
    '{n} movidos verticalmente.': '{n} moved vertically.',
    'Avisos: ': 'Warnings: ',
    '{n} sin sitio · {placed}/{total} colocados': '{n} with no room · {placed}/{total} placed',
    '{n} problema(s)': '{n} problem(s)',
    'Montaje correcto · {comp} comp · {cables} cables': 'Assembly OK · {comp} comp · {cables} cables',
    'El montaje no está completo.': 'The assembly is not complete.',
    'No se pudo cargar translator.js': 'translator.js could not be loaded',
    '⚠ El circuito no cabe ni al tamaño máximo. Añade más protoboards desde «Módulos».':
      '⚠ The circuit does not fit even at the maximum size. Add more breadboards from “Boards”.',

    /* --- guía de montaje --- */
    'Guía de montaje paso a paso': 'Step-by-step assembly guide',
    'Primer paso': 'First step',
    'Paso anterior': 'Previous step',
    'Paso siguiente': 'Next step',
    'Último paso': 'Last step',
    'Salir de la guía': 'Leave the guide',
    'Paso {n} de {total}': 'Step {n} of {total}',
    /* --- tarjeta flotante de la guía --- */
    'Fuente': 'Source',
    'Placa': 'Board',
    'Pata': 'Pin',
    'Sus patas van a: {where}': 'Its pins go to: {where}',
    'Se coloca sobre la protoboard.': 'It sits on the breadboard.',
    'Lleva {pin} a {where}.': 'Take {pin} to {where}.',
    'Cable {n} de {total} · red {net}': 'Wire {n} of {total} · net {net}',
    'Une {from} con {to}.': 'Links {from} to {to}.',
    'Coloca {ref} · {name}': 'Place {ref} · {name}',
    'Conecta {ref}.{pin} ({n} de {total})': 'Connect {ref}.{pin} ({n} of {total})',
    'Conecta cable {n} de {total} · red {net} · {from} → {to}':
      'Connect wire {n} of {total} · net {net} · {from} → {to}',
    'columna {col} ({half}), fila {row}': 'column {col} ({half}), row {row}',
    'columna {col}, fila {row}': 'column {col}, row {row}',
    'columna {x}, fila {y}': 'column {x}, row {y}',
    'riel superior +': 'top rail +',
    'riel superior −': 'top rail −',
    'riel inferior +': 'bottom rail +',
    'riel inferior −': 'bottom rail −',
    'Guía cerrada: montaje completo visible': 'Guide closed: the whole assembly is visible',
    'No hay componentes para guiar: dibuja el esquema primero':
      'There is nothing to guide: draw the schematic first',
    'No hay pasos que mostrar': 'There are no steps to show',

    /* --- avisos y estados --- */
    'Circuito fijado: el esquema y el montaje están bloqueados. Pulsa «Fijado» en la barra para poder editarlo otra vez.':
      'Circuit locked: the schematic and the assembly are frozen. Press “Locked” in the bar to edit them again.',
    'Circuito fijado: el esquema y el montaje quedan bloqueados': 'Circuit locked: the schematic and the assembly are now frozen',
    'Circuito desfijado: puedes volver a editar': 'Circuit unlocked: you can edit again',
    'El circuito está fijado. Pulsa «Fijado» para desbloquearlo.': 'The circuit is locked. Press “Locked” to unlock it.',
    'El circuito está fijado. Pulsa «Fijar» para poder editarlo.': 'The circuit is locked. Press “Lock” to edit it.',
    'Circuito fijado: se puede simular, pero no editar.': 'Circuit locked: you can simulate it, but not edit it.',
    'Circuito desbloqueado.': 'Circuit unlocked.',
    'Esquemático lógico': 'Logic schematic',
    'Montaje en protoboard': 'Breadboard assembly',
    'suma de productos': 'sum of products',
    'producto de sumas': 'product of sums',
    'dos entradas': 'two inputs',
    'sólo NAND': 'NAND only',
    '{n} variables · {m} salidas · {impl}': '{n} variables · {m} outputs · {impl}',
    '{name}.pdf descargado.': '{name}.pdf downloaded.',
    'No se pudo crear el PDF: {msg}': 'Could not build the PDF: {msg}',
    'Circuito fijado: pulsa para poder cambiar el montaje otra vez': 'Circuit locked: press to change the assembly again',
    'Fijar el circuito: bloquea el esquema y el montaje hasta volver a pulsarlo':
      'Lock the circuit: freezes the schematic and the assembly until you press it again',
    'Circuito fijado: el montaje queda bloqueado': 'Circuit locked: the assembly is now frozen',
    'Circuito desfijado: puedes volver a cambiar el tablero': 'Circuit unlocked: you can change the board again',
    'No hay nada que deshacer.': 'There is nothing to undo.',
    'No hay nada que rehacer.': 'There is nothing to redo.',
    'Tablero ampliado a {cols} columnas para que quepa todo el circuito':
      'Board widened to {cols} columns so the whole circuit fits',
    'No hay posiciones manuales que resetear': 'There are no manual positions to reset',
    '{n} fuente volvió al auto-place': '{n} source went back to auto-place',
    '{n} fuentes volvieron al auto-place': '{n} sources went back to auto-place',
    '{n} con posición manual · Pulsa "Reset fuentes" para volver al auto': '{n} with a manual position · Press "Reset sources" to go back to auto',
    'Arrástralas para reubicarlas': 'Drag them to move them',
    '⚠ <b>{n} fuentes</b> · Desmarca <b>Rieles</b> para un montaje más limpio':
      '⚠ <b>{n} sources</b> · Uncheck <b>Rails</b> for a cleaner assembly',
    '⚠ <b>{n} fuentes</b> · Se apilan alrededor del tablero':
      '⚠ <b>{n} sources</b> · They stack around the board',
    '{n} módulos': '{n} boards',
    '{cols} columnas': '{cols} columns',
    'El archivo no es JSON válido.': 'The file is not valid JSON.',
    'El archivo no parece un esquema de breadwire.': 'The file does not look like a breadwire schematic.',
    'El archivo no contiene componentes válidos.': 'The file has no valid components.',
    'Se reemplazará el esquema actual ({comp} componentes, {cables} cables) por el importado ({ncomp} componentes, {ncables} cables). ¿Continuar?':
      'The current schematic ({comp} components, {cables} wires) will be replaced by the imported one ({ncomp} components, {ncables} wires). Continue?',
    'Esquema exportado ({comp} comp · {cables} cables)': 'Schematic exported ({comp} comp · {cables} wires)',
    'Esquema importado ({comp} comp · {cables} cables)': 'Schematic imported ({comp} comp · {cables} wires)',
    'Divisor de tensión cargado · R1 = R2 = 10 kΩ → Vout = 4,5 V':
      'Voltage divider loaded · R1 = R2 = 10 kΩ → Vout = 4.5 V',
    'Medidor de desfase cargado (banco R–L serie + rama R–C, ganancia del canal de corriente)':
      'Phase meter loaded (series R–L bank + R–C branch, current-channel gain)',
    'Un pin solo no forma una red: hace falta conectarlo a otro.':
      'A single pin is not a net: it has to be connected to another one.',
    'Un cable que no toca ningún pin no aporta nada.': 'A wire that touches no pin adds nothing.',
    'Este LED está directo a la fuente: en la vida real se quema. Agrega una resistencia en serie.':
      'This LED is straight across the source: in real life it burns out. Add a series resistor.',

    /* --- avisos del traductor (problemas de colocación) --- */
    '{ref}: sin sitio libre.': '{ref}: no free spot.',
    'Sin huecos para el jumper de {net} entre {a} y {b}.':
      'No holes for the jumper of {net} between {a} and {b}.',
    'Sin huecos para el jumper de {net} al riel.': 'No holes for the jumper of {net} to the rail.',
    '{ref}: sin hueco para + ({net}).': '{ref}: no hole for + ({net}).',
    '{ref}: sin hueco para − ({net}).': '{ref}: no hole for − ({net}).',
    '{ref}: sin hueco para {pin} ({net}).': '{ref}: no hole for {pin} ({net}).',

    /* --- comprobación del montaje (verificación) --- */
    'Componente {ref} no se colocó en la protoboard.': 'Component {ref} was not placed on the breadboard.',
    'Red {net}: referencia de pata malformada "{pin}".': 'Net {net}: malformed pin reference "{pin}".',
    'Red {net}: el pin {pin} pertenece a {other} según el componente.':
      'Net {net}: pin {pin} belongs to {other} according to the component.',
    'Red {net}: la pata {pin} no está en ningún componente colocado.':
      'Net {net}: pin {pin} is not in any placed component.',
    'Red {net}: sus patas quedaron en {n} zonas separadas.': 'Net {net}: its pins ended up in {n} separate zones.',
    'Red {net}: sin conexión física.': 'Net {net}: no physical connection.',
    'Corto: la tira {strip} tiene patas de {refs}.': 'Short: strip {strip} has pins from {refs}.',
    'Pata flotante de {ref} comparte la tira {node} con otra pata.':
      'Floating pin of {ref} shares strip {node} with another pin.',
    '{ref}: sus 3 patas quedaron en {n} tira(s).': '{ref}: its 3 pins ended up on {n} strip(s).',
    '{ref}: sus {total} patas quedaron en {n} tira(s).': '{ref}: its {total} pins ended up on {n} strip(s).',
    'Jumper {i} de {net} es redundante ({a} ↔ {b}).': 'Jumper {i} of {net} is redundant ({a} ↔ {b}).',
    'Jumper {i} de {net} sale de una tira ajena a la red ({node}).':
      'Jumper {i} of {net} starts on a strip not belonging to the net ({node}).',
    'Jumper {i} de {net} llega a una tira ajena a la red ({node}).':
      'Jumper {i} of {net} reaches a strip not belonging to the net ({node}).',

    /* --- nombres de componente (esquema) --- */
    'Batería': 'Battery',
    'Tierra': 'Ground',
    'Fuente V': 'V source',
    'Fuente A': 'I source',
    'Fuente V senoidal': 'Sine V source',
    'Fuente A senoidal': 'Sine I source',
    'Diodo': 'Diode',
    'Cap. electrolítico': 'Electrolytic cap.',
    'Interruptor': 'Switch',
    'Servo': 'Servo',
    'Sonar': 'Sonar',
    'Distancia': 'Distance',
    'Sensor de ultrasonidos': 'Ultrasonic sensor',
    'Sensor a {n} cm. Mueve el deslizador para cambiar lo que mide.': 'Sensor at {n} cm. Move the slider to change what it measures.',
    'LDR': 'LDR',
    'Posición': 'Position',
    'Luz': 'Light',
    '{name} al {n} %. Mueve el deslizador para cambiar lo que entrega.': '{name} at {n} %. Move the slider to change what it gives.',
    'Valor que entrega el módulo analógico, en porcentaje': 'Value the analog module gives, as a percentage',
    'Sensor': 'Sensor',
    'Añadir al lado de la placa la pieza elegida': 'Add the selected part next to the board',
    'Pieza que se añade al lado de la placa': 'Part that is added next to the board',
    'Pieza que se añade al lado de la placa, en 3D': 'Part that is added next to the board, in 3D',
    'LCD 16×2': 'LCD 16×2',
    'DHT11': 'DHT11',
    'Temperatura': 'Temperature',
    'Humedad': 'Humidity',
    'Sensor de temperatura y humedad': 'Temperature and humidity sensor',
    '{name} a {t} °C y {h} %. Mueve los deslizadores para cambiar lo que mide.': '{name} at {t} °C and {h} %. Move the sliders to change what it measures.',
    'Temperatura que mide el sensor, en grados centígrados': 'Temperature the sensor measures, in degrees Celsius',
    'Humedad que mide el sensor, en porcentaje': 'Humidity the sensor measures, as a percentage',
    /* --- PLAN 1.2 · textos visibles que se quedaron sin clave:
       el `aria-label` del deslizador del HC-SR04 y los títulos de
       página que no estaban (el navegador traduce `document.title`). --- */
    'Distancia que mide el sensor, en centímetros': 'Distance the sensor measures, in centimetres',
    'breadwire · Condiciones': 'breadwire · Terms',
    'breadwire · Entorno de Electrónica digital (beta)': 'breadwire · Digital electronics environment (beta)',
    'breadwire · Privacidad': 'breadwire · Privacy',
    'breadwire · Mis proyectos': 'breadwire · My projects',
    'breadwire · Simulador de circuitos (beta)': 'breadwire · Circuit simulator (beta)',
    /* La insignia «beta» de las cinco páginas: en japonés es ベータ. */
    'beta': 'beta',
    /* --- PLAN 2.1 · la tira WS2812 --- */
    'Tira de LED': 'LED strip',
    'una tira de LED no puede ser un array': 'an LED strip cannot be an array',
    'una tira se declara con sus píxeles y su pata: Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)': 'a strip is declared with its pixels and its pin: Adafruit_NeoPixel strip(8, 6, NEO_GRB + NEO_KHZ800)',
    'Adafruit_NeoPixel no tiene «{a}»': 'Adafruit_NeoPixel has no «{a}»',
    '«{a}» espera 2 o 4 argumentos y recibe {b}': '«{a}» expects 2 or 4 arguments and gets {b}',
    '«{a}» espera de 1 a 3 argumentos y recibe {b}': '«{a}» expects 1 to 3 arguments and gets {b}',
    'setPixelColor({a}): esa tira sólo tiene {b} píxeles': 'setPixelColor({a}): that strip only has {b} pixels',
    '{a}(): no hay ninguna tira de LED en la pata {b}': '{a}(): no LED strip is wired to pin {b}',
    'Pulsador': 'Push button',
    'Potenciómetro': 'Potentiometer',
    'Transistor': 'Transistor',
    'Transistor NPN': 'NPN transistor',
    'Transistor PNP': 'PNP transistor',
    'Regulador 7805': '7805 regulator',
    'Comparador LM311': 'LM311 comparator',
    'Amplificador LM358': 'LM358 amplifier',
    'Op-amp doble LM358': 'LM358 dual op-amp',
    'Op-Amp': 'Op-amp',
    'Amplificador operacional': 'Operational amplifier',
    'Sensor ACS712': 'ACS712 sensor',
    'Sensor de corriente ACS712': 'ACS712 current sensor',
    'Transformador': 'Transformer',
    'Puente rectificador': 'Rectifier bridge',
    'Fotorresistencia (LDR)': 'LDR photoresistor',
    'Fotorresistencia LDR': 'LDR photoresistor',
    'Fotodiodo': 'Photodiode',
    'Fusible': 'Fuse',
    'Termistor': 'Thermistor',
    'Motor DC': 'DC motor',
    'Diodo zener': 'Zener diode',
    'Arduino': 'Arduino',
    'Arduino UNO': 'Arduino UNO',
    'Display LCD 16×2': 'LCD 16×2 display',

    /* --- grupos de la paleta --- */
    'Fuentes': 'Sources',
    'Básicos': 'Basics',
    'Semiconductores': 'Semiconductors',
    'Transistores': 'Transistors',
    'Integrados': 'Integrated circuits',
    'Actuadores': 'Actuators',

    /* --- colores de la resistencia y del LED --- */
    'Negro': 'Black',
    'Marrón': 'Brown',
    'Rojo': 'Red',
    'Naranja': 'Orange',
    'Amarillo': 'Yellow',
    'Verde': 'Green',
    'Azul': 'Blue',
    'Violeta': 'Violet',
    'Gris': 'Grey',
    'Blanco': 'White',
    'Dorado': 'Gold',
    'Plateado': 'Silver',
    'Dorado  ±5%': 'Gold  ±5%',
    'Dorado ±5%': 'Gold ±5%',
    'Plateado ±10%': 'Silver ±10%',
    'Sin banda ±20%': 'No band ±20%',

    /* --- apariencia --- */
    'Configuración': 'Settings',
    'Configuración de apariencia': 'Appearance settings',
    'Apariencia': 'Appearance',
    'Tema': 'Theme',
    'Tema base': 'Base theme',
    'Predeterminado': 'Default',
    'Claro': 'Light',
    'Oscuro': 'Dark',
    'Medianoche': 'Midnight',
    'Neón': 'Neon',
    'Sepia': 'Sepia',
    'El acento no se aplica a Arcilla, Marfil ni Tostado: llevan el suyo.': 'The accent does not apply to Clay, Ivory or Toasted: they bring their own.',
    'Color de acento': 'Accent colour',
    'El acento se aplica con los temas Claro u Oscuro.': 'The accent applies with the Light or Dark themes.',
    'Acento {hex}': 'Accent {hex}',
    'Cerrar': 'Close',

    /* --- cuenta (plan 01: login.html + js/auth/) ---
       La clave es la cadena española exacta. Los mensajes de
       `js/auth/session.js` (MSG) viajan como clave y la pantalla hace
       `t(...)`, así que también tienen que estar aquí. */
    /* «Cuenta» ya es la clave de «Count» en las piezas digitales (contador):
       el grupo del engranaje se llama «Tu cuenta» para no chocar. */
    'Tu cuenta': 'Account',
    'Iniciar sesión': 'Sign in',
    'Cerrar sesión': 'Sign out',
    'Mis proyectos': 'My projects',
    /* versiones del proyecto (plan 06 · N-11) */
    'Versiones': 'Versions',
    'Guardar versión': 'Save version',
    'Una foto del proyecto, en este navegador. No necesita cuenta.': 'A snapshot of the project, in this browser. No account needed.',
    'Todavía no hay ninguna versión guardada.': 'No saved versions yet.',
    'Borrar esta versión': 'Delete this version',
    'Versión guardada.': 'Version saved.',    'No hay nada que guardar todavía: monta algo primero.': 'Nothing to save yet: build something first.',
    'No se ha podido guardar (el navegador no deja guardar más).': 'Could not save (the browser will not store any more).',
    'Esa versión ya no está.': 'That version is gone.',
    /* lecciones guiadas (plan 06 · N-13) */
    'Lecciones guiadas': 'Guided lessons',
    'Un circuito, varios entornos y un paso a paso. Se guarda por dónde vas.':
      'One circuit, several environments and step by step. It remembers where you are.',
    '{n} pasos · {m} min': '{n} steps · {m} min',
    'Paso {n} de {m}': 'Step {n} of {m}',
    'Hecha': 'Done',
    'Sin empezar': 'Not started',
    'Repetir': 'Repeat',
    'Cerrar la lección': 'Close the lesson',
    /* ficha de la pieza y avisos contra la hoja de datos (plan 06 · N-08) */
    'máx {x} A': 'max {x} A',
    'absoluto {x} A': 'absolute {x} A',
    'máx {x} W': 'max {x} W',
    'hasta {x} V': 'up to {x} V',
    'inversa {x} V': 'reverse {x} V',
    'Ic máx {x} A': 'Ic max {x} A',
    '{name}: {i} supera el máximo absoluto de {max}': '{name}: {i} is past the absolute maximum of {max}',
    '{name}: {i} pasa de los {max} recomendados': '{name}: {i} is past the recommended {max}',
    '{name}: {i} supera la corriente de colector máxima ({max})': '{name}: {i} is past the maximum collector current ({max})',
    '{name}: disipa {p}, más que los {max} que aguanta': '{name}: dissipates {p}, more than the {max} it can take',
    '{name}: disipa {p}, más de la mitad de su potencia ({max}); se calentará':
      '{name}: dissipates {p}, over half its rating ({max}); it will get hot',
    '{name}: {v} supera la alimentación máxima ({max})': '{name}: {v} is past the maximum supply ({max})',
    '{name}: {v} en inversa supera los {max} que aguanta': '{name}: {v} in reverse is past the {max} it can take',
    /* El grupo «Proyecto» del engranaje: guardar el proyecto en un
       archivo y abrirlo en otro equipo. La clave es la cadena española
       exacta, como todas. */
    'Guardar en un archivo': 'Save to a file',
    'Abrir un archivo': 'Open a file',
    'Todo el proyecto en un solo archivo —esquema, montaje y protoboard—, para abrirlo en cualquier equipo.':
      'The whole project in one file — schematic, assembly and breadboard — to open it on any device.',
    'No hay nada que guardar todavía.': 'There is nothing to save yet.',
    'Guardado en {file}.': 'Saved to {file}.',
    'Abriendo el proyecto…': 'Opening the project…',
    'No se pudo abrir el proyecto.': 'The project could not be opened.',
    'No se pudo guardar el proyecto.': 'The project could not be saved.',
    'Se reemplazará el proyecto que tienes abierto. ¿Continuar?':
      'The project you have open will be replaced. Continue?',
    'Se reemplazará el sketch que tienes escrito. ¿Continuar?':
      'The sketch you have written will be replaced. Continue?',
    'Entra para guardar tus circuitos en tu cuenta y abrirlos en cualquier equipo.':
      'Sign in to keep your circuits in your account and open them on any device.',
    'Entrar en breadwire': 'Sign in to breadwire',
    'Guarda tus circuitos en tu cuenta y ábrelos en cualquier equipo.':
      'Keep your circuits in your account and open them on any device.',
    'Continuar con Google': 'Continue with Google',
    'o': 'or',
    'Seguir sin cuenta': 'Continue without an account',
    'Volver a breadwire': 'Back to breadwire',
    'Enviar enlace de acceso': 'Send a sign-in link',
    'Tu correo electrónico': 'Your email address',
    'Entrando…': 'Signing in…',
    'Al entrar aceptas que guardemos tu nombre, correo y foto solo para identificarte. Puedes borrar tu cuenta cuando quieras.':
      'By signing in you agree that we store your name, email and picture only to identify you. You can delete your account whenever you want.',
    'La cuenta no está disponible en este equipo.': 'Accounts are not available on this device.',
    'No se pudo iniciar sesión. Inténtalo de nuevo.': 'Could not sign in. Please try again.',
    'Has cancelado el inicio de sesión.': 'You cancelled the sign-in.',
    'Revisa tu correo: te enviamos un enlace para entrar.': 'Check your inbox: we sent you a sign-in link.',
    'Escribe un correo válido.': 'Type a valid email address.',
    'Se han pedido demasiados enlaces seguidos. Espera unos minutos o entra con Google.':
      'Too many links requested in a row. Wait a few minutes or continue with Google.',
    'El acceso con correo está desactivado. Entra con Google.': 'Email sign-in is turned off. Continue with Google.',
    'El enlace ha caducado. Pide otro.': 'That link has expired. Ask for a new one.',
    'No se pudo cerrar sesión.': 'Could not sign out.',

    /* --- ayuda «Cómo usar breadwire» (js/help.js) --- */
    'Cómo usar breadwire': 'How to use breadwire',
    'Abrir en ventana': 'Open in a window',
    'Ver el tutorial': 'Replay the tutorial',
    'Los pasos para sacarle partido a breadwire.': 'The steps to get the most out of breadwire.',
    'Pulsa Esc o el aspa para cerrar esta ayuda.': 'Press Esc or the close button to dismiss this help.',

    /* --- tutorial interactivo (primera visita al esquemático) --- */
    'Te damos la bienvenida a breadwire': 'Welcome to breadwire',
    'Un recorrido rápido por la interfaz. Puedes saltarlo cuando quieras.':
      'A quick tour of the interface. You can skip it whenever you like.',
    'Saltar tutorial': 'Skip tutorial',
    'Empezar': 'Start',

    /* --- retos con corrección (plan 06 · N-01) --- */
    'Retos': 'Challenges',
    'Comprobar': 'Check',
    'Pista': 'Hint',
    'Sin pistas.': 'No more hints.',
    '¡Correcto!': 'Correct!',
    'Casi: {pct}% de las salidas.': 'Almost: {pct}% of the outputs.',
    'Completado': 'Completed',
    'Un enunciado, una tabla que completar y corrección automática. Sin cuenta.':
      'A prompt, a truth table to fill in and automatic checking. No account needed.',
    'Fila {row}: esperaba {want} y hay {got}.': 'Row {row}: expected {want}, got {got}.',
    'La tabla no tiene el número de variables del reto ({want}).':
      'The table does not have the challenge variable count ({want}).',
    'La tabla no tiene el número de salidas del reto ({want}).':
      'The table does not have the challenge output count ({want}).',
    'Faltan filas en la tabla.': 'The table is missing rows.',
    'No hay tabla que corregir. Abre la pestaña Tabla.': 'There is no table to check. Open the Table tab.',
    'No hay circuito que corregir.': 'There is no circuit to check.',
    'Faltan piezas: {list}.': 'Missing parts: {list}.',
    'Sobran piezas: {list}.': 'Extra parts: {list}.',
    'Las conexiones no coinciden con la solución.': 'The connections do not match the solution.',
    'Pista {n} de {total}:': 'Hint {n} of {total}:',
    'El reto no es válido.': 'The challenge is not valid.',
    'No se pudo abrir el reto.': 'Could not open the challenge.',
    'No hay retos de este nivel.': 'There are no challenges at this level.',
    'No se pudo abrir el reto: {msg}': 'Could not open the challenge: {msg}',
    'Siguiente': 'Next',
    'Anterior': 'Back',
    'Terminar': 'Finish',
    'No volver a mostrar': 'Do not show again',
    'Este es el lienzo': 'This is the canvas',
    'Aquí dibujas el circuito: colocas los componentes, los unes con cables y ves si hay algún error de conexión mientras trabajas.':
      'Here you draw the circuit: you place the components, join them with wires and see any wiring problem while you work.',
    'La paleta de componentes': 'The component palette',
    'Toda la electrónica está aquí, por categorías. Escribe en el buscador y el componente que quieras aparece al instante.':
      'All the electronics is here, by category. Type in the search box and the component you want shows up instantly.',
    'Coloca y conecta': 'Place and connect',
    'Pulsa un componente y haz clic en el lienzo para ponerlo; con «Cable» (o W) unes un pin con otro. «Seleccionar» (V) mueve y selecciona.':
      'Click a component and click the canvas to place it; with «Wire» (or W) you join one pin to another. «Select» (V) moves and selects.',
    'Ejemplos listos para usar': 'Ready-made examples',
    'El menú Archivo trae ejemplos montados (LED, medidor de desfase, divisor): la forma más rápida de ver breadwire en acción.':
      'The File menu brings assembled examples (LED, phase meter, divider): the fastest way to see breadwire in action.',
    'El montaje, en 2D y 3D': 'The assembly, in 2D and 3D',
    'Los tres pasos —esquemático, protoboard 2D y 3D— están en esta caja. El traductor coloca y cablea solo lo que dibujaste.':
      'The three steps — schematic, 2D breadboard and 3D — live in this box. The translator places and wires what you drew on its own.',
    'Siempre a mano': 'Always at hand',
    'En la tuerca tienes el tema, el idioma y esta misma ayuda. ¡Ya puedes empezar a construir!':
      'In the gear you have the theme, the language and this same help. You can start building now!',
    'Abre un ejemplo o dibuja el tuyo': 'Open an example or draw your own',
    'En el esquema, usa el menú Archivo para cargar un ejemplo (LED, medidor de desfase, divisor) o coloca componentes desde la paleta de la derecha.':
      'In the schematic, use the File menu to load an example (LED, phase meter, divider) or place components from the palette on the right.',
    'Busca cualquier componente': 'Search for any component',
    'El buscador de la paleta filtra por nombre: escribe «led», «resistor» o «arduino» y aparece al instante, con su categoría abierta.':
      'The palette search filters by name: type “led”, “resistor” or “arduino” and it shows up instantly, with its category open.',
    'Mueve la vista sin perderte': 'Move the view without getting lost',
    'Botón central, botón derecho, la tecla H o doble clic en el fondo para desplazarte. Rueda del ratón o las lupas para el zoom, y el recuadro para acercarte a una zona.':
      'Middle button, right button, the H key or double-click on the background to pan. Mouse wheel or the magnifiers to zoom, and the box tool to zoom into a region.',
    'Dibuja las conexiones': 'Draw the connections',
    'Pulsa «Cable» (o W) y haz clic en un pin y luego en otro para unirlos. «Seleccionar» (V) mueve y selecciona; arrastra en vacío para seleccionar en bloque y Supr para borrar.':
      'Press “Wire” (or W) and click one pin then another to join them. “Select” (V) moves and selects; drag on empty space for a box selection and press Del to delete.',
    'Lee el montaje': 'Read the assembly',
    'El traductor coloca y cablea solo: la placa muestra los componentes, los rieles y los cables. Arrastra las fuentes para reubicarlas y pulsa un cable o un componente para aislar su red.':
      'The translator places and wires everything on its own: the board shows the components, the rails and the cables. Drag the sources to move them and click a cable or a component to isolate its net.',
    'Sigue la guía de montaje': 'Follow the assembly guide',
    'La barra inferior te lleva paso a paso, componente a componente y cable a cable, revelando solo lo que ya está montado. Usa ← y → para avanzar.':
      'The bottom bar walks you step by step, component by component and wire by wire, revealing only what is already mounted. Use ← and → to move on.',
    'Ajusta el tablero': 'Adjust the board',
    'Elige cuántas placas y de qué tamaño con los menús de la barra, y regula la densidad y los rieles. «Fijar» congela el circuito para que no se toque por accidente.':
      'Choose how many boards and what size with the toolbar menus, and adjust density and rails. “Lock” freezes the circuit so it cannot be changed by accident.',
    'Guarda o comparte': 'Save or share',
    'Exporta el esquema en JSON desde el menú Archivo e impórtalo en otro equipo. Todo se guarda en el navegador y las vistas 2D y 3D se sincronizan solas.':
      'Export the schematic as JSON from the File menu and import it on another computer. Everything is stored in the browser and the 2D and 3D views stay in sync.',

    /* --- configuración (tuerca): tema, apariencia e idioma --- */
    'Claro u oscuro de un toque; abajo están todos los temas.':
      'Light or dark in one tap; all the themes are below.',
    /* Nombres de las seis tarjetas de tema (distintos del interruptor de
       apariencia de arriba, a propósito). */
    'Tostado': 'Toasted',
    'Arcilla': 'Clay',
    'Marfil': 'Ivory',
    'Noche azul': 'Blue night',
    'Papel': 'Paper',

    /* --- portada (home.html) --- */
    'breadwire · Inicio': 'breadwire · Home',
    'Dibuja un esquema y obtén la protoboard real, montada y cableada.':
      'Draw a schematic and get the real breadboard, assembled and wired.',
    'Empezar a construir': 'Start building',
    'Pulsa para empezar ·': 'Press to start ·',
    'Menú': 'Menu',
    'Cerrar el menú': 'Close the menu',
    'Menú principal': 'Main menu',
    'Traductor de esquemático': 'Schematic translator',
    'Esquema → protoboard, montaje y guía':
      'Schematic → breadboard, assembly and guide',
    'Esquemático': 'Schematic',
    'Empecemos': 'Let’s start',
    'Pulsa para empezar': 'Press to start',
    '¡Funciona!': 'It works!',
    '¿Qué es breadwire?': 'What is breadwire?',
    'Ir a la pantalla de inicio': 'Go to the home screen',
    'Información y contacto': 'Information and contact',
    'convierte un esquema eléctrico en una protoboard real. Elige un paso para verlo en detalle.':
      'turns an electrical schematic into a real breadboard. Pick a step to see it in detail.',
    'Dibuja el esquema': 'Draw the schematic',
    'Montaje automático': 'Automatic assembly',
    'Vista 2D y 3D': '2D and 3D view',
    'Recorrido de breadwire': 'breadwire tour',
    'Paso 1 · Dibuja el esquema': 'Step 1 · Draw the schematic',
    'Coloca componentes desde la paleta y únelos con cables. Mientras dibujas, el análisis de conectividad te avisa en vivo: una pata suelta, una resistencia en corto o un LED directo a la fuente.':
      'Place components from the palette and join them with wires. While you draw, the connectivity analysis warns you live: a loose lead, a shorted resistor or an LED straight to the source.',
    'cualquier componente en la paleta con el buscador.':
      'any component in the palette with the search box.',
    'con los botones o': 'with the buttons or',
    'congela el circuito para que no se toque por accidente.':
      'freezes the circuit so it cannot be touched by accident.',
    'Paso 2 · Montaje automático': 'Step 2 · Automatic assembly',
    'El traductor lee la conectividad del dibujo y decide':
      'The translator reads the connectivity of the drawing and decides',
    'dónde va cada componente': 'where each component goes',
    'qué riel lleva cada red': 'which rail carries each net',
    'cómo corren los cables': 'how the cables run',
    '. Un optimizador global mueve e intercambia piezas para acortar el cableado, y solo acepta montajes eléctricamente válidos.':
      '. A global optimizer moves and swaps parts to shorten the wiring, and it only accepts electrically valid assemblies.',
    'Colocación por coste y compactación por bloques.':
      'Cost-based placement and block compaction.',
    'Router geométrico A* que esquiva las patas de los componentes.':
      'Geometric A* router that dodges component leads.',
    'Sin posición manual: todo se recalcula solo.':
      'No manual positioning: everything is recomputed on its own.',
    'Paso 3 · Vista 2D y 3D': 'Step 3 · 2D and 3D view',
    'El mismo montaje se ve en la': 'The same assembly is shown on the',
    '(rejilla real de huecos, rieles, colores de cable) y en la':
      '(real grid of holes, rails, cable colours) and in the',
    'a escala real: una unidad del mundo es un milímetro, así que lo que encaja en pantalla encaja en la placa.':
      'at real scale: one world unit is one millimetre, so what fits on screen fits on the board.',
    'Hasta': 'Up to',
    'tableros': 'boards',
    'y varios tamaños.': 'and several sizes.',
    'Control de': 'Control of',
    'densidad': 'density',
    'colores de cable': 'cable colours',
    'Aislar una red': 'Isolate a net',
    ': pulsa un cable o un componente y se ilumina entero.':
      ': click a cable or a component and it lights up entirely.',
    'Paso 4 · Guía de montaje': 'Step 4 · Assembly guide',
    'La guía te lleva de la mano': 'The guide walks you through',
    'componente a componente': 'component by component',
    ', pata a pata y cable a cable, revelando solo lo que ya está montado. El orden de los pasos es el mismo en 2D y en 3D.':
      ', lead by lead and wire by wire, revealing only what is already mounted. The step order is the same in 2D and in 3D.',
    'Tarjeta por paso: qué se añade y dónde va.':
      'One card per step: what is added and where it goes.',
    'Marcas de': 'Marks for',
    'polaridad': 'polarity',
    '(+ / −) donde el sentido importa.': '(+ / −) where the direction matters.',
    'Importa y exporta el esquema en JSON.': 'Import and export the schematic as JSON.',
    'Sin servidor ni instalación: se abre en el navegador y funciona.':
      'No server, no install: it opens in the browser and works.',
    'Proyecto': 'Project',
    '— traductor de esquema a protoboard.': '— schematic-to-breadboard translator.',
    'Desarrolladores': 'Developers',
    'Universidad': 'University',
    'Universidad Pedagógica y Tecnológica de Colombia (UPTC)':
      'Pedagogical and Technological University of Colombia (UPTC)',

    /* --- bloques con marcado interno (`data-i18n-html`) --- */
    'Dibuja algo en el': 'Draw something in the',
    'para ver la traducción': 'to see the translation',
    'para ver la traducción en 3D': 'to see the 3D translation',
    'Clic en un': 'Click a',
    ', una': ', a',
    'o un': 'or a',
    'para aislarlo ·': 'to isolate it ·',
    ', botón central o doble clic en el fondo para mover la vista ·':
      ', middle button or double-click on the background to pan ·',
    'para zoom ·': 'to zoom ·',
    'Arrastra las fuentes': 'Drag the sources',
    '(sin límite)': '(no limit)',

    /* --- simulador de circuitos (beta) --- */
    'Simulador de circuitos': 'Circuit simulator',
    'Simulador de circuitos (beta)': 'Circuit simulator (beta)',
    'Vistas': 'Views',
    'Esquemático del circuito': 'Circuit schematic',
    'Vista 2D del montaje': '2D view of the build',
    'Vista del circuito': 'Circuit view',
    'Circuito de ejemplo': 'Example circuit',
    'Volver a resolver el circuito': 'Solve the circuit again',
    'Mostrar u ocultar las medidas sobre el dibujo':
      'Show or hide the readings on the drawing',
    'Seleccionar y mover componentes': 'Select and move components',
    'Tender un cable entre dos patas': 'Run a wire between two pins',
    'Girar el componente seleccionado': 'Rotate the selected component',
    'Empezar un circuito vacío': 'Start an empty circuit',
    'Limpiar': 'Clear',
    'Medidas': 'Readings',
    'Simular': 'Run',
    'Ejemplo': 'Example',
    'Nodos': 'Nodes',
    'Pasivos': 'Passives',
    'Conexión': 'Wiring',
    'Pila / fuente': 'Battery / source',
    'Tensión continua': 'DC voltage',
    'Fuente de corriente': 'Current source',
    'Corriente fija': 'Fixed current',
    'Ley de Ohm': "Ohm's law",
    '0,7 V en directa': '0.7 V forward',
    'LED': 'LED',
    'Se enciende con la corriente': 'Lights up with current',
    'Doble clic para abrir/cerrar': 'Double-click to open/close',
    'Nodo de referencia (0 V)': 'Reference node (0 V)',
    'Fuente de tensión': 'Voltage source',
    'Tensión directa': 'Forward voltage',
    'Cerrado': 'Closed',
    'Conexión ideal': 'Ideal connection',
    'Ámbar': 'Amber',
    'Selecciona un componente para ver y cambiar sus valores.':
      'Select a component to see and change its values.',
    'Resuelto en {n} iteraciones · {k} nodos': 'Solved in {n} iterations · {k} nodes',
    'Resuelto en 1 iteración · {k} nodos': 'Solved in 1 iteration · {k} nodes',
    'sin tierra: se tomó el nodo con más conexiones':
      'no ground: took the most connected node',
    'No se pudo cargar la vista 3D.': 'The 3D view could not be loaded.',
    'Añade componentes en el esquemático': 'Add components in the schematic',
    'Añade componentes para simular.': 'Add components to simulate.',
    'Elige una pieza a la izquierda y púlsala en la hoja.':
      'Pick a part on the left and click on the sheet.',
    'Una fuente tiene sus dos patas en el mismo nodo (cortocircuito).':
      'A source has both pins on the same node (short circuit).',
    'Sin solución: hay un nodo flotante o una fuente mal conectada.':
      'No solution: there is a floating node or a badly connected source.',
    'El circuito no converge: revisa las resistencias serie y los diodos.':
      'The circuit does not converge: check the series resistors and the diodes.',
    'No hay nada que resolver: falta cerrar el circuito.':
      'Nothing to solve: the circuit is not closed.',
    'No se pudo simular.': 'The simulation failed.',
    'LED con resistencia': 'LED with resistor',
    'Dos LED en paralelo': 'Two LEDs in parallel',
    'Diodo en directa': 'Forward-biased diode',
    'Serie y paralelo': 'Series and parallel',
    'Sin conectar': 'Not connected',
    'cerrado': 'closed',
    'abierto': 'open',
    '{n} sin conectar': '{n} not connected',
    'Dibuja, resuelve y mira el circuito en 2D y 3D':
      'Draw it, solve it and see it in 2D and 3D',

    /* ── Entorno de Electrónica digital (beta) ── */
    'Entorno de Electrónica digital': 'Digital electronics environment',
    'Electrónica digital': 'Digital electronics',
    'Tabla de verdad': 'Truth table',
    '2D': '2D',
    '3D': '3D',
    'Variables': 'Variables',
    'Implementación': 'Implementation',
    'Suma de productos': 'Sum of products',
    'Producto de sumas': 'Product of sums',
    'Sólo dos entradas': 'Two-input gates only',
    'Sólo NAND': 'NAND only',
    'Limpiar tabla': 'Clear table',
    'Encuadrar': 'Fit view',
    'Vista': 'View',
    'Diagonal': 'Diagonal',
    'Arriba': 'Top',
    'Frente': 'Front',
    'Lado': 'Side',
    'Punto de vista del montaje 3D': '3D assembly viewpoint',
    'Análisis': 'Analysis',
    'Qué se pinta sobre el montaje 3D': 'What is painted over the 3D assembly',
    'Normal': 'Normal',
    'Voltaje': 'Voltage',
    'Corriente': 'Current',
    'Ortogonal': 'Orthographic',
    'Rejilla': 'Grid',
    'Alternar perspectiva y proyección ortogonal (sin escorzo, para contar columnas)':
      'Switch between perspective and orthographic projection (no foreshortening, for counting columns)',
    'Rejilla del suelo: línea fina cada paso, gruesa cada cinco':
      'Floor grid: thin line every pitch, thick line every five',
    'Tensión de la red': 'Net voltage',
    'Carga de la red': 'Net load',
    'Nivel bajo y nivel alto (VOH típico de la serie 74LS).':
      'Low and high level (typical VOH of the 74LS series).',
    'Estimación: 20 µA por entrada en alta y 0,4 mA en baja (74LS).':
      'Estimate: 20 µA per input when high and 0.4 mA when low (74LS).',
    'Proyección ortogonal: sin escorzo, para contar columnas.':
      'Orthographic projection: no foreshortening, for counting columns.',
    'Proyección en perspectiva.': 'Perspective projection.',
    'Expresión': 'Expression',
    'Minterms': 'Minterms',
    'Desde una expresión': 'From an expression',
    'Todo 1': 'All 1',
    'Invertir': 'Invert',
    'La tabla del circuito coincide fila por fila.': 'The circuit table matches row by row.',
    'Sin circuito': 'No circuit',
    'Compuertas: {n} · Integrados: {c}': 'Gates: {n} · Chips: {c}',
    'tabla verificada': 'table verified',
    'la tabla no coincide': 'the table does not match',
    'No se pudo traducir: {msg}': 'Could not translate: {msg}',
    'No se pudo leer la expresión: {msg}': 'Could not read expression: {msg}',
    'La expresión se convirtió en tabla y se minimizó.': 'The expression was turned into a table and minimised.',
    'No caben todos los integrados en la protoboard: el montaje se corta.': 'Not all chips fit on the breadboard: the layout is truncated.',
    'Básicas': 'Basic',
    'Universales': 'Universal',
    'Exclusivas': 'Exclusive',
    'Entradas': 'Inputs',
    'Compuertas': 'Gates',
    'VCC en la pata {vcc}, GND en la {gnd}.': 'VCC on pin {vcc}, GND on pin {gnd}.',
    'Se implementa con': 'Implemented with',
    'salida': 'output',
    'el circuito oscila': 'the circuit oscillates',
    'usa variables A, B, C o D': 'use variables A, B, C or D',
    'como mucho 4 variables': 'at most 4 variables',
    'la expresión no tiene variables': 'the expression has no variables',
    'La tabla está a 0: el circuito sólo necesita una constante.': 'The table is all 0: the circuit only needs a constant.',
    'Mayoría de 3': 'Majority of 3',
    'Paridad impar de 3': 'Odd parity of 3',
    'Una sola entrada activa': 'Only one input active',
    'Medio sumador (A ⊕ B)': 'Half adder (A ⊕ B)',
    'Medio sumador (S y Cout)': 'Half adder (S and Cout)',
    'Número primo de 4 bits': '4-bit prime number',
    '7 segmentos · segmento a': '7-segment · segment a',
    '7 segmentos': '7-segment',
    'Display 7 segmentos': '7-segment display',
    'Visualizador de 7 segmentos': '7-segment display',
    'Empezar en blanco': 'Start blank',
    'Esquemático sincronizado': 'Synchronized schematic',
    'Compuertas básicas': 'Basic gates',
    'Puerta de transmisión': 'Transmission gate',
    'No conectar': 'Do not connect',
    'Tabla desde el circuito': 'Table from circuit',
    'El circuito no tiene entradas y salidas para volver a la tabla.': 'The circuit has no inputs and outputs to rebuild the table.',
    'Para volver a la tabla, las entradas deben llamarse A, B, C… en orden.': 'To rebuild the table, inputs must be named A, B, C… in order.',
    'Demasiadas variables: como mucho {n}.': 'Too many variables: at most {n}.',
    'Tabla reconstruida desde el circuito.': 'Table rebuilt from the circuit.',
    'La placa monta las compuertas; las piezas de biblioteca ({n}) se simulan en el esquemático.': 'The board mounts the gates; the {n} library parts are simulated in the schematic.',
    'Reiniciar': 'Reset',
    'Sentido': 'Direction',
    'Constante': 'Constant',
    'Túnel': 'Tunnel',
    'Divisor de bus': 'Bus splitter',
    'Extensor de bits': 'Bit extender',
    'Sonda': 'Probe',
    'Resistencia de pull': 'Pull resistor',
    /* --- texto libre (la herramienta de texto) --- */
    'Texto': 'Text',
    'Nota': 'Note',
    /* --- etiquetas de pieza y familias que faltaban (22 oct) ---
       Las encontró `tools/t-i18n-scan.cjs`: con la interfaz en inglés, la
       paleta y los desplegables seguían enseñando el nombre en español
       porque la clave no existía. */
    'VCC': 'VCC',
    'GND': 'GND',
    'TTL': 'TTL',
    'Integrados TTL': 'TTL chips',
    'Integrado TTL': 'TTL chip',
    'Coma flotante': 'Floating point',
    'RAM de dos puertos': 'Dual-port RAM',
    'Joystick': 'Joystick',
    'Deslizador': 'Slider',
    'Conmutador de dos vías': 'Two-way switch',
    'LED de dos patas': 'Two-pin LED',
    'Zumbador': 'Buzzer',
    'Osciloscopio digital': 'Digital oscilloscope',
    'Matriz de puntos': 'Dot matrix',
    'Teclado': 'Keyboard',
    'Teclado matricial': 'Keypad',
    'TTY': 'TTY',
    'Terminal': 'Terminal',
    'Puerto de E/S': 'I/O port',
    'Reloj de tiempo real': 'Real-time clock',
    'Bus local': 'Local bus',
    'Temporizador 555': '555 timer',
    'Generador programable': 'Programmable generator',
    'PLA programable': 'Programmable PLA',
    'Constante flotante': 'Float const',
    'Suma flotante': 'Float add',
    'Resta flotante': 'Float sub',
    'Multiplicación flotante': 'Float mul',
    'División flotante': 'Float div',
    'Comparador flotante': 'Float cmp',
    'Valor absoluto flotante': 'Float abs',
    'Negación flotante': 'Float neg',
    'Mín / máx flotante': 'Float min/max',
    'Raíz flotante': 'Float sqrt',
    'Exponencial flotante': 'Float exp',
    'Logaritmo flotante': 'Float log',
    'Trigonometría flotante': 'Float trig',
    'Redondeo flotante': 'Float round',
    'Entero a flotante': 'Int → float',
    'Flotante a entero': 'Float → int',
    'Clasificador flotante': 'Float class',
    /* --- atributos `title` del entorno digital que no tenían clave --- */
    'Fijar el circuito: bloquea la edición hasta volver a pulsarlo': 'Lock the circuit: blocks editing until you press it again',
    'Un paso del reloj del esquemático': 'One step of the schematic clock',
    'Simular en continuo: el reloj del plano avanza solo': 'Run continuously: the schematic clock ticks on its own',
    'Borrar biestables y memorias': 'Clear flip-flops and memories',
    'Integrado para dibujar en el esquemático': 'Chip to draw in the schematic',
    'Dibujar el símbolo del integrado en el plano': 'Draw the chip symbol in the schematic',
    'Descargar el esquemático en una hoja A4 (PDF)': 'Download the schematic as an A4 sheet (PDF)',
    'Reconstruir la tabla evaluando el circuito dibujado': 'Rebuild the table by evaluating the drawn circuit',
    'Descargar el montaje en una hoja A4 (PDF)': 'Download the assembly as an A4 sheet (PDF)',
    'Volver a encuadrar el montaje': 'Re-centre the assembly',
    'Encuadrar el circuito en la ventana (Ctrl+0)': 'Fit the circuit to the window (Ctrl+0)',
    'Encuadrar el circuito': 'Fit the circuit',
    'Zoom a una zona: pulsa y arrastra un recuadro sobre el esquemático': 'Zoom to an area: click and drag a box over the schematic',
    'Esquemático del circuito, sincronizado': 'Schematic of the circuit, synchronised',
    'POR Reset': 'POR Reset',
    'Buffer': 'Buffer',
    'Buffer controlado': 'Controlled buffer',
    'Paridad par': 'Even parity',
    'Paridad impar': 'Odd parity',
    'Multiplexor': 'Multiplexer',
    'Demultiplexor': 'Demultiplexer',
    'Decodificador': 'Decoder',
    'Codificador de prioridad': 'Priority encoder',
    'Selector de bit': 'Bit selector',
    'Contador de unos': 'Bit adder',
    'Sumador': 'Adder',
    'Restador': 'Subtractor',
    'Divisor aritmético': 'Divider',
    'Comparador': 'Comparator',
    'Negador': 'Negator',
    'Desplazador': 'Shifter',
    'Mínimo / máximo': 'Min / max',
    'Valor absoluto': 'Absolute value',
    'Exponente': 'Exponent',
    'Raíz cuadrada': 'Square root',
    'Buscador de bit': 'Bit finder',
    'Biestable D': 'D flip-flop',
    'Biestable JK': 'JK flip-flop',
    'Biestable T': 'T flip-flop',
    'Biestable SR': 'SR flip-flop',
    'Registro': 'Register',
    'Contador': 'Counter',
    'Registro de desplazamiento': 'Shift register',
    'RAM': 'RAM',
    'ROM': 'ROM',
    'Generador aleatorio': 'Random generator',
    'Botón': 'Button',
    'Interruptor DIP': 'DIP switch',
    'Barra de LED': 'LED bar',
    'Dígito hexadecimal': 'Hex digit',
    'LED RGB': 'RGB LED',
    'Cableado': 'Wiring',
    'Plexores': 'Plexers',
    'Memoria': 'Memory',
    'Entrada/Salida': 'Input/Output',
    'Bits': 'Bits',
    'Etiqueta': 'Label',
    'Reparto': 'Fan-out',
    'Bits de entrada': 'Input bits',
    'Bits de salida': 'Output bits',
    'Con signo': 'Signed',
    'Frecuencia': 'Frequency',
    'Tirar a': 'Pull to',
    'Activo a 0': 'Active low',
    'Bits de datos': 'Data bits',
    'Bits de selección': 'Select bits',
    'Con enable': 'With enable',
    'Modo': 'Mode',
    'Dirección': 'Direction',
    'Cuenta': 'Count',
    'Desplaza': 'Shift',
    'Bits de dirección': 'Address bits',
    'Bits por línea': 'Bits per line',
    'Transparente': 'Transparent',
    'La dirección cuenta bytes y cada palabra ocupa esta cantidad. Una dirección que no sea múltiplo queda desalineada y no lee ni escribe.':
      'The address counts bytes and each word takes this many. An address that is not a multiple is misaligned: it neither reads nor writes.',
    'Encendido, la salida enseña el valor recién escrito en el mismo flanco. Apagado, enseña el anterior.':
      'On, the output shows the value just written in the same edge. Off, it shows the previous one.',
    'Contenido (hex)': 'Contents (hex)',
    'Semilla': 'Seed',
    'Bits por color': 'Bits per colour',
    'Busca': 'Find',
    'izquierda': 'left',
    'derecha': 'right',
    'aritmética': 'arithmetic',
    'rotar izquierda': 'roll left',
    'rotar derecha': 'roll right',
    /* --- «la placa manda»: montar en el 2D y ver plano y tabla --- */
    'La placa manda': 'The board leads',
    'Ahí no cabe: otro integrado ocupa esos huecos.': 'It does not fit there: another chip takes those holes.',
    'La placa manda: cada cable que tiendas aquí se dibuja en el esquemático y rehace la tabla de verdad': 'The board leads: every wire you run here is drawn in the schematic and rebuilds the truth table',
    'Plano y tabla rehechos desde la placa: {c} integrados.': 'Schematic and table rebuilt from the board: {c} chips.',
    'Plano y tabla rehechos desde la placa. {n} avisos: revisa las redes marcadas.': 'Schematic and table rebuilt from the board. {n} warnings: check the marked nets.',
    'La placa manda: monta un integrado y cablea; el plano y la tabla se harán solos.': 'The board leads: place a chip and wire it; the schematic and the table build themselves.',
    'La placa ya no manda: el esquemático vuelve a ser lo que edites en él.': 'The board no longer leads: the schematic is what you edit in it again.',
    'Disparo': 'Trigger',
    'subida': 'rising edge',
    'bajada': 'falling edge',
    'mínimo': 'minimum',
    'máximo': 'maximum',
    'arriba': 'up',
    'abajo': 'down',
    'el más bajo': 'lowest',
    'el más alto': 'highest',
    'Piezas de biblioteca': 'Library parts',
    'Cambiar a {v}': 'Switch to {v}',
    'Parámetros': 'Parameters',
    'Un paso de reloj.': 'One clock step.',
    'Biestables y memorias reiniciados.': 'Flip-flops and memories reset.',
    'Haz clic en una pieza y luego en el lienzo. Arrastra desde un pin para cablear. Doble clic en una entrada la cambia de 0 a 1. Arrastra en vacío para marcar varias piezas y en la bolita de un cable para quebrarlo. Con Espacio (o el botón central) se desplaza la vista.': 'Click a part and then the canvas. Drag from a pin to wire. Double-click an input to switch it between 0 and 1. Drag on empty space to select several parts, and on a wire dot to bend it. Hold Space (or the middle button) to pan.',
    'Selección': 'Selection',
    '{n} piezas marcadas. Supr las borra, Ctrl+D las duplica, las flechas las mueven y arrastrando una se mueve el grupo.': '{n} parts selected. Del deletes them, Ctrl+D duplicates them, the arrow keys nudge them and dragging one moves the whole group.',
    'Pulsa Paso': 'Press Step',
    'Deshecho.': 'Undone.',
    'Rehecho.': 'Redone.',
    'Elige un integrado para girarlo.': 'Pick a chip to rotate it.',
    'Integrado girado 180°: el pin 1 pasa al otro extremo.': 'Chip rotated 180°: pin 1 moves to the other end.',
    'Elige un integrado para duplicarlo.': 'Pick a chip to duplicate it.',
    '{name} duplicado en la columna {col}.': '{name} duplicated in column {col}.',
    'Para guardar un subcircuito, la hoja necesita al menos una entrada y una salida.': 'To save a subcircuit, the sheet needs at least one input and one output.',
    'Nombre del subcircuito': 'Subcircuit name',
    'Esa hoja ya contiene una instancia de «{name}»: no puede contenerse a sí misma.': 'This sheet already holds an instance of “{name}”: it cannot contain itself.',
    '«{name}» guardado como subcircuito. Está en la paleta, listo para colocar.': '“{name}” saved as a subcircuit. It is in the palette, ready to place.',
    'Hoja en blanco. La tabla sigue ahí; el circuito es nuevo.': 'Blank sheet. The table is still there; the circuit is new.',
    'Tabla descargada en tabla-verdad.csv.': 'Table downloaded as tabla-verdad.csv.',
    'Esa vista no está dibujada todavía.': 'That view is not drawn yet.',
    '{name}.svg descargado.': '{name}.svg downloaded.',
    '{name}.png descargado.': '{name}.png downloaded.',
    'No se pudo crear el PNG: {msg}': 'The PNG could not be created: {msg}',
    'No se pudo exportar: {msg}': 'Export failed: {msg}',
    'Elige una pieza para duplicarla.': 'Pick a part to duplicate it.',
    'Otros': 'Others',
    'Ningún integrado coincide': 'No chip matches',
    'Traza': 'Trace',
    'Cada Paso guarda una muestra de los canales. Reiniciar la borra.': 'Every Step stores one sample per channel. Reset clears it.',
    'Canal {n}': 'Channel {n}',
    '{n} de {max} muestras': '{n} of {max} samples',
    'Borrar traza': 'Clear trace',
    'Arrastra un recuadro sobre el esquemático para encuadrar esa zona.': 'Drag a box over the schematic to frame that area.',
    'Arrastra un recuadro sobre la placa para encuadrar esa zona.': 'Drag a box over the board to frame that area.',
    'Arrastra un recuadro sobre el montaje para encuadrar esa zona.': 'Drag a box over the build to frame that area.',
    'Añadir ocho interruptores de una vez (el banco de un contador de 4 bits)': 'Add eight switches at once (the bank of a 4-bit counter)',
    'Añadir ocho LED de una vez': 'Add eight LEDs at once',
    '8 interruptores añadidos.': '8 switches added.',
    '8 LED añadidos.': '8 LEDs added.',
    'Zoom por zona cancelado.': 'Area zoom cancelled.',
    'Sonido del zumbador': 'Buzzer sound',
    'Sonido silenciado': 'Sound muted',
    '{n} salidas en forma aproximada': '{n} outputs in approximate form',
    'Pieza armada: pulsa en el lienzo para colocarla.': 'Part armed: click the canvas to place it.',
    'Traza a CSV': 'Trace to CSV',
    /* La ventana flotante del osciloscopio. */
    '1 y 0 · sin tensiones': '1s and 0s · no voltages',
    'Vaciar': 'Clear',
    'Vaciar las trazas': 'Clear the traces',
    'Descargar las trazas en CSV': 'Download the traces as CSV',
    'Encoger': 'Collapse',
    'Desplegar': 'Expand',
    'Encoger o desplegar la ventana': 'Collapse or expand the window',
    'Cerrar el osciloscopio': 'Close the oscilloscope',
    'Estirar la ventana': 'Resize the window',
    'No hay canales. Pulsa con el botón derecho un cable de la placa y elige «Añadir al osciloscopio».':
      'No channels yet. Right-click a wire on the board and pick "Add to oscilloscope".',
    '{e} flancos · {p} pulsos · periodo {per} · {duty} % alto':
      '{e} edges · {p} pulses · period {per} · {duty} % high',
    'Quitar este canal': 'Remove this channel',
    'Añadir al osciloscopio': 'Add to oscilloscope',
    'Abrir en el osciloscopio': 'Open in the oscilloscope',
    'El osciloscopio ya tiene {n} canales: quita uno para añadir otro.':
      'The oscilloscope already has {n} channels: remove one to add another.',
    '{name} añadido al osciloscopio.': '{name} added to the oscilloscope.',
    'Osciloscopio abierto con los canales de esta pieza.':
      'Oscilloscope opened with this part\'s channels.',
    'Trazas del osciloscopio descargadas.': 'Oscilloscope traces downloaded.',
    'El osciloscopio no tiene muestras todavía.': 'The oscilloscope has no samples yet.',
    'Traza del osciloscopio descargada.': 'Oscilloscope trace downloaded.',
    'Circuito generado desde la tabla, pero con {n} salidas sin minimización exacta: la forma cubre la tabla y puede no ser mínima.':
      'Circuit generated from the table, but {n} outputs could not be minimised exactly: the form covers the table and may not be minimal.',
    'Vista acercada a la zona.': 'View zoomed to that area.',
    'Forma aproximada': 'Approximate form',
    'Con {n} variables la minimización exacta tarda demasiado: esta forma cubre la función, pero puede no ser mínima.':
      'With {n} variables exact minimisation takes too long: this form covers the function, but it may not be minimal.',
    'CSV': 'CSV',
    'Duplicar': 'Duplicate',
    'Girar': 'Rotate',
    'Espejar H': 'Mirror H',
    'Espejar V': 'Mirror V',
    'Girar 90° la pieza seleccionada (R; Mayús+R al revés)':
      'Rotate the selected part 90° (R; Shift+R the other way)',
    'Espejar en horizontal la pieza seleccionada (H)':
      'Mirror the selected part horizontally (H)',
    'Espejar en vertical la pieza seleccionada (V)':
      'Mirror the selected part vertically (V)',
    "Al frente": "Bring to front",
    "Al fondo": "Send to back",
    "Traer la pieza al frente (Ctrl+Mayús+Arriba)": "Bring the part to the front (Ctrl+Shift+Up)",
    "Mandar la pieza al fondo (Ctrl+Mayús+Abajo)": "Send the part to the back (Ctrl+Shift+Down)",
    "Elige una pieza para traerla al frente.": "Pick a part to bring it to the front.",
    "Elige una pieza para mandarla al fondo.": "Pick a part to send it to the back.",
    "Pieza traída al frente.": "Part brought to the front.",
    "Pieza mandada al fondo.": "Part sent to the back.",
    'Elige una pieza para girarla.': 'Pick a part to rotate it.',
    'Elige una pieza para espejarla.': 'Pick a part to mirror it.',
    'Bit': 'Bit',
    'Ancho': 'Width',
    'Reparto del bus': 'Bus split',
    'Añadir rama': 'Add branch',
    'Quitar esta rama': 'Remove this branch',
    'Cada rama dice de qué bit del bus entra y cuántos bits lleva.':
      'Each branch says which bus bit comes in and how many bits it carries.',
    'Subcircuito': 'Subcircuit',
    'Hoja en blanco': 'Blank sheet',
    'Hojas': 'Sheets',
    'principal': 'main',
    'Hoja principal': 'Main sheet',
    'Añadir hoja': 'Add sheet',
    'Marcar principal': 'Mark as main',
    'Hoja {n}': 'Sheet {n}',
    'Hoja «{name}» abierta.': 'Sheet «{name}» opened.',
    '«{name}» es la hoja principal del proyecto.': '«{name}» is the project\'s main sheet.',
    'Hoja «{name}» en blanco. La tabla sigue ahí; el circuito es nuevo.':
      'Sheet «{name}» is blank. The table is still there; the circuit is new.',
    'Quitar': 'Remove',
    'Dibujo del símbolo': 'Symbol drawing',
    'Vista previa del símbolo': 'Symbol preview',
    'Aplicar a la hoja': 'Apply to the sheet',
    'Un trazo por línea: rect x y ancho alto · circle cx cy r · line x1 y1 x2 y2 · poly x1 y1 x2 y2 … · text x y texto. Cuadro de 100 × 60.':
      'One stroke per line: rect x y width height · circle cx cy r · line x1 y1 x2 y2 · poly x1 y1 x2 y2 … · text x y text. A 100 × 60 box.',
    'Sin dibujo: se ve la caja con sus patas.':
      'No drawing: the box with its pins is shown.',
    'Apariencia aplicada a «{name}».': 'Appearance applied to «{name}».',
    '«{name}» vuelve a verse como una caja con sus patas.':
      '«{name}» is shown as a box with its pins again.',
    'La apariencia tiene un error: {msg}': 'The appearance has an error: {msg}',
    'SVG': 'SVG',
    'PNG': 'PNG',
    'Buscar…': 'Search…',
    'Buscar integrado para el esquemático': 'Search a chip for the schematic',
    'Buscar integrado para la placa': 'Search a chip for the board',
    'Buscar integrado para la placa 3D': 'Search a chip for the 3D board',
    'Deshacer (Ctrl+Z)': 'Undo (Ctrl+Z)',
    'Rehacer (Ctrl+Y)': 'Redo (Ctrl+Y)',
    'Duplicar la pieza seleccionada (Ctrl+D)': 'Duplicate the selected part (Ctrl+D)',
    'Girar 180° el integrado seleccionado (R)': 'Rotate the selected chip 180° (R)',
    'Montar otra copia del integrado seleccionado': 'Place another copy of the selected chip',
    'Guardar esta hoja como subcircuito reutilizable': 'Save this sheet as a reusable subcircuit',
    'Empezar una hoja en blanco (se puede deshacer)': 'Start a blank sheet (it can be undone)',
    'Descargar el esquemático en SVG': 'Download the schematic as SVG',
    'Descargar el esquemático en PNG': 'Download the schematic as PNG',
    'Descargar el montaje en SVG': 'Download the build as SVG',
    'Descargar el montaje en PNG': 'Download the build as PNG',
    'Descargar una foto del montaje 3D en PNG': 'Download a picture of the 3D build as PNG',
    'La vista 3D no está dibujada todavía.': 'The 3D view is not drawn yet.',
    'montaje-3d.png descargado.': 'montaje-3d.png downloaded.',
    'Descargar la tabla de verdad en CSV': 'Download the truth table as CSV',

    /* ---------- vectores de prueba, registro y paleta (24 oct) ---------- */
    'Vectores de prueba': 'Test vectors',
    'Una fila por caso: primero las entradas y después las salidas esperadas. Una x deja esa salida sin mirar.':
      'One row per case: inputs first, then the expected outputs. An x leaves that output unchecked.',
    'Cargar de la tabla': 'Load from the table',
    'Ejecutar': 'Run',
    'Los {n} vectores pasan.': 'All {n} vectors pass.',
    '{f} de {n} vectores fallan.': '{f} of {n} vectors fail.',
    'Fila {n}': 'Row {n}',
    'No hay vectores que ejecutar.': 'There are no vectors to run.',
    'Hay {n} filas de vectores que no se entienden.': '{n} vector rows cannot be read.',
    '{n} vectores cargados desde la tabla.': '{n} vectors loaded from the table.',
    'Registro de actividad': 'Activity log',
    'Aquí se apunta lo que va pasando: comprobaciones, avisos y errores.':
      'Everything that happens is noted here: checks, warnings and errors.',
    'Profundidad': 'Depth',
    'Buscar pieza…': 'Search part…',
    'Buscar pieza en la paleta': 'Search a part in the palette',

    /* ---------- atributos nuevos de las piezas ---------- */
    'Ciclo de trabajo': 'Duty cycle',
    'Fase': 'Phase',
    'Bits de cada salida': 'Bits per output',
    'Valor máximo': 'Maximum value',
    'Al llegar': 'On goal',
    'envolver': 'wrap',
    'parar': 'stay',
    'seguir': 'continue',
    'cargar': 'load',
    /* Cortas a propósito: en la paleta el botón mide 95 px y «Binario a
       BCD» salía como «Binary to…». La flecha se lee igual en las tres
       lenguas. */
    'Bin→BCD': 'Bin→BCD',
    'BCD→7seg': 'BCD→7seg',
    '{n} piezas, {m} redes': '{n} parts, {m} nets',
    /* --- menús (entrada por entrada) --- */
    'Edición': 'Edit',
    'Ayuda': 'Help',
    'Nuevo': 'New',
    'Abrir reciente': 'Open recent',
    'Guardar como': 'Save as',
    'Exportar proyecto': 'Export project',
    'Exportar imagen': 'Export image',
    'Imprimir': 'Print',
    'Preferencias': 'Preferences',
    'Historial de deshacer': 'Undo history',
    'Historial de rehacer': 'Redo history',
    'Limpiar historial': 'Clear history',
    'Cortar': 'Cut',
    'Copiar': 'Copy',
    'Pegar': 'Paste',
    'Seleccionar todo': 'Select all',
    'Subir un paso': 'Raise one step',
    'Bajar un paso': 'Lower one step',
    'Al frente': 'Bring to front',
    'Al fondo': 'Send to back',
    'Añadir punto de control': 'Add control point',
    'Quitar punto de control': 'Remove control point',
    'Los puntos de control son los vértices del trazo: pincha uno para elegirlo y la cruz del medio de un segmento para añadirlo ahí.': 'Control points are the vertices of a stroke: click one to pick it, and the cross in the middle of a segment to add one there.',
    'Elige una instancia de subcircuito para editar su símbolo.': 'Pick a subcircuit instance to edit its symbol.',
    'No se puede añadir el punto: {msg}': 'The point cannot be added: {msg}',
    'No se puede quitar el punto: {msg}': 'The point cannot be removed: {msg}',
    'Punto de control añadido. «Aplicar a la hoja» lo guarda.': 'Control point added. «Apply to the sheet» saves it.',
    'Punto de control quitado. «Aplicar a la hoja» lo guarda.': 'Control point removed. «Apply to the sheet» saves it.',
    'no hay ningún trazo «line» o «poly» al que añadirle un punto': 'there is no «line» or «poly» stroke to add a point to',
    'no hay ningún trazo «line» o «poly» al que quitarle un punto': 'there is no «line» or «poly» stroke to remove a point from',
    'esa línea no es un trazo «line» o «poly»': 'that line is not a «line» or «poly» stroke',
    'una línea tiene dos puntos fijos: conviértela en «poly» para poder quitarlos': 'a «line» has two fixed points: turn it into a «poly» to remove them',
    'el trazo ya tiene dos puntos, los mínimos': 'the stroke already has two points, the minimum',
    'Disposición': 'Layout',
    'Cambiar de lado': 'Switch side',
    'Subir': 'Move up',
    'Bajar': 'Move down',
    'Qué lado del símbolo ocupa cada pata y en qué orden. Mover una pata no cambia el circuito: los cables la siguen.': 'Which side of the symbol each pin takes and in what order. Moving a pin does not change the circuit: its wires follow it.',
    'Elige una instancia de subcircuito para ordenar sus patas.': 'Pick a subcircuit instance to order its pins.',
    'Para editar la disposición, selecciona una instancia de subcircuito en el plano.': 'To edit the layout, select a subcircuit instance on the schematic.',
    'Disposición de «{name}»: elige el lado y el orden de cada pata.': 'Layout of «{name}»: choose the side and order of each pin.',
    'Elige una instancia de subcircuito para ver su disposición o su apariencia.': 'Pick a subcircuit instance to see its layout or its appearance.',
    'Se muestra la disposición de «{name}».': 'Showing the layout of «{name}».',
    'Se muestra la apariencia de «{name}».': 'Showing the appearance of «{name}».',
    'Proyecto exportado en {file}: {n} hojas.': 'Project exported to {file}: {n} sheets.',
    'VHDL exportado en {file}: {n} piezas traducidas, ninguna fuera.': 'VHDL written to {file}: {n} components translated, none left out.',
    'VHDL exportado en {file}: {n} piezas traducidas, {m} sin traducir ({lista}).': 'VHDL written to {file}: {n} components translated, {m} left out ({lista}).',
    'No se pudo generar el VHDL: {msg}': 'The VHDL could not be generated: {msg}',
    'No se pudo exportar el proyecto: {msg}': 'The project could not be exported: {msg}',
    'Cargar biblioteca': 'Load library',
    'Biblioteca incorporada': 'Built-in library',
    'Descargar bibliotecas': 'Unload libraries',
    'Subir la hoja': 'Move sheet up',
    'Bajar la hoja': 'Move sheet down',
    'Marcar como principal': 'Set as main',
    'Quitar la hoja': 'Remove sheet',
    'Revertir la apariencia': 'Revert appearance',
    'Editar la disposición': 'Edit layout',
    'Editar la apariencia': 'Edit appearance',
    'Alternar disposición y apariencia': 'Toggle layout/appearance',
    'Analizar el circuito': 'Analyze circuit',
    'Estadísticas del circuito': 'Circuit statistics',
    'Opciones': 'Options',
    'Generar ficheros de simulación VHDL': 'Generate VHDL simulation files',
    'Subir un estado': 'Go up a state',
    'Bajar un estado': 'Go down a state',
    'Medio paso': 'Tick half',
    'Paso completo': 'Tick full',
    'Reloj activo': 'Ticks enabled',
    'Probar los vectores': 'Test the vectors',
    'Buscar una acción': 'Find an action',
    'Tutorial': 'Tutorial',
    'Guía de uso': 'User guide',
    'Referencia de la biblioteca': 'Library reference',
    'Acerca de breadwire': 'About breadwire',
    'no aplica': 'n/a',
    'Los puntos de control son los vértices del trazado del símbolo. Aquí el símbolo se escribe con rect/circle/line/poly, sin vértices que arrastrar.': 'Control points are the vertices of the symbol path. Here the symbol is written with rect/circle/line/poly, with no vertices to drag.',
    'Mismo motivo: el trazado es texto, no una lista de puntos.': 'Same reason: the path is text, not a list of points.',
    'La disposición es dónde caen las patas del símbolo. Aquí las pone la caja sola, según sus patas.': 'The layout is where the symbol pins fall. Here the box places them by itself, from its pins.',
    'Todavía no has abierto ningún archivo.': 'You have not opened any file yet.',
    'Paso {n}': 'Step {n}',
    'Cambio': 'Change',
    'Proyecto nuevo': 'New project',
    'Añadir una pieza': 'Add a part',
    'Colocar una pieza': 'Place a part',
    'Tender un cable': 'Run a wire',
    'Mover una pieza': 'Move a part',
    'Girar o espejar': 'Rotate or flip',
    'Cambiar el orden': 'Change the order',
    'Cambiar un parámetro': 'Change a parameter',
    'Cambiar de hoja': 'Switch sheet',
    'Reiniciar el montaje': 'Reset the build',
    'Programar la PLA': 'Program the PLA',
    'Temporización RC': 'RC timing',
    'Mitad {n}': 'Half {n}',
    'R (kΩ)': 'R (kΩ)',
    'C (pF)': 'C (pF)',
    'Pulso de {n} ticks.': 'Pulse of {n} ticks.',
    'El RC no se simula: se cuenta el pulso en ticks. t = 0,45 · R · C · f, con R en kΩ, C en pF y f en hercios.':
      'The RC is not simulated: the pulse is counted in ticks. t = 0.45 · R · C · f, with R in kΩ, C in pF and f in hertz.',
    'Borrar una traza': 'Clear a trace',
    'Guardar un subcircuito': 'Save a subcircuit',
    'Editar la tabla': 'Edit the table',
    'Cambiar la implementación': 'Change the implementation',
    'Generar el circuito': 'Generate the circuit',
    'Cargar un ejemplo': 'Load an example',
    'Cambiar la apariencia': 'Change the appearance',
    'Ordenar la placa': 'Tidy the board',
    'Cambiar una entrada': 'Change an input',
    'Proyecto nuevo: tabla en blanco y circuito vacío.': 'New project: blank table and empty circuit.',
    'Ese archivo reciente ya no está.': 'That recent file is gone.',
    'Circuito guardado en {file}.': 'Circuit saved as {file}.',
    'La tabla se descarga en CSV desde su propia barra.': 'The table downloads as CSV from its own toolbar.',
    'Las preferencias están en la tuerca de la cabecera.': 'The preferences are behind the gear in the header.',
    'No hay nada seleccionado para cortar.': 'There is nothing selected to cut.',
    'Cortado. Ctrl+V lo pega.': 'Cut. Ctrl+V pastes it.',
    'Copiado. Ctrl+V lo pega.': 'Copied. Ctrl+V pastes it.',
    'No hay nada seleccionado para copiar.': 'There is nothing selected to copy.',
    'Pegado.': 'Pasted.',
    'No hay nada que pegar.': 'There is nothing to paste.',
    'No hay nada seleccionado para borrar.': 'There is nothing selected to delete.',
    '{n} piezas marcadas.': '{n} parts selected.',
    'Elige una pieza para cambiar su orden.': 'Pick a part to change its order.',
    'Una capa más cerca.': 'One layer closer.',
    'Una capa más atrás.': 'One layer further back.',
    'Historial limpio: lo que hay ahora es el nuevo punto de partida.': 'History cleared: what is here now is the new starting point.',
    'Esa hoja ya está en el extremo.': 'That sheet is already at the end.',
    'Hoja «{name}» movida.': 'Sheet «{name}» moved.',
    'Un proyecto necesita al menos una hoja.': 'A project needs at least one sheet.',
    'No se pudo abrir otra hoja.': 'Could not open another sheet.',
    'Hoja «{name}» quitada.': 'Sheet «{name}» removed.',
    'Elige una instancia de subcircuito para revertir su dibujo.': 'Pick a subcircuit instance to revert its drawing.',
    'Para editar la apariencia, selecciona una instancia de subcircuito en el plano.': 'To edit the appearance, select a subcircuit instance in the schematic.',
    'Apariencia de «{name}»: escribe trazos y se ven al momento.': 'Appearance of «{name}»: type strokes and see them at once.',
    'Paleta filtrada por «{name}».': 'Palette filtered by «{name}».',
    'Paleta sin filtro: están todas las piezas.': 'Palette unfiltered: every part is there.',
    'Un paso de propagación: el reloj no se ha movido.': 'One propagation step: the clock has not moved.',
    'Medio paso de reloj.': 'Half a clock tick.',
    'Un paso de reloj completo.': 'A full clock tick.',
    'No hay estados anteriores.': 'There are no earlier states.',
    'No hay estados posteriores.': 'There are no later states.',
    'Estado {n} de {total}.': 'State {n} of {total}.',
    'El reloj avanza a {hz} Hz.': 'The clock runs at {hz} Hz.',
    'Reloj detenido: los biestables no cambian solos.': 'Clock stopped: the flip-flops do not change on their own.',
    'Reloj en marcha.': 'Clock running.',
    'Escribe el nombre de una acción…': 'Type the name of an action…',
    'Ninguna acción se llama así.': 'No action has that name.',
    'El tutorial está en la tuerca de la cabecera, en «Cómo usar breadwire».': 'The tutorial is behind the header gear, under «Cómo usar breadwire».',
    '{n} integrados en la paleta de la placa, {m} piezas en la biblioteca del plano.': '{n} chips in the board palette, {m} parts in the schematic library.',
    'entorno de electrónica digital': 'digital electronics environment',
    'Traduce un esquemático a un montaje en protoboard (2D y 3D) y simula lo que monta.': 'Translates a schematic into a breadboard build (2D and 3D) and simulates what it builds.',
    'Los menús, entrada por entrada': 'The menus, entry by entry',
    'Entradas de menú': 'Menu entries',
    'Hechas aquí': 'Done here',
    'No aplican a una página web': 'Not applicable to a web page',
    'Integrados en la paleta': 'Chips in the palette',
    'Expresión mínima': 'Minimal expression',
    'Sin problemas de cableado.': 'No wiring problems.',
    'Cables de la placa': 'Board wires',
    'El registro está al final del panel derecho.': 'The log is at the bottom of the right panel.',
    'Los vectores de prueba están en el panel derecho.': 'The test vectors are in the right panel.',
    'Esa acción todavía no hace nada.': 'That action does nothing yet.',
    'Nombre del archivo': 'File name',
    'Se descarga con ese nombre y queda en «Abrir reciente».': 'It downloads with that name and stays in «Abrir reciente».',
    'Conversión BCD': 'BCD conversion',
    /* --- buses de la placa --- */
    'Bus': 'Bus',
    '{n} cables agrupados. Supr los borra.': '{n} wires bundled. Del removes them.',
    'Deshacer bus': 'Unbundle',
    'Va en el bus {id}, con {n} cables.': 'It is in bus {id}, with {n} wires.',
    'Agrupar {n} cables en bus': 'Bundle {n} wires into a bus',
    'Para hacer un bus hacen falta al menos dos cables en paralelo entre los mismos dos puntos.': 'A bus needs at least two wires in parallel between the same two points.',
    'Esos cables no se pueden agrupar: alguno ya va en otro bus.': 'Those wires cannot be bundled: one of them is already in another bus.',
    '{n} cables agrupados en un bus. Supr lo borra; «Deshacer bus» deja los cables sueltos.': '{n} wires bundled into a bus. Del removes it; «Unbundle» leaves the wires loose.',
    'Bus deshecho: los cables vuelven a ir sueltos.': 'Bus unbundled: the wires are loose again.',
    /* --- menú contextual de la placa y arrastrar y soltar --- */
    'Girar 180°': 'Rotate 180°',
    'Borrar cable': 'Delete wire',
    'Borrar bus': 'Delete bus',
    'Cambiar valor': 'Change value',
    'Pieza quitada de la placa.': 'Part removed from the board.',
    'Ahí no cabe: otro integrado ocupa esos huecos. Se coloca en el primer hueco libre.': 'It does not fit there: another chip uses those holes. It goes in the first free slot.',
    /* --- Arduino: IDE, compilador y ejecución --- */
    'No hay ningún Arduino en la placa.': 'There is no Arduino on the board.',
    'Añadir un Arduino Uno a la placa': 'Add an Arduino Uno to the board',
    'Después, cablea sus patas en el 2D o en el 3D como las de cualquier integrado.': 'Then wire its pins in 2D or 3D like those of any chip.',
    'Código del sketch': 'Sketch code',
    'Monitor serie': 'Serial monitor',
    'Autodesplazar': 'Autoscroll',
    'Mensaje para el Arduino': 'Message for the Arduino',
    'Fin de línea': 'Line ending',
    'Sin fin de línea': 'No line ending',
    'Nueva línea': 'Newline',
    'Enviar': 'Send',
    'Ejemplos…': 'Examples…',
    'Tiempo real': 'Real time',
    'Error de compilación': 'Compilation error',
    'línea {l}, columna {c}': 'line {l}, column {c}',
    'Corrige el error y vuelve a pulsar Verificar.': 'Fix the error and press Verify again.',
    'El sketch tiene un error en la línea {l}.': 'The sketch has an error on line {l}.',
    'línea {l}': 'line {l}',
    'Compilado sin errores. Las variables globales usan {n} bytes de RAM (de {max}).': 'Compiled without errors. Global variables use {n} bytes of RAM (of {max}).',
    'Sketch verificado: sin errores.': 'Sketch verified: no errors.',
    'Subido. El Arduino ejecuta el sketch.': 'Uploaded. The Arduino is running the sketch.',
    'Sketch subido a {name}.': 'Sketch uploaded to {name}.',
    'Detenido.': 'Stopped.',
    'Arduino detenido.': 'Arduino stopped.',
    'Reiniciado: el sketch vuelve a empezar por setup().': 'Reset: the sketch starts again from setup().',
    'Error al ejecutar': 'Runtime error',
    'El sketch se ha parado por un error.': 'The sketch stopped because of an error.',
    'Sin cargar': 'Not uploaded',
    'Ejecutando · {s} s': 'Running · {s} s',
    '{p} % del tiempo real': '{p} % of real time',
    'Parado por un error': 'Stopped by an error',
    'Terminado': 'Finished',
    'Detenido': 'Stopped',
    '{b} baudios': '{b} baud',
    'Ejemplo cargado: {name}. Lee la cabecera para ver cómo se cablea y pulsa Subir.': 'Example loaded: {name}. Read the header to see how to wire it, then press Upload.',
    'Sube el sketch antes de mandarle nada.': 'Upload the sketch before sending it anything.',
    'Arduino elegido. Su sketch se edita en la pestaña Arduino.': 'Arduino selected. Its sketch is edited in the Arduino tab.',
    'Arduino Uno añadido debajo de la protoboard. Escribe su sketch en la pestaña Arduino.': 'Arduino Uno added below the breadboard. Write its sketch in the Arduino tab.',
    'Arduino Uno añadido debajo de la protoboard. Cablea sus patas en el 2D o en el 3D.': 'Arduino Uno added below the breadboard. Wire its pins in 2D or 3D.',
    'Cables en grapa: suben, cruzan a su altura y bajan, como los puentes de hilo rígido.': 'Staple wires: they rise, cross at their own height and drop, like solid jumper wires.',
    'Cables en arco.': 'Arched wires.',
    'Arduino Uno': 'Arduino Uno',
    'Verificar: compila el sketch y dice si tiene errores (Ctrl+R)': 'Verify: compiles the sketch and reports errors (Ctrl+R)',
    'Verificar': 'Verify',
    'Subir: compila y carga el sketch en el Arduino (Ctrl+U)': 'Upload: compiles and loads the sketch into the Arduino (Ctrl+U)',
    'Detener el Arduino': 'Stop the Arduino',
    'Detener': 'Stop',
    'Reiniciar: el sketch vuelve a empezar por setup()': 'Reset: the sketch starts again from setup()',
    'Modelo de placa': 'Board model',
    'Arduino que se programa': 'Arduino being programmed',
    'Sketch de ejemplo': 'Example sketch',
    'Velocidad del reloj del Arduino': 'Arduino clock speed',
    /* depurador del sketch (plan 08 · C-06) */
    'Pausa': 'Pause',
    'Continuar': 'Resume',
    'Parar el sketch en la sentencia que está ejecutando': 'Stop the sketch at the statement it is running',
    'Ejecutar una sola sentencia y volver a parar': 'Run a single statement and stop again',
    'Seguir ejecutando hasta el próximo punto de ruptura': 'Keep running until the next breakpoint',
    'Parado en la línea {n}': 'Stopped on line {n}',
    'En pausa · línea {n}': 'Paused · line {n}',
    'Sin variables globales': 'No global variables',
    'Ejemplos': 'Examples',
    'El sketch va dentro de la pieza: se guarda con el montaje · Ctrl+R verifica, Ctrl+U sube': 'The sketch lives inside the part: it is saved with the assembly · Ctrl+R verifies, Ctrl+U uploads',
    'Forma de los cables en el 3D': 'Wire shape in 3D',
    'Arco': 'Arc',
    'Grapa': 'Staple',
    'Añadir un Arduino Uno debajo de la protoboard': 'Add an Arduino Uno below the breadboard',
    'IDE de Arduino': 'Arduino IDE',
    'Parpadeo (Blink)': 'Blink',
    'Pulsador y LED': 'Button and LED',
    'Semáforo': 'Traffic light',
    'Contador binario de 4 bits': '4-bit binary counter',
    '74HC595 con shiftOut': '74HC595 with shiftOut',
    'Melodía con tone()': 'Melody with tone()',
    'Interrupción en D2': 'Interrupt on D2',
    'Monitor serie: órdenes': 'Serial monitor: commands',
    'Arduino + 74LS08 (AND)': 'Arduino + 74LS08 (AND)',
    'secuencia de escape desconocida: \\{a}': 'unknown escape sequence: \\{a}',
    'comentario /* sin cerrar': 'unterminated /* comment',
    'cadena sin cerrar': 'unterminated string',
    'carácter sin cerrar': 'unterminated character literal',
    'un literal de carácter lleva un solo carácter: \'{a}\'': 'a character literal holds a single character: \'{a}\'',
    'carácter inesperado «{a}»': 'unexpected character «{a}»',
    '#else sin #if': '#else without #if',
    '#endif sin #if': '#endif without #if',
    'la biblioteca «{a}» no existe en el simulador; se ignora': 'the library «{a}» does not exist in the simulator; it is ignored',
    '#define mal escrito': 'malformed #define',
    'directiva #{a} no admitida': 'directive #{a} is not supported',
    'falta un #endif': 'missing #endif',
    'llamada a la macro {a} sin cerrar': 'unterminated call to macro {a}',
    'se esperaba «{a}»{b} antes de «{c}»': 'expected «{a}»{b} before «{c}»',
    'se esperaba {a} antes de «{b}»': 'expected {a} before «{b}»',
    'dos tipos en la misma declaración': 'two types in the same declaration',
    '«long long» (64 bits) no está admitido en el simulador': '«long long» (64 bits) is not supported in the simulator',
    '«{a}» no está admitido en el simulador': '«{a}» is not supported in the simulator',
    'se esperaba una declaración antes de «{a}»': 'expected a declaration before «{a}»',
    'falta una «}» para cerrar el bloque que empieza en la línea {a}': 'missing «}» to close the block that starts on line {a}',
    'código fuera de un «case» en el switch': 'code outside a «case» in the switch',
    '«goto» no está admitido en el simulador': '«goto» is not supported in the simulator',
    'los punteros no están admitidos en el simulador': 'pointers are not supported in the simulator',
    'expresión esperada antes de «{a}»': 'expected an expression before «{a}»',
    '«{a}» ya está declarado en este ámbito': '«{a}» is already declared in this scope',
    '«{a}» es un nombre reservado del núcleo de Arduino': '«{a}» is a reserved name of the Arduino core',
    '«{a}» no es una constante conocida al compilar': '«{a}» is not a constant known at compile time',
    'división entre cero': 'division by zero',
    'se esperaba una expresión constante': 'expected a constant expression',
    '«{a}» ya es una función del núcleo de Arduino': '«{a}» is already a function of the Arduino core',
    'la función «{a}» está definida dos veces (la sobrecarga no está admitida)': 'the function «{a}» is defined twice (overloading is not supported)',
    'la función «{a}» se declara con otro número de parámetros (la sobrecarga no está admitida)': 'the function «{a}» is declared with a different number of parameters (overloading is not supported)',
    'falta la función «void setup()»': 'the function «void setup()» is missing',
    'falta la función «void loop()»': 'the function «void loop()» is missing',
    'la función «{a}» se declara pero no se define': 'the function «{a}» is declared but not defined',
    'la variable «{a}» no puede ser void': 'the variable «{a}» cannot be void',
    'el tamaño de un array tiene que ser positivo': 'the size of an array must be positive',
    'sólo la primera dimensión de un array se puede dejar vacía': 'only the first dimension of an array may be left empty',
    'el array «{a}» necesita un tamaño': 'the array «{a}» needs a size',
    'una cadena sólo inicializa un array de char': 'a string can only initialize a char array',
    'la cadena no cabe en «{a}» ({b} bytes)': 'the string does not fit in «{a}» ({b} bytes)',
    'un array se inicializa con { … }': 'an array is initialized with { … }',
    '«{ … }» sólo vale para arrays': '«{ … }» is only valid for arrays',
    'faltan llaves en la lista de valores': 'missing braces in the initializer list',
    'sobran llaves en la lista de valores': 'too many braces in the initializer list',
    'hay más valores que sitios en el array': 'there are more values than slots in the array',
    'un array no se puede asignar entero; copia elemento a elemento': 'an array cannot be assigned as a whole; copy it element by element',
    'no se puede convertir {a} a const char*': 'cannot convert {a} to const char*',
    'no se puede convertir un array a {a}': 'cannot convert an array to {a}',
    'no se puede convertir {a} a {b}': 'cannot convert {a} to {b}',
    'una función void no devuelve valor': 'a void function does not return a value',
    'el nombre de una función no es un valor': 'a function name is not a value',
    'switch necesita un valor entero': 'switch needs an integer value',
    'valor de case repetido: {a}': 'duplicate case value: {a}',
    '«break» fuera de un bucle o switch': '«break» outside a loop or switch',
    '«continue» fuera de un bucle': '«continue» outside a loop',
    '«return» sin valor en una función que devuelve {a}': '«return» without a value in a function returning {a}',
    'una función void no puede devolver un valor': 'a void function cannot return a value',
    'instrucción desconocida': 'unknown statement',
    'una función void no da un valor para la condición': 'a void function gives no value for the condition',
    '{a} no se puede usar como condición': '{a} cannot be used as a condition',
    '«.{a}» sólo se admite en llamadas (por ejemplo Serial.{b}(…))': '«.{a}» is only allowed in calls (for example Serial.{b}(…))',
    'expresión desconocida': 'unknown expression',
    '«{a}» es una función: falta «(…)»': '«{a}» is a function: «(…)» is missing',
    '«{a}» no está declarado en este ámbito': '«{a}» was not declared in this scope',
    '«{a}» no es un array': '«{a}» is not an array',
    'demasiados índices para el array': 'too many indices for the array',
    'el índice de un array tiene que ser entero': 'an array index must be an integer',
    '«{a}» es const y no se puede modificar': '«{a}» is const and cannot be modified',
    'no se puede {a} eso: no es una variable': 'cannot {a} that: it is not a variable',
    'no se puede usar {a} con {b}': '{a} cannot be used with {b}',
    'una función void no da valor': 'a void function gives no value',
    'el operador {a} no vale para {b}': 'the operator {a} does not work with {b}',
    '«~» no vale para float': '«~» does not work with float',
    'el operador {a} no vale para String': 'the operator {a} does not work with String',
    'el operador {a} no vale para cadenas de C; usa String(…) para concatenar': 'the operator {a} does not work with C strings; use String(…) to concatenate',
    '«{a}» no vale para float': '«{a}» does not work with float',
    '«%» no vale para float (usa fmod)': '«%» does not work with float (use fmod)',
    'operador desconocido {a}': 'unknown operator {a}',
    'llamada no válida': 'invalid call',
    'String(…) admite uno o dos argumentos': 'String(…) takes one or two arguments',
    '«{a}» espera {b} argumento(s) y recibe {c}': '«{a}» expects {b} argument(s) and gets {c}',
    'el argumento {a} de «{b}» tiene que ser un array': 'argument {a} of «{b}» must be an array',
    'Serial no tiene «{a}»': 'Serial has no «{a}»',
    'Servo no tiene «{a}»': 'Servo has no «{a}»',
    'un Servo no puede ser un array': 'a Servo cannot be an array',
    'un Servo se declara sin valor: se configura con attach()': 'a Servo is declared without a value: set it up with attach()',
    'un DHT no puede ser un array': 'a DHT cannot be an array',
    'un DHT se declara con la pata y el tipo: DHT dht(2, DHT11)': 'a DHT is declared with its pin and type: DHT dht(2, DHT11)',
    'DHT no tiene «{a}»': 'DHT has no «{a}»',
    'readTemperature(): no hay ningún DHT en la pata {a}': 'readTemperature(): no DHT is wired to pin {a}',
    'readHumidity(): no hay ningún DHT en la pata {a}': 'readHumidity(): no DHT is wired to pin {a}',
    'un LiquidCrystal_I2C no puede ser un array': 'a LiquidCrystal_I2C cannot be an array',
    'un LCD se declara con la dirección y su tamaño: LiquidCrystal_I2C lcd(0x27, 16, 2)': 'an LCD is declared with its address and size: LiquidCrystal_I2C lcd(0x27, 16, 2)',
    'LiquidCrystal_I2C no tiene «{a}»': 'LiquidCrystal_I2C has no «{a}»',
    'print no sabe imprimir {a}': 'print cannot print {a}',
    '{a}(): no hay ningún LCD en la dirección 0x{b}': '{a}(): no LCD answers at address 0x{b}',
    'Serial.print no sabe imprimir {a}': 'Serial.print cannot print {a}',
    '«{a}» necesita una variable entera': '«{a}» needs an integer variable',
    'el segundo argumento de attachInterrupt es el nombre de una función': 'the second argument of attachInterrupt is the name of a function',
    'la función de una interrupción no lleva parámetros': 'an interrupt function takes no parameters',
    '«{a}» necesita números': '«{a}» needs numbers',
    'el argumento {a} de «{b}» tiene que ser un número, no {c}': 'argument {a} of «{b}» must be a number, not {c}',
    '{a} no tiene el método «{b}»': '{a} has no method «{b}»',
    '{a}() necesita una variable String': '{a}() needs a String variable',
    'concat() necesita una variable String': 'concat() needs a String variable',
    'String no tiene el método «{a}»': 'String has no method «{a}»',
    'una función no puede devolver un puntero en el simulador': 'a function cannot return a pointer in the simulator',
    'sólo la primera dimensión de un parámetro array se puede dejar vacía': 'only the first dimension of an array parameter may be left empty',
    'el número {a} no cabe en 32 bits': 'the number {a} does not fit in 32 bits',
    'al final de la declaración': 'at the end of the declaration',
    'al final de la instrucción': 'at the end of the statement',
    'al cerrar la condición': 'to close the condition',
    'al cerrar los parámetros': 'to close the parameters',
    'al cerrar el for': 'to close the for',
    'al cerrar la llamada': 'to close the call',
    'después del return': 'after return',
    'al cerrar la lista de valores': 'to close the initializer list',
    'en el operador ?:': 'in the ?: operator',
    'un nombre': 'a name',
    'el nombre': 'the name',
    'el nombre de la constante': 'the constant name',
    'el nombre del miembro': 'the member name',
    'asignar a': 'assign to',
    'modificar': 'modify',
    'incrementar': 'increment',
    'decrementar': 'decrement',
    'la expresión': 'the expression',
    'fin del archivo': 'end of file',
    'función': 'function',
    '{a}({b}): el Uno no tiene esa pata': '{a}({b}): the Uno has no such pin',
    '{a}({b}): la placa dibujada sólo saca las patas 0–{c}':
      '{a}({b}): the drawn board only exposes pins 0–{c}',
    'niveles de ADC': 'ADC levels',
    'Placa cambiada a {name}.': 'Board changed to {name}.',
    'La pieza dibujada saca {n} patas: de esta placa sólo se pueden cablear las {a}–{b}.':
      'The drawn part has {n} pins: on this board only {a}–{b} can be wired.',
    'índice {a} fuera del array (tamaño {b})': 'index {a} out of the array (size {b})',
    'división entera entre cero': 'integer division by zero',
    'resto (%) de una división entre cero': 'remainder (%) of a division by zero',
    'pinMode({a}, {b}): modo desconocido': 'pinMode({a}, {b}): unknown mode',
    'analogRead({a}): sólo A0–A5 son analógicas': 'analogRead({a}): only A0–A5 are analog',
    'attachInterrupt: el Uno sólo tiene las interrupciones 0 (D2) y 1 (D3)': 'attachInterrupt: the Uno only has interrupts 0 (D2) and 1 (D3)',
    'Serial.print sin Serial.begin(): no sale nada': 'Serial.print without Serial.begin(): nothing is sent',
    'la rutina de interrupción no termina': 'the interrupt routine never ends',
    'error interno: {a}': 'internal error: {a}',
    /* rótulo de la leyenda del 3D (modo «Voltaje») */
    'Tensión': 'Voltage',
    /* --- integrados corregidos contra el datasheet y traductor «más fácil» --- */
    'Montaje pasado al patillaje del datasheet: {m} cables movidos a su pata real y {d} quitados (su pata no existe en el chip real).': 'Assembly moved to the datasheet pinout: {m} wires moved to their real pin and {d} removed (their pin does not exist on the real chip).',
    'Montaje pasado al patillaje del datasheet: {m} cables movidos a su pata real.': 'Assembly moved to the datasheet pinout: {m} wires moved to their real pin.',
    /* --- integrados corregidos contra el datasheet y traductor «más fácil» --- */
    'Doble J-K̄ (flanco de subida) con CLR y PRE': 'Dual J-K̄ (rising edge) with CLR and PRE',
    'Doble JK (flanco de bajada) con PRE, CLR y reloj comunes': 'Dual JK (falling edge) with PRE, common CLR and clock',
    'Doble decodificador/demultiplexor 2 a 4': 'Dual 2-to-4 decoder/demultiplexer',
    'Más fácil': 'Easiest',
    'Montaje más fácil: prueba varias formas de colocar las piezas y se queda con la de menos cables, más cortos y sin solapes. Desmarcado, el montaje clásico.': 'Easiest assembly: tries several ways to place the parts and keeps the one with the fewest, shortest, non-overlapping wires. Unchecked, the classic assembly.',

    /* --- «Mis proyectos» (projects.html) y su rejilla --- */
    'Entra en tu cuenta para ver tus proyectos.': 'Sign in to your account to see your projects.',
    'Digital': 'Digital',
    'Analógico': 'Analog',
    'Buscar por nombre': 'Search by name',
    'Tipo de proyecto': 'Project type',
    'Todos': 'All',
    'Ordenar por': 'Sort by',
    'Más recientes': 'Most recent',
    'Nombre': 'Name',
    'Aún no hay proyectos en tu cuenta.': 'There are no projects in your account yet.',
    'Crea uno nuevo o sube los circuitos que tengas guardados en este equipo.': 'Create a new one or upload the circuits you have saved on this computer.',
    'Ver más': 'Show more',
    'Sin título': 'Untitled',
    'Público': 'Public',
    'editado {when}': 'edited {when}',
    'Acciones': 'Actions',
    'Renombrar': 'Rename',
    'Mover a carpeta': 'Move to folder',
    'Dejar de compartir': 'Stop sharing',
    'Compartir': 'Share',
    '{n} proyectos': '{n} projects',
    'Circuito digital': 'Digital circuit',
    'Crear': 'Create',
    'Proyecto duplicado.': 'Project duplicated.',
    'Carpeta (vacío = sin carpeta)': 'Folder (empty = no folder)',
    'Enlace copiado: cualquiera con él puede ver el circuito.': 'Link copied: anyone with it can see the circuit.',
    'El enlace no es válido.': 'That link is not valid.',
    'Proyecto público. El enlace está en la barra de direcciones.': 'Public project. The link is in the address bar.',
    'Proyecto borrado.': 'Project deleted.',
    'Copiar en mi cuenta': 'Copy to my account',
    'Solo ver': 'View only',
    'Ahora no': 'Not now',
    'El archivo no es un proyecto de breadwire.': 'That file is not a breadwire project.',

    /* --- nube: autoguardado, conflictos y aviso flotante --- */
    'Entra en tu cuenta para guardar en la nube.': 'Sign in to your account to save to the cloud.',
    'Sin conexión: se guardará al volver.': 'Offline: it will be saved when the connection returns.',
    'Hay una versión más reciente en tu cuenta.': 'There is a newer version in your account.',
    'Tu sesión ha caducado. Vuelve a entrar.': 'Your session has expired. Sign in again.',
    'No se pudo guardar en tu cuenta. Se reintentará.': 'Could not save to your account. It will be retried.',
    'Ese proyecto ya no existe en tu cuenta.': 'That project is no longer in your account.',
    '«{title}» se guardó en otro equipo {when}. ¿Qué hago con lo de este equipo?': '«{title}» was saved on another device {when}. What should I do with this device’s copy?',
    'Cargar la de mi cuenta': 'Load the one in my account',
    'Guardar la mía como copia': 'Save mine as a copy',
    'Guardado en tu cuenta · {when}': 'Saved to your account · {when}',
    'ahora mismo': 'just now',
    'hace {n} s': '{n} s ago',
    'hace {n} min': '{n} min ago',
    'hace {n} h': '{n} h ago',

    /* --- subir lo que ya había en este equipo (L-13) --- */
    'Tienes un esquema guardado en este equipo': 'You have a schematic saved on this computer',
    'Tienes un montaje digital guardado en este equipo': 'You have a digital build saved on this computer',
    'Tienes un esquema y un montaje digital guardados en este equipo': 'You have a schematic and a digital build saved on this computer',
    '¿Lo subo a tu cuenta? Así lo tendrás en cualquier equipo. Lo de este equipo no se borra.': 'Shall I upload it to your account? That way you will have it on any computer. Nothing on this computer is deleted.',
    'Subir a mi cuenta': 'Upload to my account',
    'Mi circuito': 'My circuit',
    'Mi circuito digital': 'My digital circuit',

    /* --- mis datos: exportar y borrar la cuenta (L-14) --- */
    'Exportar mis datos': 'Export my data',
    'Eliminar mi cuenta': 'Delete my account',
    'Eliminar tu cuenta': 'Delete your account',
    'Se borrarán tu cuenta y todos tus proyectos. Esto no se puede deshacer.': 'Your account and all your projects will be deleted. This cannot be undone.',
    'Escribe tu correo para confirmar': 'Type your email to confirm',
    'Eliminar definitivamente': 'Delete permanently',
    'El correo no coincide.': 'The email does not match.',
    'No se pudo eliminar la cuenta. Inténtalo más tarde.': 'Could not delete the account. Please try again later.',
    'Tu cuenta se ha eliminado.': 'Your account has been deleted.',
    'Preparando la descarga…': 'Preparing the download…',
    'No se pudieron descargar tus datos.': 'Your data could not be downloaded.',
    'Tus datos se han descargado.': 'Your data has been downloaded.',
    'Entra en tu cuenta para descargar tus datos.': 'Sign in to your account to download your data.',
    'Entra en tu cuenta para borrarla.': 'Sign in to your account to delete it.',

    /* --- páginas legales (privacidad.html, condiciones.html) --- */
    'Privacidad': 'Privacy',
    'Condiciones de uso': 'Terms of use',
    'Qué datos guarda breadwire, para qué y cómo puedes llevártelos o borrarlos. Última actualización: 26 de octubre de 2026.': 'What data breadwire keeps, what for, and how you can take it with you or delete it. Last updated: 26 October 2026.',
    'La medición de uso está <b>apagada por defecto</b>. Si el responsable del sitio la activa, se hace sin cookies y sin identificarte: sólo cuenta que se abrió un entorno, que se hizo una traducción, que se abrió una plantilla o un reto, que se usó el asistente y que se exportó un proyecto. No se envía el contenido de tus circuitos.':
      'Usage measurement is <b>off by default</b>. If the site owner turns it on, it works without cookies and without identifying you: it only counts that an environment was opened, a translation was made, a template or challenge was opened, the assistant was used, or a project was exported. Your circuits’ content is never sent.',
    'Quién responde de tus datos': 'Who is responsible for your data',
    'breadwire es un proyecto de la Universidad Pedagógica y Tecnológica de Colombia (UPTC). Puedes escribir a los desarrolladores en juan.vargas43@uptc.edu.co o en nestor.menjuren@uptc.edu.co.': 'breadwire is a project of the Universidad Pedagógica y Tecnológica de Colombia (UPTC). You can write to the developers at juan.vargas43@uptc.edu.co or nestor.menjuren@uptc.edu.co.',
    'Qué datos se recogen': 'What data is collected',
    'Al entrar con Google se guardan tu correo, tu nombre y tu foto de perfil, tal como los da Google. Se guardan también los circuitos que subas, tu idioma y tu tema. El proveedor de alojamiento registra la dirección IP y la fecha de cada petición, como cualquier servidor web.': 'When you sign in with Google we store your email, your name and your profile picture, exactly as Google gives them. We also store the circuits you upload, your language and your theme. The hosting provider logs the IP address and the time of every request, like any web server.',
    'Para qué se usan': 'What it is used for',
    'Solo para identificarte, guardar tus circuitos y abrirlos en otro equipo. Si marcas un proyecto como público, cualquiera con el enlace puede verlo. No se usan para publicidad ni se perfilan.': 'Only to identify you, store your circuits and open them on another computer. If you mark a project as public, anyone with the link can see it. It is not used for advertising and nobody is profiled.',
    'Con qué base legal': 'On what legal basis',
    'Con tu consentimiento al entrar y con la necesidad de prestar el servicio que pides: guardar y sincronizar tus circuitos.': 'On your consent when you sign in, and on the need to provide the service you ask for: storing and syncing your circuits.',
    'Dónde se guardan': 'Where it is stored',
    'En Supabase (base de datos y ficheros) y en Vercel (el sitio). Son los dos proveedores de alojamiento y no reciben tus datos para nada más. La base de datos y los ficheros están en la región que eligió el responsable del proyecto.': 'In Supabase (database and files) and in Vercel (the site). These are the only two hosting providers and they do not receive your data for anything else. The database and the files are in the region chosen by the project owner.',
    'Cuánto tiempo': 'How long',
    'Mientras tu cuenta exista. Si la borras, se borran la cuenta, el perfil, todos tus proyectos y las miniaturas, sin copia posterior.': 'For as long as your account exists. If you delete it, the account, the profile, all your projects and the thumbnails are deleted, with no later copy.',
    'Con quién se comparte': 'Who it is shared with',
    'Con nadie. No se venden ni se ceden datos. Los proyectos que marques como públicos los puede ver cualquier persona que tenga el enlace, y eso incluye su título y su contenido.': 'With nobody. Data is not sold or handed over. Projects you mark as public can be seen by anyone who has the link, and that includes their title and their content.',
    'Tus derechos': 'Your rights',
    'Puedes acceder a tus datos, corregirlos, llevártelos y borrarlos. Los dos últimos están en el engranaje, en «Tu cuenta»: «Exportar mis datos» descarga un archivo con todo y «Eliminar mi cuenta» lo borra. Para cualquier otra cosa, escribe a los correos de arriba.': 'You can access your data, correct it, take it with you and delete it. The last two live in the gear menu, under «Account»: «Export my data» downloads a file with everything and «Delete my account» erases it. For anything else, write to the addresses above.',
    'Cookies y almacenamiento': 'Cookies and storage',
    'No hay cookies de publicidad ni de analítica. El navegador guarda tu trabajo en el almacenamiento local y una entrada para mantener la sesión abierta; nada de eso sale de tu equipo salvo los circuitos que decidas subir.': 'There are no advertising or analytics cookies. The browser keeps your work in local storage and one entry to keep the session open; none of that leaves your computer except the circuits you choose to upload.',
    'Menores': 'Minors',
    'Para usar una cuenta hay que tener al menos 13 años, o la edad mínima que marque la ley de tu país. Sin cuenta, breadwire funciona igual y no recoge nada.': 'To use an account you must be at least 13 years old, or the minimum age set by the law of your country. Without an account breadwire works the same and collects nothing.',
    'Cambios': 'Changes',
    'Si esta política cambia, se avisa aquí con la fecha nueva. El uso del servicio después del aviso significa que estás de acuerdo.': 'If this policy changes, a notice will appear here with the new date. Using the service after that notice means you agree.',
    'Las reglas del trato entre tú y breadwire, en corto. Última actualización: 25 de octubre de 2026.': 'The rules of the deal between you and breadwire, in short. Last updated: 25 October 2026.',
    'Qué es breadwire': 'What breadwire is',
    'Una herramienta para dibujar un esquema eléctrico y obtener su montaje en protoboard, con vista 2D, vista 3D y guía de montaje. Es un proyecto educativo de la Universidad Pedagógica y Tecnológica de Colombia (UPTC).': 'A tool to draw an electrical schematic and get its breadboard build, with a 2D view, a 3D view and an assembly guide. It is an educational project of the Universidad Pedagógica y Tecnológica de Colombia (UPTC).',
    'Puedes usar breadwire sin cuenta. Si entras, eres responsable de que lo que hagas con ella cumpla la ley y estas condiciones. La cuenta es personal: no la compartas.': 'You can use breadwire without an account. If you sign in, you are responsible for what you do with it complying with the law and these terms. The account is personal: do not share it.',
    'Tus circuitos son tuyos': 'Your circuits are yours',
    'No reclamamos ningún derecho sobre lo que dibujas. Puedes exportarlo, llevártelo y borrarlo cuando quieras.': 'We claim no rights over what you draw. You can export it, take it with you and delete it whenever you want.',
    'Lo que nos permites hacer con ellos': 'What you let us do with them',
    'Solo alojarlos y hacer copias de seguridad para que no los pierdas. Si marcas un proyecto como público, nos permites además mostrarlo a quien tenga el enlace. Ese permiso termina cuando dejas de compartirlo o lo borras.': 'Only store them and keep backups so you do not lose them. If you mark a project as public, you also let us show it to whoever has the link. That permission ends when you stop sharing it or delete it.',
    'Uso aceptable': 'Acceptable use',
    'No uses breadwire para nada ilícito, para intentar tumbar el servicio ni para subir contenido que no sea tuyo o que vulnere derechos de otros.': 'Do not use breadwire for anything unlawful, to try to bring the service down, or to upload content that is not yours or that infringes the rights of others.',
    'Sin garantía': 'No warranty',
    'El montaje que propone breadwire es una ayuda para estudiar y montar, no una verificación eléctrica. Comprueba siempre el circuito antes de conectarlo a nada que pueda estropearse o hacer daño. El servicio se ofrece tal como está, sin garantía de disponibilidad ni de que esté libre de errores.': 'The build breadwire suggests is an aid for studying and assembling, not an electrical verification. Always check the circuit before connecting it to anything that could be damaged or could cause harm. The service is provided as is, with no guarantee of availability or of being free of errors.',
    'Límite de responsabilidad': 'Limitation of liability',
    'En la medida en que la ley lo permita, no respondemos de daños indirectos ni de pérdidas de datos derivadas del uso de la herramienta. Lleva copia de lo que te importe: «Exportar mis datos» está para eso.': 'To the extent the law allows, we are not liable for indirect damages or for data loss arising from the use of the tool. Keep a copy of what matters to you: «Export my data» is there for that.',
    'Baja': 'Closing your account',
    'Puedes borrar tu cuenta cuando quieras desde el engranaje, en «Tu cuenta». Se borra todo y no se puede deshacer.': 'You can delete your account whenever you want from the gear menu, under «Account». Everything is deleted and it cannot be undone.',
    'Si estas condiciones cambian, se avisa aquí con la fecha nueva. Si no estás de acuerdo con el cambio, puedes borrar tu cuenta.': 'If these terms change, a notice will appear here with the new date. If you do not agree with the change, you can delete your account.',
    'Ley aplicable': 'Governing law',
    'Estas condiciones se rigen por la ley colombiana. Para cualquier duda, escribe a juan.vargas43@uptc.edu.co o a nestor.menjuren@uptc.edu.co.': 'These terms are governed by Colombian law. For any question, write to juan.vargas43@uptc.edu.co or nestor.menjuren@uptc.edu.co.',
    'Ese proyecto no existe o ya no es público.': 'That project does not exist or is no longer public.',
    'Proyecto no disponible': 'Project unavailable',

    /* --- plan 09 · IF-01 · portada --- */
    'Dibuja un esquema. breadwire te dice dónde va cada cable.': 'Draw a schematic. breadwire tells you where every wire goes.',
    'Probar con un ejemplo': 'Try an example',
    'Tres entornos, un mismo circuito': 'Three environments, one circuit',
    'Ver las plantillas': 'See the templates',
    'Qué es': 'About',
    'Contacto': 'Contact',

    /* --- plan 08 · C-10 · corriente animada --- */
    'Ver la corriente moviéndose por los cables': 'See the current moving through the wires',

    /* --- plan 09 · IF-03 · lienzo y protoboard vacíos --- */
    'Empieza por aquí': 'Start here',
    'Dibuja un circuito y breadwire lo monta en la protoboard.': 'Draw a circuit and breadwire assembles it on the breadboard.',
    'Abrir el ejemplo del LED': 'Open the LED example',
    'Pedírselo al asistente': 'Ask the assistant',
    'Empezar a dibujar': 'Start drawing',
    'Ver un ejemplo montado': 'See an assembled example',
    'Ir al esquema': 'Go to the schematic',

    /* --- plan 09 · IF-05 · barra de estado corta --- */
    'Arrastra para mover · Supr borra': 'Drag to move · Del deletes',
    'Pulsa una pata para empezar el cable': 'Click a pin to start the wire',
    'Clic fija una esquina · Esc cancela': 'Click sets a corner · Esc cancels',
    'Clic para colocar · R gira · Esc termina': 'Click to place · R rotates · Esc ends',
    'Pulsa V para volver a seleccionar': 'Press V to select again',
    'Circuito fijado: pulsa «Fijado» para editar': 'Circuit locked: press “Locked” to edit',

    /* --- plan 08 · C-07 · bibliotecas de Arduino --- */
    'la biblioteca «{lib}» aún no está en el simulador: «{a}» viene de ella': 'the «{lib}» library is not in the simulator yet: «{a}» comes from it',

    /* --- plan 09 · IF-04 · barra de la protoboard --- */
    'Cuánto se separan las piezas en la placa': 'How far apart the parts sit on the board',
    'Compacto': 'Compact',
    'Espaciado': 'Spaced',
    'Compacto o espaciado': 'Compact or spaced',
    'Compacto: menos placa · Espaciado: más aire entre piezas': 'Compact: less board · Spaced: more room between parts',
    'Más fácil de montar': 'Easier to assemble',
    'Guía paso a paso': 'Step-by-step guide',
    'Sólo conexiones': 'Connections only',
    'Ocultar la placa y ver cada red como una línea de un color con sus patas': 'Hide the board and show each net as a coloured line with its pins',
    'Recolocar fuentes': 'Re-place sources',

    /* --- portada con tres entornos (26 oct) --- */
    'Escribe una tabla de verdad. breadwire la monta con chips reales.': 'Write a truth table. breadwire builds it with real chips.',
    'Dibuja un circuito. breadwire te dice cuánta corriente pasa.': 'Draw a circuit. breadwire tells you how much current flows.',
    'De la tabla a la expresión mínima, al esquema de compuertas y a los integrados 74xx en la protoboard, con Arduino y bloques.': 'From the table to the minimal expression, the gate schematic and 74xx chips on the breadboard, with Arduino and blocks.',
    'Tensiones y corrientes en cada pieza, la corriente moviéndose por los cables, osciloscopio y polímetro.': 'Voltages and currents in every part, current moving through the wires, an oscilloscope and a multimeter.',
    'Pulsa el titular para ver otro entorno': 'Click the headline to see another environment',
    'Entornos': 'Environments',
    'Osciloscopio': 'Oscilloscope',
    'Curva': 'Curve',
    '¡Medido!': 'Measured!',
    'La mascota de breadwire': 'The breadwire mascot',
    '¡Hola! Pulsa el titular para ver otro entorno.': 'Hi! Click the headline to see another environment.',
    'Tú dibujas el esquema; yo te digo dónde va cada cable.': 'You draw the schematic; I tell you where every wire goes.',
    'Prueba con un ejemplo: sale montado en 3D.': 'Try an example: it comes out assembled in 3D.',
    'Escribe una tabla de verdad y la monto con chips de verdad.': 'Write a truth table and I\'ll build it with real chips.',
    'Hay retos con corrección automática en Plantillas.': 'There are auto-graded challenges in Templates.',
    'También programo un Arduino, con bloques o con código.': 'I also program an Arduino, with blocks or with code.',
    'Pulsa «Corriente» en el simulador y verás cómo se mueve.': 'Press “Current” in the simulator and watch it move.',
    'Con el osciloscopio ves la carga de un condensador.': 'With the oscilloscope you can watch a capacitor charge.',
    'El polímetro mide tensión, corriente y resistencia.': 'The multimeter measures voltage, current and resistance.',
    'Pulsa uno para ver qué hace y cómo empezar.': 'Click one to see what it does and how to start.',
    'Qué es y cómo se usa': 'What it is and how to use it',
    'Tablas de verdad, compuertas, protoboard 2D y 3D': 'Truth tables, gates, 2D and 3D breadboard',
    'Dibujas el esquema como en un cuaderno y breadwire decide dónde va cada pieza en la protoboard, qué riel lleva cada red y por dónde corren los cables. Después te guía para montarlo, paso a paso.': 'You draw the schematic as you would in a notebook, and breadwire decides where each part goes on the breadboard, which rail carries each net and how the wires run. Then it guides you through building it, step by step.',
    'Revisión en vivo mientras dibujas: patas sueltas, cortos, LED sin resistencia.': 'Live checks while you draw: loose pins, shorts, an LED without a resistor.',
    'Montaje automático en 2D y 3D, en una o varias protoboards.': 'Automatic assembly in 2D and 3D, on one or several breadboards.',
    'Guía paso a paso con la polaridad marcada.': 'Step-by-step guide with polarity marked.',
    'Lista de materiales y exportación a SPICE y KiCad.': 'Bill of materials and export to SPICE and KiCad.',
    'Para empezar: abre el ejemplo del LED o dibuja una pila, una resistencia y un LED.': 'To start: open the LED example, or draw a battery, a resistor and an LED.',
    'Abrir el Traductor': 'Open the Translator',
    'Ver el ejemplo montado en 3D': 'See the example assembled in 3D',
    'Escribes una tabla de verdad o una expresión y breadwire saca la expresión mínima, dibuja el circuito de compuertas y lo monta con integrados 74xx reales en la protoboard. También puedes dibujar a mano, simular y programar un Arduino.': 'You write a truth table or an expression, and breadwire finds the minimal expression, draws the gate circuit and builds it with real 74xx chips on the breadboard. You can also draw by hand, simulate and program an Arduino.',
    'De la tabla a la expresión mínima exacta (Quine–McCluskey).': 'From the table to the exact minimal expression (Quine–McCluskey).',
    'Esquemático con compuertas, plexores, memoria y buses.': 'Schematic with gates, multiplexers, memory and buses.',
    '119 integrados con el patillaje de su hoja de datos, en 2D y 3D.': '119 chips with the pinout from their datasheets, in 2D and 3D.',
    'Arduino Uno con su IDE, monitor serie y bloques; retos con corrección.': 'Arduino Uno with its IDE, serial monitor and blocks; graded challenges.',
    'Para empezar: abre una plantilla o un reto, o escribe tu propia tabla.': 'To start: open a template or a challenge, or write your own table.',
    'Abrir el entorno Digital': 'Open the Digital environment',
    'Ver plantillas y retos': 'See templates and challenges',
    'Dibujas un circuito y breadwire calcula la tensión y la corriente de cada pieza. Puedes ver la corriente moviéndose por los cables, medir con el polímetro y seguir las señales en el osciloscopio.': 'You draw a circuit and breadwire computes the voltage and current of every part. You can watch the current move through the wires, measure with the multimeter and follow signals on the oscilloscope.',
    'Resistencias, fuentes, diodos, LED, condensadores y bobinas.': 'Resistors, sources, diodes, LEDs, capacitors and inductors.',
    'La corriente animada en cada cable, más rápida cuanta más corriente.': 'Animated current in every wire: the more current, the faster it moves.',
    'Polímetro (V, A, Ω), generador de funciones y osciloscopio de dos canales.': 'Multimeter (V, A, Ω), function generator and two-channel oscilloscope.',
    'Análisis en el tiempo: carga de un condensador, filtros, rectificador.': 'Time-domain analysis: capacitor charging, filters, rectifier.',
    'Para empezar: elige uno de los ocho ejemplos de la lista de arriba a la derecha.': 'To start: pick one of the eight examples from the list at the top right.',
    'Abrir el Simulador': 'Open the Simulator',
    'Ver la carga de un condensador': 'Watch a capacitor charge',
    'Proyectos listos de los tres entornos, por nivel, y retos con corrección.': 'Ready-made projects for all three environments, by level, plus graded challenges.',
    '<strong>breadwire</strong> es un banco de trabajo de electrónica en el navegador: dibujas un circuito y te dice cómo montarlo en una protoboard real, y comprueba que funciona.': '<strong>breadwire</strong> is an electronics workbench in your browser: you draw a circuit, it tells you how to build it on a real breadboard, and it checks that it works.',
    'Por qué fiarse': 'Why trust it',
    'Del esquema a la protoboard': 'From schematic to breadboard',
    'De la tabla de verdad a los chips': 'From truth table to chips',
    'Tensiones, corrientes y señales': 'Voltages, currents and signals',
    'Comprueba lo que monta': 'It checks what it builds',
    'breadwire no se limita a dibujar: cada montaje se verifica red por red antes de enseñarlo, la lógica se minimiza de forma exacta y el patillaje de cada integrado sale de su hoja de datos.': 'breadwire doesn\'t just draw: every layout is verified net by net before it is shown, logic is minimised exactly, and every chip\'s pinout comes from its datasheet.',
    'Revisión de diseño (ERC) en los tres entornos.': 'Design rule check (ERC) in all three environments.',
    'Asistente que propone circuitos y un motor que los comprueba antes de aplicarlos.': 'An assistant that proposes circuits and an engine that checks them before applying them.',
    'Plantillas y retos con corrección automática.': 'Templates and auto-graded challenges.',
    'Sin cuenta y sin instalar; funciona sin conexión y en español, inglés y japonés.': 'No account and nothing to install; works offline and in Spanish, English and Japanese.',
    'Tu trabajo se guarda en tu navegador; la cuenta es opcional.': 'Your work is saved in your browser; an account is optional.',
    '¿Una duda, una idea o un fallo? Escríbenos:': 'A question, an idea or a bug? Write to us:',
    'breadwire · versión beta. Si es un fallo, cuéntanos qué hiciste y en qué entorno.': 'breadwire · beta version. If it\'s a bug, tell us what you did and in which environment.',

    /* --- plantillas de los tres entornos (26 oct) --- */
    'Proyectos hechos de los tres entornos. Abrir uno sustituye lo que tengas en ese entorno.': 'Ready-made projects from all three environments. Opening one replaces what you have in that environment.',
    'Filtrar por entorno': 'Filter by environment',

    /* --- temas: modo tema / color propio y secretos (26 oct) --- */
    'Temas': 'Themes',
    'Color propio': 'Own colour',
    'Cómo elegir': 'How to choose',
    'Cada tema trae su color. Para elegir el tuyo, «Color propio».': 'Each theme has its own colour. To pick yours, use “Own colour”.',
    'Temas secretos': 'Secret themes',
    'Fondo': 'Background',
    'Un fondo neutro con el color que elijas. Al elegir un tema, se usa el del tema.': 'A neutral background with the colour you pick. Choosing a theme uses the theme\'s colour instead.',
    'Carbón cálido y corteza de pan': 'Warm charcoal and bread crust',
    'Azul noche, vidrio frío': 'Night blue, cool glass',
    'Negro total y violeta': 'Pure black and violet',
    'Alto contraste, verde eléctrico': 'High contrast, electric green',
    'Máscara verde y cobre dorado': 'Green solder mask and golden copper',
    'Papel blanco y tinta roja': 'White paper and red ink',
    'Papel viejo y cobre': 'Old paper and copper',
    'Marfil y arcilla, con serifa': 'Ivory and clay, with serif type',
    'Ciruela y coral': 'Plum and coral',
    'Azul ballena sobre blanco': 'Whale blue on white',

    /* --- guía interactiva, tema japonés y selector de color (26 oct) --- */
    'Cómo se usa': 'How it works',
    'Arrastra pila, resistencia y LED y únelos; la revisión avisa de lo que falta.': 'Drag a battery, a resistor and an LED and connect them; the check tells you what\'s missing.',
    'Míralo montado': 'See it assembled',
    'Cada pieza en su sitio de la protoboard y los cables tendidos, sin cruces raros.': 'Every part in its place on the breadboard and the wires laid out, with no odd crossings.',
    'Móntalo en 3D': 'Build it in 3D',
    'Gira la placa, sigue la guía paso a paso y monta el circuito de verdad.': 'Rotate the board, follow the step-by-step guide and build the real circuit.',
    'Escribe la tabla': 'Write the table',
    'Marca las salidas de cada fila o escribe la expresión; la mínima sale al momento.': 'Mark the outputs of each row or type the expression; the minimal one appears instantly.',
    'Mira las compuertas': 'See the gates',
    'El esquema se dibuja solo; puedes simularlo y retocarlo a mano.': 'The schematic draws itself; you can simulate it and tweak it by hand.',
    'Con chips reales': 'With real chips',
    'Lo monta con integrados 74xx en la protoboard 2D y 3D, con su patillaje.': 'It builds it with 74xx chips on the 2D and 3D breadboard, with their pinouts.',
    'Dibuja el circuito': 'Draw the circuit',
    'Piezas de la paleta o uno de los ejemplos; la corriente se ve moverse.': 'Parts from the palette or one of the examples; you can see the current move.',
    'Velo en la placa': 'See it on the board',
    'La vista 2D enseña el mismo circuito montado, con sus tensiones y corrientes.': 'The 2D view shows the same circuit assembled, with its voltages and currents.',
    'Mide y observa': 'Measure and observe',
    'Polímetro y osciloscopio: la carga de un condensador, filtros y rectificadores.': 'Multimeter and oscilloscope: capacitor charging, filters and rectifiers.',
    'Japón': 'Japan',
    'Azul plano y amarillo': 'Blueprint blue and yellow',
    'Noche profunda y azul hielo': 'Deep night and ice blue',
    'Blanco limpio y verde menta': 'Clean white and mint green',
    'Tinta sumi, bermellón y sakura': 'Sumi ink, vermilion and sakura',
    'Saturación y brillo': 'Saturation and brightness',
    'Tono': 'Hue',
    'Código de color': 'Colour code',
    'Colores rápidos': 'Quick colours',

    /* --- entorno 4 · análisis de circuitos (26 oct) --- */
    'breadwire · Análisis de circuitos (beta)': 'breadwire · Circuit analysis (beta)',
    'Fasores': 'Phasors',
    'Calculadora': 'Calculator',
    'CC': 'DC',
    'CA · fasores': 'AC · phasors',
    'Valores': 'Values',
    'Eficaces (RMS)': 'RMS',
    'De pico': 'Peak',
    'Tensiones': 'Voltages',
    'Corrientes': 'Currents',
    'Cada flecha es un fasor: su largo es la magnitud y su giro, la fase. Pulsa una pieza en el esquemático para ver sus ondas.': 'Each arrow is a phasor: its length is the magnitude and its angle, the phase. Click a part in the schematic to see its waveforms.',
    'Calculadora de fasores': 'Phasor calculator',
    'Escribe en forma rectangular (3+4j) o polar (10∠30, 10<30 o 10@30, en grados). Valen + − × ÷ ^, paréntesis y sufijos k, m, u, n, también en medio como en un esquema (4k7, 2M2).': 'Write in rectangular form (3+4j) or polar form (10∠30, 10<30 or 10@30, in degrees). You can use + − × ÷ ^, parentheses and the suffixes k, m, u, n, also in the middle as on a schematic (4k7, 2M2).',
    'Ejemplos:': 'Examples:',
    'Impedancia de un elemento': 'Impedance of one element',
    'Elemento': 'Element',
    'Resistencia (Ω)': 'Resistor (Ω)',
    'Bobina (H)': 'Inductor (H)',
    'Condensador (F)': 'Capacitor (F)',
    'Frecuencia (Hz)': 'Frequency (Hz)',
    'Thévenin': 'Thevenin',
    'Potencias': 'Power',
    'pulsa uno: Thévenin': 'click one: Thevenin',
    'Circuitos 1: continua': 'Circuits 1: direct current',
    'Circuitos 2: alterna con fasores': 'Circuits 2: alternating current with phasors',
    'Frecuencia del análisis en alterna (admite 60, 1k, 1.5k…)': 'Frequency of the AC analysis (accepts 60, 1k, 1.5k…)',
    'Frecuencia en hercios': 'Frequency in hertz',
    'Las magnitudes de las fuentes y de los resultados': 'The magnitudes of the sources and of the results',
    'Eficaces o de pico': 'RMS or peak',
    'Diagrama fasorial': 'Phasor diagram',
    'Qué fasores': 'Which phasors',
    'Tensión y corriente en el tiempo': 'Voltage and current over time',
    'Calcular': 'Calculate',
    'Insertar símbolo': 'Insert symbol',
    'Historial': 'History',
    'Dibuja un circuito de alterna. breadwire lo resuelve con fasores.': 'Draw an AC circuit. breadwire solves it with phasors.',
    'Impedancias, fasores de tensión y corriente, potencia compleja y factor de potencia; y en continua, nodos, mallas y Thévenin.': 'Impedances, voltage and current phasors, complex power and power factor; and in DC, nodes, meshes and Thevenin.',
    'Circuitos': 'Circuits',
    'Impedancias': 'Impedances',
    '¡Resuelto!': 'Solved!',
    'Cuatro entornos, un mismo circuito': 'Four environments, one circuit',
    'Análisis de circuitos': 'Circuit analysis',
    'CC y CA con fasores, impedancias y potencias': 'DC and AC with phasors, impedances and power',
    'El entorno de Circuitos 1 y 2. Dibujas el circuito y breadwire lo resuelve en continua o en alterna con fasores: la tensión, la corriente, la impedancia y la potencia de cada pieza, en forma rectangular y polar, con el diagrama fasorial y el equivalente de Thévenin.': 'The environment for Circuits 1 and 2. You draw the circuit and breadwire solves it in DC or in AC with phasors: the voltage, current, impedance and power of every part, in rectangular and polar form, with the phasor diagram and the Thevenin equivalent.',
    'Dibuja y elige CC o CA': 'Draw and choose DC or AC',
    'Fuentes de alterna con su fasor, R, L, C o una impedancia Z = R + jX; la frecuencia, arriba.': 'AC sources with their phasor, R, L, C or an impedance Z = R + jX; the frequency is at the top.',
    'Mira los fasores': 'See the phasors',
    'El diagrama fasorial de tensiones y corrientes, y las ondas en el tiempo de cada pieza.': 'The phasor diagram of voltages and currents, and each part\'s waveforms over time.',
    'Calcula con ayuda': 'Calculate with help',
    'Calculadora de fasores, impedancia de cada elemento y Thévenin desde cualquier pieza.': 'Phasor calculator, impedance of each element and Thevenin from any part.',
    'Análisis nodal en CC y en CA (régimen senoidal permanente).': 'Nodal analysis in DC and in AC (sinusoidal steady state).',
    'V, I, Z y S de cada pieza en rectangular y polar.': 'V, I, Z and S of every part in rectangular and polar form.',
    'Potencia compleja, factor de potencia y balance de potencias.': 'Complex power, power factor and power balance.',
    'Thévenin y Norton desde un nodo o desde la carga, con la máxima transferencia.': 'Thevenin and Norton from a node or from the load, with maximum power transfer.',
    'Para empezar: abre el ejemplo RLC serie y pulsa una pieza para ver sus fasores.': 'To start: open the series RLC example and click a part to see its phasors.',
    'Abrir Análisis de circuitos': 'Open Circuit analysis',
    'Ver la corrección del factor de potencia': 'See power factor correction',
    'Del circuito a sus fasores': 'From the circuit to its phasors',
    'Fuentes de alterna': 'AC sources',
    'Fuente de tensión CA': 'AC voltage source',
    'Fasor: magnitud y fase': 'Phasor: magnitude and phase',
    'Fuente de corriente CA': 'AC current source',
    'Fasor de corriente': 'Current phasor',
    'Fuentes de continua': 'DC sources',
    'Fuente de tensión CC': 'DC voltage source',
    'Tensión fija': 'Fixed voltage',
    'Fuente de corriente CC': 'DC current source',
    'Resuelto en CC · {k} nodos': 'Solved in DC · {k} nodes',
    'Resuelto en CA a {f} · ω = {w} rad/s · {k} nodos': 'Solved in AC at {f} · ω = {w} rad/s · {k} nodes',
    'hay piezas sin conectar': 'some parts are not connected',
    'Selecciona una pieza para ver su tensión, su corriente, su impedancia y su potencia.': 'Select a part to see its voltage, current, impedance and power.',
    'Inductancia (mH)': 'Inductance (mH)',
    'Capacidad (µF)': 'Capacitance (µF)',
    'Resistencia R (Ω)': 'Resistance R (Ω)',
    'Reactancia X (Ω)': 'Reactance X (Ω)',
    'Tensión (V)': 'Voltage (V)',
    'Corriente (A)': 'Current (A)',
    'Magnitud (V de pico)': 'Magnitude (peak V)',
    'Magnitud (V eficaces)': 'Magnitude (RMS V)',
    'Fase (°)': 'Phase (°)',
    'Magnitud (A de pico)': 'Magnitude (peak A)',
    'Magnitud (A eficaces)': 'Magnitude (RMS A)',
    'La tierra es el nodo de referencia: 0 V.': 'Ground is the reference node: 0 V.',
    'Thévenin visto desde aquí': 'Thevenin seen from here',
    'Thévenin de este nodo respecto a tierra': 'Thevenin of this node with respect to ground',
    'I entregada': 'I delivered',
    'P entregada': 'P delivered',
    'P absorbida': 'P absorbed',
    'S entregada': 'S delivered',
    'S absorbida': 'S absorbed',
    'fp': 'pf',
    'en atraso (inductivo)': 'lagging (inductive)',
    'en adelanto (capacitivo)': 'leading (capacitive)',
    'unitario': 'unity',
    'Entregada': 'Delivered',
    'Absorbida': 'Absorbed',
    'fp total': 'Total pf',
    'Se cumple el balance: lo que entregan las fuentes es lo que absorben los demás.': 'The balance holds: what the sources deliver is what the rest absorb.',
    'El balance no cierra.': 'The balance does not close.',
    'Sin corriente: es una conexión ideal o está apagada en este análisis.': 'No current: it is an ideal connection or it is switched off in this analysis.',
    'Entre {n} y GND': 'Between {n} and GND',
    'Visto desde {r} (sin {r})': 'Seen from {r} (without {r})',
    'Máxima potencia con RL = {z}: {p}': 'Maximum power with RL = {z}: {p}',
    'Máxima potencia con ZL = Zth* = {z}: {p}': 'Maximum power with ZL = Zth* = {z}: {p}',
    'Zth no tiene parte resistiva: no hay un máximo de potencia finito.': 'Zth has no resistive part: there is no finite maximum power.',
    'Los fasores son del análisis en alterna: elige «CA» arriba.': 'Phasors belong to the AC analysis: choose “AC” at the top.',
    'dos periodos': 'two periods',
    'Rectangular': 'Rectangular',
    'Polar': 'Polar',
    'Como impedancia a {f}: R = {r} y una bobina de {l}': 'As an impedance at {f}: R = {r} and an inductor of {l}',
    'Como impedancia a {f}: R = {r} y un condensador de {c}': 'As an impedance at {f}: R = {r} and a capacitor of {c}',
    'No se pudo calcular.': 'Could not calculate.',
    'Elige…': 'Choose…',
    'Elementos': 'Elements',
    'Bobina': 'Inductor',
    'Condensador': 'Capacitor',
    'Impedancia': 'Impedance',
    /* V5.04 · admitancia, fuentes controladas y operacional. */
    'Admitancia': 'Admittance',
    'Y en siemens: Z = 1 / Y': 'Y in siemens: Z = 1 / Y',
    'Controladas': 'Controlled',
    'Tensión controlada por tensión': 'Voltage-controlled voltage source',
    'Corriente controlada por tensión': 'Voltage-controlled current source',
    'Tensión controlada por corriente': 'Current-controlled voltage source',
    'Corriente controlada por corriente': 'Current-controlled current source',
    'E: v = μ · v_mando': 'E: v = μ · v_ctrl',
    'G: i = g · v_mando': 'G: i = g · v_ctrl',
    'H: v = r · i_mando (mando en serie, patas 2–3)': 'H: v = r · i_ctrl (control in series, pins 2–3)',
    'F: i = β · i_mando (mando en serie, patas 2–3)': 'F: i = β · i_ctrl (control in series, pins 2–3)',
    'Ideal: v(+) = v(−)': 'Ideal: v(+) = v(−)',
    'Admitancia (mS)': 'Admittance (mS)',
    'Ganancia μ (V/V)': 'Gain μ (V/V)',
    'Transconductancia g (mS)': 'Transconductance g (mS)',
    'Transresistencia r (Ω)': 'Transresistance r (Ω)',
    'Ganancia β (A/A)': 'Gain β (A/A)',
    'Operacional ideal: la salida hace lo que haga falta para que v(+) = v(−). Necesita realimentación para tener una tensión definida.': 'Ideal op-amp: the output does whatever it takes so that v(+) = v(−). It needs feedback to have a defined voltage.',
    'Transformador ideal': 'Ideal transformer',
    'Magnético': 'Magnetic',
    'n = N₁/N₂; el punto cambia el signo': 'n = N₁/N₂; the dot flips the sign',
    'Relación de espiras n = N₁/N₂': 'Turns ratio n = N₁/N₂',
    'Punto del secundario en la pata 1': 'Secondary dot on pin 1',
    'El transformador real son dos bobinas acopladas con su resistencia de devanado; el autotransformador, esas dos bobinas en serie.': 'The real transformer is two coupled coils with their winding resistance; the autotransformer, those two coils in series.',
    'Resistencia del devanado (Ω)': 'Winding resistance (Ω)',
    'Fuente trifásica': 'Three-phase source',
    'Tres fases a 120° y el neutro': 'Three phases 120° apart plus neutral',
    'Tensión de fase (V eficaces)': 'Phase voltage (RMS V)',
    'Fase de A (°)': 'Phase A angle (°)',
    'Secuencia': 'Sequence',
    'La tensión de línea es √3 veces la de fase. Las tres fases van a 120°.': 'The line voltage is √3 times the phase voltage. The three phases are 120° apart.',
    'V de línea': 'Line voltage',
    'I de neutro': 'Neutral current',
    'S total entregada': 'Total S delivered',
    'Cuadripolo': 'Two-port network',
    'Los cuatro parámetros ABCD de una red de dos puertas y lo que se deduce: Z, Y, h, si es recíproca y su impedancia de entrada con una carga. En cada casilla vale cualquier expresión de la calculadora (4/3, 10, j10).': 'The four ABCD parameters of a two-port network and what follows from them: Z, Y, h, whether it is reciprocal, and its input impedance with a load. Each box accepts any calculator expression (4/3, 10, j10).',
    'Calcular los parámetros': 'Compute the parameters',
    'Revisa los números: alguno no se entiende.': 'Check the numbers: one of them cannot be read.',
    'no existe para esta red': 'does not exist for this network',
    'Recíproca': 'Reciprocal',
    'Simétrica': 'Symmetrical',
    'sí': 'yes',
    'no': 'no',
    'Zin con la carga': 'Zin with the load',
    'v(t) a t =': 'v(t) at t =',
    'Instante (s)': 'Time (s)',
    'hay {n} frecuencias ({l}): esto es sólo la de {f}': '{n} frequencies ({l}): this is only the one at {f}',
    'si su impedancia cambia un 10 %': 'if its impedance changes by 10%',
    'fp total {fp} ({k})': 'total pf {fp} ({k})',
    'un condensador de {c} lo lleva a 0,95': 'a {c} capacitor takes it to 0.95',
    'Polos y ceros': 'Poles and zeros',
    'Coeficientes de mayor a menor grado, como en MATLAB: 1, 3, 2 es s² + 3s + 2. Se dice dónde caen los polos, si el sistema es estable y cuánto vale H(jω) a la frecuencia del análisis.': 'Coefficients from highest to lowest degree, as in MATLAB: 1, 3, 2 is s² + 3s + 2. It tells where the poles fall, whether the system is stable and what H(jω) is at the analysis frequency.',
    'Polos, ceros y estabilidad': 'Poles, zeros and stability',
    'Revisa los coeficientes: van separados por comas.': 'Check the coefficients: they are separated by commas.',
    'Polos': 'Poles',
    'Ceros': 'Zeros',
    'Estable': 'Stable',
    'margen': 'margin',
    'Amortiguamiento': 'Damping',
    'H(jω) a {f}': 'H(jω) at {f}',
    'subamortiguado': 'underdamped',
    'sobreamortiguado': 'overdamped',
    'critico': 'critically damped',
    'noEsSegundoOrden': 'not second order',
    'Plantilla': 'Template',
    'Paso bajo RC': 'RC low-pass',
    'Paso alto RC': 'RC high-pass',
    'Paso bajo RL': 'RL low-pass',
    'Paso alto RL': 'RL high-pass',
    'Paso banda RLC serie': 'Series RLC band-pass',
    'Rechazo RLC serie': 'Series RLC notch',
    'Paso bajo RC doble': 'Double RC low-pass',
    'Paso alto RC doble': 'Double RC high-pass',
    'Cómo se resuelve': 'How it is solved',
    'Los cinco pasos del circuito que hay en la hoja, con sus números: impedancias, ecuaciones de nudo, matriz, solución y balance.': 'The five steps of the circuit on the sheet, with its numbers: impedances, node equations, matrix, solution and balance.',
    'Ver los cinco pasos': 'Show the five steps',
    'Ecuaciones de nudo': 'Node equations',
    'Matriz A·x = b': 'Matrix A·x = b',
    'Solución': 'Solution',
    'Balance': 'Balance',
    'Cursor (Hz)': 'Cursor (Hz)',
    'Cursor': 'Cursor',
    'Voltímetro, amperímetro o vatímetro': 'Voltmeter, ammeter or wattmeter',
    'Qué mide': 'What it measures',
    'Voltímetro (en paralelo)': 'Voltmeter (in parallel)',
    'Amperímetro (en serie)': 'Ammeter (in series)',
    'Vatímetro (en serie, del lado de la fuente)': 'Wattmeter (in series, on the supply side)',
    'El voltímetro lleva 10 MΩ dentro y el amperímetro 0,1 Ω: por eso la lectura se desvía un poco.': 'The voltmeter has 10 MΩ inside and the ammeter 0.1 Ω: that is why the reading drifts a little.',
    'Marca': 'Reads',
    'Exportar': 'Export',
    'Todo en un PDF': 'Everything in one PDF',
    'Manual completo': 'Full manual',
    'Descargados {n} archivos': 'Downloaded {n} files',
    'Se descarga en la carpeta de descargas del navegador.': 'It downloads to the downloads folder of the browser.',
    'El circuito dibujado, con sus estilos dentro (SVG).': 'The drawn circuit, with its styles inside (SVG).',
    'La vista del montaje, a doble resolución (PNG).': 'The build view, at double resolution (PNG).',
    'Los datos en una hoja de cálculo (CSV).': 'The data as a spreadsheet (CSV).',
    'En este entorno todavía no se puede exportar.': 'This environment cannot export that yet.',
    'Las tres cosas en una sola hoja, además de los archivos sueltos.': 'All three on a single sheet, plus the separate files.',
    'Esquema, montaje y medidas del circuito.': 'Schematic, build and measurements of the circuit.',
    'La placa del laboratorio.': 'The lab board.',
    'Esquema, montaje y tabla de verdad del circuito.': 'Schematic, board and truth table of the circuit.',
    'Esquema, vista con sus nodos y tabla del circuito.': 'Schematic, node view and table of the circuit.',
    'Esquema, montaje y conexiones del circuito.': 'Schematic, build and connections of the circuit.',
    'Esquema, montaje y medidas, por separado o en una hoja': 'Schematic, build and measurements, separately or on one sheet',
    'La placa en 2D, a doble resolución.': 'The board in 2D, at double resolution.',
    'Conexiones por red y lista de materiales.': 'Connections by net and bill of materials.',
    'El esquema con el nombre y la tensión de cada nodo.': 'The schematic with the name and voltage of each node.',
    'V, I, Z y fase de cada pieza.': 'V, I, Z and phase of every part.',
    'Vista con sus nodos': 'View with its nodes',
    'V, I, Z y fase': 'V, I, Z and phase',
    '{k} nodos · {modo}': '{k} nodes · {modo}',
    'La tabla de resultados en CSV, el circuito en netlist para ngspice, y una hoja en PDF con el esquema y los cinco pasos.': 'The results table as CSV, the circuit as an ngspice netlist, and a PDF sheet with the schematic and the five steps.',
    'CSV de resultados': 'Results CSV',
    'Netlist .ac': '.ac netlist',
    'PDF de la hoja': 'Sheet PDF',
    'Esquema, montaje y medidas en una hoja': 'Schematic, breadboard and readings on one sheet',
    'Esquema SVG': 'Schematic SVG',
    'Montaje PNG': 'Breadboard PNG',
    'Esquema (.svg)': 'Schematic (.svg)',
    'Conexiones': 'Connections',
    'Conexiones (continúa)': 'Connections (continued)',
    '{n} patas conectadas': '{n} pins connected',
    'El circuito dibujado, con sus estilos dentro.': 'The drawn circuit, with its styles inside.',
    'Tabla CSV': 'Table CSV',
    'Las medidas de cada elemento, en una hoja de cálculo': 'Each element\'s measurements, in a spreadsheet',
    'El montaje en 2D como imagen, a doble resolución': 'The 2D breadboard as an image, at double resolution',
    'Tabla (.csv)': 'Table (.csv)',
    'Montaje (.png)': 'Breadboard (.png)',
    'La placa en 2D, en imagen, para pegarla en el cuaderno.': 'The board in 2D, as an image, to paste in your notebook.',
    'Conexiones y lista de materiales, para llevarlas al taller.': 'Connections and bill of materials, to take to the bench.',
    'El esquema como SVG, con sus estilos dentro': 'The schematic as SVG, with its styles inside',
    'Descargado: {n}': 'Downloaded: {n}',
    'Este navegador no permite descargar desde aquí.': 'This browser does not allow downloading from here.',
    'Fuente de tensión alterna': 'AC voltage source',
    'Fuente de corriente alterna': 'AC current source',
    'Coloca piezas en la hoja para empezar.': 'Place parts on the sheet to start.',
    'Pon una frecuencia mayor que 0 para el análisis en CA.': 'Set a frequency above 0 for the AC analysis.',
    'No hay ninguna fuente de alterna conectada: en CA las fuentes de continua se apagan.': 'No AC source is connected: in AC, DC sources are switched off.',
    'No hay ninguna fuente de continua conectada: en CC las fuentes de alterna se apagan.': 'No DC source is connected: in DC, AC sources are switched off.',
    'No hay nada que resolver: conecta las piezas a la tierra.': 'There is nothing to solve: connect the parts to ground.',
    'Hay una fuente de tensión en cortocircuito.': 'A voltage source is short-circuited.',
    'El circuito no tiene solución única: revisa si hay un lazo de fuentes de tensión o un nodo suelto.': 'The circuit has no unique solution: check for a loop of voltage sources or a loose node.',
    'Elige un nodo distinto de la tierra.': 'Choose a node other than ground.',
    'Ese elemento no tiene dos nodos distintos.': 'That element does not have two different nodes.',
    'Sin ese elemento, una de sus patas queda suelta: no hay Thévenin que medir.': 'Without that element, one of its pins is left loose: there is no Thevenin to measure.',
    'Dos mallas, dos fuentes': 'Two meshes, two sources',
    'Equivalente de Thévenin': 'Thevenin equivalent',
    'Divisor de corriente': 'Current divider',
    'RLC serie a 60 Hz': 'Series RLC at 60 Hz',
    'Filtro RC a su frecuencia de corte': 'RC filter at its cutoff frequency',
    'Corrección del factor de potencia': 'Power factor correction',
    'Dos fuentes de alterna desfasadas': 'Two phase-shifted AC sources',
    'Número mal escrito': 'Badly written number',
    'Símbolo desconocido: {s}': 'Unknown symbol: {s}',
    'Escribe una expresión': 'Write an expression',
    'Falta «{s}»': 'Missing “{s}”',
    'El exponente tiene que ser real': 'The exponent must be real',
    'En m∠θ, m y θ son números reales': 'In m∠θ, m and θ are real numbers',
    'La expresión está incompleta': 'The expression is incomplete',
    '{f}() lleva un argumento': '{f}() takes one argument',
    'par() lleva dos impedancias o más': 'par() takes two or more impedances',
    'polar(m, θ) lleva dos números': 'polar(m, θ) takes two numbers',
    'Aún no hay resultado anterior': 'There is no previous result yet',
    'No conozco «{s}»': 'I don\'t know “{s}”',
    'Sobra «{s}»': 'Unexpected “{s}”',
    'El resultado no es finito (¿una división por cero?)': 'The result is not finite (a division by zero?)',
    'En alterna cada pieza es una impedancia: Z = R + jX.': 'In AC every part is an impedance: Z = R + jX.',
    'Pulsa un nodo y te doy su equivalente de Thévenin.': 'Click a node and I\'ll give you its Thevenin equivalent.',
    'La calculadora entiende 10∠30 + (3+4j).': 'The calculator understands 10∠30 + (3+4j).',
    'Z = R': 'Z = R',
    'Z = jωL': 'Z = jωL',
    'Z = 1 / jωC': 'Z = 1 / jωC',
    'Z = R + jX': 'Z = R + jX',

    /* --- entorno 4 · CA --- */
    'CA': 'AC',

    /* --- entorno 4 · fórmula --- */
    'Z<sub>R</sub> = R · Z<sub>L</sub> = jωL · Z<sub>C</sub> = 1 / (jωC) = −j / (ωC), con ω = 2πf.': 'Z<sub>R</sub> = R · Z<sub>L</sub> = jωL · Z<sub>C</sub> = 1 / (jωC) = −j / (ωC), with ω = 2πf.',

    /* --- portada · cuatro entornos --- */
    'Proyectos listos de los cuatro entornos, por nivel, y retos con corrección.': 'Ready-made projects for all four environments, by level, plus graded challenges.',

    /* --- planes: Bode, insertar y colegios (26 oct) --- */
    'Bode': 'Bode',
    'Diagrama de Bode': 'Bode plot',
    'Desde (Hz)': 'From (Hz)',
    'Hasta (Hz)': 'To (Hz)',
    'H(f) = salida / fuente de alterna. Las frecuencias de corte son donde |H| cae 3 dB.': 'H(f) = output / AC source. The cutoff frequencies are where |H| drops by 3 dB.',
    'Qué se mide a la salida': 'What is measured at the output',
    'Magnitud en decibelios': 'Magnitude in decibels',
    'Fase en grados': 'Phase in degrees',
    'Tensión del nodo {n}': 'Voltage at node {n}',
    'Tensión en {r}': 'Voltage across {r}',
    'Corriente por {r}': 'Current through {r}',
    'El diagrama de Bode necesita una fuente de alterna en el circuito.': 'The Bode plot needs an AC source in the circuit.',
    'Coloca una pieza para elegir qué medir a la salida.': 'Place a part to choose what to measure at the output.',
    'Revisa el rango: «Desde» tiene que ser mayor que 0 y menor que «Hasta».': 'Check the range: “From” must be above 0 and below “To”.',
    'Máximo': 'Maximum',
    'Frecuencias de corte (−3 dB)': 'Cutoff frequencies (−3 dB)',
    'Ancho de banda': 'Bandwidth',
    'Elige qué medir a la salida.': 'Choose what to measure at the output.',
    'Abrir en breadwire': 'Open in breadwire',
    'Código para insertar este ejemplo en otra web': 'Code to embed this example in another website',
    'Insertar': 'Embed',
    'Insertar en otra web': 'Embed in another website',
    'Pega este código en tu blog, aula virtual o presentación. Quien lo vea puede moverlo y medir, pero nada se guarda en su navegador.': 'Paste this code into your blog, virtual classroom or presentation. Viewers can move things and measure, but nothing is saved in their browser.',
    'Código del iframe': 'iframe code',
    'Se insertará el ejemplo de partida: los circuitos dibujados a mano no viajan en el enlace (usa «Compartir» del proyecto para eso).': 'The starting example will be embedded: hand-drawn circuits don\'t travel in the link (use the project\'s “Share” for that).',
    'Para colegios y docentes': 'For schools and teachers',
    'Lo que un centro suele preguntar antes de usarlo en clase.': 'What a school usually asks before using it in class.',
    'Sin cuenta': 'No account',
    'Se usa entero sin registrarse. La cuenta es opcional y sólo para guardar en la nube (a partir de 13 años).': 'Fully usable without signing up. The account is optional and only for saving to the cloud (13 and over).',
    'Sin datos personales': 'No personal data',
    'Sin cuenta no se recoge nada: los circuitos se guardan en el propio navegador. Sin anuncios.': 'Without an account nothing is collected: circuits are saved in the browser itself. No ads.',
    'Sin conexión': 'Offline',
    'Tras la primera visita funciona sin internet y se puede instalar como aplicación.': 'After the first visit it works without internet and can be installed as an app.',
    'Sin instalar': 'Nothing to install',
    'Funciona en el navegador del aula, en Windows, macOS, Linux y Chromebook.': 'Runs in the classroom browser, on Windows, macOS, Linux and Chromebook.',
    'Retos con corrección': 'Graded challenges',
    'Ejercicios que se corrigen solos, plantillas por nivel y una guía paso a paso del montaje.': 'Self-grading exercises, templates by level and a step-by-step assembly guide.',
    'Tres idiomas': 'Three languages',
    'Español, inglés y japonés, y contraste comprobado en los temas claros y oscuros.': 'Spanish, English and Japanese, with contrast checked in light and dark themes.',
    'Detalle en <a href="privacidad.html">Privacidad</a> y <a href="condiciones.html">Condiciones de uso</a>. Para un centro: <a href="mailto:juan.vargas43@uptc.edu.co">juan.vargas43@uptc.edu.co</a> · <a href="mailto:nestor.menjuren@uptc.edu.co">nestor.menjuren@uptc.edu.co</a>': 'Details in <a href="privacidad.html">Privacy</a> and <a href="condiciones.html">Terms of use</a>. For a school: <a href="mailto:juan.vargas43@uptc.edu.co">juan.vargas43@uptc.edu.co</a> · <a href="mailto:nestor.menjuren@uptc.edu.co">nestor.menjuren@uptc.edu.co</a>',

    /* --- placas ESP32 y Pico (base) --- */
    '{a}({b}): la placa {c} no tiene esa pata': '{a}({b}): the {c} board has no such pin',
    'analogRead({a}): esa pata no es analógica en {c}': 'analogRead({a}): that pin is not analog on {c}',
    'pinMode({a}, OUTPUT): en {c} esa pata sólo es entrada': 'pinMode({a}, OUTPUT): on {c} that pin is input-only',

    /* --- pantalla de bienvenida (login.html) ---
       La puerta del sitio. Cuatro cadenas cortas: el saludo, la frase que
       dice qué es breadwire, el botón que abre la entrada y el que vuelve
       a él desde el paso de las formas de entrar. */
    'Bienvenido a breadwire': 'Welcome to breadwire',
    'Dibuja un circuito y míralo montado en la protoboard. Sin instalar nada.': 'Draw a circuit and see it wired on the breadboard. Nothing to install.',
    'Entrar': 'Sign in',
    'Volver': 'Back',
    /* El ejemplo del campo de correo. Es un `placeholder`, que el
       traductor sí reescribe (está en `ATTRS`), pero sólo si hay clave:
       sin ella, en inglés salía «tu@correo.com». */
    'tu@correo.com': 'you@email.com',

    /* --- portada 27 oct: fondo, mascota guía --- */
    'Animación del fondo': 'Background animation',
    'Sólido': 'Solid',
    'Interactivo': 'Interactive',
    'Estilo del fondo': 'Background style',
    'Binario': 'Binary',
    'Ondas': 'Waves',
    'Del tema': 'Theme',
    /* js/ask.js: los botones de las preguntas dentro de la página. */
    'Reemplazar': 'Replace',
    'Sustituir': 'Replace it',
    'Sirve para': 'Good for',
    'Cómo se usa:': 'How to use it:',
    'Plantillas por entorno': 'Templates by environment',
    'Pulsa una tarjeta y te enseño cómo se usa ese entorno.': 'Tap a card and I\'ll show you how that environment works.',
    'En Plantillas hay proyectos listos de un clic.': 'Templates has ready-made projects, one click away.',
    '¿Eres docente? Mira «Para colegios y docentes».': 'Are you a teacher? See “For schools and teachers”.',
    'Sube y verás los entornos en acción.': 'Scroll up to see the environments in action.',
    '¡Vamos! Pasa por un entorno y te cuento para qué sirve.': 'Let\'s go! Hover over an environment and I\'ll tell you what it\'s for.',
    'Dibujas un esquema y breadwire lo monta en una protoboard real, con cada pieza y cada cable en su sitio.': 'You draw a schematic and breadwire builds it on a real breadboard, with every part and every wire in place.',
    'Pasar del esquema de clase al montaje sin equivocarte de agujero': 'Go from the class schematic to the build without missing a hole',
    'Ver el circuito en 2D y en 3D antes de tocar una pieza': 'See the circuit in 2D and 3D before touching a part',
    'Montarlo de verdad con la guía paso a paso': 'Build it for real with the step-by-step guide',
    'dibuja una pila, una resistencia y un LED, y mira la protoboard.': 'draw a battery, a resistor and an LED, and look at the breadboard.',
    'Este es el primero: tu esquema, ya montado.': 'This is the first one: your schematic, already built.',
    'Dibujas un circuito y breadwire calcula la tensión y la corriente de cada pieza, y la enseña moviéndose por los cables.': 'You draw a circuit and breadwire works out the voltage and current of every part, and shows the current moving through the wires.',
    'Comprobar un circuito antes de montarlo': 'Check a circuit before building it',
    'Medir con el polímetro y el osciloscopio': 'Measure with the multimeter and the oscilloscope',
    'Ver cómo se carga un condensador o cómo rectifica un diodo': 'See how a capacitor charges or how a diode rectifies',
    'abre un ejemplo de la lista y pulsa «Corriente».': 'open an example from the list and press “Current”.',
    'Aquí ves la corriente moverse. ¡Sin quemar nada!': 'Here you watch the current move. Without burning anything!',
    'De la tabla de verdad a la expresión mínima, al esquema de compuertas y a los integrados 74xx en la protoboard.': 'From the truth table to the minimal expression, the gate schematic and the 74xx chips on the breadboard.',
    'Simplificar una función lógica sin hacer el mapa a mano': 'Simplify a logic function without drawing the map by hand',
    'Montar el circuito con chips reales y su patillaje': 'Build the circuit with real chips and their pinouts',
    'Programar un Arduino con bloques o con código': 'Program an Arduino with blocks or code',
    'escribe la tabla de verdad o una expresión.': 'type the truth table or an expression.',
    'Ceros y unos: mi idioma favorito.': 'Zeros and ones: my favourite language.',
    'Resuelve circuitos en continua y en alterna con fasores: tensión, corriente, impedancia y potencia de cada pieza.': 'Solves DC and AC circuits with phasors: voltage, current, impedance and power of every part.',
    'Hacer los ejercicios de Circuitos 1 y 2 y comprobar el resultado': 'Do the Circuits 1 and 2 exercises and check the result',
    'Ver el diagrama fasorial y las ondas en el tiempo': 'See the phasor diagram and the waveforms over time',
    'Sacar el equivalente de Thévenin y el factor de potencia': 'Get the Thévenin equivalent and the power factor',
    'abre el ejemplo RLC y pulsa una pieza.': 'open the RLC example and press a part.',
    'Impedancias y fasores, resueltos al momento.': 'Impedances and phasors, solved on the spot.',
    'Proyectos ya hechos de los cuatro entornos, por nivel, y retos que se corrigen solos.': 'Ready-made projects from the four environments, by level, and challenges that grade themselves.',
    'Empezar con algo que ya funciona': 'Start with something that already works',
    'Practicar con retos de corrección automática': 'Practise with auto-graded challenges',
    'Llevar a clase un ejemplo listo': 'Bring a ready example to class',
    'elige una y se abre en su entorno.': 'pick one and it opens in its environment.',
    '¿Sin ideas? Empieza por una plantilla.': 'No ideas? Start with a template.',

    /* --- portada 27 oct (2): vender y modos --- */
    'Modo Traductor': 'Translator mode',
    'Modo Digital': 'Digital mode',
    'Modo Simulador': 'Simulator mode',
    'Modo Circuitos': 'Circuits mode',
    'Modo Plantillas': 'Templates mode',
    'Para empezar:': 'To get started:',
    'Por qué breadwire': 'Why breadwire',
    'Del papel a la protoboard, sin adivinar.': 'From paper to breadboard, no guesswork.',
    'Cuatro herramientas que hablan el mismo idioma: el del circuito que tienes delante.': 'Four tools that speak the same language: the circuit in front of you.',
    'Dibujas el esquema. Te lo devolvemos montado.': 'You draw the schematic. We hand it back built.',
    'breadwire coloca cada pieza en la protoboard, reparte los rieles y tiende los cables sin cruces. Después te guía, paso a paso, para montarlo de verdad.': 'breadwire places every part on the breadboard, assigns the rails and lays the wires without crossings. Then it guides you, step by step, to build it for real.',
    'De la tabla de verdad a chips reales.': 'From the truth table to real chips.',
    'Escribe la tabla o la expresión: breadwire saca la mínima, dibuja las compuertas y lo monta con integrados 74xx, con el patillaje de su hoja de datos.': 'Type the table or the expression: breadwire finds the minimal form, draws the gates and builds it with 74xx chips, with the pinout from their datasheet.',
    'Mira la corriente antes de encender nada.': 'See the current before you switch anything on.',
    'Tensiones y corrientes de cada pieza, la corriente moviéndose por los cables y los instrumentos de un laboratorio: polímetro, generador y osciloscopio.': 'Voltages and currents of every part, the current moving through the wires and the instruments of a lab: multimeter, function generator and oscilloscope.',
    'Circuitos 1 y 2, resueltos y explicados.': 'Circuits 1 and 2, solved and explained.',
    'Continua y alterna con fasores: la tensión, la corriente, la impedancia y la potencia de cada pieza, en rectangular y en polar, con el diagrama fasorial al lado.': 'DC and AC with phasors: the voltage, current, impedance and power of every part, in rectangular and polar form, with the phasor diagram alongside.',
    'breadwire en cifras': 'breadwire in numbers',
    'entornos en una sola web': 'environments in a single website',
    'integrados con su hoja de datos': 'chips with their datasheet',
    'idiomas: español, inglés y japonés': 'languages: Spanish, English and Japanese',
    'instalaciones: funciona en el navegador': 'installs: it runs in the browser',

    /* --- portada 27 oct (3) --- */
    'Los entornos': 'The environments',

    /* --- portada 27 oct (4): recorrido --- */
    'Aprender y enseñar': 'Learn and teach',
    'Empieza con algo que ya funciona.': 'Start with something that already works.',
    'Lista para el aula.': 'Ready for the classroom.',
    'Dibuja como en el cuaderno': 'Draw it like in your notebook',
    'La revisión avisa de lo que falta': 'The check tells you what\'s missing',
    'Cada pieza en su agujero': 'Every part in its hole',
    'Rieles y cables sin cruces': 'Rails and wires without crossings',
    'Gira la placa en 3D': 'Turn the board in 3D',
    'La polaridad, marcada': 'Polarity, marked',
    'La tabla de verdad': 'The truth table',
    'La expresión mínima, al momento': 'The minimal expression, instantly',
    'Te avisa si algo no cuadra': 'It tells you if something doesn\'t add up',
    'Las compuertas se dibujan solas': 'The gates draw themselves',
    'Compuertas, entradas y salidas': 'Gates, inputs and outputs',
    'Elige el integrado: 74LS00, 74LS08…': 'Pick the chip: 74LS00, 74LS08…',
    'Integrados 74xx reales en la placa': 'Real 74xx chips on the board',
    'Cada chip con su patillaje': 'Every chip with its pinout',
    'El esquema, sincronizado': 'The schematic, in sync',
    'Tensión y corriente de cada pieza': 'Voltage and current of every part',
    'La corriente se mueve por el cable': 'The current moves along the wire',
    'La tensión de cada nodo': 'The voltage at each node',
    'El mismo circuito, montado': 'The same circuit, built',
    'El LED se enciende de verdad': 'The LED really lights up',
    'Osciloscopio de dos canales': 'Two-channel oscilloscope',
    'La carga de un condensador': 'A capacitor charging',
    'R, L, C o una impedancia Z = R + jX': 'R, L, C or an impedance Z = R + jX',
    'Fuente de alterna con su fasor': 'AC source with its phasor',
    'V, I, Z y S de cada pieza': 'V, I, Z and S of every part',
    'El diagrama fasorial': 'The phasor diagram',
    'Enciende o apaga cada fasor': 'Turn each phasor on or off',
    'La impedancia de un elemento': 'The impedance of an element',
    'Thévenin desde cualquier pieza': 'Thévenin from any part',

    /* --- portada 27 oct (5): seriedad y entrada --- */
    'Comprueba antes de montar': 'Check before you build',
    'Cada montaje se verifica red por red, la lógica se minimiza de forma exacta y el patillaje sale de la hoja de datos.': 'Every build is verified net by net, logic is minimised exactly and pinouts come from the datasheet.',
    'Del aula al banco': 'From classroom to workbench',
    'Lo que dibujas en clase es lo que montas en la mesa: las mismas piezas, los mismos agujeros, los mismos valores.': 'What you draw in class is what you build on the bench: the same parts, the same holes, the same values.',
    'Sin instalar, sin cuenta': 'No install, no account',
    'Funciona en el navegador, también sin conexión, en español, inglés y japonés.': 'It runs in the browser, offline too, in Spanish, English and Japanese.',
    'Electrónica, del esquema a la protoboard.': 'Electronics, from schematic to breadboard.',
    'Pie de página': 'Footer',
    'Aprender': 'Learn',
    'Legal': 'Legal',
    '© 2026 breadwire · versión beta': '© 2026 breadwire · beta version',
    'El banco de trabajo de electrónica en tu navegador.': 'The electronics workbench in your browser.',
    'Del esquema a la protoboard, montada y cableada.': 'From schematic to breadboard, built and wired.',
    'De la tabla de verdad a los chips 74xx.': 'From the truth table to 74xx chips.',
    'Tensiones, corrientes y osciloscopio.': 'Voltages, currents and oscilloscope.',
    'Fasores, impedancias y Thévenin.': 'Phasors, impedances and Thevenin equivalents.',

    /* --- portada 28 oct: a nivel de referencia --- */
    'breadwire, portada': 'breadwire, home',
    'Secciones de la portada': 'Home page sections',
    'breadwire, arriba': 'breadwire, back to top',
    'Cómo funciona': 'How it works',
    'Especificaciones': 'Specifications',
    'Colegios': 'Schools',
    'Banco de trabajo de electrónica': 'Electronics workbench',
    'Diseña, simula y monta circuitos en el navegador.': 'Design, simulate and build circuits in the browser.',
    'Cuatro entornos en una sola web para el esquema, la lógica digital, la simulación y el análisis en alterna.': 'Four environments in one website for schematics, digital logic, simulation and AC analysis.',
    'Demostración del producto': 'Product demo',
    'Pausar el recorrido': 'Pause the tour',
    'Seguir el recorrido': 'Resume the tour',
    '¡Hola! Pulsa una pestaña para ver otro entorno.': 'Hi! Click a tab to see another environment.',
    'Montaje 3D de una pila, una resistencia y un LED, generado a partir del esquema.': '3D build of a battery, a resistor and an LED, generated from the schematic.',
    'Protoboard 3D con los integrados 74LS08 y 74LS32 y un Arduino Uno, junto al esquema sincronizado y la comprobación fila por fila.': '3D breadboard with 74LS08 and 74LS32 chips and an Arduino Uno, next to the synchronised schematic and the row-by-row check.',
    'Osciloscopio de dos canales con la curva de carga de un condensador.': 'Two-channel oscilloscope showing a capacitor\'s charging curve.',
    'Diagrama fasorial de un RLC serie a 60 Hz con tensiones, corrientes, impedancia y potencia.': 'Phasor diagram of a series RLC at 60 Hz with voltages, currents, impedance and power.',
    'Captura real': 'Real screenshot',
    '· Captura real': '· Real screenshot',
    'Verificado': 'Verified',
    'Medido': 'Measured',
    'Resuelto': 'Solved',
    'Cuatro entornos, un solo banco de trabajo.': 'Four environments, one workbench.',
    'Elige por dónde empezar: montar un esquema, diseñar desde la lógica, medir un circuito o resolverlo en alterna.': 'Choose where to start: build a schematic, design from logic, measure a circuit or solve it in AC.',
    'Del esquema a la protoboard real, con guía de montaje en 2D y 3D.': 'From schematic to a real breadboard, with a 2D and 3D build guide.',
    'Ver cómo funciona': 'See how it works',
    'De la tabla de verdad a integrados 74xx en la protoboard, con Arduino Uno.': 'From the truth table to 74xx chips on the breadboard, with Arduino Uno.',
    'Tensión y corriente de cada pieza, polímetro y osciloscopio.': 'Voltage and current of every part, multimeter and oscilloscope.',
    'CC y CA con fasores, potencia compleja, Thévenin y Bode.': 'DC and AC with phasors, complex power, Thevenin and Bode.',
    'Del circuito al resultado, en tres pasos.': 'From circuit to result, in three steps.',
    'Capturas reales de cada entorno, en el orden en que se usa.': 'Real screenshots of each environment, in the order you use it.',
    'Dibujas el esquema; breadwire lo monta en la protoboard.': 'You draw the schematic; breadwire builds it on the breadboard.',
    'Revisión eléctrica del esquema mientras dibujas, por ejemplo un LED sin resistencia que lo limite.': 'Electrical check of the schematic as you draw, for example an LED with no current-limiting resistor.',
    'Comprueba cada red del montaje, en una o varias protoboards.': 'Checks every net of the build, on one or several breadboards.',
    'Guía de montaje paso a paso con la polaridad marcada, también en PDF.': 'Step-by-step build guide with polarity marked, also as a PDF.',
    'Exporta a SPICE, KiCad y Wokwi, con lista de materiales.': 'Exports to SPICE, KiCad and Wokwi, with a bill of materials.',
    'De la tabla de verdad a integrados 74xx reales.': 'From the truth table to real 74xx chips.',
    'Expresión mínima exacta con Quine–McCluskey; avisa cuando la forma es aproximada.': 'Exact minimal expression with Quine–McCluskey; it warns when the form is approximate.',
    'Cuatro implementaciones: suma de productos, producto de sumas, sólo 2 entradas y sólo NAND.': 'Four implementations: sum of products, product of sums, 2-input only and NAND only.',
    'Monta con integrados de la serie 74 y comprueba el montaje fila por fila contra la tabla.': 'Builds with 74-series chips and checks the build row by row against the table.',
    'Arduino Uno con IDE en C++, bloques y depurador paso a paso; exporta a VHDL.': 'Arduino Uno with a C++ IDE, blocks and a step-by-step debugger; exports to VHDL.',
    'Ver las plantillas digitales': 'See the digital templates',
    'Mide el circuito como en el laboratorio.': 'Measure the circuit as in the lab.',
    'Resuelve en continua y en transitorio: tensión y corriente de cada pieza.': 'Solves DC and transient: voltage and current of every part.',
    'Polímetro, generador de funciones y osciloscopio de dos canales.': 'Multimeter, function generator and two-channel oscilloscope.',
    'La corriente se ve moverse por cada cable.': 'You can see the current moving through every wire.',
    'Avisa cuando una pieza supera su hoja de datos.': 'It warns when a part exceeds its datasheet.',
    'Resuelve en continua y en alterna, con fasores.': 'Solve in DC and AC, with phasors.',
    'Fasores en forma rectangular y polar: V, I, Z y S de cada pieza.': 'Phasors in rectangular and polar form: V, I, Z and S of every part.',
    'Thévenin y Norton desde cualquier pieza.': 'Thevenin and Norton equivalents from any part.',
    'Diagrama fasorial, diagrama de Bode y calculadora de fasores.': 'Phasor diagram, Bode plot and phasor calculator.',
    'Lo que hace, con cifras que se pueden comprobar.': 'What it does, with figures you can check.',
    'Cada dato de esta ficha sale del código de breadwire y de sus pruebas automáticas.': 'Every figure on this sheet comes from breadwire\'s code and its automated tests.',
    'Formato del proyecto (JSON Schema)': 'Project format (JSON Schema)',
    'El patillaje del 7477 todavía no está verificado contra su hoja de datos.': 'The 7477 pinout is not yet verified against its datasheet.',
    'Cifras medidas el 27 de octubre de 2026; se vuelven a medir en cada versión.': 'Figures measured on 27 October 2026; they are re-measured for every version.',
    'Diseño y montaje': 'Design and build',
    '2D y 3D, en una o varias placas, con guía paso a paso y la polaridad marcada. La guía también sale en PDF A4, una página por paso.': '2D and 3D, on one or several boards, with a step-by-step guide and polarity marked. The guide also comes out as an A4 PDF, one page per step.',
    'Verificación física': 'Physical verification',
    'Cada montaje se comprueba red por red: cortos, huecos repetidos y patas repartidas entre dos placas.': 'Every build is checked net by net: shorts, reused holes and pins split across two boards.',
    'Árbol mínimo con distancias reales: en el medidor de desfase (2×2 placas) pasó de 64 a 56 cables y de 1 703 a 644 de longitud total.': 'Minimum spanning tree with real distances: on the phase meter (2×2 boards) it went from 64 to 56 wires and from 1,703 to 644 total length.',
    'Lógica digital': 'Digital logic',
    'Minimización exacta (Quine–McCluskey y Petrick) hasta 9 variables y 7 salidas; por encima de 6 variables, si la función es densa, se marca como forma aproximada. Cuatro implementaciones: suma de productos, producto de sumas, sólo 2 entradas y sólo NAND.': 'Exact minimisation (Quine–McCluskey and Petrick) up to 9 variables and 7 outputs; above 6 variables, if the function is dense, it is marked as an approximate form. Four implementations: sum of products, product of sums, 2-input only and NAND only.',
    '119 piezas: 118 integrados de la serie 74, del 7400 al 747266 (con el 74HC595), y una PLA. Patillaje y símbolo contrastados con la hoja de datos en pruebas automáticas.': '119 parts: 118 74-series chips, from the 7400 to the 747266 (including the 74HC595), and a PLA. Pinout and symbol checked against the datasheet in automated tests.',
    'Microcontrolador': 'Microcontroller',
    'Arduino Uno (ATmega328P) en la placa: compilador propio de C++ con errores por línea, monitor serie, trazador, bloques (Blockly) y depurador con pausa, paso a paso y puntos de ruptura.': 'Arduino Uno (ATmega328P) on the board: own C++ compiler with per-line errors, serial monitor, plotter, blocks (Blockly) and a debugger with pause, single step and breakpoints.',
    'Simulación y análisis': 'Simulation and analysis',
    'Simulación': 'Simulation',
    'Punto de operación en continua y análisis transitorio. Fuentes de tensión y de corriente, generador de funciones, resistencia, condensador, bobina, diodo (modelo de Shockley), LED e interruptor.': 'DC operating point and transient analysis. Voltage and current sources, function generator, resistor, capacitor, inductor, diode (Shockley model), LED and switch.',
    'Instrumentos': 'Instruments',
    'Polímetro y osciloscopio de dos canales. La corriente se ve moverse por cada cable.': 'Multimeter and two-channel oscilloscope. You can see the current moving through every wire.',
    'Límites de la hoja de datos': 'Datasheet limits',
    'Ámbar al pasar el valor recomendado; anillo rojo y humo al pasar el máximo absoluto.': 'Amber when the recommended value is exceeded; a red ring and smoke past the absolute maximum.',
    'CC y CA con fasores en forma rectangular y polar, impedancias, Thévenin y Norton, potencia compleja, factor de potencia y diagrama de Bode.': 'DC and AC with phasors in rectangular and polar form, impedances, Thevenin and Norton, complex power, power factor and Bode plot.',
    'Validación': 'Validation',
    'Filtro RC: corte calculado de 1 591,3 Hz frente a 1 591,5 Hz teóricos. RLC: ancho de banda de 31,8 Hz (R/2πL).': 'RC filter: computed cutoff of 1,591.3 Hz against a theoretical 1,591.5 Hz. RLC: 31.8 Hz bandwidth (R/2πL).',
    'Plataforma y formatos': 'Platform and formats',
    'Exportación': 'Export',
    'SPICE (.cir), KiCad (.net), Wokwi (diagram.json) y VHDL (.vhd); PDF A4, PNG, SVG y CSV de la tabla de verdad y de la lista de materiales.': 'SPICE (.cir), KiCad (.net), Wokwi (diagram.json) and VHDL (.vhd); A4 PDF, PNG, SVG and CSV of the truth table and the bill of materials.',
    'Revisión de diseño': 'Design review',
    'Revisión eléctrica (ERC) con 14 códigos, lista de materiales y lista de la compra.': 'Electrical rule check (ERC) with 14 codes, bill of materials and shopping list.',
    'Archivo .breadwire.json con su JSON Schema publicado, versiones guardadas y enlace para compartir sin nube.': '.breadwire.json file with its published JSON Schema, saved versions and a share link with no cloud.',
    'Plataforma': 'Platform',
    'Aplicación web instalable (PWA). three.js, Blockly y las tipografías se sirven desde el propio sitio, sin CDN.': 'Installable web app (PWA). three.js, Blockly and the fonts are served from the site itself, with no CDN.',
    'Idiomas': 'Languages',
    'Español, inglés y japonés.': 'Spanish, English and Japanese.',
    'Calidad': 'Quality',
    'Más de 2 000 comprobaciones automáticas, en integración continua (GitHub Actions).': 'More than 2,000 automated checks, in continuous integration (GitHub Actions).',
    'Versión': 'Version',
    '1.0.0-beta.5. Es una beta: puede tener errores.': '1.0.0-beta.5. It is a beta: it may have bugs.',
    'Una lección guiada, 22 plantillas por nivel y 10 retos que se corrigen solos.': 'One guided lesson, 22 templates by level and 10 self-grading challenges.',
    'Lección guiada': 'Guided lesson',
    '01 · Calcula': '01 · Calculate',
    'V = I·R en cada resistencia del divisor.': 'V = I·R on each resistor of the divider.',
    '02 · Mide': '02 · Measure',
    'El polímetro en el punto medio marca la mitad de la pila.': 'The multimeter at the midpoint reads half the battery.',
    '03 · Monta': '03 · Build',
    'La protoboard y su guía, para hacerlo de verdad.': 'The breadboard and its guide, to do it for real.',
    'Proyectos listos de los cuatro entornos, ordenados por nivel.': 'Ready-made projects from the four environments, sorted by level.',
    '2 del Traductor · 4 digitales · 8 del Simulador · 8 de Análisis': '2 Translator · 4 digital · 8 Simulator · 8 Analysis',
    'Diez ejercicios que se corrigen solos, para practicar en clase o en casa.': 'Ten self-grading exercises, to practise in class or at home.',
    'Ver los retos': 'See the challenges',
    'Analítica sin cookies': 'Cookie-free analytics',
    'La analítica es opcional, no usa cookies y nunca envía datos personales.': 'Analytics are optional, use no cookies and never send personal data.',
    'Ver la lección guiada': 'See the guided lesson',
    'Ver las lecciones guiadas': 'See the guided lessons',
    'Escribir para un centro': 'Write on behalf of a school',
    'Qué entorno usar en cada asignatura': 'Which environment to use in each subject',
    'Circuitos eléctricos': 'Electric circuits',
    'Análisis de circuitos · CC y CA, fasores, potencia y Thévenin': 'Circuit analysis · DC and AC, phasors, power and Thevenin',
    'Sistemas digitales': 'Digital systems',
    'Electrónica digital · lógica combinacional, integrados 74xx y Arduino': 'Digital electronics · combinational logic, 74xx chips and Arduino',
    'Laboratorio de electrónica': 'Electronics lab',
    'Simulador de circuitos · polímetro, osciloscopio y transitorios': 'Circuit simulator · multimeter, oscilloscope and transients',
    'Taller y montaje': 'Workshop and assembly',
    'Traductor de esquemático · del esquema a la protoboard, con guía': 'Schematic translator · from schematic to breadboard, with a guide',
    '¿Listo para montar tu primer circuito?': 'Ready to build your first circuit?',
    'breadwire está en beta: si algo falla, cuéntanoslo.': 'breadwire is in beta: if something breaks, let us know.',
    'Ver un circuito montado en 3D': 'See a circuit built in 3D',
    'Elige un entorno': 'Choose an environment',
    'Plantillas y retos': 'Templates and challenges',
    'Proyectos listos y retos con corrección': 'Ready-made projects and graded challenges',
    'Un LED montado en 3D': 'An LED built in 3D',
    'breadwire es un banco de trabajo de electrónica que funciona en el navegador. Reúne cuatro entornos: el Traductor de esquemático, Electrónica digital, el Simulador de circuitos y Análisis de circuitos.': 'breadwire is an electronics workbench that runs in the browser. It brings together four environments: the Schematic translator, Digital electronics, the Circuit simulator and Circuit analysis.',
    'Es una versión beta, en desarrollo activo: puede tener errores.': 'It is a beta version in active development: it may have bugs.',
    'Dónde se guarda tu trabajo': 'Where your work is saved',
    'En este navegador. La cuenta en la nube es opcional.': 'In this browser. The cloud account is optional.',
    'Formato': 'Format',
    'Proyecto .breadwire.json con su JSON Schema publicado.': '.breadwire.json project with its published JSON Schema.',
    'breadwire — banco de trabajo de electrónica en el navegador': 'breadwire — the electronics workbench in your browser',
    'Dibuja un esquema y míralo montado en una protoboard real. Simula, analiza en alterna y pasa de la tabla de verdad a integrados 74xx.': 'Draw a schematic and see it built on a real breadboard. Simulate, analyse in AC and go from the truth table to 74xx chips.',
    'Empieza ahora': 'Start now',
    'Empezar sin cuenta': 'Start without an account',
    'Sin cuenta, tu trabajo se guarda en este navegador.': 'Without an account, your work is saved in this browser.',
    'Los cuatro entornos': 'The four environments',

    /* --- portada 28 oct: arreglos de la revisión --- */
    'Los entornos que ya hayas abierto siguen funcionando sin internet, y se puede instalar como aplicación.': 'The environments you have already opened keep working without internet, and it can be installed as an app.',
    'Sin cuenta, los circuitos se guardan en el propio navegador. Si usas el asistente, tu pregunta y el circuito se envían a un proveedor de IA para responder. Sin anuncios.': 'Without an account, circuits are saved in the browser itself. If you use the assistant, your question and the circuit are sent to an AI provider to answer. No ads.',
    'Revisión eléctrica (ERC): LED sin resistencia, patas sueltas, polaridad, integrados sin alimentación y más; lista de materiales y lista de la compra.': 'Electrical rule check (ERC): LED without a resistor, loose pins, polarity, unpowered chips and more; bill of materials and shopping list.',
    'En el Traductor y en Electrónica digital: archivo .breadwire.json con su JSON Schema publicado, versiones guardadas y enlace para compartir sin nube.': 'In the Translator and Digital electronics: .breadwire.json file with its published JSON Schema, saved versions and a share link with no cloud.',
    'Árbol mínimo con distancias reales: en el medidor de desfase (2×2 placas) pasó de 64 a 56 cables.': 'Minimum spanning tree with real distances: on the phase meter (2×2 boards) it went from 64 to 56 wires.',
    '119 piezas: 118 integrados de la serie 74, del 7400 al 747266 (con el 74HC595), y una PLA. Patillaje y símbolo contrastados con la hoja de datos.': '119 parts: 118 74-series chips, from the 7400 to the 747266 (including the 74HC595), and a PLA. Pinout and symbol checked against the datasheet.',
    'Lecciones guiadas, {n} plantillas ordenadas por nivel y {m} retos que se corrigen solos.': 'Guided lessons, {n} templates sorted by level and {m} self-grading challenges.',
    'Empieza aquí': 'Start here',
    'Proyectos hechos de los cuatro entornos. Abrir uno sustituye lo que tengas en ese entorno.': 'Ready-made projects from the four environments. Opening one replaces what you have in that environment.',
    '¿Sabías que puedes analizar circuitos de corriente alterna con fasores?': 'Did you know you can analyse AC circuits with phasors?',
    'Pulsa una tarjeta de abajo y te enseño cómo se usa.': 'Click a card below and I\'ll show you how it works.',
    '¡Hola!': 'Hi!',
    /* Análisis · bobinas acopladas (fase 5 · bloque 8 del temario) */
    'Pon otra bobina en la hoja para poder acoplarlas.': 'Place another coil on the sheet to couple them.',
    'Sin acoplar': 'Not coupled',
    'Acoplada con': 'Coupled with',
    'Acoplamiento k (0 a 1)': 'Coupling k (0 to 1)',
    'Punto en la pata 1': 'Dot on pin 1',
    'los dos puntos en la misma pata suman; en patas distintas restan': 'both dots on the same pin add; on different pins they subtract',
    'el acoplamiento no puede pasar de k = 1: se ha limitado': 'coupling cannot exceed k = 1: it has been clamped',
    'Solo hay un Arduino en la placa: no hay nada que elegir': 'There is only one Arduino on the board: there is nothing to choose',
    'Cargando los proyectos…': 'Loading your projects…',
    'Entendido': 'Got it',
    'Se carga y se descarga': 'It charges and discharges',
    'Se opone a los cambios de corriente': 'It opposes changes in current',
    '. Si el responsable del sitio la activa, se hace sin cookies y sin identificarte: sólo cuenta que se abrió un entorno, que se hizo una traducción, que se abrió una plantilla o un reto, que se usó el asistente y que se exportó un proyecto. No se envía el contenido de tus circuitos.': ' . If the site owner turns it on, it runs without cookies and without identifying you: it only records that an environment was opened, that a translation was made, that a template or a challenge was opened, that the assistant was used and that a project was exported. The content of your circuits is never sent.',
    '✓ Se cumple el balance: lo que entregan las fuentes es lo que absorben los demás.': '✓ The balance holds: what the sources deliver is what everything else absorbs.',
    'Acento #2A9D8F': 'Accent #2A9D8F',
    'Acento #4361EE': 'Accent #4361EE',
    'Acento #4CC9F0': 'Accent #4CC9F0',
    'Acento #52B788': 'Accent #52B788',
    'Acento #7209B7': 'Accent #7209B7',
    'Acento #94A3B8': 'Accent #94A3B8',
    'Acento #E63946': 'Accent #E63946',
    'Acento #F72585': 'Accent #F72585',
    'Acento #FF6B35': 'Accent #FF6B35',
    'Acento #FFC83D': 'Accent #FFC83D',
    'Amarillo (×10k)': 'Yellow (×10k)',
    'Análisis nodal con fasores cuando las fuentes no están en fase.': 'Nodal analysis with phasors when the sources are not in phase.',
    'apagada por defecto': 'off by default',
    'Asistente': 'Assistant',
    'Azul (×1M)': 'Blue (×1M)',
    'BCD a 7 segmentos': 'BCD to 7 segments',
    'Blanco (×1G)': 'White (×1G)',
    'Buzzer': 'Buzzer',
    'CA · Corrección del factor de potencia': 'AC · Power factor correction',
    'CA · Dos fuentes de alterna desfasadas': 'AC · Two out-of-phase AC sources',
    'CA · Filtro RC a su frecuencia de corte': 'AC · RC filter at its cutoff frequency',
    'CA · RLC serie a 60 Hz': 'AC · Series RLC at 60 Hz',
    'Cada LED con su resistencia: la corriente se reparte entre las dos ramas.': 'Each LED with its own resistor: the current splits between the two branches.',
    'Capacitor': 'Capacitor',
    'Carga de un condensador': 'Charging a capacitor',
    'Carga de un condensador (RC)': 'Charging a capacitor (RC)',
    'CC · Divisor de corriente': 'DC · Current divider',
    'CC · Divisor de tensión': 'DC · Voltage divider',
    'CC · Dos mallas, dos fuentes': 'DC · Two meshes, two sources',
    'CC · Equivalente de Thévenin': 'DC · Thévenin equivalent',
    'columnas · tablero vacío.': 'columns · empty board.',
    'Cómo se reparten la tensión y la corriente; compruébalo con el polímetro.': 'How voltage and current are shared out; check it with the multimeter.',
    'Corriente en un LED': 'Current through an LED',
    'Corrientes de malla y tensiones de nodo en continua, con el balance de potencias.': 'Mesh currents and node voltages in DC, with the power balance.',
    'De 0 a 9 en siete salidas (a…g); de 10 a 15, apagado.': '0 to 9 on seven outputs (a…g); from 10 to 15, blank.',
    'Del generador de funciones a la señal rectificada, con los dos canales del osciloscopio.': 'From the function generator to the rectified signal, with both oscilloscope channels.',
    'Descargar .ino': 'Download .ino',
    'Detector de mayoría de 3': 'Majority-of-3 detector',
    'Dibujar los cables del montaje en 3D. Apagado se ven las piezas y la placa, sin cables': 'Draw the 3D assembly wiring. Off, you see the parts and the board, with no wires',
    'Diseño': 'Design',
    'Divisor de tensión con el polímetro': 'Voltage divider with the multimeter',
    'Divisor de tensión en CC': 'DC voltage divider',
    'Dorado (×0.1)': 'Gold (×0.1)',
    'Dos resistencias en serie y la tensión del medio, cableadas en la protoboard 2D.': 'Two resistors in series and the voltage between them, wired on the 2D breadboard.',
    'Dos resistencias iguales y la mitad de la tensión en el punto medio.': 'Two equal resistors and half the voltage at the midpoint.',
    'El primer circuito: pila, resistencia y LED, montado en la protoboard 3D con su guía.': 'The first circuit: battery, resistor and LED, built on the 3D breadboard with its guide.',
    'Filtro RC en su frecuencia de corte': 'RC filter at its cutoff frequency',
    'Filtro RC paso bajo': 'RC low-pass filter',
    'Generador de funciones': 'Function generator',
    'Gráfica del monitor serie': 'Serial monitor plot',
    'Gráfico': 'Plot',
    'Gris (×100M)': 'Grey (×100M)',
    'Impedancia, desfase entre tensión y corriente y triángulo de potencias a 60 Hz.': 'Impedance, voltage–current phase shift and power triangle at 60 Hz.',
    'Imprime números separados por comas (Serial.println(a + String(",") + b)) y aparecerán aquí como gráfica.': 'Print numbers separated by commas (Serial.println(a + String(",") + b)) and they will show up here as a plot.',
    'Inductor': 'Inductor',
    'La caída de unos 0,7 V del diodo y la corriente que deja pasar.': 'The diode\'s drop of about 0.7 V and the current it lets through.',
    'La curva de carga RC en el osciloscopio y la constante de tiempo.': 'The RC charging curve on the oscilloscope and the time constant.',
    'La ley de Ohm, de la teoría a la placa': 'Ohm\'s law, from theory to the board',
    'La más corta: una 7408, dos interruptores y un LED.': 'The shortest one: a 7408, two switches and an LED.',
    'La medición de uso está': 'Usage measurement is',
    'La salida vale 0,707 de la entrada y va 45° atrasada; con el diagrama de Bode.': 'The output is 0.707 of the input and lags by 45°; with the Bode plot.',
    'La señal del generador antes y después del filtro, en los dos canales del osciloscopio.': 'The generator signal before and after the filter, on both oscilloscope channels.',
    'Marrón (×10)': 'Brown (×10)',
    'Mide la corriente y la tensión del LED y mira cómo corre la corriente por los cables.': 'Measure the LED\'s current and voltage and watch the current run along the wires.',
    'Mide tensión, corriente o resistencia': 'Measure voltage, current or resistance',
    'Naranja (×1k)': 'Orange (×1k)',
    'Negro (×1)': 'Black (×1)',
    'Onda cuadrada con R1, R2 y C': 'Square wave with R1, R2 and C',
    'Paso 0 de 0': 'Step 0 of 0',
    'PLA 4x8x4 · Matriz lógica programable de 4 entradas, 8 términos y 4 salidas': 'PLA 4x8x4 · Programmable logic array with 4 inputs, 8 terms and 4 outputs',
    'Plateado (×0.01)': 'Silver (×0.01)',
    'Polímetro': 'Multimeter',
    'Puerta AND de 2 entradas': '2-input AND gate',
    'Rectificador de media onda': 'Half-wave rectifier',
    'Resuelto en 6 iteraciones · 3 nodos': 'Solved in 6 iterations · 3 nodes',
    'Revisión': 'Review',
    'Revisión del diseño, materiales y exportar': 'Design review, materials and export',
    'RLC serie con fasores': 'Series RLC with phasors',
    'Rojo (×100)': 'Red (×100)',
    'Semisumador de 2 bits': '2-bit half adder',
    'Seno, cuadrada o triangular': 'Sine, square or triangle',
    'Sin errores': 'No errors',
    'Suma y acarreo: media 7486 y media 7408 en el mismo integrado.': 'Sum and carry: half a 7486 and half a 7408 in the same chip.',
    'Tensiones de nodo, corrientes y potencias de cada pieza, con el balance.': 'Node voltages, currents and powers of every part, with the balance.',
    'Un motor de fp 0,8 y el condensador que lo acerca a 1.': 'A motor with pf 0.8 and the capacitor that brings it closer to 1.',
    'Una fuente de corriente y dos resistencias en paralelo: cómo se reparte.': 'A current source and two resistors in parallel: how it splits.',
    'Vale 1 cuando al menos dos entradas están a 1. Un 7408 y un 7432.': 'It is 1 when at least two inputs are 1. A 7408 and a 7432.',
    'Ver el montaje en 2D →': 'See the 2D assembly →',
    'Ver las tensiones en el tiempo con dos canales': 'See the voltages over time with two channels',
    'Verde (×100k)': 'Green (×100k)',
    'Violeta (×10M)': 'Violet (×10M)',
    'Vista del monitor': 'Monitor view',
    'Vista del sketch': 'Sketch view',
    'Vth y Rth vistos desde la carga, y la resistencia de máxima potencia.': 'Vth and Rth seen from the load, and the maximum-power resistance.',
    'Salida de la fila 0': 'Row 0 output',
    'Salida de la fila 1': 'Row 1 output',
    'Salida de la fila 2': 'Row 2 output',
    'Salida de la fila 3': 'Row 3 output',
    'Salida de la fila 4': 'Row 4 output',
    'Salida de la fila 5': 'Row 5 output',
    'Salida de la fila 6': 'Row 6 output',
    'Salida de la fila 7': 'Row 7 output',

    /* --- V1.20 · la página 404 (404.html) --- */
    'No encontramos esa página': 'We could not find that page',
    'Puede que el enlace esté mal escrito o que la página se haya movido.': 'The link may be misspelled, or the page may have moved.',
  /* --- clase.html · el paquete de clase (V6.11) --- */
    'Crear un paquete de clase':
      'Create a class pack',
    'Elige los retos y escribe lo que tienen que hacer. Se descarga un archivo que tus alumnos abren; no hace falta cuenta ni conexión.':
      'Pick the challenges and write what your students have to do. It downloads a file they open; no account or connection needed.',
    'Título de la clase':
      'Class title',
    '3.º B · Electrónica':
      '3rd B · Electronics',
    'Profesor':
      'Teacher',
    'Instrucciones':
      'Instructions',
    'Descargar el paquete':
      'Download the pack',
    'Abrir un paquete':
      'Open a pack',
    'Abre el archivo que te ha dado tu profesor. Verás las tareas y podrás entregar lo que lleves hecho.':
      'Open the file your teacher gave you. You will see the tasks and can hand in what you have done.',
    'El archivo de la clase':
      'The class file',
    'Tu nombre':
      'Your name',
    'Descargar mi resultado':
      'Download my result',
    'La hoja del profesor':
      'The teacher sheet',
    'Suelta aquí los resultados que te han entregado. Se corrigen solos y se descargan en un CSV.':
      'Drop the results you have been given here. They are marked automatically and downloaded as a CSV.',
    'Los resultados':
      'The results',
    'Descargar el CSV':
      'Download the CSV',
    '{n} de {m} retos elegidos':
      '{n} of {m} challenges chosen',
    'Ningún reto elegido':
      'No challenges chosen',
    'Elige al menos un reto.':
      'Choose at least one challenge.',
    'El paquete se ha descargado: {name}.':
      'The pack has been downloaded: {name}.',
    'hecho':
      'done',
    '{id} (no está en esta versión)':
      '{id} (not in this version)',
    'Profesor: {name}':
      'Teacher: {name}',
    '{n} de los retos del paquete no están en esta versión de breadwire.':
      '{n} of the pack challenges are not in this version of breadwire.',
    'El archivo no es un JSON válido.':
      'The file is not valid JSON.',
    'Ese archivo no es un paquete de clase.':
      'That file is not a class pack.',
    'El paquete es de otra versión de breadwire.':
      'The pack is from another version of breadwire.',
    'El paquete no tiene retos.':
      'The pack has no challenges.',
    'Escribe tu nombre para entregar.':
      'Write your name to hand in.',
    'Tu resultado se ha descargado: {name}.':
      'Your result has been downloaded: {name}.',
    'No hay resultados que se puedan leer.':
      'There are no results that can be read.',
    'Alumno':
      'Student',
    'Aciertos':
      'Correct',
    'Sí':
      'Yes',
    'No':
      'No',
    'Total':
      'Total',
    'sin nombre':
      'no name',
    'Resultados de {n} alumnos.':
      'Results from {n} students.',
    'La hoja se ha descargado: {name}.':
      'The sheet has been downloaded: {name}.',
    'Paquete de clase':
      'Class pack',
  },
  es: {},
  /* El japonés vive en su propio módulo: es el diccionario más largo y
     así `i18n.js` no se convierte en un muro de mil líneas. */
  ja: JA
};

/* El español es el idioma fuente: su diccionario es la identidad. */
Object.keys(DICT.en).forEach(k => { DICT.es[k] = k; });

/* ---------- Estado ---------- */
/* El idioma se lee del almacenamiento la primera vez que hace falta, no
   al cargar el módulo: así `t()` da la respuesta correcta aunque se use
   desde el cuerpo de otro módulo, antes de `initI18n()`. */
let current = null;

function readLang() {
  try {
    const v = localStorage.getItem(KEY);
    if (v && DICT[v]) return v;
  } catch (_) { /* sin almacenamiento: idioma por defecto */ }
  return DEFAULT_LANG;
}

function ensure() {
  if (current === null) current = readLang();
  return current;
}

export function lang() { return ensure(); }

/* ---------- Patrones de las claves con marcadores ----------
   Las claves que llevan `{algo}` valen como plantilla: se convierten en
   una expresión regular que reconoce la frase ya montada. Se ordenan de
   más específica (más texto literal) a menos, para que una clave general
   no se coma a otra más concreta. */
const PATTERNS = {};

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function patternsFor(langId) {
  if (PATTERNS[langId]) return PATTERNS[langId];
  const table = DICT[langId] || {};
  const out = [];
  Object.keys(table).forEach(key => {
    if (key.indexOf('{') < 0) return;
    const names = [];
    const trozos = [];          // los literales que quedan entre huecos
    let src = '', last = 0, m;
    const re = /\{(\w+)\}/g;
    while ((m = re.exec(key))) {
      const trozo = key.slice(last, m.index);
      trozos.push(trozo);
      src += escapeRe(trozo) + '(.+?)';
      names.push(m[1]);
      last = m.index + m[0].length;
    }
    const cola = key.slice(last);
    trozos.push(cola);
    src += escapeRe(cola);
    /* El trozo literal más largo es un **filtro**: si el texto no lo
       contiene, la expresión regular no puede casar. Comprobarlo con
       `includes` (una búsqueda de subcadena) en vez de ejecutar el `exec`
       es la diferencia entre arrancar en frío en 1 s o en 3: los patrones
       empiezan por `(.+?)`, así que no hay prefijo que valga, y una regex
       con dos huecos retrocede por cada texto de la página. */
    const ancla = trozos.reduce((a, b) => (b.length > a.length ? b : a), '');
    out.push({
      re: new RegExp('^' + src + '$'),
      names,
      tpl: table[key],
      literal: key.replace(/\{\w+\}/g, '').length,
      ancla,
      pre: trozos[0],
      suf: cola
    });
  });
  out.sort((a, b) => b.literal - a.literal);
  PATTERNS[langId] = out;
  return out;
}

/* Busca una frase EN UN IDIOMA: primero exacta, luego por patrón.
   Devuelve la traducción o `null` si ahí no está. */
function matchIn(langId, text) {
  const table = DICT[langId] || {};
  if (Object.prototype.hasOwnProperty.call(table, text)) return table[text];
  const pats = patternsFor(langId);
  for (let i = 0; i < pats.length; i++) {
    const p = pats[i];
    /* Tres condiciones necesarias antes de la expresión regular: el texto
       tiene que contener el trozo literal más largo y empezar y acabar
       como el patrón. Todas son más baratas que un `exec`. */
    if (p.ancla && !text.includes(p.ancla)) continue;
    if (p.pre && !text.startsWith(p.pre)) continue;
    if (p.suf && !text.endsWith(p.suf)) continue;
    const m = p.re.exec(text);
    if (!m) continue;
    let out = p.tpl, ok = true;
    for (let j = 0; j < p.names.length; j++) {
      const val = m[j + 1];
      if (val == null || val === '') { ok = false; break; }
      out = out.split('{' + p.names[j] + '}').join(val);
    }
    if (ok) return out;
  }
  return null;
}

/* Busca una frase en el idioma actual y, si ahí no está, en el idioma
   por defecto. El respaldo importa: un idioma a medio traducir dejaría
   español crudo en la interfaz, y media interfaz en inglés se lee mucho
   mejor que media en un idioma que el usuario no ha pedido. */
function lookup(text) {
  const id = ensure();
  const hit = matchIn(id, text);
  if (hit !== null) return hit;
  if (id !== DEFAULT_LANG) return matchIn(DEFAULT_LANG, text);
  return null;
}

/* Traduce una frase. Si no está en el diccionario se devuelve tal cual
   (en inglés eso deja ver el español: es la señal de que falta). */
export function t(text, vars) {
  if (text == null) return text;
  const hit = lookup(text);
  let out = hit === null ? text : hit;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k])));
  return out;
}

export function setLang(id) {
  if (!DICT[id]) return;
  current = id;
  try { localStorage.setItem(KEY, id); } catch (_) { /* nada que guardar */ }
  /* Recarga: así el montaje, la guía y los avisos se regeneran en el
     idioma nuevo. El circuito vive en localStorage, no se pierde nada. */
  if (typeof location !== 'undefined' && location && location.reload) location.reload();
}

/* ---------- Traducción del marcado ----------
   Por cada nodo se guardan DOS cosas: el texto original y la última
   salida escrita. Así `translateStatic` puede llamarse tantas veces como
   haga falta: si el nodo sigue con lo que escribió el traductor, se
   reaplica sobre el original; si el código ha puesto texto nuevo, ese
   texto pasa a ser el original. */
const ORIG = new WeakMap();

function swap(value) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(value);
  if (!m) return value;
  const core = m[2].replace(/\s+/g, ' ');
  if (!core) return value;
  const hit = lookup(core);
  if (hit === null) return value;
  return m[1] + hit + m[3];
}

const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];

function applyText(node) {
  const cur = node.nodeValue;
  const st = ORIG.get(node);
  if (!st) {
    const out = swap(cur);
    ORIG.set(node, { orig: cur, out });
    if (out !== cur) node.nodeValue = out;
    return;
  }
  if (cur === st.out) {
    const out = swap(st.orig);
    st.out = out;
    if (out !== cur) node.nodeValue = out;
    return;
  }
  const out = swap(cur);
  st.orig = cur; st.out = out;
  if (out !== cur) node.nodeValue = out;
}

function applyAttr(node, a) {
  const cur = node.getAttribute(a);
  if (cur == null) return;
  let st = ORIG.get(node);
  if (!st) { st = {}; ORIG.set(node, st); }
  const rec = st['@' + a];
  if (!rec) {
    const out = swap(cur);
    st['@' + a] = { orig: cur, out };
    if (out !== cur) node.setAttribute(a, out);
    return;
  }
  if (cur === rec.out) {
    const out = swap(rec.orig);
    rec.out = out;
    if (out !== cur) node.setAttribute(a, out);
    return;
  }
  const out = swap(cur);
  rec.orig = cur; rec.out = out;
  if (out !== cur) node.setAttribute(a, out);
}

function applyHtml(node) {
  const cur = node.innerHTML;
  let st = ORIG.get(node);
  if (!st) { st = {}; ORIG.set(node, st); }
  const rec = st['#html'];
  if (!rec) {
    const out = swap(cur);
    st['#html'] = { orig: cur, out };
    if (out !== cur) node.innerHTML = out;
    return;
  }
  if (cur === rec.out) {
    const out = swap(rec.orig);
    rec.out = out;
    if (out !== cur) node.innerHTML = out;
    return;
  }
  const out = swap(cur);
  rec.orig = cur; rec.out = out;
  if (out !== cur) node.innerHTML = out;
}

function walkStatic(node) {
  if (!node || typeof node.nodeType !== 'number') return;
  if (node.nodeType === 3) { applyText(node); return; }
  if (node.nodeType !== 1) return;
  const has = a => node.hasAttribute && node.hasAttribute(a);
  ATTRS.forEach(a => { if (has(a)) applyAttr(node, a); });
  /* Un bloque con marcado interno se traduce entero, no por trozos. */
  if (has('data-i18n-html')) { applyHtml(node); return; }
  const kids = node.childNodes;
  if (!kids) return;
  for (let i = 0; i < kids.length; i++) walkStatic(kids[i]);
}

/* Traduce lo que ya está pintado: nodos de texto, atributos y bloques
   `data-i18n-html`. Es idempotente (guarda original y salida). */
export function translateStatic(root) {
  const host = root || (typeof document !== 'undefined' ? document.body : null);
  if (!host) return;
  try { walkStatic(host); } catch (_) { /* DOM simulado o incompleto */ }
  if (typeof document !== 'undefined' && document.title) {
    let orig = ORIG.get(document);
    if (orig === undefined) { orig = document.title; ORIG.set(document, orig); }
    const out = swap(orig);
    if (out !== document.title) document.title = out;
  }
}

/* ---------- Traducción de lo que el código pinta después ----------
   Los módulos escriben texto en español cuando construyen paneles,
   avisos o la guía. En vez de repartir `t()` por todo el código, se
   observa el documento: en cuanto aparece un nodo nuevo (o cambia el
   texto o un `title`/`aria-label`) se traduce. Se procesan sólo los
   nodos afectados, así que no cuesta nada durante el arrastre. */
const OBSERVE_OPTS = {
  childList: true, subtree: true, characterData: true,
  attributes: true, attributeFilter: ATTRS
};

export function startAutoTranslate(host) {
  if (typeof MutationObserver === 'undefined') return null;
  const target = host || (typeof document !== 'undefined' ? document.body : null);
  if (!target) return null;
  let busy = false;
  const obs = new MutationObserver(records => {
    /* Nuestras propias escrituras vuelven a disparar el observador; con
       `busy` no se reentra y la segunda pasada no cambia nada. */
    if (busy) return;
    busy = true;
    try {
      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        if (r.type === 'childList') {
          const added = r.addedNodes;
          for (let j = 0; j < added.length; j++) walkStatic(added[j]);
        } else {
          walkStatic(r.target);
        }
      }
    } catch (_) { /* DOM incompleto */ }
    busy = false;
  });
  obs.observe(target, OBSERVE_OPTS);
  return obs;
}

/* ---------- Sección de idioma ----------
   El selector de idioma vive DENTRO del panel de configuración (la
   tuerca), no en la cabecera: la tuerca es el único punto de
   configuración del programa. Esta función devuelve el grupo ya
   montado y con sus manejadores; quien lo cuelga es `js/theme.js`, que
   es también quien conoce el acordeón de grupos del panel. */
const GLOBE = '<svg class="dd-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2"/><path d="M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6S14.4 18.2 12 20.6C9.6 18.2 8.4 15.3 8.4 12S9.6 5.8 12 3.4z"/></svg>';

export function buildLangSection() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;

  const group = document.createElement('div');
  group.className = 'sp-group';
  group.setAttribute('data-group', 'lang');
  group.innerHTML =
    '<button class="sp-group-head" type="button" aria-expanded="false">' +
    GLOBE +
    '<span>Idioma</span>' +
    '<span class="sp-chev" aria-hidden="true">▾</span>' +
    '</button>' +
    '<div class="sp-group-body">' +
    '<div class="sp-seg" role="radiogroup" aria-label="Idioma">' +
    LANGS.map(l => `<button type="button" data-lang="${l.id}"` +
      ` class="${l.id === ensure() ? 'on' : ''}" aria-current="${l.id === ensure()}">${l.label}</button>`).join('') +
    '</div>' +
    '</div>';

  const btns = typeof group.querySelectorAll === 'function'
    ? Array.prototype.slice.call(group.querySelectorAll('button[data-lang]')) : [];
  btns.forEach(b => b.addEventListener('click', () => {
    const id = b.getAttribute('data-lang');
    if (id && id !== ensure()) setLang(id);
  }));
  return group;
}

/* Arranque: fija el idioma guardado, traduce lo estático y deja el
   observador para todo lo que se pinte después. Las tres vistas lo
   llaman lo primero de todo, y además lo llama `js/i18n-boot.js` desde
   el <head> para que la interfaz no se vea primero en español y luego
   en inglés. La segunda llamada no hace nada.

   El selector de idioma ya no se cuelga aquí: vive dentro del panel de
   configuración, que construye `js/theme.js` (ver `buildLangSection`).
   Como el observador ya está en marcha, ese grupo se traduce solo en
   cuanto aparece. */
let booted = false;

export function initI18n() {
  if (booted) return current;
  booted = true;
  current = readLang();
  if (typeof document !== 'undefined' && document.documentElement && document.documentElement.setAttribute) {
    document.documentElement.setAttribute('lang', current);
  }
  translateStatic(null);
  startAutoTranslate();
  /* Ya traducido: se levanta el telón que dejó el <script> en línea del
     <head> (ver `html.i18n-pending` en css/theme.css). */
  if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
    document.documentElement.classList.remove('i18n-pending');
  }
  return current;
}
