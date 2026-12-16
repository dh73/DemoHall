'use strict';
/* The platform block diagram: every block, clock and wire of the shell as built, with the memory-test kernel in the
   kernel region. Sizes come from data.js (ALMs of the fit report). Used twice: data paths, and proof coverage. */
const PLAT = (() => {
  /* origin: hard = vendor silicon, vip = vendor code as delivered, ved = vendor code we changed, our = written here, gen = compiler output, host
     cov: pr = proven at the built size, rd = proven with a limit, as = assumed, sm = simulation and board tests only */
  const B = {
    app: {n: 'Your program', s: 'SYCL or OpenCL', o: 'host', d: 'A normal Linux program. The kernel is part of its source code.'},
    rt: {n: 'oneAPI runtime', s: '2025.0', o: 'host', d: 'Queues the copies and kernel starts of the program.'},
    mmd: {n: 'Board library', s: 'MMD', o: 'our', c: 'sm', d: 'Connects the runtime to this card: copies, kernel starts, kernel loading and clock choice.'},
    drv: {n: 'Linux driver', s: 'aclpci', o: 'ved', c: 'sm', d: 'Writes transfer lists and registers, pins host memory and handles interrupts. Based on Altera’s OpenCL driver.'},
    hmem: {n: 'Host memory', s: 'copy buffers', o: 'host', d: 'The card reads and writes these buffers directly.'},
    pcie: {n: 'PCIe controller', s: 'Gen3 x8', o: 'hard', c: 'as', k: 'p', d: 'Fixed silicon. Packets carry up to 256 bytes.'},
    hip: {n: 'Packet interface', s: '256 bits', o: 'ved', c: 'pr', k: 'p', d: 'Sends and receives PCIe packets. Received packets wait in a buffer that cannot overflow.', f: 'G (words in buffer ≤ capacity)', m: 'The receive buffer never overflows and never repeats a word.'},
    rd: {n: 'Read engine', s: '64 reads', o: 'ved', c: 'pr', k: 'p', d: 'Fetches host memory for copies to the card. Each open read has a numbered tag.', f: 'G ¬(push ∧ count = 4 ∧ ¬pop)', m: 'The queue of finished tags never overflows.'},
    wr: {n: 'Write engine', s: 'card to host', o: 'ved', c: 'pr', k: 'p', d: 'Writes card data into host memory.', f: 'sent(flag<sub>d</sub>, t) ⇒ ∀ i ∃ k &lt; t : sent(data<sub>d,i</sub>, k)', m: 'The finish flag of copy d leaves the card after all its data.'},
    desc: {n: 'Transfer lists', s: '2 × 128 entries', o: 'ved', c: 'pr', k: 'p', d: 'Each entry is one copy of up to 512 KiB.', f: 'G (write(d) ⇒ count(d) = 0)', m: 'The finish of a copy is written at most once.'},
    msi: {n: 'Interrupt writer', s: '', o: 'our', c: 'pr', k: 'p', d: 'Merges the finish reports of both engines and the kernel interrupt.', f: 'sent(interrupt<sub>d</sub>, t) ⇒ ∃ k &lt; t : sent(flag<sub>d</sub>, k)', m: 'For a copy d to the host, the card sends the finish flag before the interrupt.'},
    perf: {n: 'Counters', s: '', o: 'our', c: 'sm', k: 'p', d: 'Counts cycles and waits of the copy path for measurements.'},
    tap: {n: 'Register port', s: '', o: 'our', c: 'pr', k: 'p', d: 'Receives register reads and writes. It answers even when the rest of the shell is stopped.', f: 'G (read ⇒ F<sub>≤8208</sub> reply)', m: 'A waiting register read gets a reply or a timeout value from this block within 8,208 clock cycles.'},
    closure: {n: 'Recovery registers', s: '', o: 'our', c: 'pr', k: 'p', d: 'Closes and reopens the shell after an error, without a reboot.', f: 'G (reopen request ⇒ round = last round + 1)', m: 'An answer from before a reset is never taken for a new one.'},
    h2d: {n: 'Gate', s: 'in', o: 'our', c: 'pr', k: 'p', d: 'Closes the copy path during a reset and finishes a copy that was cut short.', f: 'G (new burst out ⇒ first word of a host burst)', m: 'A reset never leaves half a burst that the next copy could continue.'},
    d2h: {n: 'Gate', s: 'out', o: 'our', c: 'pr', k: 'p', d: 'Closes the copy path during a reset and answers the reads that are still open.', f: 'G (reply ⇒ a read is still owed one)', m: 'No reply is invented, and replies to reads lost in a reset are dropped.'},
    pay: {n: 'Copy buffer', s: '256 ↔ 512', o: 'our', c: 'rd', k: 's', d: 'Changes clock and width, and shifts data from any host address to 64-byte lines. 8 transfers at once.', f: 'G (line uncorrectable ⇒ line never sent to the host)', m: 'A line marked as uncorrectable is not sent to the host. The proof that every byte is right from end to end is still open; the board tests compare all bytes.'},
    muxa: {n: 'Arbiter 1', s: '2 inputs', o: 'our', c: 'pr', k: 's', d: 'Shares the card memory between copies and everything else. Remembers the owner of up to 64 open reads.', f: 'returned ⊑ accepted', m: 'Replies come back in the order of the requests, each to its owner.'},
    init: {n: 'Zero fill', s: 'at start-up', o: 'our', c: 'pr', k: 's', d: 'Writes zeros to the whole memory once, so that every line has valid check bits.', f: '∀ a : G (ready ⇒ zeroed(a))', m: 'Memory is reported ready only after every one of its 33,554,432 lines was cleared.'},
    pipe: {n: 'Memory gate', s: 'bank order', o: 'our', c: 'pr', k: 's', sum: 'pipe gate', d: 'Registers the requests, spreads them over the memory banks and closes the path during a reset.', f: 'G (reply ⇒ a read is still owed one)', m: 'No reply is invented, and replies to reads lost in a reset are dropped.'},
    muxb: {n: 'Arbiter 2', s: '', o: 'our', c: 'pr', k: 's', d: 'Shares one port between the kernel and the control blocks.', f: 'returned ⊑ accepted', m: 'Same proof as arbiter 1.'},
    kline: {n: 'Kernel port', s: '512 bits', o: 'our', c: 'pr', k: 's', d: 'Registers the memory requests of the kernel.', f: 'G (offered ∧ ¬accepted ⇒ X offered)', m: 'A waiting request is not withdrawn.'},
    ctl: {n: 'Control registers', s: '', o: 'our', c: 'pr', k: 's', d: 'Start requests, identity of the shell and kernel, a window into card memory, error status and recovery.', f: 'G (access inside ⇒ sent once by the host)', m: 'Each register access inside the shell matches one request of the host.'},
    prr: {n: 'Image reader', s: '', o: 'our', c: 'pr', k: 's', d: 'Reads a kernel image from card memory.', f: '∀ k : G (word k sent ⇒ word k = image[k])', m: 'Every word that is sent is the right word of the image.'},
    prl: {n: 'Image loader', s: '', o: 'our', c: 'pr', k: 's', d: 'Feeds the image to Altera’s configuration block and watches for errors.', f: 'G (data sent ⇒ region frozen)', m: 'No image word is written before the region is isolated.'},
    bridge: {n: 'Clock crossing', s: 'shell to memory', o: 'our', c: 'pr', k: 'm', d: 'Passes requests and replies between two unrelated clocks.', f: 'G (replies in buffer ≤ capacity)', m: 'The buffer for replies cannot overflow.'},
    wcheck: {n: 'Write check', s: 'partial lines', o: 'our', c: 'rd', k: 'm', d: 'A write that covers part of a line first reads the old line and checks it, so bad data is not stored again as good data.', f: 'G (write dropped ⇒ old line came back damaged)', m: 'This and the counting checks are proven at full width. A later timing change was compared on a smaller model: 142 comparisons proven, 17 undecided.'},
    patrol: {n: 'Memory patrol', s: 'background', o: 'our', c: 'pr', k: 'm', d: 'Reads the memory in the background, so that the controller can correct single-bit errors.', f: 'G (patrol request ⇒ read ∧ ¬other request)', m: 'The patrol sends a read only when no other request is waiting.'},
    emif: {n: 'DDR4 controller', s: 'error correction', o: 'vip', c: 'as', k: 'm', d: 'Altera’s memory controller, generated for this board. Corrects single-bit errors.'},
    ecc: {n: 'Error counters', s: '', o: 'our', c: 'pr', k: 'm', d: 'Counts corrected and uncorrectable memory errors.', f: 'G (total = sum of count changes mod 2³²)', m: 'After a reset, every change of the controller’s error count is added to the totals. The totals can wrap.'},
    ddr: {n: '2 GiB', s: 'DDR4-2133', o: 'hard', c: 'as', d: '64 data bits and 8 check bits.'},
    rst: {n: 'Reset control', s: '', o: 'our', c: 'pr', k: 'b', sum: 'rst kreset', d: 'Closes the shell, waits until all traffic has drained, resets it and opens it again.', f: 'G (reset starts ⇔ closing ∧ drained)', m: 'A reset starts only when all traffic has drained.'},
    guard: {n: 'Clock check', s: '', o: 'our', c: 'sm', k: 'b', d: 'Measures the memory reference clock and holds the shell closed when it is wrong.'},
    prc: {n: 'Configuration', s: 'block', o: 'vip', c: 'as', k: 'b', d: 'Altera’s block that rewrites the kernel region.'},
    pll: {n: 'Clock setting', s: '', o: 'our', c: 'pr', k: 'b', d: 'Sets the kernel clock to the speed that the loaded kernel was built for.', f: 'G (done ∧ ok ⇒ divider = requested divider)', m: 'The clock is reported ready only with the requested speed, and never above the limit.'},
    kpll: {n: 'Kernel clock', s: '96–250 MHz', o: 'hard', c: 'as', k: 'k', d: 'Clock generator of the chip. Each kernel image names the clock it needs.'},
    cra: {n: 'Command crossing', s: '64 bits', o: 'our', c: 'rd', k: 'k', d: 'Carries commands to the kernel clock and back.', f: 'G (register reply ⇒ all earlier writes are in memory)', m: 'Proven on a copy with smaller buffers. The full-size proof is not finished.'},
    mem: {n: 'Memory crossing', s: '512 bits', o: 'our', c: 'rd', k: 'k', d: 'Carries the kernel’s memory traffic to the shell clock.', f: 'G (replies in buffer ≤ capacity)', m: 'Reply ownership is proven at full size, the write order on a copy with smaller buffers.'},
    rom: {n: 'Image identity', s: '', o: 'our', c: 'pr', k: 'k', d: 'Says which kernels the image holds. No request, reply or interrupt leaves the region before the shell has checked it.', f: 'G (¬qualified ⇒ ¬(request ∨ reply ∨ interrupt))', m: 'Holds for any behaviour of the region’s pins.'},
    lgate: {n: 'Launch gate', s: '32 slots', o: 'our', c: 'pr', k: 'k', d: 'Holds the next start until the kernel has stopped and its memory port is quiet.', f: 'G (start<sub>s</sub> ⇒ ¬busy<sub>s</sub> ∧ idle ≥ 256)', m: 'A slot that stays ready gets its turn after at most 62 other commands.'},
    adp: {n: 'Memory adapter', s: '64 open reads', o: 'our', c: 'pr', k: 'k', d: 'Limits the open reads of the kernel and stops addresses beyond 2 GiB.', f: 'G (open reads ≤ 64)'},
    ring: {n: 'Command ring', s: '', o: 'gen', c: 'rd', k: 'k', d: 'Written by the compiler. Passes commands to the kernels of the image.'},
    copy: {n: 'Copy kernel', s: 'load → store', o: 'gen', c: 'rd', k: 'k', d: 'Written by the compiler from c[i] = a[i]. One load unit and one store unit, 512 bits each.', f: '¬memory access W first command', m: 'No read or write of memory before the first command. Proven for selected kernels, some under a condition. The arithmetic is checked by tests.'},
    triad: {n: 'Triad kernel', s: '2 loads → × + → store', o: 'gen', c: 'rd', k: 'k', d: 'Written by the compiler from a[i] = b[i] + q · c[i]. Two load units and one store unit.', f: '¬memory access W first command', m: 'No read or write of memory before the first command. Proven for selected kernels, some under a condition. The arithmetic is checked by tests.'},
    arb: {n: 'Kernel arbiter', s: '', o: 'gen', c: 'rd', k: 'k', d: 'Written by the compiler. Merges the load and store units into one memory port.'}};
  const CLK = {p: 'PCIe clock, 250 MHz', s: 'Shell clock, 250 MHz', m: 'Memory clock, 266.7 MHz', b: 'Board clock, always on', k: 'Kernel clock, 96 to 250 MHz'};
  const ORI = {hard: 'fixed silicon', vip: 'Altera blocks as delivered', ved: 'Altera blocks, adapted by us', our: 'written for this project', gen: 'written by the compiler', host: 'software on the host'};
  const COV = {pr: 'proven at the built size', rd: 'proven with a limit', as: 'assumed, checked by tests', sm: 'simulation and board tests only'};

  /* x y w h on a 1200 x 800 sheet; 'v' = vertical text */
  const X = {
    hmem: [14, 84, 120, 124], app: [14, 290, 120, 44], rt: [14, 344, 120, 44], mmd: [14, 398, 120, 44], drv: [14, 452, 120, 44],
    pcie: [200, 72, 32, 418, 'v'], hip: [240, 72, 32, 418, 'v'], rd: [284, 84, 118, 56], wr: [284, 152, 118, 56], h2d: [410, 84, 40, 56], d2h: [410, 152, 40, 56],
    desc: [284, 220, 166, 44], msi: [284, 274, 166, 34], perf: [284, 318, 166, 34], tap: [284, 386, 166, 50], closure: [284, 446, 166, 44],
    pay: [470, 84, 86, 124], muxa: [564, 84, 72, 124], init: [644, 84, 66, 124], pipe: [718, 84, 86, 124], muxb: [564, 258, 102, 48], kline: [690, 258, 114, 48],
    ctl: [472, 386, 162, 104], prr: [650, 366, 104, 50], prl: [650, 440, 104, 50],
    bridge: [822, 70, 200, 48], wcheck: [822, 128, 200, 40], patrol: [822, 178, 200, 40], emif: [822, 228, 200, 62], ecc: [822, 300, 200, 34],
    rst: [822, 386, 98, 48], guard: [926, 386, 96, 48], prc: [822, 444, 98, 46], pll: [926, 444, 96, 46],
    cra: [472, 532, 162, 44], mem: [668, 532, 136, 44], kpll: [926, 532, 96, 44],
    rom: [216, 616, 150, 44], lgate: [472, 616, 162, 44], adp: [668, 616, 136, 44],
    ring: [216, 690, 112, 66], copy: [340, 690, 126, 66], triad: [478, 690, 178, 66], arb: [668, 690, 136, 66], ddr: [1080, 228, 112, 62]};
  const ZONES = [['zone', 4, 34, 140, 474, 'Host PC', 14], ['fpga', 182, 6, 852, 788, 'Arria 10 FPGA', 200], ['ck', 192, 40, 264, 460, CLK.p, 202], ['ck', 462, 40, 346, 460, CLK.s, 472], ['ck', 812, 40, 220, 302, CLK.m, 822],
    ['ck', 812, 352, 220, 148, CLK.b, 822], ['ck', 192, 508, 840, 278, CLK.k, 202], ['region', 202, 586, 820, 190, 'Kernel region, replaceable while the rest runs', 214], ['zone', 1070, 196, 126, 104, 'Card memory', 1080]];
  const P = {
    in: 'M134 131H809V112H1011V272H1086', out: 'M1086 272H1011V112H809V199H134', cmd: 'M134 474H168V430H440V484H622V676H272V700',
    kmem: 'M644 746H794V301H570V131H809V112H1011V272H1086', load: 'M1086 272H1011V112H809V131H570V301H658V340H744V485H910V600', clk: 'M976 484V533'};
  const NET = [P.in, P.out, P.cmd, P.kmem, P.load, P.clk, 'M403 690V676M567 690V676', 'M403 746H668', 'M296 220V140', 'M343 264V318', 'M272 242H284M272 291H284M272 411H284', 'M440 436V446', 'M542 386V330H590V306',
    'M472 400H461V291H450', 'M976 290V300', 'M74 334V344M74 388V398M74 442V452', 'M366 638H472', 'M976 576V586'];

  const esc = x => x.replace(/<[^>]+>/g, '');
  const alms = (k, sz) => (B[k].sum ? B[k].sum.split(' ') : [k]).reduce((a, q) => a + (sz[q] || 0), 0);
  function block(k, sz, cls) {
    const [x, y, w, h, v] = X[k], b = B[k], a = alms(k, sz), num = a ? fmt(a) : '', cx = x + w / 2 + (k === 'muxa' ? 4 : 0);
    const rows = (l, x0, y0, step, anchor) => l.map((q, i) => T(x0, y0 + i * step, q, i ? 'bs' : 'bt', anchor)).join('');
    let t;
    if (v) t = `<g transform="translate(${cx + 4.5} 312) rotate(-90)">${T(0, 0, `${b.n}<tspan class="bs" dx="8">${[b.s, num].filter(Boolean).join(' · ')}</tspan>`, 'bt', 'middle')}</g>`;
    else if (k === 'ctl') t = rows([b.n, num, 'start requests, 32 slots', 'identity, error status', 'window into memory'], x + 10, y + 19, 16);
    else if (h > 80) { const l = [b.n, b.s, num].filter(Boolean); t = rows(l, cx, y + (l.length > 2 ? 68 : 76), 16, 'middle'); }
    else if (h <= 36) t = T(x + 10, y + 22, b.n, 'bt') + T(x + w - 10, y + 22, num, 'bs', 'end');
    else if (w < 60) t = rows([b.n, b.s], cx, y + 19, 15, 'middle');
    else if (h > 60) t = rows([b.n, b.s, num].filter(Boolean), x + 10, y + 21, 16);
    else t = rows([b.n, [b.s, num].filter(Boolean).join(' · ')], x + (k === 'muxb' ? 20 : 10), y + 18, 16);
    return `<g class="b o-${b.o} ${cls(k)}" data-k="${k}" tabindex="0" role="button" aria-label="${esc(b.n)}"><rect class="blk" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${t}</g>`;
  }
  const frame = () => ZONES.map(z => `<rect class="${z[0]}" x="${z[1]}" y="${z[2]}" width="${z[3]}" height="${z[4]}" rx="${z[0] === 'fpga' ? 18 : 12}"/>` + T(z[6], z[2] + (z[0] === 'fpga' ? 24 : 20), z[5], z[0] === 'fpga' ? 'zf' : 'zl')).join('') + NET.map(d => `<path class="net" d="${d}"/>`).join('');
  const note = [['Example shown: the memory test.', 'bt'], ['The compiler writes new logic here', 'bs'], ['for every program. The region has', 'bs'], ['room for 260,580 logic modules.', 'bs']].map(([s, c], i) => T(820, 704 + i * 16, s, c)).join('');
  function sheet(sz, cls, flows = '') { return svg(1200, 800, frame() + Object.keys(X).map(k => block(k, sz, cls)).join('') + note + flows, 'Block diagram of the platform: host, PCIe, copy engines, arbiters, memory controller, control registers and kernel region, grouped by clock'); }

  /* narrow screens: the same blocks as a list, grouped by clock */
  function list(sz, keys, cls) {
    let last = '', s = '<ol class="chain">';
    keys.forEach(k => { const b = B[k], z = CLK[b.k] || (k === 'ddr' ? 'Card memory' : 'Host PC'); if (z !== last) { s += `<li class="cz">${z}</li>`; last = z; }
      const a = alms(k, sz); s += `<li class="b o-${b.o} ${cls(k)}" data-k="${k}" tabindex="0" role="button"><b>${b.n}</b><span>${[b.s, a ? fmt(a) : ''].filter(Boolean).join(' · ')}</span></li>`; });
    return s + '</ol>';
  }
  return {B, CLK, ORI, COV, P, X, sheet, list, alms};
})();
