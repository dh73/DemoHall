'use strict';
(() => {
  const $ = id => document.getElementById(id), m = s => `<span class="math">${s}</span>`;

  /* ---------- engines: what each one asks, its algorithm, what it did here ---------- */
  const ENGINES = [
    ['Bounded search', 'Can the rule fail within k steps?', 1,
      '<i>Init</i>(s₀) ∧ ⋀<sub>i&lt;k</sub> <i>T</i>(s<sub>i</sub>, s<sub>i+1</sub>) ∧ ¬P(s<sub>k</sub>)',
`<b>for</b> k = 0, 1, 2, …
  <b>if</b> the formula for k is satisfiable
    path ← the model of the solver
    <b>return</b> <em>broken</em>, after replay of path
  add one more copy of T`,
      'The formula asks for a failure at exactly step k, and k = 0 tests the initial states before any step. An answer is a real path of the exported model, from reset to the failure. If there is none up to k, step k + 1 is still open.',
      '772 cover runs in the archive reached their event, the deepest after 602 clocks, and 50 in the current proofs, some of them steered by given inputs. These count runs, not states. All 18 refuted rules ended as such a path, the longest with 628 clocks.'],
    ['k-induction', 'Is the rule its own reason, if it held for k steps?', 1,
      '<i>Base</i>(k) ∧ ( P(s₀) ∧ … ∧ P(s<sub>k−1</sub>) ∧ <i>T</i><sup>k</sup> ⇒ P(s<sub>k</sub>) )',
`<b>for</b> k = 1, 2, 3, …
  <b>if</b> Base(k) fails: <b>return</b> <em>broken</em>
  <b>if</b> Step(k) has no counterexample
    <b>return</b> proven
  <i>to be complete, the step must ask for
  k + 1 states that all differ</i>`,
      'An ordinary failed step may repeat states. With all states of the path required to differ, the method is complete for finite machines, but the k it needs can be as large as 2ⁿ.',
      'The shape of 3,716 of the 3,732 archived proofs, 165 of them with help from IC3. 90% of all closed at k = 1 and the largest k is 17.'],
    ['IC3', 'Which facts are missing to make the rule inductive?', 1,
      '<i>Init</i> = F₀ ⊆ F₁ ⊆ … ⊆ F<sub>N</sub> &emsp; F<sub>i</sub> ∧ <i>T</i> ⇒ F<sub>i+1</sub>′ &emsp; F<sub>i</sub> ⇒ P &nbsp;(i &lt; N)',
`<b>if</b> Init ∧ ¬P has a model: <b>return</b> <em>broken</em>
<b>while</b> F<sub>N</sub> contains a bad state s: block(s, N)
block(s, i):
  <b>if</b> s meets Init: <b>return</b> <em>broken</em>,
     after replay of the chain from reset
  <b>while</b> F<sub>i−1</sub> ∧ ¬s ∧ T ∧ s′ has a model
    block(its first state, i − 1)
  c ← ¬s with literals dropped, as long as
      Init ⇒ c  and  F<sub>i−1</sub> ∧ c ∧ T ⇒ c′
  add c to F₁ … F<sub>i</sub>
push: copy c from F<sub>i</sub> to F<sub>i+1</sub> if F<sub>i</sub> ∧ T ⇒ c′
<b>if</b> F<sub>i</sub> = F<sub>i+1</sub>: <b>return</b> proven, J = F<sub>i</sub>
<b>else</b> N ← N + 1, and again`,
      'F<sub>i</sub> contains every state reachable in at most i steps. When two neighbours are equal, that set is inductive and inside P. Dropping literals is the heart of it: it can turn one bad state into a fact about many. A query without an answer leaves the run undecided.',
      'The index bound alone: 7,537 frames and 53,953,761 relative-induction questions, counted over blocking, generalizing and pushing. The implementation follows the published rIC3 solver and the CTG method of Hassan, Bradley and Somenzi (2013).'],
    ['Merging equal nodes', 'Do two circuits compute the same thing?', 1,
      'f ≡ g &nbsp;⇔&nbsp; f ⊕ g is unsatisfiable',
`simulate random inputs
classes ← nodes with equal signatures
<b>for</b> each pair (f, g), from the inputs upwards
  <b>if</b> f ⊕ g is unsatisfiable: replace g by f
  <b>else</b> the model splits the classes
ask the real question on what is left`,
      'Equal structure disappears by hashing, without a question. Simulation only proposes classes; a merge needs its own check. Earlier merges can make later questions simpler.',
      'Eight free products in one bound: 2,462 of 5,237 nodes merged with 357 questions. One product of a sign-extended weight and an activation: 2,826 of 4,333 nodes in 5.1 s.'],
    ['Gate algebra', 'Is this pile of gates a multiplication?', 1,
      'Σ 2<sup>i</sup> (x<sub>i</sub> − y<sub>i</sub>) ≡ 0 &nbsp;(mod 2<sup>w</sup>) &emsp; s + 2c = x + y + z',
`D ← Σ 2<sup>i</sup> (x<sub>i</sub> − y<sub>i</sub>)  as a polynomial
<b>for</b> each gate v, from the outputs downwards
  replace v by the polynomial of its gate
  <i>sum and carry of an adder together:
  s + 2c becomes x + y + z</i>
  use x² = x, and drop coefficients
  that are divisible by 2<sup>w</sup>
<b>return</b> equal  ⇔  D = 0`,
      'With x² = x, a polynomial in 0/1 variables has one normal form. After the complete reduction modulo 2<sup>w</sup>, D = 0 holds exactly if the two are equal for all inputs. A reduction that is stopped decides nothing.',
      'On the index unit it took 30 comparisons of words, settled 15 as equal and left 15 undecided, which says nothing about a difference. Its own tests cover selected multipliers of 8 to 64 bits written as plain gates.'],
    ['Affine relations', 'Which registers always move together?', 1,
      'c₀ + c₁x₁ + … + c<sub>n</sub>x<sub>n</sub> ≡ 0 &nbsp;(mod 2<sup>W</sup>)',
`V ← module spanned by sampled states (1, x₁ … x<sub>n</sub>)
<b>repeat</b>
  C ← all rows c with c · v = 0 for every v in V
  <b>if</b> C holds at reset and, taken together,
     survives every legal step
    <b>return</b> C
  V ← V + the initial state or successor
      that escapes`,
      'The annihilator of V over the ring ℤ/2<sup>W</sup> gives every affine equality between these words that holds on the samples. V can only grow finitely often. The result may include states that are never reached.',
      'It helped in the proof of the lane serializer, where it found and proved a relation between two forms of one counter. We do not claim that the proof needed it.'],
    ['Localization', 'Which registers matter at all?', 0,
      'M ⊑ M<sub>V</sub> &emsp; every register outside V is free',
`V ← registers the rule reads
<b>loop</b>
  <b>if</b> M<sub>V</sub> is proven: <b>return</b> proven
  path ← failure of M<sub>V</sub>
  <b>if</b> path runs on M: <b>return</b> <em>broken</em>
  V ← V ∪ registers the refutation used
  <i>and drop those a bounded proof did not use</i>`,
      'M<sub>V</sub> has every run of the model and more. So a proof carries over, and a failure has to be checked. A bounded refutation guides the pruning for that bound only.',
      'In the tool; we claim no Apollo Agilex proof for it.'],
    ['Exact reachability', 'What is the strongest invariant?', 0,
      'R₀ = <i>Init</i> &emsp; R<sub>i+1</sub> = R<sub>i</sub> ∪ <i>Post</i>(R<sub>i</sub>) &emsp; J = μ<i>X</i>. <i>Init</i> ∪ <i>Post</i>(<i>X</i>)',
`R ← Init, as a decision diagram
<b>repeat</b>
  N ← Post(R) \\ R
  <b>if</b> N meets ¬P: <b>return</b> <em>broken</em>, least depth
  R ← R ∪ N
<b>until</b> N = ∅
<b>return</b> proven, J = R`,
      'This is the definition itself, computed. It works when the set has a regular shape, and it gives up when the diagram grows too large.',
      'In the tool; we claim no Apollo Agilex proof for it.'],
    ['Twin registers', 'Are two copies equal from some moment on?', 1,
      'flag ⇒ ⋀ a<sub>i</sub> = b<sub>i</sub> &emsp; F ↦ flag ? F[b := a] : F[flag := 0]',
`pairs ← registers equal in simulation
        whenever flag holds
prove “flag ⇒ all pairs equal” by induction
split every function on flag
in the branch where flag holds,
  b disappears into a`,
      'The copies are equal while the flag holds. That branch is rewritten with one copy, and the other branch is kept as it was.',
      'It helped in two runs here: 349 nodes with 7 registers merged in the lane serializer, 51 in the host grant. We do not claim that the proofs needed it.'],
    ['Products as symbols', 'Does the proof need to know what × means?', 0,
      'a = a′ ∧ b = b′ ⇒ a·b = a′·b′',
`replace each product by a free word
keep only: equal inputs give equal results
<b>loop</b>
  <b>if</b> proven: <b>return</b> proven
  compare the failure with the real chip
  <b>if</b> it is real: <b>return</b> <em>broken</em>
  build the first wrong product as gates`,
      'Each successful round restores at least one product, so the rounds end. A round can also end without an answer.',
      'In the tool; we claim no Apollo Agilex proof for it. The cuts of the 128 multipliers go further: there a product may be any number at all.'],
    ['Word predicates', 'Can a lemma say x &lt; y instead of 2,000 bit facts?', 0,
      '⟨x = y⟩, ⟨x &lt; y⟩, ⟨z = x − y⟩ &emsp; as literals of IC3',
`Π ← ∅
<b>loop</b>
  run IC3 on states seen through Π
  <b>if</b> proven: <b>return</b> proven
  <b>if</b> the chain is a path: <b>return</b> <em>broken</em>
  Π ← Π ∪ predicates in the refutation
      of the step that does not exist`,
      'The solver picks its own vocabulary, from the comparisons in the source.',
      'In the tool; we claim no Apollo Agilex proof for it. The index lemmas above were written by hand. We have no evidence that it would find them.'],
  ];

  function tabs(list, pane, items, draw) {
    const L = $(list), P = $(pane);
    L.innerHTML = items; const b = [...L.querySelectorAll('button')];
    const go = i => { b.forEach((x, j) => x.setAttribute('aria-pressed', i === j)); P.innerHTML = draw(i); };
    L.addEventListener('click', e => { const x = e.target.closest('button'); if (x) go(b.indexOf(x)); }); go(0); return go;
  }
  tabs('englist', 'engpane', ENGINES.map(e => `<button type="button">${e[0]}${e[2] ? '<i></i>' : ''}</button>`).join(''), i => {
    const [n, q, , f, a, why, here] = ENGINES[i];
    return `<h3>${n}</h3><p class="ask">${q}</p>${m(f)}<div class="two"><pre class="algo">${a}</pre><div><h4>Why it is right</h4><p>${why}</p><h4>On Apollo Agilex</h4><p>${here}</p></div></div>`;
  });

  /* ---------- the 18 groups of the current proofs ---------- */
  const TH = {
    issue: ['No instruction is lost, doubled or changed', 'created = served + open &emsp; □( work ⇒ rank′ &lt; rank )', 'Every enabled, recognized instruction except the repeat opens a ticket. It stays open until the matching unit serves it, or a reset, and the launch carries the fields of that instruction.', 'Between two decodes, a rank from 5 to 0 falls on each clock that is neither idle, a decode nor a wait. So the unit cannot pass by simply standing still.', 'The data of an instruction are free at the clock on which they are sampled. Service may wait forever.'],
    journey: ['A complete pass accounts for all 40 layers', 'N = 10,440 + 16B − 36Z &emsp; 9,000 ≤ N ≤ 50,760', 'Every completed pass has 40 routings, 30 recurrent commands, up to 30 more for the upper columns, and 10 attention writes. N counts its instructions, B the repeats of an expert loop, Z the skipped loops.', 'The invariant is charged + 36Z = cursor + 16B. The ranking function V below falls with each counted instruction and stays on a wait.', 'A wrong entry, a malformed word, a 65th expert or a reset ends the observation. Services may wait forever, so this bounds work, not time.'],
    pass: ['One start, one scan, one finish', 'debt = announce + queue + execute + drain + copy + publish ≤ 1', 'An accepted start is in exactly one place at a time. Counted from the clock on which drain and end of program are seen together, the 256 places are read at clocks 1 to 256, stored at 4 to 259, and “done” comes at 260, unless the pass is cancelled or reset.', 'A token moves through six places. The step fails at k = 1 because of a state code that cannot occur, and holds at k = 2.', 'Units may answer anything, at any time. No fixed time from the start is claimed.'],
    router: ['The chip walks exactly the union of the chosen experts', 'issued(x) ⇔ ∃c : x ∈ top₈(c)', 'If the expert numbers in a column all differ, a finished walk without interruption hands over each expert of the union once, in increasing order, with its exact column mask and rank. The smaller number wins a tie.', 'One free expert and eight free thresholds. Counts above a threshold fix the list of each column, and the walk compares them.', 'Any scores. The watched expert is accepted at most once per column. What runs after the hand-over is outside.'],
    cardinal: ['At most 64 experts, in 512 + U clocks', 'U = |⋃<sub>c</sub> top₈(c)| ≤ 64 &emsp; work = 512 + U', 'The useful clocks of a walk are known exactly, for every input. The longest replayed run has 1,093 steps with set-up and loading; its walk of 64 experts uses 576.', 'Charging: each issued expert pays with one unused place in a column that chose it. No place pays twice, and there are 8 × 8 places.', 'None on scores. Scoring, start-up and waits of the receiver are not counted.'],
    dispatch: ['No expert is handed over too early', 'visible ⇒ committed ∧ age = 72 &emsp; delivered = n', 'After a start the table is busy at clocks 1 to 71 and ready at 72. The first expert can be seen at clock 73 at the earliest, and this case occurs. A waiting offer does not change. A new start cancels the round.', 'The age of the preparation fixes every stage of its pipeline. Delivered and issued experts are counted on both sides.', 'Any order of scores, starts and waits.'],
    rhythm: ['The recurrent unit has an exact rhythm', 'row 128 at t ⇒ result at t + 167 &emsp; live rows ≤ 154', 'Without a reset, the result comes 167 clocks after the 128th row, with the tag of the first, also if several tiles are in flight. On the same memory half the reader stays ahead of the writer.', 'A shift register of 167 places remembers each finished tile. Every counter in the unit is a function of it and of the rows received so far.', 'Input may pause at any row. Under these strobes at most 154 rows are live, and shadow pointers modulo 155 never collide. A memory of that size was not built or verified.'],
    sweep: ['The state update is exact', 's′ = clamp( s + ⌊k · x / 2²⁰⌉ )', '16 lanes: a signed product of 24 × 27 bits, a shift by 20 with ties to even, addition to a 30-bit state, limits at ±(2²⁹ − 1), together with the tags of the pipeline. For every value of state, key and update.', 'Each pipeline stage is tied to the one before. The reference never calls the hardware’s own rounding.', 'The row before, the key and the updates are free inputs.'],
    digitdiv: ['Division, for every pair of operands', '2<sup>j</sup>A = 2DQ + R ∧ 0 ≤ R &lt; 2D', 'All 27 digits equal the C reference. Without a reset, the result comes 31 clocks after the operands were accepted. A start while busy is ignored, and a new one can be accepted on “done”.', 'A monitor captures the accepted operands and builds each reference row with C functions. Row by row it equals the hardware.', 'No reset during the run. The number format is the engine’s own. The figures are those of the bit-level run.'],
    digitroot: ['Square root, for every operand', 'N<sub>j</sub> = Q² + R ∧ 0 ≤ R ≤ 2Q', 'All 26 digits equal the C reference. Without a reset, the result comes after 30 clocks.', 'The same plan: one digit of both machines per step. The bound on R makes Q the integer root.', 'No reset during the run. The number format is the engine’s own. The figures are those of the bit-level run.'],
    multiply: ['Multiplication, for all 2⁶⁴ operand pairs', 'p = clamp( round(x · y) ) &emsp; 5 clocks later', 'Every pair of 32-bit codes, five clocks later, once the pipeline is filled after reset. Ties, carries and zero are inside. Results too large stop at the largest number, results too small become zero, as the format defines.', 'The reference multiplies the delayed operands itself and never looks inside the hardware. k = 5 covers the pipeline.', 'The format has no infinity: exponent 255 counts as a finite number, exponent 0 as +0.'],
    logit: ['The last three steps of a score', 'v = mul( mul( float(a), s₀ ), s₁ )', 'Conversion at t − 15, first scale at t − 10, second scale at t − 5, and the score enters the ranking at t. Each stage is checked on its own real inputs, also for scores that follow without a gap.', 'Three local proofs and equalities between their ports. Substitution gives the whole.', 'The sum a, the two scales and the word number are inputs. That they belong to the intended row is not shown here.'],
    clearflow: ['At most 21 late scores', 'almost-full raised and held ⇒ late ≤ 21', 'Scores already in flight still arrive after the flag. Counted from the first clock on which the flag is seen high, there are at most 21, and 21 occurs when the flags are free inputs.', 'Follow every row through 19 stages. The missing lemma was: at a new start, no token of the last 16 clocks is in the pipeline.', 'Any program and any pattern of the flags.'],
    rank: ['The 20 best, in the right order', '∀t : |{out ≻ t}| = min( 20, |{in ≻ t}| )', 'One free threshold and one free cut in time decide both the values and which of two equal scores wins: the one that came first.', 'The list without its open place is a block of hits followed by misses. Each insertion keeps that.', 'At most 24 late scores per almost-full interval. The proof above guarantees 21.'],
    identity: ['A winner keeps its word', 'q[ahead] = (word, t) &emsp; work′ &lt; work', 'Watch any score. Count the earlier ones that are at least as good and the later ones that are better. With fewer than 20 ahead, its full 18-bit word number and its score are read at exactly that place, one clock after the address.', 'Once input stops, a measure of at most 3,711 falls on every busy clock, so the list settles.', 'At most 24 late scores per almost-full interval.'],
    bank: ['A result is read back as written', 'read(a) = last word written to a', 'For any of the 512 places: after a write and a later fetch that does not collide with one, the selected field, word number or score, reaches the host bus two clocks after a qualified grant.', 'One free address and the word last written there, followed stage by stage to the bus.', 'No read of a place in the clock in which it is written. Write and grant signals are free. The two fields need two reads.'],
    posted: ['From the ranking to the host', 'host word = entry( rank, column )', 'The largest model: 64,519 latch bits with its observers, and 836,163 AND nodes. For a free rank below 20 and a free column of eight, the host reads the last stored copy of that entry, or the mark for “empty”.', 'Ten rules follow the entry: three clocks from the scan step to the store, two from the capture in the column. The wait for the grant varies. The proof is one step.', 'The scores are free. This is where the pair 1.0 and 0.5 was found.'],
    floor: ['Weak scores may be dropped', 'dropped(v) ⇒ |{earlier ≥ v}| ≥ 20', 'A score may go early only if 20 earlier ones are at least as good. Ties go to the earlier one, so the drop is safe.', 'Once 20 entries are valid, the worst kept score, or a cautious stored bound of it, justifies the drop. Twenty earlier scores are then at least as good.', 'Experiment. It assumes at most 24 late scores. Not built: at the modelled pace of the memory it saves 0.0042%.'],
  };
  const J = Object.keys(TH), num = x => Number(x).toLocaleString('en-US');
  tabs('thlist', 'thpane', J.map(j => `<button type="button">${RULES[j].title}<em>${RULES[j].n}</em></button>`).join(''), i => {
    const j = J[i], [n, f, say, how, free] = TH[j], r = RULES[j];
    return `<h3>${n}</h3>${m(f)}<div class="two even"><div><h4>What it says</h4><p>${say}</p><h4>Assumptions</h4><p>${free}</p></div><div><h4>Why it is inductive</h4><p>${how}</p></div></div>
      <dl class="chips"><div><dt>rules</dt><dd>${r.n}</dd></div><div><dt>depth k</dt><dd>${r.k}</dd></div><div><dt>latch bits</dt><dd>${num(r.regs)}</dd></div><div><dt>AND nodes</dt><dd>${num(r.ands)}</dd></div><div><dt>refinement rounds</dt><dd>${r.cti}</dd></div><div><dt>processor time</dt><dd>${r.cpu < 1 ? r.cpu.toFixed(2) : num(r.cpu.toFixed(1))} s</dd></div></dl>
      <details${innerWidth > 820 ? ' open' : ''}><summary>The rules as the tool reads them, abbreviated</summary><div class="sva">${r.rules.map(([a, c, t]) => `<div><b>${a}${c > 1 ? ` <i>× ${c}</i>` : ''}</b><code>${t}</code></div>`).join('')}</div></details>`;
  });

  /* ---------- lemma library: statement, reason, and the broken twin that was caught ---------- */
  const LEM = [
    ['n', 'Width of an index score', 'Σ ≤ 4 · 128 · 2³⁰ = 2³⁹', 'The endpoint is reached, so 40 bits are needed', '39 bits'],
    ['n', 'Weight mass', '|Σ xw| ≤ 256 · Σ|w|', 'Triangle inequality, one pair per step', null, 'First and last step shown by traces'],
    ['n', 'Pairs of products', '2³⁰ + 2³⁰ = 2³¹ &gt; 2³¹ − 1', 'Index sum on the processor: two products of signed 16-bit numbers can overflow a 32-bit lane, so each pair is widened before it is added', 'A narrow pair'],
    ['n', 'Key times update', 'k · Δ fits in 51 signed bits', 'Bounded at the endpoints of both factors', 'A product one bit too narrow'],
    ['n', 'Rounding with prepared carries', 's + ⌊p / 2²⁰⌉ = one of two sums', 'Both carries are computed and the late bit selects. Compared after rounding and limits, for a 50-bit product', 'Ties always up', 0, 1],
    ['n', 'A wider update keeps old results', 'old limit not reached ⇒ new(Δ) = old(Δ)', 'At 23 fraction bits. The extra bit matters only where the old unit clipped. The new limit can still clip', 'Old limits kept'],
    ['n', 'Bound from half of the bits', 'w = 16h + r, 0 ≤ r ≤ 15 ⇒ r·x ≤ 15 · max(x, 0)', 'The low half of a weight adds at most this much. Not built: it saved too little', 'Always the largest r'],
    ['n', 'Norm of what was left out', '‖e‖² = 2048 + 8 · #{ r ∈ {0, 3} }', 'A different split, w = 4h + r with e = 2r − 3: each of 2,048 entries adds 1 or 9. The root can reach 136, so it needs an unsigned byte. Not built', 'A signed byte'],
    ['n', 'Price of a guess', 'three probabilities in steps of 1/256: exact in 24 bits', 'The largest scaled numerator is 2⁶³. Division and the measured costs are outside', 'A cut numerator'],
    ['n', 'Sums on the processor', '|lane| ≤ 2²³ · pairs', 'Byte weights, sign-extended, at most 128 pairs per lane. Widen each lane first, then add the lanes', 'Add first, widen later'],
    ['o', 'Number of runs', '2 · runs ≤ seen + open', 'Four cases for the next block', 'A list one entry short'],
    ['o', 'Which gaps to skip', 'cost(skip long) ≤ cost(skip short)', 'Exchange argument: with a fixed number of list entries, skipping the largest empty gaps moves the fewest tiles. The delay of commands is outside', 'Order reversed'],
    ['o', 'Eight best experts', '∀t : |{out ≥ t}| = min(8, |{in ≥ t}|)', 'Better entries always form a prefix. 165 clauses', 'First comparison inverted'],
    ['o', 'Every expert once', 'transferred(x) ⇔ selected(x) ∧ x &lt; cursor', 'For a watched expert that occurs at most once in a frozen column, at each step of the walk. 41 clauses', 'Wrong rank sent'],
    ['o', 'Best 512, digit by digit', 'rank + |larger, already excluded| = 512', 'One step of a radix search with 4-bit digits on 40-bit scores keeps the sum, if the counts it is given are consistent', 'Strict instead of ≤'],
    ['o', 'First of equal values', 'i* = min{ i : u<sub>i</sub> = max u }', 'Proven for one to four supplied candidates', 'The last one wins'],
    ['o', 'No slot is missed', 'slot ∈ selected ⇒ slot ∈ some run', 'The four-slot group lies inside its tile', 'Last tile left out', 0, 1],
    ['o', 'Work split in four', 'every index below n has exactly one writer', 'For each length n up to 4,096, the four ranges from ⌊wn/4⌋ to ⌊(w+1)n/4⌋ share their borders', 'Remainder lost', 0, 1],
    ['o', 'Comparing rates without division', 'a/b &lt; c/d ⇔ ad &lt; cb &emsp; (b, d &gt; 0)', 'Counts stay below 2²⁰, so the products stay below 2¹⁰⁶', 'Better rate ignored, a fault in the choice'],
    ['s', 'Only accepted guesses count', 'positions′ = positions after the accepted prefix', 'The root and zero to three accepted guesses fix where ring and side state stand. A check of layout and commit, not of values', 'Commit all guesses', 0, 1],
    ['s', 'Return to a saved state', 'phase = length mod 8', 'The edit comes after the cut, and a save or cut publishes a length only when it succeeds', 'Old position kept'],
    ['s', 'Saved word pairs', '∀ (a, b) kept : b &lt; anchor', 'One sentence instead of 34,085 clauses', 'Trust the last place'],
    ['s', 'State and word belong together', 'state at S pairs with the word at S + 1', 'The real new word replaces the guess in the last column', 'The old guess kept'],
    ['s', 'A sealed list is frozen', 'held ⇒ no write accepted ∧ count′ = count', 'Until reset or done. Every watched place of the sealed prefix was written. 563 and 26 clauses', 'Seal without counting', 0, 1],
    ['s', 'Publish only complete blocks', 'a batch closes at most one new block', 'For a batch of one to four columns that ends between 2,052 and 16,384 tokens. The finished keys are supplied', 'Trust the longest column', 0, 1],
    ['s', 'No learning from an undone step', 'label is used ⇒ its text is unchanged', 'An edit or a cancel removes the pending label it touched', 'Label after an edit'],
    ['m', 'One bit per lane, in order', 'out<sub>i</sub> = in<sub>i</sub> for a free bit i', 'One free bit in each of 16 lanes, for stable input and any legal stall of memory. 520 and 364 clauses. The first draft counted to 21', 'A count that stays', 0, 1],
    ['m', 'Credits for the log', 'used + pending + 3 · groups left ≤ 258', 'At most 86 groups, at least eight clocks apart, and an empty queue at the start', 'A limit set too low'],
    ['m', 'Two clocks', '≥ 9 quiet clocks after a read, ≥ 7 after a write', 'For traffic that keeps the four-phase handshake, at any speed of the slower side. 48 clauses', null, 'Both limits shown by traces'],
    ['m', 'A read survives a reset', 'one pending host read completes at most once', 'It stays accounted for across a reset of the memory. A system reset is separate. The old flush path could lose a read', 'Lost on flush'],
    ['m', 'Reading ahead', 'a stalled word does not change', 'Fill the register before the first offer. A reset can cancel the transfer. 13 clauses', 'Unsafe read ahead'],
    ['m', 'Loading the gains', 'written + waiting + moving = 4,096', 'For one load at a time and one word per pop, every move keeps the sum', 'One word dropped'],
    ['m', 'Two memory windows never meet', '[a, a + 15] ∩ [lo, hi] = ∅', 'For each byte of each aligned 16-byte access of the processor in its 512 KiB window, given a correct memory map', 'Last byte excluded'],
    ['m', 'Threads that hand over work', 'pending = |unclaimed ∪ running|', 'Three helpers and a caller, serialized by a mutex, and no fairness. One bit tells two rounds apart', 'Wait for claims only'],
    ['m', 'A state cut into tiles', '3,811 · 256 + 224 = 975,840', 'Each of two separate saved records has 3,811 full tiles and 224 beats, with four columns', 'Rounded tail'],
    ['m', 'A shuffle that undoes itself', 'π(π(i)) = i', 'It swaps two banks of 32, of query, key and their gains, in a head of 256', 'Shuffle missing'],
    ['m', 'Same order, same bits', 'order equal ∧ start equal ⇒ sums equal', 'Order and lane alignment are checked through five bursts. Equal sums then also need equal operands, rounding and operations', 'A straight walk'],
  ];
  const NAMES = {a: 'All', n: 'Numbers', o: 'Order and choice', s: 'State and undo', m: 'Memory and time'};
  $('lempick').innerHTML = Object.entries(NAMES).map(([k, n]) => `<button type="button" data-k="${k}">${n}</button>`).join('');
  const show = k => { $('lempick').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
    $('lemgrid').innerHTML = LEM.filter(l => k === 'a' || l[0] === k).map(([, n, f, w, bad, alt, old]) => `<article><h4>${n}${old ? '<small>earlier size</small>' : ''}</h4>${m(f)}<p>${w}</p>${bad ? `<p class="bad"><b>Broken twin, caught</b> ${bad}</p>` : `<p class="bad">${alt}</p>`}</article>`).join(''); };
  $('lempick').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.k); }); show('n');
  $('lemcount').textContent = LEM.length;
})();
