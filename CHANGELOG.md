# Cambios de breadwire

Lo que cambia en cada versión, de lo más nuevo a lo más viejo. El estado
detallado —qué hace cada entorno, qué está probado, qué falta y qué está
roto— está en **`planes/ESTADO.md`**; cómo funciona por dentro, en
`docs/PROYECTO.md`; las reglas para tocar el código, en `AGENTS.md`.

## 4 de noviembre de 2026 · V9: el manual de usuario

- **`docs/manual/`**: nueve capítulos en español y los mismos en inglés. Uno
  por entorno —Traductor, Digitales, Simulador, Análisis—, más la cuenta, la
  tuerca, los atajos y los formatos, con un índice que enlaza cada uno.
- **Cada capítulo dice lo que la aplicación no hace**, que es la mitad de un
  manual: el traductor no coloca fuera de la placa, el digital no simula
  retardos, el análisis no resuelve transitorios con condiciones iniciales.
- **Los atajos salen de `docs/ATAJOS.md`**, la lista que vigila `t-keys`, no de
  memoria; y los formatos, de lo que entrega el diálogo de exportación.
- La versión **sigue en `1.0.0-beta.5`**: falta V7 (15 593 líneas sin
  explicar) y la ayuda dentro de la app generada desde el manual.

## 4 de noviembre de 2026 · F1.17: un solo «Exportar» en los cuatro entornos

- **La misma ventana en Traductor, Digitales, Simulador y Análisis**: tres
  casillas —esquema, montaje y tabla— y **«Todo en un PDF»**. Antes cada uno
  tenía la suya: siete opciones en el Traductor, seis botones sueltos en
  Digitales, cuatro en el Simulador y cuatro en Análisis.
- **Los nombres no cambian entre entornos**: `breadwire-<entorno>-esquema.svg`,
  `-montaje.png`, `-tabla.csv` y `-hoja.pdf`, sin fecha ni contador, para que
  dos exportaciones del mismo trabajo no se llamen distinto.
- **El «Montaje» del Traductor exportaba el lienzo del esquema** —el mismo
  dibujo dos veces con dos nombres—. Ahora monta la placa 2D, con el CSS de la
  página de la protoboard, que si no el PNG sale sin colores.
- **Análisis estrena «vista con sus nodos»**: el esquema con el nombre y la
  tensión de cada nodo, que es lo que el análisis sabe y el dibujo no enseña.
- **La tabla de Análisis lleva impedancia y fase** (`|Z| (Ω)`, `fase Z (°)`),
  al final para no mover las columnas que ya lee una hoja guardada.
- **El proyecto (.json) y Wokwi** siguen en el menú Archivo: no son ninguna de
  las tres cosas.
- **Lo que queda declarado**: la foto 3D. En el Traductor vive en
  `protoboard3d.html` —otra página, su propio `WebGLRenderer`—; en el Simulador
  el lienzo 3D sólo tiene tamaño con su pestaña abierta, así que la foto saldría
  en blanco. Los dos exportan la placa 2D, que es el montaje que se imprime.

## 3 de noviembre de 2026 · V8.13: las piezas del traductor se dibujan donde dice su ficha

- **27 de las 28 piezas miden lo que dice su hoja** (±0,2 mm) y sólo queda una
  declarada, el transformador. Lo que faltaba no era el tamaño del cuerpo —está
  en cada ficha— sino **dónde caen las patas dentro de él**: `mecanica.anclaje`,
  en mm y con signo. El LCD tiene sus 16 patas en un borde de 36 mm de fondo y
  su cuerpo cae **entero** a un lado, 18 mm hacia dentro.
- **El Arduino medía un tercio de lo que mide.** `mcu-rendering.js` lo dibujaba
  con `BW = 210, BH = 140` unidades escritas a mano: **20,52 × 13,68 mm** contra
  los **68,6 × 53,4** de su ficha. Ahora pide la caja a `CUERPO_PIEZA` y lo de
  dentro (cabeceras, ICSP, USB, rótulos) se escala con ella.
- **Y al ponerle su tamaño se destapó lo que una regla fija tapaba.** La franja
  de la izquierda era de **250 unidades**, justo el ancho del dibujo viejo; con
  702 el Arduino se salía **232 por la izquierda** y se recortaba media placa.
  Ninguna de las 150 suites lo decía, porque la sonda mide el cuerpo y no dónde
  queda. Ahora la franja, el alto y el centro se **miden** (`mcuBox()`), y una
  sonda nueva —**`t-canvas.cjs`**— exige que todo lo dibujado quepa en el
  `viewBox`. Antes del arreglo decía «el Arduino empieza en −135,1 y el lienzo
  en 0».
- **Las pilas ya no se apilan sobre el Arduino** (con la placa grande lo pisaban
  al 100 %): pasan a su propia columna a la izquierda. **117 piezas, 0 solapes**
  otra vez.
- **El encuadre puede bajar del 25 %.** `MIN_ZOOM` protege el zoom a mano —para
  que las lupas no dejen la vista inservible—, pero también limitaba «que se vea
  todo»: en un móvil de 375 px el montaje de 63 columnas pide un **14 %** y
  salía cortado.
- **Etiquetas del Arduino dentro del PCB**, que es donde las tiene la pieza.

## 3 de noviembre de 2026 · V8.14: ninguna pieza del montaje se dibuja encima de otra

- **0 solapes en 117 piezas.** Al crecer los cuerpos a su medida de ficha
  (V8.13) se vio lo que el dibujo tapaba: el traductor colocaba piezas
  pisándose. Medido en cinco circuitos de verdad, **15 parejas** dibujadas una
  encima de otra, la peor **113,64 mm² —el 79 %** del cuerpo pequeño— con el
  zumbador sobre el motor. Ahora, **ninguna**.
- **Eran tres causas y hacían falta las tres.** (1) El reparto y el validador
  medían el **rectángulo de las patas**: un condensador de 5 mm ocupa dos filas
  de agujeros y se colocaba como si ocupara una. (2) Una pieza que va al
  **riel** no se dibuja sobre su pata sino **entre la pata y el riel**; el motor
  la creía en la pata y el resistor de la fila de abajo le pasaba por debajo.
  (3) El **desplazamiento de los rótulos** (±20 unidades, para que no se apilen
  los nombres) mueve el cuerpo *después* del reparto, que no lo sabe.
- **`CUERPO_MM` en el motor** (23 piezas, en milímetros, los mismos números que
  `CUERPO_PIEZA`) crece la caja por igual a los dos lados del centro; `structOk`
  mide con **la misma función** que el reparto —si midieran distinto, uno diría
  que no a un plan que el otro aprobó—; y `assignOffsets` prueba el ciclo en
  orden y se queda con el primero que no meta un cuerpo dentro de otro, con
  vuelta a cero para lo que aún se pise.
- **`tools/t-mount-overlap.cjs`**, sonda nueva (93 activas): mide el cuerpo que
  se ve en pantalla, con el paso leído de la placa, y exige **0**. Antes de
  arreglarlo daba los 15 con el detalle de cada pareja.
- **Lo que costó, medido y no escondido**: el golden del traductor cambia en
  **45 de sus 60 casos** —41 más largos, 4 más cortos, el peor **+122 %** en el
  circuito de tres piezas, que ya no puede poner el LED encima del resistor—;
  el ancho compacto de `esquema1` pasa de **8 a 10** columnas; y «batería +
  resistencia + LED con rieles» pasa de **1 a 2 puentes**. Un dibujo que no se
  pisa cuesta cable.
- **El mando de densidad dice ahora la verdad de lo que cuesta** (`V8.14b`).
  El cable de los 60 casos sube de **11 366 a 12 209 (+7,42 %)** frente a v9:
  **41 casos empeoran y 9 mejoran**, cada uno con su exceso medido y su motivo
  en `EXCESOS` (`tests/density.test.js`); el coste global vive en
  `COSTE_CUERPO = 7.42`, que se pone rojo tanto si sube como si baja sin
  decirlo. `phaseMeter 2x1` arranca **lleno** (60 de 60 columnas con 42 piezas)
  y el optimizador lo mueve 3 columnas, declarado aparte. Las cinco guardas de
  la prueba se vieron **en rojo** una a una. `differential` (delta 27 → 13) y
  `multiboard` (topes por configuración, 58 puentes, 676 de longitud en 1x1)
  quedaron verdes con el motor nuevo.
- **Tres trampas nuevas al Anexo H**: una tabla nueva en medio de otra que se
  lee por texto la deja muda (el banco de pruebas pasó de 57 piezas a 34 y la
  sonda midió un circuito que no era, en verde); un validador anidado no ve lo
  de fuera (`structOk` vive dentro de `optimizeAssembly`); y una pieza girada no
  es una pieza mal medida.

## 3 de noviembre de 2026 · V8.13: las piezas del traductor miden lo que dice su ficha

- **23 de las 28 piezas del traductor ya se dibujan a su medida.** La
  resistencia axial de ¼ W medía **2,93 mm** donde su ficha dice 6,30; el LED,
  **1,56** donde dice 5,80; el condensador, **1,76** donde dice 5,00; el motor,
  **5,76** donde dice 15,4. El cuerpo se dibujaba con números escritos a mano
  (`bodyW = 30`, `r = 8`) que nunca se compararon con nada. Ahora el dibujo pide
  la caja a **`CUERPO_PIEZA`** (`js/parts/packages.js`), la misma tabla en
  milímetros que ya usaban los 119 integrados, y el ruteo de cables pregunta por
  la misma caja para no pasar por dentro de una pieza.
- **La sonda que medía esto medía mal.** `t-model-dims-piezas.cjs` usaba el paso
  del **tablero digital** (15 unidades por paso) en el **montaje del Traductor**,
  que va a **26**: los desvíos publicados eran la mitad de los reales. Ahora el
  paso se mide en la propia página, entre dos agujeros contiguos, y se imprime en
  cada pasada.
- **`tests/piezas-2d.test.js` (9)**, nueva: la tabla contra las 28 fichas
  (±0,2 mm), el nombre del encapsulado, que el montaje y el ruteo pregunten a un
  solo sitio, que sin paso no haya caja y que la resistencia dibujada sin decir
  su caja sea también la de la ficha.
- **Quedan 5 declaradas, una a una**: LCD 16×2, Arduino, ACS712, transformador y
  puente. Son módulos cuyo cuerpo es mucho mayor que la huella de sus patas y su
  ficha no dice dónde caen las patas dentro de él; dibujar el cuerpo entero
  sería dibujar una caja centrada en las patas, que no es la pieza.
- **Y un efecto que se mide y se apunta**: al crecer los cuerpos hasta su medida
  verdadera, el traductor deja piezas que se pisan (**1** solape en un circuito
  de 7 piezas, **9** en uno de 39; con los cuerpos pequeños, **0**). Es
  **V8.14**: el reparto mide el rectángulo de patas, no el cuerpo.

## 2 de noviembre de 2026 · V8.01: cada pieza tiene sus cotas, y el universo era 172

- **V8.01 · la ficha mecánica de las 172 piezas.** El bloque `mecanica` de
  `tests/fixtures/hojas/<pieza>.json` guarda en milímetros el cuerpo (largo,
  ancho y alto), el paso, las patas, el radio de esquina, la marca de orientación
  y el color, **con su origen dicho**: `hoja` (12 piezas, las que citan su
  fabricante), `anexo-g` (26, las cotas orientativas que el plan autoriza para
  empezar), `norma` (119, JEDEC MS-001 para los integrados) o `estimado` (7).
  **164 con cotas · 8 declaradas sin cuerpo** (las fuentes ideales no tienen
  patas que medir, y la ficha lo dice en vez de quedarse en blanco).
- **`datasheet.test.js` sube a 46** y comprueba lo que hace medible un dibujo:
  que el bloque esté, que las cotas sean plausibles (0 < cota ≤ 300 mm), que el
  paso sea múltiplo de 2,54 o uno de los pocos que no lo son (1,27 · 2,0 · 2,5 ·
  4,5), que un DIP declare su separación de filas, que una caja tenga radio de
  esquina y un cilindro no, que una pieza con marca no diga «ninguno» y que el
  color sea hexadecimal. **Se vio morder seis veces**, una por regla, con su
  mensaje exacto.
- **El universo real son 172 piezas, no 162.** `cover-parts` cuenta 162 y el
  plan decía «34 + 119», pero las 16 fichas de pieza concreta del catálogo
  (`led-5mm-red`, `res-1-4w`, `1n4007`…) no se llaman como su tipo (`led`,
  `resistor`, `diode`) y suman filas propias.
- **Lo que queda abierto y se dice**: **7 estimadas** (zumbador, LDR, motor,
  ACS712, transformador, puente y el interruptor genérico: no hay hoja en el
  árbol) y **1 duda** (el 74181 de 24 patas, que puede ser DIP de 0,6 in). Las
  dos cosas van escritas en la ficha y las cuenta la prueba. Medir el dibujo
  contra estas cotas es V8.02 (2D) y V8.03 (3D).

## 2 de noviembre de 2026 · V6.11: el paquete de clase, y la página que destapó tres fallos

- **V6.11 · el paquete de clase exporta e importa.** `clase.html` —la
  decimotercera página— tiene las tres pantallas de F6.6 y ninguna habla con un
  servidor: el profesor elige retos y descarga `*.breadwire-class.json`; el
  alumno lo abre, ve sus tareas con su enlace y descarga
  `*.breadwire-result.json`; el profesor suelta los resultados y se lleva la
  hoja en CSV. `classpack.test.js` sube a **17** —la ida y vuelta por el texto y
  el CSV defendiéndose de un nombre con `;`, comillas y salto de línea— y la
  sonda **`t-clase`** hace el viaje **por los archivos** en Chrome: **19 ok**,
  descarga real, `setInputFiles`, otra descarga. Se comprobó que muerde: con la
  coma en vez del punto y coma, la suite da 15/2 y la sonda 18/1.
- **Cinco fallos que la página nueva destapó**: los títulos de los retos salían
  **siempre en español** (son datos en tres idiomas; ahora se elige el de la
  interfaz y `t-i18n-scan` pasa de 4 a **0** en esa página), el `placeholder`
  del título no tenía clave (en y ja, ya la tiene), las fichas y los botones
  medían **30 y 39 px** de alto, por debajo de los 44 del dedo (`t-mobile`
  **16/0**), el botón de descarga escribía **amarillo sobre amarillo**
  (`--accent-ink` vale el propio acento en los temas claros; ahora usa
  `--on-accent`, como el resto de la casa) y los tres campos de texto no tenían
  anillo de foco, porque `html input[type=text]:focus` apaga el `outline` y
  deja un halo que entra con transición (`audit-focus` **0 problemas**). Los dos
  últimos los cazan `audit-contrast` y `audit-focus`, que **no miraban esta
  página** y ahora sí: se comprobó que muerden (el botón daba **1:1** de
  contraste).
- **La página entra en las sondas que miran todas**: `audit-pages` **13/13**,
  `t-a11y` **16**, `t-anchos`, `t-i18n-scan`, `cover-strings`, `t-mobile`,
  `t-temas` **60**, `audit-contrast` y `audit-focus`. `cover-ui --strict` da
  **0 controles visibles sin sonda** en 13 páginas (1 152 elementos), con las 73
  filas de `clase.html` respaldadas por su evidencia. `js/classpack.js` **deja
  de ser huérfano** y la tabla baja de 8 a 7 módulos.

## 1 de noviembre de 2026 · V6: el contenido, y las cifras que no se escriben a mano

- **V6.10 · cada paso de una lección abre el ejemplo que promete.** La lección
  del Arduino prometía tres sketches y los tres abrían el parpadeo: el
  `?ejemplo=` se aplicaba antes de que el arranque montara su ejemplo, y
  montarlo rehace el laboratorio entero. Ahora se aplica con la página ya
  arrancada, y si lo que hay en el editor es de alguien, **pregunta antes de
  pisarlo**. `t-lessons` **33** (los tres pasos del Arduino abren su sketch y
  los doce de los otros entornos su ejemplo) y `t-ask` **24** con el caso del
  sketch propio. De paso, las 40 plantillas se abren **pulsando su tarjeta**
  —28 entraban por su URL y su fila del manifiesto mentía— y `cover-ui
  --auditar` queda sin una sola fila sin respaldo.
- **V6.09 · cinco lecciones guiadas, con su progreso.** De una a cinco: «Del
  esquema a la protoboard», «El condensador: carga, descarga y filtro», «El
  Arduino: del sketch al pin» y «Corriente alterna: fasores y desfase», de tres
  pasos cada una, cruzando entornos. `lessons.test.js` sube a **19**: cada paso
  apunta a **un ejemplo que existe en su entorno** —los ids se leen de los
  módulos que los pintan—, en tres idiomas, con su página y su entorno
  cuadrando, y el progreso de las cinco se guarda por separado. `t-lessons`
  sube a **20** y empieza la del Arduino: abre el IDE con su sketch. La portada
  ya no dice «Una lección guiada» y las cinco tarjetas van en rejilla (dos
  columnas en escritorio, una en el móvil).
- **V6.07 y V6.08 · 20 retos, y cada uno con una solución que el motor
  acepta.** Diez retos nuevos —AND y OR de 3, NOR, XNOR, paridad par de 4,
  comparador de igualdad de 2 bits, sumador completo, mayoría de 5, comparador
  de dos números de 2 bits y BCD a 7 segmentos con sus siete salidas—, de 5 a 45
  minutos y repartidos 7 · 7 · 6 por nivel. `challenge.test.js` sube a **15**:
  la solución de los 20 pasa con 1.0, dos respuestas malas por reto fallan con
  la celda señalada, y el motor saca la expresión mínima de cada salida —en suma
  de productos y en producto de sumas— y la expresión vuelve a dar la misma
  tabla. La portada dice **20** sola. Sonda nueva **`t-reto`** (**14 ok**):
  empieza un reto desde el selector, rellena la tabla pulsando las casillas,
  pulsa «Comprobar» y ve «¡Correcto!»; con otro sin rellenar, el fallo con su
  pista. Probado al revés: una celda puesta a `x` tumba cuatro comprobaciones.
- **V6.06 · ninguna plantilla rota.** `t-templates` abre **las 40** por el
  camino del alumno —las de `entornos.json` por su URL, las de `index.json`
  pulsando su tarjeta— y exige cero errores de consola y que llegue el
  contenido: el desplegable con su id, la tabla con sus variables y salidas, el
  IDE con el sketch o el esquema con piezas. **23 ok**, 87 s. **La primera
  versión dio siete del Simulador por rotas y no lo estaban**: abría las 40 en
  la misma pestaña y la app guarda su circuito al salir, así que la siguiente
  encontraba trabajo guardado y preguntaba antes de pisarlo. Ahora cada una va
  en un **contexto nuevo**, que es el alumno que llega sin nada. Probado al
  revés: con `?ejemplo=wheatston` falla y nombra la plantilla.
- **V6.05 · la dificultad está ordenada.** La portada prometía «plantillas
  ordenadas por nivel» y el selector las agrupaba **por entorno** y, dentro de
  cada grupo, en el orden del fichero: la lista iba 10, 20, 30, **60** minutos y
  volvía a 10. Ahora `elegir()` ordena por **nivel, luego tiempo**, y sólo
  después por entorno y título (`js/home-counts.js`). `tests/dificultad.test.js`,
  **9 comprobaciones**: la lista nunca baja —ni de nivel ni de minutos—, no falta
  ningún escalón (si hay avanzadas, hay intermedias antes), cada nivel tiene más
  de una plantilla (un escalón, no un pico), los tiempos medios suben con el
  nivel, los minutos son enteros de 5 a 180, **barajar los índices da exactamente
  la misma lista** y la primera es de 5 minutos y la última es la más larga. La
  sonda `t-templates` sube a **22** mirando las tarjetas del DOM en orden, y se
  miró en Chrome a 1 280 y 375: 40 tarjetas, de «LED con resistencia» (5 min) a
  «BCD a 7 segmentos» (60 min). De paso: `tests/links.test.js` estaba escrita
  desde V1.20 y **no estaba registrada** en `tools/test.js`, así que el test
  completo no la ejecutaba; se registró (5 ok).
- **V6.02 · ocho plantillas digitales más (12 de 40).** OR, NAND, NOR, XOR,
  XNOR, sumador completo, decodificador de 2 a 4 y multiplexor de 2 a 1: ocho
  tablas de verdad con su función definida y comprobada **contra la definición,
  no contra el fichero** (`templates.test.js`, **19**). Las ocho abren y dibujan
  (`cover-templates` **30/30**) y el selector las enseña (`t-templates` **18**).
  La portada dice **30** sola, que es exactamente para lo que se hizo V6.00.
  Quedan diez para las 40: traductor, dos de Circuitos 2 (trifásica y
  acoplamiento) y Arduino.
- **V6.02 · cuatro plantillas de Arduino, y `?ejemplo=` en el IDE.** Blink,
  pulsador, semáforo y contador de 4 bits entran como plantillas que abren
  `digital.html?ejemplo=<sketch>`: el IDE lee el parámetro, pone una placa si no
  hay, carga el sketch por el mismo camino que su desplegable y abre su pestaña
  —cuando la página ha terminado de arrancar, que si no el propio arranque
  devuelve la vista guardada—. La sonda `t-arduino` sube a **31**: abre la URL,
  comprueba la pestaña, el sketch y que no queden errores. `cover-templates`
  **34/34** y la portada dice **34** sola.
- **V6.04 · las 40 plantillas con su prueba.** `tests/plantillas-40.test.js`,
  **41 comprobaciones**: las 12 digitales con su tabla calculada desde la
  definición; las 14 de Análisis montadas y resueltas contra el motor con la
  cuenta a mano al lado (divisor 4 V, mallas 2,286 V, Thévenin 1,946 V, RLC
  10,476 A, trifásica 220 V, acoplamiento 37,9 mA, escalera 4,8 V, superposición
  5 V, máxima 6 V, Wheatstone 6 V…); las 8 del Simulador resueltas sin avisos
  (LED 7,408 V, divisor 4,5 V, diodo 0,740 V…); los 4 sketches de Arduino
  compilados; y las 2 del Traductor enganchadas a la URL. Las tres del Simulador
  que son de onda se comprueban **como montaje, y se dice**: la forma de onda la
  pinta el osciloscopio. Se comprobó que la prueba muerde: cambiando 4,8 por 4,9
  en la escalera, falla.
- **V6.03 · las 40 fichas.** Cada plantilla de las dos listas dice ahora
  **qué se aprende** (en los tres idiomas) y **qué pieza es la clave**, y la
  tarjeta lo enseña bajo la nota: «▸ Que un LED necesita una resistencia que
  limite la corriente» · «Pieza clave Resistencia». La pieza se comprueba
  contra los catálogos: un `74xx` tiene que existir en el laboratorio digital y
  un nombre de pieza tiene que ser el que usa la paleta — nada de fichas con
  piezas inventadas—. `templates.test.js` **20**, `t-templates` **20** (dos
  comprobaciones nuevas: que las 40 tarjetas digan qué se aprende y cuál es la
  pieza), mirado en Chrome a 1 280 y 375 en español y en inglés.
- **V6.02 · las 40 plantillas, y la cuenta del plan cuadra.** Seis ejemplos
  nuevos de Análisis cierran el reparto: **trifásica** (estrella equilibrada,
  220 V de fase, 2,2 A por fase y 1 452 W), **acoplamiento** (k = 0,5 con 100 y
  400 mH: M = 100 mH y la fuente ve 0,7 H), **escalera** (4,8 V), **superposición**
  (5 V), **máxima transferencia** (18 mW) y **puente de Wheatstone** (los dos
  nudos medios a 6 V). Cada uno comprobado contra el motor antes de entrar, con
  la cuenta hecha a mano. El reparto queda: **8 de Circuitos 1 · 6 de Circuitos 2
  · 12 digitales · 4 de Arduino · 8 de Simulador · 2 del Traductor = 40**.
  `cover-templates` **40/40** abren y dibujan, la portada dice **40** sola y el
  selector enseña **40** tarjetas.
- **V6.01 · las cuatro plantillas declaran su fuente.** `templates.test.js` gana
  la comprobación que §1.5 pide: cada plantilla del índice lleva `source`, con
  `verificado` (y entonces la referencia tiene que existir en
  `docs/FUENTES.md`) o `sin verificar` con un motivo escrito. Las cuatro
  digitales quedan **`sin verificar` con motivo**: su función es una definición
  de lógica y en este equipo no hay extractor de PDF para citar capítulo y
  página, ni hoja del 7447 en `docs/FUENTES.md`; se dice en vez de inventar una
  cita. Abren y simulan ya probado (`cover-templates` 22/22, `templates.test.js`
  **11**), y el selector sigue en verde (`t-templates` **18**).
- **V6.00 · la portada dice la verdad.** La frase «Una lección guiada, 22
  plantillas ordenadas por nivel y 10 retos» tenía las dos cifras escritas en el
  HTML: el día que se añada una plantilla, la portada seguiría diciendo 22 y no
  habría nada que avisara. Ahora la frase lleva huecos (`{n}` y `{m}`) y las
  cifras las cuenta **`js/home-counts.js`** de los índices de verdad, con el
  mismo filtro que el selector de plantillas: 22 = 4 de `index.json` + 18 de
  `entornos.json`, y 10 retos. `tests/portada-cifras.test.js`, **8
  comprobaciones**: el HTML no lleva ni un dígito en esa frase, las cuentas
  salen de los índices (y no cuentan lo que el selector no enseña), `rellenar()`
  sustituye los huecos y los quita si el índice no cargó, y la frase tiene clave
  en inglés y en japonés con los mismos huecos. La prueba habría fallado hoy con
  el código de ayer: por eso existe.

## 1 de noviembre de 2026 · V5: los seis elementos que faltaban, y V4 cerrada

- **V5.04 · admitancia, cuatro fuentes controladas y operacional ideal.**
  `tests/elements.test.js`, **11 comprobaciones** con la cuenta hecha a mano al
  lado: 9 V sobre 1 mS dan 9 mA; μ = 2 sobre un divisor de 4,5 V da 9 V y en CA
  multiplica el **fasor** (−45° incluidos); g = 1 mS con 4,5 V mete 4,5 mA;
  r = 1 kΩ con 3 mA da 3 V; β = 2 con 3 mA mete 6 mA; el seguidor copia 2,5 V y
  el no inversor da 1 + R2/R1 = 10. Las de corriente **cablean su mando**: las
  patas 2 y 3 son un corto de 0 V en serie con la rama que se mide. Los seis
  están en la paleta (grupo «Controladas»), en el panel con su unidad, con su
  símbolo IEEE y sobreviven al guardado.
- **V5.05 · bobinas acopladas**, que estaban escritas y sin commitear:
  `circuitos-acoplamiento.test.js`, **16 comprobaciones** —M = k·√(L1·L2), el
  convenio de puntos, el término cruzado en la matriz y la pareja borrada que no
  rompe el fichero—.
- **V5.15 · «cómo se resuelve», y dos defectos de balance que salieron al
  enseñarlo.** `js/circuitos/explain.js` y `tests/explain.test.js`, **9
  comprobaciones** sobre ocho circuitos: los cinco pasos con sus números, la
  solución **idéntica** a la del motor (1e-12) y **A·x − b = 0** con residuo
  < 1e-9. El motor gana `trace`. **Dos defectos de verdad**: la fuente
  trifásica registraba sólo la potencia de la fase a (el balance salía con un
  tercio) y el transformador ideal contaba su potencia dos veces; ahora la
  trifásica suma sus tres fases y el transformador registra cero.
- **V5.14 · el banco de 60 problemas, con cuatro montajes míos corregidos.**
  `tests/fixtures/banco-problemas.json` y `tests/circuitos-libro.test.js`,
  **60/60 en verde**: 20 de continua, 25 de alterna, 10 trifásicos y 5 de
  acoplamiento, cada uno con su respuesta calculada a mano (en Python, para que
  sea una implementación distinta) y comprobada contra el motor al montarlo. La
  **fuente va `sin verificar` con motivo en los 60** —no hay extractor de PDF y
  no se inventa una cita—, y el test falla si falta el motivo. Los cuatro
  montajes mal: fuentes en paralelo en la superposición, el desfase del inductor
  en la resonancia, el fp de la resistencia y un secundario cortocircuitado.
- **V5.13 · los ocho filtros, con el corte buscado y comprobado.**
  `js/circuitos/laplace.js` gana ocho plantillas y `tests/bode.test.js` sube a
  **14 comprobaciones**: el corte de −3 dB se busca numéricamente y se compara
  con la fórmula cerrada de cada filtro (error < 0,05 % en seis formas
  distintas); el paso banda da f₀ = 1 591,5 Hz, ancho 318,3 Hz y Q = 5; el
  rechazo cae en las mismas frecuencias y anula en f₀. **Una cuenta mía estaba
  mal**: el paso alto doble corta en 1,5538/(2πRC), no en 0,6436/(2πRC).
- **V5.12 · Laplace, polos y ceros, y el fasor como caso particular.**
  `js/circuitos/laplace.js` (raíces por Durand-Kerner) y `tests/bode.test.js`,
  **9 comprobaciones**: el RC tiene su polo en −1000 y en ω = 1/RC el módulo es
  1/√2 con −45°; el RLC da polos −1000 ± j·√99e6 y en ω₀ el módulo vale Q = 5
  exacto; un polo en +1 da margen −1; un cero cancela un polo. Y **H(jω)
  coincide con lo que resuelve el motor** en el mismo RC, con 1e-9. Tarjeta
  «Polos y ceros» en la vista de calculadora.
- **V5.11 · la corrección del factor de potencia, con un defecto arreglado.**
  `js/circuitos/potencia.js` y `tests/potencia.test.js`, **8 comprobaciones**:
  10 kW con fp 0,6 a 0,9 piden **465,3 µF**, y la corriente baja de **75,76 a
  50,51 A** (33,3 %) sin tocar la potencia activa. **El defecto**: comparar las
  tangentes con signo añadía un condensador a una carga **capacitiva**, que la
  empeoraría; hay que comparar el **módulo** del desfase. Contra el libro,
  `sin verificar` con motivo.
- **V5.10 · los teoremas menores, cada uno contra el motor.**
  `js/circuitos/teoremas.js` y `tests/teoremas.test.js`, **7 comprobaciones**:
  Millman (tres ramas dan 5 V y 400 Ω, y el motor lo confirma), reciprocidad
  (3,333 mA por la puerta, igual al revés), sustitución (cambiar la rama por
  una fuente de su tensión no cambia nada más), compensación (0,4167 mA con
  Z_th = 500 Ω) y dualidad (la admitancia del dual es la impedancia del
  original). En el panel, una pieza pasiva enseña **ΔI si cambia un 10 %**.
- **V5.09 · la superposición, y la suma que no es de fasores.**
  `js/circuitos/superposicion.js` y `tests/superposicion.test.js`, **8
  comprobaciones** con dos fuentes en serie y una resistencia (10 V a 60 Hz y
  5 V a 180 Hz): cada frecuencia se resuelve **sola** (10 y 5 V, no 15), la
  suma es **en el tiempo** (v(0) = √2·15), en t = 1/240 s las dos valen cero a
  la vez —lo que una suma de módulos no acierta— y el máximo de la suma no es
  el de ninguna de las dos. El motor gana `freq` por fuente y `soloFreq`.
- **V5.08 · los cuadripolos, con su tarjeta en la pantalla.**
  `js/circuitos/cuadripolos.js` y `tests/cuadripolos.test.js`, **11
  comprobaciones** sobre una T de 10/30/20 Ω: de sus Z salen ABCD (con
  **AD − BC = 1** comprobado a mano), Y (con **Z·Y = I**) y h; ida y vuelta
  entre las cuatro familias, recíproca y simétrica, Zin = **31 Ω** con 50 Ω de
  carga, serie y derivación —y con C = 0 los Z **no existen**, en vez de
  inventar un número— y cascada. En la vista de calculadora hay una tarjeta
  «Cuadripolo» con cuatro casillas que aceptan cualquier expresión.
- **V5.07 · la trifásica, con la teoría aparte y el motor debajo.**
  `tests/trifasica.test.js`, **14 comprobaciones**, y un módulo puro nuevo
  (`js/circuitos/trifasica.js`: secuencias, V_L/V_F, potencias, dos vatímetros,
  Y↔Δ, corriente de neutro) más una **fuente trifásica de cuatro patas**. Las
  tres fases suman cero, V_L = √3·V_F y 30° por delante, 220 V y 22 A por fase
  con fp 0,866 dan 14 520 VA, y con φ = 90° **un vatímetro marca negativo** y P
  sigue siendo 0. En el motor: estrella equilibrada 22 A por fase con el neutro
  a cero, **sin neutro cableado lo mismo**, desequilibrada 10/20/40 Ω da 22, 11
  y 5,5 A con 14,55 A por el neutro, en triángulo la de línea es √3 la de fase,
  acb gira al revés y en continua la fuente se apaga con su mensaje.
- **V5.06 · el transformador, en sus tres formas y con una sola pieza nueva.**
  `tests/trafo.test.js`, **12 comprobaciones**. El **ideal** va con una incógnita
  y una restricción —exacto, no una bobina enorme con k = 1—: n = 2 con 10 V da
  5 V y 25 mA en el primario, la impedancia vista es n²·Z_L y el balance de
  potencia cierra por debajo de 1e-9. **El real no es otra pieza**: es un par de
  bobinas acopladas con su **resistencia de devanado `r`** (ahora en
  `impedanceOf` y en la diagonal del par acoplado), y la diferencia de 1,2·10⁻⁵
  con la cuenta sencilla **es la magnetización**. **El autotransformador** son
  esas dos bobinas en serie.
- **V5.19 · las unidades como se rotula un esquema.** `tests/units.test.js`,
  **310 entradas**: notación **RKM** (`4k7`, `2M2`, `1n5`), sufijo al final,
  **coma decimal**, polar con `∠` y rectangular. Lo que faltaba era la RKM: `4k7`
  se partía en 4·k·7 y no había `k` que multiplicar.
- **V5.20 · la calculadora, con 100 expresiones.** `tests/calc.test.js`:
  aritmética y precedencia, polar ↔ rectangular sin pérdida, paralelo, `ans`,
  `ω` atada a la frecuencia y ocho errores que **dan mensaje** en vez de un
  número.
- **V4 cerrada.** `perf.test.js` se volvió a medir con la máquina sola y el caso
  de 100 piezas bajó de **2 289–2 310 ms** a **1 361** (tope 2 000); el de 20,
  de 268 a 150. El umbral **no se tocó**. La puerta entera, hoy: test completo
  **131/131 · 5 772 ok**, `cover-all --strict` **7/7**, `cover-ui` **1 036
  elementos · 0 sin sonda**, `lint-rules` **0 hallazgos**.

## 1 de noviembre de 2026 · V4: el simulador, medido entero

Doce tareas de verificación cerradas en un día, cada una con su prueba y su
cifra. Lo que sigue no es «está probado»: es **cuánto** y **cómo se comprobó**.

- **Exactitud en continua** (`solver.test.js`): siete circuitos contra su
  solución cerrada —divisor, paralelo, superposición, fuente de corriente,
  puente equilibrado, escalera y Thévenin con carga— con **error relativo
  ≤ 1e-9**. Metiendo un 0,01 % de error en las resistencias, la prueba lo caza.
  Contra ngspice `.op` queda **sin verificar con motivo**: no hay ngspice aquí.
- **Diodos y LED** (`solver.test.js`): **22 casos duros**, todos convergen, con
  lo físico exigido (0 < V_d < 1,2 V, LED entre 1,5 y 3,5 V, reversa bajo 1 µA).
  Dos cosas medidas y dichas: quitar el límite de paso de Newton **no cambia
  nada** en estos casos, y en los extremos manda el **1 Ω en serie** del diodo.
- **Transitorio** (`transient.test.js`, 14): RC y RL ya estaban; se añadió el
  **RLC en los tres amortiguamientos** contra su curva, con ζ = 0,1, 1 y 10.
- **El 555** (`ne555-behaviour.test.js`, 19): el astable simulado de punta a
  punta y el **monoastable contra su fórmula** (1,1·R·C). Lo que no está
  simulado se dice: el pulso del monoastable.
- **El condensador del 555** (N-19): **ya se cargaba**. `tools/trace-555.cjs`
  lo enseña entre **2,997 y 6,004 V** con los umbrales en 3 y 6, y 13,82 Hz
  frente a 13,87 de la fórmula.
- **Osciloscopio** (`scope-sim.test.js`): **diez medidas** contra la cuenta, el
  desfase de 90° entre dos canales y la base de tiempo en la escala 1-2-5.
- **Optimización**: 200 nodos con 500 pasos en **92 ms** y con 2 000 en
  **185 ms** —el coste por paso **baja a la mitad**, que es la firma de
  factorizar una vez—.
- **Memoria** (`leak.test.js`): 1 000 puntos seguidos **no crecen** (el heap
  baja 0,9 MB) y 500 transitorios tampoco.
- **Estados imposibles**: sin tierra (auto-conecta y **avisa**), vacío, lazo de
  fuentes y matriz singular, cada uno con mensaje, con sus piezas señaladas y
  **sin colgarse** (tope de 100 ms).
- **Guardar y abrir**: **defecto arreglado** — `load()` tiraba en silencio los
  guardados de versión vieja; un circuito anterior al campo `v` desaparecía al
  recargar. Ahora se migra, y sólo se rechaza lo del futuro.
- **Las cuatro vistas** (`tools/t-sim.cjs`): diez circuitos, el 2D dibuja **las
  mismas** piezas que el esquemático, el 3D su lienzo, la traza su pantalla, a
  1280 y a 375, con 0 errores de consola.
- **Cada botón** (`cover-ui --strict`): **1 036 elementos**, 0 sin sonda y 0
  deshabilitados sin motivo; del simulador, 76.

La suite pasa de **122 a 125** y el registro de **841 a 846 ficheros**.

## 1 de noviembre de 2026 · V3.01: los 119 integrados, uno a uno

La ficha pedía una tabla de **119 filas con cinco comprobaciones** por
integrado. Ya está, y se regenera con un comando: `node tools/cover-chips.cjs`
escribe `planes/integrados.md` y **sale con 1** si alguno se queda sin función
probada. Está en la puerta, así que una fila vacía no puede pasar desapercibida.

- **Función: 119 de 119.** Los últimos cinco —**7495**, **74137**, **74195**,
  **74196** y **74197**— no aparecían ni en un comentario. Cada uno con lo que
  lo distingue: el 7495 tiene **dos relojes** (desplazar y cargar) y los elige
  MODE; el 74195 tiene uno solo y su primera etapa es un **J-K̄**; los 74196/197
  son presettables ÷5 y ÷8 con LOAD̄ **transparente** mientras está a 0; y el
  74137 guarda la dirección en un latch que abre **GL̄ a 0**, no en un flanco.
- **Símbolo, 2D y 3D: 119 de 119**, los tres de `chip-symbols.js` y
  `symbology.test.js`.
- **Patillaje: 90 `sin verificar`, con el motivo escrito.** En este equipo no
  hay extractor de PDF y no se rellena a ojo; los 29 que sí constan llevan su
  hoja del fabricante. Una fila «sin verificar» no bloquea la puerta; una fila
  vacía, sí.
- **Un defecto de verdad, encontrado midiendo:** el **MAX/MIN** del 74190/74191
  estaba escrito «alto en el máximo», así que contando hacia abajo avisaba al
  *salir* del máximo en vez de al *llegar* a cero. Acertaba la mitad de las
  veces. Ahora los dos avisos (RCŌ y MAX/MIN) miran el sentido de la cuenta.
- **Y dos trampas que costaban fallos falsos:** el 74137 tenía **dos
  definiciones** y la de `catalog-more.js` era código muerto que `FIXED_CHIPS`
  tapaba (borrada); y `pon()` de la prueba se callaba cuando la pata no existía,
  con lo que un nombre mal escrito acusaba al modelo. Ahora grita.

`sequential.test.js` pasa de 14 a **24 comprobaciones**; `truth-blocks.test.js`,
a **17**. La puerta de cobertura sigue en **7/7** y la suite rápida en
**121/121 · 2 415 ok**.

## 31 de octubre de 2026 · V1.20–V1.24: cinco cosas que nadie miraba

El cierre de la fase 1 dejó cinco huecos de verificación, y todos menos uno
tenían algo dentro:

- **V1.20 · rutas rotas.** `tests/links.test.js` recorre las **12 páginas** y sus
  **222 enlaces internos**, y exige que cada destino exista en el disco **y** esté
  en git: **0 muertos**. Y la que faltaba: **`404.html`**, con la marca y un camino
  de vuelta, que viaja en el paquete.
- **V1.21 · PWA.** Las tres cosas de la ficha, medidas: **instalar** (lo dice
  Chrome: manifest sin errores, `getInstallabilityErrors` limpio), **abrir sin red**
  (las **13 páginas**, cada una a sí misma) y **actualizar sin quedar en versión
  vieja** (`updateViaCache: none`, `skipWaiting` + `claim`, cachés viejas fuera).
  Ya cumplía: lo que faltaba era quien lo midiera.
- **V1.22 · imprimir.** Impresa sin fondo, la app salía **blanca sobre blanco**:
  contraste **1,11:1** en las trece y **3–5 capas fijas** encima del contenido. Un
  solo bloque `@media print` en `css/theme.css` lo deja en **18,88:1**, sin capas
  encima y con el PDF de cada página.
- **V1.23 · rendimiento.** `protoboard3d` tardaba **3 495 ms** en ser usable, con
  **una tarea de 1 447 ms**. El perfil dijo por qué: **~25 % del arranque eran
  expresiones regulares** de i18n (todos los patrones contra cada texto). Un
  pre-filtro por ancla antes de cada `exec` las baja al **1 %**, la tarea a **376 ms**
  y la página a **1 231 ms**. Las trece: congelación máxima **376 ms**.
- **V1.24 · auditoría.** **24 capturas** (12 páginas × 2 temas) con su fila en el
  registro, comprobadas una a una en lo que se puede comprobar sin ojos. La
  revisión **humana** queda **sin verificar**, con ese motivo.

## 31 de octubre de 2026 · V2.13 (segunda pasada): 100 piezas vuelven a caber en 2 s

La puerta de la fase 2 encontró el caso de **100 piezas en 2 105–2 249 ms**,
por encima del tope de 2 000. El perfil volvía a señalar el ruteo, no la
colocación: el A* guardaba distancias y padres en dos `Map` (ahora
`Float64Array`/`Int32Array` reutilizados entre rutas), las posiciones físicas
de los huecos se recalculaban dentro de bucles dobles (ahora una vez por nodo)
y `holeScore` construía dos cadenas por vecino para buscar en `holeByPos`
(ahora vecinos precalculados). **Mismo montaje**: el golden de los 60 casos sale
**bit a bit igual**, y el caso de 100 piezas baja a **1 809 ms** de mediana.

## 31 de octubre de 2026 · V2.09: el diferencial, el traductor real contra uno tonto

Se construye el **segundo traductor** que pedía la ficha: lento, sin optimizar, que
coloca cada pieza en un carril y tiende un cable por red. `tests/differential.test.js`
lo contrasta con el real en **500 esquemas generados con semilla** y **50 con rieles**:
**3 313 comprobaciones, 0 fallos**. En los 550 el real monta y pasa el comprobador
físico independiente; **no usa más cables que el bruto en ninguno** (mejor en 498) y
no falla donde el bruto monta. La cifra de facilidad (`easeOf`) no empeora salvo en
**dos casos declarados y medidos** —hashes `1736917593` (delta 2) y `1282698196`
(delta 27)— donde el real usa **4 cables frente a 6** pero su cable ruteado mide más
que la línea recta del bruto. La prueba falla si aparece otra excepción, si una crece
o si una deja de aparecer. Con rieles no se compara la facilidad —el real usa el riel
como bus—, pero sí la validez y el número de cables. La alarma se prueba al revés:
una pata movida y un cable quitado los ven **los dos** comprobadores.

## 31 de octubre de 2026 · V3.14: las cuatro vistas, en diez circuitos

La tabla, el esquemático, el 2D y el 3D, por el camino del usuario: mirar la
tabla, pasar por las tres vistas y volver. Se exige que la tabla **no cambie** en
la vuelta, que el esquemático dibuje sus compuertas, que el 2D tenga **los mismos
integrados que el laboratorio**, que el 3D tenga lienzo y que no haya un error de
consola. Diez circuitos: los seis ejemplos y cuatro generados. Y se aprendió que
el esquemático pinta compuertas y el 2D integrados: comparar esos números daba un
rojo falso.

## 31 de octubre de 2026 · V3.11: los 12 bloques y 30 programas, compilados

Cada bloque del taller genera C++ que compila el compilador de verdad, uno a uno
—los de sentencia dentro de `loop`, las expresiones dentro de un `println`—, y 30
programas al azar de 2 a 6 sentencias también. Un bloque nuevo que genere código
roto se cae aquí.

## 31 de octubre de 2026 · V3.10 verificada: las siete piezas de Arduino, con modelo

Servo (11), HC-SR04 (6), potenciómetro y LDR (13), DHT11 (11), LCD I²C (15) y
tira WS2812 (12): **68 comprobaciones** en seis suites, todas en verde. La tira,
que era la que faltaba, prueba lo que más se falla en la placa: `setPixelColor` y
`fill` escriben en el búfer y **sin `show()` no se enciende nada**. No son hojas
de datos —el patillaje contra el PDF sigue «sin verificar»— sino la prueba de que
cada pieza contesta lo que promete en el compilador, el motor y el montaje.

## 31 de octubre de 2026 · V3.09: el tiempo del micro, en veinte sketches

Dieciséis sketches por el puerto serie con el valor exacto —`delay(500)` deja
`millis` en 500, `micros()` va de 4 en 4, diez `delay(10)` son 100, `millis()` no
retrocede, `while(millis()<50)` sale a los 50— y un `while(1)` sin `delay` que no
congela el fotograma. Y cinco casos de interrupción por el camino de verdad, con
el botón cableado a la pata: D2 y D3 en FALLING (2), RISING (2) y CHANGE (4), y
`noInterrupts()` que las para todas.

## 31 de octubre de 2026 · V3.08: las 88 cosas que promete ARDUINO-COMPAT.md, compiladas

Un sketch mínimo por construcción —pines, tiempo, sonido, shiftOut/shiftIn,
pulsos, interrupciones, números, bits, caracteres, puerto serie, las 24
constantes y las 6 bibliotecas— y **cada uno compilado de verdad**. Y la lista y
la prueba se vigilan en los dos sentidos: 132 nombres en el documento, 169 en la
prueba; si uno promete algo sin caso, o al revés, la prueba se pone roja. Lo que
el documento dice que no está (`Wire.h`) tampoco compila.

## 31 de octubre de 2026 · V3.06 verificada: el laboratorio ve lo que se dibujó

En los dos sentidos y con más de lo que pide la ficha: **ida**, tabla →
esquemático → placa → simulación pata a pata → tabla en 40 tablas al azar × 4
modos (160 vueltas); **vuelta**, los 105 integrados montados en la placa, pasados
al esquemático y la tabla del plano comparada fila a fila con el motor (541
comprobaciones). La comparación es de comportamiento, no de objetos de red: queda
dicho, y cubre la estructura porque una red mal unida cambia la tabla.

## 31 de octubre de 2026 · V3.05: 200 tablas de 5 y 6 variables, y dos defectos

La prueba del minimizador crece a **200 tablas al azar de 5 y 6 variables**: 385
minimizaciones exactas y 15 declaradas aproximadas, todas equivalentes a la tabla
y mínimas cuando dicen serlo. Y encontró dos cosas: la fuerza bruta de la propia
prueba usaba máscaras de 32 bits y **se desbordaba** con 64 minterms (daba por
mínimo un resultado de 15 términos donde el mínimo es 16), y el **Petrick con
reducción de filas no terminaba** con 6 variables y funciones de muchos primos.
La cobertura se elige ahora por ramificación y poda, con presupuesto de nodos.

## 31 de octubre de 2026 · V3.04 verificada: el mismo símbolo en las cuatro vistas

Ya estaba hecho. `symbology.test.js` (24) lo demuestra en los 119: alimentación
exactamente VCC y GND del datasheet, numeración de patas en el 2D, un agujero por
pata con la 1 junto a la muesca, y los seis símbolos comunes desde el módulo
compartido. Las cuatro salidas no pueden discrepar: SVG, PNG y PDF serializan el
nodo SVG vivo.

## 31 de octubre de 2026 · V3.13: el engranaje, pulsado en las once páginas

Los siete temas a la vista se aplican (`data-theme`), las dos apariencias cambian
`<html>`, los diez acentos, los seis fondos y los dos deslizadores responden, y la
página vuelve al tema de siempre: **55 comprobaciones** en las once páginas. Los
cuatro temas secretos (`workbuddy`, `deepseek`, `ivory`, `japan`) se declaran y no
se pulsan. El manifiesto de controles pasa de **344 a 714** filas con evidencia.

## 31 de octubre de 2026 · V3.01 (función): nueve bloques contra su tabla

Decodificadores, multiplexores, codificador de prioridad y aritmética, cada uno
con su tabla entera: el 74138 con sus ocho direcciones, el 74139 con sus dos
mitades independientes, el 7442 del 0 al 15, el 74151 y su complemento, el 74153,
el 74157, el 74147 con prioridad, el 74283 con **las 256 sumas** y su acarreo, y
el 7485 con cascada. Dos cosas que se aprendieron: el 74139 no comparte
dirección entre mitades, y el enable del 74157 se llama E. El patillaje contra la
hoja del fabricante sigue sin verificar: no hay extractor de PDF en este equipo.

## 31 de octubre de 2026 · V3.12: el cronograma dibuja lo que calcula el motor

Diez circuitos, ocho muestras cada uno, contra la teoría: reloj, inversora,
NAND con las entradas juntas, AND, NOR, OR con la otra entrada a 1, el 7490
dividiendo por 2, el 74160 en QA y QB, y el 7474 copiando D en el flanco. La
ventana mide lo que hay (periodo, ciclo, flancos) y el anillo guarda las últimas
64. Dos cosas que se aprendieron: sin un asentado previo el primer flanco no se
ve, y el CSV del cronograma no es el de la tabla (`','` contra `';'` + BOM):
apuntado como deuda B-3.

## 31 de octubre de 2026 · V3.16: los ocho módulos que ninguna página carga

Un rastreo de verdad —`<script src>`, scripts en línea, `import`, `import()` y
`new Worker(new URL(…))`— deja el número en **8**, no en los 17 del primer
intento. Cuatro están fuera del paquete por decisión escrita del plan
(`community`, `classpack`, `upload`, `pcb/board`); los otros cuatro son las islas
del digital, que no se borran porque son el destino de F3.15. La puerta exige que
cada uno tenga fila: uno nuevo pone `cover-all` en rojo.

## 31 de octubre de 2026 · V3.15: los 119 integrados, listos en medio segundo

Los **119 integrados están listos en 634 ms** de mediana (576 a 375), con el
presupuesto de 1 s. El buscador deja «74LS1» en 47 integrados en **44 ms** y
borrarlo devuelve los 119 en 57. Se mide dentro de la página y se repite tres
veces: una sola muestra dio 1653 ms en un pico de la máquina, y un tope que se
decide por un pico no mide nada.

## 31 de octubre de 2026 · V3.07: el cableado, pata a pata

Un cable une **sus dos patas y nada más**; VCC y GND son redes fijas; los cables
encadenados unen a los tres; y uno de una pata a sí misma no inventa nada. El
union-find se contrasta en **100 circuitos aleatorios** con una cuenta hecha a
mano: **807 cables, 4 261 pares de patas, cero discrepancias** —y 79 de los 100
acaban con más de una red, para que comparar la partición diga algo—.

## 31 de octubre de 2026 · V3.03: los secuenciales, con su cronograma

**8 biestables** —el D 7474 y los JK 7473, 7476A, 74107, 74109, 74112, 74113 y
74114— cada uno **en su flanco y sólo en su flanco**; JK con mantener, conmutar,
poner y borrar; D copiando en el flanco y no antes; reset y preset sin reloj. Y
**dos contadores** que recorren su secuencia completa: 74160 (0–9) y 74163
(0–15), con la diferencia que los separa —el 74160 borra asíncrono, el 74163 en
el flanco—. Probado al revés: cambiar el flanco del 7473 pone la prueba en rojo.

## 31 de octubre de 2026 · V3.02: cada puerta, contra su tabla de verdad

Las **25 puertas** del catálogo digital —de 1 a 13 entradas— contra su función en
**todas** las combinaciones: **8 936**, incluida la de 8 192 del 74133. La tabla
esperada está escrita a mano desde el nombre del chip, así que una discrepancia
señala a uno de los dos. Las cinco de tres estados se prueban con el enable
apagado (la salida no se conduce) y los **119 integrados** pasan un fuzz con
semilla: ninguno lanza, ninguno devuelve algo que no sea 0 o 1 y ninguno escribe
en una pata que no sea de salida. Las dos patas bidireccionales —el BI/RBO del
7447 y del 74247, el lado A del 74245— se declaran, no se ignoran.

## 31 de octubre de 2026 · V2.20: los tres pasos, de ida y vuelta

Veinte esquemas recorren **esquema → 2D → 3D → 2D → esquema** y lo guardado vuelve
**byte a byte** igual a lo sembrado —piezas, cables y `uid`: un id que cambia o un
cable que pierde un punto también es pérdida—. El 2D monta y el 3D dibuja en cada
vuelta, y no hay un solo error de JavaScript en las 100 cargas. Los esquemas salen de
un generador con semilla.

## 31 de octubre de 2026 · V2.19: guardar y abrir, sin perder nada

El esquema del proyecto manda: los cuatro `.breadwire.json` del árbol y un analógico
de prueba pasan `formato/proyecto.schema.json`. La ida y vuelta devuelve el proyecto
**campo a campo** igual, un campo desconocido sobrevive, un volcado plano viejo migra
conservando tablero y netlist, y el PDF sale con su `xref` y su `startxref` en su
sitio. **Defecto encontrado**: `migrateProject` ponía `savedAt: null` y el esquema
pide una cadena — un archivo viejo migrado no pasaba la validación.

## 31 de octubre de 2026 · V2.18: deshacer y rehacer, con número

50 acciones de las cinco clases que ocurren —colocar, mover, girar, cablear, cambiar
bandas—, **50 deshacer** y el estado idéntico al inicial, comparado como JSON
completo; 50 rehacer devuelven el final. Y los dos bordes: deshacer de más devuelve
`false` sin tocar el esquema, y una acción que no cambia nada no se apila.

## 31 de octubre de 2026 · V2.17: los botones del Traductor, también los que no se ven

`cover-ui --strict`: **0 controles visibles sin sonda** y 0 deshabilitados sin motivo
en las tres páginas (133 + 93 + 94). Los que sólo salen tras una acción se prueban
con una sonda nueva: el menú Archivo, Deshacer y Rehacer, el valor de la resistencia,
el color del LED, el tamaño a mano, la rejilla de placas y los cinco botones de la
guía con sus estados apagados. El manifiesto sube de 309 a 350 filas con evidencia.

## 31 de octubre de 2026 · V2.16: la revisión no inventa problemas

Los 60 circuitos del golden son correctos, así que cualquier aviso sobre ellos es un
falso positivo. Salen **0** errores y **0** avisos, no «pocos»: un aviso que se
ignora enseña a ignorar también el que importa. Cada aviso tiene que apuntar a piezas
que existen, y las notas sólo pueden ser la conocida.

## 31 de octubre de 2026 · V2.15: el aviso dice dónde, por qué, y lleva a la pieza

El aviso nombra la pieza y el motivo, y al pulsar su referencia —o con doble clic
sobre el aviso— el editor la selecciona. **Defecto encontrado a 375**: la pastilla
«Diseño» quedaba detrás de la paleta y el panel, `fixed` dentro de un lienzo con
`transform`, también; no se podía abrir la revisión en el móvil. Ahora la pastilla
sube al borde superior y el panel se abre como hoja sobre la ventana.

## 31 de octubre de 2026 · V2.14: las siete reglas de la ficha, y cuatro más

`design-erc.test.js` pasa de 11 a 19 comprobaciones sobre once reglas. Las tres que
faltaban —salida contra salida, entrada flotante, salida a un riel— no son analógicas:
las decide el motor del laboratorio, así que se montan con `createLab` y se prueban
contra el mismo `checkDigital` que usa el panel. Y se corrige la cabecera de `erc.js`,
que prometía prueba para cada regla desde hacía meses.

## 31 de octubre de 2026 · V2.13: el traductor entra en su presupuesto

100 piezas tardaban **4 209 ms**. El 80 % era la colocación, que recalculaba la caja
de cada pieza ya puesta por cada candidato y buscaba cada hueco con una cadena. Ahora
son **1 552 ms** (20 piezas, 207 ms; 80, 1 091 ms) y **el golden de 60 casos sigue bit
a bit igual**: 2,7 veces más rápido sin cambiar un solo montaje.

## 31 de octubre de 2026 · V2.12: el mando de densidad separa y el cable no empeora

17 de los 18 grupos (circuito × disposición) abren de 5–7 a 29–30 columnas al subir el
mando; el que no, está ya lleno al 10 % y se comprueba contra `balance.targets`. El
cable total baja un 0,42 % frente a la versión anterior, y los cinco casos que
empeoran 11 unidades están declarados con su tope y su motivo: el optimizador cambió
cable por 6 solapes menos.

## 31 de octubre de 2026 · V2.11: el traductor es determinista

100 esquemas × 2 ejecuciones, 201 comprobaciones, byte a byte. La tercera
ejecución va **después de traducir otro circuito en medio**, que es donde se ven
las fugas de estado entre llamadas. Los esquemas salen de un generador con
semilla —un fallo se puede reproducir— y se comprueba que **los 100 montan
algo**: comparar dos vacíos habría sido un aprobado que no prueba nada.

## 31 de octubre de 2026 · V2.06: la revisión eléctrica, con caso bueno y malo

`js/design/erc.js` sabía diecisiete reglas, pero su cabecera prometía «prueba
positiva y negativa en `tests/design-erc.test.js`» y **ese archivo no existía**.
Ahora está: once comprobaciones sobre siete reglas —sin fuente, corto, LED sin
resistencia, LED al revés, pata suelta, integrado sin alimentación, regulador
sin condensadores—, cada una con el circuito que la dispara y el que no.

## 31 de octubre de 2026 · V2.10: los siete bordes del traductor

`tests/edge.test.js`: 0 piezas, 1 pieza, 100 piezas, sólo cables, sin
tierra, 2 placas y pieza girada, con 29 comprobaciones. De cada caso se exige
que el traductor no se cuelgue, no lance y **diga algo** —un montaje válido o un
error con texto—. Encontró un defecto: un esquema **sin piezas** devolvía vacío
sin decirlo, y quien llamaba no podía distinguir «no había nada» de «algo
falló».

## 31 de octubre de 2026 · V2.08: el golden vigila de verdad

Los 60 casos congelados (cuatro circuitos × cinco disposiciones de placa × las
opciones de la app) ya estaban. Lo que faltaba era **probar la alarma**:
cambiando `step` de la resistencia de 4 a 3, el golden se pone en rojo y el
mensaje dice cuál y qué se movió —«phaseMeter 2x2 0.95 — puentes 54 → 57 ·
longitud 615 → 765»—. Un golden que nunca se ha visto fallar no se sabe si
vigila.

## 31 de octubre de 2026 · V2.07: las invariantes del montaje

`tests/invariants.test.js` traduce cuatro circuitos de formas distintas y mira
el resultado por su cuenta: ninguna pieza sin sitio, ningún agujero con dos
patas, ninguna tira con dos redes. No se fía de `verify()`; además exige que
**cada traducción traiga el suyo dentro**, que es lo que hace que se comprueben
en todas y no en algunas. Y se prueba al revés: moviendo una pata al agujero de
otra, lo ven las dos.

## 31 de octubre de 2026 · V2.03: un solo símbolo, y en zigzag

Los seis símbolos comunes (fuente de tensión y de corriente, diodo,
resistencia, condensador, bobina) viven en `js/parts/symbols-ieee.js`: el
editor los usa tal cual y el simulador los envuelve en `scale(0.75)`. Una
forma, dos escalas.

La **resistencia pasa de rectángulo a zigzag**: el rectángulo es IEC 60617 y el
plan manda IEEE 315 —y daba por hecho que ya era zigzag—. Antes, además, las
dos tablas dibujaban distinto: la fuente con su círculo y sus signos en el
editor y sin ellos en el simulador; el inductor con tres arcos en uno y dos en
el otro.

## 31 de octubre de 2026 · V2.02: el patillaje, contra la hoja

16 fichas en `tests/fixtures/hojas/` —patas, nombre y tipo de cada una— y una
sección nueva en `datasheet.test.js` que las compara con la tabla
`COMPONENT_SPECS` de `translator.js`, la que usan el editor y el montaje.
**8 piezas comparadas**; **8 sin modelo pata a pata** (NE555, 74HC08, tres
placas y tres módulos), contadas como deuda. Los transistores coinciden en
patas y no en orden (TO-92 E-B-C y C-B-E) y el potenciómetro numera 1-2-3 en la
hoja y A-W-B en la app: las dos cosas se anotan.

## 31 de octubre de 2026 · V2.01: cada pieza dice de qué hoja sale

`docs/FUENTES.md` con las 16 piezas del catálogo: fabricante, documento,
fecha de comprobación y URL. **12 tienen hoja del fabricante**; **4 la declaran
sin hoja con su motivo** (la resistencia genérica, y SG90, HC-SR04 y DHT11, que
no publican PDF). `tools/t-fuentes.cjs` compara la lista con el catálogo y entra
en la puerta; con `--red` pide cada URL: 10 responden 200 y 2 dan 403 al robot.

## 31 de octubre de 2026 · fase V1 cerrada: la interfaz, medida

La fase de verificación de la interfaz está terminada: **quince tareas** y la
puerta entera en verde — 110 suites y 2 034 comprobaciones, **100 sondas**,
`cover-all --strict` con 12 comprobaciones, build de 203 archivos y el sitio
publicado sirviendo el contenido nuevo.

Lo que salió de mirar, en orden: cuatro botones de zoom tapados por una tarjeta;
cinco controles apagados que no decían por qué; 283 valores de estilo fuera de
rejilla; 22 cortes de texto al traducir; 16 iconos con el trazo de otro juego;
dos campos sin señal de foco; un esqueleto de carga que no se anunciaba; y 93
atajos de teclado que existían sin estar escritos en ninguna parte.

## 31 de octubre de 2026 · los 1 036 controles tienen su prueba

Cada botón, campo y selector de las once páginas está ahora **pulsado por una
sonda** y anotado con la evidencia de ese clic. No es una lista de intenciones:
`tools/_pw.cjs` graba lo que pulsa cada sonda en `planes/cobertura/`, y
`cover-ui --declarar` rellena el manifiesto sólo con lo que se pulsó de verdad.

- **De 216 controles sin sonda a 0.** Los 95 que ninguna sonda tocaba los pulsa
  `tools/t-ui-vivo.cjs`, uno a uno y sobre página limpia, exigiendo un efecto
  observable y ningún error de consola. Lo que prueba es que el control
  **responde**; que haga lo correcto es la prueba de cada entorno, en su fase.
- **Cuatro botones de zoom que no se podían pulsar.** El panel de primeros pasos
  (`.bw-mis`) estaba encima del widget de zoom: se veían y no respondían.
  Arreglado en `css/editor.css` (`bottom:92px`). A 375 px el caso sigue abierto:
  ahí la tarjeta tapa el widget entero y hay que decidir qué se pliega.
- **El teclado llega a todo y se ve dónde está.** `audit-focus` recorre las once
  páginas con Tab de verdad: **0 problemas · 2 notas** (las de `home.html`, en
  obras). Quedaban dos campos sin señal de foco —`#paletteSearch` y `#caFreq`—;
  ahora llevan `:focus-visible` de 2 px. Y seis de los ocho saltos de orden eran
  de la prueba: medía posiciones durante el recorrido, contaba capas fijas como
  si estuvieran en el flujo y tomaba la vuelta al principio por un salto. El
  auditor entra en `cover-all`: la puerta pasa a 12 comprobaciones.
- **Un solo juego de iconos.** `tools/t-icons.cjs` mira los 113 iconos de las
  once páginas contra `docs/DISENO.md` §5: **cero sin nombre** (el criterio) y
  **16 trazos fuera de juego**, todos corregidos —la tuerca y las flechas del
  login a 2, las fichas de entorno a 1,75, el panel de diseño a 2,1, la onda del
  zumbador a 1,6—. Quedan 24 notas declaradas: iconos rellenos y dibujos
  pequeños de la paleta. `home.html` sin verificar: la portada está en obras.
- **El texto cabe en los tres idiomas.** `tools/t-i18n.cjs` abre 66
  combinaciones (11 páginas × 2 anchos × 3 idiomas) y busca lo que no cabe en su
  caja: **22 cortes** en la primera pasada —11 en español, 7 en inglés, 4 en
  japonés—, todos en la paleta del simulador y en las filas del análisis, que
  llevaban `nowrap` y puntos suspensivos sobre una columna de 117 px. Ahora la
  fila crece: **0 cortes**. Y comprueba que el idioma cambia el texto, para no
  medir tres veces la misma página.
- **Las tres lenguas, completas.** `cover-strings --strict` en verde: **0 cadenas
  sin clave, 0 sin japonés, 0 que no traducen**. De las 690 «sin clave» que
  salían, 440 no eran cadenas —medidas, fórmulas, referencias de pieza, códigos
  de color, nombres propios— y se declaran ahora con su motivo; las demás
  recibieron **106 claves nuevas** en inglés y japonés.
- **Dos defectos del propio inventario**: truncaba las cadenas a 160 caracteres
  (una clave truncada no casa nunca con el texto de la página) y contaba como
  error que «Color», «Zoom» o «Normal» se tradujeran a sí mismos.
- **La tuerca se abre, se cierra, recuerda y cabe.** `t-gear` recorre las 11
  páginas a 1280 y 375 y comprueba las cuatro cosas en cada sección: **322 en
  verde, 0 fallos**. Tres defectos arreglados: el panel se abría **163 px fuera
  de la pantalla** en «Mis proyectos»; **no recordaba** qué sección dejabas
  abierta (ahora en `wireboard.gear.v1`); y `Escape` cerraba **sin devolver el
  foco** a la tuerca.
- **Los atajos tienen lista** (`docs/ATAJOS.md`, 93 filas) y
  `tools/t-keys.cjs` la comprueba en los dos sentidos: cada tecla de la lista se
  pulsa y tiene que ser reclamada por la app; y el alfabeto entero más
  Ctrl/Mayús/Alt se pulsa por las once páginas para que ninguna tecla que la app
  maneje quede sin documentar. **88 responden · 0 mienten · 0 secretos.**
- **Tres defectos que salieron de ahí**: `Ctrl+R` y `Ctrl+U` del IDE sólo
  funcionaban con el cursor dentro del sketch; la `R` del digital armaba una NOR
  **y** giraba la pieza en la misma pulsación; y las 22 letras de componente del
  traductor, las 13 del digital, `Ctrl+S/O/K` y los saltos de pestaña `1`-`4` no
  estaban en ningún sitio.
- **Los estados se comprueban** (`tools/audit-states.cjs`): 4 vacíos reales, los
  5 estados de la nube (guardando, guardado, sin conexión, error, conflicto) y el
  error de «Mis proyectos». **11 comprobaciones en verde**, y la tabla de qué
  estados puede tener cada vista impresa en la salida —no todas pueden los
  cuatro, porque el traductor y el digital trabajan sin red—.
- **El esqueleto de carga no se anunciaba.** Era `aria-hidden` a propósito, pero
  no había nada en su lugar: quien no ve las tarjetas grises no sabía que estaba
  cargando. Ahora lo anuncia una línea `.sr-only` con `role="status"`.
- **Auditoría de foco** (`tools/audit-focus.cjs`): recorre las once páginas
  con Tab de verdad y mide alcance, trampas, orden y señal de foco. Todavía
  **no pasa**: 2 botones del tour de la portada que no se alcanzan, 8 saltos de
  orden entre contenedores y `#caFreq` sin señal de foco. Sí comprobado: no hay
  trampas y Escape cierra la tuerca devolviendo el foco.
- **Contraste AA en los catorce temas.** `tools/audit-contrast.cjs` mide todo
  el texto que se pinta en los 14 `data-theme` × 11 páginas: de **281 fallos a
  0**, con 84 cajas declaradas como hueco (texto recortado con degradado o
  encima de una imagen). Cuatro causas de raíz: el texto sobre el acento elegía
  blanco por un umbral de luminancia (2,28:1 en `workbuddy`); la tinta del
  acento no se ajustaba en los temas oscuros; el techo de los claros era alto;
  y cuatro tokens de estado se quedaban en 4,47.
- **Siete anchos, cero desbordes.** `tools/t-anchos.cjs` barre 320, 375,
  768, 1024, 1440, 1920 y 640×400 (una ventana de 1280 con el zoom al 200 %)
  por las once páginas: **77 combinaciones, 0 desbordes**. Encontró que la
  cabecera de la portada se salía 19 px a 320 —ahora se aprieta el canal por
  debajo de 360— y que la tarjeta de primeros pasos tapaba el widget de zoom en
  el teléfono: ahí se retira el widget y queda el pellizco.
- **La alineación también.** `tools/audit-align.cjs` mide lo «casi alineado»:
  dos cajas apiladas cuyos bordes difieren entre 0,5 y 4 px, y las secciones de
  primer nivel que no comparten canal. **0 parejas** en las 11 páginas a 1280 y
  390. Entra en la puerta, y está probado al revés: un desajuste de 2 px a
  propósito lo caza (14 parejas con `.lnd-sub`, 8 con el `header`).
- **La escala de estilo se mide sola.** `tools/audit-style.cjs` abre las once
  páginas a 1280 y 390 y juzga el estilo calculado con Typed OM. Primera pasada:
  2 047 elementos fuera y 88 valores distintos. **283 valores impares
  corregidos** en 13 ficheros (5→6, 7→8, 9→10, 13→14) y **0 fuera de la
  rejilla** hoy. Entra en la puerta: un impar nuevo la pone en rojo.
- **Cinco textos por debajo de 11 px y cuatro pesos de 700** llevados a la banda
  del documento (11–16 px; 400/500/600). Y `b`/`strong` fijados a 600: el
  navegador los pone en 700 por su cuenta.
- **Los cinco controles apagados ya dicen por qué.** No era un fallo de estilo:
  `login.html` se apaga porque no hay nube configurada y el IDE porque no hay
  ningún Arduino en la placa. Cada uno lleva `title` y `aria-describedby` al
  aviso que ya se veía, y el motivo sigue a la verdad: con un Arduino puesto, dos
  se encienden y el de placas pasa a «solo hay un Arduino».
- **Cuatro botones que no parecían botones.** La clase `accent` de `.sim-tool`
  no tenía regla en el CSS: «Generar circuito», «Generar desde la tabla», «Añadir
  un Arduino Uno» y el «Guardar» del diálogo se veían como texto suelto. Añadida
  en `css/sim.css`.
- **`tools/cover-ui.cjs` aprende dos cosas**: `--declarar` (rellena con
  evidencia) y `--listar` (la lista de trabajo, con nombre y apellidos). Y un
  control deshabilitado deja de contar como «sin sonda»: no es que no se pulse,
  es que no se puede.

## 30 de octubre de 2026 (noche) · bobinas acopladas en Análisis

El entorno de Análisis ya resuelve **acoplamiento magnético**, que es la puerta
de Circuitos 2: sin bobinas acopladas no hay transformador, ni adaptación de
impedancias, ni trifásica de verdad.

- **No hay pieza nueva.** Son dos bobinas normales y, en el panel de una de
  ellas, «Acoplada con» + el coeficiente `k` (de 0 a 1) + dónde está el punto.
  El panel enseña la `M` que sale: `M = k·√(L1·L2)`.
- **El motor deja de tratarlas como admitancias**: cada bobina acoplada tiene
  su incógnita de corriente, porque su tensión depende de las dos corrientes
  (`v1 = jωL1·i1 + jωM·i2`). En continua siguen siendo dos cortos.
- **Convenio de puntos**: los dos en la misma pata suman; en patas distintas
  restan. Un `k` mayor que 1 no existe: se limita al máximo físico y la barra
  lo avisa.
- **Se guarda**: el acoplamiento sobrevive a recargar, y si se borra una de las
  dos bobinas la otra queda suelta en vez de romper el circuito.
- Suite nueva `tests/circuitos-acoplamiento.test.js`, **16 comprobaciones**
  contra números calculados a mano (serie aditiva y sustractiva, secundario
  abierto, impedancia reflejada, continua, Thévenin desde una bobina acoplada,
  potencia de Tellegen y guardado). El resto del entorno no cambia: 107/107
  suites en verde.

Queda del bloque 8: el transformador ideal, el real, el autotransformador y el
equivalente en T (`planes/ANALISIS-TEMARIO.md`).

## 30 de octubre de 2026 (mediodía) · el icono de la cuenta, a su tamaño

En el sitio publicado, al abrir la tuerca, el icono de «Tu cuenta» salía
gigante y tapaba el panel, en todos los temas. Lo crea `js/auth/account-menu.js`
sin la clase `dd-ico` que da 14 px a los iconos de las demás secciones, y en
local no se veía porque la sección de cuenta sólo aparece con la nube
configurada. Ahora lleva la clase, y una regla de `css/theme.css` impide que
ningún icono de esas cabeceras crezca. Comprobado en los 13 temas y en 9
páginas contra el paquete con la nube (sin el arreglo, 194 × 194 px; con él,
14 px).

## 30 de octubre de 2026 (tarde) · la fuente a tierra, la luz del ratón y más instrumentos

- **La fuente de la barriga, más pequeña y a la izquierda**, con tres pistas:
  arriba, a la derecha hasta el LED y abajo hasta la pata izquierda, que es el
  símbolo de tierra. Los pulsos recorren las tres por turnos.
- **Vuelve la luz que sigue al ratón**: el foco del color del tema que se mueve
  por la página. Seguía en el HTML, pero desde la portada nueva nada lo movía.
- **Más instrumentos**: el polímetro, el osciloscopio, la batería que se carga,
  el soldador y los malabares con una resistencia, un condensador y un
  integrado salen ahora casi tres de cada cuatro veces, y un poco más a menudo
  (cada 6–13 s).

## 30 de octubre de 2026 · la mascota sale del logo, y cada tema tiene su pieza

**La mascota es el pan del logo.** El contorno es siempre el marrón tostado del
logo; los ojos, los brazos y las piernas (la izquierda es el símbolo de tierra)
llevan el color del tema. La pantalla del pecho se va: en la barriga hay una
**fuente de tensión** de la que salen cuatro pistas, y por ellas corren pulsos
que encienden su nodo al llegar. En reposo es lo único que se mueve, junto con
el gesto de su tema; siguen el parpadeo, la mirada al ratón, las aventuras, el
fusil y los easter eggs.

- **Los temas secretos son el homenaje a las herramientas con las que se hizo
  breadwire**, con su tipografía y su esencia (interpretaciones, no los
  logotipos): **WorkBuddy** vuelve a llevar su máscara de gato, ahora con los
  auriculares y el micro de su asistente, y sus ojos siguen al ratón;
  **DeepSeek** lleva la ballena de su logo como capucha, con la cola en alto y
  su chorro, y titulares finos y geométricos; **Claude** lleva su chispa de doce
  rayos en la antena, y los titulares pasan a serifa como en su web; **Japón**
  es un guiño con IA: «AI» en el sol del hachimaki y la sakura cayendo sobre una
  red neuronal.
- **Cada tema normal tiene su pieza de electrónica**: la gorra de breadwire con
  el LED cian del logo, una linterna frontal (Noche azul), las lupas de banco
  (Medianoche), una matriz de LED (Neón), un NE555 de sombrero (PCB), una
  resistencia detrás de la oreja (Papel) y una válvula de vacío (Sepia). Y su
  fondo con «Del tema»: corriente, ondas, nodos, binario u osciloscopio.
- **Las aventuras, rehechas**: el buceo es ahora una **ola de ceros y unos que
  rompe y se lleva el pan**; el jetpack **vuela hasta el esquema a arreglarlo,
  el circuito hace un corto, el jetpack falla y se estrella** contra la
  pantalla. Fuera lo de amor (los corazones del fondo de WorkBuddy).
- En los temas secretos la mascota sale siempre con su accesorio.
- **Publicación: los módulos en línea de las páginas ya llevan versión.** El
  build ponía `?v=` en los `src` y `href`, pero no en los `import` de los
  `<script type="module">` en línea: `home.html` pedía `js/theme.js` y
  `js/home-hero.js` sin versión, con caché inmutable de un año, así que quien
  ya había entrado podía quedarse con el JavaScript de un despliegue viejo, y
  el mismo módulo se cargaba dos veces. Lo vigila `tests/asset-version.test.js`.

## 29 de octubre de 2026 · los temas secretos, con su idea

Los cuatro temas secretos (WorkBuddy, DeepSeek, Claude y Japón) sólo
cambiaban los colores: el fondo animado era el mismo que en los demás, las
capturas reales de la portada salían con la interfaz azul marino en medio de
una página blanca, y en WorkBuddy una máscara tapaba la cara de la mascota.

- **Un fondo por tema** («Del tema» en la tuerca, el de serie): pétalos de
  sakura que el ratón aparta y una ráfaga de vez en cuando (Japón); burbujas y
  la ballena que cruza y echa su chorro (DeepSeek); la chispa de Claude,
  repartida, que respira y se enciende cerca del ratón (Claude); huellas de
  gato que pasean y vienen a ver qué haces (WorkBuddy). Elegir un tema secreto
  pasa el fondo a «Del tema»; en los demás temas, «Del tema» es la corriente.
- **Capturas en el tema**: las 17 de la portada y la puerta, sacadas otra vez
  con cada tema (`tools/shots-temas.cjs`, en `img/home/temas/<tema>/`) y
  cambiadas al vuelo por `js/theme-shots.js`.
- **La mascota, vestida y no tapada**: en WorkBuddy es un gato (orejas que se
  mueven, bigotes, cola y cascabel) con sus ojos binarios; la ballena de
  DeepSeek echa su chorro; la chispa de Claude respira con un halo; en Japón
  ondean las cintas del hachimaki, lleva una flor de sakura y le cae un pétalo.
- Con movimiento reducido no se mueve nada, como siempre.

## 1.0.0-beta.5 — 29 de octubre de 2026 · la beta publicada

La versión que se publica en <https://breadwire-beta.vercel.app>. Recoge todo lo
del 28 y el 29 de octubre que estaba en este equipo sin subir (las entradas de
abajo) y deja el repositorio ordenado para quien llegue después.

- **La portada y la puerta nuevas**: escena animada, fondo elegible desde la
  tuerca (sólido o interactivo) y la puerta con el mismo diseño.
- **Un solo plan**: `planes/PLAN.md` sustituye a los planes, resúmenes y
  reportes sueltos; lo fechado pasa a `docs/historia/`.
- **`README.md`**, que no existía: qué es, los cuatro entornos, cómo se
  arranca, cómo se prueba, cómo se publica y dónde está cada documento.
- **Fuera lo que sobraba**: las capturas de `docs/` (eran de la interfaz
  anterior y nada las enlazaba), un PDF de muestra suelto y tres sondas de un
  día que ya no podían pasar la puerta.
- **Verificada antes de subir**: la batería completa, las cuatro auditorías y
  las sondas de navegador; las cifras están en `planes/ESTADO.md` §0.

## 29 de octubre de 2026 · el manifest ya no promete el sitio entero sin conexión (PLAN 1.4)

La descripción que se ve al instalar la aplicación decía «Funciona sin conexión»,
sin más. Y no es verdad: el service worker precarga una lista corta y guarda lo
que vas visitando, así que **lo que ya abriste sigue funcionando y una página que
nunca abriste da «Sin conexión y sin copia de esta página»**. Ahora la
descripción dice eso mismo, que es lo que ya decían la portada, `ai-info.md` y
`llms.txt`.

Una línea de `manifest.webmanifest`. Lo que se arregla no es el producto, es la
promesa: un chico que instala la aplicación en el móvil y abre el simulador en el
autobús sin haberlo abierto antes merece saber qué va a pasar.

## 29 de octubre de 2026 · la revisión del diseño mira corrientes y potencias (PLAN 2.3)

El ERC avisaba de lo que se ve en el netlist —cortos, LED sin resistencia, patas
al aire—, pero **no sabía qué corriente pasa por una pieza**: no resuelve el
circuito. El Simulador sí lo sabe, y hasta hoy eso se quedaba en el panel de cada
pieza («disipa 1,1 W, más que los 250 mW que aguanta») sin llegar nunca a la
revisión del diseño.

- **Dos reglas nuevas**: **`I_OVER`** (por un LED pasan 35 mA y aguanta 30 como
  máximo absoluto) y **`P_OVER`** (una resistencia de 1/4 W disipando 1,1 W).
  Error por encima del máximo, aviso por encima del recomendado.
- **Con el mismo juicio que el Simulador**: se reutiliza `checkLimits`, así que
  la revisión y el panel de la pieza no pueden decir cosas distintas de la misma
  pieza.
- **Sin medidas no cambia nada**: `checkAnalog(netlist)` hace exactamente lo de
  antes; las dos reglas sólo existen si se le pasa `{ measured }`, y
  `measuredOf(circuit, result)` en `js/sim/limits.js` arma ese mapa desde el
  solver.
- **Lo que falta, y es una pantalla**: el Simulador **no tiene panel de
  Revisión** (sólo lo tienen el Traductor y el Digital, y ninguno tiene solver),
  así que hoy nadie pasa `measured` desde la aplicación. Queda avisado en
  `COORDINACION` §6.

Pruebas: `design.test.js` **43** (cuatro casos nuevos) · `limits.test.js` **13**
· `--fast` 105/105 · 2 002.

## 29 de octubre de 2026 · la tira WS2812, y con ella las siete piezas de Arduino (PLAN 2.1)

La última de las siete. `#include <Adafruit_NeoPixel.h>` ya no contesta «la
biblioteca aún no está»: se declara `Adafruit_NeoPixel tira(8, 6, NEO_GRB +
NEO_KHZ800)`, se cablea —VCC, DIN y GND— y `tira.show()` enciende los píxeles de
la placa, en el 2D y en el 3D.

- **El búfer y el pestillo, como en la placa**: `setPixelColor` y `fill` escriben
  en el búfer del mando, y **`show()` lo vuelca en la pieza**. Sin `show()` no se
  enciende nada, que es el error que más se comete con estas tiras; ahora se ve
  en el simulador en vez de descubrirse en el taller.
- **El color se guarda como `r, g, b`** y `Color(r,g,b)` empaqueta como la
  librería, `(r << 16) | (g << 8) | b`. Las banderas `NEO_*` del constructor
  existen para que compile pero el motor no las distingue: el orden de los bytes
  y la velocidad de la línea no cambian nada aquí.
- **`setBrightness` se aplica al enseñar**, no al guardar (como la librería): el
  búfer guarda el color y el brillo lo escala `show()`.
- **La pieza**: una regleta con ocho píxeles de su color en el 2D y cubos
  emisivos en el 3D. Si se pide un píxel que no existe, avisa y no rompe; sin
  tira cableada, avisa y no inventa.
- **De paso, un defecto que se veía**: la columna de piezas de fuera de la placa
  empezaba a ras del borde superior del lienzo y la chapa de estado («Sin
  errores») tapaba la primera. Con la tira —que es ancha— se comía media. Ahora
  la columna empieza por debajo (`PIECES_TOP`).

Pruebas: `ws2812.test.js` **12** · `t-ws2812` **13** (en Chrome: sin `show()` no
hay color y con `show()` sí, el brillo a la mitad y el 3D con la tira dentro) ·
`--fast` 105/105 · 1 997.

## 29 de octubre de 2026 · `@ts-check` en Análisis, y el «0 dB» del Bode (PLAN 0.5)

Los tres módulos puros de Análisis —números complejos, calculadora y análisis—
llevan `// @ts-check`: con `jsconfig.json`, el editor avisa de un tipo mal puesto
mientras se escribe. **No se han comprobado con `tsc`**: no está instalado y el
disco `C:` tiene 65 MB libres, así que bajarlo por `npx` era el camino a que
Chrome dejara de arrancar. Eso es D-14, que lo lleva al CI.

Y el arreglo que iba con ellos: en el diagrama de Bode, el máximo se leía
**«-0,0000 dB»** cuando la ganancia es exactamente 1 y la coma flotante deja un
−1e-16. Ahora sale **«0 dB»** (comprobado en Chrome con el filtro RC: «0 dB ·
1 Hz»).

Pruebas: `circuitos.test.js` 15 · `t-templates` 18 · `--fast` 104/104 · 1 985.

## 29 de octubre de 2026 · `t-lessons` deja de fallar a veces (PLAN 1.8)

La sonda de las lecciones encadena varias páginas en el mismo navegador, y de
vez en cuando Chrome avisa de una transición de vista abortada —el precio de
tener `@view-transition`, que es una función del producto—. El filtro para ese
aviso ya existía en `tools/probe-noise.cjs` desde el 26 oct; **la sonda no lo
usaba** y metía todo `pageerror` en la lista de errores, así que el rojo
aparecía 1 de cada 7 vueltas.

Ahora `t-lessons` pasa los dos canales (`pageerror` y `console`) por el mismo
filtro que las demás, y **la propia sonda comprueba el filtro**: que descarta la
transición abortada y que **no** se traga una excepción de verdad.

Pruebas: `t-lessons` **14** en tres pasadas seguidas · `--fast` 104/104 · 1 985.

## 29 de octubre de 2026 · el paquete de clase, con id (PLAN 1.7)

El paquete de clase —lo que un profesor reparte sin servidor y corrige después
arrastrando los resultados de los alumnos— emparejaba las entregas **por el
título**: dos clases llamadas «Tecnología» se corregían juntas, y la nota de un
alumno de 3ºB aparecía en la hoja de 3ºC. Era una limitación conocida, fijada a
propósito en una prueba para que no fuese una sorpresa; ahora está arreglada.

- **El paquete lleva `id`** (`newPackId()`: `crypto.randomUUID()` y, si el
  navegador no lo tiene, hora + aleatorio). El título se sigue guardando porque
  es lo que se enseña; el id es lo que se usa para emparejar.
- **El resultado del alumno copia ese `packId`**, y la hoja del profesor
  empareja por él.
- **Lo viejo sigue funcionando**: un resultado de antes del id cae al título
  —como se hacía— y su fila sale con `legacy: true` para que la pantalla pueda
  decirlo; un paquete viejo, sin id, empareja por título.

Pruebas: `classpack.test.js` **15** (antes 11) · `--fast` 104/104 · 1 985.

## 29 de octubre de 2026 · el diagrama de Bode, con prueba (PLAN 1.6)

El panel de Análisis enseñaba «corte 1 591,3 Hz» y «ancho de banda 31,8 Hz» y
**ninguna prueba los calculaba**: eran dos números con buena pinta y nada detrás.
Ahora hay dos casos que los sacan de las fórmulas, con la R, la C y la L leídas
del propio ejemplo (si el ejemplo cambia, la prueba lo sigue):

- **El filtro RC** corta a 1/(2πRC): medido 1 591,514 Hz frente a 1 591,549 Hz
  de la fórmula, un **0,0023 %** de error (la tolerancia pedida era 0,1 %).
- **El RLC serie** tiene un ancho de banda de R/(2πL): medido 31,832 Hz frente a
  31,831, un **0,0040 %** (la tolerancia era 0,5 %). Y los dos cortes son los
  de verdad —36,87 y 68,70 Hz—, no la cuenta cómoda de «f0 ± BW/2».

No hubo que tocar ninguna tolerancia: el barrido interpola en escala
logarítmica y con 400 y 600 puntos sobra resolución.

Pruebas: `circuitos.test.js` **15** · `--fast` 104/104 · 1 981.

## 29 de octubre de 2026 · los documentos cuentan lo que hay (PLAN 1.5)

`docs/PROYECTO.md` iba por detrás del producto: decía **103 suites y 88 sondas**
cuando hay 107 y 92, hablaba de «las once páginas» (son doce), de un solo
Arduino Uno (son tres placas y seis piezas con modelo) y mandaba los diseños de
lo que falta «a los planes `03` a `09`», que desde hoy no existen: todo está en
`planes/PLAN.md`.

También se corrigió el comentario de `js/shell.js`, que hablaba de tres
entornos. Lo que queda de la frase vieja en el árbol es historia —`CHANGELOG`,
`docs/historia/`, la memoria de trabajo— o textos de la portada, que son de otra
mano y quedan avisados en `COORDINACION` §6.

Pruebas: `estado.test.js` 6 · `--fast` 104/104 · 1 979.

## 29 de octubre de 2026 · ningún texto visible se queda sin traducir (PLAN 1.2)

El barrido de idiomas marcaba un texto: el `aria-label` del deslizador del
HC-SR04. Al repasarlo aparecieron más de la misma clase, y van todos:

- **Cinco títulos de página** que no tenían clave —`Condiciones`,
  `Privacidad`, `Mis proyectos`, `Simulador de circuitos (beta)` y el del
  entorno digital—. El navegador traduce `document.title`, así que la pestaña
  salía en español con la interfaz en inglés.
- **La insignia «beta»**, que en japonés es ベータ y salía en letras latinas.
- Y los textos de las piezas nuevas (la barra de sensores, los deslizadores y
  el LCD), repasados uno a uno: ya estaban.

Pruebas: `t-i18n-scan` **0** en inglés · `i18n.test.js` 9. En japonés queda 1,
y no es texto a traducir: el `placeholder` de correo de la puerta (aviso a CC
en `COORDINACION` §6).

## 29 de octubre de 2026 · la × del globo de primeros pasos, con 40 px de área (PLAN 1.1)

En un móvil, la × del globo «Primeros pasos» medía 22 × 22 px: se acertaba de
casualidad. Ahora la caja del botón mide **40 × 40**, con márgenes negativos
para que el globo no crezca ni un píxel y el dibujo siga donde estaba. El área
va en el propio botón y no en un `::before` porque la sonda mide la caja del
elemento, no su sombra.

Pruebas: `t-mobile` 6/6 · `t-misiones` 17 · `t-visual` index 0,00 %.

## 29 de octubre de 2026 · el LCD 16×2 por I²C, con su memoria de 40 columnas (plan 06 · N-08)

El display que hay en todos los talleres. `#include <LiquidCrystal_I2C.h>` ya
no contesta «la biblioteca aún no está»: se declara `LiquidCrystal_I2C
lcd(0x27, 16, 2)`, se cablea —VCC, GND, SDA y SCL— y `lcd.print()` escribe en
la pantalla de la placa, en el 2D y en el 3D.

- **La memoria es la del controlador de verdad**: 40 caracteres por fila aunque
  la ventana enseñe 16, así que `lcd.setCursor(20, 0); lcd.print("X")` escribe
  donde **no se ve**. Es la mitad de los «no me sale nada» de un taller, y aquí
  pasa lo mismo.
- **`print` formatea como Arduino** (`print(21.5, 1)` son 21.5 con un decimal),
  porque usa el mismo ayudante que `Serial.print`: no hay dos maneras de
  escribir un número.
- **El I²C no se simula**: lo que se comprueba es que la línea de datos del
  módulo llegue al micro. Sin cable, la consola lo dice una vez y no se inventa
  nada.
- **Y una trampa de las pruebas**: la primera captura del 3D salió en negro
  porque se tomaba antes del primer fotograma, y la sonda daba verde porque
  sólo miraba que el lienzo existiera. Ahora las estadísticas de la escena
  cuentan las piezas montadas y la sonda pregunta por ellas.

Pruebas: `lcd.test.js` 15 · `t-lcd` 13 (en Chrome: se cablea a A4 y A5, el
sketch escribe, el 2D lo enseña y lo que cae en la columna 20 no se ve).

## 29 de octubre de 2026 · la barra del digital, con un desplegable de sensores

Con cinco piezas de fuera de la placa —servo, sonar, potenciómetro, LDR y
DHT11— la barra del 2D se partía en dos filas. Ahora hay un desplegable
**«Sensor»** con su «Añadir», como el de los integrados, y añadir la sexta no
cuesta un control más.

- **Y un `hidden` que no ocultaba nada**: `.sim-pick` trae
  `display:inline-flex`, y una regla del autor gana al atributo `hidden` del
  navegador, así que los deslizadores de las piezas se veían siempre. Lo cazó la
  sonda visual, no las de comportamiento: comprobaban el atributo, no lo que se
  ve. Ahora las tres miran `offsetWidth`.

Pruebas: `t-servo` 10 · `t-sonar` 13 · `t-analog` 17 · `t-dht` 15 · `t-visual`
digital y digital2d a 0,00 %.

## 29 de octubre de 2026 · el DHT11, con su librería y sus dos deslizadores (plan 06 · N-08)

El sensor de temperatura y humedad que hay en todas las clases. `#include
<DHT.h>` ya no contesta «la biblioteca aún no está»: se declara `DHT dht(2,
DHT11)`, se cablea —VCC, datos y GND— y `dht.readTemperature()` y
`dht.readHumidity()` devuelven lo que mide la pieza del montaje.

- **La pieza** tiene su rejilla en el 2D y en el 3D, y al pulsarla salen **dos
  deslizadores** en la barra: temperatura (0–50 °C) y humedad (20–90 %). No
  añaden un grupo a la tuerca: salen con la pieza.
- **Sin sensor cableado avisa y devuelve 0.** La librería de verdad devuelve
  `NaN`, que aquí se propagaría por toda la cuenta sin decir de dónde salió; un
  aviso en la consola y un cero se entienden mejor.
- **Tres trampas, y las tres valen para lo que venga**: `DHT dht(2, DHT11);`
  parece una función —tipo, nombre y paréntesis— y el analizador la trataba
  como tal; el mando no se puede crear con las demás globales, porque si la
  pata es una constante (`const int PIN = 7; DHT dht(PIN, DHT11)`) se creaba
  antes de que la constante tuviera valor y el sensor quedaba en la pata 0 — va
  en `$init()`—; y un mensaje nuevo del compilador también es texto visible: va
  en los dos diccionarios y su biblioteca se nombra en `docs/ARDUINO-COMPAT.md`,
  o las pruebas lo denuncian.

Pruebas: `dht.test.js` 11 · `t-dht` 15 (en Chrome: la pieza, los dos
deslizadores y el LED que se enciende al pasar de 25 °C).

## 29 de octubre de 2026 · el potenciómetro y la LDR, y `analogRead` de verdad (plan 06 · N-08)

`analogRead()` sólo sabía decir 0 o 1023: cualquier sketch con un sensor
analógico leía blanco o negro, y una perilla no hacía nada. Ahora hay dos
módulos de tres patas —VCC, AO y GND— que entregan un valor de verdad.

- **La pieza contesta, no se resuelve el divisor.** El motor es de 1 y 0 y no
  modela tensiones, así que el módulo dice lo que leería el ADC, de 0 a 1, y el
  motor lo escala a la resolución de su placa: **1023 en el Uno y 4095 en el
  ESP32**. Es el mismo trato que el HC-SR04 con `pulseIn()`.
- **Las dos piezas** se añaden desde la barra y comparten el deslizador, que
  cambia de rótulo según lo que se esté mirando («Posición» para el
  potenciómetro, «Luz» para la LDR). En el 2D el potenciómetro enseña su cursor
  sobre una ranura y la LDR su cara, más clara cuanto más luz; en el 3D, lo
  mismo en volumen.
- **El valor viaja con el montaje**: `pos` y `lux` son campos de la pieza, así
  que al guardar y volver a abrir sigue donde estaba.

Pruebas: `analog-parts.test.js` 13 · `t-analog` 16 (en Chrome: al 50 % el sketch
enciende el LED y al 10 % lo apaga).

## 29 de octubre de 2026 · el sensor de distancia, con su deslizador (plan 06 · N-08)

`pulseIn()` no servía para nada sin un sensor que le contestara, y el HC-SR04 es
la pieza que más se usa en clase. Ahora está: se añade desde la barra, se cablea
—VCC, TRIG, ECHO y GND— y un sketch mide con ella.

- **El pulso no se simula**: el motor es de 1 y 0 y no tiene una línea de tiempo
  por red. El sensor **contesta**: `pulseIn()` pregunta primero si hay un sensor
  cableado a esa pata y, si lo hay, duerme lo que dura el eco —58 µs por
  centímetro— y devuelve ese número. Sin sensor sigue midiendo de verdad y se
  queda en 0, como antes.
- **El deslizador**: al pulsar el sensor aparece en la barra, de 2 a 400 cm (30
  de fábrica). No añade un grupo a la tuerca: sale con la pieza y se va con ella.
- **La pieza** está en el 2D —cuerpo azul con sus dos transductores y la
  distancia escrita debajo— y en el 3D, con los dos cilindros mirando adelante.
- **Tres trampas, todas la misma**: una pata que se pierde en silencio. `netOf()`
  quiere el **id** de la pieza y no el objeto (con el objeto concatena
  `[object Object]:11` y devuelve una red nueva sin avisar), la pata del sketch
  es el pin del núcleo y hay que pasarla por `mcuLabPin`, y el cuerpo del sensor
  no estaba en el camino de `onPart`, así que pulsarlo no hacía nada.

Pruebas: `sonar.test.js` 6 · `t-sonar` 13 (en Chrome: se cablea, el sketch mide,
a 30 cm enciende el LED de la 13 y al mover el deslizador a 100 cm lo apaga).

## 29 de octubre de 2026 · el servo ya se mueve (plan 06 · N-08)

Un sketch con `#include <Servo.h>` no compilaba: el simulador contestaba «la
biblioteca «Servo.h» aún no está». Ahora compila, corre y **mueve un servo que
está en la placa**.

- **La librería `Servo`**: `Servo brazo;` no declara una variable, pide un mando
  al motor. `attach(pata)`, `write(grados)`, `writeMicroseconds(µs)`, `read()` y
  `detach()` se compilan contra él, con los topes del SG90 (544 µs son 0°,
  2400 µs son 180°) y lo que se sale recortado.
- **La pieza**: un servo de tres patas —GND, V+ y señal— que se añade desde la
  barra, se cablea como cualquier otra y aparece a la derecha de la placa. En el
  2D es un cuerpo azul con su cuerno; en el 3D, el cuerpo con sus pestañas, el
  eje y el cuerno, y **gira con lo que diga el sketch**.
- **De dónde sale el ángulo**: del `Servo` que esté atado a la pata donde va la
  señal del servo. Sin `attach()` o sin cablear se queda en los 90° de fábrica,
  que es lo que hace la librería de verdad.
- **Dos cosas que costaron**: el rótulo de las patas iba encima del círculo y se
  comía el clic —no se podía cablear—, y el servo no escribe patas, así que
  nadie pedía repintar y el cuerno se quedaba clavado en la primera posición.

Quedan seis piezas del plan (HC-SR04, DHT11, LCD, WS2812, LDR y potenciómetro);
cada una pide lo mismo otra vez, y dos necesitan además un deslizador para que
el alumno diga qué mide el sensor.

Pruebas: `servo.test.js` 11 · `t-servo` 10 (en Chrome: se añade, se cablea, el
sketch compila y el ángulo recorre 0° y 180°).

## 29 de octubre de 2026 · cada placa se dibuja como es (plan 06 · N-07)

El selector de placa llevaba dos días funcionando por dentro: se elegía ESP32,
el sketch se compilaba con sus constantes y el LED parpadeaba en su pata. Lo
que no cuadraba era lo que se veía — la pieza se seguía llamando «UNO», con su
serigrafía, aunque por dentro fuera un ESP32. Ahora cada placa se dibuja como
es, en el 2D y en el 3D:

- **Una pieza por placa** en `js/digital/board.js` (`MCU_PIECES`): cotas,
  patas, piezas de la placa y serigrafía. El 2D y el 3D leen de ahí, así que
  añadir una placa es añadir una entrada y nada más. **La pieza eléctrica es la
  misma en las tres** —26 patas, las 20 primeras de propósito general—; lo que
  cambia es dónde caen y qué pone encima.
- **El Uno no se ha tocado**: sigue tumbado y ancho, con sus cabeceras arriba y
  abajo. El **ESP32** y la **Pico** van **de pie**, estrechos, con una columna
  de patas a cada lado. El ESP32 es negro, con el módulo `ESP-WROOM-32`, su
  antena, USB abajo y los botones EN y BOOT; la Pico es verde, con el RP2040,
  la flash, USB arriba y BOOTSEL.
- **Las patas se rotulan como en su placa**: el Uno `D0…A5`; el ESP32 y la Pico
  por GPIO (`0…19`). Antes un ESP32 enseñaba `D0…A5`, que es mentira.
- **El LED de la placa es el suyo**: se enciende el de `LED_BUILTIN` de su
  núcleo (D13, GPIO 2), no siempre la pata 14. La Pico saca el suyo por GPIO 25,
  que la pieza no dibuja: no se enciende ninguno y no se inventa.
- **Interrupciones en cualquier pata**: el motor tenía dos ranuras clavadas
  (D2 y D3, lo del ATmega328P). Ahora la tabla va por número de interrupción y
  cada placa dice a qué pata mira; en el ESP32 y la Pico cualquier GPIO
  interrumpe y `digitalPinToInterrupt(p)` devuelve la pata. El Uno avisa si se
  le pide otra, como antes.
- **Un fallo de verdad, encontrado al hacerlo**: al cambiar de placa el 2D
  seguía enseñando el Uno. El IDE guardaba la placa en la pieza, pero nadie
  rehacía el modelo de la vista; ahora pide el repintado.

Lo que **no** se ha hecho, y por qué: avisar de 5 V en una pata de 3,3 V pide
un modelo de tensión por red, y el motor es de 1 y 0 (decisión del dueño); y
comprobar el patillaje pata por pata pide la hoja de datos delante. Las dos
quedan en `planes/ESTADO.md` §3.1.

Pruebas: `mcu-placas.test.js` 12 · `arduino-placa.test.js` 18 (seis de
interrupciones) · `t-placa-dibujo` 19 (en Chrome, 2D y 3D).

## 29 de octubre de 2026 · siete módulos que no ejecutaba nadie, con prueba

Los ocho módulos que ninguna página carga (`planes/ESTADO.md` §2) eran la
deuda más silenciosa del proyecto: código escrito, publicado, y sin una sola
comprobación de que funcionara. Ya no:

- **`js/pcb/board.js`** (138 líneas, la base de la placa de una cara) —
  huellas, colocación, ratsnest por árbol mínimo, cruces y SVG: 12.
- **`js/digital/netlist.js`** (232) — se prueba **por tabla de verdad**, no por
  la forma del circuito: `fromAst`, `fromSOP` y `fromNAND` tienen que dar la
  misma función, y la dan.
- **`js/digital/schematic.js`** (260) — nada se dibuja a la izquierda de lo que
  lo alimenta, y con valores se encienden los cables de las redes a 1: 7.
- **`js/classpack.js`** (el paquete de clase sin servidor): 11.
- **`js/auth/community.js`** (denuncias y clases): 8.

Al probarlos salieron tres fallos de verdad: un `null` que se colaba como id de
reto en el paquete de clase, un error del servidor que se contaba como
`[object Object]` cuando llegaba sin mensaje, y un resolvedor de `import` que no
reconocía la forma minificada (`import{a}from"./x.js"`) y se dejaba 132
archivos por el camino sin avisar.

Queda uno sin prueba, `js/digital/arduino/upload.js`, porque pide un puerto
serie de verdad.

Pruebas: **98 suites · 1 871 comprobaciones · 0 fallos** (antes, 93).

## 28 de octubre de 2026 · la segunda visita ya no descarga la app (plan 07 · E-02)

`css/` y `js/` se sirven con **un año de caché e `immutable`**, y para que eso
no deje a nadie con la versión vieja, el build escribe la versión del despliegue
en **608 URLs** (`?v=bw-…`): las del HTML, las de los `import` de los módulos y
las de la lista que precarga el service worker. **Una sola versión para todo el
despliegue**, no un hash por archivo: con hash por archivo habría que subir el
del padre cada vez que cambia un hijo, o el padre cacheado seguiría pidiendo el
hijo viejo.

`vendor/` se queda como estaba, con una semana de caché: su `importmap` mapea un
**prefijo** (`three/addons/`) y un prefijo no admite `?v=`.

Y si algo se rompiera, **el build no publica**: aborta si una referencia
versionada apunta a un archivo que no está, porque eso en el navegador es un 404
y una página sin JavaScript.

Pruebas: `tools/t-cache.cjs` (7) sirve el paquete con las cabeceras de
`vercel.json` y cuenta las peticiones **en el servidor**: la segunda visita no
pide ni un solo archivo de `css/` ni de `js/`.

## 28 de octubre de 2026 · el paquete, un 40 % más pequeño (plan 07 · E-01)

`js/` y `css/` se minifican al publicar: **3 364 KB → 1 933 KB**. En lo que
recibe el visitante, `index` baja de 1 430 a **1 299 KB** y `simulador` de 1 176
a 1 055.

El árbol que se lee y se depura no cambia: se minifica la copia publicada, y si
el equipo no tiene `esbuild`, se publica igual sin minificar y el resumen del
build lo dice.

Una trampa que costó una vuelta: sin `charset: 'utf8'`, esbuild escapa el
japonés a `\uXXXX` y `js/i18n-ja.js` **crecía** de 234 a 327 KB. Minificar lo
hacía más grande.

Pruebas: `tools/t-dist-pages.cjs` (24) carga las doce páginas del paquete y
falla si alguna no da 200, se queda sin título o escribe un error en consola.

## 28 de octubre de 2026 · llevarse el sketch a una placa de verdad (plan 06 · N-09)

El IDE del entorno digital tiene **«Descargar .ino»**: baja el sketch en C++ de
Arduino, con una cabecera que dice de dónde sale, para qué placa es y los tres
pasos para usarlo. Se abre en el IDE de Arduino y se sube a una placa de verdad.

El código llega **tal cual**: lo que ves en el editor es lo que se lleva, sin una
línea cambiada. La cabecera es sólo de comentarios, así que no puede romper el
sketch. Y cuando la placa es ESP32 o Pico, avisa de que antes hay que instalar su
paquete de placas en el IDE — el paso que hace perder media hora buscando la
placa en el desplegable.

**Lo que no hay, y hay que decirlo**: subir desde la página. El compilador de
breadwire produce **JavaScript**, no código máquina, así que no hay nada que
flashear. `js/digital/arduino/upload.js` sigue sin conectar **a propósito**:
conectarlo hoy sería un botón que no puede hacer su trabajo. Para flashear hace
falta un compilador nativo (`arduino-cli` en un servicio o `avr-gcc` en
WebAssembly), y eso es un proyecto, no una tarea.

Pruebas: `tests/ino.test.js` (9) y `tools/t-arduino.cjs` (28, que además
comprueba que el archivo descargado se llama como un sketch, lleva el código y
no se lleva el proyecto entero dentro).

## 28 de octubre de 2026 · el entorno digital, 1,1 MB más ligero (plan 07 · E-01)

`digital.html` cargaba **Blockly con la página**: 1,1 MB que se descargaban
todos, también quien nunca iba a abrir un bloque. Ahora lo pide el IDE la
primera vez que se pulsa **Bloques**, y sólo entonces. La página pasa de **≈3,3 MB
a 2,2 MB** de primera carga.

No hubo que inventar nada: el IDE ya comprobaba si Blockly estaba y sabía decir
«No se pudo cargar el editor de bloques» si faltaba; sólo que nunca faltaba,
porque el `<script>` del `<head>` lo traía siempre.

Lo vigila `tools/t-blocks.cjs`, que ahora comprueba las dos cosas: que **no**
está al cargar la página y que **sí** está al abrir el taller. Si alguien
devuelve el `<script>` al HTML, la sonda lo dice.

Lo que sigue pesando son los diccionarios —**224 + 230 KB en todas las
páginas**, también con la interfaz en español—. Ese trozo espera a que la otra
mano suelte `js/i18n.js`, que está en vuelo con la portada nueva.

## 28 de octubre de 2026 · el 555, cableado de verdad (plan 06 · N-19)

Con **R1, R2 y C puestas en el montaje**, el 555 ya no es una caja negra: dentro
del motor están sus dos comparadores y su biestable, y **el condensador se carga y
se descarga entre Vcc/3 y 2·Vcc/3**. Se ve en el osciloscopio con dos canales: la
salida cuadrada arriba y la rampa del condensador abajo, las dos a la misma
frecuencia.

**Cuál de los dos modos se usa lo decide el montaje, no un ajuste.** Si están
cableadas las tres patas del astable (TRIG, THRESH y DISCH), el 555 es el de
verdad. Si no, sigue la caja negra de ayer: la onda sale de las fórmulas con las
R y C del panel, sin condensador que cargar. El panel lo dice en una línea y, en
cableado, **deja de pedir R1, R2 y C** porque no mandan.

Lo que costó, y que el plan tenía mal: `DISCH` cambia de estado entre pasos y la
matriz del transitorio estaba factorizada una sola vez. El «diodo interruptor»
que recomendaba el plan **no vale** —al aire, esa pata ve los 9 V de la
alimentación y la exponencial de Shockley se dispara—. Lo que vale es tratar la
descarga como **una resistencia a masa que cambia de valor** (1 Ω conduciendo,
1 GΩ al aire) y **volver a factorizar cuando se abre o se cierra**: son seis
incógnitas y pasa dos veces por periodo. Sin 555 se sigue factorizando una sola
vez, así que los circuitos de antes no notan nada.

Medido, no supuesto: **13,82 Hz donde la fórmula dice 13,87** (−0,4 %) y el
condensador entre **2,997 y 6,004 V** con Vcc = 9 V. A 4,8 kHz, −1,9 %: el paso
de tiempo ahora se ata a la constante de tiempo más corta del montaje.

Para llegar hasta aquí se escribió primero `tools/trace-555.cjs`, el instrumento
que faltaba: imprime paso a paso la salida, la tensión del condensador y en qué
punto se separa de la fórmula. Las dos noches anteriores se intentó sin él.

Pruebas: `ne555-behaviour.test.js` (18) y `tools/t-555.cjs` (29, con el astable
cableado montado en la página y medido en el osciloscopio).

## 28 de octubre de 2026 · el 555 oscila (plan 06 · N-17)

El 555 es una pieza del Simulador: se coge de la paleta, se cablea como
cualquier otra y **oscila**. Su panel tiene **R1, R2, C y la alimentación**, y
debajo la **frecuencia, el periodo y el ciclo en vivo**: se cambia R2 y el número
se mueve con él. En el osciloscopio sale la onda cuadrada, y la sonda del CH1 se
pone sola en la salida.

Es el **modo comportamiento**, y conviene decir lo que significa: la onda sale de
las fórmulas del 555 (`t = 0,693·(R1+R2)·C`, etc.), no de resolver el
condensador. **El condensador del montaje no se carga**, así que si se cablea uno
y se mira con el osciloscopio se verá la tensión de la fuente y no la rampa. El
panel lo dice. Cablearlo de verdad queda como tarea aparte (N-19) y no se pierde
nada de esto: es cambiarle el interior a la misma pieza.

Por dentro, el 555 entra en el análisis transitorio como **una fuente de tensión
en OUT** que sigue la onda, referida a su propia pata de GND. Por eso **no toca
la factorización de la matriz** —que es exactamente lo que hizo fracasar los dos
intentos anteriores de meterlo con comparadores y biestable— y el camino rápido
de los circuitos que ya simulaban queda igual. En continua vale su nivel medio
(Vcc por el ciclo), para que pulsar «Simular» con un 555 en el montaje no parezca
que no pasa nada.

De paso, dos cosas que estaban mal y se han arreglado:

- **`layout.js` colocaba dos patas por pieza.** Con el 555, seis de las suyas no
  existían en el tablero y el cable al OUT **se perdía en silencio** en el 2D y
  en el 3D. Ahora coloca todas las que el modelo conoce.
- **El guardado perdía sus R y C.** `store.js` tiene lista blanca de tipos y
  campos por tipo: el 555 se guardaba sin ellos y al recargar salía con la
  frecuencia por defecto, sin avisar.

Pruebas: `ne555-behaviour.test.js` (14), `ne555-symbol.test.js` (10) y
`tools/t-555.cjs` (24, en Chrome: se coge de la paleta, se cablea, se cambia R2 y
el osciloscopio mide 26,7 Hz donde toca).

## 28 de octubre de 2026 · capturar el 3D (plan 09 · IF-06, primera mitad)

El desplegable **Editar** del 3D tiene **«Capturar imagen»**: guarda
`montaje-3d.png` con la escena y nada más. Ni fondo de página ni barras, porque
el canvas no las tiene dentro, así que la imagen se abre limpia en cualquier
visor y sirve para pegarla en un trabajo.

Sale gratis gracias a `preserveDrawingBuffer`, que se puso para la guía en PDF:
sin eso, la imagen saldría en blanco.

Prueba: `tools/t-captura.cjs` (8).

**Lo que falta de IF-06**, y no lo hago solo: la **transición automática de
cámara** al terminar una traducción. No es sólo mover la cámara — cambia a dónde
te lleva la app después de traducir, y eso hay que decidirlo (¿se va solo al 3D,
o se ofrece un botón?). Además pide un ajuste nuevo en la tuerca para poder
desactivarlo.

## 28 de octubre de 2026 · la guía del 3D, en papel (plan 06 · N-06)

La guía paso a paso se veía en pantalla, y con las manos en la protoboard no
sirve. Ahora la barra de la guía tiene un botón **PDF** que guarda
`guia-montaje.pdf`: **una página por paso**, en A4 horizontal, con la captura
del 3D de ese paso y su texto debajo.

- **La pieza nueva de cada paso se enciende** en ámbar en su captura: en el
  papel no hay animación que diga cuál acaba de entrar, y sin eso las páginas se
  parecen demasiado.
- Para poder leer el canvas de WebGL fuera del fotograma, el renderer pasa a
  `preserveDrawingBuffer: true`. Sin eso, la captura sale vacía.
- Al terminar, la guía se queda en el paso donde estaba.

Prueba: `tools/t-guia-pdf.cjs` (10).

## 27 de octubre de 2026 · la corriente en el 3D (plan 08 · C-10)

En el esquemático y en el 2D los puntos de los cables ya llevaban la corriente
de verdad; en el 3D corrían todos igual. Ahora hay un botón **Corriente** (tecla
**C**) y **cada cable corre a la velocidad de su corriente y en su sentido**.

- El reparto es de verdad, no decorativo: `js/protoboard/flow3d.js` toma la
  corriente de cada pata del solucionador, la lleva al **nodo** de la placa
  (las tiras unen agujeros) y la reparte entre los puentes con la ley de nudos.
  Los puentes que no están en el árbol llevan 0 A —y se quedan quietos, que
  también dice algo—. Si las corrientes no cuadran, no se inventa ninguna.
- Cada puente tiene **su propia textura**, así que cada uno puede ir a su
  ritmo: con 1 kΩ los puntos corren el doble que con 10 kΩ.
- La preferencia se guarda, como la de los cables.

Dos cosas que hubo que arreglar por el camino: el flujo sólo se veía en el cable
elegido (la selección pisaba el modo), y el suelo de velocidad estaba en 1 mA,
así que a 0,76 mA los puntos se paraban en seco.

Y un detalle de coherencia: **el 2D ahora recuerda** si tenías «Corriente»
puesta, como ya hacía el 3D. Antes el mismo ajuste parecía otro al cambiar de
vista, porque uno se guardaba y el otro no.

Pruebas: `tests/flow3d.test.js` (10), `tools/t-flow3d.cjs` (15) y `t-brillo` (14,
con las dos nuevas de la preferencia).

**Con esto se cierra el plan 08 entero** —diez tareas— y su fichero se borra:
lo que había queda resumido en `planes/ESTADO.md` §5.

## 27 de octubre de 2026 · la cuota del asistente, por usuario (plan 04 · B-11)

El servidor sabía contar la cuota **por usuario** si llegaba un token, y por IP
si no. Pero el panel no mandaba nada, así que la cuota por usuario no se ejercía
nunca: dos personas detrás de la misma red se comían el límite la una a la otra.

Ahora el panel manda `Authorization: Bearer <sesión>`:

- `session.token()` es API pública y devuelve el token de Supabase (o `null`).
- El token se pide **en cada llamada**, no una vez al crear el proxy: así un
  token renovado se usa. Si pedirlo falla, la llamada sigue sin cabecera y el
  servidor cuenta por IP, como antes.

Y una deuda que había debajo: **`api/_lib/jwt.js` es seguridad y no tenía ni una
prueba**. Ya tiene 12: token válido, caducado, `alg: none` (el ataque de
manual), firma de otro secreto, anónimo, basura, sin secreto configurado, y la
cabecera con o sin `Bearer`. Más 8 del cliente (`bot-auth.test.js`).

**Ojo**: sigue a medias a propósito. Sin `SUPABASE_JWT_SECRET` en Vercel,
`jwt.js` no cree ningún token y todo sigue contando por IP. Hasta que esa
variable esté puesta, la cuota por usuario está escrita y probada pero **no se
ejerce**.

## 27 de octubre de 2026 · primeros pasos en el esquema (plan 09 · IF-03)

Al entrar al esquema se abría el **tutorial modal de siete pantallas**, antes de
ver el lienzo. Ahora sale un **globo pequeño** en una esquina con tres misiones:

1. Coloca una pila (tecla **B**) · 2. Coloca un LED (tecla **L**) · 3. Únelos con
   un cable (tecla **W**).

- **Se marcan solas, por hechos del modelo**: hay una pila, hay un LED, y sus
  patas comparten red (o sea, hay un cable de verdad entre ellos). No es «el
  usuario pulsó el botón».
- **Se va y no vuelve**: al montarlo entero desaparece solo y queda apuntado. El
  aspa hace lo mismo. Con un circuito ya hecho no aparece.
- El tutorial de siempre no se borra: sigue en la tuerca, en «Cómo usar
  breadwire», para quien lo quiera ver entero a propósito.

Prueba: `tools/t-misiones.cjs` (16).

## 27 de octubre de 2026 · la barra de la protoboard, agrupada (plan 09 · IF-04)

Nueve controles seguidos y nombres que no decían nada —«Tamaño», «Módulos»,
«Rieles»— pasan a ser **seis** en el 2D y **cinco** en el 3D:

- **Placa** (un desplegable): el tamaño, el **número de placas** —las nueve
  casillas, dentro del mismo panel, sin menú propio—, los **rieles de
  alimentación** y, en el 3D, también los **cables**.
- **Montaje**: el deslizador «Compacto ◀──▶ Espaciado» y «Más fácil de montar».
- **Editar** (desplegable): **recolocar fuentes** y **fijar**. Conservan su
  atajo y su `id`; sólo cambian de sitio.

Los nombres dejan de ser jerga: «Tamaño» es **Placa**, «Módulos» es **Nº de
placas** y «Rieles» es **Rieles de alimentación**.

Para meter la cuadrícula dentro del panel, el selector de placas aprendió a
montarse **en línea** dentro de otra cosa, sin su propio desplegable.

Prueba: `tools/t-barra.cjs` (22), que cuenta los controles visibles a 1366 px en
las dos páginas y comprueba que el panel y el desplegable hacen lo que dicen.

## 27 de octubre de 2026 · barra corta y atajos (plan 09 · IF-05)

La barra de la protoboard decía, de serie, cuatro instrucciones seguidas en
letra pequeña —lo que nadie lee—. Ahora dice **«Clic aísla · H mueve · Rueda
acerca»**, seis palabras, y el texto largo está en el `title` del propio
elemento. Los avisos de «cable aislado», «fuente aislada» y compañía también se
acortaron: explicaban qué se ilumina, que es algo que se ve.

Y los botones de la barra **tienen atajo, y lo dicen en su tooltip**:

| Tecla | Qué hace | Dónde |
| --- | --- | --- |
| **G** | Guía paso a paso | 2D y 3D |
| **C** | Sólo conexiones | 2D |
| **F** | Recolocar fuentes | 2D y 3D |
| **L** | Fijar el circuito | 2D y 3D |

El atajo **pulsa el botón** en vez de llamar a su función, para que la lógica
siga viviendo en un solo sitio y los dos caminos no se separen con el tiempo. No
cuenta escribiendo en un campo, ni con Ctrl/Alt/Meta, ni con un desplegable
abierto (ahí las letras son para buscar).

Pruebas: `tests/status-text.test.js` (7: ninguna frase visible pasa de 8
palabras en español, inglés y japonés) y `tools/t-atajos.cjs` (15).

## 27 de octubre de 2026 · la pieza que se quema (plan 09 · IF-08)

La pieza que se pasa de su hoja de datos ahora **se ve marcada sin tener que
seleccionarla y leer el panel**: anillo rojo y un humo de tres bocanadas si
supera el máximo absoluto, anillo ámbar de trazos si sólo pasa de lo
recomendado. Igual en el esquemático y en la vista 2D, porque las dos leen el
mismo mapa (`js/sim/limits.js`), así que no pueden contradecirse.

- El humo se queda quieto y visible con `prefers-reduced-motion`: sigue diciendo
  que algo se está quemando.
- **Una corrección al plan**: daba por hecho que el brillo del LED era fijo y
  que había que hacerlo proporcional a la corriente. Ya lo era (`glow = i/0,02`
  en el solucionador, usado por las tres vistas). En vez de rehacerlo se ha
  **medido**: con 4,7 kΩ el halo mide 15,4 de radio, con 1 kΩ 20,7 y con 100 Ω
  32. La sonda falla si deja de depender de la corriente.
- Marca por la **hoja de datos**, que es lo que el Simulador puede medir. El ERC
  del Traductor sigue como estaba: llevarle los valores medidos es otra tarea.

Pruebas: `tests/limits.test.js` (12) y `tools/t-brillo.cjs` (12).

## 27 de octubre de 2026 · selector de placa (plan 06 · N-07)

La barra del IDE de Arduino tiene un selector **Placa** con **Uno, ESP32 y
Pico**. El compilador y el motor ya los distinguían desde hace meses; lo que no
había era forma de elegir: toda pieza nacía siendo un Uno.

- Al cambiar de placa, la elección se guarda **en la pieza**, como el sketch, así
  que viaja con el montaje al guardarlo y al abrirlo.
- El mismo sketch se recompila con las constantes de esa placa, y si estaba
  corriendo se vuelve a subir solo, para que el cambio se vea en el acto.
- La consola dice qué placa es: MCU, tensión, reloj y niveles de ADC. Y **la RAM
  que compara es la suya** (2 KB, 320 KB o 264 KB); antes decía siempre «de
  2048», también cuando compilabas para un ESP32.
- **Un aviso que importa**: la pieza dibujada es la del Uno y saca 20 patas de
  propósito general. En un ESP32 hay GPIO por encima de la 19, pero no están en
  el dibujo; sin este corte, `GPIO 21` habría ido a parar a la pata 22 de la
  pieza, que es **GND**. Ahora no se escribe y se dice por qué.

Pruebas: `tests/arduino-placa.test.js` (12) y `tools/t-placa.cjs` (17), que
monta un LED, elige ESP32, sube un blink y **lo ve parpadear** en el 2D.

**Lo que falta de N-07**: dibujar el ESP32 y la Pico en el 2D y el 3D. Hoy la
pieza se llama «UNO» aunque por dentro sea otra placa.

## 27 de octubre de 2026 · el sitio publicado se quedaba sin JavaScript

**Esto fue un fallo grave y en producción.** Desde cualquier ordenador que no
tuviera la web en la caché, no se podía entrar: ni «Entrar» ni «Seguir sin
cuenta» hacían nada. Desde el móvil sí funcionaba, porque servía el JavaScript
viejo de la caché del service worker.

La causa: `js/versions.js` y `js/lessons.js` **existían en el disco pero nunca
se confirmaron en git**. Vercel compila desde el repositorio, así que publicó
las páginas sin ellos. Un `import` que recibe un 404 no rompe sólo ese archivo:
**deja la página entera sin JavaScript**, porque el módulo de la página no llega
a ejecutarse. Sin ese script no había listener en los botones ni marca de
puerta, y `js/gate.js` devolvía a `login.html` una y otra vez.

Lo mismo pasaba con `js/parts/catalog.js` y `catalog.json` (Simulador y ERC),
con `api/_lib/jwt.js` (el bot daba 500) y con las cinco islas que aún no carga
ninguna página. Se confirmaron los trece archivos.

Y para que no vuelva a pasar, tres defensas:

- **`tools/imports.cjs`** recorre el grafo real de cada página —script, hoja,
  `import`, `import()` y los `require` de `api/`, resolviendo el `importmap` de
  three— y `tests/imports.test.js` comprueba que no falte ninguno **y que cada
  uno esté en git**, que es justo lo que falló.
- **`tools/build-deploy.js`** hace la misma comprobación sobre `dist/` y **falla
  el despliegue** en vez de publicar páginas muertas.
- **La puerta ya no puede encerrar a nadie**: «Seguir sin cuenta» pone su marca
  desde un script clásico que no depende de ningún módulo, y `js/gate.js` cuenta
  los rebotes de la pestaña y a la tercera deja pasar.

Pruebas: `tests/imports.test.js` (5) y `tools/t-puerta-rota.cjs` (9, corta los
módulos a propósito y comprueba que se entra igual).

## 27 de octubre de 2026 · la ficha de la pieza (plan 03 · S3)

Al seleccionar una pieza en el Simulador, su panel enseña ahora la hoja de
datos: el nombre, los límites en corto y la nota de para qué sirve.

- **Y avisa cuando te pasas.** Debajo de las medidas sale el aviso, con la
  cifra en su unidad: «Resistencia de 1/4 W: disipa 1,1 W, más que los 250 mW
  que aguanta». Aviso al pasar de lo recomendado y **error** al pasar del
  máximo absoluto.
- **El comprobador de diseño también la usa**: código nuevo `V_SUPPLY`, que
  compara la tensión de la fuente con lo que aguanta la pieza. El caso que
  caza: un 74HC alimentado con 9 V, cuando aguanta 6.
- Los 16 límites salen de `js/parts/catalog.json`, que ya estaba escrito y no
  lo usaba nadie.

Pruebas: `tests/catalog.test.js` (17) y `tools/t-ficha.cjs` (9).

**Lo que el comprobador todavía no mira son las corrientes** —«un LED con
20 mA»—: no resuelve el circuito, sólo lo lee. Para eso hay que llevarle los
valores medidos.

## 27 de octubre de 2026 · lecciones guiadas (plan 06 · N-13)

Una lección es un circuito que se recorre en varios entornos, con un paso a
paso. La primera es **la ley de Ohm**: se ve el divisor en Análisis, se mide en
el Simulador y se monta en la protoboard.

- **En la portada**, una tarjeta por lección con sus pasos, los minutos y por
  dónde vas. El botón dice «Empezar», «Continuar» o «Repetir».
- **En los entornos**, una barra abajo con «Paso 2 de 3», qué hay que mirar y
  Anterior / Siguiente / Terminar. Se cierra con la ×.
- **El progreso se guarda** en el navegador: al volver a la portada la tarjeta
  sabe en qué paso te quedaste.

Dos cosas que hubo que resolver por el camino:

- `circuitos.html` limpia la dirección con `history.replaceState` en cuanto
  consume su `?ejemplo=`, y se llevaba por delante `?leccion=` y `?paso=`. Ahora
  `js/gate.js` —el primer script de la página— guarda la query antes de que
  nadie la toque.
- La tarjeta enseñaba el paso **siguiente** en vez del actual: «Continuar» ahora
  devuelve a donde estabas.

Pruebas: `tests/lessons.test.js` (12) y `tools/t-lessons.cjs` (13), que recorre
la lección desde la portada y comprueba que el progreso se recuerda al volver.

## 27 de octubre de 2026 · exportar a Wokwi (plan 06 · N-18)

«Exportar esquema» tiene una opción más: **Wokwi (diagram.json)**. Descarga el
circuito convertido a la pieza que Wokwi entiende, para seguir simulando allí.

- Una pieza por componente que Wokwi conoce (resistencia, LED, pulsador,
  potenciómetro, zumbador, Arduino Uno) y una conexión por red, con el color de
  la red.
- **Lo que Wokwi no tiene no se inventa**: se deja fuera y se avisa con cuántas
  piezas. Si se pusiera un nombre que no carga, el archivo no abriría y no se
  sabría por qué.
- **El límite, dicho claro**: la **fuente de tensión** no tiene equivalente en
  Wokwi, así que el circuito exportado lleva piezas y cables pero la
  alimentación hay que ponerla a mano allí. Preferimos decirlo a fingir que el
  circuito está completo.

Pruebas: `tests/wokwi.test.js` (8) y `tools/t-wokwi.cjs` (6), que recorre el
camino entero —menú, diálogo, descarga— y comprueba que el archivo es un
diagrama de Wokwi de verdad.

## 27 de octubre de 2026 · versiones del proyecto (plan 06 · N-11)

Para poder volver atrás. Antes de esto, cambiar el circuito era irreversible:
no había más que el deshacer de la sesión.

- **Grupo «Versiones» en el engranaje**, sólo en las páginas que tienen un
  proyecto abierto (esquema, 2D, 3D, simulador y digital). En la portada y en el
  login no aparece, porque no hay nada que fotografiar.
- **«Guardar versión»** deja una foto del proyecto con su fecha. La lista las
  enseña de la más nueva a la más vieja, **«Volver»** devuelve el proyecto a como
  estaba y la **×** la borra. Como mucho 20 por tipo; al pasar, se va la más
  antigua.
- Volver a una versión escribe el proyecto y recarga, por el mismo camino que
  abrir un proyecto (`applyProject`): no hay dos maneras de cargar que se puedan
  desincronizar.
- Todo vive en el navegador (`wireboard.versions.v1`): no hace falta cuenta.

Pruebas: `tests/versions.test.js` (9) y `tools/t-versions.cjs` (9), que guarda,
rompe el montaje, vuelve a la versión y comprueba que el montaje está como
estaba **después de recargar**.

## 27 de octubre de 2026 · depurador del sketch (plan 08 · C-06)

Se puede parar un sketch de Arduino, avanzar sentencia a sentencia y ver cómo
cambian sus variables. Es lo que Wokwi cobra y lo que hace falta para entender
por qué un `if` no entra.

- **«Pausa», «Paso» y «Continuar»** en una barra encima del código, y se apagan
  solos cuando no sirven.
- **Puntos de ruptura** con un clic en la canaleta, o **Ctrl+B** en la línea del
  cursor. La canaleta no recibe foco (es `aria-hidden`), así que el atajo no es
  un extra: sin él, los puntos de ruptura serían sólo de ratón.
- **La línea donde se para** se marca en la canaleta y en el código, con el
  color de acento y sin taparse con la marca del error de compilación.
- **Panel de variables**: pastillas con el nombre y el valor de cada global,
  refrescadas al parar y en cada paso.

Dos cosas que estaban mal y se han arreglado de paso:

- El compilador **nunca emitía `$globals`**, así que `mcu.globals()` devolvía
  `null` siempre: el panel de variables no tenía de dónde leer. Ahora cada
  programa expone sus globales con nombre y valor.
- El IDE compilaba **sin `debug`**, y sin eso el compilador no emite `$ln()`:
  el motor de depuración estaba terminado y los puntos de ruptura no paraban
  nada. El IDE sube ahora con `debug: true`.

Pruebas: `tests/arduino-debug.test.js` (13) y `tools/t-debug.cjs` (15). La
primera comprueba además lo que el navegador no puede: que con `debug` el reloj
virtual avanza exactamente igual que sin él.

## 27 de octubre de 2026 · modo aula: se añadió y se retiró el mismo día

Se hizo entero —interruptor en el engranaje, tecla `F`, `?aula=1`, rótulos del
lienzo de 13 a 17 px y el asistente escondido— y el dueño lo mandó quitar al
verlo: «no hace absolutamente nada productivo». Se **borró**, no se dejó
apagado: el módulo, sus dos bloques de `css/shell.css`, cuatro claves de idioma,
la sonda `t-aula` y la sección IF-07 del plan 09. No queda código muerto.

Lo que costó, para que no se vuelva a proponer a ciegas: está en
`planes/ESTADO.md` §5. Las lecciones que sí valen se quedaron: el modo aula
destapó que **tres páginas** (`home.html`, `protoboard3d.html` y
`projects.html`) montan la tuerca sin pasar por `js/shell.js`, y eso es ahora
la regla 10 de `AGENTS.md`.
## 27 de octubre de 2026 · la puerta, de verdad la primera

El dueño abrió `breadwire-beta.vercel.app/home.html` y entró directo, sin ver la
pantalla de entrada. Tenía razón: en `vercel.json` sólo `/` estaba redirigido,
así que **cualquier enlace a una página concreta se saltaba la puerta entera**.

- **`js/gate.js`** (nuevo): script clásico en el `<head>` de las ocho páginas de
  la aplicación. Si alguien abre una sin haber pasado por la puerta, vuelve a
  `login.html?gate=1&next=<la página>`. Va en el `<head>` y no como módulo
  porque los módulos son diferidos: la portada se pintaría antes de saltar.
- **La marca vive en `sessionStorage`**, y eso es la decisión de fondo: la
  puerta es **el paso 1 de cada visita**, no un peaje que se recuerda para
  siempre. Antes, quien había pulsado «Seguir sin cuenta» una vez no la volvía a
  ver nunca. `breadwire.welcome.v1` (en `localStorage`) sigue siendo la marca de
  «ya te saludé»: sólo decide si la puerta saluda o va directa a la tarjeta.
- **`login.html`** no se aparta a la portada cuando llega con `gate=1` (sería un
  bucle) ni cuando la pestaña no ha pasado la puerta; y con `gate=1` **siempre
  enseña el saludo**, también a quien ya lo vio. Antes lo saltaba, y por eso
  refrescar dejaba al usuario en la tarjeta de entrar sin haber visto la
  bienvenida.
- **No se toca** `?embed=1` (una página insertada en otra web no puede pedir
  cuenta), ni las vueltas de entrar (`?code=`, `#access_token=`), ni
  `privacidad.html` y `condiciones.html`, que tienen que ser públicas.
- **`tools/_pw.cjs`** siembra la marca en cada contexto y cada pestaña: las
  sondas hacen de visitante que ya pasó la puerta. La que quiera probarla de
  verdad usa `pw.raw`. Sin esto, las 70 sondas aterrizaban en `login.html`.
- **`tools/t-gate.cjs`** (nuevo, 16 comprobaciones): sin marca lleva a la
  puerta, vuelve a la misma página con su query, saluda la primera vez, «Ahora
  no» deja entrar, la marca no cruza de pestaña, no hay bucle, y lo de
  `?embed=1` / `?code=` / legales no se toca.

Comprobado en el árbol y en `dist/`: `t-gate` 16 ok en los dos.

## 27 de octubre de 2026 · el login dice por qué falla

Sale de probar la puerta en el móvil: «No se pudo iniciar sesión. Inténtalo de
nuevo.» en las dos vías, con dos causas distintas que no tenían nada que ver.

- **`js/auth/session.js` · `otpMessage()`**: el error del SDK ya no se aplasta
  en una sola frase. **429 `over_email_send_rate_limit`** → «Se han pedido
  demasiados enlaces seguidos…» (reintentar no arregla nada, así que decirlo
  era lo peor que se podía hacer); proveedor apagado → «El acceso con correo
  está desactivado»; correo rechazado por el servidor → «Escribe un correo
  válido». Lo desconocido sigue cayendo en el mensaje genérico.
- Dos claves nuevas en `js/i18n.js` y `js/i18n-ja.js`, y una prueba con los
  cuatro casos (`tests/auth-session.test.js`).
- **`docs/CUENTA-Y-NUBE.md`**, nuevo: el camino de una entrada paso a paso, qué
  se pega en cada panel (Google Cloud, Supabase, Vercel) y las averías con su
  síntoma exacto, incluido el comando de `curl` que dice qué `client_id` está
  mandando Supabase.

Lo que **no** cambia la app: el `invalid_client` de Google no se arregla desde
el código. El `client_id` y el `secret` viven en el panel de Supabase, y es
Supabase quien habla con Google.

## Documentación — 27 de octubre de 2026 · el proyecto, documentado hasta hoy

No cambia ni una línea de la aplicación: cambia lo que se sabe de ella. Los
planes llevaban dos días contradiciéndose entre sí y con el código (uno daba la
misma tarea como hecha y como no hecha en dos tablas del mismo fichero), así que
se midió todo otra vez contra el disco y se reescribió el mapa.

- **`planes/ESTADO.md` es nuevo y es la referencia**: cifras medidas hoy (§0),
  todo lo implementado con la prueba que lo demuestra (§1), los **13 módulos
  escritos que ninguna página carga** con sus líneas y lo que les falta (§2), lo
  que queda separado en «depende de ti» y «se puede hacer ya» (§3), los errores
  y deudas conocidas (§4) y los planes cerrados (§5).
- **Se borraron tres planes** porque no les quedaba nada por hacer: `01` (login
  con Google), `02` (pendientes y prioridades) y `05` (urgentes). Lo que
  contenían y lo que sigue abierto de cada uno está en `ESTADO.md` §5.
- **Los planes `03` a `09` se recortaron a lo pendiente**: cada uno dice ahora
  qué tareas salieron (con enlace a su prueba) y conserva sólo el diseño de las
  que quedan. Fuera las tablas de estado duplicadas.
- **Correcciones que salieron al medir**: las plantillas son **22**, no 14
  (`08` decía las dos cosas); `C-09` está hecho; `C-01` era la misma tarea que
  `06 · N-12` y se quitó del plan 08; `IF-07` (modo aula) **sí tiene base**
  (`?aula=1`, `zoom: 1.12`, asistente escondido) y estaba mal como «sin
  empezar»; `C-06` (depurador) tiene **el motor entero escrito** en
  `runtime.js` —`step`, `setBreakpoints`, `globals`— sin una sola interfaz ni
  prueba que lo llame.
- **`AGENTS.md` al día**: 12 páginas (decía 11), `translator.js` 127 KB (decía
  111), fuera la línea de `js/inspector.js` (ese fichero ya no existe) y las
  referencias a los planes borrados.
- **`docs/PROYECTO.md` §9** deja de repetir un orden que ya era falso y apunta a
  `ESTADO.md`; `docs/FORMATO-PROYECTO.md` y `planes/VERIFICACION-2026-10-26.md`
  se marcan como lo que son (formato vivo / informe histórico).

## 1.0.0-beta.4 — 26 de octubre de 2026 (noche) · la puerta: bienvenida y «Entrar»

El sitio deja de recibir con la portada y recibe con una pantalla de
bienvenida. Es el primer paso de la monetización: la cuenta pasa de estar
escondida en el engranaje a ser lo primero que se ofrece.

- **Pantalla de bienvenida** (`login.html`): el pan de breadwire, «Bienvenido a
  breadwire», una frase que dice qué hace y **un solo botón grande: «Entrar»**.
  Debajo, discreto, «Seguir sin cuenta» — la app funciona entera sin cuenta y
  esconderlo sería una trampa.
- **Dos pasos en la misma tarjeta**: el saludo y, al pulsar «Entrar», las dos
  formas de entrar (Google y enlace mágico), con «Volver» para regresar. Quien
  llega con `?next=` —el enlace del engranaje— se salta el saludo, porque ya
  dijo que venía a entrar.
- **`/` ahora lleva a `login.html`** (`vercel.json` y el guion de `index.html`
  para los demás hostings). Para que esto no sea un peaje en cada visita, la
  bienvenida se enseña **una vez**: al pulsar «Seguir sin cuenta» o al detectar
  una sesión se apunta `breadwire.welcome.v1` y, con esa marca, la página se
  aparta antes del primer pintado. Con `?next=` nunca se aparta.
- **«Entrar» en la cabecera de la portada**: un cuarto icono, en el acento, que
  nace oculto y sólo aparece si hay nube configurada y no hay sesión. Sin nube
  no hay a dónde entrar y el enlace sobraría.
- **El botón principal se pinta como la pastilla del engranaje** —fondo casi
  negro y el texto en el acento—, y no relleno de acento con `--on-accent`
  encima: medido en los doce temas, ese par no llega al mínimo AA de texto
  normal en siete (workbuddy 2,28; midnight 2,72; ivory 3,12; sepia 3,79;
  light 3,91; japan 3,95; deepseek 4,33).
- **Cinco claves nuevas** en los tres idiomas: «Bienvenido a breadwire», la
  frase de qué hace, «Entrar», «Volver» y el ejemplo del campo de correo (era
  `placeholder`, y sin clave se quedaba en «tu@correo.com» con la interfaz en
  inglés). `i18n.test.js` 9 ok.

## 1.0.0-beta.3 — 26 de octubre de 2026 (tarde) · planes 05–09 cerrados

Lo que quedaba por hacer **desde el código** de los planes 05 a 09, con su
prueba. Lo que sigue abierto son cuentas, copias y publicación (U-01, U-02,
U-04) y tres tareas grandes de escalabilidad (E-01, E-06, E-07).

- **Retos con corrección automática** (N-01): diez retos con enunciado, nivel y
  pistas en tres idiomas; la tabla de cada uno se recalcula desde su definición
  (el multiplexor estaba al revés y se corrigió), la barra del reto corrige fila
  a fila y las pruebas ya no son circulares: `challenge.test.js` 12 ok.
- **Compartir por enlace, sin nube** (N-10): el proyecto se comprime en
  `home.html#p=…`; se valida con el mismo `isProject` que un archivo y, si hay
  un proyecto guardado, **pregunta antes de pisarlo**. `share-url.test.js` 11 ok
  y `t-share` 8 ok (se abre en un navegador vacío y se cancela la sustitución).
- **Lista de la compra** (N-05): precios orientativos, margen (+2 resistencias,
  +1 LED), total y enlace de búsqueda por pieza; **moneda y tienda
  configurables** (pesos colombianos y MercadoLibre por defecto; euros y Amazon
  España con un clic, y se recuerda).
- **PWA instalable** (N-15): manifest, service worker, iconos y registro en las
  11 páginas. La `VERSION` del worker **la escribe el build** con un hash del
  contenido publicado: publicar cualquier cambio actualiza a quien ya la tiene
  instalada, sin editarla a mano.
- **«¿Por qué no funciona?»** (N-04): cinco preguntas guiadas sobre el circuito.
- **Vista «Sólo conexiones»** (C-08): un botón en la protoboard 2D oculta la
  placa y dibuja cada red como una estrella de un color con sus patas.
- **Cuatro fallos de la revisión, corregidos**: la tabla del reto del
  multiplexor; el enlace compartido que pisaba el proyecto sin avisar; el
  `sw.js` que servía JavaScript viejo tras publicar; los precios en euros y la
  búsqueda en Amazon España; y los tres textos de `privacidad.html` que no se
  traducían.
- **Herramientas**: las capturas de las sondas ya no se escriben en la raíz
  (van a `shots/`), `audit-dist` entiende el `sw.js` sellado y el build publica
  sin ofuscar (con aviso) si falta `javascript-obfuscator`.
- **Tres sondas que daban rojo sin motivo, arregladas**: `t-pwa` medía contra un
  servidor de una sesión anterior que seguía en el 3000 (el manifest salía como
  `application/octet-stream`); `t-empty` contaba el aviso de Chrome al abortar
  una transición de vista, y ahora ese aviso se filtra en un solo sitio
  (`tools/probe-noise.cjs`, compartido por cuatro sondas); y `t-easiest` esperaba
  60 s cuando el montaje fácil, con el traductor v10 verificando cada variante,
  llega a los 67,6 s —el tope sube a 150 s, con el motivo escrito al lado—.
  Ninguna de las tres era un fallo del programa, y las tres se comprobaron
  repitiéndolas. Además, el lanzador **ya no se fía** de un servidor que
  encuentre en el 3000: comprueba que sirva `.webmanifest` con su tipo y, si
  es de una sesión anterior, levanta el suyo en otro puerto sin matar nada.
- **El traductor, pieza por pieza** (26 oct, noche): dos suites y dos sondas
  nuevas que recorren **el catálogo entero**, que era lo que ninguna prueba
  hacía. `translator-coverage.test.js` (9 ok) coge cada uno de los **33 tipos**
  de `COMPONENT_SPECS` y exige que se coloque, que cada pata caiga en su hueco
  con su red y que `verify()` no encuentre nada, además de cruzar el plano con
  el motor; `translator-quality.test.js` (10 ok) mide si el montaje es **bueno**
  —el optimizador no empeora ningún circuito y gasta menos en 5 de 7— y que el
  mismo circuito dé siempre el mismo montaje. En Chrome, `t-models-all` dibuja
  los 27 tipos no-fuente en 2D y los monta en 3D (27/27 en las dos vistas, 28
  tipos con montaje propio) y `t-gear` abre la tuerca y los desplegables y
  pulsa cada botón: **78 botones vivos · 0 sin efecto** en las siete páginas
  del traductor, **44 · 0** en el digital, y la tarjeta del editor vacío
  completa en `t-empty` (12 ok).
- **Verificación de esta versión**: **73 suites · 1613 comprobaciones · 0
  fallos**, **68 sondas de Chrome** (más 2 de `dist/`), **11/11 páginas** sin errores,
  **`dist/` 226 ficheros · 0 fallos** y **16/16 capturas** visuales (con una
  rotura a propósito, 0/16). Los planes 05 a 09 llevan su sección «Estado
  verificado» con la evidencia tarea por tarea.

## 1.0.0-beta.2 — 26 de octubre de 2026 · **beta funcional y verificada**

La versión que se puede enseñar y publicar. Los tres entornos hacen lo que dicen
que hacen, cada función está probada y el árbol no tiene nada que la aplicación
no use. Lo que cambia respecto a `1.0.0-beta.1`, de lo más reciente a lo más
viejo:

- **Verificación funcional completa**: **62 suites · 1505 comprobaciones**, **57
  sondas de Chrome · 728 comprobaciones**, las **11 páginas** sin un error de
  consola y `dist/` idéntico al árbol. El informe está en
  `docs/VERIFICACION-2026-10-26.md` y el resumen en `docs/PROYECTO.md` §4.48.
- **Cuatro auditores nuevos** que repiten esa comprobación en un comando y
  sirven en CI: `audit-integrity.cjs`, `audit-catalog.cjs`, `audit-pages.cjs` y
  `audit-dist.cjs`. Salen con 1 si algo falla.
- **El árbol se queda en lo que la aplicación necesita**: de **11 GB a 28 MB**.
  Fuera el material de consulta, las copias y las capturas —movidos a una
  carpeta fuera del repositorio, no borrados— y fuera también las citas y los
  comentarios que hablaban de ese material. **El código hace exactamente lo
  mismo que hacía.**
- **«Acerca de» dice la versión.** `APP_VERSION`, en `js/digital/app.js`, es la
  única copia que hay en el código y la cabecera del diálogo la enseña.
- **Dos cuentas arregladas en los auditores**, que se contradecían a sí mismos:
  el de integridad decía «149 / 152» y listaba 4 módulos inalcanzables (ahora
  148 y 4, que cuadra), y el de catálogo daba por huérfana la única clave del
  diccionario que lleva una barra invertida, porque en el fuente va doblada.
- **Documentación al día**: `docs/PROYECTO.md` (§4.48 nuevo, §7 con las 62
  suites línea a línea, §8 y §9 reescritos para la beta), `AGENTS.md`,
  `planes/00-LEEME.md` y este archivo.

## Verificación funcional completa y cuatro auditores nuevos — 26 de octubre de 2026

Prueba de que el programa entero sigue funcionando, función por función, más las
herramientas para volver a comprobarlo cuando haga falta. Informe completo en
`docs/VERIFICACION-2026-10-26.md`.

- **Cuatro auditores nuevos**, que salen con 1 si algo falla y sirven en CI:
  `audit-integrity.cjs` (resuelve los 417 `import` y los 980 símbolos que se
  importan, más 70 referencias de HTML y 105 rutas citadas),
  `audit-catalog.cjs` (coloca y simula las **119 piezas**, revisa las **69
  entradas de menú** y las **1848 claves** de los dos diccionarios),
  `audit-pages.cjs` (las **11 páginas** en Chrome, con consola limpia y sin un
  solo 404) y `audit-dist.cjs` (`dist/` byte a byte contra el árbol).
- **Cero fallos en las seis capas**: integridad estática, alcanzabilidad,
  cobertura de funciones, 62 suites, 57 sondas y paridad del paquete.
- **Seis citas a manuales concretas, uniformadas.** Quedaban en `gates.js`,
  `schematic.js`, `examples.js` y `format.js`; ahora dicen lo mismo que el resto
  del árbol —la formulación y la hoja de datos—. Sólo comentarios.
- **La última roja de las sondas era un aviso del navegador — corregido.**
  `t-account` fallaba una comprobación de cada siete vueltas («sin errores de
  consola») y el lanzador escondía el motivo. Con salida completa salió: *«
  Transition was aborted because of invalid state. ViewTransition opt-in
  disabled»*, que es Chrome avisando de que una navegación interrumpió la
  animación de `@view-transition` de `theme.css`. No había ninguna excepción de
  la aplicación detrás. Se filtra ese mensaje exacto (no «cualquier cosa con
  Transition») y se cambian dos esperas fijas de la sonda por esperas al
  elemento. **Antes: 1 fallo de 7 vueltas. Después: 0 de 12.**
- **Un hallazgo, sin tocar**: `js/digital/{netlist,schematic,sim,translate}.js`
  son 714 líneas que ninguna página carga (los usa `translate.js`, al que no
  importa nadie del programa). Sus suites pasan, pero no forman parte de ningún
  entorno. Borrarlos es decisión del dueño: se irían también dos suites.

## El árbol se queda en lo que la aplicación necesita — 25 de octubre de 2026

Tercera pasada de limpieza, la que deja el repositorio en lo que hace falta para
compilar, probar y publicar. **El árbol pasa de 11 GB a 26 MB.** No cambia una
línea de lógica.

- **Fuera del árbol lo que no usa ningún módulo**: el material de consulta
  (11 GB), las copias fechadas, el medidor de desfase, las capturas de las
  sondas (59 MB, que se rehacen al correrlas), los `tmp-*` de la raíz y los
  vectores de chips que se bajan aparte. Nada se borró: todo está en una carpeta
  hermana al repositorio.
- **Fuera también la documentación que los citaba.** `AGENTS.md`, `docs/`,
  `planes/` y este CHANGELOG hablan ahora de lo que hay, no de lo que había:
  desaparecen las menciones a la carpeta de consulta, a material de otros
  programas, a licencias ajenas y al árbol de un binario. Cero código tocado.
- **La palabra «constructor» sale de los comentarios** (26 sitios: CSS, vistas
  2D/3D, netlist, exportación, sondas y pruebas). Donde decía «constructor» dice
  «montaje» o «editor», que es lo que hace el código. Los `constructor()` de
  clase y los de `vendor/` se quedan: son JavaScript legítimo.
- **Un texto de interfaz, reescrito en los tres idiomas**: el aviso de la
  biblioteca de complementos ya no explica nada del formato de fuera; dice con
  qué trabaja el entorno.
- **`.gitignore` al día**: sin la línea del material de consulta; y
  `tests/fixtures/` deja de ignorarse entero —sólo se ignora el volcado que se
  baja aparte—, con lo que el fixture que sí usan las pruebas puede versionarse.

Verificado: **62/62 suites · 1505 ok · 0 fallos**, **sondas de Chrome: 57 en
verde** (la tanda completa dio 56/57 porque `t-account` falló una vez —el
intermitente de siempre— y pasó sola después: 35/35), `dist/` regenerado y
**barrido final vacío** de todos los nombres retirados, tanto en las fuentes
como en el paquete. (Una comprobación menos que la vez anterior: `datasheet`
pasa de 19 a 18 porque ya no está el volcado externo que cotejaba 101 piezas.)

## Fuera también el material externo del entorno digital — 25 de octubre de 2026

Segunda pasada de la limpieza anterior, ahora con el material de fuera que
citaba el entorno digital. **El programa queda igual de funcional**: lo que se
reescribió son comentarios, cadenas visibles y documentación, y los tres
módulos que llevaban el nombre en el fichero se han renombrado, no borrado.

- **Módulos renombrados con `git mv` y sin tocar la lógica**: la tabla de los
  cinco menús (`menu-tree.js`) y los dos catálogos de complementos
  (`catalog-extra.js` y `catalog-extra2.js`). Sus exportaciones se llaman ya
  por lo que hacen (`MENUS`, `EXTRA_CHIPS`).
- **Cuatro suites y cuatro sondas, renombradas**: `menu-tree`, `parity-attrs`,
  `ttl-extra`, `t-menu-parity`. Mismas comprobaciones.
- **Cadenas visibles reescritas** en los tres idiomas: la ayuda de la paleta, el
  título del 7476, el aviso del RC del 74123, el grupo «Complementos» de la
  paleta, la biblioteca de complementos del menú Proyecto y el epígrafe del
  «Acerca de». El diccionario queda **sin claves huérfanas** (se borraron dos
  que ya no pedía nadie) y `tests/i18n.test.js` sigue en verde.
- **Dos pruebas dejan de leer material de fuera**: `tests/parity.test.js`
  lleva ahora la tabla de la familia 74LS dentro (69 códigos con sus patas) y
  `tests/menu-tree.test.js` fija la lista de ids de los cinco menús. Corren en
  cualquier máquina, sin carpetas al lado, y avisan igual si algo se mueve.
- **La cobertura de la biblioteca se reescribe como lo que es** —la biblioteca
  del entorno digital, pieza por pieza— en `docs/BIBLIOTECA-DIGITAL.md`, con
  las cifras de hoy (119 piezas). **El inventario de lo que faltaba se
  retira**: no falta nada, y lo que queda por decidir vive en
  `js/digital/menu-tree.js` y en `docs/PROYECTO.md`.
- **También fuera las citas a otro programa**: los comentarios que nombraban
  clases y ficheros ajenos cuentan ahora el dato que hacía falta —la hoja de
  datos de la serie, el patillaje, la fórmula del pulso—. Cero cambios de
  lógica: son comentarios.
- **El material de consulta sale del árbol** (misma carpeta externa que la vez
  anterior) y `.gitignore` ya no lo nombra.

Verificado: **62/62 suites · 1506 ok · 0 fallos** (539 s), **57/57 sondas de
Chrome · 724 comprobaciones** (879 s) y `dist/` regenerado y revisado. Una
búsqueda del nombre viejo sobre el árbol: **cero**.

## Sin material externo — 25 de octubre de 2026

Se va del árbol y de la documentación todo lo que citaba material de fuera del
proyecto. **No cambia una línea de lógica**: lo que se reescribió son
comentarios y documentación.

- **Los comentarios** de `js/digital/` (3D, 2D, osciloscopio, laboratorio y
  Arduino), `css/digital.css` y los diccionarios cuentan ahora **qué hace** el
  código y por qué, sin nombrar de dónde salió. 55 bloques reescritos.
- **Un documento de inventario obsoleto, fuera**, y reescritas las secciones
  §4.18, §4.28–4.30, §4.39, §4.44 y §4.45 de `docs/PROYECTO.md`, la tabla de
  deuda (§8), el cierre (§9), `AGENTS.md`, los planes y este CHANGELOG.
- **Las sondas del montaje cambian de nombre**: `t-mount-2d.cjs` (**25**) y
  `t-mount-3d.cjs` (**29**). Mismas comprobaciones, mismas capturas
  (`bw-mount-*`).
- **El material descomprimido (3,1 GB) sale del árbol** y `.gitignore` ya no lo
  nombra. La paleta del montaje pasa a `--bread-miga`: es el color de la miga
  del pan de la marca.

Verificado: **62/62 suites · 1505 ok · 0 fallos** (502 s), **57/57 sondas de
Chrome · 724 comprobaciones** (865 s) y `dist/` regenerado, sin restos.

## 1.0.0-beta.1 — 25 de octubre de 2026 · **beta definitiva**

La primera beta que se puede enseñar entera: el traductor está cerrado y
verificado, y los otros dos entornos (simulador analógico y digitales) están
en beta declarada. Lo que queda pendiente es de cuentas y de infraestructura
—claves del asistente, remoto de git, dominio—, no de código de la aplicación.

### Traductor (el producto)

- **Traductor v10.** Rieles por placa (`railNodeId`), cableado con la
  distancia física real en dos pasadas (vuelo de pájaro y camino real, se
  queda el mejor), reparación de la pieza que no cabe, y densidad medida
  placa a placa. Medido contra v9 en 60 casos con un comprobador físico
  independiente: **nunca peor**, y 1–4 % menos cable.
- **Mando de densidad con sentido.** El 10 % es el montaje compacto (valor de
  serie) y cada paso separa más hasta llenar la placa al 95 %. Las
  configuraciones guardadas con el mando viejo migran solas (60 % → 10 %);
  por encima del 60 % el significado no cambió y se respeta.
- **El Worker ya no pierde el primer pedido** (`onmessage` antes del
  `import()`), y si falla se traduce en línea.
- **Comprobador físico independiente** (`tests/helpers/physical-check.js`):
  une los agujeros por tiras y rieles, sin mirar nada de lo que calcula el
  traductor, y comprueba huecos repetidos, cortos y patas en dos placas.

### Protoboard 3D

- **El cable entra en el hueco a plomo.** Antes el último tramo caía en
  diagonal y el tubo quedaba tangente a la cara de la placa: parecía
  atravesarla. Ahora baja en vertical hasta `PLUG_Y` y el resto del cable
  vuela a `REST_Y`.
- **Las etiquetas de referencia ya no son obstáculo.** La caja de la pieza
  se mide sólo con mallas: el `Sprite` del nombre metía 20 unidades de más y
  el cable saltaba por encima de la nada (máximo 25,3 → 17,7).

### Asistente que construye circuitos (plan 04)

- Panel de chat en las tres páginas de trabajo (`Ctrl+K`), con siete
  intenciones: `digital_table`, `digital_expr`, `analog`, `arduino`, `edit`,
  `explain`, `refuse`.
- **La IA propone; breadwire comprueba**: validador propio, ERC, traductor y
  compilador antes de enseñar nada; hasta tres intentos con los errores
  concretos de vuelta al modelo.
- **Aplicar con deshacer**: se dibuja el netlist, se comprueba con el
  `analyze()` del editor que el dibujo da exactamente esas redes y se aplica
  con `commit()`; `Ctrl+Z` revierte la aplicación entera.
- **El diff de una edición va en color**: lo que entra en verde, lo que sale
  en rojo, lo que cambia en ámbar.
- **El proxy tiene la clave, no el navegador**: `/api/bot` elige proveedor
  (Gemini, Groq de reserva, endpoint compatible con OpenAI), limita por IP,
  cachea y responde 503 sin claves en vez de fallar en silencio.
- **Banco de evaluación de 60 peticiones** con criterios verificables
  (`tools/bot-eval.mjs`): 50/60 válidas a la primera y 60/60 tras
  correcciones con el proveedor de mentira.

### Interfaz

- **Cuarta puerta en la portada: «Plantillas»**, con su CSS y sus iconos al
  tamaño de las demás (el icono suelto se estiraba a 332 px y ninguna prueba
  del DOM lo veía; ahora se mide lo que se pinta).
- **Fuera el grupo «Proyecto» del engranaje** (a petición del dueño): el
  proyecto se guarda en la nube desde «Mis proyectos». Se retiraron
  `js/project-file.js` y su sonda.

### Repositorio

- **Fuera 155 MB de material de consulta.** No formaba parte de la aplicación
  ni de `dist/`; sólo estaba ahí como consulta.
- **Las pruebas que dependían de ese material se reescribieron.** Donde
  comparaban contra un volcado externo, ahora comprueban el catálogo contra sí
  mismo y contra la hoja de datos: `catalog-chips.test.js` (29), `parity` (11),
  `catalog-all` (9), `chip-symbols` (19), `clock` (5) y `datasheet` (19), todas
  en verde. La cobertura fina de patillaje sigue donde estaba.
- **La documentación describe cómo funciona, no de dónde salió.** Los
  comentarios de `catalog*.js`, `datasheet.js`, `engine.js`, `pinmap.js` y los
  documentos que los citaban hablan del comportamiento y del datasheet de la
  serie 74LS, que es lo que hace falta para tocar el código.

### Documentación

- Cinco planes nuevos: `05-urgentes`, `06-que-anadir`, `07-escalabilidad`,
  `08-competencia` y `09-interfaces`, con su orden de ejecución en
  `planes/00-LEEME.md`.
- `docs/PROYECTO.md` al día y **sin números de sección repetidos**: el
  osciloscopio, el gizmo, las tiras y el cable del 3D pasan a §4.44–§4.47.

### Verificación de esta versión

```bash
node tools/test.js              # 62/62 suites · 1505 comprobaciones · 0 fallos
node tools/test.js --fast       # 60/60 suites · 1497 comprobaciones · 0 fallos
node tools/run-probes.cjs       # 57/57 sondas de Chrome · 724 comprobaciones
node tools/dup-report.cjs --check
```

- `translator` 36 · `translator-v10` 13 · `bot` 69 · `bot-eval` 8 · `modules`
  y `multiboard` en verde.
- `dist/` regenerado con `node tools/build-deploy.js --keep`.

### Pendiente (no es código de la aplicación)

- **Claves del asistente**: `GEMINI_API_KEY` y/o `GROQ_API_KEY` para medir el
  umbral del 90 % con un modelo de verdad.
- **Remoto de git**: el repositorio existe en local; crear el remoto y
  `git push` necesitan la cuenta del dueño.
- Plan 01: dos valores en `js/auth/config.js`, el SQL y el dominio.
- Fase 3 del asistente: WebLLM sin conexión, límites por usuario con Supabase
  y proyectos secuenciales.
