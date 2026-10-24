import { state } from './state.js';

export const LS_BAT = 'wireboard.batteryPositions.v1';

/* Preferencia de interfaz: la ayuda de la barra de estado se puede
   quitar con su × y se recuerda entre recargas. */
export const LS_STATUS_HIDDEN = 'wireboard.statusbarHidden.v1';

export function loadStatusbarHidden() {
  try { return localStorage.getItem(LS_STATUS_HIDDEN) === '1'; } catch (_) { return false; }
}

export function saveStatusbarHidden(hidden) {
  try { localStorage.setItem(LS_STATUS_HIDDEN, hidden ? '1' : '0'); } catch (_) {}
}

export function loadBatteryPositions() {
  try {
    const raw = localStorage.getItem(LS_BAT);
    if (!raw) return {};
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return {};
    return o;
  } catch (_) { return {}; }
}

export function saveBatteryPositions() {
  try { localStorage.setItem(LS_BAT, JSON.stringify(state.batteryPositions)); } catch (_) {}
}

export function getStoredNetlist() {
  try {
    const raw = localStorage.getItem('wireboard.netlist.v1');
    if (!raw) return { components: [], nets: {} };
    const nl = JSON.parse(raw);
    if (!nl || !Array.isArray(nl.components) || !nl.nets) return { components: [], nets: {} };
    return nl;
  } catch (_) { return { components: [], nets: {} }; }
}

export function initPersistence() {
  state.batteryPositions = loadBatteryPositions();
}
