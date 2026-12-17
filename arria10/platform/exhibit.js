'use strict';
const D = window.A10, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth < 720;
const fmt = n => n.toLocaleString('en-US');
const T = (x, y, s, c = '', a = 'start') => `<text x="${x}" y="${y}" class="${c}" text-anchor="${a}">${s}</text>`;
const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;
const press = (box, b) => $$('button', box).forEach(x => x.setAttribute('aria-pressed', x === b));

/* visible elements only: start figures when they scroll in, stop loops when they leave */
const watch = (el, on, off) => new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? on() : off && off()), {threshold: .2}).observe(el);

/* one tooltip for every chart mark that carries data-tip */
const tip = $('#tip');
const showTip = (e, t) => { tip.textContent = t.dataset.tip; tip.hidden = false; const w = tip.offsetWidth, r = t.getBoundingClientRect(), x = e.clientX || r.left, y = e.clientY || r.top; tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, x + 12)) + 'px'; tip.style.top = Math.max(8, y - tip.offsetHeight - 12) + 'px'; };
document.addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); t ? showTip(e, t) : tip.hidden = true; });
document.addEventListener('focusin', e => { const t = e.target.closest('[data-tip]'); if (t) showTip(e, t); else tip.hidden = true; });

/* ---------- first screen: what was there and what was rebuilt ---------- */
{
  const rows = [['SYCL program', 'your C++ code', 'ready', 'runs on the card'], ['oneAPI 2025.0', 'compiler and runtime', 'ready', 'in use'],
    ['Board library', 'connects the runtime to this card', 'to be written', 'written'], ['Linux driver', 'moves data over PCIe', 'for older Linux versions', 'adapted and extended'],
    ['Shell', 'fixed hardware around the kernel', 'for the production chip', 'written for ES3'], ['Arria 10 card', 'FPGA, PCIe and 2 GiB of DDR4', 'another image', 'runs our shell']];
  const box = $('#stack'), ol = $('ol', box);
  ol.innerHTML = rows.map((r, i) => `<li class="${i < 2 || i > 4 ? 'keep' : ''}" style="--d:${(5 - i) * 90}ms"><b>${r[0]}</b><span>${r[1]}</span><i></i></li>`).join('');
  const set = s => $$('li', ol).forEach((li, i) => { li.classList.toggle('gone', !s && i > 1 && i < 5); $('i', li).textContent = rows[i][2 + s]; });
  const btn = $$('button', box);
  btn.forEach(b => b.onclick = () => { press(box, b); set(+b.dataset.s); });
  set(1);
  if (!calm) { let done = false; watch(ol, () => { if (done) return; done = true; btn[0].click(); setTimeout(() => btn[1].click(), 1900); }); }
}

/* ---------- timeline ---------- */
{
  const ev = [['11-03', 'First commit', 0], ['11-18', 'Our shell answers on PCIe', 0], ['11-19', 'First kernels, exact results', 0], ['11-21', 'First SYCL program', 0],
    ['11-27', '5 GB/s in, 6 GB/s out', 0], ['12-02', 'Kernels swap without a reboot', 0], ['12-03', 'PC stops in a test with an injected error', 1], ['12-04', 'Shell stored on the card', 0],
    ['12-15', 'Final shell passes 21 checks', 0], ['12-16', 'Five renders, all exact', 0]];
  const t0 = Date.UTC(2026, 10, 3), day = s => Math.round((Date.UTC(2026, ...(([m, d]) => [m - 1, d])(s.slice(-5).split('-').map(Number))) - t0) / 864e5);
  const name = s => { const [m, d] = s.slice(-5).split('-').map(Number); return (m === 11 ? 'Nov ' : 'Dec ') + d; };
  const draw = () => {
    const p = phone(), W = p ? 390 : 1200, H = p ? 150 : 400, base = H - 26, bh = p ? 112 : 120, bw = W / 44, max = Math.max(...D.days.map(d => d[1]));
    let b = `<line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--ink)" stroke-width="1.5"/>`;
    b += D.days.map(([d, n]) => { const h = Math.max(2, n / max * bh); return `<rect class="bar" x="${day(d) * bw + 1.5}" y="${base - h}" width="${bw - 3}" height="${h}" rx="2" data-tip="${name(d)}: ${n} commits"/>`; }).join('');
    b += ['11-03', '11-10', '11-17', '11-24', '12-01', '12-08', '12-15'].filter((_, i) => !p || i % 2 === 0).map(d => T(day(d) * bw + (d === '11-03' ? 0 : bw / 2), H - 6, name(d), 'evd', d === '11-03' ? 'start' : 'middle')).join('');
    if (!p) {
      const lev = [0, 1, 2, 3, 0, 1, 2, 3, 4, 0];
      b += ev.map(([d, t, bad], i) => { const x = day(d) * bw + bw / 2, y = 24 + lev[i] * 45, end = x > W * .78, y2 = base - ((D.days.find(q => q[0].endsWith(d)) || [0, 0])[1] / max * bh) - 6;
        return `<line class="stem" x1="${x}" x2="${x}" y1="${y + 4}" y2="${Math.max(y + 8, y2)}"/><circle class="${bad ? 'bad' : 'dot'}" cx="${x}" cy="${y}" r="6"/>` + T(x + (end ? -13 : 13), y + 1, t, 'ev', end ? 'end' : 'start') + T(x + (end ? -13 : 13), y + 17, name(d), 'evd', end ? 'end' : 'start'); }).join('');
    }
    $('#days').innerHTML = svg(W, H, b, 'Commits per day with the events of the project') + (p ? '<ol class="evlist">' + ev.map(e => `<li class="${e[2] ? 'bad' : ''}"><b>${name(e[0])}</b>${e[1]}</li>`).join('') + '</ol>' : '');
  };
  draw(); let was = phone(); addEventListener('resize', () => { if (phone() !== was) { was = phone(); draw(); } });
}

/* ---------- build flow ---------- */
{
  const ic = {
    cpu: '<rect x="9" y="9" width="26" height="26" rx="4"/><path d="M16 22l4 4 8-9M15 9V4m7 5V4m7 5V4M15 40v-5m7 5v-5m7 5v-5M9 15H4m5 7H4m5 7H4m36-14h-5m5 7h-5m5 7h-5"/>',
    code: '<path d="M8 5h20l8 8v26H8zM28 5v8h8M18 20l-5 5 5 5m8-10l5 5-5 5"/>',
    place: '<rect x="5" y="5" width="34" height="34" rx="4"/><path d="M5 17h15v22M20 24h19M20 5v12"/><rect x="25" y="29" width="9" height="6" fill="var(--accent)"/>',
    link: '<path d="M18 26l8-8M15 21l-5 5a6 6 0 008 8l5-5M29 23l5-5a6 6 0 00-8-8l-5 5"/>',
    run: '<circle cx="22" cy="22" r="17"/><path d="M18 14l12 8-12 8z" fill="var(--accent)"/>'};
  const flows = {
    sycl: [['cpu', 'Test on the CPU', 'No card needed.', 'runs on the host', 'icpx -fsycl -fintelfpga app.cpp -o app.emu'],
      ['code', 'Generate hardware code', 'The compiler turns the kernel into Verilog and a report.', D.cmd.lines + ' lines', 'icpx -fsycl -fintelfpga -Xshardware -Xstarget=$BOARD -fsycl-link=early app.cpp -o early.a'],
      ['place', 'Build the hardware', 'Quartus fits the kernel into its region and checks the timing.', D.cmd.fit, 'icpx … -fsycl-link=image early.a -o image.a'],
      ['link', 'Link', 'Host program and FPGA image become one file.', 'one executable', 'icpx -fsycl -fintelfpga host.o image.a -o app.fpga'],
      ['run', 'Run', 'The runtime loads the kernel over PCIe and starts it.', 'kernel loads in about ' + D.cmd.load, './app.fpga']],
    opencl: [['cpu', 'Test on the CPU', 'The emulator runs the kernel as normal code.', '21 test cases pass', 'ioc64 --cmd=build --device=fpga_fast_emu --input=kernel.cl --ir=kernel.bin'],
      ['code', 'Generate hardware code', 'The same compiler back end as SYCL.', 'Verilog and report', 'aoc -rtl -board=$BOARD kernel.cl -o kernel.aocr'],
      ['place', 'Build the hardware', 'The same steps as for SYCL.', 'one test build met its timing', 'aoc -board=$BOARD kernel.aocr -o kernel.aocx'],
      ['link', 'Build the host program', 'It loads the image with clCreateProgramWithBinary.', 'a plain C++ build', 'g++ host.cpp -lOpenCL -o host'],
      ['run', 'Run', 'The runtime loads the kernel over PCIe and starts it.', '!not yet run on this card', './host kernel.aocx']]};
  const draw = k => $('#steps').innerHTML = flows[k].map(([i, t, p, e, c]) => `<li><svg viewBox="0 0 44 44" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[i]}</svg><b>${t}</b><p>${p}</p><em${e[0] === '!' ? ' class="no"' : ''}>${e.replace('!', '')}</em><code>${c}</code></li>`).join('');
  $$('#lang button').forEach(b => b.onclick = () => { press($('#lang'), b); draw(b.dataset.l); }); draw('sycl');
  const col = ['var(--accent-4)', 'var(--accent)', 'var(--grey-15)', 'var(--grey-8)'], nm = {Synthesis: 'Synthesis', Fitter: 'Placement and routing', 'Timing Analyzer': 'Timing check', Assembler: 'Image'};
  $('#buildtime').innerHTML = '<div class="seg">' + D.buildtime.map((s, i) => `<i style="flex:${s[1]};background:${col[i]}" data-tip="${nm[s[0]]}: ${s[1]} minutes"></i>`).join('') + '</div><div class="seglab">' + D.buildtime.map((s, i) => `<span><i class="sw" style="background:${col[i]}"></i><b>${nm[s[0]]}</b> ${s[1]} min</span>`).join('') + '</div>';
}
