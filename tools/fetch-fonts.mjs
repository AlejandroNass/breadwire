/* Descarga las tipografías del proyecto y las deja servidas desde casa.

     node tools/fetch-fonts.mjs

   Las siete páginas pedían tres familias a `fonts.googleapis.com`: era lo
   único que salía a internet. Este script baja el CSS de Google con una
   `User-Agent` de navegador (para que conteste con `woff2` y no con
   `ttf`), se queda con el subconjunto latino —U+0000-00FF, que es donde
   están las tildes y la eñe— y escribe:

     vendor/fonts/<familia>-<peso>.woff2
     css/fonts.css                       (los @font-face, con rutas locales)

   Sólo hace falta volver a ejecutarlo si se añade una familia o un peso.
   El japonés no está en estas familias: cae a la fuente del sistema, igual
   que caía antes de tenerlas en casa. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const FAMILIAS = [
  'DM+Mono:wght@400;500',
  'Familjen+Grotesk:wght@400;500;600',
  'JetBrains+Mono:wght@400;500;700'
];
const CSS_URL = 'https://fonts.googleapis.com/css2?' +
  FAMILIAS.map(f => 'family=' + f).join('&') + '&display=swap';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/* El subconjunto latino es el único que se queda: con U+0000-00FF ya
   entran á é í ó ú ñ ü ¿ ¡ y el resto del español. */
const LATINO = /U\+0000-00FF/;

const HEAD = `/* ============================================================
   breadwire · tipografías del proyecto, servidas desde casa
   ------------------------------------------------------------
   Antes se pedían a fonts.googleapis.com en las siete páginas: era lo
   único que salía a internet. Ahora los .woff2 viven en
   \`vendor/fonts/\` y este archivo sólo los declara.

   Tres familias, las mismas de siempre:
     · Familjen Grotesk   textos e interfaz
     · JetBrains Mono     código, valores, la tabla
     · DM Mono            la mono estrecha de los rótulos del lienzo

   Sólo el subconjunto latino (U+0000-00FF, que incluye tildes y eñe).
   El japonés no está en estas familias: cae a la fuente del sistema,
   como caía antes.

   Se genera con \`node tools/fetch-fonts.mjs\`; no hace falta tocar a mano.
   ============================================================ */
`;

const res = await fetch(CSS_URL, { headers: { 'User-Agent': UA } });
if (!res.ok) {
  console.error('Google Fonts contestó', res.status);
  process.exit(1);
}
const css = await res.text();

fs.mkdirSync(path.join(RAIZ, 'vendor', 'fonts'), { recursive: true });

const campo = (cuerpo, clave) => {
  const m = cuerpo.match(new RegExp(clave + ':\\s*([^;]+);'));
  return m ? m[1].trim() : '';
};

const hechos = [];
for (const trozo of css.split('@font-face').slice(1)) {
  const cuerpo = trozo.slice(trozo.indexOf('{') + 1, trozo.lastIndexOf('}'));
  if (!LATINO.test(campo(cuerpo, 'unicode-range'))) continue;
  const familia = campo(cuerpo, 'font-family').replace(/["']/g, '');
  const peso = campo(cuerpo, 'font-weight');
  const estilo = campo(cuerpo, 'font-style') || 'normal';
  const url = (campo(cuerpo, 'src').match(/url\(([^)]+)\)/) || [])[1];
  if (!url) continue;
  const nombre = `${familia.toLowerCase().replace(/\s+/g, '-')}-${peso}.woff2`;
  const datos = Buffer.from(await (await fetch(url, { headers: { 'User-Agent': UA } })).arrayBuffer());
  fs.writeFileSync(path.join(RAIZ, 'vendor', 'fonts', nombre), datos);
  hechos.push({ familia, peso, estilo, nombre, bytes: datos.length });
  console.log(`${familia} ${peso}`, `${(datos.length / 1024).toFixed(1)} KB`);
}

const reglas = hechos.map(f => `@font-face{
  font-family:'${f.familia}';
  font-style:${f.estilo};
  font-weight:${f.peso};
  font-display:swap;
  src:url('../vendor/fonts/${f.nombre}') format('woff2');
}`).join('\n');

fs.writeFileSync(path.join(RAIZ, 'css', 'fonts.css'), HEAD + reglas + '\n');
console.log('');
console.log(`${hechos.length} archivos · ` +
  `${(hechos.reduce((a, f) => a + f.bytes, 0) / 1024).toFixed(1)} KB · css/fonts.css escrito`);
