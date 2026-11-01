# Estado de breadwire

Fecha: **29 de octubre de 2026** · Versión **1.0.0-beta.5** · copia de trabajo:
**`D:readwirereadwire`** · publicada en
<https://breadwire-beta.vercel.app> (29 oct, con todo `master` subido a GitHub)

> **30 oct**: el plan es ahora el **plan definitivo de verificación** (`planes/PLAN.md`, fases F0–F9, que WorkBuddy ejecuta solo). Los números de tarea antiguos que cita este documento (`PLAN 0.1`, `2.3`, `D-9`…) son del plan archivado en `docs/historia/PLAN-hasta-2026-10-30.md`; su equivalencia está en el registro del plan nuevo.

> **1 nov · la tabla de los 119, y con ella V3.01 cerrada por la mitad que se puede cerrar.** `tools/cover-chips.cjs` genera
> `planes/integrados.md` —**119 filas con las cinco comprobaciones**— sacando cada columna de donde está de verdad: la función,
> de la prueba que nombra el chip en su código; el símbolo, de `chip-symbols.js`; el 2D y el 3D, de `symbology.test.js`; y el
> patillaje, de `DATASHEET_PINS` o «sin verificar» con su motivo. Sale con 1 si un integrado se queda sin función probada y
> **está en la puerta**. Resultado: función y símbolo **119 de 119**, y **90 con el patillaje sin verificar** porque en este
> equipo no hay extractor de PDF. Lo que queda de V3.01 es sólo eso: la hoja del fabricante, que no se finge.
>
> **1 nov · los cinco últimos: 7495, 74137, 74195, 74196 y 74197. V3.01 queda en 119 de 119.** Ya no hay un solo integrado
> del catálogo que no tenga una prueba de comportamiento. **7495** tiene dos relojes (uno para desplazar, otro para cargar) y
> los elige MODE; **74195** tiene uno solo y su primera etapa es un **J-K̄**, con sus cuatro combinaciones; **74196/74197** son
> los presettables ÷5 y ÷8, con LOAD̄ transparente mientras está a 0; y el **74137** guarda la dirección en un latch que se
> abre con **GL̄ a 0**, no en un flanco de G1. Probado al revés: el latch siempre abierto, el 196 con módulo 4, el 7495 con los
> relojes cambiados — las tres se caen. **Dos cosas que salieron de aquí**: el 74137 tenía **dos definiciones** y la de
> `catalog-more.js` era código muerto que `FIXED_CHIPS` tapaba (se borró, con la razón escrita en su sitio); y `pon()` se
> callaba cuando la pata no existía, que es lo que disfrazó el fallo — ahora **grita**. `sequential.test.js` en **24**.
>
> **1 nov · 7492, 74293 y 74490: los contadores de rizado.** Los tres cuentan en el flanco de **bajada** y tienen dos etapas
> sin reloj común, pero no cuentan lo mismo: el **7492** hace ÷2 y ÷6, y su ÷6 **no es binario** (0, 1, 2, **4**, 5, 6 — se salta
> el 3); el **74293** hace ÷2 y ÷8 binario; el **74490** lleva dos décadas independientes con borrado y puesta en 9 por mitad.
> Probado al revés: con el ÷6 binario y con las dos mitades del 490 en el mismo contador, las dos se caen. **La trampa**, otra
> vez la misma familia de error: `vector()` pone a 1 toda pata que acabe en `CLR` porque en los biestables es activa a 0, y el
> **CLR del 74490 es activo a 1** — la cuenta daba 0 y el modelo estaba bien. Quedan **5** integrados que sólo salen en la tabla
> de patas: 7495, 74137, 74195, 74196 y 74197.
>
> **1 nov · el 74168 y su tabla rara.** Es el de década de la familia del 74169 y comparte prueba con él (0–9 en los dos
> sentidos, habilitaciones, carga síncrona y RCŌ). Lo que tiene de suyo es lo de **fuera de BCD**: el chip real no salta a 0
> —10→11 pero **11→4**, y 15 vuelve a 0—, y eso sale de los vectores del probador, no de un libro. La prueba carga el valor
> con LOAD y mira el paso siguiente; escrita primero con «11→12», que es lo que uno esperaría, y el árbol tenía razón.
> **Quedan 8** integrados que sólo aparecen en la tabla de patas.
>
> **1 nov · los tres últimos integrados que no probaba nadie: 74155, 74170 y 74352.** Ya no queda ninguno del catálogo sin
> nombrar en una prueba. **74352** es el 74153 con la salida **negada** (y apagado se va a 1, no a 0), así que se compara
> patrón a patrón contra lo que hace el 74153; **74155** no es el 74139: cada mitad tiene dos habilitaciones y **no son
> iguales** —1Ḡ a 0 con 1C a **1**, y 2Ḡ a 0 con 2C̄ a **0**—, que es justo lo que se cablea mal; **74170** es un fichero de
> cuatro palabras con dirección de escritura y de lectura separadas, y se comprueba que escribir en una no toca las otras y
> que con GR̄ a 1 las salidas no conducen. Probado al revés las tres: sin negar el 352, con el 1C del 155 al revés y con la
> dirección de lectura del 170 cambiada, las tres se ponen rojas. **110 de 119** con prueba de comportamiento; los **9** que
> quedan sólo aparecen en la tabla de patas.
>
> **1 nov · cuatro registros que no probaba nadie: 74174, 74375, 74378 y 74379.** No son la misma pieza y por eso van juntos
> en una prueba que los distingue: el **74174** es un registro de seis con **borrado asíncrono** (CLR a 0 borra sin reloj); el
> **74375** es un **latch** —con G a 1 copia sin reloj, con G a 0 se queda— y sus dos grupos son independientes; el **74378**
> (seis bits) y el **74379** (cuatro, con negada) son de flanco con **Ḡ activa a 0**. Probado al revés las dos cosas que
> importan: el 74174 con el borrado hecho síncrono («CLR=0 no borró sin reloj») y la Ḡ cambiada de nivel (el 378 y el 379 se
> caen con seis fallos). **Quedan 3** integrados sin ninguna prueba: 74155, 74170 y 74352.
>
> **1 nov · 74169 y 74669: los dos que no salían en ninguna prueba.** Comparten modelo (`udCounter`) y no aparecían ni en un
> comentario. Se prueban sus tres costumbres, que no son las del 74190: **ENP̄ y ENT̄ activas a 0** (al revés que la familia
> del 74160), **LOAD̄ síncrona** —no carga hasta el flanco— y **RCŌ condicionada por ENT̄**, que es lo que permite encadenarlos.
> Se recorren los 16 estados en los dos sentidos y se congelan las dos habilitaciones por separado. Probado al revés: quitando
> la condición de ENT̄ sale «RCŌ bajó con ENT̄=1»; cambiando el sentido, la secuencia entera se cae. `sequential.test.js` en
> **18 comprobaciones**; quedan **7** integrados sin ninguna prueba (74155, 74170, 74174, 74352, 74375, 74378 y 74379).
>
> **1 nov · la cuenta de V3.01 estaba mal medida, y se corrige.** Decía **55**; lo bajé a **75** contando cinco archivos y a **77**
> al añadir los dos contadores. Ninguna de las tres vale: el catálogo se prueba en **catorce** archivos y `catalog-chips.test.js`
> (19 integrados) y `ttl-extra.test.js` (13) no estaban en la lista. Medido bien —id en el **código** de una prueba de
> comportamiento, sin contar comentarios—: **101 de 119**, **9 sólo salen en la tabla de patas** de `datasheet.test.js` (7492,
> 7495, 74137, 74168, 74195, 74196, 74197, 74293, 74490) y **9 no salen en ninguna prueba ni sonda** (74155, 74169, 74170,
> 74174, 74352, 74375, 74378, 74379, 74669). Lo que falta de verdad son esos **18**, no 42. La tabla por integrado con las
> cinco comprobaciones sigue sin hacerse, y eso no lo arregla un recuento.
>
> **1 nov · 74162 en la tabla de contadores, y el borrado síncrono ahora se nota.** Añadirlo era una línea, pero la prueba no
> distinguía un borrado síncrono de uno asíncrono: llegaba al CLR con la cuenta en 0 y los dos acertaban. Ahora carga un **5**
> con LOAD y exige que CLR=0 **no** borre hasta el flanco; probado al revés poniendo el 74162 asíncrono, y se pone rojo.
> **Y una sospecha mía que era falsa**: creí que ENP/ENT del 74160 estaban invertidos respecto a la hoja. No: en la familia
> 74160/161/162/163 son **activos a 1** y sólo el 74168/169/669 los lleva negados. El árbol ya lo decía en `chip-symbols.js`
> y en `symbols.test.js`; la hoja lo confirma. No se tocó nada.
>
> **1 nov · 74190 y 74191, y un defecto de verdad en MAX/MIN.** Una sola pata manda el sentido (D/U alto = abajo), CTEN̄
> habilita, LOAD̄ carga A–D sin reloj, y se recorre la cuenta entera en los dos sentidos. **MAX/MIN estaba escrito «alto en
> el máximo»**, así que en bajada avisaba al salir del máximo en vez de al llegar a **cero**: acertaba la mitad de las
> veces y nadie lo había mirado. Ahora RCŌ y MAX/MIN miran el sentido (`catalog-more.js`, 4 líneas). El ancho del pulso
> de RCŌ y su condición de CTEN̄ quedan `sin verificar` con motivo. `sequential.test.js` en **17 comprobaciones**.
>
> **1 nov · V3.03 cerrada por arriba: los cuatro latches que faltaban.** `sequential.test.js` sube a **16 comprobaciones**:
> **74256** (dos latches de 4 bits que comparten A0/A1 — escribe **sólo** la dirección que le toca, cada mitad con su dato
> y CLR̄ que borra las dos) y los tres multiplexores con registro **74298 / 74398 / 74399** (S elige D0 o D1, el flanco
> guarda, **entre flancos no sigue a D**, y el 398 saca además la negada). **La trampa**: no las tres cargan en el mismo
> flanco —el 298 de ON Semiconductor **baja**, el 398/399 de Motorola son «fully positive edge triggered»— y el 399 lleva
> el reloj en la **pata 9**, no en la 11. Se comprobó al revés: cambiando el flanco del 298 o moviendo el reloj del 399,
> la prueba se pone roja. **V3.01 queda en 75 de 119** con nombre propio (decía 55: el número estaba viejo, contado chip a
> chip el 1 nov) y **44 por hacer**.
>
> **31 oct · la prueba de rendimiento deja de acusar a la máquina.** `perf.test.js` daba rojo con 3 539 ms en 100 piezas
> cuando el mismo traductor había dado 1 552: **la máquina estaba cargada** —otra suite de 743 s al lado y cuatro agentes
> trabajando—. Ahora se queda el **mínimo de cuatro muestras** (no la mediana) y hay una **guarda de entorno**: si el caso
> pequeño (20 piezas, referencia 207 ms) pasa de 1,5 veces, la prueba **no juzga el presupuesto y lo dice**. El presupuesto
> sigue siendo el de la ficha; lo que cambia es que no se acusa al código por la cola de la máquina.
>
> **31 oct · V3.14: las cuatro vistas, en diez circuitos.** `tools/t-cuatro-vistas.cjs`, **5 comprobaciones**: seis ejemplos
> más cuatro circuitos generados, mirando la tabla, pasando por esquemático, 2D y 3D y **volviendo a la tabla**, que tiene que
> salir igual. El 2D tiene los **mismos integrados que el laboratorio**, el 3D su lienzo, y no hay un error de consola.
> **Aprendido midiendo**: el esquemático pinta **compuertas** y el 2D **integrados** —compararlos daba un rojo falso— y el
> selector de ejemplos vive en la barra de la tabla.
>
> **31 oct · V3.11: los 12 bloques y 30 programas, compilados.** `blocks.test.js` sube a **17 comprobaciones**: cada bloque
> del taller genera C++ que **compila el compilador de verdad** (los de sentencia dentro de `loop`, las expresiones dentro
> de un `println`), y **30 programas al azar** de 2 a 6 sentencias también. Un bloque nuevo que genere código roto se cae
> aquí.
>
> **31 oct · V3.10 verificada: las siete piezas de Arduino, con modelo.** Servo (11), HC-SR04 (6), potenciómetro y LDR
> (13), DHT11 (11), LCD I²C (15) y tira WS2812 (12): **68 comprobaciones** en seis suites. La tira, que era la que faltaba,
> prueba lo que más se falla en la placa: **sin `show()` no se enciende nada**. No son hojas de datos —el patillaje contra el
> PDF sigue «sin verificar»— sino que cada pieza contesta lo que promete en el compilador, el motor y el montaje.
>
> **31 oct · V3.09: el tiempo del micro, en veinte sketches.** Dieciséis por el puerto serie con el valor exacto (`delay(500)`
> deja `millis` en 500, `micros()` de 4 en 4, diez `delay(10)` son 100, `millis()` no retrocede, `while(millis()<50)` sale a
> los 50), un `while(1)` sin `delay` que **no congela** el fotograma, y **5 casos de interrupción** por el camino de verdad
> —botón cableado, motor asentando, `sense()`—: D2 y D3 en FALLING (2), RISING (2) y CHANGE (4), y `noInterrupts()` que las
> para todas.
>
> **31 oct · V3.08: las 88 cosas que promete `ARDUINO-COMPAT.md`, compiladas.** Un sketch mínimo por construcción, compilado
> con el compilador de verdad: pines, tiempo, sonido, `shiftOut`/`shiftIn`, pulsos, interrupciones, las 17 funciones de
> números, bits, caracteres, las 10 del puerto serie, las 24 constantes y las 6 bibliotecas. La lista y la prueba se vigilan
> **en los dos sentidos** (132 nombres en el documento, 169 en la prueba): si el documento promete algo sin caso, o al revés,
> rojo. Lo que dice que no está (`Wire.h`) tampoco compila. **Dos trampas**: los errores traen `msg` y no `message` —filtrar
> por `message` daba un verde que no miraba nada— y el bloque de constantes va partido en tres líneas.
>
> **31 oct · V3.06 verificada: el laboratorio ve lo que se dibujó.** En los dos sentidos: **ida** (tabla → esquemático →
> placa → simulación **pata a pata** → tabla, 40 tablas × 4 modos = 160 vueltas, en `logic-proof.test.js`) y **vuelta**
> (los **105 integrados** montados en la placa, pasados al esquemático y la tabla del plano comparada fila a fila con el
> motor, **541 comprobaciones**, en `lab-to-table.test.js`). La comparación es de comportamiento y no de objetos de red: se
> dice, y cubre la estructura porque una red mal unida cambia la tabla.
>
> **31 oct · V3.05: 200 tablas de 5 y 6 variables, y dos defectos.** La prueba del minimizador crece a **200 tablas al azar
> de 5 y 6 variables**: **385 minimizaciones exactas y 15 declaradas aproximadas**, todas equivalentes a la tabla y mínimas
> cuando dicen serlo (contra una fuerza bruta independiente). Encontró dos cosas: la fuerza bruta de la propia prueba usaba
> **máscaras de 32 bits** y con 64 minterms se desbordaba (daba por mínimo 15 términos donde el mínimo es 16), y el
> **Petrick con reducción de filas no terminaba** con 6 variables y funciones de muchos primos —la prueba se colgaba—.
> La cobertura se elige ahora por **ramificación y poda** con presupuesto de nodos: acotada en tiempo, exacta cuando
> termina y `exact: false` cuando no.
>
> **31 oct · V3.04 verificada: el mismo símbolo en las cuatro vistas.** Ya estaba hecho y la ficha lo da por bueno con la prueba
> delante: `symbology.test.js` (24) comprueba en los **119** que el plano marca como alimentación exactamente VCC y GND del
> datasheet, que el 2D numera cada pata, que en la placa hay un agujero por pata con la 1 junto a la muesca y las dos filas a
> caballo del canal, y que los seis símbolos comunes salen del módulo compartido. `chip-symbols.test.js` (19) mide familia,
> geometría y patas. **Las cuatro salidas son la misma por construcción**: SVG, PNG y PDF serializan el nodo SVG vivo.
>
> **31 oct · V3.13: el engranaje de temas, pulsado en las once páginas.** `tools/t-temas.cjs`, **55 comprobaciones**:
> los **7 temas a la vista** se aplican (`data-theme`), las **2 apariencias** cambian `<html>`, los **10 acentos**, los
> **6 fondos** y los dos deslizadores responden, y la página vuelve al tema de siempre. Los **4 secretos** (`workbuddy`,
> `deepseek`, `ivory`, `japan`) se declaran y no se pulsan. El manifiesto de controles pasa de **344 a 714** filas con
> evidencia. Dos tropiezos que quedan escritos: pulsar un grupo del panel que ya estaba abierto lo **cierra** (daba «0 de
> 11 temas»), y `setLang()` **recarga** la página, así que el idioma no se puede sondear en la misma vuelta sin quedarse
> sin recursos.
>
> **31 oct · V3.01, la mitad que no pide el PDF: nueve bloques con su tabla.** `tests/truth-blocks.test.js`:
> **74138** (una salida baja por dirección, ninguna con el enable apagado), **74139** (dos decodificadores
> independientes), **7442** (0–9 una salida, 10–15 ninguna), **74151** (la entrada que dice la dirección y W su
> contraria), **74153**, **74157**, **74147** (prioridad: gana la tecla más alta), **74283** (**las 256 sumas** con
> acarreo) y **7485** (4 bits con cascada). Dos correcciones que salieron: el 74139 **no** comparte dirección entre
> mitades y el enable del 74157 se llama **E**. Quedan **79 bloques** y el patillaje contra la hoja sigue «sin
> verificar» con motivo.
>
> **31 oct · V3.12: el cronograma dibuja lo que calcula el motor.** **10 circuitos × 8 muestras** contra la teoría:
> reloj, inversora, NAND con A=B, AND, NOR, OR con la otra entrada a 1, el 7490 dividiendo por 2, el 74160 en QA y
> QB, y el 7474 copiando D en el flanco. La ventana mide lo que hay (periodo 2 y ciclo 50 % del reloj, periodo 4 del
> 7490, 0 flancos de la señal fija) y el anillo guarda las últimas 64. **Deuda B-3 apuntada**: el CSV del cronograma
> usa `,` y `\n` mientras el de la tabla usa `;`, BOM y `\r\n` — un Excel en español abre el primero en una columna.
>
> **31 oct · V3.16: los ocho módulos que ninguna página carga, con dueño.** Un rastreo de verdad —`<script src>`,
> scripts en línea, `import`, `import()` y `new Worker(new URL(…))`— deja el número en **8**, no en los 17 del primer
> intento. Cuatro están **fuera del paquete por decisión escrita del plan** (`community` F9.3, `classpack` F6.6,
> `upload` D-10, `pcb/board` F9.1); los otros cuatro son las **islas del digital** (`netlist`, `schematic`, `sim`,
> `translate`), que **no se borran**: son el destino de F3.15 y 700 líneas con prueba no son basura por no estar
> conectadas. `cover-all` exige que cada uno tenga fila en `planes/huerfanos.json`.
>
> **31 oct · V3.15: los 119 integrados, listos en medio segundo.** Mediana de tres: **634 ms** en escritorio y
> **576 ms** a 375, con el presupuesto de 1 s. El buscador deja «74LS1» en 47 integrados en **44 ms**. Se mide dentro
> de la página (no desde la sonda, que añade 100–200 ms de ida y vuelta) y se repite tres veces: una sola muestra dio
> 1653 ms en un pico de la máquina.
>
> **31 oct · V3.07: el cableado, pata a pata.** Un cable une **sus dos patas y nada más**; VCC y GND son redes
> fijas; los cables encadenados unen a los tres; y uno de una pata a sí misma no inventa nada. El union-find se
> contrasta en **100 circuitos aleatorios** con una cuenta hecha a mano: **807 cables, 4 261 pares de patas, cero
> discrepancias**, y **79 de los 100** con más de una red, para que comparar la partición diga algo.
>
> **31 oct · V3.03: los secuenciales, en el tiempo.** **8 biestables** —el D 7474 y los JK 7473, 7476A, 74107,
> 74109, 74112, 74113 y 74114— cada uno **en su flanco y sólo en su flanco**; JK con mantener, conmutar, poner y
> borrar; D copiando en el flanco; reset y preset sin reloj. Y **dos contadores** con su secuencia completa: 74160
> (0–9) y 74163 (0–15), con la diferencia que los separa —el 74160 borra asíncrono y el 74163 en el flanco—.
>
> **31 oct · V3.02: cada puerta del catálogo digital, contra su tabla.** Las **25 puertas** —de 1 a 13
> entradas— en **todas** sus combinaciones (**8 936**, incluida la de 8 192 del 74133); las cinco de tres
> estados con el enable apagado; y un fuzz con semilla sobre los **119 integrados** (ninguno lanza, ninguno
> devuelve algo que no sea 0 o 1, ninguno escribe en una pata que no sea de salida). Dos patas
> bidireccionales declaradas: el BI/RBO del 7447 y del 74247, y el lado A del 74245.
>
> **31 oct · la fase 2 (el Traductor), tarea a tarea: V2.12 a V2.20 cerradas.**
> Nueve fichas, cada una con su prueba delante: densidad y cable, rendimiento,
> las reglas del ERC, los avisos que llevan a la pieza, cero falsos positivos,
> los botones (también los escondidos), deshacer con número, guardar y abrir sin
> pérdida, y los tres pasos de ida y vuelta. **Medido, no supuesto:** suite
> **119/119 · 2 371 comprobaciones · 0 fallos · 314 s**; sondas **103, 1 581
> comprobaciones, 0 rojas**; `cover-all --strict` **7/7 inventarios · 815
> ficheros**; `dist/` regenerado con **204 archivos, ninguno falta** (sin
> ofuscar: este equipo no tiene el ofuscador). **V2.09 la cerró otra mano** el
> mismo día (500 esquemas contra un segundo traductor, 3 313 comprobaciones), así
> que de la fase 2 sólo quedan **V2.04 y V2.05**, «sin verificar» con motivo: las
> medidas están en el plano mecánico del PDF y aquí no hay extractor. La fase 2
> **no se publica** hasta que el dueño decida qué hacer con esas dos.
>
> **Lo que se encontró por el camino, que es la mitad del valor:** el traductor
> tardaba 4,2 s con 100 piezas (ahora 1,55 s, con el golden bit a bit igual); la
> pastilla «Diseño» no se podía pulsar a 375 porque la paleta la tapaba; un
> archivo de proyecto migrado **no pasaba su propio esquema** (`savedAt: null`);
> y la cabecera de `erc.js` prometía pruebas que no existían.
>
> **La siguiente tarea exacta:** **V2.09 · diferencial** — el segundo traductor
> (colocador exhaustivo + ruteo por red + 500 netlists con semilla) y la prueba
> que compara el real contra él. Es lo único que separa la fase 2 del cierre.

> **31 oct · V2.09 cerrada: el diferencial ya existe.** `tests/differential.test.js`
> construye el **segundo traductor** que faltaba —lento, tonto, un cable por red—
> y lo contrasta con el real en **500 esquemas con semilla + 50 con rieles**:
> **3 313 comprobaciones, 0 fallos**. El real monta en los 550, usa **menos o los
> mismos cables en todos** (mejor en 498) y no falla donde el bruto monta. Quedan
> **dos excepciones declaradas** de la cifra de facilidad (`easeOf`), con su hash y
> su tope medidos: en ellas el real usa **4 cables frente a 6**, pero cobra la
> longitud ruteada frente a la línea recta del bruto. La prueba falla si aparece
> otra, si una crece o si una deja de aparecer. **La fase 2 queda pendiente sólo
> de V2.04 y V2.05**, «sin verificar» por falta de extractor de PDF.

> **31 oct · V2.13, segunda pasada: 100 piezas vuelven a caber en 2 s.** La
> puerta encontró el caso de 100 piezas en **2 105–2 249 ms**, por encima del
> tope. El perfil volvía a señalar el ruteo: el A* usaba dos `Map` (ahora
> `Float64Array`/`Int32Array` reutilizados), las posiciones físicas se
> recalculaban en bucles dobles y `holeScore` construía cadenas por vecino.
> **Mismo montaje** —el golden de los 60 casos sale bit a bit igual— y
> **1 809 ms** de mediana en limpio. Queda anotado en `perf.test.js` y en la
> ficha V2.13.

> **31 oct · la verificación deja de ser una lista y pasa a ser una prueba.**
> Los **1 036 controles** de las 11 páginas tienen ya su sonda: **0 visibles sin
> sonda**. No lo dice una opinión, lo dice un clic grabado — `tools/_pw.cjs`
> anota lo que pulsa cada sonda en `planes/cobertura/`, y `cover-ui --declarar`
> rellena el manifiesto con esa evidencia. Los 95 que ninguna sonda tocaba los
> pulsa `tools/t-ui-vivo.cjs`, uno a uno, sobre página limpia.
>
> **Defecto encontrado y arreglado**: el panel de primeros pasos (`.bw-mis`)
> estaba encima del widget de zoom; cuatro botones se veían y no se podían
> pulsar. Ahora `bottom:92px` (`css/editor.css`) y `t-visual` en 16/16.
> **Abierto**: a 375 px la regla móvil vuelve a tapar el widget entero; eso pide
> decisión de diseño (V1.07, desbordes), no otro `bottom`.
>
> **31 oct · V1.03: los cinco botones apagados dicen por qué.** No eran un fallo de estilo: `login.html`
> se apaga porque no hay nube configurada y el IDE porque no hay ningún Arduino en la placa. Ahora cada uno
> lleva `title` y `aria-describedby` al aviso que ya se veía, y el motivo **sigue a la verdad** (con un
> Arduino puesto, dos se encienden y el de placas pasa a «solo hay un Arduino»). `cover-ui --strict` en
> verde: 0 sin sonda y 0 deshabilitados sin motivo.
>
> **Y un hallazgo de paso**: la clase `accent` de `.sim-tool` no tenía regla en el CSS, así que cuatro
> acciones principales —«Generar circuito», «Generar desde la tabla», «Añadir un Arduino Uno», «Guardar»—
> se veían como texto suelto. Añadida; `t-visual` 16/16.
>
> **31 oct · V1.05: la escala de estilo se mide sola.** `tools/audit-style.cjs` abre las once páginas a
> 1280 y 390 y juzga el estilo **calculado** de todo lo que se pinta. La primera pasada encontró 2 047
> elementos fuera de la escala del documento y 88 valores distintos; se corrigieron **283 valores impares**
> en 13 ficheros y hoy la puerta da **0 fuera de la rejilla**. Lo que la app usa de verdad es una rejilla de
> 2 px, y eso es lo que quedó escrito en `DISENO.md` §3 — con la deuda contada: **1 175 elementos** en la
> media escala (6/10/14/20/22) que aún no están en la escala de 4 del documento.
>
> **31 oct · V1.06: las cajas comparten eje, y se mide.** `tools/audit-align.cjs` busca lo «casi alineado»
> —hermanos apilados cuyos bordes difieren entre 0,5 y 4 px, que es el defecto del «a ojo»— y las secciones
> de primer nivel que no comparten canal. **0 parejas** en las 11 páginas a 1280 y 390. La primera versión
> daba 482 y casi todas eran una tarjeta dentro de su sección: se afinó hasta que sólo midiera lo que debe.
> Probado al revés: 2 px de margen en `.lnd-sub` → 14 parejas; 2 px en el `header` → 8.
>
> **31 oct · V1.07: siete anchos, cero desbordes.** `tools/t-anchos.cjs` barre 320, 375, 768, 1024, 1440,
> 1920 y 640×400 —una ventana de 1280 con el zoom al 200 %— por las once páginas: **77 combinaciones, 0
> desbordes**. Encontró dos defectos reales: la cabecera de la portada se salía 19 px a 320 (343 de contenido
> en 320 de ventana) y la tarjeta de primeros pasos tapaba entero el widget de zoom en el teléfono. El primero
> se aprieta; el segundo se resuelve retirando el widget por debajo de 640, porque ahí el zoom es el pellizco.
>
> **31 oct · V1.08: AA en los catorce temas.** `tools/audit-contrast.cjs` mide todo el texto que se pinta en los
> 14 `data-theme` × 11 páginas. Primera pasada: **281 fallos**. Hoy: **0**, con 84 cajas declaradas como hueco
> (texto recortado con degradado o encima de una imagen). Lo que se arregló fueron cuatro causas de raíz, no
> elementos: el `--on-accent` ahora elige entre cuatro tintas la que más contrasta; la tinta del acento se
> aclara en los temas oscuros (antes no se tocaba y el rojo de `japón` daba 2,6:1); el techo de luminancia de
> los claros baja de 0,16 a 0,11; y cuatro tokens de estado se oscurecen lo justo.
>
> **31 oct · V1.09 en parcial, y se dice.** `tools/audit-focus.cjs` recorre las once páginas con Tab de verdad y mide
> alcance, trampas, orden y señal de foco. **No entra en la puerta porque está en rojo**: encontró 2 botones del tour
> de la portada que no se alcanzan, 8 saltos de orden entre contenedores y `#caFreq` sin señal de foco propia. Lo que
> sí quedó comprobado: **no hay trampas** (el recorrido siempre avanza) y **Escape cierra la tuerca** devolviendo el
> foco. Arreglarlo pide mover marcado, y eso no se hace a la carrera.
>
> **31 oct · V1.10: los estados se comprueban, y se dice cuáles puede tener cada vista.** `tools/audit-states.cjs`
> da **11 comprobaciones en verde**: los 4 vacíos reales, los 5 estados de la nube y el error de «Mis proyectos».
> No todas las vistas pueden tener los cuatro —el traductor y el digital son locales— y el auditor imprime esa
> tabla en vez de fingir cuatro por página. **Hueco encontrado y tapado**: el esqueleto de carga de «Mis
> proyectos» era `aria-hidden` y no se anunciaba; ahora lo anuncia una línea `.sr-only` con `role="status"`.
>
> **31 oct · V1.11: los atajos tienen lista, y la lista se comprueba.** `docs/ATAJOS.md` son **93 filas** y
> `tools/t-keys.cjs` las obliga a decir la verdad en los dos sentidos: cada tecla de la lista se pulsa en su
> página y tiene que ser **reclamada** por la app; y el alfabeto entero más Ctrl/Mayús/Alt se pulsa por las once
> páginas para que ninguna tecla que la app maneje se quede sin documentar. **88 responden · 0 mienten · 0
> secretos · 12 sin verificar** con su motivo. Lo que encontró: `Ctrl+R`/`Ctrl+U` del IDE sólo valían con el
> cursor dentro del sketch; la `R` del digital armaba una NOR **y** giraba la pieza; y las **22 letras de
> componente** del traductor, las **13** del digital, `Ctrl+S/O/K` y los saltos de pestaña `1`-`4` no estaban
> escritos en ninguna parte.
>
> **31 oct · V1.12: la tuerca se abre, se cierra, recuerda y cabe.** `t-gear` recorre las **11 páginas a 1280 y
> 375** y comprueba las cuatro cosas en cada sección: **322 en verde, 0 fallos**. Tres defectos reales:
> **el panel se abría 163 px fuera de la pantalla** en «Mis proyectos» (esa cabecera no tiene la tuerca pegada al
> borde derecho, y el panel se ancla a su derecha); **no recordaba** qué sección dejabas abierta —ahora
> `wireboard.gear.v1`—; y `Escape` cerraba **sin devolver el foco**, así que quien navega con Tab se quedaba en
> el vacío. La realidad manda sobre el plan: son **hasta 4 secciones plegables** por página, no 9.
>
> **31 oct · V1.13: las tres lenguas, completas.** `cover-strings --strict` en verde: **0 cadenas sin clave, 0 sin
> japonés, 0 que no traducen**. De las 690 «sin clave» que salían, 440 no eran cadenas —medidas, fórmulas,
> referencias de pieza, códigos de color, nombres propios— y ahora se declaran con su motivo impreso; las demás
> recibieron **106 claves nuevas en inglés y japonés**. El inventario tenía dos defectos propios: truncaba a 160
> caracteres (una clave truncada no casa nunca) y daba por malo que «Color» o «Zoom» se tradujeran a sí mismos.
> Quedan **21 cadenas que se cortan en su caja**, que son de V1.14.
>
> **31 oct · V1.14: el texto cabe en los tres idiomas.** `tools/t-i18n.cjs` abre **66 combinaciones** (11 páginas ×
> 2 anchos × 3 idiomas) y busca lo que no cabe en su caja: **22 cortes** en la primera pasada —11 en español, 7 en
> inglés, 4 en japonés—, todos en la paleta del simulador y en las filas del análisis, con `nowrap` + puntos
> suspensivos sobre una columna de 117 px. Ahora la fila crece y el texto se lee entero: **0 cortes**. El auditor
> comprueba además que el idioma cambia el texto, para no medir tres veces la misma página.
>
> **31 oct · V1.15: un solo juego de iconos.** `tools/t-icons.cjs` mira los **113 iconos** de las once páginas contra
> lo que pide `docs/DISENO.md` §5. **Cero sin nombre desde el principio** —el criterio— y **16 trazos fuera de
> juego**, todos corregidos: la tuerca y las flechas del login a 2, las fichas de entorno a 1,75, el panel de
> diseño a 2,1 y la onda del zumbador a 1,6. Quedan **24 notas declaradas** (iconos rellenos y dibujos pequeños de
> la paleta, que no son del juego). `home.html` va **sin verificar**: la portada está en obras.
>
> **31 oct · V1.17–V1.19: el pulgar, la pintura y las páginas públicas.** `t-mobile` deja la app a 375 px —**11 páginas
> sin desbordes, 44 px de objetivo, nada al borde**— y `t-visual` pasa a **18 capturas** (9 pantallas × 2 tamaños) con la
> **puerta dentro por primera vez**: los **siete rojos** que aparecieron a 390 eran el crecimiento de 40 a 44 px de
> V1.17 —probado sirviendo el `theme.css` anterior por intercepción— y no de la portada en obras. `t-public` abre las
> dos páginas legales en **es/en/ja × 1280/375**: **0 errores de consola o de red, 0 cortes y 0 desbordes**. La tarjeta
> de entrar de `login.html` queda **sin verificar** con motivo: sin nube `#btnEnter` sale `hidden`.
>
> **31 oct · V1.20: la 404 propia y ningún enlace muerto.** `tests/links.test.js` recorre las **12 páginas** de la raíz y
> sus **222 enlaces internos**, y exige las dos cosas que ya valieron el 27 oct con los módulos: que el destino exista en
> el disco **y** que esté en git, que es lo que se publica. **0 enlaces muertos, 0 destinos fuera de git.** Y la página
> que faltaba: `404.html`, con la marca y un camino de vuelta, para quien se equivoque de dirección —viaja en el paquete
> (`tools/build-deploy.js`)—. `t-public` pasa a **3 páginas** (privacidad, condiciones y 404) en es/en/ja × 1280/375:
> **4 ok, 0 fallos**. Probado al revés: sin la 404, la prueba sale en rojo. `cover-all --strict` **7/7**, I-1 cuadrado
> (**831 versionados · 831 en el registro**), y el build de **204 archivos** sin ninguno suelto.
>
> **31 oct · V1.21: la PWA, medida por quien decide.** La ficha pide tres cosas y las tres se miden en
> `tools/t-pwa.cjs` (**13 ok, 0 fallos**, a 1280 y a 375): **instalar** —se le pregunta a Chrome, que es quien
> decide: `getAppManifest` sin un error y `getInstallabilityErrors` limpio (sólo sale `in-incognito`, que es el
> perfil de Playwright y no del sitio, y se dice)—; **abrir sin red** —las **13 páginas**, no sólo la portada: cada
> una se abre en línea y, sin red, vuelve **a sí misma** con su mismo título, no al respaldo de la portada—; y
> **actualizar sin quedar en versión vieja** —leído del worker que sirve el sitio: `updateViaCache: 'none'`,
> `skipWaiting()` + `clients.claim()` y borrado de las cachés viejas al activar—. `tests/pwa.test.js` sube a **9
> comprobaciones** (las **13** páginas enlazan el manifest, y las tres piezas de la actualización). **No hubo
> defecto que arreglar**: el producto ya cumplía las tres; lo que faltaba era quien lo midiera, y que la prueba
> dijera por qué. Probado al revés: contra una URL inexistente, la sonda sale en rojo.
>
> **31 oct · V1.22: imprimir, que hoy salía en blanco.** El defecto era de los que no se ven: Chrome **no
> imprime los fondos** salvo que se le pida, y la app es un tema oscuro con `--text: #eef3ff`. Impresa sin
> fondo, eso es **texto blanco sobre papel blanco** —la hoja sale en blanco y parece rota la impresora—. Medido:
> contraste **1,11:1** en las trece páginas, y **3 a 5 capas `position:fixed`** imprimiéndose **encima** del
> contenido (el aviso de la nube, la barra de lecciones, la tarjeta de misiones, los cajones y modales). El
> arreglo es **un solo bloque `@media print` en `css/theme.css`** —que cargan las trece—: los tokens pasan a
> papel blanco y tinta negra, se quitan desenfoques y sombras, y las capas de pantalla no se imprimen. Ahora
> **18,88:1**, 0 flotantes y 0 desbordes, con el **PDF** de cada página. `tools/t-print.cjs`: **5 ok, 0 fallos**.
> Nacido en rojo (3 fallos) y en verde con el arreglo: el defecto estaba, y la prueba lo cazó antes de tocar
> nada.
>
> **31 oct · V1.23: el arranque se pasaba de frenada por las expresiones regulares.** Medido en frío (contexto
> nuevo) con `tools/t-perf.cjs` ampliada a las **13 páginas**: `protoboard3d` tardaba **3495 ms** hasta quedar
> usable, con **una sola tarea de 1447 ms** congelando el hilo. El perfil de CPU del arranque lo dijo sin
> ambigüedad: **~25 % de las muestras eran expresiones regulares** de i18n (del tipo
> `^(.+?)\((.+?)\): la placa dibujada…$`), porque `matchIn` probaba **todos** los patrones contra **cada** texto
> de la página. El arreglo son tres condiciones necesarias y baratas antes de cada `exec` —el texto tiene que
> contener el trozo literal más largo y empezar y acabar como el patrón—: la regex baja del **25 % al 1 %**, la
> tarea más larga de `protoboard3d` pasa de **1447 a 376 ms** y la página de **3495 a 1231 ms**. Ninguna
> traducción se movió (0 textos sin traducir en `en`; en `ja` queda el `you@example.com` de `login.html`, ya
> conocido). Las 13 páginas: **congelación más larga 376 ms**, FCP 116–448 ms. La sonda: **7 ok, 0 fallos**.
>
> Dicho lo que **no** se puede verificar aquí: el presupuesto de **1 s de *transporte*** no se juzga en este
> equipo —el servidor de desarrollo sirve cuatrocientos ficheros por carga, y contra la URL real la ida y vuelta
> desde Colombia pone el FCP en 800–1500 ms **antes** de que la página haga nada—. Lo que sí se verifica y se
> exige es que la **página** no congele el hilo ni un segundo; `load` y FCP quedan apuntados, sin decidir.
>
> **31 oct · V1.24: las 24 capturas, con su fila.** `tools/t-auditoria.cjs` saca las **12 páginas × 2 temas**
> (oscuro y papel) a 1280 px —**24 capturas**— y de cada una dice lo que puede decir sin ojos: que la página
> tenía **texto y controles**, que el tema pedido **se aplicó** (`data-theme`) y que **no se sale a lo ancho**.
> Además compara las dos capturas de cada página: los dos temas se distinguen en las doce (del 69,6 % de píxeles
> de `protoboard` al 100 % de ocho de ellas), que es la prueba de que la captura del tema está midiendo el tema.
> **3 ok, 0 fallos.** Los **tres anchos** que pide la ficha ya los cubren `t-anchos` (**7 anchos × 11 páginas**) y
> `t-mobile` (**375**, con el pulgar), los dos en verde. Lo que **no** se puede afirmar desde aquí es si se ven
> **bonitas**: eso lo mira una persona, y la revisión humana una a una queda **sin verificar, con ese motivo**,
> apuntada en el registro (I-8) —no aprobada en silencio—.
>
> **31 oct · FASE 1 (V1) · estado de la puerta.** Las **24 tareas** V1.01–V1.24 están cerradas o dichas. Lo que
> la puerta de la fase pide, medido hoy: `cover-ui` al **100 %** (0 controles visibles sin sonda, 0
> deshabilitados sin motivo); `t-visual` **verde en las 12** (18 capturas × 2 pasadas); `audit-style` y
> `audit-contrast` en **verde** (0 fuera de rejilla · 0 por debajo de AA en los 14 temas); **24 capturas** de la
> auditoría sacadas y comprobadas. Queda **una cosa sin verificar** y se dice: la **revisión humana** de esas 24
> capturas. El resto de la puerta —suite completa, sondas, `cover-all --strict`, build y **URL real**— se
> comprueba en el cierre, y la URL real necesita que el dueño suba los commits pendientes.
>
> **31 oct · V1.09 cerrada: el teclado llega a todo y se ve dónde está.** `audit-focus` recorre las once páginas con Tab de
> verdad: **0 problemas · 2 notas** (las dos de `home.html`, en obras). Quedaban **dos campos sin señal de foco**
> —`#paletteSearch` y `#caFreq`—; ahora llevan `:focus-visible` con 2 px de acento. Y **seis de los ocho saltos de orden
> eran de la prueba**: medía posiciones durante el recorrido (al tabular se desplaza la página y el panel), contaba
> capas fijas como si estuvieran en el flujo y tomaba la vuelta al principio por un salto. Corregido eso, **cero saltos**.
> El auditor entra en `cover-all`: la puerta pasa a **12 comprobaciones**.

> **31 oct · FASE V1 CERRADA.** Las quince tareas de verificación de la interfaz están hechas y la puerta de fase
> pasó entera: **test completo 110/110 suites · 2 034 comprobaciones · 0 fallos (399 s)**; **100/100 sondas en verde**
> (1 107 comprobaciones); **`cover-all --strict` con 12 comprobaciones y 7/7 inventarios**; **build** de 203 archivos
> sin ninguno suelto; y **la URL real** — <https://breadwire-beta.vercel.app> — sirviendo el contenido nuevo
> (`?v=bw-4b65c7ed696a`, con las claves de i18n de V1.13 dentro). Registro sin rojos, 779 ficheros.
>
> Lo que V1 encontró y arregló, por orden: **cuatro botones de zoom tapados** por la tarjeta de primeros pasos; **cinco
> controles apagados que no decían por qué**; **283 valores de estilo fuera de rejilla** y la escala convertida en
> comprobación; **la alineación medida** (0 casi-alineados); **77 combinaciones de ancho sin desbordes**; **contraste AA
> en los 14 temas** (de 281 fallos a 0); **el foco que no se veía** en dos campos y el orden del teclado medido; **el
> esqueleto de carga que no se anunciaba**; **93 atajos documentados y comprobados** (con `Ctrl+R` del IDE y la `R` del
> digital arreglados); **las tres lenguas completas** (106 claves nuevas); **el texto que se cortaba en tres idiomas**
> (22 cortes a 0); y **un solo juego de iconos** (16 trazos fuera de juego, corregidos).
>
> Queda **`home.html` sin verificar en foco e iconos** con motivo: la portada la está reescribiendo la otra mano. No se
> cierra como verificado lo que no se ha podido mirar.

> **31 oct · V2.01: cada pieza dice de qué hoja sale.** `docs/FUENTES.md` con las **16 piezas** del catálogo y
> `tools/t-fuentes.cjs` comparando lista y catálogo (en la puerta: 13 comprobaciones). **12 con hoja del
> fabricante** y **4 declaradas sin hoja** con su motivo —la resistencia genérica, y SG90, HC-SR04 y DHT11, que no
> tienen PDF del fabricante—. Con `--red`: 10 de 12 URLs responden 200 y 2 dan 403 al robot (onsemi). La
> **revisión** queda `sin leer` a propósito: no hay extractor de PDF en el equipo y no se inventa.

> **31 oct · V2.02: el patillaje, contra la hoja.** **16 fichas** en `tests/fixtures/hojas/` y una sección nueva en
> `datasheet.test.js` que compara cada una con la tabla `COMPONENT_SPECS` de `translator.js`. **8 piezas comparadas**
> y **8 sin modelo pata a pata** (NE555, 74HC08, tres placas y tres módulos): eso queda como deuda contada, no como
> aprobado. Los dos transistores tienen las mismas patas en otro orden —TO-92 E-B-C y C-B-E— y el potenciómetro
> numera 1-2-3 en la hoja y A-W-B en la app; las dos cosas se dicen en vez de taparse con una comparación laxa.

> **31 oct · V2.03 cerrada: un solo símbolo, y en zigzag.** `js/parts/symbols-ieee.js` con los **seis símbolos comunes**;
> el editor los usa tal cual y el simulador los envuelve en `scale(0.75)` —una forma, dos escalas—. La **resistencia pasa
> de rectángulo (IEC 60617) a zigzag (IEEE 315)**, que es lo que manda el plan y que el plan daba por hecho que ya se hacía.
> Antes las dos tablas dibujaban distinto: la fuente con círculo y signos en el editor y sin ellos en el simulador, y el
> inductor con tres arcos en uno y dos en el otro. **24 comprobaciones** en `symbology.test.js`. Queda dicho lo que falta:
> el módulo tiene **6** símbolos y el editor **34**, así que 28 tipos siguen sólo en su tabla.

> **31 oct · V2.04 sin verificar, y por qué.** Pide las **medidas en mm** del 2D contra la hoja, y esas medidas están en el
> plano mecánico del PDF: en este equipo no hay extractor (`pdftotext`, `pypdf`) y añadir uno sería una dependencia nueva.
> Lo que sí quedó medido: la app trabaja en **agujeros** de 2,54 mm (`P = 26 px`) y `COMPONENT_SPECS` lleva `step` por tipo,
> así que la separación es múltiplo del paso **por construcción**; lo que no se puede afirmar es que ese múltiplo sea el de
> la hoja. Se marca y se sigue: no se escribe «verificado» lo que no se ha leído.

> **31 oct · V2.07 cerrada: las invariantes del montaje, probadas.** `tests/invariants.test.js` traduce **cuatro circuitos**
> de formas distintas y mira el resultado **por su cuenta** —pieza sin sitio, dos patas en un agujero, tira con dos redes— sin
> fiarse de `verify()`. Y exige que **cada traducción traiga su `verify()` dentro**, que es lo que garantiza que se comprueben
> en todas y no en algunas. **18 comprobaciones**, incluida la de mover una pata al agujero de otra: lo ven las dos.
> Queda **sin verificar** «ningún cable que cruce una pieza»: pide la geometría del cuerpo, que se calcula al dibujar y no
> está en la traducción.

> **31 oct · V2.08 verificada: el golden ya estaba, y funciona.** 60 casos congelados (4 circuitos × 5 placas × opciones) y la
> comprobación de que están los 60 y salen **bit a bit** igual. Lo que faltaba era **probar la alarma**: cambiando `step` de la
> resistencia de 4 a 3, el golden se pone en rojo y dice cuál y qué se movió —«phaseMeter 2x2 0.95 — puentes 54 → 57 · longitud
> 615 → 765»—. Un golden que no se prueba nunca no se sabe si vigila.

> **31 oct · V2.09 no empezada, y por qué.** No pide comprobar lo que hay: pide **construir un segundo traductor** (fuerza bruta) para
> contrastar el real contra él en 500 esquemas. Son varios cientos de líneas nuevas —colocador exhaustivo, ruteo por red, formato de puente
> que `verify()` acepte— más un generador de netlists. Empezarla y dejarla a medias sería peor: un diferencial que no monta nada no
> contrasta nada. Lo que cubre hoy ese riesgo es parcial: `invariants.test.js` mira el resultado por su cuenta y el golden congela 60
> montajes, pero **ninguno es un oráculo independiente**, que es justo lo que falta.

> **31 oct · V2.10 cerrada: los siete bordes del traductor.** `tests/edge.test.js` con **29 comprobaciones**: 0 piezas, 1 pieza,
> 100 piezas, sólo cables, sin tierra, 2 placas y pieza girada. Cada caso exige que **no se cuelgue**, **no lance** y **diga algo** —montaje
> válido o error con texto—. Encontró **un defecto real**: un esquema **sin piezas** devolvía vacío **sin decirlo**; ahora dice «no hay nada
> que montar». Y deja escrito lo que el formato no tiene: **no se puede pedir la orientación** de una pieza (la elige el traductor, con tres
> valores), así que ese caso comprueba que la elige y que usa más de una.

> **31 oct · V2.06 cerrada y V2.05 sin verificar.** La revisión eléctrica **ya sabía** las reglas —17 códigos en
> `js/design/erc.js`— pero su cabecera decía «cada regla con prueba positiva y negativa en `tests/design-erc.test.js`» y
> **ese archivo no existía**. Ahora sí: **11 comprobaciones** sobre **siete reglas**, cada una con el caso que la dispara y
> el que no. Quedan diez reglas sin probar, listadas en la salida.
> **V2.05 (3D contra la hoja) va sin verificar**: pide milímetros ±0,2 del plano mecánico del PDF, el mismo muro que V2.04.

> **31 oct · V2.11 cerrada: el traductor es determinista, y se prueba.** 100 esquemas × 2 ejecuciones, **201 comprobaciones**, byte a
> byte. La tercera ejecución va **después de traducir otro circuito en medio**, que es donde se ven las fugas de estado. Los esquemas salen de un
> **generador con semilla**, así que un fallo se puede reproducir, y se comprueba que **los 100 montan algo**: comparar dos vacíos no prueba nada.
>
> **31 oct · V2.20 cerrada: los tres pasos, de ida y vuelta.** `tools/t-tres-pasos.cjs`: **20 esquemas** (generador con
> semilla) recorren esquema → 2D → 3D → 2D → esquema, **100 cargas**, y lo guardado vuelve **byte a byte** igual a lo
> sembrado; el 2D monta y el 3D dibuja en cada vuelta, y no hay un solo error de JavaScript. Un tropiezo por el camino:
> sembrar con `addInitScript` borraba en cada navegación el netlist que el editor acababa de guardar y el 2D se quedaba
> con el tablero vacío.
>
> **31 oct · V2.19 cerrada: guardar y abrir, sin perder nada.** `tests/project-format.test.js`, **6 comprobaciones**:
> los cuatro `.breadwire.json` y un analógico de prueba pasan el esquema con `schema-lite`; la ida y vuelta devuelve el
> proyecto **campo a campo** igual; un campo desconocido sobrevive; un volcado plano viejo migra conservando tablero y
> netlist; y el PDF sale bien formado —cabecera, `xref` con una entrada por objeto y `startxref` que apunta a ella,
> comprobado objeto por objeto—. **Defecto real encontrado**: `migrateProject` ponía `savedAt: null` y dejaba `sim:
> undefined`, y el esquema pide cadena y objeto: un archivo viejo migrado **no pasaba la validación**. Ahora las claves
> opcionales se omiten cuando no hay dato.
>
> **31 oct · V2.18 cerrada: deshacer y rehacer, con número.** `tests/editor-history.test.js`: **50 acciones** de las
> cinco clases que ocurren (colocar, mover, girar, cablear, cambiar bandas), **50 deshacer** y el estado **idéntico al
> inicial** comparado como JSON completo; **50 rehacer** devuelven el final. Y los dos bordes: deshacer de más devuelve
> `false` sin tocar el esquema, y una acción que no cambia nada no se apila. El cableado con la interfaz lo prueba la
> sonda del Traductor, que pulsa Deshacer y Rehacer de verdad.
>
> **31 oct · V2.17 cerrada: los botones del Traductor, también los que no se ven.** `cover-ui --strict`: **0 controles
> visibles sin sonda** y **0 deshabilitados sin motivo** en las tres páginas (133 + 93 + 94 = **320**). Los que sólo
> aparecen tras una acción se prueban con `tools/t-traductor-botones.cjs`, **25 comprobaciones**: el menú Archivo, Deshacer
> y Rehacer, el valor de la resistencia, el color del LED, el tamaño a mano («Personalizada» → −/+/columnas), la rejilla de
> placas, el aviso que se cierra y los cinco botones de la guía con sus estados apagados. El manifiesto sube de **309 a
> 350** filas con evidencia. Quedan **123 filas sin evidencia** en el Traductor, **75** de ellas el engranaje de temas, que
> es compartido y pide su propia sonda: se dice, no se esconde.
>
> **31 oct · V2.16 cerrada: la revisión no inventa problemas.** `tests/erc-golden.test.js` pasa la revisión por los **60
> circuitos del golden**, que son correctos: **0 errores y 0 avisos** —no «pocos»—, porque un aviso que se ignora enseña a
> ignorar también el que importa. Además, cada aviso tiene que apuntar a piezas que existen en su netlist, y las notas
> (`info`, que no acusan) sólo pueden ser la conocida: el 7805 del medidor sin condensadores.
>
> **31 oct · V2.15 cerrada: el aviso dice dónde, por qué y lleva a la pieza.** `tools/t-erc-panel.cjs`, **12
> comprobaciones** a 1280 y 375: el aviso nombra **D1**, explica el motivo, es un error y no una nota, y pulsar su
> referencia —o doble clic sobre el aviso entero— **selecciona la pieza en el dibujo**. **Encontró un defecto real a 375**:
> la pastilla «Diseño» quedaba **detrás de la paleta** (pastilla en y=621, paleta desde y=396) y el panel, `fixed` dentro
> de un lienzo con `transform` y `overflow:hidden`, se resolvía contra el lienzo y también quedaba tapado. A ≤640 la
> pastilla sube al borde superior y el panel se abre como hoja sobre la ventana.
>
> **31 oct · V2.14 cerrada: las siete reglas de la ficha, y cuatro más.** `design-erc.test.js` pasa de **11 a 19
> comprobaciones** sobre **once reglas**, cada una con su caso que la dispara y su caso que no. Las tres que faltaban
> —salida contra salida, entrada flotante, salida a un riel— **no eran analógicas**: las decide el motor del laboratorio,
> que es quien sabe qué pata es de salida, así que se montan con `createLab` y se comprueban contra el mismo
> `checkDigital` que usa el panel. Se añade la polaridad del electrolítico, que la ficha pedía bajo «polaridad
> invertida». **La cabecera de `erc.js` se corrige**: prometía prueba para cada regla y no era verdad; ahora lista las
> once probadas y nombra las cuatro que faltan, que también salen en la salida de la prueba.
>
> **31 oct · V2.13 cerrada: el traductor entra en su presupuesto.** `tests/perf.test.js` mide con las opciones de la app,
> calentamiento aparte y mediana de tres: **20 piezas 207 ms** (tope 300), **80 piezas 1 091 ms** y **100 piezas 1 552 ms**
> (tope 2 000). Antes, 100 piezas tardaban **4 209 ms**: el 80 % era la colocación, que recalculaba la caja de cada pieza ya
> puesta —recorriendo sus patas— por cada candidato y buscaba cada hueco con la cadena `${col}${row}`. Ahora las cajas y el
> índice de redes se calculan una vez por pieza, los huecos y nodos van en caché numérica, y el ruteo usa claves enteras en
> vez de `x|y` (celdas, aristas y el campo exacto). **El golden de 60 casos sigue bit a bit igual**: 2,7 veces más rápido sin
> cambiar un montaje. La prueba mira además que el montaje esté hecho —todas las piezas, sin problemas, verificando— para que
> un traductor que se rinde rápido no bata ningún récord.
>
> **31 oct · V2.12 cerrada: el mando separa y el cable no empeora.** `tests/density.test.js` mide los 60 casos contra v9.
> **17 de los 18 grupos** (circuito × disposición) abren de 5–7 a 29–30 columnas al subir el mando; el que no —el
> medidor de desfase en 2 × 1— está **ya lleno al 10 %** (30 + 30 columnas de 30), y eso se comprueba contra
> `balance.targets`, no se apunta a mano. Medir «cuánto ocupa el montaje» con la **suma** de las placas y no con el
> máximo fue lo que sacó a la luz que el medidor en 1 × 2 **sí** separa (13 → 30) aunque su primera placa esté llena y
> tapara a la segunda. Cable: **11 366 → 11 318 (−0,42 %)**; 9 casos mejoran, 46 igual y **5 empeoran 11 unidades
> (1,9 %)** —el medidor en 2 × 1, donde el optimizador cambió cable por 6 solapes menos—: están declarados con su tope
> y la prueba se pone roja si aparece uno nuevo o si el declarado crece. La versión anterior se congela con
> `tools/make-density-baseline.cjs`, que saca `translator.js` de `3ea10b8` y lo ejecuta igual.

**Qué es este documento**: lo que **hay** hoy, medido. Lo que **hay que hacer**
está en un solo sitio, **`planes/PLAN.md`**, en orden. Los planes 00, 03, 04,
06, 07 y 09, el resumen del 27, el reporte del 28 y la verificación del 26 se
fundieron en `PLAN.md` el 29 oct y se borraron (copia en
`backup/2026-10-29-pre-plan-unico/` y en git).

Regla: **si algo de aquí no cuadra con el código, gana el código** y se
corrige el documento. `tests/estado.test.js` vigila que cada prueba citada en
§1–§2 exista y la lance un lanzador.

---

## 0. Resumen

### Cifras medidas el 29 oct (en `D:`)

| Qué | Cuánto | Cómo se mide |
| --- | --- | --- |
| Páginas | **12** | `ls *.html` |
| Suites | **108** · batería completa **108/108 · 2 012 ok · 0 fallos · 655 s** · `--fast` **105/105 · 2 002 ok · 66 s** (29 oct, antes de publicar la beta.5) | `node tools/test.js [--fast]` |
| Sondas de navegador | **93/93 en verde · 1 189 comprobaciones · 2 711 s** (29 oct, antes de publicar), `t-visual` 16/16 con las referencias de la portada nueva y `t-i18n-scan` a 0. Contra `dist/` minificado como en Vercel: **4/4 · 47 ok** | `node tools/run-probes.cjs [--dist dist]` |
| Integrados del entorno digital | **119** con símbolo propio | `LAB_CHIPS` |
| Piezas de Arduino con modelo | **7 de 7**: servo SG90, HC-SR04, potenciómetro, LDR, DHT11, LCD 16×2 I²C y tira WS2812 | §1.1 |
| Placas | **3** (Uno, ESP32, Pico), dibujadas como son | `boards.js`, `board.js` |
| Plantillas | **22**: 4 digitales + 2 del Traductor + 8 del Simulador + 8 de Análisis | `ejemplos/index.json`, `ejemplos/entornos.json` |
| Retos con corrección | **10** | `ejemplos/retos/index.json` |
| Lecciones | **1** (ley de Ohm, en tres entornos) | `ejemplos/lecciones/index.json` |
| Piezas con ficha técnica | **16** | `js/parts/catalog.json` |
| Reglas del ERC | **18**: las 16 del netlist + `I_OVER` y `P_OVER` con lo que mide el solver | `js/design/erc.js` |
| Claves de idioma | **2 575** en inglés y en japonés | `audit-catalog` |
| Código que ninguna página carga | **1 070 líneas** en 8 módulos (§2) | `wc -l` |
| Disco | `C:` con **2,7 GB libres** · `D:` con 91 GB. Las sondas se pasan con `TEMP=D:	mp` para que el perfil de Chrome no vaya a `C:` (AGENTS §7) | `df -h` |

### Tres cosas que hay que saber antes de nada

1. **La copia buena es `D:readwirereadwire`.** La de
   `C:UsersAlejandroDocumentsAlgoritmosWireBoardreadwire` se quedó
   muy atrás y no tiene `.git`. Nadie debe trabajar ya en `C:`; si se borra
   es decisión del dueño (PLAN 0.1).
2. **Todo está publicado y en GitHub** desde el 29 oct (`1.0.0-beta.5`):
   `master` = `origin/master` y Vercel despliega cada push.
3. **El repositorio está ordenado**: `README.md` en la raíz, un solo plan
   (`planes/PLAN.md`), lo fechado en `docs/historia/` y fuera las capturas
   viejas y las sondas sueltas.

### Qué funciona hoy en producción

Los cuatro entornos (Traductor, Digital, Simulador, Análisis de circuitos),
las tres vistas de la protoboard (esquema, 2D, 3D), la cuenta con Google y «Mis
proyectos» contra Supabase, el asistente de circuitos con proxy propio, los
retos, las plantillas, la PWA y los tres idiomas, **en la versión `1.0.0-beta.5` del 29 oct**.

---

## 1. Lo implementado, con su prueba

Cada fila dice dónde vive y qué la comprueba. Si algo no tiene prueba al lado,
no está en esta tabla.

### 1.1 Motor y entornos

| Qué | Dónde | Prueba |
| --- | --- | --- |
| Traductor v10: esquema → protoboard 2D/3D, con `verify()` físico (huecos repetidos, cortos, patas en dos placas), reparación y cableado por distancia real | `translator.js` (script clásico) | `translator.test.js` 36 · `t-mount-2d` 25 · `t-mount-3d` 29 · `t-3d-parity` |
| Entorno digital: tabla de verdad → QM → esquema de compuertas → 119 integrados 74xx → Arduino | `js/digital/` | `digital` suites · `t-ttl` 31 · `t-menu-all` 45 · `t-chips` 16 |
| Compilador de Arduino a JavaScript con biblioteca de funciones soportadas | `js/digital/arduino/compiler.js` | `arduino.test.js` 30 |
| Blockly: bloques que generan el mismo C++ que compila el simulador | `js/digital/arduino/blocks.js` | `blocks.test.js` 15 · `t-blocks` 10 |
| Trazador serie | `js/digital/arduino/plotter.js` | `plotter.test.js` 5 |
| **Depurador del sketch**: pausa, paso a paso, puntos de ruptura (clic en la canaleta o Ctrl+B), línea actual y panel de variables globales | `js/digital/arduino/ide.js` + `runtime.js` + `$globals` del compilador | **`arduino-debug.test.js` 13 · `t-debug` 15** |
| Simulador analógico: continua, transitorio, osciloscopio, polímetro, generador | `js/sim/` | `transient.test.js` 13 · `t-scope` 16 · `t-gizmo` 8 |
| Análisis de circuitos (entorno 4): CC, CA con fasores, Thévenin, potencia compleja, barrido con **diagrama de Bode** | `circuitos.html`, `js/circuitos/` | **`circuitos.test.js` 15**: complejos, calculadora, impedancias, divisor, balance de potencias en los 8 ejemplos, el RC a su corte (1/√2 y −45°) y **el barrido**: el corte del RC a 0,0023 % de 1/(2πRC) y el ancho de banda del RLC a 0,0040 % de R/(2πL) |
| Una sola representación analógica con puente entre modelos | `js/analog/convert.js` (`simToNetlist`, `netlistToSim`) | `analog-convert.test.js` 15: los 8 ejemplos van y vuelven midiendo igual |
| Comprobador de diseño (ERC) con **18 códigos**: los 16 del netlist y **`I_OVER`/`P_OVER`** cuando se le pasa lo que ha medido el solver (`checkAnalog(netlist, { measured })`, con `measuredOf()` en `js/sim/limits.js`); sin medidas hace exactamente lo de antes | `js/design/erc.js`, `js/sim/limits.js` | **`design.test.js` 43 · `limits.test.js` 13** |
| Lista de materiales con CSV y columnas de proveedor | `js/design/bom.js` | `design.test.js` |
| **Exportar a Wokwi**: el netlist → `diagram.json` descargable desde «Exportar esquema» (la fuente de tensión no tiene equivalente allí y se avisa de lo que queda fuera) | `js/design/wokwi.js` + `js/editor/export-project.js` | **`wokwi.test.js` 8 · `t-wokwi` 6** |
| **Ficha de la pieza**: nombre, límites de la hoja de datos y aviso (o error) cuando lo medido se pasa, en el panel del Simulador; y `V_SUPPLY` en el ERC (la fuente contra lo que aguanta la pieza) | `js/parts/catalog.js`, `js/sim/app.js`, `js/design/erc.js` | **`catalog.test.js` 17 · `t-ficha` 9** |
| **Selector de placa** en el IDE: Uno / ESP32 / Pico, guardado en la pieza, con la RAM y las constantes de cada una y el corte de las patas que la pieza dibujada no saca | `js/digital/arduino/boards.js`, `ide.js`, `js/digital/board.js` | **`arduino-placa.test.js` 18 · `t-placa` 17** |
| **Cada placa se dibuja como es** (29 oct, 06 · N-07): una pieza por placa en `board.js` —cotas, patas, piezas y serigrafía—, leída igual por el 2D y el 3D. El Uno sigue tumbado y sin tocar; el ESP32 y la Pico van de pie, con su módulo, su chip, sus botones y sus patas rotuladas por GPIO. El LED de la placa es el de `LED_BUILTIN` de su núcleo | `js/digital/board.js`, `view2d.js`, `view3d.js`, `css/digital.css` | **`mcu-placas.test.js` 12 · `t-placa-dibujo` 19** |
| **Interrupciones por pata**: la tabla va por número de interrupción y cada placa dice a qué pata mira (0 → D2 y 1 → D3 en el Uno; cualquier GPIO en el ESP32 y la Pico, con `digitalPinToInterrupt` devolviendo la pata) | `js/digital/arduino/runtime.js` | **`arduino-placa.test.js` 18** |
| **La librería `Servo`** (29 oct, 06 · N-08): `#include <Servo.h>` ya no falta; `Servo brazo;` pide un mando al motor y `attach`/`write`/`writeMicroseconds`/`read`/`detach` se compilan contra él, con los topes del SG90 (544 µs = 0°, 2400 µs = 180°) | `js/digital/arduino/compiler.js`, `runtime.js` | **`servo.test.js` 11** |
| **El servo SG90 en la placa**: pieza de tres patas en su columna, con el cuerno que gira con el ángulo que manda el sketch —de dónde sale: del `Servo` atado a la pata donde va la señal—, dibujada en el 2D y en el 3D | `js/digital/lab/engine.js`, `view2d.js`, `view3d.js`, `app.js`, `digital.html`, `css/digital.css` | **`t-servo` 10** |
| **El sensor HC-SR04**: `pulseIn()` devuelve `distancia · 58` µs porque el sensor **contesta** (`io.pulse`), no porque se simule el pulso; pieza de cuatro patas con su deslizador de 2–400 cm, en el 2D y en el 3D | `js/digital/arduino/runtime.js`, `attach.js`, `lab/engine.js`, `view2d.js`, `view3d.js`, `app.js`, `digital.html` | **`sonar.test.js` 6 · `t-sonar` 13** |
| **El potenciómetro y la LDR** (29 oct, 06 · N-08): dos módulos de tres patas —VCC, AO, GND— con deslizador. **`analogRead()` deja de ser blanco o negro**: la pieza dice lo que leería el ADC, de 0 a 1, y el motor lo escala a la resolución de su placa (1023 en el Uno, 4095 en el ESP32). El potenciómetro enseña su cursor y la LDR su cara, más clara con más luz; el deslizador de la barra cambia de rótulo («Posición» / «Luz») | `js/digital/lab/engine.js` (`analogValue`), `arduino/attach.js` (`io.analog`), `runtime.js`, `view2d.js`, `view3d.js`, `app.js`, `digital.html` | **`analog-parts.test.js` 13 · `t-analog` 17** |
| **El DHT11** (29 oct, 06 · N-08): `#include <DHT.h>` ya no falta. `DHT dht(2, DHT11)` guarda su pata y `begin`/`readTemperature`/`readHumidity` preguntan a la pieza qué mide; sin sensor cableado avisa y devuelve 0. Pieza de tres patas con su rejilla y **dos deslizadores** (0–50 °C y 20–90 %), en el 2D y en el 3D | `js/digital/arduino/compiler.js`, `runtime.js`, `attach.js`, `lab/engine.js`, `view2d.js`, `view3d.js`, `app.js` | **`dht.test.js` 11 · `t-dht` 15** |
| **La tira WS2812** (29 oct, 06 · N-08, PLAN 2.1): `#include <Adafruit_NeoPixel.h>` y `Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)` con `begin`, `setPixelColor(i, r, g, b)` / `setPixelColor(i, color)`, `Color`, `fill`, `clear`, `setBrightness`, `getBrightness` y `numPixels`. **`setPixelColor` y `fill` escriben en el búfer y `show()` lo vuelca en la pieza**: sin `show()` no se enciende nada. El brillo se aplica al enseñar y el color se guarda como `r, g, b` (las banderas `NEO_*` son opacas). Pieza de tres patas con sus píxeles en el 2D y cubos emisivos en el 3D | `js/digital/arduino/compiler.js`, `runtime.js`, `attach.js`, `lab/engine.js`, `view2d.js`, `view3d.js`, `app.js` | **`ws2812.test.js` 12 · `t-ws2812` 13** |
| **El LCD 16×2 por I²C** (29 oct, 06 · N-08): `#include <LiquidCrystal_I2C.h>` y `LiquidCrystal_I2C lcd(0x27, 16, 2)` con `init`, `backlight`, `display`, `cursor`, `blink`, `clear`, `home`, `setCursor`, `print`, `println` y `write`. La memoria del HD44780 —**40 columnas por fila, 16 a la vista**— vive en la pieza, así que lo que se escribe fuera de la ventana no se ve, como en la placa. El I²C no se simula: basta con que el SDA llegue al micro | `js/digital/arduino/compiler.js`, `runtime.js`, `attach.js`, `lab/engine.js`, `view2d.js`, `view3d.js`, `app.js` | **`lcd.test.js` 15 · `t-lcd` 13** |
| **Pieza que se pasa de su hoja de datos**: anillo rojo y humo si supera el máximo absoluto, ámbar si pasa de lo recomendado, igual en el esquemático y en el 2D | `js/sim/limits.js`, `js/sim/schematic.js`, `js/sim/view2d.js` | **`limits.test.js` 12 · `t-brillo` 12** |
| **Barra de la protoboard corta y con atajos**: una frase de 6 palabras (el detalle al `title`) y G/C/F/L en 2D, G/F/L en 3D, con su tecla en el tooltip | `js/protoboard/highlighting.js`, `main.js`, `configuration.js` | **`status-text.test.js` 7 · `t-atajos` 15** |
| **Barra de la protoboard agrupada**: «Placa» (tamaño, nº de placas y rieles dentro), «Montaje» y «Editar»; 6 controles visibles a 1366 px en el 2D y 5 en el 3D, sin jerga | `js/protoboard/module-picker.js`, `configuration.js`, `css/theme.css` | **`t-barra` 22** |
| **Primeros pasos en el esquema**: globo con tres misiones (pila, LED, unirlos) que se marcan solas por hechos del modelo y se van al montarlo | `js/missions.js`, `js/editor/main.js` | **`t-misiones` 16** |
| **Cuota del asistente por usuario** ◑: el panel manda `Authorization: Bearer` con la sesión (hecho); `api/bot.js` lo lee desde un cambio **sin commit** del 29 oct, y en producción no cuenta por usuario hasta que estén el commit, el push y `SUPABASE_JWT_SECRET` (PLAN 0.4 y D-2) | `js/auth/session.js` (`token()`), `js/bot/client.js`, `js/bot/panel.js` | **`jwt.test.js` 12 · `bot-auth.test.js` 8** |
| **Corriente en el 3D**: cada cable corre a la velocidad de su corriente y en su sentido, con botón «Corriente» y atajo C; el reparto por puentes sale de la ley de nudos. El 2D **recuerda** su ajuste entre visitas, como el 3D | `js/protoboard/flow3d.js`, `protoboard3d.html`, `js/sim/app.js` | **`flow3d.test.js` 10 · `t-flow3d` 15 · `t-brillo` 14** |
| **Guía en PDF con miniaturas**: una página por paso, con la captura del 3D de ese paso y la pieza nueva encendida | `protoboard3d.html` (`#guidePrint`), `js/editor/pdf.js` | **`t-guia-pdf` 10** |
| **Capturar el 3D**: PNG de la escena, sin fondo ni barras, desde «Editar» | `protoboard3d.html` (`#shot3d`) | **`t-captura` 8** |
| **El `.ino` que se lleva**: botón en el IDE del entorno digital que descarga el sketch en C++ de Arduino, con su cabecera (placa, chip y los tres pasos), para abrirlo en el IDE de Arduino y subirlo a una placa de verdad | `js/digital/arduino/ino.js` (nuevo, puro), `ide.js` | **`ino.test.js` 9 · `t-arduino` 28** |
| **El 555**: pieza del Simulador que oscila de las dos maneras. **Cableado** —R1, R2 y C en el montaje, el condensador cargándose de verdad entre Vcc/3 y 2·Vcc/3— o en **modo comportamiento** —la onda sale de las fórmulas con las R y C del panel—. Cuál, lo decide el montaje: con TRIG, THRESH y DISCH puestas es el de verdad; sin ellas, la caja negra, y el panel lo dice | `js/sim/model.js`, `symbols.js`, `transient.js`, `ne555-model.js`, `solver.js`, `scope.js`, `app.js`, `store.js`, `layout.js`, `view2d.js`, `view3d.js`, `js/parts/ne555.js` | **`ne555` 10 · `ne555-model` 12 · `ne555-symbol` 10 · `ne555-behaviour` 18 · `t-555` 29 · `trace-555`** |
| **El traductor congelado (red de seguridad de E-06)**: 60 casos reales con las opciones de la app, y la huella de lo que devolvió cada uno. Si el corte en módulos cambia una sola colocación, un solo puente o un solo metro de cable, la prueba lo dice con el caso y el delta | `tests/fixtures/translator-golden.json`, `tools/make-translator-golden.cjs`, `tools/_golden-cases.cjs` | **`translator-golden.test.js` 2 (61 s, `slow`)** |
| Exportar a SPICE y a KiCad | `js/design/export.js` | `design.test.js` |
| Proyecto guiado paso a paso | `js/design/guide.js` | `design.test.js` |
| Diagnóstico «¿Por qué no funciona?» en cinco preguntas | `js/design/diagnose.js` | `t-shopping` |
| Lista de la compra con precios, margen y enlaces; moneda y tienda configurables | pestaña Materiales | `shopping.test.js` 8 · `t-shopping` 8 |
| Retos con corrección automática: la tabla se **recalcula** desde la definición | `js/challenge.js` + 10 retos | `challenge.test.js` 12 · `t-challenge` 10 |
| Vista «Sólo conexiones»: una estrella por red sobre la placa | `js/protoboard/net-view.js` | `net-view.test.js` 7 · `t-netview` 12 |
| Corriente animada por cable (esquemático y vista 2D del Simulador) | `js/sim/flow.js`, `view2d.js` | `sim-wires.test.js` 21 |
| Compartir por enlace sin nube, comprimido y validado | `js/share-url.js` | `share-url.test.js` 11 · `t-share` 8 |
| Insertar en otra web (`?embed=1` + botón «Insertar»), sin tocar el almacén del visitante | `js/embed.js` | comprobado en Chrome; ver §3.1 para el paso que falta |

### 1.2 Cuenta y nube

| Qué | Dónde | Prueba |
| --- | --- | --- |
| Login con Google y enlace mágico, con la nube **encendida en producción** | `js/auth/`, Supabase `rmiucqnqducjzfeooywg` | `t-account` 35 · en Chrome real contra el sitio: botones activos, 0 errores |
| «Mis proyectos»: guardar, abrir, duplicar, borrar, buscar, miniaturas | `projects.html`, `js/auth/projects-page.js`, `thumb.js` | `t-projects` 81 |
| Cola sin conexión, conflictos y reintentos | `js/auth/cloud.js`, `db-supabase.js` | `cloud.test.js` 21 |
| Autoguardado con indicador y sin perder nada sin red | `js/auth/autosave.js`, `cloud-status.js` | `t-account` |
| Exportar mis datos y borrar la cuenta | `js/auth/account-data.js` | `account-data.test.js` 17 |
| Preferencias (tema e idioma) que viajan con la cuenta, con «lo local manda» | `js/auth/account-data.js` | `account-data.test.js` |
| Importar lo que ya había en este equipo, preguntando una sola vez | `js/auth/import-local.js` | `import-local.test.js` 19 |
| Esquema y políticas RLS aplicados | `supabase/migrations/0001_init.sql` | `profiles` y `projects` responden 200 con `[]` al rol anónimo |
| Cabeceras de seguridad por página (CSP estricta en 11 de 12; `digital.html` con `'unsafe-eval'` por el micro) | `vercel.json` | `t-csp` 67 |
| Publicación: `dist/` con `buildCommand`, nube inyectada en el build, sin filtrar `planes/` ni `docs/` | `vercel.json`, `tools/build-deploy.js` | 12/12 páginas 200 · `planes/`, `docs/`, `tests/`, `tools/` dan 404 |

### 1.3 Asistente y datos

| Qué | Dónde | Prueba |
| --- | --- | --- |
| Texto → circuito verificado, con proxy propio, caché, límite diario y bucle de corrección | `js/bot/`, `api/bot.js` | `bot.test.js` 76 · `bot-eval.test.js` 8 (60/60 con proveedor de mentira) |
| **Cuota del asistente por usuario** cuando hay sesión: el token de Supabase se verifica (HS256, caducidad y `role`) y cuenta `u:<id>`; sin token, con uno malo o sin el secreto, cuenta por IP | `api/bot.js`, `api/_lib/jwt.js`, `js/bot/client.js` | **`bot-auth.test.js` 15 · `jwt.test.js` 12** |
| Formato de proyecto documentado y publicado | `formato/proyecto.schema.json`, `docs/FORMATO-PROYECTO.md` | `bw-check.test.js` 10 |
| `breadwire` como comprobador en CI: formato, ERC, montaje, simulación, tabla y sketches | `tools/bw-check.cjs` | `bw-check.test.js` 10 · paso en `.github/workflows/test.yml` |
| Plantillas: 4 digitales con su tabla de verdad recalculada + 18 de los otros entornos | `ejemplos/` | `templates.test.js` · `t-templates` 18 |
| PWA instalable, con la versión del worker sellada por el build | `manifest.webmanifest`, `sw.js` | `pwa.test.js` 8 · `t-pwa` 6 |
| Tres idiomas con barrido automático, **sin textos sin clave**: también los `aria-label`, los `title`, los cinco títulos de página y la insignia «beta» | `js/i18n.js`, `js/i18n-ja.js` | `i18n.test.js` 9 · **`t-i18n-scan` 0** en inglés (en japonés, 1: un `placeholder` de correo) |

### 1.4 Interfaz

| Qué | Dónde | Prueba |
| --- | --- | --- |
| Portada rediseñada (28–29 oct, **sin commit**): cabecera con marca, héroe con recorrido por los cuatro entornos y capturas reales, tarjetas que hacen de guía, ficha técnica, lecciones, plantillas y retos, colegios; la mascota con todas sus animaciones; fondo animado opcional en la tuerca | `home.html`, `css/home.css`, `js/home-hero.js`, `js/home-bg.js` | `t-home` 23 · `t-templates` · `t-lessons` |
| La puerta (rediseñada el 28 oct, **sin commit**): presentación, «Empezar sin cuenta», «Iniciar sesión» sólo si hay nube, captura real por entorno; una sola vez por navegador | `login.html`, `css/login.css` | `t-account` 35 · `t-buttons` · Chrome contra el sitio |
| **La puerta como paso 1 de cada visita**: cualquier página abierta sin pasar por ella vuelve a `login.html` (antes sólo `/` estaba redirigido y `home.html` entraba directo) | `js/gate.js` (script clásico en el `<head>` de las 8 páginas de la app) | **`t-gate` 17** |
| Nunca abrir vacío: tarjeta «Empieza por aquí» en esquema, 2D y 3D | `js/editor/rendering.js` | `t-empty` 12 |
| **Área táctil de 40 px** en la × del globo de primeros pasos, sin mover el dibujo ni el globo (la caja del botón crece y se compensa con márgenes negativos) | `css/editor.css` (`.bw-mis-x`) | **`t-mobile` 6/6 · `t-misiones` 17** |
| Siete temas, cuatro secretos y «Color propio», con contraste comprobado | `js/theme.js`, `css/theme.css` | `t-a11y` 14 |
| **Versiones del proyecto**: guardar una foto, listar y volver a una (grupo del engranaje, sólo donde hay proyecto) | `js/versions.js`, `js/versions-ui.js` | **`versions.test.js` 9 · `t-versions` 9** |
| **Lecciones guiadas**: tarjeta en la portada con el progreso y barra «paso 2 de 3» en los entornos | `js/lessons.js`, `js/lessons-ui.js`, `ejemplos/lecciones/` | **`lessons.test.js` 12 · `t-lessons` 14** (usa el filtro de ruido de navegación, y lo comprueba) |
| Sistema de diseño escrito a partir de los tokens reales | `docs/DISENO.md` | — (documento) |
| 12 páginas sin errores de consola ni 404 | — | `audit-pages` 12/12 · `t-a11y` |

### 1.5 Herramientas y casa

| Qué | Dónde |
| --- | --- |
| Servidor de desarrollo sin dependencias | `tools/serve.js` (`PORT=3000 node tools/serve.js`) |
| Paquete de publicación con ofuscación opcional, **minificación** de `js/` y `css/` (3 364 → 1 933 KB), nube inyectada y **la versión del despliegue en las URLs** de `css/` y `js/` (`?v=bw-…`, lo que permite servirlas un año con `immutable`) | `tools/build-deploy.js`, `tools/asset-version.cjs` | **`t-cache` 7 · `t-dist-pages` 24** (sondas de `dist/`) |
| **Este documento se comprueba solo**: cada `*.test.js` y cada sonda que cita §1–§2 existe **y lo lanza un lanzador**, y lo que apuntan las dos tablas existe. Es el guardián de los tres huérfanos que aparecieron en dos noches | `tests/estado.test.js` | **`estado.test.js` 6** |
| **Mapa de lo que ninguna suite ejecuta**: corre la batería con la cobertura de V8 y lista los módulos de `js/` que no toca ninguna prueba. Con la batería completa, **147 de 188** medidos el 29 oct (con la suite de `circuitos` son algunos más); los que quedan son casi todos la capa de DOM, que se prueba con las 88 sondas y no con suites | `tools/coverage-map.cjs` | `--all` 147/188 · `--fast` 116/188 |
| Lanzador de sondas que comprueba que el servidor del 3000 es de hoy | `tools/run-probes.cjs` |
| Vigilancia de duplicados | `tools/dup-report.cjs --check` |
| **Los documentos cuentan lo que hay**: cifras de suites y sondas, doce páginas, cuatro entornos, tres placas y seis piezas de Arduino; y ninguna referencia a planes que ya no existen | `docs/PROYECTO.md`, `AGENTS.md`, `llms.txt`, `ai-info.md`, `knowledge.md` | el `grep` de las frases viejas, sin restos en los documentos vivos |
| **`@ts-check` en los tres módulos puros de `js/circuitos/`** (`complex`, `calc`, `analysis`) y el «0 dB» del Bode: sin el `Math.abs(top) < 1e-3 ? 0 : top`, el máximo se leía «-0,0000 dB» por ruido de coma flotante. **Sin comprobar con `tsc`**: no está instalado y `C:` no tiene espacio para bajarlo (D-14, que lo lleva al CI) | `js/circuitos/`, `jsconfig.json` | `circuitos.test.js` 15 · `t-templates` 18 · el panel del Bode enseña «0 dB» (medido en Chrome) |
| **Ningún texto promete más de lo que hace el service worker**: el manifest decía «Funciona sin conexión» y ahora dice «lo que ya abriste»; `ai-info.md`, `llms.txt` y la portada ya lo decían así | `manifest.webmanifest` | `pwa.test.js` 8 · `t-pwa` 6 |
| Reglas de la casa (cabecera = marca + tuerca, no decir de dónde salió el material, copia antes de algo estructural) | `AGENTS.md` |

---

## 2. Bases: código escrito que todavía no usa nadie

**Esto es lo más importante que hay que saber antes de seguir.** Hay ocho
módulos escritos que **ninguna página carga**. Siete de ellos sí los ejecuta una
prueba —`js/digital/translate.js` en `analyze.test.js`, `js/digital/sim.js` en
`digital.test.js`, `js/classpack.js` en `classpack.test.js` (28 oct),
`js/pcb/board.js` en `pcb-board.test.js`, las islas `netlist` y `schematic` en
`digital-netlist`/`digital-schematic.test.js` y `js/auth/community.js` en
`community.test.js` (29 oct)—, así que al menos se sabe que no revientan. Al
que queda —`js/digital/arduino/upload.js`— no lo toca nadie: pide un puerto
serie de verdad y no se puede probar sin hardware. No están «medio hechos»: están escritos y sin conectar. La tentación
es contarlos como avance; en realidad son deuda.

Se comprobó con `grep` sobre `*.html`: cero referencias desde las páginas.

| Módulo | Líneas | Qué dice hacer | Qué le falta |
| --- | --- | --- | --- |
| `js/classpack.js` | 94 | Paquete de clase (retos + instrucciones), resultado del alumno y hoja del profesor. **El paquete lleva `id`** y la hoja empareja por él; un resultado viejo cae al título y sale con `legacy: true` | Las tres pantallas (PLAN 2.2). **Ya tiene prueba**: `classpack.test.js` **15** |
| `js/pcb/board.js` | 138 | Huellas THT, colocación en rejilla, ratsnest (árbol mínimo por red), cruces = puentes, vista SVG | Enrutador, reglas de diseño, Gerber/KiCad y pantalla. **Ya tiene prueba**: `pcb-board.test.js` 12 |
| `js/auth/community.js` | 75 | Denuncias, clases, tareas y entregas contra Supabase | El SQL **no está aplicado** (§4) y no hay pantallas. **Ya tiene prueba**: `community.test.js` 8 |
| `js/digital/arduino/upload.js` | 50 | Detección de Web Serial y apertura del puerto | **No se conecta a propósito**: para flashear hace falta un compilador nativo (`arduino-cli` o `avr-gcc` en WebAssembly) y el de breadwire produce JavaScript, no código máquina. Conectarlo hoy sería un botón que no puede hacer su trabajo. Mientras tanto, el `.ino` se descarga y lo sube cada uno (§1.1, 06 · N-09) |
| `js/digital/netlist.js` | 232 | Modelo de netlist del entorno digital | Nada lo importa: isla. **Ya tiene prueba**: `digital-netlist.test.js` 12 (tablas de verdad) |
| `js/digital/translate.js` | 148 | Traducción tabla/expresión del entorno digital | Nada lo importa: isla |
| `js/digital/sim.js` | 73 | Simulación del entorno digital | Nada lo importa: isla |
| `js/digital/schematic.js` | 260 | Dibujo del esquemático digital | Nada lo importa: isla. **Ya tiene prueba**: `digital-schematic.test.js` 7 |

**1 034 líneas en total** (713 de las cuatro islas + 321 de las cuatro bases).
`js/versions.js`, `js/design/wokwi.js`, `js/lessons.js`, `js/parts/catalog.js`,
`js/parts/ne555.js` y —el 28 oct— **`js/sim/ne555-model.js`** ya no están aquí: se
conectaron con su cara y su prueba (§1).

Las cuatro islas de `js/digital/` son de una versión anterior del entorno
digital: la que hoy se usa es `js/digital/app.js` con `lab/`. **Borrar las
islas es decisión del dueño** (PLAN D-9): se lleva por delante las suites
que las nombran (`analyze`, `digital-netlist`, `digital-schematic` y la parte
de `digital` que usa `sim.js`). Mientras no se borren, están en el paquete publicado sin que nadie las
use.

Hay otra base que **sí está conectada** y no aparece arriba:
`js/digital/arduino/boards.js` (registro de placas, lo usan el compilador y el
micro; `arduino.test.js` 30). Y `js/embed.js` lo importan `js/sim/app.js` y
`js/circuitos/app.js`, así que está vivo en el Simulador y en Análisis.

---

## 3. Lo que falta

**Todo lo pendiente está en `planes/PLAN.md`, en el orden en que conviene
hacerlo**: fase 0 (proteger lo hecho), fase 1 (lo roto), las decisiones del
dueño, lo empezado, lo que necesita la nube, la interfaz grande, el asistente y
el largo plazo. Este documento no repite la lista, para que no vuelvan a
contradecirse.

## 4. Roto o mal hoy (medido el 29 oct)

Hechos, no tareas: la tarea que arregla cada uno está en `PLAN.md`.

| Qué | Cómo se ve | PLAN |
| --- | --- | --- |
| **51 commits sin subir** | GitHub y el sitio publicado van por detrás; si este disco falla, se pierden | 0.2 |
| **Dos copias del proyecto** | `C:` parada en `2fe6369` y llena; `D:` la viva | 0.1 |
| **`t-visual` 12/16** | Rojas `home` y `home-menu` (×2 tamaños): la portada cambió de verdad y las referencias son de antes | 0.3 |
| **La cuota por usuario del asistente no está probada en producción** | El código y su prueba están (0.4, `bot-auth.test.js` 15), pero falta el secreto en Vercel y comprobarlo con dos cuentas | D-2 · 2.4 |
| **218 KB del SDK de Supabase en las doce páginas** | Se pide al arrancar también sin cuenta (`initAccountMenu()` → `session.ready()`) | 3.3 |
| **La política de privacidad no nombra al proveedor de IA** | `privacidad.html` dice que sin cuenta «no recoge nada», pero el asistente envía la pregunta y el circuito a Gemini o Groq | 1.3 · D-6 |
| **La interfaz sale en inglés por defecto** | `DEFAULT_LANG = 'en'`: un alumno con el navegador limpio ve «Welcome to breadwire» | D-11 |
| **`0002` sin aplicar** | `classes`, `class_members` y `reports` dan 404 `PGRST205` | D-1 |
| **`keepalive.yml` sin secretos** | El workflow diario existe pero no hace nada; el plan gratuito de Supabase se pausa | D-15 |
| **1 070 líneas que nadie carga** (§2) | Viajan en el paquete publicado | D-9 · 3.2 |
| **El reparto de ficheros no se cumplía** | `COORDINACION.md` daba `js/digital/` a la interfaz y la verificación commiteaba allí (N-07, N-08) | reescrito el 29 oct |

---

## 5. Planes cerrados y tareas retiradas

Se eliminaron sus ficheros porque no les queda nada por hacer. Lo que había en
ellos y lo que sigue abierto, aquí.

**El 29 oct, los planes 03, 04, 06, 07 y 09 se fundieron en `PLAN.md`** con
todo lo que les quedaba (y su diseño); sus ficheros, el `00-LEEME`, el resumen
del 27, el reporte del 28 y la verificación del 26 se borraron.

### Plan 08 · breadwire frente a la competencia — **cerrado el 27 oct**

Diez tareas, todas hechas. Se borra el fichero porque no le queda nada.

- **C-02** nunca abrir vacío · **C-03** «Para colegios y docentes» en la portada
  · **C-04** formato publicado (`formato/proyecto.schema.json` + `schema-lite`)
  · **C-05** `tools/bw-check.cjs` · **C-07** el compilador nombra la biblioteca
  que falta (+ `docs/ARDUINO-COMPAT.md`) · **C-08** vista de redes
  (`js/protoboard/net-view.js`) · **C-09** 22 plantillas (`t-templates` 18).
- **C-06**, el depurador del sketch: pausa, paso a paso, puntos de ruptura y
  panel de variables (`arduino-debug.test.js` 13 · `t-debug` 15).
- **C-10**, la corriente en el 3D, cerrada la última: `js/protoboard/flow3d.js`
  reparte la corriente de cada red entre sus puentes con la ley de nudos, y cada
  cable corre a la velocidad de su corriente y en su sentido. Botón
  **Corriente** y atajo **C** (`flow3d.test.js` 10 · `t-flow3d` 15).
- **C-01** no era de este plan: es N-12 (plan 06) y T4 (plan 03). Se quedó
  duplicada y desapareció con el fichero.

### Plan 01 · Login con Google y proyectos en la nube — **cerrado el 27 oct**

Código completo y funcionando en producción. Las 19 tareas (L-01…L-19) están
hechas, incluidas las dos que eran del dueño: **L-01** (cliente OAuth de Google,
comprobado: `GET /auth/v1/authorize?provider=google` responde 302 a
`accounts.google.com` con Client ID real) y **L-02** (proyecto de Supabase
`rmiucqnqducjzfeooywg`, `0001_init.sql` aplicado, claves en
`supabase/cloud.json` e inyectadas en el build).

Arquitectura, para quien la necesite después: el SDK de Supabase se pide con
`import()` dinámico en `js/auth/client.js` (217 KB que la mayoría de visitas no
usa); con `js/auth/config.js` vacío no se descarga nada y la app es local; el
grupo de cuenta vive dentro del engranaje, no en la cabecera; la cola sin red
está en `js/auth/cloud.js` y el habla con Supabase en `db-supabase.js`, para
poder probar la cola sin red. El detalle por tarea está en `docs/PROYECTO.md`
§4.34–4.36.

**Lo que sigue abierto del plan 01** (y ya no es un plan, son tres líneas de
§3.1): L-16 revisión legal, L-18 dominio y consentimiento —el dominio bonito
está en un proyecto viejo de un amigo, que lo tiene que borrar él— y comprobar
que la pantalla de consentimiento no esté en modo Prueba. **Ninguna de las tres
es código**: `js/auth/` no tiene nada pendiente.

### Plan 02 · Pendientes y prioridades — **cerrado el 27 oct**

Era la lista de prioridades. P0 entero (repo, CI, migración, `dist/`
publicable) y P1 entero están hechos; los tres rojos del traductor v10 que
quedaban los cerró Claude Code el mismo día. De las quince ideas de P2, **nueve
están hechas**: el login con la nube (P2-01, que pasó a ser el plan 01), el ERC,
la BOM, los instrumentos, el trazador serie, Blockly, los proyectos guiados, la
exportación a KiCad/SPICE y la PWA.

**Lo que sigue abierto de este plan son siete cosas**, y ninguna vive ya aquí:

| ID | Qué falta | Dónde está ahora |
| --- | --- | --- |
| **P1-01** | El **7477**: sin hoja de datos no hay patillaje que verificar | §3.1 |
| **P2-07** | Galería pública: compartir ya funciona (`setPublic`), pero **no hay página de galería** ni botón «Denunciar» | plan 03 · T1 |
| **P2-08** | Clases para profesores | plan 03 · T4 (necesita `0002`) |
| **P2-10** | Asistente, fase 3: **B-10, B-11 y B-12** | plan 04 |
| **P2-12** | Más microcontroladores: `boards.js` ya tiene ESP32 y Pico y el compilador los acepta, pero **la interfaz sólo ofrece el Uno** (el `<select>` del IDE elige qué Arduino hay en la placa, no el modelo) | plan 06 · N-07 |
| **P2-14** | `?embed=1`: hecho en `simulador.html` y `circuitos.html`; falta **abrir `frame-ancestors`** para que otra web pueda insertarlos | plan 03 · T5 |
| **P2-15** | Del protoboard a una PCB de una cara: sólo está la base (`js/pcb/board.js`) | plan 03 · R5 |

Y dos datos de este plan que estaban mal: el `start_url` del manifest es
`./home.html`, no `/start.html` (P2-13), y P2-14 figuraba como «no hay
`?embed=1` en ninguna página» cuando ya está en dos.

### Plan 05 · Urgentes — **cerrado el 27 oct**

Las once tareas: U-01 (remoto y `push`) ✅, U-03 ✅, U-04 (publicado) ✅,
U-05 (métricas) ✅, U-06 (`AGENTS.md`) ✅, U-07 (sondas visuales) ✅,
U-08 (build sin este PC) ✅, U-09 (raíz limpia) ✅, U-10 (dos modelos
analógicos: decidido, el netlist es la verdad y `convert.js` hace de puente) ✅,
U-11 (material ajeno fuera del árbol) ✅.

**Lo único que queda: U-02, la copia fuera del disco** (§3.1). Y una advertencia
sobre U-07: la sonda visual está en rojo hoy por las referencias, no por el CSS
(§4).

### IF-07 · modo Aula (plan 09) — **retirado y borrado el 27 oct**

No es un plan cerrado sino una tarea que el dueño mandó quitar: «no hace
absolutamente nada productivo». Se **borró**, no se dejó apagado: `js/aula.js`,
sus dos bloques de `css/shell.css`, las cuatro claves de idioma (`Modo aula`,
`Encendido`, `Apagado` y el `title` del botón), la sonda `t-aula` y su entrada en
`tools/run-probes.cjs`, y la sección 7 del plan 09 (que vuelve a tener seis
propuestas, renumeradas 7/8/9).

Lo que hacía, para que no se repita la idea sin saber qué costó: ponía
`<html class="bw-aula">` y con esa clase subía `zoom: 1.12`, agrandaba los
rótulos del lienzo (`.ref` 13→17 px, `.pinout` 10.5→15, `.lbl` 11→14,
`.pin-lbl` 7→11, `.netview-lbl` 11→15), escondía el asistente y se recordaba en
`wireboard.aula.v1`. Se encendía con un interruptor en el engranaje, con la tecla
`F` y con `?aula=1`. Nunca llegó a tener contraste ni a ocultar el inspector.

`grep` de `bw-aula`, `initAula`, `sp-aula` y `wireboard.aula` no devuelve nada:
no queda código muerto. Y las sondas de las ocho páginas no eran suyas, así que
no se pierde cobertura.

---

## 6. Orden

Está en **`planes/PLAN.md`**. Ya no hay orden recomendado en dos sitios.

---

## 7. Registro de cambios

El registro largo (del 26 al 29 oct, con cada cierre y sus trampas) se movió a
`docs/historia/ESTADO-registro-hasta-2026-10-29.md`. Desde aquí, una línea por
cambio; el detalle va en `CHANGELOG.md` y en el commit.

- **2026-10-29**: **auditoría y plan único.** Se midió todo en `D:` y se
  contrastó cada plan con el código. Se corrigió en este documento: el ERC
  tiene 16 reglas (no 14); Análisis tiene `circuitos.test.js` 13, pero el Bode
  no tiene prueba; la cuota por usuario está ◑ (el servidor sólo la lee en un
  cambio sin commit); el rojo de `t-mobile` es del globo de misiones, no de la
  portada; hay 51 commits sin subir; hay dos copias del proyecto. Los planes se
  fundieron en `PLAN.md` y se borraron.
**Qué es este documento**: lo que **hay** hoy, medido. Lo que **hay que hacer**
está en un solo sitio, **`planes/PLAN.md`**, en orden. Los planes 00, 03, 04,
06, 07 y 09, el resumen del 27, el reporte del 28 y la verificación del 26 se
fundieron en `PLAN.md` el 29 oct y se borraron (copia en
`backup/2026-10-29-pre-plan-unico/` y en git).

Regla: **si algo de aquí no cuadra con el código, gana el código** y se
corrige el documento. `tests/estado.test.js` vigila que cada prueba citada en
§1–§2 exista y la lance un lanzador.

---

## 0. Resumen

### Cifras medidas el 29 oct (en `D:`)

| Qué | Cuánto | Cómo se mide |
| --- | --- | --- |
| Páginas | **12** | `ls *.html` |
| Suites | **108** · batería completa **108/108 · 2 012 ok · 0 fallos · 655 s** · `--fast` **105/105 · 2 002 ok · 66 s** (29 oct, antes de publicar la beta.5) | `node tools/test.js [--fast]` |
| Sondas de navegador | **93/93 en verde · 1 189 comprobaciones · 2 711 s** (29 oct, antes de publicar), `t-visual` 16/16 con las referencias de la portada nueva y `t-i18n-scan` a 0. Contra `dist/` minificado como en Vercel: **4/4 · 47 ok** | `node tools/run-probes.cjs [--dist dist]` |
| Integrados del entorno digital | **119** con símbolo propio | `LAB_CHIPS` |
| Piezas de Arduino con modelo | **7 de 7**: servo SG90, HC-SR04, potenciómetro, LDR, DHT11, LCD 16×2 I²C y tira WS2812 | §1.1 |
| Placas | **3** (Uno, ESP32, Pico), dibujadas como son | `boards.js`, `board.js` |
| Plantillas | **22**: 4 digitales + 2 del Traductor + 8 del Simulador + 8 de Análisis | `ejemplos/index.json`, `ejemplos/entornos.json` |
| Retos con corrección | **10** | `ejemplos/retos/index.json` |
| Lecciones | **1** (ley de Ohm, en tres entornos) | `ejemplos/lecciones/index.json` |
| Piezas con ficha técnica | **16** | `js/parts/catalog.json` |
| Reglas del ERC | **18**: las 16 del netlist + `I_OVER` y `P_OVER` con lo que mide el solver | `js/design/erc.js` |
| Claves de idioma | **2 575** en inglés y en japonés | `audit-catalog` |
| Código que ninguna página carga | **1 070 líneas** en 8 módulos (§2) | `wc -l` |
| Disco | `C:` con **2,7 GB libres** · `D:` con 91 GB. Las sondas se pasan con `TEMP=D:	mp` para que el perfil de Chrome no vaya a `C:` (AGENTS §7) | `df -h` |

### Tres cosas que hay que saber antes de nada

1. **La copia buena es `D:readwirereadwire`.** La de
   `C:UsersAlejandroDocumentsAlgoritmosWireBoardreadwire` se quedó
   muy atrás y no tiene `.git`. Nadie debe trabajar ya en `C:`; si se borra
   es decisión del dueño (PLAN 0.1).
2. **Todo está publicado y en GitHub** desde el 29 oct (`1.0.0-beta.5`):
   `master` = `origin/master` y Vercel despliega cada push.
3. **El repositorio está ordenado**: `README.md` en la raíz, un solo plan
   (`planes/PLAN.md`), lo fechado en `docs/historia/` y fuera las capturas
   viejas y las sondas sueltas.

### Qué funciona hoy en producción

Los cuatro entornos (Traductor, Digital, Simulador, Análisis de circuitos),
las tres vistas de la protoboard (esquema, 2D, 3D), la cuenta con Google y «Mis
proyectos» contra Supabase, el asistente de circuitos con proxy propio, los
retos, las plantillas, la PWA y los tres idiomas, **en la versión `1.0.0-beta.5` del 29 oct**.

---

## 1. Lo implementado, con su prueba

Cada fila dice dónde vive y qué la comprueba. Si algo no tiene prueba al lado,
no está en esta tabla.

### 1.1 Motor y entornos

| Qué | Dónde | Prueba |
| --- | --- | --- |
| Traductor v10: esquema → protoboard 2D/3D, con `verify()` físico (huecos repetidos, cortos, patas en dos placas), reparación y cableado por distancia real | `translator.js` (script clásico) | `translator.test.js` 36 · `t-mount-2d` 25 · `t-mount-3d` 29 · `t-3d-parity` |
| Entorno digital: tabla de verdad → QM → esquema de compuertas → 119 integrados 74xx → Arduino | `js/digital/` | `digital` suites · `t-ttl` 31 · `t-menu-all` 45 · `t-chips` 16 |
| Compilador de Arduino a JavaScript con biblioteca de funciones soportadas | `js/digital/arduino/compiler.js` | `arduino.test.js` 30 |
| Blockly: bloques que generan el mismo C++ que compila el simulador | `js/digital/arduino/blocks.js` | `blocks.test.js` 15 · `t-blocks` 10 |
| Trazador serie | `js/digital/arduino/plotter.js` | `plotter.test.js` 5 |
| **Depurador del sketch**: pausa, paso a paso, puntos de ruptura (clic en la canaleta o Ctrl+B), línea actual y panel de variables globales | `js/digital/arduino/ide.js` + `runtime.js` + `$globals` del compilador | **`arduino-debug.test.js` 13 · `t-debug` 15** |
| Simulador analógico: continua, transitorio, osciloscopio, polímetro, generador | `js/sim/` | `transient.test.js` 13 · `t-scope` 16 · `t-gizmo` 8 |
| Análisis de circuitos (entorno 4): CC, CA con fasores, Thévenin, potencia compleja, barrido con **diagrama de Bode** | `circuitos.html`, `js/circuitos/` | **`circuitos.test.js` 15**: complejos, calculadora, impedancias, divisor, balance de potencias en los 8 ejemplos, el RC a su corte (1/√2 y −45°) y **el barrido**: el corte del RC a 0,0023 % de 1/(2πRC) y el ancho de banda del RLC a 0,0040 % de R/(2πL) |
| Una sola representación analógica con puente entre modelos | `js/analog/convert.js` (`simToNetlist`, `netlistToSim`) | `analog-convert.test.js` 15: los 8 ejemplos van y vuelven midiendo igual |
| Comprobador de diseño (ERC) con **18 códigos**: los 16 del netlist y **`I_OVER`/`P_OVER`** cuando se le pasa lo que ha medido el solver (`checkAnalog(netlist, { measured })`, con `measuredOf()` en `js/sim/limits.js`); sin medidas hace exactamente lo de antes | `js/design/erc.js`, `js/sim/limits.js` | **`design.test.js` 43 · `limits.test.js` 13** |
| Lista de materiales con CSV y columnas de proveedor | `js/design/bom.js` | `design.test.js` |
| **Exportar a Wokwi**: el netlist → `diagram.json` descargable desde «Exportar esquema» (la fuente de tensión no tiene equivalente allí y se avisa de lo que queda fuera) | `js/design/wokwi.js` + `js/editor/export-project.js` | **`wokwi.test.js` 8 · `t-wokwi` 6** |
| **Ficha de la pieza**: nombre, límites de la hoja de datos y aviso (o error) cuando lo medido se pasa, en el panel del Simulador; y `V_SUPPLY` en el ERC (la fuente contra lo que aguanta la pieza) | `js/parts/catalog.js`, `js/sim/app.js`, `js/design/erc.js` | **`catalog.test.js` 17 · `t-ficha` 9** |
| **Selector de placa** en el IDE: Uno / ESP32 / Pico, guardado en la pieza, con la RAM y las constantes de cada una y el corte de las patas que la pieza dibujada no saca | `js/digital/arduino/boards.js`, `ide.js`, `js/digital/board.js` | **`arduino-placa.test.js` 18 · `t-placa` 17** |
| **Cada placa se dibuja como es** (29 oct, 06 · N-07): una pieza por placa en `board.js` —cotas, patas, piezas y serigrafía—, leída igual por el 2D y el 3D. El Uno sigue tumbado y sin tocar; el ESP32 y la Pico van de pie, con su módulo, su chip, sus botones y sus patas rotuladas por GPIO. El LED de la placa es el de `LED_BUILTIN` de su núcleo | `js/digital/board.js`, `view2d.js`, `view3d.js`, `css/digital.css` | **`mcu-placas.test.js` 12 · `t-placa-dibujo` 19** |
| **Interrupciones por pata**: la tabla va por número de interrupción y cada placa dice a qué pata mira (0 → D2 y 1 → D3 en el Uno; cualquier GPIO en el ESP32 y la Pico, con `digitalPinToInterrupt` devolviendo la pata) | `js/digital/arduino/runtime.js` | **`arduino-placa.test.js` 18** |
| **La librería `Servo`** (29 oct, 06 · N-08): `#include <Servo.h>` ya no falta; `Servo brazo;` pide un mando al motor y `attach`/`write`/`writeMicroseconds`/`read`/`detach` se compilan contra él, con los topes del SG90 (544 µs = 0°, 2400 µs = 180°) | `js/digital/arduino/compiler.js`, `runtime.js` | **`servo.test.js` 11** |
| **El servo SG90 en la placa**: pieza de tres patas en su columna, con el cuerno que gira con el ángulo que manda el sketch —de dónde sale: del `Servo` atado a la pata donde va la señal—, dibujada en el 2D y en el 3D | `js/digital/lab/engine.js`, `view2d.js`, `view3d.js`, `app.js`, `digital.html`, `css/digital.css` | **`t-servo` 10** |
| **El sensor HC-SR04**: `pulseIn()` devuelve `distancia · 58` µs porque el sensor **contesta** (`io.pulse`), no porque se simule el pulso; pieza de cuatro patas con su deslizador de 2–400 cm, en el 2D y en el 3D | `js/digital/arduino/runtime.js`, `attach.js`, `lab/engine.js`, `view2d.js`, `view3d.js`, `app.js`, `digital.html` | **`sonar.test.js` 6 · `t-sonar` 13** |
| **El potenciómetro y la LDR** (29 oct, 06 · N-08): dos módulos de tres patas —VCC, AO, GND— con deslizador. **`analogRead()` deja de ser blanco o negro**: la pieza dice lo que leería el ADC, de 0 a 1, y el motor lo escala a la resolución de su placa (1023 en el Uno, 4095 en el ESP32). El potenciómetro enseña su cursor y la LDR su cara, más clara con más luz; el deslizador de la barra cambia de rótulo («Posición» / «Luz») | `js/digital/lab/engine.js` (`analogValue`), `arduino/attach.js` (`io.analog`), `runtime.js`, `view2d.js`, `view3d.js`, `app.js`, `digital.html` | **`analog-parts.test.js` 13 · `t-analog` 17** |
| **El DHT11** (29 oct, 06 · N-08): `#include <DHT.h>` ya no falta. `DHT dht(2, DHT11)` guarda su pata y `begin`/`readTemperature`/`readHumidity` preguntan a la pieza qué mide; sin sensor cableado avisa y devuelve 0. Pieza de tres patas con su rejilla y **dos deslizadores** (0–50 °C y 20–90 %), en el 2D y en el 3D | `js/digital/arduino/compiler.js`, `runtime.js`, `attach.js`, `lab/engine.js`, `view2d.js`, `view3d.js`, `app.js` | **`dht.test.js` 11 · `t-dht` 15** |
| **La tira WS2812** (29 oct, 06 · N-08, PLAN 2.1): `#include <Adafruit_NeoPixel.h>` y `Adafruit_NeoPixel tira(8, 6, NEO_GRB + NEO_KHZ800)` con `begin`, `setPixelColor(i, r, g, b)` / `setPixelColor(i, color)`, `Color`, `fill`, `clear`, `setBrightness`, `getBrightness` y `numPixels`. **`setPixelColor` y `fill` escriben en el búfer y `show()` lo vuelca en la pieza**: sin `show()` no se enciende nada. El brillo se aplica al enseñar y el color se guarda como `r, g, b` (las banderas `NEO_*` son opacas). Pieza de tres patas con sus píxeles en el 2D y cubos emisivos en el 3D | `js/digital/arduino/compiler.js`, `runtime.js`, `attach.js`, `lab/engine.js`, `view2d.js`, `view3d.js`, `app.js` | **`ws2812.test.js` 12 · `t-ws2812` 13** |
| **El LCD 16×2 por I²C** (29 oct, 06 · N-08): `#include <LiquidCrystal_I2C.h>` y `LiquidCrystal_I2C lcd(0x27, 16, 2)` con `init`, `backlight`, `display`, `cursor`, `blink`, `clear`, `home`, `setCursor`, `print`, `println` y `write`. La memoria del HD44780 —**40 columnas por fila, 16 a la vista**— vive en la pieza, así que lo que se escribe fuera de la ventana no se ve, como en la placa. El I²C no se simula: basta con que el SDA llegue al micro | `js/digital/arduino/compiler.js`, `runtime.js`, `attach.js`, `lab/engine.js`, `view2d.js`, `view3d.js`, `app.js` | **`lcd.test.js` 15 · `t-lcd` 13** |
| **Pieza que se pasa de su hoja de datos**: anillo rojo y humo si supera el máximo absoluto, ámbar si pasa de lo recomendado, igual en el esquemático y en el 2D | `js/sim/limits.js`, `js/sim/schematic.js`, `js/sim/view2d.js` | **`limits.test.js` 12 · `t-brillo` 12** |
| **Barra de la protoboard corta y con atajos**: una frase de 6 palabras (el detalle al `title`) y G/C/F/L en 2D, G/F/L en 3D, con su tecla en el tooltip | `js/protoboard/highlighting.js`, `main.js`, `configuration.js` | **`status-text.test.js` 7 · `t-atajos` 15** |
| **Barra de la protoboard agrupada**: «Placa» (tamaño, nº de placas y rieles dentro), «Montaje» y «Editar»; 6 controles visibles a 1366 px en el 2D y 5 en el 3D, sin jerga | `js/protoboard/module-picker.js`, `configuration.js`, `css/theme.css` | **`t-barra` 22** |
| **Primeros pasos en el esquema**: globo con tres misiones (pila, LED, unirlos) que se marcan solas por hechos del modelo y se van al montarlo | `js/missions.js`, `js/editor/main.js` | **`t-misiones` 16** |
| **Cuota del asistente por usuario** ◑: el panel manda `Authorization: Bearer` con la sesión (hecho); `api/bot.js` lo lee desde un cambio **sin commit** del 29 oct, y en producción no cuenta por usuario hasta que estén el commit, el push y `SUPABASE_JWT_SECRET` (PLAN 0.4 y D-2) | `js/auth/session.js` (`token()`), `js/bot/client.js`, `js/bot/panel.js` | **`jwt.test.js` 12 · `bot-auth.test.js` 8** |
| **Corriente en el 3D**: cada cable corre a la velocidad de su corriente y en su sentido, con botón «Corriente» y atajo C; el reparto por puentes sale de la ley de nudos. El 2D **recuerda** su ajuste entre visitas, como el 3D | `js/protoboard/flow3d.js`, `protoboard3d.html`, `js/sim/app.js` | **`flow3d.test.js` 10 · `t-flow3d` 15 · `t-brillo` 14** |
| **Guía en PDF con miniaturas**: una página por paso, con la captura del 3D de ese paso y la pieza nueva encendida | `protoboard3d.html` (`#guidePrint`), `js/editor/pdf.js` | **`t-guia-pdf` 10** |
| **Capturar el 3D**: PNG de la escena, sin fondo ni barras, desde «Editar» | `protoboard3d.html` (`#shot3d`) | **`t-captura` 8** |
| **El `.ino` que se lleva**: botón en el IDE del entorno digital que descarga el sketch en C++ de Arduino, con su cabecera (placa, chip y los tres pasos), para abrirlo en el IDE de Arduino y subirlo a una placa de verdad | `js/digital/arduino/ino.js` (nuevo, puro), `ide.js` | **`ino.test.js` 9 · `t-arduino` 28** |
| **El 555**: pieza del Simulador que oscila de las dos maneras. **Cableado** —R1, R2 y C en el montaje, el condensador cargándose de verdad entre Vcc/3 y 2·Vcc/3— o en **modo comportamiento** —la onda sale de las fórmulas con las R y C del panel—. Cuál, lo decide el montaje: con TRIG, THRESH y DISCH puestas es el de verdad; sin ellas, la caja negra, y el panel lo dice | `js/sim/model.js`, `symbols.js`, `transient.js`, `ne555-model.js`, `solver.js`, `scope.js`, `app.js`, `store.js`, `layout.js`, `view2d.js`, `view3d.js`, `js/parts/ne555.js` | **`ne555` 10 · `ne555-model` 12 · `ne555-symbol` 10 · `ne555-behaviour` 18 · `t-555` 29 · `trace-555`** |
| **El traductor congelado (red de seguridad de E-06)**: 60 casos reales con las opciones de la app, y la huella de lo que devolvió cada uno. Si el corte en módulos cambia una sola colocación, un solo puente o un solo metro de cable, la prueba lo dice con el caso y el delta | `tests/fixtures/translator-golden.json`, `tools/make-translator-golden.cjs`, `tools/_golden-cases.cjs` | **`translator-golden.test.js` 2 (61 s, `slow`)** |
| Exportar a SPICE y a KiCad | `js/design/export.js` | `design.test.js` |
| Proyecto guiado paso a paso | `js/design/guide.js` | `design.test.js` |
| Diagnóstico «¿Por qué no funciona?» en cinco preguntas | `js/design/diagnose.js` | `t-shopping` |
| Lista de la compra con precios, margen y enlaces; moneda y tienda configurables | pestaña Materiales | `shopping.test.js` 8 · `t-shopping` 8 |
| Retos con corrección automática: la tabla se **recalcula** desde la definición | `js/challenge.js` + 10 retos | `challenge.test.js` 12 · `t-challenge` 10 |
| Vista «Sólo conexiones»: una estrella por red sobre la placa | `js/protoboard/net-view.js` | `net-view.test.js` 7 · `t-netview` 12 |
| Corriente animada por cable (esquemático y vista 2D del Simulador) | `js/sim/flow.js`, `view2d.js` | `sim-wires.test.js` 21 |
| Compartir por enlace sin nube, comprimido y validado | `js/share-url.js` | `share-url.test.js` 11 · `t-share` 8 |
| Insertar en otra web (`?embed=1` + botón «Insertar»), sin tocar el almacén del visitante | `js/embed.js` | comprobado en Chrome; ver §3.1 para el paso que falta |

### 1.2 Cuenta y nube

| Qué | Dónde | Prueba |
| --- | --- | --- |
| Login con Google y enlace mágico, con la nube **encendida en producción** | `js/auth/`, Supabase `rmiucqnqducjzfeooywg` | `t-account` 35 · en Chrome real contra el sitio: botones activos, 0 errores |
| «Mis proyectos»: guardar, abrir, duplicar, borrar, buscar, miniaturas | `projects.html`, `js/auth/projects-page.js`, `thumb.js` | `t-projects` 81 |
| Cola sin conexión, conflictos y reintentos | `js/auth/cloud.js`, `db-supabase.js` | `cloud.test.js` 21 |
| Autoguardado con indicador y sin perder nada sin red | `js/auth/autosave.js`, `cloud-status.js` | `t-account` |
| Exportar mis datos y borrar la cuenta | `js/auth/account-data.js` | `account-data.test.js` 17 |
| Preferencias (tema e idioma) que viajan con la cuenta, con «lo local manda» | `js/auth/account-data.js` | `account-data.test.js` |
| Importar lo que ya había en este equipo, preguntando una sola vez | `js/auth/import-local.js` | `import-local.test.js` 19 |
| Esquema y políticas RLS aplicados | `supabase/migrations/0001_init.sql` | `profiles` y `projects` responden 200 con `[]` al rol anónimo |
| Cabeceras de seguridad por página (CSP estricta en 11 de 12; `digital.html` con `'unsafe-eval'` por el micro) | `vercel.json` | `t-csp` 67 |
| Publicación: `dist/` con `buildCommand`, nube inyectada en el build, sin filtrar `planes/` ni `docs/` | `vercel.json`, `tools/build-deploy.js` | 12/12 páginas 200 · `planes/`, `docs/`, `tests/`, `tools/` dan 404 |

### 1.3 Asistente y datos

| Qué | Dónde | Prueba |
| --- | --- | --- |
| Texto → circuito verificado, con proxy propio, caché, límite diario y bucle de corrección | `js/bot/`, `api/bot.js` | `bot.test.js` 76 · `bot-eval.test.js` 8 (60/60 con proveedor de mentira) |
| **Cuota del asistente por usuario** cuando hay sesión: el token de Supabase se verifica (HS256, caducidad y `role`) y cuenta `u:<id>`; sin token, con uno malo o sin el secreto, cuenta por IP | `api/bot.js`, `api/_lib/jwt.js`, `js/bot/client.js` | **`bot-auth.test.js` 15 · `jwt.test.js` 12** |
| Formato de proyecto documentado y publicado | `formato/proyecto.schema.json`, `docs/FORMATO-PROYECTO.md` | `bw-check.test.js` 10 |
| `breadwire` como comprobador en CI: formato, ERC, montaje, simulación, tabla y sketches | `tools/bw-check.cjs` | `bw-check.test.js` 10 · paso en `.github/workflows/test.yml` |
| Plantillas: 4 digitales con su tabla de verdad recalculada + 18 de los otros entornos | `ejemplos/` | `templates.test.js` · `t-templates` 18 |
| PWA instalable, con la versión del worker sellada por el build | `manifest.webmanifest`, `sw.js` | `pwa.test.js` 8 · `t-pwa` 6 |
| Tres idiomas con barrido automático, **sin textos sin clave**: también los `aria-label`, los `title`, los cinco títulos de página y la insignia «beta» | `js/i18n.js`, `js/i18n-ja.js` | `i18n.test.js` 9 · **`t-i18n-scan` 0** en inglés (en japonés, 1: un `placeholder` de correo) |

### 1.4 Interfaz

| Qué | Dónde | Prueba |
| --- | --- | --- |
| Portada rediseñada (28–29 oct, **sin commit**): cabecera con marca, héroe con recorrido por los cuatro entornos y capturas reales, tarjetas que hacen de guía, ficha técnica, lecciones, plantillas y retos, colegios; la mascota con todas sus animaciones; fondo animado opcional en la tuerca | `home.html`, `css/home.css`, `js/home-hero.js`, `js/home-bg.js` | `t-home` 23 · `t-templates` · `t-lessons` |
| La puerta (rediseñada el 28 oct, **sin commit**): presentación, «Empezar sin cuenta», «Iniciar sesión» sólo si hay nube, captura real por entorno; una sola vez por navegador | `login.html`, `css/login.css` | `t-account` 35 · `t-buttons` · Chrome contra el sitio |
| **La puerta como paso 1 de cada visita**: cualquier página abierta sin pasar por ella vuelve a `login.html` (antes sólo `/` estaba redirigido y `home.html` entraba directo) | `js/gate.js` (script clásico en el `<head>` de las 8 páginas de la app) | **`t-gate` 17** |
| Nunca abrir vacío: tarjeta «Empieza por aquí» en esquema, 2D y 3D | `js/editor/rendering.js` | `t-empty` 12 |
| **Área táctil de 40 px** en la × del globo de primeros pasos, sin mover el dibujo ni el globo (la caja del botón crece y se compensa con márgenes negativos) | `css/editor.css` (`.bw-mis-x`) | **`t-mobile` 6/6 · `t-misiones` 17** |
| Siete temas, cuatro secretos y «Color propio», con contraste comprobado | `js/theme.js`, `css/theme.css` | `t-a11y` 14 |
| **Versiones del proyecto**: guardar una foto, listar y volver a una (grupo del engranaje, sólo donde hay proyecto) | `js/versions.js`, `js/versions-ui.js` | **`versions.test.js` 9 · `t-versions` 9** |
| **Lecciones guiadas**: tarjeta en la portada con el progreso y barra «paso 2 de 3» en los entornos | `js/lessons.js`, `js/lessons-ui.js`, `ejemplos/lecciones/` | **`lessons.test.js` 12 · `t-lessons` 14** (usa el filtro de ruido de navegación, y lo comprueba) |
| Sistema de diseño escrito a partir de los tokens reales | `docs/DISENO.md` | — (documento) |
| 12 páginas sin errores de consola ni 404 | — | `audit-pages` 12/12 · `t-a11y` |

### 1.5 Herramientas y casa

| Qué | Dónde |
| --- | --- |
| Servidor de desarrollo sin dependencias | `tools/serve.js` (`PORT=3000 node tools/serve.js`) |
| Paquete de publicación con ofuscación opcional, **minificación** de `js/` y `css/` (3 364 → 1 933 KB), nube inyectada y **la versión del despliegue en las URLs** de `css/` y `js/` (`?v=bw-…`, lo que permite servirlas un año con `immutable`) | `tools/build-deploy.js`, `tools/asset-version.cjs` | **`t-cache` 7 · `t-dist-pages` 24** (sondas de `dist/`) |
| **Este documento se comprueba solo**: cada `*.test.js` y cada sonda que cita §1–§2 existe **y lo lanza un lanzador**, y lo que apuntan las dos tablas existe. Es el guardián de los tres huérfanos que aparecieron en dos noches | `tests/estado.test.js` | **`estado.test.js` 6** |
| **Mapa de lo que ninguna suite ejecuta**: corre la batería con la cobertura de V8 y lista los módulos de `js/` que no toca ninguna prueba. Con la batería completa, **147 de 188** medidos el 29 oct (con la suite de `circuitos` son algunos más); los que quedan son casi todos la capa de DOM, que se prueba con las 88 sondas y no con suites | `tools/coverage-map.cjs` | `--all` 147/188 · `--fast` 116/188 |
| Lanzador de sondas que comprueba que el servidor del 3000 es de hoy | `tools/run-probes.cjs` |
| Vigilancia de duplicados | `tools/dup-report.cjs --check` |
| **Los documentos cuentan lo que hay**: cifras de suites y sondas, doce páginas, cuatro entornos, tres placas y seis piezas de Arduino; y ninguna referencia a planes que ya no existen | `docs/PROYECTO.md`, `AGENTS.md`, `llms.txt`, `ai-info.md`, `knowledge.md` | el `grep` de las frases viejas, sin restos en los documentos vivos |
| **`@ts-check` en los tres módulos puros de `js/circuitos/`** (`complex`, `calc`, `analysis`) y el «0 dB» del Bode: sin el `Math.abs(top) < 1e-3 ? 0 : top`, el máximo se leía «-0,0000 dB» por ruido de coma flotante. **Sin comprobar con `tsc`**: no está instalado y `C:` no tiene espacio para bajarlo (D-14, que lo lleva al CI) | `js/circuitos/`, `jsconfig.json` | `circuitos.test.js` 15 · `t-templates` 18 · el panel del Bode enseña «0 dB» (medido en Chrome) |
| **Ningún texto promete más de lo que hace el service worker**: el manifest decía «Funciona sin conexión» y ahora dice «lo que ya abriste»; `ai-info.md`, `llms.txt` y la portada ya lo decían así | `manifest.webmanifest` | `pwa.test.js` 8 · `t-pwa` 6 |
| Reglas de la casa (cabecera = marca + tuerca, no decir de dónde salió el material, copia antes de algo estructural) | `AGENTS.md` |

---

## 2. Bases: código escrito que todavía no usa nadie

**Esto es lo más importante que hay que saber antes de seguir.** Hay ocho
módulos escritos que **ninguna página carga**. Siete de ellos sí los ejecuta una
prueba —`js/digital/translate.js` en `analyze.test.js`, `js/digital/sim.js` en
`digital.test.js`, `js/classpack.js` en `classpack.test.js` (28 oct),
`js/pcb/board.js` en `pcb-board.test.js`, las islas `netlist` y `schematic` en
`digital-netlist`/`digital-schematic.test.js` y `js/auth/community.js` en
`community.test.js` (29 oct)—, así que al menos se sabe que no revientan. Al
que queda —`js/digital/arduino/upload.js`— no lo toca nadie: pide un puerto
serie de verdad y no se puede probar sin hardware. No están «medio hechos»: están escritos y sin conectar. La tentación
es contarlos como avance; en realidad son deuda.

Se comprobó con `grep` sobre `*.html`: cero referencias desde las páginas.

| Módulo | Líneas | Qué dice hacer | Qué le falta |
| --- | --- | --- | --- |
| `js/classpack.js` | 94 | Paquete de clase (retos + instrucciones), resultado del alumno y hoja del profesor. **El paquete lleva `id`** y la hoja empareja por él; un resultado viejo cae al título y sale con `legacy: true` | Las tres pantallas (PLAN 2.2). **Ya tiene prueba**: `classpack.test.js` **15** |
| `js/pcb/board.js` | 138 | Huellas THT, colocación en rejilla, ratsnest (árbol mínimo por red), cruces = puentes, vista SVG | Enrutador, reglas de diseño, Gerber/KiCad y pantalla. **Ya tiene prueba**: `pcb-board.test.js` 12 |
| `js/auth/community.js` | 75 | Denuncias, clases, tareas y entregas contra Supabase | El SQL **no está aplicado** (§4) y no hay pantallas. **Ya tiene prueba**: `community.test.js` 8 |
| `js/digital/arduino/upload.js` | 50 | Detección de Web Serial y apertura del puerto | **No se conecta a propósito**: para flashear hace falta un compilador nativo (`arduino-cli` o `avr-gcc` en WebAssembly) y el de breadwire produce JavaScript, no código máquina. Conectarlo hoy sería un botón que no puede hacer su trabajo. Mientras tanto, el `.ino` se descarga y lo sube cada uno (§1.1, 06 · N-09) |
| `js/digital/netlist.js` | 232 | Modelo de netlist del entorno digital | Nada lo importa: isla. **Ya tiene prueba**: `digital-netlist.test.js` 12 (tablas de verdad) |
| `js/digital/translate.js` | 148 | Traducción tabla/expresión del entorno digital | Nada lo importa: isla |
| `js/digital/sim.js` | 73 | Simulación del entorno digital | Nada lo importa: isla |
| `js/digital/schematic.js` | 260 | Dibujo del esquemático digital | Nada lo importa: isla. **Ya tiene prueba**: `digital-schematic.test.js` 7 |

**1 034 líneas en total** (713 de las cuatro islas + 321 de las cuatro bases).
`js/versions.js`, `js/design/wokwi.js`, `js/lessons.js`, `js/parts/catalog.js`,
`js/parts/ne555.js` y —el 28 oct— **`js/sim/ne555-model.js`** ya no están aquí: se
conectaron con su cara y su prueba (§1).

Las cuatro islas de `js/digital/` son de una versión anterior del entorno
digital: la que hoy se usa es `js/digital/app.js` con `lab/`. **Borrar las
islas es decisión del dueño** (PLAN D-9): se lleva por delante las suites
que las nombran (`analyze`, `digital-netlist`, `digital-schematic` y la parte
de `digital` que usa `sim.js`). Mientras no se borren, están en el paquete publicado sin que nadie las
use.

Hay otra base que **sí está conectada** y no aparece arriba:
`js/digital/arduino/boards.js` (registro de placas, lo usan el compilador y el
micro; `arduino.test.js` 30). Y `js/embed.js` lo importan `js/sim/app.js` y
`js/circuitos/app.js`, así que está vivo en el Simulador y en Análisis.

---

## 3. Lo que falta

**Todo lo pendiente está en `planes/PLAN.md`, en el orden en que conviene
hacerlo**: fase 0 (proteger lo hecho), fase 1 (lo roto), las decisiones del
dueño, lo empezado, lo que necesita la nube, la interfaz grande, el asistente y
el largo plazo. Este documento no repite la lista, para que no vuelvan a
contradecirse.

## 4. Roto o mal hoy (medido el 29 oct)

Hechos, no tareas: la tarea que arregla cada uno está en `PLAN.md`.

| Qué | Cómo se ve | PLAN |
| --- | --- | --- |
| **51 commits sin subir** | GitHub y el sitio publicado van por detrás; si este disco falla, se pierden | 0.2 |
| **Dos copias del proyecto** | `C:` parada en `2fe6369` y llena; `D:` la viva | 0.1 |
| **`t-visual` 12/16** | Rojas `home` y `home-menu` (×2 tamaños): la portada cambió de verdad y las referencias son de antes | 0.3 |
| **La cuota por usuario del asistente no está probada en producción** | El código y su prueba están (0.4, `bot-auth.test.js` 15), pero falta el secreto en Vercel y comprobarlo con dos cuentas | D-2 · 2.4 |
| **218 KB del SDK de Supabase en las doce páginas** | Se pide al arrancar también sin cuenta (`initAccountMenu()` → `session.ready()`) | 3.3 |
| **La política de privacidad no nombra al proveedor de IA** | `privacidad.html` dice que sin cuenta «no recoge nada», pero el asistente envía la pregunta y el circuito a Gemini o Groq | 1.3 · D-6 |
| **La interfaz sale en inglés por defecto** | `DEFAULT_LANG = 'en'`: un alumno con el navegador limpio ve «Welcome to breadwire» | D-11 |
| **`0002` sin aplicar** | `classes`, `class_members` y `reports` dan 404 `PGRST205` | D-1 |
| **`keepalive.yml` sin secretos** | El workflow diario existe pero no hace nada; el plan gratuito de Supabase se pausa | D-15 |
| **1 070 líneas que nadie carga** (§2) | Viajan en el paquete publicado | D-9 · 3.2 |
| **El reparto de ficheros no se cumplía** | `COORDINACION.md` daba `js/digital/` a la interfaz y la verificación commiteaba allí (N-07, N-08) | reescrito el 29 oct |

---

## 5. Planes cerrados y tareas retiradas

Se eliminaron sus ficheros porque no les queda nada por hacer. Lo que había en
ellos y lo que sigue abierto, aquí.

**El 29 oct, los planes 03, 04, 06, 07 y 09 se fundieron en `PLAN.md`** con
todo lo que les quedaba (y su diseño); sus ficheros, el `00-LEEME`, el resumen
del 27, el reporte del 28 y la verificación del 26 se borraron.

### Plan 08 · breadwire frente a la competencia — **cerrado el 27 oct**

Diez tareas, todas hechas. Se borra el fichero porque no le queda nada.

- **C-02** nunca abrir vacío · **C-03** «Para colegios y docentes» en la portada
  · **C-04** formato publicado (`formato/proyecto.schema.json` + `schema-lite`)
  · **C-05** `tools/bw-check.cjs` · **C-07** el compilador nombra la biblioteca
  que falta (+ `docs/ARDUINO-COMPAT.md`) · **C-08** vista de redes
  (`js/protoboard/net-view.js`) · **C-09** 22 plantillas (`t-templates` 18).
- **C-06**, el depurador del sketch: pausa, paso a paso, puntos de ruptura y
  panel de variables (`arduino-debug.test.js` 13 · `t-debug` 15).
- **C-10**, la corriente en el 3D, cerrada la última: `js/protoboard/flow3d.js`
  reparte la corriente de cada red entre sus puentes con la ley de nudos, y cada
  cable corre a la velocidad de su corriente y en su sentido. Botón
  **Corriente** y atajo **C** (`flow3d.test.js` 10 · `t-flow3d` 15).
- **C-01** no era de este plan: es N-12 (plan 06) y T4 (plan 03). Se quedó
  duplicada y desapareció con el fichero.

### Plan 01 · Login con Google y proyectos en la nube — **cerrado el 27 oct**

Código completo y funcionando en producción. Las 19 tareas (L-01…L-19) están
hechas, incluidas las dos que eran del dueño: **L-01** (cliente OAuth de Google,
comprobado: `GET /auth/v1/authorize?provider=google` responde 302 a
`accounts.google.com` con Client ID real) y **L-02** (proyecto de Supabase
`rmiucqnqducjzfeooywg`, `0001_init.sql` aplicado, claves en
`supabase/cloud.json` e inyectadas en el build).

Arquitectura, para quien la necesite después: el SDK de Supabase se pide con
`import()` dinámico en `js/auth/client.js` (217 KB que la mayoría de visitas no
usa); con `js/auth/config.js` vacío no se descarga nada y la app es local; el
grupo de cuenta vive dentro del engranaje, no en la cabecera; la cola sin red
está en `js/auth/cloud.js` y el habla con Supabase en `db-supabase.js`, para
poder probar la cola sin red. El detalle por tarea está en `docs/PROYECTO.md`
§4.34–4.36.

**Lo que sigue abierto del plan 01** (y ya no es un plan, son tres líneas de
§3.1): L-16 revisión legal, L-18 dominio y consentimiento —el dominio bonito
está en un proyecto viejo de un amigo, que lo tiene que borrar él— y comprobar
que la pantalla de consentimiento no esté en modo Prueba. **Ninguna de las tres
es código**: `js/auth/` no tiene nada pendiente.

### Plan 02 · Pendientes y prioridades — **cerrado el 27 oct**

Era la lista de prioridades. P0 entero (repo, CI, migración, `dist/`
publicable) y P1 entero están hechos; los tres rojos del traductor v10 que
quedaban los cerró Claude Code el mismo día. De las quince ideas de P2, **nueve
están hechas**: el login con la nube (P2-01, que pasó a ser el plan 01), el ERC,
la BOM, los instrumentos, el trazador serie, Blockly, los proyectos guiados, la
exportación a KiCad/SPICE y la PWA.

**Lo que sigue abierto de este plan son siete cosas**, y ninguna vive ya aquí:

| ID | Qué falta | Dónde está ahora |
| --- | --- | --- |
| **P1-01** | El **7477**: sin hoja de datos no hay patillaje que verificar | §3.1 |
| **P2-07** | Galería pública: compartir ya funciona (`setPublic`), pero **no hay página de galería** ni botón «Denunciar» | plan 03 · T1 |
| **P2-08** | Clases para profesores | plan 03 · T4 (necesita `0002`) |
| **P2-10** | Asistente, fase 3: **B-10, B-11 y B-12** | plan 04 |
| **P2-12** | Más microcontroladores: `boards.js` ya tiene ESP32 y Pico y el compilador los acepta, pero **la interfaz sólo ofrece el Uno** (el `<select>` del IDE elige qué Arduino hay en la placa, no el modelo) | plan 06 · N-07 |
| **P2-14** | `?embed=1`: hecho en `simulador.html` y `circuitos.html`; falta **abrir `frame-ancestors`** para que otra web pueda insertarlos | plan 03 · T5 |
| **P2-15** | Del protoboard a una PCB de una cara: sólo está la base (`js/pcb/board.js`) | plan 03 · R5 |

Y dos datos de este plan que estaban mal: el `start_url` del manifest es
`./home.html`, no `/start.html` (P2-13), y P2-14 figuraba como «no hay
`?embed=1` en ninguna página» cuando ya está en dos.

### Plan 05 · Urgentes — **cerrado el 27 oct**

Las once tareas: U-01 (remoto y `push`) ✅, U-03 ✅, U-04 (publicado) ✅,
U-05 (métricas) ✅, U-06 (`AGENTS.md`) ✅, U-07 (sondas visuales) ✅,
U-08 (build sin este PC) ✅, U-09 (raíz limpia) ✅, U-10 (dos modelos
analógicos: decidido, el netlist es la verdad y `convert.js` hace de puente) ✅,
U-11 (material ajeno fuera del árbol) ✅.

**Lo único que queda: U-02, la copia fuera del disco** (§3.1). Y una advertencia
sobre U-07: la sonda visual está en rojo hoy por las referencias, no por el CSS
(§4).

### IF-07 · modo Aula (plan 09) — **retirado y borrado el 27 oct**

No es un plan cerrado sino una tarea que el dueño mandó quitar: «no hace
absolutamente nada productivo». Se **borró**, no se dejó apagado: `js/aula.js`,
sus dos bloques de `css/shell.css`, las cuatro claves de idioma (`Modo aula`,
`Encendido`, `Apagado` y el `title` del botón), la sonda `t-aula` y su entrada en
`tools/run-probes.cjs`, y la sección 7 del plan 09 (que vuelve a tener seis
propuestas, renumeradas 7/8/9).

Lo que hacía, para que no se repita la idea sin saber qué costó: ponía
`<html class="bw-aula">` y con esa clase subía `zoom: 1.12`, agrandaba los
rótulos del lienzo (`.ref` 13→17 px, `.pinout` 10.5→15, `.lbl` 11→14,
`.pin-lbl` 7→11, `.netview-lbl` 11→15), escondía el asistente y se recordaba en
`wireboard.aula.v1`. Se encendía con un interruptor en el engranaje, con la tecla
`F` y con `?aula=1`. Nunca llegó a tener contraste ni a ocultar el inspector.

`grep` de `bw-aula`, `initAula`, `sp-aula` y `wireboard.aula` no devuelve nada:
no queda código muerto. Y las sondas de las ocho páginas no eran suyas, así que
no se pierde cobertura.

---

## 6. Orden

Está en **`planes/PLAN.md`**. Ya no hay orden recomendado en dos sitios.

---

## 7. Registro de cambios

El registro largo (del 26 al 29 oct, con cada cierre y sus trampas) se movió a
`docs/historia/ESTADO-registro-hasta-2026-10-29.md`. Desde aquí, una línea por
cambio; el detalle va en `CHANGELOG.md` y en el commit.

- **2026-10-29**: **auditoría y plan único.** Se midió todo en `D:` y se
  contrastó cada plan con el código. Se corrigió en este documento: el ERC
  tiene 16 reglas (no 14); Análisis tiene `circuitos.test.js` 13, pero el Bode
  no tiene prueba; la cuota por usuario está ◑ (el servidor sólo la lee en un
  cambio sin commit); el rojo de `t-mobile` es del globo de misiones, no de la
  portada; hay 51 commits sin subir; hay dos copias del proyecto. Los planes se
  fundieron en `PLAN.md` y se borraron.
