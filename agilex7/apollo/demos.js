'use strict';
/* Files in live/ are exactly what Qwen4 wrote. They run in a sandboxed frame without access to this page. */
window.RUNS = {};
(() => {
  const D = window.DEMOS = [
    {id: 'orbits', n: 'Solar system', q: 'I want to see the planets orbiting the sun, with the right relative periods, in one offline web page. Make it pretty.', page: 'live/planets.html', v: [['5:28', 'minutes, start to finish'], ['2', 'tool calls'], ['5,725', 'tokens written'], ['8 of 8', 'orbital periods correct']], s: 'This is the page Qwen4 wrote, running live. Move the speed slider.'},
    {id: 'pendulum', n: 'Double pendulum', q: 'Build a web page with a double pendulum I can grab and throw. Make it look beautiful. One file, works offline.', page: 'live/double-pendulum.html', v: [['7:22', 'minutes, start to finish'], ['2', 'tool calls'], ['7,607', 'tokens written'], ['401', 'lines of code']], s: 'Also live. Grab a ball and throw it.'},
    {id: 'raytracer', n: 'Ray tracer in C', q: 'Write a small ray tracer in C and render me a nice picture with it. Give me a PNG.', full: 'live/raytracer.png', alt: 'Spheres of gold, glass and paint on a checkered floor', x: 80, v: [['35:09', 'minutes to this picture'], ['31', 'tool calls'], ['428', 'lines of C'], ['2', 'bugs of its own, found and fixed']], s: 'No image library was installed, so it wrote a PNG encoder. It cannot see pictures, so it checked this one by reading pixels. The whole run took 54 minutes; for the last 14 it shared the board with the next task. <a href="live/raytracer.c.txt">Its code</a>'},
    {id: 'waves', n: 'Square wave from sines', q: 'Make an interactive page that shows how adding sine waves builds up a square wave. One file, works offline.', page: 'live/square-wave.html', x: 40, v: [['16:52', 'minutes, board shared'], ['3', 'tool calls'], ['4,719', 'tokens written'], ['338', 'lines of code']], s: 'Move the slider or press Animate. One flaw is visible: the scale is too tight, so the highest peaks are cut off. The board answers one request at a time, and here it also served the ray tracer.'},
    {id: 'compiler', n: 'A language and its compiler', q: 'Invent a tiny programming language with integer variables, arithmetic, comparisons, while and if. Write a compiler for it in Python that emits x86-64 assembly. Then prove it works: compile and run a program in your language that prints all primes below 100.', files: 'live/compiler.files.js', x: 30, v: [['14:23', 'minutes after the session started on the board'], ['13', 'tool calls'], ['446', 'lines of compiler'], ['6 of 6', 'values right in our own test']], s: 'It named the language tin, wrote the compiler, saw a linker warning, fixed the cause and checked its primes against a second program. Then we wrote a test it had never seen: Collatz, a greatest common divisor, 12! and signed division. The session first waited 4:56 for the board. <a href="live/tinyc.py.txt">Its compiler</a>'},
    {id: 'riscv', n: 'RISC-V emulator', bad: 'not solved', img: 'live/riscv.svg', tpl: 'riscv-view', x: 120, q: 'prog.hex is a program for a RISC-V processor … Write an emulator in C, run the program and show me exactly what it prints.', v: [['0 of 3', 'tries gave the right output: two sessions and one reply'], ['24,458', 'tokens of reasoning in one call, no answer'], ['30 + 80', 'tool calls in the two turns of the second session'], ['77', 'times it changed the same three lines'], ['58 min', 'in the second turn, until we stopped it']], s: 'The request is shortened here. The replay is the second session: its first turn, our one reply, and the loop that followed. Our reply was: “That is not what the program prints. The real output is a different picture and a different last line, so your emulator has bugs. Find them, fix them, and show me the output again.”'},
  ];
  const box = document.getElementById('demos'), still = matchMedia('(prefers-reduced-motion:reduce)').matches, SPEED = 20;
  box.innerHTML = `<div class="demo"><div class="stage"></div><div class="side"></div></div><div class="shelf" style="--n:${D.length}"></div>`;
  const stage = box.querySelector('.stage'), side = box.querySelector('.side'), shelf = box.querySelector('.shelf'); let raf = 0, cur = 0;
  shelf.innerHTML = D.map((d, i) => `<button type="button" data-i="${i}" aria-pressed="false"${d.bad ? ' class="bad"' : ''}><img src="${d.img || `live/${d.id}.jpg`}" alt="" loading="lazy"><b>${d.n}</b><span>${d.bad ? `<i class="warn" aria-hidden="true">!</i>${d.bad}` : `${d.v[0][0]} min`}</span></button>`).join('');
  const mmss = t => { t = Math.round(t); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  function replay(d) {
    const R = RUNS[d.id]; stage.innerHTML = '<div class="term"><pre tabindex="0"></pre><div class="termbar"><b></b><span></span></div></div>'; const pre = stage.querySelector('pre'), clk = stage.querySelector('b'), what = stage.querySelector('.termbar span');
    const names = {t: 'thinking', c: 'writing a tool call', r: 'running', a: 'answering', u: 'our reply'}; let prev = 0;
    const X = d.x || SPEED, ev = R.events.map(([t, k, x]) => { let s = x; if (R.term) { const e = {a: Math.max(prev, t - x.length / 60), b: t, k, s}; prev = t; return e; } if (k === 'c') { const [n, a] = JSON.parse(x); s = n === 'shell' ? '$ ' + a.command : n === 'write' ? `${n} ${a.path}\n${a.content}` : `${n} ${Object.entries(a).map(([p, v]) => p === 'path' ? v : `\n${p}:\n${v}`).join('')}`; } const e = {a: prev, b: Math.max(t, prev + .2), k, s}; prev = e.b; return e; });
    const span = ev.map(e => { const s = document.createElement('span'); s.className = 'k-' + e.k; return s; }); let i = 0, t0 = 0, n = 0;
    const tick = now => {
      if (!t0) t0 = now; const t = still ? R.seconds : Math.min(R.seconds, (now - t0) / 1000 * X);
      while (i < ev.length) { const e = ev[i], f = Math.min(1, Math.max(0, (t - e.a) / (e.b - e.a))); if (t < e.a) { what.textContent = 'thinking'; break; } if (!span[i].parentNode) { if (i && ev[i - 1].k !== e.k) pre.append('\n\n'); pre.append(span[i]); n = 0; } const m = Math.floor(e.s.length * f); if (m > n) { span[i].append(e.s.slice(n, m)); n = m; } what.textContent = names[e.k]; if (f < 1) break; i++; n = 0; }
      pre.scrollTop = 1e7; clk.textContent = `${mmss(t)} of ${mmss(R.seconds)}`; if (t < R.seconds) raf = requestAnimationFrame(tick); else what.textContent = 'done';
    }; raf = requestAnimationFrame(tick);
  }
  function result(d) {
    if (d.tpl) { stage.replaceChildren(document.getElementById(d.tpl).content.cloneNode(true)); }
    else if (d.page) { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.title = d.n; f.src = d.page; stage.replaceChildren(f); }
    else if (d.files) { const draw = () => { const F = FILES[d.id]; stage.innerHTML = `<div class="code3"><div class="pick"><button type="button" data-k="own" aria-pressed="true">Its own test: primes below 100</button><button type="button" data-k="ours" aria-pressed="false">Our test, written after the run</button></div><div class="cols"><div><h5>The program, in its language</h5><pre tabindex="0"></pre></div><div><h5>What its compiler emitted</h5><pre tabindex="0"></pre></div><div><h5>What the processor printed</h5><pre tabindex="0"></pre></div></div></div>`; const P = stage.querySelectorAll('pre'), set = k => { const f = F[k]; P[0].textContent = f.src; P[1].textContent = f.asm; P[2].textContent = f.out.split(' ').join('\n'); P.forEach(p => { p.scrollTop = 0; }); stage.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); }; stage.querySelector('.pick').onclick = e => { const b = e.target.closest('[data-k]'); if (b) set(b.dataset.k); }; set('own'); }; if (window.FILES && FILES[d.id]) draw(); else { const sc = document.createElement('script'); sc.src = d.files; sc.onload = draw; document.head.append(sc); } }
    else if (d.video) { const m = document.createElement('video'); m.src = d.video; m.poster = d.img; m.controls = true; m.playsInline = true; stage.replaceChildren(m); }
    else { const m = new Image(); m.src = d.full; m.alt = d.alt || d.n; stage.replaceChildren(m); }
  }
  function view(run) {
    cancelAnimationFrame(raf); const d = D[cur]; side.querySelectorAll('[data-r]').forEach(b => b.setAttribute('aria-pressed', !!+b.dataset.r === run));
    if (!run) return result(d); if (RUNS[d.id]) return replay(d);
    const s = document.createElement('script'); s.src = `live/${d.id}.run.js`; s.onload = () => replay(d); document.head.append(s);
  }
  function show(i) {
    cur = i; const d = D[i];
    side.innerHTML = `<small>${d.bad ? 'The request, shortened' : 'The whole request'}</small><q>${d.q}</q><div class="pick"${d.video ? ' hidden' : ''}><button type="button" data-r="0" aria-pressed="true">Result</button><button type="button" data-r="1" aria-pressed="false">Watch it work, ${d.x || SPEED}×</button></div><small>${d.s}</small><dl>${d.v.map(v => `<div><dt>${v[1]}</dt><dd>${v[0]}</dd></div>`).join('')}</dl>`;
    shelf.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); view(false);
  }
  side.onclick = e => { const b = e.target.closest('[data-r]'); if (b) view(!!+b.dataset.r); };
  shelf.onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); };
  show(0);
})();
