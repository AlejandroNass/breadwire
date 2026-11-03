import { DEFS, TRANS_TYPES } from './components.js';
import { COLS, NET_COLORS, ROWS } from './config.js';
import { state } from './state.js';
import { K, onSeg, segs, worldPin } from './wiring.js';

export function analyze() {
  const parent = new Map();
  const find = k => {
    if (!parent.has(k)) parent.set(k, k);
    let r = k; while (parent.get(r) !== r) r = parent.get(r);
    while (parent.get(k) !== r) { const n = parent.get(k); parent.set(k, r); k = n; }
    return r;
  };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };

  const pins = [], pinAt = new Map();
  /* `DEFS[c.type]` puede no existir: un esquema guardado con un tipo que
     se retiró de la app tiene que poder abrirse, analizarse y exportarse.
     Antes esto reventaba con «Cannot read properties of undefined» y se
     llevaba por delante el netlist y la exportación entera. La pieza se
     ignora en el análisis (no tiene patas que unir) pero sigue en
     `state.comps` para dibujarse y guardarse. */
  state.comps.forEach(c => {
    const def = DEFS[c.type];
    if (!def) return;
    (def.pins || []).forEach(pd => {
      const w = worldPin(c, pd);
      const pn = { ref: c.ref + '.' + pd.n, comp: c, name: pd.n, x: w.x, y: w.y, key: K(w) };
      pins.push(pn); pinAt.set(pn.key, pn); find(pn.key);
    });
  });

  state.comps.forEach(c => {
    const def = DEFS[c.type];
    if (!def || !def.internalPairs) return;
    def.internalPairs.forEach(([a, b]) => {
      const pa = def.pins.find(p => p.n === a);
      const pb = def.pins.find(p => p.n === b);
      if (!pa || !pb) return;
      union(K(worldPin(c, pa)), K(worldPin(c, pb)));
    });
  });

  state.wires.forEach(w => { const k0 = K(w.pts[0]); w.pts.forEach(p => union(K(p), k0)); });

  const ends = [];
  state.wires.forEach(w => [w.pts[0], w.pts[w.pts.length - 1]].forEach(e => ends.push({ w, e, key: K(e) })));
  ends.forEach(en => state.wires.forEach(o => {
    if (o !== en.w && segs(o).some(([a, b]) => onSeg(en.e, a, b, false))) union(en.key, K(o.pts[0]));
  }));
  pins.forEach(pn => state.wires.forEach(w => {
    if (segs(w).some(([a, b]) => onSeg(pn, a, b, false))) union(pn.key, K(w.pts[0]));
  }));

  const groups = new Map();
  const grp = r => { if (!groups.has(r)) groups.set(r, { pins: [], wires: [] }); return groups.get(r); };
  pins.forEach(pn => grp(find(pn.key)).pins.push(pn));
  state.wires.forEach(w => grp(find(K(w.pts[0]))).wires.push(w));

  const nets = [];
  groups.forEach(g => {
    const kind = g.pins.length >= 2 ? 'net' : g.pins.length === 1 ? 'stub' : 'floating';
    nets.push({ kind, id: null, color: null, pins: g.pins.map(p => p.ref), pinObjs: g.pins, wireIds: g.wires.map(w => w.id) });
  });
  let n = 0;
  nets.forEach(net => {
    if (net.kind === 'net') {
      net.id = 'N' + (++n);
      net.color = NET_COLORS[(n - 1) % NET_COLORS.length];
    }
  });
  /* Rol de cada red (alimentación + / masa − / señal). Lo comparte el
     traductor, que reparte los rieles y decide el color a partir de él. */
  const roleOf = (typeof window !== 'undefined' && window.WIREBOARD_NET_ROLES)
    ? window.WIREBOARD_NET_ROLES.classify({
        components: state.comps.map(c => ({ ref: c.ref, type: c.type })),
        nets: Object.fromEntries(nets.filter(net => net.kind === 'net').map(net => [net.id, net.pins]))
      })
    : {};
  nets.forEach(net => { net.role = net.kind === 'net' ? (roleOf[net.id] || 'signal') : null; });
  const pinNet = new Map(), wireNet = new Map();
  nets.forEach(net => { net.pins.forEach(r => pinNet.set(r, net)); net.wireIds.forEach(id => wireNet.set(id, net)); });

  /* ---------- Nodos del dibujo (los puntitos) ----------
     Un nodo es un punto donde confluyen MÁS DE DOS cables: o bien se
     juntan tres o más extremos, o bien un extremo muere sobre la malla
     de otro cable (una T, que también son tres ramas). Dos cables que se
     encuentran punta con punta son solo un recodo, y un cruce sin
     extremos no conecta nada: en ninguno de los dos se dibuja puntito.
     `seen` deja UN nodo por punto: antes se empujaba uno por cada
     extremo que confluía y el mismo nodo se pintaba tres o cuatro veces
     encima de sí mismo. */
  const junctions = [], dangling = [], seen = new Set();
  ends.forEach(en => {
    const others = ends.filter(o => o.w !== en.w && o.key === en.key).length;
    const others_w = state.wires.filter(o => o !== en.w);
    const interior = others_w.some(o => segs(o).some(([a, b]) => onSeg(en.e, a, b, true)));
    const touching = others_w.some(o => segs(o).some(([a, b]) => onSeg(en.e, a, b, false)));
    if ((interior || others >= 2) && !seen.has(en.key)) {
      seen.add(en.key);
      junctions.push({ p: en.e, wire: en.w });
    }
    if (!pinAt.has(en.key) && !touching) dangling.push({ wire: en.w, p: en.e });
  });

  const notes = [], add = (k, t) => notes.push({ k, t });
  const netOf = ref => pinNet.get(ref);
  if (!state.comps.length && !state.wires.length) add('info', 'Lienzo vacío. Elige <b>Batería</b> o <b>LED</b> arriba y colócalos en la cuadrícula.');
  nets.forEach(net => {
    if (net.kind === 'stub') add('warn', net.wireIds.length
      ? `Un cable sale de <b>${net.pins[0]}</b> pero no llega a otro pin.`
      : `<b>${net.pins[0]}</b> está sin conectar.`);
    if (net.kind === 'floating') add('warn', `El cable <b>${net.wireIds.join(', ')}</b> no toca ningún pin.`);
  });
  dangling.filter(d => wireNet.get(d.wire.id).kind === 'net')
    .forEach(d => add('warn', `El cable <b>${d.wire.id}</b> tiene un extremo suelto en (${d.p.x}, ${d.p.y}).`));

  const sources = state.comps.filter(c => c.type === 'battery' || c.type === 'vsource' || c.type === 'isource' || c.type === 'vsource_ac' || c.type === 'isource_ac');
  const leds = state.comps.filter(c => c.type === 'led');
  const ress = state.comps.filter(c => c.type === 'resistor');
  const trans = state.comps.filter(c => TRANS_TYPES.indexOf(c.type) >= 0);
  sources.forEach(s => {
    const p = netOf(s.ref + '.+'), m = netOf(s.ref + '.-');
    if (p === m) add('err', `<b>${s.ref}</b>: el + y el − están en la misma red. Eso es un cortocircuito.`);
  });
  ress.forEach(r => {
    if (netOf(r.ref + '.1') === netOf(r.ref + '.2'))
      add('warn', `<b>${r.ref}</b>: sus dos patas están en la misma red, así que no hace nada (está en corto).`);
  });
  trans.forEach(t => {
    const nb = netOf(t.ref + '.B'), nc = netOf(t.ref + '.C'), ne = netOf(t.ref + '.E');
    if (nc && ne && nc === ne) add('err', `<b>${t.ref}</b>: colector y emisor en la misma red. El transistor queda puenteado.`);
    if (nb && nc && nb === nc) add('warn', `<b>${t.ref}</b>: base y colector en la misma red.`);
    if (nb && ne && nb === ne) add('warn', `<b>${t.ref}</b>: base y emisor en la misma red.`);
  });
  const reach = start => {
    const seen = new Set([start]), q = [start];
    while (q.length) {
      const cur0 = q.pop();
      ress.forEach(r => {
        const x = netOf(r.ref + '.1'), y = netOf(r.ref + '.2');
        if (x === cur0 && !seen.has(y)) { seen.add(y); q.push(y); }
        if (y === cur0 && !seen.has(x)) { seen.add(x); q.push(x); }
      });
    }
    return seen;
  };
  let noResistor = false;
  leds.forEach(d => {
    const a = netOf(d.ref + '.A'), k = netOf(d.ref + '.K');
    if (a === k) { add('err', `<b>${d.ref}</b>: ánodo y cátodo en la misma red. El LED está en corto y no enciende.`); return; }
    sources.forEach(b => {
      const p = netOf(b.ref + '.+'), m = netOf(b.ref + '.-');
      if (p === m) return;
      const rp = reach(p), rm = reach(m);
      if (rp.has(a) && rm.has(k)) {
        if (a === p && k === m) {
          add('ok', `<b>${d.ref}</b> está en directa: ${b.ref}.+ → ${d.ref}.A → ${d.ref}.K → ${b.ref}.−`);
          noResistor = true;
        } else add('ok', `<b>${d.ref}</b> está en directa y hay una resistencia limitando la corriente. Circuito cerrado.`);
      } else if (rm.has(a) && rp.has(k)) add('warn', `<b>${d.ref}</b> está en inversa (ánodo hacia el −): no encenderá.`);
    });
  });
  if (noResistor) add('info', 'Este LED está directo a la fuente: en la vida real se quema. Agrega una resistencia en serie.');

  return { pins, nets, pinNet, wireNet, junctions, dangling, notes };
}

export function buildNetlist() {
  return {
    /* Los símbolos de REFERENCIA (la tierra) no son componentes
       eléctricos: no entran en el netlist. Si entrasen, el traductor los
       reclamaría como «componente no colocado en la protoboard», porque
       no están en su tabla `COMPONENT_SPECS` y no sabe dónde ponerlos.
       Se quedan en `state.comps` para dibujarse, guardarse y exportarse. */
    components: state.comps.filter(c => {
      const def = DEFS[c.type];
      return def && !def.decorative;
    }).map(c => {
      const def = DEFS[c.type];
      const entry = {
        ref: c.ref, type: c.type,
        pins: Object.fromEntries((def.pins || []).map(p => [p.n, (state.A.pinNet.get(c.ref + '.' + p.n) || {}).id || null]))
      };
      if (c.pinout) entry.pinout = [...c.pinout];
      if (c.subtype) entry.subtype = c.subtype;
      if (c.package) entry.package = c.package;
      if (c.bands) entry.bands = { d1: c.bands.d1, d2: c.bands.d2, mult: c.bands.mult, tol: c.bands.tol };
      /* El color viaja con el componente: es la codificación visual del
         LED (y en el medidor de desfase, el rango que representa). */
      if (c.color) entry.color = c.color;
      return entry;
    }),
    nets: Object.fromEntries(state.A.nets.filter(n => n.kind === 'net').map(n => [n.id, n.pins]))
  };
}

export function buildDrawing() {
  return {
    grid: { unit: 'celda', cols: COLS, rows: ROWS },
    components: state.comps.map(c => ({ ref: c.ref, x: c.x, y: c.y, rotation: c.rot * 90 })),
    wires: state.wires.map(w => ({ id: w.id, net: (state.A.wireNet.get(w.id) || {}).id || null, points: w.pts.map(p => [p.x, p.y]) }))
  };
}
