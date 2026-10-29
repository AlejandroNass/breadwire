// @ts-check
/* ============================================================
   Circuitos · números complejos
   ------------------------------------------------------------
   Lo justo para el análisis fasorial: un complejo es { re, im } y
   todas las operaciones devuelven uno nuevo (nada se modifica en su
   sitio). Los ángulos que ve el usuario van en GRADOS; por dentro,
   radianes.

   Puro: sin DOM. Se prueba suelto.
   ============================================================ */

export const C = (re = 0, im = 0) => ({ re, im });
export const ZERO = C(0, 0);
export const ONE = C(1, 0);
export const J = C(0, 1);

export const add = (a, b) => C(a.re + b.re, a.im + b.im);
export const sub = (a, b) => C(a.re - b.re, a.im - b.im);
export const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const scale = (a, k) => C(a.re * k, a.im * k);
export const neg = a => C(-a.re, -a.im);
export const conj = a => C(a.re, -a.im);
export const abs = a => Math.hypot(a.re, a.im);
export const isZero = (a, eps = 0) => Math.abs(a.re) <= eps && Math.abs(a.im) <= eps;

export function div(a, b) {
  const d = b.re * b.re + b.im * b.im;
  if (d === 0) return C(a.re === 0 && a.im === 0 ? NaN : Infinity, NaN);
  return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
}
export const inv = a => div(ONE, a);

/* Ángulo en grados, en (−180, 180]. */
export function argDeg(a) {
  if (a.re === 0 && a.im === 0) return 0;
  const d = Math.atan2(a.im, a.re) * 180 / Math.PI;
  return d <= -180 ? d + 360 : d;
}

/* Magnitud y ángulo (grados) → complejo. */
export function polar(mag, deg) {
  const r = (Number(deg) || 0) * Math.PI / 180;
  return C(mag * Math.cos(r), mag * Math.sin(r));
}

export function pow(a, n) {
  if (Number.isInteger(n) && n >= 0 && n <= 64) {
    let out = ONE;
    for (let i = 0; i < n; i++) out = mul(out, a);
    return out;
  }
  const m = Math.pow(abs(a), n);
  const t = Math.atan2(a.im, a.re) * n;
  return C(m * Math.cos(t), m * Math.sin(t));
}

export function sqrt(a) {
  const m = Math.sqrt(abs(a));
  const t = Math.atan2(a.im, a.re) / 2;
  return C(m * Math.cos(t), m * Math.sin(t));
}

/* Paralelo de impedancias: 1 / (1/Z1 + 1/Z2 + …). */
export function parallel(...zs) {
  let y = ZERO;
  for (const z of zs) {
    if (isZero(z)) return ZERO;          // un cortocircuito se lo lleva todo
    y = add(y, inv(z));
  }
  return isZero(y) ? C(Infinity, 0) : inv(y);
}

/* ------------------------------------------------------------
   Formato
   ------------------------------------------------------------ */

/* Cifras significativas sin ceros de más y con prefijo SI. */
const PREFIX = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];

export function num(x, digits = 4) {
  if (!isFinite(x)) return x > 0 ? '∞' : x < 0 ? '−∞' : '—';
  if (x === 0) return '0';
  const s = Number(x.toPrecision(digits));
  const out = Math.abs(s) >= 1e6 || Math.abs(s) < 1e-4 ? s.toExponential(digits - 1) : String(s);
  return out.replace('-', '−');
}

export function si(x, unit = '', digits = 4) {
  if (!isFinite(x)) return num(x) + (unit ? ' ' + unit : '');
  const a = Math.abs(x);
  if (a === 0) return '0' + (unit ? ' ' + unit : '');
  for (const [k, p] of PREFIX) {
    if (a >= k * 0.9995) return (num(x / k, digits) + ' ' + p + unit).trim();
  }
  return (num(x, digits) + ' ' + unit).trim();
}

/* Quita el ruido numérico: una parte mil millones de veces menor que
   la magnitud es un cero (2.97e-15° es 0°, 5.7e-14 var es 0 var). */
export function clean(z, rel = 1e-9) {
  const m = abs(z);
  if (!(m > 0) || !isFinite(m)) return z;
  return C(Math.abs(z.re) < rel * m ? 0 : z.re, Math.abs(z.im) < rel * m ? 0 : z.im);
}

/* «12.5 ∠ −36.87° V» */
export function fmtPolar(z, unit = '', digits = 4) {
  if (!isFinite(z.re) || !isFinite(z.im)) return '∞';
  z = clean(z);
  const m = abs(z);
  if (m === 0) return '0' + (unit ? ' ' + unit : '');
  return si(m, unit, digits) + ' ∠ ' + num(argDeg(z), digits) + '°';
}

/* «10 − j7.5 Ω» */
export function fmtRect(z, unit = '', digits = 4) {
  if (!isFinite(z.re) || !isFinite(z.im)) return '∞';
  z = clean(z);
  const re = Math.abs(z.re) < 1e-12 * (abs(z) || 1) ? 0 : z.re;
  const im = Math.abs(z.im) < 1e-12 * (abs(z) || 1) ? 0 : z.im;
  if (im === 0) return si(re, unit, digits);
  const mag = Math.max(Math.abs(re), Math.abs(im));
  let k = 1, p = '';
  for (const [kk, pp] of PREFIX) { if (mag >= kk * 0.9995) { k = kk; p = pp; break; } }
  const r = re === 0 ? '' : num(re / k, digits);
  const sign = im < 0 ? '−' : (r ? '+' : '');
  return `${r}${r ? ' ' : ''}${sign}${sign && r ? ' ' : ''}j${num(Math.abs(im) / k, digits)}` + (unit || p ? ' ' + p + unit : '');
}
