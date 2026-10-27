/* Sonda de botones · entorno digital, pestañas «Tabla de verdad» y «Esquemático».

   El entorno digital tiene cinco pestañas y cada una trae su propia barra:
   los botones de la pestaña que no está abierta no los ve nadie, así que el
   auditor genérico sólo llegaba a los de la primera. Aquí se abre cada una
   y se pulsan los suyos.

   El esquemático necesita dos pasadas: la mitad de su barra (girar,
   espejar, duplicar, borrar, traer al frente…) trabaja sobre la pieza
   seleccionada, y sin selección no hace nada — y eso es correcto. La
   segunda pasada coloca una NOT y vuelve a pulsarlos con algo delante.

   Va en dos sondas para que cada una quepa en su tiempo: ésta lleva la
   tabla y el esquemático; `t-buttons-digital2.cjs`, el 2D, el 3D y el
   Arduino.

   Uso: BW_URL=http://127.0.0.1:3000 node tools/t-buttons-digital.cjs */
const { auditar } = require('./button-audit.cjs');

const irA = tab => async page => {
  const boton = '#tab' + tab[0].toUpperCase() + tab.slice(1);
  await page.click(boton, { timeout: 5000 });
  await page.waitForTimeout(700);
};

/* Coloca una compuerta NOT en el plano y la deja seleccionada. */
async function conPieza(page) {
  await irA('sch')(page);
  await page.click('#palette .pal-item', { timeout: 5000 });
  await page.waitForTimeout(250);
  const caja = await page.evaluate(() => {
    const r = document.getElementById('svgSch').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(caja.x, caja.y);
  await page.waitForTimeout(600);
}

/* Lo que ya se pulsó en la pasada anterior: la paleta, las pestañas y la
   barra de menús (de las entradas de menú se encarga `t-menu-all`). */
const yaProbado = b => /pal-item|pal-n|mb-top/.test(b.clase) || /^tab/.test(b.id);

auditar('Entorno digital · tabla y esquemático', [
  { pagina: 'digital.html', nombre: 'digital · tabla de verdad' },
  { pagina: 'digital.html', nombre: 'digital · esquemático', preparar: irA('sch') },
  {
    pagina: 'digital.html',
    nombre: 'digital · esquemático con pieza',
    preparar: conPieza,
    omitir: yaProbado
  }
]).catch(e => { console.error(e); process.exit(1); });
