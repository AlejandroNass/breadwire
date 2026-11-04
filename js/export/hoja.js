/* ============================================================
   La hoja que se entrega · común a los cuatro entornos (F1.17 · D-19)
   ------------------------------------------------------------
   Los cuatro entornos exportan lo mismo: **esquema, montaje y tabla**. Lo
   que cambia es de dónde sale cada cosa, no cómo se llama el archivo, en qué
   orden van las páginas ni cómo se escribe un CSV. Eso se decide aquí, una
   vez, para que los cuatro no se separen con el tiempo.

   Este módulo es **puro**: no toca el DOM ni el canvas. Recibe lo que hay que
   componer y devuelve descriptores y texto. El PDF lo arma
   `js/editor/pdf.js`, que ya sabe hacerlo y está probado; aquí sólo se le
   pasa la lista de páginas en orden.

   Por qué existe: la exportación de cada entorno estaba resuelta a su manera
   —Digitales con SVG y CSV propios, Análisis con su `exportar.js`, el
   Traductor con JSON y PDF, el Simulador sin nada— y así tres entornos
   acababan con tres criterios distintos de BOM, de nombres y de orden.
   ============================================================ */

/* Los cuatro entornos, por su nombre de archivo. */
export const ENTORNOS = ['traductor', 'digital', 'simulador', 'analisis'];

/* Qué se puede sacar. El orden es el de las páginas del PDF y el de las
   casillas del diálogo. */
export const CLASES = ['esquema', 'montaje', 'tabla'];

const TITULO_CLASE = {
  esquema: 'Esquema',
  montaje: 'Montaje',
  tabla: 'Tabla'
};

/* Nombres de archivo. Estables y sin fecha: dos exportaciones del mismo
   trabajo no pueden llamarse distinto, o el usuario acaba con
   `breadwire-1 (3).png` y sin saber cuál es la buena. */
export function nombres(entorno) {
  if (!ENTORNOS.includes(entorno)) throw new Error('entorno desconocido: ' + entorno);
  const base = 'breadwire-' + entorno;
  return {
    esquema: base + '-esquema.svg',
    montaje: base + '-montaje.png',
    tabla: base + '-tabla.csv',
    hoja: base + '-hoja.pdf'
  };
}

/* Las páginas que se van a componer, en orden.
   `bloques` es lo que cada entorno sabe dar:
     { clase: 'esquema' | 'montaje' | 'tabla', subtitulo?, dato }
   `dato` es lo que haya: un `<svg>`, un canvas o el texto de la tabla. Aquí
   no se mira el tipo —eso es de cada entorno—, sólo se ordena y se numera.
   Un bloque sin `dato` no genera página: no se entrega una hoja en blanco. */
export function paginasDe(bloques, { titulo = 'breadwire', pie = '' } = {}) {
  const lista = (bloques || []).filter(b => b && b.dato != null);
  const total = lista.length;
  return lista.map((b, i) => ({
    clase: b.clase,
    titulo: TITULO_CLASE[b.clase] || String(b.clase || ''),
    subtitulo: b.subtitulo || '',
    dato: b.dato,
    pie,
    n: i + 1,
    total
  }));
}

/* Qué archivos se entregan según lo que el usuario marcó en el diálogo.
   Es la decisión que los cuatro entornos tienen que tomar IGUAL: el orden es
   el de `CLASES`, el nombre sale de `nombres()` y «Todo en un PDF» añade la
   hoja al final en vez de sustituir a nada —el que la marque recibe además
   los tres archivos, no en lugar de ellos—. Un `sel` vacío no entrega nada:
   no se descarga un archivo vacío por no haber elegido.

   Devuelve `[{ clase, nombre, tipo }]`, con `tipo` en 'svg' | 'png' | 'csv' |
   'pdf'. Puro: aquí no se descarga nada. */
const TIPO_DE = { esquema: 'svg', montaje: 'png', tabla: 'csv', hoja: 'pdf' };

export function planDeExportacion(entorno, sel = {}) {
  const n = nombres(entorno);
  const plan = [];
  for (const clase of CLASES) {
    if (sel[clase]) plan.push({ clase, nombre: n[clase], tipo: TIPO_DE[clase] });
  }
  if (sel.pdf) plan.push({ clase: 'hoja', nombre: n.hoja, tipo: TIPO_DE.hoja });
  return plan;
}

/* Un CSV que abre igual en Excel, en Numbers y en LibreOffice: BOM para que
   los acentos no se rompan, CRLF porque es lo que espera Excel, y una
   casilla vacía vacía —nunca la palabra «undefined»—. */
export function csvDeTabla(columnas, filas) {
  const cabecera = (columnas || []).map(c => texto(c));
  const lineas = [cabecera.join(';')];
  for (const fila of filas || []) {
    const celdas = [];
    for (let i = 0; i < cabecera.length; i++) celdas.push(texto(Array.isArray(fila) ? fila[i] : fila && fila[columnas[i]]));
    lineas.push(celdas.join(';'));
  }
  return '\uFEFF' + lineas.join('\r\n') + '\r\n';
}

function texto(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  /* El punto y coma es el separador: si sale dentro de un valor, se
     entrecomilla, o la fila se parte en dos columnas. */
  return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/* El PDF de la hoja, con las páginas ya compuestas. `buildPdf` se pasa desde
   fuera (`js/editor/pdf.js`) para que este módulo siga siendo puro y se pueda
   probar en Node sin navegador. */
export function hojaPDF(paginasCompuestas, { buildPdf, titulo = 'breadwire' } = {}) {
  if (typeof buildPdf !== 'function') throw new Error('falta buildPdf');
  const lista = (paginasCompuestas || []).filter(Boolean);
  if (!lista.length) throw new Error('la hoja no tiene páginas');
  return buildPdf(lista, { titulo });
}
