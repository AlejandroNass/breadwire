# Qué falta del 097 (y qué ya está)

**24 oct 2026.** Repaso clase por clase contra las 123 del binario
(`SimuladorDigital_097/desencriptado/codigo/clases.md`) y lo que hoy hacen el
2D y el 3D de breadwire. Sirve para decidir por dónde sigue el trabajo.

> **Estado, en una línea:** de las 123 clases del 097 **todas tienen
> equivalente** y los cinco puntos que quedaban abiertos (555, bancos de 8,
> guardado del montaje, zoom por zona y deshacer en el 3D) están **cerrados y
> con sonda**. Lo que no está al 100 % no es el 097: es Logisim (§
> `FALTA-PARA-LOGISIM.md`) y tres cosas de uso que el 097 tampoco tenía
> (girar en el plano, varios quiebros por cable, buses).

## 0 · Qué hay hoy, con números

| | 097 | breadwire |
| --- | ---: | ---: |
| Integrados | 88 | **105** (los 88 + 17 de Logisim + el PLA) |
| De los 88 del 097 presentes | — | **88/88** (`catalog-097.test.js`) |
| Símbolo esquemático propio | — | **105/105** (`chip-symbols.js`, 18 familias) |
| Con modelo de simulación | 88 | **105** (53 combinacionales `eval` + 52 secuenciales `outputs`+`update`) |
| Tabla de verdad ⇄ circuito | no | sí, 4 modos y 240 idas y vueltas al azar |
| 2D y 3D del mismo montaje | no (sólo 2D) | sí, mismo modelo y misma selección |

Lo que comprueba cada cosa:

- **`tests/catalog-all.test.js`** (8, nuevo el 24 oct): pasa **las 105 piezas
  una por una** por el banco con entradas al azar —no revientan, devuelven 0/1,
  no escriben en alimentación ni en patas que no declararon—, comprueba que el
  símbolo dibuja todas sus patas sin solaparlas, que símbolo y DIP miden lo
  mismo, y que los 52 secuenciales aguantan 24 pasos con estado serializable.
- **`tests/catalog-097.test.js`** (38): estructura de los 105 y **lógica familia
  por familia** contra el datasheet (flancos JK, módulos de contadores, carga
  paralela, prioridad de codificadores, suma del 74181…), más los pines leídos
  del binario del 097.
- **`tests/truth-e2e.test.js`** (11): 240 tablas al azar → circuito →
  simulación, en los cuatro modos.
- **`tests/lib.test.js`** (33) y **`lab.test.js`** (25): piezas y motor.

---

## 1. Clase por clase

| En el 097 | Métodos | Aquí | Estado |
| --- | ---: | --- | --- |
| `Tablero` (base de todos los tableros) | 43 | el tablero del 2D/3D (`labToBoard`, `pinHole`) | **equivalente** |
| `Protoboard` | 10 | la placa, con tamaño y matriz de tableros | **equivalente** |
| `TableroDeFuenteDC` | 14 | piezas `vcc`, `gnd` y la pila del traductor | **equivalente** (como piezas sueltas) |
| `TableroDeInterruptores` | 12 | `switch` (uno por interruptor) | **equivalente**, pero el 097 coloca un **banco de 8** de una vez |
| `TableroDePulsadores` | 12 | `button` | **equivalente** |
| `TableroDeLeds` | 10 | `led` | **equivalente** (el 097, banco de 8) |
| `TableroDeSieteSegmentos` | 12 | `display` + 7447 | **equivalente** |
| `TableroDeTemporizadores` | 15 | `clock` sí; `ne555` **no oscila** | **a medias** → §2.1 |
| `TableroPLA` | 15 | PLA 4×8×4 con su editor | **equivalente** |
| `Componente` / `Componentes` | 41 / 31 | catálogo de 105 + `LIB_DEFS` | **mejor** (105 frente a 88) |
| `Puerto` | 28 | patas del catálogo (`dir`, `w`, `pullDown`) | **equivalente** |
| `Cable` / `Cables` | 19 / 19 | `wires` + jumpers del 2D | **equivalente** |
| `Interruptor` | 16 | `switch` | **equivalente** |
| `VisualizadorLed` | 11 | `led` | **equivalente** |
| `CircuitoElectronico` | 12 | `circuit.js` + `netlist.js` | **equivalente** |
| `GuardaCircuito` / `RecuperaCircuito` | 1 / 1 | JSON + `localStorage` | **equivalente** |
| `PuedeInsertar`, `OcupaComponente`, `DesocupaComponente` | 3 | `chipFits()` — **añadido hoy** | **equivalente desde hoy** |
| `EncuentraUbicacion` | 2 | `nextFreeSlot()` | **equivalente** |
| `EjecutaFunciones` | 1 | `settle()` en tres fases | **equivalente** |
| `ConectaPuertos`, `DesconectaPuertos`, `PuedeConectarPuertos` | 3 | `addWire`/`removeWire` con validación de direcciones | **equivalente** |
| `DlgAyuda` | 1 | ayuda + tutorial | **equivalente** |
| `InicializaMesa`, `LimpiaMesa`, `ClientWndProc` | 3 | arranque y «Hoja en blanco» | **equivalente** |

Resumen: de las 123 clases, **todas tienen equivalente salvo una**: los
temporizadores. Lo demás que falta no son clases, son **formas de usarlo**.

## 2. Lo que falta de verdad, por orden

### 2.1 · El 555 que oscile — **hecho el 23 oct**

`ne555` existía como pieza (TRIG, THR, RST, OUT, con frecuencia y modo) pero su
`next()` no se llamaba nunca: el motor sólo actualiza a quien tiene pata `CLK`, y
el 555 no la tiene. Era una pieza muda.

Ahora `isAstable()` y `toggleTimer()` (en `lib.js`) le dan medio periodo:

- **plano**: un paso (`pulseClock`) lo alterna, como un reloj más;
- **placa**: `tick()` lo alterna con el botón Paso, y `tickClocks(lab, dt)` lo
  alterna cuando cumple su medio periodo (`500/hz` ms), así que un 555 de 1 Hz y
  un reloj de 10 Hz conviven sin arrastrarse;
- **monoestable** no oscila solo: sigue necesitando TRIG.

`lib.test.js` (33) y `lab.test.js` (25) lo comprueban: 0 → 1 → 0 con el paso, y
500 ms → enciende, otros 500 → apaga, 100 ms todavía no.

### 2.2 · Bancos de 8 (interruptores y LEDs) — **hecho el 23 oct**

En el 097, `TableroDeInterruptores` y `TableroDeLeds` son **un bloque de 8** que
se coloca de una vez y ocupa 8 filas de la placa. Aquí se ponen de uno en uno.
Para montar un contador de 4 bits (que es el ejercicio típico) son ocho clics y
ocho nombres que hay que repartir a mano.

Ahora `#btnAddSwBank` / `#btnAddLedBank` (y sus gemelos del 3D) añaden ocho
piezas de verdad, con un solo paso de deshacer, y `stripSlots()` reparte la
tira para que la octava quepa (§4.13). `tests/board-layout.test.js` (8) lo mide.

### 2.3 · Guardar el montaje hecho a mano — **verificado el 23 oct**

`digitalSnapshot()` guarda `lab.custom` + comps + cables y `applySavedLab()` lo
reabre. Se comprobó de punta a punta con `node tools/t-lab-save.cjs`: un 7408 con
su interruptor y su cable, **recargar la página**, y vuelven el mismo integrado
(`U1`), en la misma columna (x=326) y con los mismos cables. 0 errores. Ya no
está pendiente.

### 2.4 · Zoom por zona en el 2D y el 3D — **hecho el 23 oct**

El esquemático lo tiene (recuadro, `Escape` para cancelar). El montaje sólo tenía
rueda y «Encuadrar». Ahora `#btnZoom2d` y `#btnZoom3d` hacen el mismo gesto: se
arrastra el recuadro y la vista se queda con lo que hay dentro; el 3D mueve el
objetivo de la órbita y acerca la cámara. Se apaga solo al soltar (§4.13).

### 2.5 · Deshacer en el 3D, comprobado — **hecho el 23 oct**

El historial es del modelo (`commit()`), así que el 3D deshace igual que el 2D,
pero no había sonda. `tools/t-audit-features.cjs` lo comprueba: añadir un
interruptor en el 3D, deshacer (la tira vuelve como estaba) y rehacer (vuelve a
ponerlo).

### 2.6 · Lo que queda, y no es del 097

Nada de lógica. Quedan tres cosas **de uso** que el 097 tampoco tenía y que sí
tiene Logisim: girar una pieza en el plano, cables con varios quiebros y buses.
Están en `docs/PROYECTO.md` §8 y §9.

## 3. Lo que el 097 no tiene y aquí sí

Para no perderlo de vista: 105 integrados con símbolo propio (él, 88), tabla de
verdad ⇄ circuito en los dos sentidos, minimización QM+Petrick con cuatro modos,
analizador con diagnóstico, la placa como fuente del plano (§4.12), exportar
SVG/PNG/PDF/CSV y el candado.

## 4. Orden recomendado

Ya no queda nada del 097 por hacer: 2.1 a 2.5 están cerrados. Lo siguiente es
**Logisim** (`docs/FALTA-PARA-LOGISIM.md`) y, de lo de uso, por este orden:

1. **Buses** en la placa (un bus de 8 hoy son ocho cables).
2. **Girar** una pieza en el plano.
3. **Varios quiebros** por cable.

Con eso, lo que quede del 097 será **la interfaz de 2011**, no la lógica.
