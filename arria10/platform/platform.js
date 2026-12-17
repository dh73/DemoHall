'use strict';
/* Platform diagram with its four jobs, and the tests with their results. */

/* a sheet of blocks with a note that follows the selected block; used for the data paths and for the proofs */
function sheetView(box, info, idle, keysOf, cls, flowsOf, describe) {
  let pick = null;
  const say = k => { info.innerHTML = k ? describe(k) : idle(); $$('.b', box).forEach(g => g.classList.toggle('sel', g.dataset.k === k)); };
  const draw = () => { box.innerHTML = phone() ? PLAT.list(D.alms, keysOf(), cls) : PLAT.sheet(D.alms, cls, flowsOf()); say(pick); };
  box.addEventListener('click', e => { const g = e.target.closest('.b'); pick = g && g.dataset.k !== pick ? g.dataset.k : null; say(pick); });
  box.addEventListener('keydown', e => { const g = e.target.closest('.b'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick = g.dataset.k; say(pick); } });
  let was = phone();
  addEventListener('resize', () => { if (phone() !== was) { was = phone(); draw(); } });
  return {draw};
}

/* ---------- four jobs on the block diagram ---------- */
{
  const modes = [
    {n: 'Copy to the card', on: 'hmem pcie hip rd h2d pay muxa init pipe bridge wcheck patrol emif ddr', f: ['in'], c: [],
      t: 'The read engine fetches the host buffer over PCIe. The data crosses to the shell clock, waits its turn at arbiter 1 and is written to DDR4.'},
    {n: 'Run a kernel', on: 'app rt mmd drv pcie hip tap closure ctl cra lgate ring copy triad arb adp mem kline muxb muxa init pipe bridge wcheck patrol emif ddr', f: ['kmem'], c: ['cmd'],
      t: 'The driver writes arguments and a start command to the control registers (orange). The kernel then reads and writes DDR4 through both arbiters and raises an interrupt when it is done.'},
    {n: 'Copy to the host', on: 'ddr emif patrol wcheck bridge pipe init muxa pay d2h wr hip pcie hmem', f: ['out'], c: [],
      t: 'The write engine reads DDR4 and sends the data to host memory. Copies and kernels can use the memory at the same time.'},
    {n: 'Swap the kernel', on: 'ddr emif patrol wcheck bridge pipe init muxa muxb prr prl prc rst pll kpll rom', f: ['load'], c: ['clk'],
      t: 'The image reader takes a new kernel image from DDR4. Altera’s configuration block rewrites the kernel region while PCIe, memory and host keep running. The kernel clock is set to the speed of the new kernel.'}];
  let mode = 0, timer = 0, user = false;
  const on = () => modes[mode].on.split(' ');
  const line = (f, c) => `<path class="path ${c}" d="${PLAT.P[f]}"/><path class="flow ${c}" d="${PLAT.P[f]}"/>`;
  const view = sheetView($('#diagram'), $('#blockinfo'),
    () => `<p class="how">${phone() ? 'Tap' : 'Click'} a block to see what it does.</p>`, on, k => on().includes(k) ? 'on' : 'off',
    () => modes[mode].f.map(f => line(f, '')).join('') + modes[mode].c.map(f => line(f, 'cmd')).join(''),
    k => { const b = PLAT.B[k], a = PLAT.alms(k, D.alms); return `<p><b>${b.n}</b> ${b.d}</p><p class="facts2">${[PLAT.CLK[b.k], a && fmt(a) + ' logic modules', PLAT.ORI[b.o]].filter(Boolean).join(' · ')}</p>`; });
  const show = () => { view.draw(); $('#modetext').textContent = modes[mode].t; press($('#modes'), $$('#modes button')[mode]); };
  $('#modes').innerHTML = modes.map((m, i) => `<button type="button" data-m="${i}">${m.n}</button>`).join('');
  const stop = () => { clearInterval(timer); timer = 0; };
  $$('#modes button').forEach(b => b.onclick = () => { user = true; stop(); mode = +b.dataset.m; show(); });
  $('#diagram').addEventListener('pointerdown', () => { user = true; stop(); });
  show();
  if (!calm && !phone()) watch($('#diagram'), () => { if (!user && !timer) timer = setInterval(() => { mode = (mode + 1) % 4; show(); }, 6500); }, stop);

  $('#origins').innerHTML = ['our', 'ved', 'vip', 'hard', 'gen'].map(o => `<span><i class="sw o-${o}"></i>${PLAT.ORI[o]}</span>`).join('');
  const bar = (seg, tot) => '<div class="seg">' + seg.map(s => `<i class="o-${s[2]}" style="flex:${s[1]}" data-tip="${s[0]}: ${fmt(s[1])} logic modules"></i>`).join('') + '</div><div class="seglab">' +
    seg.map(s => `<span><i class="sw o-${s[2]}"></i><b>${s[0]}</b> ${Math.round(100 * s[1] / tot)}%</span>`).join('') + '</div>';
  const c = D.chip, o = D.origin;
  $('#chip').innerHTML = bar([['Shell', c.shell, 'hard'], ['Kernel region', c.region, 'kr'], ['Outside both', c.total - c.shell - c.region, 'no']], c.total);
  $('#origin').innerHTML = bar([['Altera blocks, adapted by us', o.ved, 'ved'], ['Written for this project', o.our, 'our'], ['Altera blocks as delivered', o.vip, 'vip']], c.shell);
}

/* ---------- tests: what is measured, then the result ---------- */
{
  const bx = (x, y, w, h, a, b = '', c = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="${c}"/>` + T(x + w / 2, y + h / 2 + (b ? -2 : 5), a, 'bt', 'middle') + (b ? T(x + w / 2, y + h / 2 + 14, b, 'bs', 'middle') : '');
  const ar = (d, c = '') => `<path class="ar ${c}" d="${d}" marker-end="url(#ta)"/>`;
  const pic = {
    copy: bx(2, 24, 92, 64, 'Host', 'memory') + bx(226, 24, 92, 64, 'Card', 'DDR4') + ar('M98 46H220') + ar('M222 68H100', 'b') + T(160, 36, 'PCIe', 'bs', 'middle') + T(160, 90, '64 MiB', 'bs', 'middle'),
    stream1: bx(2, 24, 124, 64, 'array a', '', 'mem') + bx(194, 24, 124, 64, 'array c', '', 'mem') + ar('M130 56H188') + T(160, 110, 'c[i] = a[i]', 'bm', 'middle'),
    stream2: bx(2, 4, 96, 38, 'array b', '', 'mem') + bx(2, 52, 96, 38, 'array c', '', 'mem') + bx(136, 28, 56, 38, '× q +', '', 'ker') + bx(230, 28, 88, 38, 'array a', '', 'mem') + ar('M98 23H114V40H130') + ar('M98 71H114V54H130') + ar('M192 47H224') + T(160, 112, 'a[i] = b[i] + q · c[i]', 'bm', 'middle'),
    load: bx(2, 24, 104, 64, 'New image', D.imageMB + ' MB') + '<rect x="206" y="14" width="112" height="84" rx="8"/><rect x="222" y="34" width="80" height="46" rx="6" class="ker dash"/>' + T(262, 62, 'kernel', 'bt', 'middle') + ar('M110 56H216'),
    wait: bx(2, 24, 92, 64, 'Host CPU') + bx(226, 24, 92, 64, 'Kernel', '13 seconds', 'ker') + ar('M98 46H220', 'dot') + ar('M222 68H100', 'b') + T(160, 36, 'done yet?', 'bs', 'middle') + T(160, 90, 'interrupt', 'bs', 'middle')};
  const mark = '<defs><marker id="ta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4 0 8z" fill="var(--ink)"/></marker></defs>';
  $('#tests').innerHTML = D.tests.map(r => `<li><svg viewBox="0 0 320 118" role="img" aria-label="${r.t}">${mark}${pic[r.p]}</svg><div><h3>${r.t}</h3><p>${r.d}</p></div>
    <div class="res1">${r.b.map(([n, v, u, lim, alt]) => `<div class="rb"><span>${n}</span><b>${v.toFixed(1)}<small> ${u}</small></b><div class="track" data-tip="${n}: ${v} ${u}${lim ? ', limit ' + lim : ''}"><s></s><i class="${alt ? 'g' : ''}" style="--w:${100 * v / (lim || r.max)}%"></i></div></div>`).join('')}<p class="note">${r.n}</p></div></li>`).join('');
  if (!calm) $$('#tests li').forEach(li => { const b = $$('.track i', li); b.forEach(i => { i.dataset.w = i.style.getPropertyValue('--w'); i.style.setProperty('--w', '0%'); }); watch(li, () => b.forEach(i => i.style.setProperty('--w', i.dataset.w))); });
}
