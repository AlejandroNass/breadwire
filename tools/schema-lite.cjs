/* ============================================================
   Validador mínimo de JSON Schema (plan 08 · C-04)
   ------------------------------------------------------------
   Lo justo para `formato/proyecto.schema.json`, sin dependencias:
   type (también lista), const, enum, required, properties,
   additionalProperties (objeto o booleano), items, pattern,
   minimum/maximum, maxLength, oneOf y $ref a «#/$defs/…».

   validate(schema, data) → [{ path, msg }]   (vacío = válido)
   ============================================================ */
'use strict';

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (Number.isInteger(v)) return 'integer';
  return typeof v;
}

function typeOk(want, v) {
  const t = typeOf(v);
  const list = Array.isArray(want) ? want : [want];
  return list.some(w => w === t || (w === 'number' && t === 'integer'));
}

function validate(root, data) {
  const errs = [];
  const resolve = s => {
    if (s && s.$ref) {
      const m = /^#\/\$defs\/(.+)$/.exec(s.$ref);
      if (!m || !root.$defs || !root.$defs[m[1]]) throw new Error('$ref no soportado: ' + s.$ref);
      return root.$defs[m[1]];
    }
    return s;
  };
  const walk = (schema, v, path, out) => {
    const s = resolve(schema);
    if (!s || typeof s !== 'object') return;
    const fail = msg => out.push({ path: path || '(raíz)', msg });
    if (s.type && !typeOk(s.type, v)) { fail(`tendría que ser ${[].concat(s.type).join(' o ')} y es ${typeOf(v)}`); return; }
    if ('const' in s && v !== s.const) fail(`tendría que valer ${JSON.stringify(s.const)}`);
    if (s.enum && !s.enum.includes(v)) fail(`${JSON.stringify(v)} no es uno de ${s.enum.map(x => JSON.stringify(x)).join(', ')}`);
    if (typeof v === 'string') {
      if (s.pattern && !new RegExp(s.pattern).test(v)) fail(`«${v}» no tiene la forma ${s.pattern}`);
      if (s.maxLength != null && v.length > s.maxLength) fail(`más de ${s.maxLength} caracteres`);
    }
    if (typeof v === 'number') {
      if (s.minimum != null && v < s.minimum) fail(`menor que ${s.minimum}`);
      if (s.maximum != null && v > s.maximum) fail(`mayor que ${s.maximum}`);
    }
    if (typeOf(v) === 'object') {
      for (const k of s.required || []) if (!(k in v)) fail(`falta «${k}»`);
      const props = s.properties || {};
      for (const [k, val] of Object.entries(v)) {
        if (props[k]) walk(props[k], val, path ? `${path}.${k}` : k, out);
        else if (s.additionalProperties === false) fail(`«${k}» no se espera aquí`);
        else if (s.additionalProperties && typeof s.additionalProperties === 'object') {
          walk(s.additionalProperties, val, path ? `${path}.${k}` : k, out);
        }
      }
    }
    if (Array.isArray(v) && s.items) v.forEach((x, i) => walk(s.items, x, `${path}[${i}]`, out));
    if (s.oneOf) {
      const okCount = s.oneOf.filter(sub => { const tmp = []; walk(sub, v, path, tmp); return !tmp.length; }).length;
      if (okCount !== 1) fail(okCount ? 'cumple más de una de las formas posibles' : 'no cumple ninguna de las formas posibles (¿falta el bloque de su `kind`?)');
    }
  };
  walk(root, data, '', errs);
  return errs;
}

module.exports = { validate };
