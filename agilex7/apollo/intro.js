'use strict';
/* The opening. A replay of the first 14 tokens the board wrote on 16 December (data/trace.js) shows how a language
   model writes; six drawings state the problem and the idea. Tokens, routes and pass counters are recorded data
   (data/trace.js, data/story.js). The score bars of the replay are a drawing and say so in the caption. */
(() => {
  const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), show = s => esc(s).replace(/\n/g, '↵');
  const T = window.TRACE, R = window.STORY && STORY.routes;
  const rnd = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

  /* 1. how a language model writes */
  const loop = $('loop');
  if (loop && T) {
    const W = T.pass.flatMap(p => p.out.map(o => o[0])).slice(0, 14), N = W.length, LAY = 40, BARS = 132;
    const bx = i => 1 + i * 15, sx = i => 1 + i * 4.54, BASE = 110;
    loop.innerHTML = `<div class="lpt"><small>the text so far</small><p><span class="lpp">a request of ${T.req.prompt.toLocaleString('en-US')} tokens</span><span id="lpw"></span><i class="lpc" aria-hidden="true"></i></p></div>
    <p class="lprow"><span>↓ the newest token goes in</span><span>40 layers · 35 billion weights</span></p>
    <svg viewBox="0 0 600 100" role="img" aria-label="The newest token passes through 40 layers, one after the other.">${Array.from({length: LAY}, (_, i) => `<rect class="lpb ${i % 4 === 3 ? 'at' : 're'}" x="${bx(i)}" y="2" width="10" height="96" rx="5"/>`).join('')}</svg>
    <p class="lprow k"><span><i class="re"></i>30 layers keep a running state</span><span><i class="at"></i>10 look back at earlier tokens</span></p>
    <p class="lprow"><span>↓ out comes a score for each of 248,320 possible next tokens</span><span>the best one joins the text ↑</span></p>
    <svg viewBox="0 0 600 ${BASE + 2}" role="img" aria-label="A row of bars for the scores. The tallest is chosen and joins the text.">
      <path class="lpbase" d="M0 ${BASE}H600"/>${Array.from({length: BARS}, (_, i) => `<rect class="lpsc" x="${sx(i).toFixed(1)}" y="${BASE}" width="2.6" height="0" rx="1.3"/>`).join('')}
      <g id="lpwin" opacity="0"><rect y="6" height="26" rx="13"/><text y="24" text-anchor="middle"></text></g></svg>`;
    const words = $('lpw'), bars = [...loop.querySelectorAll('.lpb')], sc = [...loop.querySelectorAll('.lpsc')], win = $('lpwin'), winr = win.firstChild, wint = win.lastChild, cnt = $('loopn');
    const H = [], WI = []; { const r = rnd(7); for (let k = 0; k < N; k++) { WI.push(12 + Math.floor(r() * (BARS - 24))); H.push(Array.from({length: BARS}, () => 3 + 24 * Math.pow(r(), 3.4))); } }
    const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
    const text = n => { if (words.childElementCount !== n) words.innerHTML = W.slice(0, n).map((w, i) => `<span${i === n - 1 ? ' class="new"' : ''}>${show(w)}</span>`).join(''); };
    const D = [250, 1050, 420, 520, 420], SUM = D.reduce((a, b) => a + b, 0);
    function frame(k, u) {                                   // token k, u in [0,1) of its trip
      let t = u * SUM, ph = 0; while (ph < 4 && t >= D[ph]) t -= D[ph++]; const f = t / D[ph];
      text(ph === 4 && f > .35 ? k + 1 : k); cnt.textContent = `trip ${k + 1} of ${N}`;
      const front = ph === 0 ? -1 : ph === 1 ? f * LAY : LAY + 1;
      bars.forEach((b, i) => { b.style.opacity = i < front - 1 ? .5 : i < front ? 1 : .2; });
      const g = ph < 2 ? 0 : ph === 2 ? ease(f) : 1, pick = ph < 3 ? 0 : ph === 3 ? ease(f * 1.6) : 1, out = ph === 4 ? ease(f * 1.4) : 0;
      sc.forEach((b, i) => { const w = i === WI[k], h = (w ? H[k][i] + pick * (76 - H[k][i]) : H[k][i]) * g * (1 - out); b.setAttribute('height', h.toFixed(1)); b.setAttribute('y', (BASE - h).toFixed(1)); b.classList.toggle('w', w && pick > 0); });
      const z = loop.clientWidth < 480 ? 1.4 : 1, tw = Math.max(38, show(W[k]).trim().length * 9 + 28), x = Math.min(Math.min(540, 598 - tw * z / 2), Math.max(Math.max(60, 2 + tw * z / 2), sx(WI[k]) + 1.3));
      winr.setAttribute('x', x - tw / 2); winr.setAttribute('width', tw); wint.setAttribute('x', x); wint.textContent = show(W[k]).trim();
      win.setAttribute('opacity', (pick * (1 - out)).toFixed(2)); win.setAttribute('transform', `translate(0 ${(-out * 22).toFixed(1)}) translate(${x.toFixed(1)} 19) scale(${z}) translate(${(-x).toFixed(1)} -19)`);
    }
    if (still) { frame(N - 1, .78); text(N); cnt.textContent = `${N} trips, ${N} tokens`; }
    else {
      let k = 0, t0 = 0, seen = false, raf = 0;
      const tick = now => {
        if (!t0) t0 = now; const dur = SUM * (k < 2 ? 1 : .55), u = (now - t0) / dur;
        if (u >= 1) { t0 = now; if (++k >= N) { k = 0; t0 = now + 2400; text(N); } }
        if (now >= t0) frame(k, Math.min(.999, Math.max(0, (now - t0) / (SUM * (k < 2 ? 1 : .55)))));
        raf = seen ? requestAnimationFrame(tick) : 0;
      };
      new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen && !raf) raf = requestAnimationFrame(tick); }).observe(loop);
      frame(0, 0);
    }
  }

  /* 2. two small drawings beside the facts */
  const k2 = $('kn2');
  if (k2) k2.innerHTML = `<svg viewBox="0 0 300 96" role="img" aria-label="Reading: eight known tokens take one trip together. Writing: every new token needs the trip before it.">
    <text class="kl" x="0" y="25">reading</text>${Array.from({length: 8}, (_, i) => `<rect class="kc" x="${62 + i * 19}" y="11" width="15" height="20" rx="4"/>`).join('')}
    <path class="kb" d="M62 39v5h148v-5"/><text class="kr" x="136" y="60" text-anchor="middle">one trip for all eight</text>
    <text class="kl" x="0" y="85">writing</text>${Array.from({length: 4}, (_, i) => `<rect class="kc n" x="${62 + i * 40}" y="71" width="15" height="20" rx="4"/>${i < 3 ? `<path class="ka" d="M${81 + i * 40} 81h14" marker-end="url(#kah)"/>` : ''}`).join('')}
    <text class="kr" x="224" y="85">one trip each</text>
    <defs><marker id="kah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1L8 5L1 9" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></marker></defs></svg>`;
  const k3 = $('kn3');
  if (k3 && R) { const on = new Set(R[0]); k3.innerHTML = `<svg viewBox="0 0 300 80" role="img" aria-label="One layer holds 256 experts. This token was sent to eight of them.">
    ${Array.from({length: 256}, (_, e) => `<rect class="ke${on.has(e) ? ' on' : ''}" x="${(e % 32) * 9.4}" y="${4 + Math.floor(e / 32) * 9.4}" width="7.6" height="7.6" rx="1.8"/>`).join('')}
    </svg><p class="kcap">the 256 experts of one layer; this token was sent to the 8 marked</p>`; }

  /* 3. the problem */
  const stick = (x, y, name) => `<g class="stick"><rect x="${x}" y="${y}" width="96" height="42" rx="6"/>${[0, 1, 2, 3].map(i => `<rect class="chip" x="${x + 9 + i * 21}" y="${y + 8}" width="15" height="18" rx="2.5"/>`).join('')}${Array.from({length: 15}, (_, i) => `<rect class="pin" x="${x + 6 + i * 5.8}" y="${y + 33}" width="3" height="6" rx="1"/>`).join('')}<text x="${x + 48}" y="${y + 60}" text-anchor="middle">${name}</text></g>`;
  const P = {
    pb1: `<svg viewBox="0 0 360 196" role="img" aria-label="A bar for 19.7 gigabytes of weights, and a sliver for the 18.2 megabytes of memory inside the chip.">
      <text class="dl" x="20" y="32">the weights</text><rect class="big" x="20" y="42" width="320" height="40" rx="10"/><text class="dw" x="38" y="68">19.7 GB</text>
      <text class="dl" x="20" y="118">memory inside the chip, at the same scale</text><rect class="tiny" x="20" y="128" width="2.2" height="40" rx="1"/>
      <text class="dn" x="34" y="146">18.2 MB</text><text class="dl" x="34" y="164">1/1,082 of the weights</text>
      <text class="dm" x="340" y="164" text-anchor="end">true width: 0.3 px</text></svg>`,
    pb2: `<svg viewBox="0 0 360 196" role="img" aria-label="Two DDR4 modules feed the chip: 64 bytes per clock from module A, 72 from module B.">
      ${stick(20, 22, 'DDR4 module A')}${stick(20, 112, 'DDR4 module B')}
      <path class="pipe" style="stroke-width:8" d="M116 43C180 43 190 82 246 82"/><path class="beat" style="stroke-width:8" d="M116 43C180 43 190 82 246 82"/>
      <path class="pipe" style="stroke-width:9" d="M116 133C180 133 190 108 246 108"/><path class="beat" style="stroke-width:9" d="M116 133C180 133 190 108 246 108"/>
      <text class="dn s" x="150" y="28">64 bytes per clock</text><text class="dn s" x="150" y="166">72 bytes per clock</text>
      <g class="fpga">${Array.from({length: 6}, (_, i) => `<path d="M${262 + i * 13} 46v-8M${262 + i * 13} 144v8M248 ${62 + i * 13}h-0M340 ${62 + i * 13}h8"/>`).join('')}<rect x="248" y="46" width="92" height="98" rx="12"/><text x="294" y="91" text-anchor="middle">Agilex 7</text><text class="sm" x="294" y="109" text-anchor="middle">one clock: 3 ns</text></g></svg>`,
    pb3: `<svg viewBox="0 0 360 196" role="img" aria-label="During an average pass while writing, module A delivered data in 63 of 100 clocks and module B in 75 of 100.">
      <text class="dl" x="20" y="30">an average pass while writing</text><text class="dn" x="340" y="30" text-anchor="end">3.5 GB read</text>
      <text class="dl" x="20" y="66">module A delivers in</text><text class="dn s" x="340" y="66" text-anchor="end">63 of 100 clocks</text><rect class="trk" x="20" y="74" width="320" height="14" rx="7"/><rect class="fa" x="20" y="74" width="${(320 * .631).toFixed(1)}" height="14" rx="7"/>
      <text class="dl" x="20" y="118">module B delivers in</text><text class="dn s" x="340" y="118" text-anchor="end">75 of 100 clocks</text><rect class="trk" x="20" y="126" width="320" height="14" rx="7"/><rect class="fb" x="20" y="126" width="${(320 * .748).toFixed(1)}" height="14" rx="7"/>
      <text class="dl" x="20" y="172">112.6 ms a pass; module B alone needs 84.2 ms of it</text></svg>`,
  };
  /* 4. the idea */
  if (R) {
    const names = STORY.race.bug.text.slice(0, 8), cx = i => 64 + i * 33 + (i > 3 ? 14 : 0);
    P.id1 = `<svg viewBox="0 0 360 196" role="img" aria-label="One stream of weights crosses eight columns. Each column holds one token of the prompt.">
      ${names.map((w, i) => `<rect class="tok" x="${cx(i)}" y="16" width="30" height="22" rx="7"/><text class="tk" x="${cx(i) + 15}" y="31" text-anchor="middle">${show(w).trim()}</text><rect class="col" x="${cx(i)}" y="46" width="30" height="96" rx="9"/>${[0, 1, 2].map(r => `<rect class="cell" x="${cx(i) + 5}" y="${54 + r * 30 + (r > 0 ? 8 : 0)}" width="20" height="${r === 0 ? 30 : 22}" rx="4"/>`).join('')}`).join('')}
      <path class="pipe on" style="stroke-width:9" d="M6 69H346"/><path class="beat" style="stroke-width:9" d="M6 69H346"/><path class="head" d="M343 61l9 8-9 8"/>
      <text class="dl" x="4" y="56">weights</text><text class="dl" x="4" y="30">tokens</text>
      <path class="kb" d="M64 150v5h129v-5M210 150v5h129v-5"/><text class="dl" x="128" y="172" text-anchor="middle">four columns</text><text class="dl" x="274" y="172" text-anchor="middle">four columns</text></svg>`;
    const n = new Uint8Array(256); for (let k = 0; k < 8; k++) R[k].forEach(e => n[e]++); const U = n.reduce((a, v) => a + (v > 0), 0), SH = n.reduce((a, v) => a + (v > 1), 0);
    P.id2 = `<svg viewBox="0 0 360 196" role="img" aria-label="The 256 experts of one layer. Eight tokens made 64 choices and need ${U} different experts; ${SH} of them were chosen by several tokens.">
      ${Array.from({length: 256}, (_, e) => `<rect class="ke${n[e] > 1 ? ' sh' : n[e] ? ' on' : ''}" x="${20 + (e % 16) * 10.4}" y="${14 + Math.floor(e / 16) * 10.4}" width="8.6" height="8.6" rx="2"/>`).join('')}
      <text class="dx" x="206" y="52">64</text><text class="dl" x="206" y="70">choices of eight tokens</text>
      <text class="dx t" x="206" y="118">${U}</text><text class="dl" x="206" y="136">experts to read</text>
      <rect class="ke on" x="206" y="154" width="9" height="9" rx="2"/><text class="dl" x="221" y="163">chosen once</text><rect class="ke sh" x="206" y="170" width="9" height="9" rx="2"/><text class="dl" x="221" y="179">chosen by several: ${SH}</text></svg>`;
  }
  if (T) {
    const i = T.pass.findIndex(p => p.adv === 3), p = T.pass[i], root = T.pass[i - 1].out.slice(-1)[0][0], ins = [root, p.g, p.g2], outs = p.out.map(o => o[0]), x = k => 22 + k * 112;
    const chip = (cls, x0, y, w) => `<rect class="${cls}" x="${x0}" y="${y}" width="92" height="24" rx="8"/><text class="tk${cls === 'tok k' ? ' w' : ''}" x="${x0 + 46}" y="${y + 16.5}" text-anchor="middle">${show(w).trim() || '↵'}</text>`;
    P.id3 = `<svg viewBox="0 0 360 196" role="img" aria-label="One pass while writing: the known token and two guesses go in together. Both guesses match what the model produces, so the pass yields three tokens.">
      <text class="dl" x="22" y="20">goes in</text><text class="dl" x="22" y="186">comes out</text>
      ${[0, 1, 2].map(k => `${chip(k ? 'tok g' : 'tok k', x(k), 28, ins[k])}<text class="dm" x="${x(k) + 46}" y="66" text-anchor="middle">${k ? 'a guess' : 'known'}</text><rect class="col${k ? ' g' : ''}" x="${x(k) + 29}" y="74" width="34" height="58" rx="9"/>${chip('tok o', x(k), 140, outs[k])}`).join('')}
      ${[0, 1].map(k => `<path class="eqv" d="M${x(k) + 92} 152C${x(k) + 108} 152 ${x(k) + 96} 40 ${x(k + 1)} 40"/><circle class="ok" cx="${x(k) + 102}" cy="97" r="9"/><path class="tick" d="M${x(k) + 97.5} 97l3.2 3.4 5.6-6.6"/>`).join('')}</svg>`;
  }
  Object.entries(P).forEach(([id, h]) => { const e = $(id); if (e) e.innerHTML = h; });
})();
