# 3 · Simulador

La página es `simulador.html`. Se dibuja un circuito y se resuelve: tensiones,
corrientes y potencias de cada pieza, con el osciloscopio para lo que cambia
en el tiempo.

## Dibujar y simular

1. Se elige una pieza en la paleta y se coloca en la hoja.
2. Se cablea con `W`; se gira con `R`; se borra con `Supr`.
3. **Simular** vuelve a resolver el circuito. Se resuelve solo al cambiar
   algo, pero el botón está para forzarlo.

Debajo del dibujo hay tres vistas: **esquemático**, **2D** (la placa) y
**3D**. Las tres son el mismo circuito.

## Lo que se ve encima del dibujo

- **Medidas**: la tensión y la corriente de cada pieza, escritas a su lado.
- **Corriente**: el movimiento de la carga por los cables. La velocidad es la
  corriente y el sentido es el real, no el convencional.
- **Osciloscopio**: dos canales, para ver cómo cambia una tensión en el
  tiempo. Se eligen las puntas y la base de tiempos.

## El panel de la pieza

Al marcar una pieza se abre su ficha: valor, tensión, corriente, potencia y,
si se pasa de lo que aguanta, un aviso. Los límites salen del catálogo, no de
una tabla escrita a mano.

## Los ejemplos

El desplegable **Ejemplo** trae circuitos montados: el LED con su resistencia,
el divisor, el filtro RC, el 555 en astable, el puente de diodos… Sirven para
ver cómo se comporta algo conocido antes de dibujar lo propio.

## Exportar

- **Esquema**: el circuito en SVG.
- **Montaje**: la placa en 2D, en PNG.
- **Tabla**: las medidas por elemento (tensión, corriente, potencia) en CSV.
- **Todo en un PDF**: las tres en una hoja.

Nombres: `breadwire-simulador-esquema.svg`, `-montaje.png`, `-tabla.csv`,
`-hoja.pdf`.

## Lo que no hace

- No hay protoboard física que montar: el «montaje» es la vista de la placa.
- No simula averías ni tolerancias: cada pieza vale exactamente lo que dice.
