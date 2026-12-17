'use strict';
/* ---------- renders ---------- */
{
  const info = {
    'order-of-the-ink': ['Order of the Ink', 'Two copies of a leaf are twisted around two centres in opposite orders and blended. This clip shows the first twist.', 'θ(r) = a · (1 − r²)²',
      'A twist turns the plane by an angle that is largest at the centre and fades to zero at the edge of a circle. The kernel works backwards: for each sample it undoes the twists of both copies, looks up the two colours of the flat leaf and blends them.', 'a grows smoothly from 0 to 1.375 turns'],
    'fractal-zoom': ['Fractal Zoom', 'A flight around one point of a fractal, up to 16 times magnified.', 'z → (2 ± i) · z mod 1',
      'Each step turns and stretches the point, then wraps it back into a square. The wrap gives a digit from 0 to 4. Some digits stop the point, others reverse the turning direction. The colour depends on the step, the digit and the position where the point stopped.', 'dark points are still moving. The card keeps 28 bits after the binary point'],
    'ramification-glass': ['Ramification Glass', 'Six moving points bend the plane onto a sphere, which is then coloured like glass.', 'A(z) : B(z) → sphere',
      'A is zero at three moving points and B at three others. The ratio of A to B places every pixel on a sphere: the first three points land on the south pole, the others on the north pole.', '<span class="hue"></span>: zeros of A; orange: zeros of B'],
    'exchange-atlas': ['Exchange Atlas', 'Five waves feed a grid in which each cell takes the larger of two sums.', 'new = max(E + W, N + S) − old',
      'The rule runs on a small patch of cells around every sample. The colour combines three differences between such sums. Bright lines mark places where two sums are nearly equal, and one larger difference.', 'the larger sum is highlighted'],
    'time-reversal': ['Time Reversal', 'A pattern dissolves into waves, then time runs backwards and the pattern returns.', 'next = F(now) − before',
      'F rounds, and it rounds in the same way in both directions. Subtracting it again gives back the exact old state. Swapping the last two states runs the rule backwards, and 8.3 million cells return to their starting values. Four cells make one pixel, so this picture is 1080p.', 'a one-row version of the same rule']};
  /* the real parts of each kernel: load units, pipeline, store units, memory arbiter; sizes from the build report */
  const inner = {'order-of-the-ink': ['4 samples per pixel', 'undo twist 2', 'undo twist 1', 'leaf colour', 'average of 4'], 'fractal-zoom': ['pixel position', '24 map steps', 'count of steps', 'colour'],
    'ramification-glass': ['4 samples per pixel', 'A(z) and B(z)', 'point on sphere', 'light and colour', 'average of 4'], 'exchange-atlas': ['4 samples per pixel', '5 waves', 'grid rule', 'colour', 'average of 4'],
    'time-reversal': ['8 cells at once', '8 time steps in a row', 'colour', 'average of 4']};
  const kernel = d => {
    const u = d.units, p = phone(), st = inner[d.slug], L = u.loads.length, W = p ? 390 : 1200, o = [], box = (x, y, w, h, a, b, c = '') => o.push(`<rect class="kb ${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>` + T(x + w / 2, y + h / 2 + (b ? -2 : 5), a, 'bt', 'middle') + (b ? T(x + w / 2, y + h / 2 + 14, b, 'bs', 'middle') : ''));
    const line = q => o.push(`<path class="kl" d="${q}"/>`), names = u.stores.length > 1 ? ['Store: state', 'Store: picture', 'Store: state'] : ['Store unit'];
    const sum = `${fmt(u.pipe)} logic modules · ${fmt(u.dsp)} multiplier blocks · ${fmt(u.m20k)} memory blocks`;
    if (p) {
      let y = 4; if (L) { u.loads.forEach((v, i) => box(4 + i * 194, y, 188, 42, 'Load unit', fmt(v))); line(`M195 ${y + 42}V${y + 56}`); y += 56; }
      const h = 46 + st.length * 34; o.push(`<rect class="kp" x="4" y="${y}" width="382" height="${h}" rx="12"/>` + T(16, y + 22, 'Pipeline', 'bt') + T(16, y + 38, sum, 'bs')); st.forEach((q, i) => { box(16, y + 48 + i * 34, 358, 26, q); if (i) line(`M195 ${y + 40 + i * 34}v8`); }); y += h; line(`M195 ${y}v14`); y += 14;
      const n = u.stores.length, w = (382 - 8 * (n - 1)) / n; u.stores.forEach((v, i) => box(4 + i * (w + 8), y, w, 42, n > 1 ? names[i].replace('Store: ', '') : names[i], fmt(v))); line(`M195 ${y + 42}v14`); y += 56; box(4, y, 382, 42, 'Memory arbiter, 512 bits', fmt(u.arb)); y += 42;
      return svg(W, y + 4, o.join(''), 'Parts of the kernel');
    }
    const x0 = L ? 156 : 4, x1 = 890, h = 132; if (L) u.loads.forEach((v, i) => { box(4, 10 + i * 64, 132, 48, 'Load unit', '512 bits · ' + fmt(v)); line(`M136 ${34 + i * 64}H${x0}`); });
    o.push(`<rect class="kp" x="${x0}" y="4" width="${x1 - x0}" height="${h}" rx="12"/>` + T(x0 + 16, 28, 'Pipeline', 'bt') + T(x0 + 82, 28, sum, 'bs'));
    const w = (x1 - x0 - 32 - 22 * (st.length - 1)) / st.length; st.forEach((q, i) => { const x = x0 + 16 + i * (w + 22); box(x, 50, w, 62, q); if (i) line(`M${x - 22} 81h22`); });
    const n = u.stores.length; u.stores.forEach((v, i) => { const hh = n > 1 ? 40 : 62, y = n > 1 ? 4 + i * 46 : 50; box(x1 + 22, y, 132, hh, names[i], fmt(v)); line(`M${x1} ${y + hh / 2}h22M${x1 + 154} ${y + hh / 2}h18`); });
    box(x1 + 172, n > 1 ? 4 : 50, 134, n > 1 ? h : 62, 'Memory arbiter', '512 bits · ' + fmt(u.arb));
    return svg(W, h + 8, o.join(''), 'Parts of the kernel');
  };
  const bar = (n, v, c, u) => `<span>${n}</span><div class="track" data-tip="${fmt(v)} of ${fmt(c)} in the kernel region"><s></s><i style="--w:${Math.max(.8, 100 * v / c)}%"></i></div><b>${fmt(v)} ${u} · ${Math.max(1, Math.round(100 * v / c))}%</b>`;
  const f = v => v >= 100 ? Math.round(v) : v.toFixed(1);
  const vp9 = document.createElement('video').canPlayType('video/webm; codecs="vp09.00.52.08"');   // the 4K files are VP9
  $('#films').innerHTML = D.demos.map(d => { const i = info[d.slug], R = D.region, time = [['Kernel', d.kernel_ms], ['Copy', d.copy_ms]].filter(x => x[1]);
    return `<article class="film" id="${d.slug}"><div class="film-top"><div class="screen"><video muted loop playsinline preload="none" poster="media/${d.slug}.jpg" src="media/${d.slug}-540.mp4" aria-label="${i[0]}, recorded from the board"></video><button type="button" class="pp">Play</button><div class="fulls"><button type="button" class="full" data-q="1080">Full screen 1080p</button>${d.uhd && vp9 ? '<button type="button" class="full" data-q="2160" aria-label="Full screen 4K">4K</button>' : ''}</div></div>
    <div><h3>${i[0]}</h3><p class="one">${i[1]}</p><dl><div><dt>frames per second at 1080p</dt><dd>${f(d.fps)}</dd></div><div><dt>${d.fps4k ? 'frames per second at 4K' : 'cells, each updated 8 times per frame'}</dt><dd>${d.fps4k ? f(d.fps4k) : '3840 × 2160'}</dd></div><div><dt>frames checked, all exact</dt><dd>${d.frames}</dd></div><div><dt>${d.work[1]}</dt><dd>${d.work[0]}</dd></div></dl></div></div>
    <div class="kernelfig"><h4>The kernel, as built</h4>${kernel(d)}</div>
    <div class="film-low"><div class="math"><div><h4>How it works</h4><p class="eq">${i[2]}</p><p>${i[3]}</p></div><div><canvas width="480" height="320" data-c="${d.slug}" role="img" aria-label="Illustration: ${i[4]}"></canvas><small>Illustration, computed in your browser: ${i[4]}.</small></div></div>
    <div class="res"><h4>Part of the kernel region used</h4><div class="hb">${bar('Logic', d.alms, R.alms, 'ALMs')}${bar('Memory', d.m20k, R.m20k, 'blocks')}${bar('DSP', d.dsp, R.dsp, 'blocks')}</div>
    <h4 style="margin-top:20px">Time per 1080p frame, ms</h4><div class="hb">${time.map(([n, v], j) => `<span>${n}</span><div class="track" data-tip="${n}: ${v.toFixed(2)} ms"><s style="--l:${100 * 16.67 / 18}%;width:var(--l)"></s><i class="${j ? 'b' : ''}" style="--w:${100 * v / 18}%"></i><u style="--l:${100 * 16.67 / 18}%"></u></div><b>${v.toFixed(2)}</b>`).join('')}</div><p class="note" style="margin-top:4px">Line: 16.7 ms, the limit for 60 frames per second.</p></div></div></article>`; }).join('');

  const dlg = $('#cinema'), big = $('video', dlg);
  const shut = () => { big.pause(); big.removeAttribute('src'); big.load(); if (document.fullscreenElement) document.exitFullscreen().catch(() => 0); if (dlg.open) dlg.close(); };
  $('button', dlg).onclick = shut; dlg.addEventListener('close', () => big.pause());
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && dlg.open) shut(); });
  $$('.film').forEach(a => { const v = $('video', a), b = $('.pp', a); let held = calm;
    const st = () => b.textContent = v.paused ? 'Play' : 'Pause'; v.onplay = v.onpause = st;
    b.onclick = () => { held = !v.paused; v.paused ? v.play().catch(() => 0) : v.pause(); };
    $$('.full', a).forEach(k => k.onclick = () => { const q = k.dataset.q; v.pause(); big.poster = v.poster; big.src = `media/${a.id}-${q}.${q === '2160' ? 'webm' : 'mp4'}`; $('p', dlg).textContent = `${info[a.id][0]}, recorded from the actual board at ${q === '2160' ? '3840 × 2160' : '1920 × 1080'}`; dlg.showModal(); if (dlg.requestFullscreen) dlg.requestFullscreen().catch(() => 0); big.play().catch(() => 0); });
    watch($('.screen', a), () => held || v.play().catch(() => 0), () => v.pause()); });

  /* small illustrations of the five rules */
  const palette = cv => Object.fromEntries(Object.entries({ink: 'ink', ink2: 'ink-2', teal: 'accent', mint: 'accent-5', warm: 'warm', paper: 'paper', ring: 'grey-6', edge: 'grey-7', dash: 'grey-8', weak: 'grey-11', line: 'line'}).map(([k, n]) => [k, DemoHall.color('--' + n, cv)]));
  const art = {
    'order-of-the-ink'(c, w, h, t, {ring, mint, teal}) { const R = 145, p = (1 - Math.cos(t * .7)) / 2, u = p * p * p * (10 - 15 * p + 6 * p * p), a = u * 1.375 * 2 * Math.PI; c.translate(w / 2, h / 2);
      c.lineWidth = 1; c.strokeStyle = ring; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
      for (let s = 0; s < 24; s++) { c.beginPath(); for (let i = 0; i <= 60; i++) { const r = i / 60, th = s * Math.PI / 12 + a * (1 - r * r) ** 2; c[i ? 'lineTo' : 'moveTo'](R * r * Math.cos(th), R * r * Math.sin(th)); } c.strokeStyle = s % 6 ? mint : teal; c.lineWidth = s % 6 ? 1.6 : 4; c.stroke(); } },
    'fractal-zoom'(c, w, h, t, {paper, ink}) { const n = Math.floor(t / 1.1) % 8, W = 240, H = 160; if (this.n !== n) { this.n = n; const im = this.im || (this.im = new ImageData(W, H)), P = ['wash-2', 'wash-5', 'accent-3', 'accent-4', 'accent-5', 'warm-3', 'warm-4', 'warm', 'ink'].map(x => DemoHall.rgb('--' + x, c.canvas));
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let u = (x + .5) / H % 1, v = (y + .5) / H, m = false, e = 0;
          for (let k = 1; k <= n && !e; k++) { const A = m ? 2 * u + v : 2 * u - v, B = m ? 2 * v - u : 2 * v + u, i = Math.floor(A), j = Math.floor(B), d = (((m ? i + 2 * j : i - 2 * j) % 5) + 5) % 5; u = A - i; v = B - j; if (m ? d >= 3 : d === 2) e = k; m = m ? d !== 1 : d >= 3; }
          const q = P[e ? e - 1 : 8], o = 4 * (y * W + x); im.data[o] = q[0]; im.data[o + 1] = q[1]; im.data[o + 2] = q[2]; im.data[o + 3] = 255; }
        const b = this.b || (this.b = Object.assign(document.createElement('canvas'), {width: W, height: H})); b.getContext('2d').putImageData(im, 0, 0); }
      c.imageSmoothingEnabled = false; c.drawImage(this.b, 0, 0, w, h); c.fillStyle = paper; c.fillRect(12, h - 42, 132, 30); c.fillStyle = ink; c.font = '600 17px "DM Sans",Arial'; c.fillText('after ' + n + (n === 1 ? ' step' : ' steps'), 22, h - 21); },
    'ramification-glass'(c, w, h, t, {edge, warm, teal, ink}) { const q = t * .35, rt = []; for (let j = 0; j < 6; j++) { const k = j % 3, p = 2 * Math.PI * k / 3, a = j < 3 ? q + p + .2 * Math.sin(2 * q + p) : -q + p + .46 + .21 * Math.sin(q - 2 * p); rt.push([(j < 3 ? .74 : 1.21) * Math.cos(a), (j < 3 ? .41 : .7) * Math.sin(a)]); }
      const ox = 122, oy = h / 2, sc = 84, sx = 372, R = 92, f = (x, y, o) => rt.slice(o, o + 3).reduce(([a, b], [u, v]) => [a * (x - u) - b * (y - v), a * (y - v) + b * (x - u)], [1, 0]);
      const sph = (x, y) => { const A = f(x, y, 0), B = f(x, y, 3), n = A[0] ** 2 + A[1] ** 2 + B[0] ** 2 + B[1] ** 2; return [2 * (A[0] * B[0] + A[1] * B[1]) / n, 2 * (A[1] * B[0] - A[0] * B[1]) / n, (A[0] ** 2 + A[1] ** 2 - B[0] ** 2 - B[1] ** 2) / n]; };
      c.strokeStyle = edge; c.lineWidth = 1.3; c.strokeRect(8, 52, 228, h - 104); c.beginPath(); c.arc(sx, oy, R, 0, 7); c.stroke(); [-.5, 0, .5].forEach(z => { c.beginPath(); c.ellipse(sx, oy - z * R * .94, R * Math.sqrt(1 - z * z), R * .3 * Math.sqrt(1 - z * z), 0, 0, 7); c.stroke(); });
      for (let i = 0; i <= 26; i++) for (let j = 0; j <= 4; j++) { const x = -1.25 + i * 2.5 / 26, y = -.8 + j * .4, s = sph(x, y), g = s[2] > 0; c.fillStyle = g ? warm : teal; c.globalAlpha = .35; c.beginPath(); c.arc(ox + x * sc, oy + y * sc, 2.4, 0, 7); c.fill(); c.globalAlpha = s[1] > 0 ? .25 : .9; c.beginPath(); c.arc(sx + s[0] * R, oy - s[2] * R * .94 + s[1] * R * .3, 2.6, 0, 7); c.fill(); } c.globalAlpha = 1;
      rt.forEach(([x, y], j) => { c.fillStyle = j < 3 ? teal : warm; c.beginPath(); c.arc(ox + x * sc, oy + y * sc, 7.5, 0, 7); c.fill(); }); c.fillStyle = teal; c.beginPath(); c.arc(sx, oy + R * .94, 7.5, 0, 7); c.fill(); c.fillStyle = warm; c.beginPath(); c.arc(sx, oy - R * .94, 7.5, 0, 7); c.fill();
      c.fillStyle = ink; c.font = '600 16px "DM Sans",Arial'; c.fillText('plane', 10, 40); c.fillText('sphere', sx - R, 40); c.lineWidth = 2; c.strokeStyle = ink; c.beginPath(); c.moveTo(246, oy); c.lineTo(270, oy); c.moveTo(263, oy - 6); c.lineTo(270, oy); c.lineTo(263, oy + 6); c.stroke(); },
    'exchange-atlas'(c, w, h, t, {paper, edge, ink, ink2, mint, teal, weak}) { const ex = [[7, 5, 4, 6, 3], [2, 6, 9, 4, 5], [8, 3, 1, 7, 6], [5, 5, 6, 8, 9]][Math.floor(t / 2.6) % 4], [E, W, N, S, O] = ex, a = E + W, b = N + S, ew = a >= b, late = t % 2.6 > 1, X = 130, Y = h / 2, s = 62;
      const cell = (x, y, v, l, on, col) => { c.fillStyle = on ? col : paper; c.strokeStyle = on ? col : edge; c.lineWidth = 1.5; c.beginPath(); c.rect(x - s / 2, y - s / 2, s, s); c.fill(); c.stroke(); c.textAlign = 'center'; c.fillStyle = on ? paper : ink; c.font = '600 24px "DM Sans",Arial'; c.fillText(v, x, y + 10); c.font = '13px "DM Sans",Arial'; c.fillText(l, x, y - 14); };
      cell(X + 68, Y, E, 'E', ew, mint); cell(X - 68, Y, W, 'W', ew, mint); cell(X, Y - 68, N, 'N', !ew, mint); cell(X, Y + 68, S, 'S', !ew, mint); cell(X, Y, late ? Math.max(a, b) - O : O, late ? 'new' : 'old', late, teal);
      c.textAlign = 'left'; c.font = '500 19px "DM Sans",Arial'; [[`E + W = ${a}`, ew], [`N + S = ${b}`, !ew]].forEach(([q, on], i) => { c.fillStyle = on ? teal : weak; c.fillText(q, 270, Y - 50 + i * 32); }); c.fillStyle = ink; c.font = '640 21px "DM Sans",Arial'; c.fillText(`${Math.max(a, b)} − ${O} = ${Math.max(a, b) - O}`, 270, Y + 32); c.fillStyle = ink2; c.font = '16px "DM Sans",Arial'; c.fillText(`colour from ${a} − ${b}`, 270, Y + 66); },
    'time-reversal'(c, w, h, t, {dash, warm, teal, ink, line}) { const N = 240, K = 300; if (!this.h) { const sin = Array.from({length: 4096}, (_, i) => Math.round(16384 * Math.sin(i * Math.PI / 2048))), s0 = Int32Array.from({length: N}, (_, i) => Math.round(120000 * Math.exp(-(((i - 78) / 11) ** 2)) + 80000 * Math.exp(-(((i - 160) / 7) ** 2)))); let p = s0, u = s0.slice(); this.h = [s0];
        const step = (p, u) => Int32Array.from(u, (v, i) => v + v + Math.floor((u[(i + 1) % N] + u[(i + N - 1) % N] - 2 * v) / 4) - ((40 * sin[(v >> 6) & 4095]) >> 14) - p[i]);
        for (let k = 0; k < K; k++) { const n = step(p, u); p = u; u = n; this.h.push(p); } [p, u] = [u, p]; for (let k = 0; k < K; k++) { const n = step(p, u); p = u; u = n; this.h.push(p); } }
      const len = this.h.length - 1, k = Math.min(len, Math.floor(t * 75) % (len + 110)), u = this.h[k], back = k > K, Y = v => h * .66 - v / 1300; c.lineWidth = 1.6; c.setLineDash([5, 5]); c.strokeStyle = dash; c.beginPath(); this.h[0].forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](i * w / (N - 1), Y(v))); c.stroke(); c.setLineDash([]);
      c.lineWidth = 3; c.strokeStyle = back ? warm : teal; c.beginPath(); u.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](i * w / (N - 1), Y(v))); c.stroke(); let df = 0; if (k === len) u.forEach((v, i) => df += v !== this.h[0][i]);
      c.fillStyle = ink; c.font = '600 18px "DM Sans",Arial'; c.fillText(k === len ? `back at the start, ${df} cells differ` : back ? 'time runs backwards' : 'time runs forwards', 16, 32); c.fillStyle = line; c.fillRect(16, h - 22, w - 32, 6); c.fillStyle = back ? warm : teal; const q = back ? (2 * K + 1 - k) / K : k / K; c.fillRect(16, h - 22, (w - 32) * Math.max(0, Math.min(1, q)), 6); }};
  $$('.math canvas').forEach(cv => { const c = cv.getContext('2d'), own = {}, fn = art[cv.dataset.c].bind(own); let tones = palette(cv), on = false, t = cv.dataset.c === 'fractal-zoom' ? 4.5 : 1.6, last = 0;
    const paint = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 480, 320); c.textAlign = 'left'; c.globalAlpha = 1; fn(c, 480, 320, t, tones); };
    addEventListener('themechange', () => { tones = palette(cv); own.n = -1; paint(); });
    const loop = now => { if (!on) return; t += Math.min(.05, (now - last) / 1000); last = now; paint(); requestAnimationFrame(loop); };
    paint(); if (document.fonts) document.fonts.ready.then(() => on || paint()); if (!calm) watch(cv, () => { if (!on) { on = true; last = performance.now(); requestAnimationFrame(loop); } }, () => on = false); });
}
