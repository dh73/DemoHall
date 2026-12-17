'use strict';
/* What the finished builds and the board runs left behind: chip maps, timing margins, frame times, a frame to recompute, logs. */
{
  const E = window.A10E, names = D.demos.map(d => [d.slug, $('#' + d.slug + ' h3').textContent]);
  const tabs = (box, set, first = 0) => { box.innerHTML = names.map(([s, n], i) => `<button type="button" aria-pressed="${i === first}" data-s="${s}">${n}</button>`).join(''); $$('button', box).forEach(b => b.onclick = () => { press(box, b); set(b.dataset.s, true); }); };

  /* ---------- chip: placed cells, one mark per location ---------- */
  {
    const C = E.chip, cv = $('#chipmap'), g = cv.getContext('2d'), cw = 4, ch = 7, B = 'BCDFGHJKLMNPQRSTVWXYZbcdfghjklmnpqrstvwxyz0123456789-_.:';
    /* own colours */ const col = [null, '#5b93d6', '#a48ee6', '#7fa3aa', '#3fd0b4', '#ffa04d', '#fff08a'], ground = ['#0d1918', '#132523']; /* end */
    cv.width = C.w * cw; cv.height = C.h * ch;
    const open = (s, x0) => { const out = []; let k = 0; s = s.replace(/!(\d+)!/g, (m, n) => 'B'.repeat(+n)); for (let y = 0; y < C.h; y++) for (let x = x0; x < C.w; x++) { const v = B.indexOf(s[k++]); if (v) out.push([x, y, v >> 3, v & 7]); } return out; };
    const shell = open(C.shell, 0), kern = {}; let run = 0;
    const put = ([x, y, c, f]) => { g.globalAlpha = .5 + .5 * f / 7; g.fillStyle = col[c]; g.fillRect(x * cw, (C.h - 1 - y) * ch, cw - .6, ch - 1); };
    const base = () => { g.globalAlpha = 1; g.fillStyle = ground[0]; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = ground[1]; g.fillRect(C.kx * cw, 0, cv.width - C.kx * cw, cv.height); shell.forEach(put); };
    const show = (s, move) => { const id = ++run, k = kern[s] || (kern[s] = open(C.kernels[s], C.kx)); base();
      $('#chipcap').textContent = `${fmt(C.shellcells)} cells of the shell and ${fmt(C.cells[s])} cells of the kernel.`;
      if (!move || calm) return k.forEach(put);
      const q = k.map(v => [v, Math.hypot(v[0] - C.kx, (v[1] - 130) * 1.1) + Math.random() * 26]).sort((a, b) => a[1] - b[1]); let i = 0; const step = Math.ceil(q.length / 55);
      const go = () => { if (id !== run) return; for (let n = 0; n < step && i < q.length; n++) put(q[i++][0]); if (i < q.length) requestAnimationFrame(go); }; go(); };
    const views = [['plan', 'Floorplan', 'Chip Planner. Violet is the kernel region, left of it is the shell. Darker places are in use.'], ['flow', 'Summary', 'Flow Summary of the finished build, shell and kernel together.'],
      ['usage', 'Resources', 'Every resource of the chip, used and available.'], ['region', 'Kernel region', 'Use of the kernel region alone. The bars below each render show these numbers.'],
      ['setup', 'Timing', 'Smallest setup margin of every clock in nanoseconds. No end point fails. The kernel runs on kernel_region_clk.'], ['closure', 'Checks', 'Result of all timing checks. “Not Found” marks reports that this build did not produce.']];
    let now = names[0][0], view = 'plan';
    const place = (a, k, t) => { a.href = `media/quartus-${k}-${now}.webp`; const i = $('img', a); i.src = a.href; i.alt = `Quartus, ${t}: ${names.find(x => x[0] === now)[1]}`; };
    const shot = () => { const v = views.find(x => x[0] === view); place($('#q-shot'), v[0], v[1]); $('#qcap').textContent = v[2] + ' Click the picture for full size.'; };
    $('#qpick').innerHTML = views.map(([k, t]) => `<button type="button" aria-pressed="${k === view}" data-v="${k}">${t}</button>`).join(''); $$('#qpick button').forEach(b => b.onclick = () => { press($('#qpick'), b); view = b.dataset.v; shot(); });
    const set = (s, move) => { now = s; show(s, move); shot(); place($('#q-floor'), 'floor', 'floorplan'); place($('#q-wires'), 'wires', 'use of wires'); };
    tabs($('#chippick'), set); set(names[0][0]);
    if (!calm) { let f = true; watch(cv, () => { if (f) { f = false; show(names[0][0], true); } }); }
    $('#chipkey').innerHTML = [[4, 'kernel logic'], [5, 'kernel multipliers'], [6, 'kernel memory'], [1, 'PCIe and copy engines'], [2, 'memory controller'], [3, 'control, checks and loader']].map(([c, t]) => `<span><i style="background:${col[c]}"></i>${t}</span>`).join('');
  }

  /* ---------- margins of all kept builds ---------- */
  {
    const R = E.builds, draw = () => { const p = phone(), W = p ? 390 : 1148, H = p ? 330 : 380, x0 = p ? 50 : 64, d0 = 11, d1 = 43.6, X = d => x0 + (d - d0) / (d1 - d0) * (W - x0 - 12), q = v => Math.sign(v) * Math.sqrt(Math.abs(v)), top = q(.42), bot = q(-46), Y = v => 14 + (top - q(v)) / (top - bot) * (H - 52);
      $('#builds').innerHTML = svg(W, H, `<rect x="${x0}" y="14" width="${W - x0}" height="${Y(0) - 14}" class="okzone"/>` + [0, -1, -5, -10, -20, -40].map(v => `<path class="${v ? 'rule' : 'axis0'}" d="M${x0} ${Y(v)}H${W}"/>` + T(x0 - 8, Y(v) + 4, v ? '−' + -v : '0', 'bs', 'end')).join('') + T(0, H - 4, 'ns', 'bs') +
        [[12, 'Nov 15'], [19, 'Nov 22'], [26, 'Nov 29'], [33, 'Dec 6'], [40, 'Dec 13']].map(([d, t]) => T(X(d), H - 6, t, 'bs', 'middle')).join('') +
        R.map(([d, s, a]) => `<circle class="${s < 0 ? 'miss' : 'met'}" cx="${X(d).toFixed(1)}" cy="${Y(s).toFixed(1)}" r="${(Math.sqrt(a) / (p ? 62 : 38)).toFixed(1)}" data-tip="${s < 0 ? '−' : '+'}${Math.abs(s)} ns, ${fmt(a)} logic modules"/>`).join('') +
        (p ? T(X(12.9) + 12, Y(-43.77) + 4, 'oldest kept build: −43.8 ns', 'bs') : T(X(12.7) + 14, Y(-43.77) + 5, 'the oldest kept build misses by 43.8 ns', 'bs') + T(X(28.17) + 16, Y(-1.98) + 5, 'a very large test kernel', 'bs') + T(X(42.4), Y(0) + 34, 'final shell', 'bs', 'middle')), 'Timing margin of the routed builds over time'); };
    draw(); let was = phone(); addEventListener('resize', () => { if (phone() !== was) { was = phone(); draw(); } });
  }

  /* ---------- every frame of the real-time runs ---------- */
  {
    const F = E.frames, cv = $('#frames'), g = cv.getContext('2d'), data = {};
    names.forEach(([s]) => { const b = atob(F[s].d), v = new Float32Array(F[s].n); for (let i = 0; i < v.length; i++) v[i] = (b.charCodeAt(2 * i) | b.charCodeAt(2 * i + 1) << 8) / 50; data[s] = v; });
    const tone = n => DemoHall.color('--' + n);
    const draw = () => { const p = phone(), W = p ? 780 : 2296, rh = p ? 150 : 170, H = rh * 5 + 40, pad = p ? 4 : 400, max = 34; cv.width = W; cv.height = H; g.clearRect(0, 0, W, H); g.textBaseline = 'middle';
      const colour = ['accent', 'warm', 'accent-5', 'violet', 'grey-15'].map(tone), ink = tone('ink'), ink2 = tone('ink-2'), line = tone('line'), limit = tone('grey-9');
      names.forEach(([s, n], r) => { const y0 = r * rh + rh - 14, k = (rh - (p ? 56 : 34)) / max, v = data[s], w = W - pad - 4, med = [...v].sort((a, b) => a - b)[v.length >> 1], Yl = y0 - 1000 / 60 * k;
        g.globalAlpha = 1; g.strokeStyle = line; g.lineWidth = 2; g.beginPath(); g.moveTo(pad, y0); g.lineTo(W, y0); g.stroke(); g.setLineDash([8, 8]); g.strokeStyle = limit; g.beginPath(); g.moveTo(pad, Yl); g.lineTo(W, Yl); g.stroke(); g.setLineDash([]);
        g.fillStyle = colour[r]; g.globalAlpha = p ? .3 : .5; for (let i = 0; i < v.length; i++) { const x = pad + i / v.length * w, h = v[i] * k; g.fillRect(x, y0 - h, 1.4, h); } g.globalAlpha = 1; for (let i = 0; i < v.length; i++) g.fillRect(pad + i / v.length * w, y0 - v[i] * k - 1.5, 2.4, 3);
        g.fillStyle = ink; g.font = '650 28px "DM Sans",Arial'; g.fillText(n, 0, p ? y0 - rh + 32 : y0 - 72); g.fillStyle = ink2; g.font = '25px "DM Sans",Arial'; const t = `${fmt(v.length)} frames, middle ${med.toFixed(1)} ms`; p ? (g.textAlign = 'right', g.fillText(t, W, y0 - rh + 32), g.textAlign = 'left') : (g.fillText(`${fmt(v.length)} frames`, 0, y0 - 38), g.fillText(`middle value ${med.toFixed(1)} ms`, 0, y0 - 6)); }); };
    draw(); addEventListener('themechange', draw); if (document.fonts) document.fonts.ready.then(draw); let was = phone(); addEventListener('resize', () => { if (phone() !== was) { was = phone(); draw(); } });
  }

  /* ---------- recompute one recorded frame ---------- */
  {
    const r = $('#ckframe'), b = $('#ckgo'), cv = $('#ckpic'), g = cv.getContext('2d'), out = $('#ckout'), card = $('#ckcard'), you = $('#ckyou'); let job = 0;
    cv.width = INK.W; cv.height = INK.H; const want = t => E.ink.substr(64 * t, 64), cut = s => s.slice(0, 16).match(/.{4}/g).join(' ');
    const idle = () => { job++; $('#ckn').textContent = r.value; card.textContent = cut(want(+r.value)); you.textContent = 'not computed yet'; you.className = ''; out.textContent = ''; b.disabled = false; b.textContent = 'Compute this frame'; };
    r.oninput = idle;
    b.onclick = () => { const id = ++job, t = +r.value, head = new TextEncoder().encode(INK.head), buf = new Uint8Array(head.length + INK.W * INK.H * 3), rows = calm ? 120 : 24; buf.set(head); let y = 0, o = head.length; b.disabled = true; b.textContent = 'Computing'; g.fillStyle = DemoHall.color('--grey-3'); g.fillRect(0, 0, INK.W, INK.H);
      const step = () => { if (id !== job) return; const y1 = Math.min(INK.H, y + rows), o0 = o; o = INK.rows(t, y, y1, buf, o); const im = g.createImageData(INK.W, y1 - y); for (let i = 0, j = o0; j < o; i += 4, j += 3) { im.data[i] = buf[j]; im.data[i + 1] = buf[j + 1]; im.data[i + 2] = buf[j + 2]; im.data[i + 3] = 255; } g.putImageData(im, 0, y); y = y1; you.textContent = Math.round(100 * y / INK.H) + '% of the picture';
        if (y < INK.H) return setTimeout(step, 0);
        if (!(window.crypto && crypto.subtle)) { you.textContent = 'this browser offers no SHA-256 here'; b.disabled = false; return; }
        crypto.subtle.digest('SHA-256', buf).then(h => { if (id !== job) return; const s = [...new Uint8Array(h)].map(v => v.toString(16).padStart(2, '0')).join(''), ok = s === want(t); you.textContent = cut(s); you.className = ok ? 'ok' : 'bad'; out.textContent = ok ? 'The same. All 64 digits match.' : 'Different. Please tell us your browser and the frame number.'; b.disabled = false; b.textContent = 'Compute again'; }); };
      setTimeout(step, 30); };
    idle();
  }

  /* ---------- session logs ---------- */
  { const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); const set = s => { $('#log').innerHTML = E.logs[s].map(l => { const c = l.indexOf(' '); return `<span><i>${esc(l.slice(0, c))}</i> ${esc(l.slice(c + 1)).replace(/(mismatch\w*[ =]0|mismatched_words=0|mismatches vs seed 0|verified|Verified \d+|exact|0 AER\/fault lines)/g, '<b>$1</b>')}</span>`; }).join(''); }; tabs($('#logpick'), set); set(names[0][0]); }

  /* ---------- source of each kernel, below its parts ---------- */
  $$('.film').forEach(f => { const c = E.code[f.id], esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); let prev = 0;
    const tone = l => esc(l).replace(/(\/\/.*$)/, '<u>$1</u>');
    const body = c.lines.map(([n, l], i) => { const gap = prev && n !== prev + 1 ? '<span class="gap">…</span>' : ''; prev = n; const k = c.notes.findIndex(([a, m]) => i >= a && i < a + m); return `${gap}<span class="${k < 0 ? '' : 'has'}" data-k="${k}"><i>${n}</i>${tone(l) || ' '}</span>`; }).join('');
    $('.film-low', f).insertAdjacentHTML('afterend', `<div class="source"><h4>From the C++ source <small>from a file of ${fmt(c.of)} lines, as compiled for the card</small></h4><div class="srcgrid"><pre tabindex="0" aria-label="Source excerpt">${body}</pre><ol>${c.notes.map(([a, n, t], k) => `<li data-k="${k}" tabindex="0"><b>${c.lines[a][0]}${n > 1 ? '–' + c.lines[a + n - 1][0] : ''}</b>${t}</li>`).join('')}</ol></div></div>`);
    const box = $('.source', f), mark = k => $$('[data-k]', box).forEach(x => x.classList.toggle('on', k >= 0 && +x.dataset.k === k));
    ['pointerover', 'focusin'].forEach(ev => box.addEventListener(ev, e => { const t = e.target.closest('[data-k]'); mark(t ? +t.dataset.k : -1); })); box.addEventListener('pointerleave', () => mark(-1)); });
}
