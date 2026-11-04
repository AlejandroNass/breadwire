# 8 · Formats

Everything breadwire delivers and everything it accepts, with what is inside.

## Export

All four environments deliver the same thing, with the same names:

| File | What it is | Detail |
| --- | --- | --- |
| `breadwire-<env>-esquema.svg` | The drawing | SVG 1.1 with its rules and the theme variables **inside**, and the background **behind** the drawing. Opens the same in a browser and in Inkscape |
| `breadwire-<env>-montaje.png` | The board or the view | PNG at **scale 2**, background included |
| `breadwire-<env>-tabla.csv` | The data | CSV with **BOM**, **CRLF** line ends and `;` as separator: what opens properly in a Spanish Excel. An empty cell stays empty, never «undefined» |
| `breadwire-<env>-hoja.pdf` | All three | A4 PDF of three pages (schematic, build and table), generated with no dependencies |

`<env>` is `traductor`, `digital`, `simulador` or `analisis`. Names carry no
date: two exports of the same work are called the same.

What each thing is per environment:

| environment | schematic | build | table |
| --- | --- | --- | --- |
| Translator | the circuit | the 2D board | connections + bill of materials |
| Digital | the logic schematic | the lab board | truth table |
| Simulator | the schematic | the board in 2D | per-element measurements |
| Analysis | the schematic | the view with its nodes | V, I, Z and phase |

## Per-environment formats

- **Translator**: re-importable `.json` (schematic + board), Wokwi
  `diagram.json` and a `.pdf` with the parts list.
- **Digital**: project `.json`, VHDL of the schematic and `.csv` of the scope.
- **Analysis**: `.ac` netlist for ngspice and `.csv` of results.

## Import

- **Project (.json)**: what breadwire exported. Restores the schematic, the
  wires and the board configuration. Old files still open: the format is
  versioned and migrated on read.
- **Examples**: the circuits shipped with the app, from the File menu.

The project format is described in `docs/FORMATO-PROYECTO.md`, field by field.
If that document and a file disagree, the file wins and the document is fixed.

## What is not accepted

- Netlists from other programs (ngspice `.cir`, KiCad, LTspice): breadwire can
  **export** towards ngspice, but cannot import them yet.
- Pictures or photos of a real build.
- Spreadsheets other than the house CSV.
