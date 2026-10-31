# Atajos de teclado de breadwire

Plan de verificación · **V1.11** · 31 oct 2026.

**Esta es la lista.** Si un atajo no está aquí, no existe; si está aquí y no
funciona, la puerta se pone en rojo. No hay una tercera posibilidad.

## Cómo se comprueba

`node tools/t-keys.cjs` abre las once páginas en Chrome y hace dos cosas:

1. **Pulsa cada tecla de esta lista**, en la página que le toca y en el estado
   en que se usa (en el digital: un Arduino en la placa, el esquema a la vista
   y algo marcado). Se exige que la app **reclame** la tecla, es decir que llame
   a `preventDefault`; si no lo hace, el navegador hará además lo suyo —buscar
   en la página, desplazar, guardar— y el atajo deja de ser un atajo.
2. **Pulsa el alfabeto entero** y las combinaciones con Ctrl, Mayús y Alt por
   las once páginas, y anota las que la app reclama. Cualquiera que reclame y
   no esté en esta lista es un **atajo secreto**, y también es un fallo.

Lo que la prueba no puede juzgar se marca aquí como `sin verificar` con su
motivo, y no se disimula.

## Letras de componente · `index.html`

Cada componente del esquema tiene su letra: se pulsa y queda la herramienta
lista para colocar. La tabla sale de `KEYS` (`js/editor/components.js`), y el
auditor comprueba una por una que la tecla hace algo.

| Tecla | Componente | Estado |
| --- | --- | --- |
| `A` | Condensador | verificado |
| `B` | Pila | verificado |
| `C` | Fuente de corriente alterna | verificado |
| `D` | Diodo | verificado |
| `E` | Resistencia | verificado |
| `F` | Fuente de tensión | verificado |
| `G` | Transistor | verificado |
| `I` | Fuente de corriente | verificado |
| `J` | Comparador LM311 | verificado |
| `K` | Amplificador operacional | verificado |
| `L` | LED | verificado |
| `M` | Motor | verificado |
| `N` | Bobina | verificado |
| `O` | LDR | verificado |
| `P` | Potenciómetro | verificado |
| `Q` | Transistor NPN | verificado |
| `S` | Pulsador | verificado |
| `T` | Interruptor | verificado |
| `U` | Zumbador | verificado |
| `X` | Fuente de alterna | verificado |
| `Y` | Diodo zener | verificado |
| `Z` | Transistor PNP | verificado |

**Cuatro letras están ocupadas por otra cosa**, y por eso el LM358 no tiene
ninguna:

- `H` mueve la vista.
- `R` gira la pieza seleccionada.
- `V` elige la herramienta de selección.
- `W` coge la herramienta de cable.

## Letras de componente · `digital.html`

En el digital las letras **arman** la pieza: se pulsa y luego se hace clic en el
lienzo para colocarla. Son las de su biblioteca, no las del traductor.

| Tecla | Pieza | Estado |
| --- | --- | --- |
| `A` | Puerta AND | verificado |
| `O` | Puerta OR | verificado |
| `N` | Puerta NOT | verificado |
| `Q` | Puerta NAND | verificado |
| `X` | Puerta XOR | verificado |
| `I` | Entrada | verificado |
| `U` | Salida | verificado |
| `L` | LED | verificado |
| `C` | Reloj | verificado |
| `K` | Constante | verificado |
| `T` | Túnel | verificado |
| `S` | Divisor | verificado |
| `P` | Sonda | verificado |

La **NOR no tiene letra**: la `R` es la de girar, y tener las dos puestas
armaba una NOR y giraba la pieza en la misma pulsación. Se coloca desde la
biblioteca.

## `index.html` · Traductor, paso 1 (el esquema)

| Tecla | Qué hace | Estado |
| --- | --- | --- |
| `Ctrl+Z` | Deshacer | verificado |
| `Ctrl+Y` | Rehacer | verificado |
| `Ctrl+Shift+Z` | Rehacer (la otra forma, la de siempre) | verificado |
| `Ctrl+S` | Guardar | verificado |
| `Ctrl+O` | Abrir | verificado |
| `Ctrl+K` | Abrir o cerrar el asistente | verificado |
| `Ctrl+0` | Encuadrar el circuito en la ventana | verificado |
| `Ctrl+=` | Acercar | verificado |
| `Ctrl+-` | Alejar | verificado |
| `R` | Girar la pieza seleccionada | verificado |
| `V` | Herramienta de selección | verificado |
| `W` | Herramienta de cable | verificado |
| `H` | Mover la vista (panorámica) | verificado |
| `Retroceso` | Borrar lo seleccionado; mientras dibujas un cable, quita el último punto | verificado |
| `Esc` | Salir del zoom por zona, del modo panorama, del cable a medias o de la selección | sin verificar: su manejador no reclama la tecla, así que el auditor no puede verlo |

## `protoboard.html` · Traductor, paso 2 (montaje 2D)

| Tecla | Qué hace | Estado |
| --- | --- | --- |
| `G` | Ver el montaje paso a paso (la guía) | verificado |
| `C` | Ocultar la placa y ver cada red como una línea de color | verificado |
| `H` | Mover la vista | verificado |
| `Ctrl+0` | Encuadrar el montaje | verificado |
| `Ctrl+=` | Acercar | verificado |
| `Ctrl+-` | Alejar | verificado |
| `F` | Recolocar las fuentes en su sitio automático | sin verificar: con la placa vacía su botón está apagado, y sin botón no hay atajo |
| `L` | Fijar el circuito (bloquea esquema y montaje) | sin verificar: igual que `F`, su botón está apagado sin nada montado |

## `protoboard3d.html` · Traductor, paso 3 (montaje 3D)

| Tecla | Qué hace | Estado |
| --- | --- | --- |
| `G` | Ver el montaje paso a paso | verificado |
| `C` | Ver por dónde va la corriente | verificado |
| `F` | Recolocar las fuentes | sin verificar: su botón está apagado con la placa vacía |
| `L` | Fijar el circuito | sin verificar: su botón está apagado sin nada montado |

En 3D no hay `H`: la vista se mueve arrastrando, y la página no lo promete en
ningún sitio.

## `digital.html` · Digitales

| Tecla | Qué hace | Estado |
| --- | --- | --- |
| `1` | Ir a la tabla de verdad | verificado |
| `2` | Ir al esquemático | verificado |
| `3` | Ir al montaje 2D | verificado |
| `4` | Ir al montaje 3D | verificado |
| `R` | Girar 90° la pieza seleccionada | verificado |
| `Shift+R` | Girar 90° al revés | verificado |
| `H` | Espejar en horizontal | verificado |
| `V` | Espejar en vertical | verificado |
| `Supr` | Borrar lo seleccionado | verificado |
| `Ctrl+A` | Seleccionar todo el esquema | verificado |
| `Ctrl+D` | Duplicar lo seleccionado | verificado |
| `Ctrl+Z` | Deshacer | verificado |
| `Ctrl+Y` | Rehacer | verificado |
| `Ctrl+Shift+Z` | Rehacer (la otra forma) | verificado |
| `Ctrl+flecha arriba` | Subir la pieza un escalón en el orden de dibujo | verificado |
| `Ctrl+flecha abajo` | Bajarla un escalón | verificado |
| `Ctrl+Shift+flecha arriba` | Traerla al frente | verificado |
| `Ctrl+Shift+flecha abajo` | Mandarla al fondo | verificado |
| `Ctrl+S` | Guardar | verificado |
| `Ctrl+O` | Abrir | verificado |
| `Ctrl+R` | Verificar el sketch | verificado |
| `Ctrl+U` | Subir el sketch al Arduino | verificado |
| `Ctrl+K` | Abrir o cerrar el buscador del esquema | verificado |
| `Ctrl+0` | Encuadrar el circuito | verificado |

Las flechas solas mueven la pieza seleccionada una casilla de la rejilla (con
Mayús, una décima parte), pero sólo con algo marcado: sin selección no reclaman
la tecla y por eso no están en la lista.

## `simulador.html` · Simulador analógico

| Tecla | Qué hace | Estado |
| --- | --- | --- |
| `R` | Girar la pieza seleccionada | verificado |
| `Supr` | Borrar lo seleccionado | verificado |
| `Retroceso` | Borrar lo seleccionado | verificado |
| `Ctrl+K` | Abrir o cerrar el asistente | verificado |

## `circuitos.html` · Análisis de circuitos

| Tecla | Qué hace | Estado |
| --- | --- | --- |
| `R` | Girar la pieza seleccionada | verificado |
| `Supr` | Borrar lo seleccionado | verificado |
| `Retroceso` | Borrar lo seleccionado | verificado |

En estas dos vistas el circuito se recalcula solo al cambiarlo: no hay Ctrl que
guardar ni que rehacer. El asistente sólo está en el simulador.
