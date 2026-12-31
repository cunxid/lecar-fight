// jsc: render all 21 anime busts + heads via softraster → base64 RGBA dump for png packing.
'use strict';
load('js/palette.js');
load('tools/softraster.js');
load('js/anime.js');

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
    out += i + 2 < bytes.length ? B64[c & 63] : '=';
  }
  return out;
}

const SIZES = { bust: 96, head: 48 };
const ids = Object.keys(Anime.CAST);
for (const id of ids) {
  for (const variant of ['bust', 'head']) {
    const size = SIZES[variant];
    const ctx = new SoftCtx(size, size, 3);
    Anime.renderInto(ctx, id, variant === 'head', size);
    const px = ctx.pixels();
    print(JSON.stringify({ id, variant, size, data: b64(px) }));
  }
}
