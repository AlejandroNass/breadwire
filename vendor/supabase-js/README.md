# @supabase/supabase-js vendorizado

`supabase.mjs` es el SDK de Supabase **empaquetado en un solo archivo ESM sin
imports externos**, para que breadwire siga sin depender de ningún CDN.

| | |
| --- | --- |
| Versión | `@supabase/supabase-js@2.118.0` |
| Tamaño | 217,5 KB (minificado) |
| sha256 | `a6eb850d887fb65805f8c3650a68ae646c86d660fe88283e528c669f2d643368` |

## Cómo se regenera

El bundle se hace con **esbuild** fuera del repo (es una herramienta de
compilación, no una dependencia del producto). Con el espacio de trabajo de Node
del entorno:

```bash
cd <espacio-de-trabajo>
npm install --no-audit --no-fund esbuild@0.25.10 @supabase/supabase-js@2.118.0
printf "export { createClient } from '@supabase/supabase-js';\n" > entry.mjs
./node_modules/.bin/esbuild entry.mjs --bundle --format=esm --platform=browser \
  --target=es2020 --minify --legal-comments=none --outfile=supabase.mjs
```

Y se copia a este directorio. Comprobación después de copiar:

```bash
grep -oE '(import|from)\s*"[^"]+"' supabase.mjs    # no debe imprimir nada
```

## Por qué no se baja de un CDN con `?bundle`

`https://esm.sh/@supabase/supabase-js@2?bundle` devuelve un archivo de 178 bytes
que a su vez importa `/node/buffer.mjs` y `/node/process.mjs` del propio
esm.sh: tres peticiones externas y dos polyfills de Node que en un navegador no
hacen falta. Con `--platform=browser` de esbuild no entra ninguno de los dos.

## Cómo se carga

No se carga nunca por defecto: `js/auth/client.js` lo pide con `import()` la
primera vez que alguien pulsa «Iniciar sesión», y solo si
`js/auth/config.js` tiene URL y clave. Con la configuración vacía no se
descarga (lo comprueba `tools/t-account.cjs`).
