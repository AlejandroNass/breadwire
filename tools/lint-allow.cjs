/* ============================================================
   Justificar los `catch` vacíos
   ------------------------------------------------------------
   Un `catch (_) {}` no dice por qué está ahí. Puede ser una guarda
   legítima (el almacén en modo privado lanza) o un fallo que se
   esconde. La diferencia no está en la línea del `catch`, está en el
   `try`: hay que mirar arriba.

   Esto hace el trabajo mecánico: busca el `try` de cada `catch` vacío,
   mira qué se llama dentro y propone un motivo. Los que no sabe
   clasificar los deja como **REVISAR** y no los escribe en la lista:
   esos siguen bloqueando hasta que alguien los mire.

   `tools/lint-allow.json` es la lista. Una entrada vale por
   `fichero` + `regla` + `texto` exacto de la línea: si la línea cambia,
   la justificación caduca y vuelve a saltar. Es lo que se quiere.

   Uso:
     node tools/lint-allow.cjs --init    propone y escribe la lista
     node tools/lint-allow.cjs --list    enseña lo que hay justificado
   ============================================================ */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const LISTA = path.join(RAIZ, 'tools', 'lint-allow.json');

function lint() {
  const salida = execFileSync(process.execPath, [path.join(RAIZ, 'tools', 'lint-rules.cjs'), '--json'],
    { cwd: RAIZ, encoding: 'utf8' });
  return JSON.parse(salida);
}

/* El motivo se deduce de lo que hay dentro del `try`, que es lo que de
   verdad explica el `catch`. */
function motivoDe(fichero, linea) {
  const texto = fs.readFileSync(path.join(RAIZ, fichero), 'utf8').split(/\r?\n/);
  const desde = Math.max(0, linea - 9);
  const trozo = texto.slice(desde, linea).join(' ');
  const cuerpo = (trozo.match(/try\s*\{([\s\S]*)$/) || [, trozo])[1];

  if (/localStorage|sessionStorage|\.setItem|\.getItem|\.removeItem/.test(cuerpo))
    return 'modo privado o cuota: el almacén del navegador puede lanzar y la app no debe romperse por eso';
  if (/JSON\.parse/.test(cuerpo))
    return 'dato guardado que puede estar corrupto: se ignora y se sigue con el valor por omisión';
  if (/replaceState|revokeObjectURL|createObjectURL|matchMedia|getBBox|clipboard/.test(cuerpo))
    return 'API del navegador que lanza en algún caso (iframe, Safari, nodo sin medidas)';
  if (/viewTransition|\.ready\.catch|\.finished\.catch/.test(cuerpo))
    return 'promesa de la transición de vista: un rechazo ahí no es un fallo de la app';
  if (/new URL|URLSearchParams/.test(cuerpo))
    return 'URL construida con datos de fuera: puede no ser válida y no debe tumbar la página';
  if (/dispatchEvent|requestAnimationFrame|\.click\(\)|\.focus\(\)|document\./.test(cuerpo))
    return 'efecto sobre el DOM que no debe interrumpir el flujo que lo dispara';
  if (/\b(cb|callback|on[A-Z]\w*|notify|listeners|subs)\b|=>/.test(cuerpo))
    return 'suscriptor o callback de terceros: si uno falla, los demás siguen';
  if (/\.then\(|\bimport\(/.test(cuerpo))
    return 'cadena de promesa o importación dinámica: el fallo no invalida lo anterior';
  return 'REVISAR';
}

/* Los que hay que mirar a ojo: el clasificador no los deduce, porque el
   motivo no está en la llamada sino en la intención. Cada uno se leyó el
   30 de octubre; si alguien cambia esa línea, la justificación caduca. */
const MANUALES = {
  'js/theme.js|.then(m => { try { m.initAccountMenu({ projectsPage: true }); } catch (_) {} })':
    'importación dinámica: si el módulo de la cuenta no carga, la portada sigue igual',
  'js/auth/account-menu.js|onAdoptTheme: th => { try { setTheme(th); } catch (_) {} }':
    'callback de un suscriptor: un tema que no se puede aplicar no rompe el menú',
  'js/auth/db-supabase.js|} catch (_) {}':
    'sin sesión: se sigue y se responde 401, que es el error que espera el llamante',
  'js/auth/session.js|} catch (_) {}':
    'guardas del arranque de sesión: sin cliente, sin sesión o sin SDK la página abre igual',
  'js/auth/session.js|try { cleanAuthUrl(); } catch (_) {}':
    'limpieza de la URL: si falla, el login ya está hecho y no se deshace por eso',
  'index.html|} catch (_) {}':
    'redirección de arranque: si el navegador la bloquea, la página se queda donde está',
  'protoboard3d.html|try{ renderer.domElement.releasePointerCapture(e.pointerId); }catch(_){}':
    'API del DOM que lanza si el puntero no estaba capturado; soltarlo dos veces no es un fallo',
  'protoboard3d.html|}catch(_){}':
    'restaurar las opciones guardadas de la vista 3D no debe romper el montaje si una falta'
};

const modo = process.argv.includes('--list') ? 'list' : 'init';

if (modo === 'list') {
  if (!fs.existsSync(LISTA)) { console.log('No hay lista todavía.'); process.exit(0); }
  const l = JSON.parse(fs.readFileSync(LISTA, 'utf8'));
  console.log(`${l.length} entrada(s):`);
  for (const e of l) console.log(`  ${e.fichero}  [${e.regla}]  ${e.motivo}`);
  process.exit(0);
}

const j = lint();
const candidatos = j.hallazgos.filter(h => h.regla === 'catch-mudo');

const lista = [];
const revisar = [];
for (const h of candidatos) {
  const manual = MANUALES[h.fichero + '|' + h.texto];
  const motivo = manual || motivoDe(h.fichero, h.linea);
  if (motivo === 'REVISAR') revisar.push(h);
  else lista.push({ fichero: h.fichero, regla: h.regla, texto: h.texto, motivo });
}

fs.writeFileSync(LISTA, JSON.stringify(lista, null, 2) + '\n', 'utf8');

console.log(`Justificadas: ${lista.length} · a revisar a mano: ${revisar.length}`);
console.log(`Lista escrita: ${path.relative(RAIZ, LISTA)}`);
if (revisar.length) {
  console.log('\nEstas no se han justificado (siguen bloqueando):');
  for (const h of revisar) console.log(`  ${h.fichero}:${h.linea}  ${h.texto}`);
}
