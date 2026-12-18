'use strict';
(() => {
  const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const svg = (w, h, s, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${s}</svg>`;
  const T = (x, y, s, c = '', a = '') => `<text x="${x}" y="${y}" class="${c}"${a ? ` text-anchor="${a}"` : ''}>${s}</text>`;
  const press = (box, b) => box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  const seen = (el, go) => new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); go(); } }, {threshold: .5}).observe(el);

  /* hard lemmas, wall time before and after, logarithmic */
  (() => {
    const D = [['Index address', 'in-house formal tool', 80884.9, .75, 0, '22.5 hours', '0.75 s'], ['Segment lists', 'another popular tool', 3180, 92.9, 1, '20 GB after 53 min, 13 rules', '93 s, target alone'], ['Issue of an expert', 'in-house formal tool', 300, 1, 1, 'no answer in 5 min', '1 s, two more rules given'], ['Registers during a launch', 'in-house formal tool', 222.3, 2.35, 0, '222 s', '2.4 s'], ['Saved word pairs', 'in-house formal tool', 120.7, .05, 0, '121 s', '0.05 s']];
    const x = v => 170 + (Math.log10(v) + 1.6) / 6.7 * 420; let s = '';
    [[.1, '0.1 s'], [1, '1 s'], [10, '10 s'], [60, '1 min'], [600, '10 min'], [3600, '1 h'], [86400, '1 day']].forEach(([v, n]) => s += `<line x1="${x(v)}" y1="8" x2="${x(v)}" y2="316" class="grid"/>` + T(x(v), 336, n, 'ax', 'middle'));
    D.forEach(([n, tool, a, b, open, la, lb], i) => { const y = 42 + i * 62; s += T(0, y - 1, n, 'lb') + T(0, y + 16, tool, 'ax') + `<line x1="${x(b)}" y1="${y}" x2="${x(a)}" y2="${y}" stroke="var(--line)" stroke-width="7" stroke-linecap="round"/><circle cx="${x(a)}" cy="${y}" r="7.5" fill="${open ? 'var(--paper)' : 'var(--grey-8)'}" stroke="${open ? 'var(--warm)' : 'var(--grey-8)'}" stroke-width="2.6"/><circle cx="${x(b)}" cy="${y}" r="8" fill="var(--accent)"/>` ; /* the two labels sit above their dots; when they would meet, each moves to its own side */
      const wa = lb.length * 6.6, wb = la.length * 5.9, cb = Math.min(x(a), 616 - wb / 2);
      if (x(b) + wa / 2 + 10 > cb - wb / 2) s += T(Math.min(x(b) + 10, 606 - wb), y - 15, lb, 'lb t', 'end') + T(616, y - 15, la, 'ax', 'end');
      else s += T(x(b), y - 15, lb, 'lb t', 'middle') + T(cb, y - 15, la, 'ax', 'middle'); });
    $('hard').innerHTML = '<div class="key"><span><i style="background:var(--grey-8);border-radius:50%"></i>before</span><span><i style="background:var(--paper);border:2px solid var(--warm);border-radius:50%;width:8px;height:8px"></i>gave up</span><span><i style="background:var(--accent);border-radius:50%"></i>with added rules</span></div><div class="scroll">' + svg(620, 344, s, 'Proof time before and after adding a rule') + '</div>';
  })();

  /* clocks of the recurrent unit after each proven change */
  (() => {
    const D = [['Before', 1205236], ['First schedule changes', 1173106], ['Start the gates early', 1126749], ['Copy only live columns', 1117533], ['Square while writing', 1109243], ['Overlap with the replay', 1100843]], x = v => 190 + (v - 1080000) / 130000 * 330; let s = '';
    D.forEach(([n, v], i) => { const y = 8 + i * 42, p = i ? D[i - 1][1] : v; s += T(0, y + 18, n, 'lb') + `<rect x="190" y="${y}" width="${x(v) - 190}" height="28" rx="4" fill="${i ? 'var(--accent)' : 'var(--grey-8)'}"/>` + (i ? `<rect x="${x(v) + 2}" y="${y}" width="${x(p) - x(v) - 2}" height="28" rx="3" fill="var(--warm-5)" data-tip="${(p - v).toLocaleString('en-US')} clocks saved"/>` : '') + T(x(p) + 8, y + 19, i ? '−' + (p - v).toLocaleString('en-US') : v.toLocaleString('en-US'), i ? 'lb o' : 'lb'); });
    $('waits').innerHTML = '<div class="key"><span><i style="background:var(--accent)"></i>clocks left</span><span><i style="background:var(--warm-5)"></i>clocks saved</span><span>bars start at 1,080,000</span></div><div class="scroll">' + svg(600, 258, s, 'Clocks of the recurrent unit after each change') + '</div>';
  })();

  /* which rule leans on which: unsatisfiable cores of the release proofs */
  (() => {
    let uses = 0, cyc = 0, big = 0, n = 0, deps = 0;
    $('web').innerHTML = SUPPORT.map(([title, names, sup, size]) => {
      const m = names.length, r = Math.max(15, m * 2.35), c = r + 9, w = 2 * c, at = i => [c + r * Math.sin(i / m * 2 * Math.PI), c - r * Math.cos(i / m * 2 * Math.PI)]; let s = '';
      sup.forEach((v, i) => v.forEach(j => { if (j === i) return; const [a, b] = at(i), [d, e] = at(j); s += `<path d="M${a.toFixed(1)} ${b.toFixed(1)}Q${c} ${c} ${d.toFixed(1)} ${e.toFixed(1)}" data-a="${i}" data-b="${j}"/>`; }));
      names.forEach((q, i) => { const [a, b] = at(i), o = sup[i].filter(j => j !== i).length; n++; uses += o > 0; deps += o; cyc += size[i] > 1; big = Math.max(big, size[i]); s += `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4.3" class="${size[i] > 1 ? 'cy' : o ? '' : 'al'}" data-i="${i}" data-tip="${q}: ${o ? `its step cites ${o} other ${o > 1 ? 'rules' : 'rule'}` : 'its step cites no other rule'}${size[i] > 1 ? `, in a circle of ${size[i]}` : ''}"/>`; });
      return `<figure style="width:${Math.max(w, 92)}px"><svg viewBox="0 0 ${w} ${w}" style="width:${w}px" role="img" aria-label="Support graph of ${title}">${s}</svg><figcaption>${title}<br>${m}</figcaption></figure>`;
    }).join('');
    $('webfacts').innerHTML = `<b>${uses} of ${n}</b> steps cite another rule, with ${deps} different dependencies. <b>${cyc}</b> of them support each other in circles of up to ${big} (orange), so with these cores no one-by-one order exists. ${uses - cyc} are <span class="hue"></span>, and ${n - uses} cite no other rule (white). Hover over a point: dark lines lead to the rules its step cites, orange ones come from rules that cite it.`;
    $('web').addEventListener('pointerover', e => { const f = e.target.closest('svg'); if (!f) return; const i = e.target.dataset.i; f.classList.toggle('hot', i !== undefined); f.querySelectorAll('path').forEach(p => { p.classList.toggle('hit', p.dataset.a === i); p.classList.toggle('hit2', p.dataset.a !== i && p.dataset.b === i); }); });
  })();

  /* complementary distribution of proof time, both axes logarithmic */
  (() => {
    const N = 3732, x = t => 60 + (Math.log10(Math.max(t, .01)) + 2) / 6 * 520, y = p => 20 - Math.log10(p) / 4 * 240, P = PROOFTIME.map(([t, i]) => [x(t), y(i / N), t, i]); let s = '';
    [[1, '100%'], [.1, '10%'], [.01, '1%'], [.001, '0.1%'], [.0001, '0.01%']].forEach(([p, n]) => s += `<line x1="60" y1="${y(p)}" x2="580" y2="${y(p)}" class="grid"/>` + T(52, y(p) + 4, n, 'ax', 'end')); [[.01, '0.01 s'], [.1, '0.1 s'], [1, '1 s'], [10, '10 s'], [100, '100 s'], [1000, '1,000 s'], [10000, '10,000 s']].forEach(([t, n]) => s += T(x(t), 280, n, 'ax', 'middle'));
    s += `<line x1="${x(11.5)}" y1="${y(.1)}" x2="${x(11.5 * 10 ** (3 / 1.104))}" y2="${y(.0001)}" stroke="var(--warm)" stroke-width="1.6" stroke-dasharray="3 5"/>` + T(x(330), y(.0095), 'tail estimate 1.1', 'lb o') + `<polyline points="${P.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.8" stroke-linejoin="round"/>` + P.filter((p, i) => i < 14 || i % 6 === 0).map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="var(--accent)" data-tip="rank ${p[3]} of 3,732 by time: ${p[2] < 10 ? p[2] : Math.round(p[2]).toLocaleString('en-US')} s"/>`).join('') + `<circle cx="${x(.94)}" cy="${y(.5)}" r="6" fill="var(--paper)" stroke="var(--accent)" stroke-width="3"/>` + T(x(.94) + 12, y(.5) - 12, 'median 0.94 s', 'lb t');
    $('tail').innerHTML = '<div class="scroll">' + svg(596, 290, s, 'Distribution of proof time') + '</div>';
  })();

  /* cost of each digit, one formula against one step */
  (() => {
    const V = [.619, .7836, 1.3599, 2.3837, 4.1672, 8.5256, 18.9228, 35.1146, 61.4423, 94.6709, 145.8351, 365.5966, 1310.9477, 2693.229, 4605.8125], Q = [.2312, .2449, .2609, .2698, .4052, .4484, .5861, .781, 1.225, 1.7682, 2.7167, 4.6342, 9.5683, 20.3159, 41.4091, 70.566, 131.2642, 381.3026, 759.1273, 1798.9453, 3198.8794];
    const reg = (A, f) => { const P = A.map((t, d) => [d, Math.log2(t)]).slice(f), n = P.length, mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n, b = P.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / P.reduce((s, p) => s + (p[0] - mx) ** 2, 0); return [my - b * mx, b]; }, FV = reg(V, 2), FQ = reg(Q, 8);
    const x = d => 60 + d / 27 * 500, y = t => 268 - (Math.log10(t) + 1) / 5 * 250, line = (A, c) => `<polyline points="${A.map((t, d) => x(d).toFixed(1) + ',' + y(t).toFixed(1)).join(' ')}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round"/>` + A.map((t, d) => `<circle cx="${x(d).toFixed(1)}" cy="${y(t).toFixed(1)}" r="4" fill="${c}" data-tip="digit ${d}: ${t < 10 ? t.toFixed(1) : Math.round(t).toLocaleString('en-US')} s in total"/>`).join('');
    let s = ''; [[.1, '0.1 s'], [1, '1 s'], [10, '10 s'], [100, '100 s'], [1000, '1,000 s'], [10000, '10,000 s']].forEach(([t, n]) => s += `<line x1="60" y1="${y(t)}" x2="560" y2="${y(t)}" class="grid"/>` + T(52, y(t) + 4, n, 'ax', 'end')); [0, 5, 10, 15, 20, 25].forEach(d => s += T(x(d), 288, d, 'ax', 'middle'));
    const dash = (a, b, f, t, c) => `<line x1="${x(f)}" y1="${y(2 ** (a + b * f))}" x2="${x(t)}" y2="${y(2 ** (a + b * t))}" stroke="${c}" stroke-width="1.6" stroke-dasharray="3 5"/>`;
    s += dash(FV[0], FV[1], 2, 14, 'var(--warm)') + dash(FQ[0], FQ[1], 8, 20, '#b9801f');
    s += line(Q, '#e8a13a') + line(V, 'var(--warm)') + `<line x1="${x(0)}" y1="${y(1.2)}" x2="${x(27)}" y2="${y(1.2)}" stroke="var(--accent)" stroke-width="4"/>` + T(x(12.6), y(3600) - 10, 'Division', 'lb o', 'end') + T(x(20.6), y(3198) + 4, 'Root', 'lb') + T(x(27), y(1.2) + 20, 'One digit at a time: about 1.2 s for the whole proof group', 'lb t', 'end') + T(560, 306, 'digits of the result', 'ax', 'end');
    $('digits').innerHTML = '<div class="scroll">' + svg(580, 312, s, 'Processor time against digits proven') + '</div>';
  })();

  /* a small model of the index unit, checked state by state right here */
  (() => {
    const PH = ['Idle', 'Clear', 'Ask query', 'Read query', 'Ask keys', 'Read keys', 'Score'], N = 16, LEN = 10, id = (p, k) => p * N + k;
    const next = (p, k) => { const o = [[p, k]]; /* waiting is always possible */
      if (p === 0) o.push([1, k]); else if (p === 1) o.push([2, 0]); else if (p < 5) o.push([p + 1, k]); else if (p === 5) o.push([k + 1 === LEN ? 6 : 5, (k + 1) % N]); else o.push([0, k]); return o; };
    const rule = (p, k) => p !== 5 || k < LEN, lemma = (p, k) => !(p >= 2 && p <= 4) || k === 0, reach = new Set([id(0, 0)]), todo = [[0, 0]];
    while (todo.length) for (const [p, k] of next(...todo.pop())) if (!reach.has(id(p, k))) { reach.add(id(p, k)); todo.push([p, k]); }
    function draw(on) {
      let s = '', steps = 0, kept = 0; const bad = [], X = p => 46 + p * 74, Y = k => 296 - k * 17;
      PH.forEach((n, p) => s += T(X(p) + 26, 330, n, 'ax', 'middle')); [0, 5, 10, 15].forEach(k => s += T(34, Y(k) + 11, k, 'ax', 'end'));
      for (let p = 0; p < 7; p++) for (let k = 0; k < N; k++) {
        const ok = rule(p, k), inn = ok && (!on || lemma(p, k)), r = reach.has(id(p, k)); let esc = null;
        if (inn) { kept++; for (const [q, j] of next(p, k)) { steps++; if (!(rule(q, j) && (!on || lemma(q, j)))) esc = [q, j]; } if (esc) bad.push([p, k, ...esc]); }
        s += `<rect x="${X(p)}" y="${Y(k)}" width="52" height="13" rx="3" fill="${!ok ? 'var(--warm-5)' : r ? 'var(--accent)' : !inn ? 'var(--panel)' : esc ? 'var(--warm)' : 'var(--line)'}"${!inn && ok ? ' stroke="var(--line)" stroke-dasharray="3 3"' : ''}/>`;
      }
      bad.forEach(([p, k, q, j]) => s += `<path d="M${X(p) + 52} ${Y(k) + 6.5}L${X(q) - 3} ${Y(j) + 6.5}" stroke="var(--warm)" stroke-width="2"/>`);
      $('ghost').innerHTML = svg(560, 338, T(46, 14, 'key counter', 'ax') + s, 'States of a small index unit');
      $('ghostsay').innerHTML = bad.length ? `<b class="o">Not proven.</b> ${bad.length} states obey the rule and step straight out of it. This machine can never be in them, but the prover does not know that.` : `<b>Proven.</b> ${kept} states are left, and none of their ${steps} steps leaves the set.`;
    }
    const sw = $('ghostpick'); sw.onclick = e => { const b = e.target.closest('button'); if (b) { press(sw, b); draw(+b.dataset.v); } }; draw(0);
  })();

  /* one threshold at a time */
  (() => {
    const V = [34, 71, 12, 58, 89, 45, 23, 66, 77, 51, 8, 62], K = 4, rank = [...V.keys()].sort((a, b) => V[b] - V[a]), good = rank.slice(0, K), sl = $('cut'); let bad = 0;
    function draw() {
      const t = +sl.value, out = bad ? [good[0], good[1], good[3], rank[K]] : good, n = V.filter(v => v >= t).length, want = Math.min(K, n), got = out.filter(i => V[i] >= t).length, y = v => 170 - v * 1.5; let s = '';
      V.forEach((v, i) => { const hit = v >= t; s += `<rect x="${i * 30}" y="${y(v)}" width="22" height="${v * 1.5}" rx="4" fill="${hit ? 'var(--accent)' : 'var(--line)'}"/>` + T(i * 30 + 11, 188, v, 'ax', 'middle'); });
      out.forEach((i, r) => { const v = V[i]; s += `<rect x="${404 + r * 38}" y="${y(v)}" width="28" height="${v * 1.5}" rx="4" fill="${v >= t ? (bad && r === 3 ? 'var(--warm)' : 'var(--accent)') : bad && r === 3 ? 'var(--warm-5)' : 'var(--line)'}"/>` + T(418 + r * 38, 188, v, 'ax', 'middle'); });
      s += `<line x1="-4" y1="${y(t)}" x2="552" y2="${y(t)}" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="6 5"/>` + T(0, 212, 'scores in', 'lb') + T(404, 212, 'list of the best 4', 'lb');
      $('cuts').innerHTML = svg(556, 220, s, 'Scores above a threshold, before and after selection');
      $('cutsay').innerHTML = `At or above ${t}: <b>${n}</b> in, so <b>${want}</b> expected, and <b class="${want === got ? '' : 'o'}">${got}</b> in the list. ${want === got ? (bad ? 'This threshold misses the fault. Move it.' : 'It agrees, wherever you put it.') : '<b class="o">Caught.</b>'}`;
    }
    sl.oninput = draw; $('cutbad').onclick = e => { bad ^= 1; e.target.textContent = bad ? 'Repair the list' : 'Plant a fault'; draw(); }; draw();
  })();

  /* q T = p T + d T, one column at a time */
  (() => {
    const box = $('count'); let t = still ? 9 : 0, timer; const p = 3, d = 2, q = 5;
    function draw() {
      let s = ''; for (let i = 0; i < 9; i++) for (let r = 0; r < q; r++) { const on = i < t; s += `<rect x="${i * 19}" y="${(q - 1 - r) * 19}" width="16" height="16" rx="3" fill="${on ? 'var(--grey-15)' : 'var(--grey-4)'}"/><rect x="${232 + i * 19}" y="${(q - 1 - r) * 19}" width="16" height="16" rx="3" fill="${on ? (r < p ? 'var(--accent)' : 'var(--accent-3)') : 'var(--grey-4)'}"/>`; }
      box.innerHTML = svg(404, 122, s + T(201, 54, '=', 'lb', 'middle') + T(0, 118, `5 · ${t} = ${q * t}`, 'lb') + T(232, 118, `3 · ${t} + 2 · ${t} = ${p * t + d * t}`, 'lb'), 'A product built one column at a time');
    }
    const go = () => { clearInterval(timer); t = 0; draw(); timer = setInterval(() => { if (++t >= 9) clearInterval(timer); draw(); }, 420); }; draw(); box.onclick = go; if (!still) seen(box, go);
  })();

  /* the chip refines the model: many clocks, few commits */
  (() => {
    const C = [0, 9, 21, 33], x = i => 70 + i * 21.5; let s = `<path d="M${x(0)} 46H${x(33)}" stroke="var(--accent)" stroke-width="2.5"/><path d="M${x(0)} 168H${x(33)}" stroke="var(--grey-6)" stroke-width="2"/>`;
    for (let i = 0; i < 34; i++) { const m = C.filter(c => c <= i).pop(); s += `<line x1="${x(i)}" y1="161" x2="${x(m)}" y2="58" stroke="${C.includes(i) ? 'var(--accent)' : 'var(--line)'}" stroke-width="${C.includes(i) ? 2 : 1}"/><circle cx="${x(i)}" cy="168" r="${C.includes(i) ? 7 : 4.5}" fill="${C.includes(i) ? 'var(--accent)' : 'var(--grey-8)'}"/>`; }
    C.forEach((c, i) => s += `<circle cx="${x(c)}" cy="46" r="11" fill="var(--accent)"/>` + T(x(c), 24, i ? `word ${i}` : 'start', 'lb', 'middle')); s += T(0, 50, 'Model', 'lb') + T(0, 172, 'Chip', 'lb') + T(x(15), 196, 'clocks that change nothing the model can see', 'ax', 'middle');
    $('refine').innerHTML = svg(830, 204, s, 'Every clock of the chip corresponds to one state of the model');
  })();

  /* everything that broke */
  (() => {
    const B = [
      ['d', 'A permission outlived its pass', 'At the old index port, a read could use the position of the pass before.', '3 clocks', 'The pass edge now clears it'],
      ['d', 'Ten segments in eight slots', 'One host write with a count of ten breaks the limit of a bank of eight. No well-formed list does that.', '1 clock', 'The bank is refused and the launch waits for a correction'],
      ['d', 'A refused write still acted', 'A host write that the registers refused was still seen by the arming of the index and by the set-up of the link.', '41 clocks, two cover traces', 'Every unit now listens to the same grant'],
      ['d', 'A command lost in a reset', 'A pending launch met a soft reset, and the link dropped its command.', '628 clocks', 'Masked at its source'],
      ['d', 'Wrong from power-up', 'A decoded copy of the replay count had no reset value, so the two could differ at reset.', '0 clocks', 'Reset sets the count to zero and the copy to match'],
      ['d', 'An address carried into the bank bit', 'In the host software, a malformed moved address could carry into the bank bit. The loader already checked the original address.', '0 clocks', 'The moved field is masked'],
      ['d', 'Old reads outlived the reset', 'With repeated resets, the old count of words in flight could outgrow its register.', 'earlier finding', 'New reads wait for the last old word'],
      ['d', 'Credit for someone else’s data', 'A unit started within 16 clocks of the last data of the one before was credited with them.', '60 clocks', 'The count and its delay line clear together'],
      ['d', 'A counter that ran to 21', 'A first draft of the line converter kept counting past its line.', '22 clocks', 'Cleared on the last shift and on abort'],
      ['r', 'Two starts on one clock', 'Our rule expected a new value, but a start has priority and keeps the old one.', '1 clock', 'Rule corrected, hardware right'],
      ['r', 'Zero was assumed', 'Our rule expected buffer address 0. The program correctly uses 1,024. Three rules failed on it.', '55 to 70 clocks', 'Rule compares the real address'],
      ['r', 'A negative bank number', 'A cast in our rule kept its sign, and banks 2 and 3 became −2 and −1.', '2 clocks', 'Rule uses unsigned numbers'],
      ['r', 'Comparing garbage', 'Two of our rules compared labels before either had been sampled.', '0 clocks', 'Compared only after the first sample'],
      ['p', 'An assumption hid the real case', 'A count we assumed for probability scans was applied to score scans too. Those really start at zero, so they were never covered.', 'passed', 'Found by an audit. The assumption now covers probability scans only'],
      ['p', 'The checker copied from the pupil', 'Our reference read a register of the unit it was checking, so a planted fault passed.', 'passed', 'The reference keeps its own copy, and all four planted faults show'],
      ['p', 'A monitor that wrapped', 'Our counters had 12 and 16 bits. The largest count is 67,584 bytes.', 'before use', 'Counter widths follow the design'],
      ['p', 'Old results, new design', 'Reports of 18 and 19 November stayed in the list after two harnesses no longer compiled. A claim of completion on 24 November was corrected the next day.', 'passed', 'Every result carries a fingerprint of its sources']];
    const K = {d: 'Design', r: 'Our rule', p: 'Our proof'}, box = $('broke'), sw = $('brokepick');
    const draw = v => box.innerHTML = B.filter(b => v === 'a' || b[0] === v).map(b => `<tr class="b-${b[0]}"><td>${b[1]}<small>${K[b[0]]}</small></td><td>${b[2]}</td><td class="dp">${b[3]}</td><td>${b[4]}</td></tr>`).join('');
    sw.onclick = e => { const b = e.target.closest('button'); if (b) { press(sw, b); draw(b.dataset.v); } }; draw('d');
  })();
})();
