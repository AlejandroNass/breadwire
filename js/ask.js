/* ============================================================
   Preguntas dentro de la página (30 oct)
   ------------------------------------------------------------
   `confirm()` y `prompt()` del navegador paran la página entera hasta
   que alguien pulsa, no siguen el tema, se ven distintos en cada
   navegador y una sonda no los puede contestar sin trucos (Playwright
   los rechaza solos, así que «abrir una plantilla con trabajo
   pendiente» no se podía probar). Aquí van como un <dialog> de la
   página:

     askConfirm(texto, { ok, cancel, danger }) → Promise<boolean>
     askText(etiqueta, valor, { ok, cancel })   → Promise<string|null>
     askAlert(texto, { ok })                    → Promise<true>

   Los textos llegan ya traducidos (cada página usa su `t`); los
   botones se traducen aquí. Esc o el botón de cancelar dicen «no».
   Una sonda contesta pulsando `.bw-ask [value="ok"]` o `[value="cancel"]`.

   `askAlert` existe porque `alert()` tenía el mismo problema y además
   no se puede contestar desde una sonda: un aviso también es un
   diálogo, y también tiene que ser de la página.
   ============================================================ */

import { t } from './i18n.js';

function ask({ text, label, value = '', input = false, ok, cancel = null, danger = false }) {
  return new Promise(resolve => {
    const dlg = document.createElement('dialog');
    dlg.className = 'bw-ask';
    const form = document.createElement('form');
    form.method = 'dialog';
    let box = null;
    if (input) {
      const id = 'bwAsk' + Date.now().toString(36);
      const lab = document.createElement('label');
      lab.htmlFor = id;
      lab.textContent = label;
      box = document.createElement('input');
      box.id = id;
      box.type = 'text';
      box.maxLength = 120;
      box.value = value;
      box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); dlg.close('ok'); } });
      form.append(lab, box);
    } else {
      const p = document.createElement('p');
      p.textContent = text;
      form.appendChild(p);
      dlg.setAttribute('aria-describedby', '');
    }
    const acts = document.createElement('div');
    acts.className = 'bw-ask-acts';
    /* Un aviso no tiene «cancelar»: sólo se puede decir que sí. */
    if (cancel) {
      const no = document.createElement('button');
      no.value = 'cancel';
      no.textContent = t(cancel);
      acts.appendChild(no);
    }
    const yes = document.createElement('button');
    yes.value = 'ok';
    yes.className = danger ? 'danger' : 'primary';
    yes.textContent = t(ok);
    acts.append(yes);
    form.appendChild(acts);
    dlg.appendChild(form);
    dlg.setAttribute('aria-label', input ? label : text);
    dlg.addEventListener('close', () => {
      const said = dlg.returnValue === 'ok';
      dlg.remove();
      resolve(input ? (said ? (box.value.trim() || null) : null) : said);
    });
    document.body.appendChild(dlg);
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    if (box) { box.focus(); box.select(); } else yes.focus();
  });
}

export function askConfirm(text, { ok = 'Reemplazar', cancel = 'Cancelar', danger = false } = {}) {
  return ask({ text, ok, cancel, danger });
}

export function askText(label, value = '', { ok = 'Guardar', cancel = 'Cancelar' } = {}) {
  return ask({ label, value, input: true, ok, cancel });
}

/* Un aviso de una sola salida: lo que antes era `alert(...)`. */
export function askAlert(text, { ok = 'Entendido' } = {}) {
  return ask({ text, ok }).then(() => true);
}
