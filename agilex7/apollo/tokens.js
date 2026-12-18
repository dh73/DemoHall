'use strict';
/* Token by token: the same 17 input tokens through four machines. Every comparison on screen is computed here,
   from data/tokens.js: ranked token numbers and raw 32-bit scores of the C reference, the RTL simulation (build F18)
   and the board (build F43, four and eight columns), and the count of equal stream words per layer. */
(() => {
  const K = window.TOKENS, fig = document.getElementById('tokfig'), chain = document.getElementById('tokchain'), film = document.getElementById('tokfilm');
  if (!K || !fig) return;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, f = n => n.toLocaleString('en-US'), T = K.tok;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const show = s => esc(s).replace(/\n/g, '↵').replace(/^ /, '·').replace(/ $/, '·') || '∅';
  const val = h => { const b = new DataView(new ArrayBuffer(4)); b.setUint32(0, parseInt(h, 16)); return b.getFloat32(0); };
  const SRC = [['c', 'C reference'], ['r', 'simulated'], ['b4', 'chip, 4'], ['b8', 'chip, 8']], CMP = ['r', 'b4', 'b8'];   /* the C column is the reference; three comparisons per rank */

  /* ---------- the chain of comparisons ---------- */
  if (chain) {
    const q = K.quality, B = (x, y, w, h, a, b, k = '') => `<g class="cb ${k}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><text class="bt" x="${x + w / 2}" y="${y + 26}" text-anchor="middle">${a}</text>${[].concat(b).map((s, i) => `<text class="tsm m" x="${x + w / 2}" y="${y + 45 + i * 16}" text-anchor="middle">${s}</text>`).join('')}</g>`;
    const E = (d, k, x, y, a, b, an = 'middle') => `<path class="ce ${k}" d="${d}"/><text class="tsm ${k === 'st' ? 'o' : 't'}" x="${x}" y="${y}" text-anchor="${an}" font-weight="650">${a}</text><text class="tsm m" x="${x}" y="${y + 16}" text-anchor="${an}">${b}</text>`;
    chain.innerHTML = `<svg viewBox="0 0 1330 318" role="img" aria-label="Which machine is compared with which, and how strictly.">
      ${E('M190 70H400', 'st', 295, 38, 'measured, not exact', `${f(q.same_top1)} of ${f(q.positions)} first choices`)}
      ${E('M640 70H930', 'eq', 785, 38, 'every bit', '5,570,560 numbers inside the layers')}
      ${E('M520 112V214', 'eq', 506, 158, 'every bit', '5,570,560 numbers read back', 'end')}
      ${E('M600 112V172H1055V214', 'eq', 828, 140, 'every bit', '20 final scores at 2,072 positions')}
      ${E('M1180 238H1210V274H1180', 'eq', 1222, 252, '4 against 8', '655,360 scores', 'start')}
      ${B(10, 28, 180, 84, 'Released model', ['BF16 weights', '35 billion of them'])}
      ${B(400, 28, 240, 84, 'C reference', ['a second implementation', 'of the same arithmetic'], 'hot')}
      ${B(930, 28, 250, 84, 'Simulated hardware', ['the design run in a simulator', '17 tokens × 40 layers × 8,192'])}
      ${B(400, 214, 240, 84, 'The chip, earlier build', ['inner vectors of other tokens', 'read back, 13 December'])}
      ${B(930, 214, 250, 84, 'The chip, final build', ['final scores of 32,768 positions', '4 and 8 tokens per pass, 16 Dec'])}
    </svg>`;
  }

  /* ---------- one token after another ---------- */
  fig.innerHTML = `<div class="tokbar"><button type="button" id="tokplay" aria-pressed="true">Pause</button><div class="strip" id="tokstrip" role="group" aria-label="Input tokens">${T.map((t, i) => `<button type="button" data-i="${i}"><small>${t.p}</small>${show(t.s)}</button>`).join('')}</div></div>
    <div class="tokbody"><div class="tokleft"><p class="no">Inside the layers</p><h4>C reference against simulated hardware</h4><div class="layers" id="toklay">${Array.from({length: 40}, (_, i) => `<i title="layer ${i + 1}"></i>`).join('')}</div><p class="cnt"><b id="tokw">0</b> of 327,680 numbers equal</p><p class="note" id="tokpass"></p><p class="note" id="toknext"></p></div>
    <div class="tokright"><p class="no">After the last layer</p><h4>The 20 most likely next tokens, from four sources</h4><div class="scroll"><table class="rk"><thead><tr><th>rank</th><th>token</th><th>number</th><th>score</th><th>32 bits</th>${SRC.map(s => `<th>${s[1]}</th>`).join('')}</tr></thead><tbody id="tokrows"></tbody></table></div><p class="cnt"><b id="tokp">0</b> of 20 ranks with the same number and score in all four results · <span id="toktot"></span></p></div></div>`;
  const strip = [...fig.querySelectorAll('#tokstrip button')], lay = [...fig.querySelectorAll('#toklay i')], rows = fig.querySelector('#tokrows'), play = fig.querySelector('#tokplay');
  const W = fig.querySelector('#tokw'), P = fig.querySelector('#tokp'), TOT = fig.querySelector('#toktot'), PASS = fig.querySelector('#tokpass'), NEXT = fig.querySelector('#toknext');
  let run = 0, auto = !still, cur = 0;
  const wait = (ms, id) => new Promise(r => setTimeout(() => r(id === run), ms));
  const agree = (t, r) => CMP.every(k => t[k][r][0] === t.c[r][0] && t[k][r][1] === t.c[r][1]);
  const totals = () => { let w = 0, p = 0; T.forEach(t => { w += t.eq.reduce((a, b) => a + b, 0); for (let r = 0; r < 20; r++) p += agree(t, r); }); return [w, p]; };
  const [allW, allP] = totals();
  TOT.textContent = `all 17 tokens: ${f(allW)} words equal as recorded, ${f(allP)} of ${f(17 * 20)} ranks`;
  async function go(i, quick) {
    const id = ++run, t = T[i]; cur = i;
    strip.forEach((b, j) => { b.setAttribute('aria-pressed', j === i); b.classList.toggle('seen', j < i); });
    lay.forEach(x => x.className = '');
    rows.innerHTML = t.c.map((x, r) => `<tr><td>${r + 1}</td><td class="tk">${show(K.piece[x[0]] || '')}</td><td>${f(x[0])}</td><td>${val(x[1]).toFixed(4)}</td><td class="hx">${x[1]}</td>${SRC.map(() => '<td class="mk"></td>').join('')}</tr>`).join('');
    const p8 = K.passes.f43_8[t.pi.f43_8], p4 = K.passes.f43_4[t.pi.f43_4];
    PASS.innerHTML = `On the board this token rode in a pass of 8 that took <b>${p8.target_ms.toFixed(2)} ms</b> of engine time, and in a pass of 4 that took <b>${p4.target_ms.toFixed(2)} ms</b>.`;
    const fav = K.piece[t.c[0][0]], real = K.piece[t.nx] !== undefined ? K.piece[t.nx] : (T[i + 1] ? T[i + 1].s : null);
    const top = `All four sources rank <code>${show(fav)}</code> first: token ${f(t.c[0][0])}, score bits <code>${t.c[0][1]}</code>.`;
    NEXT.innerHTML = T[i + 1] ? `${top} The prompt goes on with <code>${show(T[i + 1].s)}</code>. The sources agree on this input; that says nothing about how well the model guessed.` : top;
    let w = 0; W.textContent = '0'; P.textContent = '0';
    for (let l = 0; l < 40; l++) {
      if (!quick && !(await wait(22, id))) return;
      w += t.eq[l]; lay[l].className = t.eq[l] === 8192 ? 'ok' : 'bad'; W.textContent = f(w);
    }
    let p = 0; const tr = [...rows.children];
    for (let r = 0; r < 20; r++) {
      if (!quick && !(await wait(38, id))) return;
      SRC.forEach(([k], s) => { const same = t[k][r][0] === t.c[r][0] && t[k][r][1] === t.c[r][1]; tr[r].children[5 + s].className = 'mk ' + (s ? same ? 'ok' : 'bad' : 'ref'); }); p += agree(t, r);
      tr[r].classList.add('done'); P.textContent = p;
    }
    if (auto && !quick) { if (!(await wait(2300, id))) return; go((i + 1) % T.length); }
  }
  fig.querySelector('#tokstrip').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { auto = false; play.textContent = 'Play'; play.setAttribute('aria-pressed', false); go(+b.dataset.i, still); } });
  play.addEventListener('click', () => { auto = !auto; play.textContent = auto ? 'Pause' : 'Play'; play.setAttribute('aria-pressed', auto); if (auto) go(cur); else run++; });
  if (still) { auto = false; play.textContent = 'Play'; play.setAttribute('aria-pressed', false); }
  go(0, true); let seen = false;
  if (!still) new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; go(0); } }, {threshold: .3}).observe(fig);

  /* ---------- the recorded check ---------- */
  if (film) {
    const paint = t => esc(t).split('\n').map(l => /^PASS|PASS /.test(l) ? `<span class="ok">${l}</span>` : /equal|match|20\/20/.test(l) ? l.replace(/(\d[\d,]* \/ [\d,]+|20\/20|[\d,]+ (?:stream )?words|[\d,]+ (?:equal |ordered |ranked )?pairs)/g, '<span class="sup">$1</span>') : l).join('\n');
    film.innerHTML = `<div class="tv"><div class="tvbar"><i></i><i></i><i></i><span>recorded 18 Dec 2026 · a check of retained captures, not a new run of the model</span><div class="seg"><button type="button" data-c="0">check 17 tokens, ${K.clips[0].s} s</button><button type="button" data-c="1">board readback, ${K.clips[1].s} s</button></div></div><div class="pterm long" id="tokterm"></div></div>`;
    const term = film.querySelector('#tokterm'); let r2 = 0;
    const roll = async (n, quick) => {
      const id = ++r2, c = K.clips[n]; film.querySelectorAll('[data-c]').forEach((b, j) => b.setAttribute('aria-pressed', j === n));
      term.innerHTML = `<div class="clip"><div class="cmd"><span>$</span> ${c.cmd}</div><pre></pre></div>`; const pre = term.querySelector('pre'); let text = '';
      for (const [ms, t] of c.t) { if (!quick && !still) { await new Promise(r => setTimeout(r, Math.min(ms, 3000))); if (id !== r2) return; } text += t; pre.innerHTML = paint(text.replace(/\n$/, '')); term.scrollTop = term.scrollHeight; }
    };
    film.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) roll(+b.dataset.c); });
    roll(0, true);
  }
})();
