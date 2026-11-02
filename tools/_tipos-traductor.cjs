/* ============================================================
   La tabla del motor del traductor, leída de `translator.js`
   ------------------------------------------------------------
   Tres sondas necesitan lo mismo: qué tipos conoce el motor, cuántas
   patas declara cada uno, cuáles son fuentes, y un circuito de prueba
   que monte un tipo con su carga. Estaba escrito dos veces (y la
   segunda copia se quedó atrás en cuanto la primera cambió), así que
   vive aquí.

   Se lee el texto de `translator.js` y no se importa: es un script
   clásico (`window.translateCircuit`), no un módulo, y `require` no
   puede con él.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const FUENTE = fs.readFileSync(path.join(RAIZ, 'translator.js'), 'utf8');

/* ---------- La tabla del motor ---------- */
function tablaDelMotor() {
  const desde = FUENTE.indexOf('const COMPONENT_SPECS = {');
  const hasta = FUENTE.indexOf('const SOURCE_TYPES');
  if (desde < 0 || hasta < desde) throw new Error('no se encuentra COMPONENT_SPECS');
  const bloque = FUENTE.slice(desde, hasta);
  const tipos = {};
  let actual = null;
  bloque.split('\n').forEach(ln => {
    /* La entrada y sus patas pueden venir en la misma línea
       (`resistor: { pinNames: ['1', '2'], step: 4 },`), así que se mira
       primero la entrada y después las patas, sin salir de la línea. */
    const m = /^(\w+):\s*\{/.exec(ln);
    if (m) { actual = m[1]; tipos[actual] = { pinNames: [], source: /source:\s*true/.test(ln) }; }
    if (!actual) return;
    const p = /pinNames:\s*\[([^\]]*)\]/.exec(ln);
    if (p) {
      tipos[actual].pinNames = (p[1].match(/'([^']+)'/g) || []).map(s => s.replace(/'/g, ''));
    }
  });
  /* El Arduino lista sus 37 patas en seis líneas: no caben en una, así que
     se recogen aparte con el corchete abierto y cerrado de por medio. */
  const mcu = /mcu:\s*\{[\s\S]*?pinNames:\s*\[([\s\S]*?)\]/.exec(bloque);
  if (mcu) tipos.mcu.pinNames = (mcu[1].match(/'([^']+)'/g) || []).map(s => s.replace(/'/g, ''));
  /* Un tipo sin patas es un tipo que la sonda montaría vacío y nadie
     notaría: la sonda contaría menos piezas y seguiría diciendo «ok». Pasó
     el 3 nov con la tabla de cuerpos de V8.14, que se coló entre
     `COMPONENT_SPECS` y `SOURCE_TYPES` y le borró las patas a 23 tipos: el
     banco bajó de 57 piezas a 34 y la sonda midió un circuito que no era.
     Mejor romper aquí, con el nombre del tipo y el motivo. */
  const mudos = Object.keys(tipos).filter(t => !tipos[t].pinNames.length);
  if (mudos.length) {
    throw new Error('la tabla del motor sale sin patas en: ' + mudos.join(', ')
      + ' — ¿hay una tabla nueva entre `COMPONENT_SPECS` y `SOURCE_TYPES`?');
  }
  return tipos;
}

const TIPOS = tablaDelMotor();
const NOMBRES = Object.keys(TIPOS);
const NO_FUENTES = NOMBRES.filter(t => !TIPOS[t].source);

/* ---------- El circuito de prueba ----------
   Una pila, y de cada tipo una pieza con su primera pata cableada a una
   red con su resistencia de carga; el resto de patas, sin cablear (como
   las manda el editor). `tipos` limita qué se monta: el 3D necesita
   tandas pequeñas, porque con las 33 piezas a la vez la escena tarda más
   de un minuto en resolver choques y cables. */
function circuito(tipos, conFuente) {
  const comps = [{ ref: 'V1', type: 'battery', pins: { '+': 'VCC', '-': 'GND' } }];
  const nets = { VCC: ['V1.+'], GND: ['V1.-'] };
  let n = 0;
  for (const tipo of tipos) {
    if (TIPOS[tipo].source && !conFuente) continue;    /* una sola fuente: V1 */
    const ref = 'X' + (++n);
    const pins = {};
    TIPOS[tipo].pinNames.forEach((pn, i) => {
      if (i === 0) {
        const red = 'N' + (++n);
        pins[pn] = red;
        nets[red] = [`${ref}.${pn}`, `RL${n}.1`];
        nets.GND.push(`RL${n}.2`);
        comps.push({ ref: 'RL' + n, type: 'resistor', pins: { '1': red, '2': 'GND' } });
      } else {
        pins[pn] = null;
      }
    });
    comps.push({ ref, type: tipo, pins });
  }
  return { components: comps, nets };
}

/* Las piezas que monta el circuito: las `X*`. Se filtra por el nombre y no
   por el tipo, porque `resistor` **es** uno de los 33 tipos y las cargas
   también son resistencias: filtrando por tipo, el resistor se quedaba
   fuera de la prueba sin que nadie lo notara. */
function piezasDe(nl) {
  return nl.components.filter(c => /^X\d+$/.test(c.ref));
}

module.exports = { TIPOS, NOMBRES, NO_FUENTES, circuito, piezasDe };
