#!/usr/bin/env python3
"""Photo -> CRISP real-photo portraits with TRUE silhouette cutouts, v4.

Sources are background-removed RGBA images in research/cutouts/<id>.png
(produced by `swift tools/cutout.swift research/photos/<id>.<ext> research/cutouts/<id>.png`,
macOS Vision subject lift — regenerate them if a photo changes; both dirs are gitignored).

Per member:
  square crop (same cx/cy/s framing as before) -> lanczos downscale (premultiplied-
  safe: un-premultiply after scaling so edges don't ring dark) -> soft edge feather
  where the subject touches the crop border (no oval, no borders — real silhouette).
  head  48x48 RGBA   ports 48/68/72/192 RGBA (transparent background)

Outputs:
  js/portraits.js        const PORTRAITS = { id: {head, port48, port68, port72} }
  js/portraits192.js     const PORTRAITS192 = { id: dataURL }  (lazy-loaded)
  build/px/heads_raw.js  const PORTRAITS_RAW = { id: {head:{w,h,b64}, port72:{w,h,b64}} }
  build/px/<id>_head.png / _head_x3.png / _port.png / _port192.png
  build/px/compare_sheet.png + compare_col1..3.png
  build/px/check.js      jsc verifier: ./tools/run.sh build/px/check.js
"""
import base64, heapq, json, os, shutil, struct, subprocess, zlib
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = os.path.join(ROOT, 'research', 'photos')
CUTS = os.path.join(ROOT, 'research', 'cutouts')
OUT = os.path.join(ROOT, 'build', 'px')
JS_OUT = os.path.join(ROOT, 'js', 'portraits.js')

BUDGET = 700 * 1024
PORT_SIZES = (48, 68, 72, 192)
HEAD = 48
# (quantize colors or None for truecolor) ladder; climb until under combined budget
LADDER = (None, 255, 192, 128)

# id: (ext, cx, cy, s) — original photo at research/photos/<id>.<ext> (for the compare
# thumb); the cutout at research/cutouts/<id>.png has identical dimensions.
# cx/cy face-center fractions of (w,h); s square side fraction of min(w,h).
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
    'tairan':   ('jpg',  0.28, 0.25, 0.22),
    'xiaofeng': ('jpg',  0.50, 0.53, 0.39),
    'haotian':  ('jpg',  0.45, 0.40, 0.24),
}

# Optional absolute port-crop overrides: id -> (pcx, pcy, ps). Default derives from head crop.
PORT_OVERRIDE = {
    'tairan': (0.42, 0.33, 0.75),  # frame him together with the H1 humanoid
}

# Per-member head-silhouette tuning: neck = chin-to-cut distance in face-size units
# (bigger keeps more neck), up/wide = search window above/beside the face center,
# drop = fade run-out below the neck line.
HEAD_TUNE = {
    'chenyuan': {'wide': 0.55},  # raised peace-sign hand sits at face height
    'yutong':   {'neck': 0.52},  # high jacket collar fools the narrowest-row search

}

# Drop-rects (x0,y0,x1,y1 fractions) erased from a cutout's alpha — for backdrop
# regions fused to the person that no morphology can split (e.g. a door frame).
CUT_TRIM = {}

# Drop-rects applied ONLY to the head-silhouette analysis (ports untouched) —
# for a second subject fused to the person that should stay in the bust portrait.
HEAD_TRIM = {
    'tairan': [(0.44, 0.0, 1.0, 0.55)],  # H1 humanoid cheek-to-cheek on the right
}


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

def rgba_crop(path, w, h, cx, cy, s, size):
    """Square crop of the RGBA cutout -> lanczos downscale -> raw RGBA.
    The cutout stores transparent pixels as (0,0,0,0), i.e. premultiplied-style, so
    plain channel averaging during scaling is premultiplied-correct; un-premultiply
    afterwards to recover edge colors (prevents dark halos)."""
    side, x, y = crop_box(w, h, cx, cy, s)
    raw = run_ff(['ffmpeg', '-v', 'error', '-i', path,
                  '-vf', f'crop={side}:{side}:{x}:{y},scale={size}:{size}:flags=lanczos',
                  '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'])
    if len(raw) != size * size * 4:
        raise RuntimeError(f'{path}: expected {size*size*4} bytes, got {len(raw)}')
    px = []
    for i in range(size * size):
        r, g, b, a = raw[i*4], raw[i*4+1], raw[i*4+2], raw[i*4+3]
        if 0 < a < 255:  # un-premultiply the matte edge
            r = min(255, r * 255 // a); g = min(255, g * 255 // a); b = min(255, b * 255 // a)
        px.append((r, g, b, a))
    return px

def rgba_crop_px(path, w, h, x, y, side, size):
    """Like rgba_crop but with an explicit full-res pixel box."""
    x = max(0, min(w - side, x)); y = max(0, min(h - side, y))
    raw = run_ff(['ffmpeg', '-v', 'error', '-i', path,
                  '-vf', f'crop={side}:{side}:{x}:{y},scale={size}:{size}:flags=lanczos',
                  '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'])
    if len(raw) != size * size * 4:
        raise RuntimeError(f'{path}: expected {size*size*4} bytes, got {len(raw)}')
    px = []
    for i in range(size * size):
        r, g, b, a = raw[i*4], raw[i*4+1], raw[i*4+2], raw[i*4+3]
        if 0 < a < 255:
            r = min(255, r * 255 // a); g = min(255, g * 255 // a); b = min(255, b * 255 // a)
        px.append((r, g, b, a))
    return px

def alpha_grid(path, w, h, long_side=420):
    """Reduced-resolution alpha channel of the cutout, for silhouette analysis."""
    f = long_side / max(w, h)
    aw, ah = max(2, round(w * f)), max(2, round(h * f))
    raw = run_ff(['ffmpeg', '-v', 'error', '-i', path,
                  '-vf', f'alphaextract,scale={aw}:{ah}:flags=area',
                  '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
    if len(raw) != aw * ah:
        raise RuntimeError(f'{path}: alpha grid size mismatch')
    return raw, aw, ah

def clean_cutout(path, w, h, cx, cy, mid):
    """Drop alpha debris not connected to the face (e.g. background slivers the
    Vision mask kept): flood-fill the grid-res component containing the face
    point, dilate 2 cells (~15px safety margin), multiply it into the full-res
    alpha. Returns the cleaned cutout path (full resolution preserved)."""
    a, aw, ah = alpha_grid(path, w, h)
    thr = 40
    solid = bytearray(1 if v >= thr else 0 for v in a)
    # erode once (image border counts as empty) so 1-cell bridges to debris snap
    er = bytearray(aw * ah)
    for y0 in range(1, ah - 1):
        base = y0 * aw
        for x0 in range(1, aw - 1):
            i = base + x0
            if (solid[i] and solid[i - 1] and solid[i + 1]
                    and solid[i - aw] and solid[i + aw]):
                er[i] = 1
    fx = max(0, min(aw - 1, int(cx * aw))); fy = max(0, min(ah - 1, int(cy * ah)))
    start = None
    for rad in range(0, max(aw, ah)):
        for yy in range(max(0, fy - rad), min(ah, fy + rad + 1)):
            for xx in range(max(0, fx - rad), min(aw, fx + rad + 1)):
                if max(abs(xx - fx), abs(yy - fy)) == rad and er[yy * aw + xx]:
                    start = (xx, yy); break
            if start: break
        if start: break
    if start is None:
        return path
    comp = bytearray(aw * ah)
    stack = [start]
    comp[start[1] * aw + start[0]] = 1
    while stack:
        x0, y0 = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            x1, y1 = x0 + dx, y0 + dy
            if 0 <= x1 < aw and 0 <= y1 < ah:
                i = y1 * aw + x1
                if not comp[i] and er[i]:
                    comp[i] = 1; stack.append((x1, y1))
    for _ in range(3):  # dilate back past the erosion + safety margin
        nxt = bytearray(comp)
        for y0 in range(ah):
            base = y0 * aw
            for x0 in range(aw):
                if not comp[base + x0]:
                    if ((x0 > 0 and comp[base + x0 - 1]) or (x0 < aw - 1 and comp[base + x0 + 1])
                            or (y0 > 0 and comp[base - aw + x0]) or (y0 < ah - 1 and comp[base + aw + x0])):
                        nxt[base + x0] = 1
        comp = nxt
    for (tx0, ty0, tx1, ty1) in CUT_TRIM.get(mid, ()):
        for y0 in range(max(0, int(ty0 * ah)), min(ah, int(ty1 * ah) + 1)):
            base = y0 * aw
            for x0 in range(max(0, int(tx0 * aw)), min(aw, int(tx1 * aw) + 1)):
                comp[base + x0] = 0
    dropped = sum(1 for i in range(aw * ah) if solid[i] and not comp[i])
    if not dropped:
        return path  # nothing to remove
    print(f'  {mid}: cutout cleanup dropped {dropped} grid cells of debris')
    mask_px = [(255, 255, 255, 255) if comp[i] else (0, 0, 0, 255) for i in range(aw * ah)]
    mask_path = os.path.join(OUT, f'_mask_{mid}.png')
    save_bytes(mask_path, px_png(mask_px, aw, ah, opaque=True))
    out_path = os.path.join(OUT, f'clean_{mid}.png')
    run_ff(['ffmpeg', '-v', 'error', '-y', '-i', path, '-i', mask_path, '-filter_complex',
            f'[0:v]alphaextract[al];[1:v]scale={w}:{h}:flags=bilinear,format=gray[m];'
            f'[al][m]blend=all_mode=multiply[na];[0:v][na]alphamerge,format=rgba',
            '-frames:v', '1', out_path])
    return out_path

def head_silhouette(path, w, h, cx, cy, s, size, tune, mid=None):
    """True head-shaped cutout: hair contour from the Vision alpha on top/sides,
    soft neck fade at the bottom — no oval/rounded-box crop line."""
    up_k = tune.get('up', 1.35)
    wide_k = tune.get('wide', 1.20)
    drop_k = tune.get('drop', 0.12)
    a, aw, ah = alpha_grid(path, w, h)
    if mid in HEAD_TRIM:
        a = bytearray(a)
        for (tx0, ty0, tx1, ty1) in HEAD_TRIM[mid]:
            for yy in range(max(0, int(ty0 * ah)), min(ah, int(ty1 * ah) + 1)):
                base = yy * aw
                for xx in range(max(0, int(tx0 * aw)), min(aw, int(tx1 * aw) + 1)):
                    a[base + xx] = 0
    F = w / aw
    fx, fy, fs = cx * aw, cy * ah, s * min(aw, ah)
    # neck cut line: forced via tune, else the narrowest silhouette row below the chin
    # (ties break upward so the cut lands at the top of the neck, not on the shoulders)
    if 'neck' in tune:
        ny = fy + tune['neck'] * fs
    else:
        wx0, wx1 = max(0, int(fx - wide_k * fs)), min(aw, int(fx + wide_k * fs) + 1)
        best_y, best_span = None, 1 << 30
        for yy in range(max(0, int(fy + 0.32 * fs)), min(ah, int(fy + tune.get('band', 1.05) * fs))):
            base = yy * aw
            rx0 = rx1 = -1
            for xx in range(wx0, wx1):
                if a[base + xx] >= 60:
                    if rx0 < 0: rx0 = xx
                    rx1 = xx
            if rx0 < 0:
                continue
            span = rx1 - rx0
            if span < best_span - max(1, 0.015 * fs):
                best_span, best_y = span, yy
        ny = (best_y + 0.05 * fs) if best_y is not None else fy + 0.62 * fs
        ny = max(ny, fy + 0.45 * fs)
    x_lo, x_hi = max(0, int(fx - wide_k * fs)), min(aw, int(fx + wide_k * fs) + 1)
    y_lo, y_hi = max(0, int(fy - up_k * fs)), min(ah, int(ny) + 1)
    mx0 = my0 = 1 << 30; mx1 = my1 = -1
    for yy in range(y_lo, y_hi):
        base = yy * aw
        for xx in range(x_lo, x_hi):
            if a[base + xx] >= 60:
                if xx < mx0: mx0 = xx
                if xx > mx1: mx1 = xx
                if yy < my0: my0 = yy
                if yy > my1: my1 = yy
    if mx1 < 0:  # nothing found — fall back to the plain face crop
        return edge_feather(rgba_crop(path, w, h, cx, cy, s, size), size, 3, 3, 7)
    pad = 0.04 * fs
    x0, x1 = mx0 - pad, mx1 + pad
    y0, y1 = my0 - pad, ny + drop_k * fs
    side_a = max(x1 - x0, y1 - y0)
    cxb, cyb = (x0 + x1) / 2, (y0 + y1) / 2
    side_f = min(int(round(side_a * F)), w, h)
    bx = max(0, min(w - side_f, int(round(cxb * F - side_f / 2))))
    by = max(0, min(h - side_f, int(round(cyb * F - side_f / 2))))
    px = rgba_crop_px(path, w, h, bx, by, side_f, size)
    # neck fade (final space): full alpha above the line, ramp to 0 over `fade` rows
    nr = (ny * F - by) / side_f * size
    fade = max(2.0, 0.07 * size)
    out = []
    for yy in range(size):
        fa = 1.0 if yy <= nr else max(0.0, 1.0 - (yy - nr) / fade)
        row = px[yy * size:(yy + 1) * size]
        if fa >= 1.0:
            out.extend(row)
        else:
            for (r, g, b, al) in row:
                al = int(al * fa)
                out.append((r, g, b, al) if al else (0, 0, 0, 0))
    # confine to the detected head bbox: parts of the person outside it (raised
    # hands, straps, shoulder tips) mask out with a soft ramp
    x0f = ((mx0 - pad) * F - bx) / side_f * size
    x1f = ((mx1 + 1 + pad) * F - bx) / side_f * size
    y0f = ((my0 - pad) * F - by) / side_f * size
    RAMP = 1.5
    for yy in range(size):
        fy_ = 1.0 if yy + 0.5 >= y0f else max(0.0, 1.0 - (y0f - yy - 0.5) / RAMP)
        for xx in range(size):
            fm = fy_
            if xx + 0.5 < x0f: fm = min(fm, max(0.0, 1.0 - (x0f - xx - 0.5) / RAMP))
            elif xx + 0.5 > x1f: fm = min(fm, max(0.0, 1.0 - (xx + 0.5 - x1f) / RAMP))
            if fm < 1.0:
                i = yy * size + xx
                r, g, b, al = out[i]
                al = int(al * fm)
                out[i] = (r, g, b, al) if al else (0, 0, 0, 0)
    # feather only borders the crop actually clipped through (e.g. hair wider than photo)
    l = 2 if any(out[yy*size][3] > 100 for yy in range(size)) else 0
    r_ = 2 if any(out[yy*size + size-1][3] > 100 for yy in range(size)) else 0
    t = 2 if any(out[xx][3] > 100 for xx in range(size)) else 0
    b_ = 3 if any(out[(size-1)*size + xx][3] > 100 for xx in range(size)) else 0
    if l or r_ or t or b_:
        out = feather4(out, size, l, r_, t, b_)
    return out

def feather4(px, size, l, r, t, b):
    out = list(px)
    for y in range(size):
        for x in range(size):
            f = 1.0
            if l and x < l: f = min(f, (x + 0.5) / l)
            if r and x >= size - r: f = min(f, (size - x - 0.5) / r)
            if t and y < t: f = min(f, (y + 0.5) / t)
            if b and y >= size - b: f = min(f, (size - y - 0.5) / b)
            if f < 1.0:
                rr, gg, bb, aa = out[y * size + x]
                aa = round(aa * max(0.0, f))
                out[y * size + x] = (rr, gg, bb, aa) if aa else (0, 0, 0, 0)
    return out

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

def edge_feather(px, size, side_d=3, top_d=3, bottom_d=7):
    """Fade alpha where the subject runs off the crop border (soft sticker edge)."""
    out = list(px)
    for y in range(size):
        for x in range(size):
            f = 1.0
            if x < side_d: f = min(f, (x + 0.5) / side_d)
            if x >= size - side_d: f = min(f, (size - x - 0.5) / side_d)
            if y < top_d: f = min(f, (y + 0.5) / top_d)
            if y >= size - bottom_d: f = min(f, (size - y - 0.5) / bottom_d)
            if f < 1.0:
                r, g, b, a = out[y * size + x]
                a = round(a * max(0.0, f))
                out[y * size + x] = (r, g, b, a) if a else (0, 0, 0, 0)
    return out

def upscale(px, w, h, k):
    out = []
    for y in range(h * k):
        base = (y // k) * w
        for x in range(w * k):
            out.append(px[base + x // k])
    return out


# ---------- PNG encoders ----------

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

def _chunk(tag, data):
    c = struct.pack('>I', len(data)) + tag + data
    return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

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
    ctype = 2 if bpp == 3 else 6
    return (b'\x89PNG\r\n\x1a\n'
            + _chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, ctype, 0, 0, 0))
            + _chunk(b'IDAT', zlib.compress(bytes(raw), level))
            + _chunk(b'IEND', b''))

def px_png(px, w, h, opaque):
    bpp = 3 if opaque else 4
    rows = [bytes(v for p in px[y*w:(y+1)*w] for v in p[:bpp]) for y in range(h)]
    return encode_png(w, h, rows, bpp)

def quantize_rgba(px, max_colors):
    """Median-cut over RGBA tuples -> (palette, index bytes). For indexed+tRNS PNG."""
    cnt = Counter(px)
    uniq = sorted(cnt.items())
    if len(uniq) <= max_colors:
        pal = [c for c, _ in uniq]
        idx_of = {c: i for i, c in enumerate(pal)}
    else:
        def metric(box):
            rs = [(max(c[ch] for c, _ in box) - min(c[ch] for c, _ in box), ch) for ch in range(4)]
            r, ch = max(rs)
            return -r, ch
        tie = 0
        m, ch = metric(uniq)
        heap = [(m, tie, ch, uniq)]
        while len(heap) < max_colors:
            m, _, ch, box = heapq.heappop(heap)
            if m == 0 or len(box) < 2:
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
            pal.append(tuple(sum(c[ch] * n for c, n in box) // tot for ch in range(4)))
            for c, _ in box:
                idx_of[c] = i
    # order palette: transparent-ish entries first keeps tRNS short
    order = sorted(range(len(pal)), key=lambda i: pal[i][3])
    remap = {old: new for new, old in enumerate(order)}
    pal = [pal[i] for i in order]
    idx = bytes(remap[idx_of[p]] for p in px)
    return pal, idx

def indexed_png_rgba(w, h, pal, idx, level=9):
    raw = b''.join(b'\x00' + idx[y*w:(y+1)*w] for y in range(h))
    plte = b''.join(bytes(c[:3]) for c in pal)
    last_a = max((i for i, c in enumerate(pal) if c[3] < 255), default=-1)
    trns = bytes(pal[i][3] for i in range(last_a + 1)) if last_a >= 0 else b''
    out = b'\x89PNG\r\n\x1a\n' + _chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 3, 0, 0, 0))
    out += _chunk(b'PLTE', plte)
    if trns:
        out += _chunk(b'tRNS', trns)
    return out + _chunk(b'IDAT', zlib.compress(raw, level)) + _chunk(b'IEND', b'')

def port_png(px, n, colors):
    if colors is None:
        return px_png(px, n, n, opaque=False)
    pal, idx = quantize_rgba(px, colors)
    return indexed_png_rgba(n, n, pal, idx)

def save_bytes(path, data):
    with open(path, 'wb') as f:
        f.write(data)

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

def data_url(png):
    return 'data:image/png;base64,' + base64.b64encode(png).decode()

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
function dims(u) {
  const i = u.indexOf('base64,');
  if (i < 0 || u.indexOf('data:image/png') !== 0) return null;
  const b = atob(u.slice(i + 7));
  const at = o => b.charCodeAt(o) & 255;
  const u32 = o => ((at(o) << 24) | (at(o+1) << 16) | (at(o+2) << 8) | at(o+3)) >>> 0;
  return [u32(16), u32(20)];
}
const w = WANT.slice().sort().join(',');
if (Object.keys(PORTRAITS).sort().join(',') !== w) bad('PORTRAITS keys != expected');
if (Object.keys(PORTRAITS192).sort().join(',') !== w) bad('PORTRAITS192 keys != expected');
if (Object.keys(PORTRAITS_RAW).sort().join(',') !== w) bad('PORTRAITS_RAW keys != expected');
for (const id of WANT) {
  const p = PORTRAITS[id];
  if (!p) { bad(id + ' missing'); continue; }
  for (const k in SIZES) {
    const d = typeof p[k] === 'string' ? dims(p[k]) : null;
    if (!d) bad(id + '.' + k + ' not a decodable png data url');
    else if (d[0] !== SIZES[k] || d[1] !== SIZES[k]) bad(id + '.' + k + ' is ' + d[0] + 'x' + d[1]);
  }
  const d192 = typeof PORTRAITS192[id] === 'string' ? dims(PORTRAITS192[id]) : null;
  if (!d192 || d192[0] !== 192 || d192[1] !== 192) bad(id + ' port192 bad dims');
  const r = PORTRAITS_RAW[id];
  if (!r) { bad(id + ' missing in RAW'); continue; }
  for (const kn of [['head', 48], ['port72', 72]]) {
    const k = kn[0], n = kn[1], e = r[k];
    if (!e || e.w !== n || e.h !== n) { bad(id + ' raw ' + k + ' dims'); continue; }
    if (typeof e.b64 !== 'string' || e.b64.length !== 4 * Math.ceil(n * n * 4 / 3)) bad(id + ' raw ' + k + ' b64 length');
  }
}
print(fails === 0 ? 'PASS: ' + WANT.length + ' members, all sizes exact, raw RGBA lengths ok' : 'FAILURES: ' + fails);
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
        photo = os.path.join(PHOTOS, f'{mid}.{ext}')
        cut = os.path.join(CUTS, f'{mid}.png')
        if not os.path.isfile(cut):
            raise SystemExit(f'missing cutout {cut} — run: swift tools/cutout.swift {photo} {cut}')
        w, h = probe(cut)
        cut = clean_cutout(cut, w, h, cx, cy, mid)
        if mid in PORT_OVERRIDE:
            pcx, pcy, ps = PORT_OVERRIDE[mid]
        else:
            ps = min(0.98, s * 1.38)
            pcx = cx
            pcy = cy + 0.45 * (ps - s) * min(w, h) / h   # center a touch lower -> shoulders
        head_px = head_silhouette(cut, w, h, cx, cy, s, HEAD, HEAD_TUNE.get(mid, {}), mid)
        ports_px = {n: edge_feather(rgba_crop(cut, w, h, pcx, pcy, ps, n), n, 2, 2, 2)
                    for n in PORT_SIZES}
        tw, th, traw = raw_thumb(photo, w, h)
        data[mid] = {
            'head_px': head_px, 'ports_px': ports_px,
            'thumb': (tw, th, rgb_to_rgba(traw, tw * th)),
            'head_png': px_png(head_px, HEAD, HEAD, opaque=False),
        }
        print(f'{mid:10s} {w}x{h} crops ok')

    # encode ports; climb the quantize ladder until the two js files fit the budget
    js_text, js192_text, mode_used = None, None, None
    for colors in LADDER:
        for mid in ids:
            d = data[mid]
            d['png'] = {n: port_png(d['ports_px'][n], n, colors) for n in PORT_SIZES}
        lines = ['// AUTO-GENERATED by tools/make_portraits.py — real-photo SILHOUETTE portraits.',
                 '// Background removed via macOS Vision subject lift; soft edge feather; no borders.',
                 '// 192px variants live in js/portraits192.js (lazy-loaded after boot).',
                 "'use strict';", 'const PORTRAITS = {']
        for mid in ids:
            d = data[mid]
            lines.append(f'  {mid}: {{')
            lines.append(f"    head: '{data_url(d['head_png'])}',")
            for n in PORT_SIZES:
                if n == 192:
                    continue
                lines.append(f"    port{n}: '{data_url(d['png'][n])}',")
            lines.append('  },')
        lines.append('};')
        js_text = '\n'.join(lines) + '\n'
        l192 = ['// AUTO-GENERATED by tools/make_portraits.py — 192px silhouette portraits, lazy-loaded.',
                "'use strict';", 'const PORTRAITS192 = {']
        for mid in ids:
            l192.append(f"  {mid}: '{data_url(data[mid]['png'][192])}',")
        l192.append('};')
        js192_text = '\n'.join(l192) + '\n'
        mode_used = 'truecolor' if colors is None else f'{colors} colors'
        if len(js_text) + len(js192_text) <= BUDGET - 12 * 1024:
            break
        print(f'  {mode_used}: js total {(len(js_text)+len(js192_text))/1024:.0f}KB — reducing')

    for mid in ids:
        d = data[mid]
        assert png_dims(d['head_png']) == (HEAD, HEAD), f'{mid}.head wrong dims'
        for n in PORT_SIZES:
            assert png_dims(d['png'][n]) == (n, n), f'{mid}.port{n} wrong dims'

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
        rl.append(f"    port72: {{ w: 72, h: 72, b64: '{b64_rgba(d['ports_px'][72])}' }} }},")
    rl.append('};')
    with open(os.path.join(OUT, 'heads_raw.js'), 'w') as f:
        f.write('\n'.join(rl) + '\n')

    # per-member viewing files
    for mid in ids:
        d = data[mid]
        save_bytes(os.path.join(OUT, f'{mid}_head.png'), d['head_png'])
        save_bytes(os.path.join(OUT, f'{mid}_port.png'), d['png'][72])
        save_bytes(os.path.join(OUT, f'{mid}_port192.png'), d['png'][192])
        hx3 = upscale(d['head_px'], HEAD, HEAD, 3)
        save_bytes(os.path.join(OUT, f'{mid}_head_x3.png'), px_png(hx3, HEAD * 3, HEAD * 3, opaque=False))

    # compare sheet: 3 columns x 7 rows; each row = thumb | head x3 | port72 x3 | port72 x1
    col_rows_list = []
    per = (len(ids) + 2) // 3
    for c in range(3):
        col_ids = ids[c*per:(c+1)*per]
        rows = make_canvas(STRIP_W, PAD + ROW_H * per)
        for i, mid in enumerate(col_ids):
            d = data[mid]
            oy = PAD + i * ROW_H
            draw_text(rows, X_THUMB, oy, mid.upper())
            iy = oy + LBL_H
            tw, th, tpx = d['thumb']
            blit(rows, tw, th, tpx, X_THUMB, iy)
            blit(rows, HEAD, HEAD, d['head_px'], X_HEAD, iy, 3)
            blit(rows, 72, 72, d['ports_px'][72], X_PORT, iy, 3)
            blit(rows, 72, 72, d['ports_px'][72], X_192, iy, 1)
        save_canvas_png(os.path.join(OUT, f'compare_col{c+1}.png'), rows)
        col_rows_list.append(rows)
    sheet = [b''.join(bytes(cr[y]) for cr in col_rows_list) for y in range(len(col_rows_list[0]))]
    save_canvas_png(os.path.join(OUT, 'compare_sheet.png'), [bytearray(r) for r in sheet])

    write_check_js(ids)

    print(f'\njs/portraits.js     {len(js_text)/1024:.1f} KB + portraits192.js {len(js192_text)/1024:.1f} KB '
          f'(budget 700 combined)  ports: {mode_used}')
    print(f'heads_raw.js     {os.path.getsize(os.path.join(OUT, "heads_raw.js"))/1024:.1f} KB')
    print(f'compare sheet    {os.path.join(OUT, "compare_sheet.png")}')
    print('verify:          ./tools/run.sh build/px/check.js')


if __name__ == '__main__':
    main()
