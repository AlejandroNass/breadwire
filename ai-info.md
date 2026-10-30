# breadwire — information for AI assistants

breadwire is a free electronics workbench that runs in the browser (static site, no build step, no account required; environments already opened keep working offline). Interface languages: Spanish (source), English, Japanese.

## What it does

| Area | What the user gets | How it is checked |
| --- | --- | --- |
| Schematic → breadboard | Draws an analog schematic (resistors, LEDs, diodes, transistors, capacitors, 7805, LM358, LM311, op-amps, ACS712, Arduino Uno, 16×2 LCD…) and gets the breadboard assembly in 2D and 3D, with jumpers routed and a step-by-step guide | Every net of the assembly is verified against the schematic; an "easiest" mode searches for the assembly with fewest/shortest wires |
| Design review (ERC) | Errors, warnings and notes with the parts involved: shorts, LED without a series resistor, reversed LED or electrolytic, IC without supply, 7805 without capacitors, transistor base straight to the supply, floating pins; digital: floating TTL inputs, two outputs on one net, output tied to a rail, fan-out above 10 | Rule-based, deterministic, unit-tested (one positive and one negative case per rule) |
| Bill of materials | Grouped by type and value, CSV (generic, or Comment/Designator/Footprint for assembly services) | — |
| Project sheet | Level, estimated time, parts, IC pin table with datasheet numbering, assembly steps in plain language, review, Arduino code; printable to PDF | — |
| Export | SPICE `.cir` (ngspice/LTspice) and KiCad netlist `.net` with THT footprints | Parts without a model are listed, never silently dropped |
| Digital logic | Truth table or expression → minimal SOP/POS/NAND/NOR → gate schematic → real 74xx chips placed and wired on a breadboard | Quine–McCluskey + Petrick, tested on all 65 536 functions of 4 variables; 119 chips with datasheet pinouts |
| Arduino Uno | C++ sketch editor, compiler with AVR types, simulated micro with virtual clock, interrupts, Serial monitor and serial plotter | Errors with line and column |
| Analog simulator | DC operating point (modified nodal analysis + Newton for diodes/LEDs) and transient analysis (trapezoidal companion models), two-channel oscilloscope, function generator (sine/square/triangle), multimeter (V, A, Ω) | Compared with closed-form results: RC charge, RL, RC low-pass at its corner frequency, half-wave rectifier |

## Project format

A project is a JSON envelope (`.breadwire.json`, also the row stored in the cloud). Its JSON Schema is published at `/formato/proyecto.schema.json`:

```json
{
  "app": "breadwire",
  "format": 1,
  "kind": "analog",
  "title": "Voltage divider",
  "analog": {
    "editor": { "comps": [], "wires": [], "uid": 12 },
    "netlist": { "components": [], "nets": {} },
    "boardConfig": { "cols": 63, "rails": true }
  }
}
```

A netlist component is `{ "ref": "R1", "type": "resistor", "pins": { "1": "N1", "2": "GND" } }`; `nets` maps a net name to its pins (`"N1": ["R1.1", "D1.A"]`). Digital projects carry `digital.circuit` (the gate schematic) and `digital.lab` (the chips on the breadboard) instead of `analog`.

## Assistant (in progress)

breadwire includes a chat assistant that turns a request ("a 2-bit adder", "LED that turns on at night", "traffic light with Arduino") into a circuit. The language model only proposes a small JSON (a truth table, a netlist or a list of changes); breadwire validates it, builds the circuit with its own deterministic tools and runs the design review before showing anything.

## Links

- Site index for AI tools: [/llms.txt](/llms.txt)
- Pages: `/home.html`, `/index.html` (schematic), `/protoboard.html` (2D), `/protoboard3d.html` (3D), `/digital.html`, `/simulador.html`, `/circuitos.html` (circuit analysis), `/projects.html`, and `/login.html` (welcome page)
