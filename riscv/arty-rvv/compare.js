/* Paired comparisons, busy lanes, instruction tables and board scenes.
   One chart form throughout: grey bar for the other core or program, teal bar for Arty RVV, both labelled. */
(function () {
  'use strict';
  const {D, $, all, num, geo, sig, x2, node, choose, P, W, clock, mean} = window.UI;
  const ms = (c, ns) => c * ns / 1e6, us = (c, ns) => c * ns / 1e3;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A row: name, optional sub, peer value, Arty value, formatter, ratio note.
  // Each row scales to its longer bar. opt.max sets a shared scale; opt.floor draws a tick on the grey bar.
  function row(box, r, opt) {
    opt = opt || {};
    const e = node('div', 'c-row' + (r.cls ? ' ' + r.cls : ''), box), n = node('span', 'n', e, r.name);
    if (r.sub) node('small', '', n, r.sub);
    const bb = node('span', 'bb', e), max = r.max || opt.max || Math.max(r.peer || 0, r.arty || 0);
    [['p', r.peer, r.peerLabel], ['a', r.arty, r.artyLabel]].forEach(([k, v, lab]) => {
      if (v === undefined) return;
      const ln = node('span', 'ln ' + k, bb), w = 100 * v / max + '%';
      ln.style.setProperty('--w', w);
      node('i', '', ln);
      node('span', '', ln, lab || r.fmt(v));
      if (k === 'p' && r.floor) { const f = node('u', '', ln); f.style.setProperty('--f', 100 * r.floor / max + '%'); f.title = 'Memory floor: ' + r.fmt(r.floor); }
    });
    const lab = (v, l) => l || r.fmt(v), tip = r.name + ': ' + [r.peer !== undefined && `${r.peerName || 'other'} ${lab(r.peer, r.peerLabel)}`, r.arty !== undefined && `Arty RVV ${lab(r.arty, r.artyLabel)}`].filter(Boolean).join(', ');
    bb.setAttribute('role', 'img'); bb.setAttribute('aria-label', tip); bb.title = tip;
    if (r.ratio !== undefined) {
      const q = node('b', 'r' + (r.ratio < 1 ? ' lose' : ''), e, r.ratioText || x2(r.ratio));
      if (r.ratioNote) node('small', '', q, r.ratioNote);
    } else node('b', 'r', e, '');
    return e;
  }
  const clear = box => { while (box.firstChild) box.removeChild(box.firstChild); };

  // ---------------------------------------------------------------- what fits: device against used
  (function fit() {
    const A = D.area, names = ['LUT', 'Flip-flops', 'Block RAM, 36 Kb', 'DSP48E1'];
    const f = v => Number.isInteger(v) ? num(v) : String(v);
    names.forEach((name, i) => row($('fit'), {name, peer: A.device[i], arty: A.total[i], fmt: f, peerName: 'device',
      peerLabel: f(A.device[i]), artyLabel: f(A.total[i]) + ' used', ratio: A.total[i] / A.device[i], ratioText: (100 * A.total[i] / A.device[i]).toFixed(0) + '%', ratioNote: 'of the chip'}));
  })();

  // ---------------------------------------------------------------- TinyRVV, per workload
  const MODES = {
    time: {get: (w, s) => [us(w.vector.tiny, P.tinyNs), us(w.vector.arty, P.artyNs)], unit: ' µs', note: 'time per run', key: 'Elapsed time per run, microseconds. Each row has its own scale.'},
    cycles: {get: w => [w.vector.tiny, w.vector.arty], unit: '', note: 'fewer cycles', key: 'Clock cycles per run, the 2.2× clock difference taken out.'},
    scalar: {get: w => [us(w.scalar.tiny, P.tinyNs), us(w.scalar.arty, P.artyNs)], unit: ' µs', note: 'time per run', key: 'Scalar versions of the same programs, elapsed time.'}
  };
  function duel(m) {
    const M = MODES[m], box = $('duel'); clear(box);
    const f = v => (M.unit ? sig(v) : num(v)) + M.unit, list = W.map(w => M.get(w));
    W.forEach((w, i) => row(box, {name: w.name, peer: list[i][0], arty: list[i][1], fmt: f, ratio: list[i][0] / list[i][1], peerName: 'TinyRVV'}));
    const gp = geo(list.map(v => v[0])), ga = geo(list.map(v => v[1]));
    row(box, {name: 'Geometric mean', cls: 'mean', peer: gp, arty: ga, fmt: f, ratio: gp / ga, ratioNote: m === 'cycles' ? 'fewer cycles' : 'as fast', peerName: 'TinyRVV'});
    $('duel-unit').textContent = M.key;
  }
  choose(all('[data-duel]'), b => duel(b.dataset.duel));
  duel('time');

  // ---------------------------------------------------------------- four ways to count
  (function ways() {
    const E = P.expect.vector, R = P.perResource.vector, box = $('ways');
    const rows = [
      ['Time per run', 'elapsed', E.elapsed_ratio],
      ['Clock cycles per run', 'clock difference taken out', E.cycles_ratio],
      ['LUTs × time', `${num(P.arty[0])} against ${num(P.tiny[0])} LUTs`, R.LUT],
      ['DSP slices × time', `${P.arty[3]} against ${P.tiny[3]} DSP slices`, R.DSP]];
    const max = Math.max(...rows.map(r => 100 / r[2]));
    rows.forEach(([name, sub, k]) => row(box, {name, sub, peer: 100, arty: 100 / k, fmt: v => v.toFixed(v < 10 ? 1 : 0), max, ratio: k,
      ratioNote: k < 1 ? 'TinyRVV ahead' : 'Arty ahead', peerName: 'TinyRVV'}));
  })();

  // ---------------------------------------------------------------- scene, TinyRVV and Arty
  const S = D.scene[2];
  const sceneRows = [['TinyRVV, scalar', S.tiny.scalar, P.tinyNs, 'p'], ['TinyRVV, shared vector', S.tiny.shared, P.tinyNs, 'p'],
    ['Arty RVV, scalar', S.arty.scalar, P.artyNs, 'a'], ['Arty RVV, shared vector', S.arty.shared, P.artyNs, 'a'], ['Arty RVV, scheduled vector', S.arty.tuned, P.artyNs, 'a']];
  (function scene() {
    const box = $('scene'), max = Math.max(...sceneRows.map(r => ms(r[1], r[2])));
    sceneRows.forEach(([name, c, ns, k]) => row(box, {name, sub: num(c) + ' cycles', [k === 'p' ? 'peer' : 'arty']: ms(c, ns), fmt: v => v.toFixed(2) + ' ms', max}));
  })();
  const tinyBest = Math.min(ms(S.tiny.scalar, P.tinyNs), ms(S.tiny.shared, P.tinyNs)), artyBest = ms(S.arty.tuned, P.artyNs);

  // ---------------------------------------------------------------- RVV-lite
  (function lite() {
    const box = $('lite');
    D.lite.forEach(([n, a, l]) => row(box, {name: num(n) + ' bytes', peer: l, arty: a, floor: 7 * Math.ceil(n / 4), fmt: num, ratio: l / a, peerName: 'RVV-lite'}));
    const g = geo(D.lite.map(r => r[2])), a = geo(D.lite.map(r => r[1]));
    row(box, {name: 'Geometric mean', cls: 'mean', peer: g, arty: a, fmt: num, ratio: g / a, ratioNote: 'fewer cycles', peerName: 'RVV-lite'});
  })();

  // ---------------------------------------------------------------- Vicuna and X-Fusion
  const vic = D.vicuna.map(([n, v, a]) => ({n, peer: 2 * n ** 3 / v, arty: 2 * n ** 3 / a}));
  vic.forEach(v => row($('vicuna'), {name: `${v.n} × ${v.n}`, sub: 'INT32', peer: v.peer, arty: v.arty, fmt: num, peerLabel: '≈ ' + num(v.peer), ratio: v.peer / v.arty, ratioNote: 'fewer cycles', peerName: 'Vicuna'}));
  const X = D.xfusion.rows, xg = (i, j) => [geo(X.map(r => r[i])), geo(X.map(r => r[j]))];
  const xrows = [['Direct vector code', 'both vector', 2, 4], ['Scheduled for this core', 'X-Fusion vector, Arty scheduled', 2, 5], ['Scalar code', 'both scalar', 1, 3]];
  xrows.forEach(([name, sub, i, j]) => { const [p, a] = xg(i, j); row($('xf'), {name, sub, peer: p, arty: a, fmt: num, ratio: p / a, ratioNote: 'fewer cycles', peerName: 'X-Fusion'}); });
  X.forEach(r => row($('xf-loops'), {name: r[0], peer: r[2], arty: r[4], fmt: num, ratio: r[2] / r[4], peerName: 'X-Fusion'}));

  // ---------------------------------------------------------------- at a glance, every comparison
  (function glance() {
    const tv = W.map(w => [us(w.vector.tiny, P.tinyNs), us(w.vector.arty, P.artyNs)]), ts = W.map(w => [us(w.scalar.tiny, P.tinyNs), us(w.scalar.arty, P.artyNs)]);
    const g2 = l => [geo(l.map(v => v[0])), geo(l.map(v => v[1]))];
    const [a1, b1] = g2(tv), [a2, b2] = g2(ts), [a4, b4] = [geo(D.lite.map(r => r[2])), geo(D.lite.map(r => r[1]))];
    const [a6, b6] = xg(2, 4), [a7, b7] = xg(1, 3), V = vic[1];
    const usf = v => sig(v) + ' µs', cyc = v => num(v) + ' cycles';
    const rows = [
      {name: 'TinyRVV, 11 vector workloads', sub: 'both on this board, geometric mean', peer: a1, arty: b1, fmt: usf, peerName: 'TinyRVV'},
      {name: 'TinyRVV, 57-sphere scene', sub: 'both on this board, best program each', peer: tinyBest, arty: artyBest, fmt: v => v.toFixed(2) + ' ms', peerName: 'TinyRVV'},
      {name: 'TinyRVV, scalar code', sub: 'both on this board, geometric mean', peer: a2, arty: b2, fmt: usf, peerName: 'TinyRVV'},
      {name: 'RVV-lite, byte AXPY', sub: 'board against simulation, 11 sizes', peer: a4, arty: b4, fmt: cyc, peerName: 'RVV-lite'},
      {name: 'X-Fusion, 21 vector loops', sub: 'published, direct vector code', peer: a6, arty: b6, fmt: cyc, peerName: 'X-Fusion'},
      {name: 'Vicuna, INT32 matrix 64 × 64', sub: 'published', peer: V.peer, arty: V.arty, fmt: cyc, peerName: 'Vicuna'},
      {name: 'X-Fusion, 21 scalar loops', sub: 'published', peer: a7, arty: b7, fmt: cyc, peerName: 'X-Fusion'}];
    rows.forEach(r => { r.ratio = r.peer / r.arty; r.ratioNote = /cycles/.test(r.fmt(1)) ? 'fewer cycles' : 'as fast'; row($('glance'), r); });
  })();

  // ---------------------------------------------------------------- busy lanes
  (function busy() {
    const box = $('busy-rows'), head = node('div', 'b-row head', box);
    ['Kernel, run', 'Share of peak', 'Useful work', 'Rate'].forEach(s => node('span', '', head, s));
    const pick = ['Wave equation, state in registers', 'Lifting transform, state in registers', 'Residual layer, INT8', 'Residual layer, FP32',
      'Matrix product, 64 × 64, FP32', 'FIR bank, 16 bands per pass', 'Matrix product, 64 × 64, INT32', 'SAXPY, 1,024 elements'];
    pick.map(n => D.kernels.find(k => k.name === n)).filter(Boolean).forEach(k => {
      const useful = k.work / (k.cycles * 10) / k.peak, load = k.loads / k.cycles, r = node('div', 'b-row', box);
      const n = node('span', 'n', r, k.name); node('small', '', n, k.src);
      const t = node('span', 'track', r);
      node('i', 'k-a', t).style.setProperty('--w', 100 * useful + '%');
      node('i', 'k-l', t).style.setProperty('--w', 100 * load + '%');
      t.setAttribute('role', 'img');
      t.title = `${num(k.work)} useful operations in ${num(k.cycles)} clocks; peak ${k.peak} ${k.unit} at 100 MHz. ${num(k.loads)} load rows.`;
      t.setAttribute('aria-label', t.title);
      node('b', '', r, (100 * useful).toFixed(1) + '%');
      node('span', 'c', r, (k.work / (k.cycles * 10)).toFixed(2) + ' ' + k.unit);
    });
  })();

  // ---------------------------------------------------------------- instruction tables
  const PATH = {hw: ['k-a', 'pipelined'], it: ['k-l', 'serial or iterative'], mc: ['k-n', 'microcode engine']};
  function isa(t, head, rows) {
    const tr = node('tr', '', node('thead', '', t)); head.forEach(h => { node('th', '', tr, h).scope = 'col'; });
    const body = node('tbody', '', t);
    rows.forEach(([ext, what, p, note]) => {
      const r = node('tr', '', body); node('th', '', r, ext).scope = 'row';
      node('td', 'w', r, what);
      const c = node('td', 'p', r); node('i', 'key ' + PATH[p][0], c); c.append(note || PATH[p][1]);
    });
  }
  isa($('isa-s'), ['Extension', 'Instructions', 'Runs in'], [
    ['RV32I', 'integer base: arithmetic, logic, loads, stores, branches', 'hw', 'pipelined, 1 per clock'],
    ['C', '16-bit forms, expanded before decode', 'hw'],
    ['M', 'MUL, MULH, MULHU, MULHSU', 'hw', 'pipelined, DSP slices'],
    ['M', 'DIV, DIVU, REM, REMU', 'it', 'iterative divider'],
    ['Zba, Zbb, Zbs', 'shifted adds, count, rotate, min, max, byte order, bit set and test', 'hw'],
    ['Zbc', 'CLMUL, CLMULH, CLMULR', 'it', 'iterative'],
    ['Zicsr, Zifencei', 'control registers, cycle and retired-instruction counters (no time counter), FENCE.I', 'hw'],
    ['F, D', 'FLW, FSW, FMV.X.W, FMV.W.X; FLD and FSD as two word accesses', 'hw'],
    ['F, D', 'add, multiply, fused multiply-add, divide, square root, convert, compare', 'mc'],
    ['Privilege', 'machine mode, traps, MRET; no A extension, no user mode', 'hw']]);
  isa($('isa-v'), ['Group', 'Instructions', 'Runs in'], [
    ['Configuration', 'vsetvli, vsetivli, vsetvl', 'hw', 'scalar pipeline'],
    ['Integer, 8 to 32 bits', 'vadd, vsub, vrsub, vand, vor, vxor, vsll, vsrl, vsra, vmin[u], vmax[u], vmerge, vmv.v', 'hw', 'pipelined, up to 1 row per clock'],
    ['FP32 merge and broadcast', 'vfmerge, vfmv.v.f', 'hw', 'pipelined, merge path'],
    ['Integer multiply', 'vmul, vmulh, vmulhu, vmulhsu, vmacc, vnmsac, vmadd, vnmsub', 'hw', 'pipelined: 16 folded DSPs; 24 more for INT32 low products in row pairs'],
    ['FP32', 'vfadd, vfsub, vfrsub, vfmul, vfmacc, vfnmacc, vfmsac, vfnmsac, vfmadd, vfnmadd, vfmsub, vfnmsub', 'hw', '4 FMA units at 200 MHz'],
    ['Memory', 'unit-stride loads and stores, 8, 16, 32-bit elements', 'hw', 'pipelined, up to 256 bits per clock; 16 and 32-bit elements aligned'],
    ['Scalar moves, reductions', 'vmv.x.s, vmv.s.x, vfmv.f.s, vfmv.s.f, vcpop.m, vfirst.m, vid.v, vred*', 'it', 'serial engine'],
    ['Everything else', '64-bit elements, widening, narrowing, fixed point, compares, slides, gathers, compress, mask logic, strided, indexed and segment memory, FP64, FP divide, square root, convert', 'mc']]);

  // ---------------------------------------------------------------- scene players
  const S1 = window.SCENES;
  function player(key, frames, paint) {
    const cv = $(key + '-cv'), ctx = cv.getContext('2d', {alpha: false}), img = ctx.createImageData(cv.width, cv.height);
    const seek = $(key + '-seek'), btn = $(key + '-play'), out = $(key + '-at'), count = frames.length;
    let n = 0, playing = false, raf = 0, t0 = 0, base = 0;
    seek.max = count - 1;
    function draw(i) {
      n = (i + count) % count; paint(frames[n], img.data); ctx.putImageData(img, 0, 0);
      seek.value = n; out.textContent = `${n + 1} / ${count} · ${(frames[n].cycles / 1e5).toFixed(2)} ms`;
    }
    function tick(now) { if (!playing) return; const k = (base + Math.floor((now - t0) * 24 / 1000)) % count; if (k !== n) draw(k); raf = requestAnimationFrame(tick); }
    function play(on) { playing = on; btn.textContent = on ? 'Pause' : 'Play'; cancelAnimationFrame(raf); if (on) { base = n; t0 = performance.now(); raf = requestAnimationFrame(tick); } }
    btn.onclick = () => play(!playing);
    seek.oninput = () => { play(false); draw(+seek.value); };
    btn.disabled = seek.disabled = false;
    draw(0); play(!still);
  }
  const indexed = pal => (f, d) => { const im = f.image; for (let p = 0; p < im.length; p++) { const x = im[p], k = 4 * p; d[k] = pal[3 * x]; d[k + 1] = pal[3 * x + 1]; d[k + 2] = pal[3 * x + 2]; d[k + 3] = 255; } };
  ['orbit', 'helix'].forEach(k => { $(k + '-play').disabled = $(k + '-seek').disabled = true; });

  S1.orbit().then(({arty, pal}) => {
    player('orbit', arty.movie, indexed(pal));
    $('orbit-check').textContent = `All ${arty.movie.length} recorded frames decoded and passed their checksums in this browser. Replay at 24 frames/s; the board rendered them at ${num(arty.movie.length * 1e8 / arty.movie.reduce((s, r) => s + r.cycles, 0))} frames/s.`;
  }).catch(e => { $('orbit-at').textContent = 'check failed'; $('orbit-check').textContent = e.message; });

  S1.helix().then(({times, movie, pal}) => {
    player('helix', movie, indexed(pal));
    const cost = times.map(a => a.reduce((s, v) => s + v, 0) / a.length);
    row($('helix-cmp'), {name: 'Mean frame', sub: 'Q15 integer, 8 views', peer: cost[1] / 1e5, arty: cost[2] / 1e5, fmt: v => v.toFixed(2) + ' ms',
      peerLabel: (cost[1] / 1e5).toFixed(2) + ' ms scalar', artyLabel: (cost[2] / 1e5).toFixed(2) + ' ms vector', ratio: cost[1] / cost[2], ratioNote: 'as fast'});
  }).catch(e => { $('helix-at').textContent = 'check failed: ' + e.message; });

  // Diverging map on the colour of the page: orange negative, neutral zero, the accent positive.
  let ends; const mixes = () => ends = ['warm', 'panel', 'accent'].map(n => DemoHall.rgb('--' + n)); mixes(); addEventListener('themechange', mixes);
  const signed = x => { const t = Math.sqrt(Math.min(1, Math.abs(x))), e = ends[x < 0 ? 0 : 2]; return 'rgb(' + ends[1].map((c, k) => Math.round(c + (e[k] - c) * t)).join(',') + ')'; };
  const B = window.BENCH, peakRow = (box, gf, sub) => row(box, {name: 'FP32 rate', sub, peer: 1.6, arty: gf, fmt: v => v.toFixed(2) + ' GFLOP/s',
    peerLabel: '1.60 peak', artyLabel: gf.toFixed(2) + ' measured', ratio: gf / 1.6, ratioText: (100 * gf / 1.6).toFixed(0) + '%', ratioNote: 'of peak'});

  (function road() {
    const cap = B.recoverImage(0), r = B.highway.data[0];
    if (!cap) { $('road-cmp').textContent = 'Capture check failed.'; return; }
    const {pixels, images} = cap, a = $('road-cv').getContext('2d'), b = $('feat-cv').getContext('2d');
    pixels.forEach((v, i) => { a.fillStyle = `rgb(${v},${v},${v})`; a.fillRect((i % 64) * 16, Math.floor(i / 64) * 16, 16, 16); });
    const chan = $('chan');
    function show(c) {
      const ch = images[c], lim = Math.max(...ch.map(Math.abs)) || 1;
      ch.forEach((v, i) => { b.fillStyle = signed(v / lim); b.fillRect((i % 62) * 16, Math.floor(i / 62) * 16, 16, 16); });
      Array.from(chan.children).forEach((x, k) => x.setAttribute('aria-pressed', k === c));
    }
    images.forEach((_, i) => { const x = node('button', '', chan, String(i + 1)); x.type = 'button'; x.onclick = () => show(i); });
    show(3); addEventListener('themechange', () => show(Array.from(chan.children).findIndex(x => x.getAttribute('aria-pressed') === 'true')));
    const t = r.cycles.reduce((s, v) => s + v, 0);
    peakRow($('road-cmp'), 284580 / (10 * t), `nine filters, ${num(t)} cycles`);
  })();

  (function wave() {
    const m = B.recoverHistory(false, 0);
    if (!m) { $('wave-cmp').textContent = 'Capture check failed.'; return; }
    const ctx = $('wave-cv').getContext('2d'), seek = $('wave-seek');
    function draw() {
      const t = +seek.value, data = m.frames[t + 1], peak = Math.max(1e-9, ...Array.from(data, Math.abs));
      ctx.fillStyle = DemoHall.color('--paper'); ctx.fillRect(0, 0, 1024, 192);
      for (let i = 0; i < 768; i++) { ctx.fillStyle = signed(data[i] / peak); ctx.fillRect(16 * (i % 64), 16 * Math.floor(i / 64), 15, 15); }
      $('wave-at').textContent = `${t} / ${m.steps}` + (t >= m.steps - 1 ? ', matches the board' : '');
    }
    seek.oninput = draw; draw(); addEventListener('themechange', draw);
    const k0 = D.kernels[0], k1 = D.kernels[1];
    row($('wave-cmp'), {name: 'Whole run', sub: '64 trials × 32 steps', peer: us(k0.cycles, 10), arty: us(k1.cycles, 10), fmt: v => num(v) + ' µs',
      peerLabel: num(us(k0.cycles, 10)) + ' µs, state reloaded', artyLabel: num(us(k1.cycles, 10)) + ' µs, state in registers', ratio: k0.cycles / k1.cycles, ratioNote: 'as fast'});
    peakRow($('wave-cmp'), k1.work / (k1.cycles * 10), 'state in registers');
  })();

  (function tone() {
    const C = B.capture, names = ['3.75 kHz', '11.25 kHz', '18.75 kHz'], box = $('tone');
    function pick(sel) {
      const w = new DataView(Uint8Array.from(atob(C.tones[sel].f), c => c.charCodeAt(0)).buffer);
      const p = Array.from({length: 16}, (_, b) => { let s = 0; for (let i = 0; i < 64; i++) { const x = w.getFloat32((64 * b + i) * 4, true); s += x * x; } return s; });
      const hi = Math.max(...p), spec = $('spec'); clear(spec);
      p.forEach((z, b) => { const db = 10 * Math.log10(z / hi), i = node('i', z === hi ? 'win' : '', spec); i.style.height = Math.max(2, 100 + db / 0.6) + '%'; i.title = `${(0.75 + 1.5 * b).toFixed(2)} kHz band: ${db.toFixed(1)} dB`; });
      Array.from(box.children).forEach((x, k) => x.setAttribute('aria-pressed', k === sel));
    }
    names.forEach((s, i) => { const x = node('button', '', box, s); x.type = 'button'; x.onclick = () => pick(i); });
    pick(0);
    const F = D.fir.FP32;
    row($('tone-cmp'), {name: 'One block', sub: '16 bands × 64 taps × 64 samples', peer: F.single_band_cycles / 100, arty: F.bank_cycles / 100, fmt: v => v.toFixed(1) + ' µs',
      peerLabel: (F.single_band_cycles / 100).toFixed(1) + ' µs, one band per load', artyLabel: (F.bank_cycles / 100).toFixed(1) + ' µs, 16 bands per load', ratio: F.ratio, ratioNote: 'as fast'});
    peakRow($('tone-cmp'), 130048 / (10 * F.bank_cycles), '16 bands per load');
  })();
})();
