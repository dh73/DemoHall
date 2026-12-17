/* Four designs built for the XC7A35T, 8 October to 15 December 2026.
   Map: whole-chip LUTs against worst setup slack. Timeline: when each build ran.
   Numbers come from the candidate ledger (S130 to S1019) and the fit-core route records. */
(function () {
  'use strict';
  const {$, all, num, el, node, choose} = window.UI;
  const CHIP = 20800;
  // f: design, id: build, d: date, lut: whole-chip LUTs, s: worst setup slack (ns), r: routed (else synthesis estimate)
  const B = [
    {f: 'full', id: 'Premier, VLEN 4096', d: '11-17', lut: 1070574, s: -1182.39, off: true},
    {f: 'full', id: 'Vivado, VLEN 512', d: '12-06', lut: 296030, s: -65.987, off: true},
    {f: 'full', id: 'Vivado, VLEN 512, two lanes', d: '12-07', lut: 225493, off: true},
    {f: 'worker', id: 'S130', d: '10-25', lut: 21416, s: -4.743}, {f: 'worker', id: 'S200', d: '10-25', lut: 23160, s: -4.805},
    {f: 'worker', id: 'S285', d: '10-25', lut: 22539, s: -4.790}, {f: 'worker', id: 'S345', d: '10-25', lut: 21161, s: -4.522},
    {f: 'worker', id: 'S384', d: '10-25', lut: 21172, s: -4.522}, {f: 'worker', id: 'S441', d: '10-25', lut: 20786, s: -4.603},
    {f: 'worker', id: 'S443', d: '10-25', lut: 20558, s: -4.493, r: true},
    {f: 'bank', id: 'S696, trimmed', d: '10-28', lut: 28303, s: -10.827}, {f: 'bank', id: 'S696', d: '10-28', lut: 26842, s: -10.109},
    {f: 'bank', id: 'S720, rechecked at S741', d: '10-29', lut: 28910, s: -19.696}, {f: 'bank', id: 'S750', d: '10-29', lut: 27925, s: -10.909},
    {f: 'bank', id: 'S766', d: '10-29', lut: 25188, s: -9.905},
    {f: 'fit', id: 'route 1', d: '12-07', lut: 15245, s: -1.441, r: true}, {f: 'fit', id: 'route 2', d: '12-07', lut: 17258, s: -1.406, r: true},
    {f: 'fit', id: 'route 3', d: '12-07', lut: 16267, s: -1.275, r: true}, {f: 'fit', id: 'route 4', d: '12-07', lut: 15804, s: 0.144, r: true},
    {f: 'fit', id: 'route 5', d: '12-07', lut: 17201, s: -2.210, r: true}, {f: 'fit', id: 'route 6', d: '12-07', lut: 15211, s: -0.794, r: true},
    {f: 'fit', id: 'route 7', d: '12-07', lut: 14991, s: -0.110, r: true}, {f: 'fit', id: 'route 8', d: '12-07', lut: 19447, s: -0.829, r: true},
    {f: 'fit', id: 'route 9', d: '12-07', lut: 18820, s: -0.029, r: true}, {f: 'fit', id: 'route 10', d: '12-07', lut: 18915, s: -0.076, r: true},
    {f: 'fit', id: 'route 11', d: '12-07', lut: 18595, s: 0.104, r: true}, {f: 'fit', id: 'route 12', d: '12-07', lut: 18268, s: 0.032, r: true},
    {f: 'fit', id: 'S983', d: '12-07', lut: 21010, s: -4.694}, {f: 'fit', id: 'S983, fetch registered', d: '12-07', lut: 21051, s: -3.266},
    {f: 'fit', id: 'S987', d: '12-08', lut: 17373, s: -0.316, r: true}, {f: 'fit', id: 'S991', d: '12-08', lut: 19216, s: -0.307, r: true},
    {f: 'fit', id: 'S992', d: '12-08', lut: 19420, s: -0.111, r: true}, {f: 'fit', id: 'S993', d: '12-08', lut: 19727, s: -0.026, r: true},
    {f: 'fit', id: 'S1019', d: '12-14', lut: 19587, s: 0.019, r: true}];
  const COL = {full: 'var(--ink)', worker: 'var(--ink-2)', bank: 'var(--ink-3)', fit: 'var(--accent)'};
  const NAME = {full: 'Everything in hardware', worker: 'Fast workers, slow CPU', bank: 'Eight register banks', fit: 'Fit first'};
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pct = l => { const v = 100 * l / CHIP; return (v < 200 ? v.toFixed(1) : num(Math.round(v))) + '%'; };
  const day = md => (Date.UTC(2026, +md.slice(0, 2) - 1, +md.slice(3)) - Date.UTC(2026, 9, 8)) / 864e5;
  const dstr = md => +md.slice(3) + ' ' + MON[+md.slice(0, 2) - 1];
  const tip = b => `${NAME[b.f]}, ${b.id}, ${dstr(b.d)}: ${num(b.lut)} LUTs (${pct(b.lut)} of the chip)` +
    (b.s === undefined ? '' : `, ${b.s > 0 ? '+' : '−'}${Math.abs(b.s).toFixed(3)} ns`) + (b.r ? ', routed' : ', synthesis estimate');
  const mark = (b, px, py, G, sz) => {
    const c = COL[b.f], k = sz || 1;
    const m = b.f === 'worker' ? el('rect', {x: px - 5 * k, y: py - 5 * k, width: 10 * k, height: 10 * k, rx: 1.5}, G)
      : b.f === 'bank' ? el('path', {d: `M${px} ${py - 7 * k}L${px + 6.5 * k} ${py + 5 * k}H${px - 6.5 * k}Z`}, G)
      : b.f === 'full' ? el('path', {d: `M${px} ${py - 7 * k}L${px + 7 * k} ${py}L${px} ${py + 7 * k}L${px - 7 * k} ${py}Z`}, G)
      : el('circle', {cx: px, cy: py, r: 5.5 * k}, G);
    m.setAttribute('fill', b.r ? c : 'var(--paper)'); m.setAttribute('stroke', c); m.setAttribute('stroke-width', 1.8);
    return m;
  };

  /* ---- map ---- */
  const svg = $('c-paths'), L = 66, R = 742, T = 34, BOT = 400;
  const g = s => Math.sign(s) * Math.sqrt(Math.abs(s)), YT = g(1), YB = g(-21);
  const x = l => L + (R - L) * (100 * l / CHIP - 65) / 80, y = s => T + (BOT - T) * (YT - g(s)) / (YT - YB);
  const mk = el('marker', {id: 'pa', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 8, markerHeight: 8, orient: 'auto', markerUnits: 'userSpaceOnUse'}, el('defs', {}, svg));
  el('path', {d: 'M0 .6 7.6 4 0 7.4z', fill: 'var(--ink)'}, mk);
  el('rect', {x: L, y: T, width: x(CHIP) - L, height: y(0) - T, fill: 'var(--wash-2)'}, svg);
  el('text', {x: L + 10, y: T + 20, class: 't halo', style: 'fill:var(--accent);stroke:var(--wash-2)'}, svg, 'Within the LUTs, setup slack ≥ 0');
  [70, 80, 90, 100, 110, 120, 130, 140].forEach(p => {
    const px = L + (R - L) * (p - 65) / 80;
    el('path', {d: `M${px} ${T}V${BOT}`, class: 'grid'}, svg);
    el('text', {x: px, y: BOT + 18, class: 's g mid'}, svg, p + '%');
  });
  [1, 0, -1, -2, -5, -10, -20].forEach(s => {
    el('path', {d: `M${L} ${y(s)}H${R}`, class: 'grid'}, svg);
    el('text', {x: L - 8, y: y(s) + 4, class: 's g end'}, svg, s > 0 ? '+' + s : String(s).replace('-', '−'));
  });
  el('path', {d: `M${x(CHIP)} ${T}V${BOT}`, stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4'}, svg);
  el('text', {x: x(CHIP) + 6, y: BOT - 8, class: 's'}, svg, '20,800 LUTs, the whole chip');
  el('path', {d: `M${L} ${y(0)}H${R}`, stroke: 'var(--ink)', 'stroke-width': 1.5}, svg);
  el('text', {x: R - 4, y: y(0) - 7, class: 's end'}, svg, 'setup slack ≥ 0 above this line');
  el('text', {x: L, y: BOT + 40, class: 's g'}, svg, 'LUTs, share of the chip →');
  el('text', {x: 12, y: 14, class: 's g'}, svg, 'worst setup slack, ns');

  const groups = {};
  const grp = f => groups[f] || (groups[f] = el('g', {'data-f': f, class: 'pf'}, svg));
  const wk = B.filter(b => b.f === 'worker');
  el('polyline', {points: wk.map(b => x(b.lut).toFixed(1) + ',' + y(b.s).toFixed(1)).join(' '), fill: 'none', stroke: COL.worker, 'stroke-width': 1.2, 'stroke-opacity': .55, 'stroke-dasharray': '3 3'}, grp('worker'));
  B.filter(b => !b.off).forEach(b => el('title', {}, mark(b, x(b.lut), y(b.s), grp(b.f)), tip(b)));
  const lab = (f, px, py, s, cls) => el('text', {x: px, y: py, class: (cls || 's') + ' halo', style: `fill:${COL[f]}`}, grp(f), s);
  const at = id => B.find(b => b.id === id), P = id => [x(at(id).lut), y(at(id).s)];
  let p;
  p = P('route 1'); lab('fit', p[0] - 9, p[1] + 4, 'route 1', 's end');
  p = P('route 4'); lab('fit', p[0] + 9, p[1] - 6, 'route 4');
  p = P('route 8'); lab('fit', p[0] + 9, p[1] + 14, 'route 8: FP32 units');
  p = P('S1019'); lab('fit', p[0] + 9, p[1] - 6, 'S1019, on the board');
  p = P('S983, fetch registered'); lab('fit', p[0] - 10, p[1] + 4, 'S983: all of RVV 1.0', 's end');
  lab('fit', x(14991) - 30, y(-2.9), 'Fit first', 't');
  p = P('S443'); lab('worker', p[0] - 9, p[1] + 20, 'S443, routed', 's end');
  p = P('S200'); lab('worker', p[0] + 10, p[1] + 4, 'S200');
  lab('worker', x(21500), y(-6.6), 'Fast workers, slow CPU', 't');
  p = P('S720, rechecked at S741'); lab('bank', p[0] - 10, p[1] + 4, 'S720', 's end');
  lab('bank', x(25188) - 14, y(-10.4), 'Eight register banks', 't end');
  lab('bank', x(25188) - 14, y(-10.4) + 16, 'arithmetic tile alone', 's end');
  const F = grp('full');
  el('text', {x: R - 4, y: y(-0.75), class: 't end'}, F, 'Everything in hardware');
  el('text', {x: R - 4, y: y(-0.75) + 16, class: 's end'}, F, '1,084% to 5,147% of the LUTs');
  el('path', {d: `M${R - 150} ${y(-1.9)}L${R - 3} ${y(-3.4)}`, stroke: COL.full, 'stroke-width': 2, 'marker-end': 'url(#pa)'}, F);
  el('text', {x: R - 150, y: y(-1.9) + 22, class: 's g'}, F, 'off the map');

  /* ---- timeline ---- */
  const tv = $('c-time'), TL = 186, TR = 1226, DAYS = 69, dx = d => TL + (TR - TL) * (d + .5) / DAYS;
  const ROWS = ['full', 'worker', 'bank', 'fit'], RY = {full: 150, worker: 190, bank: 230, fit: 270}, BASE = 104, BH = 72;
  // commits per day to the Arty source folders (git history; the repository starts on 14 October)
  const C = {'10-14': 56, '10-15': 156, '10-16': 125, '10-17': 29, '10-18': 36, '10-19': 41, '10-20': 50, '10-21': 30, '10-22': 50, '10-23': 49,
    '10-24': 78, '10-25': 412, '10-26': 70, '10-27': 145, '10-28': 56, '10-29': 88, '10-30': 49, '10-31': 60, '11-01': 15, '11-02': 7,
    '11-03': 35, '11-04': 20, '11-08': 15, '11-11': 5, '11-12': 7, '11-15': 16, '11-16': 3, '11-17': 5, '11-18': 18, '11-19': 101,
    '12-07': 6, '12-08': 9, '12-12': 16, '12-13': 3, '12-14': 19, '12-15': 14};
  const CMAX = 412, total = Object.values(C).reduce((a, b) => a + b, 0);
  for (let d = 0; d < DAYS; d++) {
    const t = Date.UTC(2026, 9, 8) + d * 864e5, D = new Date(t);
    if (D.getUTCDay() === 1 || d === 0) el('path', {d: `M${dx(d) - (TR - TL) / DAYS / 2} 22V${RY.fit + 18}`, class: 'grid'}, tv);
    if (D.getUTCDay() === 1) el('text', {x: dx(d) - (TR - TL) / DAYS / 2 + 3, y: RY.fit + 36, class: 's g'}, tv, D.getUTCDate() + ' ' + MON[D.getUTCMonth()]);
  }
  Object.entries(C).forEach(([md, n]) => {
    const h = Math.max(2, BH * n / CMAX), w = (TR - TL) / DAYS - 3;
    el('title', {}, el('rect', {x: dx(day(md)) - w / 2, y: BASE - h, width: w, height: h, rx: 1.5, fill: 'var(--grey-7)'}, tv), `${dstr(md)}: ${n} commits`);
  });
  el('path', {d: `M${TL} ${BASE}H${TR}`, stroke: 'var(--ink)', 'stroke-width': 1}, tv);
  el('text', {x: TL - 12, y: BASE - 52, class: 's end'}, tv, 'Commits');
  el('text', {x: TL - 12, y: BASE - 36, class: 's g end'}, tv, 'per day');
  el('text', {x: dx(day('10-25')) + 10, y: BASE - BH + 10, class: 's'}, tv, '412 on 25 Oct');
  el('text', {x: (dx(day('11-20')) + dx(day('12-06'))) / 2, y: BASE - 8, class: 's g mid'}, tv, 'no commits, 20 Nov to 6 Dec');
  el('path', {d: `M${dx(0)} ${BASE}V${BASE + 4}`, stroke: 'var(--ink)'}, tv); el('text', {x: dx(0) - 6, y: BASE + 17, class: 's g'}, tv, 'first RTL files, 8 Oct');
  const today = dx(day('12-15'));
  el('path', {d: `M${today} 22V${RY.fit + 18}`, stroke: 'var(--ink)', 'stroke-dasharray': '3 3'}, tv);
  el('text', {x: today - 4, y: 16, class: 's end'}, tv, '15 Dec 2026');

  const tgroups = {};
  ROWS.forEach(f => {
    const G = tgroups[f] = el('g', {'data-f': f, class: 'pf'}, tv), Y = RY[f], bs = B.filter(b => b.f === f);
    el('path', {d: `M${TL} ${Y}H${TR}`, stroke: 'var(--grey-4)'}, G);
    el('text', {x: TL - 12, y: Y + 4, class: 't end', style: `fill:${COL[f]}`}, G, NAME[f]);
    const days = [...new Set(bs.map(b => b.d))];
    days.forEach(md => {
      const on = bs.filter(b => b.d === md), best = on.find(b => b.r) || on[0], k = on.length > 1 ? 1.25 : 1;
      el('title', {}, mark(best, dx(day(md)), Y, G, k), on.map(tip).join('\n'));
      if (on.length > 1) el('text', {x: dx(day(md)), y: Y - 11, class: 's mid'}, G, on.length);
    });
  });
  const tl = (f, md, s, end) => el('text', {x: dx(day(md)) + (end ? -14 : 14), y: RY[f] + 4, class: 's' + (end ? ' end' : ''), style: 'fill:var(--grey-14)'}, tgroups[f], s);
  tl('full', '11-17', '51× the chip');
  tl('full', '12-06', '14× at VLEN 512', true);
  tl('worker', '10-25', '7 whole-chip builds in 18 hours; the routed one misses timing by 4.49 ns');
  tl('bank', '10-29', '5 tile builds in 2 days, all larger than the chip');
  tl('fit', '12-07', '7 Dec: 14 builds, met timing at route 4', true);
  el('text', {x: dx(day('12-14')) + 8, y: RY.fit + 22, class: 's end', style: 'fill:var(--grey-14)'}, tgroups.fit, 'S1019, on the board');

  /* ---- cards ---- */
  const CARD = {
    all: ['The map', 'Right means more LUTs, down means less setup margin against each build’s own clocks. One unfinished synthesis counted 51 times the chip. Two other designs missed their clock by 4.49 ns or more. The fit-first core met timing on its first day at route 4, lost it at route 5 when the serial engine came in, and regained it at route 11 with four FP32 units added. All of RVV 1.0 pushed it out again at S983; area work brought it back. Board build S1019 sits inside.', [
      ['Everything in hardware', '296,030 LUTs at VLEN 512, 1,423%', 'synthesis only'],
      ['Fast workers, slow CPU', '20,558 LUTs, −4.49 ns', 'routed, timing failed'],
      ['Eight register banks', '25,188 LUTs, −9.9 ns', 'tile alone, too large'],
      ['Fit first', '19,587 LUTs, +0.019 ns', 'runs on the board']]],
    full: ['Everything in hardware', null, [
      ['Idea', 'A general RVV core with a circuit for every instruction, including vector divide, square root and mask operations: 4,096-bit registers, a 256-bit datapath, eight lanes.'],
      ['17 November', 'A Premier synthesis stopped in a timing pass before placement. At that point it held 1,070,574 LUTs and 188,454 flip-flops, 51 and 4.5 times the chip, with −1,182 ns of slack at 50 MHz. The mapper then failed.'],
      ['6 and 7 December', 'Vivado at VLEN 512, the smallest size the RTL accepts: 296,030 LUTs, 14.2 times the chip, −66 ns at 50 MHz. With two lanes instead of eight: 225,493 LUTs. About 200,000 LUTs sit in blocks that do not shrink with the lane count.'],
      ['Experiments', '162 ledger entries, S812 to S977. 21 kept; 25 not kept, 12 of them wrong results or failed checks (<a class="in" href="#experiments">all experiments</a>).'],
      ['Why', 'One operand buffer alone held 43,886 register bits (<a class="in" href="#fig-frame">figure 12</a>). Every rare instruction paid for its own circuit.'],
      ['Next step', 'Register rows in block RAM. Rare instructions in one shared microcode engine: 11 block RAMs and about 2,000 LUTs instead of a circuit each.']]],
    worker: ['Fast workers, slow CPU', null, [
      ['Idea', 'A 50 MHz scalar CPU hands vector work to FP32 and integer workers at 150 MHz. Queues, return buffers and per-request tracking keep many requests in flight.'],
      ['25 October', 'Seven whole-chip builds between 03:51 and 22:12, S130 to S443: 21,416 LUTs at first, 23,160 at the peak (111%), 20,558 at the end (98.8%). S443 was routed: it fits, and misses 150 MHz by 4.49 ns, with 17,037 failing endpoints on that clock.'],
      ['Experiments', '546 ledger entries, S2 to S670, more than any other design. 163 kept; 155 not kept, 29 of them too large and 22 too slow (<a class="in" href="#experiments">all experiments</a>).'],
      ['Why', 'Control. The worst routed path ran through request tracking into the commit logic, 12 logic levels.'],
      ['Next step', 'Fewer things in flight: two issue slots, and each row checked only against the rows still in the pipeline (<a class="in" href="#fig-issue">figure 4</a>).'],
      ['Scope', 'These builds have no DDR or Ethernet.']]],
    bank: ['Eight register banks', null, [
      ['Idea', 'Split the vector registers into eight banks that share a pool of FP32 multiply-add units at 150 MHz, so several banks compute at once.'],
      ['28 and 29 October', 'Five builds of the arithmetic tile alone, before any CPU or I/O: 25,188 to 28,910 LUTs, 121% to 139% of the chip. Worst slack −9.9 to −19.7 ns at 150 MHz, before placement.'],
      ['Experiments', '152 ledger entries, S458 to S811. 34 kept; 53 not kept, 17 of them too large and 12 too slow (<a class="in" href="#experiments">all experiments</a>).'],
      ['Why', 'Area and timing together. The largest tile, S720, rechecked at S741, had a 32-level path through classification and arbitration into a DSP input. In S750 the worst path, 18 levels, ran from program memory through hazard checks into the register write enable.'],
      ['Next step', 'One 256-bit row per clock for every unit, with the multipliers folded to 200 MHz to make room (<a class="in" href="#fig-fold">figure 3</a>).']]],
    fit: ['Fit first', null, [
      ['Idea', 'Start from what fits: one 256-bit row per clock, eight lanes on 16 DSPs at 200 MHz, rare instructions in microcode. Keep a feature only if the whole chip still routes.'],
      ['7 December', 'At least fourteen whole-chip builds in one day. Route 1: 15,245 LUTs, −1.44 ns. Route 4 met timing. Route 8 added four FP32 units and fell to −0.83 ns; route 11 met timing again at 18,595 LUTs. S983 added the microcode engine for all of RVV 1.0 and scalar F/D: 101% of the chip in synthesis.'],
      ['8 to 14 December', 'Area work brought it back under the line: S991 routed at 19,216 LUTs, S993 at −0.026 ns. Board build S1019 on 14 December: 19,587 LUTs (94%), +0.019 ns, with the DDR3 logic.'],
      ['Experiments', '41 ledger entries, S979 to S1023. 33 kept, 21 of them board runs; 3 not kept (<a class="in" href="#experiments">all experiments</a>).'],
      ['Why it worked', 'Folding the integer lanes to 200 MHz cut the chip’s DSPs from 36 to 20 (<a class="in" href="#fig-fold">figure 3</a>). A register in front of the DSP inputs closed the last timing gap, and a formal proof showed it changes no result (<a class="in" href="#routes">figure 7</a>).'],
      ['Today', 'Runs on the board; the film was rendered on it. Earlier results name their own builds.']]]
  };
  const card = $('path-card');
  function pick(f) {
    all('#path-pick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.path === f));
    [groups, tgroups].forEach(gs => Object.entries(gs).forEach(([k, G]) => { G.style.opacity = f === 'all' || f === k ? 1 : .16; }));
    const [title, lead, rows] = CARD[f];
    card.textContent = '';
    node('h3', '', card, title);
    if (lead) {
      node('p', 'lead-p', card, lead);
      const t = node('table', 'data pt', card), body = node('tbody', '', t);
      rows.forEach(([a, b, c]) => { const r = node('tr', '', body); node('th', '', r, a).scope = 'row'; node('td', '', r, b); node('td', '', r, c); });
    } else {
      const dl = node('dl', '', card);
      rows.forEach(([a, b]) => { node('dt', '', dl, a); node('dd', '', dl).innerHTML = b; });
    }
  }
  [groups, tgroups].forEach(gs => Object.values(gs).forEach(G => G.addEventListener('click', () => pick(G.dataset.f))));
  choose(all('#path-pick button'), b => pick(b.dataset.path));
  pick('all');
  $('time-n').textContent = num(total);
  $('time-b').textContent = B.length;
})();
