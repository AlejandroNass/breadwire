'use strict';
/* ============================================================
   Auditoría funcional: catálogo, menús e idiomas.
   ------------------------------------------------------------
   No repite lo que ya hacen las suites. Añade lo que no estaba:
     · cada una de las 119 piezas se COLOCA en una placa de verdad y el
       motor la simula sin lanzar;
     · cada pieza tiene símbolo y metadatos;
     · cada entrada de menú tiene estado coherente y motivo si está en «no
       aplica», y los ids no se repiten;
     · los dos diccionarios tienen las mismas claves y ninguna huérfana.
   ============================================================ */
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const mod = p => import(pathToFileURL(path.join(RAIZ, 'js', p)).href);

const fallos = [];
const notas = [];

(async () => {
  /* ---------- 1 · catálogo: colocar y simular cada pieza ---------- */
  const cat = await mod('digital/lab/catalog.js');
  const eng = await mod('digital/lab/engine.js');
  const sym = await mod('digital/chip-symbols.js');

  const chips = cat.LAB_CHIPS;
  const tipos = Object.keys(chips);
  let colocadas = 0;
  let simuladas = 0;

  for (const tipo of tipos) {
    const def = chips[tipo];
    /* Estructura declarada */
    if (!def || typeof def !== 'object') { fallos.push(`catálogo: «${tipo}» no es un objeto`); continue; }
    const patas = def.pins || def.pinNames || def.nPins;
    if (!patas) fallos.push(`catálogo: «${tipo}» no declara patas`);

    /* Metadatos para dibujar */
    let meta = null;
    try { meta = sym.chipMeta(tipo); } catch (e) { fallos.push(`símbolo: chipMeta('${tipo}') lanza: ${e.message}`); }
    if (!meta) fallos.push(`símbolo: «${tipo}» no tiene metadatos (chipMeta devuelve nada)`);

    /* Colocar en una placa limpia y simular */
    try {
      const lab = eng.createLab();
      const comp = eng.addChip(lab, tipo, 2, true, 0);
      if (!comp) { fallos.push(`motor: addChip('${tipo}') no devuelve pieza`); continue; }
      colocadas++;
      eng.settle(lab);
      simuladas++;
    } catch (e) {
      fallos.push(`motor: «${tipo}» falla al colocarse o simular: ${e.message}`);
    }
  }

  notas.push(`catálogo: ${tipos.length} piezas declaradas · ${colocadas} colocadas · ${simuladas} simuladas`);

  /* Grupos de la paleta: ninguna pieza fuera de un grupo y viceversa */
  const enGrupos = new Set();
  for (const g of cat.CHIP_GROUPS) for (const c of (g.chips || g.items || [])) enGrupos.add(typeof c === 'string' ? c : c.id);
  for (const tipo of tipos) if (!enGrupos.has(tipo)) fallos.push(`paleta: «${tipo}» no aparece en ningún grupo`);
  for (const id of enGrupos) if (!chips[id]) fallos.push(`paleta: el grupo cita «${id}», que no está en el catálogo`);
  notas.push(`paleta: ${cat.CHIP_GROUPS.length} grupos · ${enGrupos.size} piezas referenciadas`);

  /* ---------- 2 · menús ---------- */
  const menu = await mod('digital/menu-tree.js');
  const items = menu.allItems();
  const vistos = new Set();
  let conMotivo = 0, conAccion = 0, na = 0;
  for (const it of items) {
    if (!it.id) fallos.push('menú: entrada sin id');
    if (vistos.has(it.id)) fallos.push(`menú: id repetido «${it.id}»`);
    vistos.add(it.id);
    if (!it.label) fallos.push(`menú: «${it.id}» sin rótulo`);
    if (it.st === 'na') {
      na++;
      if (!it.why) fallos.push(`menú: «${it.id}» está en «no aplica» y no dice por qué`);
      else conMotivo++;
    } else if (it.st === 'hecho') {
      if (!it.act && !it.dyn) fallos.push(`menú: «${it.id}» está hecho y no tiene acción`);
      else conAccion++;
    } else if (it.st) {
      fallos.push(`menú: «${it.id}» tiene un estado desconocido «${it.st}»`);
    }
  }
  notas.push(`menús: ${menu.MENUS.length} menús · ${items.length} entradas · ${na} en «no aplica» (${conMotivo} con motivo) · ${conAccion} con acción`);

  /* findItem resuelve todos los ids y falla con uno inventado */
  for (const id of vistos) {
    if (!menu.findItem(id)) fallos.push(`menú: findItem('${id}') no lo encuentra`);
  }
  if (menu.findItem('__no_existe__')) fallos.push('menú: findItem devuelve algo para un id inventado');

  /* La búsqueda no revienta con cadena vacía ni con basura */
  try {
    menu.searchActions('');
    menu.searchActions('zzzzzz');
    menu.searchActions('a');
  } catch (e) {
    fallos.push(`menú: searchActions lanza: ${e.message}`);
  }

  /* ---------- 3 · diccionarios ---------- */
  const es = await mod('i18n.js');
  const ja = await mod('i18n-ja.js');
  const en = es.DICT.en || {};
  const jp = ja.JA || {};
  const clavesEn = Object.keys(en);
  const clavesJa = Object.keys(jp);

  const faltanEnJa = clavesEn.filter(k => !(k in jp));
  const sobranJa = clavesJa.filter(k => !(k in en));
  if (faltanEnJa.length) fallos.push(`i18n: ${faltanEnJa.length} claves sin japonés (p. ej. «${faltanEnJa[0]}»)`);
  if (sobranJa.length) fallos.push(`i18n: ${sobranJa.length} claves en japonés que no están en inglés`);

  let vacias = 0;
  for (const k of clavesEn) if (!String(en[k] || '').trim()) vacias++;
  for (const k of clavesJa) if (!String(jp[k] || '').trim()) vacias++;
  if (vacias) fallos.push(`i18n: ${vacias} traducciones vacías`);

  /* Claves que pide el código: se buscan los t('…') literales de todo js/ */
  const ficheros = [];
  (function rec(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) rec(p);
      else if (e.name.endsWith('.js')) ficheros.push(p);
    }
  })(path.join(RAIZ, 'js'));
  let fuente = '';
  for (const f of ficheros) fuente += fs.readFileSync(f, 'utf8') + '\n';

  /* Una clave que lleva una barra invertida se escribe doblada en el fuente
     (`\\{a}` para la clave `\{a}`), así que hay que buscar las dos formas: si
     no, la única clave con barra del diccionario sale como huérfana. */
  const huerfanas = clavesEn.filter(k => {
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const doblada = k.replace(/\\/g, '\\\\');
    return !fuente.includes(k) && !fuente.includes(doblada) && !new RegExp(esc).test(fuente);
  });
  if (huerfanas.length) {
    notas.push(`i18n: ${huerfanas.length} claves que no pide ningún literal:`);
    for (const k of huerfanas) notas.push(`    · «${k}»`);
  }

  notas.push(`i18n: ${clavesEn.length} claves en inglés · ${clavesJa.length} en japonés · ${es.LANGS.length} idiomas declarados`);

  /* t() resuelve en los dos idiomas y deja pasar lo desconocido */
  for (const lang of ['es', 'en', 'ja']) {
    try {
      es.setLang(lang);
      const s = es.t('Guardar');
      if (!s) fallos.push(`i18n: t('Guardar') vacío en «${lang}»`);
    } catch (e) {
      fallos.push(`i18n: setLang('${lang}') o t() lanza: ${e.message}`);
    }
  }

  /* ---------- salida ---------- */
  for (const n of notas) console.log('  ' + n);
  console.log('');
  if (fallos.length) {
    console.log('--- FALLOS (' + fallos.length + ') ---');
    for (const f of fallos) console.log('  ✗ ' + f);
    process.exit(1);
  }
  console.log('FUNCIONAL: 0 fallos');
})().catch(e => { console.error('la auditoría se rompió:', e); process.exit(2); });
