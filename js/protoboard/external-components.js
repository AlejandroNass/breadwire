import { isExternalType, isSourceType } from './config.js';
import { splitBodyLayers } from './dom.js';
import { X, Y, boardBounds } from './geometry.js';
import { drawMCUAt, mcuBox, sideFromPosition } from './mcu-rendering.js';
import { drawBatteryAt } from './source-rendering.js';
import { state } from './state.js';

/* Cuánto aire se deja entre el Arduino y el borde del lienzo, y entre el
   Arduino y la placa, en unidades de dibujo (26 por paso, 2,54 mm). */
const AIRE = 40;

/* Las pilas van en su propia columna a la izquierda del Arduino (ver
   `buildBatterySVG`), y esa columna también tiene que caber. Su caja es
   `BW = 48` de ancho (`source-rendering.js`); se suma al sitio que hay que
   reservar cuando hay Arduino y pilas a la vez. */
export const ANCHO_PILA = 48;

/* Cuánto sitio hace falta a la izquierda de la placa, en unidades de dibujo,
   para que lo que va ahí se vea entero.
   ------------------------------------------------------------
   Estaba fijo en `LEFT_SPACE = 250` (`js/protoboard/config.js`), y ese
   número era justo el de un Arduino dibujado en 210 × 140 unidades. Al
   pasar la placa a sus 68,6 × 53,4 mm de ficha (V8.13) el Arduino mide 705
   unidades de ancho, y sus 352 de medio lado a partir de `bx = 120` se
   salían del lienzo por la izquierda: se recortaba media placa. Una regla
   fija no puede seguir a una caja que cambia con la ficha, así que la
   franja se **mide**: lo que ocupa el Arduino más el aire de siempre.

   Se le pasa el **netlist** (lo que hay que dibujar), no la traducción: la
   franja se decide antes de traducir, porque de ella sale el `viewBox` con
   el que se dibuja el montaje. Mirar `placements` aquí obligaría a
   traducir dos veces. */
export function leftMarginFor(netlist) {
  const base = 250;
  const hayExterno = !!(netlist && Array.isArray(netlist.components)
    && netlist.components.some(c => isExternalType(c.type)));
  /* Sin Arduino no hay nada de ese tamaño a la izquierda, y las fuentes
     caben de sobra en la franja de siempre. */
  if (!hayExterno) return base;
  /* El Arduino se centra en la mitad de la franja, así que su borde
     izquierdo queda a `franja/2 − ancho/2` del origen. Para que ese borde
     no se salga, `franja/2 − ancho/2 ≥ AIRE`, o sea `franja ≥ ancho + 2·AIRE`.
     La primera versión reservaba `ancho/2 + 2·AIRE` y dejaba fuera media
     placa: con 702 de ancho pedía 391 y hacían falta 782. */
  const hayPilas = !!(netlist && Array.isArray(netlist.components)
    && netlist.components.some(c => isSourceType(c.type)));
  const conPilas = hayPilas ? ANCHO_PILA + 60 : 0;
  return Math.max(base, Math.ceil(mcuBox().w + 2 * AIRE + conPilas));
}

/* Y por arriba y por abajo: el Arduino va centrado en la altura de la
   placa, así que con 549 unidades de alto sobresale por los dos lados de
   un lienzo que antes sólo reservaba el aire de las pilas. Misma regla:
   lo que mide, más el aire. Devuelve cuánto hay que añadir, no el total,
   porque arriba y abajo ya hay su espacio. */
export function topSpaceFor(netlist, base) {
  const hayExterno = !!(netlist && Array.isArray(netlist.components)
    && netlist.components.some(c => isExternalType(c.type)));
  if (!hayExterno) return base;
  return Math.max(base, Math.ceil(mcuBox().h / 2 + AIRE));
}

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

  /* El centro de la franja que se reservó a la izquierda: la mitad entre
     el borde del lienzo (0) y el de la placa (`bounds.left`). Estaba fijo
     en 120 —la mitad de la franja de 250 de antes— y con el Arduino de su
     ficha (352 unidades de medio lado) su borde izquierdo caía en −232,
     fuera del `viewBox`. Se **mide**, igual que la franja. */
  const bxLeft = Math.floor(bounds.left / 2);

  /* El Arduino ocupa la franja entera de alto (549 unidades de sus 53,4 mm
     de ficha), así que las pilas ya no caben encima ni debajo de él en la
     misma columna: se apilaban sobre su PCB y la sonda de solapes lo cazó
     (V1 pisaba a X53 al 100 %). Las pilas van en su propia columna, a la
     izquierda del Arduino, y el Arduino se queda con el centro. */
  const cajaMcU = mcuBox();
  const hayMcU = autoItems.some(it => isExternalType(it.type));
  const bxPilas = hayMcU ? Math.max(40, bxLeft - cajaMcU.w / 2 - 60) : bxLeft;

  autoItems.forEach((it, i) => {
    const revealed = revealedFor(it.ref);
    if (isExternalType(it.type)) {
      s += drawMCUAt(it, 'left', bxLeft, i, autoItems.length, boardCenterY, colors, { revealedPins: revealed });
    } else {
      const pilas = autoItems.filter(x => !isExternalType(x.type));
      const j = pilas.indexOf(it);
      s += drawBatteryAt(it, 'left', bxPilas, j, pilas.length, boardCenterY, colors);
    }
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
