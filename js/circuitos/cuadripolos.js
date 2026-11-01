// @ts-check
/* ============================================================
   Circuitos · cuadripolos (V5.08)
   ------------------------------------------------------------
   Un cuadripolo es una red de dos puertas: entra por 1 y sale por 2.
   Hay cuatro familias de parámetros y todas describen la MISMA red; aquí
   se calculan las cuatro y se pasa de unas a otras.

   CONVENIOS (Sadiku cap. 19, Hayt cap. 18):
     · Las corrientes i₁ e i₂ **entran** las dos en el cuadripolo, que es
       el convenio de Z, Y y h.
     · Los parámetros ABCD (de transmisión) usan el contrario en la
       puerta 2 —i₂ **sale**, hacia la carga—, porque así se encadenan
       multiplicando matrices. Es la razón de los signos distintos, y se
       avisa aquí para que nadie los "arregle".

       [v₁]   [A B] [ v₂]
       [i₁] = [C D] [−i₂]

     · Z:  v₁ = z₁₁i₁ + z₁₂i₂ ;  v₂ = z₂₁i₁ + z₂₂i₂
     · Y:  i₁ = y₁₁v₁ + y₁₂v₂ ;  i₂ = y₂₁v₁ + y₂₂v₂
     · h:  v₁ = h₁₁i₁ + h₁₂v₂ ;  i₂ = h₂₁i₁ + h₂₂v₂
     · ABCD: v₁ = A v₂ − B i₂ ;  i₁ = C v₂ − D i₂

   Una red **recíproca** cumple AD − BC = 1 (y z₁₂ = z₂₁, y₁₂ = y₂₁,
   h₁₂ = −h₂₁); una **simétrica** cumple además A = D.

   Puro: sin DOM.
   ============================================================ */

import { C, add, sub, mul, div, neg, inv, isZero } from './complex.js';

const cero = () => C(0, 0);

/* Determinante de la matriz Z. */
function detZ(z) { return sub(mul(z[0], z[3]), mul(z[1], z[2])); }

/* De Z a todo lo demás. Es la representación de paso porque es la que
   sale de mirar la red con dos fuentes de prueba. */
function completar(z) {
  const [z11, z12, z21, z22] = z;
  const dz = detZ(z);
  const y = [div(z22, dz), div(neg(z12), dz), div(neg(z21), dz), div(z11, dz)];
  const h = [div(dz, z22), div(z12, z22), div(neg(z21), z22), div(C(1, 0), z22)];
  const abcd = isZero(z21)
    ? null                                   // sin z₂₁ no hay ABCD finito
    : [div(z11, z21), div(dz, z21), div(C(1, 0), z21), div(z22, z21)];
  return { z, y, h, abcd };
}

/* Desde ABCD. Con C = 0 (una impedancia en serie) los parámetros Z son
   infinitos: se devuelven `null` y se dice, en vez de inventar un número. */
function completarDesdeABCD(abcd) {
  const [A, B, Cc, D] = abcd;
  const dt = sub(mul(A, D), mul(B, Cc));
  const z = isZero(Cc) ? null : [div(A, Cc), div(dt, Cc), div(C(1, 0), Cc), div(D, Cc)];
  const y = isZero(B) ? null : [div(D, B), div(neg(dt), B), div(C(-1, 0), B), div(A, B)];
  const h = isZero(D) ? null : [div(B, D), div(dt, D), div(C(-1, 0), D), div(Cc, D)];
  return { z, y, h, abcd };
}

export function desdeZ(z11, z12, z21, z22) {
  return completar([z11, z12, z21, z22]);
}

export function desdeY(y11, y12, y21, y22) {
  const dy = sub(mul(y11, y22), mul(y12, y21));
  const z = [div(y22, dy), div(neg(y12), dy), div(neg(y21), dy), div(y11, dy)];
  return completar(z);
}

export function desdeH(h11, h12, h21, h22) {
  const dh = sub(mul(h11, h22), mul(h12, h21));
  const z = [div(dh, h22), div(h12, h22), div(neg(h21), h22), div(C(1, 0), h22)];
  return completar(z);
}

export function desdeABCD(a, b, c, d) {
  return completarDesdeABCD([a, b, c, d]);
}

/* Impedancia de entrada con una carga Z_L en la puerta 2, y la ganancia de
   tensión y de corriente que tiene entonces. */
export function conCarga(abcd, zl) {
  const [A, B, Cc, D] = abcd;
  const den = add(mul(Cc, zl), D);
  const zin = div(add(mul(A, zl), B), den);
  const av = div(zl, add(mul(A, zl), B));          // v₂/v₁
  const ai = div(C(1, 0), add(mul(Cc, zl), D));    // i₂/i₁ con el convenio de entrada
  return { zin, av, ai };
}

/* Dos cuadripolos en cascada: la matriz ABCD del conjunto es el producto
   de las dos, en el orden en que se atraviesan. */
export function cascada(p, q) {
  const [A1, B1, C1, D1] = p;
  const [A2, B2, C2, D2] = q;
  return [
    add(mul(A1, A2), mul(B1, C2)),
    add(mul(A1, B2), mul(B1, D2)),
    add(mul(C1, A2), mul(D1, C2)),
    add(mul(C1, B2), mul(D1, D2))
  ];
}

/* Recíproca: AD − BC = 1. Simétrica: además A = D. */
export function esReciproco(abcd) {
  const [A, B, Cc, D] = abcd;
  const t = sub(mul(A, D), mul(B, Cc));
  return Math.abs(t.re - 1) < 1e-9 && Math.abs(t.im) < 1e-9;
}

export function esSimetrico(abcd) {
  const [A, , , D] = abcd;
  return Math.abs(A.re - D.re) < 1e-9 && Math.abs(A.im - D.im) < 1e-9;
}

/* Los cuatro casos de una sola pieza, que es lo que se monta en clase. */
export function serie(z) { return [C(1, 0), z, cero(), C(1, 0)]; }
export function derivacion(y) { return [C(1, 0), cero(), y, C(1, 0)]; }
