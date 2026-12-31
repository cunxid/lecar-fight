#!/usr/bin/env python3
"""Photo -> CRISP real-photo portraits, v3 (no pixelation, no posterize, no borders).

Per member (ffmpeg + pure stdlib, no PIL):
  square crop -> lanczos downscale (natural colors, no eq filter)
  head  48x48  truecolor RGBA, soft oval cutout (~95% width, full height, 1px feather)
  ports 48/68/72/192 fully opaque squares -> high-quality JPEG (small + photo-true)

Outputs:
  js/portraits.js        const PORTRAITS = { id: {head, port48, port68, port72, port192} }
                         head = data:image/png, ports = data:image/jpeg; total < 700 KB
  build/px/heads_raw.js  const PORTRAITS_RAW = { id: {head:{w,h,b64}, port72:{w,h,b64}} }
                         (b64 = raw RGBA bytes, for headless jsc tools)
  build/px/<id>_head.png / _head_x3.png / _port.jpg / _port192.jpg
  build/px/compare_sheet.png (3 cols x 7 rows) + compare_col1..3.png
  build/px/check.js      jsc verifier: ./tools/run.sh build/px/check.js
"""
import base64, json, os, shutil, struct, subprocess, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = os.path.join(ROOT, 'research', 'photos')
OUT = os.path.join(ROOT, 'build', 'px')
JS_OUT = os.path.join(ROOT, 'js', 'portraits.js')

BUDGET = 700 * 1024
PORT_SIZES = (48, 68, 72, 192)
HEAD = 48
JPEG_LADDER = (2, 3, 4, 5, 7)   # ffmpeg -q:v for ports; climb until under budget

# id: (ext, cx, cy, s) — photo lives at research/photos/<id>.<ext> (gitignored).
# cx/cy are face-center fractions of (w,h); s is square side fraction of min(w,h).
# These frame the tight HEAD crop; the port crop is derived (wider, center a touch lower).
MEMBERS = {
    'guanya':   ('jpg',  0.52, 0.47, 0.78),
    'xiaoxuan': ('jpg',  0.47, 0.36, 0.40),
    'eliot':    ('png',  0.47, 0.45, 0.88),
    'chaoyi':   ('jpg',  0.47, 0.42, 0.66),
    'zeji':     ('jpg',  0.49, 0.25, 0.40),
    'jin':      ('jpg',  0.46, 0.37, 0.60),
    'giri':     ('jpg',  0.50, 0.37, 0.62),
    'anoushka': ('jpg',  0.49, 0.33, 0.37),
    'wenli':    ('jpg',  0.50, 0.45, 0.85),
    'cunxi':    ('png',  0.47, 0.44, 0.70),
    'alexis':   ('jpg',  0.42, 0.37, 0.44),
    'tonghe':   ('jpg',  0.50, 0.43, 0.60),
    'lingxiao': ('jpg',  0.50, 0.38, 0.50),
    'angchen':  ('jpg',  0.47, 0.435, 0.56),
    'yutong':   ('jpeg', 0.50, 0.46, 0.48),
    'jia':      ('jpg',  0.50, 0.45, 0.88),
    'xinyao':   ('jpg',  0.57, 0.39, 0.36),
    'chenyuan': ('jpg',  0.59, 0.375, 0.54),
    'wenhan':   ('png',  0.49, 0.45, 0.46),
    'ishayu':   ('jpg',  0.48, 0.46, 0.92),
    'yi':       ('jpg',  0.50, 0.42, 0.68),
}

# Optional absolute port-crop overrides: id -> (pcx, pcy, ps). Default derives from head crop.
PORT_OVERRIDE = {}


# ---------- ffmpeg ----------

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

def crop_box(w, h, cx, cy, s):
    side = max(2, int(min(w, h) * s))
    x = max(0, min(w - side, int(cx * w - side / 2)))
    y = max(0, min(h - side, int(cy * h - side / 2)))
    return side, x, y

def raw_crop(path, w, h, cx, cy, s, size):
    """Square crop -> lanczos downscale -> raw RGB24 (true photo colors)."""
    side, x, y = crop_box(w, h, cx, cy, s)
    raw = run_ff(['ffmpeg', '-v', 'error', '-i', path,
                  '-vf', f'crop={side}:{side}:{x}:{y},scale={size}:{size}:flags=lanczos',
                  '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
    if len(raw) != size * size * 3:
        raise RuntimeError(f'{path}: expected {size*size*3} bytes, got {len(raw)}')
    return raw

def jpeg_crop(path, w, h, cx, cy, s, size, q):
    """Square crop -> lanczos downscale -> high-quality JPEG bytes."""
    side, x, y = crop_box(w, h, cx, cy, s)
    jpg = run_ff(['ffmpeg', '-v', 'error', '-i', path,
                  '-vf', f'crop={side}:{side}:{x}:{y},scale={size}:{size}:flags=lanczos',
                  '-frames:v', '1', '-f', 'image2', '-c:v', 'mjpeg', '-q:v', str(q), '-'])
    if jpg[:2] != b'\xff\xd8':
        raise RuntimeError(f'{path}: not a JPEG output')
    return jpg

def raw_thumb(path, w, h, box_w=96, box_h=216):
    tw, th = box_w, max(1, round(h * box_w / w))
    if th > box_h:
        th, tw = box_h, max(1, round(w * box_h / h))
    raw = run_ff(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={tw}:{th}:flags=area',
                  '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
    if len(raw) != tw * th * 3:
        raise RuntimeError(f'{path}: thumb size mismatch')
    return tw, th, raw


# ---------- pixel ops ----------

def rgb_to_rgba(raw, n):
    return [(raw[i*3], raw[i*3+1], raw[i*3+2], 255) for i in range(n)]

def oval_alpha(px, size):
    """Soft oval cutout: ~95% of width, full height, ~1px feather. No outline."""
    c = (size - 1) / 2.0
    rx = size * 0.95 / 2.0
    ry = size / 2.0
    m = min(rx, ry)
    out = []
    for y in range(size):
        for x in range(size):
            d = (((x - c) / rx) ** 2 + ((y - c) / ry) ** 2) ** 0.5
            a = max(0.0, min(1.0, (1.0 - d) * m + 0.5))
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

def save_bytes(path, data):
    with open(path, 'wb') as f:
        f.write(data)

def png_dims(png):
    return struct.unpack('>II', png[16:24])

def jpeg_dims(jpg):
    i = 2
    while i < len(jpg) - 9:
        if jpg[i] != 0xFF:
            i += 1
            continue
        m = jpg[i + 1]
        if m in (0xC0, 0xC1, 0xC2, 0xC3):
            h = (jpg[i + 5] << 8) | jpg[i + 6]
            w = (jpg[i + 7] << 8) | jpg[i + 8]
            return w, h
        if m in (0xD8, 0x01) or 0xD0 <= m <= 0xD7:
            i += 2
        else:
            i += 2 + ((jpg[i + 2] << 8) | jpg[i + 3])
    raise RuntimeError('no SOF marker')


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
X_THUMB, X_HEAD, X_PORT, X_192 = 6, 110, 262, 486
STRIP_W = 684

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

def save_canvas_png(path, rows):
    h = len(rows); w = len(rows[0]) // 3
    save_bytes(path, encode_png(w, h, [bytes(r) for r in rows], 3, fast=True, level=6))


# ---------- outputs ----------

def data_url(img):
    mime = 'image/jpeg' if img[:2] == b'\xff\xd8' else 'image/png'
    return f'data:{mime};base64,' + base64.b64encode(img).decode()

def b64_rgba(px):
    return base64.b64encode(b''.join(bytes(p) for p in px)).decode()

def write_check_js(ids):
    want = json.dumps(ids)
    js = """// AUTO-GENERATED by tools/make_portraits.py — run: ./tools/run.sh build/px/check.js
'use strict';
load('js/portraits.js');
load('js/portraits192.js');
load('build/px/heads_raw.js');
const WANT = %s;
const SIZES = { head: 48, port48: 48, port68: 68, port72: 72 };
let fails = 0;
function bad(msg) { print('FAIL ' + msg); fails++; }
function bytesOf(u) {
  const i = u.indexOf('base64,');
  if (i < 0) return null;
  const b = atob(u.slice(i + 7));
  const a = new Uint8Array(b.length);
  for (let j = 0; j < b.length; j++) a[j] = b.charCodeAt(j);
  return a;
}
function dims(u) {
  const b = bytesOf(u);
  if (!b) return null;
  if (b[0] === 0x89 && b[1] === 0x50) { // PNG
    const u32 = o => ((b[o] << 24) | (b[o+1] << 16) | (b[o+2] << 8) | b[o+3]) >>> 0;
    return [u32(16), u32(20)];
  }
  if (b[0] === 0xFF && b[1] === 0xD8) { // JPEG: find SOF
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xFF) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xC0 || m === 0xC1 || m === 0xC2 || m === 0xC3)
        return [(b[i+7] << 8) | b[i+8], (b[i+5] << 8) | b[i+6]];
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) i += 2;
      else i += 2 + ((b[i+2] << 8) | b[i+3]);
    }
  }
  return null;
}
const w = WANT.slice().sort().join(',');
if (Object.keys(PORTRAITS).sort().join(',') !== w) bad('PORTRAITS keys != expected 21');
if (Object.keys(PORTRAITS192).sort().join(',') !== w) bad('PORTRAITS192 keys != expected 21');
if (Object.keys(PORTRAITS_RAW).sort().join(',') !== w) bad('PORTRAITS_RAW keys != expected 21');
for (const id of WANT) {
  const d = typeof PORTRAITS192[id] === 'string' ? dims(PORTRAITS192[id]) : null;
  if (!d || d[0] !== 192 || d[1] !== 192) bad(id + ' port192 bad dims');
}
for (const id of WANT) {
  const p = PORTRAITS[id];
  if (!p) { bad(id + ' missing'); continue; }
  if (typeof p.head !== 'string' || p.head.indexOf('data:image/png;base64,') !== 0) bad(id + '.head not png data url');
  for (const k in SIZES) {
    const d = typeof p[k] === 'string' ? dims(p[k]) : null;
    if (!d) bad(id + '.' + k + ' not a decodable data url');
    else if (d[0] !== SIZES[k] || d[1] !== SIZES[k]) bad(id + '.' + k + ' is ' + d[0] + 'x' + d[1]);
  }
  const r = PORTRAITS_RAW[id];
  if (!r) { bad(id + ' missing in RAW'); continue; }
  for (const kn of [['head', 48], ['port72', 72]]) {
    const k = kn[0], n = kn[1], e = r[k];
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
    for mid, (ext, cx, cy, s) in MEMBERS.items():
        fname = f'{mid}.{ext}'
        path = os.path.join(PHOTOS, fname)
        w, h = probe(path)
        if mid in PORT_OVERRIDE:
            pcx, pcy, ps = PORT_OVERRIDE[mid]
        else:
            ps = min(0.98, s * 1.38)
            pcx = cx
            pcy = cy + 0.45 * (ps - s) * min(w, h) / h   # center a touch lower -> shoulders
        head_px = oval_alpha(rgb_to_rgba(raw_crop(path, w, h, cx, cy, s, HEAD), HEAD * HEAD), HEAD)
        port72_px = rgb_to_rgba(raw_crop(path, w, h, pcx, pcy, ps, 72), 72 * 72)
        tw, th, traw = raw_thumb(path, w, h)
        data[mid] = {
            'path': path, 'wh': (w, h), 'pc': (pcx, pcy, ps),
            'head_px': head_px, 'port72_px': port72_px,
            'thumb': (tw, th, rgb_to_rgba(traw, tw * th)),
            'head_png': px_png(head_px, HEAD, HEAD, opaque=False),
        }
        print(f'{mid:10s} {fname:28s} {w}x{h} crops ok')

    # JPEG ports; climb quality ladder until both js files fit the combined budget.
    # port192 goes in a SEPARATE lazily-loaded file so it stays off the boot critical path.
    js_text, js192_text, q_used = None, None, None
    for q in JPEG_LADDER:
        for mid in ids:
            d = data[mid]
            w, h = d['wh']; pcx, pcy, ps = d['pc']
            d['jpg'] = {n: jpeg_crop(d['path'], w, h, pcx, pcy, ps, n, q) for n in PORT_SIZES}
        lines = ['// AUTO-GENERATED by tools/make_portraits.py — real-photo portraits (crisp, no borders).',
                 '// head: 48x48 soft-oval RGBA PNG cutout. ports: opaque JPEG squares, no frame.',
                 '// 192px variants live in js/portraits192.js (lazy-loaded after boot).',
                 "'use strict';", 'const PORTRAITS = {']
        for mid in ids:
            d = data[mid]
            lines.append(f'  {mid}: {{')
            lines.append(f"    head: '{data_url(d['head_png'])}',")
            for n in PORT_SIZES:
                if n == 192:
                    continue
                lines.append(f"    port{n}: '{data_url(d['jpg'][n])}',")
            lines.append('  },')
        lines.append('};')
        js_text = '\n'.join(lines) + '\n'
        l192 = ['// AUTO-GENERATED by tools/make_portraits.py — 192px portraits, lazy-loaded after boot.',
                "'use strict';", 'const PORTRAITS192 = {']
        for mid in ids:
            l192.append(f"  {mid}: '{data_url(data[mid]['jpg'][192])}',")
        l192.append('};')
        js192_text = '\n'.join(l192) + '\n'
        q_used = q
        if len(js_text) + len(js192_text) <= BUDGET - 12 * 1024:
            break
        print(f'  jpeg q:v={q}: js total would be {(len(js_text)+len(js192_text))/1024:.0f}KB — reducing quality')

    # exact-size sanity on every image
    for mid in ids:
        d = data[mid]
        assert png_dims(d['head_png']) == (HEAD, HEAD), f'{mid}.head wrong dims'
        for n in PORT_SIZES:
            assert jpeg_dims(d['jpg'][n]) == (n, n), f'{mid}.port{n} wrong dims'

    with open(JS_OUT, 'w') as f:
        f.write(js_text)
    with open(os.path.join(ROOT, 'js', 'portraits192.js'), 'w') as f:
        f.write(js192_text)

    # heads_raw.js: raw RGBA for jsc tools
    rl = ['// AUTO-GENERATED by tools/make_portraits.py — raw RGBA (not PNG) for headless jsc.',
          "'use strict';", 'const PORTRAITS_RAW = {']
    for mid in ids:
        d = data[mid]
        rl.append(f"  {mid}: {{ head: {{ w: {HEAD}, h: {HEAD}, b64: '{b64_rgba(d['head_px'])}' }},")
        rl.append(f"    port72: {{ w: 72, h: 72, b64: '{b64_rgba(d['port72_px'])}' }} }},")
    rl.append('};')
    with open(os.path.join(OUT, 'heads_raw.js'), 'w') as f:
        f.write('\n'.join(rl) + '\n')

    # per-member viewing files
    for mid in ids:
        d = data[mid]
        save_bytes(os.path.join(OUT, f'{mid}_head.png'), d['head_png'])
        save_bytes(os.path.join(OUT, f'{mid}_port.jpg'), d['jpg'][72])
        save_bytes(os.path.join(OUT, f'{mid}_port192.jpg'), d['jpg'][192])
        hx3 = upscale(d['head_px'], HEAD, HEAD, 3)
        save_bytes(os.path.join(OUT, f'{mid}_head_x3.png'), px_png(hx3, HEAD * 3, HEAD * 3, opaque=False))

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
            blit(rows, 72, 72, d['port72_px'], X_PORT, iy, 3)
            # port192 preview: decode not needed — reuse 72px raw upscaled lightly? show raw 72 at 1x next to it
            blit(rows, 72, 72, d['port72_px'], X_192, iy, 1)
        save_canvas_png(os.path.join(OUT, f'compare_col{c+1}.png'), rows)
        col_rows_list.append(rows)
    sheet = [b''.join(bytes(cr[y]) for cr in col_rows_list) for y in range(len(col_rows_list[0]))]
    save_canvas_png(os.path.join(OUT, 'compare_sheet.png'), [bytearray(r) for r in sheet])

    write_check_js(ids)

    kb = len(js_text) / 1024
    print(f'\njs/portraits.js     {kb:.1f} KB + portraits192.js {len(js192_text)/1024:.1f} KB (budget 700 combined)  jpeg q:v={q_used}')
    print(f'heads_raw.js     {os.path.getsize(os.path.join(OUT, "heads_raw.js"))/1024:.1f} KB')
    print(f'compare sheet    {os.path.join(OUT, "compare_sheet.png")}')
    print('verify:          ./tools/run.sh build/px/check.js')


if __name__ == '__main__':
    main()
