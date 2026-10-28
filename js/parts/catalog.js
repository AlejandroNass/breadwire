/* ============================================================
   Catálogo de piezas con ficha (plan 03 · S3) — BASE
   ------------------------------------------------------------
   Lee `js/parts/catalog.json` y compara lo que pasa en una pieza con
   los límites de su hoja de datos: «este LED lleva 35 mA y aguanta 20».
   La idea es que el ERC (`js/design/erc.js`) y el panel de la pieza lo
   usen; hoy sólo están los datos y la comparación (ver
   planes/ESTADO.md).
   ============================================================ */

let cache = null;

/* `fetchJson` se inyecta en las pruebas; en el navegador, `fetch`. */
export async function loadCatalog(fetchJson) {
  if (cache) return cache;
  const get = fetchJson || (async () => (await fetch(new URL('./catalog.json', import.meta.url))).json());
  const data = await get();
  cache = Array.isArray(data && data.items) ? data.items : [];
  return cache;
}

export function partById(items, id) {
  return (items || []).find(p => p.id === id) || null;
}

/* Avisos de una pieza con lo que mide el simulador:
   { i (A), v (V), p (W) }. Devuelve [{ level, code, msg, vars }].
   «warn» al pasar el valor recomendado, «error» al pasar el absoluto. */
export function checkLimits(part, m = {}) {
  const out = [];
  if (!part) return out;
  const i = Math.abs(Number(m.i) || 0), v = Math.abs(Number(m.v) || 0), p = Math.abs(Number(m.p) || 0);
  const push = (level, code, msg, vars) => out.push({ level, code, msg, vars });
  if (part.iabs && i > part.iabs) push('error', 'I_ABS', '{name}: {i} supera el máximo absoluto de {max}', { name: part.name, i, max: part.iabs });
  else if (part.imax && i > part.imax) push('warn', 'I_MAX', '{name}: {i} pasa de los {max} recomendados', { name: part.name, i, max: part.imax });
  if (part.icmax && i > part.icmax) push('error', 'IC_MAX', '{name}: {i} supera la corriente de colector máxima ({max})', { name: part.name, i, max: part.icmax });
  if (part.pmax && p > part.pmax) push('error', 'P_MAX', '{name}: disipa {p}, más que los {max} que aguanta', { name: part.name, p, max: part.pmax });
  else if (part.pmax && p > part.pmax / 2) push('warn', 'P_HALF', '{name}: disipa {p}, más de la mitad de su potencia ({max}); se calentará', { name: part.name, p, max: part.pmax });
  if (part.vccmax && v > part.vccmax) push('error', 'V_MAX', '{name}: {v} supera la alimentación máxima ({max})', { name: part.name, v, max: part.vccmax });
  if (part.vrmax && m.reverse && v > part.vrmax) push('error', 'VR_MAX', '{name}: {v} en inversa supera los {max} que aguanta', { name: part.name, v, max: part.vrmax });
  return out;
}
