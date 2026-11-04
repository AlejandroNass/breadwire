/* ============================================================
   La vista con sus nodos · Análisis de circuitos (F1.17 · D-19)
   ------------------------------------------------------------
   El «montaje» de este entorno no es una placa: es el esquema con lo que el
   análisis sabe y el dibujo no enseña —el nombre de cada nodo y su tensión—.
   Sin eso, exportar «montaje» sería entregar dos veces el mismo archivo con
   dos nombres, que no es una función.

   Dos piezas, a propósito separadas:

     · `etiquetaNodo()` y `posicionPata()` son **puras** (geometría y texto) y
       se prueban en Node sin navegador;
     · `svgConNodos()` clona el dibujo de la página y le cuelga las etiquetas.
       Necesita DOM, y por eso lo único que decide algo es lo de arriba.
   ============================================================ */

import { SYM } from '../sim/symbols.js';
import { si } from '../sim/format.js';

const NS = 'http://www.w3.org/2000/svg';

/* Dónde cae una pata del dibujo. Las patas se guardan en coordenadas de la
   pieza; el dibujo las coloca con `translate(x y) rotate(rot)`, así que hay
   que girarlas igual o la etiqueta sale al lado de otra pata. */
export function posicionPata(comp, pata) {
  const rad = (Number(comp.rot) || 0) * Math.PI / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  return {
    x: comp.x + pata[0] * cos - pata[1] * sin,
    y: comp.y + pata[0] * sin + pata[1] * cos
  };
}

/* El texto de la etiqueta: el nodo y su tensión. La tierra es el nodo 0 y se
   llama «0», no «N0», porque así se lee en cualquier libro. */
export function etiquetaNodo(nodo, voltaje, { modo = 'dc', unidad = 'V' } = {}) {
  const nombre = nodo === 0 ? '0' : 'N' + nodo;
  if (voltaje == null || !isFinite(voltaje)) return nombre;
  return nombre + ' · ' + si(voltaje, unidad, 3);
}

/* El dibujo con las etiquetas. `svg` es el de la página; se clona para no
   tocar lo que el usuario está viendo. `tension` es una función que devuelve
   la tensión de un nodo (así el módulo no depende de cómo se llame el campo
   en el resultado del análisis). */
export function svgConNodos(svg, circuit, { tension, nodos, modo = 'dc' } = {}) {
  if (!svg || typeof svg.cloneNode !== 'function') throw new Error('sin esquema');
  const copia = svg.cloneNode(true);
  const capa = document.createElementNS(NS, 'g');
  capa.setAttribute('class', 'nodos');

  /* Una etiqueta por nodo, en la primera pata que se encuentre: repetirla en
     cada pata del mismo nodo llenaría el dibujo de texto igual. */
  const puestos = new Set();
  for (const c of circuit.comps || []) {
    const sym = SYM[c.type];
    if (!sym || !sym.pins) continue;
    sym.pins.forEach((pata, i) => {
      const nodo = nodos ? nodos.get(c.id + ':' + i) : null;
      if (nodo == null || puestos.has(nodo)) return;
      puestos.add(nodo);
      const p = posicionPata(c, pata);
      const txt = document.createElementNS(NS, 'text');
      txt.setAttribute('class', 'node-label');
      txt.setAttribute('x', String(Math.round(p.x + 7)));
      txt.setAttribute('y', String(Math.round(p.y - 7)));
      txt.textContent = etiquetaNodo(nodo, tension ? tension(nodo) : null, { modo });
      capa.appendChild(txt);
    });
  }

  copia.appendChild(capa);
  return copia;
}
