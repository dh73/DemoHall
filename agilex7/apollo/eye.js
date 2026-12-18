'use strict';
/* The 256 experts of layer 10 as a ring. Filaments: the eight experts each token really chose in the recorded trace.
   An expert chosen by several tokens of a pass is read from memory once. */
(() => {
  const R = STORY.routes, c = document.getElementById('eye'), g = c.getContext('2d'), out = document.getElementById('eyeout');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, TAU = Math.PI * 2;
  let width = 8, at = 0, t0 = 0, S = 0, seen = true;
  const TOT = {}; [1, 4, 8].forEach(w => { let n = 0; for (let p = 0; p < R.length; p += w) { const s = new Set(); for (let k = 0; k < w; k++) R[p + k].forEach(x => s.add(x)); n += s.size; } TOT[w] = n; });
  const sum = document.getElementById('eyesum'), f = n => n.toLocaleString('en-US');
  const total = () => { sum.innerHTML = width === 1 ? `All ${R.length} tokens of a prompt, one token per pass: <b>${f(TOT[1])}</b> expert fetches.` : `All ${R.length} tokens of a prompt, ${width} tokens per pass: <b>${f(TOT[width])}</b> expert fetches instead of ${f(TOT[1])}. <b>${Math.round(100 - 100 * TOT[width] / TOT[1])}% fewer here.</b>`; c.setAttribute('aria-label', `${width === 1 ? 'One token' : width === 4 ? 'Four tokens' : 'Eight tokens'} choosing experts on a ring of 256. Experts chosen by several tokens are read once.`); };
  const fit = () => { const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth; if (c.width !== Math.round(w * d)) c.width = c.height = Math.round(w * d); S = c.width / 1000; };
  const ang = e => -TAU / 4 + (e + .5) / 256 * TAU;
  const pol = (a, r) => [500 + Math.cos(a) * r, 500 + Math.sin(a) * r];
  const hue = k => ['#63ffe0', '#8fd9ca', '#f2b48d', '#a5f0ff', '#d9f99d', '#ffd88a', '#7fd0ff', '#f7a8b8'][k];   /* one colour per token: identity, the same in every theme */
  let C = null; const tone = () => { const q = n => DemoHall.rgb(n, c.parentElement).join(','); C = {night: q('--night'), glow: q('--glow-4'), rest: q('--grey-14'), halo: q('--accent-8'), dim: q('--grey-8')}; };
  addEventListener('themechange', () => { C = null; if (still || !seen) requestAnimationFrame(draw); });
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  function count(p) { const n = new Uint8Array(256); for (let k = 0; k < width; k++) for (const e of R[p + k]) n[e]++; return n; }
  function draw(now) {
    fit(); if (!C) tone(); if (!t0) t0 = now; let u = (now - t0) / 2600;
    if (u >= 1) { at = (at + width) % 512; t0 = now; u = 0; }
    if (still) u = .6;
    const grow = ease(u / .34), fade = 1 - ease((u - .82) / .18), n = count(at), union = n.reduce((a, v) => a + (v > 0), 0);
    g.setTransform(S, 0, 0, S, 0, 0); g.clearRect(0, 0, 1000, 1000);
    const halo = g.createRadialGradient(500, 500, 40, 500, 500, 470); halo.addColorStop(0, `rgba(${C.halo},.33)`); halo.addColorStop(1, `rgba(${C.night},0)`); g.fillStyle = halo; g.fillRect(0, 0, 1000, 1000);
    for (let e = 0; e < 256; e++) { // ring of experts, bar length = how many tokens of this pass chose it
      const a = ang(e), lit = n[e] ? grow * fade : 0, [x0, y0] = pol(a, 412), [x1, y1] = pol(a, 420 + lit * (10 + 7.5 * n[e]));
      g.strokeStyle = lit ? `rgba(${C.glow},${.28 + .72 * lit})` : `rgba(${C.rest},.6)`; g.lineWidth = lit ? 6.4 : 4.4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < width; k++) {
      const a0 = -TAU / 4 + (k + .5) / width * TAU, [sx, sy] = width === 1 ? [500, 500] : pol(a0, 132);
      R[at + k].forEach((e, i) => {
        const [ex, ey] = pol(ang(e), 406), m = pol(a0, width === 1 ? 60 : 205), m2 = pol(ang(e), 250), L = 950;
        g.strokeStyle = hue(k); g.globalAlpha = fade * (n[e] > 1 ? .8 : .34); g.lineWidth = n[e] > 1 ? 2.6 : 1.5; g.setLineDash([L * grow, L]); g.beginPath(); g.moveTo(sx, sy); g.bezierCurveTo(m[0], m[1], m2[0], m2[1], ex, ey); g.stroke();
        if (u > .34 && u < .82 && !still) { // bytes coming back from memory, once per expert
          const f = ((u - .34) / .48 * 2.2 + i / 8) % 1, q = 1 - f, b = (p0, p1, p2, p3) => q * q * q * p0 + 3 * q * q * f * p1 + 3 * q * f * f * p2 + f * f * f * p3;
          g.setLineDash([]); g.fillStyle = hue(k); g.globalAlpha = .9; g.beginPath(); g.arc(b(ex, m2[0], m[0], sx), b(ey, m2[1], m[1], sy), 3, 0, TAU); g.fill();
        }
      });
      g.setLineDash([]); g.globalAlpha = 1; g.fillStyle = hue(k); g.beginPath(); g.arc(sx, sy, 11, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.setLineDash([]); g.textAlign = 'center';
    if (width > 1) { const d = g.createRadialGradient(500, 500, 30, 500, 500, 104); d.addColorStop(0, `rgb(${C.night})`); d.addColorStop(.72, `rgba(${C.night},.9)`); d.addColorStop(1, `rgba(${C.night},0)`); g.fillStyle = d; g.beginPath(); g.arc(500, 500, 104, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = '560 74px "DM Sans",Arial'; g.fillText(union, 500, 513); g.fillStyle = `rgb(${C.dim})`; g.font = '24px "DM Sans",Arial'; g.fillText('read once', 500, 547); }
    out.textContent = `${8 * width} choices, ${union} experts read`;
    if (!still && seen) requestAnimationFrame(draw);
  }
  document.querySelectorAll('#eyew button').forEach(b => b.onclick = () => {
    width = +b.dataset.w; at = Math.floor(at / width) * width; t0 = 0; document.querySelectorAll('#eyew button').forEach(x => x.setAttribute('aria-pressed', x === b)); total(); if (still) requestAnimationFrame(draw);
  });
  total();
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { t0 = 0; requestAnimationFrame(draw); } }).observe(c);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(draw)); if (still) addEventListener('resize', () => requestAnimationFrame(draw));
})();
