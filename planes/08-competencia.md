# Plan 08 · breadwire frente a la competencia — lo que queda

Fecha: **27 de octubre de 2026**. De las diez tareas de este plan, **siete se
hicieron** y se quitaron de aquí (su prueba está en `ESTADO.md` §1): **C-02**
(nunca abrir vacío), **C-03** (sección «Para colegios y docentes» en la
portada), **C-04** (formato publicado: `formato/proyecto.schema.json` +
`schema-lite`), **C-05** (`tools/bw-check.cjs`), **C-07** (el compilador nombra
la biblioteca que falta + `docs/ARDUINO-COMPAT.md`), **C-08** (vista de redes,
`js/protoboard/net-view.js`) y **C-09** (22 plantillas, no 14).

**C-01 no es una tarea de este plan**: es la misma que el plan 06 · N-12 (sin
servidor) y el plan 03 · T4 (con nube). Se quedó aquí duplicada y por eso
desaparece.

Quedan dos: **C-06 y C-10**.

> **Corrección de esta versión**: el plan traía dos tablas de estado que se
> contradecían. Decían que C-09 tenía «4 plantillas» (❌) y «22 plantillas» (✅)
> en el mismo documento. Manda el código: **22** — 2 del Traductor, 4 de
> Digital, 8 del Simulador y 8 de Análisis de circuitos, en
> `ejemplos/index.json` y `ejemplos/entornos.json`, con `t-templates` 18 ok.

Regla de siempre: **se copian ideas, no código, gráficos, textos ni marcas.**

---

## 1. Mapa del mercado

Fuentes: webs oficiales y prensa consultadas el 25 oct 2026 (al final). Lo que
viene de conocimiento general sin comprobar va marcado «(sin verificar)».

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
   (QM + 119 integrados con pinout de hoja de datos). Los simuladores de
   escritorio y de aula se quedan en el esquema lógico; ninguno lo monta con
   chips reales.
3. **IA que propone y un motor determinista que comprueba** (plan 04). Cirkit,
   Schematik y Flux dejan que la IA decida patas y valores.

Lo que breadwire **ya no** tiene en falta respecto al resto: comunidad y
catálogo de piezas van por el plan 06 (N-16, N-01), y las clases por el plan 03
(T4, necesita `0002` aplicado). Ver `ESTADO.md` §3.1.

---

## 3. C-06 · Depurador del sketch

**Estado: ◑ el motor está hecho, la interfaz no existe.** Tamaño: **días**. Lo
que Wokwi cobra a empresas y aquí sale casi gratis, porque la mitad ya está.

**Lo que ya hay escrito y nadie llama** (comprobado con `grep`: cero usos fuera
de `runtime.js` y cero pruebas) en `js/digital/arduino/runtime.js`:

| Pieza | Dónde |
| --- | --- |
| `mcu.paused`, `mcu.stepping` y la comprobación `breakpoints.has(line)` dentro del bucle | líneas 149–151 y 219 |
| `mcu.resume()` · `mcu.step()` (avanza **una sentencia**, con tope `FRAME_STEPS`) | líneas 547–565 |
| `mcu.setBreakpoints(lines)` | línea 569 |
| `mcu.globals()` — las globales que el compilador sacó como `v_nombre`, listas para el panel | línea 572 |

O sea: **el motor de depuración está terminado y no lo usa nadie**. No aparece
como base en `ESTADO.md` §2 porque el módulo sí está conectado (lo carga el
IDE); lo que nadie llama es su **mitad de depuración**, y ninguna prueba la
toca. De todas las tareas pendientes del proyecto, es la que tiene más hecho y
menos por hacer.

- **Qué hacer**, todo dentro del IDE (`js/digital/arduino/ide.js`,
  `#view-ide` de `digital.html`):
  - Botones «Pausa» / «Paso» / «Continuar» conectados a `step()` / `resume()`,
    y un deslizador de velocidad.
  - **Línea actual resaltada**. El editor es un `<textarea class="ide-ta">`
    (línea 128 de `ide.js`), **no** un editor con API de marcadores: hace falta
    una capa de canaleta (números de línea + una banda) sincronizada con
    `scrollTop` y con el mismo `line-height`, o cambiar a un editor de verdad.
    Lo primero son ~60 líneas; lo segundo, una dependencia más.
  - Puntos de ruptura: clic en la canaleta → `setBreakpoints([...])`.
  - Panel de **variables globales** alimentado por `globals()` al pausar.
- **Aceptación**: con el sketch del parpadeo, poner un punto de ruptura en el
  `digitalWrite`, ver que se detiene ahí, ver `ledState` a 0 y a 1 tras un paso,
  y que el circuito sigue sincronizado. Sonda nueva `t-debug` con esos pasos y
  una prueba en `tests/` para `step` / `setBreakpoints` / `globals`, que hoy no
  tienen ninguna.
- **Cuidado**: el reloj virtual es lo que hace deterministas las 30 pruebas de
  `arduino.test.js`. El depurador **no** puede cambiar cómo avanza el tiempo
  cuando está en marcha; sólo cuando está pausado.

## 4. C-10 · Corriente animada en 3D

**Estado: ◑ a medias.** Hecho en el **esquemático** del Simulador
(`js/sim/flow.js`, ley de nudos sobre el árbol de cables de cada red) y en la
**vista 2D** (`view2d.js` usa `wireCurrents`), con el mismo botón «Corriente».
`sim-wires.test.js` 21 ok. **Falta el 3D.**

- **Qué hacer**: en `protoboard3d.html`, un objeto por cable con un material
  que desplace una textura de puntos a velocidad proporcional a la corriente
  (el dato ya llega calculado; no hay que rehacer el solver). Mismo botón, misma
  clave de i18n, misma preferencia guardada que en 2D.
- **Por qué importa**: es lo que hace memorable a Falstad y a EveryCircuit, y
  lo más didáctico para un principiante. En 3D se ve el cable **por dónde va**,
  que es justo lo que un plano no enseña.
- **Aceptación**: en el ejemplo del LED, el sentido de los puntos coincide con
  el del ánodo al cátodo, y al subir la resistencia bajan de velocidad. Sonda
  nueva `t-flow3d` que compare la velocidad con dos resistencias distintas.
- **Ojo**: `protoboard3d.html` son **3 218 líneas con el JS dentro** (ver plan
  07 · E-01). Si E-01 se hace antes, esto se escribe en
  `js/protoboard3d/flow.js` y sale mucho más barato.

---

## 5. Posicionamiento recomendado

> **«De la idea a la protoboard real, sin errores.»**
> Dibuja un esquema, escribe una tabla de verdad o pídeselo al asistente:
> breadwire te dice dónde va cada pata y cada cable, y comprueba que funciona.

No competir de frente con Wokwi (microcontroladores) ni con Flux/EasyEDA (PCB).
Competir con **Tinkercad en el aula** con algo que Tinkercad no hace: montar y
corregir por ti.

## 6. Orden

```
C-06 (días, motor hecho) → C-10 en 3D (días, y mejor después de E-01)
```

Ninguno de los dos bloquea a nadie: son las dos últimas ventajas de la lista
que breadwire todavía no tiene.

## Fuentes (25 oct 2026)
- Wokwi, precios: https://wokwi.com/pricing
- Cirkit Designer: https://www.cirkitdesigner.com · https://www.cirkitdesigner.com/docs/ · https://www.cirkitdesigner.com/arduino-simulator
- Flux: https://www.flux.ai/blog/we-raised-37m-to-take-the-hard-out-of-hardware · https://siliconangle.com/2026/02/27/flux-nabs-37m-automate-printed-circuit-board-development-ai/
- PCBX, Tinkercad, Schematik: ver fuentes del plan 03.

## Registro de cambios
- 2026-10-25: versión inicial.
- 2026-10-26: C-02, C-04, C-05, C-07 y C-08 hechos; C-10 en el esquemático;
  C-03, C-06 y C-09 sin empezar.
- 2026-10-26 (noche): C-09 a ◑ (14 plantillas); C-10 corregido de ✅ a ◑.
- 2026-10-26 (tarde/noche, tanda de cierre): C-03 y C-09 ✅; C-10 con la 2D.
- **2026-10-27**: recortado a lo que queda (C-06 y C-10). Las siete tareas
  hechas pasan a `ESTADO.md` §1. **Corregidas las dos tablas de estado que se
  contradecían** (C-09: 22 plantillas, no 4) y quitada C-01 por ser la misma
  tarea que 06 · N-12 y 03 · T4.
