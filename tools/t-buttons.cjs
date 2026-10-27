/* Sonda de botones · traductor y portada (plan 09 · IF-01).

   Recorre cada botón visible de la portada, el editor de esquemático, las
   dos vistas de placa, el simulador, la entrada y «Mis proyectos», y
   comprueba que al pulsarlo pasa algo: cambia el DOM, cambia la URL, sale
   un diálogo o se descarga un archivo. Un botón que no hace nada es un
   botón que engaña.

   El entorno digital tiene ochenta botones y va en `t-buttons-digital.cjs`,
   para que cada sonda quepa en su tiempo. Los botones de menús cerrados los
   pulsan `t-menu` y `t-menu-all`, que abren el menú antes.

   Uso: BW_URL=http://127.0.0.1:3000 node tools/t-buttons.cjs */
const { auditar } = require('./button-audit.cjs');

auditar('Traductor, portada y cuenta', [
  'home.html',
  'index.html',
  'protoboard.html',
  'protoboard3d.html',
  'simulador.html',
  'login.html',
  'projects.html'
]).catch(e => { console.error(e); process.exit(1); });
