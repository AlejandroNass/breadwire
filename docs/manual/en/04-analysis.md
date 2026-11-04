# 4 · Analysis

The page is `circuitos.html`. It solves the circuit in DC, or in AC with
phasors, and shows **how** it solves it.

## The four views

- **Schematic**: the circuit with each part's voltage on top.
- **Phasors**: the phasor diagram and the waveforms. Choose voltages or
  currents.
- **Bode**: magnitude and phase against frequency, with the cut-off
  frequencies marked. The output is picked in the dropdown.
- **Calculator**: phasor and impedance arithmetic. Accepts
  `120∠0 / (8 + j6)`, `par(10, -j20, 5+5j)`, `1/(j*ω*100u)`.

## DC and AC

Pick **DC** or **AC** at the top and, in AC, the **frequency**. Source values
are read as RMS. The result is recomputed when any of the three changes.

## The part panel

Selecting a part gives V, I, Z and S, in rectangular and polar form; the
Thévenin equivalent seen from it; and the circuit's power balance. Nodes can be
selected to see their voltage.

## How it is solved

The **See the five steps** button writes the solution out: which meshes and
nodes are set up, what system comes out and how it is solved. It is not a black
box: it is the same path you would follow by hand.

## Export

- **Schematic**: the circuit as SVG.
- **Build**: the schematic **with each node's name and voltage**. There is no
  board in this environment: the build is the circuit view.
- **Table**: V, I, Z and phase for each part, as CSV.
- **Everything in one PDF**: all three on one sheet.

Separately, **.ac netlist** delivers the circuit for ngspice.

Names: `breadwire-analisis-esquema.svg`, `-montaje.png`, `-tabla.csv`,
`-hoja.pdf`.

## What it does not do

- It does not solve transients with initial conditions.
- It does not simulate noise or tolerances.
