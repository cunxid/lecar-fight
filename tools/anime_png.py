#!/usr/bin/env python3
"""Pack render_anime.js output (jsonl of base64 RGBA) into PNGs + a contact sheet."""
import base64, json, struct, sys, zlib, os

def write_png(path, w, h, rgba):
    raw = b''.join(b'\x00' + rgba[y*w*4:(y+1)*w*4] for y in range(h))
    def chunk(t, d):
        c = t + d
        return struct.pack('>I', len(d)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)
    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(raw, 9))
           + chunk(b'IEND', b''))
    open(path, 'wb').write(png)

def main():
    os.makedirs('build/anime', exist_ok=True)
    items = []
    for line in sys.stdin:
        line = line.strip()
        if not line or not line.startswith('{'):
            continue
        d = json.loads(line)
        rgba = base64.b64decode(d['data'])
        items.append((d['id'], d['variant'], d['size'], rgba))
        write_png(f"build/anime/{d['id']}_{d['variant']}.png", d['size'], d['size'], rgba)
    # contact sheet: 7 cols of (bust 96 + head 48 stacked beside)
    busts = [(i, s, r) for i, v, s, r in items if v == 'bust']
    heads = {i: (s, r) for i, v, s, r in items if v == 'head'}
    cols, cell_w, cell_h = 7, 150, 120
    rows = (len(busts) + cols - 1) // cols
    W, H = cols * cell_w, rows * cell_h
    sheet = bytearray(W * H * 4)
    # checkerboard bg to reveal transparency
    for y in range(H):
        for x in range(W):
            idx = (y * W + x) * 4
            v = 52 if ((x // 12) + (y // 12)) % 2 else 42
            sheet[idx:idx+4] = bytes((v, v, v + 6, 255))
    def blit(rgba, s, ox, oy):
        for y in range(s):
            for x in range(s):
                si = (y * s + x) * 4
                a = rgba[si + 3]
                if a == 0:
                    continue
                di = ((oy + y) * W + (ox + x)) * 4
                na = a / 255
                for k in range(3):
                    sheet[di + k] = int(rgba[si + k] * na + sheet[di + k] * (1 - na))
                sheet[di + 3] = 255
    for n, (i, s, r) in enumerate(busts):
        cx, cy = (n % cols) * cell_w, (n // cols) * cell_h
        blit(r, s, cx + 2, cy + 12)
        if i in heads:
            hs, hr = heads[i]
            blit(hr, hs, cx + 100, cy + 36)
    write_png('build/anime/sheet.png', W, H, bytes(sheet))
    print(f"wrote {len(items)} pngs + build/anime/sheet.png ({W}x{H})")

main()
