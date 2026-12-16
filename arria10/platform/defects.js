'use strict';
/* The 92 recorded defects: kinds of fault, one thread per defect through four questions, and the list with explanations. */
{
  const B = D.bugs, N = B.rows.length;
  const AX = [
    {k: 'o', t: 'Source of the code', v: [['vendor-ip', 'Supplied PCIe and memory blocks', 'Supplied blocks, used here in our own design.'], ['vendor-tool', 'Generated code and runtime', 'Code that the compiler writes, or its runtime, as used in this setup.'], ['vendor-driver', 'Driver we started from', 'Code of the driver we started from.'],
      ['ours-vendor-edit', 'Our changes to supplied code', 'We changed supplied code and broke something.'], ['ours-new', 'Our new code', 'Shell, driver and library code written for this project.']]},
    {k: 'k', t: 'Kind of fault', v: [['reset', 'Left-over state', 'A reset, restart or shutdown left something old behind.'], ['race', 'Collision in time', 'Two parts acted at the wrong moment, or one blocked the other.'], ['error', 'Mishandled error', 'An error was hidden, misreported or answered too strongly.'],
      ['order', 'Wrong order', 'A step was done or reported before the one it depends on.'], ['limit', 'Past a limit', 'A queue, counter or length went beyond its last place.'], ['rule', 'Broken agreement', 'Two parts expected different rules, addresses or formats.'], ['gate', 'Open gate', 'Access was possible while it should have been closed.']]},
    {k: 'e', t: 'What a user could see', v: [['data', 'Risk to data, no message', 'Data could be wrong or lost, or memory was open to an unchecked kernel, without a message at that point.'], ['card', 'The card needs a reset', 'The card refuses work until it is reset or loaded again.'], ['stop', 'A program stops', 'A copy, a kernel or the program fails or hangs.'],
      ['report', 'An incorrect report', 'Success, failure or the end of a job is reported wrongly.'], ['host', 'The PC is affected', 'The PC freezes, or its memory is used wrongly.']]},
    {k: 'f', t: 'What found it first', v: B.finders.map(([k, t]) => [k, t, {fv: 'A proof attempt returned a counterexample.', sim: 'A simulated test case failed.', rev: 'Somebody read the code and saw it.', brd: 'It showed up while the card was running.', drv: 'A test of the host software without a card.', no: 'The record does not say.'}[k]])}];
  const name = Object.fromEntries(AX.flatMap(a => a.v.map(v => [a.k + v[0], v]))), count = (k, v, rows = B.rows) => rows.filter(r => r[k] === v).length;
  const sel = {}, hit = r => AX.every(a => !sel[a.k] || sel[a.k] === r[a.k]);

  /* pictures of the seven kinds */
  const R = (x, y, w, h, c = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" class="${c}"/>`, L = (d, c = '') => `<path d="${d}" class="${c}"/>`;
  const pic = {
    limit: [0, 1, 2, 3].map(i => R(14 + i * 25, 22, 20, 30, 'full')).join('') + L('M10 14v46h104V14') + R(120, 22, 20, 30, 'bad'),
    reset: L('M98 36a24 24 0 1 1-8-18') + L('M92 6v13H79') + R(64, 27, 18, 18, 'bad'),
    race: L('M14 36H58m-8-7 8 7-8 7') + L('M136 36H92m8-7-8 7 8 7') + '<circle cx="75" cy="36" r="9" class="bad"/>',
    order: [[1, 14], [3, 60], [2, 106]].map(([n, x], i) => R(x, 20, 30, 32, n === 3 ? 'bad' : 'full') + `<text x="${x + 15}" y="42" text-anchor="middle" class="n">${n}</text>` + (i < 2 ? L(`M${x + 33} 36h10`) : '')).join(''),
    error: L('M52 58 78 12l26 46z') + L('M78 28v13M78 48v2', 'w') + L('M106 44l9 9 18-24', 'badl'),
    gate: L('M70 4v18M70 50v18') + L('M70 22 44 8') + '<circle cx="70" cy="22" r="3.4" class="full"/>' + L('M18 36h108m-10-8 10 8-10 8', 'badl'),
    rule: L('M14 36h30') + R(44, 22, 24, 28, 'full') + L('M136 36h-26') + '<circle cx="97" cy="36" r="13" class="bad"/>'};
  $('#kinds').innerHTML = AX[1].v.map(([k, t, d]) => `<li><button type="button" data-a="k" data-v="${k}"><svg viewBox="0 0 150 72" aria-hidden="true">${pic[k]}</svg><b>${count('k', k)}</b><span>${t}</span><small>${d}</small></button></li>`).join('');

  /* four columns of boxes; a thread enters and leaves each box in the order that crosses least */
  const X = [0, 338, 648, 988], BW = [232, 176, 214, 160], HH = 520, U = 4.4;
  const box = {}; AX.forEach((a, i) => { const h = a.v.map(([v]) => Math.max(26, count(a.k, v) * U)), gap = (HH - h.reduce((x, y) => x + y)) / (a.v.length - 1); let y = 34; a.v.forEach(([v], j) => { box[a.k + v] = {x: X[i], y, w: BW[i], h: h[j], i, j}; y += h[j] + gap; }); });
  const rank = (r, k) => box[k + r[k]].j, port = {};
  AX.forEach((a, i) => a.v.forEach(([v]) => { const b = box[a.k + v], rows = B.rows.filter(r => r[a.k] === v), n = rows.length, at = j => b.y + b.h / 2 + (j - (n - 1) / 2) * Math.min(U, (b.h - 6) / Math.max(1, n));
    const by = ks => [...rows].sort((p, q) => ks.reduce((s, k) => s || rank(p, k) - rank(q, k), 0) || p.i - q.i);
    if (i) by(AX.slice(0, i).reverse().map(x => x.k)).forEach((r, j) => port[r.i + a.k + 'in'] = at(j));
    if (i < 3) by(AX.slice(i + 1).map(x => x.k)).forEach((r, j) => port[r.i + a.k + 'out'] = at(j)); }));
  const thread = r => AX.slice(0, 3).map((a, i) => { const x0 = X[i] + BW[i], x1 = X[i + 1], m = (x0 + x1) / 2, y0 = port[r.i + a.k + 'out'], y1 = port[r.i + AX[i + 1].k + 'in']; return `M${x0} ${y0.toFixed(1)}C${m} ${y0.toFixed(1)} ${m} ${y1.toFixed(1)} ${x1} ${y1.toFixed(1)}`; }).join('');
  const wrap = s => { if (s.length < 25) return [s]; const c = s.lastIndexOf(' ', 24); return [s.slice(0, c), s.slice(c + 1)]; };
  const draw = () => {
    const rows = B.rows.filter(hit);
    if (phone()) $('#threads').innerHTML = AX.map(a => `<h4>${a.t}</h4><div class="chips">${a.v.map(([v, t]) => { const n = count(a.k, v, rows); return `<button type="button" data-a="${a.k}" data-v="${v}" aria-pressed="${sel[a.k] === v}" ${n || sel[a.k] === v ? '' : 'class="none"'}>${a.k === 'f' ? `<i class="f-${v}"></i>` : ''}${t}<b>${n}</b></button>`; }).join('')}</div>`).join('');
    else $('#threads').innerHTML = svg(1148, HH + 42, AX.map((a, i) => T(X[i], 16, a.t, 'ax')).join('') + '<g class="th">' + [...B.rows].sort((a, b) => hit(a) - hit(b)).map(r => `<path class="t-${r.f}${hit(r) ? '' : ' dim'}" d="${thread(r)}" data-i="${r.i}" data-tip="${r.t}"/>`).join('') + '</g>' +
      AX.map(a => a.v.map(([v, t]) => { const b = box[a.k + v], n = count(a.k, v, rows), s = wrap(t), two = s.length > 1 && b.h > 36, l = two ? s : [t]; return `<g class="nd${sel[a.k] === v ? ' sel' : ''}${n ? '' : ' dim'}" tabindex="0" role="button" aria-pressed="${sel[a.k] === v}" data-a="${a.k}" data-v="${v}"><title>${name[a.k + v][2]}</title><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="6"/>${a.k === 'f' ? `<rect class="t-${v}" x="${b.x}" y="${b.y}" width="6" height="${b.h}" rx="2"/>` : ''}` +
        l.map((q, j) => T(b.x + (a.k === 'f' ? 16 : 11), b.y + b.h / 2 + 4.5 + (j - (l.length - 1) / 2) * 16, q, 'bt')).join('') + T(b.x + b.w - 10, b.y + b.h / 2 + 5, n, 'nn', 'end') + '</g>'; }).join('')).join(''), `${N} defects as threads through four questions`);
    const on = AX.filter(a => sel[a.k]);
    $('#picked').innerHTML = `<p><b>${rows.length === N ? `All ${N} defects` : rows.length + (rows.length === 1 ? ' defect' : ' defects')}</b> ${on.length ? on.map(a => `<span><em>${name[a.k + sel[a.k]][1]}.</em> ${name[a.k + sel[a.k]][2]}</span>`).join(' ') : phone() ? 'Tap the names above to filter.' : 'Click the boxes to filter. Point at a thread to see its defect.'}</p>${on.length ? '<button type="button" id="clear">Show all</button>' : ''}`;
    $('#buglist').innerHTML = rows.map(r => `<li data-i="${r.i}"><i class="f-${r.f}"></i><div><b>${r.t}</b><p>${r.x}</p><small>${[name['o' + r.o][1], name['f' + r.f][1] === 'Not recorded' ? 'finder not recorded' : name['f' + r.f][1].toLowerCase(), r.s].join(' · ')}</small></div></li>`).join(''); $('#buglist').scrollTop = 0;
    $$('#kinds button').forEach(b => b.setAttribute('aria-pressed', sel.k === b.dataset.v));
  };
  const toggle = t => { const {a, v} = t.dataset; sel[a] = sel[a] === v ? null : v; draw(); };
  const act = e => { const t = e.target.closest('[data-a]'); if (t) { toggle(t); const n = $(`#threads [data-a="${t.dataset.a}"][data-v="${t.dataset.v}"]`); if (n && e.type === 'keydown') n.focus(); } };
  $('#threads').addEventListener('click', act); $('#threads').addEventListener('keydown', e => { if (e.target.closest('g') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(e); } });
  $('#threads').addEventListener('click', e => { const t = e.target.closest('[data-i]'); if (!t) return; const li = $(`#buglist [data-i="${t.dataset.i}"]`), l = $('#buglist'); if (li) { l.scrollTop = li.offsetTop - l.offsetTop - 8; $$('.hl', l).forEach(x => x.classList.remove('hl')); li.classList.add('hl'); } });
  $('#kinds').addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; toggle(t); if (sel.k) $('#threads').scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'}); });
  $('#picked').addEventListener('click', e => { if (e.target.id === 'clear') { AX.forEach(a => sel[a.k] = null); draw(); } });
  let was = phone(); addEventListener('resize', () => { if (phone() !== was) { was = phone(); draw(); } });
  draw();

  /* effect against finder */
  const F = B.finders.filter(f => f[0] !== 'drv'), E = AX[2].v, p = phone();
  const cw = p ? 46 : 92, ch = 66, lx = p ? 118 : 196, ty = p ? 84 : 46;
  $('#matrix').innerHTML = svg(lx + F.length * cw, ty + E.length * ch + 6, F.map(([k, t], i) => p ? `<text transform="translate(${lx + i * cw + cw / 2 + 4} ${ty - 8}) rotate(-52)" class="bs">${t}</text>` : T(lx + i * cw + cw / 2, ty - 16, t, 'bs', 'middle')).join('') +
    E.map(([v, t], j) => { const y = ty + j * ch; return `<path class="rule" d="M0 ${y}H${lx + F.length * cw}"/>` + (p && t.length > 16 ? T(0, y + 30, t.split(',')[0] + ',', 'bt') + T(0, y + 46, t.split(',')[1] || '', 'bt') : T(0, y + ch / 2 + 5, t, 'bt')) + F.map(([k, n], i) => { const c = B.rows.filter(r => r.e === v && r.f === k).length, x = lx + i * cw + cw / 2; return c ? `<circle class="t-${k}" cx="${x}" cy="${y + ch / 2}" r="${(Math.sqrt(c) * (p ? 6 : 8.4)).toFixed(1)}" data-tip="${t}: ${c} found by ${n.toLowerCase()}"/>` + T(x, y + ch / 2 + 5, c, 'mc c-' + k, 'middle') : `<circle class="zero" cx="${x}" cy="${y + ch / 2}" r="2"/>`; }).join(''); }).join(''), 'Defects by effect and finder');
  const by = f => B.rows.filter(f).length, off = r => ['fv', 'sim', 'rev', 'drv'].includes(r.f), silent = r => r.e === 'data';
  $('#says').innerHTML = [[`${by(r => silent(r) && r.f === 'brd')} of ${by(silent)}`, `defects with a risk to data were found by running the card. Proof, simulation and code review found ${by(r => silent(r) && off(r))}. For ${by(r => silent(r) && r.f === 'no')} the finder is not recorded.`],
    [by(r => r.w === 'after' && off(r)), 'defects were in versions that had already run on the card, and the records point first to proof, simulation or code review.'],
    [`${by(r => r.k === 'reset' && r.o === 'ours-new')} of ${by(r => r.k === 'reset')}`, 'reset faults are in our own new code. Reset is also the largest kind of all.'],
    [`${by(r => r.o.startsWith('ours'))} of ${N}`, 'defects came from our own work: new code, or changes we made to supplied code.']].map(([n, t]) => `<li><b>${n}</b><span>${t}</span></li>`).join('');
}
