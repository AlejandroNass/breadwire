#!/usr/bin/env python3
"""Saca del desensamblado del 097 la descripción de pines de cada integrado.

Cada `ChipNNNN::Funcion(bool*)` recibe un array de bytes cuyo índice ES el
número de pata del DIP (1..N, el 0 no se usa). Leyendo qué índices se escriben
y cuáles sólo se leen se obtiene:

    escritos        -> patas de salida
    leídos y no escritos -> patas de entrada
    7 y 14 (o 8/16, 10/20, 12/24) -> alimentación

Uso:  python tools/097-extract-chips.py [salida.json]
"""

import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ASM = os.path.join(ROOT, 'SimuladorDigital_097', 'desencriptado', 'codigo',
                   'ensamblador', 'CircuitoElectronico.cpp.asm')
INV = os.path.join(ROOT, 'SimuladorDigital_097', 'desencriptado', 'codigo',
                   'inventario-de-componentes.md')

RE_FUNC = re.compile(r'^;\s*(Chip\w+)::Funcion\(bool\*\)')
RE_INSTR = re.compile(r'^\s+0x([0-9A-Fa-f]+)\s+((?:[0-9A-F]{2} ?)+)\s{2,}(\S+)\s*(.*)$')
RE_MEM = re.compile(r'byte ptr \[(\w+)(?:\s*([+-])\s*(0x[0-9A-Fa-f]+|\d+))?\]')

POWER = {
    14: (7, 14), 16: (8, 16), 20: (10, 20), 24: (12, 24),
}


def parse_functions(path):
    """Devuelve {clase: [(mnemónico, operandos), ...]} de las Funcion(bool*)."""
    out, cur = {}, None
    with open(path, encoding='utf-8', errors='replace') as fh:
        for line in fh:
            m = RE_FUNC.match(line)
            if m:
                cur = m.group(1)
                out[cur] = []
                continue
            if cur is None:
                continue
            if line.startswith('; ---') or line.startswith('; ==='):
                # cabecera de la función siguiente
                if out[cur]:
                    cur = None
                continue
            mi = RE_INSTR.match(line)
            if mi:
                out[cur].append((mi.group(3), mi.group(4).strip()))
            elif line.strip().startswith(';'):
                continue
            else:
                if out[cur]:
                    cur = None
    return {k: v for k, v in out.items() if v}


def imm(tok):
    tok = tok.strip()
    try:
        low = tok.lower()
        if low.startswith('0x'):
            return int(tok, 16)
        # el desensamblador usa el estilo Intel: 0Bh, 0Eh, 1CE8h
        if low.endswith('h') and len(tok) > 1 and tok[0].isdigit():
            return int(tok[:-1], 16)
        return int(tok)
    except ValueError:
        return None


def analyse(instrs):
    """Interpreta las instrucciones y devuelve (leidos, escritos)."""
    base = {}          # registro -> desplazamiento respecto del bool*
    reads, writes = set(), set()

    for mnem, ops in instrs:
        m = mnem.lower()

        # --- base: mov r32, dword ptr [ebp+0Ch]
        if m == 'mov' and '[ebp+0ch]' in ops.lower().replace(' ', ''):
            dst = ops.split(',')[0].strip()
            if re.fullmatch(r'e[a-ds]x|e[sd]i|ebx', dst):
                base[dst] = 0
                continue

        # --- puntero copiado: mov r32, r32
        if m == 'mov':
            parts = [p.strip() for p in ops.split(',')]
            if len(parts) == 2 and parts[0] in base and parts[1] in base:
                base[parts[0]] = base[parts[1]]
                continue

        # --- desplazamiento
        if m == 'add':
            parts = [p.strip() for p in ops.split(',')]
            if len(parts) == 2 and parts[0] in base:
                v = imm(parts[1])
                if v is not None:
                    base[parts[0]] += v
                continue
        if m == 'sub':
            parts = [p.strip() for p in ops.split(',')]
            if len(parts) == 2 and parts[0] in base:
                v = imm(parts[1])
                if v is not None:
                    base[parts[0]] -= v
                continue
        if m == 'inc':
            reg = ops.strip()
            if reg in base:
                base[reg] += 1
            continue
        if m == 'dec':
            reg = ops.strip()
            if reg in base:
                base[reg] -= 1
            continue
        if m == 'lea':
            parts = [p.strip() for p in ops.split(',')]
            if len(parts) == 2 and parts[0] in base:
                mm = re.fullmatch(r'\[\s*(\w+)\s*([+-])\s*(0x[0-9A-Fa-f]+|\d+)\s*\]',
                                  parts[1])
                if mm and mm.group(1) in base:
                    v = imm(mm.group(3))
                    base[parts[0]] = base[mm.group(1)] + (v if mm.group(2) == '+' else -v)
                continue

        # --- accesos a memoria de un byte sobre la base
        for mm in RE_MEM.finditer(ops):
            reg = mm.group(1)
            if reg not in base:
                continue
            off = base[reg]
            if mm.group(2):
                v = imm(mm.group(3))
                if v is not None:
                    off += v if mm.group(2) == '+' else -v
            if not (1 <= off <= 64):
                continue
            # escribir o leer
            if m == 'mov' and ops.strip().startswith('byte ptr'):
                writes.add(off)
            elif m in ('or', 'and', 'xor', 'add', 'sub') and ops.strip().startswith('byte ptr'):
                writes.add(off)
                reads.add(off)
            else:
                reads.add(off)

        # --- si la instrucción escribe en el registro que hacía de puntero,
        #     el desplazamiento deja de valer (p. ej. `movzx eax, [eax]`).
        if m in ('mov', 'movzx', 'movsx', 'xor', 'and', 'or', 'sub', 'add', 'lea'):
            dst = ops.split(',')[0].strip()
            keeps = (m == 'lea' and dst in base) or \
                    (m in ('add', 'sub') and dst in base)
            if dst in base and not keeps:
                del base[dst]
    return reads, writes


def inventory():
    """código -> (clase, texto de menú) desde el inventario."""
    out = {}
    if not os.path.exists(INV):
        return out
    with open(INV, encoding='utf-8', errors='replace') as fh:
        for line in fh:
            parts = line.split()
            if len(parts) < 3 or not re.fullmatch(r'74\d\d', parts[0]):
                continue
            code, cls = parts[0], parts[1]
            mm = re.search(r'id=\d+\s+(.*?)(?:\s{2,}|$)', line)
            out[code] = (cls, (mm.group(1).strip() if mm else ''))
    return out


def main():
    dest = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
        ROOT, 'SimuladorDigital_097', 'desencriptado', 'pines-097.json')
    funcs = parse_functions(ASM)
    inv = inventory()
    print(f'funciones Chip*::Funcion encontradas: {len(funcs)}')

    chips = []
    for cls in sorted(funcs):
        reads, writes = analyse(funcs[cls])
        if not writes:
            continue
        maxpin = max(reads | writes)
        pw = POWER.get(maxpin)
        ins = sorted(p for p in reads - writes if not (pw and p in pw))
        outs = sorted(writes)
        chips.append({
            'clase': cls,
            'codigo': cls[4:],
            'pines': maxpin,
            'entradas': ins,
            'salidas': outs,
            'alimentacion': list(pw) if pw else [],
            'leidos': sorted(reads),
            'escritos': sorted(writes),
            'menu': inv.get(cls[4:], ('', ''))[1],
        })

    with open(dest, 'w', encoding='utf-8') as fh:
        json.dump(chips, fh, ensure_ascii=False, indent=1)

    print(f'integrados con lógica recuperada: {len(chips)}')
    print(f'escrito en {dest}')
    for c in chips[:8]:
        print(f"  {c['codigo']:<7} {c['pines']:>2}p  in={c['entradas']}  out={c['salidas']}")


if __name__ == '__main__':
    main()
