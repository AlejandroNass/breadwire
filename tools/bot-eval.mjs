#!/usr/bin/env node
/* ============================================================
   Banco de evaluación del asistente · plan 04 · B-02
   ============================================================
   Las 60 peticiones de `tests/bot/cases.json` pasan por el MISMO
   camino que en la aplicación:

     proveedor → extractJson → validate.js → build.js

   y se contrastan con criterios verificables (`expect`), no con la
   prosa del modelo. Sirve para dos cosas:

     · `--provider webllm-mock` (de serie): regresión de todo el
       circuito sin red. Cada caso trae la respuesta que daría un
       modelo (`mock`) y, en algunos, una primera respuesta mala
       (`first`) para medir el bucle de corrección.
     · `--provider gemini|groq|proxy`: mide un modelo de verdad con
       las mismas peticiones. Gemini y Groq llevan el prompt de
       sistema de `api/_lib/prompt.js`; `proxy` llama a `/api/bot`
       del servidor que se le diga. Las claves van por entorno
       (`GEMINI_API_KEY`, `GROQ_API_KEY`) y nunca se imprimen.

   Uso:
     node tools/bot-eval.mjs                         # mock, 60 casos
     node tools/bot-eval.mjs --only analog --verbose
     node tools/bot-eval.mjs --provider gemini --limit 10
     node tools/bot-eval.mjs --provider proxy --url http://127.0.0.1:3000
     node tools/bot-eval.mjs --min 95                # umbral de aceptación

   Sale con 1 si el porcentaje válido tras correcciones no llega a
   `--min` (90 por defecto, el de la definición de terminado).
   ============================================================ */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CASES_FILE = path.join(ROOT, 'tests', 'bot', 'cases.json');
const require = createRequire(import.meta.url);

export const CASE_KINDS = ['digital', 'analog', 'arduino'];

/* ------------------------------------------------------------
   De la propuesta al resultado: lo que hay que comprobar
   ------------------------------------------------------------ */
const normExpr = s => String(s || '').toUpperCase().replace(/\s+/g, '').replace(/[·*]/g, '·').replace(/~/g, "'");

function onesOf(cells, out = 0) {
  const out1 = [];
  (cells || []).forEach((row, i) => { if (row && row[out] === 1) out1.push(i); });
  return out1;
}

/* `expect` es una lista de condiciones, no una foto del JSON:
   el modelo puede escribir otro título o explicación y seguir bien. */
export function checkExpect(expect = {}, res) {
  const fails = [];
  const json = (res && res.json) || {};
  const result = (res && res.result) || {};
  const netlist = result.netlist || null;
  const comps = netlist ? netlist.components : [];

  if (!res || !res.ok) {
    fails.push('no se construyó: ' + ((res && res.errors && res.errors.slice(0, 3).join('; ')) || 'sin resultado'));
    return fails;
  }
  if (expect.intent && json.intent !== expect.intent) fails.push(`intent ${json.intent} ≠ ${expect.intent}`);
  if (expect.nVars != null && result.nVars !== expect.nVars) fails.push(`nVars ${result.nVars} ≠ ${expect.nVars}`);
  if (expect.nOuts != null && result.nOuts !== expect.nOuts) fails.push(`nOuts ${result.nOuts} ≠ ${expect.nOuts}`);
  if (expect.truthOnes && JSON.stringify(onesOf(result.cells, 0)) !== JSON.stringify(expect.truthOnes)) {
    fails.push(`salida 1 en ${JSON.stringify(onesOf(result.cells, 0))} ≠ ${JSON.stringify(expect.truthOnes)}`);
  }
  if (expect.outputsOnes) {
    expect.outputsOnes.forEach((list, o) => {
      const got = onesOf(result.cells, o);
      if (JSON.stringify(got) !== JSON.stringify(list)) fails.push(`salida ${o + 1} en ${JSON.stringify(got)} ≠ ${JSON.stringify(list)}`);
    });
  }
  if (expect.expr && normExpr((result.exprs || [])[0]) !== normExpr(expect.expr)) {
    fails.push(`expresión ${(result.exprs || [])[0]} ≠ ${expect.expr}`);
  }
  for (const t of expect.types || []) if (!comps.some(c => c.type === t)) fails.push(`falta una pieza ${t}`);
  for (const [t, n] of Object.entries(expect.counts || {})) {
    const got = comps.filter(c => c.type === t).length;
    if (got !== n) fails.push(`${t}: ${got} ≠ ${n}`);
  }
  if (expect.minParts != null && comps.length < expect.minParts) fails.push(`${comps.length} piezas < ${expect.minParts}`);
  if (expect.hasSketch && !(result.sketch || '').trim()) fails.push('sin sketch');
  if (expect.sketchIncludes) {
    for (const s of expect.sketchIncludes) if (!String(result.sketch || '').includes(s)) fails.push(`el sketch no contiene «${s}»`);
  }
  if (expect.netCount != null) {
    const got = Object.keys(netlist && netlist.nets || {}).length;
    if (got !== expect.netCount) fails.push(`${got} redes ≠ ${expect.netCount}`);
  }
  return fails;
}

/* ------------------------------------------------------------
   Cargar el catálogo y las herramientas de breadwire
   ------------------------------------------------------------ */
export async function loadDeps() {
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'js/bot/catalog.json'), 'utf8'));
  const circuitMod = await import(new URL('../js/digital/circuit.js', import.meta.url));
  const tableMod = await import(new URL('../js/digital/table.js', import.meta.url));
  const compilerMod = await import(new URL('../js/digital/arduino/compiler.js', import.meta.url));
  return {
    catalog,
    deps: {
      fromTable: circuitMod.fromTable,
      expressionOf: tableMod.expressionOf,
      fillFromExpression: tableMod.fillFromExpression,
      makeCells: tableMod.makeCells,
      compile: compilerMod.compile
    }
  };
}

export function readCases(file = CASES_FILE) {
  const cases = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(cases)) throw new Error('cases.json tiene que ser un array');
  return cases;
}

/* ------------------------------------------------------------
   Proveedores
   ------------------------------------------------------------ */
const LANGS = { es: 'Spanish', en: 'English', ja: 'Japanese' };

function mockProvider() {
  return async (caseData, messages, attempt) => {
    if (attempt === 1 && caseData.first) return { json: JSON.stringify(caseData.first), provider: 'webllm-mock' };
    return { json: JSON.stringify(caseData.mock), provider: 'webllm-mock' };
  };
}

async function jsonFetch(url, init, ms = 30000) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  try {
    const r = await fetch(url, ctrl ? { ...init, signal: ctrl.signal } : init);
    const body = await r.json().catch(() => null);
    return { r, body };
  } finally { if (timer) clearTimeout(timer); }
}

function geminiProvider(env) {
  const key = env.GEMINI_API_KEY;
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
  return async (caseData, messages, attempt, system) => {
    if (!key) throw new Error('falta GEMINI_API_KEY');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const { r, body } = await jsonFetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json', maxOutputTokens: 4096 }
      })
    });
    if (!r.ok) throw new Error('gemini HTTP ' + r.status);
    const text = body && body.candidates && body.candidates[0] && body.candidates[0].content &&
      body.candidates[0].content.parts && body.candidates[0].content.parts.map(p => p.text || '').join('');
    if (!text) throw new Error('gemini sin texto');
    const u = body.usageMetadata || {};
    return { json: text, provider: 'gemini', usage: { input: u.promptTokenCount || 0, output: u.candidatesTokenCount || 0 } };
  };
}

function groqProvider(env) {
  const key = env.GROQ_API_KEY;
  const model = env.GROQ_MODEL || 'llama-3.3-70b-versatile';
  return async (caseData, messages, attempt, system) => {
    if (!key) throw new Error('falta GROQ_API_KEY');
    const { r, body } = await jsonFetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [{ role: 'system', content: system }, ...messages],
        response_format: { type: 'json_object' }
      })
    });
    if (!r.ok) throw new Error('groq HTTP ' + r.status);
    const text = body && body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content;
    if (!text) throw new Error('groq sin texto');
    const u = body.usage || {};
    return { json: text, provider: 'groq', usage: { input: u.prompt_tokens || 0, output: u.completion_tokens || 0 } };
  };
}

function proxyProvider(base) {
  return async (caseData, messages, attempt, system, context) => {
    const { r, body } = await jsonFetch(String(base).replace(/\/+$/, '') + '/api/bot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages, context, attempt })
    });
    if (!r.ok) throw new Error('proxy HTTP ' + r.status + (body && body.error ? ' (' + body.error + ')' : ''));
    if (!body || body.json == null) throw new Error('proxy sin json');
    return { json: body.json, provider: body.provider || 'proxy', usage: body.usage };
  };
}

export function makeProvider(name, env = process.env, opts = {}) {
  switch (name) {
    case 'webllm-mock': return { needsSystem: false, call: mockProvider() };
    case 'gemini': return { needsSystem: true, call: geminiProvider(env) };
    case 'groq': return { needsSystem: true, call: groqProvider(env) };
    case 'proxy': return { needsSystem: false, call: proxyProvider(opts.url || 'http://127.0.0.1:3000') };
    default: throw new Error(`proveedor desconocido: ${name}`);
  }
}

/* ------------------------------------------------------------
   runner
   ------------------------------------------------------------ */
export async function runBank({
  cases, provider = 'webllm-mock', env = process.env, url,
  catalog, deps, min = 90, only = null, limit = 0, onCase = null
} = {}) {
  const loaded = catalog && deps ? { catalog, deps } : await loadDeps();
  const prov = makeProvider(provider, env, { url });
  const { runAssistant } = await import(new URL('../js/bot/run.js', import.meta.url));
  const { buildSystemPrompt } = require(path.join(ROOT, 'api/_lib/prompt.js'));

  const selected = (cases || readCases()).filter(c =>
    !only || c.kind === only || String(c.id).includes(only)
  ).slice(0, limit > 0 ? limit : undefined);

  const results = [];
  for (const caseData of selected) {
    const context = { lang: 'es', ...(caseData.context || {}) };
    const system = prov.needsSystem ? buildSystemPrompt(context) : '';
    let usage = { input: 0, output: 0 };
    let ms = 0;
    const call = async (messages, attempt) => {
      const t0 = Date.now();
      const out = await prov.call(caseData, messages, attempt, system, context);
      ms += Date.now() - t0;
      if (out && out.usage) { usage.input += out.usage.input || 0; usage.output += out.usage.output || 0; }
      return out;
    };
    let res;
    try {
      res = await runAssistant({ messages: [{ role: 'user', content: caseData.prompt }], context, call, catalog: loaded.catalog, deps: loaded.deps });
    } catch (e) {
      res = { ok: false, fatal: true, error: 'provider', message: e && e.message, errors: [String(e && e.message)], log: [] };
    }
    const fails = res && res.fatal ? ['proveedor: ' + (res.message || res.error)] : checkExpect(caseData.expect, res);
    const row = {
      id: caseData.id,
      kind: caseData.kind,
      prompt: caseData.prompt,
      ok: fails.length === 0,
      firstOk: !!(res && res.log && res.log[0] && res.log[0].ok),
      attempts: res && res.attempts || 0,
      fails,
      ms,
      usage,
      provider: (res && res.log && res.log[0] && res.log[0].provider) || provider
    };
    results.push(row);
    if (onCase) onCase(row);
  }
  return summarize(results, min);
}

export function summarize(results, min = 90) {
  const total = results.length;
  const good = results.filter(r => r.ok).length;
  const first = results.filter(r => r.firstOk).length;
  const pct = n => total ? Math.round((n / total) * 100) : 0;
  const withUsage = results.filter(r => r.usage && (r.usage.input || r.usage.output));
  const tokens = withUsage.length
    ? Math.round(withUsage.reduce((s, r) => s + r.usage.input + r.usage.output, 0) / withUsage.length)
    : 0;
  const avgMs = total ? Math.round(results.reduce((s, r) => s + r.ms, 0) / total) : 0;
  return {
    total,
    good,
    first,
    afterPct: pct(good),
    firstPct: pct(first),
    avgMs,
    tokens,
    min,
    pass: pct(good) >= min,
    failures: results.filter(r => !r.ok)
  };
}

/* ------------------------------------------------------------
   CLI
   ------------------------------------------------------------ */
function parseArgs(argv) {
  const out = { provider: 'webllm-mock', min: 90, limit: 0, only: null, verbose: false, json: null, url: 'http://127.0.0.1:3000' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--provider') out.provider = argv[++i];
    else if (a === '--min') out.min = Number(argv[++i]);
    else if (a === '--limit') out.limit = Number(argv[++i]);
    else if (a === '--only') out.only = argv[++i];
    else if (a === '--url') out.url = argv[++i];
    else if (a === '--json') out.json = argv[++i];
    else if (a === '--verbose' || a === '-v') out.verbose = true;
    else if (a === '--help' || a === '-h') out.help = true;
    else throw new Error('opción desconocida: ' + a);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('node tools/bot-eval.mjs [--provider webllm-mock|gemini|groq|proxy] [--only digital|analog|arduino|<id>] [--limit N] [--min 90] [--verbose] [--json salida.json]');
    return;
  }
  if (args.provider === 'gemini' && !process.env.GEMINI_API_KEY) {
    console.error('Falta GEMINI_API_KEY en el entorno (no la escribas en el repositorio).');
    process.exitCode = 1;
    return;
  }
  if (args.provider === 'groq' && !process.env.GROQ_API_KEY) {
    console.error('Falta GROQ_API_KEY en el entorno (no la escribas en el repositorio).');
    process.exitCode = 1;
    return;
  }
  const cases = readCases();
  const kinds = Object.fromEntries(CASE_KINDS.map(k => [k, cases.filter(c => c.kind === k).length]));
  console.log(`Banco del asistente · ${cases.length} casos (${kinds.digital} digitales, ${kinds.analog} analógicos, ${kinds.arduino} Arduino)`);
  console.log(`Proveedor: ${args.provider}${args.provider === 'proxy' ? ' · ' + args.url : ''}\n`);

  const out = await runBank({
    cases,
    provider: args.provider,
    url: args.url,
    min: args.min,
    only: args.only,
    limit: args.limit,
    onCase: r => {
      const tag = r.ok ? 'ok   ' : 'FALLA';
      const extra = r.attempts > 1 ? ` · ${r.attempts} intentos` : '';
      const line = `${tag} ${r.id}${extra}`;
      console.log(line);
      if (!r.ok) for (const f of r.fails) console.log('        ' + f);
    }
  });

  console.log(`\nVálidos a la primera: ${out.first}/${out.total} (${out.firstPct} %)`);
  console.log(`Válidos tras correcciones: ${out.good}/${out.total} (${out.afterPct} %)`);
  console.log(`Latencia media: ${out.avgMs} ms · tokens medios: ${out.tokens || '—'}`);
  if (out.failures.length) console.log(`Fallos: ${out.failures.map(f => f.id).join(', ')}`);

  if (args.json) {
    fs.writeFileSync(args.json, JSON.stringify(out, null, 2) + '\n');
    console.log(`Informe: ${args.json}`);
  }
  if (!out.pass) {
    console.log(`\nPor debajo del umbral (${out.min} %).`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(e && e.message || e); process.exit(1); });
}
