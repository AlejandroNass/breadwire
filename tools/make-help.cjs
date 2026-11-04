/* ============================================================
   make-help.cjs — de `docs/manual/` a `ayuda.html` (F8.2)
   ------------------------------------------------------------
   El manual es la fuente; la ayuda de dentro de la aplicación se **genera**
   de él, no se escribe otra vez. Así no hay dos textos que se contradigan.

   Un subconjunto de Markdown, el que usa el manual: títulos, párrafos,
   listas, tablas, negrita, código y enlaces. Nada de dependencias.

     node tools/make-help.cjs            escribe ayuda.html
     node tools/make-help.cjs --check    falla si el fichero no está al día

   El HTML se commitea: la página se sirve tal cual, sin compilar nada.
   ============================================================ */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const MANUAL = path.join(RAIZ, 'docs', 'manual');
const SALIDA = path.join(RAIZ, 'ayuda.html');

/* Los capítulos, en orden. El nombre del fichero da el ancla: `01-x.md` →
   `#cap-01`, que es a donde apuntan los enlaces del índice. */
const CAPITULOS = [
  { id: 'README', es: 'README.md', en: 'en/README.md', ja: 'ja/README.md' },
  { id: '01', es: '01-traductor.md', en: 'en/01-translator.md', ja: 'ja/01-traductor.md' },
  { id: '02', es: '02-digitales.md', en: 'en/02-digital.md' },
  { id: '03', es: '03-simulador.md', en: 'en/03-simulator.md' },
  { id: '04', es: '04-analisis.md', en: 'en/04-analysis.md' },
  { id: '05', es: '05-cuenta.md', en: 'en/05-account.md' },
  { id: '06', es: '06-tuerca.md', en: 'en/06-gear.md' },
  { id: '07', es: '07-atajos.md', en: 'en/07-shortcuts.md' },
  { id: '08', es: '08-formatos.md', en: 'en/08-formats.md' }
];

const esc = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* En línea: código, enlaces y negrita. El código se aparta primero para que
   lo de dentro no se toque. */
function enLinea(texto, idioma) {
  const trozos = [];
  let s = esc(texto).replace(/`([^`]+)`/g, (m, c) => {
    trozos.push('<code>' + c + '</code>');
    return '\u0000' + (trozos.length - 1) + '\u0000';
  });
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => {
    /* Un enlace a otro capítulo del manual se queda dentro de la página. */
    const cap = /^((?:en\/)?\d\d-[a-z-]+)\.md$/.exec(u);
    const href = cap ? '#cap-' + cap[1].slice(-2) + '-' + (idioma || 'es') : u;
    return '<a href="' + href + '">' + t + '</a>';
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => trozos[Number(i)]);
}

function esTabla(linea) {
  return /^\|.*\|$/.test(linea);
}

/* Markdown → HTML. Se recorre línea a línea: el manual no usa nada más
   raro que esto, y un analizador pequeño se puede leer entero. */
function aHtml(md, idioma) {
  const lineas = md.replace(/\r\n/g, '\n').split('\n');
  const salida = [];
  let i = 0;
  let lista = null;               /* 'ul' | 'ol' | null */
  const cerrarLista = () => { if (lista) { salida.push('</' + lista + '>'); lista = null; } };

  while (i < lineas.length) {
    const l = lineas[i];

    if (!l.trim()) { cerrarLista(); i++; continue; }

    const h = /^(#{1,4})\s+(.*)$/.exec(l);
    if (h) {
      cerrarLista();
      const n = Math.min(4, h[1].length + 1);   /* el h1 del capítulo es h2 */
      salida.push('<h' + n + '>' + enLinea(h[2], idioma) + '</h' + n + '>');
      i++;
      continue;
    }

    /* Tabla: la línea siguiente es el separador `| --- |`. */
    if (esTabla(l) && i + 1 < lineas.length && /^\|[\s:|-]+\|$/.test(lineas[i + 1])) {
      cerrarLista();
      const cab = l.split('|').slice(1, -1).map(c => c.trim());
      i += 2;
      const filas = [];
      while (i < lineas.length && esTabla(lineas[i])) {
        filas.push(lineas[i].split('|').slice(1, -1).map(c => c.trim()));
        i++;
      }
      salida.push('<table><thead><tr>' +
        cab.map(c => '<th>' + enLinea(c, idioma) + '</th>').join('') + '</tr></thead><tbody>' +
        filas.map(f => '<tr>' + f.map(c => '<td>' + enLinea(c, idioma) + '</td>').join('') + '</tr>').join('') +
        '</tbody></table>');
      continue;
    }

    const ul = /^-\s+(.*)$/.exec(l);
    const ol = /^\d+\.\s+(.*)$/.exec(l);
    if (ul || ol) {
      const tipo = ul ? 'ul' : 'ol';
      if (lista !== tipo) { cerrarLista(); salida.push('<' + tipo + '>'); lista = tipo; }
      salida.push('<li>' + enLinea((ul || ol)[1], idioma) + '</li>');
      i++;
      continue;
    }

    cerrarLista();
    /* Un párrafo son las líneas seguidas: el manual parte las frases al
       escribir y una negrita puede empezar en una línea y cerrar en la
       siguiente. Si se formateara línea a línea, saldría un `**` a la vista. */
    const trozo = [l];
    i++;
    while (i < lineas.length && lineas[i].trim() &&
           !/^(#{1,4})\s/.test(lineas[i]) && !/^-\s/.test(lineas[i]) &&
           !/^\d+\.\s/.test(lineas[i]) && !esTabla(lineas[i])) {
      trozo.push(lineas[i]);
      i++;
    }
    salida.push('<p>' + enLinea(trozo.join(' '), idioma) + '</p>');
  }
  cerrarLista();
  return salida.join('\n');
}

function pagina() {
  const secciones = [];
  for (const c of CAPITULOS) {
    for (const idioma of ['es', 'en', 'ja']) {
      /* F8.1 pide el japonés sólo en los capítulos de inicio: los que no lo
         tengan se quedan sin sección, y el conmutador no los echa en falta. */
      if (!c[idioma]) continue;
      const ruta = path.join(MANUAL, c[idioma]);
      if (!fs.existsSync(ruta)) throw new Error('falta el capítulo ' + c[idioma]);
      secciones.push(
        '<section class="ayuda-cap" id="cap-' + c.id + '-' + idioma + '" data-lang="' + idioma + '"' +
        (idioma === 'en' ? ' lang="en"' : idioma === 'ja' ? ' lang="ja"' : '') + '>\n' +
        aHtml(fs.readFileSync(ruta, 'utf8'), idioma) + '\n</section>'
      );
    }
  }

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>breadwire · Manual</title>
<link rel="icon" type="image/svg+xml" href="breadwire-logo.svg">
<link rel="stylesheet" href="css/fonts.css">
<script>
(function(){try{var A={'default':'#ffc83d',toast:'#00e0ff',dark:'#7dd3fc',midnight:'#a78bfa',neon:'#2ffcb4',pcb:'#e0b04a',light:'#e5484d',sepia:'#b87333',ivory:'#d97757',workbuddy:'#12c29b',deepseek:'#4d6bfe',japan:'#e8452c'};var t=JSON.parse(localStorage.getItem('wireboard.theme.v1')||'null')||{};var custom=t.base==='custom'||t.base==='custom-light';var base=(A[t.base]||custom)?t.base:'default';var accent=custom?(t.accent||'#00e0ff'):A[base];var hex=String(accent).replace('#','');if(hex.length===3)hex=hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];var n=parseInt(hex,16);if(isNaN(n))n=0x00e0ff;var d=document.documentElement;d.setAttribute('data-theme',base);d.style.setProperty('--accent',accent);d.style.setProperty('--accent-rgb',((n>>16)&255)+', '+((n>>8)&255)+', '+(n&255));}catch(_){}})();
</script>
<script>
/* Un solo fichero, dos idiomas: se enseña el que pide la aplicación. El
   idioma vive en wireboard.lang.v1, que es el que escribe la tuerca. */
(function(){try{var l=localStorage.getItem('wireboard.lang.v1')||'en';document.documentElement.setAttribute('lang',l);
var ver=function(){var d=document.querySelectorAll('[data-lang]');
for(var i=0;i<d.length;i++)d[i].hidden=(d[i].getAttribute('data-lang')!==l);
/* El japonés sólo tiene los capítulos de inicio: los que no están se leen en
   inglés (mejor que un hueco), y los que sí están no se repiten. */
if(l==='ja'){
  for(var k=0;k<d.length;k++)if(d[k].getAttribute('data-lang')==='en')d[k].hidden=false;
  var ja=document.querySelectorAll('[data-lang="ja"]');
  for(var j=0;j<ja.length;j++){
    var gem=document.getElementById(ja[j].id.replace(/-ja$/,'-en'));
    if(gem)gem.hidden=true;
  }
}
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ver);else ver();
window.addEventListener('storage',ver);}catch(e){/* sin almacén o sin idioma: se queda el de por defecto */}})();
</script>
<link rel="stylesheet" href="css/theme.css">
<link rel="stylesheet" href="css/legal.css">
<link rel="stylesheet" href="css/ayuda.css">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#14110f">
</head>
<body>
<header class="lgl-head">
  <a class="lgl-brand" href="home.html" title="Volver a breadwire"><h1>breadwire</h1></a>
  <a class="lgl-close" href="home.html" title="Cerrar" aria-label="Cerrar">✕</a>
</header>
<main class="lgl-wrap">
  <article class="lgl-doc ayuda-doc">
${secciones.join('\n')}
  </article>
</main>
</body>
</html>
`;
}

const html = pagina();
if (process.argv.includes('--check')) {
  const actual = fs.existsSync(SALIDA) ? fs.readFileSync(SALIDA, 'utf8') : '';
  if (actual !== html) {
    console.error('ayuda.html NO está al día: corre `node tools/make-help.cjs`');
    process.exitCode = 1;
  } else {
    console.log('ayuda.html al día · ' + html.length + ' bytes');
  }
} else {
  fs.writeFileSync(SALIDA, html, 'utf8');
  console.log('ayuda.html escrito · ' + html.length + ' bytes');
}
