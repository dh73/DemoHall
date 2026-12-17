/* Figures 7 to 12. Each shows what an equality proof compares, and at which clock edge.
   Figure 7: sim/fit/formal/fold_pair_fv.sv and project/fit/fit_vslice.sv
   Figure 8: sim/fit/formal/fold_lanes_fv.sv and project/fit/fit_vfpu.sv
   Figure 9: sim/fit/formal/scalar_units_fv.sv and fit_clmul32 in project/fit/fit_scalar.sv
   Figure 10: fit_sum52_dsp in project/fit/fit_fma_sum.sv
   Figure 11: signed_digit_candidate in validation/sqrt-ray-profile.json
   Figure 12: formal/frame_dispatch.py and formal/frame_idle.py
   The numbers in figures 9, 10 and 11 are computed here. They illustrate the equations and prove nothing. */
(function () {
  'use strict';
  const {$, all, el, node, choose, table} = window.UI, {calm, txt, box, arrows, seen} = window.FIG;
  const DEEP = 'var(--accent)', LIGHT = 'var(--accent-4)', PALE = 'var(--wash-4)', FAINT = 'var(--grey-3)', INK = 'var(--ink)', AMBER = 'var(--amber-2)', SLATE = 'var(--ink-2)';

  // ================================================================== Figure 7
  (function contract() {
    const svg = $('f-contract'), X = 150, F = 77, x = f => X + f * F, H = 26;
    const REF = [70, 118], FOLD = [236, 284], MID = 188;
    arrows(svg, 'fv');
    for (let f = 0; f <= 10; f++) {
      el('path', {d: `M${x(f)} 42V326`, class: 'grid' + (f % 2 ? '' : ' core')}, svg);
      txt(svg, x(f), 34, 'F' + f, 'm g mid', {style: 'font-size:10.5px'});
    }
    [[0, 't + 2'], [4, 't + 4'], [10, 't + 7']].forEach(([f, s]) => txt(svg, x(f), 16, s, 'm mid', {style: `fill:${DEEP};font-weight:700`}));
    txt(svg, 0, 60, 'Two slices, 100 MHz', 't'); txt(svg, 0, 226, 'One slice, 200 MHz', 't');
    [['lane 0', REF[0]], ['lane 1', REF[1]], ['lane 0, even', FOLD[0]], ['lane 1, odd', FOLD[1]]].forEach(([s, y]) => { txt(svg, 0, y + 17, s, 's'); txt(svg, 142, y + 37, 'ALU', 's g end', {style: 'font-size:10.5px'}); });
    const parts = [];
    // s: the proof steps that use this stage. odd: light colour.
    const stage = (y, a, b, name, odd, s, alu) => {
      const g = el('g', {}, svg), r = box(g, x(a) + 1.5, alu ? y + H + 3 : y, (b - a) * F - 3, alu ? 10 : H, '', {rx: 2});
      const t = alu ? null : txt(g, x((a + b) / 2), y + 17, name, 'mid', {style: 'font-size:11.5px;font-weight:600'});
      parts.push({r, t, odd, s, alu});
    };
    REF.forEach((y, k) => {
      [[0, 2, 'operands', ''], [2, 4, 'DSP inputs', '1'], [4, 6, 'product', '2'], [6, 8, 'sum', ''], [8, 10, 'join', '3']].forEach(([a, b, n, s]) => stage(y, a, b, n, k, s));
      stage(y, 2, 4, '', k, '3', true);
    });
    stage(FOLD[0], 0, 1, 'held', 0, ''); stage(FOLD[1], 0, 2, 'held', 1, '');
    FOLD.forEach((y, k) => {
      ['lane', 'format', 'DSP inputs', 'product', 'sum', 'join', 'result'].forEach((n, i) => stage(y, 1 + k + i, 2 + k + i, n, k, {2: '1', 3: '2', 6: '3'}[i] || ''));
      stage(y, 8 + k, 10, 'hold', k, '3'); stage(y, 2 + k, 4, '', k, '3', true);
    });
    // where the proof compares
    const links = [];
    const link = (d, s) => { const p = el('path', {d, fill: 'none', 'stroke-width': 1.8}, svg); links.push({p, s}); };
    link(`M${x(4)} ${REF[0] + 13}V${MID - 22}Q${x(4)} ${MID} ${x(4) + 22} ${MID}H${x(6) - 48}`, '1');
    link(`M${x(4)} ${FOLD[0] + 13}V${MID + 22}Q${x(4)} ${MID} ${x(4) + 22} ${MID}`, '1');
    link(`M${x(5)} ${FOLD[1] + 13}V${MID + 22}Q${x(5)} ${MID} ${x(5) + 22} ${MID}`, '1');
    link(`M${x(5)} ${REF[1] + H}V${FOLD[0]}`, '2');
    link(`M${x(4)} ${REF[0] + H + 8}V${MID - 13}`, '3'); link(`M${x(4)} ${FOLD[1] + H + 8}V${MID + 13}`, '3');
    link(`M${x(10)} ${REF[0] + 13}V${MID - 13}`, '3'); link(`M${x(10)} ${FOLD[1] + 13}V${MID + 13}`, '3');
    const marks = [];
    const mark = (f, w, s, steps) => {
      const g = el('g', {}, svg); box(g, x(f) - w / 2, MID - 13, w, 26, '', {rx: 13, fill: INK}); txt(g, x(f), MID + 4.5, s, 'mid', {style: 'fill:var(--paper);font-size:12px;font-weight:650'});
      marks.push({g, steps});
    };
    mark(6, 96, 'operands =', '1'); mark(5, 118, 'same function', '2'); mark(4, 78, 'ALU =', '3'); mark(9.48, 92, 'products =', '3');
    const EQ = {
      1: ['At F6, for each of the four DSPs', '(A, B)<sub>even</sub> = (A, B)<sub>lane 0</sub><br>(A, B)<sub>odd</sub> = (A, B)<sub>lane 1</sub>', 'Proved first, with the products left free. These are the saved 25-bit and 18-bit inputs. The even pair was consumed at F4, the odd pair at F5. Every product is left free here, so the argument cannot lean on arithmetic.'],
      2: ['Assumed, and only this, after pipeline fill', 'product<sub>fold</sub> = product<sub>lane</sub>, for each of the four DSPs', 'Both designs contain the same multiplier, and step 1 proved that it gets the same inputs. So the output proof may pair its products. The multiplier itself is not examined.'],
      3: ['At F4 and at F10', 'ALU<sub>fold</sub> = {ALU<sub>lane 1</sub>, ALU<sub>lane 0</sub>} at F4<br>MUL<sub>fold</sub> = {MUL<sub>lane 1</sub>, MUL<sub>lane 0</sub>} at F10', 'Proved for any operation, width, operands and mask, new in every core clock, once the pipeline has filled. Six assertions in total: the four from step 1, the ALU and the products.']
    };
    function show(s) {
      parts.forEach(({r, t, odd, s: own, alu}) => {
        const on = own === s;
        r.setAttribute('fill', on ? (alu ? SLATE : odd ? LIGHT : DEEP) : alu ? 'var(--grey-4)' : odd ? 'var(--wash-2)' : PALE);
        if (t) t.style.fill = on && !odd ? 'var(--paper)' : INK;
      });
      links.forEach(({p, s: own}) => { p.style.display = own === s ? '' : 'none'; p.setAttribute('stroke', INK); });
      marks.forEach(({g, steps}) => { g.style.display = steps === s ? '' : 'none'; });
      const [when, eq, why] = EQ[s], o = $('contract-eq');
      o.innerHTML = `<span>${when}</span><b>${eq}</b><p>${why}</p>`;
    }
    txt(svg, X, 350, 'One lane pair and the stages of one DSP. F numbers are 200 MHz clock edges.', 's g');
    choose(all('[data-contract]'), b => show(b.dataset.contract));
    show('1');
  })();

  // ================================================================== Figure 8
  (function shared() {
    const svg = $('f-shared');
    arrows(svg, 'fs');
    const Y = [70, 108, 146], OY = [236, 274, 312], IN = ['b', 'a', 'addend'];
    box(svg, 0, 50, 116, 284, 'frame', {rx: 4}); txt(svg, 12, 74, 'Vector', 't'); txt(svg, 12, 91, 'registers', 't');
    txt(svg, 258, 34, 'Lane registers of the slices', 't'); txt(svg, 258, 51, '4 × 96 bits', 's g');
    const ot = txt(svg, 258, 206, '', 't'), os = txt(svg, 258, 223, '', 's g');
    const reg = (y, s) => { const r = box(svg, 258, y, 116, 28, 'blk', {rx: 3}), t = txt(svg, 316, y + 18, s + ', 32 bits', 's mid'); return {r, t}; };
    Y.forEach((y, k) => reg(y, IN[k]).r.setAttribute('style', `fill:${PALE}`));
    const own = OY.map((y, k) => reg(y, IN[k]));
    box(svg, 620, 62, 150, 120, 'blk', {rx: 3}); txt(svg, 695, 118, 'Integer slice', 't mid'); txt(svg, 695, 136, '200 MHz', 's g mid');
    box(svg, 620, 228, 150, 120, 'blk', {rx: 3}); txt(svg, 695, 284, 'FP32 unit', 't mid'); txt(svg, 695, 302, '200 MHz', 's g mid');
    IN.forEach((s, k) => { txt(svg, 628, Y[k] + 18, s, 's'); txt(svg, 628, OY[k] + 18, s, 's'); });
    const g = el('g', {}, svg);
    const wire = (d, on, bad) => el('path', {d, fill: 'none', stroke: bad ? INK : on ? DEEP : 'var(--grey-7)', 'stroke-width': on || bad ? 2.2 : 1.5, 'stroke-dasharray': bad ? '6 4' : undefined, 'marker-end': `url(#fs${bad ? '-ink' : on ? '-on' : ''})`}, g);
    const CASES = {
      own: ['Two captures of the same three operands', '384 register bits more. This is the reference.', 'The FP32 units’ own copy', '4 × 96 bits = 384 bits'],
      shared: ['Every FP32 input is equal at every fast edge', 'Proved for any operands in any clock, after two core clocks to fill.', 'No copy', 'the same registers drive both units'],
      swap: ['Not equal: a counterexample 4 cycles long', 'Operands a and b were crossed on purpose. The check must fail, and it does.', 'No copy', 'the same registers drive both units']
    };
    function show(c) {
      g.textContent = '';
      Y.forEach((y, k) => { wire(`M116 ${y + 14}H256`, c === 'own'); wire(`M374 ${y + 14}H618`, false); });
      own.forEach(({r, t}) => { r.setAttribute('opacity', c === 'own' ? 1 : .35); r.setAttribute('stroke-dasharray', c === 'own' ? '' : '4 4'); t.style.opacity = c === 'own' ? 1 : .35; });
      ot.textContent = CASES[c][2]; os.textContent = CASES[c][3];
      if (c === 'own') OY.forEach((y, k) => { wire(`M${150 + 14 * k} ${Y[k] + 14}V${y + 14}H256`, true); wire(`M374 ${y + 14}H618`, true); });
      else OY.forEach((y, k) => {
        const to = c === 'swap' && k < 2 ? OY[1 - k] : y, bx = 500 + 34 * k;
        el('circle', {cx: bx, cy: Y[k] + 14, r: 3.4, fill: c === 'swap' && k < 2 ? INK : DEEP}, g);
        wire(`M${bx} ${Y[k] + 14}V${to + 14}H618`, true, c === 'swap' && k < 2);
      });
      const v = $('shared-verdict'); v.className = 'verdict' + (c === 'swap' ? ' bad' : c === 'own' ? ' ref' : '');
      v.textContent = ''; node('b', '', v, CASES[c][0]); node('span', '', v, CASES[c][1]);
    }
    choose(all('[data-shared]'), b => show(b.dataset.shared));
    show('shared');
  })();

  // ================================================================== Figure 9
  (function clmul() {
    const svg = $('f-clmul'), B = 6.4, R = 7, Y0 = 72, PX = [0, 490];
    const x = 0x9e3779b9n, y = 0xb5c0fbcfn, bit = j => (y >> BigInt(j)) & 1n, xor = f => { let s = 0n; for (let j = 0; j < 32; j++) if (bit(j)) s ^= f(j); return s; };
    const hex = v => v.toString(16).padStart(16, '0').replace(/(.{4})(?=.)/g, '$1 ');
    const low = k => xor(j => j < k ? x << BigInt(j) : 0n), high = k => xor(j => j >= 32 - k ? x << BigInt(j - 32 + k) : 0n);
    [['Old: bit 0 first', 'row k enters at bit k, through a variable shifter'], ['New: bit 31 first', 'every row enters at bit 0, then the sum moves one bit left']].forEach(([a, b], p) => {
      txt(svg, PX[p], 16, a, 't'); txt(svg, PX[p], 34, b, 's g');
      [63, 47, 31, 15, 0].forEach(v => { const px = PX[p] + (63 - v + .5) * B; el('path', {d: `M${px} 62V${Y0 + 32 * R + 4}`, class: 'grid'}, svg); txt(svg, px, 57, String(v), 'm g mid', {style: 'font-size:10px'}); });
    });
    const rows = PX.map((px, p) => Array.from({length: 32}, (_, j) => box(svg, 0, Y0 + R * j, 32 * B, R - 1.2, '', {rx: 1})));
    const val = PX.map(px => txt(svg, px, Y0 + 32 * R + 30, '', 'm', {style: 'font-size:13px;font-weight:600'}));
    const rel = txt(svg, 450, Y0 + 32 * R + 30, '', 'mid', {style: 'font-size:20px;font-weight:650'}), foot = txt(svg, 0, Y0 + 32 * R + 56, '', 's');
    let k = 0, timer = 0;
    function paint() {
      rows.forEach((list, p) => list.forEach((r, j) => {
        const inc = p ? j >= 32 - k : j < k, now = k && j === (p ? 32 - k : k - 1), pos = p ? (inc ? j - 32 + k : 0) : j;
        r.setAttribute('x', PX[p] + (32 - pos) * B);
        r.setAttribute('fill', inc ? (bit(j) ? now ? INK : DEEP : 'var(--grey-6)') : FAINT);
      }));
      val[0].textContent = hex(low(k)); val[1].textContent = hex(high(k));
      const same = low(k) === high(k);
      rel.textContent = same ? '=' : '≠';
      foot.textContent = k === 32 ? 'After 32 steps both sums hold every row, each at its own place.' : `After ${k} step${k === 1 ? '' : 's'}: the old sum holds ${k ? (k === 1 ? 'row 0' : `rows 0 to ${k - 1}`) : 'nothing'}, the new one ${k ? (k === 1 ? 'row 31' : `rows ${32 - k} to 31`) : 'nothing'}. Coloured: y has a 1 in that row.`;
      $('clmul-k').value = k; $('clmul-now').textContent = 'step ' + k;
    }
    function stop() { clearInterval(timer); timer = 0; $('clmul-play').textContent = 'Play'; }
    function play() { if (timer) return; if (k === 32) k = 0; $('clmul-play').textContent = 'Pause'; timer = setInterval(() => { k++; paint(); if (k === 32) stop(); }, 170); }
    $('clmul-play').addEventListener('click', () => timer ? stop() : play());
    $('clmul-k').addEventListener('input', e => { stop(); k = +e.target.value; paint(); });
    if (calm || !('IntersectionObserver' in window)) k = 12;
    paint();
    seen(svg, play, stop);
  })();

  // ================================================================== Figure 10
  (function sum() {
    const svg = $('f-sum'), g = el('g', {}, svg), X = 118, B = 14.2, px = b => X + (52 - b) * B, M47 = (1n << 47n) - 1n;
    const h12 = v => v.toString(16).padStart(12, '0').replace(/(.{4})(?=.)/g, '$1 '), h2 = v => v.toString(16).padStart(2, '0');
    const CASES = {
      add: {p: 0x3c5f00d3a1b77n, a: 0x1fa94f2c96e5dn},
      sub: {p: 0x52c5f00d3a1b7n, a: 0x1fa94f2c96e5dn}
    };
    function draw(c) {
      g.textContent = '';
      const {p, a} = CASES[c], add = c === 'add', lo = add ? (p & M47) + (a & M47) : BigInt.asUintN(48, (p & M47) - (a & M47));
      const carry = (lo >> 47n) & 1n, hi = BigInt.asUintN(5, add ? (p >> 47n) + (a >> 47n) + carry : (p >> 47n) - (a >> 47n) - carry), whole = (hi << 47n) | (lo & M47);
      if (whole !== (add ? p + a : p - a)) throw new Error('figure 10: the split sum is wrong');
      [52, 47, 0].forEach(b => el('path', {d: `M${px(b)} 28V306`, class: 'grid core'}, g));
      txt(g, px(52), 20, 'bit 51', 'm g'); txt(g, px(47) + 6, 20, 'bit 46', 'm g'); txt(g, px(0), 20, 'bit 0', 'm g end');
      [['Product', p], [add ? 'Addend' : '− Addend', a]].forEach(([s, v], i) => {
        const y = 32 + 34 * i;
        txt(g, 0, y + 18, s, 't');
        box(g, px(52), y, 5 * B - 2, 27, '', {rx: 2, fill: LIGHT}); txt(g, px(49.5), y + 18, h2(v >> 47n), 'm mid');
        box(g, px(47), y, 47 * B, 27, '', {rx: 2, fill: DEEP}); txt(g, px(23.5), y + 18, h12(v & M47), 'm mid wt');
      });
      txt(g, px(52), 122, '5 in LUTs', 's'); txt(g, px(0), 122, '47 bits in one DSP48E1, which has 48', 's end');
      const y = 134;
      txt(g, 0, y + 18, add ? 'Partial sums' : 'Differences', 't');
      box(g, px(52), y, 5 * B - 2, 27, '', {rx: 2, fill: 'var(--paper)', stroke: LIGHT, 'stroke-width': 2}); txt(g, px(49.5), y + 18, h2(BigInt.asUintN(5, add ? (p >> 47n) + (a >> 47n) : (p >> 47n) - (a >> 47n))), 'm mid');
      box(g, px(47), y, 47 * B, 27, '', {rx: 2, fill: 'var(--paper)', stroke: DEEP, 'stroke-width': 2}); txt(g, px(23.5), y + 18, h12(lo & M47), 'm mid');
      box(g, px(47) + 4, y + 36, 178, 25, '', {rx: 12, fill: INK}); txt(g, px(47) + 93, y + 53, `bit 47 = ${carry}: a ${add ? 'carry' : 'borrow'}`, 'mid', {style: 'fill:var(--paper);font-size:12px;font-weight:620'});
      el('path', {d: `M${px(47) + 4} ${y + 49}H${px(49.5)}V${y + 84}`, fill: 'none', stroke: INK, 'stroke-width': 1.8, 'marker-end': 'url(#fq-ink)'}, g);
      txt(g, 0, 238, 'Result', 't');
      box(g, px(52), 220, 5 * B - 2, 27, '', {rx: 2, fill: LIGHT}); txt(g, px(49.5), 238, h2(hi), 'm mid');
      box(g, px(47), 220, 47 * B, 27, '', {rx: 2, fill: DEEP}); txt(g, px(23.5), 238, h12(lo & M47), 'm mid wt');
      txt(g, 0, 288, 'Fast clocks', 't');
      [['1  add 5 bits, hold 47', 0], ['2  add 47 bits in the DSP', 1], ['3  apply bit 47', 2]].forEach(([s, i]) => { box(g, X + i * 246, 270, 242, 27, '', {rx: 2, fill: PALE}); txt(g, X + i * 246 + 121, 288, s, 's mid'); });
    }
    arrows(svg, 'fq');
    choose(all('[data-sum]'), b => draw(b.dataset.sum));
    draw('sub');
  })();

  // ================================================================== Figure 11
  (function root() {
    const N = 3000, rows = [];
    let q = 0, r = 0, s = 0;
    for (let i = 5; i >= 0; i--) {
      const g = N >> (2 * i) & 3, trial = 4 * r + g - (4 * q + 1), next = s >= 0 ? 4 * s + g - (4 * q + 1) : 4 * s + g + (4 * q + 3), b = next >= 0 ? 1 : 0;
      if (b !== (trial >= 0 ? 1 : 0)) throw new Error('figure 11: the two recurrences differ');
      const was = s; r = b ? trial : 4 * r + g; s = next; q = 2 * q + b;
      rows.push([String(6 - i), String(g), was < 0 ? '+ (4q + 3)' : '− (4q + 1)', String(s), b ? String(r) : `${s} + ${2 * q + 1} = ${r}`, String(b), String(q)]);
    }
    if (q * q + r !== N || r > 2 * q) throw new Error('figure 11: wrong root');
    const sg = v => v.replace('-', '−');
    table($('root-table'), ['Step', 'Next 2 bits, g', 'Correction', 'Kept, s', 'Remainder, r', 'Root bit', 'Root, q'], rows.map(a => a.map(sg)));
  })();

  // ================================================================== Figure 12
  (function frame() {
    const svg = $('f-frame');
    arrows(svg, 'fi');
    const st = (x, y, w, s, cls) => { const r = box(svg, x, y, w, 34, 'blk', {rx: 17}); if (cls) r.setAttribute('style', cls); return txt(svg, x + w / 2, y + 21.5, s, 't mid'); };
    const go = (d, on) => el('path', {d, fill: 'none', stroke: on ? DEEP : 'var(--grey-7)', 'stroke-width': on ? 2.2 : 1.5, 'stroke-dasharray': on ? undefined : '4 4', 'marker-end': `url(#fi${on ? '-on' : ''})`}, svg);
    st(0, 108, 84, 'IDLE', `fill:${PALE};stroke:${DEEP}`); st(138, 108, 88, 'ISSUE', `fill:${PALE};stroke:${DEEP}`);
    go('M84 125H136', true);
    st(300, 18, 110, 'STREAM', `fill:${PALE};stroke:${DEEP}`); txt(svg, 422, 40, 'reached, so the model moves', 's');
    st(300, 62, 110, '11 others', `fill:var(--paper)`); txt(svg, 422, 84, 'the newer execution units', 's');
    go('M226 120C262 120 262 35 298 35', true); go('M226 123C262 123 262 79 298 79', true);
    ['ALU', 'LOAD', 'STORE', 'CUSTOM'].forEach((s, i) => {
      const x = 300 + 94 * (i % 2), y = 130 + 42 * (i >> 1), t = st(x, y, 84, s, 'fill:var(--grey-1);stroke:var(--grey-7);stroke-dasharray:4 4');
      t.style.fill = 'var(--dim-2)'; el('path', {d: `M${x + 10} ${y + 28}L${x + 74} ${y + 6}`, stroke: INK, 'stroke-width': 1.6}, svg);
    });
    go('M226 128C262 128 262 168 292 168', false);
    txt(svg, 300, 230, 'never entered after reset', 's');
    box(svg, 500, 130, 100, 76, 'blk', {rx: 3, style: 'fill:var(--grey-1);stroke-dasharray:4 4'}); txt(svg, 550, 163, 'operand', 's g mid'); txt(svg, 550, 180, 'frame', 's g mid'); go('M480 168H498', false);
    txt(svg, 500, 230, 'never started', 's');
  })();
})();
