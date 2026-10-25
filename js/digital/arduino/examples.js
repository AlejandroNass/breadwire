/* ============================================================
   Arduino · sketches de ejemplo
   ------------------------------------------------------------
   Escritos para breadwire (no copiados de CRUMB ni de los ejemplos de
   Arduino). Cada uno dice en su cabecera cómo se cablea en la placa:
   la pata del Uno, a qué va y con qué pieza del laboratorio.

   Ojo con el pulsador del laboratorio: es una FUENTE lógica (da 1 al
   pulsarlo y 0 al soltarlo), como un pulsador con su resistencia de
   pull-down. Por eso los ejemplos lo leen con INPUT y no con
   INPUT_PULLUP.
   ============================================================ */

export const DEFAULT_SKETCH = `// Parpadeo: el LED «L» de la placa está en la pata 13.
// Cablea D13 a un LED de la tira para verlo también en la protoboard.

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(500);
  digitalWrite(LED_BUILTIN, LOW);
  delay(500);
}
`;

export const SKETCHES = [
  { id: 'blink', name: 'Parpadeo (Blink)', code: DEFAULT_SKETCH },
  {
    id: 'boton',
    name: 'Pulsador y LED',
    code: `// Pulsador y LED.
// Montaje: Pulsador → D2 · D13 → LED.
// Mientras el pulsador está apretado, el LED se enciende.

const int BOTON = 2;
const int LED = 13;

void setup() {
  pinMode(BOTON, INPUT);
  pinMode(LED, OUTPUT);
}

void loop() {
  int estado = digitalRead(BOTON);
  digitalWrite(LED, estado);
}
`
  },
  {
    id: 'semaforo',
    name: 'Semáforo',
    code: `// Semáforo.
// Montaje: D12 → LED (rojo) · D11 → LED (ámbar) · D10 → LED (verde).

const int ROJO = 12, AMBAR = 11, VERDE = 10;

void luz(int pata, unsigned long ms) {
  digitalWrite(pata, HIGH);
  delay(ms);
  digitalWrite(pata, LOW);
}

void setup() {
  pinMode(ROJO, OUTPUT);
  pinMode(AMBAR, OUTPUT);
  pinMode(VERDE, OUTPUT);
}

void loop() {
  luz(VERDE, 3000);
  luz(AMBAR, 1000);
  luz(ROJO, 3000);
}
`
  },
  {
    id: 'contador',
    name: 'Contador binario de 4 bits',
    code: `// Contador binario de 4 bits.
// Montaje: D2 → LED (bit 0) · D3 → LED (bit 1) · D4 → LED (bit 2) · D5 → LED (bit 3).
// También lo escribe por el monitor serie en decimal y en binario.

byte n = 0;

void setup() {
  Serial.begin(9600);
  for (int p = 2; p <= 5; p++) pinMode(p, OUTPUT);
}

void loop() {
  for (int b = 0; b < 4; b++) {
    digitalWrite(2 + b, bitRead(n, b));
  }
  Serial.print(n);
  Serial.print(" = ");
  Serial.println(n, BIN);
  n = (n + 1) % 16;
  delay(400);
}
`
  },
  {
    id: 'shift595',
    name: '74HC595 con shiftOut',
    code: `// Registro de desplazamiento 74HC595: ocho LED con tres patas.
// Montaje:
//   D11 → SER (pata 14)    D12 → SRCLK (pata 11)    D8 → RCLK (pata 12)
//   GND → OE (pata 13)     VCC → SRCLR (pata 10)
//   QA (15), QB (1) … QH (7) → ocho LED.
// Es el mismo integrado que usa CRUMB en su ejemplo de registro.

const int DATOS = 11;
const int RELOJ = 12;
const int CERROJO = 8;

void enviar(byte valor) {
  digitalWrite(CERROJO, LOW);
  shiftOut(DATOS, RELOJ, MSBFIRST, valor);
  digitalWrite(CERROJO, HIGH);   // flanco de subida: QA–QH cambian a la vez
}

void setup() {
  pinMode(DATOS, OUTPUT);
  pinMode(RELOJ, OUTPUT);
  pinMode(CERROJO, OUTPUT);
}

void loop() {
  // Luz que corre de QA a QH y vuelve.
  for (int i = 0; i < 8; i++) { enviar(1 << i); delay(120); }
  for (int i = 6; i > 0; i--) { enviar(1 << i); delay(120); }
}
`
  },
  {
    id: 'melodia',
    name: 'Melodía con tone()',
    code: `// Melodía con tone(): «Estrellita, ¿dónde estás?» (popular).
// Montaje: D8 → Zumbador (de la biblioteca: Entrada/Salida → Zumbador).
// El zumbador suena a la frecuencia que pide tone(), no a la suya.

const int ALTAVOZ = 8;

int notas[] = {
  NOTE_C4, NOTE_C4, NOTE_G4, NOTE_G4, NOTE_A4, NOTE_A4, NOTE_G4,
  NOTE_F4, NOTE_F4, NOTE_E4, NOTE_E4, NOTE_D4, NOTE_D4, NOTE_C4
};
int tiempos[] = { 4, 4, 4, 4, 4, 4, 2, 4, 4, 4, 4, 4, 4, 2 };

void setup() {
  pinMode(ALTAVOZ, OUTPUT);
}

void loop() {
  int total = sizeof(notas) / sizeof(notas[0]);
  for (int i = 0; i < total; i++) {
    int ms = 1000 / tiempos[i];
    tone(ALTAVOZ, notas[i], ms);
    delay(ms * 13 / 10);          // un respiro entre notas
  }
  noTone(ALTAVOZ);
  delay(1000);
}
`
  },
  {
    id: 'interrupcion',
    name: 'Interrupción en D2',
    code: `// Interrupción externa: cuenta las pulsaciones sin mirar el botón en loop().
// Montaje: Pulsador → D2 · D13 → LED.
// RISING = flanco de subida (al apretar). El LED cambia en cada pulsación.

volatile int pulsaciones = 0;
volatile bool led = false;

void alPulsar() {
  pulsaciones++;
  led = !led;
}

void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
  pinMode(2, INPUT);
  attachInterrupt(digitalPinToInterrupt(2), alPulsar, RISING);
}

void loop() {
  digitalWrite(13, led);
  static int vistas = -1;
  if (pulsaciones != vistas) {
    vistas = pulsaciones;
    Serial.print("Pulsaciones: ");
    Serial.println(vistas);
  }
  delay(20);
}
`
  },
  {
    id: 'serie',
    name: 'Monitor serie: órdenes',
    code: `// Órdenes por el monitor serie.
// Montaje: D13 → LED.
// Escribe 1 para encender, 0 para apagar, ? para preguntar.

bool encendido = false;

void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
  Serial.println("Listo. Escribe 1, 0 o ?");
}

void loop() {
  if (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '1') { encendido = true;  Serial.println("LED encendido"); }
    else if (c == '0') { encendido = false; Serial.println("LED apagado"); }
    else if (c == '?') { Serial.print("El LED está "); Serial.println(encendido ? "encendido" : "apagado"); }
    digitalWrite(13, encendido);
  }
}
`
  },
  {
    id: 'puerta',
    name: 'Arduino + 74LS08 (AND)',
    code: `// El Arduino prueba una compuerta: recorre la tabla de verdad de un 74LS08.
// Montaje: D2 → pata 1 (1A) · D3 → pata 2 (1B) · pata 3 (1Y) → D4.
// Escribe la tabla por el monitor serie y avisa si alguna fila falla.

void setup() {
  Serial.begin(9600);
  pinMode(2, OUTPUT);
  pinMode(3, OUTPUT);
  pinMode(4, INPUT);
  Serial.println("A B | Y");
  int fallos = 0;
  for (int fila = 0; fila < 4; fila++) {
    int a = (fila >> 1) & 1, b = fila & 1;
    digitalWrite(2, a);
    digitalWrite(3, b);
    int y = digitalRead(4);
    Serial.print(a); Serial.print(" "); Serial.print(b);
    Serial.print(" | "); Serial.println(y);
    if (y != (a & b)) fallos++;
  }
  Serial.println(fallos == 0 ? "La compuerta hace AND." : "¡La compuerta no hace AND!");
}

void loop() {}
`
  }
];
