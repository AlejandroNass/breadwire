# Plan 03 · Investigación de PCBX, Tinkercad y Schematik → funciones para breadwire

Fecha: 25 oct 2026 · Leer antes `00-LEEME.md`.

Regla: **se copian ideas, no código, gráficos, textos ni marcas** de estas webs.

---

## Parte A · Qué se investigó y qué hacen (con fuentes)

Se visitaron las webs el 25 oct 2026. Límites de la investigación: PCBX devuelve
403 a lectores automáticos en parte de sus páginas (`/community`), y el panel de
Tinkercad necesita sesión y JavaScript, así que esos datos se completaron con sus
artículos públicos, el foro de sus desarrolladores y tutoriales de terceros.
**Lo marcado «(sin verificar)» hay que comprobarlo abriendo la web en un navegador.**

### A.1 PCBX — pcbx.com

Fabricante de PCB/PCBA con herramientas en línea gratuitas.

| Función | Detalle encontrado | Fuente |
| --- | --- | --- |
| Simulador de circuitos en línea, gratis | «SPICE-like DC, AC, and transient analyses»; la simulación se actualiza en tiempo real al editar | artículo *Introducing PCBX's New Tool* |
| Simulación de microcontrolador + IDE | Edita y ejecuta código de forma interactiva; ejemplo: alarma de distancia con HC-SR04 y LCD1602 | artículo + foro GroupDIY (equipo PCBX) |
| 2D y 3D | El 3D estaba «en desarrollo» según su propio equipo | foro GroupDIY |
| Plantillas de proyecto | Proyectos listos con las piezas para un prototipo real | artículo |
| EDA completo | Librerías (símbolo, pad, huella, *Symbol Wizard*), esquemático con etiquetas de red y símbolos VCC/GND, **ERC** (verde/amarillo/rojo, clic lleva al error), «Update PCB» con ventana de netlist, PCB (contorno, colocar R/F, rutar W, vías, planos de cobre, *ratlines*), vista **3D**, **DRC**, exportar **Gerber**, posiciones de montaje, **BOM** | tutorial *EDA design tutorial* (help center) |
| DFM gratuito | Comprobación de fabricabilidad en línea | pcbx.com/product/free-dfm-check |
| Pedido | Subir Gerber → presupuesto → pago → fabricación → entrega; montaje SMT/THT | portada |
| Comunidad | Proyectos compartidos, hub en Hackster.io, Discord/Reddit | portada, help center |
| «PCBX AI» | Chat que responde dudas de sus servicios (no diseña circuitos) | pcbx.com/chat |

### A.2 Tinkercad Circuits — tinkercad.com (Autodesk)

| Función | Detalle encontrado | Fuente |
| --- | --- | --- |
| Panel («dashboard») | Diseños 3D, Circuitos y Codeblocks; colecciones; clases | tutoriales (panel requiere sesión) |
| Editor de protoboard | Arrastrar y soltar, >100 componentes, color y tipo de cable, rotar, espejo; Esc cancela un cable | ERAU, zbotic, Aberystwyth |
| Vista esquemática y lista de componentes | Junto a la vista de protoboard | etechnophiles |
| Simulación en tiempo real | Tensión, corriente, resistencia | zbotic |
| Instrumentos | **Multímetro** (puntas roja/negra, modo por menú emergente), **osciloscopio**, **generador de funciones** (seno/cuadrada/triangular), **fuente de alimentación** de laboratorio | tutoriales y guías de laboratorio |
| Arduino Uno | Código por **bloques** (vista por defecto) o **texto**, o ambos | tutoriales |
| Monitor serie | Debajo del editor de código, botón «Borrar» | vskills, zbotic |
| Clases | Profesor crea clase; alumnos entran con **código de clase sin correo**; asigna proyectos y ve progreso | zbotic |
| Compartir | Por URL | zbotic |
| Limitaciones | Solo Arduino Uno (según competidores); sin SPICE analógico; sin I²C/SPI completos; no exporta PCB | tinkered.ai (competidor, sesgado), zbotic |

### A.3 Schematik — schematik.io («Cursor for hardware»)

| Función | Detalle encontrado | Fuente |
| --- | --- | --- |
| Texto → proyecto | Describes el proyecto en lenguaje natural | ai-info.md, llms.txt |
| Salidas | Código compatible con Arduino, **diagrama de cableado**, **lista de componentes con cantidades**, **tabla de asignación de pines**, **instrucciones de montaje paso a paso** | ai-info.md |
| Placas | Arduino Uno, ESP32, Raspberry Pi Pico/RP2040 | ai-info.md |
| Cargar en la placa | Desde el navegador (según navegador/placa) y app de escritorio | ai-info.md |
| Catálogo de piezas | **6 021 piezas en 68 grupos** (sensores, pantallas, motores, conectividad, energía…), filtros por nivel (principiante/intermedio/avanzado) y plataforma; avisos de compatibilidad («confirma el raíl de tensión antes de apilar un shield») | schematik.io/parts |
| Comunidad | Guías de montaje con código, piezas, cableado y pasos; tarjetas con nivel y tiempo («Beginner · 45 minutes») | /community, /projects/arduino |
| Ficheros para IA | Publica `llms.txt` y `ai-info.md` para asistentes de IA | raíz del sitio |
| No publicado | Precio, modelo de IA usado, formato del diagrama, simulación | — |

---

## Parte B · Funciones para breadwire (diseño ejecutable)

Estado de breadwire relevante (verificado en el código):
- Simulador analógico `js/sim/solver.js`: **solo punto de trabajo en continua** (MNA +
  Newton-Raphson; diodos y LED con Shockley). **No hay análisis transitorio ni AC.**
- Esquemático analógico → protoboard: `translator.js` (con A*, verificación, «Más fácil»).
- Digital: QM, 119 integrados reales, laboratorio con 2D/3D, Arduino con IDE
  (`js/digital/arduino/`: compilador C++→JS con tipos AVR, `Serial`, interrupciones).
- Guía de montaje: existe en el traductor (`btnGuide`) y en el digital (`buildGuide`).
- Exportar: `js/editor/export-project.js`, `js/editor/pdf.js`.

### De PCBX

#### R1 · Comprobador de diseño (ERC) sin IA — **prioridad alta**
- **Idea**: el ERC de PCBX (lista de errores verde/amarillo/rojo, clic lleva al sitio).
- **Ficheros**: `js/erc/rules.js` (nuevo, módulo puro sin DOM), `js/erc/panel.js`,
  pestaña «Revisión» en el esquemático y en el digital; `tests/erc.test.js`.
- **Entrada**: netlist analógico (`{components, nets}`) o laboratorio digital.
- **Salida**: `[{ level: 'error'|'warning'|'info', code, refs: ['D1','R1'], net?, message, fix? }]`.
- **Reglas analógicas iniciales** (cada una con su prueba):
  | Código | Regla | Cómo detectarla |
  | --- | --- | --- |
  | `LED_NO_R` | LED sin resistencia en serie | Desde el ánodo/cátodo, recorrer la red: si llega a una fuente sin pasar por `resistor`/`potentiometer` → error |
  | `LED_OVERCURRENT` | Corriente de LED > 20 mA | Usar el resultado de `simulate()` (`el` por componente) |
  | `SHORT` | VCC unido a GND | Ya existe en `classifyNets` (`WIREBOARD_NET_ROLES`) |
  | `FLOATING_PIN` | Pata sin red o red de una sola pata | Contar patas por red |
  | `CAP_POLARITY` | Electrolítico con `-` a mayor tensión que `+` | Con `simulate()` |
  | `REG_NO_CAPS` | 7805 sin condensador en IN y OUT | Buscar `capacitor*` entre IN/OUT y GND |
  | `NO_GROUND` | Circuito sin referencia | Ya avisa `autoGround` en el solver |
- **Reglas digitales**: entrada TTL flotante, dos salidas en la misma red
  (conflicto), integrado sin VCC/GND conectados, abanico (*fan-out*) > 10
  (ya hay `netLoad` en `js/digital/lab/analysis.js`).
- **UI**: lista agrupada por nivel; clic → selecciona y centra las piezas;
  botón «Arreglar» cuando hay `fix` (p. ej. insertar resistencia de 330 Ω).
- **Aceptación**: 1 prueba positiva + 1 negativa por regla; sin falsos
  positivos en los ejemplos incluidos (`js/editor/examples.js`, `js/sim/examples.js`).

#### R2 · Lista de materiales (BOM) y CSV
- **Ficheros**: `js/bom.js` (puro), botón en el menú «Archivo» de cada vista.
- **Agrupar** por `type` + `value` (+ color de LED, + encapsulado): columnas
  `Cantidad, Referencias, Tipo, Valor, Encapsulado, Notas`.
- **CSV** en dos variantes: genérica, y con columnas de proveedor
  (`Comment, Designator, Footprint, Supplier Part`) para pedidos.
- Incluir piezas del protoboard: cables (por color y longitud aproximada de la
  traducción: `jumpers[].path`), protoboard (tamaño de `boardConfig`), pila.
- **Aceptación**: el ejemplo del medidor de desfase da la misma cuenta que su netlist.

#### R3 · Instrumentos y análisis transitorio — **mejora de modelo**
- **Hoy** el solver solo hace continua: un osciloscopio necesita **transitorio**.
- **Paso 1 · Multímetro** (posible ya): pieza `multimeter` con 2 puntas y modos
  V/A/Ω. V = diferencia de tensión entre nodos (`v`); A = insertar como fuente
  de 0 V y leer su corriente MNA; Ω = desconectar fuentes y aplicar 1 A de prueba.
- **Paso 2 · Transitorio** en `js/sim/solver.js` (nueva función `transient(circuit, { dt, tEnd })`):
  - Condensador: modelo compañero de **Euler hacia atrás** `G = C/dt`,
    `I_eq = (C/dt)·v(t−dt)`; después **trapezoidal** para menos error.
  - Inductor: `G = dt/L`, `I_eq = i(t−dt)`.
  - Fuentes AC (`vsource_ac`): `V(t) = Vp·sin(2πft)`.
  - En cada paso: Newton para diodos (reutilizar el bucle actual).
  - `dt` por defecto = 1/(50·f_max); cortar a 200 000 pasos.
  - **Validación**: RC de carga contra `V(1−e^{−t/RC})` (error < 1 %), RL, rectificador de media onda.
- **Paso 3 · Osciloscopio**: pieza con 2 canales + masa; ventana flotante con
  canvas: base de tiempos, V/div, disparo por flanco, cursores. Dibujar con
  `requestAnimationFrame` solo cuando cambian datos.
- **Paso 4 · Generador de funciones**: fuente con forma seno/cuadrada/triangular, f, Vpp, offset.
- **Paso 5 (opcional) · Análisis AC** (Bode): MNA con números complejos
  (`jωC`, `1/(jωL)`) en barrido logarítmico; gráfico de magnitud y fase.
- **Digital**: **analizador lógico**: grabar en cada `settle` los valores de las
  redes marcadas, mostrar cronograma con zoom y cursores; exportar VCD.

#### R4 · Exportar a KiCad y SPICE
- **SPICE** (`.cir`): una línea por componente (`R1 n1 n2 330`, `D1 a k LEDRED`,
  `V1 vcc 0 DC 9`, `C1 n1 0 10u`), `.model` para diodos/LED, `.op` y `.tran`.
  Mapear nombres de red a nodos (`GND` → `0`).
- **KiCad**: netlist en formato S-expression (`(export (version "E") (components …) (nets …))`)
  con huellas por tipo (`Resistor_THT:R_Axial_DIN0207…`, `Package_DIP:DIP-14_W7.62mm`
  para 74xx). Así el usuario hace la PCB en KiCad.
- **Aceptación**: el `.cir` abre en ngspice y da el mismo punto de trabajo que breadwire (±1 %).

#### R5 · PCB de una cara (largo plazo)
- Reutilizar el router A* + *rip-up & reroute* de `translator.js` sobre una
  rejilla de 1,27 mm, huellas THT, contorno, DRC de separaciones y exportar Gerber RS-274X
  (capas F.Cu/B.Cu, Edge.Cuts, taladros Excellon). Solo empezar tras R4.

#### R6 · Plantillas de proyecto ✅
- Carpeta `ejemplos/` con proyectos (`.breadwire.json`, ver 02/P1-08) +
  `ejemplos/index.json` (título, nivel, tiempo, etiquetas, miniatura). Selector
  en `start.html` con filtros por nivel y tipo, como las tarjetas de Schematik.
- **Hecho (25 oct)**: ver «Estado verificado» al final. El selector va en
  `home.html` y no en `start.html` porque `start.html` es una portada de 30
  líneas: el hub de los tres entornos es `home.html`.

### De Tinkercad

#### T1 · Panel de proyectos y galería
- Panel = «Mis proyectos» del plan 01 (L-11).
- Galería pública: `galeria.html` lee `projects where is_public` paginado;
  tarjeta con miniatura, autor, nivel; abrir en solo lectura; «Copiar y editar»
  (`remix_of`). Moderación: botón «Denunciar» → tabla `reports`.

#### T2 · Programación por bloques (Blockly) para el Arduino ✅
- **Librería**: Blockly (Google, Apache-2.0), versión fijada en `vendor/blockly/`.
- **Bloques**: `setup`/`loop`, `pinMode`, `digitalWrite`, `digitalRead`,
  `analogRead`, `analogWrite`, `delay`, `millis`, `Serial.begin/println`,
  `tone`, variables, `if/else`, bucles, comparadores, matemáticas.
- **Generador**: cada bloque produce C++ que compila `js/digital/arduino/compiler.js`.
  Modos de la pestaña IDE: «Bloques», «Texto», «Bloques + texto» (texto de solo
  lectura generado). Pasar de texto a bloques **no** se soporta (avisar).
- Guardar el XML/JSON de Blockly dentro del componente (como hoy el sketch).
- **Aceptación**: los 9 ejemplos de `examples.js` se pueden rehacer en bloques y compilan.
- **Hecho (25 oct, noche)**: Blockly **11.2.1** en `vendor/blockly/blockly.min.js`
  (1,07 MB, Apache-2.0, servido desde el propio sitio: nada de CDN).
  `js/digital/arduino/blocks.js` tiene los bloques del Arduino (setup, loop,
  pinMode, digital/analogWrite, digital/analogRead, delay, millis, Serial,
  tone) y **el generador de C++**, que es una **función pura** sobre el JSON
  que serializa Blockly: así se prueba en Node, sin navegador.
  El IDE gana la pestaña **Texto | Bloques**: en modo bloques el textarea se
  rellena con el C++ generado y queda de sólo lectura, de modo que el
  compilador, el resaltado, el numerador de líneas y el mapeo de errores
  **no se tocan** — no hay dos caminos que se desincronicen. El taller se
  guarda dentro de la pieza (`comp.blocks`), como el sketch.
  **De texto a bloques no se puede**, y se dice: Blockly no adivina la
  estructura de un sketch escrito a mano.
  Lo que **no** está traducido: los textos propios de Blockly (menús de sus
  bloques, «Crear variable»…) salen en inglés. Los bloques de breadwire y sus
  categorías sí van por `t()` en los tres idiomas.

#### T3 · Trazador serie
- En el monitor serie del IDE: si las líneas son números separados por comas o
  espacios (`12,34,56`), pestaña «Gráfico» con una serie por columna, eje X =
  tiempo virtual del micro (`vt`), últimos 500 puntos, pausa y exportar CSV.

#### T4 · Clases (profesor/alumno)
- **Requiere** plan 01. Tablas: `classes(id, owner, name, code)`,
  `class_members(class_id, user_id, role)`, `assignments(id, class_id, title, starter_project, solution_project, due)`,
  `submissions(assignment_id, user_id, project_id, score, checked_at)`.
- Alumnos sin correo: cuentas creadas por el profesor (usuario + PIN) vía Edge Function.
- **Corrección automática**: digital → comparar tablas de verdad (ya hay `labToTable`);
  analógico → comparar netlist normalizado (mismas piezas/valores, mismas
  conexiones salvo renombrado de redes) + reglas R1 sin errores.
- RLS: el profesor lee las entregas de su clase; el alumno solo las suyas.

#### T5 · Insertar en otra web
- `start.html?embed=1&p=<id>`: oculta menús, deja simular y girar el 3D;
  `frame-ancestors *` solo para esa ruta (CSP en `vercel.json`).

#### T6 · Instrumentos
- Ver R3: es la función que más se echa en falta frente a Tinkercad.

### De Schematik

#### S1 · Texto → proyecto
- Es el chatbot: **plan 04**. Diferencia a favor de breadwire: aquí el circuito
  se **verifica** (traductor + `verify` + R1 + simulación) antes de mostrarse, y
  sale montado en protoboard 2D/3D con guía.

#### S2 · Proyecto guiado completo
- Para cualquier circuito (hecho a mano o por el bot), generar sin IA:
  1. **Piezas** (BOM de R2),
  2. **Tabla de pines** (para el Arduino: pin → red → pieza; para integrados:
     pata → nombre del datasheet → red),
  3. **Pasos de montaje** en lenguaje natural desde la guía existente
     («Coloca R1 (330 Ω) entre la columna 12 y la 16 de la fila e»),
  4. **Código** (sketch del micro).
  Exportable a PDF con `js/editor/pdf.js`. Tarjeta con **nivel** (por nº de
  piezas y tipos) y **tiempo estimado** (≈ 1 min por pata + 2 min por pieza).

#### S3 · Catálogo de piezas con fichas
- Ampliar las piezas con ficha: pinout, tensión de trabajo, notas de
  compatibilidad (estilo Schematik), enlace al datasheet. Fichero
  `js/parts/catalog.json` por pieza `{ id, name, group, level, pins:[{n,name,type}], vmin, vmax, notes, datasheet }`.
  Prioridad de piezas nuevas (las más usadas en proyectos Arduino): HC-SR04,
  DHT11/22, servo SG90, LCD 16×2 I²C, OLED SSD1306, relé, potenciómetro, LDR,
  pulsador, buzzer, tira WS2812, ESP32 DevKit, Pico.
- Cada pieza nueva con simulación necesita su modelo en el runtime Arduino (p. ej.
  HC-SR04: `pulseIn` devuelve `distancia·58 µs`; DHT11: protocolo de 1 hilo
  simplificado a lectura directa).

#### S4 · `llms.txt` para breadwire
- Publicar `/llms.txt` y `/ai-info.md` describiendo qué hace breadwire, sus
  páginas y su formato de proyecto, para que los asistentes de IA lo conozcan.
  Coste: 1 hora.

---

## Parte C · Prioridad

1. R1 ERC (base de calidad; lo usa el chatbot)
2. R2 BOM + S2 proyecto guiado
3. T3 trazador serie · S4 llms.txt (rápidos)
4. R3 multímetro → transitorio → osciloscopio/generador · analizador lógico
5. T1 galería (tras login) · R6 plantillas
6. T2 Blockly
7. T4 clases
8. R4 KiCad/SPICE · S3 catálogo ampliado
9. R5 PCB

## Fuentes consultadas (25 oct 2026)
- PCBX: https://www.pcbx.com/ · https://www.pcbx.com/article/Introducing-PCBX's-New-Tool-Simplifying-PCB-Design-and-Simulation · https://www.pcbx.com/help/article/eda-design-tutorial · https://www.pcbx.com/chat · https://groupdiy.com/threads/unlock-your-potential-free-online-circuit-eda-simulation.89338/post-1180803
- Tinkercad: https://www.tinkercad.com/dashboard · https://zbotic.in/tinkercad-arduino-simulation-teach-electronics-online-free/ · https://trainme.erau.edu/tinkercad/create · https://www.etechnophiles.com/best-arduino-simulators · https://www.vskills.in/certification/tutorial/using-arduino-serial-port-in-tinkercad-simulation/ · https://www.tinkered.ai/tinkercad (competidor)
- Schematik: https://www.schematik.io/ · https://www.schematik.io/ai-info.md · https://www.schematik.io/llms.txt · https://www.schematik.io/parts · https://www.schematik.io/community · https://www.schematik.io/blog

## Estado verificado (25 oct, tarde)

Encargo: «verifica e implementa perfectamente el plan 03». Comprobado contra el
disco y contra la suite, no contra este texto. **Casi todo estaba hecho**: el
plan se escribió como investigación y se fue ejecutando sin marcar los ✅.

| ID | Estado | Dónde está | Cómo se comprobó |
| --- | --- | --- | --- |
| R1 ERC | ✅ hecho | `js/design/erc.js` (14 códigos: `LED_NO_R`, `LED_REVERSE`, `CAP_POLARITY`, `SHORT`, `FLOATING_PIN`, `REG_NO_CAPS`, `IC_NO_POWER`, `NO_SOURCE`, `BJT_BASE_NO_R`, `OPAMP_HALF` y los cinco `D_*` digitales) | `tests/design.test.js` (39 ok), pestaña «Revisión» de `js/design/panel.js` |
| R2 BOM | ✅ hecho | `js/design/bom.js` (`buildBom`, `buildLabBom`, `bomCsv`, `bomCount`) | pruebas de BOM y de CSV con columnas de proveedor en `design.test.js` |
| R3 instrumentos | ✅ hecho | `meter` (XMM, modos V/A/Ω) y `fgen` (seno/cuadrada/triangular) en `js/sim/model.js`; `js/sim/transient.js`; `js/sim/scope.js` | `tests/transient.test.js`; el analizador lógico digital es `js/digital/scope.js` (§4.44) |
| R3 paso 5 (AC/Bode) | ◑ (26 oct, noche) | `js/circuitos/analysis.js` (MNA en complejos: CC y CA con fasores a una frecuencia), `circuitos.html` | comprobado contra el cálculo a mano (RLC serie, motor 8 + j6 Ω, Thévenin); falta el barrido en frecuencia y el Bode |
| R4 SPICE + KiCad | ✅ hecho | `toSpice` y `toKicad` en `js/design/export.js`, pestaña «Exportar» | pruebas de SPICE (nodo 0, modelos, `.tran`) y de KiCad en `design.test.js` |
| R5 PCB de una cara | ❌ no | — | el plan lo pone a largo plazo, después de R4 |
| R6 plantillas | ✅ | `ejemplos/` (4 proyectos digitales en `index.json` + 10 enlaces a ejemplos de los otros entornos en `entornos.json`, 14 en total desde el 26 oct), `js/templates.js`, selector con filtro por nivel y por entorno en `home.html` | `tests/templates.test.js` y `tools/t-templates.cjs` (18 en Chrome) |
| T1 galería | ◑ parcial | `projects.html`, `is_public`/`remix` en `js/auth/projects-page.js` | falta la moderación («Denunciar») y depende del plan 01, que aún no tiene las claves de la nube |
| T2 Blockly | ✅ hecho | `vendor/blockly/blockly.min.js`, `js/digital/arduino/blocks.js`, pestaña del IDE | `tests/blocks.test.js` (15), `tools/t-blocks.cjs` |
| T3 trazador serie | ✅ hecho | `tests/plotter.test.js` | suite en verde |
| T4 clases | ❌ no | — | necesita el backend del plan 01 |
| T5 embed | ❌ no | — | no hay `?embed=1` en ninguna página; su forma útil (`&p=<id>`) depende de la nube |
| T6 instrumentos | ✅ hecho | = R3 | ver R3 |
| S1 texto → proyecto | ✅ hecho | `js/bot/` + `api/bot.js` (es el plan 04) | `tests/bot.test.js` (68) y `bot-eval` (8) |
| S2 proyecto guiado | ✅ hecho | `js/design/guide.js` + pestaña «Proyecto» | pruebas de la guía en `design.test.js` |
| S3 catálogo con fichas | ◑ parcial | `js/bot/catalog.json` (para el bot) | falta `js/parts/catalog.json` con `vmin`/`vmax`/notas/enlace a datasheet y su panel |
| S4 `llms.txt` | ✅ hecho | `llms.txt` y `ai-info.md` en la raíz | los dos entran en `dist/` |

**Lo que se ha implementado en esta tanda: R6.** Cuatro plantillas digitales,
cada una una **tabla de verdad** de verdad (que es la semilla del proyecto:
tabla → circuito → placa → guía):

| Plantilla | Función | Nivel | Tiempo |
| --- | --- | --- | --- |
| `and-2` | A AND B | principiante | 10 min |
| `semisumador` | S = A⊕B, Cout = A·B | principiante | 20 min |
| `mayoria-3` | 1 con dos o más entradas altas | intermedio | 30 min |
| `bcd-7seg` | 0–9 en siete segmentos; 10–15 apagado | avanzado | 60 min |

Cuatro decisiones que importan:

1. **Las tablas se comprueban, no se copian.** `tests/templates.test.js` no se
   conforma con que el fichero exista: recalcula la función de cada plantilla
   (AND, XOR/AND, mayoría, y los siete segmentos de los diez dígitos) fila a
   fila. Una plantilla que enseñe un circuito que no es el suyo es peor que no
   tenerla.
2. **Todo pasa por `applyProject`**, el mismo camino que abrir un archivo desde
   el engranaje. No hay una segunda forma de cargar un proyecto que se pueda
   desincronizar de la primera.
3. **Sólo se avisa si hay algo que perder**: si el entorno de destino no tiene
   nada guardado, la plantilla se abre sin preguntar. Preguntar por sistema
   enseña a decir que sí sin leer, que es peor que no preguntar. Y el aviso usa
   **la misma clave** que ya usaba el engranaje, no un texto nuevo.
4. **Los títulos van en tres idiomas** dentro de `index.json` (`title`/`note`
   como `{es,en,ja}`) porque son **contenido**, no interfaz; el barrido
   `t-i18n-scan` los cazó como textos sin traducir y tenía razón.

**Pendiente real del plan 03** (verificado el 26 oct, noche): T4 (clases),
T5 (embed), R5 (PCB), el barrido en frecuencia / Bode de R3 (el análisis
fasorial a una frecuencia ya está en el entorno 4), la mitad que falta de T1 y
de S3. De ésos,
T1, T4 y T5 están **bloqueados por el plan 01** (las claves de la nube siguen
vacías). **T2 (Blockly) está hecho**: el 26 oct se comprobó `vendor/blockly/`,
el generador de `js/digital/arduino/blocks.js` y `tests/blocks.test.js` (15 ok).

**Cierre medido**: `node tools/test.js --fast` **59 suites · 1484
comprobaciones · 0 fallos** (el traductor ya está en verde: lo cerró Claude Code
en paralelo); `tests/templates.test.js` 9; `tools/t-templates.cjs` 11 contra el
servidor de desarrollo **y 11 contra `dist/`**; `t-i18n-scan` 0 textos sin
traducir; `dup-report --check` sin duplicados nuevos; `dist/` regenerado con
`ejemplos/` dentro (sin eso, las plantillas darían 404 en producción).

## Registro de cambios
- 2026-10-25: versión con investigación web y diseños ejecutables.
- 2026-10-26 (noche, verificación): R3 paso 5 pasa a ◑ (análisis fasorial en `circuitos.html`); R6 ahora con 14 plantillas de los cuatro entornos.
