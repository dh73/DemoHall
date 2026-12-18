'use strict';
/* Sub-chapters shown one at a time. Every one is named in the bar; printing shows them all.
   Arrow keys, Home and End move between tabs. */
document.querySelectorAll('[data-tabs]').forEach((box, g) => {
  const S = [...box.children].filter(x => x.matches('section[data-tab]')), bar = document.createElement('div');
  bar.className = 'tabbar'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', box.getAttribute('aria-label') || 'Sub-chapters');
  bar.innerHTML = S.map((s, i) => `<button type="button" role="tab" id="tab-${g}-${i}" aria-controls="pane-${g}-${i}" data-i="${i}">${s.dataset.tab}</button>`).join('');
  S.forEach((s, i) => { s.id = s.id || `pane-${g}-${i}`; bar.children[i].setAttribute('aria-controls', s.id); s.setAttribute('role', 'tabpanel'); s.setAttribute('aria-labelledby', `tab-${g}-${i}`); });
  box.prepend(bar);
  const show = (n, focus) => { S.forEach((s, i) => { s.hidden = i !== n; }); [...bar.children].forEach((b, i) => { b.setAttribute('aria-selected', i === n); b.tabIndex = i === n ? 0 : -1; }); if (focus) bar.children[n].focus(); window.dispatchEvent(new Event('resize')); };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); });
  bar.addEventListener('keydown', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i, n = S.length, to = {ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1}[e.key]; if (to !== undefined) { e.preventDefault(); show(to, true); } });
  box.show = show; show(0);
});
/* a link to something inside a hidden tab opens that tab first */
const openFor = () => { const t = location.hash && document.getElementById(location.hash.slice(1)); if (!t) return; let s = t.closest('[data-tabs]>section[hidden]'), did = false; while (s) { const box = s.parentElement; box.show([...box.children].filter(x => x.matches('section[data-tab]')).indexOf(s)); did = true; s = box.closest('[data-tabs]>section[hidden]'); } if (did) t.scrollIntoView(); };
addEventListener('hashchange', openFor); openFor();
/* the same link pressed twice: the hash does not change, so open its tab here */
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.getAttribute('href') === location.hash) setTimeout(openFor, 0); });
{ const j = document.getElementById('jump'); if (j) j.onchange = () => { if (j.value) location.hash = j.value; j.value = ''; }; }

/* a figure wider than the screen says so, above the figure, and only then */
{ const Q = '.scroll,#exam,#roof,#used,#window,#chain,#sets,#ghost,#cuts,#beat,#dimms,#days,#diagram,#tokchain,#floor,#fits,#net,#anatpane div';
  const mark = () => document.querySelectorAll(Q).forEach(e => e.classList.toggle('more', getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 6));
  addEventListener('resize', mark); addEventListener('load', mark); setTimeout(mark, 700); document.addEventListener('click', () => setTimeout(mark, 80)); }
