#!/usr/bin/env python3
"""Composite preview: pixel body (noHead, 2x) + photo head PNG, as in-game."""
import json, struct, subprocess, sys, zlib, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'

def hex_to_rgba(c):
    if c is None: return (0, 0, 0, 0)
    if isinstance(c, str) and c.startswith('rgba'):
        p = c[5:-1].split(','); return (int(float(p[0])), int(float(p[1])), int(float(p[2])), int(float(p[3]) * 255))
    h = c.lstrip('#')
    if len(h) == 3: h = ''.join(ch * 2 for ch in h)
    try: n = int(h, 16)
    except ValueError: return (255, 0, 255, 255)
    return ((n >> 16) & 255, (n >> 8) & 255, n & 255, 255)

def read_png_rgba(path):  # minimal PNG reader for our own non-interlaced RGBA files
    data = open(path, 'rb').read()
    pos, w, h, idat = 8, 0, 0, b''
    while pos < len(data):
        ln = struct.unpack('>I', data[pos:pos+4])[0]; tag = data[pos+4:pos+8]
        body = data[pos+8:pos+8+ln]
        if tag == b'IHDR': w, h = struct.unpack('>II', body[:8])
        elif tag == b'IDAT': idat += body
        pos += 12 + ln
    raw = zlib.decompress(idat)
    px, stride = [], w * 4 + 1
    prev = bytearray(w * 4)
    for y in range(h):
        row = bytearray(raw[y*stride+1:(y+1)*stride]); f = raw[y*stride]
        if f == 1:
            for i in range(4, len(row)): row[i] = (row[i] + row[i-4]) & 255
        elif f == 2:
            for i in range(len(row)): row[i] = (row[i] + prev[i]) & 255
        elif f == 3:
            for i in range(len(row)): row[i] = (row[i] + ((row[i-4] if i >= 4 else 0) + prev[i]) // 2) & 255
        elif f == 4:
            for i in range(len(row)):
                a = row[i-4] if i >= 4 else 0; b = prev[i]; c = prev[i-4] if i >= 4 else 0
                p = a + b - c; pa, pb, pc = abs(p-a), abs(p-b), abs(p-c)
                row[i] = (row[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        prev = row
        for x in range(w): px.append((row[x*4], row[x*4+1], row[x*4+2], row[x*4+3]))
    return w, h, px

def write_png(path, w, h, px):
    rows = []
    for y in range(h):
        row = bytearray()
        for x in range(w): row += bytes(px[y*w+x])
        rows.append(bytes(row))
    def chunk(tag, d):
        c = struct.pack('>I', len(d)) + tag + d
        return c + struct.pack('>I', zlib.crc32(tag + d) & 0xffffffff)
    raw = b''.join(b'\x00' + r for r in rows)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

bodies = json.loads(subprocess.run([JSC, 'tools/render_bodies.js'], capture_output=True, text=True, cwd=ROOT).stdout)
CW, CH, SC = 64, 118, 1
cols = 21
W0, H0 = cols * CW, CH
canvas = [(26, 23, 42, 255)] * (W0 * H0)

def blit(px, w, h, ox, oy, scale):
    for y in range(h * scale):
        for x in range(w * scale):
            p = px[(y//scale)*w + (x//scale)]
            if isinstance(p, str) or p is None: p = hex_to_rgba(p)
            if p[3] == 0: continue
            X, Y = ox + x, oy + y
            if 0 <= X < W0 and 0 <= Y < H0: canvas[Y*W0+X] = tuple(p)

for i, b in enumerate(bodies):
    ox = i * CW
    body = b['idle']
    blit(body['px'], body['w'], body['h'], ox + 6, 112 - 66, 2)        # body 52x68 @2x
    hw, hh, hpx = read_png_rgba(os.path.join(ROOT, 'build', 'px', b['id'] + '_head.png'))
    blit(hpx, hw, hh, ox + 6 + 6, 112 - 76, 1)                          # head 40x40
upscaled = []
S = 3
for y in range(H0 * S):
    for x in range(W0 * S):
        upscaled.append(canvas[(y//S)*W0 + (x//S)])
write_png(os.path.join(ROOT, 'build', 'px', 'fighters_preview.png'), W0*S, H0*S, upscaled)
print('ok fighters_preview.png', W0*S, 'x', H0*S)
