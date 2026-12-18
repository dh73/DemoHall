'use strict';
/* The engine as built in F43: every block, every data path between blocks, and one pass step by step.
   Sizes: ALMs, M20K RAM blocks and DSP blocks "needed" per module in the fit report. Names in grey are the RTL modules. */
(() => {
  const el = document.getElementById('diagram'), info = document.getElementById('blockinfo'), text = document.getElementById('modetext'), pick = document.getElementById('modes');
  if (!el) return;
  const B = {
    goose: {k: 'sw', x: 20, y: 14, w: 190, h: 58, n: 'Goose', s: 'agent, on a workstation', d: 'Sends the conversation, receives tool calls, runs them in a container and returns the results.', p: 'Outside the chip.'},
    arm: {k: 'sw', x: 232, y: 14, w: 736, h: 58, n: 'Processor of the chip', s: 'four Cortex-A53 cores: web API, tokenizer, schedule, n-gram rows, index keys, choice of token and guesses', d: 'Starts every stretch of the program, reads the n-gram rows, forms the index keys, reads 20 results per column and decides how many guesses the next pass carries. Its own memory is a window in DIMM B.', p: 'Software: tested, not proven.'},
    da: {k: 'mem', x: 14, y: 150, w: 98, h: 620, n: 'DDR4 A', s: ['16 GiB', '64 bytes', 'a beat', '', '8.32 GB', 'of weights'], d: '8.32 GB of weights and the first 100.7 million rows of the n-gram table. One beat of 64 bytes per clock at best. It is written when the images are loaded.', p: 'The memory chips are outside the proofs. The probe test moved 41.77 GB/s from both modules together.'},
    db: {k: 'mem', x: 1088, y: 150, w: 98, h: 620, n: 'DDR4 B', s: ['18 GiB', '72 bytes', 'a beat', '', '11.35 GB', 'of weights,', 'all history,', 'all state'], d: '11.35 GB of weights, the rest of the n-gram table, the recurrent state, the keys and values of the conversation and the memory of the processor. All nine byte lanes carry data, so a beat has 72 bytes. This port is the busiest wire in the design.', p: 'Same limits as module A.'},
    ma: {k: 'ctl', x: 124, y: 150, w: 36, h: 620, n: 'Memory engine A', v: 1, m: 'mem_eng', r: [629, 4, 0], d: 'Queues read commands and issues a burst only when its queue has room, so read data never has to wait.', p: '<em>Proved</em> for its single-slot form: commands keep their order, and data requested before a cancel is never taken for new data.'},
    mb: {k: 'ctl', x: 1040, y: 150, w: 36, h: 620, n: 'Memory engine B', v: 1, m: 'mem_eng', r: [1460, 8, 0], d: 'Serves the weight stream and the vector loader, and on a second port the recurrent unit, the index and the exchange. Single writes fit between the bursts. Both outcomes of the credit test are computed before a grant.', p: '<em>Proved:</em> I′ = I + AL − R modulo 8,192 for an accepted read of A bursts of L beats and R replies, in every order. A reset of the engine marks all owed beats to be dropped. The timing comes from the fit.'},
    sa: {k: 'ctl', x: 168, y: 228, w: 30, h: 216, n: 'Stream A', vn: 'Stream A · 32 rows a beat', v: 1, m: 'sfifo, stream_ctl', r: [562, 13, 0], d: 'A queue of 512 beats, then one beat per clock to every column: 32 rows of a matrix, with four weights of 4 bits or two of 8 bits for each row.'},
    sb: {k: 'ctl', x: 1004, y: 228, w: 30, h: 216, n: 'Stream B', vn: 'Stream B · 36 rows a beat', v: 1, m: 'sfifo, stream_ctl', r: [619, 15, 0], d: 'The same for DIMM B with 36 rows a beat. Keys, values and the output table take this path too. Small vectors, state and index keys do not: they go from the memory engine to their unit.'},
    seq: {k: 'ctl', x: 220, y: 108, w: 580, h: 48, n: 'Sequencer', s: 'one program of 10,440 words for all 40 layers, one kind of loop', m: 'eng_seq', r: [2081, 416, 1], d: 'Reads the program and issues read commands, steps for the columns and starts for the units. The same program serves prompts, plain steps and guesses.', p: '<em>Proved:</em> a completed pass of 13 stretches reads between 9,000 and 50,760 program words, and none is lost, doubled or changed.', th: ['issue', 'journey', 'pass']},
    csr: {k: 'ctl', x: 812, y: 108, w: 168, h: 48, n: 'Registers', s: 'start, status, results', m: 'eng_csr', r: [2317, 0, 0], d: 'Control and results between processor and engine: start and status, up to 20 results of each column, single beats of memory and the upload of the index bits.', p: '<em>Proved:</em> a result is read back as written. <em>Found:</em> one write with an illegal count of 10 was accepted; the whole list is now rejected.', th: ['bank', 'posted']},
    mrg: {k: 'ctl', x: 220, y: 176, w: 152, h: 38, n: 'Row order', m: 'lane_merge', r: [64, 0, 0], d: 'A matrix lies in both modules. This unit tells both quads which stream to drain next, by a running sum: the next row block comes from B if e + p ≥ q, else from A. The weights themselves do not pass through it.', p: '<em>Proved:</em> each block once, in order, and no result register is reloaded early.'},
    ctl: {k: 'ctl', x: 384, y: 176, w: 316, h: 38, n: 'Column controller', s: 'one step, all columns', m: 'cp_ctl', r: [3484, 483, 0], d: 'Turns one instruction into clock-by-clock control. All columns do the same step on the same element in the same clock.', p: '<em>Proved:</em> while the ranking says “almost full” without a break, at most 21 scores arrive, the first such clock included.', th: ['clearflow']},
    vld: {k: 'ctl', x: 712, y: 176, w: 268, h: 38, n: 'Vector loader', s: 'scales, norm weights', m: 'vld', r: [778, 15, 0], d: 'Small arrays arrive from module B as whole beats of 16 floats or 36 half floats: gains, norm weights and the 32-bit row scales of the 8-bit matrices. The column controller buffers them for both quads.'},
    q0: {k: 'math', x: 336, y: 236, w: 316, h: 200, n: 'Compute quad 0', s: 'tokens 1, 3, 5, 7', m: 'cp_quad', r: [29206, 956, 442], d: 'A column is one token. Per clock it takes four weights for each of 68 matrix rows and adds 272 products. Float units do everything between two matrices.', p: '<em>Proved:</em> multiplier, number conversion and the list of the 20 best, for all inputs.', th: ['multiply', 'logit', 'rank', 'identity'], col: 0},
    q1: {k: 'math', x: 664, y: 236, w: 316, h: 200, n: 'Compute quad 1', s: 'tokens 2, 4, 6, 8', m: 'cp_quad', r: [29351, 972, 442], d: 'The same beats, used for four more tokens. The tokens alternate between the quads, so a group of four neighbours always uses both.', p: '<em>Proved:</em> both quads follow one launch schedule.', th: ['multiply', 'logit', 'rank', 'identity'], col: 1},
    route: {k: 'pick', x: 220, y: 452, w: 206, h: 46, n: 'Expert router', s: '8 of 256 per token, the union', m: 'moe_route, moe_w', r: [5968, 0, 0], d: 'Keeps the 8 best integer scores of each column, the lower number first among equals. Then it walks the experts in rising order and issues each one that some column chose, with the columns that want it.', p: '<em>Proved:</em> exactly the union, at most 64 experts, in 512 + U useful clocks.', th: ['router', 'cardinal', 'dispatch']},
    xfer: {k: 'ctl', x: 452, y: 452, w: 148, h: 46, n: 'Exchange', s: 'to the processor', m: 'gdn_xfer', r: [341, 0, 0], d: 'Moves vectors between the column memories and a window of 512 KiB in DIMM B, in both directions. The n-gram rows, the streams and their corrections, and the index projections take this way.', p: '<em>Proved</em> on models: one transfer per grant, nothing moved after a new pass begins.'},
    kvw: {k: 'ctl', x: 620, y: 452, w: 170, h: 46, n: 'History writer', s: 'keys and values, 8 bits', m: 'kv_wr', r: [1510, 17, 0], d: 'Appends the key and value of each new token to the history in DIMM B, before the layer’s index and attention run. A beat of keys holds 36 tokens, a beat of values 36 dimensions of two tokens.'},
    res: {k: 'pick', x: 802, y: 452, w: 178, h: 46, n: 'Results', s: '20 per column', m: 'cp_topk', r: [7550, 16, 0], inq: 'the quads', d: 'Each column keeps its 20 best scores while they stream past. Of two equal scores the earlier arrival ranks first; scores arrive in rising token order, so the lower token number wins. At the end the lists are copied to a result bank.', p: '<em>Proved:</em> the 20 best in the right order, and each winner keeps its token number.', th: ['rank', 'identity', 'bank', 'posted']},
    conv: {k: 'math', x: 232, y: 572, w: 114, h: 46, n: 'Convolution', s: 'and SiLU', m: 'gdn_conv', r: [8057, 82, 34], d: 'Four taps over the last four tokens of each channel, for all columns in one walk. A guess takes the rows of the column before it.'},
    col: {k: 'math', x: 356, y: 572, w: 114, h: 46, n: 'Codes, norms', s: 'float to integer', m: 'gdn_col', r: [18689, 46, 30], d: 'Rounds query and key to 24 bits and the value to 27, once. Afterwards it brings the 38-bit sums of the tiles back to floats and applies norm and gate.'},
    hsm: {k: 'math', x: 480, y: 572, w: 114, h: 46, n: 'Head scalars', s: '÷  √  exp', m: 'gdn_hsm_banks', r: [8358, 52, 4], d: 'Four banks of eight heads. A bank has one multiplier, one adder and four serial pairs of divider and square root. The program has 210 instructions for decay and gate, and 19 and 20 for the two norms.', p: '<em>Proved from C to RTL:</em> division and square root against the C reference functions, for all accepted operands.', th: ['digitdiv', 'digitroot']},
    tiles: {k: 'math', x: 232, y: 628, w: 362, h: 70, n: 'Seven state tiles', s: '', m: 'gdn_chain, gdn_tile', r: [37342, 309, 360], d: 'A tile is 128 rows of 16 state numbers. Three units replay logged updates of tokens already accepted. Four compute new updates: four prompt tokens, or the token and up to three guesses. Each does the same integer step.', p: '<em>Proved:</em> given state, key and update, each replayed step equals the specified rounded, saturated arithmetic, and the first result leaves 167 clocks after the 128th row.', th: ['rhythm', 'sweep'], chain: 1},
    mover: {k: 'ctl', x: 232, y: 708, w: 362, h: 42, n: 'State mover', s: 'a tile is read once and written once per sweep', m: 'st_dma', r: [8868, 30, 0], d: 'Turns the beats of a layer’s state into rows for the tiles and packs the new rows into beats. A tile starts only if the write queue has room for all of it.', p: '<em>Proved</em> on models: on one memory half the reader stays ahead of the writer.'},
    idx: {k: 'pick', x: 630, y: 572, w: 338, h: 46, n: 'Index', s: 'four scoring units, exact 40-bit sums', m: 'qix_index, idx_score', r: [38043, 272, 256], d: 'Scores every block of four tokens against four index queries, for four columns in one sweep over the keys.', p: '<em>Proved:</em> a score is at most 2<sup>39</sup>, so 40 unsigned bits never clip.'},
    sel: {k: 'pick', x: 805, y: 628, w: 163, h: 46, n: 'Select 512', s: 'by digits, from the top', m: 'blk_sel', r: [1794, 64, 0], inq: 'the index', d: 'Finds the score of rank 512 digit by digit with histograms, then lets pass every block above it and the first ones equal to it. No sorting. The result is one bit per block, written to the window.', p: '<em>Proved</em> on models: the exact 512 best, the earlier block first.'},
    bmp: {k: 'pick', x: 630, y: 628, w: 163, h: 46, n: 'Visibility', s: 'one bit per block', m: 'qsa_stripe', r: [453, 8, 0], d: 'Holds which blocks each column may see. The bits come from the index by way of the processor and the registers. The unfinished block at the end is visible up to the token itself. Each column drops what its own bits exclude.'},
    pack: {k: 'pick', x: 728, y: 684, w: 240, h: 46, n: 'Run lists', s: 'neighbouring blocks become one read', m: 'qsa_pack', r: [732, 112, 0], d: 'Turns the bits into runs and puts them in place of the scan commands of the sequencer, for keys and for values separately. A read may bring padding or blocks only a neighbour wants; each column then applies its own mask.', p: '<em>Proved:</em> 2 · runs ≤ blocks seen + open, by induction, one block per step, checked at 4,096 blocks. So 4,096 entries per bank are enough for any pattern of 8,192 blocks.'}
  };
  const P = {
    http: 'M210 43H232', cfg: 'M896 72V108', up: 'M880 108V72', go: 'M812 132H800', kern: 'M542 156V176',
    bund0: 'M500 214V225H494V236', bund1: 'M584 214V222H822V236',
    cmdA: 'M300 108V99H142V150', cmdB: 'M700 108V99H1058V150',
    hostA: 'M830 108V90H134V150', hostB: 'M980 120H1050V150',
    dA: 'M112 300H124', mA: 'M160 300H168', dB: 'M1088 300H1076', mB: 'M1040 300H1034',
    busA: 'M198 271H336', busB: 'M1004 296H980', busK: 'M1004 321H980',
    ordA: 'M183 228V195H220', ordB: 'M1019 228V166H296V176', ord2: 'M372 195H384',
    vec: 'M1040 195H980', vec0: 'M712 195H700',
    rts: 'M372 436V452', rtm: 'M400 452V436', loop: 'M220 475H210V132H220',
    xf: 'M526 436V452', port: 'M526 498V522H1040', prc: 'M575 522V540', pix: 'M940 522V572',
    kva: 'M690 436V452', kvb: 'M705 498V510H1040',
    top: 'M891 436V452', resr: 'M980 475H987V130H980',
    tpd: 'M444 436V540', tpu: 'M434 540V436',
    c1: 'M346 595H356', c2: 'M470 595H480', c3: 'M413 618V628', c6: 'M537 618V628', c4: 'M400 698V708', c5: 'M426 708V698',
    mask: 'M630 651H609V436', rbm: 'M980 146H997V772H690V674', i1: 'M886 618V628', i3: 'M770 674V684', pk: 'M968 707H1040',
    win: 'M968 43H1170V150'
  };
  const BI = new Set(['hostA', 'hostB', 'xf', 'port', 'prc', 'pix', 'win', 'http', 'dB', 'c2', 'c3']);
  const eqm = s => `<span class="math">${s}</span>`;
  const M = {
    all: {n: 'Whole pass', e: 'time of a pass ≥ 3 ns × max( beats read from A, beats read from B )', on: Object.keys(B).join(' '), f: ['dA', 'mA', 'dB', 'mB', 'busA', 'busB', 'kern', 'bund0', 'bund1'], t: 'A pass takes up to eight tokens through all 40 layers. Every weight they need crosses the chip once, one beat per module and clock at best, and each beat is used by every column. So the memory sets the pace.', v: [['47.2', 'prompt tokens per second, four agent prompts'], ['5.41 GB', 'read per pass of 8 at 32,768 tokens, with next-token scores'], ['184 ms', 'engine time of that pass']]},
    start: {n: 'Start', e: 'N = 10,440 + 16 B − 36 Z', on: 'goose arm csr seq ctl ma mb', f: ['http', 'cfg', 'go', 'kern', 'cmdA', 'cmdB'], t: 'The processor writes which columns are alive, their positions and where the program starts. The sequencer runs a stretch and hands back: after layer 1 with both n-gram projections, at the index of each attention layer, at the end, and after the exit if scores are wanted. A completed pass reads N program words, where B counts the experts after the first of each walk and Z the empty walks.', v: [['9,000 to 50,760', 'program words per pass, proven'], ['12 or 13', 'starts per pass, without or with the exit'], ['10,440', 'words of program']]},
    mix: {n: 'Streams', e: 'x = ¼ Σ<sub>s</sub> m<sub>s</sub> ⊙ Ĥ<sub>s</sub>', on: 'da db ma mb sa sb mrg vld seq ctl q0 q1', f: ['cmdA', 'cmdB', 'dA', 'mA', 'dB', 'mB', 'busA', 'busB', 'vec', 'vec0', 'bund0', 'bund1'], t: 'Each column keeps its four streams in a memory of its own. Norm weights and row scales come through the vector loader and the column controller, the two gate matrices stream past like all other weights, and the float units of the column do the rest.', v: [['81', 'mixers per token, the exit included'], ['8 bits', 'per gate weight'], ['16 bits', 'per number of a stream, as input']]},
    rec: {n: 'Recurrent layer', e: 'S ← a S + k δ<sup>T</sup> &emsp; y ∝ S<sup>T</sup> q', on: 'da db ma mb sa sb seq ctl q0 q1 conv col hsm tiles mover', f: ['dA', 'mA', 'dB', 'mB', 'busA', 'busB', 'tpd', 'c1', 'c2', 'c3', 'c6', 'c4', 'c5', 'port', 'prc', 'tpu'], t: 'The columns multiply the token with the matrices of the layer. Then the sequencer lends their scratch memories to the recurrent unit. The state streams from DIMM B through the tile units and back; convolution rows, constants and the log of updates take a second path. With eight tokens the state makes two sweeps, four tokens each.', v: [['256', 'tiles per layer'], ['30 bits', 'per number of state'], ['360', 'DSP blocks in the tiles']]},
    idx: {n: 'Index', e: 'score(b) = Σ<sub>h</sub> max( 0, ⟨ ι<sub>h</sub> , κ<sub>b</sub> ⟩ )', on: 'arm csr db mb q0 q1 xfer idx sel bmp', f: ['xf', 'port', 'pix', 'win', 'i1', 'cfg', 'rbm', 'mask'], t: 'The chip projects each token to four index queries and one raw index key. The processor averages the keys of each complete block of four, normalises, rotates and rounds them, and publishes keys and queries in module B. Four scoring units add exact integers in one scan of the keys for up to four columns, and a selection by digits keeps the 512 best blocks. The bits return through the processor and the registers. Up to a length of 2,051 every token is visible and no scan runs.', v: [['4.5 ms', 'per pass with the chip, earlier build*'], ['16.8 ms', 'per pass on the A53 alone, earlier build*'], ['512 of 8,192', 'blocks kept at full length']]},
    att: {n: 'Attention', e: 'α<sub>j</sub> = softmax<sub>j ∈ B</sub>( ⟨ q , K<sub>j</sub> ⟩ ÷ 16 )', on: 'db mb sb bmp pack seq ctl q0 q1 kvw', f: ['kva', 'kvb', 'i3', 'pk', 'dB', 'mB', 'busK', 'mask'], t: 'First the key and value of each new token are appended. Then neighbouring visible blocks become one read. Keys and values stream from DIMM B into the attention arrays, each column masks what it may not see, and the float units form the softmax.', v: [['≤ 2,051', 'tokens visible to one query'], ['288', 'DSP blocks in the attention arrays'], ['8 bits', 'per stored number']]},
    exp: {n: 'Experts', e: 'y = σ·F<sub>sh</sub>(x) + Σ<sub>e ∈ E</sub> p<sub>e</sub> F<sub>e</sub>(x)', on: 'da db ma mb sa sb mrg seq ctl q0 q1 route', f: ['rts', 'loop', 'cmdA', 'cmdB', 'dA', 'mA', 'dB', 'mB', 'busA', 'busB', 'ordA', 'ordB', 'ord2', 'rtm'], t: 'The router matrix has 24-bit weights, so every score is an exact integer. Each column keeps its 8 best. A walk then merges the lists: an expert that some column chose is read once, and all others stay in memory. This walk is the only kind of loop in the program, and a pass has 40 of them.', v: [['U ≤ 64', 'experts read per layer, proven'], ['512 + U', 'useful clocks per walk, proven'], ['1,799 of 4,096', 'expert reads in one layer of a reference trace, 64 groups of 8']]},
    ngram: {n: 'n-gram table', e: 'H<sub>s</sub> ← H<sub>s</sub> + u<sub>s</sub> + silu( conv( norm( u<sub>s</sub> ) ) )', on: 'arm csr da db ma mb sa sb seq ctl q0 q1 xfer', f: ['cfg', 'up', 'hostA', 'hostB', 'dA', 'mA', 'dB', 'mB', 'busA', 'busB', 'win', 'port', 'xf'], t: 'The processor computes 16 row numbers per token and reads the rows it has not cached, as whole beats through the registers. The exchange brings the 2,048 numbers into the column. The chip runs layer 1 and both n-gram projections and sends streams and projections out. The processor returns 8,192 corrections, computed on four cores, one stream each, and the next mixer adds them.', v: [['16', 'rows per token'], ['14.1 GB', 'table in both DIMMs'], ['4', 'processor cores, one per stream']]},
    exit: {n: 'Next token', e: 'z = W<sub>out</sub> x', on: 'da db ma mb sa sb mrg seq ctl q0 q1 res csr arm goose', f: ['dA', 'mA', 'dB', 'mB', 'busA', 'busB', 'top', 'resr', 'up', 'http'], t: 'The output table streams past in bytes, against 16-bit numbers of x. Each column keeps its 20 best scores as they arrive. If a ranking queue fills, the stream pauses, and a proof bounds what still arrives.', v: [['248,320', 'scores per token'], ['12.7 ms', 'the whole exit stage, 1 to 4 tokens'], ['≤ 21', 'scores arriving during a pause, proven']]},
    guess: {n: 'Guess ahead', e: '(1 + p + pq) ÷ t<sub>3</sub> &gt; (1 + p) ÷ t<sub>2</sub>', on: 'arm csr seq ctl q0 q1 conv col hsm tiles mover res db mb sb', f: ['cfg', 'go', 'tpd', 'c3', 'c4', 'c5', 'port', 'prc', 'tpu', 'top', 'resr', 'up'], t: 'A small prediction head of the model and the history of the session propose up to three next tokens. They ride in the columns beside the real token. A third column pays if the inequality holds: p is the chance that the first guess is right, q that the second is right too. In the tiles, logged updates of accepted tokens are replayed first, then come the token and the new guesses. Only the state behind the token is stored.', v: [['16.5', 'tokens per second, four agent prompts'], ['9.6', 'without guesses'], ['212 of 317', 'guesses accepted']]}
  };
  window.MACHINE_DATA = {B, M};
  const f = n => n.toLocaleString('en-US');
  const lines = (b, x, y) => [].concat(b.s || []).map((s, i) => `<text class="tsm m" x="${x}" y="${y + i * 16}">${s}</text>`).join('');
  const BAND = [['lane arrays', 'weights × tokens', 262, 44], ['attention arrays', 'keys, values', 310, 24], ['column processor', 'float units', 338, 56], ['ranking', 'best 20', 398, 28]];
  function shape(id) {
    const b = B[id]; let s = `<rect class="blk" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="9"/>`;
    if (b.v) s += `<text class="bt" text-anchor="middle" transform="translate(${b.x + b.w / 2 + 5} ${b.y + b.h / 2}) rotate(-90)">${b.vn || b.n}</text>`;
    else if (b.col !== undefined) {
      s += `<text class="bt" x="${b.x + 12}" y="${b.y + 19}">${b.n}</text><text class="tsm m" x="${b.x + b.w - 12}" y="${b.y + 19}" text-anchor="end">${b.s}</text>`;
      for (let c = 0; c < 4; c++) BAND.forEach(([, , y, h], r) => {
        const x = b.x + 9 + c * 75;
        s += `<rect class="cell r${r}" x="${x}" y="${y}" width="69" height="${h}" rx="5"/>`;
        if (r === 2) s += `<text class="tsm cellt" x="${x + 34.5}" y="${y + 24}" text-anchor="middle">32-bit float</text><text class="tsm cellt" x="${x + 34.5}" y="${y + 41}" text-anchor="middle">H · T</text>`;
        if (r === 3) s += `<text class="tsm cellt" x="${x + 34.5}" y="${y + 18}" text-anchor="middle">token ${b.col + 2 * c + 1}</text>`;
      });
    } else if (b.chain) {
      s += `<text class="bt" x="${b.x + 12}" y="${b.y + 19}">${b.n}</text><text class="tsm m" x="${b.x + b.w - 12}" y="${b.y + 19}" text-anchor="end">one integer step each</text>`;
      ['replay', 'replay', 'replay', 'new', 'new', 'new', 'new'].forEach((n, i) => s += `<rect class="chaincell${i > 2 ? ' tok' : ''}" x="${b.x + 12 + i * 48.6}" y="${b.y + 29}" width="44" height="31" rx="6"/><text class="tsm cellt" x="${b.x + 34 + i * 48.6}" y="${b.y + 49}" text-anchor="middle">${n}</text>`);
    } else s += `<text class="bt" x="${b.x + 12}" y="${b.y + (b.s && b.s.length ? b.h / 2 - 2 : b.h / 2 + 5)}">${b.n}</text>` + lines(b, b.x + 12, b.y + (b.h > 200 ? 46 : b.h / 2 + 13));
    return `<g class="b k-${b.k}" data-id="${id}" tabindex="0" role="button" aria-label="${b.n}">${s}</g>`;
  }
  const tap = (y, k) => [0, 1, 2, 3, 4, 5, 6, 7].map(c => `<circle class="tapdot ${k}" cx="${(c < 4 ? 345 : 673) + (c % 4) * 75 + 34.5}" cy="${y}" r="3.2"/>`).join('');
  el.innerHTML = `<svg viewBox="0 0 1200 800" role="group" aria-label="Block diagram of the engine with every data path">
    <defs><marker id="an" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="var(--grey-9)"/></marker></defs>
    <rect class="fpga" x="118" y="82" width="964" height="706" rx="16"/>
    <rect class="zone" x="220" y="540" width="386" height="218" rx="12"/><text class="zl" x="232" y="560">Recurrent unit</text>
    <rect class="zone" x="618" y="540" width="362" height="218" rx="12"/><text class="zl" x="630" y="560">Sparse attention</text>
    ${BAND.map(([a, b, y, h]) => `<text class="tsm" x="328" y="${y + h / 2 + (y < 300 ? 2 : -1)}" text-anchor="end" font-weight="650">${a}</text><text class="tsm m" x="328" y="${y + h / 2 + (y < 300 ? 15 : 13)}" text-anchor="end">${b}</text>`).join('')}
    <text class="tsm m" x="1163" y="116" text-anchor="end">memory of</text><text class="tsm m" x="1163" y="130" text-anchor="end">the processor</text>
    ${Object.entries(P).map(([k, d]) => `<path class="net" d="${d}" marker-end="url(#an)"${BI.has(k) ? ' marker-start="url(#an)"' : ''}/>`).join('')}
    ${Object.keys(B).map(shape).join('')}
    <text class="tsm m" x="640" y="535">one shared port of module B, one owner at a time</text><g class="buses"><path class="busl u" d="M344 441H972"/><path class="busl" d="M336 271H968"/><path class="busl" d="M980 296H348"/><path class="busl k" d="M980 321H348"/>${tap(271, 'ta')}${tap(296, 'tb')}${tap(321, 'tk')}</g>
    <g id="live"></g></svg>`;
  const th = k => `<a href="#formal" data-th="${k}">${(window.RULES && window.RULES[k] || {}).title || k}</a>`;
  function show(id) {
    const b = B[id]; el.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); el.querySelector(`[data-id=${id}]`).classList.add('sel');
    const r = b.r ? `${f(b.r[0])} logic modules${b.r[1] ? `<br>${f(b.r[1])} RAM blocks` : ''}${b.r[2] ? `<br>${f(b.r[2])} DSP blocks` : ''}${b.inq ? `<br>counted in ${b.inq}` : ''}` : b.k === 'mem' ? 'memory module' : 'software';
    info.innerHTML = `<div><h4>${b.n}</h4>${b.m ? `<code>${b.m}</code>` : ''}<small>${r}</small></div><p>${b.d}</p><div><p>${b.p || 'Checked in simulation and on the board.'}</p>${b.th ? `<p class="ths">Theorems: ${b.th.map(th).join(' · ')}</p>` : ''}</div>`;
  }
  let timer;
  const ctlp = /^(go|kern|bund|cmd|cfg|up|http|loop|rtm|ord|pk|mask)/;
  function set(m) {
    const o = M[m], on = new Set(o.on.split(' '));
    el.querySelectorAll('.b').forEach(x => { x.classList.toggle('on', on.has(x.dataset.id)); x.classList.toggle('off', !on.has(x.dataset.id)); });
    const c = k => ctlp.test(k) ? ' c' : '';
    el.querySelector('#live').innerHTML = o.f.map(k => `<path class="path${c(k)}" d="${P[k]}"/>`).join('') + o.f.map(k => `<path class="flow${c(k)}" d="${P[k]}"/>`).join('');
    text.innerHTML = `<article><p class="eqline">${eqm(o.e)}</p><p>${o.t}</p></article><dl>${o.v.map(v => `<div><dt>${v[1]}</dt><dd>${v[0]}</dd></div>`).join('')}</dl>`;
    pick.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
  }
  pick.innerHTML = Object.entries(M).map(([k, o], i) => `<button type="button" data-m="${k}" aria-pressed="false">${i ? `<i>${i}</i>` : ''}${o.n}</button>`).join('');
  const stop = () => { clearInterval(timer); timer = 0; };
  pick.onclick = e => { const b = e.target.closest('button'); if (b) { stop(); set(b.dataset.m); } };
  el.onclick = e => { const b = e.target.closest('.b'); if (b) { stop(); show(b.dataset.id); } };
  el.onkeydown = e => { const b = e.target.closest('.b'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); stop(); show(b.dataset.id); } };
  info.onclick = e => {
    const a = e.target.closest('a[data-th]'); if (!a) return;
    const J = Object.keys(window.RULES || {}), b = document.querySelectorAll('#thlist button')[J.indexOf(a.dataset.th)];
    if (b) { e.preventDefault(); b.click(); document.getElementById('thlist').scrollIntoView({behavior: 'smooth', block: 'start'}); }
  };
  const FIRST = {mix: 'q0', rec: 'tiles', idx: 'idx', exp: 'route', ngram: 'xfer', exit: 'res'};
  window.MACHINE = m => { if (!M[m]) return; stop(); set(m); if (FIRST[m]) show(FIRST[m]); };
  set('all'); show('q0');
  let toured = matchMedia('(prefers-reduced-motion:reduce)').matches;
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !toured) { toured = true; const K = Object.keys(M); let i = 0; timer = setInterval(() => { i++; set(K[i % K.length]); if (i === K.length) stop(); }, 5600); } }, {threshold: .55}).observe(el);

  /* ---------- one beat, eight tokens ---------- */
  const bt = document.getElementById('beat');
  if (bt) {
    const W = 1120, H = 318, cw = 96, x0 = 318;
    let a = 12345; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
    const shade = ['var(--wash-2)', 'var(--wash-5)', 'var(--accent-3)', 'var(--accent-5)', 'var(--accent)'];
    let g = `<text class="bt" x="0" y="16">One clock</text><text class="tsm m" x="0" y="34">a beat from each module</text>`;
    const grid = (x, rows, id) => { let s = ''; for (let r = 0; r < rows; r++) for (let j = 0; j < 4; j++) s += `<rect class="${id}" x="${x + j * 13}" y="${58 + r * 6.6}" width="11.4" height="5" rx="1"/>`; return s; };
    g += grid(8, 32, 'wa') + grid(96, 36, 'wb') + `<text class="tsm m" x="34" y="52" text-anchor="middle">A: 32 rows</text><text class="tsm m" x="122" y="52" text-anchor="middle">B: 36 rows</text>
      <text class="tsm m" x="0" y="312">4 weights of 4 bits per row (expert matrix)</text>
      <path class="net" d="M158 150H${x0 - 14}" marker-end="url(#an)"/><text class="tsm t" x="${(158 + x0) / 2 - 6}" y="140" text-anchor="middle" font-weight="650">the same beat</text><text class="tsm t" x="${(158 + x0) / 2 - 6}" y="168" text-anchor="middle" font-weight="650">to all columns</text>`;
    for (let c = 0; c < 8; c++) {
      const x = x0 + c * cw;
      g += `<text class="tsm" x="${x + 40}" y="16" text-anchor="middle" font-weight="650">token ${c + 1}</text>`;
      for (let j = 0; j < 4; j++) g += `<rect class="act" data-c="${c}" x="${x + 6 + j * 17.4}" y="26" width="15.4" height="15.4" rx="3"/>`;
      g += `<text class="tsm m" x="${x + 40}" y="55" text-anchor="middle">×</text>`;
      for (let r = 0; r < 68; r++) g += `<rect class="acc${r >= 32 ? ' a2' : ''}" data-c="${c}" data-r="${r}" x="${x + 6}" y="${62 + r * 3.5}" width="2" height="2.4" rx="1"/>`;
    }
    g += `<text class="tsm m" x="${x0}" y="312">4 numbers of 8 bits per token and clock</text><text class="tsm m" x="${x0 + 8 * cw - 16}" y="312" text-anchor="end" id="beatn"></text>`;
    bt.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="One beat of weights is multiplied with the numbers of eight tokens at the same time. Each column keeps 68 running sums.">${g}</svg>`;
    const wa = [...bt.querySelectorAll('.wa')], wb = [...bt.querySelectorAll('.wb')], act = [...bt.querySelectorAll('.act')], acc = [...bt.querySelectorAll('.acc')], lab = bt.querySelector('#beatn');
    const sum = acc.map(() => 0); let n = 0, run = 0;
    const tick = () => {
      n = n % 512 + 1; if (n === 1) sum.fill(0);
      [wa, wb].forEach(w => w.forEach(r => r.setAttribute('fill', shade[Math.floor(rnd() * 5)])));
      act.forEach(r => r.setAttribute('fill', shade[1 + Math.floor(rnd() * 4)]));
      acc.forEach((r, i) => { sum[i] += (rnd() - .5) * 2; r.setAttribute('width', Math.min(80, 2 + Math.abs(sum[i]) * 6.2).toFixed(1)); });
      lab.textContent = `beat ${n} of 512: weights ${4 * n - 3} to ${4 * n} of each row`;
    };
    for (let i = 0; i < 200; i++) tick();
    const play = on => { clearInterval(run); run = on ? setInterval(tick, 260) : 0; };
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) new IntersectionObserver(([e]) => play(e.isIntersecting), {threshold: .2}).observe(bt);
  }

  /* ---------- what is stored, what a pass reads ---------- */
  const dm = document.getElementById('dimms');
  if (dm) {
    const W = 1120, T = 36.51, x = v => v / T * (W - 2);
    const seg = [['weights', 19.67, 'var(--accent)', 'var(--paper)'], ['n-gram table', 14.08, '#e8a13a', 'var(--grey-19)'], ['', .51, 'var(--accent-5)', 'var(--paper)'], ['', 2.24, 'var(--grey-4)', 'var(--grey-19)']];
    let s = '', at = 0;
    seg.forEach(([n, v, c, t]) => { s += `<rect x="${x(at) + 1}" y="26" width="${x(v) - 2}" height="46" rx="5" fill="${c}"/>` + (n ? `<text class="bt" x="${x(at) + 14}" y="54" style="fill:${t}">${n}, ${v.toFixed(2)} GB</text>` : ''); at += v; });
    s += `<text class="tsm m" x="0" y="16">capacity of the two modules: 36.5 GB</text><path class="net" d="M${x(19.67 + 14.08 + .25)} 76V88H${x(26)}"/><text class="tsm m" x="${x(26) - 6}" y="92" text-anchor="end">prediction head, 0.51 GB</text><path class="net" d="M${x(35.3)} 76V104H${x(31.5)}"/><text class="tsm m" x="${x(31.5) - 6}" y="108" text-anchor="end">working areas, reserved space and gaps: 2.24 GB</text>
      <text class="tsm m" x="0" y="140">read in one pass</text>
      <rect x="1" y="150" width="${x(5.41) - 2}" height="30" rx="5" fill="var(--grey-15)"/><text class="bt w" x="14" y="170">8 tokens, 5.41 GB</text>
      <rect x="1" y="186" width="${x(4.17) - 2}" height="30" rx="5" fill="var(--grey-12)"/><text class="bt w" x="14" y="206">4 tokens, 4.17 GB</text>
      <rect x="1" y="236" width="2.2" height="30" rx="1" fill="var(--warm)"/><text class="bt o" x="12" y="256">block memory inside the chip, 0.018 GB, of which 0.008 used</text>`;
    dm.innerHTML = `<svg viewBox="0 0 ${W} 272" role="img" aria-label="The two memory modules hold 36.5 GB. A pass of eight tokens reads 5.41 GB. The chip has 0.018 GB of block memory.">${s}</svg>`;
  }
})();
