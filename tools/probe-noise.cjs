'use strict';
/* ============================================================
   El único ruido de Chrome que las sondas tienen derecho a ignorar.
   ------------------------------------------------------------
   `css/theme.css` activa `@view-transition{navigation:auto}`: las
   páginas se encadenan con una animación de verdad, y eso es una
   función del producto, no un adorno. Cuando una navegación pilla a
   la anterior a medias, Chrome emite

     InvalidStateError: Transition was aborted because of invalid
     state. ViewTransition opt-in disabled

   como `pageerror`. No es un fallo de la aplicación: es el precio de
   tener transiciones. Las sondas que encadenan varias páginas en el
   mismo contexto lo ven de vez en cuando (1 de cada 7 vueltas en
   `t-account`, 26 oct 2026) y contaban un rojo falso.

   Se filtra **ese mensaje exacto**, con sus dos mitades: si la
   aplicación lanzara una excepción de verdad —también dentro de una
   transición— seguiría contando, porque no lleva las dos frases.
   ============================================================ */

const RUIDO = /Transition was aborted because of invalid state\.?\s*ViewTransition opt-in disabled/;

/** ¿Es el aviso de navegación abortada de Chrome, y no un error real? */
function esRuidoDeNavegacion(msg) {
  return RUIDO.test(String(msg == null ? '' : msg));
}

module.exports = { esRuidoDeNavegacion, RUIDO };
