'use strict';
/* One frame of Order of the Ink at 1920 x 1080, computed with the same whole-number rules as the kernel on the card.
   The result is the bytes of the picture file that the host wrote from the card's memory, so both hashes can be compared. */
const INK = (() => {
  const K = [0,201,402,603,803,1003,1202,1401,1598,1795,1990,2185,2378,2570,2760,2948,3135,3320,3503,3683,3862,4038,4212,4383,4551,4717,4880,5040,5197,5351,5501,5649,
    5793,5933,6070,6203,6333,6458,6580,6698,6811,6921,7027,7128,7225,7317,7405,7489,7568,7643,7713,7779,7839,7895,7946,7993,8035,8071,8103,8130,8153,8170,8182,8190,8192];
  const W = 1920, H = 1080, PERIOD = 2160, STROKE = 540, PEAK = 5632, SCALE = 32222, SHIFT = 15;
  const stroke = k => { const n = BigInt(STROKE), u = BigInt(Math.max(0, Math.min(STROKE, k))), d = n ** 5n; return Number((BigInt(PEAK) * u ** 3n * (10n * n * n - 15n * n * u + 6n * u * u) + d / 2n) / d); };
  const angles = tick => { const t = Math.min(tick, PERIOD - tick); return [stroke(t), stroke(t - STROKE)]; };
  let X = 0, Y = 0, P = 0;
  const abs = v => v < 0 ? -v : v;
  function undo(cx, cy, a) {
    const x = X - cx, y = Y - cy, r2 = x * x + y * y;
    if (!a || r2 >= 16777216) return;
    const k = 16384 - ((r2 + 512) >> 10), w = (k * k + 8192) >> 14, ph = ((-a * w + 512) >> 10) & 65535, j = (ph >> 8) & 63, f = ph & 255;
    const c = K[64 - j] + (((K[63 - j] - K[64 - j]) * f + 128) >> 8), s = K[j] + (((K[j + 1] - K[j]) * f + 128) >> 8);
    let rc = ph & 16384 ? -s : c, rs = ph & 16384 ? c : s; if (ph & 32768) { rc = -rc; rs = -rs; }
    P = Math.min(2048, P + ((P * ((abs(a) * (k - w) + 262144) >> 19) + 8) >> 4));
    X = cx + ((x * rc - y * rs + 4096) >> 13); Y = cy + ((x * rs + y * rc + 4096) >> 13);
  }
  function tint() {
    const x = X, xx = x * x, v = Y + (x >> 2) - (xx >> 16) + 192, t = abs(v), e = ((26522500 - xx) >> 14) - t;
    const ridge = ((x - t - (t >> 1) + (v < 0 ? -300 : 60) + 1024) & 2047) - 1024, hd = ((ridge * ridge) >> 9) - (Math.min(t, e) - 170), d = Math.min(e, hd), g = v < 0 ? -1 : 1;
    const tx = g * (16 - (x >> 9)), ty = g * 64, ex = -(x >> 7) - tx, ey = -ty; let gx = ex, gy = ey;
    if (hd < e) { const s = ridge >> 2; gx = s - ((s * 3 * tx) >> 7) - (t <= e ? tx : ex); gy = -g * ((3 * s) >> 1) - (t <= e ? ty : ey); }
    const w = Math.max(1, Math.min(32767, (P * Math.max(32, abs(gx) + abs(gy)) + 32) >> 6)); if (2 * abs(d) >= w) return d > 0 ? 64 : 0;
    const l = 31 - Math.clz32(w), m = (w << 5) >> l, q = (abs(d) * Math.floor((32768 + (m >> 1)) / m) + (1 << (l + 3))) >> (l + 4);
    return Math.max(0, Math.min(64, 32 + (d < 0 ? -q : q)));
  }
  const project = o => Math.max(-12288, Math.min(12288, (o * SCALE + (1 << (SHIFT - 1))) >> SHIFT));
  /* rows y0..y1 of a frame into out (3 bytes per pixel): four samples per pixel, then their average */
  function rows(tick, y0, y1, out, o) {
    const [a, b] = angles(tick), foot = 4;
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, u8 = 0;
      for (let s = 0; s < 4; s++) { const px = project(8 * x + (s & 1 ? 6 : 2) - 4 * W), py = project(8 * y + (s & 2 ? 6 : 2) - 4 * H);
        X = px; Y = py; P = foot; undo(1408, -256, -b); undo(-1408, 256, a); const u = tint();
        X = px; Y = py; P = foot; undo(-1408, 256, b); undo(1408, -256, -a); const v = tint();
        const m = Math.min(u, v), c = u - m, j = v - m;
        r += 17 + ((c * 208 + j * 98 + m * 230 + 32) >> 6); g += 32 + ((c * 100 + j * 171 + m * 199 + 32) >> 6); u8 += 39 + ((c * 45 + j * 141 + m * 159 + 32) >> 6); }
      out[o++] = (r + 2) >> 2; out[o++] = (g + 2) >> 2; out[o++] = (u8 + 2) >> 2; }
    return o;
  }
  return {W, H, rows, head: `P6\n${W} ${H}\n255\n`};
})();
if (typeof module !== 'undefined') module.exports = INK;
