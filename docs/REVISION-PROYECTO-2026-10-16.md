# Revisión profunda de breadwire — estado actual

**Fecha:** 16 de octubre de 2026
**Alcance:** todo el repositorio (código, pruebas, documentación, despliegue).
**Método:** lectura del código, ejecución de las cuatro suites de pruebas y
levantamiento del servidor de desarrollo para comprobar las rutas.

---

## 1. Resumen ejecutivo

breadwire está **sano y funcionando**: las cuatro suites de pruebas pasan, el
sitio se sirve sin errores y `dist/` está sincronizado con la fuente. La
arquitectura es coherente y está muy bien documentada (`docs/DIAGRAMA-FLUJO.md`,
850 líneas que describen el programa completo con diagramas Mermaid).

Lo que falta no es funcionalidad, sino **infraestructura de proyecto**: no hay
control de versiones, ni `package.json`, ni README, y hay un poco de deriva entre
lo que dicen los comentarios y lo que hay de verdad en la carpeta.

| Área | Estado |
| --- | --- |
| Pruebas (4 suites) | ✅ Todas pasan |
| Servidor de desarrollo | ✅ Todas las rutas responden 200 |
| `dist/` vs fuente | ✅ Sincronizado |
| Documentación | ✅ Excelente (`DIAGRAMA-FLUJO.md`) |
| Control de versiones | ❌ Sin `.git` |
| Gestión de dependencias | ❌ Sin `package.json` |
| Onboarding (README) | ❌ No existe |

---

## 2. Qué es el proyecto

Aplicación web **estática, sin backend, sin empaquetador y sin paso de build**:
se sirve tal cual por HTTP (los módulos ES nativos no funcionan con `file://`).
Convierte un esquema dibujado a mano en el montaje físico sobre una protoboard,
en 2D y en 3D.

### 2.1 Páginas

| Archivo | Papel |
| --- | --- |
| `home.html` | Portada (logo, «Let's build», modales, tuerca de tema/idioma) |
| `index.html` | Editor de esquemático (`js/editor/*`) |
| `protoboard.html` | Montaje 2D (`js/protoboard/*`) |
| `protoboard3d.html` | Montaje 3D con Three.js (todo el motor 3D vive aquí) |
| `start.html` | Puerta de entrada que redirige a `home.html` (respaldo de `vercel.json`) |

### 2.2 Capa compartida

`js/theme.js` (6 temas + acento), `js/i18n.js` + `js/i18n-boot.js` (diccionario
ES/EN, 564 entradas), `js/help.js`, `js/tutorial.js`, `js/lock.js`,
`js/dropdown.js`, `js/inspector.js`.

### 2.3 El motor

`translator.js` (2618 líneas, **script clásico**, no módulo ES) expone
`window.translateCircuit` y las constantes `WIREBOARD_*`. Hace, en orden:
clasificar redes → colocar → compactar → equilibrar → optimizar (1200
iteraciones, semilla fija → determinista) → rutear (árbol MST + A* geométrico
con rip-up y reroute) → colorear (máx. 3 cables por color) → verificar.

**El mismo camino sirve a 2D y 3D**, así que ambas vistas enseñan el mismo
montaje. El estado viaja entre pestañas por `localStorage` (12 claves
`wireboard.*`) y eventos `storage`.

---

## 3. Estado verificado (ejecutado hoy)

### Pruebas

| Suite | Comando | Resultado |
| --- | --- | --- |
| `translator.test.js` | `node tests/translator.test.js` | ✅ 32 ok, 0 fallidos |
| `cable-surface.test.js` | `node tests/cable-surface.test.js` | ✅ Pasa |
| `modules.test.js` | `node --experimental-vm-modules tests/modules.test.js` | ✅ 3 ok |
| `multiboard.test.js` | `node --experimental-vm-modules tests/multiboard.test.js` | ✅ 5 ok |

### Servidor

`node tools/serve.js` levanta la raíz del repo. Comprobado: `/`, `/home.html`,
`/index.html`, `/protoboard.html`, `/protoboard3d.html`, `/translator.js`,
`/js/editor/main.js` y `/docs/diagrama-flujo.html` → **200 en todas**.

### Despliegue

`dist/` coincide byte a byte con la fuente en los cinco `.html`, todo `css/` y
todo `js/`; `dist/translator.js` está ofuscado (115 KB frente a los 110 KB
legibles). `dist/vercel.json` redirige `/` → `/home.html`.

---

## 4. Hallazgos, por prioridad

### 4.1 Alta prioridad

1. **No hay control de versiones.** No existe carpeta `.git`. Sin historial no
   hay forma de volver atrás, comparar cambios ni trabajar en paralelo. Es la
   carencia más grave para un proyecto de este tamaño (~14 000 líneas).
2. **No hay `package.json`.** Las suites necesitan banderas manuales
   (`--experimental-vm-modules`) que hoy nadie recuerda; `tools/build-deploy.js`
   depende de `javascript-obfuscator` y no está declarado en ningún sitio. Un
   `package.json` con scripts (`test`, `serve`, `build`) resolvería las dos cosas.
3. **`protoboard3d.html` es monolítico**: 153 KB y 3029 líneas en un solo
   archivo. Es, con diferencia, lo más difícil de mantener; el propio
   `DIAGRAMA-FLUJO.md` reconoce que «todo el motor 3D vive en la propia página».

### 4.2 Prioridad media

4. **Artefactos temporales dentro de `tests/`**: `.tmp-icsp.html` (108 KB),
   `.tmp-icsp.png` (469 KB), `.tmp-icsp.js` y `.tmp-led.js` — restos de una
   sesión de depuración, ~580 KB. No los usa ninguna prueba.
5. **Deriva entre documentación y código:**
   - `tools/build-deploy.js` (comentario y mensaje final) dice que copia «los
     **tres** .html» y que excluye `referencias/`: en realidad copia **cinco**
     `.html` y la carpeta `referencias/` no existe.
   - `docs/DIAGRAMA-FLUJO.md` §13 muestra `node tests/multiboard.test.js` **sin**
     la bandera `--experimental-vm-modules`; ejecutado así, el test **falla**
     (necesita la bandera, igual que `modules.test.js`).
6. **Sin prueba de i18n.** El diccionario tiene 564 entradas y la regla es que
   *toda* cadena nueva necesita su frase en `DICT.en` o se queda en español. Es
   un punto de fallo silencioso que ninguna prueba cubre.
7. **Sin README.** El proyecto se explica muy bien en `docs/`, pero no hay un
   punto de entrada que diga qué es, cómo se sirve y cómo se prueba.

### 4.3 Prioridad menor

8. **`esquema1.json` suelto en la raíz**: export del 25 de septiembre, sin
   referencia desde el código ni las pruebas. Probablemente un resto.
9. **Scripts de un solo uso sin documentar**: `tests/bench-phase-meter.js`,
   `tests/bench-polarity.js`, `tests/repro-multiboard.js`,
   `tools/render-multiboard.js` y toda la carpeta `bench/`. Nada los referencia
   salvo ellos mismos.
10. **Sin configuración de lint/format** (`.editorconfig`, prettier, eslint):
    el estilo es consistente, pero se mantiene a mano.

---

## 5. Recomendaciones concretas

1. `git init` + primer commit + `.gitignore` que excluya `tests/.tmp-*`,
   `dist/`, `node_modules/`. (La app en sí no necesita `dist/` versionado: se
   regenera con `build-deploy.js`.)
2. Añadir `package.json` con:
   ```json
   {
     "scripts": {
       "serve": "node tools/serve.js",
       "test": "node tests/translator.test.js && node tests/cable-surface.test.js && node --experimental-vm-modules tests/modules.test.js && node --experimental-vm-modules tests/multiboard.test.js",
       "build": "node tools/build-deploy.js"
     },
     "devDependencies": { "javascript-obfuscator": "^4" }
   }
   ```
3. Borrar los cuatro `tests/.tmp-*` (son restos; ninguna prueba los lee).
4. Corregir los tres desajustes de documentación del punto 4.5 (o alinear el
   texto, o mover `referencias/` al lugar real).
5. Añadir un test de i18n que recorra el DOM de las cuatro páginas y avise de
   cadenas sin traducción en inglés.
6. Escribir un `README.md` breve (qué es, `npm run serve`, `npm test`, `npm run build`).
7. Decidir qué hacer con `esquema1.json` (moverlo a `tests/fixtures/` o borrarlo).

---

## 6. Veredicto

**El proyecto está en buen estado técnico y es plenamente funcional.** La
lógica es sólida, está probada y documentada por encima de la media. El trabajo
pendiente es de **higiene de proyecto** (versionado, empaquetado, README,
limpieza de restos y coherencia documental), no de corrección de errores: hoy no
hay ningún fallo de comportamiento conocido ni prueba en rojo.
