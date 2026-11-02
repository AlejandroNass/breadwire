/* ============================================================
   Clase · las tres pantallas del paquete (plan 06 · N-12)
   ------------------------------------------------------------
   Un profesor sin cuenta ni nube prepara un archivo con la lista de
   retos, los alumnos lo abren y entregan su resultado, y el profesor
   suelta los resultados y se lleva la hoja en CSV. Nada viaja a
   ningún servidor: los archivos van por correo o por la plataforma
   del colegio.

   La lógica vive en `classpack.js` (puro y probado). Aquí sólo se
   pinta y se descargan los archivos.
   ============================================================ */

import { t, lang } from './i18n.js';
import {
  buildClassPack, parseClassPack, studentResult, readResults, toCsv,
  CLASSPACK_EXT, CLASSPACK_RESULT_EXT
} from './classpack.js';

const RETOS_URL = 'ejemplos/retos/index.json';
/* Los retos que el alumno ya ha resuelto en este equipo (los apunta la
   barra de retos del entorno digital). */
const DONE_KEY = 'wireboard.challenge.done.v1';

const $ = id => document.getElementById(id);

function descargar(nombre, texto, tipo = 'application/json') {
  const b = new Blob([texto], { type: tipo + ';charset=utf-8' });
  const u = URL.createObjectURL(b);
  const a = document.createElement('a');
  a.href = u;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
  return nombre;
}

function nombreDeArchivo(titulo, ext) {
  const base = String(titulo || 'clase').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'clase';
  return base + ext;
}

function aviso(el, texto, esError = false) {
  if (!el) return;
  el.hidden = !texto;
  el.className = 'cl-note' + (esError ? ' err' : '');
  el.textContent = texto || '';
}

function retosResueltos() {
  try {
    const raw = localStorage.getItem(DONE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.map(String) : [];
  } catch (_) { return []; }
}

function leerArchivo(file) {
  return new Promise((ok, mal) => {
    const fr = new FileReader();
    fr.onload = () => ok(String(fr.result || ''));
    fr.onerror = () => mal(fr.error || new Error('lectura'));
    fr.readAsText(file);
  });
}

/* El título de un reto viene en los tres idiomas (`{es, en, ja}`), así que se
   elige el de la interfaz; si viniera como texto suelto, se deja tal cual. El
   `t()` de la casa no sirve aquí: la clave sería el título entero y estos
   textos son datos, no cadenas de la interfaz. */
function tituloDe(it) {
  if (!it) return '';
  if (typeof it.title === 'string') return it.title;
  const v = it.title || {};
  return v[lang()] || v.es || v.en || it.id || '';
}

/* ---------- 1 · crear el paquete ---------- */
let retos = [];
const elegidos = new Set();

function pintarRetos() {
  const caja = $('clPick');
  if (!caja) return;
  caja.innerHTML = '';
  for (const it of retos) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cl-chip';
    b.dataset.id = it.id;
    b.setAttribute('aria-pressed', elegidos.has(it.id) ? 'true' : 'false');
    b.textContent = tituloDe(it);
    if (it.level) b.dataset.level = it.level;
    b.addEventListener('click', () => {
      if (elegidos.has(it.id)) elegidos.delete(it.id); else elegidos.add(it.id);
      b.setAttribute('aria-pressed', elegidos.has(it.id) ? 'true' : 'false');
      contar();
    });
    caja.append(b);
  }
  contar();
}

function contar() {
  const el = $('clCount');
  if (!el) return;
  el.textContent = elegidos.size
    ? t('{n} de {m} retos elegidos', { n: elegidos.size, m: retos.length })
    : t('Ningún reto elegido');
}

function construir() {
  const nota = $('clBuildNote');
  if (!elegidos.size) { aviso(nota, t('Elige al menos un reto.'), true); return null; }
  const pack = buildClassPack({
    title: ($('clTitle').value || '').trim(),
    teacher: ($('clTeacher').value || '').trim(),
    notes: ($('clNotes').value || '').trim(),
    /* En el orden en que se ven, no en el que se pulsaron. */
    challenges: retos.map(r => r.id).filter(id => elegidos.has(id))
  });
  const nombre = descargar(nombreDeArchivo(pack.title, CLASSPACK_EXT), JSON.stringify(pack, null, 2));
  aviso(nota, t('El paquete se ha descargado: {name}.', { name: nombre }));
  return pack;
}

/* ---------- 2 · abrirlo como alumno ---------- */
let pack = null;

function pintarPack() {
  const caja = $('clPack');
  if (!caja || !pack) return;
  const ids = new Set(retos.map(r => r.id));
  const porId = new Map(retos.map(r => [r.id, r]));
  const faltan = pack.challenges.filter(id => !ids.has(id));
  const hechos = new Set(retosResueltos());
  const filas = pack.challenges.map(id => {
    const it = porId.get(id);
    const li = document.createElement('li');
    li.className = 'cl-task';
    if (it) {
      li.dataset.id = id;
      const a = document.createElement('a');
      a.href = 'digital.html#reto=' + encodeURIComponent(id);
      a.textContent = tituloDe(it);
      li.append(a);
      if (hechos.has(id)) {
        const ok = document.createElement('span');
        ok.className = 'cl-ok';
        ok.textContent = t('hecho');
        li.append(ok);
      }
    } else {
      li.classList.add('cl-miss');
      li.dataset.id = id;
      li.textContent = t('{id} (no está en esta versión)', { id });
    }
    return li;
  });
  const head = document.createElement('div');
  head.className = 'cl-pack-head';
  const h = document.createElement('h3');
  h.textContent = pack.title;
  head.append(h);
  if (pack.teacher) {
    const p = document.createElement('p');
    p.className = 'cl-sub';
    p.textContent = t('Profesor: {name}', { name: pack.teacher });
    head.append(p);
  }
  const ul = document.createElement('ul');
  ul.className = 'cl-tasks';
  ul.id = 'clTasks';
  ul.append(...filas);
  const out = [head];
  if (pack.notes) {
    const n = document.createElement('p');
    n.className = 'cl-notes';
    n.textContent = pack.notes;
    out.push(n);
  }
  out.push(ul);
  if (faltan.length) {
    const w = document.createElement('p');
    w.className = 'cl-note err';
    w.textContent = t('{n} de los retos del paquete no están en esta versión de breadwire.', { n: faltan.length });
    out.push(w);
  }
  caja.innerHTML = '';
  caja.append(...out);
  caja.hidden = false;
  $('clNameWrap').hidden = false;
  $('clResult').hidden = false;
  $('clSheet').hidden = false;
}

async function abrir(file) {
  const err = $('clPackErr');
  if (!file) return;
  let texto = '';
  try { texto = await leerArchivo(file); }
  catch (_) { aviso(err, t('No se pudo leer el archivo.'), true); return; }
  const res = parseClassPack(texto, retos.map(r => r.id));
  if (!res.ok) {
    const motivo = {
      json: t('El archivo no es un JSON válido.'),
      not_classpack: t('Ese archivo no es un paquete de clase.'),
      format: t('El paquete es de otra versión de breadwire.'),
      empty: t('El paquete no tiene retos.')
    }[res.error] || t('Ese archivo no es un paquete de clase.');
    aviso(err, motivo, true);
    pack = null;
    $('clPack').hidden = true;
    $('clNameWrap').hidden = true;
    $('clResult').hidden = true;
    $('clSheet').hidden = true;
    return;
  }
  aviso(err, '');
  pack = res.pack;
  pintarPack();
}

function entregar() {
  const nota = $('clPackErr');
  if (!pack) return;
  const alumno = ($('clName').value || '').trim();
  if (!alumno) { aviso(nota, t('Escribe tu nombre para entregar.'), true); return; }
  aviso(nota, '');
  const r = studentResult(pack, alumno, retosResueltos());
  const nombre = descargar(nombreDeArchivo(alumno, CLASSPACK_RESULT_EXT), JSON.stringify(r, null, 2));
  let ok = $('clResultNote');
  if (!ok) {
    ok = document.createElement('p');
    ok.className = 'cl-note';
    ok.id = 'clResultNote';
    $('clResult').after(ok);
  }
  ok.hidden = false;
  ok.textContent = t('Tu resultado se ha descargado: {name}.', { name: nombre });
}

/* ---------- 3 · la hoja del profesor ---------- */
let hoja = null;

async function corregir(files) {
  const nota = $('clSheetNote');
  if (!pack) return;
  const leidos = [];
  for (const f of files || []) {
    try {
      const txt = await leerArchivo(f);
      const obj = JSON.parse(txt);
      if (obj && obj.type === 'classresult') leidos.push(obj);
    } catch (_) { /* un archivo que no es un resultado se queda fuera y se dice abajo */ }
  }
  if (!leidos.length) {
    aviso(nota, t('No hay resultados que se puedan leer.'), true);
    return;
  }
  hoja = readResults(pack, leidos);
  const caja = $('clSheetBody');
  const tabla = document.createElement('table');
  tabla.className = 'cl-table';
  tabla.id = 'clTable';
  const thead = document.createElement('thead');
  const trh = document.createElement('tr');
  for (const txt of [t('Alumno'), ...hoja.columns, t('Aciertos')]) {
    const th = document.createElement('th');
    th.textContent = txt;
    trh.append(th);
  }
  thead.append(trh);
  const tbody = document.createElement('tbody');
  for (const r of hoja.rows) {
    const tr = document.createElement('tr');
    const td0 = document.createElement('td');
    td0.textContent = r.student || t('sin nombre');
    tr.append(td0);
    for (const v of r.passed) {
      const td = document.createElement('td');
      td.className = v ? 'cl-yes' : 'cl-no';
      td.textContent = v ? t('Sí') : t('No');
      tr.append(td);
    }
    const tdn = document.createElement('td');
    tdn.textContent = r.passed.filter(Boolean).length + '/' + hoja.columns.length;
    tr.append(tdn);
    tbody.append(tr);
  }
  const trf = document.createElement('tr');
  trf.className = 'cl-total';
  const td1 = document.createElement('td');
  td1.textContent = t('Total');
  trf.append(td1);
  for (const n of hoja.totals) {
    const td = document.createElement('td');
    td.textContent = n + '/' + hoja.rows.length;
    trf.append(td);
  }
  trf.append(document.createElement('td'));
  tbody.append(trf);
  tabla.append(thead, tbody);
  caja.innerHTML = '';
  caja.append(tabla);
  caja.hidden = false;
  $('clCsv').hidden = false;
  aviso(nota, t('Resultados de {n} alumnos.', { n: hoja.rows.length }));
}

function csv() {
  if (!pack || !hoja) return;
  const texto = toCsv(pack, hoja, {
    student: t('Alumno'), yes: t('Sí'), no: t('No'), total: t('Total'), hits: t('Aciertos')
  });
  const nombre = descargar(nombreDeArchivo(pack.title + '-hoja', '.csv'), texto, 'text/csv');
  aviso($('clSheetNote'), t('La hoja se ha descargado: {name}.', { name: nombre }));
}

/* ---------- arranque ---------- */
async function cargarRetos() {
  try {
    const r = await fetch(RETOS_URL, { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    retos = Array.isArray(j.items) ? j.items : [];
  } catch (_) { retos = []; }
  pintarRetos();
}

function montar() {
  const b = $('clBuild');
  if (!b) return;
  b.addEventListener('click', construir);
  $('clFile').addEventListener('change', ev => {
    const f = ev.target.files && ev.target.files[0];
    abrir(f);
  });
  $('clResult').addEventListener('click', entregar);
  $('clResults').addEventListener('change', ev => corregir(ev.target.files));
  $('clCsv').addEventListener('click', csv);
  cargarRetos();
}

/* Sonda para las pruebas: el estado sin tocar el DOM. */
window.__bwclase = {
  retos: () => retos.map(r => r.id),
  elegidos: () => [...elegidos],
  pack: () => pack,
  hoja: () => hoja
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
else montar();
