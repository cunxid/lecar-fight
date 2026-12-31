#!/usr/bin/env python3
"""Convert sprite-grid JSON (from render_sprites.js) to upscaled PNGs. Stdlib only."""
import json, struct, sys, zlib, os

def hex_to_rgba(c):
    if c is None: return (0, 0, 0, 0)
    if c.startswith('rgba'):
        parts = c[5:-1].split(',')
        r, g, b = (int(float(p)) for p in parts[:3]); a = int(float(parts[3]) * 255)
        return (r, g, b, a)
    h = c.lstrip('#')
    if len(h) == 3: h = ''.join(ch * 2 for ch in h)
    try:
        n = int(h, 16)
    except ValueError:
        return (255, 0, 255, 255)
    return ((n >> 16) & 255, (n >> 8) & 255, n & 255, 255)

def write_png(path, w, h, rows):
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    raw = b''.join(b'\x00' + r for r in rows)
    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(raw, 9))
           + chunk(b'IEND', b''))
    open(path, 'wb').write(png)

def render(frame, scale, bg=None):
    w, h, px = frame['w'], frame['h'], frame['px']
    W, H = w * scale, h * scale
    rows = []
    for y in range(H):
        row = bytearray()
        for x in range(W):
            c = px[(y // scale) * w + (x // scale)]
            r, g, b, a = hex_to_rgba(c)
            if a == 0 and bg: r, g, b, a = bg
            row += bytes((r, g, b, a))
        rows.append(bytes(row))
    return W, H, rows

def main():
    data = json.load(open(sys.argv[1]))
    outdir = sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    # per-char portrait and a big contact sheet of idle frames
    for d in data:
        W, H, rows = render(d['frames']['portrait'], 8, bg=(31, 28, 54, 255))
        write_png(os.path.join(outdir, f"{d['id']}_portrait.png"), W, H, rows)
        W, H, rows = render(d['frames']['idle0'], 8, bg=(31, 28, 54, 255))
        write_png(os.path.join(outdir, f"{d['id']}_idle.png"), W, H, rows)
    # contact sheet: all portraits in a row grid 7xN
    n = len(data); cols = 7; rows_n = (n + cols - 1) // cols
    cell = 32 * 4 + 8
    W, H = cols * cell, rows_n * cell
    canvas = [[(20, 18, 38, 255)] * W for _ in range(H)]
    for i, d in enumerate(data):
        cx, cy = (i % cols) * cell + 4, (i // cols) * cell + 4
        f = d['frames']['portrait']
        for y in range(f['h'] * 4):
            for x in range(f['w'] * 4):
                c = f['px'][(y // 4) * f['w'] + (x // 4)]
                if c is None: continue
                canvas[cy + y][cx + x] = hex_to_rgba(c)
    rows = [b''.join(bytes(p) for p in r) for r in canvas]
    write_png(os.path.join(outdir, 'sheet_portraits.png'), W, H, rows)
    print('wrote', n, 'portraits +', n, 'idles + sheet to', outdir)

main()
