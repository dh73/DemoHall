'use strict';
(() => {
  const $ = id => document.getElementById(id), f = n => n.toLocaleString('en-US'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const svg = (w, h, s, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${s}</svg>`;
  const T = (x, y, s, c = '', a = '') => `<text x="${x}" y="${y}" class="${c}"${a ? ` text-anchor="${a}"` : ''}>${s}</text>`;
  const R = (x, y, w, h, fill, r = 3, tip = '') => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${h}" rx="${r}" fill="${fill}"${tip ? ` data-tip="${tip}"` : ''}/>`;
  const L = (x1, y1, x2, y2, c = 'grid', st = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c}"${st ? ` style="${st}"` : ''}/>`;
  const press = (box, b) => box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));

  /* one tooltip for every mark that carries data-tip */
  const tip = document.createElement('div'); tip.className = 'tip'; document.body.append(tip);
  addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); tip.classList.toggle('show', !!t); if (t) { tip.textContent = t.dataset.tip; const w = tip.offsetWidth; tip.style.left = Math.min(innerWidth - w - 10, e.clientX + 14) + 'px'; tip.style.top = e.clientY + 16 + 'px'; } });

  /* where one pass spends its time: means over every pass of four recorded agent prompts */
  (() => {
    const S = [['Start of the pass', 'var(--grey-15)'], ['First projection', 'var(--grey-12)'], ['n-gram table', '#e8a13a'], ['Index preparation', 'var(--warm-5)'], ['40 layers', 'var(--accent)'], ['Next-token scores', 'var(--accent-5)']];
    const D = [['Prompt, 8 tokens', [2.69, 4.84, 9.13, 5.47, 144.11, 0], 'mean of 1,888 passes'], ['1 new token and 3 guesses', [1.64, 3.67, 4.69, 5.2, 108.39, 12.66], 'mean of 238 passes'], ['1 token', [.48, 2.81, 1.14, 1.74, 83.3, 12.66], 'mean of 445 passes']];
    let s = ''; const x0 = 170, k = 5.35; [0, 50, 100, 150].forEach(v => s += L(x0 + v * k, 8, x0 + v * k, 214) + T(x0 + v * k, 232, v + (v === 150 ? ' ms' : ''), 'ax', 'middle'));
    D.forEach(([n, v, m], i) => { let x = x0; const y = 16 + i * 68, sum = v.reduce((a, b) => a + b, 0); s += T(0, y + 20, n, 'lb') + T(0, y + 37, m, 'ax'); v.forEach((q, j) => { if (q) { s += R(x, y, q * k - 1.6, 44, S[j][1], 3, `${S[j][0]}: ${q} ms`); x += q * k; } }); s += T(x + 9, y + 27, sum.toFixed(0) + ' ms', 'lb') + (v[4] > 0 ? `<text x="${x0 + (v[0] + v[1] + v[2] + v[3]) * k + 14}" y="${y + 27}" class="w lb">40 layers, ${Math.round(v[4] / sum * 100)}%</text>` : ''); });
    $('pass').innerHTML = `<div class="key">${S.map(q => `<span><i style="background:${q[1]}"></i>${q[0]}</span>`).join('')}</div><div class="scroll">` + svg(1120, 240, s, 'Time of one pass by step') + '</div>';
  })();

  /* prompt speed over the whole 32K window, measured with 4 and 8 columns */
  (() => {
    const W = STORY.window, x = v => 46 + v / 32768 * 620, y = v => 250 - v / 60 * 226; let s = '';
    [0, 20, 40, 60].forEach(v => s += L(46, y(v), 666, y(v)) + T(38, y(v) + 4, v, 'ax', 'end')); [0, 8192, 16384, 24576, 32768].forEach(v => s += T(x(v), 270, v ? v / 1024 + 'K' : '0', 'ax', 'middle'));
    for (const [w, c, n] of [['4', 'var(--grey-8)', '4 per pass'], ['8', 'var(--accent)', '8 per pass']]) { s += `<polyline fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round" points="${W[w].map(p => x(p[0] + 128).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ')}"/>`; const e = W[w][W[w].length - 1][1]; s += T(676, y(e) + 1, e.toFixed(1), 'lb') + T(676, y(e) + 17, n, 'ax'); W[w].forEach(p => s += `<rect x="${x(p[0])}" y="${y(p[1]) - 9}" width="5" height="18" fill="transparent" data-tip="${n}, position ${f(p[0])}: ${p[1]} tokens/s"/>`); }
    $('window').innerHTML = svg(745, 288, s + T(46, 12, 'Tokens per second in the engine', 'ax') + T(666, 286, 'position in the context', 'ax', 'end'), 'Engine speed over a window of 32,768 tokens');
  })();

  /* the seven-tile chain */
  (() => {
    const out = $('chain'), box = $('chainpick'), say = $('chainsay'); let n = 2;
    const words = ['None of the last guesses was right. The three repeat tiles pass the state through.', 'One guess was right. One tile repeats it.', 'Two guesses were right. Two tiles repeat them.', 'All three guesses were right. All three tiles repeat them.'];
    function draw() {
      const X = i => 108 + i * 88; let s = `<rect x="4" y="30" width="76" height="196" rx="10" fill="var(--grey-15)"/><text x="42" y="60" class="w lb" text-anchor="middle">DDR4 B</text><text x="42" y="78" text-anchor="middle" class="w" style="font-size:11px;opacity:.75">state S</text>`;
      ['repeat', 'repeat', 'repeat', 'new token', 'guess', 'guess', 'guess'].forEach((t, i) => {
        const on = i < 3 ? i >= 3 - n : true, kept = i <= 3; const fill = !on ? 'var(--paper)' : kept ? 'var(--accent)' : 'var(--warm-2)', st = !on ? 'var(--grey-6)' : kept ? 'var(--accent)' : 'var(--warm-4)';
        s += `<rect x="${X(i)}" y="92" width="74" height="74" rx="10" fill="${fill}" stroke="${st}" stroke-width="1.4"${on ? '' : ' stroke-dasharray="4 4"'}/>` + `<text x="${X(i) + 37}" y="${124}" text-anchor="middle" class="lb ${on && kept ? 'w' : on ? '' : 'm'}">${on ? (i < 3 ? 'accepted' : i === 3 ? 'token' : 'guess ' + (i - 3)) : 'idle'}</text><text x="${X(i) + 37}" y="142" text-anchor="middle" style="font-size:11px;${on && kept ? 'opacity:.8' : ''}" class="${on && kept ? 'w' : 'm'}">${t}</text>`;
        if (i) s += `<path d="M${X(i) - 14} 129H${X(i) - 2}" stroke="${i <= 3 ? 'var(--accent)' : 'var(--warm-4)'}" stroke-width="2.4"/><path d="M${X(i) - 6} 125l5 4-5 4" fill="none" stroke="${i <= 3 ? 'var(--accent)' : 'var(--warm-4)'}" stroke-width="2"/>`;
      });
      s += `<path class="path" d="M80 129H${X(0)}"/><path class="flow" d="M80 129H${X(0) - 6}"/><path class="path" d="M${X(3) + 37} 166V204H80"/><path class="flow" d="M${X(3) + 37} 170V204H84"/>` + T(X(1) - 4, 222, 'written once, after the new token', 'ax') + T(X(0) - 18, 80, 'read once', 'ax') + `<path d="M${X(6) + 37} 166V196" stroke="var(--warm-4)" stroke-width="2" stroke-dasharray="3 5"/>` + T(X(6) + 74, 216, 'used to check the guesses, never stored', 'ax', 'end');
      out.innerHTML = svg(724, 232, s, 'Seven state tiles in a chain'); say.textContent = words[n];
    }
    box.onclick = e => { const b = e.target.closest('button'); if (b) { n = +b.dataset.n; press(box, b); draw(); } }; draw();
  })();

  /* same tokens, plain and with guesses, replayed at the recorded pace */
  (() => {
    const D = STORY.race.bug, A = $('laneA'), G = $('laneB'), cA = $('clockA'), cG = $('clockB'), btn = $('racebtn'); let t0 = 0, raf = 0, run = false, done = false;
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const build = seq => { let k = 0; return seq.flatMap(([t, n]) => Array.from({length: n}, (_, i) => [t, D.text[k++], i < n - 1])); };
    const a = build(D.plain), g = build(D.adaptive), endA = a[a.length - 1][0], endG = g[g.length - 1][0];
    const put = (box, clk, seq, t, end) => { const s = seq.filter(q => q[0] <= t); if (box._n !== s.length) { box._n = s.length; box.innerHTML = s.map(q => q[2] ? `<span class="g">${esc(q[1])}</span>` : esc(q[1])).join(''); box.scrollTop = 1e5; } clk.textContent = `${Math.min(t, end).toFixed(1)} s, ${s.length} tokens`; };
    const frame = now => { const t = (now - t0) / 1000; put(A, cA, a, t, endA); put(G, cG, g, t, endG); if (t < endA + .2 && run) raf = requestAnimationFrame(frame); else { run = false; done = true; btn.textContent = 'Play again'; } };
    const play = () => { cancelAnimationFrame(raf); run = true; t0 = performance.now(); btn.textContent = 'Restart'; raf = requestAnimationFrame(frame); };
    btn.onclick = play; put(A, cA, a, 99, endA); put(G, cG, g, 99, endG);
    if (!still) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); play(); } }, {threshold: .7}).observe(A);
  })();

  /* index: an illustration of the choice, the numbers are measured */
  (() => {
    const c = $('blocks'), g = c.getContext('2d'); c.width = 1280; c.height = 640; let s = 7; const r = () => (s = s * 48271 % 2147483647) / 2147483647; const hot = Array.from({length: 26}, () => [r() * 8192, 8 + r() * 46]);
    const v = Array.from({length: 8192}, (_, i) => r() * .9 + hot.reduce((a, h) => a + Math.exp(-(((i - h[0]) / h[1]) ** 2)), 0) + (i > 8120 ? 1.3 : 0)), cut = [...v].sort((a, b) => b - a)[511];
    const paint = () => { const k = DemoHall.rgb('--accent', c.parentElement).join(','); g.clearRect(0, 0, 1280, 640); v.forEach((q, i) => { g.fillStyle = q >= cut ? `rgb(${k})` : `rgba(${k},${(.05 + .11 * Math.min(1, q / 2)).toFixed(3)})`; g.fillRect(i % 128 * 10, (i >> 7) * 10, 8.4, 8.4); }); };
    paint(); addEventListener('themechange', paint);
  })();

  /* reachable, invariant, allowed */
  $('sets').innerHTML = svg(560, 318, `<ellipse cx="262" cy="150" rx="250" ry="142" fill="var(--paper)" stroke="var(--grey-7)" stroke-width="1.5"/><ellipse cx="248" cy="162" rx="178" ry="104" fill="var(--wash-2)" stroke="var(--accent-5)" stroke-width="1.8" stroke-dasharray="7 5"/><ellipse cx="222" cy="176" rx="104" ry="64" fill="var(--accent)"/>` + T(262, 32, 'P: states the rule allows', 'lb', 'middle') + T(250, 82, 'J: what the tool found', 'lb t', 'middle') + `<text x="222" y="172" class="w lb" text-anchor="middle">Reachable</text><text x="222" y="190" class="w" text-anchor="middle" style="font-size:12px;opacity:.85">what the chip can do</text><circle cx="462" cy="176" r="6" fill="var(--warm)"/><path d="M466 181C486 204 500 226 513 250" fill="none" stroke="var(--warm)" stroke-width="2" stroke-dasharray="4 4"/><circle cx="515" cy="254" r="5" fill="var(--paper)" stroke="var(--warm)" stroke-width="2"/>` + T(556, 308, 'CTI: in P, next state outside', 'ax', 'end'), 'Reachable states inside an invariant inside the allowed states');

  /* 2 * runs <= seen + open */
  (() => {
    const box = $('mask'), runs = $('runs'), say = $('masksay'); let m = 0b0110011100101101;
    for (let i = 0; i < 16; i++) box.insertAdjacentHTML('beforeend', `<button type="button" aria-label="block ${i + 1}"></button>`);
    function draw() { let n = 0, h = ''; for (let i = 0; i < 16; i++) { const on = m >> i & 1; box.children[i].setAttribute('aria-pressed', !!on); if (on && !(i && m >> (i - 1) & 1)) { n++; let e = i; while (e < 15 && m >> (e + 1) & 1) e++; h += `<i style="left:${i / 16 * 100}%;width:calc(${(e - i + 1) / 16 * 100}% - 4px)"></i>`; } } runs.innerHTML = h; say.innerHTML = `<b>${n} ${n === 1 ? 'run' : 'runs'}.</b> ${n === 8 ? 'This is the maximum. A ninth run has no gap left.' : 'Try to build more than 8.'}`; }
    box.onclick = e => { const i = [...box.children].indexOf(e.target); if (i >= 0) { m ^= 1 << i; draw(); } }; $('worst').onclick = () => { m = 0x5555; draw(); }; $('full').onclick = () => { m = 0xffff; draw(); }; draw();
  })();

  /* the stale permission, three clocks */
  (() => {
    const box = $('stale'), sw = $('stalepick'); let fixed = 0, k = 0, timer;
    const S = [[['Clock 1', 'The index is armed for token position 4,092 in layer 8. It now holds permission for one read.', ''], ['Clock 2', 'A new pass begins. The old permission is still there.', ''], ['Clock 3', 'A start arrives with valid fields. The index reads history for the <b>old</b> position.', 'hit']], [['Clock 1', 'The index is armed for token position 4,092 in layer 8. It now holds permission for one read.', ''], ['Clock 2', 'A new pass begins and clears the permission on the same edge.', 'ok'], ['Clock 3', 'The same start arrives. Without permission, nothing is read.', 'ok']]];
    const draw = () => box.innerHTML = S[fixed].map((s, i) => `<li class="${i <= k ? 'now ' + s[2] : ''}"><b>${s[0]}</b><span>${s[1]}</span></li>`).join('');
    const go = () => { clearInterval(timer); if (still) { k = 2; return draw(); } k = 0; draw(); timer = setInterval(() => { if (++k >= 2) clearInterval(timer); draw(); }, 1300); };
    sw.onclick = e => { const b = e.target.closest('button'); if (b) { fixed = +b.dataset.v; press(sw, b); go(); } }; k = 2; draw(); new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); go(); } }, {threshold: .8}).observe(box);
  })();

  /* commits and events */
  (() => {
    const d0 = Date.UTC(2026, 10, 17), x = s => 8 + (Date.parse(s + 'T00:00:00Z') - d0) / 864e5 * 39, H = 250, k = .62; let s = '';
    STORY.days.forEach(([d, n]) => s += R(x(d), H - n * k, 26, n * k, 'var(--grey-6)', 4, `${d.slice(8)} ${d[6] === '1' ? 'Nov' : 'Dec'}: ${n} commits`)); ['2026-11-17', '2026-11-24', '2026-12-01', '2026-12-08', '2026-12-15'].forEach(d => s += T(x(d) + 13, H + 20, `${+d.slice(8)} ${d[6] === '1' ? 'Nov' : 'Dec'}`, 'ax', 'middle'));
    const E = [['2026-11-18', 20, 'First session', 'Qwen3-8B, 5 tokens/s', 1], ['2026-11-26', 66, 'Second fabric memory port', 'Qwen3-8B, 28.6 tokens/s', 1], ['2026-12-04', 20, 'Can it run Qwen4?', 'design review', 1], ['2026-12-08', 92, 'Switch to Qwen4', 'Qwen3-8B at its limit', 0, 1], ['2026-12-12', 20, 'All 40 layers', 'Qwen4, first full image', 1], ['2026-12-15', 70, 'F43', '8 columns, 32K tokens', 1]];
    E.forEach(([d, y, a, b, ok, left]) => { const X = x(d) + 13, n = (STORY.days.find(q => q[0] === d) || [0, 0])[1]; s += L(X, y + 8, X, H - n * k, '', 'stroke:var(--grey-9);stroke-width:1') + `<circle cx="${X}" cy="${y + 2}" r="6" fill="${ok ? 'var(--accent)' : 'var(--paper)'}" stroke="${ok ? 'var(--paper)' : 'var(--warm)'}" stroke-width="2.4"/>` + T(X + (left ? -13 : 13), y + 5, a, 'lb', left ? 'end' : '') + T(X + (left ? -13 : 13), y + 22, b, 'ax', left ? 'end' : ''); });
    $('days').innerHTML = svg(1330, 276, L(0, H + .5, 1210, H + .5) + s, 'Commits per day with events');
  })();

  /* speed ladders */
  const bars = (id, rows, max, unit, label) => { let s = ''; rows.forEach(([a, b, v, c], i) => { const y = 4 + i * 44; s += T(0, y + 15, a, 'lb') + T(0, y + 31, b, 'ax') + R(166, y + 3, v / max * 230, 26, c || 'var(--accent)', 5) + T(174 + v / max * 230, y + 21, v, 'lb'); }); $(id).innerHTML = svg(444, rows.length * 44 + 2, s, label); };
  bars('sp3', [['25 Nov', 'retrieval guesses', 20.2, 'var(--grey-8)'], ['25 Nov', 'block drafter', 25.5, 'var(--grey-8)'], ['26 Nov', 'second fabric memory port', 28.6, 'var(--grey-8)'], ['8 Dec', 'final', 31.4, 'var(--accent)']], 50, '', 'Qwen3-8B tokens per second');
  bars('sp4p', [['F4', '4 columns', 28.2, 'var(--grey-8)'], ['F9', 'index in hardware', 30.4, 'var(--grey-8)'], ['F10', 'overlapped recurrence', 31.2, 'var(--grey-8)'], ['F43', '8 columns', 47.2, 'var(--accent)']], 50, '', 'Qwen4 prompt tokens per second');
  bars('sp4d', [['F4', '', 13.75, 'var(--grey-8)'], ['F9', '', 15.4, 'var(--grey-8)'], ['F10', '', 16.16, 'var(--grey-8)'], ['F43', '', 16.52, 'var(--accent)']], 50, '', 'Qwen4 generated tokens per second');

  /* timing closure: thirteen builds with a kept timing report; sentences from the build ledger */
  (() => {
    const F = [
      ['F1', -17, 3, 'a read request of the processor back to the control state of its memory window', 'The first complete Qwen4 stack. A read by the processor fed straight back into the control of its memory window and arrived 17 ps late.', 'Register the request.'],
      ['F2', 157, 3, 'from the address register of that window to the processor interface', 'Staged arbitration met the clock. Then a stall test showed that a stalled write could overwrite a replay key: fast enough, and still wrong.', 'Protect the queue.'],
      ['F4', 56, 4, 'from the processor interface to the address of the window', 'A fourth column and a 512 KiB exchange window cut the trial of 2,072 tokens from 119.0 s to 77.2 s. Near token 1,948 a value of the recurrent step hit its limit: its numbers needed more bits.', 'Widen the recurrent numbers, put the index into hardware.'],
      ['F8', -149, 4, 'inside the block selector of the index: a histogram update', 'The wider recurrence and the index in hardware moved the slowest path into a counter of the selector.', 'Retime the selector counters, the RAM ports and the replay controls.'],
      ['F9', 0, 4, 'in the recurrent unit: a pending-key flag into the RAM of its write queue', 'The retimed selector met the clock, and all 210 selection masks matched the C reference.', 'Overlap the convolution with the replay of the accepted prefix.'],
      ['F10', 0, 4, 'from the program memory of the sequencer to its instruction register', 'The overlap gained little: 73.1 s became 72.0 s on the same trial. Prompt width and context were the larger opportunities.', 'Double the context, report the 20 best tokens.'],
      ['F11', -40, 4, 'between registers of the channel counter of the recurrent convolution', 'Context doubled to 32,768 tokens and the 20 best tokens reported: 40 ps late. Meanwhile simulation showed that two quads can share one fetch of the weights.', 'Build the second quad.'],
      ['F23', -154, 8, 'in the second quad: from a float-to-integer converter to the probability RAM of one column', 'The first timed build with two quads missed in the second one.', 'Distribute through local registers, shorten the command path.'],
      ['F32', -51, 8, 'in the recurrent unit: from the phase register to the synchronous clear of one tile', 'The miss shrank to 51 ps and moved to the recurrent tiles.', 'Move the replay decision nearer to the tiles.'],
      ['F36', -221, 8, 'from the memory multiplexer to the controller of memory B: a byte enable', 'Now a byte enable on its way to memory B arrived 221 ps late.', 'Change nothing but the placement effort.'],
      ['F37', -77, 8, 'the same crossing to memory B: one bit of write data', 'The same netlist with more placement effort: 77 ps late instead of 221. Placement alone was not enough.', 'Separate the controls for rank, query and drain.'],
      ['F38', -137, 8, 'the same crossing again: one bit of write data', 'With separate controls a write path to memory B was still 137 ps late.', 'Revise the memory interface.'],
      ['F43', 0, 8, 'in the second quad: an input register into a block RAM of its third column. Interconnect accounts for 88% of the data delay of this path', 'Striped quads, banked scalars, consecutive stores and precomputed read balances: 333 MHz at a reported setup slack of zero, and 47.2 prompt tokens per second.', '']
    ], y = v => 108 - v * .42, ps = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' ps';
    let s = L(0, y(0), 1120, y(0), '', 'stroke:var(--ink);stroke-width:1.4') + T(0, y(0) - 8, 'meets 333 MHz', 'ax') + T(0, y(0) + 19, 'too slow', 'ax');
    F.forEach(([n, v], i) => { const X = 130 + i * 78, ok = v >= 0; s += `<g class="fitdot" data-i="${i}" tabindex="0" role="button" aria-label="Build ${n}, ${ps(v)}"><rect x="${X - 37}" y="2" width="74" height="232" rx="12" fill="transparent"/>` + L(X, y(0), X, y(v), '', `stroke:${ok ? 'var(--accent-5)' : 'var(--warm-3)'};stroke-width:5`) + `<circle cx="${X}" cy="${y(v)}" r="7.5" fill="${ok ? 'var(--accent)' : 'var(--paper)'}" stroke="${ok ? 'var(--accent)' : 'var(--warm)'}" stroke-width="2.6"/>` + T(X, v > 0 ? y(v) - 15 : ok ? y(0) - 15 : y(v) + 25, ps(v), 'ax', 'middle') + T(X, v >= 0 ? y(0) + 22 : y(0) - 10, n, 'lb', 'middle') + '</g>'; });
    $('fits').innerHTML = svg(1120, 236, s, 'Setup slack of thirteen builds with a kept timing report');
    const card = $('fitcard'); let cur = -1;
    const show = i => { cur = i; const [n, v, w, where, what, next] = F[i];
      document.querySelectorAll('#fits .fitdot').forEach((g, k) => g.classList.toggle('on', k === i));
      card.innerHTML = `<div class="fithead"><button type="button" data-d="-1" aria-label="Earlier build"${i ? '' : ' disabled'}>‹</button><b>${n}</b><span class="${v >= 0 ? 'ok' : 'miss'}">${v >= 0 ? 'meets the clock' : 'too slow'} · ${ps(v)}</span><span>${w} prompt columns</span><button type="button" data-d="1" aria-label="Later build"${i < F.length - 1 ? '' : ' disabled'}>›</button></div><p class="fitwhat">${what}</p><dl><div><dt>Slowest path</dt><dd>${where[0].toUpperCase() + where.slice(1)}.</dd></div>${next ? `<div><dt>What we tried next</dt><dd>${next}</dd></div>` : '<div><dt>Status</dt><dd>The build on the board.</dd></div>'}</dl>`; };
    $('fits').addEventListener('click', e => { const g = e.target.closest('.fitdot'); if (g) show(+g.dataset.i); });
    $('fits').addEventListener('keydown', e => { const g = e.target.closest('.fitdot'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show(+g.dataset.i); } });
    card.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) show(cur + +b.dataset.d); });
    show(F.length - 1);
  })();

  /* twenty exercises */
  (() => {
    const E = [...STORY.exam].sort((a, b) => b[2] - a[2]), x = v => 146 + Math.log(v / 50) / Math.log(120) * 548; let s = '';
    [60, 120, 300, 600, 1800, 4800].forEach(v => s += L(x(v), 14, x(v), 24 + E.length * 29) + T(x(v), 8, v < 60 ? v + ' s' : v / 60 + ' min', 'ax', 'middle'));
    const H = ['bob', 'book-store', 'bottle-song'], U = ['bowling', 'camicia', 'change'];   /* data/calibration.csv: texts 0 to 13 rounded the experts, 14 to 16 measured it */
    const mark = (n, y) => H.includes(n) ? `<path d="M135 ${y - 4.5}l4.5 4.5l-4.5 4.5l-4.5 -4.5z" fill="var(--warm-4)"><title>${n}: held out, measured the rounding</title></path>` : U.includes(n) ? `<circle cx="135" cy="${y}" r="3.6" fill="var(--paper)" stroke="var(--grey-12)" stroke-width="1.4"><title>${n}: no part in the rounding</title></circle>` : `<rect x="131.5" y="${y - 3.5}" width="7" height="7" rx="1.5" fill="var(--grey-15)"><title>${n}: its first 512 tokens were sample inputs for the rounding</title></rect>`;
    E.forEach(([n, cp, c, ap, a], i) => { const y = 35 + i * 29, bad = !ap; s += T(124, y + 4, n, bad ? 'ax o' : 'ax', 'end') + mark(n, y) + L(x(a), y, x(c), y, '', `stroke:${a > c ? 'var(--warm-3)' : 'var(--line)'};stroke-width:6;stroke-linecap:round`) + `<circle cx="${x(c)}" cy="${y}" r="5.5" fill="var(--ink-3)" data-tip="${n}, CPU: ${f(c)} s"/><circle cx="${x(a)}" cy="${y}" r="5.5" fill="${bad ? 'var(--paper)' : 'var(--accent)'}" stroke="${bad ? 'var(--warm)' : 'var(--accent)'}" stroke-width="2.4" data-tip="${n}, Apollo Agilex: ${f(a)} s"/>` + (bad ? T(x(c) + 14, y + 4, 'failed on both', 'ax o') : '') + (a > c ? T(x(a) + 14, y + 4, 'CPU faster', 'ax') : ''); });
    const ly = 30 + E.length * 29 + 14; s += `<rect x="4" y="${ly - 3.5}" width="7" height="7" rx="1.5" fill="var(--grey-15)"/>` + T(16, ly + 4, '14: their first 512 tokens were sample inputs for rounding the experts', 'ax') + `<path d="M444 ${ly - 4.5}l4.5 4.5l-4.5 4.5l-4.5 -4.5z" fill="var(--warm-4)"/>` + T(454, ly + 4, '3: held out, to measure it', 'ax') + `<circle cx="620" cy="${ly}" r="3.6" fill="var(--paper)" stroke="var(--grey-12)" stroke-width="1.4"/>` + T(630, ly + 4, '3: no part', 'ax');
    $('exam').innerHTML = svg(760, 40 + E.length * 29 + 22, s, 'Time for twenty programming exercises on a CPU and on Apollo Agilex');
  })();

  /* what the memory allows */
  (() => {
    const x = v => 52 + v * 9.33, y = v => 300 - v * 1.9, k = 59.15 / 24; let s = '';
    [0, 50, 100, 150].forEach(v => s += L(52, y(v), 612, y(v)) + T(44, y(v) + 4, v, 'ax', 'end')); [0, 12, 24, 36, 48, 60].forEach(v => s += T(x(v), 320, v, 'ax', 'middle'));
    s += `<path d="M${x(0)} ${y(0)}L${x(24)} ${y(59.15)}L${x(24)} ${y(0)}Z" fill="var(--wash-2)"/><path d="M${x(0)} ${y(0)}L${x(24)} ${y(59.15)}" stroke="var(--accent)" stroke-width="3"/><path d="M${x(24)} ${y(59.15)}L${x(31.945)} ${y(78.73)}H${x(60)}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-dasharray="3 7" stroke-linecap="round" stroke-linejoin="round"/>` + L(x(24), y(0), x(24), y(59.15), '', 'stroke:var(--grey-9);stroke-width:1.2');
    s += `<circle cx="${x(24)}" cy="${y(59.15)}" r="6" fill="var(--paper)" stroke="var(--accent)" stroke-width="2.6"/><circle cx="${x(24)}" cy="${y(43.47)}" r="7.5" fill="var(--warm)" stroke="var(--paper)" stroke-width="2"/>` + T(x(24) + 14, y(59.15) + 12, 'at most 59.15 with this memory', 'lb') + T(x(24) + 14, y(43.47) + 14, '43.47 measured, while the engine works', 'lb') + T(612, y(78.73) - 11, 'at most 78.7: the limit of module A', 'ax', 'end') + T(612, 340, 'peak rate of memory module B, GB/s', 'ax', 'end') + T(52, 4, 'prompt tokens per second', 'ax');
    $('roof').innerHTML = svg(640, 346, s, 'Prompt speed against memory bandwidth');
    const U = [['Memory module B', 'transfers per 100 working clocks', 73.5, 'var(--warm)'], ['Memory module A', 'transfers per 100 working clocks', 55.2, 'var(--warm-4)'], ['Block RAM', '4,028 of 7,110 blocks', 57, 'var(--accent)'], ['Logic cells', '215,035 of 487,200', 44, 'var(--accent)'], ['DSP blocks', '1,569 of 4,510', 35, 'var(--accent)']]; let u = T(0, 12, 'ACTIVITY OVER TIME', 'ax') + T(0, 158, 'OCCUPANCY OF THE CHIP', 'ax') + L(0, 138, 560, 138);
    U.forEach(([a, b, v, c], i) => { const Y = (i < 2 ? 22 : 60) + i * 54; u += T(0, Y + 17, a, 'lb') + T(0, Y + 34, b, 'ax') + R(190, Y + 4, 300, 30, 'var(--grey-3)', 6) + R(190, Y + 4, v * 3, 30, c, 6) + T(502, Y + 25, v + (i < 2 ? '' : '%'), 'lb'); });
    $('used').innerHTML = svg(560, 336, u, 'Activity of the two memory ports, and occupancy of the chip');
    /* one pass against the time its bytes need: matched F43 measurements, means per kind of pass */
    const P = [['Reading, 8 tokens per pass', 'a full context, 32,768 tokens · 4,098 passes', 183.965, 135.193, 146.731, 3.245], ['Reading, 4 tokens per pass', 'a full context, 32,768 tokens · 8,192 passes', 134.154, 101.295, 109.941, 2.431], ['Reading, 8 tokens per pass', 'no next-token scores · 1,386 passes after the first', 149.861, 107.572, 116.753, 2.582], ['Writing, 1 token and 1 to 3 guesses', '172 passes', 116.074, 87.138, 94.575, 2.091]], X = v => 330 + v * 3.7; let m = '';
    [0, 50, 100, 150].forEach(v => m += L(X(v), 8, X(v), 40 + P.length * 58) + T(X(v), 58 + P.length * 58, v + (v ? '' : ' ms'), 'ax', 'middle'));
    P.forEach(([a, b, t, fl, pr, gb], i) => { const Y = 22 + i * 58; m += T(0, Y + 14, a, 'lb') + T(0, Y + 31, b, 'ax') + `<g data-tip="${a}: ${gb.toFixed(3)} GB from module B. At 24.00 GB/s that takes ${fl.toFixed(1)} ms, at the measured 22.11 GB/s ${pr.toFixed(1)} ms. The engine was busy for ${t.toFixed(1)} ms.">` + R(X(0), Y, t * 3.7, 30, 'var(--warm-2)', 6) + R(X(0), Y, fl * 3.7 - 2, 30, 'var(--warm)', 6) + L(X(pr), Y - 4, X(pr), Y + 34, '', 'stroke:var(--ink);stroke-width:1.6') + '</g>' + T(X(fl) - 10, Y + 20, f(Math.round(fl)) + ' ms', 'lb w', 'end') + T(X(t) + 10, Y + 20, f(Math.round(t)) + ' ms', 'lb') + T(X(t) + 66, Y + 20, Math.round(fl / t * 100) + '%', 'ax'); });
    $('floor').innerHTML = svg(1120, 74 + P.length * 58, m, 'Time of a pass against the shortest time in which memory module B can deliver its bytes');
  })();
})();
