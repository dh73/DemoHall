/* Figures 1 to 6. Structure and clock numbers follow the RTL in project/fit and board/arty_fit_soc.sv.
   Figure 4 draws the output of issue-model.js. Figures 7 to 12 are in proofs.js. */
(function () {
  'use strict';
  const {$, all, num, el, node, choose} = window.UI, M = window.IssueModel;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const txt = (svg, x, y, s, cls, more) => el('text', Object.assign({x, y, class: cls || 's'}, more), svg, s);
  const box = (svg, x, y, w, h, cls, more) => el('rect', Object.assign({x, y, width: w, height: h, class: cls}, more), svg);
  function arrows(svg, id) {
    const d = el('defs', {}, svg);
    [['', 'var(--ink-3)'], ['-on', 'var(--accent)'], ['-ink', 'var(--ink)']].forEach(([k, c]) => {
      const m = el('marker', {id: id + k, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto'}, d);
      el('path', {d: 'M0 .6 7.6 4 0 7.4z', fill: c}, m);
    });
  }

  window.FIG = {calm, txt, box, arrows, seen};

  // ================================================================== Figure 1
  (function machine() {
    const svg = $('f-machine');
    arrows(svg, 'fm');
    const A = 'fp i8 pair', VM = 'load store';
    const wire = (d, on, cls) => el('path', {d, class: 'wire ' + (cls || ''), 'data-on': on, 'marker-end': 'url(#fm)'}, svg);
    const plain = (d, on, cls) => el('path', {d, class: 'wire ' + (cls || ''), 'data-on': on}, svg);
    const blk = (x, y, w, h, on, cls) => box(svg, x, y, w, h, 'blk ' + (cls || ''), {'data-on': on, rx: 3});
    const dsps = (x, y, n, on, s) => { for (let i = 0; i < n; i++) box(svg, x + i * (s + 3), y, s, s, 'dsp', {'data-on': on, rx: 1}); };

    // program memory and scalar pipeline
    blk(14, 44, 128, 56, ''); txt(svg, 22, 68, 'Program memory', 't'); txt(svg, 22, 85, '16 KiB, 64-bit fetch', 's g');
    wire('M142 72H166');
    txt(svg, 168, 32, 'Scalar core, RV32IMC', 't');
    [['F', 'fetch'], ['A', 'align'], ['D', 'decode', 'sload'], ['E', 'execute', A + ' load store mc proof'], ['M', 'memory', 'sload'], ['W', 'write', 'sload']].forEach(([a, b, on], i) => {
      blk(168 + 62 * i, 44, 62, 56, on);
      txt(svg, 199 + 62 * i, 67, a, 't mid'); txt(svg, 199 + 62 * i, 83, b, 's g mid');
    });
    dsps(368, 88, 4, '', 6);
    // queue, next, slots
    wire('M385 100V118H566V72H592', A + ' load store mc');
    txt(svg, 594, 32, 'Command queue', 't');
    for (let i = 0; i < 4; i++) blk(594 + 33 * i, 54, 33, 36, A + ' load store mc');
    wire('M726 72H752', A + ' load store mc');
    blk(754, 54, 62, 36, A + ' load store mc'); txt(svg, 785, 76, 'decoded', 's mid');
    plain('M816 72H844', A + ' ' + VM); wire('M844 72V50H874', A); wire('M844 72V94H874', VM);
    blk(876, 32, 144, 36, A); txt(svg, 948, 55, 'Arithmetic slot', 't mid');
    blk(876, 76, 144, 36, VM); txt(svg, 948, 99, 'Memory slot', 't mid');
    wire('M1020 50H1058', A); wire('M1020 94H1058', VM);
    blk(1060, 32, 160, 80, A + ' load store'); txt(svg, 1072, 54, 'Row check', 't'); txt(svg, 1072, 73, 'rows in flight', 's g'); txt(svg, 1072, 90, 'one write slot', 's g');
    // row addresses
    wire('M1140 112V140H612V174', A + ' load store', 'ctl');
    wire('M612 140H188C188 134 180 134 180 140H60V202', VM, 'ctl');
    txt(svg, 1130, 134, 'row address', 's g end');

    // data memory, rotator
    wire('M447 100V124H184V202', 'sload');
    txt(svg, 200, 119, '32-bit scalar port', 's g');
    txt(svg, 20, 360, 'Data memory, 32 KiB', 't'); txt(svg, 20, 377, '16 banks × 2 bytes, 2 ports', 's g');
    box(svg, 14, 204, 188, 136, 'frame', {rx: 4});
    for (let i = 0; i < 16; i++) box(svg, 20 + 11 * i, 212, 11, 120, 'cell', {'data-on': 'load store' + (i === 14 ? ' sload' : '') + (i === 15 ? ' sload' : '')});
    plain('M202 272H232', VM);
    box(svg, 232, 204, 60, 136, 'blk', {'data-on': VM, rx: 3});
    for (let i = 0; i < 5; i++) { const x = 239 + 11.5 * i; plain(`M${x} 214V316`, VM); txt(svg, x, 332, String(1 << i), 'm mid', {style: 'font-size:9px'}); }
    txt(svg, 262, 360, 'Byte', 't mid'); txt(svg, 262, 376, 'rotator', 't mid');
    // store data
    wire('M690 178V158H618C618 152 606 152 606 158H262V202', 'store');
    txt(svg, 274, 152, 'store data', 's g');

    // register file: 3 copies x 2 halves x 8 columns
    box(svg, 340, 176, 320, 246, 'frame', {rx: 4});
    txt(svg, 448, 194, 'even rows', 's g mid'); txt(svg, 584, 194, 'odd rows', 's g mid');
    ['port 0', 'port 1', 'port 2'].forEach((p, k) => {
      const y = 204 + 64 * k, on = A + (k === 2 ? ' store' : '');
      txt(svg, 348, y + 28, p, 's');
      for (let i = 0; i < 8; i++) { box(svg, 388 + 15 * i, y, 15, 46, 'cell', {'data-on': on}); box(svg, 524 + 15 * i, y, 15, 46, 'cell alt', {'data-on': 'pair'}); }
      wire(`M644 ${y + 23}H682`, on);
    });
    txt(svg, 350, 412, 'Vector registers, 32 × 2,048 bits, three copies', 't');
    box(svg, 684, 180, 12, 222, 'blk', {'data-on': A + ' store proof', rx: 2});
    txt(svg, 704, 194, 'operands', 's g');

    // arithmetic
    plain('M696 291H738', A);
    wire('M738 291V229H768', 'i8 pair'); wire('M738 291V309H768', 'fp'); wire('M738 291V389H768', 'pair');
    txt(svg, 770, 194, 'Integer slices, 200 MHz', 't'); txt(svg, 1166, 194, 'ALU writes t + 4; multiply, shift t + 7', 's g end');
    txt(svg, 770, 276, 'FP32 multiply-add, 200 MHz', 't');
    txt(svg, 770, 358, 'INT32 odd-row lanes, 100 MHz', 't');
    for (let i = 0; i < 4; i++) {
      blk(770 + 96 * i, 204, 90, 48, 'i8 pair proof'); dsps(780 + 96 * i, 219, 4, 'i8 pair proof', 15);
      blk(770 + 96 * i, 285, 90, 48, 'fp'); dsps(789 + 96 * i, 300, 2, 'fp', 15); dsps(825 + 96 * i, 300, 1, 'fp proof', 15);
    }
    for (let i = 0; i < 8; i++) { blk(770 + 48 * i, 367, 42, 44, 'pair'); dsps(774 + 48 * i, 384, 3, 'pair', 9); }
    wire('M1148 229H1176', 'i8 pair'); wire('M1148 309H1176', 'fp'); wire('M1148 389H1176', 'pair');
    box(svg, 1178, 180, 12, 242, 'blk', {'data-on': A, rx: 2});
    txt(svg, 1196, 194, 'results', 's g');
    // write port
    wire('M1184 422V470H500V424', A);
    wire('M292 272H316V470H500V424', 'load');
    plain('M500 470V426', A + ' load');
    el('circle', {cx: 500, cy: 470, r: 6, class: 'blk', 'data-on': A + ' load'}, svg);
    txt(svg, 634, 490, 'Write slot: one 256-bit row per clock, or one pair', 't');
    wire('M690 470V404', 'fp i8 load', 'ctl');
    txt(svg, 700, 450, 'forward to port 2', 's g');
    // engines
    blk(340, 520, 250, 56, ''); txt(svg, 352, 543, 'Serial engine', 't'); txt(svg, 352, 561, 'moves, counts, reductions', 's g');
    blk(640, 520, 508, 56, 'mc'); txt(svg, 652, 543, 'Microcode engine', 't'); txt(svg, 652, 561, '5,443 words, for all other vector and FP instructions', 's g'); dsps(1064, 541, 4, 'mc', 15);
    wire('M380 520V476C386 476 386 464 380 464V424', '');
    wire('M640 548H616V476C622 476 622 464 616 464V424', 'mc');
    txt(svg, 20, 536, '60 DSP48E1', 't'); txt(svg, 20, 554, '16 integer slices, 12 FP32, 24 odd-row lanes,', 's g'); txt(svg, 20, 571, '4 scalar core, 4 microcode engine', 's g');

    // clock badges
    const badge = (x, y, map) => { const g = el('g', {class: 'badge'}, svg), w = 54; box(g, x - w / 2, y - 10, w, 20, '', {rx: 10}); const t = txt(g, x, y + 4, '', ''); return op => { const s = map[op]; g.style.display = s ? '' : 'none'; t.textContent = s || ''; }; };
    const badges = [badge(948, 20, {fp: 't', i8: 't', pair: 't'}), badge(948, 124, {load: 't', store: 't'}), badge(728, 214, {fp: 't + 2', i8: 't + 2', pair: 't + 2', store: 't + 2'}),
      badge(536, 452, {fp: 't + 12', i8: 't + 7', pair: 't + 7', load: 't + 4'}), badge(108, 190, {store: 't + 2'})];

    // Parts with an equality proof, tagged with the number of the figure that explains it.
    const tags = [[7, 1147, 252, 'Folded integer slices'], [8, 690, 168, 'Operand registers shared with the FP32 units'], [9, 385, 44, 'Shifter and carry-less multiply'], [10, 1147, 333, 'FP32 52-bit sum']].map(([n, x, y, s]) => {
      const a = el('a', {href: '#fig-' + {7: 'contract', 8: 'shared', 9: 'clmul', 10: 'sum'}[n], class: 'tag', 'aria-label': `${s}, proof in figure ${n}`}, svg);
      box(a, x - 13, y - 10, 26, 19, '', {rx: 5}); txt(a, x, y + 4, '=' + n, 'm mid'); el('title', {}, a, `${s}: proof in figure ${n}`);
      return a;
    });
    const OPS = {
      pair: ['INT32 pair', ['Operation', 'vmacc.vx, 32 bits, two rows'], ['Products per clock', '16'], ['Clocks', 'issue t, operands t + 2, write t + 7'], ['Why it is different', 'Both register halves are read in every clock; a pair uses both rows, a single row only one.']],
      fp: ['FP32 multiply-add', ['Operation', 'vfmacc.vf, one row'], ['Multiply-adds per clock', '8'], ['Clocks', 'issue t, operands t + 2, write t + 12'], ['Why it is different', 'Four units at 200 MHz do eight lanes. They share the operand registers of the integer slices.']],
      i8: ['INT8 multiply-add', ['Operation', 'vmacc.vx, 8 bits, one row'], ['Products per clock', '32'], ['Clocks', 'issue t, operands t + 2, write t + 7'], ['Why it is different', 'The same 16 DSPs as for INT32, split four ways.']],
      load: ['Vector load', ['Operation', 'vle8.v to vle32.v, one row'], ['Bytes per clock', '32, at any byte offset; 16 and 32-bit elements aligned'], ['Clocks', 'write t + 4'], ['Why it is different', 'One access even when the bytes cross a memory row. Loads share the write slot with arithmetic.']],
      store: ['Vector store', ['Operation', 'vse8.v to vse32.v, one row'], ['Bytes per clock', '32, at any byte offset; 16 and 32-bit elements aligned'], ['Clocks', 'data to memory at t + 2'], ['Why it is different', 'Uses no write slot, so it can run beside arithmetic.']],
      sload: ['Scalar load', ['Operation', 'lw, lh, lb'], ['Words per clock', '1'], ['Clocks', 'address sent in D when the base register is ready'], ['Why it is different', 'Memory is read one stage early. Scalar loads wait while a vector load or store is pending.']],
      mc: ['Everything else', ['Operation', 'scalar FP, divide, strided and indexed access'], ['Rate', 'about 220 to 250 cycles per scalar FP operation'], ['Clocks', 'starts when the fast paths are empty'], ['Why it is different', 'Rare instructions share one engine, 11 block RAMs and about 2,000 LUTs, instead of a datapath each.']],
      proof: ['Proved parts', ['Proved equal to a reference', 'Tags =7 to =10 name the figure: folded slices, shared operand registers, scalar shifter and carry-less multiply, FP32 sum'], ['Tested, not proved', 'issue, register file, row pair, memory, engines'], ['Clocks', 'compared at the edge where the result leaves the unit'], ['Why it matters', 'Each tagged part replaced a larger or slower one and returns the same values. Only the FP32 sum takes longer, by one clock.']]
    };
    const buttons = Object.keys(OPS).map(k => { const b = node('button', '', $('ops'), OPS[k][0]); b.type = 'button'; b.dataset.op = k; b.setAttribute('aria-pressed', 'false'); return b; });
    const parts = all('[data-on]', svg);
    function select(op) {
      parts.forEach(p => {
        const on = p.dataset.on.split(' ').includes(op);
        p.classList.toggle('on', on);
        if (p.hasAttribute('marker-end')) p.setAttribute('marker-end', on ? 'url(#fm-on)' : 'url(#fm)');
      });
      badges.forEach(b => b(op));
      svg.classList.toggle('proving', op === 'proof');
      const r = $('op-read'); r.textContent = '';
      OPS[op].slice(1).forEach(([k, v]) => { const d = node('div', '', r); node('dt', '', d, k); node('dd', '', d, v); });
    }
    choose(buttons, b => select(b.dataset.op));
    buttons[0].setAttribute('aria-pressed', 'true');
    select('pair');
    // Links in the proof figures open this figure on the proved parts.
    all('[data-show-proofs]').forEach(a => a.addEventListener('click', () => buttons.find(b => b.dataset.op === 'proof').click()));
  })();

  // ================================================================== Figure 2
  (function pair() {
    const svg = $('f-pair');
    arrows(svg, 'fp');
    const LAT = 7, END = 15, y0 = 62, RH = 36;
    function file(x, name, first, side) {
      txt(svg, x, 18, name, 't');
      const cells = [];
      ['even rows', 'odd rows'].forEach((h, k) => txt(svg, x + 34 + k * 128 + 58, 46, h, 's g mid'));
      for (let a = 0; a < 4; a++) {
        txt(svg, x + 27, y0 + a * RH + 18, String(first / 2 + a), 'm g end');
        for (let k = 0; k < 2; k++) {
          const g = el('g', {}, svg), cx = x + 34 + k * 128, cy = y0 + a * RH;
          const r = box(g, cx, cy, 116, 27, '', {rx: 2, fill: 'var(--panel)', stroke: 'var(--grey-6)'});
          for (let w = 1; w < 8; w++) el('path', {d: `M${cx + 14.5 * w} ${cy + 20}V${cy + 27}`, stroke: 'var(--grey-6)'}, g);
          cells.push({r, t: txt(g, cx + 58, cy + 17, 'row ' + (first + 2 * a + k), 'm mid')});
        }
      }
      txt(svg, x + 27, 46, 'addr', 's g end');
      return cells;
    }
    const src = file(0, 'Source v1', 8), dst = file(616, 'Destination v16', 128);
    const wires = [];
    const wire = (d, w) => { const p = el('path', {d, fill: 'none', 'stroke-width': 2}, svg); wires.push([p, w]); return p; };
    // even half leaves over the top lane, odd half from its own side
    wire('M92 210V232H326V96H344', 'even'); wire('M284 64V196M284 130H310V96H344', 'oddsingle'); wire('M284 64V196M284 178H319C319 171 333 171 333 178H344', 'oddpair');
    const A = box(svg, 346, 62, 190, 68, 'blk', {rx: 3}), B = box(svg, 346, 144, 190, 68, 'blk', {rx: 3});
    txt(svg, 358, 82, '4 folded slices, 200 MHz', 't'); txt(svg, 358, 164, '8 added lanes, 100 MHz', 't');
    const da = [], db = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) da.push(box(svg, 358 + i * 44 + j * 9.5, 100, 8, 14, 'dsp'));
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) db.push(box(svg, 358 + i * 22 + j * 6.2, 182, 5, 14, 'dsp'));
    wire('M536 96H560V232H708V210', 'even2'); wire('M536 178H572V222H836V210', 'oddpair2'); wire('M536 84H572V222H836V210', 'oddsingle2');
    // timeline
    const X = 96, CW = 50, ty = 296;
    txt(svg, 0, ty - 26, 'Clocks after the first issue', 't');
    ['read', 'write'].forEach((s, k) => txt(svg, 0, ty + 20 + k * 38, s, 's'));
    for (let c = 0; c <= END; c++) txt(svg, X + c * CW + CW / 2, ty - 4, String(c), 'm g mid');
    const cellsT = [];
    for (let k = 0; k < 2; k++) for (let c = 0; c <= END; c++) {
      const r = box(svg, X + c * CW + 1, ty + 4 + k * 38, CW - 2, 28, 'lane'), t = txt(svg, X + c * CW + CW / 2, ty + 22 + k * 38, '', 'm mid');
      const h = box(svg, X + c * CW, ty - 16, CW, 92, 'hit'); h.addEventListener('click', () => { stop(); set(c); });
      cellsT.push({k, c, r, t});
    }
    const cur = box(svg, 0, ty - 18, CW, 94, 'win', {rx: 3, 'pointer-events': 'none'});
    const total = txt(svg, X, ty + 104, '', 't'), total2 = txt(svg, X, ty + 122, '', 's g');
    let on = true, now = 3, timer = 0;
    const rowsAt = (c) => { const n = on ? 4 : 8; return c < 0 || c >= n ? [] : on ? [2 * c, 2 * c + 1] : [c]; };
    function paint() {
      const rd = rowsAt(now), wr = rowsAt(now - LAT);
      src.forEach((o, i) => { const hit = rd.includes(i); o.r.setAttribute('fill', hit ? (i & 1 ? 'var(--accent-4)' : 'var(--accent)') : 'var(--panel)'); o.t.style.fill = hit && !(i & 1) ? 'var(--paper)' : ''; });
      dst.forEach((o, i) => {
        const hit = wr.includes(i), done = !hit && i < (on ? 2 : 1) * Math.max(0, now - LAT);
        o.r.setAttribute('fill', hit ? (i & 1 ? 'var(--accent-4)' : 'var(--accent)') : done ? 'var(--wash-4)' : 'var(--panel)');
        o.r.setAttribute('stroke', rd.includes(i) ? 'var(--ink)' : 'var(--grey-6)'); o.r.setAttribute('stroke-width', rd.includes(i) ? 2 : 1);
        o.t.style.fill = hit && !(i & 1) ? 'var(--paper)' : '';
      });
      const lit = {even: rd.some(i => !(i & 1)), oddsingle: !on && rd.some(i => i & 1), oddpair: on && rd.length > 0, even2: wr.length > 0 && (on || !(wr[0] & 1)), oddpair2: on && wr.length > 0, oddsingle2: !on && wr.some(i => i & 1)};
      wires.forEach(([p, w]) => {
        const a = lit[w], odd = w.startsWith('odd');
        p.setAttribute('stroke', a ? (odd ? 'var(--accent-5)' : 'var(--accent)') : 'var(--grey-6)'); p.setAttribute('marker-end', a ? 'url(#fp-on)' : 'url(#fp)');
        p.style.display = (w.startsWith('oddsingle') && on) || (w.startsWith('oddpair') && !on) ? 'none' : '';
      });
      const busy = now >= 0 && rowsAt(now).length > 0 || rowsAt(now - 2).length > 0;
      da.forEach(d => d.setAttribute('class', 'dsp' + (busy ? ' hot' : ''))); db.forEach(d => d.setAttribute('class', 'dsp' + (busy && on ? ' hot' : '')));
      B.setAttribute('opacity', on ? 1 : .45);
      cellsT.forEach(o => {
        const r = rowsAt(o.k ? o.c - LAT : o.c), base = o.k ? 128 : 8;
        o.r.style.fill = r.length ? (on || !(r[0] & 1) ? 'var(--accent)' : 'var(--accent-4)') : 'var(--panel)';
        o.t.textContent = r.map(i => base + i).join('–'); o.t.style.fontSize = o.t.textContent.length > 5 ? '9.5px' : '';   // three-digit pairs fit the 48-unit cell
        o.t.style.fill = r.length && (on || !(r[0] & 1)) ? 'var(--paper)' : 'var(--ink)';
      });
      cur.setAttribute('x', X + now * CW);
      total.textContent = on ? '64 products: 4 read clocks, last write at clock 10' : '64 products: 8 read clocks, last write at clock 14';
      total2.textContent = on ? 'Both block RAM halves deliver a row in every read. Outlined in v16: the addends, read at the same time.' : 'Both halves are read, but each read uses one row. Outlined in v16: the addend, read at the same time.';
      $('pair-t').value = now; $('pair-now').textContent = 'clock ' + now;
    }
    const set = c => { now = c; paint(); };
    function stop() { clearInterval(timer); timer = 0; $('pair-play').textContent = 'Play'; }
    function play() { if (timer) return; $('pair-play').textContent = 'Pause'; timer = setInterval(() => set((now + 1) % (END + 1)), 620); }
    $('pair-play').addEventListener('click', () => timer ? stop() : play());
    $('pair-t').addEventListener('input', e => { stop(); set(+e.target.value); });
    choose(all('[data-pair]'), b => { on = b.dataset.pair === '1'; paint(); });
    paint();
    seen(svg, play, stop);
  })();
  function seen(svg, play, stop) {
    if (calm || !('IntersectionObserver' in window)) return;
    let first = true;
    new IntersectionObserver(es => { const v = es[es.length - 1].isIntersecting; if (!v) stop(); else if (first) { first = false; play(); } }, {threshold: .45}).observe(svg);
  }

  // ================================================================== Figure 3
  (function fold() {
    const svg = $('f-fold'), X = 176, F = 33.2, N = 21, x = f => X + f * F;
    const Y = [58, 92, 136, 174, 222, 264, 302, 350, 388], H = 25;
    for (let f = 0; f <= N; f++) el('path', {d: `M${x(f)} 40V424`, class: 'grid' + (f % 2 ? '' : ' core')}, svg);
    for (let f = 0; f <= N; f += 1) txt(svg, x(f), 34, 'F' + f, 'm g mid', {style: 'font-size:10px'});
    [[0, 't + 2'], [4, 't + 4'], [10, 't + 7'], [20, 't + 12']].forEach(([f, s]) => { el('path', {d: `M${x(f)} 40V424`, stroke: 'var(--accent)', 'stroke-width': 1.6}, svg); txt(svg, x(f), 13, s, 'm mid', {style: 'fill:var(--accent);font-weight:700'}); });
    const label = (i, a, b) => { txt(svg, 0, Y[i] + (b ? 10 : 17), a, 't'); if (b) txt(svg, 0, Y[i] + 25, b, 's g'); };
    const clk = (y, half) => { let d = `M${x(0)} ${y}`, up = true; for (let f = 0; f < N; f += half) { d += `H${x(Math.min(N, f + half))}`; if (f + half < N) d += `V${up ? y + 18 : y}`; up = !up; } el('path', {d, class: 'ck'}, svg); };
    label(0, 'Core clock, 100 MHz'); label(1, 'Fast clock, 200 MHz');
    clk(Y[0], 1); clk(Y[1], .5);
    const bus = (i, f, n, s, shade) => {
      if (x(f) >= x(N)) return;
      const a = x(f) + 1, b = Math.min(x(f + n), x(N)) - 1, y = Y[i], k = 4;
      el('path', {d: `M${a} ${y + H / 2}L${a + k} ${y}H${b - k}L${b} ${y + H / 2}L${b - k} ${y + H}H${a + k}Z`, class: ['v1', 'v2', 'v3'][shade]}, svg);
      if (s && b - a > 22) txt(svg, (a + b) / 2, y + 16.5, s, 'mid' + (shade ? '' : ' wt'), {style: 'font-size:10.5px;font-weight:600'});
    };
    label(2, 'Operand row', '8 lanes of 32 bits'); label(3, 'Slice input', 'even, then odd lanes'); label(4, 'ALU result', '8 lanes');
    label(5, 'Slice product', 'even, then odd lanes'); label(6, 'Product or shift', '8 lanes'); label(7, 'FP32 unit output', 'even, then odd lanes'); label(8, 'FP32 result', '8 lanes');
    for (let r = 0; r < 11; r++) {
      const o = 2 * r, s = r === 0 ? 0 : r === 1 ? 1 : 2, e = r < 2;
      bus(2, o, 2, e ? 'lanes 0–7' : '', s);
      bus(3, 1 + o, 1, e ? 'even' : '', s); bus(3, 2 + o, 1, e ? 'odd' : '', s);
      bus(4, 4 + o, 2, e ? '0–7' : '', s);
      bus(5, 7 + o, 1, e ? 'even' : '', s); bus(5, 8 + o, 1, e ? 'odd' : '', s);
      bus(6, 10 + o, 2, e ? 'lanes 0–7' : '', s);
      bus(7, 18 + o, 1, e ? 'even' : '', s); bus(7, 19 + o, 1, e ? 'odd' : '', s);
      bus(8, 20 + o, 2, '', s);
    }
    txt(svg, X, 448, 'Eight unfolded lanes at 100 MHz would also deliver ALU results at F4, and products and shifts at F10.', 's');
  })();

  // ================================================================== Figure 4
  (function issue() {
    const v = M.vec, rep = (n, f) => [].concat(...Array.from({length: n}, (_, i) => f(i)));
    const S = n => Array.from({length: n}, () => M.scalar()), L = n => Array.from({length: n}, () => M.sload());
    const ld = (vd, m) => v('load', {vd, sew: 32, vl: 64 * m}), st = (vd, m) => v('store', {vd, sew: 32, vl: 64 * m});
    const fma = (vd, vs2) => v('fp', {vd, vs2, acc: true, vl: 64}), mac = (vd, vs2) => v('mul', {vd, vs2, acc: true, sew: 32, vl: 64});
    // Instruction sequences of the measured kernels: SAXPY 1,024 (m1), 16 x 64 x 64 INT32 update, FP32 wave.
    const saxpy = () => [].concat(L(1), S(1), rep(16, () => [].concat(S(1), [ld(1, 1), ld(2, 1), fma(2, 1), st(2, 1)], S(5))));
    function gemm() {
      const macs = src => rep(16, r => [M.sload(), mac(16 + r, src)]).concat(S(1));
      return [].concat(S(3), rep(16, r => [ld(16 + r, 1), M.scalar()]), [ld(0, 1)], S(2), rep(31, () => [].concat([ld(1, 1)], S(1), macs(0), [ld(0, 1)], S(1), macs(1), S(2))),
        [ld(1, 1)], macs(0), macs(1), S(1), rep(16, r => [st(16 + r, 1), M.scalar()]));
    }
    function wave(outer, inner) {
      return S(8).concat(rep(outer, () => [].concat(S(1), rep(6, j => [ld(8 + 4 * j, 4)]), S(2), rep(inner, () => rep(2, h => {
        const src = h ? 8 : 20, dst = h ? 20 : 8;
        return rep(12, k => rep(3, r => [].concat(L(4), rep(4, i => [fma(dst + r * 4 + i, src + k)]))));
      }).concat(S(2))), S(1), rep(6, j => [st(8 + 4 * j, 4)]), S(2))));
    }
    const CASES = {
      saxpy: {runs: [['One slot, no forwarding', saxpy, {slots: 1, forward: false}, 607, 'simulation'], ['Two slots, port 2 forwarding', saxpy, {}, 463, 'simulation']], start: 8, win: 64,
        note: 'Each vector needs two loads, one multiply-add and one store. With two slots the second load overlaps the multiply-add, and the store takes each sum in the clock it is written.'},
      gemm: {runs: [['One INT32 row per clock', gemm, {pairs: false}, 9663, 'simulation'], ['INT32 row pair', gemm, {}, 5567, 'simulation']], start: 160, win: 256,
        note: 'Each loaded register of 64 words feeds 16 multiply-adds. One row per clock needs 128 clocks for them, a pair 64. The loads between them still take their own write slots.'},
      wave: {runs: [['State reloaded every two steps', () => wave(16, 1), {}, 43192, 'board'], ['State kept in registers', () => wave(1, 16), {}, 37281, 'board']], start: 2256, win: 768,
        note: 'The same hardware, two programs. The first stores and reloads 24 registers after every two steps. The second keeps them, and almost every clock issues a multiply-add.'}
    };
    const svg = $('f-issue'), X = 104, slider = $('issue-t');
    const OP = {alu: ['x-op', 'integer add'], mul: ['x-op', 'multiply-add'], fp: ['x-op', 'multiply-add'], load: ['l-op', 'load'], store: ['st-op', 'store']}, WR = {alu: 4, load: 4, mul: 7, fp: 12};
    const WHY = {hazard: 'waits for a result', order: 'waits for program order', slot: 'waits for the write slot', defer: 'waits for an older load', port2: 'waits for port 2'};
    let data, at = 0, WIN = 64, CW = 1;
    const cache = {};
    function run(key) {
      if (cache[key]) return cache[key];
      return (cache[key] = CASES[key].runs.map(([name, make, opt, real, how]) => {
        const r = M.run(make(), Object.assign({trace: true}, opt)), by = new Map();
        r.trace.forEach(e => {
          const put = (lane, t, o) => by.set(lane + ':' + t, o);
          if ('stall' in e) { put('x', e.t, {cls: 'stall', s: 'arithmetic ' + (WHY[e.stall] || 'waits')}); return; }
          const s = OP[e.op][1], w = WR[e.op];
          const what = `${s}, row${e.pair ? 's' : ''} ${e.row}${e.pair ? ' and ' + (e.row + 1) : ''}`;
          put(e.slot, e.t, {cls: OP[e.op][0], s: what + (w ? `, written at ${e.t + w}` : ', to memory'), b: e.beat});
          if (w) put('w', e.t + w, {cls: OP[e.op][0], s: what + ' written', b: e.beat});
        });
        return {name, real, how, cycles: r.cycles, by};
      }));
    }
    const g = el('g', {}, svg);
    function draw() {
      g.textContent = '';
      const max = Math.max(...data.map(r => r.cycles));
      data.forEach((r, k) => {
        const y = 20 + 182 * k;
        txt(g, 0, y - 4, r.name, 't');
        txt(g, 900, y - 4, `${num(r.real)} clocks in ${r.how === 'board' ? 'a board run' : 'RTL simulation'}, ${num(r.cycles)} in this model`, 's g end');
        box(g, 0, y + 5, 900 * r.cycles / max, 6, 'track-b', {rx: 1});
        box(g, 900 * at / max, y + 2, Math.max(4, 900 * WIN / max), 12, 'win', {rx: 2, fill: 'var(--paper)'});
        for (let c = Math.ceil(at / (WIN / 8)) * (WIN / 8); c < at + WIN - WIN / 40; c += WIN / 8) { el('path', {d: `M${X + (c - at) * CW} ${y + 34}V${y + 128}`, class: 'grid core'}, g); txt(g, X + (c - at) * CW, y + 30, num(c), 'm g mid', {style: 'font-size:10px'}); }
        [['x', 'Arithmetic'], ['l', 'Memory'], ['w', 'Register write']].forEach(([lane, s], i) => {
          const ly = y + 38 + 31 * i;
          txt(g, 0, ly + 17, s, 's');
          box(g, X, ly, WIN * CW, 25, 'lane');
          for (let c = at; c < at + WIN; c++) {
            const o = r.by.get(lane + ':' + c), gap = CW > 6 ? .6 : 0, first = c;
            if (!o) continue;
            // Narrow clocks are drawn as one run per kind of operation.
            if (!gap) while (c + 1 < at + WIN && (r.by.get(lane + ':' + (c + 1)) || {}).cls === o.cls) c++;
            const b = box(g, X + (first - at) * CW + gap, ly + 1, CW * (c - first + 1) - 2 * gap, 23, o.cls, {rx: gap ? 1.2 : 0});
            el('title', {}, b, gap ? `clock ${c}: ${o.s}` : `clocks ${num(first)} to ${num(c)}: ${o.s.split(',')[0]}`);
          }
        });
      });
      const y = 356; let kx = 0;
      [['x-op', 'multiply-add'], ['l-op', 'load'], ['st-op', 'store'], ['stall', 'arithmetic waits']].forEach(([c, s]) => { box(g, kx, y - 11, 13, 13, c, {rx: 2}); txt(g, kx + 19, y, s, 's'); kx += 42 + s.length * 6.6; });
      $('issue-now').textContent = num(at);
    }
    function pick(key) {
      data = run(key); at = CASES[key].start; WIN = CASES[key].win; CW = (900 - X) / WIN;
      slider.max = Math.max(...data.map(r => r.cycles)) - WIN; slider.value = at;
      $('issue-note').textContent = CASES[key].note;
      draw();
    }
    slider.addEventListener('input', () => { at = +slider.value; draw(); });
    choose(all('[data-issue]'), b => pick(b.dataset.issue));
    pick('saxpy');
  })();

  // ================================================================== Figure 5
  (function memory() {
    const svg = $('f-mem'), X = 122, CW = 24, g = el('g', {}, svg), cx = c => X + CW * c + CW / 2;
    const mix = j => `color-mix(in srgb,var(--accent-2) ${Math.round(j / .31)}%,var(--accent))`;
    function draw(a) {
      g.textContent = '';
      const r = a & 31, shift = (32 - r) & 31;
      txt(g, 0, 24, 'Bank', 's g');
      for (let b = 0; b < 16; b++) { txt(g, X + 48 * b + 24, 24, String(b), 'm g mid'); if (b) el('path', {d: `M${X + 48 * b} 12V112`, class: 'grid core'}, g); }
      ['Row n', 'Row n + 1'].forEach((s, k) => txt(g, 0, 50 + 34 * k, s, 't'));
      for (let k = 0; k < 2; k++) for (let c = 0; c < 32; c++) {
        const j = k * 32 + c - r, hit = j >= 0 && j < 32;
        box(g, X + CW * c + 1, 34 + 34 * k, CW - 2, 26, '', {rx: 2, fill: hit ? mix(j) : 'var(--grey-3)'});
        if (hit) txt(g, cx(c), 51 + 34 * k, String(j), 'mid', {style: `font-size:11px;font-weight:600;fill:${j < 16 ? 'var(--paper)' : 'var(--ink)'}`});
      }
      txt(g, 0, 122, 'Port', 's g');
      for (let b = 0; b < 16; b++) {
        const split = (r & 1) && (r >> 1) === b;
        if (split) box(g, X + 48 * b + 4, 108, 40, 19, '', {rx: 9, fill: 'var(--ink)'});
        txt(g, X + 48 * b + 24, 122, split ? 'A + B' : 'A', 'm mid', split ? {style: 'fill:var(--paper);font-size:10.5px'} : {});
      }
      // five stages, each a left rotation by 2^i when its bit of (32 - r) is set
      const Y0 = 142, SH = 42;
      let pos = Array.from({length: 32}, (_, j) => (j + r) % 32);
      for (let i = 0; i < 5; i++) {
        const on = shift >> i & 1, y = Y0 + SH * i, next = pos.map(p => on ? (p + (1 << i)) % 32 : p);
        txt(g, 0, y + 26, `Rotate by ${1 << i}`, on ? 't' : 's g'); txt(g, 104, y + 26, on ? 'on' : 'off', 'm end' + (on ? '' : ' g'), on ? {style: 'fill:var(--accent);font-weight:700'} : {});
        if (i) el('path', {d: `M${X} ${y}H${X + 768}`, class: 'grid core'}, g);
        for (let j = 0; j < 32; j++) {
          const p = pos[j], q = next[j], wrap = q < p;
          el('path', {d: `M${cx(p)} ${y}C${cx(p)} ${y + SH * .55} ${cx(q)} ${y + SH * .45} ${cx(q)} ${y + SH}`, fill: 'none', stroke: mix(j), 'stroke-width': wrap ? 1.1 : 2, 'stroke-opacity': wrap ? .7 : 1}, g);
        }
        pos = next;
      }
      txt(g, 0, Y0 + 5 * SH + 24, 'Register row', 't');
      for (let c = 0; c < 32; c++) { const j = pos.indexOf(c); box(g, X + CW * c + 1, Y0 + 5 * SH + 6, CW - 2, 26, '', {rx: 2, fill: mix(j)}); txt(g, cx(c), Y0 + 5 * SH + 23, String(j), 'mid', {style: `font-size:11px;font-weight:600;fill:${j < 16 ? 'var(--paper)' : 'var(--ink)'}`}); }
      txt(g, X, Y0 + 5 * SH + 52, 'byte 0', 's g'); txt(g, X + 768, Y0 + 5 * SH + 52, 'byte 31', 's g end');
      $('addr-now').textContent = '32n + ' + r;
      $('addr-note').textContent = r === 0 ? 'Aligned: one row, no rotation.' : `Bytes 0 to ${31 - r} come from row n, bytes ${32 - r} to 31 from row n + 1.` + (r & 1 ? ` Bank ${r >> 1} holds bytes from both rows, so it uses both ports.` : ' Every bank reads one row, so port A is enough.');
    }
    $('addr').addEventListener('input', e => draw(+e.target.value));
    draw(13);
  })();

  // ================================================================== Figure 6
  (function multiply() {
    const svg = $('f-mul'), g = el('g', {}, svg), X = 150, BW = 11.2, bit = b => X + BW * (64 - b);
    const C = ['var(--accent)', 'var(--accent-5)', 'var(--ink-2)', 'var(--accent-3)'];
    const CASE = {
      8: {parts: ['b3', 'b2', 'b1', 'b0'], title: 'Four INT8 products per slice and fast clock', rows: [['DSP 0', 'a0 × b0', 16, 0], ['DSP 1', 'a1 × b1', 32, 16], ['DSP 2', 'a2 × b2', 48, 32], ['DSP 3', 'a3 × b3', 64, 48]], out: [['product 3', 64, 48], ['product 2', 48, 32], ['product 1', 32, 16], ['product 0', 16, 0]],
        foot: 'Four slices, two fast clocks: 4 × 4 × 2 = 32 products per core clock.'},
      16: {parts: ['h1', 'h0'], title: 'Two INT16 products per slice and fast clock', rows: [['DSP 0', 'a0 × b0', 32, 0], ['DSP 1', 'a1 × b1', 64, 32], ['DSP 2', '', 0, 0], ['DSP 3', '', 0, 0]], out: [['product 1', 64, 32], ['product 0', 32, 0]],
        foot: 'Four slices, two fast clocks: 2 × 4 × 2 = 16 products per core clock.'},
      32: {parts: ['high', 'low'], title: 'One INT32 product per slice and fast clock', rows: [['DSP 0', 'low × low (+ addend)', 32, 0], ['DSP 3', 'low × high, into DSP 2', 48, 16, true], ['DSP 2', 'high × low + low × high, 33 bits', 49, 16], ['DSP 1', 'high × high', 64, 32]], out: [['high word', 64, 32], ['low word', 32, 0]],
        foot: 'Sum = DSP 0 + DSP 2 + DSP 1; DSP 3 reaches the sum only through DSP 2.\nFour slices, two fast clocks: 1 × 4 × 2 = 8 products per core clock. The added odd-row lanes omit DSP 1 and keep the low word.'}
    };
    function draw(w) {
      const c = CASE[w]; g.textContent = '';
      txt(g, 0, 18, c.title, 't');
      const n = c.parts.length, span = 64 * BW / 2 - 12;
      ['a', 'b'].forEach((op, k) => { txt(g, X + k * (span + 24) - 8, 54, op, 't end'); c.parts.forEach((s, i) => { box(g, X + k * (span + 24) + i * span / n, 36, span / n - 2, 27, '', {rx: 2, fill: 'var(--grey-4)'}); txt(g, X + k * (span + 24) + (i + .5) * span / n, 54, w === 32 || w === 16 ? (w === 16 ? op + (n - 1 - i) : s) : op + (n - 1 - i), 's mid'); }); });
      [64, 48, 32, 16, 0].forEach(b => { el('path', {d: `M${bit(b)} 98V318`, class: 'grid core'}, g); txt(g, bit(b), 92, 'bit ' + (b === 64 ? 63 : b), 'm g ' + (b === 64 ? '' : b === 0 ? 'end' : 'mid')); });
      c.rows.forEach(([d, s, hi, lo, feed], i) => {
        const y = 106 + 38 * i;
        txt(g, 0, y + 19, d, 't');
        if (!hi) { box(g, X, y, 64 * BW, 28, 'lane', {rx: 2}); txt(g, X + 32 * BW, y + 19, 'idle', 's g mid'); return; }
        box(g, bit(hi), y, BW * (hi - lo) - 1.5, 28, '', feed ? {rx: 2, fill: 'var(--paper)', stroke: C[i], 'stroke-width': 1.5, 'stroke-dasharray': '4 3'} : {rx: 2, fill: C[i]});
        txt(g, bit((hi + lo) / 2), y + 19, s, 's mid' + (feed || i === 1 || i === 3 ? '' : ' wt'));
      });
      el('path', {d: `M${X} 264H${X + 64 * BW}`, class: 'axis'}, g);
      txt(g, 0, 290, w === 32 ? 'Sum' : 'Result', 't');
      c.out.forEach(([s, hi, lo]) => { box(g, bit(hi), 272, BW * (hi - lo) - 1.5, 28, '', {rx: 2, fill: 'var(--paper)', stroke: 'var(--ink)', 'stroke-width': 1.3}); txt(g, bit((hi + lo) / 2), 291, s, 's mid'); });
      c.foot.split('\n').forEach((l, k) => txt(g, 0, 350 + 17 * k, l, 's'));
    }
    choose(all('[data-sew]'), b => draw(+b.dataset.sew));
    draw(32);
  })();
})();
