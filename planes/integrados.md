# Los 119 integrados, uno a uno (V3.01)

Generado por `node tools/cover-chips.cjs`. **No se edita a mano**: si una fila
cambia, se cambia la prueba y se vuelve a correr.

Las cinco comprobaciones y de dónde sale cada una:

| # | Comprobación | De dónde sale |
| --- | --- | --- |
| 1 | **Función** | una prueba de comportamiento nombra el integrado en su código |
| 2 | **Símbolo** | `js/digital/chip-symbols.js` |
| 3 | **2D** | `symbology.test.js`: cada pata con su número y su nombre |
| 4 | **3D** | `symbology.test.js`: un agujero por pata en la placa |
| 5 | **Patillaje** | `DATASHEET_PINS`, o «sin verificar» con su motivo |

**119 integrados · 119 con función probada · 90 con el patillaje sin verificar**

| Integrado | Nombre | 1 · Función | 2 · Símbolo | 3 · 2D | 4 · 3D | 5 · Patillaje |
| --- | --- | --- | --- | --- | --- | --- |
| `7400` | 74LS00 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7402` | 74LS02 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7404` | 74LS04 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7408` | 74LS08 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7410` | 74LS10 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74107` | 74LS107 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS107A |
| `74109` | 74LS109 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7411` | 74LS11 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74112` | 74LS112 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS112A |
| `74113` | 74LS113 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74114` | 74LS114 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74123` | 74LS123 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74125` | 74LS125 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7413` | 74LS13 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS13 (patillaje del 7420: 3 y 11 libres) |
| `74133` | 74LS133 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74137` | 74LS137 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74138` | 74LS138 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74139` | 74LS139 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7414` | 74LS14 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74147` | 74LS147 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS147 |
| `74148` | 74LS148 | parity.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS148 |
| `74151` | 74LS151 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74153` | 74LS153 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS153 |
| `74155` | 74LS155 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74157` | 74LS157 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74158` | 74LS158 | parity.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS158 (patillaje del 74157) |
| `74160` | 74LS160 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74161` | 74LS161 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74162` | 74LS162 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74163` | 74LS163 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74164` | 74LS164 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74165` | 74LS165 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS165A |
| `74166` | 74LS166 | catalog-chips.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS166A |
| `74168` | 74LS168 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74169` | 74LS169 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74170` | 74LS170 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74173` | 74LS173 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74174` | 74LS174 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74175` | 74LS175 | parity.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS175 |
| `7418` | 74LS18 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS18 (patillaje del 7420: 3 y 11 libres) |
| `74181` | 74LS181 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74182` | 74LS182 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7419` | 74LS19 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74190` | 74LS190 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS190 |
| `74191` | 74LS191 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS191 |
| `74192` | 74LS192 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS192 (D en la 9, C en la 10) |
| `74193` | 74LS193 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS193 (D en la 9, C en la 10) |
| `74194` | 74LS194 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS194A |
| `74195` | 74LS195 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS195A |
| `74196` | 74LS196 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74197` | 74LS197 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7420` | 74LS20 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7421` | 74LS21 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7424` | 74LS24 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74240` | 74LS240 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74241` | 74LS241 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74244` | 74LS244 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74245` | 74LS245 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74247` | 74LS247 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74256` | 74LS256 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74259` | 74LS259 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74260` | 74LS260 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74266` | 74LS266 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7427` | 74LS27 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74273` | 74LS273 | parity.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74279` | 74LS279 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74280` | 74LS280 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74283` | 74LS283 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74290` | 74LS290 | symbology.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS290 |
| `74293` | 74LS293 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS293 |
| `74298` | 74LS298 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74299` | 74LS299 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7430` | 74LS30 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7432` | 74LS32 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7434` | 74LS34 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74352` | 74LS352 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS352 (patillaje del 74153) |
| `7436` | 74LS36 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74375` | 74LS375 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS375 (Q̄ en la 2 y Q en la 3; vectores minipro) |
| `74377` | 74LS377 | catalog-chips.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74378` | 74LS378 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74379` | 74LS379 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS379 |
| `7438` | 74LS38 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74381` | 74LS381 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74386` | 74LS386 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74390` | 74LS390 | catalog-chips.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74393` | 74LS393 | catalog-chips.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74398` | 74LS398 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74399` | 74LS399 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS399 (CLK en la 9) |
| `744060` | 74LS4060 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7442` | 74LS42 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7443` | 74LS43 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7444` | 74LS44 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7447` | 74LS47 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74490` | 74LS490 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7451` | 74LS51 | parity.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7454` | 74LS54 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74541` | 74LS541 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7455` | 74LS55 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7458` | 74LS58 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74595` | 74HC595 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7464` | 74LS64 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74669` | 74LS669 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `74670` | 74LS670 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `747266` | 74LS7266 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7473` | 74LS73 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS73A |
| `7474` | 74LS74 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7475` | 74LS75 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS75 |
| `7476` | 74LS76 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS76A |
| `7476A` | 74LS76A | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS76A |
| `7477` | 74LS77 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7483A` | 74LS83A | symbology.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74LS83A |
| `7485` | 74LS85 | truth-blocks.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7486` | 74LS86 | truth-table.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7487` | 74LS87 | ttl-extra.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | TI SN74H87 (B en la 8; 4 y 11 libres) |
| `7490` | 74LS90 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7492` | 74LS92 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7493` | 74LS93 | parity.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `7495` | 74LS95 | sequential.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
| `PLA` | PLA 4x8x4 | parity.test.js | chip-symbols.js | symbology.test.js | symbology.test.js | sin verificar: sin extractor de PDF en este equipo |
