/* ============================================================
   Versiones del proyecto (plan 06 · N-11) — BASE
   ------------------------------------------------------------
   «Guardar versión» y «volver a una versión» sin cuenta: una foto del
   proyecto (`collectProject`, el mismo objeto que se guarda en un
   archivo) en el almacén del navegador, con su nombre y su fecha.
   Se guardan como mucho MAX por tipo de proyecto; al pasar, se tira
   la más antigua. Restaurar pasa por `applyProject`, el único camino
   para abrir un proyecto.

   Falta la interfaz (un botón en el engranaje o en la guía y la lista
   de versiones) — ver planes/ESTADO.md. Sin DOM: se prueba en node.
   ============================================================ */

import { collectProject, applyProject, hasContent } from './project-model.js';

export const VERSIONS_KEY = 'wireboard.versions.v1';
export const MAX = 20;

function store(opts) {
  if (opts && opts.storage) return opts.storage;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (_) { return null; }
}
function readAll(st) {
  try { const v = JSON.parse(st.getItem(VERSIONS_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; }
}
function writeAll(st, list) {
  try { st.setItem(VERSIONS_KEY, JSON.stringify(list)); return true; } catch (_) { return false; }
}

/* Guarda una versión del proyecto `kind` ('analog' | 'digital'). */
export function saveVersion(kind, label = '', opts = {}) {
  const st = store(opts);
  if (!st) return { ok: false, error: 'storage' };
  const project = collectProject(kind, opts);
  if (!hasContent(project)) return { ok: false, error: 'empty' };
  const now = opts.now ? opts.now() : Date.now();
  const v = { id: 'v' + now.toString(36) + Math.random().toString(36).slice(2, 6), kind: project.kind, label: String(label || '').slice(0, 80), at: now, project };
  const list = readAll(st).filter(x => x && x.id);
  list.push(v);
  /* Como mucho MAX por tipo: fuera las más antiguas de ese tipo. */
  const same = list.filter(x => x.kind === v.kind);
  const drop = new Set(same.slice(0, Math.max(0, same.length - MAX)).map(x => x.id));
  const kept = list.filter(x => !drop.has(x.id));
  if (!writeAll(st, kept)) return { ok: false, error: 'quota' };
  return { ok: true, id: v.id };
}

/* La lista, de la más nueva a la más vieja (sin el proyecto dentro). */
export function listVersions(kind, opts = {}) {
  const st = store(opts);
  if (!st) return [];
  return readAll(st).filter(x => !kind || x.kind === kind)
    .sort((a, b) => b.at - a.at)
    .map(({ id, kind: k, label, at }) => ({ id, kind: k, label, at }));
}

export function restoreVersion(id, opts = {}) {
  const st = store(opts);
  if (!st) return { ok: false, error: 'storage' };
  const v = readAll(st).find(x => x.id === id);
  if (!v) return { ok: false, error: 'not_found' };
  return applyProject(v.project, opts);
}

export function deleteVersion(id, opts = {}) {
  const st = store(opts);
  if (!st) return false;
  return writeAll(st, readAll(st).filter(x => x.id !== id));
}
