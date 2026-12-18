'use strict';
/* The model: one token through forty layers, and the anatomy of each kind of block.
   Formulas follow the released reference code of Qwen4-35B-A3B, one token at a time. */
(() => {
  const $ = id => document.getElementById(id);
  const net = $('net'), list = $('anatlist'), pane = $('anatpane');
  if (!net || !list || !pane) return;
  const defs = `<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="var(--grey-12)"/></marker>
    <marker id="aht" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="var(--accent)"/></marker>
    <marker id="aho" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="var(--warm)"/></marker></defs>`;

  /* ---------- one token, forty layers ---------- */
  const X0 = 152, DX = 21.2, BUS = [140, 148, 156, 164], T = 7.5, RUN = 5.7, X1 = X0 + 39 * DX + 16 + 18;
  const at = x => ((x - 128) / (X1 - 128) * RUN).toFixed(2);
  let s = '';
  for (let i = 0; i < 40; i++) {
    const x = X0 + i * DX, k = i % 4 === 3 ? 'a' : 'r', d = `style="animation-delay:${at(x + 8)}s"`;
    s += `<path class="tap" d="M${x + 8} 122V140M${x + 8} 164V182"/>
      <rect class="ly ${k}" data-go="${k === 'a' ? 2 : 1}" x="${x}" y="78" width="16" height="44" rx="4" ${d}><title>Layer ${i + 1}: ${k === 'a' ? 'attention' : 'recurrent'}</title></rect>
      <rect class="ly e" data-go="3" x="${x}" y="182" width="16" height="44" rx="4" ${d}><title>Layer ${i + 1}: experts</title></rect>`;
    if (i % 4 === 3 || i === 0) s += `<text class="tsm m" x="${x + 8}" y="244" text-anchor="middle">${i + 1}</text>`;
  }
  const xn = X0 + DX - 2.6, xe = X1;
  net.innerHTML = `<svg viewBox="0 6 1200 310" role="img" aria-label="One token passes forty layers. Thirty are recurrent, ten are attention layers, and each is followed by experts.">${defs}
    <g class="b0" data-go="0">${BUS.map(y => `<path class="bus" d="M118 ${y}H${xe}"/>`).join('')}<path class="hit" d="M118 152H${xe}"><title>The four streams</title></path></g>
    <g class="pulse">${BUS.map(y => `<circle cx="0" cy="${y}" r="3.6"/>`).join('')}</g>
    ${s}
    <g data-go="4" class="ng"><path class="tap o" d="M${xn} 286V168" marker-end="url(#aho)"/><rect class="tag" x="${xn - 14}" y="286" width="116" height="26" rx="13"/><text class="tsm" x="${xn + 44}" y="303" text-anchor="middle">n-gram table</text></g>
    <g class="io"><rect x="14" y="132" width="88" height="40" rx="9"/><text class="bt" x="58" y="150" text-anchor="middle">token</text><text class="tsm m" x="58" y="165" text-anchor="middle">1 of 248,320</text></g>
    <path class="tap k" d="M102 152H116" marker-end="url(#ah)"/>
    <text class="tsm m" x="14" y="190">its row of the table,</text><text class="tsm m" x="14" y="205">copied to four streams</text>
    <g data-go="5" class="io x1"><rect x="${xe + 12}" y="132" width="104" height="40" rx="9" style="animation-delay:${RUN}s"/><text class="bt" x="${xe + 64}" y="150" text-anchor="middle">248,320 scores</text><text class="tsm m" x="${xe + 64}" y="165" text-anchor="middle">one per token</text></g>
    <path class="tap k" d="M${xe} 152H${xe + 10}" marker-end="url(#ah)"/><path class="tap k" d="M${xe + 116} 152H${xe + 130}" marker-end="url(#ah)"/>
    <g data-go="5" class="io x1"><rect x="${xe + 132}" y="132" width="${1186 - xe - 132}" height="40" rx="9" style="animation-delay:${RUN + .25}s"/><text class="bt" x="${(xe + 132 + 1186) / 2}" y="150" text-anchor="middle">pick</text><text class="tsm m" x="${(xe + 132 + 1186) / 2}" y="165" text-anchor="middle">one</text></g>
    <path class="back" d="M${(xe + 132 + 1186) / 2} 172V28H58V130" marker-end="url(#ah)"/><text class="tsm m" x="${(58 + (xe + 132 + 1186) / 2) / 2}" y="22" text-anchor="middle">the chosen token is the next input</text>
  </svg>`;
  net.style.setProperty('--T', T + 's'); net.style.setProperty('--x0', '118px'); net.style.setProperty('--x1', xe + 'px'); net.style.setProperty('--run', (RUN / T * 100).toFixed(1) + '%');

  /* ---------- small drawings ---------- */
  const B = (x, y, w, h, t, u, k = '') => `<g class="nb ${k}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/><text class="bt" x="${x + w / 2}" y="${y + (u ? h / 2 - 2 : h / 2 + 5)}" text-anchor="middle">${t}</text>${u ? `<text class="tsm m" x="${x + w / 2}" y="${y + h / 2 + 13}" text-anchor="middle">${u}</text>` : ''}</g>`;
  const A = (d, k = '') => `<path class="na ${k}" d="${d}" marker-end="url(#ah${k === 't' ? 't' : k === 'o' ? 'o' : ''})"/>`;
  const L = (x, y, t, k = 'm', a = 'middle') => `<text class="tsm ${k}" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
  const V = (w, h, body, alt) => `<svg class="mini" viewBox="0 0 ${w} ${h}" role="img" aria-label="${alt}">${body}</svg>`;
  const bus4 = (x0, x1, y) => [0, 9, 18, 27].map(d => `<path class="bus" d="M${x0} ${y + d}H${x1}"/>`).join('');
  const rnd = n => { let a = 7; return Array.from({length: n}, () => (a = (a * 16807) % 2147483647) / 2147483647); };

  const dStreams = V(600, 216, bus4(10, 590, 160) +
    A('M52 160V118', 't') + B(20, 66, 70, 50, 'norm', 'per stream') + A('M90 91H112') + B(114, 66, 92, 50, 'gates m', 'bottleneck 256') + A('M206 91H228') +
    B(230, 66, 66, 50, 'mean', 'of four') + A('M296 91H330', 't') + L(313, 82, 'x', 't') + B(332, 58, 96, 66, 'the block', 'f(x)', 'hot') + A('M428 91H462', 't') + L(445, 82, 'y', 't') +
    B(464, 66, 96, 50, '× c₁ … c₄', 'one per stream') + A('M512 116V156', 't') + `<circle class="plus" cx="512" cy="174" r="15"/><text class="bt" x="512" y="179" text-anchor="middle">+</text>` +
    L(590, 208, 'four streams', 'm', 'end') + L(62, 144, 'read', 't', 'start') + L(522, 144, 'write', 't', 'start') + L(380, 44, 'recurrent, attention or experts'),
    'A block reads a gated mean of the four streams and adds its result to each stream with its own weight.');

  const grid = (x, y, n, c, on = () => 0) => { let g = ''; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g += `<rect class="gc${on(i, j) ? ' on' : ''}" x="${x + j * c}" y="${y + i * c}" width="${c - 1.6}" height="${c - 1.6}" rx="1.4"/>`; return g; };
  const dRec = V(600, 232,
    L(12, 112, 'x', 't', 'start') + A('M24 108H40') + `<path class="na" d="M40 48V176"/>` + A('M40 48H52') + A('M40 108H52') + A('M40 176H52') +
    B(54, 26, 124, 44, 'project, convolve', 'q, k, v') + B(54, 86, 124, 44, 'two projections', 'a, β') + B(54, 154, 124, 44, 'one projection', 'gate') +
    `<g class="nb state"><rect x="292" y="34" width="124" height="124" rx="10"/>${grid(300, 42, 9, 12, (i, j) => j === 5)}</g>` + L(354, 176, 'state S: 32 × 128 × 128') + L(354, 191, 'kept between tokens') +
    `<circle class="plus" cx="232" cy="108" r="17"/><text class="bt" x="232" y="113" text-anchor="middle">δ</text>` +
    A('M178 60H210Q232 60 232 89', 't') + L(206, 52, 'k, v') + A('M178 108H213', 't') + L(196, 100, 'β') +
    A('M292 84H262Q244 84 241 93') + L(268, 76, 'Sᵀk') + A('M249 112H290', 't') + L(270, 106, 'k δᵀ', 't') + A('M178 120H262Q272 120 272 130V142H290') + L(262, 140, 'a', 'm', 'end') +
    A('M178 40H354V32', 't') + L(266, 32, 'q') +
    A('M416 96H444', 't') + L(430, 86, 'Sᵀq', 't') + B(446, 74, 82, 44, 'norm · gate') + A('M178 176H487V120') + A('M528 96H546', 't') + B(548, 74, 40, 44, 'out') + A('M568 118V138', 't') + L(568, 152, 'y', 't'),
    'The recurrent layer keeps a matrix S. It predicts the value for a key, writes back a part of the error, and reads with the query.');

  const sc = rnd(30).map((v, i) => i > 22 ? .55 + v * .45 : v * v), thr = .5;
  const dAtt = V(600, 232,
    L(12, 152, 'x', 't', 'start') + A('M24 148H44') + `<path class="na" d="M44 86V190"/>` + A('M44 86H56') + A('M44 190H56') +
    B(58, 66, 104, 40, 'index', '4 queries') + B(58, 170, 104, 40, 'attention', '16 queries') +
    sc.map((v, i) => `<rect class="bar${v >= thr ? ' on' : ''}" x="${182 + i * 13.6}" y="${62 - v * 44}" width="9.6" height="${v * 44}" rx="1.5"/><rect class="blkc${v >= thr ? ' on' : ''}" x="${182 + i * 13.6}" y="68" width="9.6" height="16" rx="2"/>`).join('') +
    `<path class="cut" d="M176 ${62 - thr * 44}H596"/>` + L(170, 66 - thr * 44, 'the 512 best', 'o', 'end') + L(182, 11, 'the conversation, in blocks of four tokens', 'm', 'start') + L(596, 11, 'newest', 'm', 'end') +
    A('M162 76H179') + sc.map((v, i) => v >= thr ? `<path class="pick" d="M${186.8 + i * 13.6} 86V132"/>` : '').join('') +
    B(182, 134, 404, 30, 'keys and values of the chosen tokens only', '', 'soft') + A('M384 164V170', 't') +
    A('M162 190H196', 't') + B(198, 170, 150, 40, 'softmax', 'over ≤ 2,051 tokens') + A('M348 190H366', 't') + B(368, 170, 110, 40, 'Σ α V', 'then a gate') + A('M478 190H496', 't') + B(498, 170, 52, 40, 'out') + A('M550 190H574', 't') + L(588, 194, 'y', 't'),
    'The attention layer scores every block of four tokens with a small index, keeps the 512 best blocks, and attends only to their tokens.');

  const pickE = new Set([19, 41, 77, 102, 140, 163, 201, 238]);
  const dExp = V(600, 232,
    L(12, 112, 'x', 't', 'start') + A('M24 108H40') + `<path class="na" d="M40 108V196H354"/>` + A('M338 196H354') + A('M40 108H52') +
    B(54, 86, 86, 44, 'router', '256 scores') + A('M140 108H162') +
    `<g class="nb state"><rect x="164" y="18" width="180" height="150" rx="10"/>${(() => { let g = ''; for (let i = 0; i < 256; i++) g += `<circle class="ex${pickE.has(i) ? ' on' : ''}" cx="${176 + (i % 16) * 10.4}" cy="${30 + Math.floor(i / 16) * 8.6}" r="${pickE.has(i) ? 4 : 2.4}"/>`; return g; })()}</g>` +
    L(254, 184, '256 experts, the 8 best run', 'm') +
    [...pickE].map(i => `<path class="pick" d="M${176 + (i % 16) * 10.4} ${30 + Math.floor(i / 16) * 8.6}L398 ${80 + [...pickE].indexOf(i) * 8}"/>`).join('') +
    B(400, 70, 112, 76, 'Σ pₑ Fₑ(x)', 'weighted sum') + B(356, 176, 116, 40, 'shared expert', 'always runs') + A('M472 196H536V126', 't') + L(504, 188, '× gate') +
    `<circle class="plus" cx="536" cy="108" r="15"/><text class="bt" x="536" y="113" text-anchor="middle">+</text>` + A('M512 108H519', 't') + A('M551 108H574', 't') + L(588, 112, 'y', 't'),
    'A router scores 256 experts. The eight best run on the token, and a shared expert always runs.');

  const dNg = V(600, 216,
    ['t − 2', 't − 1', 't'].map((n, i) => B(12 + i * 52, 30, 46, 34, n)).join('') + L(86, 20, 'the last three tokens') +
    `<path class="na" d="M35 64V74M139 74H20V160"/>` + A('M20 160H60') + A('M87 64V84') + A('M139 64V84') + [35, 87, 139].map(x => `<circle class="jn" cx="${x}" cy="74" r="3"/>`).join('') +
    B(62, 86, 104, 36, '8 hashes', 'of two tokens') + B(62, 142, 104, 36, '8 hashes', 'of three tokens') + A('M166 104H200') + A('M166 160H200') +
    `<g class="nb state"><rect x="202" y="24" width="150" height="170" rx="10"/>${Array.from({length: 16}, (_, i) => `<rect class="gc" x="${212 + (i % 8) * 16.6}" y="${36 + Math.floor(i / 8) * 76}" width="12.6" height="70" rx="2"/><rect class="gc on" x="${212 + (i % 8) * 16.6}" y="${36 + Math.floor(i / 8) * 76 + 8 + (i * 37 % 52)}" width="12.6" height="4"/>`).join('')}</g>` + L(277, 210, '16 tables, 10 million rows each') +
    A('M352 108H378', 't') + B(380, 86, 96, 44, '16 rows', '2,048 numbers') + A('M476 108H496', 't') + B(498, 86, 90, 44, 'gates', 'one per stream') + A('M543 130V156', 't') + bus4(380, 592, 164) + L(380, 208, 'added to the four streams before layer 2', 'm', 'start'),
    'The last two and three tokens are hashed into sixteen table rows. Joined end to end, they are gated into the four streams.');

  const lg = rnd(46).map((v, i) => [3, 11, 17, 26, 34, 40].includes(i) ? .62 + v * .38 : v * .46);
  const dExit = V(600, 216, bus4(10, 110, 92) + L(10, 82, 'after layer 40', 'm', 'start') + A('M110 105H130', 't') + B(132, 83, 62, 44, 'mean', 'gated') + A('M194 105H214', 't') + L(204, 96, 'x', 't') +
    B(216, 83, 112, 44, 'output table', '248,320 rows') + A('M328 105H346', 't') +
    lg.map((v, i) => `<rect class="bar${v > .6 ? ' on' : ''}" x="${350 + i * 3.9}" y="${150 - v * 110}" width="2.7" height="${v * 110}" rx="1"/>`).join('') + L(440, 168, 'one score for every token') +
    A('M532 105H546', 't') + B(548, 83, 44, 44, 'best', '20'),
    'After the last layer a gated mean of the streams is multiplied with the output table. The twenty best scores are kept.');

  /* ---------- the anatomy ---------- */
  const eq = rows => `<dl class="eqs">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  const chip = rows => `<dl class="chips">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  const hw = (id, t) => `<a href="#machine" data-step="${id}">${t}</a>`;
  const AN = [
    ['The four streams', '81 mixers', 'Every block reads the streams and writes to them in the same way.', dStreams, [
      ['Ĥ<sub>s</sub> = H<sub>s</sub> ÷ rms(H<sub>s</sub>) · (1 + w<sub>s</sub>)', 'Each stream is brought to a common size: rms = √( mean of squares + 10<sup>−6</sup> ).'],
      ['m = σ( U · silu( D Ĥ ÷ 4 ) )', 'One gate per number, through a bottleneck of 256: D takes 8,192 numbers to 256, U takes them back.'],
      ['x = ¼ Σ<sub>s</sub> m<sub>s</sub> ⊙ Ĥ<sub>s</sub>', 'The block sees one vector of 2,048 numbers.'],
      ['c = 2 σ( C Ĥ ÷ 4 )', 'Four numbers between 0 and 2.'],
      ['H<sub>s</sub> ← H<sub>s</sub> + c<sub>s</sub> · f(x)', 'The result goes to every stream, with its own weight.']],
      'With one stream, m = 1, c = 1 and no division by four, this is the residual connection of a plain transformer. Here the model learns what each block reads and where its result goes.',
      [['streams', '4 × 2,048'], ['bottleneck of the gates', '256'], ['mixers per token', '40 + 40, and 1 at the exit']], hw('mix', 'On the chip: the column processor')],
    ['Recurrent layer', '30 layers', 'A memory of fixed size, corrected a little by every token.', dRec, [
      ['(q, k, v) = silu( conv<sub>4</sub>( W x ) )', 'Query, key and value of the token. The convolution looks at the last four tokens. 16 heads of q and k serve 32 heads of v.'],
      ['k ← k ÷ √( |k|² + ε ) &emsp; q ← q ÷ ( √128 · √( |q|² + ε ) )', 'Per head, ε = 10<sup>−6</sup>. The key gets a length just below 1.'],
      ['a = exp( −e<sup>A</sup> · softplus( W<sub>a</sub> x + b ) )', 'How much to keep. Between 0 and 1, one number per head.'],
      ['β = σ( W<sub>b</sub> x )', 'How much to learn. Between 0 and 1, one number per head.'],
      ['S ← a · S', 'Forget.'],
      ['δ = β · ( v − S<sup>T</sup> k )', 'Ask the memory for the value of this key. δ is a part of the error.'],
      ['S ← S + k δ<sup>T</sup>', 'Write the correction.'],
      ['y = W<sub>o</sub> ( g ⊙ norm( S<sup>T</sup> q ) ⊙ σ( W<sub>z</sub> x ) )', 'Read with the query, normalise, gate, project.']],
      'Let r be the faded old answer of the memory to this key. After the write it answers r + β |k|² ( v − r ), and |k|² is 1 up to ε: almost exactly (1 − β) r + β v. This is the delta rule of Widrow and Hoff (1960), applied once per token. <b>The state has a fixed size</b>: 32 heads of 128 × 128 numbers per layer, whatever the length of the conversation. The formulas are in real numbers; the engine adds fixed-point shifts, rounding and saturation.',
      [['state per layer', '524,288 numbers'], ['all 30 layers', '15,728,640'], ['work per token', 'the same at any length']], hw('rec', 'On the chip: the recurrent unit')],
    ['Attention layer', '10 layers', 'Sparse attention: exact recall of chosen old tokens.', dAtt, [
      ['κ<sub>b</sub> = rot<sub>b</sub>( norm( ¼ Σ<sub>t ∈ b</sub> i<sub>t</sub> ) )', 'One index key per complete block b of four tokens: the mean of their raw index keys i<sub>t</sub>, rotated at the position of the block’s first token.'],
      ['score(b) = Σ<sub>h = 1…4</sub> max( 0, ⟨ ι<sub>h</sub> , κ<sub>b</sub> ⟩ )', 'Four index queries ι of the new token, rotated at its own position, score every complete block. The model also divides by √128, which changes no order.'],
      ['B = the 512 best blocks, and the unfinished block', 'At length n a query sees 4 · min( 512, ⌊n ÷ 4⌋ ) + n mod 4 ≤ 2,051 tokens. On the engine the earlier block wins between equal scores.'],
      ['α<sub>j</sub> = softmax<sub>j ∈ B</sub>( ⟨ q<sub>h</sub> , K<sub>j</sub> ⟩ ÷ 16 )', '16 query heads, each with its own softmax over the chosen tokens. Eight heads share one head of keys and values.'],
      ['y = W<sub>o</sub> ( σ(g<sub>h</sub>) ⊙ Σ<sub>j</sub> α<sub>j</sub> V<sub>j</sub> )', 'Weighted values of all heads side by side, a gate, a projection.']],
      'A block that no index query likes scores exactly zero, so equal scores are common. The released code, as called by default, leaves the choice among them to its library. <b>We fix the rule</b>, because a machine that must give the same answer on every path needs one. A longer conversation costs a longer scan of index keys; the attention itself stays bounded.',
      [['keys and values per token and layer', '1,024 numbers'], ['index key per block of four', '128 numbers'], ['visible to one query', '≤ 2,051 tokens']], hw('idx', 'On the chip: index and attention')],
    ['Experts', '40 layers', 'Most of the model, and the part a token uses least of.', dExp, [
      ['r = G x', '256 scores, one per expert.'],
      ['E = the 8 largest of r', 'On the engine the lower number wins a tie. The reference code states no rule.'],
      ['p<sub>e</sub> = exp(r<sub>e</sub>) ÷ Σ<sub>e′ ∈ E</sub> exp(r<sub>e′</sub>)', 'The weights of the chosen eight add up to 1. The reference takes the softmax over all 256 and rescales the eight, which is the same.'],
      ['F<sub>e</sub>(x) = D<sub>e</sub> ( silu( A<sub>e</sub> x ) ⊙ B<sub>e</sub> x )', 'An expert is three matrices: 2,048 → 512, twice, and 512 → 2,048.'],
      ['y = σ( ⟨s, x⟩ ) · F<sub>sh</sub>(x) + Σ<sub>e ∈ E</sub> p<sub>e</sub> F<sub>e</sub>(x)', 'F<sub>sh</sub> is the shared expert. It always runs.']],
      'An expert has 3,145,728 weights. The 10,240 routed experts hold <b>32.2 billion weights</b>, nearly all of a network that is nominally 35 billion, and one token uses 8 of 256 in each layer. So tokens that travel together should share experts, and an expert that no token chose should never leave memory.',
      [['weights per expert', '3.15 million'], ['experts', '40 × 256'], ['used by one token', '3.1%']], hw('exp', 'On the chip: router and expert loop')],
    ['n-gram table', 'layer 2', 'A very large table, read 16 rows at a time.', dNg, [
      ['h<sub>j</sub> = ( t<sub>0</sub> m<sub>0</sub> ⊕ t<sub>1</sub> m<sub>1</sub> [ ⊕ t<sub>2</sub> m<sub>2</sub> ] ) mod p<sub>j</sub>', 'Eight hashes of the last two tokens and eight of the last three. ⊕ is exclusive or, p<sub>j</sub> a prime, and each hash indexes its own part of the table.'],
      ['e = ( row h<sub>1</sub> , … , row h<sub>16</sub> )', '16 rows of 128 numbers, joined end to end.'],
      ['γ<sub>s</sub> = ⟨ norm( P<sub>k</sub> e )<sub>s</sub> , Ĥ<sub>s</sub> ⟩ ÷ √2048', 'How well the rows agree with stream s.'],
      ['u<sub>s</sub> = σ( sign(γ<sub>s</sub>) √|γ<sub>s</sub>| ) · P<sub>v</sub> e', 'The gated correction of stream s.'],
      ['H<sub>s</sub> ← H<sub>s</sub> + u<sub>s</sub> + silu( conv( norm( u<sub>s</sub> ) ) )', 'The convolution has four taps: the corrections of tokens t − 9, t − 6, t − 3 and t.']],
      'The table has 20.5 billion numbers, more than half as many as the whole network. A token reads 2,048 of them. They are a learned hint about the pair and the triple of tokens just seen. Hashes collide, so a row does not name one pair.',
      [['rows', '160 million'], ['on the board', '14.1 GB'], ['read per token', '16 rows']], hw('ngram', 'On the chip: the exchange with the processor')],
    ['Exit', 'once', 'From the streams to the next token.', dExit, [
      ['x = ¼ Σ<sub>s</sub> m<sub>s</sub> ⊙ Ĥ<sub>s</sub>', 'A last gated mean. Nothing is written back.'],
      ['z = W<sub>out</sub> x', '248,320 scores: one for every token of the vocabulary.'],
      ['next = a choice among the best of z', 'Greedy: the largest. Sampling on this engine: one of at most 20.']],
      'The output table has 509 million weights and is read only when scores are wanted. Ordinary prompt passes skip the exit.',
      [['scores per token', '248,320'], ['returned by the chip', '20 per column'], ['in ordinary prompt passes', 'skipped']], hw('exit', 'On the chip: ranking')],
  ];
  list.innerHTML = AN.map(a => `<button type="button">${a[0]}<em>${a[1]}</em></button>`).join('');
  const btn = [...list.querySelectorAll('button')];
  const go = i => {
    btn.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    const [n, , ask, d, e, say, c, link] = AN[i];
    pane.innerHTML = `<h3>${n}</h3><p class="ask">${ask}</p><div class="anat"><div>${d}</div><div><p class="why">${say}</p>${chip(c)}<p class="tohw">${link}</p></div></div>${eq(e)}`;
    net.querySelectorAll('.hl').forEach(x => x.classList.remove('hl'));
    net.querySelectorAll(`[data-go="${i}"]`).forEach(x => x.classList.add('hl'));
  };
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(btn.indexOf(b)); });
  net.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { go(+g.dataset.go); pane.scrollIntoView({block: 'nearest', behavior: 'smooth'}); } });
  pane.addEventListener('click', e => { const a = e.target.closest('a[data-step]'); if (a && window.MACHINE) window.MACHINE(a.dataset.step); });
  go(0);
})();
