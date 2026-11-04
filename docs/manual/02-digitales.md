# 2 · Digitales

La página es `digital.html`. Tiene cinco vistas, y se cambia entre ellas con
las pestañas de arriba: **Tabla**, **Esquemático**, **2D**, **3D** e **IDE**.

## La tabla de verdad

Es el punto de partida. Se eligen las **variables** (2 a 8) y las **salidas**
(1 a 4), y se rellenan las casillas con 0, 1 o `X` (da igual).

- **Tabla / Ecuación**: la misma verdad escrita de dos maneras. En modo
  ecuación se escribe `A·B + C` y la tabla se rellena sola.
- **Generar circuito**: construye el esquemático a partir de la tabla.
- **Implementación**: suma de productos, producto de sumas, sólo dos entradas
  o sólo NAND. Es la misma función con otras puertas.
- **Todo 0 / Todo 1 / Invertir**: atajos para rellenar.

La columna `m` es el número de fila en decimal: sirve para hablar de una fila
sin contar.

## El esquemático

El editor de compuertas. Se colocan puertas, integrados y entradas, y se
cablean igual que en el Traductor (`W`, `R` para girar, `Supr` para borrar).

- **Integrado**: el desplegable trae el catálogo (74LS00, 74LS283, 555…). Se
  dibuja su símbolo con sus patas.
- **Subcircuito**: guarda la hoja actual como bloque reutilizable.
- **Hoja en blanco**: empieza otra hoja; se puede deshacer.
- **Tabla desde el circuito**: evalúa lo dibujado y rellena la tabla. Es la
  dirección contraria a «Generar circuito», y sirve para comprobar que el
  dibujo hace lo que crees.

## La placa del laboratorio (2D)

Es una protoboard de verdad, con sus tiras y sus canales. Aquí se monta el
circuito con integrados reales:

- **Integrado** + **Añadir**: monta el chip en la placa.
- **Interruptor**, **×8**, **LED**, **×8**: las piezas de entrada y salida.
- **Sensor**: servo, sonar, potenciómetro, LDR, DHT11, LCD y tira de LED. Al
  añadirlo aparece su control (distancia, posición, temperatura…).
- **Arduino**: pone un Uno debajo de la placa.
- **La placa manda**: lo que cablees aquí se dibuja también en el esquemático
  y rehace la tabla. Es el modo para «montar primero y entender después».
- **Guía**: el montaje paso a paso, cable a cable.

## El 3D

La misma placa en perspectiva. Sirve para lo que el 2D no enseña: si un cable
pasa por debajo, si un integrado choca con otro, si el conjunto se parece al
que tienes delante.

## El IDE

Un Arduino que se programa dentro de la página: se escribe el sketch, se
compila y se ejecuta contra el circuito montado. El monitor serie y el trazador
enseñan lo que el sketch escribe y lo que mide.

## Exportar

El mismo diálogo que en los otros tres entornos:

- **Esquema**: el esquemático lógico en SVG.
- **Montaje**: la placa del laboratorio en PNG.
- **Tabla**: la tabla de verdad en CSV.
- **Todo en un PDF**: las tres en una hoja.

Los nombres son `breadwire-digital-esquema.svg`, `-montaje.png`, `-tabla.csv`
y `-hoja.pdf`.

## Lo que no hace

- No simula tiempos de propagación: el circuito es combinacional o de reloj,
  pero no hay retardo por puerta.
- No inventa integrados: si no está en el catálogo, no se puede montar.
