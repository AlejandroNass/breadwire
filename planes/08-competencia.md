# Plan 08 · breadwire frente a la competencia: qué tienen ellos que debería tener breadwire

Fecha: 25 oct 2026 · Complementa (no repite) la investigación de PCBX,
Tinkercad y Schematik del **plan 03, parte A**. Aquí se amplía a todo el
mercado y se baja a tareas.

Regla de siempre: **se copian ideas, no código, gráficos, textos ni marcas.**

Fuentes: webs oficiales y prensa consultadas el 25 oct 2026 (al final). Lo que
viene de conocimiento general sin comprobar hoy va marcado «(sin verificar)».

---

## 1. Mapa del mercado

| Herramienta | Qué es | Precio | Público |
| --- | --- | --- | --- |
| **Tinkercad Circuits** (Autodesk) | Protoboard + Arduino Uno en el navegador, bloques | Gratis | Escuelas, niños |
| **Wokwi** | Simulador de microcontroladores: Uno, Mega, Nano, ESP32 (con WiFi virtual), Pico, STM32 | Gratis con proyectos públicos; Hobby 7 $/mes, Hobby+ 12 $, Pro 25 $/puesto | Makers, profesionales IoT, CI |
| **Cirkit Designer** | Protoboard + simulación + IA que elige piezas, cablea y escribe código | Gratis con «membership» de pago | Makers, estudiantes |
| **Schematik** | Texto → proyecto Arduino/ESP32/Pico (código, cableado, BOM, pasos) | No publicado | Makers |
| **Flux.ai** | Diseño de PCB con agente de IA en el navegador | Por créditos; 37 M$ de inversión en 2026 | Ingenieros de hardware |
| **PCBX** | EDA en línea + simulador + fabricación | Gratis (gana con la fabricación) | Ingenieros, makers |
| **Falstad / CircuitJS** | Simulador analógico/digital animado, clásico | Gratis, abierto | Estudiantes, profesores (sin verificar) |
| **EveryCircuit** | Simulador animado, móvil | Pago (sin verificar) | Estudiantes |
| **CircuitVerse** | Lógica digital en el navegador, aulas | Gratis, abierto (sin verificar) | Universidades |
| **Simuladores de lógica de escritorio** | Lógica digital sin instalar | Gratis, abiertos | Universidades |
| **Fritzing** | Protoboard → esquema → PCB, escritorio | Pago simbólico (sin verificar) | Makers |
| **EasyEDA** | EDA completo en línea + JLCPCB | Gratis | Ingenieros, makers |

## 2. Dónde está breadwire

breadwire es **el único** de la lista que hace estas tres cosas juntas:

1. **Esquema → protoboard automático**, montado, cableado y verificado
   (`translator.js`). Fritzing tiene vistas enlazadas, pero el montaje en la
   protoboard lo hace el usuario a mano; Tinkercad y Wokwi, igual.
2. **Tabla de verdad → circuito mínimo → integrados 74xx reales en protoboard**
   (QM + 119 integrados con pinout de datasheet). Los simuladores de escritorio
   y de aula se quedan en el esquema lógico; ninguno lo monta con chips reales.
3. **IA que propone y un motor determinista que comprueba** (plan 04). Cirkit,
   Schematik y Flux dejan que la IA decida patas y valores.

Lo que breadwire **no** tiene y el resto sí: usuarios, comunidad, catálogo de
piezas amplio, varias placas, y estar publicado.

## 3. Ventajas de cada competidor que breadwire debería tener

Cada fila es una tarea. **Ya hecho** = comprobado en el código hoy.

### Tinkercad

| Ventaja | ¿En breadwire? | Tarea |
| --- | --- | --- |
| Arrastrar piezas a la protoboard y cablear a mano | ✅ (2D y 3D, §4.28) | — |
| Multímetro, osciloscopio, generador | ✅ (plan 03 R3) | — |
| Bloques para Arduino | ✅ (Blockly, 25 oct) | — |
| Clases con código, sin correo para alumnos | ❌ | C-01 |
| **Cero fricción**: entras y ya hay algo que tocar | ◑ el 2D/3D abren **vacíos** | C-02 |
| Marca de confianza para colegios (Autodesk) | ❌ | C-03 |

### Wokwi

| Ventaja | ¿En breadwire? | Tarea |
| --- | --- | --- |
| Muchas placas (Nano, Mega, ESP32, Pico, STM32) | ❌ sólo Uno | plan 06 N-07 |
| Muchas piezas con simulación (servo, sensores, pantallas, NeoPixel) | ❌ | plan 06 N-08 |
| Proyecto = **una URL** que se comparte al instante | ❌ (depende de la nube) | plan 06 N-10 |
| `diagram.json` legible y editable a mano | ◑ `.breadwire.json` existe; falta documentación pública | C-04 |
| Extensión de VS Code y simulación en CI | ❌ | C-05 (largo plazo) |
| Depurador (pasos, breakpoints, ver variables) | ❌ | C-06 |
| Librerías de Arduino reales (compila con avr-gcc) | ❌ compilador propio con subconjunto | C-07 |

### Cirkit Designer

| Ventaja | ¿En breadwire? | Tarea |
| --- | --- | --- |
| IA que cablea y escribe el código | ✅ bot (plan 04), falta clave real | — |
| **Vista de redes** (Net View) que quita el ruido de la protoboard | ◑ hay resaltado de red; no hay vista «sólo redes» | C-08 |
| Catálogo enorme (≈30 000, la mayoría de la comunidad) | ❌ | plan 06 N-16 |
| La IA **explica** el circuito | ◑ B-09 sin tensiones | plan 07 E-03 |

### Schematik

| Ventaja | ¿En breadwire? | Tarea |
| --- | --- | --- |
| Tarjetas de proyecto con **nivel y tiempo** | ✅ plantillas (4) | ampliar a 20+ (C-09) |
| Tabla de asignación de pines | ✅ guía S2 | — |
| `llms.txt` / `ai-info.md` | ✅ | — |
| Avisos de compatibilidad de piezas | ❌ | plan 03 S3 |

### Falstad / CircuitJS y EveryCircuit

| Ventaja | ¿En breadwire? | Tarea |
| --- | --- | --- |
| **Corriente animada** (puntos que se mueven por los cables) | ❌ el simulador pinta valores, no flujo | C-10 |
| Cambiar un valor con la rueda y ver el efecto al instante | ◑ | C-10 |
| Enlace con el circuito dentro | ❌ | plan 06 N-10 |

### Simuladores de lógica en el navegador y de aula

| Ventaja | ¿En breadwire? | Tarea |
| --- | --- | --- |
| Lógica digital completa | ✅ (paridad 74/74, 69/69) | — |
| Aulas, tareas y corrección | ❌ | C-01 + plan 06 N-01 |
| Mapa de Karnaugh visible | ❌ (hay QM, no se dibuja el mapa) | plan 06 N-13 |

### Fritzing / EasyEDA / Flux / PCBX

| Ventaja | ¿En breadwire? | Tarea |
| --- | --- | --- |
| Del prototipo a PCB fabricable | ❌ (R5) | **no ahora** (plan 06, «lo que no recomiendo») |
| Exportar a otros formatos | ✅ SPICE y KiCad | + Fritzing/Wokwi (plan 06 N-18) |
| Comunidad y proyectos públicos | ◑ galería sin moderación | plan 03 T1 |

---

## 4. Tareas nuevas (C-xx)

### C-01 · Clases ligeras
- Ver plan 03 T4 (con backend) y plan 06 N-12 (sin backend). **Empezar por
  N-12**: no depende de las claves de Supabase.

### C-02 · Nunca abrir vacío ✅
- **Medido hoy**: `protoboard.html` y `protoboard3d.html` sin proyecto
  muestran una protoboard vacía y un aviso pequeño arriba a la derecha;
  `index.html` muestra un lienzo vacío con una línea de texto.
- **Pasos**: si no hay nada guardado, cargar un ejemplo (LED + resistencia +
  pila) **ya traducido** y un globo «Esto es un ejemplo: bórralo o edítalo».
  En el 2D/3D sin esquema, un botón grande «Abrir un ejemplo» en el centro,
  no un aviso en la esquina.
- **Aceptación**: en las 7 páginas, un usuario nuevo ve un circuito en < 2 s
  sin pulsar nada.

### C-03 · Confianza para colegios
- Página «Para profesores» con: funciona sin cuenta, no recoge datos de
  menores, funciona sin conexión (tras N-15), cumple RGPD/LOPDGDD, contacto.
  Es requisito para que un centro lo apruebe, más que cualquier función.

### C-04 · Formato abierto y documentado ✅
- Publicar `docs/FORMATO-PROYECTO.md` resumido como `formato.html` + un
  JSON Schema. Quien escriba un `.breadwire.json` a mano (o un LLM, vía
  `llms.txt`) debe poder hacerlo sin leer el código.

### C-05 · breadwire en CI ✅
- `node tools/bw-check.js proyecto.breadwire.json` → ERC + verificación de la
  traducción + tests del sketch. Es lo que Wokwi cobra a empresas; aquí sale
  casi gratis porque los motores ya son puros.

### C-06 · Depurador del sketch
- El runtime ya ejecuta el sketch paso a paso con reloj virtual: añadir
  «pausa», «paso», línea actual resaltada y panel de variables globales.

### C-07 · Compatibilidad de librerías ✅
- Lista pública de qué funciones de Arduino soporta el compilador propio y
  error claro «`Wire.h` aún no está soportado» en vez de un fallo genérico.
  Medir cobertura sobre los 20 sketches de ejemplo más comunes del IDE oficial.

### C-08 · Vista de redes ✅
- Botón «Sólo conexiones» en 2D: oculta la protoboard y dibuja cada red como
  una línea de un color con sus patas. Útil para comprobar el montaje.

### C-09 · De 4 a 20+ plantillas, también analógicas
- Bloqueado hoy por los dos modelos analógicos (plan 07 E-03). Tras E-03:
  LED, LED con pulsador, divisor, LDR noche, transistor, 7805, op-amp no
  inversor, semáforo Arduino, servo, sensor ultrasónico…

### C-10 · Corriente animada en el simulador ◑
- Puntos que avanzan por cada cable a velocidad proporcional a la corriente
  (dato que el solver ya calcula). Es **lo que hace memorable** a Falstad y
  EveryCircuit y lo más didáctico para un principiante. En 2D y en 3D.

## 5. Posicionamiento recomendado

> **«De la idea a la protoboard real, sin errores.»**
> Dibuja un esquema, escribe una tabla de verdad o pídeselo al asistente:
> breadwire te dice dónde va cada pata y cada cable, y comprueba que funciona.

No competir de frente con Wokwi (microcontroladores) ni con Flux/EasyEDA (PCB).
Competir con **Tinkercad en el aula** con algo que Tinkercad no hace: montar y
corregir por ti.

## Fuentes (25 oct 2026)
- Wokwi, precios: https://wokwi.com/pricing
- Cirkit Designer: https://www.cirkitdesigner.com · https://www.cirkitdesigner.com/docs/ · https://www.cirkitdesigner.com/arduino-simulator
- Flux: https://www.flux.ai/blog/we-raised-37m-to-take-the-hard-out-of-hardware · https://siliconangle.com/2026/02/27/flux-nabs-37m-automate-printed-circuit-board-development-ai/
- PCBX, Tinkercad, Schematik: ver fuentes del plan 03.

## Estado verificado · 26 oct 2026 (tarde)

| Tarea | Estado | Evidencia |
| --- | --- | --- |
| C-01 · clases ligeras | — | Pendiente (necesita cuenta) |
| C-02 · nunca abrir vacío | ✅ | Tarjeta central en esquema, 2D y 3D; `t-empty` 10 ok |
| C-03 · confianza para colegios | — | Pendiente |
| C-04 · formato documentado | ✅ | `formato/proyecto.schema.json` publicado y citado en `llms.txt` / `ai-info.md` |
| C-05 · breadwire en CI | ✅ | `tools/bw-check.cjs` + `schema-lite`; `bw-check.test.js` 10 ok y el CI revisa las plantillas |
| C-06 · depurador del sketch | — | Pendiente |
| C-07 · compatibilidad de librerías | ✅ | El compilador dice qué biblioteca falta y de dónde viene el nombre; `docs/ARDUINO-COMPAT.md`; `arduino.test.js` 30 ok |
| C-08 · vista de redes | ✅ | Botón «Sólo conexiones» en la protoboard 2D: oculta la placa y dibuja una estrella por red con sus patas; `net-view.test.js` 7 ok y `t-netview` 12 ok |
| C-09 · 20+ plantillas | ◑ | 14 desde el 26 oct (noche): 2 del Traductor, 4 de Digital, 4 del Simulador y 4 de Análisis de circuitos (`ejemplos/index.json` + `entornos.json`), con filtro por entorno; faltan 6 para las 20 |
| C-10 · corriente animada | ◑ | Trazado sin cruces y corriente por cable en el **esquemático** del Simulador; `sim-wires.test.js` 21 ok. Falta en las vistas 2D y 3D (comprobado el 26 oct, noche: `view2d.js` y `view3d.js` no usan `wireCurrents`) |

## Estado verificado · 26 oct 2026

| Tarea | Estado | Qué se hizo y cómo se comprobó |
| --- | --- | --- |
| C-01 · clases ligeras | → | Es N-12 del plan 06 (sin servidor) y T4 del plan 03 (con nube). No se duplica aquí |
| C-02 · nunca abrir vacío | ✅ | Ver plan 09 · IF-03: tarjeta «Empieza por aquí» en el esquema y tarjeta central en la protoboard 2D/3D con «Ver un ejemplo montado». `tools/t-empty.cjs` 10 |
| C-03 · confianza para colegios | ❌ | Sin hacer: la página tiene que contar lo que ya existe (sin cuenta, sin datos de menores, sin conexión, retos). Ya se puede escribir con los planes 05/06 cerrados |
| C-04 · formato documentado | ✅ | `formato/proyecto.schema.json` (se publica en `dist/`), validador sin dependencias `tools/schema-lite.cjs`, citado en `llms.txt` y `ai-info.md`. Las cuatro plantillas lo cumplen; un error dice la ruta exacta (`analog.netlist.nets.N2[2]: …`) |
| C-05 · breadwire en CI | ✅ | `tools/bw-check.cjs`: formato, ERC, montaje con `verify`, simulación en continua, tabla y sketches, con los mismos motores de la app; `--json` y `--strict`; sale con 1 si hay errores. `tests/bw-check.test.js` 10. Paso nuevo en el CI que revisa `ejemplos/*.breadwire.json` |
| C-06 · depurador del sketch | ❌ | Sin empezar |
| C-07 · bibliotecas de Arduino | ✅ | El compilador dice «la biblioteca «Servo.h» aún no está en el simulador: «Servo» viene de ella» en la línea donde se usa (antes: «se esperaba una declaración antes de Servo»). `docs/ARDUINO-COMPAT.md` con todo lo que admite, sacado de `supportedApi()`; `tests/arduino.test.js` 27 → 30 (una prueba falla si el compilador gana una función y el documento no la nombra) |
| C-08 · vista de redes | ✅ | Hecho por freebuff mientras Claude Code estaba parado: `js/protoboard/net-view.js` + `tests/net-view.test.js` + `tools/t-netview.cjs` |
| C-09 · plantillas analógicas | ❌ | Desbloqueado por E-03 (plan 07), sin hacer |
| C-10 · corriente animada | ◑ | En el **esquemático** del Simulador: puntos que corren por cada cable con su corriente (ley de nudos sobre el árbol de cables de cada red, `js/sim/flow.js`), botón «Corriente». De paso, el trazado de cables (`js/sim/route.js`) deja de atravesar piezas: en el ejemplo del LED el cable del cátodo iba encima del del ánodo y el esquema parecía mal. `tests/sim-wires.test.js` 21. Falta en las vistas 2D y 3D |


## Registro de cambios
- 2026-10-25: versión inicial.
- 2026-10-26 (tarde): C-08 implementado (vista de redes); C-02, C-04, C-05, C-07 y C-10 verificados.
- 2026-10-26: C-02, C-04, C-05, C-07 y C-08 hechos; C-10 en el esquemático; C-03, C-06 y C-09 sin empezar.
- 2026-10-26 (noche, verificación): C-09 a ◑ (14 plantillas); C-10 corregido de ✅ a ◑ (sólo el esquemático).
