/* Reading paths. A path is a set of chapters. Chapters outside the chosen path fold to one line and open again on request,
   or when a link leads into them. The rail follows the reader and names the next stop. */
(() => {
  const NAMES = {see: 'What can it do?', results: 'How fast is it?', how: 'How does it work?', trust: 'Is it right?', story: 'How did we get here?'};
  const ORDER = Object.keys(NAMES);
  const PATHS = {all: ORDER, demo: ['see'], numbers: ['results'], how: ['how'], trust: ['trust']};
  const LABEL = {all: 'The whole story', demo: 'Show me', numbers: 'The numbers', how: 'How it works', trust: 'Is it right?'};
  const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
  const rail = $('#rail'), bands = Object.fromEntries($$('.chap').map(b => [b.dataset.band, b]));
  if (!rail || !$('#paths')) return;
  let path = 'all', chosen = false;            /* nothing is chosen until the reader picks a path; until then every chapter is open */
  const opened = new Set();
  const on = c => PATHS[path].includes(c) || opened.has(c);
  const has = k => Object.prototype.hasOwnProperty.call(PATHS, k);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const land = (c, smooth) => { const b = bands[c], h = b.querySelector('.cht'); b.scrollIntoView({behavior: smooth && !calm() ? 'smooth' : 'auto'}); if (h) { h.tabIndex = -1; h.focus({preventScroll: true}); } };

  rail.innerHTML = '<a class="rp" href="#paths"></a>' + ORDER.map((c, i) => `<a href="#ch-${c}" data-rail="${c}"><i>${i + 1}</i>${NAMES[c]}</a>`).join('');

  function apply() {
    $$('.chnext').forEach(e => e.remove());
    const open = ORDER.filter(on);
    ORDER.forEach(c => {
      bands[c].classList.toggle('off', !on(c));
      $$(`[data-ch="${c}"]`).forEach(s => { s.hidden = !on(c); });
      $(`[data-rail="${c}"]`, rail).classList.toggle('dim', !on(c));
    });
    $$('#paths [data-path]').forEach(b => b.setAttribute('aria-pressed', chosen && b.dataset.path === path));
    $('.rp', rail).textContent = !chosen ? 'Read it your way' : path === 'all' ? 'Whole story' : 'Path: ' + LABEL[path];
    open.forEach((c, i) => {
      const last = $$(`[data-ch="${c}"]`).pop(), next = open[i + 1], d = document.createElement('div');
      d.className = 'chnext';
      d.innerHTML = next
        ? `<span>End of chapter ${ORDER.indexOf(c) + 1}</span><a class="go" href="#ch-${next}">Next: ${NAMES[next]}<b aria-hidden="true">→</b></a>`
        : `<span>End of ${path === 'all' ? 'the page' : 'this path'}</span><a class="go" href="#paths">${path === 'all' ? 'Back to the paths' : 'Choose another path'}<b aria-hidden="true">↑</b></a>`;
      last.after(d);
    });
    spy();
  }

  function reveal(el) {                       /* a link into a folded chapter opens it */
    if (!el) return false;
    const c = el.dataset.band || (el.closest('[data-ch]') || {dataset: {}}).dataset.ch;
    if (c && !on(c)) { opened.add(c); apply(); return true; }
    return false;
  }
  const target = h => { try { return h && h.length > 1 ? document.getElementById(decodeURIComponent(h.slice(1))) : null; } catch (e) { return null; } };

  $('#paths').addEventListener('click', e => {
    const b = e.target.closest('[data-path]'); if (!b) return;
    path = b.dataset.path; chosen = true; opened.clear(); apply();
    try { history.replaceState(null, '', path === 'all' ? location.pathname + location.search : '#path-' + path); } catch (err) {}
    land(PATHS[path][0], true);
  });
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]');
    if (o) { opened.add(o.dataset.open); apply(); land(o.dataset.open); return; }
    const a = e.target.closest('a[href^="#"]'); if (a) reveal(target(a.getAttribute('href')));
  }, true);
  const jump = $('#jump'); if (jump) jump.addEventListener('change', () => reveal(target(jump.value)), true);
  const byHash = () => { const m = /^#path-(\w+)$/.exec(location.hash); if (m && has(m[1])) { path = m[1]; chosen = true; opened.clear(); apply(); return true; } return false; };
  addEventListener('hashchange', () => { if (byHash()) { land(PATHS[path][0]); return; } const t = target(location.hash); if (reveal(t)) setTimeout(() => t.scrollIntoView(), 40); });

  let tick = 0, shown = null;
  function spy() {
    let cur = null;
    ORDER.forEach(c => { if (bands[c].getBoundingClientRect().top < innerHeight * .4) cur = c; });
    if (cur && !on(cur)) cur = null;
    $$('[data-rail]', rail).forEach(a => { const is = a.dataset.rail === cur; a.classList.toggle('cur', is); if (is) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    if (cur !== shown) {                     /* keep the current chapter visible in a rail that scrolls sideways; never scroll the page here */
      shown = cur; const a = cur && $(`[data-rail="${cur}"]`, rail);
      if (a) { const r = rail.getBoundingClientRect(), q = a.getBoundingClientRect(); if (q.left < r.left + 8 || q.right > r.right - 8) rail.scrollLeft += q.left - r.left - (r.width - q.width) / 2; }
    }
  }
  addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; spy(); }); }, {passive: true});

  const first = /^#path-(\w+)$/.exec(location.hash);          /* a link can carry a path: index.html#path-numbers */
  const named = first && has(first[1]);
  if (named) { path = first[1]; chosen = true; }
  apply();
  if (named) requestAnimationFrame(() => land(PATHS[path][0]));
  else if (location.hash) { reveal(target(location.hash)); const t = target(location.hash); if (t) t.scrollIntoView(); }
})();
