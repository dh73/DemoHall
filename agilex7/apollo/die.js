'use strict';
/* The chip at work. The placed design as the vendor's tool shows it, with the cells of each unit lit in the order of the
   engine's program while one recorded pass runs. Which units work in a step comes from the step table of the machine
   diagram (window.MACHINE_DATA), so the two figures cannot disagree. */
(() => {
  const D = window.DIE, K = window.MACHINE_DATA, T = window.TOKENS, el = document.getElementById('die');
  if (!D || !K || !el) return;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, f = n => n.toLocaleString('en-US');
  /* The picture is the placed design in the vendor's tool. tool/unit-*.png hold the cells of one painted unit each, cut from
     that picture (check/dielayers.py), so a unit lights at its real cells. PX maps a chip site to a pixel of the picture. */
  const PW = 936, PH = 1090, PX = (x, y) => [2.158 * x + 96.5, 4.29 * (211 - y) + 91];
  const FAM = [['rec', 'Recurrent unit', ['tiles', 'conv', 'col', 'hsm', 'mover']], ['att', 'Index and attention', ['idx', 'sel', 'bmp', 'kvw']], ['q0', 'Compute quad 0', ['q0']], ['q1', 'Compute quad 1', ['q1']],
    ['ctl', 'Program, control, results', ['seq', 'ctl', 'vld', 'pack', 'res']], ['mem', 'Memory streams', ['sa', 'sb', 'ma', 'mb']], ['soc', 'Processor system and memory interfaces', ['soc', 'arm']]];
  const LAB = [['rec', 'recurrent unit', 305, 700], ['att', 'index', 250, 300], ['q0', 'quad 0', 598, 215], ['q1', 'quad 1', 720, 440], ['ctl', 'program', 480, 505]];
  const wp = D.worst.pts.map(([x, y]) => PX(x, y)), pct = x => (PX(x, 0)[0] / PW * 100).toFixed(2) + '%';
  const edge = (a, b, t, id) => `<span class="de" data-e="${id}" style="left:${pct(a)};width:calc(${pct(b)} - ${pct(a)})">${t}</span>`;
  const pieces = T ? T.tok.map((t, i) => `<span class="${i >= 8 && i < 16 ? 'in' : ''}">${t.s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '↵\n')}</span>`).join('') : '';
  const P = D.pass, ms = P.ms, a = ms.setup + ms.projection + ms.correction, b = ms.blocks + ms.index, c = ms.exit, tot = a + b + c;
  el.innerHTML = `<div class="dedges">${edge(D.edge.ddrB[0], D.edge.ddrB[1], 'pins of memory B', 'db')}${edge(D.edge.ddrA[0], D.edge.ddrA[1], 'pins of memory A', 'da')}</div>
    <div class="dpic"><img class="dbase" src="tool/die.png" width="${PW}" height="${PH}" alt="The placed design on the Agilex 7 die, every cell coloured by its unit: the recurrent unit fills the left half, the index sits above it, the two groups of four columns fill the right half">
      ${FAM.map(([k]) => `<img class="dly" data-f="${k}" src="tool/unit-${k}.png" width="${PW}" height="${PH}" alt="" loading="lazy">`).join('')}
      <svg viewBox="0 0 ${PW} ${PH}" aria-hidden="true"><path class="dworst" d="${wp.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(0)} ${y.toFixed(0)}`).join('')}"/>${wp.map(([x, y]) => `<circle class="dworst" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="6"/>`).join('')}
        <text class="dn k" x="${(wp[2][0] + 14).toFixed(0)}" y="${(wp[2][1] + 44).toFixed(0)}" text-anchor="end">slowest path, ${D.worst.data_ns} of ${D.worst.of_ns.toFixed(3)} ns</text>
        ${LAB.map(([k, t, x, y]) => `<text class="dn" data-f="${k}" x="${x}" y="${y}" text-anchor="middle">${t}</text>`).join('')}</svg></div>
    <div class="dnow"><button type="button" id="dplay" aria-pressed="false">Play the pass</button><p class="dstep"><b id="dname">The whole engine</b><span id="dwhat">every unit, at rest</span></p>
      <div class="dbar"><i style="flex:${a}"></i><i style="flex:${b}"></i><i style="flex:${c}"></i><b id="dcur"></b></div>
      <div class="dbarl"><span style="flex:${a}">${a.toFixed(1)} ms</span><span style="flex:${b}">layers 2 to 40, ${b.toFixed(1)} ms</span><span style="flex:${c}">${c.toFixed(1)} ms</span></div></div>`;
  const side = document.getElementById('dieinfo');
  if (side) side.innerHTML = `<p class="no">One recorded pass on the final build</p><h4>Eight prompt tokens, all 40 layers</h4>
      <pre class="dprompt">${pieces}</pre>
      <dl class="dcount"><div><dt>engine clocks, counted by the chip</dt><dd>${f(P.clocks)}</dd></div><div><dt>read from memory B</dt><dd>${(P.bread * 72 / 1e9).toFixed(2)} GB</dd></div><div><dt>read from memory A</dt><dd>${(P.aread * 64 / 1e9).toFixed(2)} GB</dd></div><div><dt>block RAM in use inside the chip</dt><dd>0.008 GB</dd></div></dl>
      <pre class="dlog" aria-label="The two lines the board logged for this pass">${P.log.join('\n')}</pre>`;
  const pic = el.querySelector('.dpic'), U = [...el.querySelectorAll('.dly')], N = [...el.querySelectorAll('text[data-f]')], E = [...el.querySelectorAll('.de')], name = el.querySelector('#dname'), what = el.querySelector('#dwhat'), cur = el.querySelector('#dcur'), play = el.querySelector('#dplay');
  const rows = [...document.querySelectorAll('.use [data-f]')];
  const light = on => { const fam = new Set(on ? FAM.filter(([, , us]) => us.some(u => on.has(u))).map(x => x[0]) : []); pic.classList.toggle('run', !!on); U.forEach(p => p.classList.toggle('on', fam.has(p.dataset.f))); N.forEach(p => p.classList.toggle('on', fam.has(p.dataset.f))); E.forEach(g => g.classList.toggle('on', !!on && on.has(g.dataset.e))); };
  /* Five measured phases of this pass. Inside a phase the order is the program's; the board keeps no time per layer. */
  const U2 = (...a) => new Set(a.join(' ').split(' ')), on = m => K.M[m].on;
  const seq = [[U2('arm csr da db ma mb xfer q0 q1'), 'Rows of the n-gram table', ms.setup, `fetched by the processor, imported by the chip · ${ms.setup.toFixed(1)} ms`],
    [U2(on('rec'), on('exp')), 'Layer 1 and the n-gram projections', ms.projection, `${ms.projection.toFixed(1)} ms`],
    [U2('arm csr xfer db mb'), 'Corrections', ms.correction, `8,192 values per token, computed on the processor · ${ms.correction.toFixed(1)} ms`]];
  for (let l = 2; l <= 40; l++) {
    /* short context: keys are appended and handed to the processor, but no block is scored or selected */
    const sub = l % 4 ? [[U2(on('rec')), 'recurrent layer'], [U2(on('exp')), 'experts']] : [[U2('q0 q1 kvw xfer arm csr db mb seq ctl'), 'keys appended, index keys to the processor'], [U2('db mb sb seq ctl q0 q1'), 'attention over all earlier tokens'], [U2(on('exp')), 'experts']];
    sub.forEach(([u, w]) => seq.push([u, `Layer ${l} of 40`, b / 39 / sub.length, w]));
  }
  seq.push([U2(on('exit')), 'Scores of the next token', c, `248,320 scores per column, the 20 best kept · ${c.toFixed(1)} ms`]);
  let run = 0, t0 = 0;
  const rest = () => { run++; light(null); rows.forEach(x => x.setAttribute('aria-pressed', false)); name.textContent = 'The whole engine'; what.textContent = 'every unit, at rest'; cur.style.left = '0'; cur.style.opacity = 0; play.textContent = 'Play the pass'; play.setAttribute('aria-pressed', false); };
  async function go() {
    const id = ++run; rows.forEach(x => x.setAttribute('aria-pressed', false)); play.textContent = 'Stop'; play.setAttribute('aria-pressed', true); cur.style.opacity = 1; let t = 0;
    for (const [m, n, dur, w] of seq) {
      light(m); name.textContent = n; what.textContent = w; cur.style.left = (t / tot * 100) + '%';
      await new Promise(r => setTimeout(r, dur * 100)); if (id !== run) return; t += dur;
    }
    cur.style.left = '100%'; await new Promise(r => setTimeout(r, 900)); if (id === run) rest();
  }
  play.onclick = () => play.getAttribute('aria-pressed') === 'true' ? rest() : go();
  const pickRow = r => { run++; rest(); const ks = r.dataset.f.split(' '); light(new Set(ks.flatMap(k => FAM.find(x => x[0] === k)[2]))); rows.forEach(x => x.setAttribute('aria-pressed', x === r)); name.textContent = r.querySelector('th').textContent; what.textContent = 'its cells on the chip'; };
  rows.forEach(r => { r.tabIndex = 0; r.setAttribute('role', 'button'); r.setAttribute('aria-pressed', false); r.onclick = () => r.getAttribute('aria-pressed') === 'true' ? rest() : pickRow(r); r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.click(); } }; });
  let seen = false;
  if (!still) new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; go(); } }, {threshold: .45}).observe(el);
})();
