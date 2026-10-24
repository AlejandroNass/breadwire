/* ============================================================
   breadwire · cables apoyados en la placa (vista 3D)
   ------------------------------------------------------------
   Un cable de puente no vuela de punta a punta: se apoya en la
   cara de la placa y sólo se levanta en el tramo donde le
   estorba otro cable. El salto es local — sube, pasa por encima
   y vuelve a bajar en cuanto lo deja atrás.

   Los cables que recorren el mismo tramo tampoco se apilan en
   altura: se abren de lado, como al montar de verdad.

   Todo se decide por ARISTAS (el tramo entre dos huecos), no por
   la dirección media en un punto: dos cables que comparten una
   arista van juntos —aunque uno siga de largo y el otro doble—,
   y sólo hay cruce de verdad cuando no comparten ninguna.

   Aquí está sólo la matemática: rutas en planta, desvío lateral,
   cruces y perfil de alturas. No depende de three.js ni del DOM,
   así que se puede probar con Node.
   ============================================================ */

/* ---------- Sección del cable ---------- */
export const SIDE_STEP = 0.75;   /* separación lateral entre cables que van juntos */
export const SIDE_FADE = 0.5;    /* el desvío se apaga justo antes de la punta */
export const HOP_NEAR  = 0.75;   /* el salto ya está a tope a esta distancia */
export const HOP_FAR   = 1.9;    /* …y se apaga del todo a esta otra */
export const SAME_DIR  = 0.9;    /* coseno desde el que dos tramos van en el mismo sentido */
export const SAMPLE    = 0.6;    /* paso con que se muestrea la ruta */
export const END_FADE  = 1.5;    /* largo del codo que entra en el hueco */
export const MAX_LEVEL = 4;      /* tope de apilado: 4 diámetros y ni uno más */
export const TOUCH     = 0.98;   /* se repasa todo lo que se acerque a un diámetro */

/* ---------- Plano (XZ) ---------- */

function dist2d(a, b) { return Math.hypot(b.x - a.x, b.z - a.z); }

/* Cruce de dos segmentos en planta. Devuelve el punto o null.
   Los extremos no cuentan: dos cables que se juntan en el mismo
   hueco se tocan, no se cruzan. */
export function segCrossXZ(a1, a2, b1, b2) {
  const r1x = a2.x - a1.x, r1z = a2.z - a1.z;
  const r2x = b2.x - b1.x, r2z = b2.z - b1.z;
  const den = r1x * r2z - r1z * r2x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((b1.x - a1.x) * r2z - (b1.z - a1.z) * r2x) / den;
  const u = ((b1.x - a1.x) * r1z - (b1.z - a1.z) * r1x) / den;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null;
  return { x: a1.x + r1x * t, z: a1.z + r1z * t };
}

/* Clave de la arista entre dos celdas, sin importar el sentido. */
function edgeKey(a, b) { return a < b ? a + '~' + b : b + '~' + a; }

/* Aristas que recorre una ruta: [{key, k, dx, dz}]. */
function routeEdges(R) {
  const out = [];
  for (let k = 0; k < R.length - 1; k++) {
    const a = R[k], b = R[k + 1];
    if (!a.cell || !b.cell) continue;
    const n = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    out.push({ key: edgeKey(a.cell, b.cell), k, dx: (b.x - a.x) / n, dz: (b.z - a.z) / n });
  }
  return out;
}

/* Perpendicular de una dirección, con el signo fijado por el sentido
   de avance. Así dos cables que recorren el mismo tramo en sentidos
   opuestos se abren hacia el MISMO lado y no se cruzan. */
function perpOf(dx, dz) {
  let px = -dz, pz = dx;
  if (dx < 0 || (Math.abs(dx) < 1e-9 && dz < 0)) { px = -px; pz = -pz; }
  return { px, pz };
}

function cumLength(route) {
  const cum = [0];
  for (let k = 1; k < route.length; k++) cum.push(cum[k - 1] + dist2d(route[k - 1], route[k]));
  return cum;
}

/* ---------- 1 · Desvío lateral ----------
   Los cables que comparten arista van por el mismo carril del hueco:
   se reparten a los lados en vez de subirse uno encima de otro.
   Devuelve rutas nuevas en planta (mismos `cell`). */
export function spreadRoutes(routes) {
  const edges = routes.map(routeEdges);
  const users = new Map();                       /* arista -> [{i, e}] */
  edges.forEach((es, i) => es.forEach(e => {
    let l = users.get(e.key);
    if (!l) users.set(e.key, l = []);
    l.push({ i, e });
  }));
  /* Desvío de cada ARISTA (vector, no número: dos cables que recorren el
     mismo tramo en sentidos opuestos tienen que abrirse al mismo lado). */
  const off = routes.map(R => R.map(() => null));
  users.forEach(list => {
    if (list.length < 2) return;
    const groups = [];
    list.forEach(u => {
      let g = groups.find(g => Math.abs(g.dx * u.e.dx + g.dz * u.e.dz) >= SAME_DIR);
      if (!g) { g = { dx: u.e.dx, dz: u.e.dz, items: [] }; groups.push(g); }
      g.items.push(u);
    });
    groups.forEach(g => {
      const items = g.items.slice().sort((a, b) => a.i - b.i);
      const n = items.length;
      if (n < 2) return;
      items.forEach((u, l) => {
        const v = SIDE_STEP * (l - (n - 1) / 2);
        const { px, pz } = perpOf(u.e.dx, u.e.dz);
        off[u.i][u.e.k] = { x: px * v, z: pz * v };
      });
    });
  });
  /* El desvío de una arista llega entero a sus dos puntas; sólo se mezcla
     donde dos aristas distintas piden cosas distintas (un codo). */
  return routes.map((R, i) => {
    const cum = cumLength(R);
    const total = cum[cum.length - 1] || 1e-6;
    const fade = k => Math.max(0, Math.min(1, cum[k] / SIDE_FADE, (total - cum[k]) / SIDE_FADE));
    const last = R.length - 1;
    return R.map((p, k) => {
      const a = k > 0 ? off[i][k - 1] : null;
      const b = k < last ? off[i][k] : null;
      let v;
      if (a && b) v = (Math.hypot(a.x - b.x, a.z - b.z) < 0.02) ? a : { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      else v = a || b;
      if (!v) return { ...p };
      const f = fade(k);
      if (!f) return { ...p };
      return { x: p.x + v.x * f, z: p.z + v.z * f, cell: p.cell };
    });
  });
}

/* ---------- 2 · Saltos ----------
   Devuelve, por ruta, los puntos donde ese cable tiene que levantarse.
   `level` 0 es el suelo; cada nivel sube el cable un diámetro más.
   Nunca saltan los dos: salta el de índice mayor.
   Si se le pasan las opciones del perfil, además repasa el resultado:
   cualquier sitio donde dos cables apoyados se pisen de verdad recibe
   un salto extra. */
export function hopPoints(routes, opts) {
  const hops = routes.map(() => []);
  const at = new Map();                          /* celda -> [{i,k,interior,edges}] */
  routes.forEach((R, i) => {
    const touch = R.map(() => []);
    routeEdges(R).forEach(e => { touch[e.k].push(e.key); touch[e.k + 1].push(e.key); });
    R.forEach((p, k) => {
      if (!p.cell) return;
      let l = at.get(p.cell);
      if (!l) at.set(p.cell, l = []);
      l.push({ i, k, interior: k > 0 && k < R.length - 1, edges: touch[k] });
    });
  });
  at.forEach(list => {
    /* Sólo estorba quien PASA por encima del hueco: quien termina ahí
       mete la punta y no le quita el sitio a nadie. */
    const pass = list.filter(e => e.interior);
    if (pass.length < 2) return;
    pass.sort((a, b) => a.i - b.i);
    const layers = [];                           /* capas de cables que van juntos */
    pass.forEach(e => {
      /* Si comparte alguna arista con una capa ya puesta, va en esa capa. */
      let l = layers.findIndex(L => L.edges.some(k => e.edges.indexOf(k) >= 0));
      if (l < 0) { layers.push({ edges: e.edges.slice() }); l = layers.length - 1; }
      else e.edges.forEach(k => { if (layers[l].edges.indexOf(k) < 0) layers[l].edges.push(k); });
      if (l === 0) return;                       /* éste va por el suelo */
      hops[e.i].push({ x: routes[e.i][e.k].x, z: routes[e.i][e.k].z, level: l });
    });
  });
  /* Cruces que aparecen por el propio desvío lateral. Se descartan antes
     los pares cuyos rectángulos ni se tocan: con 60 cables eso es casi
     todo el trabajo. */
  const boxes = routes.map(R => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    R.forEach(p => {
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.z < z0) z0 = p.z;
      if (p.z > z1) z1 = p.z;
    });
    return { x0, x1, z0, z1 };
  });
  for (let i = 0; i < routes.length; i++) {
    for (let j = i + 1; j < routes.length; j++) {
      const A = boxes[i], B = boxes[j];
      if (A.x1 < B.x0 || B.x1 < A.x0 || A.z1 < B.z0 || B.z1 < A.z0) continue;
      const R1 = routes[i], R2 = routes[j];
      for (let a = 1; a < R1.length; a++) {
        for (let b = 1; b < R2.length; b++) {
          const p = segCrossXZ(R1[a - 1], R1[a], R2[b - 1], R2[b]);
          if (p) hops[j].push({ x: p.x, z: p.z, level: 1 });
        }
      }
    }
  }
  const out = fixLevels(hops.map(mergeHops));
  return opts ? relaxOverlaps(routes, out, opts) : out;
}

/* Saltos muy juntos son el mismo salto: se queda el más alto. */
function mergeHops(list) {
  const out = [];
  list.forEach(h => {
    const near = out.find(o => Math.hypot(o.x - h.x, o.z - h.z) < 1.2);
    if (!near) out.push({ ...h });
    else if (h.level > near.level) near.level = h.level;
  });
  return out;
}

/* Dos cables que saltan en el mismo sitio no pueden hacerlo a la misma
   altura: el de índice mayor sube un nivel más. Si no, se quedarían uno
   dentro del otro justo donde querían esquivarse. */
function fixLevels(hops) {
  const spots = [];
  hops.forEach((list, i) => list.forEach(h => {
    let s = spots.find(s => Math.hypot(s.x - h.x, s.z - h.z) < 1.4);
    if (!s) spots.push(s = { x: h.x, z: h.z, items: [] });
    s.items.push({ i, h });
  }));
  spots.forEach(s => {
    if (s.items.length < 2) return;
    s.items.sort((a, b) => a.i - b.i);
    s.items.forEach((it, k) => { it.h.level = Math.max(it.h.level, Math.min(MAX_LEVEL, k + 1)); });
  });
  return hops;
}

/* Repaso final: donde dos cables APOYADOS se pisan de verdad —porque el
   desvío lateral no llegó a separarlos— el de índice mayor se levanta.
   Se mira sobre la geometría ya resuelta, así que no queda nada al azar:
   si sigue habiendo un pisotón, es que falta un salto. */
function relaxOverlaps(routes, hops, opts) {
  const radius = Math.max(0.05, opts.radius || 0.36);
  const clear = (opts.clear === undefined) ? 0.45 : opts.clear;
  const baseY = opts.baseY || 0;
  const gap = 2 * radius * (opts.overlap === undefined ? TOUCH : opts.overlap);
  const rise = 2 * radius + clear;
  const bucket = (x, z) => Math.round(x / 2) + ',' + Math.round(z / 2);
  for (let pass = 0; pass < 3; pass++) {
    /* Índice de los saltos ya puestos, para no recorrer la lista entera
       cada vez que hay que subir uno. */
    const hopIdx = hops.map(list => {
      const m = new Map();
      list.forEach(h => m.set(bucket(h.x, h.z), h));
      return m;
    });
    const raise = (j, x, z, level) => {
      const m = hopIdx[j], k = bucket(x, z);
      const cur = m.get(k);
      if (cur) {
        if (cur.level >= level) return false;
        cur.level = level;
      } else {
        const h = { x, z, level };
        m.set(k, h);
        hops[j].push(h);
      }
      return true;
    };
    const paths = routes.map((R, i) => surfacePath(R, { ...opts, hops: hops[i] }));
    const pts = [];
    paths.forEach((P, i) => {
      const a0 = P[0], b0 = P[P.length - 1];
      P.forEach(p => {
        if (Math.hypot(p.x - a0.x, p.z - a0.z) < 2.0) return;  /* codo del hueco */
        if (Math.hypot(p.x - b0.x, p.z - b0.z) < 2.0) return;
        pts.push({ i, x: p.x, y: p.y, z: p.z, k: bucket(p.x, p.z) });
      });
    });
    const grid = new Map();
    pts.forEach((p, idx) => {
      let l = grid.get(p.k);
      if (!l) grid.set(p.k, l = []);
      l.push(idx);
    });
    let added = 0;
    pts.forEach((p, idx) => {
      const c = p.k.split(',').map(Number);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const list = grid.get((c[0] + ox) + ',' + (c[1] + oz));
          if (!list) continue;
          list.forEach(jdx => {
            if (jdx <= idx) return;
            const q = pts[jdx];
            if (q.i === p.i) return;
            if (Math.hypot(q.x - p.x, q.z - p.z, q.y - p.y) >= gap) return;
            /* Se levanta el de índice mayor, justo lo necesario para
               pasar por encima del otro. */
            const j = Math.max(p.i, q.i);
            const low = (j === p.i) ? q : p;
            const at = (j === p.i) ? p : q;
            const level = Math.max(1, Math.min(MAX_LEVEL, Math.ceil((low.y - baseY + gap) / rise)));
            if (raise(j, at.x, at.z, level)) added++;
          });
        }
      }
    });
    if (!added) break;
    const fixed = fixLevels(hops.map(mergeHops));
    hops.length = 0;
    fixed.forEach(h => hops.push(h));
  }
  return hops;
}

/* ¿La ruta en planta entra en la caja? (cuerpos de componentes) */
export function routeHitsBox(route, box) {
  for (let k = 1; k < route.length; k++) {
    const a = route[k - 1], b = route[k];
    const n = Math.max(2, Math.ceil(dist2d(a, b) / 0.4));
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1) return true;
    }
  }
  return false;
}

/* ---------- 3 · Perfil ----------
   Convierte una ruta en planta en la lista de puntos (x,y,z) que
   sigue el tubo: suelo, saltos y los dos codos de las puntas. */
export function surfacePath(route, opts) {
  const o = opts || {};
  const baseY = o.baseY || 0;
  const fromY = (o.fromY === undefined) ? baseY : o.fromY;
  const toY   = (o.toY === undefined) ? baseY : o.toY;
  const radius = Math.max(0.05, o.radius || 0.36);
  const clear = (o.clear === undefined) ? 0.45 : o.clear;
  const step = o.step || SAMPLE;
  const hops = o.hops || [];
  if (!route || route.length < 2) return [];

  const cum = cumLength(route);
  const total = cum[cum.length - 1] || 1e-6;
  const rise = 2 * radius + clear;

  /* Codos: cuanto más alto llega la punta, más largo es el codo. */
  const fadeIn  = Math.min(Math.max(END_FADE, Math.abs(fromY - baseY) * 1.5), total * 0.45);
  const fadeOut = Math.min(Math.max(END_FADE, Math.abs(toY - baseY) * 1.5), total * 0.45);
  const smooth = u => u * u * (3 - 2 * u);

  const out = [];
  for (let k = 1; k < route.length; k++) {
    const a = route[k - 1], b = route[k];
    const seg = dist2d(a, b);
    const n = Math.max(1, Math.ceil(seg / step));
    for (let s = 0; s < n; s++) {
      const t = s / n;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, s: cum[k - 1] + seg * t });
    }
  }
  const last = route[route.length - 1];
  out.push({ x: last.x, z: last.z, s: total });

  return out.map(p => {
    let y = baseY;
    hops.forEach(h => {
      let d, hy;
      if (h.x0 !== undefined) {                    /* una caja entera */
        const dx = Math.max(h.x0 - p.x, 0, p.x - h.x1);
        const dz = Math.max(h.z0 - p.z, 0, p.z - h.z1);
        d = Math.hypot(dx, dz);
        hy = baseY + h.h;
      } else {                                     /* un punto */
        d = Math.hypot(p.x - h.x, p.z - h.z);
        hy = baseY + (h.level || 1) * rise;
      }
      if (d >= HOP_FAR) return;
      const k = d <= HOP_NEAR ? 1
        : 0.5 * (1 + Math.cos(Math.PI * (d - HOP_NEAR) / (HOP_FAR - HOP_NEAR)));
      const cand = baseY + (hy - baseY) * k;
      if (cand > y) y = cand;
    });
    /* Codos de las puntas: entra y sale por el hueco. */
    y += (fromY - baseY) * (1 - smooth(Math.min(1, p.s / fadeIn)));
    y += (toY - baseY) * (1 - smooth(Math.min(1, (total - p.s) / fadeOut)));
    return { x: p.x, y, z: p.z };
  });
}
