# 4 · Análisis

La página es `circuitos.html`. Resuelve el circuito en continua o en alterna
con fasores, y enseña **cómo** lo resuelve.

## Las cuatro vistas

- **Esquemático**: el circuito con la tensión de cada pieza encima.
- **Fasores**: el diagrama de fasores y las ondas en el tiempo. Se elige si se
  miran tensiones o corrientes.
- **Bode**: magnitud y fase en frecuencia, con las frecuencias de corte
  marcadas. La salida se elige en el desplegable.
- **Calculadora**: aritmética de fasores e impedancias sueltas. Acepta
  `120∠0 / (8 + j6)`, `par(10, -j20, 5+5j)`, `1/(j*ω*100u)`.

## Continua y alterna

Arriba se elige **CC** o **CA** y, en alterna, la **frecuencia**. Los valores
de las fuentes se leen como eficaces. El resultado se recalcula al cambiar
cualquiera de las tres cosas.

## El panel de la pieza

Al marcar una pieza: V, I, Z y S, en rectangular y en polar; el equivalente de
Thévenin visto desde ella; y el balance de potencias del circuito. Los nodos
se pueden elegir para ver su tensión.

## Cómo se resuelve

El botón **Ver los cinco pasos** escribe la resolución: qué mallas y nodos se
plantean, qué sistema sale y cómo se despeja. No es una caja negra: es el
mismo camino que se hace a mano.

## Exportar

- **Esquema**: el circuito en SVG.
- **Montaje**: el esquema **con el nombre y la tensión de cada nodo**. En este
  entorno no hay placa: el montaje es la vista del circuito.
- **Tabla**: V, I, Z y fase de cada pieza, en CSV.
- **Todo en un PDF**: las tres en una hoja.

Aparte, **Netlist .ac** entrega el circuito para ngspice.

Nombres: `breadwire-analisis-esquema.svg`, `-montaje.png`, `-tabla.csv`,
`-hoja.pdf`.

## Lo que no hace

- No resuelve transitorios con condiciones iniciales.
- No simula ruido ni tolerancias.
