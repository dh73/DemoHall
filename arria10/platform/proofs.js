'use strict';
/* Proofs: the idea of an invariant, coverage on the block diagram, claims, one counterexample, defects; then the
   changes to compiled kernels, the published comparisons and the open items. */

/* ---------- invariant picture ---------- */
{
  const draw = () => {
    const dot = (x, y, c = 'st') => `<circle class="${c}" cx="${x}" cy="${y}" r="6"/>`;
    $('#induct').innerHTML = svg(560, 300, `<defs><marker id="ia" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4 0 8z" fill="var(--paper)"/></marker></defs>
      <rect class="all" x="2" y="2" width="556" height="296" rx="18"/>${T(20, 28, 'all states S', 'lb')}
      <rect class="safe" x="66" y="40" width="430" height="244" rx="60"/>${T(112, 68, 'p holds', 'lb')}
      <ellipse class="inv" cx="282" cy="172" rx="180" ry="92"/>${T(282, 104, 'invariant I', 'lb w', 'middle')}
      <ellipse class="rea" cx="272" cy="184" rx="124" ry="58"/>${T(272, 232, 'reachable states', 'lb w', 'middle')}
      <path class="go" d="M196 182L238 164M250 164L300 188M312 187L352 168" marker-end="url(#ia)"/>
      ${dot(190, 184, 'st s0')}${T(190, 208, 'S₀', 'lb w', 'middle')}${dot(245, 162)}${dot(306, 190)}${dot(358, 166)}
      ${dot(526, 60, 'st bad')}${dot(530, 150, 'st bad')}${dot(522, 240, 'st bad')}${T(530, 278, 'p fails', 'lb b', 'middle')}`, 'Nested sets: reachable states inside the invariant, inside the states where p holds. States where p fails lie outside.') +
      '<ol class="steps3"><li><b>S₀ ⇒ I</b>the start lies in I</li><li><b>I ∧ A ∧ T ⇒ I′</b>every step stays in I</li><li><b>I ⇒ p</b>p holds in all of I</li></ol>';
  };
  draw();
}

/* ---------- coverage on the block diagram ---------- */
{
  const keys = 'app rt mmd drv hmem pcie hip rd wr desc msi perf tap closure h2d d2h pay muxa init pipe muxb kline ctl prr prl bridge wcheck patrol emif ecc ddr rst guard prc pll kpll cra mem rom lgate adp ring copy triad arb'.split(' ');
  const cls = k => 'c-' + (PLAT.B[k].c || 'no');
  const view = sheetView($('#cover'), $('#coverinfo'), () => `<p class="how">${phone() ? 'Tap' : 'Click'} a block to read its main property.</p>`, () => keys, cls, () => '',
    k => { const b = PLAT.B[k], q = b.c; return `<p><b>${b.n}</b> ${q ? PLAT.COV[q] : 'outside the proofs'}</p>` + (b.f ? `<p class="eq">${b.f}</p>` : '') + (b.m ? `<p>${b.m}</p>` : b.f ? '' : `<p>${b.d}</p>`); });
  view.draw();
  $('#coverkey').innerHTML = ['pr', 'rd', 'as', 'sm'].map(c => `<span><i class="sw c-${c}"></i>${PLAT.COV[c]}</span>`).join('');
  if (!calm && !phone()) { let first = true; watch($('#cover'), () => { if (first) { first = false; const g = $('#cover [data-k=rd]'); g && g.dispatchEvent(new MouseEvent('click', {bubbles: true})); } }); }
}

/* ---------- main properties ---------- */
$('#props').innerHTML = [['Transfer lists', 'G (write(d) ⇒ count(d) = 0)', 'The finish of copy d is written at most once.', 'invariant of 277 clauses'],
  ['Interrupt writer', 'sent(interrupt<sub>d</sub>, t) ⇒ ∃ k &lt; t : sent(flag<sub>d</sub>, k)', 'For a copy d to the host, the flag leaves the card before the interrupt.', 'theorem over all runs'],
  ['Copy buffer', 'G (damaged(line) ⇒ ¬sent(line))', 'A line marked as uncorrectable is not sent to the host.', '1-step induction'],
  ['Arbiters', 'returned ⊑ accepted', 'Reply k belongs to request k, with up to 64 reads open.', 'queue invariant and theorem'],
  ['Zero fill', '∀ a : G (ready ⇒ zeroed(a))', 'Every one of 33,554,432 lines is cleared before use.', 'induction over the address counter'],
  ['Register port', 'G (read ⇒ F<sub>≤8208</sub> reply)', 'A waiting read gets a reply or a timeout value, even when the rest has stopped.', '3-step induction'],
  ['Launch gate', 'G (start(s) ⇒ ¬busy(s))', 'None of the 32 kernel slots is started while it runs.', '1-step induction'],
  ['Launch gate', 'ready(s) ⇒ served(s) within 63 commands', 'A slot that stays ready lets at most 62 other commands pass.', 'theorem, 2-step induction'],
  ['Kernel region', 'G (¬checked ⇒ ¬(request ∨ reply ∨ interrupt))', 'No request, reply or interrupt leaves the region before the shell has checked the image, whatever the kernel does.', 'all pins of the region free'],
  ['Kernels', '¬memory access W first command', 'No read or write of memory before the first register command.', 'selected kernels, some under a condition']]
  .map(([b, f, m, h]) => `<li><b>${b}</b><span class="f">${f}</span><span>${m}</span><small>${h}</small></li>`).join('');

/* ---------- assumptions, limits, claims ---------- */
{
  const li = a => a.map(([b, t]) => `<li><b>${b}</b>${t}</li>`).join('');
  $('#assume').innerHTML = li([['PCIe controller', 'A reply carries the bytes that were requested. A request hits at most one register window.'], ['Memory controller', 'Every request is served, and reads return in order.'],
    ['Clocks', 'Their order and ratio are free. Some safety proofs also let a clock stop. A proof that something happens in time needs running clocks.'], ['Driver', 'No register access before the start-up reset ends. The list of copies moves only when no copy is open.'], ['Kernels', 'No memory access before the first register command. Checked for selected kernels. For two renders the result has a condition.']]);
  $('#outside').innerHTML = li([['Fixed blocks of the chip', 'PCIe, DDR4 and configuration hardware. Simulated with Altera’s models.'], ['Arithmetic of kernels', 'Compared with a reference on the host, pixel by pixel.'], ['Every byte of a whole copy', 'From end to end. Compared on the board.'],
    ['Software', 'Driver, board library and runtime. Tested.'], ['Signal timing', 'Checked by the timing analysis of Quartus.']]);
  const order = [['s1', 'Proven'], ['cond', 'Proven under a condition not proven here'], ['open', 'Open'], ['sim', 'Simulated or reviewed'], ['ext', 'Assumed rule'], ['cex', 'Counterexample']];
  $('#claims').innerHTML = '<div class="cells">' + order.map(([k, t]) => `<i class="${k}" data-tip="${t}"></i>`.repeat(D.classes[k] || 0)).join('') + '</div><div class="key">' + order.map(([k, t]) => `<span><i class="${k}"></i><b>${D.classes[k] || 0}</b>${t}</span>`).join('') + '</div><p class="note">An entry is one property or a group of them, for one block and size. The counterexamples exposed defects, deliberate faults and mistakes in proposed rules.</p>';
}

/* ---------- the tag queue: scripted replay of the counterexample's key steps ---------- */
{
  $('#qprop').innerHTML = 'G ¬(push ∧ count = 4 ∧ ¬pop)';
  const S = [[0, 1, 0, 'Each read from the host carries a numbered tag. A finished tag waits in a queue with four places until it can be used again.'],
    [1, 0, 1, 'The card’s memory stalls. The exit of the queue stays shut: no pop.'], [2, 0, 1, 'More reads finish. Each one pushes its tag.'], [3, 0, 1, 'count = 3'], [4, 0, 1, 'count = 4. The queue is full.'],
    [5, 0, 1, 'A fifth push arrives. There is no place left for its tag. A guard in the shell would notice it and stop the copy.']];
  const F = [[0, 1, 0, 'The fix watches the queue. A reply is accepted only if at most one tag was waiting one clock cycle before.'], [1, 0, 1, 'The exit is shut again and one tag waits.'], [2, 0, 1, 'Two tags wait. New replies now stay in the PCIe buffer.'], [2, 0, 2, 'The replies wait there until a tag leaves the queue.'], [1, 1, 1, 'The exit opens and the replies continue. No tag is lost.']];
  let fix = 0, k = 0, tm = 0;
  const show = () => {
    const [n, open, wait, t] = (fix ? F : S)[k], p = phone(), qy = p ? 168 : 0, held = fix && n >= 2;
    const tag = (x, y, c, w = 'tag') => `<rect class="slot ${c}" x="${x}" y="${y}" width="66" height="84" rx="10"/>` + (w ? T(x + 33, y + 49, w, 't wt', 'middle') : '');
    let s = T(0, 18, 'Finished tags', 't') + T(0, 37, 'push', 's') + T(p ? 0 : 246, 18 + qy, 'Queue', 't') + T(p ? 0 : 246, 37 + qy, 'four places', 's');
    for (let i = 0; i < (n > 4 ? 0 : wait); i++) s += tag(p ? i * 74 : 84 - i * 78, 52, 'in');
    s += [0, 1, 2, 3].map(i => tag(p ? 224 - i * 74 : 468 - i * 74, 52 + qy, i < n ? 'full' : '', i < n ? 'tag' : '')).join('');
    const ex = p ? 302 : 560; s += `<rect class="gate${open ? '' : ' shut'}" x="${ex}" y="${(open ? 36 : 52) + qy}" width="18" height="${open ? 12 : 84}" rx="4"/>` + T(ex + 9, 156 + qy, open ? 'pop' : 'no pop', 's', 'middle');
    if (n > 4) s += p ? tag(0, 52, 'over', 'fifth') : tag(166, 52, 'over', 'fifth');
    if (wait && n < 5) s += held ? (p ? '<rect class="gate shut" x="0" y="144" width="140" height="10" rx="4"/>' + T(150, 154, 'held back', 's') : '<rect class="gate shut" x="186" y="52" width="18" height="84" rx="4"/>' + T(195, 156, 'held back', 's', 'middle')) : (p ? '<path d="M33 143v18m-8-8l8 9 8-9" fill="none" stroke="var(--ink)" stroke-width="2.4"/>' : '<path d="M160 94h66m-9-8l9 8-9 8" fill="none" stroke="var(--ink)" stroke-width="2.4"/>');
    $('#queue').innerHTML = p ? svg(345, 332, s, t) : svg(610, 166, s, t); $('#qtext').textContent = t;
  };
  const halt = () => { clearInterval(tm); tm = 0; $('#qplay').textContent = 'Play'; $('#qplay').setAttribute('aria-pressed', false); };
  const next = () => { k = (k + 1) % (fix ? F : S).length; show(); };
  $('#qstep').onclick = () => { halt(); next(); };
  $('#qplay').onclick = () => { if (tm) return halt(); tm = setInterval(next, 2600); $('#qplay').textContent = 'Pause'; $('#qplay').setAttribute('aria-pressed', true); next(); };
  $$('#qfix button').forEach(b => b.onclick = () => { press($('#qfix'), b); fix = +b.dataset.f; k = 0; show(); });
  show(); if (!calm) { let first = true; watch($('#queue'), () => { if (first) { first = false; $('#qplay').click(); } }, halt); }
}

/* ---------- changes to compiled kernels ---------- */
{
  const F = [
    {w: 'Generated hardware, all our builds', t: 'Counting finished runs', p: 'The host reads a counter of finished runs, and the read clears it. A run that finished in the same clock cycle was cleared before it was seen.',
      a: 'after a read:  count ← 0', b: 'after a read:  count ← count − value_read', r: ['1 of 32', '0 of 32', 'finishes lost in simulation']},
    {w: 'Generated hardware, all our builds', t: 'Reset on the clock edge', p: 'The generated resets act at any moment. On this chip one of them drives about 4,800 registers and missed the time limit at 300 MHz. The reset now acts on the clock edge.',
      a: 'always_ff @(posedge clock or negedge resetn)', b: 'always_ff @(posedge clock)', r: ['−1.45 ns', 'met', 'worst margin of the reset at 300 MHz']},
    {w: 'Block in front of the kernel', t: 'Waiting for open reads', p: 'A kernel can report “done” while its load units still read ahead. Started again at that moment, it worked on data shifted by one memory line. The launch gate now holds the start.',
      a: 'start → kernel', b: 'start → wait until  stopped ∧ quiet ≥ 256 clocks → kernel', r: ['3 of 3', '0 of 3', 'board runs with wrong data, with the delay in our board library switched off. Other parts of the shell also changed between these builds']},
    {w: 'Our C++ code, Time Reversal render', t: 'Addresses inside the buffer', p: 'With a plain counter as address, the load units read ahead, beyond the end of both buffers. Addresses by row and column stay inside.',
      a: 'cur = A[i];', b: 'cur = A[min(row, H - 1) * W + x];', r: ['reads ahead', 'stays inside', 'load units in the build']}];
  $('#fixes').innerHTML = F.map(f => `<li><p class="where">${f.w}</p><h3>${f.t}</h3><p>${f.p}</p><div class="code"><code class="old"><span>before</span>${f.a}</code><code class="new"><span>after</span>${f.b}</code></div><dl><div><dd>${f.r[0]}</dd><dt>before</dt></div><div><dd class="ok">${f.r[1]}</dd><dt>after</dt></div><p>${f.r[2]}</p></dl></li>`).join('');
}

/* ---------- open items ---------- */
{
  const O = [['Register writes with no bytes', 'In simulation, a one-word register write with no bytes selected makes the shell drop the next packet. Our driver never sends such a write. A correction passes 11 of 11 simulation cases. It is not in this shell and waits for the next one.'],
    ['Time Reversal got slower', 'This render ran at 77.7 frames per second on the shell before this one and runs at 57.9 now. Both its kernel and the shell changed. The share of each is not measured.'],
    ['Memory triad got slower', 'It reached 14.4 GB/s on the shell before this one. In simulation, most of the loss comes from the new check of memory writes.'],
    ['Small memory writes are slow', 'A write that covers part of a 64-byte line takes about 0.13 µs, estimated from copy speed. These writes run one at a time.'],
    ['Memory errors that cannot be corrected', 'In early December a test injected such an error and the PC stopped responding. The change that followed passed its proofs and simulations. The test has not been repeated on the card.'],
    ['Open proofs', `${D.classes.open} entries of the proof record are open and ${D.classes.cond} rest on a condition that is not proven there.`],
    ['OpenCL on the card', 'Test programs ran on the CPU, and one test image met its timing on an earlier shell. No OpenCL host program has run on the card yet.'],
    ['Other connectors', 'Network, display and expansion ports are unused. Renders leave the card over PCIe.']];
  $('#openlist').innerHTML = O.map(([b, p]) => `<li><i aria-hidden="true"></i><b>${b}</b><span>${p}</span></li>`).join('');
}
