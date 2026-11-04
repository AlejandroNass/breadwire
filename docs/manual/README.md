# Manual de breadwire

breadwire convierte un esquemático en un montaje sobre protoboard, y además
simula el circuito y lo analiza. Tiene **cuatro entornos** y todos hablan el
mismo idioma: se dibuja igual, se exporta igual y se guarda igual.

| Capítulo | Qué cuenta |
| --- | --- |
| [1 · Traductor](01-traductor.md) | Dibujar un esquema y verlo montado en la protoboard |
| [2 · Digitales](02-digitales.md) | Puertas lógicas, tabla de verdad y la placa del laboratorio |
| [3 · Simulador](03-simulador.md) | El circuito resolviéndose: tensiones, corriente y osciloscopio |
| [4 · Análisis](04-analisis.md) | Continua y alterna: V, I, Z, fase, Bode y Thévenin |
| [5 · Cuenta](05-cuenta.md) | Entrar, guardar proyectos y compartirlos |
| [6 · La tuerca](06-tuerca.md) | Tema, idioma y fondo |
| [7 · Atajos](07-atajos.md) | El teclado, tecla por tecla |
| [8 · Formatos](08-formatos.md) | Qué entrega cada exportación y qué acepta al importar |

## Cómo se entra

Cada entorno es una página. Desde la portada (`home.html`) se elige uno, y
desde cualquier entorno se vuelve pulsando **el pan** de la cabecera. Las
cuatro páginas se abren con el mismo estado guardado: lo que dibujas en el
Traductor es lo que simula el Simulador.

## Lo que hay que saber antes de empezar

- **Todo se guarda solo.** No hay botón de guardar: al cambiar algo, se
  escribe en el navegador. «Archivo → Proyecto (.json)» sirve para llevarlo a
  otro sitio, no para no perderlo.
- **Se dibuja en una rejilla.** Las piezas se colocan en agujeros de la
  protoboard o en la rejilla del esquema; no hay posiciones a mano.
- **Nada se inventa.** Si una pieza no está en el catálogo, no se dibuja; si
  una conexión no se puede hacer, se dice por qué en la barra de estado.

## Si algo no cuadra

La barra de estado, abajo, es el único sitio donde la aplicación se queja. Un
mensaje en rojo no es decoración: dice qué pieza, qué pata o qué red está mal.
