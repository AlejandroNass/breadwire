# 1 · Traductor

La página es `index.html`. A la izquierda está la paleta de piezas; en el
centro, el esquema; a la derecha, el panel de la pieza elegida; y abajo, la
protoboard.

## Dibujar

1. **Pulsa una pieza** en la paleta (o su letra: `R` resistencia, `D` diodo,
   `L` LED… la lista está en [Atajos](07-atajos.md)).
2. **Púlsala en la hoja** para colocarla. La rejilla imanta; no hace falta
   apuntar.
3. **Tiende un cable** con `W`: pulsa una pata, luego otra. El cable se dibuja
   ortogonal y se aparta solo de lo que hay.
4. **Gírala** con `R` mientras está marcada.

El esquema no es un dibujo libre: cada pata es un punto de conexión y el
circuito se lee de ahí. Un cable que no llega a una pata no conecta nada.

## El montaje

En cuanto hay piezas, breadwire las coloca en la protoboard. Abajo hay tres
pestañas:

- **Esquema**: el dibujo de arriba.
- **2D**: la placa vista desde arriba, con sus agujeros, sus canales y los
  puentes.
- **3D**: la misma placa en perspectiva, para ver si algo choca.

Las tres vistas comparten el mismo circuito: si cambias una pieza, cambian las
tres. La placa se elige en el panel derecho (media, una o varias), y el
traductor reparte las piezas y calcula los puentes.

**Cuando algo no cabe**, se dice: una pieza sin sitio, un cable que no se
puede tender, una pata que se queda sin conectar. Los avisos salen en la barra
de estado y en el panel, con la pieza nombrada.

## Fijar y limpiar

- **Fijar** (`#btnLock`) bloquea la edición: el circuito se puede mirar y
  exportar, pero no cambiar. Se usa para enseñar sin miedo.
- **Limpiar todo** deja la hoja vacía. Se puede deshacer.

## Archivo

El menú **Archivo** reúne lo que no es dibujar:

| Entrada | Qué hace |
| --- | --- |
| Circuito básico con LED | Carga el ejemplo mínimo |
| Medidor de desfase | Carga el ejemplo del desfase |
| Divisor de tensión | Carga el ejemplo del divisor |
| Exportar esquema | Abre el diálogo de exportación (ver abajo) |
| Proyecto (.json) | El archivo reimportable, con esquema y placa |
| Wokwi (diagram.json) | Para seguir en wokwi.com |
| Importar esquema | Abre un `.json` exportado aquí |

## Exportar

Un solo botón, **Exportar**, con tres casillas y «Todo en un PDF»:

- **Esquema**: el circuito como SVG, con sus estilos dentro (se abre igual en
  el navegador y en Inkscape).
- **Montaje**: la placa en 2D como PNG a doble resolución.
- **Tabla**: las conexiones (una fila por pata con su red) y la lista de
  materiales, en CSV.
- **Todo en un PDF**: las tres cosas en una hoja, más la lista de componentes.

Los archivos se llaman siempre igual: `breadwire-traductor-esquema.svg`,
`-montaje.png`, `-tabla.csv` y `-hoja.pdf`. Dos exportaciones del mismo
trabajo no se llaman distinto.

## Lo que el traductor no hace

- No coloca piezas fuera de la placa: si no cabe, lo dice.
- No inventa patillajes: cada pieza trae el suyo del catálogo.
- No dibuja el 3D como foto: el 3D se mira en su página (`protoboard3d.html`).
