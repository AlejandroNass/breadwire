# breadwire manual

breadwire turns a schematic into a build on a breadboard, and also simulates
and analyses the circuit. It has **four environments** that behave the same
way: you draw the same way, export the same way and save the same way.

| Chapter | What it covers |
| --- | --- |
| [1 · Translator](01-translator.md) | Draw a schematic and see it built on the board |
| [2 · Digital](02-digital.md) | Logic gates, truth table and the lab board |
| [3 · Simulator](03-simulator.md) | The circuit being solved: voltages, current and scope |
| [4 · Analysis](04-analysis.md) | DC and AC: V, I, Z, phase, Bode and Thévenin |
| [5 · Account](05-account.md) | Sign in, save projects and share them |
| [6 · The gear](06-gear.md) | Theme, language and background |
| [7 · Shortcuts](07-shortcuts.md) | The keyboard, key by key |
| [8 · Formats](08-formats.md) | What each export delivers and what import accepts |

## Getting in

Each environment is a page. The home page (`home.html`) picks one, and from
any environment you go back by pressing **the loaf** in the header. All four
share the same saved state: what you draw in the Translator is what the
Simulator solves.

## Three things to know first

- **Everything saves itself.** There is no save button: a change is written to
  the browser. «File → Project (.json)» is for taking the work elsewhere, not
  for keeping it.
- **You draw on a grid.** Parts snap to breadboard holes or to the schematic
  grid; there are no free positions.
- **Nothing is invented.** If a part is not in the catalogue it is not drawn;
  if a connection cannot be made, the status bar says why.
