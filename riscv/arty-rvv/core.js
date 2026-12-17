/* The core itself: what the experiments were, what each block was checked by, and source excerpts. */
(function () {
  'use strict';
  const {$, all, num, el, node, choose} = window.UI;

  // ============================================================ Experiments
  // Each ledger entry, S1 to S1023, read and filed under one design and its main result.
  // Counts: kept, too large, missed its clock, wrong or failed check, no gain, did not finish, step, finding.
  const DES = [
    ['Fast workers, slow CPU', 'S2–S670, 24–28 Oct', [163, 29, 22, 9, 70, 25, 180, 48]],
    ['Eight register banks', 'S458–S811, 26–30 Oct', [34, 17, 12, 8, 13, 3, 58, 7]],
    ['Everything in hardware', 'S812–S977, 30 Oct–12 Nov', [21, 1, 0, 12, 7, 5, 99, 17]],
    ['Fit first: this core', 'S979–S1023, 7–14 Dec', [33, 1, 1, 0, 0, 1, 0, 5], true],
    ['The project as a whole', 'kernels, tools, records', [50, 0, 0, 3, 2, 6, 25, 11]]
  ];
  const SEG = [['kept', 'Kept', o => o[0]], ['notkept', 'Not kept', o => o[1] + o[2] + o[3] + o[4] + o[5]],
    ['step', 'Steps', o => o[6]], ['find', 'Findings', o => o[7]]];
  (function ledger() {
    const box = $('exp-bars');
    if (!box) return;
    const max = Math.max(...DES.map(d => d[2].reduce((a, b) => a + b, 0)));
    const head = node('div', 'xrow head', box);
    ['Design', 'Entries, by how they ended', 'Kept', 'Not kept', 'All'].forEach(t => node('span', '', head, t));
    DES.forEach(([name, span, o, us]) => {
      const n = o.reduce((a, b) => a + b, 0);
      const row = node('div', 'xrow' + (us ? ' us' : ''), box);
      const lab = node('span', 'xn', row, name); node('span', 'sub', lab, span);
      const track = node('span', 'xt', row);
      track.style.setProperty('--w', (100 * n / max).toFixed(2) + '%');
      SEG.forEach(([k, label, f]) => {
        const v = f(o); if (!v) return;
        const i = node('i', 'x-' + k, track);
        i.style.flexGrow = v;
        i.title = `${name}: ${label.toLowerCase()} ${num(v)} of ${num(n)}`;
      });
      row.setAttribute('aria-label', `${name}, ${num(n)} entries: ${num(o[0])} kept, ${num(SEG[1][2](o))} not kept, ${num(o[6])} steps, ${num(o[7])} findings`);
      node('b', '', row, num(o[0]));
      node('b', 'nk', row, num(SEG[1][2](o)));
      node('span', 'c', row, num(n));
    });
  })();

  // ============================================================ Block diagram
  const SC = '1,440 random-program runs against Spike at route 11, in mixes of scalar, bit-manipulation, vector and FP32 code. 48 test programs on each full regression, S983 to S993.';
  const SB = 'Every board program. The film runs also count retired instructions against Spike.';
  const VC = 'Random programs against Spike, each run with the folded lanes on and off. At the end all 32 vector registers and all 32 KiB of data memory are compared.';
  const VB = 'Every vector kernel and scene, against exact oracles and Spike; cycles from the core’s own counter.';
  const DDR = 'The whole chip in simulation with the vendor’s DDR3 model: writes and reads pass.';
  const B = {
    scalar: {n: 'Scalar core', r: 'fit_scalar, new: six stages, F A D E M W', z: '5,513 LUT cells, 1,849 flip-flops, 4 DSP', m: 'PCB',
      p: 'Only its shifter and carry-less multiply. Select that block.', c: SC, b: SB},
    fetch: {n: 'Fetch and align', r: 'fit_scalar F and A stages, new; compressed decode from the earlier core', z: 'part of the scalar core', m: 'CB', c: SC, b: SB},
    decode: {n: 'Decode and predict', r: 'rv32_decode from the earlier core; fit_vdecode, new; branch target buffer, history table, return stack', z: 'part of the scalar core', m: 'CB', c: SC, b: SB},
    exec: {n: 'Execute', r: 'fit_scalar E stage, new; bit-manipulation unit from the earlier core; CSRs, vsetvl, vl and vtype', z: 'part of the scalar core', m: 'CB', c: SC, b: SB},
    shift: {n: 'Shifter and carry-less multiply', r: 'fit_shift32 and fit_clmul32, new', z: 'scalar core 3,913 → 3,424 LUT with them', m: 'PCB',
      p: 'Against the old units, from reset, for all inputs. Shifts: sll(a,s) = rev(srl(rev(a),s)), and five more forms, for every a and s. Multiply: G(busy′ = busy ∧ done′ = done) and G(done → acc′ = acc), with the step invariants of figure 9. 10 proven, 10 covers; 2 planted errors fail at 1 and 34 cycles.',
      c: SC, b: SB},
    muldiv: {n: 'Multiply and divide', r: 'multiply on 4 DSP, new; iterative divider from the earlier core', z: '4 DSP', m: 'CB', c: SC, b: SB},
    mem: {n: 'Memory and write-back', r: 'fit_scalar M and W stages, new: load alignment, precise traps', z: 'part of the scalar core', m: 'CB', c: SC, b: SB},
    vec: {n: 'Vector unit', r: 'fit_vec, new: VLEN 2,048, 256 bits per clock', z: '13,867 LUT cells, 56 DSP, 35 RAMB36', m: 'PUCB',
      p: 'The folded lanes, the shared operands and the FP32 units. Select a block.', u: 'Four of its blocks; select one.', c: VC, b: VB},
    issue: {n: 'Command queue and issue', r: 'fit_vec, new: four-command queue, decoded stage, arithmetic and memory slots, row check', z: '2,064 LUT cells, 2,243 flip-flops', m: 'CB',
      p: 'None counted. One run on the row-pair forwarding rule is reported in the notes without logs; see Formal.', c: VC, b: VB},
    vrf: {n: 'Register file', r: 'fit_vrf_e32x2 and fit_vrf_ram, new: even and odd halves', z: '2,560 LUT cells, 24 RAMB36', m: 'UCB',
      u: '4,690 reads, 1,065 of them row pairs, and 288 mask writes against a model; 4 seeds × 1,024 mixed commands.', c: 'Every random program ends by storing all 32 vector registers, compared with Spike.', b: VB},
    mc: {n: 'Microcode engine', r: 'fit_mc and its microcode ROM, new', z: '2,006 LUT cells, 11 RAMB36, 4 DSP', m: 'UCB',
      u: '6,300 single instructions of 224 kinds: the microcode on a model of the engine, against Spike. 2 of 2 planted fetch errors caught, as hangs.', c: 'Later random-program mixes add microcode instructions and scalar FP.', b: 'Scalar FP32 on the board runs here, at about 220 to 250 cycles per operation.'},
    slices: {n: 'Integer slices', r: 'four fit_vslice in fit_vslice_fold, new', z: '2,536 LUT cells, 16 DSP, at 200 MHz; eight lanes', m: 'PUCB',
      p: 'The folded pair against two separate lanes, from reset, for all inputs. With the multipliers left free: G(fill₂ → x<sub>fold</sub> = x<sub>ref</sub>) at the inputs of all four DSPs. Then, with the same function on both sides: G(fill₂ → alu<sub>fold</sub> = alu<sub>ref</sub>) and G(fill₅ → mul<sub>fold</sub> = mul<sub>ref</sub>). 6 proven, 11 covers; a changed slice fails at 13 cycles.',
      u: '600,011 ALU and multiply results at 8, 16 and 32 bits, 3 seeds; 156,192 folded results against two separate slices. 6 of 6 planted errors caught.', c: VC, b: VB},
    share: {n: 'Shared FP32 operands', r: 'fit_vfpu_fold reads the lane registers of fit_vslice_fold', z: '384 register bits saved', m: 'PCB',
      p: 'Shared and own operand registers of one FP32 pair, at every 200 MHz edge after fill: G(fill → in<sub>shared</sub> = in<sub>own</sub>) for phase, select and inputs. 3 proven, 4 covers; two crossed wires fail at 4 cycles.', c: 'FP32 random-program mixes against Spike.', b: VB},
    fpu: {n: 'FP32 units', r: 'fit_vfpu_fold, four fit_fma_pipe, new; stage functions re-cut from the earlier core', z: '4,573 LUT cells, 6,949 flip-flops, 12 DSP, at 200 MHz', m: 'PUCB',
      p: 'Five stages equal to the earlier core’s for every input: ∀x ∈ {0,1}<sup>n</sup>: f<sub>new</sub>(x) = f<sub>old</sub>(x), n = 101, 94, 106, 65, 44. One flipped output bit gives a counterexample in each. Split sum: G(fill₂ → v<sub>new</sub>(t) = v<sub>old</sub>(t−3)), with a borrow across bit 47 reached.',
      u: '174,923 operations bit-exact against the earlier core; 300,000 split-sum pairs on the DSP48E1 model, 10,726 with a borrow. 6 of 6 planted errors caught.', c: 'FP32 mixes against Spike, whose floating point is Berkeley SoftFloat.', b: '72 wrong underflow flags found against Spike and an exact FMA oracle, fixed in S1013. Then 76,800 words matched.'},
    wide: {n: 'INT32 second row', r: 'fit_e32x2_mul, new', z: '128 LUT cells, 898 flip-flops, 24 DSP', m: 'CB',
      c: 'Random programs against Spike. Matrix update 9,663 → 5,567 cycles in simulation.', b: 'INT32 matrix and residual kernels against exact integer results.'},
    imem: {n: 'Program memory', r: 'xpm_memory_sprom, 16 KiB, 64-bit fetch', z: '4 RAMB36', m: 'CB', c: 'Every simulated program.', b: 'Every board program.'},
    tcm: {n: 'Data memory', r: 'fit_tcm, new: 16 two-byte banks, two ports', z: '1,227 LUT cells, 8 RAMB36', m: 'UCB',
      u: '365,953 vector reads and writes at random byte addresses against a byte model. 5 of 5 planted errors caught.', c: 'All 32 KiB compared with Spike at the end of each random program.', b: 'Holds the data of every board kernel.'},
    tx: {n: 'Serial output', r: 'arty_ray_tx_queue and the UART', z: '42 LUT cells, 0.5 RAMB36', m: 'B', b: 'Every board result left through it. The film’s pixels are checked against their SHA-256.'},
    io: {n: 'I/O fabric and DDR3 bridge', r: 'arty_io_fabric and arty_ddr3_lite_bridge, new', z: 'with DDR3, radio and reset: 1,111 LUT cells', m: 'C', c: DDR, b: 'In the build; no measurement uses it.'},
    ddr: {n: 'DDR3 controller', r: 'ddr3_core and ddr3_dfi_phy: an open controller, Ultra-Embedded, Apache 2.0', z: 'with I/O, radio and reset: 1,111 LUT cells', m: 'C', c: DDR, b: 'Not run on the board.'},
    radio: {n: 'Radio link', r: 'arty_esp32_uart, new, to an ESP32 on a Pmod port', z: 'with I/O, DDR3 and reset: 1,111 LUT cells', m: '', b: 'S1016: the link returned no bytes. Results went over USB serial instead.'}
  };
  const MK = [['P', 'proof'], ['U', 'unit'], ['C', 'core'], ['B', 'board']];
  (function map() {
    const svg = $('f-map');
    if (!svg) return;
    const defs = el('defs', {}, svg);
    const mk = el('marker', {id: 'mp', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse'}, defs);
    el('path', {d: 'M0 .6 7.6 4 0 7.4z', fill: 'var(--ink-3)'}, mk);
    const G = {};
    const txt = (g, x, y, s, cls) => el('text', {x, y, class: cls}, g, s);
    const wire = (d, two, cls) => el('path', {d, class: 'wire' + (cls ? ' ' + cls : ''), 'marker-end': 'url(#mp)', 'marker-start': two ? 'url(#mp)' : undefined}, svg);
    function block(k, x, y, w, h, title, lines, size, big) {
      const g = el('g', {class: 'mb' + (big ? ' big' : ''), tabindex: 0, role: 'button', 'data-k': k}, svg);
      el('rect', {x, y, width: w, height: h, rx: big ? 4 : 3, class: big ? 'frame' : 'blk'}, g);
      txt(g, x + 10, y + 21, title, 't');
      (lines || []).forEach((s, i) => txt(g, x + 10, y + 38 + 15 * i, s, 's g'));
      if (size) txt(g, big ? x + w - 10 : x + 10, big ? y + 21 : y + h - 30, size, big ? 's m end' : 's m');
      const cx = big ? x + w - 10 - 4 * 20 : x + 10, cy = big ? y + 32 : y + h - 22;
      MK.forEach(([c, label], i) => {
        const on = B[k].m.includes(c);
        const cg = el('g', {class: 'chip' + (on ? ' on' : '')}, g);
        el('rect', {x: cx + 20 * i, y: cy, width: 17, height: 15, rx: 3}, cg);
        el('text', {x: cx + 20 * i + 8.5, y: cy + 11.5, class: 'mid'}, cg, c);
      });
      g.setAttribute('aria-label', B[k].n + ': ' + (MK.filter(([c]) => B[k].m.includes(c)).map(([, l]) => l).join(', ') || 'no check'));
      G[k] = g;
      return g;
    }
    // chip and clocks
    el('rect', {x: 8, y: 30, width: 1224, height: 470, rx: 4, class: 'chipframe'}, svg);
    txt(svg, 16, 20, 'XC7A35T, routed build S1019', 't');
    txt(svg, 1224, 20, 'one MMCM: clk 100 MHz, clk2x 200 MHz', 's g end');
    // scalar core
    block('scalar', 24, 46, 396, 294, 'Scalar core', ['RV32IMC, Zicsr, Zba Zbb Zbc Zbs'], '5,513 LUT cells · 4 DSP', true);
    const SW = 120;
    [['fetch', 'Fetch, align', ['64-bit blocks,', 'compressed']], ['decode', 'Decode, predict', ['branch prediction,', 'return stack']], ['exec', 'Execute', ['ALU, bit-manip,', 'CSRs, vl, vtype']]]
      .forEach(([k, t, l], i) => block(k, 36 + i * (SW + 8), 104, SW, 104, t, l));
    [['shift', 'Shifter, clmul', ['funnel shifter,', '32-step clmul']], ['muldiv', 'Multiply, divide', ['4 DSP multiply,', 'iterative divide']], ['mem', 'Memory, write', ['load alignment,', 'precise traps']]]
      .forEach(([k, t, l], i) => block(k, 36 + i * (SW + 8), 214, SW, 104, t, l));
    // vector unit
    block('vec', 478, 46, 738, 294, 'Vector unit', ['RVV 1.0, VLEN 2,048, 256 bits per clock'], '13,867 LUT cells · 56 DSP · 35 RAMB36', true);
    [['issue', 'Command queue, issue', ['4 commands, 2 issue slots,', 'rows in flight checked'], '2,064 LUT cells'],
      ['vrf', 'Register file', ['32 × 2,048 bits,', 'even and odd halves'], '2,560 LUT · 24 RAMB36'],
      ['mc', 'Microcode engine', ['rare vector instructions,', 'scalar F and D'], '2,006 LUT · 11 RAMB36']]
      .forEach(([k, t, l, z], i) => block(k, 490 + i * 242, 104, 232, 104, t, l, z));
    el('rect', {x: 484, y: 214, width: 540, height: 122, rx: 4, class: 'dom'}, svg);
    txt(svg, 492, 229, 'clk2x, 200 MHz', 's m g');
    block('slices', 490, 238, 210, 92, 'Integer slices', ['8 lanes on 4 slices'], '2,536 LUT · 16 DSP');
    block('share', 708, 238, 114, 92, 'Shared', ['FP32 operands'], '');
    block('fpu', 830, 238, 186, 92, 'FP32 units', ['4 multiply-add pipes'], '4,573 LUT · 12 DSP');
    block('wide', 1032, 238, 174, 92, 'INT32 second row', ['a second row per clock'], '128 LUT · 24 DSP');
    // memories and I/O
    block('imem', 24, 376, 180, 104, 'Program memory', ['16 KiB, 64-bit fetch'], '4 RAMB36');
    block('tcm', 330, 376, 260, 104, 'Data memory', ['32 KiB, 16 banks, 2 ports,', '32 bytes from any address'], '1,227 LUT · 8 RAMB36');
    block('tx', 606, 376, 150, 104, 'Serial output', ['result queue, UART'], '42 LUT · 0.5 RAMB36');
    block('io', 772, 376, 150, 104, 'I/O fabric', ['DDR3 bridge'], '');
    block('ddr', 938, 376, 134, 104, 'DDR3 control', ['open controller'], '');
    block('radio', 1088, 376, 128, 104, 'Radio link', ['ESP32 UART'], '');
    // wires
    wire('M114 376V342');
    txt(svg, 120, 366, '64-bit fetch', 's g');
    wire('M420 168H476');
    txt(svg, 449, 146, 'vector', 's g mid'); txt(svg, 449, 160, 'commands', 's g mid');
    wire('M392 342V374', true);
    txt(svg, 398, 370, '32-bit', 's g');
    wire('M560 342V374', true);
    txt(svg, 566, 370, '256-bit', 's g');
    el('path', {d: 'M300 342V352H847', class: 'wire ctl'}, svg);
    wire('M681 352V374', false, 'ctl'); wire('M847 352V374', false, 'ctl');
    txt(svg, 690, 368, 'scalar I/O', 's g');
    wire('M922 428H936');
    wire('M922 396H930V362H1152V374');
    // off chip
    [['Host, USB serial', 606, 150, 681, false], ['DDR3, 256 MiB', 938, 134, 1005, true], ['ESP32 on a Pmod', 1088, 128, 1152, true]].forEach(([t, x, w, cx, two]) => {
      el('rect', {x, y: 522, width: w, height: 40, rx: 3, class: 'off'}, svg);
      txt(svg, x + w / 2, 547, t, 's mid');
      wire(`M${cx} 482V520`, two);
    });
    txt(svg, 16, 547, 'Outside the FPGA', 's g');

    const read = $('map-read');
    const cell = (k, label, html) => { const d = node('div', 'mr-' + k, read); node('dt', '', d, label); node('dd', '', d).innerHTML = html || '<span class="dim">—</span>'; };
    function show(k) {
      Object.entries(G).forEach(([j, g]) => g.classList.toggle('on', j === k));
      const b = B[k];
      read.textContent = '';
      const d = node('div', 'mr-n', read);
      node('dt', '', d, 'Block');
      node('dd', '', d).innerHTML = `<b>${b.n}</b><span>${b.r}</span><span class="dim">${b.z}</span>`;
      cell('p', 'Proof', b.p);
      cell('u', 'Unit tests against a model', b.u);
      cell('c', 'Whole core or chip, simulated', b.c);
      cell('b', 'On the board', b.b);
    }
    Object.entries(G).forEach(([k, g]) => {
      g.addEventListener('click', e => { e.stopPropagation(); show(k); });
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(k); } });
    });
    choose(all('#map-pick button'), btn => {
      const m = btn.dataset.m;
      svg.classList.toggle('filtering', m !== 'all');
      Object.entries(G).forEach(([k, g]) => g.classList.toggle('dimmed', m !== 'all' && !B[k].m.includes(m)));
    });
    show('slices');
  })();

  // ============================================================ Source excerpts
  choose(all('#src-pick button'), btn => all('.src-pane').forEach(p => { p.hidden = p.id !== btn.dataset.src; }));
})();
