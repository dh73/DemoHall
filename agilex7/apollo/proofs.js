'use strict';
/* Recorded proof sessions, replayed with their recorded delays. The text is the output of the prover as captured on
   18 December 2026; data/clips.js keeps bytes and delays and gives commands and model files generic names. */
(() => {
  const list = document.getElementById('cliplist'), pane = document.getElementById('clippane'), K = window.CLIPS, V = window.SVA;
  if (!list || !pane || !K || !V) return;
  const C = K.c, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const S = [
    {n: 'A count the bank should refuse', u: 'a fault, found and fixed', say: 'The result bank lets the processor write the length of a list. A real fault of the earlier design, not a planted one.', c: [
      ['bad-count', 'Earlier bank, the processor may write anything. The rule “a single write keeps the count legal” fails: <b>sat</b>, and a trace of one transition is written. It is a single write with count 10.'],
      ['bad-count-check', 'A separate program replays that trace on the exported model. The rule fails at depth 1.'],
      ['reject-count', 'Corrected bank, same question. Eight rules survive together and the target is among them: <b>unsat</b>.'],
      ['reject-count-check', 'A new process reads the certificate and checks it.']]},
    {n: 'One clock of history is not enough', u: 'pass controller, k = 1 and k = 2', say: 'Ten rules of the pass controller, proved together by induction. Rule 9 is the contract of a whole pass.', c: [
      ['pass1', 'One clock of history. A line <i>CTI n</i> is a step of rule n that fails from some state; the rule is removed and the others are asked again. Nothing is left: 0 of 10, <b>unknown</b>.'],
      ['pass2', 'The same model and rules with two clocks of history. Every step holds. <i>support</i> lists the rules a step relied on. 10 of 10 from a legal reset: <b>unsat</b>.'],
      ['pass2-check', 'A fresh process checks the certificate of ten facts.'],
      ['pass2-stock', 'A second checker reads the same certificate. Both share the solver underneath.']],
      note: 'A failed step is no bug. The state it starts from may be one the machine never reaches, and here it was.'},
    {n: 'The index bound, and the one rule it needed', u: 'index memory window', say: 'Rule 12: every read and write of the index stays inside its window. The same model, the same engine, one clock of history.', c: [
      ['extent-alone', 'Alone: one failed step, 0 of 1, <b>unknown</b>.'],
      ['extent-three', 'With origin (11), progress (17) and exact read (21): 4 of 4. Look at the step of rule 12: it used only 11 and 12.'],
      ['extent-origin', 'So the other two are removed. Origin and bound alone: 2 of 2, <b>unsat</b>.'],
      ['extent-origin-check', 'Certificate of two facts, checked by a fresh process.'],
      ['extent-origin-stock', 'And by the second checker.']],
      note: 'The bound alone admits a predecessor in the wrong phase. The origin rule excludes the stale offset. One more rule is enough here; nothing shows it is the only choice.'},
    {n: 'One word of a memory', u: '256 words of 128 bits', say: 'A store of 256 words with one read port. One 128-bit word is watched; its address is arbitrary.', c: [
      ['word-alone', 'Two rules alone: both steps fail, <b>unknown</b>.'],
      ['word', 'A third obligation is derived from the read itself, its preimage, and checked like the others: three bases, five steps, a legal reset. <b>unsat</b>.'],
      ['word-check', 'The certificate is replayed (replay=1). No restriction was put on reads.']],
      note: 'This is the configuration with 256 words. The full store of the program is a separate, open target.'},
    {n: 'Division against C, row by row', u: '16 rules, 32-bit result', say: 'The divider is compared with an independent C function. Rule 22 says the 32-bit results are equal; rules 18 and 20 compare each row of the recurrence.', c: [
      ['divide', 'Sixteen rules proved together on the word-level model, under six constraints of the model. Each step names the rules it needed.'],
      ['divide-check', 'The certificate, checked by a fresh process.'],
      ['divide-stock', 'And by the second checker.']],
      note: 'The proof follows the rows of the hardware. It is not a free-standing proof of an unrolled division.'},
    {n: 'Rounding, for 2⁸¹ operand pairs', u: 'recurrent state update', say: 'One lane of the state update: any 30-bit state and any signed 51-bit product. Shift by 20 with ties to even, then saturate at both ends.', c: [
      ['round', 'The multiplier is cut away, so its output is free. Four rules survive, the wide rule among them: <b>unsat</b> after 5.9 seconds.'],
      ['round-check', 'The certificate takes 3.3 seconds to check again.']]},
    {n: 'At most 21 late scores', u: 'and a run that reaches 21', say: 'Fourteen rules of the controller that feeds the ranking. Rule 13 bounds what still arrives while the ranking says “almost full”.', c: [
      ['rank', '14 of 14 at one clock of history: <b>unsat</b>.'],
      ['rank-check', 'Certificate checked.'],
      ['rank-stock', 'Second checker.'],
      ['rank-peak', 'Is 21 too generous? A concrete input drives the same model to the 21st late score, at depth 107. Here a hit is the wanted answer.'],
      ['rank-peak-check', 'The trace replays on the exported model.'],
      ['rank-tie', 'A different model, the ranking itself: bounded search reaches two equal scores on both sides of the cut, in arrival order, after 9 transitions.'],
      ['rank-tie-check', 'Replayed at depth 9.']]}
  ];
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const paint = t => t.split('\n').map(l => {
    const e = esc(l);
    if (/^(unsat|sat|unknown)$/.test(l)) return `<b class="v-${l}">${l}</b>`;
    if (/^c CTI /.test(l)) return `<span class="cti">${e}</span>`;
    if (/CHECK_PASS|REPLAY_PASS|VECTOR_HIT/.test(l)) return `<span class="ok">${e}</span>`;
    if (/^c (joint k=|candidate k=|indexed bases|no nonvacuous|bmc:|unsafe:|ic3:)/.test(l)) return `<span class="sum">${e}</span>`;
    return e.replace(/support( \d+)+/, m => `<span class="sup">${m}</span>`);
  }).join('\n');
  /* The rules of a step, as written in the harness (data/sva.js). Joint proofs list their members, a replay or a
     bounded search lists its one target, the candidate engine lists every assertion of the model. */
  const hl = s => esc(s).replace(/(\|=&gt;|\|-&gt;|##\[?[\d:$]+\]?|\$\w+)/g, '<u>$1</u>');
  const KIND = {assert: '', cover: 'cover: a run that reaches this is wanted', equal: 'C reference = hardware, generated by the comparison'};
  const rulesOf = id => {
    const x = V.clip[id], j = V.job[x.job], R = j.rules, all = Object.keys(R).map(Number);
    const pick = x.members.length ? x.members : R[x.target].k === 'cover' ? [x.target] : all.filter(i => R[i].k !== 'cover');
    return `<h5><b>${x.job}.vmt</b> · ${pick.length} rule${pick.length > 1 ? 's' : ''}, as written in ${j.file}</h5>` + pick.map(i => { const r = R[i]; return `<div class="rl${i === x.target ? ' tgt' : ''}" data-i="${i}"><p><span>${i}</span><b>${esc(r.n)}</b>${i === x.target ? '<em>asked</em>' : ''}<i></i></p><code>${hl(r.b)}</code>${KIND[r.k] ? `<small class="kd">${KIND[r.k]}</small>` : ''}${r.w.map(([a, b]) => `<small><b>${esc(a)}</b> = ${hl(b)}</small>`).join('')}</div>`; }).join('');
  };
  const mark = (box, chunk) => {
    for (const m of chunk.matchAll(/^c (STEP|CTI) (\d+)\b[^\n]*?(?:support((?: \d+)+))?$/gm)) {
      const el = box.querySelector(`.rl[data-i="${m[2]}"]`); if (!el) continue;
      box.querySelectorAll('.now,.sup').forEach(e => e.classList.remove('now', 'sup'));
      el.classList.remove('held', 'fail'); el.classList.add('now', m[1] === 'CTI' ? 'fail' : 'held');
      el.querySelector('p i').textContent = m[1] === 'CTI' ? 'step fails' : 'step holds';
      (m[3] || '').trim().split(' ').filter(n => n && n !== m[2]).forEach(n => { const e = box.querySelector(`.rl[data-i="${n}"]`); if (e) e.classList.add('sup'); });
      box.scrollTop = Math.max(0, el.offsetTop - box.offsetTop - 44);
    }
  };
  const verdict = c => c.x === 20 ? ['proved', 'ok'] : c.x === 0 ? ['no answer', 'un'] : /check|peak|tie/.test(c.id) && c.id !== 'bad-count-check' ? ['reached', 'ok'] : ['violation', 'bad'];
  Object.keys(C).forEach(k => C[k].id = k);
  list.innerHTML = S.map(s => `<button type="button">${s.n}<em>${s.c.length}</em></button>`).join('') + '<button type="button">The same bound, asked alone<em>log</em></button>';
  const btn = [...list.querySelectorAll('button')]; let run = 0, speed = 1, seen = false;
  const wait = (ms, id) => new Promise(r => setTimeout(() => r(id === run), ms));
  async function play(si, from = 0) {
    const id = ++run, s = S[si];
    btn.forEach((b, j) => b.setAttribute('aria-pressed', j === si));
    pane.innerHTML = `<h3>${s.n}</h3><p class="ask">${s.say}</p><div class="tv"><div class="tvbar"><i></i><i></i><i></i><span>recorded 18 Dec 2026 · one thread</span><div class="seg" role="group" aria-label="Speed"><button type="button" data-sp="1" aria-pressed="${speed === 1}">real time</button><button type="button" data-sp="4" aria-pressed="${speed === 4}">¼ speed</button></div></div><div class="tvgrid"><div class="pterm" id="term"></div><aside class="rules" id="rules" aria-label="The rules of this step"></aside></div></div>
      <p class="rulenote">Beside the terminal: the rules of the model as SystemVerilog assertions, copied from the harness at the revision the model was exported from. Every rule is sampled at the rising clock edge and switched off during reset; that common prefix is left out. When the prover reports the step of rule n, that rule lights up, and the rules the step relied on are underlined. <a href="data/sva.js">All rules of these models</a></p>
      <ol class="cuts">${s.c.map(([k, t]) => `<li data-k="${k}"><span>${t}</span><small>${C[k].s.toFixed(C[k].s < 1 ? 3 : 2)} s</small></li>`).join('')}</ol>${s.note ? `<p class="note">${s.note}</p>` : ''}`;
    const term = pane.querySelector('#term'), rl = pane.querySelector('#rules'), li = [...pane.querySelectorAll('.cuts li')];
    for (let i = 0; i < s.c.length; i++) {
      const c = C[s.c[i][0]], box = document.createElement('div'); box.className = 'clip';
      li.forEach((x, j) => x.classList.toggle('on', j === i));
      box.innerHTML = `<div class="cmd"><span>$</span> ${esc(c.cmd)}</div><pre></pre>`; term.append(box); const pre = box.querySelector('pre'); let text = '';
      rl.innerHTML = rulesOf(c.id); rl.scrollTop = 0; const tg = rl.querySelector('.tgt'); if (tg) rl.scrollTop = Math.max(0, tg.offsetTop - rl.offsetTop - 44);
      const fast = still || i < from;
      for (const [ms, t] of c.t) {
        if (!fast && !(await wait(Math.min(ms * speed, 4000), id))) return;
        text += t; pre.innerHTML = paint(text.replace(/\n$/, '')); term.scrollTop = term.scrollHeight; mark(rl, t);
      }
      const [v, k] = verdict(c);
      box.insertAdjacentHTML('beforeend', `<div class="res ${k}">${v} · ${c.s.toFixed(c.s < 1 ? 3 : 2)} s${speed > 1 && !fast ? ' · shown at ¼ speed' : ''}</div>`); term.scrollTop = term.scrollHeight;
      li[i].classList.add('done');
      if (!fast && !(await wait(1700, id))) return;
    }
    li.forEach(x => x.classList.remove('on'));
  }
  function archive() {
    run++; btn.forEach((b, j) => b.setAttribute('aria-pressed', j === S.length));
    const a = K.arch, L = x => x.map(l => `<span${/^c (ic3|safe)/.test(l) ? ' class="sum"' : ''}>${esc(l)}</span>`).join('\n'), f = n => n.toLocaleString('en-US');
    pane.innerHTML = `<h3>The same bound, asked alone</h3><p class="ask">Before the helper rules existed, the bound went to the general search by itself. This is the log of that run, not a timed recording.</p>
      <div class="tv"><div class="tvbar"><i></i><i></i><i></i><span>log excerpt · earlier model of the index controller</span></div><div class="pterm tall"><div class="clip"><div class="cmd"><span>$</span> prove --threads 1 --prop ix_extents -v --witness ix_extents.witness qix.btor2</div><pre>${L(a.head)}</pre>
      <div class="gapline">${f(a.wall)} s of wall time pass here: ${(a.wall / 3600).toFixed(1)} hours, ${f(a.cpu)} s of processor time</div><pre>${L(a.tail.slice(0, -1))}\n<b class="v-unsat">unsat</b></pre><div class="res ok">proved · invariant of 7,255 clauses · checked again in ${a.replay_s} s</div></div>
      <div class="clip"><div class="cmd"><span>$</span> prove --threads 1 --prop ix_extents --candidate-kind 1 -v qix_joint.btor2</div><pre>${L(a.joint.slice(0, -1))}\n<b class="v-unsat">unsat</b></pre><div class="res ok">proved with nine rules together · ${a.joint_s} s · checked again in ${a.jreplay_s} s</div></div></div></div>
      <p class="note">Both models are identical up to the target; the second adds three rules to check. The methods differ and the machine was shared, so the two times are no controlled measure of a speed-up. The recorded clips under “The index bound” are the controlled comparison.</p>`;
  }
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; seen = true; const i = btn.indexOf(b); i < S.length ? play(i) : archive(); });
  pane.addEventListener('click', e => {
    const sp = e.target.closest('[data-sp]'), li = e.target.closest('.cuts li'), si = btn.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    if (sp) { speed = +sp.dataset.sp; play(si); } else if (li && si < S.length) play(si, [...li.parentNode.children].indexOf(li));
  });
  play(0, 99);
  if (!still) new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; play(0); } }, {threshold: .35}).observe(pane);
})();
