import { COMP_NAMES, isExternalType, isSourceType } from './config.js';
import { svg } from './dom.js';
import { t } from '../i18n.js';
import { showToast } from './interaction.js';
import { build } from './rendering.js';
import { state } from './state.js';

/* ============================================================
   Guía de ensamblaje paso a paso
   ============================================================ */
/* Nombre legible de un hueco. Importa decir la mitad (a–e / f–j) y el
   riel: en la placa cada columna son DOS tiras separadas por el canal,
   así que un cable de "columna 19 (a–e)" a "columna 19 (f–j)" cruza el
   canal y no es un cable de adorno.

   Se traduce aquí y no con el traductor del DOM porque la etiqueta del
   paso (más abajo) mete este texto DENTRO de otra frase: si no viniera
   ya traducido, quedaría a medias. */
export function holeLabel(h) {
  if (!h) return '—';
  /* Con varias placas cada una tiene SUS rieles y numera sus columnas
     desde 1 (es lo que pinta la serigrafía): se dice la columna local y,
     fuera de la primera placa, de qué placa es. */
  const where = h.module ? ' · ' + t('módulo') + ' ' + (h.module + 1) : '';
  if (h.rail) return t('riel ' + (String(h.rail).indexOf('top') === 0 ? 'superior' : 'inferior') + (String(h.rail).slice(-1) === '+' ? ' +' : ' −')) + where;
  const half = 'abcde'.indexOf(h.row) >= 0 ? 'a–e' : 'f–j';
  return t('columna {col} ({half}), fila {row}', { col: h.lx != null ? h.lx : h.col, half, row: h.row }) + where;
}

export function buildGuideSteps(tr) {
  /* El mismo orden que la guía 3D: primero las fuentes y las placas
     externas (que además se despliegan pata a pata) y después el resto
     de componentes, y al final los cables. Antes aquí las placas caían
     en «el resto», así que el mismo circuito se montaba en un orden
     distinto según la vista — y la guía dejaba de ser la misma guía. */
  const sources = tr.placements.filter(p => isSourceType(p.type) || isExternalType(p.type));
  const rest = tr.placements.filter(p => !(isSourceType(p.type) || isExternalType(p.type)));
  const ordered = sources.concat(rest);
  const steps = [];

  // Mapa ref → Set de patas reveladas (solo para externos tipo MCU).
  // En pasos normales se arrastra el mismo Map; solo los pasos 'mcu-pin'
  // añaden una pata nueva.
  let mcuRevealed = new Map();

  ordered.forEach(pl => {
    const prev = steps.length
      ? steps[steps.length - 1]
      : { placements: [], jumpers: [], mcuRevealed: new Map() };

    if (isExternalType(pl.type)) {
      // 1) Colocar la placa del Arduino SIN cables.
      const noCables = new Map(prev.mcuRevealed);
      noCables.set(pl.ref, new Set());
      steps.push({
        kind: 'comp', ref: pl.ref, type: pl.type,
        placements: prev.placements.concat([pl]),
        jumpers: prev.jumpers,
        mcuRevealed: noCables,
        label: t('Coloca {ref} · {name}', { ref: pl.ref, name: t(COMP_NAMES[pl.type] || pl.type) })
      });

      // 2) Un paso por cada pata conectada (solo las que tienen hueco).
      const connectedPins = Object.keys(pl.pins).filter(pn => pl.pins[pn]);
      const total = connectedPins.length;
      connectedPins.forEach((pn, idx) => {
        const last = steps[steps.length - 1];
        const nextMap = new Map(last.mcuRevealed);
        const cur = new Set(nextMap.get(pl.ref) || []);
        cur.add(pn);
        nextMap.set(pl.ref, cur);
        steps.push({
          kind: 'mcu-pin', ref: pl.ref, pin: pn,
          placements: last.placements,
          jumpers: last.jumpers,
          mcuRevealed: nextMap,
          label: t('Conecta {ref}.{pin} ({n} de {total})', { ref: pl.ref, pin: pn, n: idx + 1, total })
        });
      });
      mcuRevealed = steps[steps.length - 1].mcuRevealed;
      return;
    }

    steps.push({
      kind: 'comp', ref: pl.ref, type: pl.type,
      placements: prev.placements.concat([pl]),
      jumpers: prev.jumpers,
      mcuRevealed: prev.mcuRevealed,
      label: t('Coloca {ref} · {name}', { ref: pl.ref, name: t(COMP_NAMES[pl.type] || pl.type) })
    });
  });

  tr.jumpers.forEach((j, i) => {
    const prev = steps.length
      ? steps[steps.length - 1]
      : { placements: [], jumpers: [], mcuRevealed: new Map() };
    steps.push({
      kind: 'jumper', index: i, net: j.net,
      placements: prev.placements,
      jumpers: prev.jumpers.concat([j]),
      mcuRevealed: prev.mcuRevealed,
      label: t('Conecta cable {n} de {total} · red {net} · {from} → {to}', {
        n: i + 1, total: tr.jumpers.length, net: j.net,
        from: holeLabel(j.a.hole), to: holeLabel(j.b.hole)
      })
    });
  });

  return steps;
}

export function highlightGuideStep() {
  if (state.guideStep === null || !state.guideSteps[state.guideStep]) return;
  const st = state.guideSteps[state.guideStep];

  if (st.kind === 'comp') {
    const el = svg.querySelector(`[data-comp="${st.ref}"]`);
    if (el) el.classList.add('guide-new');
    return;
  }
  if (st.kind === 'jumper') {
    const el = svg.querySelector(`[data-jumper="${st.jumpers.length - 1}"]`);
    if (el) el.classList.add('guide-new');
    return;
  }
  if (st.kind === 'mcu-pin') {
    // Solo se resalta el cable recién revelado del MCU concreto.
    const g = svg.querySelector(`[data-comp="${st.ref}"]`);
    if (!g) return;
    const el = g.querySelector(`[data-mcu-pin="${st.pin}"]`);
    if (el) el.classList.add('mcu-pin-reveal');
  }
}

/* ------------------------------------------------------------
   Tarjeta flotante del paso: QUÉ se añade y cómo va colocado
   ------------------------------------------------------------
   Se arma con `t()` —no con el traductor del DOM— porque son frases
   compuestas: cada plantilla con sus `{marcadores}` es una entrada del
   diccionario, igual que la etiqueta del paso. El traductor del DOM
   solo sabe sustituir frases exactas, así que una frase montada a mano
   se quedaría a medias en inglés. */
export function stepCard(st, tr) {
  if (!st || !tr) return null;
  const pl = st.ref ? tr.placements.find(p => p.ref === st.ref) : null;

  if (st.kind === 'comp' || st.kind === 'mcu-pin') {
    const type = (pl && pl.type) || st.type || '';
    const name = t(COMP_NAMES[type] || type);
    if (st.kind === 'mcu-pin') {
      const h = pl && pl.pins[st.pin];
      return {
        kind: t('Pata'),
        title: `${st.ref} · ${name}`,
        desc: t('Lleva {pin} a {where}.', { pin: st.pin, where: holeLabel(h) })
      };
    }
    const pins = pl ? Object.keys(pl.pins).filter(n => pl.pins[n]) : [];
    const where = pins.map(n => `${n} → ${holeLabel(pl.pins[n])}`).join('   ·   ');
    const kind = isExternalType(type) ? t('Placa')
      : (isSourceType(type) ? t('Fuente') : t('Componente'));
    return {
      kind,
      title: t('Coloca {ref} · {name}', { ref: st.ref, name }),
      desc: where ? t('Sus patas van a: {where}', { where }) : t('Se coloca sobre la protoboard.')
    };
  }

  if (st.kind === 'jumper') {
    const j = tr.jumpers[st.index];
    return {
      kind: t('Cable'),
      title: t('Cable {n} de {total} · red {net}', { n: st.index + 1, total: tr.jumpers.length, net: st.net }),
      desc: j ? t('Une {from} con {to}.', { from: holeLabel(j.a.hole), to: holeLabel(j.b.hole) }) : ''
    };
  }
  return null;
}

/* Vuelca la tarjeta en el DOM. Si el paso no tiene tarjeta (no debería)
   se deja el contenido anterior antes que parpadear en blanco. */
function paintCard(st, tr) {
  const card = stepCard(st, tr);
  if (!card) return;
  const k = document.getElementById('guideKind');
  const ti = document.getElementById('guideTitle');
  const de = document.getElementById('guideDesc');
  if (k) k.textContent = card.kind;
  if (ti) ti.textContent = card.title;
  if (de) de.textContent = card.desc;
}

export function updateGuideUI() {
  const bar = document.getElementById('guideBar');
  const lbl = document.getElementById('guideStepLbl');
  const lab = document.getElementById('guideLabel');
  const btn = document.getElementById('btnGuide');
  if (state.guideStep === null) {
    bar.classList.remove('on');
    if (btn) { btn.classList.remove('on'); btn.textContent = t('Guía de montaje'); }
    return;
  }
  bar.classList.add('on');
  if (btn) { btn.classList.add('on'); btn.textContent = t('Guía activa'); }
  const total = state.guideSteps.length;
  const st = state.guideSteps[state.guideStep] || { label: '' };
  lbl.textContent = t('Paso {n} de {total}', { n: state.guideStep + 1, total });
  lab.textContent = st.label || '';
  paintCard(st, state.lastTranslation);
  document.getElementById('guideFirst').disabled = state.guideStep <= 0;
  document.getElementById('guidePrev').disabled = state.guideStep <= 0;
  document.getElementById('guideNext').disabled = state.guideStep >= total - 1;
  document.getElementById('guideLast').disabled = state.guideStep >= total - 1;
}

export function enterGuide() {
  if (!state.lastTranslation || !state.lastTranslation.placements.length) {
    showToast('No hay componentes para guiar: dibuja el esquema primero', true);
    return;
  }
  state.guideSteps = buildGuideSteps(state.lastTranslation);
  if (!state.guideSteps.length) { showToast('No hay pasos que mostrar', true); return; }
  state.guideStep = 0;
  state.selectedJumper = null; state.selectedSource = null; state.selectedComp = null;
  build();
  updateGuideUI();
}

export function exitGuide() {
  state.guideStep = null;
  state.guideSteps = [];
  build();
  updateGuideUI();
  showToast('Guía cerrada: montaje completo visible');
}

export function guideGo(delta) {
  if (state.guideStep === null) return;
  const next = state.guideStep + delta;
  if (next < 0 || next >= state.guideSteps.length) return;
  state.guideStep = next;
  build();
  updateGuideUI();
}

export function initAssemblyGuide() {
  document.getElementById('btnGuide').addEventListener('click', () => {
    if (state.guideStep === null) enterGuide(); else exitGuide();
  });
  document.getElementById('guideFirst').addEventListener('click', () => { if (state.guideStep !== null) { state.guideStep = 0; build(); updateGuideUI(); } });
  document.getElementById('guidePrev').addEventListener('click', () => guideGo(-1));
  document.getElementById('guideNext').addEventListener('click', () => guideGo(1));
  document.getElementById('guideLast').addEventListener('click', () => { if (state.guideStep !== null) { state.guideStep = state.guideSteps.length - 1; build(); updateGuideUI(); } });
  document.getElementById('guideExit').addEventListener('click', exitGuide);
}
