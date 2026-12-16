/* Cycle model of the vector issue logic in project/fit/fit_vec.sv at commit 7a608eb8f.
   One call of step() is one 100 MHz clock. Names follow the RTL.
   It models the command queue, the decoded next stage, the arithmetic slot (x),
   the memory slot (l), the beats in flight, port 2 forwarding and the write slots.
   The scalar core is reduced to one instruction per clock, queue back-pressure and
   the rule that scalar loads wait for vector memory work. It computes no data. */
(function (root) {
  'use strict';
  const PW = 12, QDEPTH = 4;

  // op: alu | mul | shift | fp | load | store. rows are 8 * register + beat.
  // Latency class from issue to write: alu and load 4, mul and shift 7, fp PW.
  // A shift is a multiply by a power of two (fit_vdecode.sv sets is_mul for V_SLL, V_SRL and V_SRA).
  // It takes the one-row multiply path: h_pair in fit_vec.sv excludes shl, shr and the high products.
  function vec(op, o) {
    return Object.assign({kind: 'vec', op, vd: 0, vs1: -1, vs2: -1, acc: false, sew: 32, vl: 64, vx: true, vm: true, label: op}, o);
  }
  const sload = () => ({kind: 'sload'}), scalar = () => ({kind: 'scalar'}), use = () => ({kind: 'use'});

  function Model(program, opt) {
    opt = Object.assign({pairs: true, slots: 2, forward: true, trace: false, limit: 1e6}, opt);
    const beatsOf = v => Math.ceil(v.vl * v.sew / 8 / 32);
    let pc = 0, t = 0, loadUse = 0, memBusy = false, pushedMem = false;
    const q = [];
    let n = null, x = null, l = null, lOlder = false;
    const f = new Array(PW + 1).fill(null), lf = new Array(5).fill(null);   // index = clocks since issue
    const trace = [], stat = {xIssue: 0, lIssue: 0, both: 0, load: 0, store: 0, arith: 0, writes: 0, hazard: 0, slot: 0};

    const hits = (r, pair, w) => (r >> 1) === (w.row >> 1) && (pair || w.pair || (r & 1) === (w.row & 1));
    const until = w => w.op === 'alu' ? 4 : w.op === 'mul' ? 7 : PW;

    function xHazard() {
      const b = x, r1 = b.vs1, r2 = b.vs2, rd = b.row;
      for (const list of [f, lf]) for (let k = 1; k < list.length; k++) {
        const w = list[k];
        if (!w || w.op === 'store') continue;
        const last = w.op === 'load' ? 4 : until(w);
        if (k > last) continue;
        const ed = hits(rd, b.pair, w);
        const hard = (r1 >= 0 && hits(r1 + b.i, b.pair, w)) || (r2 >= 0 && hits(r2 + b.i, b.pair, w)) || (b.pair && ed);
        // Port 2 takes the one write that lands in its operand clock, t + 2.
        const forwards = opt.forward && k === last - 2 && !w.pair;
        if (hard || (ed && !forwards)) return true;
      }
      return false;
    }
    function lHazard() {
      for (const list of [f, lf]) for (let k = 1; k < list.length; k++) {
        const w = list[k];
        if (!w || w.op === 'store') continue;
        const last = w.op === 'load' ? 4 : until(w);
        if (k > last) continue;
        const forwards = opt.forward && k === last - 2 && !w.pair;
        if (hits(l.row, false, w) && !forwards) return true;
      }
      return false;
    }
    const inr = (r, lo, hi, pair) => ((pair ? r | 1 : r) >= lo) && r <= hi;

    function step() {
      // ---- issue decisions from registered state
      let xi = false, li = false, why = '';
      if (x || l) {
        const p2l = l && l.op === 'store' && (lOlder || !x || !x.acc);
        let okX = false, okL = false;
        if (x) {
          const haz = xHazard();
          const cross = l && lOlder && (inr(x.row, l.row, l.end, x.pair) ||
            (l.op === 'load' && ((x.vs1 >= 0 && inr(x.vs1 + x.i, l.row, l.end, x.pair)) || (x.vs2 >= 0 && inr(x.vs2 + x.i, l.row, l.end, x.pair)))));
          const m3 = f[3] && f[3].op === 'mul', fp8 = f[PW - 4] && f[PW - 4].op === 'fp', fp5 = f[PW - 7] && f[PW - 7].op === 'fp';
          const slot = (x.op === 'alu' && (m3 || fp8)) || (x.op === 'mul' && fp5);
          const defer = l && lOlder && l.op === 'load' && ((x.op === 'fp' && l.left >= PW - 4) || (x.op === 'mul' && l.left >= 3));
          okX = !haz && !cross && !slot && !(x.acc && p2l) && !defer;
          why = haz ? 'hazard' : cross ? 'order' : slot ? 'slot' : defer ? 'defer' : (x.acc && p2l) ? 'port2' : '';
          if (opt.slots === 1 && l && lOlder) { okX = false; why = 'order'; }
        }
        if (l) {
          const haz = lHazard();
          const cross = x && !lOlder && (inr(l.row, x.row, x.end, false) ||
            (l.op === 'load' && ((x.vs1 >= 0 && inr(l.row, x.vs1 + x.i, x.vs1 + x.n - 1, false)) || (x.vs2 >= 0 && inr(l.row, x.vs2 + x.i, x.vs2 + x.n - 1, false)))));
          const m3 = f[3] && f[3].op === 'mul', fp8 = f[PW - 4] && f[PW - 4].op === 'fp';
          const slot = l.op === 'load' ? (m3 || fp8) : (lf[1] && lf[1].op === 'load');
          okL = !haz && !cross && !slot && (l.op === 'load' || p2l);
          if (opt.slots === 1 && x && !lOlder) okL = false;
        }
        const same = l && l.op === 'load' && x && x.op === 'alu';
        xi = okX && !(same && okL && lOlder);
        li = okL && !(same && okX && !lOlder);
        if (x && !xi && !why) why = 'slot';   // the older load won the shared write slot
      }
      const xLast = xi && x.left < (x.pair ? 2 : 1), lLast = li && l.left < 1;
      if (opt.trace) {
        if (xi) trace.push({t, slot: 'x', op: x.op, id: x.id, label: x.label, beat: x.i, pair: x.pair, row: x.row});
        if (li) trace.push({t, slot: 'l', op: l.op, id: l.id, label: l.label, beat: l.i, pair: false, row: l.row});
        if (x && !xi) trace.push({t, slot: 'x', stall: why, id: x.id});
      }
      if (xi) { stat.xIssue++; stat.arith += x.pair ? 2 : 1; }
      if (x && !xi) stat[why === 'slot' ? 'slot' : 'hazard']++;
      if (li) { stat.lIssue++; stat[l.op]++; }
      if (xi && li) stat.both++;

      // ---- flights move one clock
      for (let k = PW; k > 1; k--) f[k] = f[k - 1];
      for (let k = 4; k > 1; k--) lf[k] = lf[k - 1];
      f[1] = xi ? {op: x.op, row: x.row, pair: x.pair} : null;
      lf[1] = li ? {op: l.op, row: l.row, pair: false} : null;

      // ---- slots take the next stage, the next stage pops the queue
      const nMem = n && (n.op === 'load' || n.op === 'store');
      const takeX = n && !nMem && (!x || xLast), takeL = n && nMem && (!l || lLast);
      const pop = q.length && (!n || takeX || takeL);
      if (takeX) { x = slotOf(n); lOlder = true; } else if (xi) advance(x) || (x = null);
      if (takeL) { l = slotOf(n); lOlder = false; } else if (li) advance(l) || (l = null);
      const next = pop ? q.shift() : (takeX || takeL) ? null : n;

      // ---- scalar side: at most one instruction
      const op = program[pc];
      pushedMem = false;
      const room = q.length + (pop ? 1 : 0) < QDEPTH;       // cmd_ready looks at the registered count
      if (op) {
        if (op.kind === 'vec') {
          if (room) { const c = Object.assign({id: pc}, op); q.push(c); pushedMem = op.op === 'load' || op.op === 'store'; pc++; }
        } else if (op.kind === 'sload') { if (!memBusy) { pc++; loadUse = 1; } }
        else pc++;
      }
      const isMem = v => v && (v.op === 'load' || v.op === 'store');
      n = next;
      memBusy = pushedMem || q.some(isMem) || isMem(n) || !!l || !!lf[1] || !!lf[2];
      t++;
    }
    function slotOf(v) {
      const op = v.op === 'shift' ? 'mul' : v.op;
      const pair = opt.pairs && v.op === 'mul' && v.sew === 32 && v.vx && v.vm && v.vd !== 0 && v.vl % 16 === 0;
      const beats = beatsOf(v), row = 8 * v.vd;
      return {op, id: v.id, label: v.label, pair, n: beats, i: 0, left: beats - 1, row, end: row + beats - 1,
              vs1: v.vs1 < 0 ? -1 : 8 * v.vs1, vs2: v.vs2 < 0 ? -1 : 8 * v.vs2, acc: v.acc};
    }
    function advance(s) {
      const k = s.pair ? 2 : 1;
      if (s.left < k) return false;
      s.i += k; s.row += k; s.left -= k;
      return true;
    }
    const busy = () => pc < program.length || q.length || n || x || l || f.some(w => w) || lf.some(w => w);
    while (busy() && t < opt.limit) step();
    stat.writes = stat.xIssue + stat.load;
    return {cycles: t, stat, trace};
  }

  root.IssueModel = {run: Model, vec, sload, scalar, use, PW};
})(typeof window === 'undefined' ? module.exports : window);
