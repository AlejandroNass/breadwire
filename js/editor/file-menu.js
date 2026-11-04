import { initDropdown } from '../dropdown.js';
import { loadDivider, loadExample, loadPhaseMeter } from './examples.js';
import { exportProject, exportarSeleccion } from './export-project.js';

/* ============================================================
   Menú Archivo del esquema
   ------------------------------------------------------------
   Reúne en un solo desplegable lo que antes eran cuatro botones
   sueltos: los tres ejemplos (LED, medidor de desfase y divisor de
   tensión) y exportar / importar. El armazón de apertura y cierre es
   el compartido (js/dropdown.js), el mismo que usa el selector de
   módulos de las protoboards, así que los dos menús se despliegan
   igual.

   Los botones del menú llevan id propio (`miExample`, `miPhaseMeter`,
   `miDivider`, `miExport`, `miImport`) para poder dispararlos desde
   los tests de integración igual que antes.
   ============================================================ */

export function initFileMenu() {
  const dd = initDropdown({ sel: '#fileMenu' });
  if (!dd) return null;

  /* Cerrar antes de ejecutar: importar abre un diálogo y conviene que
     el menú ya no esté encima. */
  const on = (id, fn) => {
    const b = document.getElementById(id);
    if (!b) return;
    b.addEventListener('click', () => { dd.close(); fn(); });
  };

  on('miExample', loadExample);
  on('miPhaseMeter', loadPhaseMeter);
  on('miDivider', loadDivider);
  /* F1.17 · «Exportar» es el diálogo único de los cuatro entornos (D-19):
     esquema, montaje y tabla, con «Todo en un PDF». El proyecto reimportable
     y el archivo de Wokwi siguen teniendo su propia entrada, porque no son
     ninguna de esas tres cosas. */
  on('miExport', exportarSeleccion);
  on('miProject', () => exportProject('json'));
  on('miWokwi', () => exportProject('wokwi'));
  on('miImport', () => document.getElementById('fileInput').click());

  return dd;
}
