# 3 · Simulator

The page is `simulador.html`. You draw a circuit and it is solved: voltages,
currents and powers for every part, with a scope for anything that changes in
time.

## Draw and simulate

1. Pick a part from the palette and place it on the sheet.
2. Wire with `W`; rotate with `R`; delete with `Del`.
3. **Simulate** solves the circuit again. It also solves on change, but the
   button is there to force it.

Below the drawing there are three views: **schematic**, **2D** (the board) and
**3D**. All three are the same circuit.

## What is drawn on top

- **Measurements**: voltage and current for each part, written next to it.
- **Current**: charge moving along the wires. Speed is the current and the
  direction is the real one, not the conventional one.
- **Scope**: two channels, to watch a voltage over time. Pick the probes and
  the time base.

## The part panel

Selecting a part opens its sheet: value, voltage, current, power and, if it is
over what it can take, a warning. Limits come from the catalogue, not from a
hand-written table.

## The examples

The **Example** dropdown brings ready-made circuits: LED with its resistor, the
divider, the RC filter, the 555 astable, the diode bridge… They show how
something known behaves before you draw your own.

## Export

- **Schematic**: the circuit as SVG.
- **Build**: the 2D board as PNG.
- **Table**: per-element measurements (voltage, current, power) as CSV.
- **Everything in one PDF**: all three on one sheet.

Names: `breadwire-simulador-esquema.svg`, `-montaje.png`, `-tabla.csv`,
`-hoja.pdf`.

## What it does not do

- There is no physical breadboard to build on: the «build» is the board view.
- It does not simulate faults or tolerances: every part is exactly what it
  says.
