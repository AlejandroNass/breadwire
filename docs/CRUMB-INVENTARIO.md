# Qué hay dentro de CRUMB (y qué se puede usar)

> Medido el 24 oct 2026 sobre `D:\Steam\Steam Installacion\steamapps\common\CRUMB`,
> con **UnityPy 1.25.4** sobre los `.assets`. No es una impresión: es lo que
> devuelve el lector de assets.

## 1. Qué es

| | |
| --- | --- |
| Motor | **Unity**, IL2CPP (compilado a nativo, no a C# interpretado) |
| Ejecutable | `CRUMB.exe` 667 KB + `UnityPlayer.dll` 29 MB + `GameAssembly.dll` 43 MB |
| Metadatos | `CRUMB_Data/il2cpp_data/Metadata/global-metadata.dat` 9,1 MB |
| Assets | `sharedassets0.assets` 400 MB + `sharedassets0.assets.resS` 485 MB |
| Tamaño total | ~1,0 GB |

## 2. Qué hay dentro (inventario real)

| Tipo | Cuántos | Qué son |
| --- | --- | --- |
| `Mesh` | **55** | `Board_LOD0/LOD1`, `Chip_LOD0/LOD1` (5 variantes), `Pins`, `PowerRail_LOD0/1`, `ResistorBody`, `LED1..4`, `Buzzer`, `Knob`, `Display`, `HD44780`, `Arduino`, `Ceramic`, `MOSFET`, `SCR`, `Rocker`, `Switch` |
| `Texture2D` | **380** | las caras de los integrados (`74HC00`, `74HC02`, `74HC04`, `74HC08`, `74HC32`, `74HC86`, `74HC107`, `74HC138`, `74HC139`, `74HC157`, `74HC161`, `74HC173`, `74HC245`, `74HC273`, `74HC283`, `74HC595`, `74F189`, `28C16`…), los diagramas de pata (`8DIPSnapshot`, `14PinDiagram`, `16PinDiagram`, `20PinDiagram`, `7SegDislayDiagram`) y las tipografías de pantalla (`10px`…`72px`) |
| `Sprite` | 132 | iconos y piezas de interfaz |
| `Material` | 90 | materiales PBR |
| `Shader` | 62 | 37 + 12 compute shaders |
| `TextAsset` | **14** | los circuitos de ejemplo, en texto: `4bit Register`, `Binary Addition`, `SR Latches`, `Shift Register`, `Multiplexed Display`, `EEPROM Programmer`, `Transistor Logic`, `Two Tone Siren`, `LCD Display`, `Capacitors and Inductors`, `Resistors`, `Battery Level`, `Arduino Pong Game`, `Arduino Happy Birthday` |
| `AudioClip` | **1** | `RatClean` |
| `MonoScript` | 3348 | las clases C# (sólo el nombre y la firma) |
| `MonoBehaviour` | 7040 | los objetos de escena serializados |

## 3. Lo que esto significa

**Los sonidos no son ficheros.** Hay **un** `AudioClip` en todo el juego. Todo lo
demás que suena (el clic del pulsador, el zumbido, el ratón) sale de código:
`AudioSource` con una onda generada en C#, o el `Buzzer` con su frecuencia. No
hay una carpeta de sonidos que copiar.

**Los modelos son pocos y muy reutilizados.** 55 mallas para toda la protoboard,
los integrados, los LED, los pulsadores y la carcasa. Un `Chip_LOD0` se reutiliza
para todos los DIP con la textura de la cara cambiada. Eso es exactamente lo que
ya hacemos nosotros: una geometría por familia y el nombre pintado encima.

**Lo que de verdad vale como referencia** son las **380 texturas**: dicen cómo
está rotulada la cara de un DIP, dónde va el punto del pin 1, cómo se dibuja el
`16PinDiagram`. Eso es información de diseño, no código.

## 4. ¿Se puede «desencriptar» el código?

**Los assets: sí.** Se acaba de hacer: `UnityPy` lee los `.assets` y saca mallas,
texturas, sprites y textos sin problema.

**El código: no.** IL2CPP traduce C# a C++ y luego a nativo. De `GameAssembly.dll`
se pueden recuperar, con `Il2CppDumper` + un descompilador, los **nombres de
clase y las firmas de método** y un pseudocódigo de bajo nivel. **No se recupera
el C# original**, y aunque se recuperara sería C# contra la API de Unity: no
corre en un navegador sin Unity WebGL.

**Y aunque se pudiera, no haría falta**: nuestro 3D ya funciona con `three.js`
local. Lo que CRUMB tiene de más no es arquitectura, es **acabado** (materiales,
biseles, rotulación de los chips, sonido).

## 5. Aviso legal, que importa

Extraer los assets de un juego de Steam y **meterlos en breadwire sería
infracción de copyright**, aunque técnicamente se pueda. Lo que sí es legítimo:

- **medir** proporciones y compararlas con las nuestras;
- **imitar** el aspecto (un DIP rotulado como un DIP, un LED con su cúpula);
- usar la **lista de piezas** y los **nombres** como referencia de qué ofrece un
  simulador de protoboard de referencia.

Lo que **no**: copiar sus texturas, sus mallas o su audio al producto.

## 6. Qué tiene CRUMB que nosotros no

| | CRUMB | breadwire |
| --- | --- | --- |
| Integrados | **24** (`74HC00, 02, 04, 08, 32, 73, 86, 107, 138, 139, 157, 161, 173, 245, 273, 283, 595`) | **105**, y con la simulación cotejada contra el datasheet |
| Microcontrolador | Arduino (subconjunto de C: `pinMode`, `digitalWrite`, `shiftOut`, `Serial`, `SPI`, `TFT`) | **sí desde el 24 oct** (`js/digital/arduino/`, §4.30): compilador con los tipos del ATmega328P, reloj virtual, interrupciones con la polaridad de la hoja de datos (CRUMB las tiene invertidas), IDE con monitor serie. Sin `SPI`/`TFT` |
| `74HC595` | **sí** | **sí** desde el 24 oct (registro y latch separados, 13 comprobaciones) |
| Montaje con el ratón | arrastrar piezas y menú contextual | **igual desde el 24 oct** (§4.28): arrastrar y soltar en 2D/3D y botón derecho con girar, duplicar, borrar y agrupar |
| Rotulación del chip | textura por integrado | nombre pintado (las texturas son del juego) |
| Sonido | generado en código | zumbador con voz (`audio.js`) |

El `74HC595` **entró** el 24 oct, con registro y latch separados y el
encadenado probado. Lo que queda de CRUMB ya no es catálogo ni interacción:
es Arduino (un subconjunto de C que necesita un intérprete), la rotulación por
textura de cada cara y el audio generado en código. Ninguna de las tres se puede
copiar del juego, y las tres están apuntadas abajo.

## 6 bis. Lo que se aprendió de cómo construye los modelos (24 oct)

Leído de sus montajes guardados (`assets/textassets/*.txt` son `SaveData` en
XML): cada pieza es `toolID` + GUID + posición en **milímetros** sobre el paso
de 2,54 mm + cuaternión; cada `JumperWire` son **cuatro puntos** (sube del
agujero a 2 mm, cruza a 9,7 mm y baja) más los dos `TiePointID` de sus extremos
y su color; y el Arduino guarda **el texto del sketch dentro de la pieza**.
De ahí salen, sin copiar ningún fichero: el LOD de dos niveles de los
integrados, las patas en mallas instanciadas, el LED de 5 mm, los cables en
«grapa» y el sketch en `comp.code` (`docs/PROYECTO.md` §4.30).

## 7. Conclusión

- **No hay que portar nada.** Una app estática con módulos ES y `three.js` es la
  herramienta correcta para esto; Unity costaría 1 GB de instalación para
  conseguir lo mismo que ya hace.
- De CRUMB se aprovecha el **catálogo de referencia** (qué piezas, cómo se
  rotulan, qué ejemplos) y el **listón de acabado**, no los ficheros.
- Los tres huecos que había —el `74HC595`, el arrastre de piezas y el menú
  contextual— están cerrados (`docs/PROYECTO.md` §4.26 y §4.28).
