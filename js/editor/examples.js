import { commit, guardLocked, setTool, showToast } from './actions.js';
import { state } from './state.js';
import { resetView } from './viewport.js';

export function loadExample() {
  if (guardLocked()) return;
  state.comps = [
    { id: 'c1', type: 'battery', ref: 'BT1', x: 10, y: 12, rot: 1 },
    { id: 'c2', type: 'resistor', ref: 'R1', x: 18, y: 6, rot: 0, bands: { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' } },
    { id: 'c3', type: 'led', ref: 'D1', x: 28, y: 6, rot: 0 }
  ];
  state.wires = [
    { id: 'w4', pts: [{ x: 10, y: 10 }, { x: 10, y: 6 }, { x: 16, y: 6 }] },
    { id: 'w5', pts: [{ x: 20, y: 6 }, { x: 26, y: 6 }] },
    { id: 'w6', pts: [{ x: 30, y: 6 }, { x: 34, y: 6 }, { x: 34, y: 18 }, { x: 10, y: 18 }, { x: 10, y: 14 }] }
  ];
  state.uid = 6; state.sel = null; state.draft = null; setTool('select'); commit();
}

/* Divisor de tensión básico: BT1 → R1 → nudo de salida → R2 → GND.
   R1 = R2 = 10 kΩ, así que Vout = Vin · R2/(R1+R2) = Vin/2 (4,5 V con
   la pila de 9 V). El nudo de salida es el cable w5, que une la pata
   baja de R1 con la alta de R2; no hay patas sueltas ni avisos. */
export function loadDivider() {
  if (guardLocked()) return;
  state.comps = [
    { id: 'c1', type: 'battery', ref: 'BT1', x: 10, y: 15, rot: 1 },
    { id: 'c2', type: 'resistor', ref: 'R1', x: 24, y: 8, rot: 1, bands: { d1: 'marron', d2: 'negro', mult: 'naranja', tol: 'oro' } },
    { id: 'c3', type: 'resistor', ref: 'R2', x: 24, y: 16, rot: 1, bands: { d1: 'marron', d2: 'negro', mult: 'naranja', tol: 'oro' } }
  ];
  state.wires = [
    /* BT1.+ (10,13) sube hasta y=6 y entra por la pata alta de R1 (24,6). */
    { id: 'w4', pts: [{ x: 10, y: 13 }, { x: 10, y: 6 }, { x: 24, y: 6 }] },
    /* Nudo de salida: pata baja de R1 (24,10) con la alta de R2 (24,14). */
    { id: 'w5', pts: [{ x: 24, y: 10 }, { x: 24, y: 14 }] },
    /* Pata baja de R2 (24,18) baja, cruza y vuelve a BT1.− (10,17). */
    { id: 'w6', pts: [{ x: 24, y: 18 }, { x: 24, y: 23 }, { x: 10, y: 23 }, { x: 10, y: 17 }] }
  ];
  state.uid = 6; state.sel = null; state.draft = null; setTool('select'); commit();
  resetView();
  showToast('Divisor de tensión cargado · R1 = R2 = 10 kΩ → Vout = 4,5 V');
}

/* Medidor de desfase corriente-voltaje (Proyecto Final Medidas 2).

   Cambios frente al montaje anterior, para que cumpla la guía:

   1. BANCO DE CARGA EN SERIE. Antes R1, L1 y C2 iban EN PARALELO, y una
      carga en paralelo solo da 0°, ≈90° y ≈−90°: los 10°, 20° y 30° que
      pide la guía eran inalcanzables. Ahora es una SERIE R–L conmutada:
      la fuente pasa por L1 y cada interruptor mete una resistencia
      distinta. El ángulo sale de φ = arctan(ωL/R), así que con
      L1 = 1,5 H (ωL = 565 Ω a 60 Hz) y R = 3,3 kΩ / 1,5 kΩ / 1 kΩ salen
      9,7° / 20,7° / 29,5°. SW_0 puentea la bobina y deja solo R_0 (1 kΩ)
      para el caso SIN DESFASE. Los interruptores se cierran de uno en uno.

   2. POLARIZACIÓN A 2,5 V. Todo el analógico va con fuente simple (0–5 V),
      así que las señales alternas no pueden oscilar alrededor de 0 V: el
      LM358 y los LM311 se polarizarían mal y sus entradas se harían
      negativas. R10/R11 (10 kΩ + 10 kΩ) dan los 2,5 V, C3 los filtra, y el
      segundo canal del LM358 (que antes quedaba al aire) los replica como
      MASA ANALÓGICA: ahí vuelve VAC1.−, ahí baja R3 y ahí comparan U3 y U4.

   3. Los 4 LED llevan color: verde = sin desfase, amarillo = 10°,
      naranja = 20°, rojo = 30°. Es la codificación que pide la guía.

   4. GANANCIA DEL CANAL DE CORRIENTE. Con RS = 0,1 Ω y corrientes de
      3,6…12 mA la caída en la resistencia de medida era de 0,36…1,2 mV,
      por debajo del offset del LM358 (2…7 mV): el cruce por cero que
      detectaba U4 era el del offset, no el de la corriente. Ahora
      RS = 1 Ω (3,6…12 mV) y el canal 1 del LM358 lleva realimentación:
      R_f = 100 kΩ de OUT1 a IN1− y R_g = 1 kΩ de IN1− a la masa
      analógica → ganancia ≈ 101, o sea 0,36…1,2 V en U4. El error de
      fase por offset del comparador baja de ~90° a ~1,2°.

   5. REFERENCIA DE U4. Al amplificar ×101 también se amplifica el offset
      (≈0,2 V) y desplaza el centro de la onda: si U4 comparara contra los
      2,5 V fijos, el cruce se correría. R14 (100 kΩ) y C4 (10 µF) sacan
      el nivel medio real de OUT1 (τ = 100 ms ≫ 16,7 ms) y ese es ahora el
      IN− de U4. El offset se cancela solo.

   6. DIVISOR DE TENSIÓN. Con R2 = R3 = 10 kΩ el nudo valía la mitad de
      VAC+, o sea −6,0…+11,0 V con 12 V AC: por debajo de GND y el LM311
      no admite entradas negativas. R2 = 100 kΩ deja el nudo en 1,0…4,0 V.
      Además DZ1 y DZ2 (zener de 5,1 V) grapan las entradas de U3 y U4.

   7. RAMA CAPACITIVA. La guía pide cargas con resistores, inductores Y
      capacitores. SW_C + C5 (4,7 µF) + R_C (1 kΩ) dan φ = −29,4° a 60 Hz:
      como el medidor muestra |φ|, enciende el mismo LED de 30° y
      demuestra que detecta los dos signos del desfase. */
export function loadPhaseMeter() {
  if (guardLocked()) return;
  const r10k = { d1: 'marron', d2: 'negro', mult: 'naranja', tol: 'oro' };
  const r1k = { d1: 'marron', d2: 'negro', mult: 'rojo', tol: 'oro' };
  const r100k = { d1: 'marron', d2: 'negro', mult: 'amarillo', tol: 'oro' };
  const r1ohm = { d1: 'marron', d2: 'negro', mult: 'oro', tol: 'oro' };
  const r220 = { d1: 'rojo', d2: 'rojo', mult: 'marron', tol: 'oro' };
  state.comps = [
    // Fuente DC + regulador 5V
    { id: 'c1', type: 'battery', ref: 'BT1', x: 6, y: 6, rot: 0 },
    { id: 'c2', type: 'regulator', ref: 'U1', x: 12, y: 6, rot: 0, subtype: '7805', package: 'TO-220' },
    { id: 'c3', type: 'capacitor_el', ref: 'C1', x: 17, y: 7, rot: 1 },
    // Polarización: 2,5 V (VREF) y su filtro
    { id: 'c30', type: 'resistor', ref: 'R10', x: 22, y: 6, rot: 1, bands: { ...r10k } },
    { id: 'c31', type: 'resistor', ref: 'R11', x: 22, y: 12, rot: 1, bands: { ...r10k } },
    { id: 'c32', type: 'capacitor_el', ref: 'C3', x: 10, y: 12, rot: 1 },
    // Fuente AC (red / generador). Su − va a la masa analógica (2,5 V).
    { id: 'c4', type: 'vsource_ac', ref: 'VAC1', x: 31, y: 8, rot: 1 },
    // Banco de carga serie R–L: L1 en serie y un interruptor por rango
    { id: 'c8', type: 'inductor', ref: 'L1', x: 62, y: 8, rot: 1 },
    { id: 'c5', type: 'switch', ref: 'SW_0', x: 38, y: 18, rot: 1 },
    { id: 'c6', type: 'resistor', ref: 'R_0', x: 38, y: 26, rot: 1, bands: { d1: 'marron', d2: 'negro', mult: 'rojo', tol: 'oro' } },
    { id: 'c7', type: 'switch', ref: 'SW_10', x: 44, y: 18, rot: 1 },
    { id: 'c9', type: 'resistor', ref: 'R_10', x: 44, y: 26, rot: 1, bands: { d1: 'naranja', d2: 'naranja', mult: 'rojo', tol: 'oro' } },
    { id: 'c33', type: 'switch', ref: 'SW_20', x: 51, y: 18, rot: 1 },
    { id: 'c34', type: 'resistor', ref: 'R_20', x: 51, y: 26, rot: 1, bands: { d1: 'marron', d2: 'verde', mult: 'rojo', tol: 'oro' } },
    { id: 'c35', type: 'switch', ref: 'SW_30', x: 56, y: 18, rot: 1 },
    { id: 'c36', type: 'resistor', ref: 'R_30', x: 56, y: 26, rot: 1, bands: { ...r1k } },
    // Rama capacitiva: SW_C + C5 + R_C, en serie con la fuente. Da un
    // desfase ADELANTADO de −29,4° a 60 Hz (φ = −arctan(XC/R)).
    { id: 'c43', type: 'switch', ref: 'SW_C', x: 40, y: 14, rot: 1 },
    { id: 'c44', type: 'capacitor', ref: 'C5', x: 40, y: 20, rot: 1 },
    { id: 'c45', type: 'resistor', ref: 'R_C', x: 40, y: 26, rot: 1, bands: { ...r1k } },
    // Resistencia de medida de la corriente (1 Ω): su caída es
    // proporcional a la corriente. No es un sensor, es una resistencia.
    { id: 'c27', type: 'resistor', ref: 'RS', x: 60, y: 34, rot: 0, bands: { ...r1ohm } },
    // Amplificador de la señal de corriente + seguidor de la masa analógica
    { id: 'c11', type: 'lm358', ref: 'U2', x: 30, y: 14, rot: 0 },
    // Red de ganancia del canal 1: R_f realimenta OUT1 → IN1− y R_g cierra
    // esa pata contra la masa analógica. Ganancia = 1 + R_f/R_g ≈ 101.
    { id: 'c37', type: 'resistor', ref: 'R_f', x: 5, y: 18, rot: 1, bands: { ...r100k } },
    { id: 'c38', type: 'resistor', ref: 'R_g', x: 5, y: 22, rot: 1, bands: { ...r1k } },
    // Referencia de U4: R14 + C4 promedian OUT1 y ese nivel medio es el
    // IN− del comparador, así el offset amplificado se cancela solo.
    { id: 'c39', type: 'resistor', ref: 'R14', x: 14, y: 28, rot: 1, bands: { ...r100k } },
    { id: 'c40', type: 'capacitor_el', ref: 'C4', x: 14, y: 32, rot: 1 },
    // Grapa de protección de las dos entradas (zener de 5,1 V a GND)
    { id: 'c41', type: 'zener', ref: 'DZ1', x: 1, y: 24, rot: 3 },
    { id: 'c42', type: 'zener', ref: 'DZ2', x: 16, y: 30, rot: 3 },
    // Divisor de la señal de tensión (de VAC+ a la masa analógica).
    // R2 = 100 kΩ / R3 = 10 kΩ → relación 1/11: con 12 V AC el nudo se
    // queda entre 1,0 y 4,0 V, dentro del margen del LM311.
    { id: 'c12', type: 'resistor', ref: 'R2', x: 14, y: 16, rot: 1, bands: { ...r100k } },
    { id: 'c13', type: 'resistor', ref: 'R3', x: 14, y: 20, rot: 1, bands: { ...r10k } },
    // Comparadores de cruce por cero
    { id: 'c14', type: 'lm311', ref: 'U3', x: 8, y: 28, rot: 0 },
    { id: 'c15', type: 'lm311', ref: 'U4', x: 20, y: 28, rot: 0 },
    // Pull-ups de colector abierto para las salidas de los LM311
    { id: 'c25', type: 'resistor', ref: 'R8', x: 13, y: 24, rot: 1, bands: { ...r10k } },
    { id: 'c26', type: 'resistor', ref: 'R9', x: 25, y: 24, rot: 1, bands: { ...r10k } },
    // Arduino UNO
    { id: 'c16', type: 'mcu', ref: 'A1', x: 32, y: 60, rot: 0 },
    // LEDs indicadores: un color por rango, como pide la guía
    { id: 'c17', type: 'resistor', ref: 'R4', x: 44, y: 27, rot: 0, bands: { ...r220 } },
    { id: 'c18', type: 'led', ref: 'D1', x: 48, y: 27, rot: 0, color: 'verde' },
    { id: 'c19', type: 'resistor', ref: 'R5', x: 44, y: 24, rot: 0, bands: { ...r220 } },
    { id: 'c20', type: 'led', ref: 'D2', x: 48, y: 24, rot: 0, color: 'amarillo' },
    { id: 'c21', type: 'resistor', ref: 'R6', x: 44, y: 21, rot: 0, bands: { ...r220 } },
    { id: 'c22', type: 'led', ref: 'D3', x: 48, y: 21, rot: 0, color: 'naranja' },
    { id: 'c23', type: 'resistor', ref: 'R7', x: 44, y: 18, rot: 0, bands: { ...r220 } },
    { id: 'c24', type: 'led', ref: 'D4', x: 48, y: 18, rot: 0, color: 'rojo' }
  ];
  state.wires = [
    // --- Alimentación DC ---
    { id: 'w1', pts: [{ x: 4, y: 6 }, { x: 4, y: 5 }, { x: 10, y: 5 }, { x: 10, y: 6 }] },
    { id: 'w2', pts: [{ x: 8, y: 6 }, { x: 8, y: 33 }] },
    { id: 'w3', pts: [{ x: 14, y: 6 }, { x: 14, y: 3 }] },
    { id: 'w4', pts: [{ x: 12, y: 8 }, { x: 12, y: 33 }] },
    { id: 'w5', pts: [{ x: 17, y: 5 }, { x: 17, y: 3 }] },
    { id: 'w6', pts: [{ x: 17, y: 9 }, { x: 17, y: 33 }] },
    { id: 'w7', pts: [{ x: 12, y: 3 }, { x: 62, y: 3 }] },       // riel de 5 V
    { id: 'w8', pts: [{ x: 2, y: 33 }, { x: 52, y: 33 }] },      // bus de GND

    // --- Polarización a 2,5 V ---
    { id: 'w9', pts: [{ x: 22, y: 4 }, { x: 22, y: 3 }] },       // R10.1 → 5 V
    { id: 'w10', pts: [{ x: 22, y: 8 }, { x: 22, y: 10 }] },     // nodo de 2,5 V (R10.2–R11.1)
    { id: 'w11', pts: [{ x: 22, y: 14 }, { x: 22, y: 33 }] },    // R11.2 → GND
    { id: 'w12', pts: [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 9, y: 38 }] }, // C3.+ → masa analógica
    { id: 'w13', pts: [{ x: 10, y: 14 }, { x: 6, y: 14 }, { x: 6, y: 33 }] }, // C3.− → GND
    { id: 'w14', pts: [{ x: 0, y: 38 }, { x: 70, y: 38 }] },     // bus de masa analógica (2,5 V)

    // --- Fuente AC ---
    { id: 'w15', pts: [{ x: 33, y: 8 }, { x: 33, y: 6 }, { x: 38, y: 6 }] },  // VAC1.+ → bus A
    { id: 'w16', pts: [{ x: 29, y: 8 }, { x: 32, y: 8 }, { x: 32, y: 38 }] }, // VAC1.− → masa analógica
    { id: 'w17', pts: [{ x: 33, y: 7 }, { x: 14, y: 7 }, { x: 14, y: 14 }] }, // VAC+ → R2.1 (divisor)

    // --- Banco de carga serie R–L ---
    { id: 'w18', pts: [{ x: 38, y: 6 }, { x: 62, y: 6 }] },      // bus A (VAC+) → L1.1
    { id: 'w19', pts: [{ x: 44, y: 10 }, { x: 62, y: 10 }] },    // bus B (tras L1)
    { id: 'w20', pts: [{ x: 38, y: 6 }, { x: 38, y: 16 }] },     // bus A → SW_0.1 (sin bobina)
    { id: 'w21', pts: [{ x: 44, y: 10 }, { x: 44, y: 16 }] },    // bus B → SW_10.1
    { id: 'w22', pts: [{ x: 51, y: 10 }, { x: 51, y: 16 }] },    // bus B → SW_20.1
    { id: 'w23', pts: [{ x: 56, y: 10 }, { x: 56, y: 16 }] },    // bus B → SW_30.1
    { id: 'w24', pts: [{ x: 38, y: 20 }, { x: 38, y: 24 }] },    // SW_0.2 → R_0.1
    { id: 'w25', pts: [{ x: 44, y: 20 }, { x: 44, y: 24 }] },
    { id: 'w26', pts: [{ x: 51, y: 20 }, { x: 51, y: 24 }] },
    { id: 'w27', pts: [{ x: 56, y: 20 }, { x: 56, y: 24 }] },
    { id: 'w28', pts: [{ x: 38, y: 28 }, { x: 38, y: 34 }] },    // R_x.2 → bus de salida
    { id: 'w29', pts: [{ x: 44, y: 28 }, { x: 44, y: 34 }] },
    { id: 'w30', pts: [{ x: 51, y: 28 }, { x: 51, y: 34 }] },
    { id: 'w31', pts: [{ x: 56, y: 28 }, { x: 56, y: 34 }] },
    { id: 'w32', pts: [{ x: 38, y: 34 }, { x: 58, y: 34 }] },    // bus de salida → RS.1
    { id: 'w33', pts: [{ x: 62, y: 34 }, { x: 62, y: 38 }] },    // RS.2 → masa analógica

    // --- Rama capacitiva (serie R–C) ---
    { id: 'w68', pts: [{ x: 40, y: 12 }, { x: 38, y: 12 }] },    // bus A → SW_C.1
    { id: 'w69', pts: [{ x: 40, y: 16 }, { x: 40, y: 18 }] },    // SW_C.2 → C5.1
    { id: 'w70', pts: [{ x: 40, y: 22 }, { x: 40, y: 24 }] },    // C5.2 → R_C.1
    { id: 'w71', pts: [{ x: 40, y: 28 }, { x: 40, y: 34 }] },    // R_C.2 → bus de salida

    // --- LM358: amplificador de la corriente + seguidor de la masa analógica ---
    { id: 'w34', pts: [{ x: 35, y: 8 }, { x: 35, y: 3 }] },      // VCC → 5 V
    { id: 'w35', pts: [{ x: 25, y: 20 }, { x: 30, y: 20 }, { x: 30, y: 33 }] }, // GND
    { id: 'w36', pts: [{ x: 35, y: 12 }, { x: 35, y: 16 }] },    // OUT2 → IN2− (seguidor)
    { id: 'w37', pts: [{ x: 35, y: 12 }, { x: 37, y: 12 }, { x: 37, y: 38 }] }, // OUT2 → masa analógica
    { id: 'w38', pts: [{ x: 35, y: 20 }, { x: 35, y: 23 }, { x: 19, y: 23 }, { x: 19, y: 9 }, { x: 22, y: 9 }] }, // IN2+ → 2,5 V
    { id: 'w39', pts: [{ x: 25, y: 12 }, { x: 20, y: 12 }, { x: 20, y: 20 }, { x: 5, y: 20 }] }, // IN1− → nudo de realimentación (R_f/R_g)
    { id: 'w40', pts: [{ x: 25, y: 16 }, { x: 21, y: 16 }, { x: 21, y: 35 }, { x: 58, y: 35 }, { x: 58, y: 34 }] }, // IN1+ → RS.1
    { id: 'w41', pts: [{ x: 25, y: 8 }, { x: 25, y: 11 }, { x: 16, y: 11 }, { x: 16, y: 26 }, { x: 15, y: 26 }] },  // OUT1 → U4.IN+

    // --- Red de ganancia del canal de corriente (R_f / R_g) ---
    { id: 'w72', pts: [{ x: 5, y: 16 }, { x: 5, y: 11 }, { x: 16, y: 11 }] }, // R_f.1 → OUT1
    { id: 'w73', pts: [{ x: 5, y: 24 }, { x: 5, y: 38 }] },      // R_g.2 → masa analógica

    // --- Referencia de U4 (R14 + C4) ---
    { id: 'w74', pts: [{ x: 14, y: 26 }, { x: 14, y: 25 }, { x: 16, y: 25 }, { x: 16, y: 24 }] }, // R14.1 → OUT1
    { id: 'w75', pts: [{ x: 15, y: 30 }, { x: 14, y: 30 }] },    // U4.IN− → nudo de R14/C4
    { id: 'w76', pts: [{ x: 14, y: 34 }, { x: 14, y: 38 }] },    // C4.− → masa analógica

    // --- Grapa de las entradas (zener a GND) ---
    { id: 'w77', pts: [{ x: 1, y: 22 }, { x: 0, y: 22 }, { x: 0, y: 25 }, { x: 3, y: 25 }, { x: 3, y: 26 }] }, // DZ1.K → U3.IN+
    { id: 'w78', pts: [{ x: 1, y: 26 }, { x: 2, y: 26 }] },      // DZ1.A → GND
    { id: 'w79', pts: [{ x: 16, y: 28 }, { x: 16, y: 26 }] },    // DZ2.K → U4.IN+ (nudo de OUT1)
    { id: 'w80', pts: [{ x: 16, y: 32 }, { x: 16, y: 33 }] },    // DZ2.A → GND

    // --- Divisor de tensión ---
    { id: 'w42', pts: [{ x: 14, y: 18 }, { x: 14, y: 17 }, { x: 11, y: 17 }, { x: 11, y: 26 }, { x: 3, y: 26 }] }, // nudo → U3.IN+
    { id: 'w43', pts: [{ x: 14, y: 22 }, { x: 14, y: 24 }, { x: 10, y: 24 }, { x: 10, y: 38 }] }, // R3.2 → masa analógica

    // --- U3 (cruce por cero de la tensión) ---
    { id: 'w44', pts: [{ x: 3, y: 30 }, { x: 1, y: 30 }, { x: 1, y: 38 }] },  // IN− → masa analógica
    { id: 'w45', pts: [{ x: 3, y: 34 }, { x: 3, y: 33 }] },      // VCC− → GND
    { id: 'w46', pts: [{ x: 3, y: 22 }, { x: 2, y: 22 }, { x: 2, y: 33 }] },  // GND → bus de GND
    { id: 'w47', pts: [{ x: 13, y: 22 }, { x: 13, y: 3 }] },     // VCC+ → 5 V
    { id: 'w48', pts: [{ x: 13, y: 34 }, { x: 13, y: 33 }] },    // BAL → GND
    { id: 'w49', pts: [{ x: 13, y: 30 }, { x: 13, y: 33 }] },    // STRB → GND

    // --- U4 (cruce por cero de la corriente) ---
    // IN− ya no va a la masa analógica: su referencia es el nivel medio de
    // OUT1 (red R14/C4, cable w75).
    { id: 'w51', pts: [{ x: 15, y: 34 }, { x: 15, y: 33 }] },    // VCC− → GND
    { id: 'w52', pts: [{ x: 15, y: 22 }, { x: 15, y: 23 }, { x: 12, y: 23 }, { x: 12, y: 33 }] }, // GND → bus de GND
    { id: 'w53', pts: [{ x: 25, y: 22 }, { x: 26, y: 22 }, { x: 36, y: 22 }, { x: 36, y: 3 }] }, // VCC+ → 5 V
    { id: 'w54', pts: [{ x: 25, y: 34 }, { x: 25, y: 33 }] },    // BAL → GND
    { id: 'w55', pts: [{ x: 25, y: 30 }, { x: 25, y: 33 }] },    // STRB → GND

    // --- Salidas de los comparadores hacia el Arduino ---
    { id: 'w56', pts: [{ x: 27, y: 73 }, { x: 23, y: 73 }, { x: 23, y: 27 }, { x: 13, y: 27 }, { x: 13, y: 26 }] }, // D2 ← U3.OUT
    { id: 'w57', pts: [{ x: 27, y: 71 }, { x: 24, y: 71 }, { x: 24, y: 26 }, { x: 25, y: 26 }] },                  // D3 ← U4.OUT

    // --- Arduino: alimentación ---
    { id: 'w58', pts: [{ x: 37, y: 54 }, { x: 36, y: 54 }, { x: 36, y: 3 }] },  // 5V
    { id: 'w59', pts: [{ x: 37, y: 58 }, { x: 41, y: 58 }, { x: 41, y: 33 }] }, // GND

    // --- LEDs indicadores: un color por rango ---
    { id: 'w60', pts: [{ x: 27, y: 69 }, { x: 26, y: 69 }, { x: 26, y: 27 }, { x: 42, y: 27 }] }, // D4 → R4 → D1 (verde)
    { id: 'w61', pts: [{ x: 50, y: 27 }, { x: 50, y: 33 }] },
    { id: 'w62', pts: [{ x: 27, y: 67 }, { x: 28, y: 67 }, { x: 28, y: 25 }, { x: 42, y: 25 }, { x: 42, y: 24 }] }, // D5 → R5 → D2 (amarillo)
    { id: 'w63', pts: [{ x: 50, y: 24 }, { x: 50, y: 33 }] },
    { id: 'w64', pts: [{ x: 27, y: 65 }, { x: 29, y: 65 }, { x: 29, y: 21 }, { x: 42, y: 21 }] }, // D6 → R6 → D3 (naranja)
    { id: 'w65', pts: [{ x: 50, y: 21 }, { x: 50, y: 33 }] },
    { id: 'w66', pts: [{ x: 27, y: 63 }, { x: 31, y: 63 }, { x: 31, y: 17 }, { x: 42, y: 17 }, { x: 42, y: 18 }] }, // D7 → R7 → D4 (rojo)
    { id: 'w67', pts: [{ x: 50, y: 18 }, { x: 50, y: 33 }] }
  ];
  state.uid = 100; state.sel = null; state.draft = null; setTool('select'); commit();
  resetView();
  showToast('Medidor de desfase cargado (banco R–L serie + rama R–C, ganancia del canal de corriente)');
}
