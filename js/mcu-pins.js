/* ============================================================
   breadwire · pines del Arduino UNO R3
   ------------------------------------------------------------
   Estaban escritos dos veces —en `js/editor/components.js`, que dibuja el
   Arduino del simulador analógico, y en `js/protoboard/mcu-rendering.js`,
   que lo dibuja sobre la placa—. Dos listas iguales que se corrigen por
   separado acaban mintiendo: se arregla una pata en un sitio y en el otro
   sigue en su columna vieja, y el cable que el usuario conecta no cae
   donde el dibujo dice.

   Aquí están una sola vez. Los dos sitios las importan.

   `MCU_ICSP_L` / `MCU_ICSP_R` son las dos columnas del header de 2×3 y
   `MCU_ICSP` la lista corrida (sólo se usa para preguntar «¿es del
   header?», así que el orden da igual).
   ============================================================ */

/* Referencia: arduino.png. Se modelan TODOS los terminales, se usen o no. */
export const MCU_DIGITAL = ['SCL', 'SDA', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10',
  'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'];

export const MCU_POWER = ['IOREF', 'RESET', '3V3', '5V', 'GND1', 'GND2', 'VIN'];

export const MCU_ANALOG = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];

export const MCU_ICSP_L = ['ICSP-MISO', 'ICSP-SCK', 'ICSP-RESET'];
export const MCU_ICSP_R = ['ICSP-VCC', 'ICSP-MOSI', 'ICSP-GND'];
export const MCU_ICSP = MCU_ICSP_L.concat(MCU_ICSP_R);

/* El nombre que se escribe al lado de la pata cuando no es el del pin. */
export const MCU_PIN_LABEL = {
  'D11': '~11', 'D10': '~10', 'D9': '~9', 'D6': '~6', 'D5': '~5', 'D3': '~3',
  'D1': 'TX→1', 'D0': 'RX←0',
  'GND1': 'GND', 'GND2': 'GND',
  'ICSP-MISO': 'MISO', 'ICSP-VCC': 'VCC', 'ICSP-SCK': 'SCK',
  'ICSP-MOSI': 'MOSI', 'ICSP-RESET': 'RST', 'ICSP-GND': 'GND'
};

export function mcuPinLabel(n) {
  return MCU_PIN_LABEL[n] || n;
}
