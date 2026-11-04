# Matriz F → V

**Generada por `node tools/cover-plan.cjs --init`** desde `planes/PLAN.md`.
Una fila por tarea del plan de construcción, con la verificación que la
comprueba. Las filas se afinan a mano al cerrar cada tarea (la columna «cómo se
demuestra» pasa de la puerta de la fase a la prueba concreta); lo que **no** se
toca a mano es la lista de la primera columna: si `PLAN.md` gana o pierde una
tarea, la matriz se regenera y el que falte salta.

Regla: una F sin fila es una tarea que nadie comprueba. Una V sin F es trabajo
inventado. `node tools/cover-plan.cjs` comprueba las dos cosas.

| F de `PLAN.md` | Qué es | La comprueba | Cómo se demuestra |
| --- | --- | --- | --- |
| `F0.1` | Las sondas, al día con los diálogos de la página | V0 | Los siete inventarios existen y corren |
| `F0.2` | Publicar lo que está sin subir | V0 | Los siete inventarios existen y corren |
| `F0.3` | La carpeta de la verificación | V0 | Los siete inventarios existen y corren |
| `F0.4` | `docs/REGLAS-ELECTRONICA.md`: el reglamento | V0 | Los siete inventarios existen y corren |
| `F0.5` | `docs/FUENTES.md` y `tests/fixtures/hojas/` | V0 | Los siete inventarios existen y corren |
| `F0.6` | La carpeta de la verificación | V0 | Los siete inventarios existen y corren |
| `F0.7` | La carpeta de la verificación | V0 | Los siete inventarios existen y corren |
| `F0.8` | La carpeta de la verificación | V0 | Los siete inventarios existen y corren |
| `F0.9` | Ganchos de prueba ordenados | V0 | Los siete inventarios existen y corren |
| `F0.10` | Entorno estable | V0 | Los siete inventarios existen y corren |
| `F1.1` | Cada botón sirve (`tools/t-every-control.cjs`) | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.2` | Sistema de diseño único (`css/tokens.css`, `css/components.css`, `tool | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.3` | Nada desajustado (`tools/t-layout.cjs`) | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.4` | Los 13 temas, en todas partes (`tools/t-themes-all.cjs`) | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.5` | Tres idiomas sin una frase suelta | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.6` | Accesible: WCAG 2.2 AA (`t-a11y` ampliada) | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.7` | La portada, al detalle | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.8` | Ni un diálogo del navegador | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.9` | Las páginas legales dicen la verdad | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.10` | Puerta, cuenta y proyectos | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.11` | Rendimiento de cada página (`tools/t-perf.cjs`) | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.12` | Consola limpia y errores bien contados | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.13` | Un esqueleto para todos los entornos (plan viejo 5.1–5.2, IF-02) | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.14` | Las mismas interacciones en todos los entornos | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.15` | El sitio, terminado | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.16` | Ayuda en cada control | V1 | cover-ui al 100 %, t-visual en las 12, capturas revisadas |
| `F1.17` | Exportar esquema, montaje y tabla en los cuatro entornos | V1 | Una sonda por entorno que pulsa el botón, captura la descarga y abre el archivo |
| `F2.1` | Sistema de diseño único (`css/tokens.css`, `css/components.css`, `tool | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.2` | La carpeta de la verificación | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.3` | (sólo en prosa: no tiene fila propia en PLAN.md) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.4` | (sólo en prosa: no tiene fila propia en PLAN.md) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.5` | (sólo en prosa: no tiene fila propia en PLAN.md) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.6` | (sólo en prosa: no tiene fila propia en PLAN.md) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.7` | (sólo en prosa: no tiene fila propia en PLAN.md) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.8` | (sólo en prosa: no tiene fila propia en PLAN.md) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.9` | (sólo en prosa: no tiene fila propia en PLAN.md) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.10` | Exportaciones válidas de verdad (detalle debajo de la tabla) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.11` | Formato de proyecto: `formato/proyecto.schema.json` contra cada `.brea | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.12` | Sin fugas: en `js/editor` y `js/protoboard`, ningún escuchador ni temp | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.13` | «Verlo en 3D» (D-13, IF-06): tras traducir, botón que lleva al 3D y ha | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.14` | «Simular este circuito» (D-8, N-03), con `netlistToSim()` (`js/analog/ | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F2.15` | Funciones de programa profesional (detalle debajo de la tabla) | V2 + V8 | Ficha de 6 filas por pieza + modelo contra la hoja |
| `F3.1` | Los 119 integrados contra su hoja | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.2` | Los integrados en 2D y 3D contra JEDEC y su hoja (método de F2.2) | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.3` | Símbolos de puertas e integrados | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.4` | Álgebra correcta | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.5` | Tabla ↔ circuito ↔ placa | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.6` | El laboratorio: reglas eléctricas con cita | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.7` | Biblioteca del esquemático, subcircuitos y VHDL | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.8` | Arduino: el lenguaje | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.9` | Arduino: placas, piezas y librerías | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.10` | Blockly, depurador, trazador y monitor serie | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.11` | Cronograma / analizador lógico (nuevo, de programa profesional) | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.12` | Retardos de la hoja (opcional, desactivado por defecto) | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.13` | Cada botón del entorno | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.14` | Motor por eventos (optimización) | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F3.15` | El código | V3 + V8 | Tabla de verdad completa + ficha de 6 filas |
| `F4.1` | Cada botón | V4 | Exactitud contra ngspice y presupuestos |
| `F4.2` | Correcto contra los libros | V4 | Exactitud contra ngspice y presupuestos |
| `F4.3` | Exactitud contra SPICE (§1.5) | V4 | Exactitud contra ngspice y presupuestos |
| `F4.4` | Instrumentos como los de verdad | V4 | Exactitud contra ngspice y presupuestos |
| `F4.5` | El motor: robusto y rápido | V4 | Exactitud contra ngspice y presupuestos |
| `F4.6` | «Simular este circuito» (D-8, N-03), con `netlistToSim()` (`js/analog/ | V4 | Exactitud contra ngspice y presupuestos |
| `F4.7` | Análisis nuevos | V4 | Exactitud contra ngspice y presupuestos |
| `F4.8` | Store y formato | V4 | Exactitud contra ngspice y presupuestos |
| `F4.9` | Vistas 2D y 3D del Simulador | V4 | Exactitud contra ngspice y presupuestos |
| `F4.10` | El código | V4 | Exactitud contra ngspice y presupuestos |
| `F4.11` | Insertar en otras webs (D-12, T5) | V4 | Exactitud contra ngspice y presupuestos |
| `F5.1` | (sólo en prosa: no tiene fila propia en PLAN.md) | V5 + V8 | Banco de 60 + 168 temas + modelo contra la hoja |
| `F5.2` | (sólo en prosa: no tiene fila propia en PLAN.md) | V5 + V8 | Banco de 60 + 168 temas + modelo contra la hoja |
| `F5.3` | (sólo en prosa: no tiene fila propia en PLAN.md) | V5 + V8 | Banco de 60 + 168 temas + modelo contra la hoja |
| `F5.4` | (sólo en prosa: no tiene fila propia en PLAN.md) | V5 + V8 | Banco de 60 + 168 temas + modelo contra la hoja |
| `F5.5` | (sólo en prosa: no tiene fila propia en PLAN.md) | V5 + V8 | Banco de 60 + 168 temas + modelo contra la hoja |
| `F5.6` | (sólo en prosa: no tiene fila propia en PLAN.md) | V5 + V8 | Banco de 60 + 168 temas + modelo contra la hoja |
| `F5.7` | (sólo en prosa: no tiene fila propia en PLAN.md) | V5 + V8 | Banco de 60 + 168 temas + modelo contra la hoja |
| `F6.1` | (sólo en prosa: no tiene fila propia en PLAN.md) | V6 | La plantilla abre, simula y traduce |
| `F6.2` | (sólo en prosa: no tiene fila propia en PLAN.md) | V6 | La plantilla abre, simula y traduce |
| `F6.3` | (sólo en prosa: no tiene fila propia en PLAN.md) | V6 | La plantilla abre, simula y traduce |
| `F6.4` | (sólo en prosa: no tiene fila propia en PLAN.md) | V6 | La plantilla abre, simula y traduce |
| `F6.5` | (sólo en prosa: no tiene fila propia en PLAN.md) | V6 | La plantilla abre, simula y traduce |
| `F6.6` | (sólo en prosa: no tiene fila propia en PLAN.md) | V6 | La plantilla abre, simula y traduce |
| `F6.7` | (sólo en prosa: no tiene fila propia en PLAN.md) | V6 | La plantilla abre, simula y traduce |
| `F7.1` | La carpeta de la verificación | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F7.2` | (sólo en prosa: no tiene fila propia en PLAN.md) | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F7.3` | (sólo en prosa: no tiene fila propia en PLAN.md) | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F7.4` | (sólo en prosa: no tiene fila propia en PLAN.md) | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F7.5` | Rendimiento de cada página (`tools/t-perf.cjs`) | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F7.6` | (sólo en prosa: no tiene fila propia en PLAN.md) | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F7.7` | (sólo en prosa: no tiene fila propia en PLAN.md) | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F7.8` | (sólo en prosa: no tiene fila propia en PLAN.md) | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F7.9` | (sólo en prosa: no tiene fila propia en PLAN.md) | V7 | Revisión del Anexo G firmada + cobertura de líneas |
| `F8.1` | Ayuda en cada control | V9 | Documento al día y comprobado |
| `F8.2` | Ayuda dentro de la aplicación: `ayuda.html` se genera desde el manual  | V9 | Documento al día y comprobado |
| `F8.3` | Documentación técnica (detalle debajo de la tabla) | V9 | Documento al día y comprobado |
| `F8.4` | Cifras y estado: `ESTADO.md` medido entero, `CHANGELOG.md` y `knowledg | V9 | Documento al día y comprobado |
| `F8.5` | La 1.0.0: la versión en `js/digital/app.js`, en la portada (con sus cl | V9 | Documento al día y comprobado |
| `F8.6` | La puerta final: §0.4 entera dos veces seguidas sin un rojo, publicar, | V9 | Documento al día y comprobado |
| `F8.7` | La carpeta de la verificación | V9 | Documento al día y comprobado |
| `F9.1` | PCB de una cara (R5) | — | **Fuera de la 1.0**: se verifica cuando se construya |
| `F9.2` | Foto del montaje real (N-02) | — | **Fuera de la 1.0**: se verifica cuando se construya |
| `F9.3` | Galería pública con moderación y clases (T1 y T4; necesitan D-1) | — | **Fuera de la 1.0**: se verifica cuando se construya |
| `F9.4` | Editor de piezas y biblioteca de la comunidad (N-16) | — | **Fuera de la 1.0**: se verifica cuando se construya |
| `F9.5` | Importar: SPICE (`.cir` → circuito colocado automáticamente), netlist  | — | **Fuera de la 1.0**: se verifica cuando se construya |
| `F9.6` | Tolerancias y Monte Carlo en el Simulador | — | **Fuera de la 1.0**: se verifica cuando se construya |
| `F9.7` | Colaboración en tiempo real (N-14) | — | **Fuera de la 1.0**: se verifica cuando se construya |
| `F9.8` | Tensión por red en el digital (D-18) | — | **Fuera de la 1.0**: se verifica cuando se construya |
| `F9.9` | El asistente sin conexión (B-10) | — | **Fuera de la 1.0**: se verifica cuando se construya |

---

Total: **106 tareas** de `PLAN.md` en 10 fases.
