// Ignition: replay of a run captured live from the DE10-Nano.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const HOST = '▸ ';
  const LINES = 32;

  function search(arr, t, key) {            // last index with key(arr[i]) <= t, or -1
    let lo = 0, hi = arr.length - 1, at = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (key(arr[mid]) <= t) { at = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return at;
  }
  const mmss = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  };
  function big(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + ' G';
    if (n >= 1e6) return (n / 1e6).toFixed(1) + ' M';
    if (n >= 1e4) return (n / 1e3).toFixed(0) + ' k';
    return Math.round(n).toLocaleString('en-US');
  }
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, cls, s, anchor) {
    const e = el('text', {x, y, class: cls}, parent);
    if (anchor) e.setAttribute('text-anchor', anchor);
    e.textContent = s;
  }

  // ------------------------------------------------------------------ data
  function prepare(run) {
    const st = run.status, n = st.t.length - 1;
    run.typedCmds = run.typed.map(e => e[1]).join('').split('\n').filter(Boolean);
    run.ev = Object.fromEntries(run.events.map(e => [e.label, e]));
    run.totals = {retired: st.retired[n], hits: st.hits[n], fills: st.fills[n], dcmds: st.dcmds[n],
                  avrMs: st.t[n] - run.released};
    run.totals.held = st.hold[n] / (run.totals.avrMs / 1000 * run.rootHz);
    // the console as lines, each with the time its first byte arrived
    run.lines = [];
    let at = 0;
    for (const line of run.text.split('\n')) {
      const m = run.marks.find(k => k[1] > at);
      run.lines.push({t: m ? m[0] : run.end, at, text: line});
      at += line.length + 1;
    }
    if (run.lines.length && !run.lines[run.lines.length - 1].text) run.lines.pop();
  }
  function lineClass(run, line) {
    if (line.startsWith(HOST)) return 'host';
    if (/PASS|Configuration succeeded/.test(line)) return 'ok';
    if (line.startsWith('/ # ') || run.typedCmds.includes(line)) return 'cmd';
    return '';
  }

  // ------------------------------------------------------------------ system map
  function parts(run) {
    const T = run.totals, f = run.facts, ev = run.ev;
    const pct = v => Math.round(100 * v) + ' %';
    return {
      console: ['Host PC', 'Console', 'Shows the AVR\u2019s ttyS0 and types into it.',
        [['Path', 'USB · JTAG'], ['Rate', '1 Mbaud']], run.lines.length + ' lines in this run'],
      viewer: ['Host PC', 'Display', 'Reads the framebuffer pages the AVR changed and draws them.',
        [['Source', 'DDR'], ['Format', '320 × 240 RGB565']], run.frames.length + ' frames in this run'],
      loader: ['Host PC', 'Loader', 'Configures the FPGA, loads the kernel image into DDR, then releases the AVR.',
        [['Image', (f.image_mb || '—') + ' MB'], ['Load rate', (f.load_kbs || '—') + ' KB/s']],
        f.configure_ms != null ? 'FPGA configured in ' + (f.configure_ms / 1000).toFixed(1) + ' s' : ''],
      bridge: ['FPGA · JTAG', 'Console bridge', 'Carries the console between the host and USART0.',
        [['Interface', 'JTAG'], ['UART', '1 Mbaud']], run.typed.length + ' characters typed'],
      link: ['FPGA · JTAG', 'Host link', 'Loads the kernel image into DDR and reads framebuffer pages and counters.',
        [['Interface', 'JTAG'], ['Reaches', 'DDR']], run.status.t.length + ' counter samples'],
      cpu: ['AVR5 core', 'CPU', 'ATmega328P instruction set, one core. No MMU, no FPU.',
        [['Clock', '80 MHz'], ['BogoMIPS', f.bogomips || '—']],
        big(T.retired) + ' instructions · ' + (T.retired / (T.avrMs / 1000) / 1e6).toFixed(1) + ' M/s'],
      sram: ['AVR5 core', 'SRAM', 'On-chip data memory for the stack and interrupt state.',
        [['Size', '2 KB'], ['Holds', 'stack, interrupt state']], ''],
      usart: ['AVR5 core', 'USART0', 'The Linux console, ttyS0, with a receive interrupt.',
        [['Rate', '1 Mbaud'], ['Typing', '20 ms per character']], ''],
      timer: ['AVR5 core', 'Timer1', 'The scheduler tick. A 1 MHz counter is the clock source.',
        [['Tick', '100 Hz'], ['Counter', '1 MHz']], ''],
      portal: ['Coprocessors', 'Data portal', 'Moves 1, 2 or 4 bytes between DDR and the core; the core waits for each.',
        [['Address', '32-bit'], ['Per command', '1, 2 or 4 bytes']], big(T.dcmds) + ' transfers · core held ' + pct(T.held)],
      pager: ['Coprocessors', 'Code pager', 'Maps a 4 KB page of code from DDR into the program window. Calls between pages pass a gate.',
        [['Page', '4 KB'], ['Slots', '32']], big(T.hits + T.fills) + ' switches · ' + pct(T.hits / (T.hits + T.fills)) + ' resident'],
      resident: ['Program memory', 'Resident code', 'Interrupt entry, gates and context switch; always present.',
        [['Size', '4.5 KB'], ['Loaded', 'by the host']], ''],
      window: ['Program memory', 'Window', 'The part of program memory that shows the selected slot.',
        [['Size', '4 KB'], ['Shows', 'one slot']], ''],
      slots: ['Program memory', 'Slots', 'On-chip memory for 32 code pages. A missing page replaces a slot in turn.',
        [['Slots', '32 × 4 KB'], ['Fill', '4 KB from DDR']], big(T.fills) + ' pages loaded'],
      axi: ['FPGA', 'Memory port', 'One port into the HPS, shared by the data portal, the code pager and the host link.',
        [['Shared by', '3 blocks'], ['Leads to', 'HPS SDRAM']], ''],
      sdram: ['HPS', 'SDRAM controller', 'The only active block of the HPS. Its ARM cores are held in reset.',
        [['Bridge', 'FPGA-to-HPS'], ['Memory', 'DDR3, 1 GiB']], ''],
      kcode: ['DDR3', 'Kernel code', 'Linux 6.12.120 for avr8, compiled with LLVM 20.1.8 for a 32-bit AVR ABI.',
        [['Size', f.kernel_code_k ? (f.kernel_code_k / 1024).toFixed(1) + ' MiB' : '—'], ['Built with', 'LLVM 20.1.8']],
        ev.Kernel ? 'running ' + mmss(ev.Kernel.t - run.released) + ' after release' : ''],
      ram: ['DDR3', 'Linux RAM', 'Kernel data, page cache and programs.',
        [['Size', '384 MiB'], ['Programs', 'BusyBox, Xvfb, XCB']], f.mem_total_k ? 'free reports ' + f.mem_total_k + ' KB' : ''],
      fb: ['DDR3', 'Framebuffer', '/dev/fb0. Pages the AVR writes are flagged for the host.',
        [['Format', '320 × 240 RGB565'], ['Device', '/dev/fb0']],
        run.ev['X11 window'] ? 'X11 window at ' + mmss(run.ev['X11 window'].t - run.released) + ' AVR time' : ''],
    };
  }
  // per stage: duration and, once the AVR runs, the counters over it
  function stages(run) {
    const ev = run.ev, at = l => ev[l] ? ev[l].t : null, R = run.released;
    const defs = [
      ['FPGA configuration', 0, at('FPGA configured'), 'host'],
      ['Image load', at('FPGA configured'), R, 'host'],
      ['Kernel boot', R, at('Init')],
      ['User space start', at('Init'), at('Shell')],
      ['X server start', at('Shell'), at('X client')],
      ['X11 client', at('X client'), at('X11 window')],
      ['Session', at('X11 window'), run.end],
    ].filter(d => d[1] != null && d[2] != null && d[2] > d[1]);
    const S = run.status, body = $('stages-body'), bar = $('stagebar');
    const fmtDur = ms => ms < 60000 ? (ms / 1000).toFixed(1) + ' s' : mmss(ms);
    for (const [name, a, b, kind] of defs) {
      const tr = document.createElement('tr'), dur = b - a;
      let cells = [name, mmss(a), fmtDur(dur), '—', '—', '—', '—', '—'];
      if (kind !== 'host') {
        const d = arr => value(run, arr, b) - value(run, arr, a);
        const ins = d(S.retired), s = dur / 1000;
        cells = [name, mmss(a), fmtDur(dur), big(ins), (ins / s / 1e6).toFixed(1), big(d(S.dcmds)),
                 big(d(S.fills)), Math.round(100 * Math.min(1, d(S.hold) / (s * run.rootHz))) + ' %'];
      }
      cells.forEach((c, i) => { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
      if (kind === 'host') tr.className = 'host';
      body.appendChild(tr);
      const seg = document.createElement('div');
      seg.className = 'seg' + (kind === 'host' ? ' host' : '');
      seg.style.flexGrow = dur;
      seg.title = name + ' · ' + fmtDur(dur);
      if (dur / run.end > .07) {
        const l = document.createElement('span');
        l.textContent = name;
        const t = document.createElement('b');
        t.textContent = fmtDur(dur);
        seg.append(l, t);
      }
      bar.appendChild(seg);
    }
  }
  function value(run, arr, at) {
    const ts = run.status.t, i = search(ts, at, v => v);
    if (i < 0) return 0;
    if (i >= ts.length - 1) return arr[ts.length - 1];
    return arr[i] + (arr[i + 1] - arr[i]) * (at - ts[i]) / (ts[i + 1] - ts[i]);
  }
  function system(run) {
    const P = parts(run), groups = document.querySelectorAll('#map .part');
    function show(key) {
      const [group, name, text, spec, measured] = P[key];
      $('i-group').textContent = group;
      $('i-name').textContent = name;
      $('i-text').textContent = text;
      const dl = $('i-spec');
      dl.textContent = '';
      for (const [k, v] of spec) {
        const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = k; dd.textContent = v; d.append(dt, dd); dl.appendChild(d);
      }
      $('i-run').textContent = measured;
      groups.forEach(g => g.classList.toggle('on', g.dataset.part === key));
    }
    groups.forEach(g => {
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', P[g.dataset.part][1]);
      g.addEventListener('click', () => show(g.dataset.part));
      g.addEventListener('keydown', k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); show(g.dataset.part); } });
    });
    show('cpu');
  }

  // ------------------------------------------------------------------ charts
  function area(id, run, values, max, fmt) {
    const svg = $(id), W = 560, H = 190, x0 = 34, x1 = W - 10, y0 = 10, y1 = H - 26;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const g = el('linearGradient', {id: id + '-g', x1: 0, x2: 0, y1: 0, y2: 1}, el('defs', {}, svg));
    el('stop', {offset: '0', 'stop-color': 'var(--glow-5)', 'stop-opacity': '.26'}, g);
    el('stop', {offset: '1', 'stop-color': 'var(--glow-5)', 'stop-opacity': '0'}, g);
    const ts = run.status.t.map(t => t - run.released), span = ts[ts.length - 1];
    const step = span > 30 * 60e3 ? 10 * 60e3 : span > 10 * 60e3 ? 2 * 60e3 : 60e3;
    for (let t = 0; t <= span; t += step) {
      const x = x0 + (x1 - x0) * t / span;
      el('line', {x1: x, x2: x, y1: y0, y2: y1, class: 'ax'}, svg);
      txt(svg, x, y1 + 14, 'axl', Math.round(t / 60e3) + ' min', 'middle');
    }
    for (let k = 0; k <= 4; k++) {
      const y = y1 - (y1 - y0) * k / 4;
      el('line', {x1: x0, x2: x1, y1: y, y2: y, class: 'ax'}, svg);
      txt(svg, x0 - 6, y + 3, 'axl', fmt(max * k / 4), 'end');
    }
    let d = '';
    values.forEach((v, i) => {
      const x = x0 + (x1 - x0) * ts[i] / span, y = y1 - (y1 - y0) * Math.min(v, max) / max;
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    });
    el('path', {d: d + `L${x1} ${y1}L${x0} ${y1}Z`, fill: `url(#${id}-g)`}, svg);
    el('path', {d, class: 'line'}, svg);
  }
  function charts(run) {
    const ips = run.status.ips.map(v => v / 1e6);
    area('c-ips', run, ips, Math.max(8, Math.ceil(Math.max(...ips) / 8) * 8), v => v.toFixed(0));
    area('c-held', run, run.status.held.map(v => 100 * v), 100, v => v.toFixed(0) + '%');
  }

  // ------------------------------------------------------------------ introduction and kit
  function intro(run) {
    const T = run.totals, ev = run.ev, rel = run.released;
    const after = l => ev[l] ? mmss(ev[l].t - rel) : '—';
    $('intro-perf').textContent = (T.retired / (T.avrMs / 1000) / 1e6).toFixed(1) +
      ' M instructions/s. Shell ' + after('Shell') + ' and X11 window ' + after('X11 window') +
      ' after the AVR starts. BogoMIPS ' + (run.facts.bogomips || '—') + '.';
  }
  const KIT_FILES = {
    'fpga.sof': 'FPGA image', 'image/ddr.hex.xz': 'Linux image for DDR',
    'image/perm.mem': 'Resident AVR code', 'run.py': 'Programs, loads, console, display',
    'jtag_endpoint.tcl': 'JTAG endpoint for quartus_stp', 'README.txt': 'Requirements and steps',
    'SHA256SUMS': 'Checksums',
  };
  function size(n) {
    return n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n >= 1e3 ? (n / 1e3).toFixed(1) + ' KB' : n + ' B';
  }
  function kit(run) {
    if (!run.kit) return;
    const files = run.kit.files, body = $('kit-files');
    for (const name of Object.keys(KIT_FILES)) {
      const f = files[name];
      if (!f) continue;
      const tr = document.createElement('tr');
      const a = document.createElement('a');
      a.href = 'kit/' + name; a.textContent = name; a.setAttribute('download', '');
      const cells = [a, KIT_FILES[name], size(f.bytes), f.sha256.slice(0, 12) + '…'];
      cells.forEach((c, i) => {
        const td = document.createElement('td');
        if (c instanceof Node) td.appendChild(c); else td.textContent = c;
        if (i === 3) td.title = f.sha256;
        tr.appendChild(td);
      });
      body.appendChild(tr);
    }
    $('kit-zip').textContent = 'Download the kit · ZIP ' + size(files['ignition-de10nano.zip'].bytes);
    $('kit-src').textContent = 'Source of the Linux image · ' + size(files['ignition-source.tar.xz'].bytes);
    $('run-it').hidden = false;
  }

  // ------------------------------------------------------------------ how it runs
  function story(run) {
    const T = run.totals, P = run.facts.port || {};
    const pct = v => Math.round(100 * v) + ' %';
    document.querySelectorAll('[data-port]').forEach(e => {
      const p = P[e.dataset.port];
      if (p) e.textContent = '+' + p.lines.toLocaleString('en-US') + ' lines · ' + p.files + ' files' +
        (p.patches ? ' · ' + p.patches + (p.patches === 1 ? ' patch' : ' patches') : '');
    });
    $('n-portal').textContent = big(T.dcmds) + ' transfers in this run · core waiting ' + pct(T.held);
    $('n-pager').textContent = big(T.hits + T.fills) + ' page switches · ' + pct(T.hits / (T.hits + T.fills)) + ' already on chip';
    $('n-port').textContent = (run.facts.image_mb || '—') + ' MB image loaded through it at ' + (run.facts.load_kbs || '—') + ' KB/s';
    if (P.sources) $('n-build').textContent = P.sources + ' pinned sources · built on two different hosts: the same image';
  }
  // ------------------------------------------------------------------ FPGA usage (fit report)
  function fpgaUsage(run) {
    const F = run.fpga;
    if (!F) return;
    const S = F.summary, pct = (a, b) => Math.round(100 * a / b);
    const kbit = b => b >= 1e6 ? (b / 1e6).toFixed(2) + ' Mbit' : b >= 1e3 ? Math.round(b / 1e3) + ' kbit' : b ? b + ' bit' : '—';
    $('fpga-device').textContent = 'CYCLONE V ' + S.device + ' · ONE FIT AT 80 MHz';
    const meters = [
      ['Logic', S.alms[0].toLocaleString('en-US'), 'of ' + S.alms[1].toLocaleString('en-US') + ' ALMs', pct(S.alms[0], S.alms[1])],
      ['Registers', S.registers.toLocaleString('en-US'), 'of ' + (4 * S.alms[1]).toLocaleString('en-US'), pct(S.registers, 4 * S.alms[1])],
      ['Block memory', (S.bits[0] / 1e6).toFixed(2) + ' Mbit', S.m10k[0] + ' of ' + S.m10k[1] + ' M10K blocks', pct(S.bits[0], S.bits[1])],
      ['DSP', String(S.dsp[0]), 'of ' + S.dsp[1] + ' blocks', pct(S.dsp[0], S.dsp[1])],
    ];
    for (const [label, big, sub, p] of meters) {
      const d = document.createElement('div');
      d.className = 'meter';
      const s = document.createElement('span'); s.textContent = label + ' · ' + p + ' %';
      const b = document.createElement('b'); b.textContent = big;
      const m = document.createElement('small'); m.textContent = sub;
      const i = document.createElement('i'); i.style.setProperty('--p', Math.max(1, p) + '%');
      d.append(s, b, m, i);
      $('fpga-meters').appendChild(d);
    }
    const colors = ['var(--accent)', 'var(--glow-5)', 'var(--accent-4)', 'var(--accent-2)', 'var(--accent-7)', 'var(--dim-1)', 'var(--accent-1)', 'var(--accent-6)', 'var(--wash-3)', 'var(--grey-6)'];
    const groups = F.groups.filter(g => g.alms > 0.5 || g.bits > 0);
    groups.forEach((g, i) => {
      const seg = document.createElement('div');
      seg.style.flexGrow = g.alms;
      seg.style.background = colors[i % colors.length];
      seg.title = g.name + ' · ' + Math.round(g.alms) + ' ALMs';
      $('fpga-bar').appendChild(seg);
      const tr = document.createElement('tr');
      if (F.highlight && F.highlight.includes(g.name)) tr.className = 'mine';
      const first = document.createElement('td');
      const sw = document.createElement('i'); sw.style.background = colors[i % colors.length];
      first.append(sw, g.name);
      tr.appendChild(first);
      for (const v of [Math.round(g.alms).toLocaleString('en-US') + ' · ' + (100 * g.alms / S.alms[1]).toFixed(1) + ' %',
                       Math.round(g.registers).toLocaleString('en-US'), kbit(g.bits), g.dsp ? String(g.dsp) : '—']) {
        const td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
      }
      $('fpga-rows').appendChild(tr);
    });
    $('fpga').hidden = false;
  }
  // ------------------------------------------------------------------ player
  function player(run) {
    let t = 0, playing = false, speed = 60, last = 0, frameAt = -2, lineAt = -2, userScroll = 0;
    const term = $('term'), fb = $('fb'), fill = $('fill'), scrub = $('scrub'), play = $('play');
    const log = $('bootlog');

    // every event gets a tick; a label where it has room below or above
    const lastAt = {down: -1, up: -1};
    const ticks = run.events.map(e => {
      const d = document.createElement('div');
      const at = e.t / run.end;
      const side = ['down', 'up'].find(k => at - lastAt[k] >= .085);
      d.className = 'tick' + (side === 'up' ? ' up' : '') + (at < .04 ? ' first' : at > .96 ? ' last' : '');
      d.style.left = (100 * at) + '%';
      if (side) {
        lastAt[side] = at;
        const s = document.createElement('span');
        s.textContent = e.label;
        d.appendChild(s);
      }
      $('ticks').appendChild(d);
      return d;
    });
    const rows = run.events.map(e => {
      const tr = document.createElement('tr');
      for (const v of [mmss(e.t), e.label]) {
        const td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
      }
      tr.tabIndex = 0;
      tr.addEventListener('click', () => seek(e.t));
      tr.addEventListener('keydown', k => { if (k.key === 'Enter') seek(e.t); });
      $('events').appendChild(tr);
      return tr;
    });
    const logRows = run.lines.map(l => {
      const d = document.createElement('div');
      const c = lineClass(run, l.text);
      if (c) d.className = c;
      const tm = document.createElement('time');
      tm.textContent = mmss(l.t);
      const sp = document.createElement('span');
      sp.textContent = l.text.startsWith(HOST) ? l.text.slice(HOST.length) : (l.text || ' ');
      d.append(tm, sp);
      d.addEventListener('click', () => seek(l.t));
      log.appendChild(d);
      return d;
    });
    $('log-count').textContent = 'FULL CONSOLE · ' + run.lines.length + ' LINES';
    log.addEventListener('wheel', () => { userScroll = performance.now(); }, {passive: true});
    log.addEventListener('touchmove', () => { userScroll = performance.now(); }, {passive: true});
    for (const [, src] of run.frames) { const i = new Image(); i.src = src; }

    function drawTerm(off) {
      const text = run.text;
      let start = off, n = 0;
      while (n < LINES && start > 0) { start = text.lastIndexOf('\n', start - 2) + 1; n++; if (start <= 0) { start = 0; break; } }
      term.textContent = '';
      for (const line of text.slice(start, off).split('\n')) {
        const span = document.createElement('span');
        const c = lineClass(run, line);
        if (c) span.className = c;
        span.textContent = line;
        term.appendChild(span);
      }
    }
    function drawLog() {
      const li = search(run.lines, t, l => l.t);
      if (li === lineAt) return;
      lineAt = li;
      logRows.forEach((r, i) => { r.classList.toggle('now', i === li); r.classList.toggle('future', i > li); });
      if (playing && li >= 0 && performance.now() - userScroll > 4000) {
        const r = logRows[li];
        log.scrollTop = Math.max(0, r.offsetTop - log.clientHeight + 3 * r.offsetHeight);
      }
    }
    function render() {
      const mi = search(run.marks, t, m => m[0]);
      drawTerm(mi < 0 ? 0 : run.marks[mi][1]);
      drawLog();
      const fi = search(run.frames, t, f => f[0]);
      if (fi !== frameAt) {
        frameAt = fi;
        if (fi >= 0) fb.src = run.frames[fi][1]; else fb.removeAttribute('src');
      }
      $('frame').textContent = (fi + 1) + ' / ' + run.frames.length;
      const p = t / run.end;
      fill.style.width = (100 * p) + '%';
      scrub.value = Math.round(1000 * p);
      const ei = search(run.events, t, e => e.t);
      ticks.forEach((d, i) => d.classList.toggle('done', i <= ei));
      rows.forEach((r, i) => r.classList.toggle('now', i === ei));
      $('phase').textContent = ei < 0 ? 'FPGA CONFIGURATION' : run.events[ei].label.toUpperCase();
      $('clock').textContent = mmss(t) + ' / ' + mmss(run.end);
      $('m-run').textContent = mmss(t);
      const avr = t - run.released;
      $('m-time').textContent = avr >= 0 ? mmss(avr) : '—';
      $('m-ins').textContent = big(value(run, run.status.retired, t));
      $('m-ddr').textContent = big(value(run, run.status.dcmds, t));
      $('m-fill').textContent = big(value(run, run.status.fills, t));
      $('m-held').textContent = t >= run.status.t[0] ? Math.round(100 * value(run, run.status.held, t)) + ' %' : '—';
    }
    function frame(now) {
      if (!playing) return;
      t = Math.min(run.end, t + (now - last) * speed);
      last = now;
      render();
      if (t >= run.end) { setPlaying(false); return; }
      requestAnimationFrame(frame);
    }
    function setPlaying(on) {
      if (on && t >= run.end) t = 0;
      playing = on;
      play.textContent = on ? 'Pause' : 'Play';
      $('state').textContent = on ? 'Replaying' : 'Paused';
      $('dot').classList.toggle('on', on);
      if (on) { last = performance.now(); requestAnimationFrame(frame); }
    }
    function seek(to) { t = Math.max(0, Math.min(run.end, to)); render(); }
    play.addEventListener('click', () => setPlaying(!playing));
    $('back').addEventListener('click', () => seek(t - 30000));
    $('fwd').addEventListener('click', () => seek(t + 30000));
    $('restart').addEventListener('click', () => { seek(0); setPlaying(true); });
    $('prev').addEventListener('click', () => {
      const i = search(run.events, t - 1, e => e.t);
      seek(i >= 0 ? run.events[i].t : 0);
    });
    $('next').addEventListener('click', () => {
      const e = run.events.find(e => e.t > t + 1);
      seek(e ? e.t : run.end);
    });
    scrub.addEventListener('input', () => seek(run.end * scrub.value / 1000));
    function speedNote() {
      $('speed-note').textContent = speed === 1 ? 'as on the board: ' + mmss(run.end)
        : mmss(run.end) + ' on the board, ' + mmss(run.end / speed) + ' here';
    }
    document.querySelectorAll('.source-select button').forEach(b => b.addEventListener('click', () => {
      speed = +b.dataset.speed;
      document.querySelectorAll('.source-select button').forEach(o => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
      speedNote();
    }));
    speedNote();
    render();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!calm && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => {
        if (es.some(e => e.isIntersecting)) { io.disconnect(); setPlaying(true); }
      }, {threshold: .3});
      io.observe($('instruments'));
    }
  }

  fetch('data/run.json').then(r => {
    if (!r.ok) throw new Error('data/run.json: HTTP ' + r.status);
    return r.json();
  }).then(run => {
    prepare(run);
    intro(run);
    story(run);
    fpgaUsage(run);
    kit(run);
    stages(run);
    system(run);
    charts(run);
    player(run);
  }).catch(err => { $('term').textContent = 'Recording not loaded (' + err.message + ').'; });
})();
