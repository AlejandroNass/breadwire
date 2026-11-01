// @ts-check
/* ============================================================
   Circuitos · Laplace, polos y ceros (V5.12)
   ------------------------------------------------------------
   En régimen permanente senoidal se trabaja con fasores y con s = jω. La
   transformada de Laplace es lo mismo pero con s = σ + jω, y entonces la
   función de transferencia H(s) = N(s)/D(s) dice MUCHO más que su valor
   en el eje imaginario:

     · las **raíces de D(s)** son los polos: dónde se rompe la respuesta;
     · las **raíces de N(s)** son los ceros: dónde se anula;
     · el sistema es **estable** si TODOS los polos tienen parte real
       negativa —si alguno cae en el semiplano derecho, la respuesta
       crece sola—;
     · y **H(jω) es el fasor**: la misma función, evaluada en el eje
       imaginario. Por eso el diagrama de Bode es el módulo y la fase de
       H(jω), y por eso la resonancia se ve como un polo cerca del eje.

   Los polinomios se escriben con los coeficientes de mayor a menor grado,
   como en MATLAB: [1, 3, 2] es s² + 3s + 2.

   Puro: sin DOM.
   ============================================================ */

/* ---------- aritmética compleja mínima, local ---------- */
const cx = (re = 0, im = 0) => ({ re, im });
const sum = (a, b) => cx(a.re + b.re, a.im + b.im);
const prod = (a, b) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const div = (a, b) => {
  const d = b.re * b.re + b.im * b.im;
  if (d === 0) return cx(Infinity, Infinity);
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
const abs = a => Math.hypot(a.re, a.im);

/* Valor del polinomio en un punto, por Horner. */
export function evaluarPolinomio(coef, s) {
  let v = cx(0, 0);
  for (const c of coef) v = sum(prod(v, s), cx(c, 0));
  return v;
}

/* Raíces de un polinomio de coeficientes reales por el método de
   Durand-Kerner: se parte de n puntos en una circunferencia y se itera
   hasta que cada raíz deja de moverse. Para los grados que se manejan
   aquí (2 a 6) converge en decenas de iteraciones y no necesita derivadas
   ni valores iniciales buenos. */
export function raices(coef) {
  const a = (coef || []).filter(c => Number.isFinite(c));
  if (a.length < 2) return [];
  /* Se quitan los coeficientes nulos de delante: el grado es el del
     primer término no nulo. */
  let k = 0;
  while (k < a.length - 1 && a[k] === 0) k++;
  const c = a.slice(k);
  const n = c.length - 1;
  if (n < 1) return [];
  const monico = c.map(x => x / c[0]);

  let z = [];
  for (let i = 0; i < n; i++) {
    const ang = (2 * Math.PI * i) / n + 0.4;
    z.push(cx(0.4 + 0.9 * Math.cos(ang), 0.9 * Math.sin(ang)));
  }

  for (let iter = 0; iter < 500; iter++) {
    let movimiento = 0;
    for (let i = 0; i < n; i++) {
      let den = cx(1, 0);
      for (let j = 0; j < n; j++) if (j !== i) den = prod(den, sum(z[i], cx(-z[j].re, -z[j].im)));
      const num = evaluarPolinomio(monico, z[i]);
      const paso = div(num, den);
      z[i] = sum(z[i], cx(-paso.re, -paso.im));
      movimiento = Math.max(movimiento, abs(paso));
    }
    if (movimiento < 1e-14) break;
  }
  /* Ordenadas por parte real y luego imaginaria: así la salida es estable
     y comparable en las pruebas. */
  return z.sort((p, q) => (Math.abs(p.re - q.re) > 1e-9 ? p.re - q.re : p.im - q.im));
}

/* Los polos y los ceros de H(s) = num/den. */
export function polosYCeros(num, den) {
  const polos = raices(den);
  const ceros = raices(num);
  return { polos, ceros };
}

/* Estable: todos los polos con parte real NEGATIVA. Un polo en el eje
   imaginario no es estable (oscila sin parar); se llama marginal y aquí
   se cuenta como no estable, que es lo conservador. */
export function esEstable(polos) {
  return (polos || []).every(p => p.re < -1e-12);
}

/* Margen de estabilidad: la distancia del polo más cercano al eje
   imaginario. Positiva = estable; negativa = hay un polo a la derecha. */
export function margen(polos) {
  if (!polos || !polos.length) return Infinity;
  return -Math.max(...polos.map(p => p.re));
}

/* H(jω): la relación con el fasor. Es la misma función evaluada en el eje
   imaginario, y es lo que dibuja el Bode. */
export function respuestaEnFrecuencia(num, den, omega) {
  const s = cx(0, Number(omega) || 0);
  const n = evaluarPolinomio(num, s);
  const d = evaluarPolinomio(den, s);
  if (abs(d) === 0) return cx(Infinity, Infinity);
  return div(n, d);
}

/* Clasificación del amortiguamiento de un segundo orden
   den = a·s² + b·s + c, por el discriminante. */
export function amortiguamiento(den) {
  const a = Number(den[0]) || 0, b = Number(den[1]) || 0, c = Number(den[2]) || 0;
  if (!(a > 0)) return 'noEsSegundoOrden';
  const disc = b * b - 4 * a * c;
  const zeta = b / (2 * Math.sqrt(a * c));
  const tipo = disc > 1e-12 ? 'sobreamortiguado' : disc < -1e-12 ? 'subamortiguado' : 'critico';
  return tipo + ' (ζ = ' + zeta.toFixed(3) + ')';
}

/* ============================================================
   Filtros (V5.13)
   ------------------------------------------------------------
   Ocho plantillas de las de clase, cada una con su función de
   transferencia y sus componentes. El corte se busca **numéricamente**
   —donde el módulo cae 3 dB por debajo de su máximo— y se comprueba
   contra la fórmula cerrada de cada una; eso es lo que hace que la
   búsqueda valga algo.

   Las ocho:
     1. paso bajo RC          1 / (1 + sRC)
     2. paso alto RC          sRC / (1 + sRC)
     3. paso bajo RL          R / (R + sL)
     4. paso alto RL          sL / (R + sL)
     5. paso banda RLC serie  sRC / (s²LC + sRC + 1)
     6. rechazo RLC serie     (s²LC + 1) / (s²LC + sRC + 1)
     7. paso bajo RC doble    1 / ((1 + sR₁C₁)(1 + sR₂C₂))
     8. paso alto RC doble    s²R₁C₁R₂C₂ / ((1 + sR₁C₁)(1 + sR₂C₂))
   ============================================================ */

/* Las ocho plantillas. `num` y `den` son funciones de los parámetros, que
   se devuelven en coeficientes de mayor a menor grado. */
export const PLANTILLAS = [
  {
    id: 'pb-rc', nombre: 'Paso bajo RC',
    params: { r: 1000, c: 1e-6 },
    num: () => [1],
    den: p => [p.r * p.c, 1]
  },
  {
    id: 'pa-rc', nombre: 'Paso alto RC',
    params: { r: 1000, c: 1e-6 },
    num: p => [p.r * p.c, 0],
    den: p => [p.r * p.c, 1]
  },
  {
    id: 'pb-rl', nombre: 'Paso bajo RL',
    params: { r: 1000, l: 10e-3 },
    num: p => [p.r],
    den: p => [p.l, p.r]
  },
  {
    id: 'pa-rl', nombre: 'Paso alto RL',
    params: { r: 1000, l: 10e-3 },
    num: p => [p.l, 0],
    den: p => [p.l, p.r]
  },
  {
    id: 'pb-banda', nombre: 'Paso banda RLC serie',
    params: { r: 20, l: 10e-3, c: 1e-6 },
    num: p => [p.r * p.c, 0],
    den: p => [p.l * p.c, p.r * p.c, 1]
  },
  {
    id: 'rechazo', nombre: 'Rechazo RLC serie',
    params: { r: 20, l: 10e-3, c: 1e-6 },
    num: p => [p.l * p.c, 0, 1],
    den: p => [p.l * p.c, p.r * p.c, 1]
  },
  {
    id: 'pb-rc2', nombre: 'Paso bajo RC doble',
    params: { r1: 1000, c1: 1e-6, r2: 1000, c2: 1e-6 },
    num: () => [1],
    den: p => [p.r1 * p.c1 * p.r2 * p.c2, p.r1 * p.c1 + p.r2 * p.c2, 1]
  },
  {
    id: 'pa-rc2', nombre: 'Paso alto RC doble',
    params: { r1: 1000, c1: 1e-6, r2: 1000, c2: 1e-6 },
    num: p => [p.r1 * p.c1 * p.r2 * p.c2, 0, 0],
    den: p => [p.r1 * p.c1 * p.r2 * p.c2, p.r1 * p.c1 + p.r2 * p.c2, 1]
  }
];

/* Módulo de H(jω). */
export function moduloEn(num, den, omega) {
  return abs(respuestaEnFrecuencia(num, den, omega));
}

/* Frecuencias donde el módulo cae 3 dB por debajo del máximo. Se busca
   barriendo en escala logarítmica y afinando por bisección: sirve para
   cualquier plantilla sin escribir una fórmula por cada una. Devuelve
   los Hz, de menor a mayor. */
export function cortes3dB(num, den, opts = {}) {
  const desde = Number(opts.desde) || 0.1;
  const hasta = Number(opts.hasta) || 1e7;
  const N = Number(opts.puntos) || 6000;
  const f = [], m = [];
  for (let k = 0; k < N; k++) {
    const fk = desde * Math.pow(hasta / desde, k / (N - 1));
    f.push(fk); m.push(moduloEn(num, den, 2 * Math.PI * fk));
  }
  const tope = Math.max(...m);
  if (!(tope > 0) || !isFinite(tope)) return [];
  const nivel = tope / Math.SQRT2;
  const salida = [];
  for (let k = 1; k < N; k++) {
    const a = m[k - 1] - nivel, b = m[k] - nivel;
    if ((a > 0) !== (b > 0)) {
      /* Bisección en log(f) entre f[k-1] y f[k]. */
      let lo = Math.log10(f[k - 1]), hi = Math.log10(f[k]);
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        const v = moduloEn(num, den, 2 * Math.PI * Math.pow(10, mid)) - nivel;
        if ((v > 0) === (a > 0)) lo = mid; else hi = mid;
      }
      salida.push(Math.pow(10, (lo + hi) / 2));
    }
  }
  return salida;
}

/* Ancho de banda: la distancia entre los dos cortes de −3 dB. Un paso
   bajo o un paso alto tienen uno solo, así que devuelve 0. */
export function anchoDeBanda(num, den, opts = {}) {
  const c = cortes3dB(num, den, opts);
  return c.length >= 2 ? c[c.length - 1] - c[0] : 0;
}

/* Frecuencia de resonancia: donde el módulo es máximo. */
export function resonancia(num, den, opts = {}) {
  const desde = Number(opts.desde) || 0.1;
  const hasta = Number(opts.hasta) || 1e7;
  const N = Number(opts.puntos) || 6000;
  let mejor = desde, alto = -1;
  for (let k = 0; k < N; k++) {
    const fk = desde * Math.pow(hasta / desde, k / (N - 1));
    const v = moduloEn(num, den, 2 * Math.PI * fk);
    if (v > alto) { alto = v; mejor = fk; }
  }
  return { f: mejor, modulo: alto };
}

/* La plantilla por su id, con los coeficientes ya hechos. */
export function plantilla(id, params) {
  const p = PLANTILLAS.find(x => x.id === id);
  if (!p) return null;
  const par = Object.assign({}, p.params, params || {});
  return { ...p, params: par, num: p.num(par), den: p.den(par) };
}
