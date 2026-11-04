# 8 · Formatos

Todo lo que breadwire entrega y todo lo que acepta, con lo que lleva dentro.

## Exportar

Los cuatro entornos entregan lo mismo, con los mismos nombres:

| Archivo | Qué es | Detalle |
| --- | --- | --- |
| `breadwire-<entorno>-esquema.svg` | El dibujo | SVG 1.1 con sus reglas y las variables de tema **dentro**, y el fondo **detrás** del dibujo. Se abre igual en el navegador y en Inkscape |
| `breadwire-<entorno>-montaje.png` | La placa o la vista | PNG a **escala 2**, fondo incluido |
| `breadwire-<entorno>-tabla.csv` | Los datos | CSV con **BOM**, fin de línea **CRLF** y `;` como separador: lo que abre bien un Excel en español. Una casilla vacía va vacía, nunca «undefined» |
| `breadwire-<entorno>-hoja.pdf` | Las tres cosas | PDF A4 de tres páginas (esquema, montaje y tabla), generado sin dependencias |

`<entorno>` es `traductor`, `digital`, `simulador` o `analisis`. Los nombres no
llevan fecha: dos exportaciones del mismo trabajo se llaman igual.

Qué es cada cosa en cada entorno:

| entorno | esquema | montaje | tabla |
| --- | --- | --- | --- |
| Traductor | el circuito | la placa 2D | conexiones + lista de materiales |
| Digitales | el esquemático | la placa del laboratorio | tabla de verdad |
| Simulador | el esquema | la placa en 2D | medidas por elemento |
| Análisis | el esquema | la vista con sus nodos | V, I, Z y fase |

## Formatos de cada entorno

- **Traductor**: `.json` reimportable (esquema + placa), `diagram.json` de
  Wokwi y `.pdf` con la lista de componentes.
- **Digitales**: `.json` del proyecto, VHDL del esquemático y `.csv` del
  osciloscopio.
- **Análisis**: netlist `.ac` para ngspice y `.csv` de resultados.

## Importar

- **Proyecto (.json)**: lo que exportó breadwire. Restaura el esquema, los
  cables y la configuración de la placa. Los archivos viejos se siguen
  abriendo: el formato tiene versión y se migra al leer.
- **Ejemplos**: los circuitos que trae la aplicación, por el menú Archivo.

El formato del proyecto está descrito en `docs/FORMATO-PROYECTO.md`, campo por
campo. Si algo no cuadra entre ese documento y un archivo, gana el archivo y se
corrige el documento.

## Lo que no se acepta

- Netlists de otros programas (ngspice `.cir`, KiCad, LTspice): se pueden
  **exportar** hacia ngspice, pero no importar todavía.
- Imágenes o fotos de un montaje real.
- Hojas de cálculo distintas del CSV de la casa.
