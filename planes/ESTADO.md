# Estado de breadwire

Fecha: **29 de octubre de 2026** · Versión **1.0.0-beta.5** · copia de trabajo:
**`D:readwirereadwire`** · publicada en
<https://breadwire-beta.vercel.app> (29 oct, con todo `master` subido a GitHub)

> **30 oct**: el plan es ahora el **plan definitivo de verificación** (`planes/PLAN.md`, fases F0–F9, que WorkBuddy ejecuta solo). Los números de tarea antiguos que cita este documento (`PLAN 0.1`, `2.3`, `D-9`…) son del plan archivado en `docs/historia/PLAN-hasta-2026-10-30.md`; su equivalencia está en el registro del plan nuevo.

>
> **4 nov · La medición con el navegador se corta a los 60 minutos, y por eso no hay cifra nueva hoy.** Se lanzó `cover-chrome --hasta=t-print` con `BW_COV=1`: **52 de 60 sondas** y una (`t-tres-pasos`) agotando su tiempo de 300 s. El tope interno de una hora cortó el resto, así que los rangos quedaban **a medias** —y una cifra a medias es peor que ninguna—: se **borró `.cov-chrome/rangos.json`** para que nadie mida con ella. El tope era una guarda pensada para una tanda de 35 min; hoy la tanda tarda el doble porque el perfilador frena cada página. Sube a **120 min** con su motivo escrito, y la próxima medición se hace en dos mitades con `--seguir --desde=`: la primera ya dejó su crudo en `.cov-chrome/crudo`, que es lo que se conserva.
> **4 nov · V7 · el número de hoy es pesimista para la interfaz, y hay que decirlo.** `cover-lines --full` funde dos fuentes: las suites de Node (medidas hoy) y las sondas de Chrome (`.cov-chrome`, del **3 nov**). En los **motores** el número es bueno —los cubren las suites—, pero en los módulos de **dibujo** (`js/protoboard/placements.js`: 243/544, 44,7 %) la mitad que falta la recorren las sondas, y esa mitad está con tres días de retraso. Por eso no se justifican 301 líneas de dibujo una por una en `lines-allow.json`: **lo que toca es volver a medir con el navegador**, `node tools/cover-chrome.cjs` (~90 min, con `BW_COV=1`), y entonces separar lo que de verdad no se ejecuta de lo que sólo está sin medir. Mientras eso no pase, la cifra de V7 se lee con esa fecha al lado.
> **4 nov · V7 · un caso límite más, y la comprobación de que NO era el que faltaba.** Se añade a `edge.test.js` una placa de **dos columnas** (batería, resistencia y LED) para forzar el recorrido en L de último recurso del router. El caso pasa y sube la suite a **33 ok**, pero la cobertura **no se movió**: 2 750 → **2 751** líneas en `translator.js` (89,1 %). O sea que el traductor no llega al L por ahí —coloca o descarta antes— y el bloque de 2 580 sigue sin dueño. **Se apunta el intento fallido**: el siguiente camino no es «una placa más pequeña», es leer qué condición devuelve `null` en `geoRoute` y montar el circuito que la cumpla.
> **4 nov · Una prueba intermitente, dicha en voz alta.** En la última pasada rápida, `solver.test.js` salió rojo (**170/171**) y **en solitario pasa (10 ok)**; la batería completa de la mañana también estaba en verde. El sospechoso es su comprobación de tiempo del transitorio (200 nodos · 2 000 pasos), que se mide con la máquina cargada. **No se baja el umbral** (la regla del 1 nov): se repite con la máquina en reposo y, si vuelve a caer, se mide y se anota el número. Queda apuntado para no confundirlo con una regresión de hoy.
> **4 nov · V9 · El manual de usuario, en `docs/manual/`: nueve capítulos en español y los mismos en inglés.** Faltaba lo que el plan llama F8.1 y no existía en ninguna forma: un capítulo por entorno (Traductor, Digitales, Simulador y Análisis), más la cuenta, la tuerca, los atajos y los formatos, con un índice que dice qué hay en cada uno. **No cuenta lo que la aplicación no hace**: cada capítulo termina con «lo que no hace» —el traductor no coloca fuera de la placa, el digital no simula retardos, el análisis no resuelve transitorios con condiciones iniciales— y la cuenta lleva su estado real (las clases, **sin verificar**, porque la migración sigue sin aplicar). Los atajos **no se copian de memoria**: salen de `docs/ATAJOS.md`, que es la lista que vigila `t-keys`, y se enlazan a ella. Los formatos salen de lo que entrega de verdad el diálogo único de F1.17 (nombres, BOM, CRLF, PDF de tres páginas). **Y F8.2, hecha:** `tools/make-help.cjs` convierte `docs/manual/` en **`ayuda.html`** —un fichero, los nueve capítulos en los dos idiomas, conmutador por `wireboard.lang.v1`— y `--check` falla si la página se queda vieja; la suite `ayuda` (4 ok) lo vigila y comprueba que la página es pública (sin puerta, como manda el plan). La tuerca gana «Manual completo» y el fichero viaja en el paquete. **Y el japonés, hecho:** `docs/manual/ja/` con el índice y el capítulo del Traductor —F8.1 pide el japonés sólo en los capítulos de inicio—. En japonés se leen esos dos y el resto en inglés, sin repetir los que ya están; el generador tiene ahora tres idiomas y anclas por idioma. **V9 queda cerrada entera** (F8.1 y F8.2). Lo único que falta para la 1.0.0 es V7: 15 593 líneas sin explicar. La versión **sigue en `1.0.0-beta.5`**: el parte de la 1.0.0 exige el anexo N entero, y V7 lleva 15 593 líneas sin explicar. Poner `1.0.0` hoy sería escribir en el registro algo que la medida no respalda.
> **4 nov · V7 · La cobertura de `translator.js` estaba mal medida, y el número sube 22 puntos al arreglarlo.** Las ocho suites que cargan el traductor lo hacían con `eval(src)` —o con `vm.runInThisContext` sin nombre—: el código se ejecutaba, pero **V8 no sabe a qué fichero pertenece** y `cover-lines` no lo contaba. Desde las suites, `translator.js` salía a **cero**; sólo lo veían las sondas de Chrome, que lo cargan como `<script>` de verdad. Se carga con `new vm.Script(src, { filename })`, que es el mismo código con el mismo efecto y **ninguna comprobación cambia**. **Medido** (`cover-lines`, suite rápida): **76,0 % → 77,0 %** (51 680 → 52 370 líneas) y **16 283 → 15 593 sin explicar**. En `translator.js`: **66,6 % → 88,9 %** (2 058 → 2 745 de 3 089), y quedan **344** líneas —las de dentro del optimizador: el recorrido en L de último recurso y las penalizaciones por cercanía—, que piden circuitos que las disparen, no más instrumento. Lo que se aprende, y vale para cualquier fichero clásico: **un `eval` en una prueba es una prueba que no cuenta para la cobertura**. Las ocho suites siguen verdes: translator 36, determinism 201, differential 3 313, edge 29, invariants 18, bandas 11, analog-convert 15, bot 76.
> **4 nov · F1.17 · Un solo «Exportar» en los cuatro entornos: la misma ventana, las mismas tres casillas.** Lo que ayer faltaba no era una pieza de código, era **una sola manera de pedirlo**: el Traductor tenía un diálogo de siete opciones, Digitales seis botones sueltos, el Simulador cuatro y Análisis cuatro. Ahora `js/export/dialogo.js` abre **el mismo** diálogo —esquema, montaje, tabla y «Todo en un PDF»— en los cuatro, y `planDeExportacion` (puro, en `hoja.js`) decide qué archivos salen, con qué nombre y en qué orden; cada entorno sólo dice de dónde sale cada cosa. **Tres cosas que sólo aparecieron al medir:** (a) el «Montaje» del Traductor **exportaba el lienzo del esquema** —dos veces el mismo dibujo con dos nombres— y ahora monta la placa 2D con el CSS de su otra página; (b) Análisis estrena `js/circuitos/vista-nodos.js`, que etiqueta cada nodo con su tensión, porque si no su «montaje» habría sido el esquema otra vez; (c) la tabla de Análisis no llevaba impedancia y D-19 pide «V, I, Z y fase»: se añaden `|Z|` y `fase Z` **al final** para no mover las columnas que ya lee una hoja guardada. **Y una trampa que costó dos intentos:** el lienzo del Traductor se buscaba por su `aria-label`, que **se traduce con el idioma**; en inglés el selector no encontraba nada y la exportación fallaba en silencio. Ahora va por referencia (`svg` de `js/editor/dom.js`). **Medido:** batería completa **176/176 suites · 6 545 ok · 0 fallos · 548 s**; `cover-all --strict` **7/7** (I-1 pasó a verde al registrar los tres ficheros nuevos); `cover-ui --strict` **0 controles sin sonda**; `lint-rules` 0. **Sondas** (pulsan el botón, capturan la descarga y leen el archivo): `t-sim` 24, `t-wokwi` 15, `t-circuitos` 49, `t-audit-features` 32 —esta última ahora lee el `/Count` del PDF de Digitales y exige sus tres páginas—, más `t-sim-buttons` 34 y `t-sim-store` 9: **6/6 en verde, 163 comprobaciones**. **La puerta, pasada el 4 nov por la tarde:** barrido **completo de las 121 sondas** en dos mitades (`--hasta=` / `--desde=`, 45 min cada una): **120/121 en verde** y los dos rojos, arreglados y repetidos en verde — `t-menu-all` (44 ok · 1 mal → **45 ok**) destapó que `exportPdfFile` llamaba a `downloadBlob` **sólo reexportado**, sin nombre local: «Imprimir» y el PDF de una vista morían con `downloadBlob is not defined`; y `t-visual` daba **1,73 %** en digital a 390×844 porque el botón de exportar cambió de sitio —referencias rehechas, **18/18 en 0,00 %**—. `cover-all --strict` **7/7**. `cover-lines --full` **51 680/68 017 · 76,0 % · 16 283 sin explicar** (la mitad del navegador es la de `.cov-chrome` del 3 nov: la cifra vale, con esa fecha). `build-deploy --keep` genera `dist/` (227 archivos, ninguno falta) **sin ofuscar**, porque `javascript-obfuscator` no está en `NODE_PATH` en esta máquina. **Publicado y comprobado desde fuera:** `master` subido a `origin` (`41f85c3..1dcc1dd`, 104 commits) y Vercel desplegado; la URL publicada sirve `js/export/dialogo.js` y el `#btnExport` de Digitales, y `t-audit-features` contra `https://breadwire-beta.vercel.app` da **32 ok, 0 fallos** — el diálogo único exporta en el sitio de verdad, no sólo en local. **Lo que sigue abierto:** V7 (F7.2), con los 16 283 restantes. `cover-ui --strict` **0 controles sin sonda** (el manifiesto se rehizo: `--init` y `--declarar`). **Lo que queda declarado, con su motivo:** la **foto 3D** —en el Traductor vive en `protoboard3d.html`, otra página con su propio `WebGLRenderer`; en el Simulador el lienzo 3D sólo tiene tamaño con su pestaña abierta, así que la foto saldría en blanco—. Los dos exportan la placa 2D, que es el montaje que se imprime.
> **3 nov · F1.17 · El Simulador ya tiene PDF: los cuatro entornos entregan esquema, montaje, tabla y la hoja que las junta.** La pieza que faltaba **no era nueva**: `exportPdfFile` (digitales) ya era el compositor de una hoja A4 —título, subtítulo, raya, dibujo «contain» y pie—. Se saca a `js/export/pagina.js` como `componerPagina` y se le añade la clase que no existía: **`componerPaginaTexto`, que se parte sola en varias hojas** si la tabla no cabe, porque una tabla recortada es peor que una tabla en dos hojas. Digitales pasa a usar la hoja común y su suite sigue en 11 ok —el corte no cambió el resultado—; el Simulador compone sus tres (esquema `#svgSch`, montaje `#svg2d` y medidas) y la sonda lo descarga y lee su propio `/Count`: **20 ok**, «al menos tres hojas». **Dos fallos de la puerta, los dos ciertos:** `imports.test.js` (los ficheros nuevos no estaban en git —la regla del 27 de oct—) y `design-i18n.test.js` (faltaba la clave del title en inglés y japonés). **Lo que NO está hecho, y no lo voy a decir de otra forma:** D-19 pide **un solo botón con tres casillas igual en los cuatro**, y lo que hay son cuatro interfaces distintas que hacen lo mismo. Las piezas están; el diálogo único, no.
> **3 nov · F1.17 · El PDF de Análisis lleva las medidas, y la batería COMPLETA sigue en verde: 175/175 suites · 6 533 ok · 0 fallos · 610 s.** El PDF de Análisis ya se componía con `aPDF(paginas)` —esquema y «cómo se resuelve»—, así que la tabla de medidas es **una página más** con `filaTexto`, que ya estaba en el módulo y ya se usaba para el esquema: cero código nuevo, tres líneas y una clave que ya existía (`Medidas`). La sonda `t-circuitos` **descarga el PDF y lee su propio `/Count`**: 37 ok, «al menos tres hojas». **Tres de los cuatro entornos tienen ya las tres piezas y el PDF que las junta**; al Simulador le falta sólo el PDF (necesita un compositor de páginas propio, porque los otros tres lo tenían hecho) y quedan el montaje 3D del Traductor y la vista de Análisis.
> **3 nov · F1.17 · El Traductor entrega el esquema en SVG, y tres de los cuatro entornos tienen las tres piezas.** La ventana de exportar pasa a **siete salidas**: proyecto, PDF, los dos, Wokwi, tabla, montaje y **Esquema (.svg)**. **El detalle que casi se convierte en un fallo silencioso:** en `index.html` el `#svg` es **el lienzo del esquema** y en `protoboard.html` ese mismo id es **la placa**; un manejador que lo buscara a secas habría exportado la placa con el nombre `-esquema.svg`. Se distinguen por su `aria-label`, que ya está en el marcado y no se inventa aquí; si no hay lienzo, la exportación **falla con su motivo** en vez de entregar otra cosa. **Estado:** Digitales y Simulador con las tres; Traductor con esquema, montaje 2D y tabla; Análisis con esquema y tabla. Falta el montaje 3D del Traductor, la vista como montaje en Análisis y el **diálogo único con las tres casillas y «Todo en un PDF»**, que es lo que cierra F1.17 entera y lo que menos código nuevo necesita.
> **3 nov · F1.17 · El Simulador entrega la tabla y los cuatro entornos ya exportan algo de las tres cosas.** `js/export/tabla-medidas.js` (nuevo, puro) escribe **una fila por elemento** con tensión, corriente y potencia, reutilizando el formateador del simulador (`si`) para que las cifras salgan con prefijo —12 mA, 3.3 V— y no con dos formatos distintos para la misma medida. **Lo que no se midió va vacío, no a cero:** un cero se lee como un dato y no lo es. La potencia se multiplica en el manejador porque el motor da tensión y corriente; calcularla en dos sitios sería tener dos versiones. Botón «Tabla CSV», nombre estable `breadwire-simulador-tabla.csv`, y `t-sim` lo pulsa y comprueba la descarga y las columnas: **17 ok**. **Y una que salió al pasar la batería, que es justo para lo que está:** `imports.test.js` falló porque el módulo nuevo se carga desde una página y **todavía no estaba en git** —la regla que dejó el sitio muerto el 27 de oct—; se arregla commiteando, no tocando la prueba. **Estado:** Simulador con las tres (esquema, montaje y tabla); Digitales completo; Traductor con esquema PDF, montaje 2D y tabla; Análisis con esquema y tabla. Falta: el esquema SVG y el montaje 3D del Traductor, la vista como montaje en Análisis, y el diálogo único con las tres casillas.
> **3 nov · La batería COMPLETA, con las lentas, después de todo lo de hoy: 174/174 suites · 6 527 ok · 0 fallos · 571 s.** Las suites lentas (`modules`, `multiboard`, `translator-golden`, `density`, `perf`, `differential`) no las corre `--fast`, y hoy se han tocado dos módulos que ellas cargan: `js/export/svg.js` (del que salen el SVG y el PNG de digitales) y `js/editor/export-project.js` (la ventana de exportar). Verde entera, así que el corte de `exportPngFile` en dos y las dos salidas nuevas del Traductor no rompieron nada de lo que sólo se ve en las suites largas.
> **3 nov · F1.17 · El Simulador exporta por primera vez.** Era el único entorno con **cero** código de exportación —ni una línea de descarga en `js/sim/`—. Ahora tiene dos botones en su barra con el criterio de los demás: **«Esquema SVG»** (`#svgSch`, nombre estable `breadwire-simulador-esquema.svg`, estilos y variables de tema dentro) y **«Montaje PNG»** (`#svg2d` a escala 2). Si el navegador no deja descargar se dice en la barra de estado (`#status`, `aria-live`), no se falla en silencio. Los textos van por el diccionario propio del simulador (`T`), que cae al principal cuando no encuentra la clave. La sonda `t-sim` **pulsa los dos botones** y comprueba la descarga: el nombre estable y que el SVG lleva dentro la declaración XML y su `<style>`. **14 ok.** **F1.17 por entorno:** Digitales completo; Traductor con esquema PDF, montaje 2D y tabla (falta el esquema SVG y el montaje 3D); **Simulador con esquema y montaje** (falta la tabla de medidas); Análisis con esquema y tabla (falta la vista como montaje).
> **3 nov · F1.17 · El Traductor entrega el montaje, y la sonda lo abre y lo mira.** La ventana de exportar pasa a **seis salidas**: proyecto, PDF, los dos, Wokwi, tabla y **Montaje (.png)** —la placa en 2D rasterizada a escala 2—. Para eso `exportPngFile` se parte en dos: **`svgToPngBlob`** devuelve el PNG **sin descargarlo** (que es lo que hace falta cuando se juntan varios archivos) y `exportPngFile` es ese paso más la descarga; la suite de digitales sigue en 11 ok, que es la prueba de que el corte no cambió nada. Y la sonda `t-wokwi` —la que ya abría este diálogo— comprueba ahora **tres cosas más**: que el diálogo ofrece tabla y montaje, que **la tabla se descarga** y que el archivo lleva dentro las dos secciones. No basta con que el botón exista: se pulsa, se captura la descarga y se lee el archivo. **10 ok.** **Estado de F1.17 por entorno:** Digitales **completo** (esquema, montaje y tabla); Traductor con esquema en PDF, montaje 2D y tabla —falta el esquema en SVG y el montaje 3D—; Análisis con esquema en SVG y tabla —falta la vista como montaje—; **Simulador sin nada todavía**.
> **3 nov · F1.17 · El Traductor ya entrega la tabla.** La ventana «¿Qué quieres exportar?» tenía cuatro salidas y ahora tiene **cinco**: proyecto, PDF, los dos, Wokwi y **Tabla (.csv)**. La tabla sale de `buildExportArtifacts`, como las demás, pero con el nombre estable de D-19 (`breadwire-traductor-tabla.csv`) y no con el fechado de los otros archivos: se imprime y se lleva al taller, y dos copias del mismo trabajo no pueden llamarse distinto. **Dos consecuencias que había que atender:** `js/export/hoja.js` y `js/export/tabla-traductor.js` **dejan de ser huérfanos** —los importa una página de verdad— y se borran sus filas de `planes/huerfanos.json`, que es exactamente lo que la nota decía que pasaría; y la prueba de la ventana exigía «cuatro salidas», así que se actualiza el número **y el motivo** (D-19), sin relajar la comprobación. **Medido:** `export-project` 31 ok · 168/168 suites · 3 194 ok · `cover-all` 7/7.
> **3 nov · F1.17 · El primer entorno cableado: Análisis ya exporta el esquema.** El módulo común estaba escrito y probado; faltaba que una página lo usara. En Análisis el esquema ya está en el DOM (`#svgSch`) y el entorno ya tenía CSV, netlist y PDF: lo que faltaba era **el dibujo como archivo**. Botón «Esquema SVG» en la tarjeta de Exportar, con su `title`, y el manejador llama a `js/export/svg.js` —el común—, así que el archivo se lleva estilos y variables de tema **dentro**; copiar el `<svg>` tal cual lo dejaría en negro sobre blanco fuera de la página. El nombre sale de `nombres('analisis')`, no escrito a mano. Si el navegador no deja descargar, se dice en `#expOut` en vez de callarse. **Claves nuevas en los dos idiomas** («Esquema SVG» y su title; la cadena española es la clave) y la sonda `t-circuitos` pulsa **los cuatro** botones de exportar: **35 ok**. `cover-ui --strict` sigue en **0 controles sin sonda**. **Lo que falta de F1.17:** el montaje (la vista) en los cuatro, el esquema en Traductor y Digitales ya lo tiene, la tabla en Traductor (el módulo está hecho, falta el botón), el diálogo único con las tres casillas y las tres sondas restantes.
> **3 nov · F1.17 · la tabla del Traductor ya existe: conexiones y lista de materiales.** Era la pieza que el prompt señalaba como «la que no existe». `js/export/tabla-traductor.js` la construye desde el netlist —el mismo dato que come `translateCircuit`— y la entrega con el CSV de la casa: una fila por **pata con red** (ordenadas por red y por pieza, para leerlas de un tirón al montar), un renglón por **tipo** con la cuenta y las referencias ordenadas por número (`R2, R10`, no `R10, R2`), y las dos secciones separadas por una línea en blanco. Una pata mal escrita (`R1`, `R1.`, `.2`) **no se inventa**: se descarta. **8 ok**, y muerde (quitando la comprobación de la pata, cae). **Dos tropiezos que quedan escritos:** `deepStrictEqual` falla con arrays que vienen de otro contexto de `vm` —no por el contenido, por el prototipo— y hay que usar la comparación no estricta; y al juntar las dos secciones, filtrar los vacíos se llevaba por delante **la línea en blanco del separador**. Con esto, lo que falta de F1.17 es cablear: `svgEsquema()` en Traductor y Análisis, `pngMontaje()` en Traductor y Simulador, el diálogo único y las cuatro sondas.
> **3 nov · V7.18 · Una afirmación mía que era falsa, y la prueba que resucita.** En la sesión anterior escribí, dos veces y con seguridad, que los ayudantes de bandas del traductor (`parseOhms`, `bandsForOhms`, `format`, `tolerancePct`) eran **privados** dentro del IIFE y que no se podían probar sin abrir API. **Es falso.** El traductor los publica en `window.WIREBOARD_RES` —con las dos tablas— y el panel de la resistencia los usa por ahí. Lo encontré al ir a construir la tabla del Traductor y ver el `window.WIREBOARD_RES = {…}` al final del fichero. La suite que había borrado por esa premisa está reescrita contra la API pública: **11 ok**, y muerde (cambiando `1e6` por `1e3` en el multiplicador de `parseOhms`, cae). Cubre las tres direcciones —color → ohmios, ohmios → color y texto → ohmios—, que el oro y la plata no son cifras, que 145 Ω se ajusta a 150, y que fuera de rango es `null` y no `NaN`. **Lección para el registro:** «es privado» es una afirmación comprobable, y yo no la comprobé; el prompt ya está corregido para que nadie vuelva a darla por buena.
> **3 nov · F1.17 empezada por lo común: `js/export/hoja.js` y `js/export/svg.js`.** La exportación de los cuatro entornos tenía tres criterios distintos (Digitales con los suyos, Análisis con `exportar.js`, el Traductor con JSON y PDF, el Simulador sin nada). Antes de tocar una página se saca lo que los cuatro comparten, que es lo que evita que se separen otra vez: **`hoja.js`** decide los nombres estables (`breadwire-<entorno>-esquema.svg`, `-montaje.png`, `-tabla.csv`, `-hoja.pdf`, sin fecha ni contador), el orden de las páginas (esquema → montaje → tabla, numeradas, y un bloque sin dato **no** genera hoja en blanco) y el CSV (BOM, CRLF, `;`, casilla vacía vacía y entrecomillado cuando el valor lleva el separador). **`svg.js`** es el `serializeSvg` de siempre —estilos y variables dentro, fondo detrás del dibujo— más el PNG y la descarga, **sacados de `js/digital/export-files.js`**, que ahora los reexporta: nada de lo que ya los llamaba cambia, y los otros tres entornos los usan sin copiarlos. **Medido:** `export-hoja.test.js` **11 ok** y `export-files.test.js` sigue en **11 ok** después de la mudanza (es la prueba de que el traslado no rompió nada). Muerde: cambiando `;` por `,` en el CSV caen cuatro. **Lo que falta de F1.17, ya identificado:** `svgEsquema()` en Traductor y Análisis (los dos ya dibujan: `#svgSch` en Análisis), `pngMontaje()` en Traductor y Simulador, `csvTabla()` del Traductor —conexiones y lista de materiales, que es la que no existe—, el diálogo único y las cuatro sondas que pulsan el botón y abren el archivo.
> **3 nov · V7.15 sigue: 11 comprobaciones, y una rama que NO se puede cubrir todavía.** Tres más en la exportación de digitales: el `.svg` como archivo que se descarga, un `scopeCsv` sin series (sale la cabecera y nada más, en vez de reventar) y el caso de que el navegador **no** devuelva PNG —se avisa con un error que se entiende en vez de entregar un archivo vacío—. **Lo que queda y por qué:** `exportPdfFile` hace `await import('../editor/pdf.js')` en tiempo de ejecución, y un módulo de `vm` no resuelve un import dinámico sin cargador; pasarle el del proceso (`vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER`) da `ERR_INVALID_ARG_TYPE`. Se queda **sin verificar con su motivo escrito**, que es el tercer estado y no un hueco silencioso. Para cerrarlo hay que montar el cargador de módulos del doble, y eso es una sesión, no un rato.
> **3 nov · El 3D no es el que va lento, y ahora hay número.** Con la máquina en reposo, `t-perf-3d.cjs` con **40 integrados** da **124,1 fps despierta** (el presupuesto de la ficha es **60**) y **9,6 fps en reposo** con tope 16 —o sea, el ahorro de GPU cuando no hay nada que mover sigue funcionando—. Tarjeta: Intel UHD por D3D11. **Conclusión: no se toca.** Optimizar el 3D sería optimizar lo que ya va al doble de lo que se pide, y el plan prohíbe tocar sin medida que lo justifique. Si algún día hay «retardeos», no estarán en el renderizador: estarán en otra parte, y para eso está el número de referencia.
> **3 nov · Fase 5 abierta con una medida, no con una opinión.** Con la máquina en reposo y las sondas paradas, `tests/perf.test.js` da **5 ok** y estos tiempos: 5 piezas **87 ms**, 20 **131 ms** (tope 300), 40 **276 ms**, 80 **856 ms**, 100 **1 188 ms** (tope 2 000). Hay un **40 % de margen** a cien piezas. Ése es el número contra el que se juzga cualquier cambio de fluidez del 3D: **no se ha tocado nada todavía**, porque optimizar antes de tener la medida es la forma de romper lo que funciona y no enterarse.
> **3 nov · V7.17: el motor del laboratorio, de 138 líneas sin cubrir a 27 comprobaciones.** `js/digital/lab/engine.js` es el fichero más grande del entorno digital y sólo estaba probada su mitad: el union-find con 100 circuitos aleatorios. La otra mitad —la que decide— no la tocaba nadie: numeración por prefijo que no se pisa, lo que no existe dando error con su nombre, la sincronización con el esquemático (un módulo baja **una** vez, lo borrado se va **con sus cables**, un integrado que cambia de modelo pierde su estado), el display del plano montado como pieza `display` y no como módulo, los rechazos de `addWire`, los buses (agrupar, deshacer, borrar), la placa uniendo **agujeros** (dos cables a la misma tira son el mismo nodo y el canal no une) y el estado eléctrico (interruptor cerrado 1, abierto 0; `netState` con VCC, GND, Z y E). **Muerde:** quitando el recorte de cables al borrar un módulo, cae. **Dos cosas que yo daba por ciertas y no lo son**, ahora escritas en la prueba: el interruptor tiene **una** pata, no dos, y `lcdRows` recorta a **1…4**, no a 2 o 4.
> **3 nov · Volví a pisar la misma trampa, y esta vez está en el registro por segunda vez.** Al medir con `node tools/cover-lines.cjs | head -6` el proceso murió por **SIGPIPE** antes de escribir el JSON y el informe salió **52,6 % con 30 724 huérfanas** —un número falso que habría mandado a revisar código que sí está probado—. La medida buena, sin tubería, es **72,3 %**. La trampa ya estaba escrita en la memoria de trabajo y aun así la repetí: la tubería a `head` no es una comodidad, es un `kill`.
> **3 nov · La medida de V7 se hace con la suite COMPLETA, no con la rápida.** `cover-lines` corría por defecto `--fast`, y eso deja fuera las seis suites lentas (`modules`, `multiboard`, `translator-golden`, `density`, `perf`, `differential`) — justo las que ejercitan los ficheros grandes. Con la rápida salía **47 892/66 225 (72,3 %)**; con la completa, **48 809/66 225 (73,7 %) · 17 362 sin explicar**. No es una diferencia enorme —unas 900 líneas—, pero medir con la rápida y decirlo sin más era contar menos de lo que se hace: la cifra de V7 es la de `--full`, y la rápida se queda para iterar mientras se trabaja.
> **3 nov · La primera medida con las dos fuentes, y el tamaño REAL del trabajo: 66 225 líneas.** Con **las 119 sondas que dan datos** ya medidas (121 en total; las dos que faltan son de la puerta y usan el Playwright sin tocar) y la suite COMPLETA, el número es **50 721/67 151 líneas ejecutadas (75,5 %) · 16 376 sin explicar**. El universo sube un poco al medirlo entero (67 151) porque las sondas destapan líneas de ficheros que estaban «sin datos». Lo que importa de esta cifra no es el porcentaje: es que el universo **casi se duplica** respecto de las 39 138 que se venían midiendo. Lo que faltaba no era código muerto, era código que sólo se ejecuta en el navegador y que ninguna suite de Node toca: `js/digital/app.js` (5 381 líneas, 3 128 sin cubrir), `js/digital/view3d.js` (3 102), `translator.js` (3 089), `js/digital/schematic-editor.js` (1 509), `js/circuitos/app.js` (1 151). V7 no estaba al 88 %: estaba al 72 %, y ahora se sabe dónde. **La medida está cerrada.** Se corre con `node tools/cover-chrome.cjs` (todas las sondas, ~35 min) y después `node tools/cover-lines.cjs --full`; el resto del trabajo de V7 es código, no instrumento.
> **3 nov · V7.04: la cobertura se mide con LAS DOS fuentes, y el número baja porque ahora es el verdadero.** El plan (§3.1) pide la cobertura de las suites de Node **y** la de las sondas de Chrome; sólo se estaba midiendo la primera. Como la interfaz vive en el navegador y ninguna suite de Node la toca, media aplicación figuraba como código que nadie ejecuta —y la recorren las 94 sondas—: el 88 % de antes medía el instrumento, no el proyecto. Ahora `tools/_pw.cjs` enciende `startJSCoverage` con `BW_COV=1` y recoge los tramos **antes** de cerrar la página (al cerrar, el navegador se lleva el guion; se envuelven `page.close`, `context.close` y `browser.close`), `tools/cover-chrome.cjs` corre las sondas y traduce URL a ruta, y `cover-lines` funde los dos juegos: una línea cuenta si la ejecutó **cualquiera**. **Lo que se aprende al medirlo:** el universo pasa de **39 138 a 66 225 líneas** porque entran los 66 ficheros que figuraban «sin datos», y el porcentaje **baja**. Ese número más bajo es el honesto: el de antes no contaba la mitad del código. **Dos trampas pagadas:** Playwright devuelve los tramos en `functions[].ranges` con `startOffset`/`endOffset` y una `count` —no en `ranges` con `start`/`end`—, y hay que **guardar la cuenta**, porque los tramos vienen anidados y tirarla convertiría una rama no tomada en ejecutada; y el `source` de cada guion era el 95 % del tamaño (una sonda con 40 plantillas dejó **72 MB**), así que se guarda sin él y la tanda entera ocupa **3,5 MB**.
> **3 nov · El criterio de la línea, decidido y escrito.** Quedaba abierto si una línea que contiene una rama no tomada cuenta como ejecutada. **Decisión:** manda el rango más pequeño que la contiene y se toma su cuenta, así que esa línea cuenta como **no** ejecutada. Es la lectura conservadora —pide que la rama se tome en algún proceso, no que se pase por encima— y por eso el número nunca es optimista. Está escrito en la cabecera de `tools/cover-lines.cjs` para que nadie lo tome por un defecto del medidor, que es exactamente el error que cometí ayer.
> **3 nov · V7.15: la exportación de digitales, de 143 líneas sin cubrir a una prueba.** `js/digital/export-files.js` no lo tocaba ninguna suite y es lo que convierte un trabajo en algo que se entrega. Ocho comprobaciones: el CSV del osciloscopio (BOM, CRLF, columna por canal y la casilla que no existe vacía), el SVG autónomo (tamaño del `viewBox`, estilos dentro, tipografías de fuera saltadas y el fondo **detrás** del estilo y **delante** del dibujo —si va delante, tapa el esquema—), las variables de tema en `:root`, el enlace de descarga que se pulsa y se retira, y el PNG. **Muerde:** moviendo el fondo al final del clon, cae. **Y salieron cuatro huecos del doble de DOM:** `nextSibling`/`previousSibling` (sin ellos el fondo acaba al final), `document.styleSheets` vacío, `canvas.toBlob`, y el `XMLSerializer` no recorría los hijos —el texto de un `<style>` dentro del SVG no aparecía y la exportación parecía no llevar sus estilos—.
> **3 nov · V7.16: SPICE y KiCad, los 30 tipos del editor uno por uno.** Las pruebas que había comprobaban tres o cuatro piezas con su texto exacto. Lo que faltaba es la invariante que importa: **ningún tipo se queda sin línea**. Un `case` que falte no rompe nada visible —la pieza se va a `skipped` y el circuito exportado simula sin ella, en silencio—. Ahora una tabla de los 30 tipos exige línea y `skipped` vacío, y en KiCad el regulador sale con su símbolo mientras el Arduino y la pantalla se declaran. **Muerde:** renombrando el `case` del fusible, sale «fuse se quedó sin modelo SPICE».
> **3 nov · V5.15: el banco generado, 3 200 circuitos y 131 072 sumas.** Los ejemplos de libro demuestran que el motor acierta en los casos que un autor eligió a mano; esto demuestra lo otro, que acierta también en los que nadie eligió. Con semilla fija —para poder repetir el fallo— y la respuesta por fórmula cerrada, no por el motor: **1 000 divisores** contra Vs·R2/(R1+R2), **1 000 RC** contra módulo y fase de 1/(1+jωRC), **1 000 RLC** contra I = Vs/(R + j(ωL − 1/ωC)) y **200 puentes de Wheatstone** que tienen que dar 0 V. En digital, las **131 072 sumas de 8 bits** del 74LS283 en cascada, comparadas con la aritmética. **Muerde:** cambiando la resta de reactancias por una suma, cae el RLC.
> **3 nov · Dos casos más de libro, con su figura mirada.** **Sadiku 5ª, ej. 9.10** (p. 356): `Zent = −j10 + (3 − j2) ∥ (8 + j10) = 3,22 − j11,07 Ω` a ω = 50 rad/s, medido con fuente de prueba de 1 V — el caso que faltaba de serie **y** paralelo con R, L y C en el mismo circuito. **Floyd 9ª, problema de la sección 6.2** (p. 360, respuesta en la 425): `1101 + 1011 + 1 = 11001` con el 74LS283. Van **11** ejemplos de libro en `libro-ejemplos.test.js` y **7** comprobaciones en `libro-digital.test.js`.
> **3 nov · Medido tras todo lo anterior:** **165/165 suites · 3 137 ok · 0 fallos · 197 s** (`--fast`), `lint-rules` 0 hallazgos en 223 ficheros, `cover-files` 1 093/1 093, `cover-all --strict` 0 rojos.
> **3 nov · V5.14 sigue: décimo ejemplo, el transitorio — y una LIMITACIÓN del motor.** `libro-ejemplos.test.js` pasa a **10 ok** con el **ej. 7.2** (RC de primer orden: Req = 10 Ω, C = 20 mF, τ = 0,2 s, 15 V). **Lo que el motor NO puede hacer, y queda escrito:** `transient` **no acepta condiciones iniciales** —siempre arranca en reposo—, así que la **descarga desde 15 V** que hace el libro no se puede reproducir tal cual. Lo que sí se comprueba es la misma física con **la τ y la tensión final del libro**: cargando el mismo condensador por la misma resistencia, la curva da **63,2 % en una τ** y **1 − e⁻⁵ a las cinco**. Y una corrección mía: mi primera versión exigía el **100 %** a las cinco τ; el motor dio **0,9933** y **tenía razón**, así que la prueba se compara con la analítica. **Muerde**: cambiando la resistencia de 10 a 20 Ω, cae. Medido: **161/161 suites · 3 091 ok · 0 fallos**.
> **3 nov · V5.14 sigue: noveno ejemplo, y la superposición se comprueba POR PARTES.** `libro-ejemplos.test.js` pasa a **9 ok** con el **ej. 4.3**: 6 V con 8 Ω hasta el nodo, 4 Ω del nodo a tierra y 3 A en paralelo con el 4 Ω. El libro da **v1 = 2 V** (sólo la de tensión), **v2 = 8 V** (sólo la de corriente) y **v = 10 V**. No se comprueba sólo el total: se **miden las dos mitades** con la otra fuente apagada como manda el teorema —tensión a corto, corriente a abierto— y se exige que sumen; si el motor acertara el total por casualidad, las dos partes lo delatarían. **Muerde**: cambiando la fuente de 3 a 4 A, cae. Medido: **161/161 suites · 3 090 ok · 0 fallos**.
> **3 nov · V5.14 sigue: octavo ejemplo, y la impedancia se MIDE.** `libro-ejemplos.test.js` pasa a **8 ok** con el **ej. 11.5**: **ZTh = j5 + 4 ∥ (8 − j6) = 2,933 + j4,467 Ω**. No se copia la fórmula: se **mide** con las fuentes apagadas y una fuente de prueba de **1 V en alterna** —la corriente que entrega, invertida, es la impedancia—, que es lo que hace un impedancímetro. Da **2,933 + j4,467** exacto. **Lección de topología que costó un intento**: el `∥` del libro dice que **8 y −j6 van EN SERIE** (una rama) en paralelo con el resistor de 4; cablearlo como tres ramas en paralelo da 2,227 + j4,010. Queda escrito en la prueba. **Muerde**: cambiando el resistor de 4 a 5 Ω, cae. Medido: **161/161 suites · 3 089 ok · 0 fallos**.
> **3 nov · V5.14 sigue: séptimo ejemplo, potencia promedio, y un CONVENIO que hay que decir.** `libro-ejemplos.test.js` pasa a **7 ok** con el **ej. 11.3**: 5∠30° V sobre **Z = 4 − j2 Ω**. El libro da **I = 1.118∠56.57° A** y **P = 2.5 W**; el motor da **1,1180 / 56,57** y **P = 5 W**. No es un fallo: **Sadiku usa amplitud de PICO con el ½ delante** y **el motor trata el valor de la fuente como EFICAZ**, así que el mismo circuito da el doble. La prueba lo deja escrito —comprueba que la corriente coincide (es un cociente) y que la potencia del motor es **exactamente el doble**—, de modo que si alguien cambia el convenio del motor, la aserción se cae. **Muerde**: con la reactancia en +2 en vez de −2, caen el ángulo y el signo de la reactiva. Medido: **161/161 suites · 3 088 ok · 0 fallos**.
> **3 nov · V5.14 sigue: sexto ejemplo del libro, el primero TRIFÁSICO.** `libro-ejemplos.test.js` pasa a **6 ok** con el **ej. 12.2**: fuente de **110 V por fase** en secuencia positiva, línea de **5 − j2 Ω** y carga en estrella de **10 + j8 Ω**. El libro da **Ia = 6.81∠−21.8° A**; el motor da **6,809 y −21,80**, y además se comprueba que **las tres corrientes valen lo mismo y están a 120° exactos**. La impedancia compleja se monta con el componente `impedance` (resistencia y reactancia por separado), así que se prueba el reparto de reactancias y no sólo la ley de Ohm. **Muerde**: bajando la fuente de 110 a 100, cae. Medido: **161/161 suites · 3 087 ok · 0 fallos**.
> **3 nov · V5.14 sigue: quinto ejemplo del libro, el primero de ALTERNA con fase.** `libro-ejemplos.test.js` pasa a **5 ok** con el **ej. 9.9**: vs = 10 cos 4t, R = 5 Ω en serie con C = 0,1 F, y v la tensión del condensador. El libro da **i = 1.789∠26.57° A** y **v = 4.47∠−63.43° V**, y subraya que **la corriente se adelanta 90°**. El motor da **1,7889 / 26,57**, **4,472 / −63,43** y **90,00 exactos**. Es el hueco que faltaba: hasta hoy los ejemplos del libro eran de continua y de resonancia, y el fasor con su fase es justo lo que se equivoca cuando un motor de alterna falla. **Muerde**: cambiando el condensador de 0,1 a 0,2 F, cae. Medido: **161/161 suites · 3 086 ok · 0 fallos**.
> **3 nov · V5.14 sigue: cuarto ejemplo del libro, y esta vez se mide como en el banco.** `libro-ejemplos.test.js` pasa a **4 ok** con el **ej. 4.11** (Norton): entre a y b hay 5 Ω en paralelo con la serie 8+4+8 = 20 Ω y el libro da **R_N = 4 Ω**. No se copia la cuenta y se compara con la del libro: se **inyecta 1 A** entre los dos terminales con las fuentes apagadas y se lee la tensión, que es la resistencia —lo que haría un polímetro—. Da **4,000000**. **Muerde**: cambiando un 8 por un 7, cae. Medido: **161/161 suites · 3 085 ok · 0 fallos**.
> **3 nov · CORRECCIÓN: la acusación al medidor era MÍA, y estaba mal.** Llegué a escribir que el informe de `theme.js` «no cuadra con las capturas». **No es verdad, y el error era mío:** mi comprobación manual calculaba el offset de la línea 169 sumando `length+1` sobre un `split("\n")`, y el `\r` de cada línea (el fichero es CRLF) desviaba la cuenta **24 caracteres** — usaba 9 060 en vez de **9 084**. Con el offset correcto, lo que hay es que **3 de 45 capturas ejecutan ese punto y 42 no**, y el medidor decide por LÍNEA (manda el rango más pequeño que la cubre), no por punto. Así que la contradicción **no está demostrada**: el instrumento puede estar acertando. Lo que queda como duda legítima, y sin acusar a nadie, es si una línea que contiene una rama no tomada debe contar como no ejecutada — que es una decisión de criterio, no un fallo. Se deja escrito para no volver a acusar al instrumento sin mirar dos veces la aritmética propia.
> **3 nov · El medidor de líneas estaba infravalorando el trabajo: 87,4 % → 88,0 %.** Encontré el defecto al ver que `js/theme.js` no acreditaba `setBg` aunque la suite nueva lo ejercitaba y pasaba. Descarté tres hipótesis —que la suite no corriera, que las líneas fueran otras, que los identificadores de módulo no coincidieran— y una captura suelta de `NODE_V8_COVERAGE` demostró que **la línea 169 SÍ estaba cubierta** en esa suite: el fallo estaba en la **fusión**. Al resolver un proceso se pintaban primero los rangos con cuenta > 0 y después los de cuenta 0; como los rangos de V8 están **anidados**, una rama no tomada dentro de una sentencia ejecutada tapaba a la sentencia. Ahora **manda el rango más pequeño que contiene la línea**, que es lo que dice el estándar y lo que el propio comentario del fichero afirmaba. **Medido:** `Líneas: 34 216/39 138 (87,4 %) · 4 858 sin explicar` → **`34 440/39 138 (88,0 %) · 4 644 sin explicar`**: **214 líneas que ya estaban cubiertas se contaban como huérfanas**. Eso hacía dudoso cualquier número de V7. **Lo que NO arregla:** `theme.js` sigue marcando `setBg` como sin cubrir; ese caso tiene otra causa y queda como tarea aparte.
> **3 nov · V7.14: la API de tema, ocho pruebas — y el número NO se movió.** `tests/theme-api.test.js` (**8 ok**, registrada) cubre la API que ven las **ocho páginas**, aparte del panel que ya cubría `theme.test.js`: qué base es clara y cuál oscura para todas las bases (secretas y custom incluidas), el **fondo** (se guarda, se relee y se normaliza), el **acento efectivo y su tinta**, `setTheme`/`getTheme`/**el aviso a quien escucha** y la baja, `setBase`/`setAccent` cambiando sólo lo suyo, y registrar una sección de ajustes. Dos cosas que la prueba deja escritas y que estaban mal en mi primera versión: **`setBg` normaliza el modo** y **`onThemeChange` avisa en el acto al suscribirse**. **HONESTO: la cobertura de `theme.js` NO bajó —sigue en 156—**; las pruebas pasan y ejercitan `setBg` y `setTheme`, pero el medidor no lo atribuye a este fichero, y el motivo merece su propia tarea. **Muerde**: forzando `appearanceOf` a devolver siempre dark, cae. Medido: **163/163 suites · 3 121 ok · 0 fallos**.
> **3 nov · V7.13: el panel de componentes, de 155 líneas sin cubrir a 66.** `tests/component-settings.test.js` (**15 ok**, registrada) cubre el panel con el que se edita una pieza ya colocada, que **no tenía ninguna prueba**: las etiquetas del multiplicador; **cuándo se abre** —sin selección se esconde, con la resistencia seleccionada se abre, y **elegir la HERRAMIENTA no lo abre**, que es la regla que ya se arregló una vez—; el cintillo de colores y la banda sin tolerancia a rayas; aplicar el panel; **«4k7» reparte las bandas solo** y un valor imposible se marca en rojo sin tocar nada; **«145» se normaliza** al salir; el LED con su muestra y su título; y el transistor con su patillaje, que queda marcado como propio. Una corrección mía: suponía que un color de LED desconocido dejaba la muestra **gris**; no es así —`colorOf` **cae al color por defecto**— y la prueba dejó escrito el comportamiento real. **Muerde**: rompiendo la etiqueta de ×1k, cae. Medido: **162/162 suites · 3 113 ok · 0 fallos**, y el fichero de **155 a 66**.
> **3 nov · V7.12: TTY, terminal y puerto de E/S, y lib.js de 131 a 127.** Tres pruebas nuevas en `digital-circuit-api` (**34 ok**): la **TTY** guarda el último dato y **sólo avisa cuando cambia** —que es lo que hace un puerto serie de verdad— y el reset la limpia; la **terminal** va al revés, reparte su texto carácter a carácter y apaga la señal al acabarse; el **puerto de E/S** deja pasar el dato. **Hallazgo:** en `portio`, las dos ramas del ternario de `pins` son **iguales** —mismo D, misma Q—, así que el sentido sólo cambia la etiqueta; la prueba lo deja escrito probando los dos, en vez de disimularlo. **Muerde**: quitando la comparación con el último dato en la TTY, cae. Honesto: cuatro líneas. Quedan el RTC, la RAM/EEPROM y el generador de programa. Medido: **161/161 suites · 3 098 ok · 0 fallos**.
> **3 nov · V7.11: el teclado y el teclado matricial, y lib.js de 154 a 131.** Dos pruebas nuevas en `digital-circuit-api` (**31 ok**): el **teclado** suelta su texto carácter a carácter por su bus de datos con la señal de «queda algo» encendida, y al acabarse el dato es 0 y la señal se apaga, el avance devuelve `false` y el **reset vuelve al primer carácter**; el **matricial** da el dígito por la columna 0 y deja las demás a 0. Los dos guardan un índice y lo avanzan con cada flanco, que es el patrón de estado de media biblioteca. **Muerde**: quitando el avance del índice, cae. Una corrección mía: esperaba 66 para la `b` —66 es `B`; la `b` es 98—. Medido: **161/161 suites · 3 095 ok · 0 fallos**, y `lib.js` de **154 a 131**.
> **3 nov · V7.10: la matriz de puntos, y lib.js de 167 a 154.** Dos pruebas nuevas en `digital-circuit-api` (**29 ok**): la **matriz de puntos** escribe la fila pedida con sus bits —`next` recibe D, ROW, CLK y R por índice de pata y guarda cada punto como `fila:columna`— y **la señal de reset la vacía**; y **no tiene salidas**, así que `eval` devuelve lista vacía. Era el bloque más grande sin cubrir de `lib.js` y no tenía ninguna prueba. **Muerde**: escribiendo 0 en vez del valor del bit, cae. Lo que queda (154) son las ramas de los otros periféricos de la biblioteca —teclado, terminal, RTC, RAM, EEPROM—, cada una con su forma de estado. Medido: **161/161 suites · 3 093 ok · 0 fallos**.
> **3 nov · FIN DE SESIÓN (§0.10).** **Tarea:** V7 en curso (V7.08 abierta, 117 de 175 en `runtime.js`) y fase 1 de veracidad con libros en curso. **Estado:** hecho y commiteado — 10 ejemplos de libro, 10 suites nuevas, 8 tareas cerradas, 1 defecto del compilador arreglado, 9 huecos del doble de DOM corregidos, `planes/FASES.md` escrito. **Prueba:** batería completa **167/167 · 6 411 ok · 0 fallos · 426 s** (con las dos lentas), `lint-rules` 0, `cover-all --strict` 7/7, `cover-files` 1 091/1 091, y la última tanda **161/161 · 3 091 ok**. **Lo aprendido que no estaba escrito:** (1) el motor **no acepta condiciones iniciales** en el transitorio, así que una descarga desde V₀ no se puede reproducir; (2) el motor usa **valores eficaces** y Sadiku **pico con el ½**, de ahí que la potencia salga el doble —queda atado en una prueba—; (3) en el libro, `4 ∥ (8 − j6)` significa que 8 y −j6 van **en serie**; (4) `cover-report.cjs` **reescribe el registro desde cero** y los mensajes de commit **no llevan backticks**. **Siguiente tarea exacta:** V7.08 por los `catch` del motor, o `js/digital/lib.js` (167) para avanzar en anchura.
> **3 nov · V7.09: el osciloscopio digital gana seis pruebas y pierde una línea sin cubrir (15 → 14).** `tests/scope-window.test.js` pasa de **43 a 49** comprobaciones y toca los mandos que nadie miraba: el **botón CSV** avisa a quien lo pidió (y no revienta si no hay nadie), **arrastrar** por la cabecera mueve la ventana y la suelta al soltar, el **botón derecho no arrastra**, **estirar** por la esquina respeta los mínimos de 320×180, y **plegar/desplegar** cambia el `aria-expanded` y el texto. **Muerde**: cortando el `place()` del `pointermove`, caen dos. Lo honesto: la cobertura sólo baja una línea, porque las otras 14 son guardas que no se alcanzan sin estados imposibles (un `pointermove` sin arrastre previo, un `pointerup` sin estirado, un `root` que no existe). Medido: **161/161 suites · 3 084 ok · 0 fallos**.
> **3 nov · Cierre de sesión: la puerta se midió entera y salió verde, y una trampa nueva quedó escrita.** Batería **completa** (sin ): **167/167 suites · 6 411 ok · 0 fallos · 426 s**, incluidas las dos lentas que el modo rápido se salta ( 166,9 s y  27,1 s) —importante, porque hoy se tocó el doble de DOM y esas dos lo usan—. `lint-rules`: **0 hallazgos** en 223 ficheros. `cover-all --strict`: **7/7, salida 0**.
> Y una **trampa que casi cuesta el registro**: `node tools/cover-report.cjs` **reescribe  desde cero y devuelve a «pendiente» todo lo que estaba cerrado** —4 150 filas borradas y 250 «hecho» perdidos, medido—. Se restauró del commit y las 13 filas nuevas de pruebas se añadieron **a mano**, en su sitio alfabético. Para el que venga: **el generador no preserva el estado; el registro se edita, no se regenera**.
>> **3 nov · V7.08 EN CURSO: `js/digital/arduino/runtime.js` baja de 175 líneas sin cubrir a 117.** **No está cerrada** y así queda: el fichero tiene 885 líneas y le quedan 117 sin cubrir: los `catch` del motor, `makeArray` con arrays de `String`, y las ramas de `Servo`/`LCD`/`pulseIn` que piden un montaje real. Lo hecho y commiteado, en dos tandas: `tests/arduino-api.test.js` (**14 ok**) llama a la API **directamente** —sin pasar por un sketch— y comprueba las reglas del núcleo que un `Serial.println` no enseña: `analogWrite` con 0 y 255 es `digitalWrite` y en una pata sin PWM **por debajo de 128 es LOW y desde 128 HIGH**; `digitalWrite` en una pata de ENTRADA enciende y apaga el pull-up; `analogRead` escala y **recorta** fuera de 0..1; `tone`/`noTone` avisan al montaje; `shiftOut` saca ocho bits con su flanco de reloj y con el orden invertido los saca al revés; `digitalPinToInterrupt` da 0 en D2, 1 en D3 y −1 en lo demás; `attachInterrupt` avisa de una que no existe y `detachInterrupt` la suelta; `pinMode` no toca una pata que no existe. Y `tests/arduino-serial.test.js` (**14 ok**) cubre el puerto serie con los formatos de `Print.cpp`: **sin `Serial.begin()` no sale nada y devuelve 0**; `println` añade `\r\n`; HEX/BIN/OCT en mayúsculas; **un negativo en base ≠ 10 sale como complemento a dos** (`FFFFFFFF`) y en decimal con signo; float con **dos decimales por defecto** o los que se pidan; `nan` e `inf` en minúsculas; `char` es la letra y un array se corta en el primer cero; `bool` dice `true`/`false`; `Serial.end` corta; y `available`/`peek`/`read`/`parseInt` con sus casos raros (`-1` sin nada, `0` sin número). **Muerden las dos**: con `v > 128` cae el umbral, y con `v` en vez de `(v >>> 0)` cae el complemento a dos.
> Tres cosas medidas al escribirlas: **`digitalWrite` no repite un nivel que ya está puesto** (por eso el primer bit de un `shiftOut` puede no salir), **una pata de salida se lee con `digitalRead` y devuelve lo que está poniendo**, y el micro **no arranca sin `Serial.begin()`** aunque el sketch imprima. Y `tests/arduino-peripherals.test.js` (**19 ok**) cubre los cuatro periféricos: el **servo** con los márgenes del SG90 (**544 µs a 0°, 2400 µs a 180°**), recortando fuera de 0..180 y redondeando; el **DHT**, que **sin sensor devuelve 0 y avisa** en vez del NaN de la librería; el **LCD**, que guarda 40 columnas por fila y deja el cursor en la 20 **aunque la ventana enseñe 16** —como la placa—, con clear, home y los mandos de pantalla, luz, cursor y parpadeo; y la **tira WS2812**, que escribe en el búfer, avisa de un píxel que no existe y recorta el brillo. **Muerden las tres**: sin el recorte del servo, sin `(v >>> 0)` y con `v > 128`, caen. Y `tests/arduino-pulsein.test.js` (**4 ok**) fija el comportamiento de `pulseIn` con un sensor del montaje: el HC-SR04 dice cuánto dura su eco, el tiempo se le suma al reloj virtual, un eco de 0 µs es una medida válida y **sin eco se rinde con 0 en vez de dar vueltas**. Aviso honesto: **este suite no bajó el número** —esas líneas ya las cubrían las suites del sketch—, aporta cuatro aserciones sobre el comportamiento, no cobertura nueva. Y `tests/arduino-errors.test.js` (**8 ok**) cubre el camino de error: `SketchError` guarda clave, línea y huecos y **rellena el mensaje**; un `a[99]` sobre un array de dos **para el micro con su mensaje y su línea** (línea 2, y el texto dice el índice y el tamaño); tras el error el micro **no vuelve a correr solo**; `reset` arranca y `stop` para soltando el generador; `step` con el micro parado no hace nada; los puntos de ruptura **ignoran lo que no es una línea**; y las globales del sketch se leen. Medido: **161/161 suites · 3 076 ok · 0 fallos**. Y un array de `bool` se guarda como 0/1 y se imprime `1`/`0`, como en Arduino (prueba añadida a `arduino-api`, 15 ok).
>
> **DEFECTO ENCONTRADO Y ARREGLADO (mismo día).** Un array de `String` compilaba y **rompía el micro**: `String n[3] = {"a","b","c"}; Serial.println(n[1]);` paraba el motor con `error interno: v_n.charCodeAt is not a function`. La causa estaba en `index()` de `compiler.js`: trataba **cualquier** tipo con `base === 'String'` como un texto suelto y emitía `.charCodeAt()` sobre el array. El arreglo es una condición —`!isArr(b.t)`—, porque indexar un `String` **suelto** sí da un carácter y un **array** de `String` da otra cadena. Se escribió primero la prueba que fallaba (con el mensaje exacto) y luego el arreglo mínimo: `arduino-api` pasa a **16 ok** y la batería a **161/161 · 3 078 ok · 0 fallos**.
>
> **3 nov · V7.07 cerrada: el trazador serie baja de 107 líneas sin cubrir a 5.**
>
> **3 nov · V7.07 cerrada: el trazador serie baja de 107 líneas sin cubrir a 5.** `tests/plotter-window.test.js` (**14 ok**) cubre la ventana que faltaba: que se monte con sus mandos, lienzo, leyenda y aviso de vacío; que **sin datos se vea el aviso y no el lienzo**, y al revés con datos; que **una línea partida en trozos se reconstruya sin inventar puntos** (el monitor serie entrega el texto como llega, y pintar cada trozo por su cuenta llenaría la gráfica de puntos que no existen); que varias líneas de golpe entren todas; que el texto que no son números no se pinte; que las etiquetas den nombre a las series y salgan en la leyenda; que el lienzo **se pinte de verdad** —el doble apunta `moveTo`/`lineTo`/`stroke`/`fillText`—; que una serie plana no divida por cero; que **pausar deje de apuntar** y el botón diga «Seguir»; que el CSV se descargue como `monitor-serie.csv`; y que `clear` vacíe y devuelva el aviso. **Muerde**: con `pending = ''` en vez de `lines.pop()`, cae la prueba de la línea partida.
> De paso, un hueco más del doble de DOM: **no rellenaba `dataset` desde los atributos `data-*` del marcado**, así que un nodo nacido de `innerHTML` no reconocía su propio `data-plt` y los botones del trazador no hacían nada. Ahora los rellena, con la conversión a camelCase del navegador. Medido: **156/156 suites · 3 017 ok · 0 fallos**. Quedan 5 líneas sin cubrir: dos guardas, el `find` del CSV, el temporizador que revoca la URL y el `ResizeObserver`.
>
> **3 nov · V7.06 cerrada: `js/auth/account-data.js` baja de 175 líneas sin cubrir a 36.** La suite que había cubría las preferencias puras y el paquete de exportación; **no** cubría lo demás, que es lo delicado. `tests/account-data-ui.test.js` (**16 ok**) añade: `currentPrefs`; **traer y subir** preferencias con `createPrefsSync` —sin sesión no se trae nada, sin cuenta lista tampoco, un perfil que falla se sale en silencio, traer adopta idioma y tema **y avisa del tema adoptado**, sube sólo lo que difiere y no sube nada si no difiere, y `pushNow` empuja el tema nuevo y devuelve `null` si la nube falla—; **exportar** de verdad, página a página hasta la última (**101 proyectos = dos páginas**, la segunda empieza en 100) y dejando el archivo, con su error si la descarga falla; y **borrar la cuenta**, que es lo que no se puede deshacer: sin sesión lo dice, cancelar no borra, **un correo que no coincide no borra**, el correcto borra y avisa sin importar mayúsculas, y si la cuenta no sabe borrarse se dice. **Muerde**: quitando la comparación del correo, cae la prueba del correo que no coincide.
> Dos cosas que la prueba deja dichas: `pushNow` compara contra `currentPrefs()`, que lee el almacén **global**, no el que se le pase a `createPrefsSync` —por eso la prueba escribe en el del doble—; y `saveBlob` cuelga el enlace, lo pulsa y lo quita, así que el cuerpo queda como estaba y lo que hay que mirar es **la descarga**, no el DOM. Medido: **155/155 suites · 3 003 ok · 0 fallos**. Lo que sigue sin cubrir (36) son casi todas guardas y `catch`: almacén ausente, `localStorage` que lanza, el `Escape` del diálogo y los caminos de error de la nube.
>
> **3 nov · V7.05 cerrada: `js/digital/circuit.js` baja de 177 líneas sin cubrir a 115.** `tests/digital-circuit-api.test.js` (**27 ok**) ataca la cara pública del modelo: que el circuito mínimo se arme y que cada pata diga qué es y cuánto mide; que **toda caja tenga ancho y alto positivos** y que **cada pata caiga dentro de su caja**; que una compuerta crezca en alto al añadirle entradas y no en ancho; que el **cuarto de vuelta cambie ancho por alto sin cambiar el nombre de la red**; que la rotación se normalice a 0/90/180/270 aunque llegue 450 o −90; que `hv` y `vh` sean el mismo espejo; que un punto colocado **nunca se salga de la caja** en las 16 combinaciones de giro y espejo; que una nota mida lo que mide su texto; que el reparto de patas ponga entradas a la izquierda y salidas a la derecha **sin perder ninguna** cuando hay disposición propia; que `outputsOf` dé lo que da la compuerta; que la profundidad sea 1 con una compuerta y 2 con dos en cadena y 0 sin salidas; y las altas, bajas, movimientos, copias, cables válidos e inválidos y `flipComp` de ida y vuelta. **Muerde**: quitando el intercambio de `compBox` en el cuarto de vuelta, caen 2.
> Dos cosas que la prueba deja dichas y que no eran obvias: **una SALIDA no tiene salidas propias** (es un sumidero) y **el símbolo de un integrado no dibuja todas sus patas** —VCC y GND suelen quedar fuera—, así que `pinLocal` devuelve `null` para ellas y eso es correcto. Exigir lo contrario habría sido una prueba que miente. Medido: **154/154 suites · 2 987 ok · 0 fallos**. Lo que sigue sin cubrir son ramas: las de `pinLayout`, las de los tipos de pieza que aún no se construyen, y las de `addSub`/`fromTable`.
>
> **3 nov · V7.04 cerrada: `js/help.js` baja de 198 líneas sin cubrir a 17.** `tests/help.test.js` (**17 ok**) cubre las tres guías —esquema, placa y digitales— y comprueba que **no son la misma**, que la vista 3D tiene la suya y que una vista inventada cae en la general; que la ventana se cuelga con papel de diálogo y título, que abrirla dos veces deja **una**, y que cierra por el aspa, por el fondo y por Esc **soltando el teclado**; que el grupo del panel trae cabecera plegable, pasos y sus dos botones, y que cada botón hace lo suyo (el del tutorial sin reventar aunque el tutorial no cargue); y que `initHelp` no cuelga nada del header y pone las hojas **una sola vez**. **Muerde**: forzando `buildOverlay('schematic')` en `openHelp`, caen 5.
> Al escribirlo salieron **tres huecos del doble de DOM**, los tres arreglados: no parseaba **atributos sin valor** (`data-help-tour` a secas, que es como están escritos los dos botones, así que no se encontraban nunca); `document.querySelector` **no miraba el árbol** de nodos colgados con `appendChild`, así que no veía la ventana ya abierta y la ayuda se abría dos veces; y `querySelector` de un nodo tampoco miraba sus hijos reales.
> **CORRECCIÓN, y es importante:** las entradas de V7.02 y V7.03 decían «a cero» y **era falso**. El informe de `cover-lines` **enseña sólo los 15 ficheros con más líneas sin cubrir**; tomé «no aparece» por «cero». Medido con el informe abierto: `persistence.js` **172 → 16** y `js/sim/scope.js` **218 → 40**. El avance es real y grande, pero no era cero, y el registro ya dice la verdad. **Trampa para el que venga: para afirmar «cero» hay que abrir el informe, no fiarse de que el fichero no salga.** Medido: **153/153 suites · 2 960 ok · 0 fallos**.
>
> **3 nov · V7.03 cerrada: `js/sim/scope.js` baja de 218 líneas sin cubrir a 40.** Ojo con el nombre: `tests/scope-window.test.js` cubre el osciloscopio **digital** (`js/digital/scope.js`), que es **otro fichero**; `tests/scope.test.js` cubre sólo las tres funciones puras del analógico. La ventana analógica —la que se abre sobre el lienzo del simulador— no tenía nada. `tests/sim-scope.test.js` (**13 ok**) la ejercita con el doble de DOM: que se monte oculta y con su etiqueta, que al abrirse pinte los cinco mandos y **mida** (hay traza), que la lectura diga canal, V/div, pico a pico y media, que el trazado **se pinte de verdad** —el doble apunta cada `moveTo`/`lineTo`/`stroke`/`fillText` del lienzo—, que cambiar de canal vuelva a medir y apagar el CH2 lo deje sin traza, que la base de tiempos fija se respete, que un cambio suelto se ignore, que la × cierre, que `refresh` remonte los mandos y **no trabaje con la ventana cerrada**, y que un circuito que no se puede simular **lo diga en pantalla** en vez de dejar el lienzo mudo con las cifras viejas. **Se comprobó que muerde**: con `el.hidden = false` en `toggle`, caen 2.
> Un dato del modelo que salió al escribirla: **no existe el «generador a 0 Hz»** — `addComp` rellena `freq` con su valor por defecto cuando se le pasa 0—, así que el caso «generador mudo» hay que probarlo con una fuente de continua, no con un `fgen` a cero. Medido: **152/152 suites · 2 943 ok · 0 fallos**. Lo que queda sin cubrir (40 líneas) son guardas de `catch`, el camino de error del `transient` y ramas del `ResizeObserver`.
>
> **3 nov · V7.02 cerrada: `js/editor/persistence.js` baja de 172 líneas sin cubrir a 16.** Es el módulo que decide **qué entra cuando alguien abre un archivo**, y no tenía ninguna prueba propia: se ejercitaba de refilón desde `export-project.test.js`, y sólo la mitad que serializa. `tests/editor-persistence.test.js` (**24 ok**, `vm: true`) cubre la importación entera: un `.json` roto, un JSON que no es un esquema, un tipo que no existe, una rotación imposible, una coordenada de texto, un cable de un solo punto, el recorte al lienzo, el patillaje/subtipo/encapsulado validados contra lo que existe, las bandas con tolerancia inventada cayendo a oro, el color de LED fuera de paleta, el `uid` que se queda con el mayor, el tablero y las posiciones de las fuentes volviendo a `localStorage`, la pregunta antes de pisar trabajo (cancelar y aceptar), `save`/`load` con basura, la barra de estado y **los seis atajos** (Ctrl+Z/Y/S/O/0/±, y que dentro de un campo de texto no se tocan). **Se comprobó que muerde** en los dos caminos: quitando el `clamp` y quitando el filtro de rotación, caen.
> Dos cosas que salieron al escribirlo y valen: el doble de `FileReader` **devuelve el propio objeto**, no el texto —por eso una importación de prueba parecía «JSON inválido»—, y `save()` guarda el netlist **dentro de un `try` mudo**: sin `state.A` analizado, `buildNetlist()` lanza y el esquema se guarda mientras el netlist se pierde en silencio. La prueba lo deja escrito. Medido: **151/151 suites · 2 930 ok · 0 fallos**. Lo que queda sin cubrir (16 líneas) son casi todas `catch` de `localStorage` y la guarda de `guardLocked()`.
>
> **3 nov · V7.01: la exportación del proyecto se prueba entera, y el doble de DOM dejó de mentir.** `tests/export-project.test.js` pasa de la mitad pura a **31 comprobaciones** y cubre las dos ventanas (qué exportar y descargar), el reparto de hojas del PDF, la marca de agua, la numeración, la lista agrupada y el PDF bien formado. **Verde: 31 ok, 0 fallidos**; batería rápida **148/148 · 2 899 ok · 0 fallos · 186 s**; `cover-all` **7/7**.
> Y el fallo que se venía persiguiendo **no era del producto**: `tests/helpers/browser-stub.js` creaba **un contexto 2D nuevo en cada `getContext()`** y, al crearlo, pisaba `canvas._contexto2d`. El navegador devuelve siempre el mismo para el mismo canvas. Como `renderExportPages` vuelve a pedirlo al pintar la marca de agua, el doble borraba el registro de todo lo dibujado antes y **las dos hojas se leían como la misma**. Arreglado en una línea (`return this._contexto2d || contexto2d(this)`), **y se verificó que muerde**: con el doble viejo caen **3** de las 31 (la hoja del esquema, la lista agrupada y la de «0 componentes»).
> Dos cosas que estaban escritas al revés en la prueba y quedaron corregidas: `exportProject()` **no devuelve nada** —es un comando de menú, no una función de biblioteca—, así que pedirle el artefacto era pedirle algo que nunca prometió; ahora se comprueba el **efecto** (qué archivo se descargó, y que no hay PDF cuando no se pidió). Y los nombres de la ventana de entrega van en `<span>` colgados con `appendChild`, que en el doble **no** aparecen en `innerHTML`: se leen los hijos, que es donde están. Otra trampa medida: la marca de «cuántas descargas había» hay que tomarla **antes** del clic, porque la descarga ocurre en el mismo turno en que se resuelve la ventana.
> Y la segunda divergencia del doble, la que estaba apuntada «sin tocar», **también está cerrada**: `Element.closest()` devolvía siempre `null` cuando el navegador devuelve el ancestro que casa. Al arreglarlo salió la razón de fondo —`crear(tag)` **no ponía `tagName`**, así que ningún nodo creado con `createElement` tenía etiqueta y `closest` no reconocía ni su propio botón—, y al ponerla salió una prueba que **mentía**: la del clic en la pista se cerraba con un `Escape` y la aserción decía «el clic cerró la ventana». Ahora la pista cierra de verdad y la prueba comprueba lo que dice. **Se verificó que muerde**: sin `tagName`, cae con «el clic en la pista no cerró la ventana». Medido: 31 ok · 148/148 suites · 2 899 ok · 0 fallos. La siguiente tarea sigue siendo **V7**, su primera fila abierta.
> **Los libros, por fin, se pueden leer — y tres ejemplos ya están comprobados contra el motor.** El CLI de PDF del equipo **no arranca** (127 con cualquier ruta, con y sin espacios: existe el binario y `--help` responde, pero ninguna extracción real funciona). Lo que sí funciona es **PyMuPDF sobre el Python del sistema** —instalado para leer, **no** es dependencia del proyecto: no hay `package.json` ni la app lo usa—. Con eso se leen texto **y figuras** (la página se rasteriza y se mira), que es lo único que permite reconstruir una topología.
> Y ya hay prueba nueva, `tests/libro-ejemplos.test.js` (**3 ok**), con el número salido del libro y montado en el motor: **ej. 2.1** (3 mA sobre 10 kΩ → 30 V, 90 mW, 100 µS), **ej. 4.16** (Thévenin 12,4 V / 2,4 Ω con carga de 8 Ω → 9,538462 V) y **ej. 14.7** (serie RLC 2 Ω · 1 mH · 0,4 µF → ω₀ = 50 krad/s, Q = 25, I(ω₀) = 10 A, I(ω₁) = 10/√2). **Se comprobó que muerde**: con el denominador a 10,5 en vez de 10,4, cae.
> Dos cosas que costaron mirar dos veces y quedan escritas en la prueba: **el libro redondea** (da 9.54 V donde el exacto es 9,538462), y en el 14.7 sus frecuencias de media potencia son **49,01 y 51,01** krad/s, no 49 y 51 — probar en el valor redondeado da 7,035 A en vez de 7,071 y se leería como un fallo del motor que no existe.
> El banco de 60 problemas sigue **verificado contra el motor** (los 60 dan lo que dice su respuesta) pero con la fuente en `sin verificar`: atar sus números a un libro, uno a uno, es lo que queda de este apartado. **Digitales también tiene ya su caso de libro**: `tests/libro-digital.test.js` (**4 ok**) comprueba la numeración de patas del **74LS151** contra la figura 6.50(a) de Floyd —D3=1, D2=2, D1=3, D0=4, Y=5, Ȳ=6, ENABLE=7, GND=8, S2=9, S1=10, S0=11, D7=12, D6=13, D5=14, D4=15, VCC=16— y que con `G` a 0 pasa el dato seleccionado y con `G` a 1 se apaga. El catálogo ya se comprobaba a sí mismo, pero **un pinout cambiado no rompe ninguna prueba de lógica y sí rompe un montaje real**. Se comprobó que muerde: cambiando la pata 1 por D2, cae. Medido: **150/150 suites · 2 906 ok · 0 fallos**.
>
> **2 nov · V8.01 cerrada: las 172 piezas tienen ya su ficha mecánica, y el universo no era 162.** El bloque `mecanica` de `tests/fixtures/hojas/<pieza>.json` guarda en milímetros lo que hace medible un dibujo: el cuerpo (largo, ancho y alto), el paso, las patas, el radio de esquina, la marca de orientación y el color, **con su origen dicho** —`hoja` (12), `anexo-g` (26, las cotas orientativas que el propio plan autoriza para empezar), `norma` (119, JEDEC MS-001 para los integrados) o `estimado` (7)—. Estado: **164 con cotas · 8 declaradas sin cuerpo** (las fuentes ideales: `vsource`, `isource`, `vac`, `iac`, `impedance`, `ground`, `vsource_ac`, `isource_ac` no tienen patas que medir, y la ficha lo dice en vez de quedarse en blanco). **`datasheet.test.js` 46**, con seis reglas que se vieron morder una a una: sin bloque, paso imposible, LED sin marca, caja sin esquina, DIP sin separación de filas y color que no es hexadecimal — cada una con su mensaje exacto.
> Y un hallazgo de cuenta que importa: **el universo real son 172 piezas, no 162**. `cover-parts` cuenta 162 (33 del Traductor + 119 integrados + 10 de análisis, con seis repetidas); pero hay **16 fichas de pieza concreta** del catálogo (`led-5mm-red`, `res-1-4w`, `1n4007`…) que no se llaman como su tipo (`led`, `resistor`, `diode`), así que suman filas propias. El plan decía «34 + 119»; son **164 con cotas de 172**. Lo que **no** está: **7 estimadas** (zumbador, LDR, motor, ACS712, transformador, puente, interruptor genérico: no hay hoja en el árbol para ellos) y **1 duda** (el 74181 de 24 patas, que puede ser DIP de 0,6 in), las dos cosas escritas en la propia ficha y contadas por la prueba, no escondidas. `cover-files` cazó las **172 filas** del registro que faltaban: ya están, y el inventario I-3 pasa de 0 a **152** piezas con las filas 2D y 3D puestas (medirlas es V8.02 y V8.03). Batería completa: **149/149 · 5 999 ok · 0 fallos · 316 s**.
>
> **2 nov · PUERTA DE V6 CERRADA, y el paquete no llevaba la página nueva.** Las seis, en orden: test **149/149 · 5 996 ok · 0 fallos · 342 s**; sondas **113/113 · 1 799 ok · 3 855 s**; `cover-all --strict` **7/7, salida 0**; `cover-ui --strict` **0 controles sin sonda**; `lint-rules` **0 hallazgos**; `build-deploy --keep` con **217 archivos alcanzados, ninguno falta**. Y al abrir la URL publicada saltó lo que ninguna puerta miraba: **`clase.html` no viajaba al paquete** —`FILES` es una lista escrita a mano y la página nueva no entró—, así que el build decía «dist/ listo» y el enlace del pie de la portada habría dado 404 en producción. Ahora entra, y el build **aborta** si hay una `.html` en la raíz que no viaje en `FILES` (la cobertura cuenta ficheros de git, no del paquete: por eso no lo vio). `t-dist-pages` abre también la página (**26**). **Publicado y comprobado desde fuera**: las **13 páginas responden 200** y `t-clase` corre **entera contra `breadwire-beta.vercel.app`: 19 ok** —descarga el paquete, lo abre, entrega, corrige y saca el CSV en el sitio de verdad—. Con esto **V6 queda cerrada con su puerta**; la siguiente fase es V8.
>
> **2 nov · V6.11 cerrada: el paquete de clase sale de la app y vuelve a entrar.** `clase.html` —la **decimotercera** página— tiene las tres pantallas de F6.6 y ninguna habla con un servidor: el profesor elige retos y descarga `*.breadwire-class.json`; el alumno lo abre, ve sus tareas con su enlace y descarga `*.breadwire-result.json`; el profesor suelta los resultados y se lleva la hoja en CSV. **`classpack.test.js` 17** —dos nuevas: la ida y vuelta por el texto (paquete → resultado → hoja → CSV) y el CSV defendiéndose de un nombre con `;`, comillas y salto de línea— y **sonda `t-clase` 19** en Chrome, que hace el viaje **por los archivos** (descarga real, `setInputFiles`, otra descarga) y no por funciones. **Se verificó que muerde**: con la coma en vez del punto y coma en `toCsv`, la suite da **15/2** y la sonda **18/1** con la línea exacta («Alumno,and-2,…»). La sonda cubre las **veinte** fichas (marcar y desmarcar) y la marca de la cabecera, que es el único camino de salida.
> De paso, cinco cosas que la página destapó y quedaron arregladas: los títulos de los retos salían **siempre en español** —son datos en tres idiomas y ahora se elige el de la interfaz: `t-i18n-scan` pasa de **4 a 0** en `clase.html`—, el `placeholder` del título no tenía clave (en y ja, ya la tiene), las fichas y los botones medían **30 y 39 px** de alto, por debajo de los 44 del dedo (`t-mobile` **16/0**), el botón de descarga escribía **amarillo sobre amarillo** (`--accent-ink` vale el propio acento en los temas claros; ahora usa `--on-accent`, como `shell.css`, `editor.css` y `home.css`) y los tres campos de texto **no tenían anillo de foco** (`html input[type=text]:focus` apaga el `outline` y deja un halo que entra con transición). Los dos últimos los cazan `audit-contrast` y `audit-focus`, que no miraban esta página y ahora sí; **se comprobó que muerden**: con el color viejo, `audit-contrast --tema=default` da **1:1** en `#clBuild`, y `audit-focus` marcaba los tres campos. Ahora: contraste **0 por debajo de AA en 14 temas** y foco **0 problemas** en 13 páginas. `cover-ui --strict`: **0 controles visibles sin sonda** en 13 páginas, 1 152 elementos, con las 73 filas de `clase.html` respaldadas por `t-clase` y `t-temas` (**60**). **`js/classpack.js` deja de ser huérfano** —lo carga la página nueva—: la tabla de `planes/huerfanos.json` baja de 8 a 7 y §2 de este documento de 1 034 a 976 líneas. `cover-files` cazó los **cinco ficheros nuevos sin fila** en el registro: ya están. Y la página entra en `audit-pages` (**13/13**), `t-a11y` (**16**), `t-anchos`, `t-i18n-scan` y `cover-strings`. Test completo: **149/149 · 5 996 ok · 0 fallos · 336 s**.
>
> **1 nov · V4 CERRADA: la puerta se midió con la máquina en reposo y bajó de 2 000 ms.** El fallo de `perf.test.js` era de la máquina cargada, no del
> traductor: con el equipo solo, el caso de **100 piezas** pasa de **2 289–2 310 ms** a **1 361 ms** (tope 2 000) y el de **20 piezas** de **268** a **150** (tope
> 300). El resto de la puerta, medido hoy: test completo **134/134 · 5 799 ok · 0 fallos**, **111/111 sondas** (1 707 comprobaciones; la única roja de la tanda,
> `t-erc-panel`, era una **carrera de arranque de la sonda** —miraba la pastilla una sola vez— y quedó 5/5 después de esperarla, sin tocar el producto),
> `cover-all --strict` **7/7** y salida 0 (855 ficheros · 1 042 controles · 22 plantillas), `cover-ui` **0 sin sonda**, `lint-rules` **0 hallazgos**, paquete de
> **204 módulos, ninguno falta**, y **la URL publicada comprobada**: `breadwire-beta.vercel.app/circuitos.html` responde **200** y sirve el `app.js` nuevo.
> **No se tocó el umbral**: se volvió a medir, que era la primera de las dos salidas que dejó escritas el parte de ayer.
>
> **1 nov · `perf` se volvió a medir con el equipo libre y la puerta del test se cierra.** Con la máquina al **10 % de CPU** (el cliente de juego ya no estaba),
> el caso de **100 piezas** da **1 654 ms** con tope de 2 000, las **80** dan **1 104** y las **20** dan **134** con tope de 300: `perf.test.js` **5 de 5 en verde**.
> Con eso el test completo da **145/145 · 5 909 ok · 0 fallos · 408 s**. **No se tocó el umbral**: la diferencia con los 2 069 ms de hace un rato era la carga del
> equipo —52 % de CPU y un juego usando 10 GB—, exactamente el mismo diagnóstico que en V4, y por eso la regla es volver a medir y no bajar el listón.
> `cover-all --strict` sigue en **7/7** (878 ficheros · 1 060 controles · 22 plantillas).
>
> **1 nov · V6.10: cada paso de una lección abre el ejemplo que promete.** La lección del Arduino prometía tres sketches —parpadeo, pulsador y
> semáforo— y los tres abrían el parpadeo. La causa no era el enlace: `digital.html?ejemplo=…` se aplicaba **antes** de que el arranque montara su
> ejemplo, y montarlo rehace el laboratorio entero, así que el sketch pedido se perdía por el camino (medido: `ta.value` con 307 caracteres del
> pulsador y, 400 ms después, 291 del parpadeo). Ahora se aplica cuando la página ha terminado de arrancar, en el mismo momento en que se pulsa la
> pestaña, y con una guarda: si lo que hay en el editor es de alguien y no el parpadeo de fábrica, **pregunta antes de pisarlo** —el diálogo de la
> página, como en los otros entornos—. `t-lessons` sube de 20 a **33**: los tres pasos del Arduino abren su sketch (se compara la primera línea con
> la del fichero de sketches, no con lo que la página dice de sí misma), los tres son distintos entre sí y los doce pasos de los otros entornos abren
> su ejemplo con el desplegable en el id pedido. **Se verificó que muerde**: antes del arreglo, `boton` y `semaforo` daban rojo con «// Parpadeo…».
> `t-ask` sube de 21 a **24** y añade el caso del sketch propio en los dos temas. Y de paso, la auditoría de `cover-ui` cazó una fila del manifiesto
> que mentía (`home.html|data-open=3` decía tener sonda y su evidencia no la tenía): las 28 plantillas de `entornos.json` se abrían por su URL, sin
> pulsar su tarjeta. Ahora `t-templates` abre **las 40 pulsando su tarjeta** (23 ok, 86 s) y las 40 filas quedan respaldadas: `cover-ui --auditar`
> **«Todas las filas tienen su respaldo»**, 765 controles con sonda, `--strict` en 0 sin sonda. Mirado en Chrome a 1 280 y 375.
>
> **1 nov · V6.09: cinco lecciones, cada una con su progreso.** De una a cinco: «Del esquema a la protoboard», «El condensador: carga, descarga y filtro»,
> «El Arduino: del sketch al pin» y «Corriente alterna: fasores y desfase», todas de tres pasos que cruzan entornos y abren un ejemplo de verdad.
> `lessons.test.js` sube a **19**: cinco con id único, los tres niveles, título y texto de cada paso en los tres idiomas, **cada paso apunta a un ejemplo que
> existe en su entorno** —los ids se leen de los módulos que los pintan, y los del traductor del mapa de `js/editor/main.js`, que es donde están—, la página
> existe, el entorno del paso es el de esa página y el progreso de las cinco se guarda por separado sin pisarse. `t-lessons` sube a **20** y además empieza la
> del Arduino: abre el IDE con el sketch cargado y la barra en el paso 1 de 3. Y la portada dejó de decir «Una lección guiada»: ahora «Lecciones guiadas», con
> la frase **sin cifra de lecciones** (una cifra escrita a mano es justo lo que quitó V6.00) y las cinco tarjetas en rejilla —dos columnas en escritorio, una en
> el móvil—, mirado en Chrome a 1 280 y 375.
>
> **1 nov · V6.07 y V6.08: 20 retos, cada uno con una solución que el motor acepta.** Diez retos nuevos —AND y OR de 3, NOR, XNOR, paridad par de 4,
> comparador de igualdad de 2 bits, sumador completo, mayoría de 5, comparador de dos números de 2 bits y BCD a 7 segmentos (7 salidas, el tope de la
> app)—, ordenados de 5 a 45 minutos y repartidos **7 de principiante · 7 de intermedio · 6 de avanzado**. `challenge.test.js` sube a **15**: cada nivel
> con al menos cuatro; cada tabla contra su definición fila a fila; **la solución de los 20 pasa con 1.0 y dos respuestas malas por reto fallan con la
> celda señalada** (40 tablas malas); y el motor saca la expresión mínima de cada salida —en suma de productos **y** en producto de sumas—, la expresión
> vuelve a llenar la columna y sale la misma tabla, con los términos cubriendo los unos justos y ningún cero. La portada dice **20** sola (lo que compró
> V6.00). Y se corrige de verdad en el navegador: sonda nueva **`t-reto`** (**14 ok**, 11 s) que empieza un reto desde el selector, rellena la tabla
> pulsando las casillas, pulsa «Comprobar» y ve «¡Correcto!» con el acierto apuntado; con otro sin rellenar, el fallo con su pista. **Se verificó que
> muerde**: una celda puesta a `x` tumba cuatro comprobaciones, el viaje por el motor entre ellas. Trampa repetida de las sondas: al empezar el segundo
> reto la app pregunta antes de pisar la tabla guardada y la tarjeta no navega; se borran las claves de Digitales antes de pulsar, que es el alumno que
> llega sin nada.
>
> **1 nov · V6.06: ninguna plantilla rota, y una trampa del propio comprobador.** `t-templates` abre ahora **las 40** por el camino del alumno —las de
> `entornos.json` entrando por su URL, las de `index.json` pulsando su tarjeta en el selector— y exige cero errores de consola y que llegue el contenido de
> verdad (el desplegable con su id, la tabla con sus variables y salidas, el IDE con el sketch, el esquema con piezas): **23 ok en 87 s**. **La primera
> versión dio siete del Simulador por rotas y no lo estaban**: abría las 40 en la misma pestaña y la app guarda su circuito al salir, así que la siguiente
> encontraba trabajo guardado y preguntaba antes de pisarlo —con la pregunta en pantalla no carga nada y el desplegable se queda con el ejemplo anterior—.
> Se arregla abriendo cada una en **contexto nuevo**, que es además el caso que importa: el alumno que abre una plantilla no tiene nada guardado. Se verificó
> que muerde: con `?ejemplo=wheatston` en el índice, la sonda nombra «Puente de Wheatstone equilibrado» y falla. `cover-templates` **40/40**. El tope de la
> sonda sube a **360 s** (87 medidos, y en la puerta van varias tandas de Chrome detrás).
>
> **1 nov · V6.05: la dificultad, ordenada de verdad.** La portada prometía «plantillas ordenadas por nivel» y `elegir()` las agrupaba **por
> entorno** y, dentro de cada grupo, en el orden en que están escritas en el fichero: la lista iba 10, 20, 30, **60** minutos y volvía a 10. Ahora manda
> el **nivel**, después el **tiempo** y sólo luego el entorno y el título. `tests/dificultad.test.js`, **9 comprobaciones** —nunca baja, no falta
> ningún escalón, cada nivel es un escalón y no un pico, los tiempos medios suben, los minutos son enteros de 5 a 180, **barajar los índices da la misma
> lista**, la primera es de 5 min y la última es la más larga—; la prueba muerde (con el comparador viejo, 4 de 9 en rojo). La sonda `t-templates` sube
> a **22** mirando el orden de las tarjetas en el DOM, y mirado en Chrome a **1 280 y 375**: 40 tarjetas de «LED con resistencia» (5 min) a «BCD a 7
> segmentos» (60 min). **De paso, un hallazgo**: `tests/links.test.js` estaba escrita desde V1.20 y **no estaba registrada** en `tools/test.js`, así que
> el test completo nunca la ejecutó; registrada y verde (5 ok). El test completo pasa a **149 suites**. Lo que **no** se tocó: el salto de 25 a 60 minutos
> dentro de las avanzadas. El BCD son 70 casillas y es la plantilla más larga a propósito; retocar su tiempo para que la escalera salga más suave habría
> sido inventar el dato, y lo que la tarea pide es que no falte ningún escalón, no que todos midan lo mismo.
>
> **1 nov · V6.04: las 40 con su prueba.** `tests/plantillas-40.test.js`, **41 comprobaciones**: 12 digitales contra su función calculada, 14 de
> Análisis montadas y resueltas con la cuenta a mano (4 V, 2,286 V, 1,946 V, 10,476 A, 220 V, 37,9 mA, 4,8 V, 5 V, 6 V, 6 V…), 8 del Simulador sin
> avisos, 4 sketches de Arduino compilados y 2 del Traductor enganchadas a la URL. **Sin verificar, y escrito**: las tres del Simulador que son de
> onda se comprueban como montaje, no como forma de onda (eso es del osciloscopio). Se verificó que la prueba muerde: con 4,9 en vez de 4,8 falla.
> `cover-templates` **40/40**.
>
> **1 nov · V6.03: las 40 fichas.** Cada plantilla declara **qué se aprende** (es/en/ja) y **qué pieza es la clave**, y la tarjeta lo enseña
> («▸ Que un LED necesita una resistencia…» · «Pieza clave Resistencia»). La pieza se valida contra los catálogos —un `74xx` tiene que existir en el
> laboratorio, un nombre de pieza tiene que estar en la paleta—, así que una ficha con una pieza inventada **falla**. `templates.test.js` **20**,
> `t-templates` **20**, mirado en Chrome a 1 280 y 375 en los dos idiomas.
>
> **1 nov · V6.02 CERRADA: 40 plantillas.** Seis ejemplos nuevos de Análisis —**trifásica** (220 V de fase, 2,2 A, 1 452 W), **acoplamiento**
> (k = 0,5, M = 100 mH, 0,7 H a la fuente), **escalera** (4,8 V), **superposición** (5 V), **máxima transferencia** (18 mW) y **Wheatstone**
> (6 V en los dos nudos medios)—, cada uno comprobado contra el motor con la cuenta a mano antes de entrar. Reparto: **8 C1 · 6 C2 · 12 digitales ·
> 4 Arduino · 8 Simulador · 2 Traductor = 40**. `cover-templates` **40/40**, la portada dice **40** sola, el selector enseña **40** tarjetas y
> `t-circuitos` **35** y `t-templates` **18** siguen en verde.
>
> **1 nov · V6.02, segunda tanda: 34 de 40 y el IDE con `?ejemplo=`.** Cuatro plantillas de Arduino (blink, pulsador, semáforo, contador) que abren
> `digital.html?ejemplo=<sketch>`: el IDE lee el parámetro, pone placa si no hay, carga el sketch por el camino de su desplegable y abre su pestaña **al
> terminar el arranque** (pulsarla antes no sirve: el arranque repone la vista guardada). `t-arduino` **31** —abre la URL, mira pestaña, sketch y consola—,
> `cover-templates` **34/34** y la portada dice **34** sola. **Faltan seis**: cuatro del traductor y dos de Circuitos 2 (trifásica y acoplamiento).
>
> **1 nov · V6.02, primera mitad: 30 plantillas de 40.** Ocho tablas de verdad nuevas —OR, NAND, NOR, XOR, XNOR, sumador completo, decodificador de 2 a 4 y
> multiplexor de 2 a 1—, cada una comprobada **contra su definición** y no contra su propio fichero (`templates.test.js` **19**). `cover-templates` **30/30**
> abren y dibujan, `t-templates` **18** ok, y la portada ya dice **30** sola: es lo que compró V6.00. **Faltan diez**: traductor (6), trifásica y
> acoplamiento en Análisis (2) y Arduino (4) — este último pide que `digital.html` entienda `?ejemplo=`, que hoy no entiende.
>
> **1 nov · V6.01: las cuatro plantillas, auditadas y con su fuente declarada.** `templates.test.js` sube a **11**: cada entrada del índice lleva
> `source` —`verificado` sólo si la referencia existe en `docs/FUENTES.md`, y `sin verificar` con un motivo escrito—. Las cuatro digitales quedan
> **`sin verificar` con motivo** (§1.5): su función es una definición de lógica y no hay extractor de PDF para citar página, ni hoja del 7447 en
> `docs/FUENTES.md`. Abren y simulan: `cover-templates` **22/22** y las tablas de verdad de la suite. **Sin verificar por ahora**: que cada plantilla
> digital llegue del esquemático generado a la placa — lo cubre el camino general del laboratorio, no una prueba por plantilla; lo cierra **V6.04**.
>
> **1 nov · V6.00: la portada ya no escribe las cifras, las cuenta.** La frase de «Aprender y enseñar» decía «22 plantillas y 10 retos» con los dos números
> escritos en el HTML; el día que se añada una plantilla, la portada seguiría diciendo 22. Ahora lleva **huecos `{n}` y `{m}`** y los rellena
> **`js/home-counts.js`** con el **mismo filtro** que el selector (22 = 4 de `index.json` + 18 de `entornos.json`; 10 retos). `tests/portada-cifras.test.js`,
> **8 comprobaciones** —incluida que el HTML no lleve ni un dígito en esa frase y que las claves inglesa y japonesa conserven los huecos—. `t-home` **23 ok**
> y la frase mirada en Chrome a **1 280 y 375 px** (sale «One guided lesson, 22 templates sorted by level and 10 self-grading challenges.»).
>
> **1 nov · build y URL real: el último punto de la puerta de V5.** `build-deploy.js --keep`: grafo de **213 archivos alcanzados, ninguno falta**;
> `master` subido a GitHub (`da27b47..1bed0ea`, los dos commits de hoy son de documentación, sin cambio de producto). La URL publicada,
> **abierta de verdad**: las **nueve páginas responden 200**, la tarjeta **Exportar** de V5.21 está en `circuitos.html` servido por Vercel,
> `js/circuitos/exportar.js` y `js/circuitos/app.js` 200, los tres vendor (three, blockly, supabase-js) 200 y `translator.js` 200.
> Ojo con el marcador: la `VERSION` del `sw.js` de Vercel **nunca** coincide con la de un build local, porque Vercel minifica con esbuild
> (`installCommand`) y el build local no — contenido distinto, hash distinto. La comprobación buena es de contenido (un fichero creado en la
> fase que responde 200), no de versión. Con esto la puerta de §0.3 queda completa para V5: test 145/145, sondas pasadas, cover-all 7/7,
> build y URL real, ESTADO y CHANGELOG al día, registro sin rojos. **V5.22 queda «sin verificar»** (no hay ngspice en este equipo): no bloquea (§0.5).
>
> **1 nov · V5.24: los 168 temas, cada uno con su estado, y tres citas falsas.** `temario-check` gana la comprobación que le faltaba: **que la prueba que cita
> cada tema exista** —suite en `tests/` **y registrada** en `tools/test.js`, sonda en `tools/`—. Encontró **9 temas que citaban `acoplamiento.test.js`** cuando la
> suite se llama `circuitos-acoplamiento.test.js`, **A12.02 citando `complex.test.js`** (que no existe: la aritmética compleja la prueba `mna.test.js`) y que el
> comprobador **no miraba los bloques 12-14** —tres columnas, la prueba en otro sitio— porque leía dos posiciones fijas. Los tres, arreglados. **Dos trampas del
> comprobador**: en Windows `existsSync('tests/TRAFO.test.js')` da cierto porque no distingue mayúsculas (se exige el nombre exacto en el registro), y contar cada
> línea de una lista como fallo decía «12 fallos» donde había uno. **168 de 168 con estado**: 159 con prueba que existe · 9 fuera del motor con decisión escrita ·
> 0 sin estado. Un tema sin prueba y sin motivo **sí falla**. Y `temario-check` entra en `cover-all`.
>
> **1 nov · V5.23: cada botón, con su sonda, y 76 filas que mentían.** `cover-ui` gana **`--auditar`**: cruza el manifiesto con la **evidencia** de cada sonda y
> falla si una fila dice tener sonda y esa sonda no pulsó el control. Salió lo que tenía que salir: **76 filas** decían «lo pulsa `t-ui-vivo`» y esa sonda **no las
> había pulsado nunca** —el manifiesto las heredó de una tanda anterior—. Se limpiaron, `t-ui-vivo` pulsó **74** (todas responden), `--declarar` las rellenó y ahora
> hay **727 con sonda y 0 sin respaldo**. **Dos defectos de la sonda, arreglados**: pulsar el botón de japonés dejaba la app en japonés para el resto de la tanda
> —las claves pasaban a estar en japonés— y ahora se fija el idioma en cada carga con la clave real (`wireboard.lang.v1`); y medía el centro del control sin
> centrarlo antes, así que uno pegado al borde salía «tapado por la barra de estado» sin que nadie lo tapara. **Registrado como B-2, sin arreglar**: con la barra
> de estado en rojo y la ventana baja, la barra puede quedar sobre la última pieza de la paleta; se alcanza desplazando, pero es un defecto de disposición.
>
> **1 nov · V5.21: los tres formatos de exportación, y el PDF escrito a mano.** `js/circuitos/exportar.js` (puro) y seis comprobaciones nuevas en
> `tests/export.test.js` (**12**). **CSV** con BOM, `;` y CRLF —el convenio del entorno digital—, una fila por pieza y R1 a **4,5 V**. **Netlist `.ac`**: una línea
> por pieza con sus dos nodos y su valor, `.ac dec n desde hasta` **sólo si hay fuente de alterna** (si no, lo dice), la impedancia genérica partida en R + L/C a
> la frecuencia del análisis y el polímetro sustituido por su impedancia interna. **PDF 1.4 a mano**, sin dependencias: la prueba comprueba cabecera, catálogo,
> página, el texto en el flujo, que **cada entrada del xref apunta a su objeto** —que es lo que hace que un visor lo abra— y que **tildes y grados sobreviven**
> en cp1252. Tarjeta **Exportar** con tres botones que dicen qué han descargado. `t-circuitos` **35**.
>
> **1 nov · V5.18: los instrumentos, con su error por carga medido.** El **polímetro** entra en Análisis con sus **tres modos** —voltímetro, amperímetro y vatímetro— y
> con su **impedancia interna**: **Rv = 10 MΩ**, **Ra = 0,1 Ω**. `tests/instrumentos.test.js`, **7 comprobaciones**, cada desviación contra su cuenta: el voltímetro
> en un divisor de 9 V con dos 10 kΩ lee **4,4978 V** en vez de 4,5 y el error es exactamente **Rth/(Rv+Rth) = 0,05 %**; el amperímetro lee **8,9991 mA** en vez de 9;
> el vatímetro mide la potencia del ramal con la tensión del **nudo de alimentación** —no la caída de su bobina— y su lectura **incluye lo que disipa su propia
> bobina**, que es la diferencia con I²R y se dice; en una carga reactiva pura sólo marca eso, **Ra/|Z| = 1,6·10⁻³** de la aparente. En la paleta hay grupo
> **Instrumentos**, el panel deja elegir qué mide y la lectura sale en **«Marca»**. `t-circuitos` sube a **34**.
>
> **1 nov · V5.17: el Bode completo, con cursor que lee en cualquier frecuencia.** `analysis.js` gana `lecturaEn(res, f)`, que interpola en **log(f)** entre los dos
> puntos que rodean a `f` y devuelve dB, fase y módulo; marca `exacto` cuando cae justo encima de un punto muestreado. `tests/bode.test.js` sube a **17**: lee
> exacto donde se muestreó, interpola la media en la media geométrica, **no se sale por los extremos** y **en el corte lee 3,01 dB por debajo del máximo**. En la
> vista, un **deslizador de cursor** mueve una vertical punteada por los dos gráficos y escribe frecuencia, dB y fase; mover el cursor **no vuelve a barrer** —usa el
> último barrido guardado, que 260 resoluciones por píxel no hay quien las pague—. `t-circuitos` sube a **33**.
>
> **1 nov · V5.16: el diagrama fasorial, con la geometría aparte y probada con números.** `js/circuitos/fasores.js` (puro) y `tests/fasores.test.js`, **8 comprobaciones**:
> la escala es un **número redondo de la escalera 1-2-5** —y nunca se queda corta ni se pasa de una década—, el fasor más largo cabe en el radio útil, el eje
> imaginario va **hacia arriba** como en la pizarra, los ángulos salen en grados de −180 a 180, la etiqueta se lee («10 V ∠ 0°») y el arco de ángulo no existe a 0°
> y es **antihorario** en el sentido positivo. En la vista, cada vector lleva **su ángulo escrito**, la circunferencia marca una **escala redonda** en vez del máximo,
> y el fasor de la **pieza elegida** se destaca con su arco. `t-circuitos` sube a **32**, con dos comprobaciones nuevas.
>
> **1 nov · V5.15: «cómo se resuelve», y dos defectos de balance que salieron al enseñarlo.** `js/circuitos/explain.js` y `tests/explain.test.js`, **9 comprobaciones** sobre
> **ocho circuitos** que usan todos los tipos de pieza. Los cinco pasos con sus números: impedancias (las del motor, una a una), ecuaciones de nudo, matriz A·x = b
> (cuadrada y con sus filas), solución (**idéntica** a `analyze`, a 1e-12: no es una segunda implementación) y balance. Se exige además **A·x − b = 0** en todas
> las filas, con residuo **< 1e-9** en los ocho. El motor gana `trace` (matriz y vector, sólo si se piden) y **salieron dos defectos de verdad**: la fuente
> trifásica registraba **sólo la potencia de la fase a**, así que el balance salía con un tercio de lo entregado; y el **transformador ideal** contaba su potencia
> dos veces. Ahora la trifásica suma sus tres fases y el transformador registra **cero** —transmite, no absorbe—. Tarjeta **«Cómo se resuelve»** en la vista de
> calculadora; `t-circuitos` **30**. Lo que no se puede afirmar: «coincide con el libro en los 60» —no hay extractor de PDF—; lo probado es que lo que se enseña
> es lo que el motor hace, y que el motor coincide con las 60 respuestas del banco.
>
> **1 nov · V5.14: el banco de 60 problemas, y cuatro montajes míos que estaban mal.** `tests/fixtures/banco-problemas.json` y `tests/circuitos-libro.test.js`,
> **60/60 en verde**: **20 de continua**, **25 de alterna**, **10 trifásicos** y **5 de acoplamiento**, cada uno con sus datos y su respuesta calculada **a mano**
> con su fórmula (en Python, para que sea una implementación distinta de la del motor) y comprobada **contra el motor** al montarlo, con 1e-5. **La fuente va
> `sin verificar` con motivo en los 60** —no hay extractor de PDF aquí y §0.4 prohíbe inventar una cita—, y el test **falla si alguien pone «sin verificar» sin
> decir por qué**. **Cuatro montajes míos estaban mal y los cazó el banco**: dos fuentes en paralelo en la superposición (un corto entre dos tensiones), el desfase
> del inductor en vez del de la impedancia total en la resonancia, el fp de la resistencia en vez del del conjunto, y un secundario cortocircuitado que dejaba el par
> acoplado sin M. Los cuatro se corrigieron en el montaje; el motor no se tocó.
>
> **1 nov · V5.13: los ocho filtros, con el corte buscado y comprobado contra su fórmula.** Ocho plantillas en `js/circuitos/laplace.js` —paso bajo y alto RC, bajo y alto
> RL, banda y rechazo RLC serie, y los dobles RC de paso bajo y alto—. El corte de **−3 dB** se busca **numéricamente** (barrido logarítmico de 6 000 puntos y
> bisección) y se compara con la **fórmula cerrada** de cada una: acierta en seis formas distintas con error **< 0,05 %**, que es lo que demuestra que la búsqueda
> sirve. El **paso banda** da f₀ = **1 591,5 Hz**, ancho **318,3 Hz** (R/2πL), media geométrica de los cortes = f₀ y **Q = 5**. El **rechazo** cae a −3 dB en las
> **mismas** frecuencias que el paso banda —|H_pb|² + |H_rechazo|² = 1— y anula en f₀. **Una cuenta mía estaba mal y la cazó la prueba**: el paso alto doble no
> corta en 0,6436/(2πRC) como el bajo doble, sino en **1,5538/(2πRC)**; los dos factores son inversos. La tarjeta «Polos y ceros» gana un **selector de plantilla**.
>
> **1 nov · V5.12: Laplace, polos y ceros, y el fasor como caso particular.** `js/circuitos/laplace.js` (puro, raíces por **Durand-Kerner**) y `tests/bode.test.js`,
> **9 comprobaciones** con los tres casos de la ficha. **Primer orden**: el RC de 1 kΩ y 1 µF tiene el polo en **−1000**, margen 1000, y en ω = 1/RC el módulo es
> **1/√2** con fase **−45°**. **Segundo orden**: el RLC de 10 mH, 1 µF y 20 Ω da polos **−1000 ± j·√99e6**, subamortiguado, y en ω₀ el módulo vale **Q = 5** exacto;
> con 2 kΩ pasa a sobreamortiguado y los polos se vuelven reales. **Inestable**: polo en **+1** → margen −1; polo **en el eje** tampoco cuenta; y un **cero cancela un
> polo**. Y lo que ata esto al resto: **H(jω) coincide con el motor** en el mismo RC, parte real e imaginaria con 1e-9. Tarjeta **«Polos y ceros»** en la vista de
> calculadora, con H(jω) a la frecuencia del análisis.
>
> **1 nov · V5.11: la corrección del factor de potencia, con un defecto de verdad arreglado.** `js/circuitos/potencia.js` y `tests/potencia.test.js`, **8 comprobaciones**.
> Caso de clase: **10 kW con fp 0,6 en atraso, 220 V y 60 Hz**, a **0,9** → Q_C = **8 490 var**, **C = 465,3 µF**, la corriente baja de **75,76 a 50,51 A**
> (**33,3 %** menos) y la potencia activa no cambia. **El defecto**: comparar las tangentes **con signo** hacía que a una carga **capacitiva** se le añadiera un
> condensador, que la empeoraría; lo correcto es comparar el **módulo** del desfase. Lo cazó la prueba «una carga capacitiva tampoco». Se prueba además que una
> resistiva no lleva condensador, que si ya se pasa del objetivo no se añade nada, que sin tensión o sin frecuencia no se inventa nada, que C se dobla con la
> potencia y baja a la cuarta parte al doblar la tensión, y los ángulos 53,13° y 25,84°. En la barra de estado, la carga dice su **fp total** y el condensador
> que la lleva a 0,95. **Contra el libro: `sin verificar`** con motivo — no hay extractor de PDF aquí y no se copia un enunciado a ojo.
>
> **1 nov · V5.10: los teoremas menores, cada uno contra el motor.** `js/circuitos/teoremas.js` (puro) y `tests/teoremas.test.js`, **7 comprobaciones**. **Millman**:
> tres ramas en paralelo (10 V/1 k, 5 V/2 k, 0 V/1 k) dan **5 V** y **400 Ω**, y el motor da 5 V en el nodo común. **Reciprocidad**: en una T de tres 1 kΩ la
> corriente de puerta es **3,333 mA** con la fuente en la 1 y lo mismo con la fuente en la 2 —medida en la puerta cortocircuitada con una fuente de 0 V, que es
> la formulación correcta; la primera versión medía una rama interna y no era el teorema—. **Sustitución**: cambiar la rama de 3,333 V por una fuente de ese valor
> deja el resto idéntico. **Compensación**: +100 Ω en 1 kΩ cambia la corriente **0,4167 mA**, y la fórmula con **Z_th = 500 Ω** coincide con el motor. **Dualidad**:
> la admitancia del dual es la impedancia del original (10 − j990 a ω = 1000) en cuatro frecuencias y en resonancia. En el panel, una pieza pasiva enseña **ΔI si
> su impedancia cambia un 10 %**.
>
> **1 nov · V5.09: la superposición, y la suma que no es de fasores.** El motor gana dos cosas pequeñas: cada fuente de alterna puede llevar **su propia**
> `freq` y `analyze` acepta **`soloFreq`**, que apaga las que no son de esa frecuencia. Encima, `js/circuitos/superposicion.js` (puro) y `tests/superposicion.test.js`,
> **8 comprobaciones** sobre dos fuentes en serie con una resistencia (10 V a 60 Hz y 5 V a 180 Hz): cada frecuencia se resuelve **sola** (10 y 5 V, no 15); la suma
> es **en el tiempo** y da v(0) = **√2·15 = 21,21 V**; en **t = 1/240 s las dos valen cero a la vez** —lo que una suma de módulos no acertaría—; con fasores de pico
> no se multiplica por √2; y el máximo de la suma **no es el de ninguna de las dos**, comprobado contra la fórmula cerrada barriendo un periodo. En pantalla, la
> barra de estado avisa cuando hay varias frecuencias y el panel de la pieza añade **v(t) en un instante** que se escribe, con la aportación de cada frecuencia.
>
> **1 nov · V5.08: los cuadripolos, con su tarjeta en la pantalla.** `js/circuitos/cuadripolos.js` y `tests/cuadripolos.test.js`, **11 comprobaciones** sobre una
> **T de 10/30/20 Ω**: sus Z se leen del dibujo (40 · 30 · 30 · 50) y de ahí salen **ABCD** (4/3 · 110/3 · 1/30 · 5/3, con **AD − BC = 1** comprobado a mano), **Y**
> (la inversa, con **Z·Y = I** hecho a mano) y **h** (22 · 0,6 · −0,6 · 0,02). Se comprueba la **ida y vuelta** entre las cuatro familias, **recíproca** y
> **simétrica**, **con carga** (Zin = **31 Ω** con 50 Ω), la **serie** [1, Z, 0, 1] y la **derivación** [1, 0, Y, 1] —y que con C = 0 los Z **no existen**, en vez de
> inventar un número—, la **cascada** (serie de 10 Ω y 0,1 S dan [[2, 10], [0,1, 1]]) y una red compleja con bobina y condensador. En la vista de calculadora hay
> una tarjeta **«Cuadripolo»** con cuatro casillas que aceptan cualquier expresión (`4/3`, `j10`) y una carga; sin ella el módulo sería una isla y el inventario de
> huérfanos lo cazaría. `t-circuitos` sube a **25** e I-2 a **1 050 elementos · 0 sin sonda**.
>
> **1 nov · V5.07: la trifásica, con la teoría aparte y el motor debajo.** `tests/trifasica.test.js`, **14 comprobaciones**, y un módulo puro nuevo
> (`js/circuitos/trifasica.js`: secuencias, V_L/V_F, potencias, dos vatímetros, Y↔Δ, corriente de neutro) más una **fuente trifásica de cuatro patas** que son
> tres fuentes de tensión compartiendo el neutro. Teoría: las tres fases **suman cero**, V_L = **√3·V_F y 30° por delante**, 220 V y 22 A por fase con fp 0,866
> dan **14 520 VA**, y con φ = 90° **un vatímetro marca negativo** y P sigue siendo 0. Motor: estrella equilibrada **22 A por fase** y **neutro a cero**; **sin
> neutro cableado, lo mismo**; desequilibrada 10/20/40 Ω da 22, 11 y 5,5 A con **14,55 A** por el neutro; en **triángulo** la de línea es **√3** la de fase y
> son los mismos 22 A de la estrella equivalente; **acb gira al revés**; en continua **se apaga** con su mensaje. El panel pinta **V de línea, I de neutro y S
> total**. **Una prueba mía estaba mal** (pedía −150° para b en acb; son 90°, porque en acb b va por delante): se corrigió la expectativa, no el motor.
>
> **1 nov · V5.06: el transformador, y una sola pieza nueva para las tres formas.** `tests/trafo.test.js`, **12 comprobaciones**. El **ideal** (`transformer`, cuatro
> patas) va con **una incógnita** —la corriente del secundario— y una restricción, no con una bobina enorme y k = 1: n = 2 con 10 V da **5 V** y **25 mA** en el
> primario, n = 0,5 eleva al doble y pide cuatro veces la corriente, la impedancia vista es **n²·Z_L** y el balance de potencia cierra por debajo de 1e-9. El punto
> invertido cambia el signo de v₂ y de i₂ **y deja igual el del primario**: sigue entregando la misma potencia, que es lo correcto. **El real no es otra pieza**:
> es un par de bobinas acopladas con su **resistencia de devanado `r`** —ahora en `impedanceOf` y en la diagonal del par— y sale v₂ = **9,8039 V** frente a los
> 9,80392 de la cuenta sencilla; esa diferencia de 1,2·10⁻⁵ **es la magnetización**, y se dice. **El autotransformador** son esas dos bobinas en serie. Y una
> trampa que costó una prueba: la primera versión de la prueba pedía que la corriente del primario cambiara de signo con el punto invertido, y **no cambia** —lo
> que cambia es la del secundario—; la prueba estaba mal, no el motor.
>
> **1 nov · V5.19 y V5.20: las unidades y la calculadora, con 310 y 100 casos.** `tests/units.test.js` (**310 entradas**, la ficha pedía 300): notación **RKM**
> (`4k7`, `2M2`, `1n5`), sufijo al final, **coma decimal**, **polar** con `∠` y **rectangular**. Lo que faltaba de verdad era la RKM: el analizador leía
> `10µ` y `2.2k`, pero `4k7` se partía en 4·k·7 y no había `k` que multiplicar; ahora el multiplicador puede ir **en medio** y lo que sigue son decimales.
> Se prueban los pares que se confunden (`1M` contra `1m`, y `4K7` con K mayúscula) y que `10max` **no** sea 0,01. `tests/calc.test.js`, **100 expresiones**
> más 8 comprobaciones de contrato: rectangular ↔ polar sin pérdida, `ans`, `ω` atada a la frecuencia y **ocho errores que dan mensaje** en vez de un número.
> La nota de la calculadora en `circuitos.html` ya cuenta la notación RKM, en los tres idiomas.
>
> **1 nov · V5.04: los seis elementos que faltaban en Análisis.** `tests/elements.test.js` (nuevo, **11 comprobaciones**): **admitancia** (9 V sobre 1 mS dan
> 9 mA; dos en serie reparten como resistencias invertidas), **VCVS** (μ = 2 sobre un divisor de 4,5 V da 9 V, y en CA multiplica el **fasor** —módulo 3·10/√2
> y −45°—, no sólo el módulo), **VCCS** (g = 1 mS con 4,5 V de mando mete 4,5 mA en 1 kΩ), **CCVS** (r = 1 kΩ con 3 mA de mando da 3 V), **CCCS** (β = 2 con
> 3 mA mete 6 mA) y el **operacional ideal** (seguidor que copia 2,5 V y no inversor con 1 + R2/R1 = 10). Las cuatro controladas tienen cuatro patas —0 y 1
> la salida, 2 y 3 el mando— y en las de **corriente el mando es un corto de 0 V que se cablea en serie** con la rama medida: no hay que elegir nada en el
> panel, se cablea, que es como se dibuja en la teoría. **Dos convenios que hubo que fijar midiendo**: la fuente de corriente controlada **entra por la pata
> 0** como una `isource` (si no, la carga veía −4,5 V), y la tensión del operacional es la de su **nodo de salida** respecto de la tierra, no la del puerto.
> Los seis tipos están en `DEVICES`, en `symbols.js` con su símbolo, en la paleta con su grupo «Controladas», en el panel con su unidad y **sobreviven al
> guardado** (`sane()` los admite). `instrumentos`, `trifásica` y `cuadripolo` no entran aquí: son V5.18, V5.07 y V5.08, cada una con su suite.
>
> **1 nov · V5.05 cerrada: las bobinas acopladas, que estaban hechas y sin commitear.** `tests/circuitos-acoplamiento.test.js`, **16 comprobaciones**: M =
> k·√(L1·L2) con el convenio de puntos (en serie aditiva L = L1 + L2 + 2M), el término cruzado en la matriz con una incógnita de corriente por bobina, el
> acoplamiento que sobrevive al guardado y la pareja borrada que deja la bobina suelta sin romper el fichero. El motor (`coupledPairs`, `mutualOf`), el panel
> (`coupleEditor`) y el saneado estaban escritos en el árbol de trabajo desde el 30–31 de octubre y **no se habían commiteado**; se han verificado y entran con
> su fila. **Con esto V5 pasa de 3 a 5 tareas cerradas.**

>
> **1 nov · V4.01: cada botón del simulador, con la herramienta delante.** `cover-ui --strict` → **1 036 elementos** en once páginas, **0 visibles sin
> sonda** y **0 deshabilitados sin motivo**; del simulador, **76**. Los pulsa `t-sim-buttons` (480 s, recarga por botón) más `t-sim`, `t-sim-store`, `t-scope` y
> `t-analog`. El manifiesto sale de la **evidencia** del grabador, no de escribirlo a mano. **Con esto V4 queda cerrada por tareas**: falta su puerta.
>
> **1 nov · V4.12: las cuatro vistas, con diez circuitos y a 375.** `tools/t-sim.cjs` (nuevo, 400 s en la tabla), **9 comprobaciones**. Los ocho ejemplos que
> carga la app más dos montados con la paleta: en cada uno el 2D dibuja **las mismas** piezas que el esquemático, el 3D tiene lienzo y la traza su pantalla; las
> tres pestañas cambian de vista y no hay un error de consola. A 375 también. **Dos tropiezos, los dos míos**: sembrar el `localStorage` a mano no llega a la
> página —daba 4 piezas para diez circuitos— y el 2D pinta `.item2d`, no `.comp`. La primera versión de la sonda se borró sin commitear; la segunda monta por la
> interfaz, que es lo que avisa `t-sim-store`.
>
> **1 nov · V4.11: guardar y abrir, y un defecto de verdad.** `sim-store.test.js`, **12 comprobaciones**. El defecto: `load()` **tiraba en silencio**
> cualquier guardado cuya versión no fuera la actual —un circuito guardado antes de que existiera el campo `v` desaparecía al recargar—. Ahora se **migra** por
> `sane()` y sólo se rechaza lo del **futuro**. Y **cambié una prueba existente**: la que decía «una versión vieja se ignora» afirmaba justo lo contrario de lo
> que pide la ficha; se reescribió con el motivo escrito (v0 migra, sin `v` migra, v+1 se rechaza). No se borró: se corrigió la expectativa y quedó documentado.
>
> **1 nov · V4.10: los cuatro estados imposibles, con tope de tiempo.** `solver.test.js`. **Sin tierra** el motor **auto-conecta una y avisa** (`autoGround`) —
> no falla ni se calla, y la fuente sigue dando sus 9 V entre sus dos nodos—; **vacío** da `empty` con mensaje; **lazo de fuentes** da `singular` y **señala las dos**;
> y **matriz singular** da `singular` con su mensaje. Cada uno con **tope de 100 ms**: colgarse es la mitad de la ficha que no se ve en un mensaje. Además, los
> cinco mensajes de error **no se repiten**: uno que diga lo mismo para todo no ayuda. El nodo flotante y los culpables ya estaban en `mna.test.js` (V5.03).
>
> **1 nov · V4.09: mil arranques sin crecer.** `tests/leak.test.js`, **3 comprobaciones**. **1 000 puntos de trabajo** seguidos: el heap **baja** 0,9 MB
> (el recolector devuelve más de lo que se pide). **500 transitorios**: +0,4 MB con el recolector forzado. El margen es 8 MB —veinte veces lo medido—
> porque el GC no es determinista y lo que se busca es una tendencia. Y la fuga que **no** se ve en el heap: que el motor acumule estado entre pasadas; se
> compara el resultado 1 000 con el primero (mismas piezas, tensiones y redes).
>
> **1 nov · V4.08: la factorización se reutiliza, y se demuestra por su firma.** `solver.test.js` mide una red de **200 nodos** con 500 pasos (**92 ms**) y
> con 2 000 (**185 ms**): el coste por paso **baja a la mitad** (0,184 → 0,092 ms), que es lo que pasa cuando el trozo fijo se reparte. Si se refactorizara
> por paso serían ~200³/3 operaciones cada uno —minutos—, así que la amortización **es** la prueba. El techo de 200 nodos < 50 ms ya estaba en V5.02 (1,5 ms).
> Se rehace sólo cuando cambia la matriz: el 555 cableado y los diodos.
>
> **1 nov · V4.07: el osciloscopio del simulador, con sus diez medidas.** `tests/scope-sim.test.js` (nuevo), **4 comprobaciones**. Las diez medidas sobre una
> cuadrada de 1 kHz generada en la prueba —mínimo, máximo, pico a pico, media, eficaz, frecuencia, periodo, ciclo, flancos y disparo— contra la cuenta; el desfase
> de 90° entre dos canales por el primer cruce de cada uno; y la base de tiempo, que **redondea a la escala 1-2-5** del mando (0,5 ms/div → 5 periodos, que es lo
> que hace un osciloscopio de verdad, no 2,5 imposibles). **Dos trampas**: una cuadrada que empieza en alto no tiene flanco en t=0 —el disparo cae en un periodo
> entero—, y la media de una cuadrada discreta no es exactamente 2,5. Los cursores son de la ventana y no se prueban aquí: se dice.
>
> **1 nov · V4.06: N-19 estaba hecho, y la que estaba vieja era la memoria.** El condensador del 555 **ya se carga** en el montaje: `tools/trace-555.cjs`
> —que existe desde el 28 oct— monta el astable con las R y C en el cableado y saca la traza: **2,997 … 6,004 V** con los umbrales en 3,00 y 6,00, y
> **13,82 Hz** frente a 13,87 de la fórmula (**−0,4 %**). En el motor es el 555 cableado (comparadores y biestable), no la caja negra. El exceso de 3–4 mV
> es del **paso discreto** —el comparador ve el cruce en el paso siguiente— y se dice para que no se lea como error. La memoria de trabajo decía «todavía
> no existe»: corregido.
>
> **1 nov · V4.05: el 555, con el monoastable que sólo es fórmula.** `ne555-behaviour.test.js` sube a **19 comprobaciones**. El **astable** está simulado
> de punta a punta y ya lo estaba; lo que faltaba era el **monoastable**, y se verifica **como fórmula** —`monostable(r,c)` contra el 1,1·R·C de la hoja en
> tres parejas, doblando R, doblando C y con R o C a 0—, más el astable contra f = 1,44/((R1+2R2)·C) con tolerancia del 0,3 % **por el redondeo de la
> constante** (1/ln2 = 1,4427 frente al 1,44 impreso: 0,19 %). **Lo que no hay**: el monoastable **no está simulado** —`js/sim/` no usa `monostable` en
> ningún sitio— y no se escribe «simulado». Esa simulación va con V4.06.
>
> **1 nov · V4.04: el transitorio, con el RLC que faltaba.** `transient.test.js` sube a **14 comprobaciones**. RC y RL ya estaban contra su curva;
> lo que faltaba era el **RLC en los tres amortiguamientos**, y se añadió con 10 mH y 1 µF (ω0 = 10 000 rad/s) y 20 Ω (ζ = 0,1), 200 Ω (ζ = 1) y 2 000 Ω
> (ζ = 10), cada uno contra su solución cerrada —las tres formas distintas— con desviación por debajo de 0,1 V sobre 5 V. **El sobreamortiguado
> «fallaba»** acabando en 4,59 V: no era el motor, era **mi tiempo** —su constante lenta es 2 ms y 5 ms son 2,5 τ—. Y un **1 %** de error en el
> condensador del modelo compañero lo cazan RC y RLC.
>
> **1 nov · V4.03: diodos y LED, 22 casos duros.** `solver.test.js` con barrido por la rodilla, tres resistencias de 100 Ω a 1 MΩ, los tres LED,
> reversa de −5 y −20 V, el régimen extremo (1 000 V con 1 Ω), dos en serie, dos opuestos, diodo con paralelo y puente rectificador: **todos convergen**
> y dan algo físico. **Dos cosas medidas que se dicen**: quitar el límite de paso de Newton **no cambia nada** en estos casos (4–5 iteraciones igual), así
> que el límite no es lo que los salva; y en los extremos manda el **1 Ω en serie** del diodo —con 500 A cae 500 V aunque la unión siga a 0,7—, que es lo
> que hizo caer la primera versión de la prueba.
>
> **1 nov · V4.02: la exactitud en continua, contra la cuenta hecha a mano.** `tests/solver.test.js`, **7 comprobaciones** con
> su solución cerrada al lado: divisor, paralelo, superposición, fuente de corriente, puente equilibrado, escalera de tres tramos
> y Thévenin con carga. Todas con **error relativo ≤ 1e-9**; metiendo un **0,01 %** de error en las resistencias, la prueba lo
> caza. **Contra ngspice `.op` queda `sin verificar` con motivo**: no hay ngspice en este equipo. Se hizo porque **V5.04 sigue
> bloqueada** por `js/circuitos/*` sin commitear, y V4 es la fase siguiente: mejor avanzar por ahí que quedarse parado. Trampa:
> montar la escalera con `s3` directo a masa cortocircuita la derivación `p3` —el circuito resuelve, pero no es una escalera— y
> la corriente no cuadraba.
>
> **1 nov · V5.02: el presupuesto de 200 nodos, cumplido, y el CSR que no hace falta.** La ficha pedía CSR por encima de 40
> incógnitas y 200 nodos en menos de 50 ms. Medido primero: una **cadena de 200 resistencias** (201 incógnitas) se resuelve en
> **1,5 ms** con el camino denso que ya había — **30 veces** por debajo del presupuesto. Así que la prueba fija el criterio y el
> CSR **no se escribe**: sería reescribir el motor por cero ganancia, y se anota como optimización con su disparador (si el
> presupuesto se pasa, o si los barridos largos lo piden). La prueba no se conforma con el tiempo: exige que las 200 corrientes
> sean iguales (45 µA) y que cada resistencia cumpla V = I·R. Trampa del camino: encadenar `pin0` con `pin0` deja las 200
> resistencias colgando del mismo nodo —el circuito resuelve, pero no es una cadena— y la prueba lo cazó.
>
> **1 nov · V5.01: el motor MNA, con su residuo medido.** `tests/mna.test.js`, **3 comprobaciones**. **Una incógnita por nodo y
> una por fuente de tensión** en los **8 ejemplos** —`(nodos vivos − tierra) + fuentes + diodos`— y cuadran los ocho. **LU con
> pivoteo**: `gauss()` resuelve un 3×3 con un **cero en la diagonal** y el residuo queda por debajo de 1e-12; quitando el
> pivoteo, la prueba se cae. **Residuo < 1e-10**: KCL nodo a nodo con las corrientes que el motor ya devuelve —`A·x − b` en las
> filas de nodo *es* esa suma—, de **4,5e-17** a **5,0e-12**. **Sin tocar `solver.js`**: se usa lo que ya devuelve. La suite
> sube a **122 · 2 418 ok**. Y una trampa de signos: la corriente de la fuente **ya viene con signo** (de la pata 0 a la 1);
> invertirla «porque es una fuente» la cuenta dos veces y el residuo sale justo el doble.
>
> **1 nov · la puerta de V3, medida entera.** Test completo **127/127 · 5 748 ok · 882 s**; `cover-all --strict` **7/7** y
> salida 0; paquete construido con el ofuscador (**1 380 KB → 2 029 KB** minificados, 204 módulos, ninguno falta) y sus cuatro
> sondas contra `dist/` **4/4 · 47 ok**. De las 110 sondas, 102 en la tanda y 8 una a una: todas verdes. **Dos que fallaban**:
> `t-gizmo` (la flecha X no movía la pieza, **1 de cada 3**, más con la máquina cargada) — arreglado en la sonda, que no
> asentaba tras `mouse.down()` ni pasaba el umbral del arrastre, **3/3 en verde después**; y `t-erc-panel`, que en la tanda dio
> 11 de 12 y sola da **12/12**, así que queda como flaky de arranque, no como defecto. **Lo único que falta para cerrar la
> fase es publicar**: el `dist/` está hecho y probado, pero subirlo es del dueño (`COORDINACION.md` §5).
>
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

### Cifras medidas el 2 nov (en `D:`)

| Qué | Cuánto | Cómo se mide |
| --- | --- | --- |
| Páginas | **13** (la 13.ª, `clase.html`, del 2 nov) | `ls *.html` |
| Suites | **149** · batería completa **149/149 · 5 999 ok · 0 fallos · 316 s** (2 nov) | `node tools/test.js [--fast]` |
| Fichas con bloque mecánico | **164 de 172** piezas: 12 de su hoja, 26 del Anexo G, 119 de la norma DIP y **7 estimadas**; 8 fuentes ideales declaradas sin cuerpo (2 nov, V8.01) | `node tests/datasheet.test.js` |
| Sondas de navegador | **113 activas**, todas en verde: **113/113 · 1 799 ok · 3 855 s** (2 nov) · contra `dist/`: **4/4 · 49 ok** | `node tools/run-probes.cjs [--dist dist]` |
| Integrados del entorno digital | **119** con símbolo propio y **función probada 119 de 119**, con su tabla en `planes/integrados.md`; **90 con el patillaje `sin verificar`** con motivo | `LAB_CHIPS` · `cover-chips` |
| Piezas de Arduino con modelo | **7 de 7**: servo SG90, HC-SR04, potenciómetro, LDR, DHT11, LCD 16×2 I²C y tira WS2812 | §1.1 |
| Placas | **3** (Uno, ESP32, Pico), dibujadas como son | `boards.js`, `board.js` |
| Plantillas | **22**: 4 digitales + 2 del Traductor + 8 del Simulador + 8 de Análisis | `ejemplos/index.json`, `ejemplos/entornos.json` |
| Retos con corrección | **10** | `ejemplos/retos/index.json` |
| Lecciones | **1** (ley de Ohm, en tres entornos) | `ejemplos/lecciones/index.json` |
| Piezas con ficha técnica | **16** | `js/parts/catalog.json` |
| Reglas del ERC | **18**: las 16 del netlist + `I_OVER` y `P_OVER` con lo que mide el solver | `js/design/erc.js` |
| Claves de idioma | **2 575** en inglés y en japonés | `audit-catalog` |
| Código que ninguna página carga | **976 líneas** en 7 módulos (§2) | `wc -l` |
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

**Esto es lo más importante que hay que saber antes de seguir.** Hay **siete**
módulos escritos que **ninguna página carga**. Seis de ellos sí los ejecuta una
prueba —`js/digital/translate.js` en `analyze.test.js`, `js/digital/sim.js` en
`digital.test.js`, `js/pcb/board.js` en `pcb-board.test.js`, las islas
`netlist` y `schematic` en `digital-netlist`/`digital-schematic.test.js` y
`js/auth/community.js` en `community.test.js` (29 oct)—, así que al menos se
sabe que no revientan. Al que queda —`js/digital/arduino/upload.js`— no lo toca
nadie: pide un puerto serie de verdad y no se puede probar sin hardware. No
están «medio hechos»: están escritos y sin conectar. La tentación es contarlos
como avance; en realidad son deuda.

Se comprobó con `grep` sobre `*.html`: cero referencias desde las páginas.
**`js/classpack.js` ya no está en esta lista**: desde el 2 nov lo carga
`clase.html` (V6.11), con sus tres pantallas y su sonda.

| Módulo | Líneas | Qué dice hacer | Qué le falta |
| --- | --- | --- | --- |
| `js/pcb/board.js` | 138 | Huellas THT, colocación en rejilla, ratsnest (árbol mínimo por red), cruces = puentes, vista SVG | Enrutador, reglas de diseño, Gerber/KiCad y pantalla. **Ya tiene prueba**: `pcb-board.test.js` 12 |
| `js/auth/community.js` | 75 | Denuncias, clases, tareas y entregas contra Supabase | El SQL **no está aplicado** (§4) y no hay pantallas. **Ya tiene prueba**: `community.test.js` 8 |
| `js/digital/arduino/upload.js` | 50 | Detección de Web Serial y apertura del puerto | **No se conecta a propósito**: para flashear hace falta un compilador nativo (`arduino-cli` o `avr-gcc` en WebAssembly) y el de breadwire produce JavaScript, no código máquina. Conectarlo hoy sería un botón que no puede hacer su trabajo. Mientras tanto, el `.ino` se descarga y lo sube cada uno (§1.1, 06 · N-09) |
| `js/digital/netlist.js` | 232 | Modelo de netlist del entorno digital | Nada lo importa: isla. **Ya tiene prueba**: `digital-netlist.test.js` 12 (tablas de verdad) |
| `js/digital/translate.js` | 148 | Traducción tabla/expresión del entorno digital | Nada lo importa: isla |
| `js/digital/sim.js` | 73 | Simulación del entorno digital | Nada lo importa: isla |
| `js/digital/schematic.js` | 260 | Dibujo del esquemático digital | Nada lo importa: isla. **Ya tiene prueba**: `digital-schematic.test.js` 7 |

**976 líneas en total** (713 de las cuatro islas + 263 de las tres bases).
`js/versions.js`, `js/design/wokwi.js`, `js/lessons.js`, `js/parts/catalog.js`,
`js/parts/ne555.js` y —el 28 oct— **`js/sim/ne555-model.js`** ya no están aquí: se
conectaron con su cara y su prueba (§1). Y —el 2 nov— **`js/classpack.js`**:
`clase.html` lo carga con `js/clase.js`.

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
| **976 líneas que nadie carga** (§2) | Siete módulos escritos y sin conectar | D-9 · 3.2 |
| **El reparto de ficheros no se cumplía** | `COORDINACION.md` daba `js/digital/` a la interfaz y la verificación commiteaba allí (N-07, N-08) | reescrito el 29 oct |
| **Un sketch escrito sobre el montaje de fábrica no se guarda** | Escribir en el IDE y recargar devuelve el parpadeo: `saveLab()` sólo guarda si el montaje es del usuario (`labCustom`), y teclear un sketch no lo marca. Medido en V6.10 al preparar su prueba | hallazgo de V6.10 · sin tarea |
| **La 13ª página no está en todas las sondas transversales** | `clase.html` ya entra en `audit-pages`, `t-a11y`, `t-anchos`, `t-i18n-scan`, `cover-strings`, `t-mobile`, `t-temas`, `audit-contrast`, `audit-focus` y `cover-ui`; **no** en `audit-style`, `audit-align`, `t-gear`, `t-keys`, `t-icons`, `t-print`, `t-perf`, `t-auditoria`, `t-ui-vivo`, `t-public`, `t-pwa` ni las de `dist/`. Mientras falten, la puerta no ve esa página | hallazgo de V6.11 · sin tarea |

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

## 6.5 · Parte de fin de sesión (§0.10)

1. **Qué tarea se estaba haciendo.** **La fase 8 entera, por su orden**, y se
   cerraron **doce de las doce filas** que había: V8.02 y V8.03 (el integrado
   mide lo que dice su ficha, en 2D y en 3D), V8.04 (la placa es una sola
   rejilla de 2,54 mm), V8.05 (la muesca hacia dentro y el punto de la pata 1),
   V8.06 (un solo negro), V8.07 (las 162 capturas), V8.08 y V8.09 (ninguna pieza
   inventada, ningún modelo prestado), V8.10 (40 integrados a 123 fps), V8.11
   (los 8 símbolos, uno solo) y V8.12 (los 34 tipos girados). Al medir para
   cerrar la puerta salió **una fila nueva, V8.13**, que es deuda de verdad.
2. **En qué estado quedó.** `hecho`: **V8.01–V8.12 y V8.14**, y **V8.13**
   cerrada el 3 nov (commit `f281f6a`): de las 28 piezas del traductor,
   **27 miden lo que dice su ficha** (±0,2 mm) y queda **una sola
   declarada**, el transformador. **Batería completa: 150/150 suites ·
   6 020 comprobaciones · 0 fallos · 291 s**. Sondas: `t-model-dims` **119 en
   2D y 119 en 3D**; `t-model-dims-piezas` **27 dentro · 1 declarada**;
   `t-mount-overlap` **117 piezas · 0 solapes**; `t-canvas` **1** (sonda
   nueva); `t-editor-rotate` **34/34**; `t-perf-3d` **123,3 fps**.
   `cover-files` **1 071/1 071**; `cover-all --strict` **7/7**; `cover-ui
   --strict` **0 controles sin sonda**; `lint-rules` **0**.
3. **Qué lo demuestra.** `tests/piezas-2d.test.js` **14 ok** — el anclaje de
   cada ficha es el mismo número que dibuja el montaje, el LCD lleva su
   cuerpo desplazado de sus patas, el motor reserva donde dibuja y el Arduino
   saca su caja de `CUERPO_PIEZA`. La guarda nueva se **vio en rojo** con un
   `sed` (`mcuBox().w + 2·AIRE` → `/ 2`): 13 ok, 1 fallido. `tools/t-canvas.cjs`
   es la sonda que faltaba: con el Arduino en el circuito, todo lo dibujado
   cabe en el `viewBox` y el Arduino mide **68,6 mm** de ancho; **antes del
   arreglo decía «el Arduino empieza en −135,1 y el lienzo en 0»**.
4. **Qué se aprendió que no estaba escrito.** Tres más, al Anexo H:
   **una regla fija deja de valer cuando lo que encuadra cambia de tamaño y
   nada la mide** —`LEFT_SPACE = 250` era justo el ancho del Arduino dibujado
   sucio (210 unidades); con el de su ficha (702) se recortaba media placa y
   ninguna de las 150 suites lo dijo, porque `t-model-dims-piezas` mide el
   cuerpo y no dónde queda—; **`node --check` no ve un `} else if` huérfano
   que rompe la página** (el parser de Node lo aceptó y Chrome daba
   `missing ) after argument list`); y **un tope de zoom puesto para el mando
   a mano encuadra fatal**: `MIN_ZOOM = 0,25` impedía que el encuadre de un
   móvil de 375 px bajara al 14 % que el montaje necesita.
5. **La siguiente tarea exacta.** **V8.13 ha cerrado su deuda medible; lo que
   queda abierto de la fase es V7 y V9.** El transformador sigue en
   `DECLARADAS` (`tools/t-model-dims-piezas.cjs`) hasta que su ficha diga
   dónde caen las patas dentro de los 25 × 21 mm: **eso es un dato, no
   código**, y no se supone. Antes de tocar nada, `node tools/test.js`
   completo (150/150, cifra de partida) y `git status` limpio.

---

## 6.6 · Parte de fin de sesión (§0.10) — 3 nov

1. **Qué tarea se estaba haciendo.** **V8.13**, las piezas del traductor contra
   su ficha. Se empezó por lo que mandaba el parte anterior —resistencia, LED y
   condensador— y se siguió hasta **23 de las 28**.
2. **En qué estado quedó.** `hecho`: **23 piezas** dibujan un cuerpo que mide lo
   que dice su ficha (**0,00 mm** de desvío en las 23). **Declaradas**: **5**
   módulos (LCD, Arduino, ACS712, transformador, puente), y no por descuido: su
   cuerpo es mucho mayor que su huella y su ficha no dice dónde caen las patas
   dentro de él. **Abierta y medida: V8.14**, que abrió esta tarea al crecer los
   cuerpos (ver punto 3). **La medida de partida estaba mal y se corrigió**: la
   sonda medía el montaje con el paso del tablero digital (**15**) cuando esa
   vista va a **26**; el desvío de la resistencia era **−3,37 mm**, no −1,22.
3. **Qué lo demuestra.** `tests/piezas-2d.test.js` (**9**, nueva y registrada en
   `test.js`): la tabla `CUERPO_PIEZA` contra las 28 fichas ±0,2 mm, el
   encapsulado con el mismo nombre que la ficha, que el montaje y el ruteo
   pregunten a un solo sitio (`cajaDibujada`), que sin paso no haya caja, y que
   `resistorBodySVG` llamado sin caja dibuje la resistencia de la ficha. En
   Chrome, `t-model-dims-piezas` mide el SVG real: **23 dentro de ±0,2 mm y 5
   declaradas**, con el paso impreso en cada pasada. **Visto en rojo**: con
   `DECLARADAS` sin borrar las 23, la sonda falla diciendo «ya caben y siguen
   declaradas»; y al revés, con una pieza sin arreglar fuera de la lista, falla
   con su desvío al lado. Batería completa y sondas: ver la puerta abajo.
4. **Qué se aprendió que no estaba escrito.** Dos, al Anexo H: **cada vista
   tiene su escala** (15 en el tablero digital, 26 en el montaje; una escala
   escrita en la sonda es una medida supuesta) y **crecer un dibujo hasta su
   medida verdadera destapa los defectos del que lo coloca**: con los cuerpos
   pequeños no había solapes; con los cuerpos de verdad, **1** en un circuito de
   7 piezas y **9** en uno de 39 (el peor, el 80 % de una pieza dentro de otra).
   Medido en el árbol de antes y en el de ahora, no supuesto. Eso es **V8.14**.
5. **La siguiente tarea exacta.** **V8.14, empezando por el reparto**: `structOk`
   en `translator.js` comprueba solapes con el **rectángulo de patas**
   (`minR..maxR` de las patas) y no con el cuerpo dibujado; un condensador de
   5 mm ocupa **dos** filas de agujeros y se coloca como si ocupara una. Lo que
   falta es que el reparto (y el `BODY_MARGIN` de las columnas) use el alto y el
   ancho de `CUERPO_PIEZA` —la tabla ya está, en milímetros— pasado a filas y
   columnas de 2,54 mm, y una sonda que cuente solapes sobre circuitos de
   verdad; hoy no existe. La primera medida que tiene que dar: **0**.
   **Se probó y se revirtió, y por qué** (para no repetir el camino): se pasó la
   tabla al motor por `window.WIREBOARD_CUERPOS` desde `js/protoboard/main.js`
   y se amplió la caja en `getBodyFromObj` y en `structOk`. Medido: el circuito
   de 39 piezas bajó de **7 solapes (el peor, 100 %) a 2 (el peor, 8 %)** y los
   dos pequeños no se movieron. **Se revirtió porque las pruebas de nodo cargan
   `translator.js` sin `window`**, así que el motor se probaría por un camino y
   se serviría por otro —justo la trampa que este plan persigue—. Para hacerlo
   bien hay que meter la tabla en el motor (o en el banco de pruebas) de forma
   que **lo que se prueba sea lo que se sirve**, y volver a medir; los tres
   sitios que mueven piezas después de colocarlas —`verticalBalance`,
   `shiftCluster` del reparto y el reintento de `pending`— también tienen que
   consultarla.

---

## 6.7 · Parte de fin de sesión (§0.10) — 3 nov (segunda)

1. **Qué tarea se estaba haciendo.** **V8.14**, la que dejó abierta la sesión
   anterior: el reparto tiene que reservar el **cuerpo dibujado**, no el
   rectángulo de las patas.
2. **En qué estado quedó.** `hecho` y con la medida que pedía: **0 solapes en
   117 piezas** de cinco circuitos (antes, **15**, el peor **113,64 mm² = 79 %**
   del cuerpo pequeño, el zumbador sobre el motor). Tres causas, las tres
   cerradas: el reparto y el validador medían patas; una pieza **al riel** se
   dibuja entre la pata y el riel y el motor la creía sobre la pata; y el
   **desplazamiento de los rótulos** mueve el cuerpo después del reparto.
   `CUERPO_MM` vive ahora en `translator.js` (23 piezas, los mismos números que
   `CUERPO_PIEZA`) y `piezas-2d.test.js` cruza las dos tablas. **Lo que costó,
   medido**: el golden del traductor cambia en **45 de 60 casos** (41 más
   largos, 4 más cortos, el peor **+122 %** en el circuito de 3 piezas); el
   ancho compacto de `esquema1` pasa de **8 a 10** columnas; el caso «batería +
   resistencia + LED con rieles» pasa de **1 a 2 puentes**. Un dibujo que no se
   pisa cuesta cable.
3. **Qué lo demuestra.** Sonda nueva `tools/t-mount-overlap.cjs` (registrada en
   `run-probes.cjs` y en el registro, **93 activas**): cinco circuitos de verdad
   —los cuatro de los ejemplos y el banco de los 28 tipos—, el cuerpo medido en
   pantalla con el paso leído de la placa, y **0** como única respuesta válida.
   **Visto en rojo antes de arreglarlo**: 15 solapes, con el detalle de cada
   pareja (`R1 pisa a D1`, `X25 pisa a X29`…). `piezas-2d.test.js` **10** (una
   comprobación nueva: el motor reserva el mismo cuerpo que se dibuja; probada
   en rojo cambiando el LED del motor a 5 mm). Suites del motor: `translator`
   **36**, `translator-v10` **13**, `translator-golden` **2**, `translator-quality`
   **10**. Sondas del montaje: `t-mount-2d` 25, `t-mount-3d` 29, `t-model-dims`
   119, `t-model-dims-piezas` 23+5 declaradas, `t-visual` 18, `t-mount-overlap`
   5 — **6/6 en verde**. Visto en Chrome a 1280 y a 375.
   **El precio del cuerpo reservado, con su número** (`density.test.js` reescrito
   para decir la verdad y no para pasar): el cable de los 60 casos sube de
   11 366 a 12 209 (**+7,42 %**), **41 casos empeoran y 9 mejoran** —los 41, en
   `EXCESOS` con su exceso medido y un motivo por circuito—; `phaseMeter 2x1`
   arranca **lleno** (60 de 60 columnas con 42 piezas) y el optimizador lo mueve
   3 columnas, declarado en `LLENOS_QUE_SE_MUEVEN`; el coste global está en
   `COSTE_CUERPO = 7.42`, que avisa igual si empeora o si mejora sin decirlo. Las
   cinco guardas nuevas se probaron **en rojo** una a una (hueco de menos, coste
   de menos, quitar un caso que empeora, declarar uno que ya mejora, no
   reconocer el grupo lleno): **las cinco muerden**. `differential` (delta
   27 → 13) y `multiboard` (topes por configuración 48/48/28/28, 58 puentes,
   676 de longitud en 1x1) también quedaron verdes.
4. **Qué se aprendió que no estaba escrito.** Tres, al Anexo H: **una tabla
   nueva en medio de otra que se lee por texto la deja muda** (el banco pasó de
   57 piezas a 34 y la sonda midió un circuito que no era, en verde; ahora
   `_tipos-traductor.cjs` rompe si un tipo sale sin patas); **un validador
   anidado no ve lo de fuera** (`structOk` vive dentro de `optimizeAssembly`, y
   llamar desde él a una función de `translateCircuit` fallaba sólo por el
   camino del optimizador); y **una pieza girada no es una pieza mal medida**
   (la sonda daba el diodo por roto al colocarse a lo largo).
5. **La siguiente tarea exacta.** **Cerrar la fase 8 por donde se abrió**:
   `DECLARADAS` tiene que quedar vacía. Son las **5** piezas de V8.13 —`acs712`,
   `transformer`, `bridge`, `mcu`, `display`—, y lo que falta es un dato, no
   código: `mecanica.anclaje` en cada ficha, es decir **dónde caen las patas
   dentro del cuerpo** (el LCD de 80 × 36 mm tiene las 16 en un borde; el
   Arduino, cabezales en dos; el ACS712, una bornera a un lado). Con ese dato se
   dibuja el cuerpo entero con su huella en su sitio, se borra la pieza de
   `DECLARADAS` y de `DIBUJA_POR_HUELLA`, y la sonda lo exige: si una sigue
   fuera y no está declarada, rojo; si una ya cabe y sigue declarada, rojo
   también. Empezar por el **LCD**, que es el que más se ve.
   **Lo que se midió el 2 nov para no volver a empezar a ciegas** (no se tocó
   código; es el estado del problema, con sus números):
   · Las cinco fichas tienen `pines: []` y sólo una nota cualitativa («las 16
     patas a 2,54 mm por el borde de arriba»). El dato que falta no es el
     tamaño del cuerpo —está— sino **el desplazamiento del centro del cuerpo
     respecto del centro de la huella**: hoy `getBodyFromObj` crece la caja
     **simétricamente** alrededor de las patas (`cx ± wC/2`), y para un módulo
     eso es falso por definición. El anclaje tiene que ser eso: un vector en mm
     (0 mm de ancho, −18 mm de alto en el LCD si la fila va en el borde).
   · **El cuerpo del LCD no cabe en un módulo**: 80 mm / 2,54 = **31,5
     columnas** contra las **30** de una placa de 1 × 1. Se dibujaría colgando
     ~2 mm por lado, que es lo que hace un LCD de verdad sobre una protoboard,
     y **`configFits` lo permite** porque sólo comprueba que las *patas* caigan
     en agujeros válidos (`canPlacePin`) y que los cuerpos no se pisen; no
     acota el cuerpo a la placa. Eso hace la tarea viable, pero cambia el
     reparto de cualquier circuito con LCD en 1 × 1.
   · El LCD **no tiene rama de dibujo** en `js/protoboard/placements.js`: cae
     en el `else` de los DIP y hoy se pinta como una caja negra de 14 × 10
     unidades. Cerrar V8.13 para el LCD pide una rama propia (verde, con
     ventana) y clases CSS nuevas —hoy no hay ninguna `lcd-*`—, así que es
     dibujo nuevo, no un número.
   · Orden de trabajo, para que quepa en una sesión: (1) `mecanica.anclaje` con
     `origen: "estimado"` y su nota en la ficha; (2) `cuerpoEnCeldas` devuelve
     también el anclaje y `getBodyFromObj` crece asimétrico; (3)
     `cajaDibujada` lo pasa al dibujo; (4) rama del LCD en `placements.js`;
     (5) quitar de `DECLARADAS` y de `DIBUJA_POR_HUELLA` —`piezas-2d.test.js`
     cruza las dos listas y se pone rojo si no coinciden—; (6) sonda
     `t-model-dims-piezas` y batería.

> **Nota del 2 nov — el corte de sandbox y cómo se cerró.** La primera batería
> completa de V8.14b se cortó en la suite 148 de 150 (las 148 en verde) cuando
> el entorno dejó de arrancar (`SandboxError 0xFFFFF826`, «center 规则快照不可
> 用»): sin shell no hay `git`, ni batería, ni sondas. Se resolvió a las 18:20 y
> el cierre es el que manda: **batería completa 150/150 suites · 6 017
> comprobaciones · 0 fallos · 309 s**, y el commit **`ac88b26`**
> «V8.14b · el mando de densidad, con los números que da el cuerpo reservado»
> con los siete ficheros (las tres suites, el comentario de `BODY_MARGIN`, este
> parte, `PLAN-VERIFICACION.md` §11.2 y `CHANGELOG.md`). Nada quedó sin
> commitear.

---

## 6.8 · Parte de fin de sesión (§0.10) — 3 nov (tercera)

1. **Qué tarea se estaba haciendo.** **V8.13**, la deuda que dejó abierta V8.14:
   las 5 piezas que seguían en `DECLARADAS` por no saber **dónde caen sus patas
   dentro del cuerpo**. El dato es `mecanica.anclaje`, en mm y con signo.
2. **En qué estado quedó.** `hecho`, y con menos deuda de la que se esperaba:
   de las 5, **salen 4** (`display`, `mcu`, `acs712`, `bridge`) y la sonda queda
   en **27 dentro de ±0,2 mm · 1 declarada** —el `transformer`, cuya nota no dice
   el anclaje, y un dato que no está no se supone—. Sonda `t-model-dims-piezas`:
   `resultado: la deuda es exactamente la declarada`. Batería completa **150/150
   · 6 020 · 0 fallos · 291 s**. Commit **`f281f6a`**, 22 ficheros.
3. **Qué lo demuestra, y lo que apareció al medir.** (a) El LCD se dibuja con su
   cuerpo (80 × 36 mm) **desplazado 18 mm** de su hilera de patas, con rama de
   dibujo propia y CSS nuevo. (b) El **Arduino medía 20,52 × 13,68 mm**: en
   `mcu-rendering.js` había `BW = 210, BH = 140` escritos a mano contra los
   68,6 × 53,4 de su ficha. Al ponerle su caja real apareció lo que la regla fija
   tapaba: **`LEFT_SPACE = 250` era exactamente el ancho del dibujo viejo**, y con
   702 unidades el Arduino se salía **232 unidades por la izquierda** —se
   recortaba media placa—. Arreglado midiendo la franja, el alto y el centro con
   `mcuBox()`; sonda nueva **`t-canvas.cjs`**, que antes del arreglo decía «el
   Arduino empieza en −135,1 y el lienzo en 0». (c) El Arduino grande dejó **3
   solapes** (V1 y BT1 sobre el PCB): las pilas pasan a su propia columna a la
   izquierda, y `t-mount-overlap` vuelve a **117 piezas · 0 solapes**. (d) El
   encuadre no bajaba del **25 %** de `MIN_ZOOM` y el montaje de 63 columnas pide
   un **14 %** en un móvil de 375 px: salía cortado. El tope es del zoom a mano,
   no del encuadre. (e) Las etiquetas de las patas del Arduino caían fuera del
   PCB; pasan dentro. Visto en Chrome a 1280 y a 375.
4. **Qué se aprendió que no estaba escrito.** Tres, al Anexo H: **una regla fija
   deja de valer cuando lo que encuadra cambia de tamaño y nada la mide** —250
   unidades tapaban el error de 232; ninguna de las 150 suites lo dijo porque la
   sonda mide el cuerpo, no dónde queda—; **`node --check` no ve un `} else if`
   huérfano**: aceptó el fichero y Chrome daba `missing ) after argument list`
   (un `node --check` en verde no es una página que carga); y **un tope puesto
   para una cosa limita otra**: `MIN_ZOOM` protege el zoom a mano y arruinaba el
   encuadre.
5. **La siguiente tarea exacta.** La fase 8 queda **cerrada salvo el
   transformador**, que espera un dato de su ficha. Lo que falta del plan es
   **V7** (190 módulos, línea a línea) y **V9** (docs y 1.0). Antes de empezar,
   `node tools/test.js` completo y `git status` limpio.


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
