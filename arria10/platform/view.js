'use strict';
/* The closing question: what lies under a program, one render on three machines, published tests on one scale, and a choice table. */
{
  /* ---------- the computer under the program: heights are recorded defects ---------- */
  const part = id => D.bugs.parts[id], U = 5;
  const layer = (c, t, s, n) => `<li class="${c}" style="--h:${Math.max(44, n * U)}px"><b>${t}</b><span>${s}</span>${n ? `<em>${n}</em>` : ''}</li>`;
  const mid = [['our', 'Board library', 'connects the runtime to the card', 'library'], ['our', 'Linux driver', 'copies, registers, interrupts', 'driver'], ['our', 'Shell logic', 'memory sharing, resets, kernel starts', 'shell RTL'], ['ved', 'Supplied blocks', 'PCIe and memory engines', 'vendor IP']];
  $('#under').innerHTML = `<div><h4>A card with a ready board package</h4><ol>${layer('prog', 'Your program', 'C++', 0)}${layer('gen', 'Compiled program', 'processor code or a circuit', 0)}<li class="sold"><b>Library, driver and fixed hardware</b><span>Comes with the card as one tested package.</span></li>${layer('chip', 'CPU, GPU or FPGA', '', 0)}</ol></div>
    <div><h4>This card <small>number of recorded defects</small></h4><ol>${layer('prog', 'Your program', 'C++', 0)}${layer('gen', 'Compiled kernel', 'a circuit, written by the compiler', part('generated kernel'))}${mid.map(([c, t, s, k]) => layer(c, t, s, part(k))).join('')}${layer('chip', 'FPGA', 'Arria 10', 0)}</ol></div>`;
  $('#undersum').textContent = `${mid.reduce((a, m) => a + part(m[3]), 0)} of ${D.bugs.total}`;

  /* ---------- one render on three machines ---------- */
  const R = D.cpu, top = Math.max(R.card, R.plain, R.tuned);
  $('#same').innerHTML = [['The card', R.card, ''], ['Eight CPU cores, plain C++ loop', R.plain, 'g'], ['Eight CPU cores, tuned by hand', R.tuned, 'g']].map(([n, v, c]) =>
    `<div class="rb"><span>${n}</span><b>${c ? 'about ' : ''}${c ? Math.round(v / 10) * 10 : Math.round(v)}<small> frames/s</small></b><div class="track"><s></s><i class="${c}" style="--w:${100 * v / top}%"></i></div></div>`).join('');

  /* ---------- published and own comparisons, one log scale around "equal" ---------- */
  const C = [['Vector search, time for 95% of answers', '8 FPGAs against 8 GPUs', 7.6, 7.6, '7.6 × shorter', 'SC 2023'], ['Order of the Ink, frames', 'against a CPU, plain C++', R.card / R.plain, R.card / R.plain, (R.card / R.plain).toFixed(1) + ' × faster', 'this page, estimate'],
    ['Image filter at 8K, frames', 'OpenCL against Verilog, same chip', 24.189 / 29.03, 24.189 / 29.03, '0.83 × the speed', 'HPEC 2022'], ['Order of the Ink, frames', 'against a CPU, tuned by hand', R.card / R.tuned, R.card / R.tuned, (R.card / R.tuned).toFixed(1) + ' × the speed', 'this page, estimate'],
    ['Matching of time series', 'against a CPU, both in SYCL', 1 / 2.5, 1 / 2.5, '0.4 × the speed', 'CCPE 2025'], ['Vector search, searches per second', 'against one GPU', 1 / 22, 1 / 5.3, '0.05 to 0.19 × the speed', 'SC 2023']];
  const draw = () => {
    const p = phone(), W = p ? 390 : 1200, x0 = p ? 12 : 420, x1 = p ? 378 : 960, rh = p ? 74 : 54, lo = Math.log2(1 / 32), hi = Math.log2(16), X = v => x0 + (Math.log2(v) - lo) / (hi - lo) * (x1 - x0), H = 44 + C.length * rh + 8;
    let s = [1 / 16, 1 / 4, 1, 4, 16].map(v => `<line x1="${X(v)}" x2="${X(v)}" y1="34" y2="${H - 6}" stroke="${v === 1 ? 'var(--ink)' : 'var(--line)'}" stroke-width="${v === 1 ? 1.5 : 1}"/>` + T(X(v), 22, v === 1 ? 'equal' : v < 1 ? `1/${1 / v}` : v + ' ×', 'bs', v === 16 ? 'end' : 'middle')).join('');
    C.forEach(([n, m, a, b, t, src], i) => { const y = 44 + i * rh, g = b >= 1, by = p ? y + 38 : y + 13, from = g ? 1 : b, to = g ? b : 1;
      s += (p ? T(0, y + 14, n, 'bt') + T(0, y + 30, m + ', ' + src, 'bs') : T(0, y + 20, n, 'bt') + T(0, y + 37, m, 'bs') + T(W, y + 20, t, 'bt', 'end') + T(W, y + 37, src, 'bs', 'end')) +
        `<rect x="${X(from)}" y="${by}" width="${X(to) - X(from)}" height="18" fill="${g ? 'var(--accent)' : 'var(--warm)'}" data-tip="${n}, ${m}: ${t}"/>` + (a !== b ? `<rect x="${X(a)}" y="${by}" width="${X(b) - X(a)}" height="18" fill="var(--warm)" opacity=".38" data-tip="${n}, ${m}: ${t}"/>` : '') +
        (p ? T(g ? X(1) - 8 : X(1) + 8, by + 14, t, 'bs', g ? 'end' : 'start') : '') + (p ? '' : `<line x1="0" x2="${W}" y1="${y - 3}" y2="${y - 3}" stroke="var(--grey-4)"/>`); });
    $('#scale').innerHTML = svg(W, H, s, 'FPGA compared with the alternative in six measurements');
  };
  draw(); let was = phone(); addEventListener('resize', () => { if (phone() !== was) { was = phone(); draw(); } });
}
