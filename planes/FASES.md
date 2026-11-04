# Fases de cierre de breadwire

Este documento **no sustituye** a `PLAN.md` ni a `PLAN-VERIFICACION.md`: esos
mandan en qué se construye y en cómo se demuestra. Aquí sólo está el **orden de
trabajo** con el que se cierran, para que ninguna sesión empiece sin saber cuál
es la siguiente tarea y cuál es la puerta que tiene que cruzar.

## Regla que no se toca

Ninguna fase se abre hasta que la anterior tiene **su puerta verde**, y ninguna
optimización se hace antes de que lo optimizado esté verificado. Optimizar
código que aún no está probado es la forma más rápida de romper lo que
funciona; borrar el mapa antes de llegar deja el trabajo sin comprobante.

## Fase 1 · Veracidad contra los libros (en curso)

**Qué.** Cada algoritmo se comprueba contra ejercicios resueltos reales, no
contra la cuenta que hicimos nosotros.

**Cómo se hace** (el procedimiento ya está montado y funciona):

1. `python` + PyMuPDF sobre el PDF de `libros/` (el CLI del equipo no arranca).
2. Se extrae el texto y **se rasteriza la página**, porque la topología está en
   la figura y el texto no la da.
3. Se mira la figura, se monta el circuito en el motor y se comparan los
   números **uno a uno**: magnitud, fase y signo.
4. La prueba queda con el libro, el ejemplo y la página; **nunca** con prosa del
   libro.

**Hecho hoy:** 11 casos — 2.1, 4.3, 4.11, 4.16, 7.2, 9.9, 9.10, 11.3, 11.5,
12.2 y 14.7 de Sadiku 5ª — más el pinout del 74LS151 y la suma del 74LS283
contra Floyd.

**Y el banco generado** (`banco-generado.test.js`, V5.15): 3 200 circuitos con
la respuesta calculada de antemano por la fórmula cerrada y semilla fija, más
las **131 072 sumas** de 8 bits del 74LS283 en cascada. Los libros dicen qué
es correcto; esto dice cuántas veces se cumple.

**Lo que falta:** desfase en RLC en serie con carga, más tablas de función de
integrados además del 74LS151 y del 74LS283, y seguir sumando ejercicios
resueltos. El objetivo es que cualquier circuito que el usuario dibuje pueda
medirse y verificarse.

**Puerta.** Cada caso nuevo muerde (se comprueba cambiando un valor) y la
batería sigue en verde.

## Fase 2 · Terminar V7 (líneas sin cubrir)

**Qué.** Los 190 módulos, línea a línea: cubierta, borrada por muerta o
justificada en `tools/lines-allow.json`.

**Estado.** `runtime.js` 175→117, `circuit.js` 177→115, `sim/scope.js` 218→40,
`help.js` 198→17, `account-data.js` 175→36, `persistence.js` 172→16,
`plotter.js` 107→5, `digital/export-files.js` 143→0. Quedan decenas de
ficheros.

**La medida ya es la del plan.** Desde V7.04 se miden **las dos** coberturas
—las suites de Node y las sondas de Chrome— y se funden, que es lo que pide
§3.1. Antes sólo se medía Node, y como la interfaz vive en el navegador,
figuraba entera como código que nadie ejecuta: el porcentaje medía el
instrumento. **La medida, cerrada** (119 sondas con datos y la suite completa):
**50 721/67 151 líneas (75,5 %) · 16 376 sin explicar**, y quedan 3 ficheros sin datos. El universo casi se duplica respecto de
las 39 138 que se venían midiendo, porque entra el código que sólo corre en el
navegador: `js/digital/app.js` (3 128 huérfanas), `view3d.js` (1 449),
`translator.js` (1 068), `schematic-editor.js` (790), `circuitos/app.js` (769).

**Lo siguiente:** atacar los cinco grandes por orden de tamaño.
La medida ya no es el cuello de botella; el trabajo es código.

**Criterio de la línea** (decidido, no es un accidente): de una línea manda el
rango más pequeño que la contiene y se toma su cuenta, así que una línea que
sólo lleva una rama no tomada cuenta como no ejecutada. Es la lectura
conservadora: el número nunca es optimista.

**Puerta.** `cover-lines` sin líneas sin explicar y la batería completa en
verde.

## Fase 3 · V9: documentación y 1.0

**Qué.** El parte final, `CHANGELOG`, `ESTADO` y los documentos de `docs/` al
día; versión 1.0.

**Puerta.** Anexo N entero.

## Fase 4 · Limpieza

**Qué.** Borrar los planes ya cumplidos, los documentos de fases cerradas y lo
que quedó verificado y ya no hace falta. **Antes no**: son el mapa.

## Fase 1 bis · F1.17: exportar en los cuatro entornos (cerrada salvo la foto 3D)

**Qué.** Que los cuatro entornos entreguen **esquema, montaje y tabla** con el
mismo criterio (D-19): SVG autónomo, PNG ×2, CSV con BOM y CRLF, PDF de tres
páginas, nombres estables y una sonda por entorno que pulse el botón y abra el
archivo.

**Hecho (4 nov 2026).** El diálogo es **uno** y el mismo en los cuatro:
`js/export/dialogo.js` —tres casillas y «Todo en un PDF»— con
`planDeExportacion` (puro, en `js/export/hoja.js`) decidiendo qué archivos
salen y en qué orden. Cada entorno sólo aporta de dónde sale cada cosa. Antes
había cuatro maneras distintas: siete opciones en el Traductor, seis botones
sueltos en Digitales, cuatro en el Simulador y cuatro en Análisis.

| entorno | esquema | montaje | tabla |
| --- | --- | --- | --- |
| Traductor | el circuito (SVG) | la placa 2D (PNG ×2) | conexiones + BOM |
| Digitales | el esquema | la placa del laboratorio | tabla de verdad |
| Simulador | el esquema | la placa en 2D | medidas por elemento |
| Análisis | el esquema | la vista con sus nodos | V, I, Z y fase |

Tres cosas que sólo aparecieron al medir:

1. El «Montaje» del Traductor **exportaba el lienzo del esquema**: dos veces el
   mismo dibujo con dos nombres. Ahora monta la placa 2D (`renderBoardPreview`
   y el CSS de esa otra página, que si no sale sin colores).
2. La vista con sus nodos de Análisis (`js/circuitos/vista-nodos.js`) etiqueta
   cada nodo con su tensión; sin eso el «montaje» habría sido el esquema otra
   vez. La geometría de la pata se gira con la pieza, y eso se prueba en Node.
3. La tabla de Análisis no llevaba impedancia: D-19 pide «V, I, Z y fase».
   Se añaden `|Z| (Ω)` y `fase Z (°)` **al final**, para no mover las columnas
   que ya leía una hoja de cálculo guardada.

**Lo que queda, declarado con su motivo (no es un pendiente olvidado):**

- **La foto 3D.** En el Traductor el 3D vive en `protoboard3d.html`, otra
  página con su propio `WebGLRenderer`; sacarlo desde `index.html` pide un
  iframe con protocolo de mensajes. En el Simulador el lienzo 3D **sólo tiene
  tamaño cuando su pestaña está abierta**, así que una foto tomada desde el
  diálogo saldría en blanco. Los dos exportan la placa 2D, que es el montaje
  que se imprime; la foto 3D queda para cuando haya una forma de pintarla sin
  abrir la vista.

**Puerta.** Una sonda por entorno que **abra el archivo descargado**, no que
compruebe que el botón existe.
**Puerta.** Una sonda por entorno que **abra el archivo descargado**, no que
compruebe que el botón existe.

## Fase 5 · Rendimiento, con medida

**Qué.** Fluidez de las vistas 3D y de la interfaz, sin quitar nada.

**Cómo.** Siempre igual: **medir** (`perf.test.js`: 100 piezas < 2 000 ms,
20 < 300 ms; `density.test.js`), **un** cambio, **volver a medir**. Nunca dos
cambios a la vez, porque entonces no se sabe cuál movió el número.

**Medido hoy, con la máquina en reposo** (`tests/perf.test.js`, 5 ok):

| piezas | placa | tiempo | tope |
| --- | --- | --- | --- |
| 5 | 1 × 1 | 87 ms | — |
| 20 | 1 × 1 | 131 ms | 300 ms |
| 40 | 1 × 2 | 276 ms | — |
| 80 | 2 × 2 | 856 ms | 2 000 ms |
| 100 | 2 × 2 | 1 188 ms | 2 000 ms |

**El 3D, medido aparte** (`t-perf-3d.cjs`, 40 integrados): **124,1 fps despierta** —el presupuesto es 60— y **9,6 fps en reposo** con tope 16, o sea que el ahorro de GPU sigue en pie. Tarjeta: Intel UHD (D3D11). **No hay nada que optimizar ahí**: el 3D va al doble del presupuesto, y tocarlo sería optimizar lo que ya está por delante de lo que se pide.

Hay un **40 % de margen** a 100 piezas. Ese es el número contra el que se
juzga cualquier cambio de fluidez: si un cambio en el 3D no mueve esto ni
rompe nada, se queda; si lo empeora, se revierte. **Todavía no se ha tocado
nada** — primero la medida, como manda la regla de arriba.

**Puerta.** Los umbrales se cumplen **con la máquina en reposo**, y ninguna
prueba se relaja para que pase.

## Fase 6 · El parte final

**Qué.** Qué está verificado, qué no y por qué. Ese día no se abre ninguna
tarea nueva.
