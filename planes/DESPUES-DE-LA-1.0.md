# Después de la 1.0 · lo grande, ya especificado

Esto **no entra en la 1.0**. Estaba dentro de `PLAN.md` como fase 9 y se sacó
de ahí el 3 nov: un plan que se cierra no debe llevar dentro nueve tareas que
no piensa hacer, porque acaban contando como trabajo pendiente y no lo son.
Aquí queda **especificado** para que no se pierda: se empieza sólo con la 1.0
publicada, en este orden y con las mismas reglas (§0–§3 de `PLAN.md`).

| # | Qué | Especificación mínima | Hecho cuando |
| --- | --- | --- | --- |
| **F9.1** | **PCB de una cara** (R5) | Sobre `js/pcb/board.js` (huellas THT, rejilla, ratsnest, cruces = puentes, vista SVG; `pcb-board.test.js` 12): enrutador (el A* de `translator.js` sobre 1,27 mm), DRC (anchura y separación de pista, anillo), contorno, **Gerber RS-274X** y **Excellon**, validados con un visor Gerber libre | Una PCB del ejemplo LED que abre bien en un visor y pasa el DRC |
| **F9.2** | **Foto del montaje real** (N-02) | Comparar la foto de una protoboard con la traducción («el cable rojo de la fila 12 debería ir a la 14»). Primero un prototipo que sólo detecte la rejilla y los LED | Prototipo con 20 fotos de prueba |
| **F9.3** | **Galería pública con moderación y clases** (T1 y T4; necesitan D-1) | Galería sobre `is_public` con denuncias; clases profesor/alumno con `0002` y `js/auth/community.js` | Con la migración aplicada |
| **F9.4** | **Editor de piezas y biblioteca de la comunidad** (N-16) | Crear una pieza nueva (símbolo, patas con tipo, huella paramétrica de F2.2, modelo SPICE) y compartirla con moderación | — |
| **F9.5** | **Importar**: SPICE (`.cir` → circuito colocado automáticamente), netlist de KiCad y LTspice (`.asc`) | Cada formato con 10 ficheros de prueba | — |
| **F9.6** | **Tolerancias y Monte Carlo** en el Simulador | Barrido estadístico con la tolerancia de cada pieza, validado con `.mc` de ngspice | — |
| **F9.7** | **Colaboración en tiempo real** (N-14) | Supabase Realtime; sólo si los usuarios lo piden | — |
| **F9.8** | **Tensión por red en el digital** (D-18) | Para avisar de 5 V en una pata de 3,3 V: un modelo de tensión, no sólo 1 y 0 | — |
| **F9.9** | **El asistente sin conexión** (B-10) | WebLLM en `vendor/web-llm/`, con versión fijada; modelo de 3–4 B q4 con la gramática JSON del esquema; descarga bajo demanda avisando del tamaño; sólo con `navigator.gpu` | — |

---
