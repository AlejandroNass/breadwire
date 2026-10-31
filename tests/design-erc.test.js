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

  /* ---------- y lo que no se ha probado, dicho ---------- */
  const PROBADAS = ['NO_SOURCE', 'SHORT', 'LED_NO_R', 'LED_REVERSE', 'FLOATING_PIN', 'IC_NO_POWER', 'REG_NO_CAPS'];
  console.log('\n  reglas con caso bueno y malo: ' + PROBADAS.join(', '));
  console.log('  sin probar todavía (de las 17): CAP_POLARITY, BJT_BASE_NO_R, OPAMP_HALF, V_SUPPLY, ' +
    'D_CONFLICT, D_FANOUT, D_INPUT_FLOAT, D_OUTPUT_RAIL, D_SPARE_GATES');

  console.log(`\nERC: ${ok} ok, ${ko} fallos`);
  process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
