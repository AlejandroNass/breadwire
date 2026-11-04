# 1 · Translator

The page is `index.html`. The palette is on the left, the schematic in the
middle, the selected part's panel on the right and the breadboard below.

## Drawing

1. **Press a part** in the palette (or its letter: `E` resistor, `D` diode,
   `L` LED… the full list is in [Shortcuts](07-shortcuts.md)).
2. **Press on the sheet** to place it. The grid snaps; you do not have to aim.
3. **Draw a wire** with `W`: press one pin, then the other. Wires are drawn
   orthogonally and step around what is already there.
4. **Rotate** with `R` while the part is selected.

The schematic is not a free drawing: every pin is a connection point and the
circuit is read from there. A wire that does not reach a pin connects nothing.

## The build

As soon as there are parts, breadwire places them on the board. There are
three tabs below:

- **Schematic**: the drawing above.
- **2D**: the board seen from above, with its holes, channels and jumpers.
- **3D**: the same board in perspective, to see whether things collide.

The three views share one circuit: change a part and all three change. The
board is chosen in the right-hand panel (half, one or several), and the
translator places the parts and works out the jumpers.

**When something does not fit**, it says so: a part with no room, a wire that
cannot be run, a pin left unconnected. Warnings appear in the status bar and in
the panel, naming the part.

## Lock and clear

- **Lock** (`#btnLock`) freezes editing: the circuit can be viewed and
  exported, but not changed. Useful for showing it without fear.
- **Clear all** empties the sheet. It can be undone.

## File

The **File** menu holds everything that is not drawing:

| Entry | What it does |
| --- | --- |
| Basic LED circuit | Loads the minimal example |
| Phase meter | Loads the phase-shift example |
| Voltage divider | Loads the divider example |
| Export schematic | Opens the export dialog (below) |
| Project (.json) | The re-importable file, with schematic and board |
| Wokwi (diagram.json) | To carry on at wokwi.com |
| Import schematic | Opens a `.json` exported here |

## Export

One button, **Export**, with three checkboxes and «Everything in one PDF»:

- **Schematic**: the circuit as SVG, with its styles inside (opens the same in
  a browser and in Inkscape).
- **Build**: the 2D board as a PNG at double resolution.
- **Table**: connections (one row per pin with its net) and the bill of
  materials, as CSV.
- **Everything in one PDF**: all three on one sheet, plus the parts list.

File names never change: `breadwire-traductor-esquema.svg`, `-montaje.png`,
`-tabla.csv` and `-hoja.pdf`.

## What the translator does not do

- It does not place parts off the board: if it does not fit, it says so.
- It does not invent pinouts: every part brings its own from the catalogue.
- It does not render the 3D as a picture: the 3D lives on its own page
  (`protoboard3d.html`).
