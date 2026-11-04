# 2 · Digital

The page is `digital.html`. It has five views, switched with the tabs at the
top: **Table**, **Schematic**, **2D**, **3D** and **IDE**.

## The truth table

It is the starting point. Choose the **variables** (2 to 8) and the **outputs**
(1 to 4), and fill the cells with 0, 1 or `X` (don't care).

- **Table / Equation**: the same truth written two ways. In equation mode you
  type `A·B + C` and the table fills itself.
- **Generate circuit**: builds the schematic from the table.
- **Implementation**: sum of products, product of sums, two inputs only or
  NAND only. Same function, other gates.
- **All 0 / All 1 / Invert**: filling shortcuts.

The `m` column is the row number in decimal: it names a row without counting.

## The schematic

The gate editor. Gates, chips and inputs are placed and wired exactly as in
the Translator (`W`, `R` to rotate, `Del` to delete).

- **Chip**: the dropdown brings the catalogue (74LS00, 74LS283, 555…). Its
  symbol is drawn with its pins.
- **Subcircuit**: saves the current sheet as a reusable block.
- **Blank sheet**: starts another sheet; it can be undone.
- **Table from the circuit**: evaluates what is drawn and fills the table. It
  is the other direction of «Generate circuit», and it is how you check that
  the drawing does what you think.

## The lab board (2D)

A real breadboard, with its strips and channels. Circuits are built here with
real chips:

- **Chip** + **Add**: seats the chip on the board.
- **Switch**, **×8**, **LED**, **×8**: the input and output parts.
- **Sensor**: servo, sonar, potentiometer, LDR, DHT11, LCD and LED strip. Its
  control (distance, position, temperature…) appears when you add it.
- **Arduino**: puts an Uno under the board.
- **The board leads**: what you wire here is also drawn in the schematic and
  rebuilds the truth table. For «build first, understand later».
- **Guide**: the build step by step, wire by wire.

## The 3D

The same board in perspective. It shows what 2D cannot: whether a wire runs
underneath, whether two chips collide, whether the whole thing looks like the
one in front of you.

## The IDE

An Arduino programmed inside the page: write the sketch, compile it and run it
against the circuit you built. The serial monitor and the plotter show what the
sketch prints and what it measures.

## Export

The same dialog as the other three environments:

- **Schematic**: the logic schematic as SVG.
- **Build**: the lab board as PNG.
- **Table**: the truth table as CSV.
- **Everything in one PDF**: all three on one sheet.

Names are `breadwire-digital-esquema.svg`, `-montaje.png`, `-tabla.csv` and
`-hoja.pdf`.

## What it does not do

- It does not simulate propagation delays: the circuit is combinational or
  clocked, but there is no per-gate delay.
- It does not invent chips: if it is not in the catalogue it cannot be placed.
