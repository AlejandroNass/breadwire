/* ============================================================
   Laboratorio digital · carga de cada red
   ------------------------------------------------------------
   El modo «Corriente» del 3D necesita saber cuánta corriente pide cada
   red. El laboratorio digital resuelve NIVELES, no corrientes: aquí no
   hay análisis nodal (MNA), así que lo que se calcula es la CARGA
   ESTIMADA a partir de los datos del datasheet de la serie 74LS de TI:

     IIH = 20 µA   lo que chupa una entrada con la red en alta
     IIL = 0,4 mA  lo que entrega una entrada con la red en baja

   Multiplicado por el número de entradas colgadas de la red. Es una
   estimación, y así se rotula en la leyenda; inventar amperios medidos
   con un motor que no los mide sería mentir en la pantalla.

   Trampa que costó un rato: `boardPins()` del motor NO sirve para esto.
   Es la función de los módulos de biblioteca y devuelve dos patas «nc»
   para un integrado del catálogo, así que todas las redes salían con
   cero entradas. La dirección de cada pata de un integrado está en
   `chipMeta().dirs`, que es el mismo dato con el que se dibuja el
   símbolo.
   ============================================================ */

import { chipMeta } from '../chip-symbols.js';
import { libPins } from '../lib.js';
import { chipDef } from './engine.js';

export const IIH_MA = 0.02;
export const IIL_MA = 0.4;

/* Patas de un visualizador de 7 segmentos: a…g y el punto. */
const SEG_PINS = 8;

export function netLoad(lab, values) {
  const out = new Map();
  if (!lab || !lab.comps || !lab.netOf) return out;

  const bump = (net, dir) => {
    if (!net) return;
    let e = out.get(net);
    if (!e) { e = { ins: 0, outs: 0, v: 0, mA: 0, net }; out.set(net, e); }
    if (dir === 'in') e.ins++;
    else if (dir === 'out') e.outs++;
  };

  for (const c of lab.comps) {
    if (c.kind === 'chip') {
      const meta = chipMeta(c.type);
      const n = meta ? meta.pins : ((chipDef(c.type) || {}).pins || 0);
      for (let p = 1; p <= n; p++) {
        const d = meta && meta.dirs ? meta.dirs[p] : null;
        bump(lab.netOf(c.id, p), d === 'out' ? 'out' : d === 'in' ? 'in' : 'nc');
      }
    } else if (c.kind === 'module') {
      let pins = [];
      try { pins = libPins(c) || []; } catch (e) { pins = []; }
      for (let i = 0; i < pins.length; i++) bump(lab.netOf(c.id, i + 1), pins[i].dir);
    } else if (c.kind === 'display') {
      /* Un visualizador es todo entradas: cada segmento es una pata. */
      for (let p = 1; p <= SEG_PINS; p++) bump(lab.netOf(c.id, p), 'in');
    }
  }

  for (const [net, e] of out) {
    const hi = !!(values && values.get(net));
    e.v = hi ? 5 : 0;
    e.mA = e.ins * (hi ? IIH_MA : IIL_MA);
    e.net = net;
  }
  return out;
}

/* La red más cargada del montaje: es el fondo de escala que usa la
   leyenda y la rampa de color. Nunca devuelve 0 para no dividir por
   cero cuando no hay nada montado. */
export function maxLoad(load) {
  let max = 0;
  if (load && load.forEach) load.forEach(a => { if (a && a.mA > max) max = a.mA; });
  return max > 0 ? max : 1;
}
