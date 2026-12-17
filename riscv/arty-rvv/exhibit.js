/* Tables and charts. Every number is computed from data.js, which is generated from the validation records. */
(function () {
  'use strict';
  const D = window.ARTY, NS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const all = (s, root) => Array.from((root || document).querySelectorAll(s));
  const num = n => Math.round(n).toLocaleString('en-US');
  const geo = a => Math.exp(a.reduce((s, v) => s + Math.log(v), 0) / a.length);
  const sig = v => v >= 100 ? num(v) : v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(3);
  const x2 = v => v.toFixed(2) + '×';
  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function node(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function choose(buttons, act) {
    buttons.forEach(b => b.addEventListener('click', () => {
      buttons.forEach(o => o.setAttribute('aria-pressed', o === b));
      act(b);
    }));
  }
  function table(t, head, rows) {
    const tr = node('tr', '', node('thead', '', t));
    head.forEach(h => { node('th', '', tr, h).scope = 'col'; });
    const body = node('tbody', '', t);
    rows.forEach(r => {
      const row = node('tr', r.group ? 'grp' : '', body);
      (r.group ? [r.group] : r).forEach((c, i) => {
        const cell = node(i ? 'td' : 'th', '', row, c);
        if (!i) { cell.scope = r.group ? 'colgroup' : 'row'; if (r.group) cell.colSpan = head.length; }
      });
    });
  }
  window.UI = {D, $, all, num, geo, sig, x2, el, node, choose, table};

  // ------------------------------------------------------------------ TinyRVV, 11 workloads
  const P = D.pair, clock = P.tinyNs / P.artyNs;
  // The matrix update ran with three seeds. They share one vote, as in the record.
  const mean = (rows, i) => geo(rows.map(r => r[i]));
  const W = P.rows.map(r => {
    const o = {name: r.name};
    for (const m of ['scalar', 'vector']) o[m] = {tiny: mean(r[m], 0), arty: mean(r[m], 1), tinyIn: mean(r[m], 2), artyIn: mean(r[m], 3)};
    return o;
  }).sort((a, b) => b.vector.tiny / b.vector.arty - a.vector.tiny / a.vector.arty);
  const LUT = P.arty[0] / P.tiny[0], DSP = P.arty[3] / P.tiny[3];
  const us = (c, ns) => c * ns / 1000;
  const rate = (c, ns, res) => 1e9 / (c * ns) / res;
  const MODES = {
    time: {unit: 'µs', ratio: v => v.tiny / v.arty * clock, tiny: v => us(v.tiny, P.tinyNs), arty: v => us(v.arty, P.artyNs), show: sig,
      note: r => `Elapsed time per run. Vector ${x2(r.v)}, scalar ${x2(r.s)}, geometric means.`},
    cycles: {unit: 'cycles', ratio: v => v.tiny / v.arty, tiny: v => v.tiny, arty: v => v.arty, show: num,
      note: r => `Clock cycles per run, with the 2.2× clock difference taken out. Vector ${x2(r.v)}, scalar ${x2(r.s)}.`},
    lut: {unit: 'runs/s/LUT', ratio: v => v.tiny / v.arty * clock / LUT, tiny: v => rate(v.tiny, P.tinyNs, P.tiny[0]), arty: v => rate(v.arty, P.artyNs, P.arty[0]), show: sig,
      note: r => `Runs per second per LUT, ${num(P.tiny[0])} against ${num(P.arty[0])}. Vector ${x2(r.v)}. Scalar ${x2(r.s)}: TinyRVV is ahead.`},
    dsp: {unit: 'runs/s/DSP', ratio: v => v.tiny / v.arty * clock / DSP, tiny: v => rate(v.tiny, P.tinyNs, P.tiny[3]), arty: v => rate(v.arty, P.artyNs, P.arty[3]), show: sig,
      note: r => `Runs per second per DSP, ${P.tiny[3]} against ${P.arty[3]}. TinyRVV is ahead: vector ${x2(r.v)}, scalar ${x2(r.s)}.`}
  };
  table($('pair-table'), ['Workload', 'TinyRVV cycles', 'Arty cycles', 'TinyRVV instr.', 'Arty instr.', 'Time ratio'],
    [].concat(...['vector', 'scalar'].map(m => [{group: m === 'vector' ? 'Vector code' : 'Scalar code'}].concat(
      W.map(w => [w.name, num(w[m].tiny), num(w[m].arty), num(w[m].tinyIn), num(w[m].artyIn), x2(w[m].tiny / w[m].arty * clock)])))));

  Object.assign(window.UI, {P, W, clock, mean});

  table($('xf-table'), ['Loop', 'X-Fusion scalar', 'X-Fusion vector', 'Arty scalar', 'Arty, same', 'Arty, scheduled'], D.xfusion.rows.map(r => [r[0]].concat(r.slice(1).map(num))));

  // ------------------------------------------------------------------ kernels
  (function kernels() {
    const box = $('kernels'), head = node('div', 'krow head', box);
    ['Kernel', 'Share of clocks', 'Rate', 'Clocks'].forEach(s => node('span', '', head, s));
    for (const k of D.kernels) {
      const r = node('div', 'krow ' + k.tag, box), a = k.arith / k.cycles, l = k.loads / k.cycles;
      node('span', 'n', r, k.name);
      const t = node('span', 'track', r);
      t.setAttribute('role', 'img');
      t.title = `${num(k.arith)} multiply or multiply-add rows, ${num(k.loads)} load rows, ${num(k.stores)} store rows, ${num(k.cycles)} clocks. Run ${k.src}.`;
      t.setAttribute('aria-label', t.title);
      node('i', 'k-a', t).style.setProperty('--w', 100 * a + '%');
      node('i', 'k-l', t).style.setProperty('--w', 100 * l + '%');
      node('b', '', r, (k.work / (k.cycles * 10)).toFixed(3) + ' ' + k.unit);
      node('span', 'c', r, num(k.cycles));
    }
  })();

  // ------------------------------------------------------------------ area
  (function area() {
    const A = D.area, C = ['var(--ink)', 'var(--accent)', 'var(--accent-6)', 'var(--grey-14)', 'var(--accent-4)', 'var(--grey-12)', 'var(--grey-7)', 'var(--accent-3)', 'var(--grey-6)', 'var(--grey-8)', 'var(--line)'];
    const dark = [0, 1, 2, 3, 5], names = ['LUT', 'Flip-flop', 'Block RAM, 36 Kb', 'DSP48E1'];
    names.forEach((name, i) => {
      const used = A.total[i], cap = A.device[i];
      // Flip-flops: the 22 DDR3 output-pin registers are outside the 18,156 slice flip-flops.
      const own = b => b[i + 1] - (i === 1 && /^DDR3/.test(b[0]) ? A.blocks.reduce((s, c) => s + c[2], 0) - used : 0);
      const cells = A.blocks.reduce((s, b) => s + own(b), 0);
      const box = node('div', 'res', $('area')), h = node('div', 'res-h', box);
      node('b', '', h, name); node('span', '', h, `${num(used * 10) === num(Math.round(used) * 10) ? num(used) : used} of ${num(cap)}, ${(100 * used / cap).toFixed(1)}%`);
      const t = node('div', 'track', box);
      A.blocks.map((b, j) => [b, j]).filter(([b]) => b[i + 1]).sort((p, q) => q[0][i + 1] - p[0][i + 1]).forEach(([b, j]) => {
        const w = 100 * own(b) / cells * used / cap, s = node('i', '', t, w / 100 * (t.clientWidth || 760) > b[0].length * 5.7 + 10 ? b[0] : '');
        s.style.setProperty('--w', w + '%'); s.style.setProperty('--c', C[j]); s.style.setProperty('--f', dark.includes(j) ? 'var(--paper)' : 'var(--ink)');
        s.title = `${b[0]}: ${num(b[i + 1] * 2) === num(Math.round(b[i + 1]) * 2) ? num(b[i + 1]) : b[i + 1]}` + (i ? '' : ' LUT cells');
      });
      node('div', 'peer', box).style.setProperty('--w', 100 * P.tiny[i] / cap + '%');
      node('small', '', box, `TinyRVV at the same scale: ${num(P.tiny[i])}`);
    });
    const f = v => Number.isInteger(v) ? num(v) : String(v);
    table($('area-table'), ['Block', 'LUT cells', 'Flip-flops', 'RAMB36', 'DSP'], A.blocks.map(b => [b[0]].concat(b.slice(1).map(f))));
    all('tbody th', $('area-table')).forEach((th, j) => { const k = node('i', 'key'); k.style.background = C[j]; th.prepend(k); });
  })();

})();
