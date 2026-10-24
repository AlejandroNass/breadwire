/* ============================================================
   Guía de montaje del entorno digital
   ------------------------------------------------------------
   El traductor analógico lleva años teniendo una guía paso a paso
   (`js/protoboard/assembly-guide.js`): primero las piezas, después los
   cables, y el lienzo enseña lo que toca en cada paso. El entorno
   digital no la tenía, y es justo lo que hace falta cuando el circuito
   sale de una tabla y el usuario no lo ha dibujado él: «¿y ahora qué
   conecto?».

   Aquí la guía se DEDUCE del montaje —no se escribe a mano—, así que no
   puede quedarse desfasada: si se añade un integrado o se tiende un
   cable, la lista cambia con él. El orden es el de un montaje de
   verdad:

     1. los integrados (el que tiene más patas primero, para que quepa),
     2. las piezas de las tiras (interruptores, pulsadores, reloj, VCC,
        GND, LED y visualizadores),
     3. los cables, red por red,
     4. una comprobación final contra la tabla.

   Cada paso dice qué hay que hacer y, cuando tiene sentido, a qué red
   mirar: la aplicación enciende esa red en el 2D y en el 3D con el
   mismo resaltado que usa al cablear. Por eso este módulo no dibuja
   nada: sólo produce datos.
   ============================================================ */

import { chipDef, SEG_PINS } from './lab/engine.js';
import { LIB_DEFS } from './lib.js';
import { t } from '../i18n.js';

/* Cómo se llama una pata. En un integrado manda el nombre del datasheet
   («BI», «LT», «CLK»); en una pieza de la tira, el nombre de la pieza;
   en el visualizador, la letra del segmento. */
export function pinLabel(lab, compId, pin) {
  const comp = (lab.comps || []).find(c => c.id === compId);
  if (!comp) return t('pata {n}', { n: pin });
  if (comp.kind === 'chip') {
    const def = chipDef(comp.type);
    /* `pinNames` va indexado por NÚMERO de pata en el catálogo
       (`{1:'1A', 2:'1B', …}`), no por posición: buscar `names[pin-1]`
       devolvía la pata de al lado. */
    const names = (def && def.pinNames) || {};
    const name = Array.isArray(names) ? names[pin - 1] : names[pin];
    /* `NC` y los nombres vacíos no ayudan: mejor «pata 12». */
    if (name && name !== 'NC') return t('pata {n} ({name})', { n: pin, name });
    return t('pata {n}', { n: pin });
  }
  if (comp.kind === 'module') {
    const def = LIB_DEFS[comp.lib];
    const p = def && typeof def.pins === 'function' ? def.pins(comp)[pin - 1] : null;
    return p ? t('pata {n} ({name})', { n: pin, name: p.name }) : t('pata {n}', { n: pin });
  }
  if (comp.kind === 'display') {
    const seg = SEG_PINS[pin];
    return seg ? t('pata {n} ({name})', { n: pin, name: seg }) : t('pata {n}', { n: pin });
  }
  /* Interruptor, pulsador, reloj, VCC, GND y LED tienen una sola pata:
     nombrarla «pata 1» no dice nada, y su nombre sí. */
  return comp.name || comp.id;
}

/* Nombre corto de una pieza, para la etiqueta del paso. */
export function partLabel(comp) {
  if (!comp) return '—';
  if (comp.kind === 'chip') {
    const def = chipDef(comp.type);
    return (def && def.name) || comp.type;
  }
  if (comp.kind === 'module') {
    const def = LIB_DEFS[comp.lib];
    return def ? t(def.label) : comp.lib;
  }
  if (comp.kind === 'display') return t('Display 7 segmentos');
  if (comp.kind === 'switch') return t('Interruptor {name}', { name: comp.name || comp.id });
  if (comp.kind === 'button') return t('Pulsador {name}', { name: comp.name || comp.id });
  if (comp.kind === 'clock') return t('Reloj');
  if (comp.kind === 'vcc') return 'VCC';
  if (comp.kind === 'gnd') return 'GND';
  if (comp.kind === 'led') return t('LED {name}', { name: comp.name || comp.id });
  return comp.name || comp.id;
}

/* Ancho en columnas de un integrado, para decir dónde se coloca. Se
   repite aquí en vez de importar `chipWidth()` porque aquél necesita la
   pieza montada y aquí sólo hay el tipo. */
function colsOf(type) {
  const def = chipDef(type);
  return def ? Math.ceil(def.pins / 2) : 7;
}

export function buildGuide(lab, opts = {}) {
  const steps = [];
  if (!lab || !Array.isArray(lab.comps)) return { steps };

  const comps = lab.comps;
  const chips = comps.filter(c => c.kind === 'chip' || c.kind === 'module');
  /* Los anchos primero: un DIP-24 en la columna 2 deja sitio, un 74181
     pegado al borde no cabe y el usuario se pelea con la placa. */
  chips.sort((a, b) => colsOf(b.type) - colsOf(a.type));

  for (const c of chips) {
    const wide = c.kind === 'module' ? 2 : colsOf(c.type);
    steps.push({
      kind: 'chip',
      comp: c.id,
      net: null,
      /* El integrado se resalta como «seleccionado» en las dos vistas. */
      select: c.id,
      label: t('Coloca {name} en la columna {col} (ocupa {n} columnas)', {
        name: partLabel(c), col: (c.col || 2), n: wide
      })
    });
  }

  const parts = comps.filter(c => c.kind === 'switch' || c.kind === 'button' || c.kind === 'clock'
    || c.kind === 'vcc' || c.kind === 'gnd' || c.kind === 'led' || c.kind === 'display');
  for (const c of parts) {
    /* El sitio de una pieza de tira es su orden en la tira, no una
       columna: se cuenta cuántas van antes. */
    const slot = parts.filter(x => x.kind === c.kind).indexOf(c) + 1;
    steps.push({
      kind: 'part',
      comp: c.id,
      net: typeof lab.netOf === 'function' ? lab.netOf(c.id, 1) : null,
      label: c.kind === 'display'
        ? t('Coloca el visualizador {n} en la placa', { n: slot })
        : t('Pon {name} en la tira de la izquierda', { name: partLabel(c) })
    });
  }

  /* Los cables, red por red. Una red con dos patas es un cable; una con
     tres o más es un nodo, y se dice cuántas patas cuelgan de él. */
  const nets = new Map();
  for (const w of lab.wires || []) {
    const net = typeof lab.netOf === 'function' ? lab.netOf(w.a.comp, w.a.pin) : null;
    if (!net) continue;
    if (!nets.has(net)) nets.set(net, []);
    nets.get(net).push(w);
  }
  for (const [net, list] of nets) {
    const first = list[0];
    const a = first.a, b = first.b;
    const pa = pinLabel(lab, a.comp, a.pin);
    const pb = pinLabel(lab, b.comp, b.pin);
    const ca = comps.find(c => c.id === a.comp);
    const cb = comps.find(c => c.id === b.comp);
    const label = list.length > 1
      ? t('Cablea {a} ({ca}) con {b} ({cb}) y une {n} patas más a esa red', {
        a: pa, ca: partLabel(ca), b: pb, cb: partLabel(cb), n: list.length - 1
      })
      : t('Cablea {a} ({ca}) con {b} ({cb})', { a: pa, ca: partLabel(ca), b: pb, cb: partLabel(cb) });
    steps.push({ kind: 'wire', net, wire: first.id, comp: a.comp, label });
  }

  if (steps.length) {
    steps.push({
      kind: 'done',
      net: null,
      label: opts.check === false
        ? t('Montaje terminado. Comprueba que las entradas hacen lo que dice la tabla.')
        : t('Montaje terminado. El aviso de la barra de estado dice si el montaje hace lo que dice la tabla.')
    });
  }
  return { steps };
}

/* Texto del contador: «Paso 3 de 17». */
export function stepCounter(i, n) {
  return t('Paso {i} de {n}', { i: Math.min(i + 1, n), n });
}
