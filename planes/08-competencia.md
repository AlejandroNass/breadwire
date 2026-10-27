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

Queda **una: C-10** (la corriente animada en el 3D). **C-06, el depurador, se
cerró el 27 oct** y su sección se queda aquí como registro de lo que costó.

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

**Estado: ✅ hecho el 27 oct.** `tests/arduino-debug.test.js` (13 ok) y
`tools/t-debug.cjs` (15 ok en Chrome).

**El plan daba por hecho algo que no era verdad.** Decía que `mcu.globals()`
tenía «las globales que el compilador sacó como `v_nombre`, listas para el
panel». **El compilador nunca emitía `$globals`**, así que esa función devolvía
`null` siempre y el panel no tenía de dónde leer. Ya lo emite: `program()`
apunta cada global con su nombre visible y el nombre con el que existe en el
JavaScript generado, y el programa devuelve `$globals: () => [{ name, value }]`.

Lo que había y sigue estando en `js/digital/arduino/runtime.js`:

| Pieza | Dónde |
| --- | --- |
| `mcu.paused`, `mcu.stepping` y la comprobación `breakpoints.has(line)` dentro del bucle | líneas 149–151 y 219 |
| `mcu.resume()` · `mcu.step()` (avanza **una sentencia**, con tope `FRAME_STEPS`) | líneas 547–565 |
| `mcu.setBreakpoints(lines)` | línea 569 |
| `mcu.globals()` | línea 572 |

Y la trampa que había detrás de «el motor está hecho»: el compilador **sólo**
emite `$ln()` con `{ debug: true }`, y el IDE compilaba sin él. Por eso el motor
estaba terminado y no paraba nada. `attach.js` pasa ahora `hooks.debug` a
`compile`.

Lo que hay ahora, todo dentro del IDE (`#view-ide` de `digital.html`):

- **Barra del depurador** encima del código: «Pausa», «Paso» y «Continuar», con
  su `title`, y se apagan solos cuando no sirven (sin sketch cargado, o «Pausa»
  mientras ya está parado).
- **Puntos de ruptura**: clic en la canaleta, o **Ctrl+B** en la línea del
  cursor. El camino de teclado no es un extra: la canaleta es `aria-hidden`, así
  que sin él los puntos de ruptura serían sólo de ratón.
- **Línea actual** marcada en la canaleta (`.ide-ln.cur`) y en el código
  (`.ide-curbg`, banda con el color de acento). Convive con la banda del error
  de compilación, que es de otro color.
- **Panel de variables**: pastillas con nombre y valor de cada global,
  refrescadas al parar y en cada paso.
- **El estado lo dice**: «En pausa · línea 9» en la barra del sketch y «Parado
  en la línea 9» junto a los botones.

**Aceptación cumplida.** `t-debug` pone el punto de ruptura con un clic, sube el
sketch y comprueba que se para **en esa línea**, que la pata todavía no se ha
escrito, que el panel trae `ledState 1` y `cuenta 1`, que «Paso» avanza a la
sentencia siguiente, que «Continuar» vuelve al mismo punto con `cuenta 2` y que
«Pausa» para un sketch que corría. La prueba de `tests/` añade lo que el
navegador no puede medir: que con `debug` **el reloj virtual avanza exactamente
igual** que sin él, y que sin `debug` un punto de ruptura no para nada.

**Fuera, a propósito**: el deslizador de velocidad que pedía el plan ya existía
en la barra (`#ideSpeed`, cuatro pasos); no se ha duplicado.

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
- **2026-10-27 (tarde)**: **C-06 ✅**, con `t-debug` (15 ok) y
  `arduino-debug.test.js` (13 ok). De paso se corrigió lo que el plan daba por
  hecho y no era verdad: el compilador **no** emitía `$globals`, así que el
  panel de variables no tenía de dónde leer; y el IDE compilaba sin `debug`, así
  que los puntos de ruptura no paraban nada. Queda sólo **C-10**.
- 2026-10-25: versión inicial.
- 2026-10-26: C-02, C-04, C-05, C-07 y C-08 hechos; C-10 en el esquemático;
  C-03, C-06 y C-09 sin empezar.
- 2026-10-26 (noche): C-09 a ◑ (14 plantillas); C-10 corregido de ✅ a ◑.
- 2026-10-26 (tarde/noche, tanda de cierre): C-03 y C-09 ✅; C-10 con la 2D.
- **2026-10-27**: recortado a lo que queda (C-06 y C-10). Las siete tareas
  hechas pasan a `ESTADO.md` §1. **Corregidas las dos tablas de estado que se
  contradecían** (C-09: 22 plantillas, no 4) y quitada C-01 por ser la misma
  tarea que 06 · N-12 y 03 · T4.
