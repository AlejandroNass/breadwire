/* Sonda de botones · entorno digital, pestañas «2D», «3D» y «Arduino».

   La segunda mitad del entorno digital. Cada pestaña trae su barra —añadir
   integrado, interruptor, LED, banco de interruptores, Arduino, encuadrar,
   paso, simular, borrar, girar, duplicar, ordenar, guía, exportar— y hay
   que pulsarla con la pestaña abierta, que es lo que aquí se hace.

   Uso: BW_URL=http://127.0.0.1:3000 node tools/t-buttons-digital2.cjs */
const { auditar } = require('./button-audit.cjs');

const irA = (tab, espera = 900) => async page => {
  const boton = '#tab' + tab[0].toUpperCase() + tab.slice(1);
  await page.click(boton, { timeout: 5000 });
  await page.waitForTimeout(espera);
};

auditar('Entorno digital · 2D, 3D y Arduino', [
  { pagina: 'digital.html', nombre: 'digital · 2D', preparar: irA('2d') },
  /* El 3D tarda en montar la escena: si se pulsa mientras compila los
     materiales de WebGL, el clic se queda esperando y parece un botón
     muerto. Se le da tiempo a terminar antes de empezar. */
  { pagina: 'digital.html', nombre: 'digital · 3D', preparar: irA('3d', 3000) },
  { pagina: 'digital.html', nombre: 'digital · Arduino', preparar: irA('ide') }
]).catch(e => { console.error(e); process.exit(1); });
