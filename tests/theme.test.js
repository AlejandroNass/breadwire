'use strict';

// Run: node --experimental-vm-modules tests/theme.test.js
//
// El tema compartido (`js/theme.js`), que hasta ahora no tenía ni una
// prueba: 738 líneas que ven todas las páginas de la app y de las que sólo
// se ejercitaba una cuarta parte.
//
// Lo que se protege aquí, y por qué importa:
//   · el tema y el acento se guardan y se recuperan enteros: si el almacén
//     devuelve basura, la app tiene que arrancar en el tema por defecto y
//     NO reventar (una página en blanco por un JSON corrupto es peor que un
//     tema feo);
//   · un tema lleva SU color; «Color propio» usa el elegido. Las dos cosas
//     nunca a la vez, porque el panel se pintaría a medias;
//   · el acento como TEXTO se ajusta hasta leerse (WCAG AA): sobre papel, un
//     cian se queda en 1.5:1 y no hay quien lo lea. Ese ajuste es la razón
//     de existir de `accentInk` y de los dos topes de luminancia;
//   · el panel de la tuerca se monta, se abre, se cierra y recuerda qué
//     grupos quedaron desplegados — sin fugas al `window` que lo cerrarían
//     al pulsar dentro.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const environment = require('./helpers/browser-stub.js');

const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

async function atest(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok  - ' + name);
  } catch (e) {
    failed++;
    console.log('FALLO - ' + name);
    console.log('        ' + (e && e.message));
  }
}

/* Carga `js/theme.js` y sus dependencias dentro de un DOM de mentira.
   Cada llamada trae su propio entorno: el módulo guarda estado en
   variables de módulo (`current`, `bg`, `ui`), y compartirlo entre pruebas
   haría que una ensuciara la siguiente. */
async function cargar(opciones = {}) {
  const env = environment();
  (opciones.stored || []).forEach(([k, v]) => env.storage.set(k, v));
  if (!env.storage.has('wireboard.lang.v1')) env.storage.set('wireboard.lang.v1', 'es');
  const cache = new Map();
  const getModule = file => {
    if (!cache.has(file)) {
      cache.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), {
        context: env.context, identifier: file
      }));
    }
    return cache.get(file);
  };
  const entry = getModule(path.join(ROOT, 'js', 'theme.js'));
  await entry.link((spec, parent) => getModule(path.resolve(path.dirname(parent.identifier), spec)));
  await entry.evaluate();
  /* El nodo del panel: `buildUI` lo crea con `createElement('div')` y lo
     cuelga del envoltorio, que a su vez va al `<header>`. Se busca por el
     `id` que el propio módulo le pone, que es la única forma estable de
     distinguirlo de los otros `div` con el DOM de mentira. */
  env.panel = () => {
    for (const el of env.elements.values()) {
      if (el.id === 'settingsPop') return el;
    }
    return null;
  };
  /* Los nodos que crea el módulo (`createElement`) no se pueden pedir por
     selector con este doble: `querySelector('.sp-close')` devolvería el
     nodo estable de esa cadena, no el de dentro del panel. Se buscan de
     verdad, recorriendo lo creado. */
  env.porId = id => {
    for (const el of env.elements.values()) if (el.id === id) return el;
    return null;
  };
  return { env, T: entry.namespace };
}

/* Luminancia relativa WCAG 2.1, escrita aquí a propósito: si el módulo y
   la prueba compartieran la cuenta, un error en ella pasaría inadvertido. */
function lum(hex) {
  const h = hex.replace('#', '');
  const ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * ch(parseInt(h.slice(0, 2), 16)) +
         0.7152 * ch(parseInt(h.slice(2, 4), 16)) +
         0.0722 * ch(parseInt(h.slice(4, 6), 16));
}
const ratio = (a, b) => {
  const la = lum(a), lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

async function run() {
  /* ============================================================
     1 · Las tablas: el contrato del panel
     ============================================================ */
  const { T } = await cargar();

  test('las tres listas de temas no se pisan y en total son trece', () => {
    const todas = [...T.BASE_THEMES, ...T.SECRET_THEMES, ...T.CUSTOM_THEMES];
    assert.equal(new Set(todas).size, todas.length, 'hay un tema repetido entre las tres listas');
    assert.equal(T.BASE_THEMES.length, 7);
    assert.equal(T.SECRET_THEMES.length, 4);
    assert.equal(T.CUSTOM_THEMES.length, 2);
  });

  test('el orden de los temas base es el del panel, y no se toca sin querer', () => {
    /* El orden importa: la combinación secreta (Neón → Medianoche →
       Noche azul) se reconoce por el nombre, pero el panel pinta las
       tarjetas en este orden y el dueño lo eligió así.
       Se compara el contenido y no el objeto: el arreglo vive en el reino
       del `vm` y `deepEqual` lo daría por distinto sólo por el prototipo. */
    assert.equal([...T.BASE_THEMES].join(','), 'default,dark,midnight,neon,pcb,light,sepia');
  });

  test('cada tema base y cada secreto tiene color, etiqueta y muestra', async () => {
    const { env, T: M } = await cargar();
    for (const b of M.BASE_THEMES.concat(M.SECRET_THEMES)) {
      assert.ok(M.THEME_ACCENT[b], `el tema «${b}» no tiene acento en THEME_ACCENT`);
      assert.match(M.THEME_ACCENT[b], /^#[0-9a-fA-F]{6}$/, `el acento de «${b}» no es un hex de seis`);
    }
    /* Y en el panel también: la tarjeta sale con nombre y con muestra. */
    M.initTheme({ help: false });
    const html = env.panel().innerHTML;
    for (const b of M.BASE_THEMES) {
      assert.ok(html.includes(`data-base="${b}"`), `al panel le falta la tarjeta de «${b}»`);
    }
    assert.ok(html.includes('class="sp-theme-name"'), 'la tarjeta no lleva nombre');
    assert.ok(html.includes('sp-theme-dots'), 'la tarjeta no lleva muestra de color');
  });

  test('los secretos NO salen en el panel hasta que se piden', async () => {
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    const pop = env.panel();
    const html = pop.innerHTML;
    for (const b of M.SECRET_THEMES) {
      assert.ok(html.includes(`data-base="${b}"`), `al bloque secreto le falta «${b}»`);
    }
    /* Están en el DOM, pero dentro de un cajón oculto. */
    assert.ok(/id="spSecret"[^>]*hidden/.test(html), 'el bloque secreto nace a la vista');
  });

  test('la paleta de acentos es de 24 y todos son hex completos', () => {
    assert.equal(T.ACCENT_PALETTE.length, 24);
    for (const c of T.ACCENT_PALETTE) assert.match(c, /^#[0-9A-Fa-f]{6}$/, `«${c}» no es un hex de seis`);
    assert.equal(new Set(T.ACCENT_PALETTE.map(c => c.toUpperCase())).size, 24, 'la paleta repite algún color');
  });

  test('el acento por defecto y la arcilla de Claude son hex válidos', () => {
    assert.match(T.DEFAULT_ACCENT, /^#[0-9A-Fa-f]{6}$/);
    assert.match(T.CLAY, /^#[0-9A-Fa-f]{6}$/);
    assert.equal(T.THEME_ACCENT.ivory, T.CLAY, 'el tema «Claude» tiene que usar la arcilla');
  });

  test('las claves del almacén son las tres y no cambian', () => {
    /* Cambiarlas deja a todo el mundo en el tema por defecto, así que se
       fijan aquí a propósito: si alguien las renombra, se ve en la prueba. */
    assert.equal(T.THEME_KEY, 'wireboard.theme.v1');
    assert.equal(T.BG_KEY, 'wireboard.bg.v1');
    assert.equal(T.GEAR_KEY, 'wireboard.gear.v1');
  });

  test('los seis fondos animados son los del panel', () => {
    assert.equal([...T.BG_STYLES].join(','), 'tema,corriente,osciloscopio,binario,nodos,ondas');
  });

  test('isCustom y isLightBase contestan lo que dice su lista', () => {
    assert.equal(T.isCustom('custom'), true);
    assert.equal(T.isCustom('custom-light'), true);
    assert.equal(T.isCustom('default'), false);
    assert.equal(T.isCustom('nope'), false);
    for (const b of ['ivory', 'light', 'sepia', 'deepseek', 'workbuddy', 'custom-light']) {
      assert.equal(T.isLightBase(b), true, `«${b}» es claro`);
      assert.equal(T.appearanceOf(b), 'light');
    }
    for (const b of ['default', 'dark', 'midnight', 'neon', 'pcb', 'japan', 'custom']) {
      assert.equal(T.isLightBase(b), false, `«${b}» es oscuro`);
      assert.equal(T.appearanceOf(b), 'dark');
    }
  });

  /* ============================================================
     2 · Estado y almacén
     ============================================================ */
  test('sin nada guardado se arranca en el tema por defecto', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    /* Los objetos vienen del reino del `vm`: se comparan sus campos, no la
       identidad del prototipo (que `deepEqual` mira). */
    const t = M.getTheme();
    assert.equal(t.base, 'default');
    assert.equal(t.accent, T.DEFAULT_ACCENT);
  });

  test('el tema guardado se recupera tal cual', async () => {
    const guardado = JSON.stringify({ base: 'sepia', accent: '#123456' });
    const { T: M } = await cargar({ stored: [[T.THEME_KEY, guardado]] });
    M.initTheme({ help: false });
    const t = M.getTheme();
    assert.equal(t.base, 'sepia');
    assert.equal(t.accent, '#123456');
  });

  test('un acento guardado en minúsculas se normaliza a mayúsculas', async () => {
    const { T: M } = await cargar({ stored: [[T.THEME_KEY, JSON.stringify({ base: 'dark', accent: '#abcdef' })]] });
    M.initTheme({ help: false });
    assert.equal(M.getTheme().accent, '#ABCDEF');
  });

  test('basura en el almacén no tumba la app: se cae al tema por defecto', async () => {
    /* Las tres formas de basura que se dan de verdad: JSON roto (una
       escritura a medias), un tema que ya no existe y un acento que no es
       un color. */
    for (const raw of ['{no soy json', JSON.stringify({ base: 'inventado', accent: '#FFFFFF' }),
                       JSON.stringify({ base: 'dark', accent: 'cian' })]) {
      const { T: M } = await cargar({ stored: [[T.THEME_KEY, raw]] });
      const t = M.initTheme({ help: false });
      assert.equal(t.base, raw.includes('"dark"') ? 'dark' : 'default', `basura no tratada: ${raw}`);
      if (raw.includes('"dark"')) assert.equal(t.accent, T.DEFAULT_ACCENT, 'un acento inválido tiene que caer al de por defecto');
    }
  });

  test('un tema heredado («toast») sigue valiendo para quien lo tuviera', async () => {
    /* «Tostado» se retiró del panel pero no del almacén de nadie: quien lo
       tuviera guardado lo sigue viendo, en vez de despertarse en otro tema. */
    const { T: M } = await cargar({ stored: [[T.THEME_KEY, JSON.stringify({ base: 'toast' })]] });
    M.initTheme({ help: false });
    assert.equal(M.getTheme().base, 'toast');
    assert.equal(M.effectiveAccent(), T.THEME_ACCENT.toast);
  });

  test('setTheme guarda, aplica las variables y avisa a quien escucha', async () => {
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    const vistos = [];
    const soltar = M.onThemeChange(t => vistos.push(t.base));
    M.setBase('pcb');
    assert.equal(vistos.join(','), 'default,pcb', 'el suscriptor tiene que recibir el estado actual y el nuevo');
    assert.equal(JSON.parse(env.storage.get(T.THEME_KEY)).base, 'pcb');
    assert.equal(env.get('html').attributes['data-theme'], 'pcb');
    assert.equal(env.get('html').style['--accent'], T.THEME_ACCENT.pcb);
    soltar();
    M.setBase('neon');
    assert.equal(vistos.join(','), 'default,pcb', 'después de soltar no llega nada más');
  });

  test('un tema lleva su color y el acento guardado no manda', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    M.setAccent('#123456');
    assert.equal(M.getTheme().accent, '#123456', 'el acento elegido se guarda');
    /* …pero en un tema manda el color del tema, no el elegido. Ojo:
       `default` NO usa `DEFAULT_ACCENT`; su amarillo es propio. */
    assert.equal(M.effectiveAccent(), T.THEME_ACCENT.default);
    M.setBase('midnight');
    assert.equal(M.effectiveAccent(), T.THEME_ACCENT.midnight);
  });

  test('en «Color propio» sí manda el color elegido', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    M.setTheme({ base: 'custom', accent: '#AB12CD' });
    assert.equal(M.effectiveAccent(), '#AB12CD');
    M.setTheme({ base: 'custom-light', accent: '#00ff00' });
    assert.equal(M.effectiveAccent(), '#00FF00');
  });

  test('el acento de un tema desconocido cae al predeterminado', () => {
    /* `effectiveAccent` recibe un tema, no lee el estado: así sirve para
       preguntar «¿cómo se vería esto?» sin tocar la app. */
    assert.equal(T.effectiveAccent({ base: 'inventado', accent: '#000000' }), T.THEME_ACCENT.default);
  });

  test('aplicar el tema escribe las cinco variables que lee el CSS', async () => {
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    M.setBase('default');
    const st = env.get('html').style;
    for (const v of ['--accent', '--accent-rgb', '--accent-ink', '--head-grad-b', '--accent-on-dark', '--on-accent']) {
      assert.ok(v in st, `falta la variable ${v}`);
    }
    assert.equal(st['--accent-rgb'], '255, 200, 61', 'el RGB tiene que ser el del acento del tema');
  });

  /* ============================================================
     3 · La tinta del acento: que el texto se lea
     ============================================================ */
  test('en los temas claros la tinta se oscurece hasta ser legible', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    for (const b of ['ivory', 'light', 'sepia', 'deepseek', 'workbuddy']) {
      const tinta = M.accentInk({ base: b });
      assert.ok(lum(tinta) <= 0.11 + 1e-6,
        `la tinta de «${b}» (${tinta}) tiene luminancia ${lum(tinta).toFixed(3)} y el tope es 0,11`);
      /* Y sobre el fondo de su propia muestra de tarjeta pasa AA de texto
         grande (3:1), que es lo que exige el auditor de contraste. */
      const fondo = { ivory: '#ffffff', light: '#ffffff', sepia: '#fbf5e9', deepseek: '#ffffff', workbuddy: '#f4f5f6' }[b];
      assert.ok(ratio(tinta, fondo) >= 3,
        `la tinta de «${b}» (${tinta}) queda en ${ratio(tinta, fondo).toFixed(2)}:1 sobre ${fondo}`);
    }
  });

  test('en los temas oscuros la tinta se aclara hasta un suelo', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    for (const b of ['default', 'dark', 'midnight', 'neon', 'pcb', 'japan']) {
      const tinta = M.accentInk({ base: b });
      assert.ok(lum(tinta) >= 0.5 - 1e-6,
        `la tinta de «${b}» (${tinta}) se queda en ${lum(tinta).toFixed(3)} y el suelo es 0,5`);
    }
    /* El caso que motivó el suelo: el rojo de «Japón» se quedaba en 2,6:1
       sobre sus propios paneles. */
    assert.ok(ratio(M.accentInk({ base: 'japan' }), '#1d181d') >= 4.5,
      `la tinta de «Japón» no llega a AA sobre su panel`);
  });

  test('«Color propio» oscuro con un color muy oscuro pone el texto en blanco', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    /* Un acento casi negro sobre fondo oscuro: el texto, blanco. */
    assert.equal(M.accentInk({ base: 'custom', accent: '#050510' }), '#FFFFFF');
    /* Un color con cuerpo se queda como está. */
    assert.equal(M.accentInk({ base: 'custom', accent: '#E63946' }), '#E63946');
  });

  test('«Color propio» claro con un color muy claro pone el texto en negro', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    /* Un amarillo pálido sobre papel: el texto, negro. */
    assert.equal(M.accentInk({ base: 'custom-light', accent: '#FFF8E1' }), '#111111');
    /* Un color oscuro se queda como está. */
    assert.equal(M.accentInk({ base: 'custom-light', accent: '#1D3557' }), '#1D3557');
  });

  test('la tinta del acento nunca se sale de los seis dígitos', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    /* La cuenta de luminancia opera con números que se salen de 0–255 al
       aclarar; `rgbToHex` los recorta. Si no, saldrían valores negativos o
       de tres cifras y el CSS se comería la variable. */
    for (const b of M.BASE_THEMES.concat(M.SECRET_THEMES)) {
      assert.match(M.accentInk({ base: b }), /^#[0-9a-f]{6}$/i, `la tinta de «${b}» no es un hex de seis`);
    }
  });

  /* ============================================================
     4 · El fondo: sólido o interactivo
     ============================================================ */
  test('el fondo nace interactivo y «del tema»', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    const f = M.getBg();
    assert.equal(f.mode, 'live');
    assert.equal(f.style, 'tema');
  });

  test('el fondo se guarda con su propia clave y se lee al arrancar', async () => {
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    M.setBg({ mode: 'solid' });
    assert.equal(JSON.parse(env.storage.get(T.BG_KEY)).mode, 'solid');
    assert.equal(env.get('html').attributes['data-bg'], 'solid', 'el CSS lee `data-bg`');
    M.setBg({ mode: 'live', style: 'ondas' });
    assert.equal(env.get('html').attributes['data-bg'], 'ondas');
  });

  test('un fondo guardado con basura cae a los valores de siempre', async () => {
    const { T: M } = await cargar({ stored: [[T.BG_KEY, '{roto']] });
    M.initTheme({ help: false });
    const f = M.getBg();
    assert.equal(f.mode, 'live');
    assert.equal(f.style, 'tema');
    const { T: M2 } = await cargar({ stored: [[T.BG_KEY, JSON.stringify({ mode: 'x', style: 'y' })]] });
    M2.initTheme({ help: false });
    const f2 = M2.getBg();
    assert.equal(f2.mode, 'live');
    assert.equal(f2.style, 'tema');
  });

  test('un modo que no existe no se guarda', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    M.setBg({ mode: 'arcoiris' });
    assert.equal(M.getBg().mode, 'live');
    M.setBg({ style: 'inventado' });
    assert.equal(M.getBg().style, 'tema');
  });

  /* ============================================================
     5 · El panel de la tuerca
     ============================================================ */
  await atest('sin <header> no hay panel y nada revienta', async () => {
    const env = environment();
    /* `querySelector('header')` devuelve un nodo en el doble, así que se
       le quita `appendChild` para simular una página sin cabecera. */
    const header = env.get('header');
    header.appendChild = undefined;
    const cache = new Map();
    const getModule = file => {
      if (!cache.has(file)) cache.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context: env.context, identifier: file }));
      return cache.get(file);
    };
    const entry = getModule(path.join(ROOT, 'js', 'theme.js'));
    await entry.link((spec, parent) => getModule(path.resolve(path.dirname(parent.identifier), spec)));
    await entry.evaluate();
    const t = entry.namespace.initTheme({ help: false });
    /* Sin cabecera no hay panel, pero el tema se aplica a `<html>` igual:
       eso es lo que tiene que seguir pasando. NO se escribe en el almacén
       porque `initTheme` sólo lee — el que guarda es `setTheme`, y aquí
       nadie ha cambiado nada. */
    assert.equal(t.base, 'default');
    assert.equal(env.get('html').attributes['data-theme'], 'default', 'el tema tiene que llegar al CSS');
    assert.equal(env.get('html').style['--accent'], T.THEME_ACCENT.default);
  });

  test('el panel se monta en la cabecera con la tuerca y los tres grupos', async () => {
    const { env, T: M } = await cargar();
    M.initTheme();
    const html = env.panel().innerHTML;
    assert.ok(html.includes('Configuración'), 'falta el título del panel');
    assert.ok(html.includes('data-group="theme"'), 'falta el grupo Tema');
    assert.ok(html.includes('sp-mode'), 'falta el conmutador Temas / Color propio');
    assert.ok(html.includes('sp-appearance'), 'falta el conmutador Oscuro / Claro');
    assert.ok(html.includes('sp-bgmode'), 'falta el conmutador del fondo');
    for (const s of M.BG_STYLES) assert.ok(html.includes(`data-bgstyle="${s}"`), `falta el estilo de fondo «${s}»`);
    /* La tuerca existe de verdad, creada con su id. */
    assert.ok(env.porId('themeGear'), 'no se creó la tuerca');
  });

  test('`initTheme({ help: false })` deja el panel sin el grupo de ayuda', async () => {
    /* La portada no tiene esquema ni montaje que guiar: ahí sobra. Los
       grupos de fuera (idioma, ayuda, versiones) se cuelgan como NODOS al
       panel, no dentro de su `innerHTML`, así que se comparan los nodos:
       con ayuda hay uno más. */
    const cuenta = async opts => {
      const { env, T: M } = await cargar();
      M.initTheme(opts);
      /* Los hijos colgados son los nodos creados que acaban en el panel;
         el doble no modela el árbol, así que se cuentan los que tienen
         marcado propio y no son el panel ni la tuerca. */
      return [...env.elements.values()]
        .filter(e => /#\d+$/.test(e.id) && (e.innerHTML || '').length > 200)
        .length;
    };
    const sin = await cuenta({ help: false });
    const con = await cuenta(undefined);
    assert.equal(con, sin + 1, 'con ayuda tiene que haber exactamente un grupo más');
  });

  test('la tuerca es el único punto de configuración y nace cerrada', async () => {
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    const gear = env.porId('themeGear');
    assert.equal(gear.attributes['aria-label'], 'Configuración');
    assert.equal(gear.attributes['aria-expanded'], 'false');
    assert.equal(env.panel().hidden, true, 'el panel nace cerrado');
  });

  test('pulsar la tuerca abre y marca el estado para lectores de pantalla', async () => {
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    const gear = env.porId('themeGear');
    const pop = env.panel();
    gear.fire('click');
    assert.equal(pop.hidden, false, 'la tuerca abre el panel');
    assert.equal(gear.attributes['aria-expanded'], 'true');
    gear.fire('click');
    assert.equal(pop.hidden, true, 'y la vuelve a cerrar');
    assert.equal(gear.attributes['aria-expanded'], 'false');
  });

  test('el cierre con ✕ y con Escape devuelven el foco a la tuerca', async () => {
    /* El ✕ vive dentro del marcado del panel, no se crea con
       `createElement`, así que el doble no le da nodo. Lo que sí se puede
       comprobar de verdad es la vía del teclado, que es la que usa quien
       navega sin ratón, y que el botón existe en el marcado con su
       etiqueta. */
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    const gear = env.porId('themeGear');
    const pop = env.panel();
    assert.ok(pop.innerHTML.includes('class="sp-close"'), 'el panel tiene que traer el botón de cerrar');
    assert.ok(/class="sp-close" aria-label="Cerrar"/.test(pop.innerHTML),
      'el ✕ necesita etiqueta: un carácter «✕» no dice nada a un lector de pantalla');

    gear.fire('click');
    env.get('window').fire('keydown', { key: 'Escape' });
    assert.equal(pop.hidden, true, 'Escape cierra el panel');
    assert.equal(gear.focused, true, 'y el foco vuelve a la tuerca');
    assert.equal(gear.attributes['aria-expanded'], 'false');
  });

  test('con el panel ya cerrado, Escape no secuestra el foco', async () => {
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    const pop = env.panel();
    env.get('window').fire('keydown', { key: 'Escape' });
    assert.equal(pop.hidden, true, 'cerrado sigue cerrado');
    assert.notEqual(env.porId('themeGear').focused, true,
      'con el panel cerrado no se le quita el foco a lo que el usuario esté mirando');
    /* Y otra tecla no abre ni cierra nada. */
    env.porId('themeGear').fire('click');
    assert.equal(pop.hidden, false);
    env.get('window').fire('keydown', { key: 'a' });
    assert.equal(pop.hidden, false, 'una tecla cualquiera no cierra');
  });

  test('pulsar fuera del panel lo cierra', async () => {
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    env.porId('themeGear').fire('click');
    env.get('window').fire('click');
    assert.equal(env.panel().hidden, true);
  });

  test('un grupo abierto guardado se vuelve a desplegar al montar', async () => {
    /* El doble no resuelve `querySelectorAll('.sp-group-head')` contra el
       marcado, así que aquí se comprueba lo único que se puede medir sin
       mentir: que la clave se lee y que el panel se monta igual con una
       lista y con basura. El despliegue en sí lo cubre la sonda de
       navegador `t-head.cjs`, que corre sobre la página de verdad. */
    const { env, T: M } = await cargar({ stored: [[T.GEAR_KEY, JSON.stringify(['theme'])]] });
    M.initTheme({ help: false });
    assert.ok(env.panel().innerHTML.includes('data-group="theme"'));
    assert.equal(env.storage.get(T.GEAR_KEY), JSON.stringify(['theme']),
      '`initTheme` no escribe la clave: sólo la lee, y no la pisa');
  });

  test('un grupo abierto guardado en basura no impide montar el panel', async () => {
    const { env, T: M } = await cargar({ stored: [[T.GEAR_KEY, 'no-json']] });
    M.initTheme({ help: false });
    assert.ok(env.panel().innerHTML.includes('data-group="theme"'));
  });

  test('las tarjetas de tema se pueden pulsar y llevan el tema', async () => {
    /* El doble de DOM no resuelve `querySelectorAll` contra el marcado, así
       que se comprueba lo que sí se puede comprobar sin mentir: que el
       marcado lleva el tema en un atributo que el manejador lee. */
    const { env, T: M } = await cargar();
    M.initTheme({ help: false });
    const html = env.panel().innerHTML;
    for (const b of M.BASE_THEMES) {
      assert.ok(html.includes(`data-base="${b}" role="radio"`), `la tarjeta de «${b}» no se puede pulsar`);
    }
  });

  /* ============================================================
     6 · Grupos de fuera y piezas sueltas
     ============================================================ */
  test('un grupo de fuera que llega antes que el panel espera en la cola', async () => {
    const { env, T: M } = await cargar();
    let montados = 0;
    M.registerSettingsSection(() => { montados++; return env.get('grupo-tardio'); });
    assert.equal(montados, 0, 'sin panel todavía no se monta nada');
    M.initTheme({ help: false });
    assert.equal(montados, 1, 'al montarse el panel se vacía la cola');
  });

  test('un grupo de fuera que revienta no tumba el panel', async () => {
    const { env, T: M } = await cargar();
    M.registerSettingsSection(() => { throw new Error('el grupo está roto'); });
    M.initTheme({ help: false });
    assert.ok(env.panel().innerHTML.includes('data-group="theme"'));
  });

  test('registrar algo que no es función no hace nada', async () => {
    const { T: M } = await cargar();
    M.registerSettingsSection(null);
    M.registerSettingsSection('texto');
    /* Si no revienta, ya está. */
    assert.ok(true);
  });

  test('onThemeChange con algo que no es función devuelve un soltar vacío', async () => {
    const { T: M } = await cargar();
    const soltar = M.onThemeChange(null);
    assert.equal(typeof soltar, 'function');
    soltar();
    const soltar2 = M.onThemeChange(() => {});
    assert.equal(typeof soltar2, 'function');
    assert.equal(soltar2(), true, 'soltar devuelve si había algo que soltar');
  });

  test('un suscriptor que revienta no impide avisar a los demás', async () => {
    const { T: M } = await cargar();
    M.initTheme({ help: false });
    let llegó = false;
    M.onThemeChange(() => { throw new Error('este suscriptor está roto'); });
    M.onThemeChange(() => { llegó = true; });
    M.setBase('pcb');
    assert.equal(llegó, true, 'el segundo suscriptor recibe el aviso igual');
  });

  test('aplicar el tema sin `<html>` no revienta', async () => {
    const env = environment();
    env.context.document.documentElement = null;
    const cache = new Map();
    const getModule = file => {
      if (!cache.has(file)) cache.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context: env.context, identifier: file }));
      return cache.get(file);
    };
    const entry = getModule(path.join(ROOT, 'js', 'theme.js'));
    await entry.link((spec, parent) => getModule(path.resolve(path.dirname(parent.identifier), spec)));
    await entry.evaluate();
    const M = entry.namespace;
    M.applyThemeVars();
    M.setBase('neon');
    assert.equal(M.getTheme().base, 'neon', 'sin raíz el tema se guarda igual');
  });

  console.log('');
  console.log(`${passed} ok, ${failed} fallidos`);
  if (failed) process.exit(1);
}

run().catch(e => { console.error(e && e.stack || e); process.exit(1); });
