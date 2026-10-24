/* ============================================================
   «Fijar»: congela el circuito
   ------------------------------------------------------------
   Un único interruptor compartido por las tres vistas (esquema,
   protoboard 2D y protoboard 3D). Cuando está encendido:
     - el esquema no se puede editar (colocar, mover, rotar, borrar,
       importar ni cargar un ejemplo);
     - el montaje no se recalcula: los controles que lo cambian
       (tamaño, módulos, densidad y rieles) se desactivan.
   Vive en localStorage para que las tres pestañas lo compartan y
   para que sobreviva a una recarga; cada página lo relee en el
   evento `storage`.
   ============================================================ */
export const LS_LOCKED = 'wireboard.locked.v1';

export function isLocked() {
  try { return localStorage.getItem(LS_LOCKED) === '1'; } catch (_) { return false; }
}

export function writeLocked(v) {
  try { localStorage.setItem(LS_LOCKED, v ? '1' : '0'); } catch (_) {}
}
