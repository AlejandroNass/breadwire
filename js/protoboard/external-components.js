import { isExternalType, isSourceType } from './config.js';
import { splitBodyLayers } from './dom.js';
import { X, Y, boardBounds } from './geometry.js';
import { drawMCUAt, sideFromPosition } from './mcu-rendering.js';
import { drawBatteryAt } from './source-rendering.js';
import { state } from './state.js';

export function renderBatteryLayer() {
  const layer = document.getElementById('batteryLayer');
  if (!layer || !state.lastVisibleTranslation) return;
  layer.innerHTML = buildBatterySVG(state.lastVisibleTranslation, state.lastColors);
  /* Las fuentes, las pilas y el Arduino también son componentes: se les
     separa el cuerpo de las patas para que el «pop» de selección no
     mueva sus terminales. Se hace aquí, y no en `build()`, porque esta
     capa se vuelve a pintar entera en cada paso del arrastre. */
  splitBodyLayers(layer);
}

export function buildBatterySVG(translation, colors) {
  const sourcePlacements = translation.placements.filter(c => isSourceType(c.type));
  const externalPlacements = translation.placements.filter(c => isExternalType(c.type));
  if (sourcePlacements.length === 0 && externalPlacements.length === 0) return '';

  const bounds = boardBounds();
  const boardCenterY = (bounds.top + bounds.bottom) / 2;

  let s = '';

  const allItems = sourcePlacements.concat(externalPlacements);
  const autoItems = allItems.filter(it => !state.batteryPositions[it.ref]);
  const manualItems = allItems.filter(it => state.batteryPositions[it.ref]);

  // null → todas las patas del MCU quedan reveladas (modo normal).
  // Map<ref, Set<pin>> → solo las incluidas se dibujan (modo guía).
  const mcuRevealed = translation.mcuRevealed || null;
  const revealedFor = ref => (mcuRevealed ? mcuRevealed.get(ref) : undefined);

  const BX_LEFT = 120;
  autoItems.forEach((it, i) => {
    const revealed = revealedFor(it.ref);
    if (isExternalType(it.type)) s += drawMCUAt(it, 'left', BX_LEFT, i, autoItems.length, boardCenterY, colors, { revealedPins: revealed });
    else s += drawBatteryAt(it, 'left', BX_LEFT, i, autoItems.length, boardCenterY, colors);
  });

  manualItems.forEach(it => {
    const pos = state.batteryPositions[it.ref];
    const side = sideFromPosition(pos.x, pos.y, bounds.left, bounds.right, bounds.top, bounds.bottom);
    const revealed = revealedFor(it.ref);
    if (isExternalType(it.type)) s += drawMCUAt(it, side, pos.x, 0, 1, pos.y, colors, { freeY: pos.y, freeX: pos.x, revealedPins: revealed });
    else s += drawBatteryAt(it, side, pos.x, 0, 1, pos.y, colors, { freeY: pos.y, freeX: pos.x });
  });

  return s;
}
