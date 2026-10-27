/* ============================================================
   Insertar un circuito en otra web (plan 03 · T5 / plan 02 · P2-14)
   ------------------------------------------------------------
   `simulador.html?ejemplo=rcCharge&embed=1` o
   `circuitos.html?ejemplo=rlc&embed=1` dentro de un <iframe>:

     · sin cabecera ni paleta: sólo el circuito y sus vistas;
     · NADA se guarda: el circuito de quien lo mira en el blog de un
       profesor no puede pisar el suyo propio (por eso las páginas
       preguntan `isEmbed()` antes de leer o escribir su almacén);
     · un enlace «Abrir en breadwire» lleva a la página completa.

   El botón «Insertar» de esas dos páginas da el código del <iframe>
   del ejemplo que se está viendo.
   ============================================================ */

import { t } from './i18n.js';

export function isEmbed() {
  try { return new URLSearchParams(location.search).get('embed') === '1'; } catch (_) { return false; }
}

/* Se marca en cuanto se carga el módulo: el CSS esconde lo que sobra
   antes del primer pintado completo. */
if (typeof document !== 'undefined' && isEmbed()) document.documentElement.classList.add('bw-embed');

/* La misma página, sin `embed` (para el enlace de salida). */
function fullUrl() {
  const u = new URL(location.href);
  u.searchParams.delete('embed');
  return u.toString();
}

/* Enlace flotante «Abrir en breadwire ↗». */
export function mountEmbedChrome() {
  if (!isEmbed() || document.getElementById('bwEmbedOpen')) return;
  const a = document.createElement('a');
  a.id = 'bwEmbedOpen';
  a.className = 'bw-embed-open';
  a.href = fullUrl();
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = t('Abrir en breadwire') + ' ↗';
  document.body.appendChild(a);
}

/* Botón «Insertar»: un diálogo con el <iframe> del ejemplo actual. */
export function mountInsertButton(host, { page, getExample }) {
  if (!host || isEmbed()) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sim-tool';
  b.id = 'btnEmbed';
  b.title = t('Código para insertar este ejemplo en otra web');
  b.textContent = t('Insertar');
  host.appendChild(b);

  const dlg = document.createElement('dialog');
  dlg.className = 'bw-embed-dlg';
  dlg.setAttribute('aria-labelledby', 'bwEmbedTitle');
  dlg.innerHTML = `
    <h2 id="bwEmbedTitle">${t('Insertar en otra web')}</h2>
    <p>${t('Pega este código en tu blog, aula virtual o presentación. Quien lo vea puede moverlo y medir, pero nada se guarda en su navegador.')}</p>
    <textarea readonly rows="4" spellcheck="false" aria-label="${t('Código del iframe')}"></textarea>
    <p class="bw-embed-note"></p>
    <div class="bw-embed-acts">
      <button type="button" class="bw-embed-copy">${t('Copiar')}</button>
      <button type="button" class="bw-embed-close">${t('Cerrar')}</button>
    </div>`;
  document.body.appendChild(dlg);
  const ta = dlg.querySelector('textarea');
  const note = dlg.querySelector('.bw-embed-note');

  b.addEventListener('click', () => {
    const ex = getExample();
    const base = new URL(page, location.href);
    if (ex) base.searchParams.set('ejemplo', ex);
    base.searchParams.set('embed', '1');
    ta.value = `<iframe src="${base.toString()}" width="900" height="560" style="border:0;border-radius:12px" title="breadwire" loading="lazy" allowfullscreen></iframe>`;
    note.textContent = ex ? '' : t('Se insertará el ejemplo de partida: los circuitos dibujados a mano no viajan en el enlace (usa «Compartir» del proyecto para eso).');
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    ta.select();
  });
  dlg.querySelector('.bw-embed-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.querySelector('.bw-embed-copy').addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(ta.value); } catch (_) { ta.select(); document.execCommand && document.execCommand('copy'); }
    e.target.textContent = t('Copiado');
    setTimeout(() => { e.target.textContent = t('Copiar'); }, 1400);
  });
}
