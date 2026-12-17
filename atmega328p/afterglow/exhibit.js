// Afterglow: replay of the ray tracer captured from the DE10-Nano.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const ITEM = 48;                          // bytes per captured instruction
  const STEP_MS = 90;                       // core-state pace while playing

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
  const hex = (v, n) => v.toString(16).toUpperCase().padStart(n, '0');
  function big(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + ' G';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + ' M';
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
  function value(st, arr, t) {
    const i = search(st.t, t, v => v);
    if (i < 0) return arr[0];
    if (i >= st.t.length - 1) return arr[st.t.length - 1];
    return arr[i] + (arr[i + 1] - arr[i]) * (t - st.t[i]) / (st.t[i + 1] - st.t[i]);
  }

  // ------------------------------------------------------------------ data
  function prepare(run) {
    const F = run.facts, hz = run.rootHz;
    run.msPerFrame = 1000 * F.period_clocks / hz;
    run.events = [];
    const add = (t, label) => run.events.push({t, label});
    for (const [t, line] of run.host) {
      if (/Configuration succeeded/.test(line)) add(t, 'FPGA configured');
      else if (/^Uploaded /.test(line)) add(t, 'Firmware uploaded');
    }
    add(run.first, 'First frame');
    for (const [t, , label] of run.keys.slice(1)) add(t, label);
    run.events.sort((a, b) => a.t - b.t);
  }
  function intro(run) {
    const F = run.facts;
    $('intro-perf').textContent = run.msPerFrame.toFixed(1) + ' ms per frame (' + F.fps.toFixed(1) +
      ' frames/s), ' + (F.ins_per_frame / 1e6).toFixed(2) + ' M instructions per frame, ' +
      F.ipc.toFixed(2) + ' instructions per clock, on the board’s 80 MHz clock. ' +
      F.reference[0] + ' of ' + F.reference[1] + ' frames checked are identical to the C reference renderer, bit for bit.';
  }

  // ------------------------------------------------------------------ system map
  function parts(run) {
    const F = run.facts;
    return {
      uploader: ['Host PC', 'Uploader', 'avrdude writes the firmware through the board’s bootloader, as for any sketch.',
        [['Path', 'USB · JTAG serial'], ['Rate', '115200 baud']], run.firmware.bytes.toLocaleString('en-US') + ' bytes of program uploaded'],
      recorder: ['Host PC', 'Recorder', 'Reads every completed frame, the counters and a trace window every 2 s.',
        [['Frames', 'read whole'], ['Traces', '2,048 instructions']], F.frames_read + ' frames, ' + run.traces.length + ' traces'],
      keys: ['Host PC', 'Keys', 'The scene controls of the firmware: steer, twilight, hold orbit.',
        [['Inputs', '6'], ['Changes', String(run.keys.length - 1)]], ''],
      bridge: ['FPGA · JTAG', 'Serial bridge', 'USART0 to the host: the bootloader’s upload channel.',
        [['Interface', 'JTAG'], ['UART', '115200 baud']], ''],
      link: ['FPGA · JTAG', 'Host link', 'Reads the capture and sets the virtual keys.',
        [['Interface', 'JTAG'], ['Reads', 'frames · traces']], ''],
      cpu: ['AVR5 core', 'CPU', 'ATmega328P instruction set, unchanged. Runs the firmware from reset; nothing else drives it.',
        [['Clock', '80 MHz'], ['Instr. / clock', F.ipc.toFixed(2)]], big(F.ips) + ' instructions/s'],
      flash: ['AVR5 core', 'Flash', 'Program memory with the Optiboot bootloader in its top 512 bytes.',
        [['Size', '32 KB'], ['Firmware', (run.firmware.bytes / 1024).toFixed(1) + ' KB']], ''],
      sram: ['AVR5 core', 'SRAM', 'Data memory: the stack and the ray tracer’s state.',
        [['Size', '2 KB'], ['Frame buffer', 'none']], ''],
      gpio: ['AVR5 core', 'Ports B, C, D', 'Port D carries the pixel bytes, PB0 the write strobe, PB1 data/command; port C reads the keys.',
        [['Out', 'PB0, PB1, PD0…7'], ['In', 'PC0…5']], ''],
      lcd: ['Capture', 'LCD capture', 'Listens to the bus pins. Command 0x2C starts a frame; 16,128 data bytes complete it.',
        [['Buffers', '2 × 16 KB'], ['Stamps', '80 MHz clock']], F.frames_board + ' frames on the board'],
      trace: ['Capture', 'Trace window', 'Copies 2,048 consecutive instructions with PC, opcode, registers, SREG, SP and bus pins.',
        [['Depth', '2,048'], ['Per item', '48 bytes']], run.traces.length + ' windows recorded'],
      counters: ['Capture', 'Counters', 'Board clock, AVR cycles, retired instructions, frames, bus writes.',
        [['Clock', '64-bit'], ['Sampled', 'every 100 ms']], big(F.lcd_bytes) + ' bus bytes'],
      vkeys: ['Capture', 'Virtual keys', 'Stand in for PINC5…0: on this board PC4/PC5 are the HDMI I2C lines and read high.',
        [['Set by', 'host link'], ['Default', '0x00, free orbit']], ''],
      bus: ['Board', 'LCD bus', 'The firmware’s output: 8080-style, one byte per write strobe.',
        [['Pixel', 'RGB565, 2 bytes'], ['Frame', '112 × 72']], (run.msPerFrame).toFixed(1) + ' ms per frame'],
    };
  }
  function system(run) {
    const P = parts(run);
    const nodes = [...document.querySelectorAll('#map .part')];
    function show(key) {
      const [group, name, text, spec, measured] = P[key];
      $('i-group').textContent = group;
      $('i-name').textContent = name;
      $('i-text').textContent = text;
      const dl = $('i-spec');
      dl.textContent = '';
      for (const [k, v] of spec) {
        const d = document.createElement('div');
        const dt = document.createElement('dt'); dt.textContent = k;
        const dd = document.createElement('dd'); dd.textContent = v;
        d.append(dt, dd); dl.appendChild(d);
      }
      $('i-run').textContent = measured || '';
      nodes.forEach(n => n.classList.toggle('on', n.dataset.part === key));
    }
    nodes.forEach(n => {
      n.addEventListener('click', () => show(n.dataset.part));
      n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(n.dataset.part); } });
    });
    show('cpu');
  }

  // ------------------------------------------------------------------ charts
  function area(id, xs, ys, x0, x1, ymax, fmt, line) {
    const svg = $(id), w = 560, h = 190, l = 38, r = 10, top = 12, b = 26;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const X = x => l + (w - l - r) * (x - x0) / (x1 - x0), Y = v => top + (h - top - b) * (1 - v / ymax);
    for (let i = 0; i <= 4; i++) {
      const v = ymax * i / 4;
      el('line', {x1: l, x2: w - r, y1: Y(v), y2: Y(v), class: 'ax'}, svg);
      txt(svg, l - 6, Y(v) + 3, 'axl', fmt(v), 'end');
    }
    const span = (x1 - x0) / 1000;
    const step = span > 120 ? 30 : span > 50 ? 10 : 5;
    for (let s = 0; s <= span; s += step) txt(svg, X(x0 + s * 1000), h - 8, 'axl', s + ' s', 'middle');
    const pts = xs.map((x, i) => X(x).toFixed(1) + ',' + Y(Math.min(ymax, ys[i])).toFixed(1));
    if (!line) el('path', {d: 'M' + X(xs[0]) + ',' + Y(0) + 'L' + pts.join('L') + 'L' + X(xs[xs.length - 1]) + ',' + Y(0) + 'Z', fill: 'url(#g-' + id + ')'}, svg);
    const g = el('linearGradient', {id: 'g-' + id, x1: 0, x2: 0, y1: 0, y2: 1}, el('defs', {}, svg));
    el('stop', {offset: 0, 'stop-color': 'var(--glow-5)', 'stop-opacity': .28}, g);
    el('stop', {offset: 1, 'stop-color': 'var(--glow-5)', 'stop-opacity': .02}, g);
    el('path', {d: 'M' + pts.join('L'), class: 'line'}, svg);
  }
  function charts(run) {
    const fr = run.frames, x0 = run.first, x1 = run.end, hz = run.rootHz;
    const xs = [], ms = [];
    for (let i = 1; i < fr.length; i++) if (fr[i][1] === fr[i - 1][1] + 1) {
      xs.push(fr[i][0]); ms.push(1000 * (fr[i][2] - fr[i - 1][2]) / hz);
    }
    area('c-ms', xs, ms, x0, x1, Math.ceil(Math.max(...ms) / 20) * 20, v => v.toFixed(0), true);
    const st = run.status, ips = [], ts = [];
    for (let i = 4; i < st.t.length; i++) {
      ts.push(st.t[i]); ips.push((st.retired[i] - st.retired[i - 4]) / (st.t[i] - st.t[i - 4]) / 1000);
    }
    area('c-ips', ts, ips, x0, x1, Math.ceil(Math.max(...ips) / 20) * 20, v => v.toFixed(0));
  }

  // ------------------------------------------------------------------ captured instructions
  const traces = new Map();
  function trace(run, i) {
    if (!traces.has(i)) traces.set(i, fetch(run.traces[i].file).then(r => {
      if (!r.ok) throw new Error(run.traces[i].file + ': HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(b => new DataView(b)));
    return traces.get(i);
  }
  function item(dv, k) {
    const o = k * ITEM;
    const regs = [];
    for (let r = 0; r < 32; r++) regs.push(dv.getUint8(o + 16 + r));
    return {time: dv.getUint32(o, true), pc: dv.getUint16(o + 4, true), iw: dv.getUint16(o + 6, true),
            iw2: dv.getUint16(o + 8, true), sp: dv.getUint16(o + 10, true), sreg: dv.getUint8(o + 12),
            irq: dv.getUint8(o + 13) & 1, pins: dv.getUint16(o + 14, true), regs};
  }
  function core(run) {
    const regs = $('regs'), flags = $('flags');
    const regEls = [], flagEls = [];
    for (let r = 0; r < 32; r++) {
      const d = document.createElement('div');
      const s = document.createElement('span'); s.textContent = 'r' + r;
      const b = document.createElement('b'); b.textContent = '—';
      d.append(s, b); regs.appendChild(d); regEls.push(d);
    }
    for (const f of 'ITHSVNZC') {
      const i = document.createElement('i'); i.textContent = f; flags.appendChild(i); flagEls.push(i);
    }
    const rows = $('trace-rows'), bus = $('bus');
    let ti = -1, dv = null, k = 0;
    function draw() {
      if (!dv) return;
      const n = dv.byteLength / ITEM, x = item(dv, k), p = k > 0 ? item(dv, k - 1) : x, t0 = item(dv, 0).time;
      const d = run.disasm[x.pc] || ['', '?'];
      $('op').textContent = x.irq ? 'interrupt' : d[1];
      $('op-fn').textContent = d[0];
      $('pc').textContent = '0x' + hex(2 * x.pc, 4);
      $('iw').textContent = hex(x.iw, 4);
      $('sp').textContent = '0x' + hex(x.sp, 4);
      $('cyc').textContent = '+' + ((x.time - t0) >>> 0).toLocaleString('en-US');
      x.regs.forEach((v, r) => {
        regEls[r].lastChild.textContent = hex(v, 2);
        regEls[r].classList.toggle('change', k > 0 && v !== p.regs[r]);
      });
      flagEls.forEach((e, i) => e.classList.toggle('on', !!(x.sreg >> (7 - i) & 1)));
      const ptr = (h, l) => hex(x.regs[h] << 8 | x.regs[l], 4);
      $('ptrs').textContent = 'X ' + ptr(27, 26) + '  Y ' + ptr(29, 28) + '  Z ' + ptr(31, 30);
      $('i-pos').value = k;
      $('i-n').textContent = (k + 1).toLocaleString('en-US') + ' / ' + n.toLocaleString('en-US');
      rows.textContent = '';
      for (let j = Math.max(0, k - 6); j <= Math.min(n - 1, k + 7); j++) {
        const y = item(dv, j), dd = run.disasm[y.pc] || ['', '?'];
        const tr = document.createElement('tr');
        if (j === k) tr.className = 'now';
        for (const v of ['+' + ((y.time - t0) >>> 0), '0x' + hex(2 * y.pc, 4), hex(y.iw, 4), y.irq ? 'interrupt' : dd[1], dd[0]]) {
          const td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
        }
        tr.addEventListener('click', () => { k = j; draw(); });
        rows.appendChild(tr);
      }
      // the last bus writes up to this instruction: WR (PB0) rising
      const writes = [];
      for (let j = k; j > 0 && writes.length < 6; j--) {
        const a = item(dv, j).pins, b = item(dv, j - 1).pins;
        if (a >> 8 & 1 && !(b >> 8 & 1)) writes.push({dc: a >> 9 & 1, data: a & 255, at: item(dv, j).time - t0});
      }
      bus.textContent = '';
      for (const w of writes.reverse()) {
        const c = document.createElement('div');
        if (!w.dc) c.className = 'cmd';
        const b = document.createElement('b'); b.textContent = '0x' + hex(w.data, 2);
        c.append(b, (w.dc ? 'data' : 'command') + ' · +' + w.at);
        bus.appendChild(c);
      }
      if (!writes.length) {
        const m = document.createElement('p');
        m.textContent = 'No write on the bus yet in this window: the core is computing a pixel.';
        bus.appendChild(m);
      }
    }
    function use(i) {
      if (i === ti || i < 0) return;
      ti = i;
      const T = run.traces[i];
      trace(run, i).then(v => {
        if (ti !== i) return;
        dv = v; k = 0;
        const where = 'FRAME ' + T.frame + (T.active ? ' · BYTE ' + T.byte.toLocaleString('en-US') : '');
        $('core-where').textContent = 'CAPTURED AT ' + mmss(T.t) + ' · ' + where;
        $('trace-where').textContent = T.items.toLocaleString('en-US') + ' CONSECUTIVE INSTRUCTIONS · ' + where;
        $('i-pos').max = dv.byteLength / ITEM - 1;
        draw();
      }).catch(() => {});
    }
    $('i-prev').addEventListener('click', () => { if (dv && k > 0) { k--; draw(); } });
    $('i-next').addEventListener('click', () => { if (dv && k < dv.byteLength / ITEM - 1) { k++; draw(); } });
    $('i-pos').addEventListener('input', () => { if (dv) { k = +$('i-pos').value; draw(); } });
    return {
      at(t) { use(Math.max(0, search(run.traces, t, x => x.t))); },
      step() { if (dv) { k = (k + 1) % (dv.byteLength / ITEM); draw(); } },
    };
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
  function player(run, cpu) {
    let t = Math.max(0, run.first - 1000), playing = false, speed = 1, last = 0, frameAt = -2, stepAt = 0;
    const fb = $('fb'), fill = $('fill'), scrub = $('scrub'), play = $('play');
    const lastAt = {down: -1, up: -1};
    const ticks = run.events.map(e => {
      const d = document.createElement('div');
      const at = e.t / run.end;
      const side = ['down', 'up'].find(s => at - lastAt[s] >= .085);
      d.className = 'tick' + (side === 'up' ? ' up' : '') + (at < .04 ? ' first' : at > .96 ? ' last' : '');
      d.style.left = (100 * at) + '%';
      if (side) {
        lastAt[side] = at;
        const s = document.createElement('span'); s.textContent = e.label; d.appendChild(s);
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
    const seen = new Set();
    for (const f of run.frames) if (!seen.has(f[4])) { seen.add(f[4]); const i = new Image(); i.src = f[4]; }

    function render() {
      const fi = search(run.frames, t, f => f[0]);
      if (fi !== frameAt) {
        frameAt = fi;
        if (fi >= 0) fb.src = run.frames[fi][4]; else fb.removeAttribute('src');
      }
      const f = fi >= 0 ? run.frames[fi] : null;
      $('frame').textContent = f ? '#' + f[1] : '—';
      const ki = search(run.keys, t, k => k[0]);
      $('keys').textContent = ki >= 0 ? run.keys[ki][2].toUpperCase() + ' · PINC 0x' + hex(run.keys[ki][1], 2) : 'KEYS —';
      const p = t / run.end;
      fill.style.width = (100 * p) + '%';
      scrub.value = Math.round(1000 * p);
      const ei = search(run.events, t, e => e.t);
      ticks.forEach((d, i) => d.classList.toggle('done', i <= ei));
      rows.forEach((r, i) => r.classList.toggle('now', i === ei));
      $('clock').textContent = mmss(t) + ' / ' + mmss(run.end);
      const st = run.status;
      const on = t >= st.t[0];
      $('m-frames').textContent = on ? Math.floor(value(st, st.frames, t)).toLocaleString('en-US') : '0';
      $('m-ins').textContent = on ? big(value(st, st.retired, t)) : '0';
      if (fi > 0 && run.frames[fi - 1][1] === f[1] - 1) {
        const ms = 1000 * (f[2] - run.frames[fi - 1][2]) / run.rootHz;
        $('m-ms').textContent = ms.toFixed(1) + ' ms';
        $('m-fps').textContent = (1000 / ms).toFixed(1) + ' /s';
      }
      if (on && t - 1000 >= st.t[0]) {
        const dIns = value(st, st.retired, t) - value(st, st.retired, t - 1000);
        const dFr = value(st, st.frames, t) - value(st, st.frames, t - 1000);
        if (dFr > 0) $('m-ipf').textContent = big(dIns / dFr);
        $('m-ipc').textContent = (dIns / run.rootHz).toFixed(2);
      }
      cpu.at(t);
    }
    function frame(now) {
      if (!playing) return;
      t = Math.min(run.end, t + (now - last) * speed);
      if (now - stepAt >= STEP_MS) { stepAt = now; cpu.step(); }
      last = now;
      render();
      if (t >= run.end) { setPlaying(false); return; }
      requestAnimationFrame(frame);
    }
    function setPlaying(on) {
      if (on && t >= run.end) t = Math.max(0, run.first - 1000);
      playing = on;
      play.textContent = on ? 'Pause' : 'Play';
      $('state').textContent = on ? 'Replaying' : 'Paused';
      $('dot').classList.toggle('on', on);
      if (on) { last = performance.now(); requestAnimationFrame(frame); }
    }
    function seek(to) { t = Math.max(0, Math.min(run.end, to)); render(); }
    play.addEventListener('click', () => setPlaying(!playing));
    $('back').addEventListener('click', () => seek(t - 5000));
    $('fwd').addEventListener('click', () => seek(t + 5000));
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
      const len = run.end - run.first;
      $('speed-note').textContent = speed === 1 ? 'as on the board: ' + mmss(len) + ' of frames'
        : mmss(len) + ' on the board, ' + mmss(len / speed) + ' here';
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
    system(run);
    charts(run);
    fpgaUsage(run);
    player(run, core(run));
  }).catch(err => { $('op').textContent = 'Recording not loaded (' + err.message + ')'; });
})();
