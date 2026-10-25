/* ============================================================
   Arduino · bloques (plan 03 · T2)
   ------------------------------------------------------------
   Blockly es el editor; esto es la otra mitad: convertir el taller de
   bloques en el C++ que ya sabe compilar `compiler.js`.

   El generador es una función PURA sobre el JSON que serializa Blockly
   (`Blockly.serialization.workspaces.save()`), no sobre su API de
   generadores. Así se puede probar en Node, sin navegador ni DOM, y la
   prueba puede hacer lo único que de verdad importa: generar el C++ de
   un programa y **compilarlo con el compilador de verdad**.

   Lo que NO hay: de texto a bloques. Un sketch escrito a mano no se
   convierte en bloques (Blockly no sabe adivinar la estructura), y
   fingirlo sería peor que decirlo.
   ============================================================ */

import { t } from '../../i18n.js';

/* Patas que se pueden elegir en los bloques. Las mismas que el Uno:
   D2–D13 y A0–A5. D0/D1 se dejan fuera porque son RX/TX del monitor. */
const PINS = [
  ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7'],
  ['8', '8'], ['9', '9'], ['10', '10'], ['11', '11'], ['12', '12'], ['13', '13'],
  ['A0', 'A0'], ['A1', 'A1'], ['A2', 'A2'], ['A3', 'A3'], ['A4', 'A4'], ['A5', 'A5']
];
const PWM_PINS = [['3', '3'], ['5', '5'], ['6', '6'], ['9', '9'], ['10', '10'], ['11', '11']];
const BAUDS = [['9600', '9600'], ['19200', '19200'], ['38400', '38400'], ['57600', '57600'], ['115200', '115200']];

/* ---------- los bloques propios ---------- */
/* Sólo los del Arduino. La lógica, los bucles, las matemáticas y las
   variables son los de Blockly: redefinirlos sería tener dos verdades. */
export function blockDefs() {
  return [
  {
    type: 'bw_setup',
    message0: t('setup'),
    message1: '%1',
    args1: [{ type: 'input_statement', name: 'DO' }],
    colour: 210,
    tooltip: t('Se ejecuta una vez al arrancar.'),
    deletable: false
  },
  {
    type: 'bw_loop',
    message0: t('loop'),
    message1: '%1',
    args1: [{ type: 'input_statement', name: 'DO' }],
    colour: 210,
    tooltip: t('Se repite sin parar mientras el Arduino esté encendido.'),
    deletable: false
  },
  {
    type: 'bw_pinmode',
    message0: t('pin %1 como %2'),
    args0: [
      { type: 'field_dropdown', name: 'PIN', options: PINS },
      { type: 'field_dropdown', name: 'MODE', options: [[t('salida'), 'OUTPUT'], ['entrada', 'INPUT'], ['entrada con pull-up', 'INPUT_PULLUP']] }
    ],
    previousStatement: null, nextStatement: null,
    colour: 160
  },
  {
    type: 'bw_dwrite',
    message0: t('poner %1 en %2'),
    args0: [
      { type: 'field_dropdown', name: 'PIN', options: PINS },
      { type: 'field_dropdown', name: 'VAL', options: [[t('HIGH (1)'), 'HIGH'], ['LOW (0)', 'LOW']] }
    ],
    previousStatement: null, nextStatement: null,
    colour: 160
  },
  {
    type: 'bw_awrite',
    message0: t('poner %1 a %2 (0–255)'),
    args0: [
      { type: 'field_dropdown', name: 'PIN', options: PWM_PINS },
      { type: 'input_value', name: 'VAL', check: 'Number' }
    ],
    previousStatement: null, nextStatement: null,
    colour: 160
  },
  {
    type: 'bw_dread',
    message0: t('leer %1'),
    args0: [{ type: 'field_dropdown', name: 'PIN', options: PINS }],
    output: 'Number', colour: 160
  },
  {
    type: 'bw_aread',
    message0: t('leer analógico %1'),
    args0: [{ type: 'field_dropdown', name: 'PIN', options: [['A0', 'A0'], ['A1', 'A1'], ['A2', 'A2'], ['A3', 'A3'], ['A4', 'A4'], ['A5', 'A5']] }],
    output: 'Number', colour: 160
  },
  {
    type: 'bw_delay',
    message0: t('esperar %1 ms'),
    args0: [{ type: 'input_value', name: 'MS', check: 'Number' }],
    previousStatement: null, nextStatement: null,
    colour: 20
  },
  {
    type: 'bw_millis',
    message0: t('milisegundos desde el arranque'),
    output: 'Number', colour: 20
  },
  {
    type: 'bw_serial_begin',
    message0: t('abrir el monitor serie a %1 baudios'),
    args0: [{ type: 'field_dropdown', name: 'BAUD', options: BAUDS }],
    previousStatement: null, nextStatement: null,
    colour: 260
  },
  {
    type: 'bw_println',
    message0: t('escribir en el monitor %1'),
    args0: [{ type: 'input_value', name: 'TEXT' }],
    previousStatement: null, nextStatement: null,
    colour: 260
  },
  {
    type: 'bw_tone',
    message0: t('hacer sonar %1 a %2 Hz'),
    args0: [
      { type: 'field_dropdown', name: 'PIN', options: PINS },
      { type: 'input_value', name: 'HZ', check: 'Number' }
    ],
    previousStatement: null, nextStatement: null,
    colour: 300
  }
  ];
}

/* La paleta. Un taller vacío no enseña nada: estas son las piezas. */
export function toolbox() {
  return {
  kind: 'categoryToolbox',
  contents: [
    { kind: 'category', name: t('Placa'), colour: '210', contents: [
      { kind: 'block', type: 'bw_setup' },
      { kind: 'block', type: 'bw_loop' }
    ] },
    { kind: 'category', name: t('Patas'), colour: '160', contents: [
      { kind: 'block', type: 'bw_pinmode' },
      { kind: 'block', type: 'bw_dwrite' },
      { kind: 'block', type: 'bw_awrite' },
      { kind: 'block', type: 'bw_dread' },
      { kind: 'block', type: 'bw_aread' }
    ] },
    { kind: 'category', name: t('Tiempo'), colour: '20', contents: [
      { kind: 'block', type: 'bw_delay' },
      { kind: 'block', type: 'bw_millis' }
    ] },
    { kind: 'category', name: t('Serie'), colour: '260', contents: [
      { kind: 'block', type: 'bw_serial_begin' },
      { kind: 'block', type: 'bw_println' }
    ] },
    { kind: 'category', name: t('Sonido'), colour: '300', contents: [
      { kind: 'block', type: 'bw_tone' }
    ] },
    { kind: 'category', name: t('Lógica'), colour: '120', contents: [
      { kind: 'block', type: 'controls_if' },
      { kind: 'block', type: 'logic_compare' },
      { kind: 'block', type: 'logic_boolean' }
    ] },
    { kind: 'category', name: t('Bucles'), colour: '120', contents: [
      { kind: 'block', type: 'controls_repeat_ext', inputs: { TIMES: { shadow: { type: 'math_number', fields: { NUM: 10 } } } } }
    ] },
    { kind: 'category', name: t('Matemáticas'), colour: '230', contents: [
      { kind: 'block', type: 'math_number' },
      { kind: 'block', type: 'math_arithmetic' }
    ] },
    { kind: 'category', name: t('Variables'), colour: '330', custom: 'VARIABLE' }
  ]
  };
}

/* Un taller de arranque: los dos bloques que Arduino obliga a tener, con
   un LED parpadeando en el 13 para que se vea algo desde el primer
   segundo. Es el «Blink» de siempre, pero en bloques. */
export function starterWorkspace() {
  return {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'bw_setup', x: 40, y: 40,
          inputs: { DO: { block: { type: 'bw_pinmode', fields: { PIN: '13', MODE: 'OUTPUT' } } } }
        },
        {
          type: 'bw_loop', x: 40, y: 220,
          inputs: {
            DO: {
              block: {
                type: 'bw_dwrite', fields: { PIN: '13', VAL: 'HIGH' },
                next: {
                  block: {
                    type: 'bw_delay',
                    inputs: { MS: { shadow: { type: 'math_number', fields: { NUM: 500 } } } },
                    next: {
                      block: {
                        type: 'bw_dwrite', fields: { PIN: '13', VAL: 'LOW' },
                        next: {
                          block: {
                            type: 'bw_delay',
                            inputs: { MS: { shadow: { type: 'math_number', fields: { NUM: 500 } } } }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      ]
    }
  };
}

/* ---------- el generador ---------- */

/* Nombre de una variable a partir de su id. Blockly guarda los nombres en
   `workspace.variables`, no en cada bloque. */
function varName(ws, id) {
  const v = ((ws && ws.variables) || []).find(x => x.id === id);
  return v ? v.name : 'v';
}

/* Saneado del nombre para C++: un nombre con espacios o acentos no
   compila, y el usuario puede escribir lo que quiera en el taller. */
function cName(s) {
  const t = String(s || 'v').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_]/g, '_');
  return /^[0-9]/.test(t) ? '_' + t : t;
}

function child(block, input) {
  const inp = block && block.inputs && block.inputs[input];
  if (!inp) return null;
  /* Un hueco puede llevar `block` (enchufado) o `shadow` (el valor por
     defecto que Blockly deja dentro). */
  return inp.block || inp.shadow || null;
}

/* Una expresión. Devuelve siempre algo compilable: si el hueco está
   vacío, un 0, porque un `digitalWrite(13, )` no compila y el usuario
   merece un error del compilador con su línea, no un taller que no
   genera nada. */
function expr(block, ws, ind) {
  if (!block) return '0';
  const f = block.fields || {};
  switch (block.type) {
    case 'math_number': return String(Number(f.NUM) || 0);
    case 'logic_boolean': return f.BOOL === 'TRUE' ? '1' : '0';
    case 'bw_dread': return 'digitalRead(' + (f.PIN || '2') + ')';
    case 'bw_aread': return 'analogRead(' + (f.PIN || 'A0') + ')';
    case 'bw_millis': return 'millis()';
    case 'variables_get': return cName(varName(ws, f.VAR && f.VAR.id));
    case 'text': return JSON.stringify(String(f.TEXT == null ? '' : f.TEXT));
    case 'logic_compare': {
      const op = { EQ: '==', NEQ: '!=', LT: '<', LTE: '<=', GT: '>', GTE: '>=' }[f.OP] || '==';
      return '(' + expr(child(block, 'A'), ws, ind) + ' ' + op + ' ' + expr(child(block, 'B'), ws, ind) + ')';
    }
    case 'math_arithmetic': {
      const op = { ADD: '+', MINUS: '-', MULTIPLY: '*', DIVIDE: '/', POWER: '*' }[f.OP] || '+';
      /* POW no existe en C: se deja como producto para no inventar una
         función que el compilador no tiene. */
      return '(' + expr(child(block, 'A'), ws, ind) + ' ' + op + ' ' + expr(child(block, 'B'), ws, ind) + ')';
    }
    default:
      /* Un bloque de expresión desconocido no puede quedar en blanco: se
         convierte en 0 y se dice, para que se vea en la consola. */
      return '0 /* ' + String(block.type || '?') + ' */';
  }
}

let repeatSeq = 0;

/* Una sentencia (o una cadena de sentencias, por el `next`). */
function stmt(block, ws, ind) {
  if (!block) return '';
  const f = block.fields || {};
  const pad = '  '.repeat(ind);
  let out = '';
  switch (block.type) {
    case 'bw_pinmode': out = pad + 'pinMode(' + (f.PIN || '2') + ', ' + (f.MODE || 'OUTPUT') + ');'; break;
    case 'bw_dwrite': out = pad + 'digitalWrite(' + (f.PIN || '2') + ', ' + (f.VAL || 'LOW') + ');'; break;
    case 'bw_awrite': out = pad + 'analogWrite(' + (f.PIN || '3') + ', ' + expr(child(block, 'VAL'), ws, ind) + ');'; break;
    case 'bw_delay': out = pad + 'delay(' + expr(child(block, 'MS'), ws, ind) + ');'; break;
    case 'bw_serial_begin': out = pad + 'Serial.begin(' + (f.BAUD || '9600') + ');'; break;
    case 'bw_println': out = pad + 'Serial.println(' + expr(child(block, 'TEXT'), ws, ind) + ');'; break;
    case 'bw_tone': out = pad + 'tone(' + (f.PIN || '8') + ', ' + expr(child(block, 'HZ'), ws, ind) + ');'; break;
    case 'variables_set': {
      const n = cName(varName(ws, f.VAR && f.VAR.id));
      out = pad + n + ' = ' + expr(child(block, 'VALUE'), ws, ind) + ';';
      break;
    }
    case 'controls_if': {
      /* Blockly numera las ramas: IF0/DO0, IF1/DO1… y ELSE. */
      let first = true;
      for (let i = 0; block.inputs && block.inputs['IF' + i]; i++) {
        const cond = expr(child(block, 'IF' + i), ws, ind);
        out += pad + (first ? 'if' : 'else if') + ' (' + cond + ') {\n';
        out += stmt(child(block, 'DO' + i), ws, ind + 1);
        out += pad + '}';
        first = false;
      }
      if (block.inputs && block.inputs.ELSE) {
        out += (first ? pad + 'if (1) {\n' : ' else {\n');
        out += stmt(child(block, 'ELSE'), ws, ind + 1);
        out += pad + '}';
      }
      break;
    }
    case 'controls_repeat_ext': {
      /* El contador lleva sufijo para que dos bucles anidados no se pisen. */
      const v = '_i' + (++repeatSeq);
      out = pad + 'for (int ' + v + ' = 0; ' + v + ' < ' + expr(child(block, 'TIMES'), ws, ind) + '; ' + v + '++) {\n';
      out += stmt(child(block, 'DO'), ws, ind + 1);
      out += pad + '}';
      break;
    }
    default:
      out = pad + '/* ' + String(block.type || '?') + ' */';
  }
  if (block.next && block.next.block) out += '\n' + stmt(block.next.block, ws, ind);
  return out;
}

/* Todas las variables del taller, para declararlas al principio. En C++
   una variable hay que declararla antes de usarla; Blockly no lo hace
   porque en su modelo no hace falta. */
function declared(ws) {
  return ((ws && ws.variables) || []).map(v => 'int ' + cName(v.name) + ' = 0;');
}

/* El C++ del taller. `null` o un taller vacío devuelven la plantilla
   mínima: un sketch sin `setup`/`loop` no compila y la consola diría que
   el programa está mal cuando lo que falta es empezarlo. */
export function toCpp(ws) {
  repeatSeq = 0;
  const blocks = (ws && ws.blocks && ws.blocks.blocks) || [];
  const setup = blocks.find(b => b.type === 'bw_setup');
  const loop = blocks.find(b => b.type === 'bw_loop');
  const head = '/* Generado con bloques. Se puede leer, no editar: los cambios\n' +
    '   se hacen en el taller de bloques. */\n';
  const vars = declared(ws);
  let out = head;
  if (vars.length) out += vars.join('\n') + '\n\n';
  out += 'void setup() {\n' + (setup ? stmt(child(setup, 'DO'), ws, 1) : '') + '\n}\n\n';
  out += 'void loop() {\n' + (loop ? stmt(child(loop, 'DO'), ws, 1) : '') + '\n}\n';
  /* Un `setup`/`loop` con el cuerpo vacío deja una línea en blanco de
     más; se limpia para que el texto que se lee sea el que se compila. */
  return out.replace(/\n\n\n/g, '\n\n');
}

/* ¿El taller tiene algo más que los dos bloques vacíos? Sirve para no
   pisar un sketch escrito a mano al cambiar de pestaña. */
export function isEmptyWorkspace(ws) {
  const blocks = (ws && ws.blocks && ws.blocks.blocks) || [];
  return blocks.every(b => b.type === 'bw_setup' || b.type === 'bw_loop')
    && blocks.every(b => !b.inputs || Object.keys(b.inputs).length === 0);
}
