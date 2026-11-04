// @ts-check
/* ============================================================
   Circuitos · exportar (V5.21)
   ------------------------------------------------------------
   Tres formatos, tres motivos distintos:

     · **CSV** — la tabla de resultados, para abrirla en una hoja de
       cálculo. Separador `;`, BOM y CRLF, que es lo que hace que Excel en
       español abra las columnas y no una sola: el mismo convenio que las
       hojas del entorno digital.
     · **Netlist `.ac`** — el circuito para ngspice. Es texto y tiene
       especificación, así que se puede comprobar el formato sin tener
       ngspice instalado (que aquí no lo hay).
     · **PDF** — la hoja para imprimir: el esquema y los cinco pasos. Se
       escribe a mano, sin dependencias: un PDF 1.4 con una fuente, texto
       y líneas. La tabla de referencias se calcula **con las posiciones
       reales**, y por eso la prueba puede comprobar que cada una apunta a
       su objeto.

   Puro: sin DOM. El navegador sólo pone la descarga.
   ============================================================ */

import { buildNets } from '../sim/model.js';
import { impedanceOf } from './analysis.js';
import { abs, argDeg, div } from './complex.js';

const num = n => {
  const v = Number(n);
  if (!isFinite(v)) return '0';
  return String(Number(v.toPrecision(8)));
};

/* ------------------------------------------------------------
   1 · CSV de resultados
   ------------------------------------------------------------ */
export function aCSV(circuit, res) {
  /* F1.17 · la tabla de D-19 pide «V, I, Z y fase», y la impedancia no
     estaba: se añade al final, con su fase, para no mover las columnas que
     ya leía una hoja de cálculo guardada. */
  const cab = ['Referencia', 'Tipo', 'V real', 'V imag', 'I real', 'I imag', '|V|', '|I|', 'P (W)', 'Q (var)', '|Z| (Ω)', 'fase Z (°)'];
  const filas = [cab.join(';')];
  for (const c of circuit.comps) {
    const e = res && res.el ? res.el.get(c.id) : null;
    if (!e || e.floating) {
      filas.push([c.ref, c.type, '', '', '', '', '', '', '', '', '', ''].join(';'));
      continue;
    }
    /* Sin corriente no hay impedancia que calcular: se deja vacía en vez de
       escribir un infinito que la hoja no sabe leer. */
    const z = abs(e.i) > 1e-15 ? div(e.v, e.i) : null;
    filas.push([
      c.ref, c.type,
      num(e.v.re), num(e.v.im), num(e.i.re), num(e.i.im),
      num(abs(e.v)), num(abs(e.i)), num(e.s.re), num(e.s.im),
      z ? num(abs(z)) : '', z ? num(argDeg(z)) : ''
    ].join(';'));
  }
  return '\uFEFF' + filas.join('\r\n') + '\r\n';
}

/* ------------------------------------------------------------
   2 · Netlist para ngspice (.ac)
   ------------------------------------------------------------ */
export function aNetlist(circuit, opts = {}) {
  const nets = buildNets(circuit);
  const n = id => {
    const nodos = nets.compNodes.get(id) || [];
    return nodos.map(x => (x === 0 ? '0' : String(x)));
  };
  const lineas = ['* breadwire · ' + (opts.titulo || 'circuito'), '* exportado para ngspice'];
  const fuera = [];
  let hayFuenteAc = false;

  for (const c of circuit.comps) {
    const p = n(c.id);
    if (c.type === 'ground' || p.length < 2) continue;
    const v = num(c.value);
    switch (c.type) {
      case 'resistor': lineas.push(`R${c.ref} ${p[0]} ${p[1]} ${v}`); break;
      case 'inductor': lineas.push(`L${c.ref} ${p[0]} ${p[1]} ${v}`); break;
      case 'capacitor': lineas.push(`C${c.ref} ${p[0]} ${p[1]} ${v}`); break;
      case 'vsource': lineas.push(`V${c.ref} ${p[0]} ${p[1]} dc ${v}`); break;
      case 'isource': lineas.push(`I${c.ref} ${p[0]} ${p[1]} dc ${v}`); break;
      case 'vac':
        lineas.push(`V${c.ref} ${p[0]} ${p[1]} ac ${v} ${num(c.phase || 0)}`);
        hayFuenteAc = true;
        break;
      case 'iac':
        lineas.push(`I${c.ref} ${p[0]} ${p[1]} ac ${v} ${num(c.phase || 0)}`);
        hayFuenteAc = true;
        break;
      case 'impedance':
        /* SPICE no tiene una impedancia genérica: se separa en R y, si hay
           reactancia, en una bobina o un condensador a la frecuencia del
           an\u00e1lisis. Se dice en un comentario para que nadie lo lea como
           si fuera un elemento del original. */
        lineas.push(`R${c.ref} ${p[0]} ${p[1]} ${num(c.value)}`);
        if (Number(c.reac)) {
          const f = Number(opts.freq) || 60;
          const w = 2 * Math.PI * f;
          if (c.reac > 0) lineas.push(`L${c.ref}x ${p[0]} ${p[1]} ${num(c.reac / w)}`);
          else lineas.push(`C${c.ref}x ${p[0]} ${p[1]} ${num(-1 / (w * c.reac))}`);
          lineas.push(`* ${c.ref}: la reactancia se ha partido a ${num(f)} Hz`);
        }
        break;
      case 'meter':
        /* Un instrumento no se exporta: se sustituye por su impedancia. */
        lineas.push(`R${c.ref} ${p[0]} ${p[1]} ${num(c.mode === 'A' || c.mode === 'W' ? 0.1 : 10e6)}`);
        lineas.push(`* ${c.ref}: el pol\u00edmetro se ha sustituido por su impedancia interna`);
        break;
      default:
        fuera.push(c.ref + ' (' + c.type + ')');
    }
  }
  if (fuera.length) lineas.push('* sin equivalente en ngspice: ' + fuera.join(', '));

  const desde = Number(opts.from) || 1;
  const hasta = Number(opts.to) || 1e6;
  const puntos = Number(opts.points) || 100;
  if (hayFuenteAc) lineas.push(`.ac dec ${puntos} ${num(desde)} ${num(hasta)}`);
  else lineas.push('* no hay fuente de alterna: no se escribe .ac');
  lineas.push('.end');
  return lineas.join('\n') + '\n';
}

/* ------------------------------------------------------------
   3 · PDF
   ------------------------------------------------------------ */

/* cp1252: lo que no está se sustituye por '?', y lo que sí se escribe con
   su byte. Sin esto, las tildes y el grado salen como basura. */
const CP = { '\u2014': 151, '\u2013': 150, '\u2026': 133, '\u2018': 145, '\u2019': 146, '\u201c': 147, '\u201d': 148 };

function bytes(str) {
  const out = [];
  const s = String(str).replace(/\u03a9/g, 'ohm').replace(/\u03bc/g, '\u00b5');
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c < 128) out.push(c);
    else if (c >= 160 && c <= 255) out.push(c);
    else if (CP[ch] != null) out.push(CP[ch]);
    else out.push(63);                      // '?'
  }
  return out;
}

/* Un PDF 1.4 mínimo: catálogo, páginas, fuente y, por página, su objeto y
   su flujo de contenido. Sin comprimir a propósito: así el texto se puede
   leer con un `grep` y la prueba puede comprobar que está. */
export function aPDF(paginas, opts = {}) {
  const titulo = opts.titulo || 'breadwire';
  const pags = (paginas && paginas.length) ? paginas : [{ titulo, lineas: [] }];
  const W = 595, H = 842, M = 56, LH = 15;

  const objetos = [];                        // índice 1..n
  const add = (cuerpo) => { objetos.push(cuerpo); return objetos.length; };

  const idCatalogo = add(null);              // se rellena al final
  const idPaginas = add(null);
  const idFuente = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');

  const idsPagina = [];
  for (const p of pags) {
    const lineas = [];
    let y = H - M;
    const texto = (s, x, yy, size = 10) => lineas.push(`BT /F1 ${size} Tf ${x} ${yy} Td (${escapePdf(s)}) Tj ET`);
    texto(p.titulo || titulo, M, y, 16);
    y -= 24;
    for (const l of p.lineas || []) {
      if (y < M + 20) { texto('...', M, y, 9); break; }
      texto(l, M, y, 10);
      y -= LH;
    }
    /* Las l\u00edneas del esquema, si vienen: se dibujan como trazos. */
    for (const r of p.rectas || []) {
      lineas.push(`${num(r.x1)} ${num(r.y1)} m ${num(r.x2)} ${num(r.y2)} l S`);
    }
    const contenido = lineas.join('\n');
    const idContenido = add(`<< /Length ${bytes(contenido).length} >>\nstream\n${contenido}\nendstream`);
    const idPagina = add(`<< /Type /Page /Parent ${idPaginas} 0 R /MediaBox [0 0 ${W} ${H}] ` +
      `/Resources << /Font << /F1 ${idFuente} 0 R >> >> /Contents ${idContenido} 0 R >>`);
    idsPagina.push(idPagina);
  }

  objetos[idCatalogo - 1] = `<< /Type /Catalog /Pages ${idPaginas} 0 R >>`;
  objetos[idPaginas - 1] = `<< /Type /Pages /Kids [${idsPagina.map(i => i + ' 0 R').join(' ')}] /Count ${idsPagina.length} >>`;

  /* Se monta el archivo llevando la cuenta de los bytes: la tabla de
     referencias tiene que apuntar a la posici\u00f3n EXACTA de cada objeto. */
  const trozos = [];
  let total = 0;
  const empujar = (str) => {
    const b = bytes(str);
    trozos.push(b);
    total += b.length;
  };
  empujar('%PDF-1.4\n');
  const posiciones = [];
  objetos.forEach((cuerpo, i) => {
    posiciones.push(total);
    empujar(`${i + 1} 0 obj\n${cuerpo}\nendobj\n`);
  });
  const inicioXref = total;
  let xref = `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const pos of posiciones) xref += String(pos).padStart(10, '0') + ' 00000 n \n';
  empujar(xref);
  empujar(`trailer\n<< /Size ${objetos.length + 1} /Root ${idCatalogo} 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`);

  const salida = new Uint8Array(total);
  let k = 0;
  for (const b of trozos) { salida.set(b, k); k += b.length; }
  return salida;
}

/* Los paréntesis y la barra se escapan; el resto se queda. */
function escapePdf(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
    .replace(/[\r\n]+/g, ' ');
}

/* Las l\u00edneas del esquem\u00e1tico, en coordenadas de la p\u00e1gina, para que el PDF
   lleve el dibujo y no s\u00f3lo el texto. */
export function rectasDelEsquema(circuit, opts = {}) {
  const out = [];
  const W = Number(opts.ancho) || 480;
  const H = Number(opts.alto) || 300;
  const xs = circuit.comps.map(c => Number(c.x) || 0);
  const ys = circuit.comps.map(c => Number(c.y) || 0);
  const minX = Math.min(...xs, 0), maxX = Math.max(...xs, 1);
  const minY = Math.min(...ys, 0), maxY = Math.max(...ys, 1);
  const kx = (maxX - minX) > 0 ? W / (maxX - minX) : 1;
  const ky = (maxY - minY) > 0 ? H / (maxY - minY) : 1;
  const k = Math.min(kx, ky) * 0.8;
  const px = x => 56 + (x - minX) * k;
  const py = y => 842 - 380 - (y - minY) * k;
  for (const w of circuit.wires) {
    const a = circuit.comps.find(c => c.id === w.a.comp);
    const b = circuit.comps.find(c => c.id === w.b.comp);
    if (!a || !b) continue;
    out.push({ x1: px(a.x), y1: py(a.y), x2: px(b.x), y2: py(b.y) });
  }
  for (const c of circuit.comps) {
    out.push({ x1: px(c.x) - 6, y1: py(c.y), x2: px(c.x) + 6, y2: py(c.y) });
  }
  return out;
}

/* Una fila de la tabla de resultados, en texto, para el PDF. */
export function filaTexto(c, e) {
  if (!e || e.floating) return `${c.ref} (${c.type}): sin conectar`;
  const z = impedanceOf(c, 0);
  const extra = z && isFinite(z.re) && z.re > 0 ? ` · Z = ${num(z.re)} ohm` : '';
  return `${c.ref} (${c.type}): V = ${num(abs(e.v))} · I = ${num(abs(e.i))} · ${num(argDeg(e.v))} grados${extra}`;
}
