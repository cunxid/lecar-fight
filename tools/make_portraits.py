#!/usr/bin/env python3
"""Photo -> crisp pixel-art photo portraits, v2 (no borders, no outlines, no masks
except the head's soft oval alpha cutout).

Pipeline per member (ffmpeg + pure stdlib, no PIL):
  crop square -> eq contrast/saturation boost -> scale flags=area -> posterize
  head  40x40  RGBA, soft oval cutout (~95% width, full height, 1px feather)
  ports 48/68/72/192 fully opaque squares, square corners, no frame

Outputs:
  js/portraits.js        const PORTRAITS = { id: {head, port48, port68, port72, port192} }
                         (all data:image/png;base64, total < 700 KB)
  build/px/heads_raw.js  const PORTRAITS_RAW = { id: {head:{w,h,b64}, port72:{w,h,b64}} }
                         (b64 = raw RGBA bytes, for headless jsc tools)
  build/px/<id>_head.png / _head_x3.png / _port.png / _port_x3.png / _port192.png
  build/px/compare_sheet.png (3 cols x 7 rows) + compare_col1..3.png (native-res columns)
  build/px/check.js      jsc verifier: ./tools/run.sh build/px/check.js
"""
import base64, heapq, json, os, shutil, struct, subprocess, zlib
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = os.path.join(ROOT, 'research', 'photos')
OUT = os.path.join(ROOT, 'build', 'px')
JS_OUT = os.path.join(ROOT, 'js', 'portraits.js')

EQ = 'eq=contrast=1.06:saturation=1.15'
STEP_SMALL = 14                       # posterize step for head/48/68/72
SMALL_COLORS = 160                    # palette size for small ports
# (posterize step, palette colors) ladder for port192; climb until under budget
LADDER_192 = ((8, 224), (8, 160), (10, 128), (10, 96), (12, 64))
BUDGET = 700 * 1024
PORT_SIZES = (48, 68, 72, 192)
HEAD = 40

# id: (file, cx, cy, s) — face-center fractions of (w,h) + square side fraction of min(w,h).
# These frame the tight HEAD crop; the port crop is derived (wider, center a touch lower).
MEMBERS = {
    'guanya':   ('Guanya_Commencement.jpg', 0.52, 0.47, 0.78),
    'xiaoxuan': ('Shirley.jpg',   0.47, 0.36, 0.40),
    'eliot':    ('Eliot.png',     0.47, 0.45, 0.88),
    'chaoyi':   ('Chaoyi.jpg',    0.47, 0.42, 0.66),
    'zeji':     ('Zeji.jpg',      0.49, 0.25, 0.40),
    'jin':      ('Jin.jpg',       0.46, 0.37, 0.60),
    'giri':     ('Giri.jpg',      0.50, 0.37, 0.62),
    'anoushka': ('Anoushka.jpg',  0.49, 0.33, 0.37),
    'wenli':    ('Wenli.jpg',     0.50, 0.45, 0.85),
    'cunxi':    ('Cunxi.png',     0.47, 0.44, 0.70),
    'alexis':   ('Alexis.jpg',    0.42, 0.37, 0.44),
    'tonghe':   ('Tonghe.jpg',    0.50, 0.43, 0.60),
    'lingxiao': ('Lingxiao.jpg',  0.50, 0.38, 0.50),
    'angchen':  ('Angchen.jpg',   0.47, 0.435, 0.56),
    'yutong':   ('Yutong.jpeg',   0.50, 0.46, 0.48),
    'jia':      ('Jia.jpg',       0.50, 0.45, 0.88),
    'xinyao':   ('Xinyao.jpg',    0.57, 0.39, 0.36),
    'chenyuan': ('Chenyuan.jpg',  0.59, 0.375, 0.54),
    'wenhan':   ('Wen-Han.png',   0.49, 0.45, 0.46),
    'ishayu':   ('Ishayu.jpg',    0.48, 0.46, 0.92),
    'yi':       ('Yi.jpg',        0.50, 0.42, 0.68),
}

# Optional absolute port-crop overrides: id -> (pcx, pcy, ps). Default derives from head crop.
PORT_OVERRIDE = {}


# ---------- ffmpeg decode ----------

def run_ff(args):
    r = subprocess.run(args, capture_output=True)
    if r.returncode != 0:
        raise RuntimeError(f'{" ".join(args[:4])}... failed: {r.stderr[-400:].decode(errors="replace")}')
    return r.stdout

def probe(path):
    out = run_ff(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                  '-show_entries', 'stream=width,height', '-of', 'json', path])
    s = json.loads(out)['streams'][0]
    return s['width'], s['height']

def raw_crop(path, w, h, cx, cy, s, size, boost=True):
    """Square crop centered near (cx,cy) -> eq boost -> area downscale -> raw RGB24."""
    side = max(2, int(min(w, h) * s))
    x = max(0, min(w - side, int(cx * w - side / 2)))
    y = max(0, min(h - side, int(cy * h - side / 2)))
    vf = f'crop={side}:{side}:{x}:{y},' + (EQ + ',' if boost else '') + f'scale={size}:{size}:flags=area'
    raw = run_ff(['ffmpeg', '-v', 'error', '-i', path, '-vf', vf,
                  '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
    if len(raw) != size * size * 3:
        raise RuntimeError(f'{path}: expected {size*size*3} bytes, got {len(raw)}')
    return raw

def raw_thumb(path, w, h, box_w=96, box_h=216):
    """Original photo scaled to fit box (no eq, no posterize) -> (tw, th, raw RGB24)."""
    tw, th = box_w, max(1, round(h * box_w / w))
    if th > box_h:
        th, tw = box_h, max(1, round(w * box_h / h))
    raw = run_ff(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={tw}:{th}:flags=area',
                  '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
    if len(raw) != tw * th * 3:
        raise RuntimeError(f'{path}: thumb size mismatch')
    return tw, th, raw


# ---------- pixel ops ----------

def posterize(v, step):
    return min(255, (v // step) * step + step // 2)

def to_px(raw, size, step):
    """raw RGB24 -> list of (r,g,b,255) posterized."""
    return [(posterize(raw[i*3], step), posterize(raw[i*3+1], step),
             posterize(raw[i*3+2], step), 255) for i in range(size * size)]

def oval_alpha(px, size):
    """Soft oval cutout: ~95% of width, full height, 1px feather. No outline."""
    c = (size - 1) / 2.0
    rx = size * 0.95 / 2.0
    ry = size / 2.0
    m = min(rx, ry)
    out = []
    for y in range(size):
        for x in range(size):
            d = (((x - c) / rx) ** 2 + ((y - c) / ry) ** 2) ** 0.5
            a = max(0.0, min(1.0, (1.0 - d) * m + 0.5))   # ~1px feather at edge
            ai = round(a * 255)
            r, g, b, _ = px[y * size + x]
            out.append((r, g, b, ai) if ai else (0, 0, 0, 0))
    return out

def upscale(px, w, h, k):
    out = []
    for y in range(h * k):
        base = (y // k) * w
        for x in range(w * k):
            out.append(px[base + x // k])
    return out


# ---------- PNG encoder (adaptive filters, RGB or RGBA) ----------

def _paeth_row(row, prev, bpp):
    n = len(row); out = bytearray(n)
    for i in range(n):
        a = row[i - bpp] if i >= bpp else 0
        b = prev[i]
        c = prev[i - bpp] if i >= bpp else 0
        p = a + b - c
        pa = p - a if p >= a else a - p
        pb = p - b if p >= b else b - p
        pc = p - c if p >= c else c - p
        pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
        out[i] = (row[i] - pr) & 255
    return bytes(out)

def _filter_row(t, row, prev, bpp):
    if t == 0:
        return row
    if t == 1:
        return bytes(row[:bpp]) + bytes((x - a) & 255 for x, a in zip(row[bpp:], row))
    if t == 2:
        return bytes((x - b) & 255 for x, b in zip(row, prev))
    if t == 3:
        head = bytes((x - (b >> 1)) & 255 for x, b in zip(row[:bpp], prev[:bpp]))
        tail = bytes((x - ((a + b) >> 1)) & 255
                     for x, a, b in zip(row[bpp:], row, prev[bpp:]))
        return head + tail
    return _paeth_row(row, prev, bpp)

def _score(f):
    return sum(v if v < 128 else 256 - v for v in f)

def encode_png(w, h, rows, bpp, fast=False, level=9):
    """rows: list of bytes (len w*bpp). bpp 3=RGB, 4=RGBA."""
    prev = bytes(len(rows[0]))
    raw = bytearray()
    cand = (0, 2) if fast else (0, 1, 2, 3, 4)
    for row in rows:
        best_t, best_f, best_s = 0, row, None
        for t in cand:
            f = _filter_row(t, row, prev, bpp)
            s = _score(f)
            if best_s is None or s < best_s:
                best_t, best_f, best_s = t, f, s
        raw.append(best_t)
        raw += best_f
        prev = row
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    ctype = 2 if bpp == 3 else 6
    return (b'\x89PNG\r\n\x1a\n'
            + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, ctype, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(bytes(raw), level))
            + chunk(b'IEND', b''))

def px_png(px, w, h, opaque):
    bpp = 3 if opaque else 4
    rows = [bytes(v for p in px[y*w:(y+1)*w] for v in p[:bpp]) for y in range(h)]
    return encode_png(w, h, rows, bpp)


# ---------- palette quantization (median cut) + indexed PNG ----------

def quantize(px, max_colors):
    """px: opaque RGBA list. Returns (palette, index bytes, palette-applied RGBA px)."""
    cnt = Counter(p[:3] for p in px)
    uniq = sorted(cnt.items())
    if len(uniq) <= max_colors:
        pal = [c for c, _ in uniq]
        idx_of = {c: i for i, c in enumerate(pal)}
    else:
        def metric(box):  # (negated widest channel range, channel)
            rs = [(max(c[ch] for c, _ in box) - min(c[ch] for c, _ in box), ch) for ch in range(3)]
            r, ch = max(rs)
            return -r, ch
        tie = 0
        m, ch = metric(uniq)
        heap = [(m, tie, ch, uniq)]
        while len(heap) < max_colors:
            m, _, ch, box = heapq.heappop(heap)
            if m == 0 or len(box) < 2:          # nothing splittable left
                heapq.heappush(heap, (m, tie + 1, ch, box)); tie += 1
                break
            box.sort(key=lambda e: e[0][ch])
            tot = sum(n for _, n in box); acc = 0; cut = 1
            for j, (_, n) in enumerate(box):
                acc += n
                if acc * 2 >= tot:
                    cut = min(max(1, j + 1), len(box) - 1)
                    break
            for part in (box[:cut], box[cut:]):
                pm, pch = metric(part)
                tie += 1
                heapq.heappush(heap, (pm, tie, pch, part))
        pal, idx_of = [], {}
        for i, (_, _, _, box) in enumerate(heap):
            tot = sum(n for _, n in box)
            pal.append(tuple(sum(c[ch] * n for c, n in box) // tot for ch in range(3)))
            for c, _ in box:
                idx_of[c] = i
    idx = bytes(idx_of[p[:3]] for p in px)
    px_q = [pal[i] + (255,) for i in idx]
    return pal, idx, px_q

def indexed_png(w, h, pal, idx, level=9):
    raw = b''.join(b'\x00' + idx[y*w:(y+1)*w] for y in range(h))
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n'
            + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 3, 0, 0, 0))
            + chunk(b'PLTE', b''.join(bytes(c) for c in pal))
            + chunk(b'IDAT', zlib.compress(raw, level))
            + chunk(b'IEND', b''))

def port_png(raw, n, step, colors):
    """ffmpeg raw RGB -> posterize -> palette quantize -> indexed PNG. Returns (png, px_q)."""
    pal, idx, px_q = quantize(to_px(raw, n, step), colors)
    return indexed_png(n, n, pal, idx), px_q

def save_png(path, png_bytes):
    with open(path, 'wb') as f:
        f.write(png_bytes)

def png_dims(png):
    return struct.unpack('>II', png[16:24])


# ---------- compare sheet ----------

FONT = {
 'A': ("01110","10001","10001","11111","10001","10001","10001"),
 'B': ("11110","10001","10001","11110","10001","10001","11110"),
 'C': ("01110","10001","10000","10000","10000","10001","01110"),
 'D': ("11100","10010","10001","10001","10001","10010","11100"),
 'E': ("11111","10000","10000","11110","10000","10000","11111"),
 'F': ("11111","10000","10000","11110","10000","10000","10000"),
 'G': ("01110","10001","10000","10111","10001","10001","01111"),
 'H': ("10001","10001","10001","11111","10001","10001","10001"),
 'I': ("01110","00100","00100","00100","00100","00100","01110"),
 'J': ("00111","00010","00010","00010","00010","10010","01100"),
 'K': ("10001","10010","10100","11000","10100","10010","10001"),
 'L': ("10000","10000","10000","10000","10000","10000","11111"),
 'M': ("10001","11011","10101","10101","10001","10001","10001"),
 'N': ("10001","11001","11001","10101","10011","10011","10001"),
 'O': ("01110","10001","10001","10001","10001","10001","01110"),
 'P': ("11110","10001","10001","11110","10000","10000","10000"),
 'Q': ("01110","10001","10001","10001","10101","10010","01101"),
 'R': ("11110","10001","10001","11110","10100","10010","10001"),
 'S': ("01111","10000","10000","01110","00001","00001","11110"),
 'T': ("11111","00100","00100","00100","00100","00100","00100"),
 'U': ("10001","10001","10001","10001","10001","10001","01110"),
 'V': ("10001","10001","10001","10001","10001","01010","00100"),
 'W': ("10001","10001","10001","10101","10101","11011","10001"),
 'X': ("10001","01010","00100","00100","00100","01010","10001"),
 'Y': ("10001","10001","01010","00100","00100","00100","00100"),
 'Z': ("11111","00001","00010","00100","01000","10000","11111"),
}

SHEET_BG = (28, 26, 40)
PAD, LBL_H, IMG_H = 8, 22, 216
ROW_H = LBL_H + IMG_H + PAD
X_THUMB, X_HEAD, X_PORT, X_192 = 6, 110, 238, 462
STRIP_W = 660

def make_canvas(w, h):
    bg = bytes(SHEET_BG) * w
    return [bytearray(bg) for _ in range(h)]

def blit(rows, im_w, im_h, px, ox, oy, k=1):
    for y in range(im_h * k):
        row = rows[oy + y]
        base = (y // k) * im_w
        for x in range(im_w * k):
            r, g, b, a = px[base + x // k]
            if not a:
                continue
            i = (ox + x) * 3
            if a == 255:
                row[i] = r; row[i+1] = g; row[i+2] = b
            else:
                row[i]   = (r * a + row[i]   * (255 - a)) // 255
                row[i+1] = (g * a + row[i+1] * (255 - a)) // 255
                row[i+2] = (b * a + row[i+2] * (255 - a)) // 255

def draw_text(rows, x, y, text, k=2, color=(255, 224, 120)):
    cx = x
    for ch in text:
        g = FONT.get(ch)
        if g:
            for gy, line in enumerate(g):
                for gx, bit in enumerate(line):
                    if bit == '1':
                        for dy in range(k):
                            row = rows[y + gy * k + dy]
                            for dx in range(k):
                                i = (cx + gx * k + dx) * 3
                                row[i], row[i+1], row[i+2] = color
        cx += 6 * k

def rgb_raw_to_rgba(raw, n):
    return [(raw[i*3], raw[i*3+1], raw[i*3+2], 255) for i in range(n)]

def save_canvas_png(path, rows):
    h = len(rows); w = len(rows[0]) // 3
    save_png(path, encode_png(w, h, [bytes(r) for r in rows], 3, fast=True, level=6))


# ---------- outputs ----------

def data_url(png):
    return 'data:image/png;base64,' + base64.b64encode(png).decode()

def b64_rgba(px):
    return base64.b64encode(b''.join(bytes(p) for p in px)).decode()

def write_check_js(ids):
    want = json.dumps(ids)
    js = """// AUTO-GENERATED by tools/make_portraits.py — run: ./tools/run.sh build/px/check.js
'use strict';
load('js/portraits.js');
load('build/px/heads_raw.js');
const WANT = %s;
const SIZES = { head: 40, port48: 48, port68: 68, port72: 72, port192: 192 };
let fails = 0;
function bad(msg) { print('FAIL ' + msg); fails++; }
function pngWH(u) {
  const p = 'data:image/png;base64,';
  if (u.indexOf(p) !== 0) return null;
  const b = atob(u.slice(p.length));
  const u32 = o => ((b.charCodeAt(o) << 24) | (b.charCodeAt(o+1) << 16) | (b.charCodeAt(o+2) << 8) | b.charCodeAt(o+3)) >>> 0;
  return [u32(16), u32(20)];
}
const w = WANT.slice().sort().join(',');
if (Object.keys(PORTRAITS).sort().join(',') !== w) bad('PORTRAITS keys != expected 21');
if (Object.keys(PORTRAITS_RAW).sort().join(',') !== w) bad('PORTRAITS_RAW keys != expected 21');
for (const id of WANT) {
  const p = PORTRAITS[id];
  if (!p) { bad(id + ' missing'); continue; }
  for (const k in SIZES) {
    const d = typeof p[k] === 'string' ? pngWH(p[k]) : null;
    if (!d) bad(id + '.' + k + ' not a png data url');
    else if (d[0] !== SIZES[k] || d[1] !== SIZES[k]) bad(id + '.' + k + ' is ' + d[0] + 'x' + d[1]);
  }
  const r = PORTRAITS_RAW[id];
  if (!r) { bad(id + ' missing in RAW'); continue; }
  for (const [k, n] of [['head', 40], ['port72', 72]]) {
    const e = r[k];
    if (!e || e.w !== n || e.h !== n) { bad(id + ' raw ' + k + ' dims'); continue; }
    if (typeof e.b64 !== 'string' || e.b64.length !== 4 * Math.ceil(n * n * 4 / 3)) bad(id + ' raw ' + k + ' b64 length');
  }
}
print(fails === 0 ? 'PASS: 21 members, all sizes exact, raw RGBA lengths ok' : 'FAILURES: ' + fails);
""" % want
    with open(os.path.join(OUT, 'check.js'), 'w') as f:
        f.write(js)


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)

    ids = list(MEMBERS)
    data = {}
    for mid, (fname, cx, cy, s) in MEMBERS.items():
        path = os.path.join(PHOTOS, fname)
        w, h = probe(path)
        if mid in PORT_OVERRIDE:
            pcx, pcy, ps = PORT_OVERRIDE[mid]
        else:
            ps = min(0.98, s * 1.38)
            pcx = cx
            pcy = cy + 0.45 * (ps - s) * min(w, h) / h   # center a touch lower -> shoulders
        head_px = oval_alpha(to_px(raw_crop(path, w, h, cx, cy, s, HEAD), HEAD, STEP_SMALL), HEAD)
        ports_raw = {n: raw_crop(path, w, h, pcx, pcy, ps, n) for n in PORT_SIZES}
        tw, th, traw = raw_thumb(path, w, h)
        data[mid] = {
            'head_px': head_px,
            'ports_raw': ports_raw,
            'port_px': {},
            'thumb': (tw, th, rgb_raw_to_rgba(traw, tw * th)),
        }
        print(f'{mid:10s} {fname:28s} {w}x{h} crops ok')

    # PNG encode; climb port192 quality ladder until under budget
    for mid in ids:
        d = data[mid]
        d['png'] = {'head': px_png(d['head_px'], HEAD, HEAD, opaque=False)}
        for n in (48, 68, 72):
            d['png'][f'port{n}'], d['port_px'][n] = port_png(d['ports_raw'][n], n, STEP_SMALL, SMALL_COLORS)

    js_text, step192 = None, None
    for step, colors in LADDER_192:
        for mid in ids:
            d = data[mid]
            d['png']['port192'], d['port_px'][192] = port_png(d['ports_raw'][192], 192, step, colors)
        lines = ['// AUTO-GENERATED by tools/make_portraits.py — pixel-art photo portraits.',
                 '// head: 40x40 soft-oval RGBA cutout (no border). ports: opaque squares, no frame.',
                 "'use strict';", 'const PORTRAITS = {']
        for mid in ids:
            p = data[mid]['png']
            lines.append(f'  {mid}: {{')
            for k in ('head', 'port48', 'port68', 'port72', 'port192'):
                lines.append(f"    {k}: '{data_url(p[k])}',")
            lines.append('  },')
        lines.append('};')
        js_text = '\n'.join(lines) + '\n'
        step192 = (step, colors)
        if len(js_text) <= BUDGET - 12 * 1024:
            break
        print(f'  port192 step={step} colors={colors}: js would be {len(js_text)/1024:.0f}KB — reducing')

    # exact-size sanity on every png
    for mid in ids:
        p = data[mid]['png']
        for k, n in (('head', 40), ('port48', 48), ('port68', 68), ('port72', 72), ('port192', 192)):
            assert png_dims(p[k]) == (n, n), f'{mid}.{k} wrong dims'

    with open(JS_OUT, 'w') as f:
        f.write(js_text)

    # heads_raw.js: raw RGBA for jsc tools
    rl = ['// AUTO-GENERATED by tools/make_portraits.py — raw RGBA (not PNG) for headless jsc.',
          "'use strict';", 'const PORTRAITS_RAW = {']
    for mid in ids:
        d = data[mid]
        rl.append(f"  {mid}: {{ head: {{ w: 40, h: 40, b64: '{b64_rgba(d['head_px'])}' }},")
        rl.append(f"    port72: {{ w: 72, h: 72, b64: '{b64_rgba(d['port_px'][72])}' }} }},")
    rl.append('};')
    with open(os.path.join(OUT, 'heads_raw.js'), 'w') as f:
        f.write('\n'.join(rl) + '\n')

    # per-member viewing files
    for mid in ids:
        d = data[mid]
        save_png(os.path.join(OUT, f'{mid}_head.png'), d['png']['head'])
        save_png(os.path.join(OUT, f'{mid}_port.png'), d['png']['port72'])
        save_png(os.path.join(OUT, f'{mid}_port192.png'), d['png']['port192'])
        hx3 = upscale(d['head_px'], HEAD, HEAD, 3)
        px3 = upscale(d['port_px'][72], 72, 72, 3)
        save_png(os.path.join(OUT, f'{mid}_head_x3.png'), px_png(hx3, 120, 120, opaque=False))
        save_png(os.path.join(OUT, f'{mid}_port_x3.png'), px_png(px3, 216, 216, opaque=True))

    # compare sheet: 3 columns x 7 rows; each row = thumb | head x3 | port72 x3 | port192
    col_rows_list = []
    for c in range(3):
        col_ids = ids[c*7:(c+1)*7]
        rows = make_canvas(STRIP_W, PAD + ROW_H * len(col_ids))
        for i, mid in enumerate(col_ids):
            d = data[mid]
            oy = PAD + i * ROW_H
            draw_text(rows, X_THUMB, oy, mid.upper())
            iy = oy + LBL_H
            tw, th, tpx = d['thumb']
            blit(rows, tw, th, tpx, X_THUMB, iy)
            blit(rows, HEAD, HEAD, d['head_px'], X_HEAD, iy, 3)
            blit(rows, 72, 72, d['port_px'][72], X_PORT, iy, 3)
            blit(rows, 192, 192, d['port_px'][192], X_192, iy)
        save_canvas_png(os.path.join(OUT, f'compare_col{c+1}.png'), rows)
        col_rows_list.append(rows)
    sheet = [b''.join(bytes(cr[y]) for cr in col_rows_list) for y in range(len(col_rows_list[0]))]
    save_canvas_png(os.path.join(OUT, 'compare_sheet.png'), [bytearray(r) for r in sheet])

    write_check_js(ids)

    kb = len(js_text) / 1024
    print(f'\njs/portraits.js  {kb:.1f} KB (budget 700)  port192 (step, colors)={step192}')
    print(f'heads_raw.js     {os.path.getsize(os.path.join(OUT, "heads_raw.js"))/1024:.1f} KB')
    print(f'compare sheet    {os.path.join(OUT, "compare_sheet.png")}')
    print('verify:          ./tools/run.sh build/px/check.js')


if __name__ == '__main__':
    main()
