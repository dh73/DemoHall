/* DemoHall themes. Load in <head>, after theme.css:
     <link rel="stylesheet" href="../../themes/theme.css">
     <script src="../../themes/theme.js"></script>
   It applies the visitor's theme before the page is drawn, adds the theme button next to the navigation, and starts the light.
   CSS and SVG follow a new theme by themselves. A canvas asks DemoHall.color('--accent') and redraws on the window event "themechange". */
(() => {
  const NAMES = {water: 'Water', pearl: 'Pearl', silk: 'Silk'}, KEY = 'demohall-theme', root = document.documentElement, here = document.currentScript.src;
  if (!CSS.supports('color', 'light-dark(#000,#fff)')) delete NAMES.silk;  // browsers from before 2024
  const load = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, save = v => { try { localStorage.setItem(KEY, v); } catch {} };
  const pick = v => v in NAMES ? v : NAMES.silk && matchMedia('(prefers-color-scheme: dark)').matches ? 'silk' : 'water';
  const still = matchMedia('(prefers-reduced-motion: reduce)'), bar = document.querySelector('meta[name=theme-color][content="#ffffff"]');
  let head, open, menu, want;  // want: the newest choice, also while a change is still being drawn

  const color = (name, from = document.body || root) => {
    const i = document.createElement('i'); i.style.cssText = `display:none;color:var(${name})`; from.append(i);
    const v = getComputedStyle(i).color; i.remove(); return v;
  };
  const rgb = (name, from) => color(name, from).match(/[\d.]+/g).slice(0, 3).map(Number);
  const value = name => getComputedStyle(root).getPropertyValue(name).trim();

  function apply(name) {
    root.dataset.theme = want = name;
    if (bar) bar.content = name === 'silk' ? '#0b0c10' : '#ffffff';
    const svg = value('--mark').replace(/^url\("|"\)$/g, ''), ink = {water: '#216aa4', pearl: '#934971', silk: '#8fb1fd'}[name];
    let icon = document.querySelector('link[rel=icon]'); if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.append(icon); }
    if (svg) icon.href = svg.replaceAll('#000', ink.replace('#', '%23')).replaceAll('%23000', ink.replace('#', '%23'));
    if (open) {
      open.firstChild.dataset.of = name; open.setAttribute('aria-label', 'Theme: ' + NAMES[name]); open.title = open.getAttribute('aria-label');
      menu.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.value === name));
    }
  }
  function set(name) {
    if (!(name in NAMES) || name === want) return; want = name;
    const go = () => { if (want !== name) return; apply(name); dispatchEvent(new CustomEvent('themechange', {detail: name})); }; save(name);
    if (!open || !document.startViewTransition || still.matches || document.hidden) return go();
    const r = open.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(go).ready.then(() => root.animate({clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`]},
      {duration: 620, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)'})).catch(() => {});
  }
  function button() {
    const box = document.createElement('div'), brand = document.querySelector('.brand'); head = brand && brand.parentElement; box.className = 'dh-theme';
    box.innerHTML = `<button type="button" class="dh-open" aria-expanded="false"><i></i></button><div class="dh-menu" role="group" aria-label="Theme" hidden>${
      Object.entries(NAMES).map(([k, n]) => `<button type="button" value="${k}"><i data-of="${k}"></i><span>${n}</span><b style="--m:var(--mark-${k})"></b></button>`).join('')}</div>`;
    [open, menu] = box.children; const show = on => { menu.hidden = !on; open.setAttribute('aria-expanded', on); };
    open.onclick = () => { show(menu.hidden); if (!menu.hidden) menu.querySelector('[aria-pressed=true]').focus({preventScroll: true}); };
    menu.onclick = e => { const b = e.target.closest('button'); if (b) { show(false); open.focus({preventScroll: true}); set(b.value); } };
    box.onkeydown = e => {
      if (e.key === 'Escape' && !menu.hidden) { show(false); open.focus(); e.stopPropagation(); }
      const step = {ArrowDown: 1, ArrowUp: -1}[e.key], all = [...menu.children], i = all.indexOf(document.activeElement);
      if (step && i >= 0) { e.preventDefault(); all[(i + step + all.length) % all.length].focus(); }
    };
    document.addEventListener('pointerdown', e => box.contains(e.target) || show(false)); box.addEventListener('focusout', e => e.relatedTarget && !box.contains(e.relatedTarget) && show(false));
    if (head) {
      head.classList.add('dh-head'); head.append(box);
      const place = () => box.classList.toggle('corner', getComputedStyle(head).flexDirection === 'column'); addEventListener('resize', place); place();
    } else { box.classList.add('alone'); document.body.append(box); }
    apply(root.dataset.theme);
  }

  apply(pick(load()));
  window.DemoHall = {color, rgb, set, get theme() { return root.dataset.theme; }};
  addEventListener('storage', e => { if (e.key === KEY && e.newValue in NAMES && e.newValue !== root.dataset.theme) { apply(e.newValue); dispatchEvent(new CustomEvent('themechange', {detail: e.newValue})); } });
  const ready = () => { button(); const s = document.createElement('script'); s.src = new URL('light.js', here); document.head.append(s); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
