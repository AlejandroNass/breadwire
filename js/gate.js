/* ============================================================
   La puerta, antes del primer pintado
   ============================================================
   `login.html` es la entrada del sitio, pero un enlace directo a
   `home.html` —o a cualquier otra página— la saltaba entera: en
   `vercel.json` sólo `/` está redirigido, así que quien conocía
   `…/home.html` entraba sin ver la puerta. Esto la cierra.

   Se carga como **script clásico en el `<head>`**, no como módulo: los
   módulos son diferidos y la portada se pintaría antes de saltar. Aquí
   el salto ocurre antes de que exista el `<body>`, así que no se ve nada
   de la página que se abandona.

   La marca va en `sessionStorage` y no en `localStorage`, y eso es una
   decisión, no un descuido: lo que se pide es que la puerta sea **el paso
   1 de cada visita**, no un peaje que se recuerda para siempre. Al pulsar
   «Entrar» o «Ahora no» en `login.html` se pone la marca y esa pestaña ya
   no vuelve a preguntar. La marca de «ya te saludé» (`breadwire.welcome.v1`)
   sigue en `localStorage`: ésa sí es para siempre, y sólo decide si la
   puerta saluda o va directa a la tarjeta de entrar.

   No se toca en cuatro casos, y los cuatro importan:
     · `?gate=1` — viene de la propia puerta; sin esto sería un bucle.
     · `?embed=1` — la página está insertada en otra web, y pedir cuenta
       dentro de un iframe ajeno rompería la inserción.
     · `?code=` / `#access_token=` — se vuelve de entrar (Google o el
       enlace del correo), y la marca puede haberse perdido si el enlace
       abrió una pestaña nueva.
     · `?error=` — se vuelve de un intento fallido; `login.html` tiene que
       poder contar por qué, y eso se hace en la puerta, no aquí.
   ============================================================ */
(function () {
  var KEY = 'breadwire.gate.v1';
  var q = location.search || '';
  var h = location.hash || '';
  /* La query se apunta aquí, que es el primer script de la página: varios
     entornos la limpian con `history.replaceState` en cuanto consumen su
     `?ejemplo=` (`js/circuitos/app.js`), y con ella se irían `?leccion=` y
     `?paso=`, que son de las lecciones guiadas. */
  try { window.__bwQuery = q; } catch (_) { /* nada */ }
  try {
    if (sessionStorage.getItem(KEY) === '1') return;
    if (/[?&]gate=/.test(q)) return;
    if (/[?&]embed=1(&|$)/.test(q)) return;
    if (/[?&](code|error)=/.test(q)) return;
    if (/access_token|refresh_token/.test(h)) return;

    /* Se vuelve a la misma página y con su query: `login.html` valida
       `next` contra `^[a-z0-9._-]+\.html(\?[^#]*)?$`, así que no se le
       puede colar una URL externa. */
    var page = location.pathname.split('/').pop() || 'home.html';
    location.replace('login.html?gate=1&next=' + encodeURIComponent(page + q));
  } catch (_) { /* sin almacenamiento, la página se abre igual */ }
})();
