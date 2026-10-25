'use strict';
/* Comprobador eléctrico INDEPENDIENTE del traductor.
   No se fía de ningún campo que el traductor haya calculado (`node` de los
   cables, `netRails`, `verify`): parte sólo de la placa física.
     · Un hueco conecta con otro si están en la misma tira de 5 o en el
       mismo riel DE LA MISMA PLACA (los rieles de dos placas distintas no
       se tocan aunque se llamen igual).
     · Un cable une los dos huecos de sus extremos.
     · Las patas unidas por dentro (pulsador, ACS712) unen sus huecos.
   Con eso calcula qué patas quedan unidas y lo compara con el netlist:
     · cada red tiene que quedar en una sola pieza (`open`);
     · dos redes distintas no pueden tocarse (`short`);
     · ninguna pata puede caer en un hueco ocupado dos veces;
     · ninguna pieza puede tener patas en dos placas. */
const INTERNAL = { pushbutton: [['1a', '1b'], ['2a', '2b']], acs712: [['IP+', 'IP-']] };

function physKey(h) {
  if (!h) return null;
  const mod = h.module != null ? h.module : 0;
  if (h.rail) return 'R:' + mod + ':' + h.rail;
  /* Tira de 5: misma columna lógica y misma mitad. */
  const half = 'abcde'.indexOf(h.row) >= 0 ? 'ae' : 'fj';
  return 'S:' + h.col + ':' + half;
}

function physicalCheck(netlist, board, tr) {
  const errors = [];
  const byId = id => board.holeById(id) || board.holes.find(h => h.id === id) || null;
  const parent = new Map();
  const find = k => { if (!parent.has(k)) parent.set(k, k); let r = k; while (parent.get(r) !== r) r = parent.get(r); parent.set(k, r); return r; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const used = new Map();
  const real = h => (h && h.id ? byId(h.id) : null);
  const typeOf = new Map(netlist.components.map(c => [c.ref, c.type]));
  for (const pl of tr.placements) {
    const mods = new Set();
    for (const [pn, h0] of Object.entries(pl.pins)) {
      if (!h0) continue;
      const h = real(h0);
      if (!h) { errors.push(`${pl.ref}.${pn}: hueco ${h0.id} no existe`); continue; }
      if (used.has(h.id)) errors.push(`hueco ${h.id} usado por ${used.get(h.id)} y ${pl.ref}.${pn}`);
      used.set(h.id, pl.ref + '.' + pn);
      find(physKey(h));
      if (!pl.external && !/^(battery|vsource|isource|vsource_ac|isource_ac)$/.test(pl.type)) mods.add(h.module || 0);
    }
    if (mods.size > 1) errors.push(`${pl.ref} tiene patas en ${mods.size} placas`);
    for (const [a, b] of INTERNAL[typeOf.get(pl.ref)] || []) {
      const ha = real(pl.pins[a]), hb = real(pl.pins[b]);
      if (ha && hb) union(physKey(ha), physKey(hb));
    }
  }
  for (const j of tr.jumpers) {
    const a = real(j.a && j.a.hole), b = real(j.b && j.b.hole);
    if (!a || !b) { errors.push(`cable de ${j.net} sin extremos`); continue; }
    for (const h of [a, b]) {
      if (used.has(h.id)) errors.push(`hueco ${h.id} usado por ${used.get(h.id)} y un cable de ${j.net}`);
      used.set(h.id, 'cable ' + j.net);
    }
    union(physKey(a), physKey(b));
  }
  /* Conectividad de cada red. */
  const rootNet = new Map();
  for (const [net, pins] of Object.entries(netlist.nets)) {
    const roots = new Set();
    for (const pr of pins) {
      const dot = pr.lastIndexOf('.');
      const pl = tr.placements.find(p => p.ref === pr.slice(0, dot));
      const h = pl && real(pl.pins[pr.slice(dot + 1)]);
      if (!h) { errors.push(`open: ${pr} (${net}) sin hueco`); continue; }
      roots.add(find(physKey(h)));
    }
    if (roots.size > 1) errors.push(`open: la red ${net} queda en ${roots.size} trozos`);
    for (const r of roots) {
      if (rootNet.has(r) && rootNet.get(r) !== net) errors.push(`short: ${rootNet.get(r)} y ${net} están unidas`);
      rootNet.set(r, net);
    }
  }
  /* Un cable no puede unir trozos de redes distintas (corto por cable). */
  for (const j of tr.jumpers) {
    const a = real(j.a && j.a.hole);
    if (!a) continue;
    const owner = rootNet.get(find(physKey(a)));
    if (owner && owner !== j.net) errors.push(`short: cable de ${j.net} toca ${owner}`);
  }
  return { ok: errors.length === 0, errors };
}

module.exports = { physicalCheck, physKey };
