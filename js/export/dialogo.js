/* ============================================================
   El diálogo de exportación, uno para los cuatro entornos (F1.17 · D-19)
   ------------------------------------------------------------
   Un solo botón «Exportar», tres casillas —esquema, montaje y tabla— y «Todo
   en un PDF». Igual en el Traductor, en Digitales, en el Simulador y en
   Análisis: el usuario que ha aprendido a exportar en uno no tiene que
   aprenderlo otra vez en el siguiente.

   Aquí vive lo que NO cambia entre entornos: el dibujo del diálogo, qué se
   marca por defecto, cuándo el botón está apagado y en qué orden se
   descargan los archivos. Lo que cambia —de dónde sale el esquema, cómo se
   dibuja el montaje y qué columnas lleva la tabla— lo aporta cada entorno en
   `partes`.

   `partes` es un objeto con cuatro funciones, todas opcionales:
     esquema() → <svg> | null
     montaje() → { imagen, w, h } | null      (un canvas o una imagen)
     tabla()   → string | null                (el CSV ya escrito)
     hoja()    → Uint8Array | null            (el PDF de la hoja)

   Devolver `null` no es un fallo: es «en este entorno eso no existe», y se
   dice en el diálogo antes de que el usuario lo marque, no después.
   ============================================================ */

import { planDeExportacion, nombres } from './hoja.js';
import { asegurarEstilos } from './estilos.js';
import { exportSvgFile, svgToPngBlob, downloadBlob, downloadText } from './svg.js';
import { t } from '../i18n.js';

/* Lo que dice cada casilla cuando el entorno no la ha descrito. La pista es
   lo que hace que el usuario sepa qué va a recibir sin probarlo. */
const PISTA = {
  esquema: 'El circuito dibujado, con sus estilos dentro (SVG).',
  montaje: 'La vista del montaje, a doble resolución (PNG).',
  tabla: 'Los datos en una hoja de cálculo (CSV).'
};

const NOMBRE = { esquema: 'Esquema', montaje: 'Montaje', tabla: 'Tabla' };

/* Abre el diálogo y devuelve la selección, o `null` si se cancela.
   `hay` dice qué existe hoy en este entorno ({esquema:true, montaje:false});
   `falta` lleva el motivo de lo que no existe, y se enseña tal cual. */
export function abrirExportar({
  entorno,
  subtitulo = '',
  hay = {},
  falta = {},
  pista = {},
  alExportar
} = {}) {
  return new Promise(resolve => {
    asegurarEstilos();

    const back = document.createElement('div');
    back.className = 'bwdlg-back';
    back.innerHTML = `
      <div class="bwdlg" role="dialog" aria-modal="true" aria-labelledby="bwxTitle">
        <h3 id="bwxTitle"></h3>
        <p></p>
        <div class="bwx-list"></div>
        <label class="bwx-pdf">
          <input type="checkbox" id="bwxPdf">
          <span class="bwx-txt"><b></b><span></span></span>
        </label>
        <div class="bwdlg-foot">
          <button type="button" data-x="cancel"></button>
          <button type="button" data-x="go"></button>
        </div>
      </div>`;

    back.querySelector('h3').textContent = t('Exportar');
    back.querySelector('p').textContent = subtitulo
      || t('Se descarga en la carpeta de descargas del navegador.');

    const lista = back.querySelector('.bwx-list');
    const cajas = {};
    for (const clase of ['esquema', 'montaje', 'tabla']) {
      const disponible = hay[clase] !== false;
      const fila = document.createElement('label');
      fila.className = 'bwx-row';
      fila.dataset.clase = clase;
      if (!disponible) fila.dataset.off = '1';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = 'bwx-' + clase;
      input.checked = disponible;
      input.disabled = !disponible;
      const txt = document.createElement('span');
      txt.className = 'bwx-txt';
      const b = document.createElement('b');
      b.textContent = t(NOMBRE[clase]);
      const span = document.createElement('span');
      span.textContent = disponible
        ? t(pista[clase] || PISTA[clase])
        : t(falta[clase] || 'En este entorno todavía no se puede exportar.');
      txt.append(b, span);
      fila.append(input, txt);
      lista.appendChild(fila);
      cajas[clase] = input;
    }

    const pdf = back.querySelector('#bwxPdf');
    back.querySelector('.bwx-pdf b').textContent = t('Todo en un PDF');
    back.querySelector('.bwx-pdf span span').textContent =
      t('Las tres cosas en una sola hoja, además de los archivos sueltos.');

    const go = back.querySelector('[data-x="go"]');
    go.textContent = t('Exportar');
    const cancel = back.querySelector('[data-x="cancel"]');
    cancel.textContent = t('Cancelar');

    const sel = () => ({
      esquema: !!cajas.esquema.checked,
      montaje: !!cajas.montaje.checked,
      tabla: !!cajas.tabla.checked,
      pdf: !!pdf.checked
    });

    /* El botón se apaga cuando no hay nada marcado: un «Exportar» que no
       exporta nada y cierra el diálogo se lee como que la aplicación falló. */
    const refrescar = () => {
      const s = sel();
      go.disabled = !(s.esquema || s.montaje || s.tabla || s.pdf);
    };
    for (const c of Object.values(cajas)) c.addEventListener('change', refrescar);
    pdf.addEventListener('change', refrescar);
    refrescar();

    let done = false;
    const close = value => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey, true);
      back.remove();
      resolve(value);
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); }
      /* Mientras el diálogo está abierto, las teclas del editor no llegan:
         escribir «r» aquí giraba la pieza de detrás. */
      e.stopPropagation();
    };

    back.addEventListener('click', e => {
      const b = e.target && e.target.closest ? e.target.closest('button[data-x]') : null;
      if (!b) { if (e.target === back) close(null); return; }
      if (b.dataset.x === 'cancel') { close(null); return; }
      if (b.disabled) return;
      const elegido = sel();
      /* El trabajo pesado lo hace quien abre el diálogo: aquí se cierra
         primero para que el cartel de progreso no quede debajo. */
      close(elegido);
      if (alExportar) {
        Promise.resolve()
          .then(() => alExportar(elegido))
          .catch(err => console.error('exportar:', err));
      }
    });

    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    go.focus();
  });
}

/* Descarga lo que dice el plan. Es el único sitio donde se decide el orden y
   el nombre de los archivos; cada entorno sólo dice cómo se obtiene cada
   parte. `decir` es opcional: sirve para que la página cuente lo que pasó. */
export async function entregarSeleccion({ entorno, sel, partes = {}, decir } = {}) {
  const plan = planDeExportacion(entorno, sel);
  if (!plan.length) throw new Error('no hay nada marcado');

  const aviso = msg => { if (typeof decir === 'function') decir(msg); };
  const hechos = [];

  for (const paso of plan) {
    if (paso.clase === 'hoja') {
      const bytes = partes.hoja ? await partes.hoja() : null;
      if (!bytes) throw new Error('la hoja no se pudo componer');
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), paso.nombre);
    } else if (paso.clase === 'esquema') {
      const svg = partes.esquema ? await partes.esquema() : null;
      if (!svg) throw new Error('el esquema no está dibujado');
      exportSvgFile(svg, paso.nombre);
    } else if (paso.clase === 'montaje') {
      const vista = partes.montaje ? await partes.montaje() : null;
      if (!vista) throw new Error('el montaje no está dibujado');
      const blob = vista.blob || await svgToPngBlob(vista.svg, 2);
      downloadBlob(blob, paso.nombre);
    } else if (paso.clase === 'tabla') {
      const csv = partes.tabla ? await partes.tabla() : null;
      if (csv == null || csv === '') throw new Error('la tabla está vacía');
      downloadText(csv, paso.nombre, 'text/csv;charset=utf-8');
    }
    hechos.push(paso.nombre);
    /* Un respiro entre descargas: Chrome bloquea la segunda si salen dos
       en el mismo instante, y el usuario se queda con media exportación. */
    if (hechos.length < plan.length) await new Promise(r => setTimeout(r, 350));
  }

  aviso(hechos.length === 1
    ? t('Descargado: {n}', { n: hechos[0] })
    : t('Descargados {n} archivos', { n: hechos.length }));
  return hechos;
}

/* Los nombres, para que quien abra el diálogo pueda enseñarlos antes de
   descargar sin volver a componerlos. */
export { nombres };
