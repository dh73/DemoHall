'use strict';
/* 64 tokens written by the board, replayed at the times they reached the client, each pass with the counters the chip
   kept for it (data/trace.js). Below it, the retained records that tie the run to the device. */
(() => {
  const R = window.TRACE, el = document.getElementById('wrote'), ev = document.getElementById('evid');
  if (!R || !el) return;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, f = n => n.toLocaleString('en-US');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), q = s => `<code>${esc(s).replace(/\n/g, '↵').replace(/^ | $/g, '·')}</code>`;
  const P = R.pass, N = P.reduce((s, p) => s + p.adv, 0), end = P[P.length - 1].out.slice(-1)[0][1];
  el.innerHTML = `<div class="wr"><div class="wrl"><div class="tvbar"><i></i><i></i><i></i><span>final build · 16 Dec 2026 · a separate recorded completion, arrival times as recorded</span><div class="seg"><button type="button" data-k="1" aria-pressed="true">real time</button><button type="button" data-k="4" aria-pressed="false">¼ speed</button><button type="button" data-k="0">replay</button></div></div>
      <div class="wrw" aria-hidden="true"><i style="flex:54.824"></i><b style="flex:3.887"></b></div><p class="wrwt"><span>54.8 s until the first text arrived, for a prompt of 2,637 tokens</span><span>3.9 s later the 64 tokens were complete, replayed below</span></p>
      <pre class="wrt" id="wrt" aria-label="The text as the board wrote it"></pre>
      <div class="wrp" id="wrp" aria-hidden="true">${P.map(p => `<i style="height:${p.adv * 9}px" class="${p.hit ? 'h' : ''}"></i>`).join('')}</div>
      <p class="wrk"><span><i class="k2"></i>confirmed guess</span><span><i class="k1"></i>next choice of the full model</span><span>first to last token: ${f(Math.round(end))} ms</span></p></div>
    <div class="wrr"><p class="no">The chip’s own count</p><h4 id="wrh">Pass 1 of ${P.length}</h4>
      <p class="wrg" id="wrg"></p>
      <dl class="dcount"><div><dt>engine clocks in this pass</dt><dd id="wrc">0</dd></div><div><dt>engine time</dt><dd id="wrm">0 ms</dd></div><div><dt>read from memory A</dt><dd id="wra">0 GB</dd></div><div><dt>read from memory B</dt><dd id="wrb">0 GB</dd></div></dl>
      <p class="cnt"><b id="wrn">0</b> of ${N} tokens · <span id="wrs">0</span> clocks so far, guesses included</p>
      <p class="wrsum">In all: <b>${P.reduce((s, p) => s + p.adv - 1, 0)} confirmed guesses</b> and ${P.length} choices of the full model, in ${f(P.reduce((s, p) => s + p.cyc + p.pc, 0))} clocks of engine and predictor.</p></div></div>`;
  const txt = el.querySelector('#wrt'), bars = [...el.querySelectorAll('#wrp i')], $ = id => el.querySelector('#' + id);
  let run = 0, k = 1;
  const card = (i, n, sum) => {
    const p = P[i]; $('wrh').textContent = `Pass ${i + 1} of ${P.length} · token ${f(p.root)} of the context`;
    $('wrg').innerHTML = (p.g === null ? 'No guess in this pass.' : `Guess for the next token: ${q(p.g)} ${p.hit ? '<b class="ok">confirmed</b>' : '<b class="no2">rejected</b>'}` + (p.g2 === null ? '' : `<br>Second guess: ${q(p.g2)} ${p.hit2 === true ? '<b class="ok">confirmed</b>' : p.hit2 === false ? '<b class="no2">rejected</b>' : p.hit ? 'not issued' : 'not reached'}`)) + `<br>${p.cols} columns worked, ${p.adv} ${p.adv > 1 ? 'tokens' : 'token'} kept.`;
    $('wrc').textContent = f(p.cyc); $('wrm').textContent = (p.cyc * 3e-6).toFixed(1) + ' ms'; $('wra').textContent = (p.a * 64 / 1e9).toFixed(2) + ' GB'; $('wrb').textContent = (p.b * 72 / 1e9).toFixed(2) + ' GB';
    $('wrn').textContent = n; $('wrs').textContent = f(sum); bars.forEach((b, j) => b.classList.toggle('on', j === i));
  };
  async function go(quick) {
    const id = ++run, t0 = performance.now(); txt.innerHTML = ''; let n = 0, sum = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; sum += p.cyc + p.pc;
      for (let j = 0; j < p.out.length; j++) {
        if (!quick) { const w = p.out[j][1] * k - (performance.now() - t0); if (w > 0) await new Promise(r => setTimeout(r, w)); if (id !== run) return; }
        txt.insertAdjacentHTML('beforeend', `<span class="${j < p.adv - 1 ? 'g' : 'r'}">${esc(p.out[j][0])}</span>`); n++; card(i, n, sum);
      }
    }
  }
  el.querySelector('.seg').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (+b.dataset.k) { k = +b.dataset.k; el.querySelectorAll('.seg [aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b)); } go(); };
  go(true); let seen = false;
  if (!still) new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; go(); } }, {threshold: .5}).observe(el);

  if (ev) {
    const m = a => `<pre>${a.map(esc).join('\n')}</pre>`;
    ev.innerHTML = [
      ['Configured', 'The programmer put the packaged file of the final build into this chip.', m(R.prog)],
      ['Loaded, then scanned', 'After loading, the chip scanned both main image regions and matched their expected digests.', m([R.load[0]])],
      ['Counted in logic', 'The FPGA itself counts the clocks in which the engine works and the transfers each memory returns. The processor only adds up the counts of the stages. They are the numbers shown above.', ''],
      ['The same count at both ends', `The ${f(R.entries[0] + R.entries[1])} entries in the board’s own log add up to <b>${f(R.total)}</b> clocks. The eight totals that reached the client add up to the same number, request by request.`, ''],
      ['Read from inside', 'On an earlier build the inner numbers of the model were read out of the chip after each of the 40 layers, in six trials with 17 observations: 5,570,560 numbers, all equal to a separate reference in C. <a href="#checks">How that check works</a>.', '']
    ].map(([a, b, c], i) => `<li><b><i>${i + 1}</i>${a}</b><p>${b}</p>${c}</li>`).join('');
  }
})();
