/* Film player. orbit.js holds the four coating intensities of every pixel, as sent by the board. */
(function () {
  'use strict';
  const {D, $, all, num, el, node, choose, table} = window.UI, ORBIT = window.ARTY_ORBIT;
  const W = 128, H = 112, N = W * H, FRAMES = 256, ms = c => (c / 1e5).toFixed(2);
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  table($('film-table'), ['Run', 'Frames', 'Rendered /s', 'Received /s'], D.film.map(f => [f.id, num(f.frames), f.render.toFixed(2), f.host.toFixed(2)]));

  async function load() {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack the recording.');
    const raw = new Uint8Array(await new Response(new Blob([bytes(ORBIT.compressed)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (raw.length !== FRAMES * N * 4) throw new Error('The recording has the wrong size.');
    let checked = false;
    if (window.crypto && crypto.subtle) {
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (h !== ORBIT.sha256 || h !== D.pixelsSha256) throw new Error('The recording does not match its checksum.');
      checked = true;
    }
    return {raw, checked};
  }
  // Four coating intensities to one colour, as in validation/arty-mirror.html.
  function shade(raw, p, pal, out, q, level) {
    const z = raw[p] + raw[p + 1] + raw[p + 2] + raw[p + 3];
    for (let i = 0; i < 3; i++) {
      if (!z) { out[q + i] = pal[i]; continue; }
      const b = 3 * (level || Math.min(z, 63)) + i;
      out[q + i] = Math.round((raw[p] * pal[b] + raw[p + 1] * pal[b + 192] + raw[p + 2] * pal[b + 384] + raw[p + 3] * pal[b + 576]) / z);
    }
    out[q + 3] = 255;
  }
  function poseChart(seek) {
    const svg = $('c-pose'), L = 34, R = 612, T = 12, B = 262, MAX = 10, x = i => L + (R - L) * i / (FRAMES - 1), y = v => B - (B - T) * v / MAX;
    for (let v = 0; v <= MAX; v += 2) { el('path', {d: `M${L} ${y(v)}H${R}`, class: v ? 'grid' : 'axis'}, svg); el('text', {x: L - 7, y: y(v) + 4, class: 's g end'}, svg, v); }
    [0, 64, 128, 192, 255].forEach(f => el('text', {x: x(f), y: B + 18, class: 's g ' + (f === 0 ? '' : f === 255 ? 'end' : 'mid')}, svg, f));
    el('text', {x: L, y: B + 44, class: 's g'}, svg, 'camera pose; milliseconds per frame');
    [['S1021', 'var(--grey-9)', 1.6], ['S1023', 'var(--accent)', 2.2]].forEach(([id, c, w]) => {
      el('polyline', {points: D.poses[id].map((v, i) => x(i).toFixed(1) + ',' + y(v / 1e5).toFixed(1)).join(' '), fill: 'none', stroke: c, 'stroke-width': w}, svg);
    });
    [['S1021', 'var(--grey-9)', 0], ['S1023', 'var(--accent)', 74]].forEach(([id, c, d]) => { el('rect', {x: R - 140 + d, y: B + 37, width: 13, height: 3, fill: c}, svg); el('text', {x: R - 122 + d, y: B + 44, class: 's'}, svg, id); });
    const cur = el('path', {stroke: 'var(--ink)', 'stroke-width': 1.2}, svg), dot = el('circle', {r: 4.5, fill: 'var(--accent)', stroke: 'var(--paper)', 'stroke-width': 1.5}, svg);
    let drag = false;
    const go = e => { const r = svg.getBoundingClientRect(); seek(Math.round(((e.clientX - r.left) / r.width * 620 - L) / (R - L) * (FRAMES - 1))); };
    svg.addEventListener('pointerdown', e => { drag = true; svg.setPointerCapture(e.pointerId); go(e); });
    svg.addEventListener('pointermove', e => { if (drag) go(e); });
    svg.addEventListener('lostpointercapture', () => { drag = false; });
    return i => { const c = D.poses.S1023[i]; cur.setAttribute('d', `M${x(i)} ${T}V${B}`); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(c / 1e5)); $('p-ms').textContent = `${ms(c)} ms, ${num(c)} clocks`; };
  }

  function player({raw, checked}) {
    const pal = bytes(ORBIT.palette), views = [$('view'), $('mini')].map(c => c.getContext('2d', {alpha: false}));
    const img = views[0].createImageData(W, H), cycles = D.poses.S1023, start = [0];
    cycles.forEach(c => start.push(start[start.length - 1] + c / 1e5));            // ms at 100 MHz
    const loop = start[FRAMES];
    let at = 0, t = 0, playing = false, speed = .25, layer = 0, last = 0, next = 0, drawn = [], shown = 0, px = null;
    const coats = ['Steel', 'Gold', 'Cyan', 'Coral'].map((name, j) => {
      const d = node('div', '', $('coats')), k = 3 * 44 + 192 * j;
      d.append(name);
      const v = node('b', '', d, '0'), bar = node('i', '', d);
      bar.style.setProperty('--c', `rgb(${pal[k]},${pal[k + 1]},${pal[k + 2]})`); bar.style.setProperty('--p', '0%');
      return {v, bar};
    });
    const chart = poseChart(i => { pause(); seek(i); });
    function probe() {
      if (!px) return;
      const p = 4 * (N * at + W * px.y + px.x), c = [0, 0, 0, 0];
      shade(raw, p, pal, c, 0, 0);
      $('px-color').style.background = `rgb(${c[0]},${c[1]},${c[2]})`;
      $('px-at').textContent = `Pixel ${px.x}, ${px.y}: light from each coating, 0 to 63`;
      coats.forEach((o, j) => { o.v.textContent = raw[p + j]; o.bar.style.setProperty('--p', 100 * raw[p + j] / 63 + '%'); });
      const m = $('mark'); m.hidden = false; m.style.left = 100 * px.x / W + '%'; m.style.top = 100 * px.y / H + '%';
    }
    function paint() {
      const base = 4 * N * at;
      for (let k = 0; k < 4 * N; k += 4) shade(raw, base + k, pal, img.data, k, layer ? 44 : 0);
      views.forEach(v => v.putImageData(img, 0, 0));
      $('frame').textContent = at + ' / 255';
      $('scrub').value = at; $('scrub').setAttribute('aria-valuetext', `Frame ${at}, rendered in ${ms(cycles[at])} ms`);
      chart(at); probe();
    }
    function seek(i) { at = Math.max(0, Math.min(FRAMES - 1, i)); t = start[at]; paint(); }
    function frame(now) {
      if (!playing) return;
      t = (t + Math.max(0, now - last) * speed) % loop; last = now;
      let lo = 0, hi = FRAMES;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (start[mid] <= t) lo = mid; else hi = mid; }
      if (lo !== at) { at = lo; paint(); drawn.push(now); }
      if (now - shown > 500) {
        shown = now; drawn = drawn.filter(v => now - v <= 2000);
        if (drawn.length > 2) $('here').textContent = (1000 * (drawn.length - 1) / (drawn[drawn.length - 1] - drawn[0])).toFixed(0);
      }
      next = requestAnimationFrame(frame);
    }
    function state() {
      $('play').textContent = playing ? 'Pause' : 'Play';
      const b = $('mini-play'); b.firstElementChild.className = playing ? 'pause' : 'start'; b.setAttribute('aria-label', playing ? 'Pause the film' : 'Play the film');
    }
    function play() { if (playing) return; playing = true; drawn = []; last = performance.now(); next = requestAnimationFrame(frame); state(); }
    function pause() { playing = false; cancelAnimationFrame(next); $('here').textContent = '—'; state(); }
    const note = () => { $('speed-note').textContent = speed === 1 ? 'replay at the rendered speed, limited by this display' : `replay at ${speed === .25 ? '1/4' : '1/10'} of the rendered speed`; };
    const toggle = () => playing ? pause() : play();
    $('play').addEventListener('click', toggle); $('mini-play').addEventListener('click', toggle);
    $('prev').addEventListener('click', () => { pause(); seek((at + FRAMES - 1) % FRAMES); });
    $('next').addEventListener('click', () => { pause(); seek((at + 1) % FRAMES); });
    $('scrub').addEventListener('input', () => { pause(); seek(+$('scrub').value); });
    choose(all('[data-speed]'), b => { speed = +b.dataset.speed; drawn = []; note(); });
    choose(all('[data-layer]'), b => { layer = +b.dataset.layer; paint(); });
    const view = $('view'), clamp = (v, m) => Math.max(0, Math.min(m - 1, v));
    view.addEventListener('click', e => { const r = view.getBoundingClientRect(); px = {x: clamp(Math.floor((e.clientX - r.left) * W / r.width), W), y: clamp(Math.floor((e.clientY - r.top) * H / r.height), H)}; probe(); });
    view.addEventListener('keydown', e => {
      const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
      if (!d) return;
      e.preventDefault();
      px = px ? {x: clamp(px.x + d[0], W), y: clamp(px.y + d[1], H)} : {x: 64, y: 56};
      probe();
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    ['play', 'prev', 'next', 'scrub', 'mini-play'].forEach(id => { $(id).disabled = false; });
    $('hash').textContent = checked ? `The recording matched its SHA-256 in this browser: ${ORBIT.sha256.slice(0, 16)}…` : 'This browser could not check the recording’s SHA-256.';
    note(); seek(0); state();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play();
  }
  load().then(player).catch(e => { $('hash').textContent = e.message + ' The still image is frame 0.'; });
})();
