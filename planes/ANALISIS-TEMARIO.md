# Temario completo de Análisis · cobertura de la teoría de los libros

**Qué es este documento.** La lista **completa** de temas de teoría de circuitos
—Circuitos 1 y Circuitos 2— que el entorno **Análisis** (`circuitos.html`) tiene
que cubrir, con lo que breadwire debe hacer en cada uno, cómo se implementa y
qué prueba lo demuestra.

**Qué no es.** No cambia `planes/PLAN.md`. La fase 5 sigue siendo la que manda:
aquí sólo se añade **la capa que faltaba** — qué temas de los libros hay que
tocar y con qué se demuestra que están tocados. Cuando este documento y F5
discrepen en *cómo*, manda F5; cuando discrepen en *qué temas*, manda este.

**De dónde sale.** De los libros de `libros/` categorías 10–13 (§1.1 del plan):
Sadiku, Hayt-Kemmerly-Durbin, Boylestad, Nilsson-Riedel, Dorf-Svoboda, Irwin,
Edminister (Schaum), García-Moreno, Fraile Mora, Kerchner-Corcoran, Rairán,
Bachiller-Cano-Moreno, Spinadel, Sobrevilla y Silva Bijit (*Redes eléctricas*).
La cita concreta —capítulo, ejemplo, página— se fija al montar cada fixture de
F5.5, no aquí: inventar un número de página sería peor que no ponerlo.

---

## 0 · Cómo se lee

Cada tema tiene un **código** (`A7.03`) y un bloque. Los bloques de teoría (1–11)
llevan cinco columnas:

| Columna | Qué significa |
| --- | --- |
| **Tema** | El nombre que el alumno reconoce de su programa. |
| **El alumno tiene que poder** | La operación concreta, no el concepto. Es lo que se prueba. |
| **Cómo se hace** | La pieza, el *stamp*, el análisis o la vista que lo resuelve. Si dice **nuevo**, no existe hoy. |
| **Prueba** | La suite o la sonda que lo demuestra. |
| **Libro** | Dónde se estudia. Sin página: eso va en el fixture. |

Los bloques 12–14 no son teoría: llevan las columnas que su naturaleza pide
(cómo se hace y con qué se prueba, o la decisión y su motivo).

Un tema está **cubierto** cuando existe la pieza o el análisis, hay una prueba
que lo demuestra con un caso del libro, y la pantalla lo enseña. Los tres. Un
tema con motor pero sin vista está **a medias**, y así se marca.

---

## 1 · Las cuentas

**168 temas en 14 bloques**: 138 de teoría (bloques 1–11) y 30 de método,
enseñanza y alcance (bloques 12–14).

| # | Bloque | Temas | Estado hoy |
| --- | --- | --- | --- |
| 1 | Magnitudes, leyes y convenios | 14 | base puesta, faltan 6 |
| 2 | Métodos sistemáticos de análisis | 12 | nodos y mallas hay; faltan supernodo/supermalla y superposición |
| 3 | Teoremas de red | 12 | Thévenin, Norton y máxima transferencia hay; faltan 7 |
| 4 | Almacenadores y transitorios | 14 | **fuera del motor de Análisis**: los da el Simulador |
| 5 | Régimen permanente senoidal y fasores | 13 | base puesta; faltan Bode de filtros y diagrama fasorial |
| 6 | Potencia en corriente alterna | 12 | P, Q, S y fp hay; faltan corrección de fp y vatímetro |
| 7 | Resonancia y respuesta en frecuencia | 11 | resonancia y Bode hay; faltan Laplace, polos/ceros y filtros |
| 8 | Acoplamiento magnético y transformadores | 14 | **en marcha (30 oct)**: bobinas acopladas con `k` y puntos, hechas; faltan trafo, autotransformador y equivalente en T |
| 9 | Sistemas trifásicos | 14 | **nada**: fuente y carga trifásica son nuevas |
| 10 | Cuadripolos (dos puertos) | 12 | **nada**: bloque entero nuevo |
| 11 | Instrumentos y medida | 10 | **nada**: voltímetro, amperímetro y vatímetro son nuevos |
| 12 | Motor numérico y validación | 12 | MNA real y LU hay; falta dispersa, imposibles y ngspice |
| 13 | Lo que enseña | 10 | «Cómo se resuelve» y exportación están en F5.4 |
| 14 | Fuera del motor, con decisión explícita | 8 | decisión del dueño, no deuda |

Los tres bloques que hoy están en **nada** (8, 9 y 10) son los que hacen que
«todo lo de Circuitos 2» signifique algo: acoplamiento magnético, trifásica y
cuadripolos son justo lo que separa un simulador de CC de un curso de CA.

---

## 2 · Los bloques

### Bloque 1 · Magnitudes, leyes y convenios (14)

Es el suelo: si esto está mal, todo lo demás da números creíbles y falsos. Casi
todo son *stamps* triviales; el trabajo está en la **pantalla** —que el alumno
vea el convenio con el que se está calculando— y en la validación de unidades.

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A1.01 | Magnitudes y unidades | Escribir `4k7`, `10µ`, `2m` y ver lo que se entendió | `js/units.js` (F5.4a), compartido con los cuatro entornos | `units.test.js` (300 entradas) | Sadiku 1.3 · Hayt 1.2 |
| A1.02 | Carga, corriente, tensión, energía | Distinguir magnitud de unidad y no confundir W con Wh | Etiquetas de unidad por tipo en la tabla de resultados | `units.test.js` | Sadiku 1.2 · Boylestad 2.1 |
| A1.03 | Convenio pasivo de signos | Ver si una pieza **absorbe** o **entrega** y por qué el signo sale negativo | Signo de `S` por pieza; `explain.js` lo dice con palabras | `explain.test.js` | Hayt 1.5 · Sadiku 1.5 |
| A1.04 | Fuente ideal de tensión y de corriente | Poner una fuente y ver que la tensión no depende de la carga | Piezas `V` e `I`, `stamp` de fuente (una incógnita de corriente por fuente de V) | `mna.test.js` | Sadiku 1.4 |
| A1.05 | Fuente dependiente | Elegir la variable de control pulsando la pieza o el par de nodos | `VCVS`, `VCCS`, `CCVS`, `CCCS` (nuevas, F5.3) con su `stamp` de rombo | `mna.test.js` | Sadiku 1.6 · Hayt 1.6 |
| A1.06 | Ley de Ohm y conductancia | Resolver una malla de resistencias y comprobar a mano | Piezas `R` e `Y`; `stamp` de admitancia | `circuitos.test.js` | Sadiku 2.1 |
| A1.07 | Cortocircuito y circuito abierto | Representar los dos casos límite sin que el motor se caiga | `R = 0` y `R = ∞` con aviso, no con matriz singular | `mna.test.js` | Hayt 2.2 |
| A1.08 | Potencia en una resistencia | Calcular P y comprobar que es ≥ 0 | `P = I²R` por pieza en la tabla | `circuitos.test.js` | Boylestad 2.6 |
| A1.09 | Nodos, ramas, lazos y mallas | Contarlos en un circuito dibujado y que la app los numere igual | Numeración automática y «buscar por nombre» (F5.4b) | `t-circuitos` | Hayt 1.3 |
| A1.10 | KCL y KVL | Escribir las dos leyes y ver el residuo numérico | Residuo por nodo y por lazo en «Cómo se resuelve» | `explain.test.js` | Sadiku 2.2–2.3 |
| A1.11 | Serie y paralelo; divisores | Aplicar el divisor de tensión y el de corriente y ver la fórmula | Panel de la pieza con la fórmula y los números | `circuitos.test.js` | Boylestad 5.4 |
| A1.12 | Transformación Y–Δ y Δ–Y | Convertir una estrella en triángulo y que el resto del circuito no cambie | **Nuevo**: operación sobre tres piezas seleccionadas, con la fórmula a la vista | `circuitos.test.js` (equivalencia de puertos) | Sadiku 2.7 · Hayt 2.6 |
| A1.13 | Fuente real y transformación de fuentes | Convertir una fuente de tensión con R en serie en una de corriente con R en paralelo | **Nuevo**: operación de selección, con la equivalencia comprobada por el motor | `circuitos.test.js` | Sadiku 2.6 |
| A1.14 | Decibelio | Pasar de tensión a dB y de potencia a dB sin confundir 10·log con 20·log | **Nuevo**: función `dB()` en `units.js` y columna en Bode | `units.test.js` | Sadiku 14.4 |

**Huecos del bloque 1**: A1.12, A1.13, A1.14 y la mitad de pantalla de A1.03 y
A1.09.

---

### Bloque 2 · Métodos sistemáticos de análisis (12)

El corazón del curso de Circuitos 1. Hoy hay nodos y mallas; faltan los casos
que hacen tropezar a todo el mundo (supernodo, supermalla) y la superposición,
que además es la que resuelve el problema de las **dos frecuencias**.

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A2.01 | Análisis nodal | Plantear y resolver con fuentes de corriente | `analysis.js`: MNA con una incógnita por nodo | `mna.test.js` | Sadiku 3.2 |
| A2.02 | Supernodo | Resolver un circuito con una fuente de tensión entre dos nodos no referenciados | **Nuevo**: la fuente de V ya añade su incógnita; falta **explicarlo** y dibujarlo en «Cómo se resuelve» | `explain.test.js` | Sadiku 3.3 |
| A2.03 | Análisis de mallas | Plantear y resolver con fuentes de tensión | Modo mallas de `analysis.js` (ecuaciones de lazo) | `mna.test.js` | Sadiku 3.4 |
| A2.04 | Supermalla | Resolver con una fuente de corriente compartida por dos mallas | **Nuevo**: modo mallas con fuente de I y su ecuación de enlace | `mna.test.js` | Sadiku 3.5 |
| A2.05 | Nodos o mallas: cuál elegir | Ver cuál da menos ecuaciones y por qué | `explain.js` propone el método con menos incógnitas y lo justifica | `explain.test.js` | Hayt 4.1 |
| A2.06 | Nodo de referencia y nodo flotante | Detectar que un nodo no tiene camino a tierra y entender el aviso | **Nuevo**: detección y mensaje, con las piezas implicadas (F5.2a) | `mna.test.js` (caso imposible) | Hayt 4.3 |
| A2.07 | Forma matricial | Ver la matriz `A`, el vector `b` y la solución `x` del circuito que dibujó | **Nuevo**: vista de matriz en «Cómo se resuelve» | `explain.test.js` | Sadiku 3.6 |
| A2.08 | Fuentes dependientes en nodos y mallas | Resolver con una VCCS cuyo control es una tensión del circuito | `stamp` de dependiente con la variable de control elegida | `mna.test.js` | Sadiku 3.7 |
| A2.09 | Superposición | Apagar fuentes una a una y sumar | **Nuevo**: análisis que repite la resolución por fuente | `superposicion.test.js` | Sadiku 4.3 |
| A2.10 | Superposición con frecuencias distintas | Sumar en el tiempo dos fasores de ω distinta sin sumarlos como fasores | **Nuevo**: F5.2b ya lo prevé; falta la **vista** que lo explique | `superposicion.test.js` | Sadiku 4.4 |
| A2.11 | Matriz por inspección | Escribir la matriz a mano y compararla con la de la app | **Nuevo**: la vista de A2.07 permite la comparación | `explain.test.js` | Boylestad 8.6 |
| A2.12 | C y L en continua | Ver que un condensador es un abierto y una bobina un corto en CC | Valor límite en `stamp` con ω = 0, y aviso en pantalla | `circuitos.test.js` | Sadiku 6.5 |

**Huecos del bloque 2**: A2.02, A2.04, A2.07, A2.09, A2.10, A2.11.

---

### Bloque 3 · Teoremas de red (12)

Thévenin y Norton están; el resto de los teoremas del curso no. Son baratos de
implementar (casi todos son «resolver dos veces y comparar») y son los que más
se preguntan en examen.

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A3.01 | Equivalente de Thévenin | Pedir el equivalente entre dos nodos cualesquiera y verlo dibujado | `analysis.js` (hay): dos resoluciones, en vacío y en corto | `circuitos.test.js` | Sadiku 4.9 |
| A3.02 | Equivalente de Norton | Lo mismo con la fuente de corriente | `analysis.js` (hay) | `circuitos.test.js` | Sadiku 4.10 |
| A3.03 | Relación Thévenin–Norton | Pasar de uno a otro y comprobar `V_th = I_n·R_th` | **Nuevo**: botón de conversión en el panel del equivalente | `circuitos.test.js` | Sadiku 4.10 |
| A3.04 | Máxima transferencia de potencia | Hallar la carga que entrega la máxima potencia, en CC y en CA | **Hay en CC**; en CA falta `Z_L = Z_th*` con su justificación | `circuitos.test.js` | Sadiku 4.8 y 11.6 |
| A3.05 | Teorema de sustitución | Sustituir una rama por una fuente y que el resto no cambie | **Nuevo**: operación con comprobación de equivalencia | `circuitos.test.js` | Hayt 5.6 |
| A3.06 | Teorema de reciprocidad | Intercambiar fuente y respuesta y obtener lo mismo | **Nuevo**: prueba numérica sobre el circuito del alumno | `teoremas.test.js` | Hayt 5.7 |
| A3.07 | Teorema de Millman | Resolver tres ramas en paralelo con una sola fórmula | **Nuevo**: operación y fórmula a la vista | `teoremas.test.js` | Boylestad 9.4 |
| A3.08 | Teorema de compensación | Ver el efecto de un incremento de impedancia | **Nuevo**: comparación de dos resoluciones | `teoremas.test.js` | Hayt 5.8 |
| A3.09 | Balance de Tellegen | Ver que lo entregado suma lo absorbido, en CC y en CA | Hay en CA (F5.1); falta en CC y en pantalla | `circuitos.test.js` | Hayt 11.6 |
| A3.10 | Equivalente visto desde un par de nodos | Pulsar un nodo y ver «Thévenin y Norton desde aquí» | F5.4c lo pide; **falta** el cálculo en un clic | `t-circuitos` | Sadiku 4.9 |
| A3.11 | Potencia entregada y rendimiento | Distinguir máxima potencia de máximo rendimiento | **Nuevo**: los dos valores juntos y la explicación del 50 % | `explain.test.js` | Boylestad 9.6 |
| A3.12 | Dualidad | Escribir el dual de un circuito y comprobar que se comporta igual | **Nuevo**: vista de dual (R↔Y, V↔I, serie↔paralelo) | `teoremas.test.js` | Hayt 5.10 |

**Huecos del bloque 3**: A3.03, A3.05, A3.06, A3.07, A3.08, A3.11, A3.12 y la
mitad de A3.04.

---

### Bloque 4 · Almacenadores de energía y transitorios (14)

**Decisión ya tomada, y hay que decirla en voz alta**: los transitorios los
resuelve el **Simulador** (`js/sim/transient.js`, modelos compañeros,
trapezoidal), no el motor de Análisis, que es fasorial y de régimen permanente.
Este bloque se cubre **enlazando**: desde Análisis se puede «llevar este
circuito al Simulador» y ver la curva. Lo que no se hace es duplicar el motor.

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A4.01 | Condensador: `i = C·dv/dt` | Ver la corriente de un condensador cuando la tensión cambia | Simulador: modelo compañero de C (F4) | `transient.test.js` | Sadiku 6.2 |
| A4.02 | Inductor: `v = L·di/dt` | Lo mismo con la bobina | Simulador: modelo compañero de L | `transient.test.js` | Sadiku 6.4 |
| A4.03 | Energía almacenada | Calcular `½Cv²` y `½Li²` y ver que se devuelve | Panel de la pieza en el Simulador | `circuitos.test.js` | Sadiku 6.3 |
| A4.04 | Serie y paralelo de C y de L | Combinar y comprobar (al revés que las R) | `stamp` de C y L en el Simulador | `transient.test.js` | Sadiku 6.5 |
| A4.05 | Continuidad de `v` en C y de `i` en L | Entender por qué no saltan | Condición inicial del transitorio (arranca en reposo) | `transient.test.js` | Hayt 7.3 |
| A4.06 | RC sin fuente | Ver la descarga y medir τ | Simulador: traza de V e I con cursor | `transient.test.js` | Sadiku 7.2 |
| A4.07 | RC con escalón | Ver la carga y la respuesta completa | Simulador: fuente escalón | `transient.test.js` | Sadiku 7.3 |
| A4.08 | RL sin fuente y con escalón | Las dos curvas | Simulador | `transient.test.js` | Sadiku 7.4 |
| A4.09 | Respuesta natural y forzada | Separar las dos partes de la solución | **Nuevo**: `explain.js` con la descomposición, leyendo la traza del Simulador | `explain.test.js` | Hayt 7.2 |
| A4.10 | Escalón, pulso y retardo | Construir una excitación por tramos | **Nuevo**: editor de excitación (fuente por tramos) en el Simulador | `transient.test.js` | Sadiku 7.5 |
| A4.11 | RLC serie: los tres casos | Ver sobre, crítico y subamortiguado cambiando R | Simulador con barrido de R | `transient.test.js` | Sadiku 8.2 |
| A4.12 | RLC paralelo | Lo mismo en paralelo | Simulador | `transient.test.js` | Sadiku 8.5 |
| A4.13 | Respuesta al impulso | Excitar con un delta y ver la respuesta | **Nuevo**: fuente impulso en el Simulador | `transient.test.js` | Hayt 8.9 |
| A4.14 | Constantes de tiempo múltiples | Ver qué polo domina en un circuito de dos τ | **Nuevo**: lectura de τ por tramo en la traza | `explain.test.js` | Hayt 7.5 |

**Huecos del bloque 4**: el enlace Análisis → Simulador (A4.01–A4.08 existen en
el Simulador pero no se llega desde Análisis), A4.09, A4.10, A4.13 y A4.14.

---

### Bloque 5 · Régimen permanente senoidal y fasores (13)

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A5.01 | Senoide: amplitud, fase, ω, T, f | Leer una senoide y escribirla | Panel de la fuente de CA (F5.3) | `circuitos.test.js` | Sadiku 9.2 |
| A5.02 | Valor medio y valor eficaz | Calcular RMS de un seno y de una señal con continua | **Nuevo**: `rms()` en `units.js` para seno y para muestra | `units.test.js` | Sadiku 11.4 |
| A5.03 | Factor de forma y de cresta | Distinguir 1,11 y 1,414 y no confundirlos con √2 | **Nuevo**: campos calculados en el panel de la fuente | `units.test.js` | Kerchner-Corcoran |
| A5.04 | Diferencia de fase | Medir el desfase entre dos señales | Cursor de dos canales en la traza | `t-circuitos` | Sadiku 9.2 |
| A5.05 | Representación fasorial | Ver el fasor de cada tensión y corriente | **Nuevo**: diagrama fasorial (F5.4c lo pide, no existe) | `t-circuitos` | Sadiku 9.3 |
| A5.06 | Convención coseno o seno | Saber en qué convención está el resultado y cambiarla | Selector de convención, y la etiqueta en cada resultado | `i18n` + `t-circuitos` | Hayt 10.2 |
| A5.07 | Derivada e integral en fasores | Ver que derivar es multiplicar por `jω` | `stamp` de L y C (ya lo usan) y la explicación en `explain.js` | `explain.test.js` | Sadiku 9.4 |
| A5.08 | Impedancia y admitancia | Pasar de R, L, C a Z a una frecuencia dada | `Z` e `Y` (F5.3); tabla de impedancias por pieza | `circuitos.test.js` | Sadiku 9.5 |
| A5.09 | Serie y paralelo de impedancias | Combinar y comprobar el módulo y el ángulo | Operación de selección y panel de resultado | `circuitos.test.js` | Sadiku 9.6 |
| A5.10 | Divisores en CA | Aplicar el divisor con números complejos | Panel de la pieza | `circuitos.test.js` | Boylestad 15.5 |
| A5.11 | Nodos y mallas en CA | Resolver el mismo circuito en CC y en CA y ver qué cambia | `mna.js` complejo (F5.2a) | `mna.test.js` | Sadiku 10.2 |
| A5.12 | Función de transferencia `H(jω)` | Pedir el cociente entre dos nodos | **Nuevo**: selector de salida/entrada para Bode | `bode.test.js` | Sadiku 14.2 |
| A5.13 | Bode: magnitud y fase | Ver las dos curvas, con dB y décadas | `sweep.js` (F5.6); falta la fase y los cursores | `bode.test.js` | Sadiku 14.4 |

**Huecos del bloque 5**: A5.02, A5.03, A5.05, A5.12 y la fase de A5.13.

---

### Bloque 6 · Potencia en corriente alterna (12)

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A6.01 | Potencia instantánea `p(t)` | Ver que oscila al doble de frecuencia | **Nuevo**: traza de `p(t)` junto a `v` e `i` | `t-circuitos` | Sadiku 11.2 |
| A6.02 | Potencia media (activa) | Calcular P y comprobarla con la traza | `S` por pieza (hay) y valor medio de `p(t)` | `circuitos.test.js` | Sadiku 11.2 |
| A6.03 | Potencia reactiva y aparente | Distinguir Q de S y sus unidades (var, VA) | Panel de la pieza con las tres | `circuitos.test.js` | Sadiku 11.3 |
| A6.04 | Potencia compleja `S = V·I*` | Ver el triángulo de potencias | **Nuevo**: triángulo dibujado en el panel | `t-circuitos` | Sadiku 11.5 |
| A6.05 | Factor de potencia | Leer fp y decir si está en atraso o en adelanto | Hay: `cos(θv − θi)` con la etiqueta | `circuitos.test.js` | Sadiku 11.6 |
| A6.06 | Corrección del factor de potencia | Calcular el condensador que lleva fp a 0,95 y ver el resultado | **Nuevo**: operación «corregir fp» que añade el C y compara | `potencia.test.js` | Sadiku 11.8 |
| A6.07 | Potencia en R, L y C | Ver que L y C no consumen media | Tabla por tipo de pieza | `circuitos.test.js` | Boylestad 19.3 |
| A6.08 | Balance de potencias | Comprobar que la suma cuadra | Tellegen en pantalla (hay) | `circuitos.test.js` | Hayt 11.6 |
| A6.09 | Máxima transferencia en CA | Hallar `Z_L` que maximiza P | **Nuevo**: ver A3.04 | `potencia.test.js` | Sadiku 11.9 |
| A6.10 | Medida de potencia | Colocar un vatímetro y leer P (y Q) | **Nuevo**: pieza vatímetro (F5.3) | `instrumentos.test.js` | Kerchner-Corcoran |
| A6.11 | Potencia con fuentes dependientes | Ver que una fuente dependiente puede absorber | Signo de `S` por pieza, con la explicación | `explain.test.js` | Hayt 11.7 |
| A6.12 | fp en señales no senoidales | Entender por qué el fp baja con armónicos | **Fuera del motor**: se explica y se enlaza al Simulador | `explain.test.js` | Fraile Mora |

**Huecos del bloque 6**: A6.01, A6.04, A6.06, A6.09, A6.10 y la mitad de A6.11.

---

### Bloque 7 · Resonancia y respuesta en frecuencia (11)

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A7.01 | Resonancia serie | Hallar ω0 y ver el mínimo de Z | Barrido de frecuencia con cursor en el mínimo | `bode.test.js` | Sadiku 14.5 |
| A7.02 | Resonancia paralelo | Hallar ω0 y ver el máximo de Z | Barrido | `bode.test.js` | Sadiku 14.6 |
| A7.03 | Factor de calidad Q | Calcular Q y relacionarlo con el pico | **Nuevo**: Q en el panel de resultados | `bode.test.js` | Sadiku 14.5 |
| A7.04 | Ancho de banda y frecuencias de corte | Marcar −3 dB y medir el ancho | **Nuevo**: cursores de −3 dB en la curva | `bode.test.js` | Sadiku 14.5 |
| A7.05 | Selectividad y sobretensión | Ver que en resonancia la tensión en L o C supera la de la fuente | Traza de V por pieza en el barrido | `bode.test.js` | Boylestad 21.4 |
| A7.06 | Resonante real (R en la bobina) | Resolver con la R serie de la bobina | Panel de L con resistencia serie (F5.3) | `circuitos.test.js` | Hayt 14.6 |
| A7.07 | Bode de un RLC | Ver pendientes y asíntotas | `sweep.js` | `bode.test.js` | Sadiku 14.4 |
| A7.08 | Filtros de 1.º y 2.º orden | Distinguir paso bajo, alto, banda y rechazo | **Nuevo**: plantillas de filtro en la paleta | `bode.test.js` | Sadiku 14.7 |
| A7.09 | Laplace y `s = jω` | Ver que el fasor es el caso particular de Laplace en el eje `jω` | **Nuevo**: `explain.js` con la relación, sin motor simbólico | `explain.test.js` | Sadiku 15.2 |
| A7.10 | Polos y ceros; estabilidad | Ver los polos en el plano `s` y su efecto en la curva | **Nuevo**: vista de polos y ceros | `bode.test.js` | Sadiku 15.5 |
| A7.11 | Escalón de un sistema de 2.º orden | Medir sobreimpulso y tiempo de establecimiento | Simulador (transitorio) con lectura de métricas | `transient.test.js` | Hayt 8.8 |

**Huecos del bloque 7**: A7.03, A7.04, A7.05, A7.08, A7.09, A7.10, A7.11.

---

### Bloque 8 · Acoplamiento magnético y transformadores (14)

**El bloque que separa Circuitos 1 de Circuitos 2.** Sin bobinas acopladas no
hay transformador, y sin transformador no hay trifásica real ni adaptación de
impedancias. **La mitad está hecha** (30 oct): el acoplamiento no es una pieza
nueva —son dos bobinas normales y una de ellas apunta a la otra con su `k` y su
punto—, el motor les da una incógnita de corriente a cada una y el panel del
entorno lo edita. Lo que falta es el transformador (ideal, real y
autotransformador) y el equivalente en T.

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A8.01 | Autoinducción y ley de Faraday | Ver que `v = N·dΦ/dt` y de dónde sale `L` | Panel de la bobina con `L` y `N` (informativo) | `circuitos-acoplamiento.test.js` | Sadiku 13.2 |
| A8.02 | Inductancia mutua `M` | Poner dos bobinas y ver que una afecta a la otra | **Nuevo**: pieza `MUTUA` con `L1`, `L2`, `M` | `circuitos-acoplamiento.test.js` | Sadiku 13.2 |
| A8.03 | Coeficiente de acoplamiento `k` | Pasar de `M` a `k` y ver el límite `k ≤ 1` | `M = k·√(L1·L2)` en el panel, con rechazo si `k > 1` | `circuitos-acoplamiento.test.js` | Sadiku 13.3 |
| A8.04 | Convención de puntos | Elegir la polaridad y ver que cambia el signo | Marca de punto en la pieza, con el signo aplicado en el `stamp` | `circuitos-acoplamiento.test.js` | Sadiku 13.2 |
| A8.05 | Ecuaciones de las bobinas acopladas | Escribir las dos ecuaciones con `±M` | `stamp` de 4 nodos: `+jωM` cruzado, signo según los puntos | `mna.test.js` | Hayt 13.2 |
| A8.06 | Energía en bobinas acopladas | Ver que `w = ½L1i1² + ½L2i2² ± M·i1·i2` y que puede ser negativa si `k > 1` | **Nuevo**: energía por pieza en el panel | `circuitos-acoplamiento.test.js` | Sadiku 13.3 |
| A8.07 | Bobinas en serie aditiva y sustractiva | Medir `L_eq = L1 + L2 ± 2M` | Dos bobinas en serie y el resultado de `Z` | `circuitos-acoplamiento.test.js` | Sadiku 13.4 |
| A8.08 | Bobinas en paralelo | `L_eq` con acoplamiento | Igual, en paralelo | `circuitos-acoplamiento.test.js` | Hayt 13.4 |
| A8.09 | Equivalente en T | Sustituir el par acoplado por tres bobinas sin acoplar | **Nuevo**: operación de conversión | `circuitos-acoplamiento.test.js` | Hayt 13.3 |
| A8.10 | Impedancia reflejada | Ver cómo la carga del secundario aparece en el primario | **Nuevo**: panel del par acoplado con `Z_reflejada` | `circuitos-acoplamiento.test.js` | Sadiku 13.5 |
| A8.11 | Transformador ideal | Poner `n` y ver tensiones y corrientes | **Nuevo**: pieza `TRAFO` con `n` y puntos | `trafo.test.js` | Sadiku 13.6 |
| A8.12 | Reflexión de impedancias | Ver `Z' = Z/n²` y usarlo para adaptar | Panel del trafo con la impedancia reflejada | `trafo.test.js` | Sadiku 13.6 |
| A8.13 | Transformador real | Modelo con inductancia magnetizante y pérdidas | **Nuevo**: `TRAFO` con `Lm`, `R` de cobre y núcleo | `trafo.test.js` | Spinadel |
| A8.14 | Autotransformador | Lo mismo con una sola bobina derivada | **Nuevo**: variante del trafo con toma | `trafo.test.js` | Sobrevilla |

**Huecos del bloque 8**: **hechos** A8.01 (panel), A8.02, A8.03, A8.04, A8.05,
A8.07 y A8.08 — con su suite, `tests/circuitos-acoplamiento.test.js` (16
comprobaciones: serie aditiva y sustractiva, secundario abierto, impedancia
reflejada, continua, k limitado a 1, pareja borrada y guardado). **Faltan**:
A8.06 (energía), A8.09 (equivalente en T), A8.10 (impedancia reflejada en el
panel), A8.11–A8.13 (transformador) y A8.14 (autotransformador).

---

### Bloque 9 · Sistemas trifásicos (14)

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A9.01 | Generación y secuencias | Elegir secuencia positiva o negativa y ver las tres ondas | **Nuevo**: pieza `TRIFASICA` con secuencia | `trifasica.test.js` | Sadiku 12.2 |
| A9.02 | Estrella: fase y línea | Ver `V_L = √3·V_F ∠30°` | Cálculo y etiquetas en la fuente y en la carga | `trifasica.test.js` | Sadiku 12.3 |
| A9.03 | Triángulo: fase y línea | Ver `I_L = √3·I_F ∠−30°` | Igual, en Δ | `trifasica.test.js` | Sadiku 12.4 |
| A9.04 | Equivalencia Y–Δ de cargas | Convertir la carga y comprobar que el resto no cambia | Reutiliza A1.12 sobre la carga trifásica | `trifasica.test.js` | Sadiku 12.5 |
| A9.05 | Carga equilibrada en Y y en Δ | Resolver y ver que el neutro no lleva corriente | Motor MNA con las tres fases | `trifasica.test.js` | Sadiku 12.6 |
| A9.06 | Potencia trifásica | Calcular P, Q y S con `√3·V_L·I_L·cos φ` | Panel de resultados trifásicos | `trifasica.test.js` | Sadiku 12.7 |
| A9.07 | Carga desequilibrada con neutro | Ver que el neutro sí lleva corriente | Resolución por fases | `trifasica.test.js` | Sadiku 12.8 |
| A9.08 | Desplazamiento del neutro | Ver que sin neutro la tensión del neutro se mueve | **Nuevo**: tensión de neutro en el panel | `trifasica.test.js` | Sadiku 12.9 |
| A9.09 | Neutro con impedancia | Resolver con `Z_N` | `stamp` del neutro | `trifasica.test.js` | Bachiller-Cano-Moreno |
| A9.10 | Método de los dos vatímetros | Medir la potencia total con dos lecturas | **Nuevo**: dos vatímetros y la suma | `instrumentos.test.js` | Bachiller-Cano-Moreno |
| A9.11 | Transformadores trifásicos | Elegir conexión Yy, Yd, Dy o Dd | **Nuevo**: variante trifásica de `TRAFO` | `trifasica.test.js` | Sobrevilla |
| A9.12 | Componentes simétricas | Descomponer un sistema desequilibrado en 0, 1 y 2 | **Nuevo**: vista de las tres componentes | `trifasica.test.js` | Sobrevilla |
| A9.13 | Potencia instantánea constante | Ver que en trifásica equilibrada `p(t)` no oscila | Traza de `p(t)` de las tres fases sumadas | `t-circuitos` | Sadiku 12.7 |
| A9.14 | Corrección de fp trifásica | Calcular la batería de condensadores | Extiende A6.06 a tres fases | `trifasica.test.js` | Bachiller-Cano-Moreno |

**Huecos del bloque 9**: **los 14**.

---

### Bloque 10 · Cuadripolos (dos puertos) (12)

Bloque entero nuevo. Es el puente entre «circuito» y «sistema»: sin él, un
transformador o una línea corta no se pueden describir por fuera.

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A10.01 | Definición y convenio de puertos | Marcar dos puertos en su circuito y ver las cuatro variables | **Nuevo**: herramienta «definir puerto» | `cuadripolos.test.js` | Sadiku 19.2 |
| A10.02 | Parámetros Z | Obtener la matriz Z de un cuadripolo | **Nuevo**: dos resoluciones (puerto 2 abierto) | `cuadripolos.test.js` | Sadiku 19.3 |
| A10.03 | Parámetros Y | Lo mismo con los puertos en corto | Resolución dual | `cuadripolos.test.js` | Sadiku 19.3 |
| A10.04 | Parámetros híbridos `h` | Obtener `h11`, `h12`, `h21`, `h22` | **Nuevo**: conversión desde Z o Y | `cuadripolos.test.js` | Sadiku 19.4 |
| A10.05 | Parámetros de transmisión ABCD | Obtener la matriz de transmisión | **Nuevo** | `cuadripolos.test.js` | Sadiku 19.5 |
| A10.06 | Conversión entre juegos | Pasar de un juego a otro sin equivocarse | **Nuevo**: tabla de conversión ejecutable | `cuadripolos.test.js` | Hayt 16.4 |
| A10.07 | Reciprocidad y simetría | Ver que `z12 = z21` si es recíproco y `A = D` si es simétrico | Comprobación automática con aviso | `cuadripolos.test.js` | Hayt 16.3 |
| A10.08 | Interconexión | Conectar en serie, paralelo y cascada | **Nuevo**: operación de conexión de dos cuadripolos | `cuadripolos.test.js` | Sadiku 19.6 |
| A10.09 | Cuadripolo con carga | Hallar `Z_in` y la tensión de salida con carga | Fórmula con la matriz y comprobación por el motor | `cuadripolos.test.js` | Sadiku 19.7 |
| A10.10 | Adaptación y ganancia | Ver la ganancia de tensión y corriente | Panel de resultados del cuadripolo | `cuadripolos.test.js` | Hayt 16.5 |
| A10.11 | Cuadripolo en CC y en CA | Lo mismo con resistencias y con impedancias | El motor es el mismo (`mna.js` complejo) | `cuadripolos.test.js` | Nilsson-Riedel |
| A10.12 | Línea corta como cuadripolo | Modelar una línea corta y ver la caída | **Nuevo**: plantilla de línea corta | `cuadripolos.test.js` | Fraile Mora |

**Huecos del bloque 10**: **los 12**.

---

### Bloque 11 · Instrumentos y medida (10)

| # | Tema | El alumno tiene que poder | Cómo se hace | Prueba | Libro |
| --- | --- | --- | --- | --- | --- |
| A11.01 | Voltímetro ideal y real | Medir una tensión sin alterar el circuito y ver el error con `R_in` | **Nuevo**: pieza voltímetro con `R_in` | `instrumentos.test.js` | Sadiku 2.8 |
| A11.02 | Amperímetro ideal y real | Lo mismo con la corriente | **Nuevo**: pieza amperímetro con `R_shunt` | `instrumentos.test.js` | Sadiku 2.8 |
| A11.03 | Vatímetro | Leer P (y Q) con la conexión correcta | **Nuevo**: pieza vatímetro (A6.10) | `instrumentos.test.js` | Kerchner-Corcoran |
| A11.04 | Error por carga del instrumento | Ver cuánto cambia la medida al conectar el instrumento | Comparación con y sin instrumento | `instrumentos.test.js` | Pallas Areny |
| A11.05 | Polímetro | Elegir función y alcance | Panel del instrumento | `t-circuitos` | Pallas Areny |
| A11.06 | Osciloscopio | Medir amplitud, periodo y desfase en la traza | Cursor de dos canales | `t-circuitos` | Cooper y Helfrick |
| A11.07 | Generador de señales | Poner la impedancia de salida y ver su efecto | Fuente con `R_s` (A1.13) | `instrumentos.test.js` | Cooper y Helfrick |
| A11.08 | Medida de resistencia | Dos y cuatro hilos | **Fuera**: se explica, no se simula el cable de kelvin | — | Pallas Areny |
| A11.09 | Precisión y cifras | Decir cuántas cifras del resultado son creíbles | Redondeo por cifras significativas en la tabla | `units.test.js` | §3 del plan |
| A11.10 | Erratas del libro | Ver que breadwire y el libro discrepan y saber por qué | Campo `erratum` del fixture (F5.5) | `circuitos-libro` | — |

**Huecos del bloque 11**: A11.01–A11.07.

---

### Bloque 12 · Motor numérico y validación (12)

Aquí no hay teoría que enseñar: es lo que hace que los números sean ciertos.

| # | Tema | Cómo se hace | Prueba |
| --- | --- | --- | --- |
| A12.01 | MNA complejo | `mna.js` (F5.2a): una incógnita por nodo y una por fuente de tensión | `mna.test.js` |
| A12.02 | LU con pivoteo parcial | `complex.js`: descomposición y sustitución | `mna.test.js` |
| A12.03 | Residuo y condicionamiento | `‖Ax−b‖/‖b‖ < 1e-10`, aviso si no | `mna.test.js` |
| A12.04 | Dispersa (CSR) | Por encima de 40 incógnitas, sin llenar la matriz | `mna.test.js` (200 nodos) |
| A12.05 | Reutilizar la factorización | Un barrido de frecuencia no refactoriza si no cambia la estructura | `bode.test.js` (presupuesto) |
| A12.06 | Circuitos imposibles | Nodo flotante, lazo de V, corte de I, matriz singular: mensaje y piezas | `mna.test.js` (4 casos) |
| A12.07 | Varias frecuencias | Una resolución por ω y suma en el tiempo | `superposicion.test.js` |
| A12.08 | Barridos | Frecuencia, parámetro y fuente, con exportación a CSV | `bode.test.js` |
| A12.09 | Validación cerrada | Circuitos con solución analítica exacta, error ≤ 1e-9 | `circuitos.test.js` |
| A12.10 | Validación contra ngspice | `.ac`, `.dc` y `.step` sobre los mismos circuitos | `circuitos-libro` + nota de ngspice |
| A12.11 | Tolerancia de las cifras del libro | ±0,5 en la última cifra significativa que da el libro | `circuitos-libro` |
| A12.12 | Rendimiento | 200 nodos < 50 ms; 200 frecuencias de 50 nodos < 1 s | `perf` |

**Huecos del bloque 12**: A12.04, A12.05, A12.10 y el presupuesto de A12.12.

---

### Bloque 13 · Lo que enseña (10)

Es lo que convierte el simulador en herramienta de clase. F5.4d lo pide; aquí se
enumera lo que tiene que salir en pantalla.

| # | Tema | Cómo se hace | Prueba |
| --- | --- | --- | --- |
| A13.01 | «Cómo se resuelve» | `explain.js`: los cinco pasos de F5.4d con los números del circuito | `explain.test.js` |
| A13.02 | Ecuaciones escritas | Nodos o mallas, legibles, con las incógnitas nombradas | `explain.test.js` |
| A13.03 | Matriz y solución | La matriz `A`, el vector `b` y `x`, con las unidades | `explain.test.js` |
| A13.04 | Comprobación de potencias | Balance de Tellegen al final del razonamiento | `explain.test.js` |
| A13.05 | Diagrama fasorial | Fasores de lo que se elija, con escala y ángulo | `t-circuitos` |
| A13.06 | Rótulos de clase | Polaridad y flecha de corriente en el esquema (F5.4f) | `t-visual` |
| A13.07 | Unidades en pantalla | Notación de ingeniería y unidad correcta en cada celda | `units.test.js` |
| A13.08 | Errores explicados | Por qué no converge, qué nodo está mal, qué pieza sobra | `mna.test.js` (mensajes) |
| A13.09 | Problemas del libro | Cada ejemplo del banco con su cita y su respuesta | `circuitos-libro` |
| A13.10 | Exportar | PDF del esquema y del razonamiento, CSV de resultados, `.ac` a SPICE | `t-circuitos` |

**Huecos del bloque 13**: A13.02, A13.03, A13.04 y A13.05.

---

### Bloque 14 · Fuera del motor, con decisión explícita (8)

No es deuda: es alcance decidido. Se dice en la interfaz y no se promete.

| # | Tema | Decisión |
| --- | --- | --- |
| A14.01 | No lineales (diodos, transistores, electrónica de potencia) | Los lleva el **Simulador**, que ya tiene diodo y LED. Análisis es lineal por definición. |
| A14.02 | Líneas de transmisión distribuidas | Fuera. Sólo la línea corta como cuadripolo (A10.12). |
| A14.03 | Campos electromagnéticos | Fuera. Es otra asignatura (cat. 61). |
| A14.04 | Componentes simétricas completas | Sólo la introducción de A9.12. |
| A14.05 | Máquinas eléctricas | Fuera. |
| A14.06 | Fourier de señales no senoidales | Fuera del motor; la onda la da el Simulador. |
| A14.07 | Ruido y compatibilidad electromagnética | Fuera. |
| A14.08 | Montecarlo y tolerancias | Fuera por ahora; el barrido paramétrico (A12.08) cubre el caso de clase. |

**Huecos del bloque 14**: ninguno, y es a propósito. Lo que aquí aparece no se
implementa: se dice en la interfaz para no prometer lo que el motor no hace.

---

## 3 · Lo que hay que añadir a F5 (sin cambiar F5)

Nada de lo que sigue cambia una decisión del plan: son **temas del temario que
hoy no tienen dueño**. La columna dice dónde encajan sin romper nada.

| Falta | Temas | Dónde encaja |
| --- | --- | --- |
| **Cuadripolos** | `A10.01`, `A10.02`, `A10.04`–`A10.06`, `A10.08`, `A10.12` | F5.3, como elemento nuevo `PUERTO`, y F5.6, módulo `twoport.js` |
| **Trifásica real** | `A9.01`, `A9.08`, `A9.10`–`A9.12` | F5.3 ya prevé fuente y carga; falta `threephase.js` con secuencias, neutro y dos vatímetros |
| **Acoplamiento completo** | `A8.02`, `A8.06`, `A8.09`–`A8.11`, `A8.13`, `A8.14` | F5.3 prevé `MUTUA` y `TRAFO`; falta autotransformador, trafo real y equivalente en T |
| **Teoremas menores** | `A3.03`, `A3.05`–`A3.08`, `A3.11`, `A3.12` | F5.6, módulo `theorems.js` (Millman, reciprocidad, sustitución, compensación, dualidad) |
| **Nodos y mallas: los casos difíciles** | `A2.02`, `A2.04`, `A2.06`, `A2.07`, `A2.09`–`A2.11` | Supernodo y supermalla en el motor; matriz, superposición e inspección en `explain.js` |
| **Operaciones de edición** | `A1.12`–`A1.14` | Y–Δ, transformación de fuentes y dB: operación sobre la selección, con la fórmula a la vista |
| **Transitorios desde Análisis** | `A4.09`, `A4.10`, `A4.13`, `A4.14` | Un botón «ver esto en el tiempo» que lleva al Simulador; no se duplica el motor |
| **RMS, cresta, fasorial, H(jω)** | `A5.02`, `A5.03`, `A5.05`, `A5.12` | `units.js` para los valores; diagrama fasorial y selector de puertos en la vista |
| **Potencia que falta** | `A6.01`, `A6.04`, `A6.06`, `A6.09`, `A6.10` | Traza de `p(t)`, triángulo de potencias, operación «corregir fp», vatímetro |
| **Resonancia, filtros y Laplace** | `A7.03`, `A7.04`, `A7.08`–`A7.10` | F5.6, `sweep.js` ampliado con Q, −3 dB, plantillas de filtro y plano `s` |
| **Instrumentos** | `A11.01`–`A11.03` | F5.3 ya los prevé; falta el vatímetro y el error por carga |

**Lo que no se toca**: F5.1 (las reglas), F5.2 (el motor y sus presupuestos),
F5.4a (unidades) y F5.5 (el banco de 60 problemas). Todo lo de arriba cabe
dentro de lo que ya está decidido.

---

## 4 · Cómo se comprueba la cobertura

`node tools/temario-check.cjs` lee este documento y falla si:

1. un código de tema está repetido o falta en la numeración de su bloque;
2. una fila no tiene las cinco columnas con contenido;
3. un bloque no declara sus huecos;
4. el total del §1 no coincide con las filas que hay;
5. un tema marcado **nuevo** no aparece en la tabla del §3.

Es el equivalente del `cobertura.py` que se quedó a medias: mismo propósito,
en el lenguaje del repositorio, para que lo pueda correr cualquiera sin instalar
nada.

---

## 5 · Orden de ataque (lo que se hace primero)

No todos los huecos valen lo mismo. Este es el orden que menos deja a medias:

1. **Bloque 8 (acoplamiento)** — sin él no hay Circuitos 2. `MUTUA` y `TRAFO`
   primero, autotransformador después.
2. **Bloque 9 (trifásica)** — depende de 8 para el transformador, pero la fuente
   y la carga Y/Δ se pueden hacer antes.
3. **Bloque 3 (teoremas)** — barato y muy preguntado; Millman y reciprocidad
   son dos resoluciones y una comparación.
4. **Bloque 5 y 7 (fasores, Bode, filtros)** — el diagrama fasorial y la fase de
   Bode son lo que más se echa de menos en pantalla.
5. **Bloque 6 (potencia)** — corrección de fp y vatímetro.
6. **Bloque 10 (cuadripolos)** — al final: es el más nuevo y el menos urgente
   para clase.
7. **Bloques 4 y 11** — enlace con el Simulador e instrumentos, cuando el resto
   esté en pie.

Los bloques 12, 13 y 14 no se atacan: se cumplen mientras se hace el resto.
