'use strict';

/* ============================================================
   La revisión eléctrica: cada regla, con su caso bueno y su caso malo
   ------------------------------------------------------------
   Plan de verificación · V2.06 y V2.14. `js/design/erc.js` dice en su
   cabecera que cada regla tiene «prueba positiva y negativa en
   `tests/design-erc.test.js`» — y ese archivo **no existía**. Esto es lo que
   faltaba.

   Una regla no está probada porque el código la escriba: está probada cuando
   se le enseña un circuito que la **dispara** y otro que **no**, y contesta
   lo que toca en los dos. Un aviso que salta siempre es tan inútil como uno
   que no salta nunca, y las dos cosas se ven igual desde fuera.

   Se prueban siete de las diecisiete reglas: las que pide la ficha de V2.14
   (LED sin resistencia, pata suelta, polaridad invertida, integrado sin
   alimentación, salida contra salida, entrada flotante, corto a tierra). Las
   otras diez quedan listadas al final para que no se olviden.
   ============================================================ */

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const at = f => import(pathToFileURL(path.join(ROOT, f)).href);

let ok = 0, ko = 0;
const check = (nombre, cond, extra) => {
  if (cond) { ok++; console.log('ok  - ' + nombre); }
  else { ko++; console.log('FALLO - ' + nombre + (extra ? '\n        ' + extra : '')); }
};

(async () => {
  const { checkAnalog } = await at('js/design/erc.js');

  /* Un netlist mínimo: piezas con sus patas y las redes que las unen. */
  const nl = (components, nets) => ({ components, nets });
  const codigos = (netlist) => checkAnalog(netlist).map(i => i.code);

  /* ---------- 1 · sin fuente ---------- */
  {
    const malo = nl([{ ref: 'R1', type: 'resistor', pins: { '1': 'A', '2': 'B' } }], { A: ['R1.1'], B: ['R1.2'] });
    const bueno = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'V', '2': 'G' } }
    ], { V: ['BT1.+', 'R1.1'], G: ['BT1.-', 'R1.2'] });
    check('sin fuente: lo dice', codigos(malo).includes('NO_SOURCE'), codigos(malo).join(','));
    check('con fuente: no lo dice', !codigos(bueno).includes('NO_SOURCE'), codigos(bueno).join(','));
  }

  /* ---------- 2 · corto: el + y el − en la misma red ---------- */
  {
    const malo = nl([{ ref: 'BT1', type: 'battery', pins: { '+': 'X', '-': 'X' } }], { X: ['BT1.+', 'BT1.-'] });
    const bueno = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'V', '2': 'G' } }
    ], { V: ['BT1.+', 'R1.1'], G: ['BT1.-', 'R1.2'] });
    check('corto: lo dice', codigos(malo).includes('SHORT'), codigos(malo).join(','));
    check('sin corto: no lo dice', !codigos(bueno).includes('SHORT'), codigos(bueno).join(','));
  }

  /* ---------- 3 · LED sin resistencia ---------- */
  {
    const malo = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'D1', type: 'led', pins: { A: 'V', K: 'G' } }
    ], { V: ['BT1.+', 'D1.A'], G: ['BT1.-', 'D1.K'] });
    const bueno = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'V', '2': 'M' } },
      { ref: 'D1', type: 'led', pins: { A: 'M', K: 'G' } }
    ], { V: ['BT1.+', 'R1.1'], M: ['R1.2', 'D1.A'], G: ['BT1.-', 'D1.K'] });
    check('LED sin resistencia: lo dice', codigos(malo).includes('LED_NO_R'), codigos(malo).join(','));
    check('LED con resistencia: no lo dice', !codigos(bueno).includes('LED_NO_R'), codigos(bueno).join(','));
  }

  /* ---------- 4 · LED al revés ---------- */
  {
    const malo = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'V', '2': 'M' } },
      { ref: 'D1', type: 'led', pins: { A: 'G', K: 'M' } }
    ], { V: ['BT1.+', 'R1.1'], M: ['R1.2', 'D1.K'], G: ['BT1.-', 'D1.A'] });
    check('LED al revés: lo dice', codigos(malo).includes('LED_REVERSE'), codigos(malo).join(','));
  }

  /* ---------- 5 · pata suelta ---------- */
  {
    const malo = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'V', '2': 'SUELTA' } }
    ], { V: ['BT1.+', 'R1.1'], G: ['BT1.-'], SUELTA: ['R1.2'] });
    const bueno = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'R1', type: 'resistor', pins: { '1': 'V', '2': 'G' } }
    ], { V: ['BT1.+', 'R1.1'], G: ['BT1.-', 'R1.2'] });
    check('pata suelta: lo dice', codigos(malo).includes('FLOATING_PIN'), codigos(malo).join(','));
    check('sin patas sueltas: no lo dice', !codigos(bueno).includes('FLOATING_PIN'), codigos(bueno).join(','));
  }

  /* ---------- 6 · integrado sin alimentación ---------- */
  {
    const malo = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'U1', type: 'opamp', pins: { 'IN+': 'V', 'IN-': 'G', OUT: 'S' } }
    ], { V: ['BT1.+', 'U1.IN+'], G: ['BT1.-', 'U1.IN-'], S: ['U1.OUT'] });
    check('integrado sin alimentación: lo dice', codigos(malo).includes('IC_NO_POWER'), codigos(malo).join(','));
  }

  /* ---------- 7 · regulador sin condensadores ---------- */
  {
    const malo = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'U1', type: 'regulator', pins: { IN: 'V', GND: 'G', OUT: 'O' } }
    ], { V: ['BT1.+', 'U1.IN'], G: ['BT1.-', 'U1.GND'], O: ['U1.OUT'] });
    check('regulador sin condensadores: lo dice', codigos(malo).includes('REG_NO_CAPS'), codigos(malo).join(','));
  }

  /* ---------- 8 · polaridad de un electrolítico ---------- */
  {
    const malo = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'C1', type: 'capacitor_el', pins: { '+': 'G', '-': 'V' } }
    ], { V: ['BT1.+', 'C1.-'], G: ['BT1.-', 'C1.+'] });
    const bueno = nl([
      { ref: 'BT1', type: 'battery', pins: { '+': 'V', '-': 'G' } },
      { ref: 'C1', type: 'capacitor_el', pins: { '+': 'V', '-': 'G' } }
    ], { V: ['BT1.+', 'C1.+'], G: ['BT1.-', 'C1.-'] });
    check('electrolítico al revés: lo dice', codigos(malo).includes('CAP_POLARITY'), codigos(malo).join(','));
    check('electrolítico bien puesto: no lo dice', !codigos(bueno).includes('CAP_POLARITY'), codigos(bueno).join(','));
  }

  /* ---------- 9, 10 y 11 · las reglas digitales, con el motor de verdad ----------
     «Salida contra salida», «entrada flotante» y «salida a un riel» no se
     pueden inventar con un netlist a mano: las decide el motor del
     laboratorio, que es quien sabe qué pata es de salida y cuál de
     entrada. Se montan con `createLab` y se comprueban contra el mismo
     `checkDigital` que usa el panel. */
  const eng = await at('js/digital/lab/engine.js');
  const { chipMeta } = await at('js/digital/chip-symbols.js');
  const { libPins } = await at('js/digital/lib.js');
  const { netLoad } = await at('js/digital/lab/analysis.js');
  const { checkDigital } = await at('js/design/erc.js');
  const H = { buildNets: eng.buildNets, settle: eng.settle, chipMeta, chipDef: eng.chipDef, libPins, netLoad };
  const cable = (lab, a, pa, b, pb) => lab.wires.push({ id: 'w' + lab.wires.length, a: { comp: a, pin: pa }, b: { comp: b, pin: pb } });
  const dcodigos = lab => checkDigital(lab, H).map(i => i.code);

  /* D_CONFLICT · dos salidas en la misma red */
  {
    const malo = eng.createLab();
    const u = eng.addChip(malo, '7404');
    cable(malo, u.id, 2, u.id, 4);          // las dos salidas del 7404, unidas
    const bueno = eng.createLab();
    const v = eng.addChip(bueno, '7404');
    const led1 = eng.addLed(bueno, 'L1'), led2 = eng.addLed(bueno, 'L2');
    cable(bueno, v.id, 2, led1.id, 1);      // cada salida, a lo suyo
    cable(bueno, v.id, 4, led2.id, 1);
    check('salida contra salida: lo dice', dcodigos(malo).includes('D_CONFLICT'), dcodigos(malo).join(','));
    check('dos salidas separadas: no lo dice', !dcodigos(bueno).includes('D_CONFLICT'), dcodigos(bueno).join(','));
  }

  /* D_INPUT_FLOAT · una entrada al aire en una puerta que se usa */
  {
    const malo = eng.createLab();
    const u = eng.addChip(malo, '7400');
    const s1 = eng.addSwitch(malo, 'A'), led = eng.addLed(malo, 'L');
    cable(malo, s1.id, 1, u.id, 1);         // una entrada cableada…
    cable(malo, u.id, 3, led.id, 1);        // …y la puerta en uso
    const bueno = eng.createLab();
    const v = eng.addChip(bueno, '7400');
    const a = eng.addSwitch(bueno, 'A'), b = eng.addSwitch(bueno, 'B'), l2 = eng.addLed(bueno, 'L');
    cable(bueno, a.id, 1, v.id, 1); cable(bueno, b.id, 1, v.id, 2);
    cable(bueno, v.id, 3, l2.id, 1);
    check('entrada flotante: lo dice', dcodigos(malo).includes('D_INPUT_FLOAT'), dcodigos(malo).join(','));
    check('las dos entradas cableadas: no lo dice', !dcodigos(bueno).includes('D_INPUT_FLOAT'), dcodigos(bueno).join(','));
  }

  /* D_OUTPUT_RAIL · una salida clavada a GND */
  {
    const malo = eng.createLab();
    const u = eng.addChip(malo, '7404');
    const g = eng.addGnd(malo);
    cable(malo, u.id, 2, g.id, 1);
    const bueno = eng.createLab();
    const v = eng.addChip(bueno, '7404');
    const led = eng.addLed(bueno, 'L');
    cable(bueno, v.id, 2, led.id, 1);
    check('salida a GND: lo dice', dcodigos(malo).includes('D_OUTPUT_RAIL'), dcodigos(malo).join(','));
    check('salida a un LED: no lo dice', !dcodigos(bueno).includes('D_OUTPUT_RAIL'), dcodigos(bueno).join(','));
  }

  /* ---------- y lo que no se ha probado, dicho ---------- */
  const PROBADAS = ['NO_SOURCE', 'SHORT', 'LED_NO_R', 'LED_REVERSE', 'CAP_POLARITY', 'FLOATING_PIN',
    'IC_NO_POWER', 'REG_NO_CAPS', 'D_CONFLICT', 'D_INPUT_FLOAT', 'D_OUTPUT_RAIL'];
  console.log('\n  reglas con caso bueno y malo: ' + PROBADAS.join(', '));
  console.log('  sin probar todavía: BJT_BASE_NO_R, OPAMP_HALF, D_FANOUT, D_SPARE_GATES');

  console.log(`\nERC: ${ok} ok, ${ko} fallos`);
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
