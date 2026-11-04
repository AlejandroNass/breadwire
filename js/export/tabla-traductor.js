/* ============================================================
   La tabla del Traductor · conexiones y lista de materiales (F1.17 · D-19)
   ------------------------------------------------------------
   El Traductor entregaba el proyecto en JSON y el esquema en PDF, pero no la
   **tabla**: qué pata de qué pieza va a qué red, y qué hay que comprar. Eso
   es lo que se lleva a la mesa cuando se monta a mano.

   Es puro: entra el netlist —el mismo que come `translateCircuit`— y sale
   texto. El CSV lo escribe `csvDeTabla`, en `js/export/hoja.js`, para que los
   cuatro entornos entreguen el mismo formato (BOM, CRLF, `;`, casilla vacía
   vacía).

   Forma del netlist, la que ya usa el traductor:
     { components: [{ ref: 'R1', type: 'resistor' }, …],
       nets: { 'N1': ['R1.1', 'D1.2'], … } }
   Cada pata es «ref.pata», y la red es la clave.
   ============================================================ */

import { csvDeTabla } from './hoja.js';

const CABECERAS = {
  conexiones: ['red', 'pieza', 'pata'],
  materiales: ['tipo', 'cantidad', 'referencias']
};

/* Una fila por pata con red. Las piezas que no están en ninguna red no
   aparecen: no se inventan filas vacías. */
export function conexiones(netlist) {
  const filas = [];
  const nets = (netlist && netlist.nets) || {};
  for (const red of Object.keys(nets).sort()) {
    const patas = [];
    for (const p of nets[red] || []) {
      const texto = String(p);
      const punto = texto.lastIndexOf('.');
      /* «ref.pata»: sin punto no se sabe de quién es y no se inventa. */
      if (punto < 1 || punto === texto.length - 1) continue;
      patas.push([texto.slice(0, punto), texto.slice(punto + 1)]);
    }
    /* Dentro de una red, por pieza y pata: así se lee de un tirón al
       montarlo. */
    patas.sort((a, b) => a[0].localeCompare(b[0], 'es') || a[1].localeCompare(b[1], 'es'));
    for (const [pieza, pata] of patas) filas.push([red, pieza, pata]);
  }
  return filas;
}

/* La lista de materiales: una fila por tipo, con cuántos y cuáles. */
export function materiales(netlist) {
  const porTipo = new Map();
  for (const c of (netlist && netlist.components) || []) {
    if (!c || !c.type) continue;
    const g = porTipo.get(c.type) || { refs: [], qty: 0 };
    g.qty++;
    if (c.ref) g.refs.push(String(c.ref));
    porTipo.set(c.type, g);
  }
  const filas = [];
  for (const tipo of [...porTipo.keys()].sort()) {
    const g = porTipo.get(tipo);
    g.refs.sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    filas.push([tipo, g.qty, g.refs.join(', ')]);
  }
  return filas;
}

export function csvConexiones(netlist) {
  return csvDeTabla(CABECERAS.conexiones, conexiones(netlist));
}

export function csvMateriales(netlist) {
  return csvDeTabla(CABECERAS.materiales, materiales(netlist));
}

/* Las dos tablas en un solo archivo, una detrás de otra y separadas por una
   línea en blanco: es lo que se imprime y se lleva al taller. */
export function csvTabla(netlist) {
  const a = csvConexiones(netlist).replace(/^\uFEFF/, '').trimEnd();
  const b = csvMateriales(netlist).replace(/^\uFEFF/, '').trimEnd();
  if (!a && !b) return '\uFEFF\r\n';
  /* La línea en blanco es el separador: no se filtra con los vacíos. */
  const partes = [];
  if (a) partes.push(a);
  if (b) partes.push(b);
  return '\uFEFF' + partes.join('\r\n\r\n') + '\r\n';
}
