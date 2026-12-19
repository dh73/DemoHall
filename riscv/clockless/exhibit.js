
(async function(){
'use strict';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-US');
const hex = (v, n) => (v >>> 0).toString(16).padStart(n || 1, '0');
const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs, parent, text){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(text!=null)e.textContent=text;if(parent)parent.appendChild(e);return e;}
const tip=$('tip');
function bindTip(node,text){const show=e=>{tip.textContent=text;tip.hidden=false;const r=node.getBoundingClientRect();const x=e&&e.clientX?e.clientX:r.left+r.width/2,y=e&&e.clientY?e.clientY:r.top;tip.style.left=Math.max(8,Math.min(innerWidth-330,x+12))+'px';tip.style.top=(y+16)+'px';};
  node.addEventListener('mousemove',show);node.addEventListener('focus',()=>show());node.addEventListener('mouseleave',()=>tip.hidden=true);node.addEventListener('blur',()=>tip.hidden=true);}
const b64 = async u => { const s = await (await fetch(u)).text(); const bin = atob(s.trim()); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out.buffer; };
const getj = async u => { try { const r = await fetch(u); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } };

/* ================= data ================= */
const [placeBuf, runs, regs, audit, board, session] = await Promise.all([
  b64('assets/place.b64.txt'), getj('assets/runs.json'), getj('assets/regs.json'), getj('assets/audit.json'), getj('assets/board.json'), getj('assets/session.json')]);
const N = 106204, W = 975, H = 1610;
const xy = new Uint16Array(placeBuf, 0, 2*N);
const gsec = new Uint8Array(placeBuf, 4*N, N);
const pix = new Int32Array(N);
for(let i=0;i<N;i++){const x=Math.min(W-2,Math.max(0,Math.floor(xy[2*i]/16))), y=Math.min(H-2,Math.max(0,Math.floor(xy[2*i+1]/16)));pix[i]=y*W+x;}
const SECS = runs.sections;              // fetch decode rf steer alu next memory exceptions capture writes regcell memcell pccell control loader
const S = Object.fromEntries(SECS.map((s,i)=>[s,i]));
const GROUPS = [ // die colouring: block groups (dark-surface categorical steps)
  ['fetch',['fetch'],'#338ced'],['decode, operands',['decode','steer'],'#e76624'],['register read',['rf'],'#00a888'],['ALU, next pc',['alu','next'],'#d28e05'],
  ['load / store',['memory'],'#e24d8b'],['traps, capture',['exceptions','capture'],'#0aac23'],['state cells, writes',['writes','regcell','memcell','pccell'],'#9887ef'],['sequencer, completion, loader',['control','loader'],'#eb6263']];
const secGroup = new Uint8Array(SECS.length); GROUPS.forEach((g,gi)=>g[1].forEach(s=>secGroup[S[s]]=gi));
const rgb = h => [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const evCache = {};
async function events(p){ if(!evCache[p]) evCache[p]=new Uint32Array(await b64('assets/ev_'+p+'.b64.txt')); return evCache[p]; }

/* ================= die canvas (Arria 10) ================= */
const dieA = $('dieA'), cv = dieA.querySelector('canvas'), ctx = cv.getContext('2d');
const img = ctx.createImageData(W,H), buf = img.data;
const inten = new Float32Array(N), kind = new Uint8Array(N);
let active = [], drawn = [], layer = 'fire', groupOn = GROUPS.map(()=>true);
let staticBlocks = null, staticRegs = null;
function buildBlocks(){
  const im = ctx.createImageData(W,H), d = im.data;
  for(let i=0;i<N;i++){ const g = secGroup[gsec[i]]; if(!groupOn[g]) continue; const c = rgb(GROUPS[g][2]); const p = pix[i]*4;
    for(const o of [0,4,W*4,W*4+4]){ d[p+o]=c[0]; d[p+o+1]=c[1]; d[p+o+2]=c[2]; d[p+o+3]=230; } }
  return im;
}
function drawRegs(){
  const im = ctx.createImageData(W,H), d = im.data;
  for(let i=0;i<N;i++){ const p = pix[i]*4; for(const o of [0,4,W*4,W*4+4]){ d[p+o]=58; d[p+o+1]=110; d[p+o+2]=165; d[p+o+3]=200; } }
  ctx.putImageData(im,0,0);
  ctx.lineWidth = 1.6;
  for(const [x,y,own,shared] of regs.regs){
    ctx.beginPath(); ctx.arc(x,y,shared?3.2:2.4,0,Math.PI*2);
    if(shared){ ctx.fillStyle='#ff8a65'; ctx.fill(); ctx.strokeStyle='#ffffff'; ctx.stroke(); }
    else { ctx.strokeStyle = own ? '#ffd166' : '#ff8a65'; ctx.stroke(); }
  }
}
function setLayer(l){
  layer = l;
  document.querySelectorAll('#layersA button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.l===l));
  const lg = $('legendA'), nt = $('noteA'); lg.innerHTML = '';
  if(l==='fire'){
    lg.innerHTML = '<span><i style="background:var(--rise)"></i>LUT output rises</span><span><i style="background:var(--fall)"></i>LUT output falls</span>';
    nt.innerHTML = 'Dark = idle. Nothing toggles on its own.';
    ctx.clearRect(0,0,W,H); drawn = []; buf.fill(0);
  } else if(l==='blocks'){
    GROUPS.forEach((g,gi)=>{ const b=document.createElement('button'); b.type='button'; b.setAttribute('aria-pressed', groupOn[gi]); b.innerHTML=`<i style="background:${g[2]}"></i>${g[0]}`;
      b.onclick=()=>{ const solo = groupOn.every(x=>x) || !groupOn[gi] || groupOn.filter(x=>x).length>1; groupOn = groupOn.map((_,k)=> solo ? k===gi : true); setLayer('blocks'); }; lg.appendChild(b); });
    nt.innerHTML = 'Each gate in its block\'s colour. Pick one to isolate it.';
    ctx.putImageData(buildBlocks(),0,0);
  } else {
    const sh = regs.regs.filter(r=>r[3]).length;
    lg.innerHTML = '<span><i style="background:#3a6ea5"></i>processor LUT (106,204)</span><span><i class="ring"></i>counter register (1,721)</span><span><i class="ring" style="border-color:#ffd166"></i>JTAG register (369)</span><span><i style="background:#ff8a65;border-radius:50%;box-shadow:0 0 0 1.5px #fff"></i>register in a logic block shared with processor LUTs</span>';
    nt.innerHTML = `<b>0</b> registers in the core. All ${fmt(regs.regs.length)} sit in the counters and JTAG.`;
    drawRegs();
  }
}
document.querySelectorAll('#layersA button').forEach(b=>b.onclick=()=>{ groupOn = GROUPS.map(()=>true); setLayer(b.dataset.l); if(b.dataset.l==='fire') render(); });
$('zoomA').onclick=()=>{const on=dieA.classList.toggle('zoom');$('zoomA').setAttribute('aria-pressed',on);};
$('rawA').onclick=()=>{const on=dieA.classList.toggle('raw');$('rawA').setAttribute('aria-pressed',on);};

/* ================= sequencer ring ================= */
const PH = [['p0','start','run'],['p1','evaluate','set_done'],['p2','release','reads ↓'],['p3','write','write_done'],['p4','write RTZ','write_done ↓'],
  ['p5','offer','ack'],['p6','ack RTZ','ack ↓'],['p7','stop?','not stop'],['p8','run?','run'],['p9','clear','set_done ↓']];
const ring = $('ring'), ringEls = [];
el('defs',{},ring).innerHTML = '<marker id="rar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker>';
const RC = 125, RR = 72;
for(let k=0;k<10;k++){
  const a0 = (k/10)*2*Math.PI - Math.PI/2, a1 = ((k+1)/10)*2*Math.PI - Math.PI/2;
  const p = a => [RC + RR*Math.cos(a), RC + RR*Math.sin(a)];
  const [x0,y0] = p(a0+0.2), [x1,y1] = p(a1-0.2);
  const arc = el('path',{d:`M${x0.toFixed(1)} ${y0.toFixed(1)} A${RR} ${RR} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`,fill:'none',stroke:'currentColor','stroke-width':1.2,'marker-end':'url(#rar)',style:'color:var(--ink-3)'},ring);
  const am = (a0+a1)/2, lr = RR+20; const lx = RC + lr*Math.cos(am), ly = RC + lr*Math.sin(am); const ca = Math.cos(am);
  const lab = el('text',{x:lx.toFixed(1),y:(ly+3).toFixed(1),'text-anchor':ca>0.3?'start':ca<-0.3?'end':'middle','font-size':8.6,fill:'var(--ink-3)'},ring,PH[k][2]);
  const [nx,ny] = p(a0);
  const g = el('g',{},ring);
  const c = el('circle',{cx:nx.toFixed(1),cy:ny.toFixed(1),r:13,fill:'var(--card)',stroke:'var(--line)','stroke-width':1.4},g);
  const t = el('text',{x:nx.toFixed(1),y:(ny+3.5).toFixed(1),'text-anchor':'middle','font-size':10.5,'font-weight':500,fill:'var(--ink)'},g,PH[k][0]);
  ringEls.push({c,t,arc,lab});
}
const ringCenter = el('text',{x:RC,y:RC-4,'text-anchor':'middle','font-size':12,'font-weight':500,fill:'var(--ink)'},ring,'');
const ringSub = el('text',{x:RC,y:RC+12,'text-anchor':'middle','font-size':9,fill:'var(--ink-2)'},ring,'');

/* ================= block diagram ================= */
const blk = $('blk');
el('defs',{},blk).innerHTML = '<marker id="bar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker>';
el('rect',{x:146,y:14,width:440,height:286,rx:12,class:'zone'},blk);
el('text',{x:156,y:27,class:'zl'},blk,'p1 · EVALUATE · every read gated by p1');
el('text',{x:8,y:24,class:'zl'},blk,'STATE · QDI CELLS');
const BLOCKS = [ // id, title, sub (\n = new line), x, y, w, h, sections ('@pN' = lit in phase N)
  ['pc','pc, channel','32 + 2 cells',8,30,108,52,['pccell']],
  ['regs','x1 – x15','480 cells',8,102,108,52,['regcell']],
  ['mem','memory','128 words\n4,096 cells',8,174,108,116,['memcell']],
  ['fetch','fetch','word select, 1 of 128',158,30,128,52,['fetch']],
  ['decode','decode','class rails',300,30,128,52,['decode']],
  ['next','next pc','pc+4, pc+imm, branch',442,30,128,52,['next']],
  ['rf','register read','rs1, rs2: 1 of 16',158,102,128,52,['rf']],
  ['steer','operands','a, b, immediates, op',300,102,128,52,['steer']],
  ['alu','ALU','add, logic, shift, compare',442,102,128,52,['alu']],
  ['ls','load / store','address select, lanes, masks',158,174,270,52,['memory']],
  ['exc','traps','cause',442,174,112,52,['exceptions']],
  ['cap','capture','the 12-word retirement record in latches, held until p9',158,246,412,44,['capture']],
  ['wr','write · p3','selects decoded from the\nrecord; sets or clears pc,\nrd, memory lanes, channel',606,30,146,124,['writes']],
  ['off','offer · p5','the record on 1 of 4\nretirement channels',606,174,146,52,['@p5','@p6']],
  ['ldr','loader port','words in before the run',8,318,108,42,['loader']],
  ['cmp','completion trees','eval_done · cap_done · reads_any · write_done',146,318,440,42,['control']],
  ['seq','sequencer','p0 … p9: ten state gates',606,318,146,42,['@seq']]];
const ARROWS = [ // path, label, lx, ly, from-sections, to-sections
  ['M116 50 H156','pc',120,46,['pccell'],['fetch']],
  ['M116 190 H150 V64 H156','word',120,186,['memcell'],['fetch']],
  ['M286 56 H298','',0,0,['fetch'],['decode']],
  ['M222 82 V100','rs1 rs2',226,95,['fetch'],['rf']],
  ['M116 128 H156','x[rs]',117,124,['regcell'],['rf']],
  ['M286 128 H298','',0,0,['rf'],['steer']],
  ['M364 82 V100','fields',368,95,['decode'],['steer']],
  ['M428 128 H440','',0,0,['steer'],['alu']],
  ['M428 56 H440','',0,0,['decode'],['next']],
  ['M506 102 V84','y',510,96,['alu'],['next']],
  ['M474 154 V164 H380 V172','address',384,162,['alu'],['memory']],
  ['M116 212 H156','word',120,208,['memcell'],['memory']],
  ['M428 200 H440','',0,0,['memory'],['exceptions']],
  ['M570 56 H580 V244','',0,0,['next'],['capture']],
  ['M564 154 V244','',0,0,['alu'],['capture']],
  ['M506 226 V244','cause',476,240,['exceptions'],['capture']],
  ['M293 226 V244','load data',297,239,['memory'],['capture']],
  ['M572 262 H590 V92 H604','',0,0,['capture'],['writes']],
  ['M572 278 H598 V200 H604','',0,0,['capture'],['@p5']],
  ['M679 30 V8 H62 V28','set / clear',360,6,['writes'],['regcell','memcell','pccell']],
  ['M679 226 V244','',0,0,['@p5'],['@p5']],
  ['M586 339 H604','',0,0,['control'],['control']],
  ['M62 318 V292','load',66,308,['loader'],['memcell']]];
const secOf = z => z[0]==='@' ? z : S[z];
const arrowEls = ARROWS.map(([d,l,lx,ly,fr,to])=>{ const p = el('path',{d,class:'ar','marker-end':'url(#bar)'},blk); if(l) el('text',{x:lx,y:ly,class:'al'},blk,l); return {p,fr:fr.map(secOf),to:to.map(secOf)}; });
el('rect',{x:606,y:246,width:146,height:44,rx:8,class:'out'},blk);
el('text',{x:679,y:264,'text-anchor':'middle',class:'bt',style:'font-weight:500;fill:var(--ink-2)'},blk,'board counters');
el('text',{x:679,y:278,'text-anchor':'middle',class:'bsub'},blk,'outside the processor');
const blocks = {};
for(const [id,t,s,x,y,w,h,secs] of BLOCKS){
  const g = el('g',{},blk);
  el('rect',{x,y,width:w,height:h,rx:8,class:'box'},g);
  const glow = el('rect',{x,y,width:w,height:h,rx:8,class:'glow',opacity:0},g);
  el('text',{x:x+9,y:y+16,class:'bt'},g,t);
  s.split('\n').forEach((line,k)=>el('text',{x:x+9,y:y+29+k*12,class:'bsub'},g,line));
  const v = el('text',{x:x+9,y:y+h-9,class:'bv'},g,'');
  if(h<50){ v.setAttribute('x', x+w-9); v.setAttribute('text-anchor','end'); v.setAttribute('y', y+16); }
  blocks[id] = {glow, v, secs:secs.map(secOf)};
}

/* ================= decode helpers (readout) ================= */
const R = ['zero','ra','sp','gp','tp','t0','t1','t2','s0','s1','a0','a1','a2','a3','a4','a5'];
const mnem = s => s.split(' ')[0];
function readsOf(w){ const op=w&127, rs1=(w>>15)&31, rs2=(w>>20)&31;
  if(op===0x33||op===0x23||op===0x63) return R[rs1]+', '+R[rs2];
  if(op===0x13||op===0x03||op===0x67) return R[rs1];
  return 'none'; }
function aluOf(w, rec){ const op=w&127; const [pc,ins,trap,cause,npc,rd,val,addr,rm,wm,rdd,wrd]=rec;
  if(op===0x03||op===0x23) return 'address '+hex(addr,3);
  if(op===0x63) return npc===((pc+4)>>>0) ? 'not taken' : 'taken';
  if(op===0x6f||op===0x67) return 'link '+hex(val);
  return 'y = '+hex(val); }
function lsOf(w, rec){ const op=w&127; const [pc,ins,trap,cause,npc,rd,val,addr,rm,wm,rdd,wrd]=rec;
  if(op===0x03) return `load [${hex(addr,3)}] = ${hex(rdd)}`; if(op===0x23) return `store [${hex(addr,3)}] ← ${hex(wrd)}`; return 'no access'; }
function wrOf(rec){ const [pc,ins,trap,cause,npc,rd,val,addr,rm,wm,rdd,wrd]=rec; const a=[];
  if(rd) a.push(`${R[rd]} ← ${hex(val)}`); if(wm) a.push(`[${hex(addr,3)}] ← ${hex(wrd)}`); a.push(`pc ← ${hex(npc,3)}`); return a.join(' · '); }

/* ================= player ================= */
let prog = 'tinyloop_01', RUN = null, EV = null, T = 1, t = 0, ei = 0, playing = !reduce, speed = 60, last = null, secMax = null, totals = null, done = null, ph = null;
const tau = 10;
function resetSim(){ inten.fill(0); active = []; ei = 0; t = 0; }
function advance(to){ while(ei<EV.length && (EV[ei]>>>18) < to){ const e=EV[ei++]; const i=e&0x1ffff; if(inten[i]<=0.02) active.push(i); inten[i]=1; kind[i]=(e>>>17)&1; } }
function decay(dt){ const f=Math.exp(-dt/tau); const keep=[]; for(const i of active){ inten[i]*=f; if(inten[i]>0.02) keep.push(i); else inten[i]=0; } active=keep; }
function seek(to){ resetSim(); const from=Math.max(0,to-60); while(ei<EV.length&&(EV[ei]>>>18)<from) ei++; for(let k=from;k<to;k++){ decay(1); advance(k+1); } t=to; }
function phaseAt(tt){ let p=0; for(const [pt,k] of RUN.phases){ if(pt<=tt) p=k; else break; } return p; }
function insAt(tt){ let c=0; RUN.ins.forEach((s,k)=>{ if(s.t<=tt) c=k; }); return c; }
function render(){
  if(layer==='fire'){
    for(const p of drawn) buf[p+3]=0; drawn=[];
    for(const i of active){ const a=inten[i]; const base=pix[i]; const r=kind[i]?255:105, g=kind[i]?206:184, b=kind[i]?129:255;
      for(const o of [0,1,W,W+1]){ const p=(base+o)*4; if(buf[p+3]<a*255){ buf[p]=r; buf[p+1]=g; buf[p+2]=b; buf[p+3]=Math.min(255,50+a*205); } drawn.push(p); } }
    ctx.putImageData(img,0,0);
  }
  const p = phaseAt(t), ci = insAt(t), I = RUN.ins[ci];
  ringEls.forEach((r,k)=>{ const on=k===p; r.c.setAttribute('fill', on?'var(--accent-6)':'var(--card)'); r.c.setAttribute('stroke', on?'var(--accent-6)':'var(--line)'); r.t.setAttribute('fill', on?'#fff':'var(--ink)');
    r.arc.style.color = on ? 'var(--accent-6)' : 'var(--ink-3)'; r.lab.setAttribute('fill', on?'var(--accent)':'var(--ink-3)'); });
  ringCenter.textContent = PH[p][0]+' · '+PH[p][1]; ringSub.textContent = 'next: '+PH[p][2];
  insEls.forEach((li,k)=>li.classList.toggle('now',k===ci));
  $('insnote').textContent = t < RUN.ins[0].t ? 'before the first' : `${Math.max(0,Math.round(t-I.t))} gate delays into #${I.k}`;
  $('phtime').textContent = `t = ${Math.round(t)}`;
  $('clock').textContent = `t = ${String(Math.round(t)).padStart(4,' ')} of ${T} gate delays`;
  const ti = Math.min(T-1, Math.max(0, Math.floor(t)));
  const lastPh = (()=>{ let q=-1e9; for(const [pt] of RUN.phases){ if(pt<=t) q=pt; else break; } return q; })();
  const pseudo = z => z==='@seq' ? (t-lastPh<5 ? 1 : 0) : (z===('@p'+p) ? 1 : 0);
  const recent = sec => { if(typeof sec==='string') return pseudo(sec); let s=0; for(let k=Math.max(0,ti-6);k<=ti;k++) s+=RUN.act[k][sec]; return s; };
  for(const id in blocks){ const bl=blocks[id]; let s=0,m=0, ps=false; for(const si of bl.secs){ if(typeof si==='string'){ ps=true; s=Math.max(s,pseudo(si)); } else { s+=recent(si); m+=secMax[si]; } }
    const v = ps ? s : (m ? Math.min(1, s/(m*2.2)) : 0); bl.glow.setAttribute('opacity', (v>0 ? 0.10+0.5*Math.sqrt(v) : 0).toFixed(3)); }
  for(const a of arrowEls){ let on=false; if(a.to.length){ let sd=0; for(const si of a.to) sd+=recent(si); let sf=0; for(const si of a.fr) sf+=recent(si); on = sd>0 && sf>0; }
    a.p.classList.toggle('on', on); if(on) a.p.style.strokeDashoffset = (-t*0.6).toFixed(1); }
  // values: shown once the block has completed for this instruction
  const D = done[ci] || {}; const w = I.insn, rec = I.rec;
  const vis = (sec, txt) => (D[sec] !== undefined && t >= D[sec]) ? txt : '·';
  blocks.fetch.v.textContent = vis(S.fetch, hex(w,8));
  blocks.decode.v.textContent = vis(S.decode, mnem(I.asm));
  blocks.rf.v.textContent = vis(S.rf, readsOf(w));
  blocks.steer.v.textContent = vis(S.steer, I.asm.split(' ').slice(1).join(' '));
  blocks.alu.v.textContent = vis(S.alu, aluOf(w, rec));
  blocks.next.v.textContent = vis(S.next, '→ '+hex(rec[4],3));
  blocks.ls.v.textContent = vis(S.memory, lsOf(w, rec));
  blocks.exc.v.textContent = vis(S.exceptions, rec[2] ? 'cause '+rec[3] : 'none');
  blocks.cap.v.textContent = vis(S.capture, 'record #'+I.k+' held');
  blocks.pc.v.textContent = (p>=4||p===0) && t>=I.t ? hex(rec[4],3) : hex(rec[0],3);
  blocks.wr.v.textContent = (p>=3 && p<=8) ? wrOf(rec) : (p===9||p===0) ? 'done' : '';
  blocks.off.v.textContent = (p>=5 && p<=6) ? 'channel '+(I.k%4) : '';
  blocks.seq.v.textContent = PH[p][0];
  blocks.regs.v.textContent = (p>=3&&p<=9&&rec[5]) ? `${R[rec[5]]} = ${hex(rec[6])}` : '';
  blocks.mem.v.textContent = (p>=3&&p<=9&&rec[9]) ? `[${hex(rec[7],3)}] = ${hex(rec[11])}` : '';
  blocks.cmp.v.textContent = 'waiting for '+PH[p][2];
  $('readout').innerHTML = `<span>#${I.k}</span><span>pc <b>${hex(rec[0],3)}</b></span><span><b>${I.asm}</b></span><span>record: next pc ${hex(rec[4],3)}${rec[5]?`, ${R[rec[5]]} ← ${hex(rec[6])}`:''}${rec[9]?`, [${hex(rec[7],3)}] ← ${hex(rec[11])}`:''}${rec[8]&&(w&127)===3?`, loaded ${hex(rec[10])}`:''}</span><span>channel ${I.k%4}</span>`;
  let rr=0; for(let k=Math.max(0,ti-9);k<=ti;k++) rr+=totals[k]; $('rate').textContent = `${rr} in the last 10`;
  cursor.setAttribute('x1', t/T*720); cursor.setAttribute('x2', t/T*720);
  $('scrub').value = Math.round(t/T*1000);
}
const insBox = $('ins'); let insEls = [];
const cursor = el('line',{y1:0,y2:70,stroke:'var(--accent-6)','stroke-width':2},null);
function buildTrace(){ const s=$('trace'); s.innerHTML='';
  const bins=360, per=T/bins; let mx=1; const v=new Array(bins).fill(0); for(let k=0;k<T;k++) v[Math.min(bins-1,Math.floor(k/per))]+=totals[k];
  for(const x of v) mx=Math.max(mx,x);
  let d='M0 70'; v.forEach((x,i)=>{ d+=` L${((i+.5)*720/bins).toFixed(1)} ${(70-x/mx*62).toFixed(1)}`; }); d+=' L720 70 Z';
  el('path',{d,fill:'var(--accent-6)',opacity:.22,stroke:'var(--accent-6)','stroke-width':1},s);
  RUN.ins.forEach(s0=>{ const x=s0.t/T*720; el('line',{x1:x,x2:x,y1:0,y2:70,stroke:'var(--ink-3)','stroke-dasharray':'2 3'},s); });
  s.appendChild(cursor); }
function computeDone(){ // per instruction: time of the last rise of each section inside its p1 (state cells and writes: inside p3)
  done = RUN.ins.map(()=>({}));
  const p1s = RUN.ins.map(s=>s.t); const ph = RUN.phases;
  const win = []; // [start, p2, p3, p4] per instruction
  RUN.ins.forEach((s,k)=>{ const f = (ph0, from) => { for(const [pt,kk] of ph) if(kk===ph0 && pt>=from) return pt; return T; };
    const p2=f(2,s.t), p3=f(3,s.t), p4=f(4,s.t); win.push([s.t,p2,p3,p4]); });
  const writeSecs = new Set([S.writes,S.regcell,S.memcell,S.pccell]);
  for(let e=0;e<EV.length;e++){ const x=EV[e]; if(!((x>>>17)&1)) continue; const tt=x>>>18, sec=gsec[x&0x1ffff];
    for(let k=0;k<win.length;k++){ const [a,b,c,d2]=win[k]; if(writeSecs.has(sec)){ if(tt>=c&&tt<d2){ done[k][sec]=tt; break; } } else if(tt>=a&&tt<b){ done[k][sec]=tt; break; } } }
}
async function load(p){
  prog = p; RUN = runs.programs[p]; T = RUN.T; EV = await events(p);
  totals = RUN.act.map(r=>r.reduce((a,b)=>a+b,0));
  secMax = SECS.map((_,si)=>{ let m=0; for(const r of RUN.act) m=Math.max(m,r[si]); return m; });
  computeDone();
  insBox.innerHTML = '';
  insEls = RUN.ins.map((s,k)=>{ const li=document.createElement('li'); const nx = k+1<RUN.ins.length ? RUN.ins[k+1].t : null;
    li.innerHTML = `<span>#${s.k}</span><span>${hex(s.pc,3)}</span><span>${s.asm}</span><span class="d">${nx!==null?(nx-s.t)+' gd':''}</span>`; insBox.appendChild(li); return li; });
  document.querySelectorAll('#progs button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.p===p));
  buildTrace(); seek(RUN.ins[0].t + 60); render();
}
[['tinyloop_01','tinyloop'],['sortloop128_01','sort'],['crcloop128_01','crc'],['collatzloop128_01','collatz']].forEach(([p,l])=>{
  const b=document.createElement('button'); b.type='button'; b.textContent=l; b.dataset.p=p; b.onclick=()=>load(p); $('progs').appendChild(b); });
function frame(ts){
  if(last===null) last=ts; const dt=Math.min(0.1,(ts-last)/1000); last=ts;
  if(playing && RUN){ let to=t+dt*speed; if(to>=T){ seek(0); to=dt*speed; }
    const steps=Math.max(1,Math.ceil(to-t)); const sub=(to-t)/steps; for(let k=0;k<steps;k++){ decay(sub); advance(t+sub*(k+1)); } t=to; render(); }
  requestAnimationFrame(frame); }
$('play').onclick=()=>{ playing=!playing; $('play').textContent=playing?'Pause':'Play'; };
$('play').textContent = playing ? 'Pause' : 'Play';
$('speed').oninput=e=>{ speed=+e.target.value; };
$('scrub').oninput=e=>{ seek(Math.round(+e.target.value/1000*T)); render(); };
setLayer('fire');
await load(prog);
requestAnimationFrame(frame);

/* ================= proof logs (verbatim, from proofs.json) ================= */
const PF = await getj('assets/proofs.json');
if(PF){ const pre=$('prooflog'); PF.lines.forEach(([c,l])=>{ const sp=document.createElement('span'); if(c) sp.className=c; sp.textContent=l+'\n'; pre.appendChild(sp); });
  const isa = PF.isa_groups || [];
  $('isanums').innerHTML = isa.map(([n,k])=>`<div><dt>${n}</dt><dd>${fmt(k)}</dd></div>`).join('') + `<div><dt>proved, of</dt><dd>${PF.isa[0]} / ${PF.isa[1]}</dd></div>`;
  if(!PF.loader_proven){ const t=$('ldstmt'); t.querySelector('.st').textContent='RISE PROVEN · FALL RUNNING'; t.querySelector('.st').style.color='var(--ink-3)'; $('ldfall').textContent='running'; } }

/* ================= bars ================= */
function bars(box, rows, max, valf, color){ rows.forEach(r=>{ const d=document.createElement('div'); d.className='bar'; d.tabIndex=0;
  d.innerHTML=`<span class="l">${r.l}${r.s?`<small>${r.s}</small>`:''}</span><span class="track"><span class="fill" style="width:${Math.max(0,r.v/max*100)}%;background:${r.c||color}"></span></span><span class="v">${valf(r)}</span>`;
  box.appendChild(d); bindTip(d, r.t); }); }
bars($('ffbars'), [
  {l:'In the core',s:'106,205 LUTs',v:0,t:'Registers in the core: 0'},
  {l:'Previous counter bit',s:'ripple counters, outside',v:1008,t:'1,008 counter registers clocked by the previous bit of the same counter'},
  {l:'Retirement offers',s:'first bit of each counter',v:701,t:'701 counter registers clocked by the four retirement offers of the processor'},
  {l:'JTAG test clock',s:'JTAG probe and hub',v:369,t:'369 registers of the JTAG source-and-probe and hub, on TCK'},
  {l:'Tied to 0',s:'unused counter bits',v:12,t:'12 counter registers whose clock pin is tied to 0'}], 1100, r=>fmt(r.v), 'var(--accent-6)');
bars($('inbars'), Object.entries(audit.cpu_inputs).map(([k,v])=>({l:k.replace(/\s*\(.*\)/,''),s:k.includes('(')?k.match(/\((.*)\)/)[1]:'',v,t:`${k}: ${fmt(v)} LUT inputs`})), 41000, r=>fmt(r.v), 'var(--warm)');

/* ================= board ================= */
const NAMES={tinyloop_01:['tinyloop','countdown, store and load'],mulloop128_01:['mul','shift-and-add products'],hanoiloop128_01:['hanoi','towers of Hanoi, recursive'],
 sieveloop128_01:['sieve','sieve of Eratosthenes'],sortloop128_01:['sort','insertion sort'],crcloop128_01:['crc','bitwise CRC-32'],listloop128_01:['list','linked-list walk'],collatzloop128_01:['collatz','Collatz trajectories']};
const PERIOD={tinyloop_01:15,mulloop128_01:418,hanoiloop128_01:450,sieveloop128_01:392,sortloop128_01:380,crcloop128_01:811,listloop128_01:576,collatzloop128_01:979};
if(board && board.length){
  const ok = board.reduce((a,b)=>a+b.wins.filter(w=>w.ok==='MATCH').length,0), all = board.reduce((a,b)=>a+b.wins.length,0); $('fact-cs').textContent = `${ok} / ${all}`;
  bars($('mipsbars'), board.map(b=>{ const w=b.wins[1]; return {l:NAMES[b.prog][0],s:NAMES[b.prog][1],v:w.mips,t:`${NAMES[b.prog][0]}: ${w.mips.toFixed(2)} MIPS, ${w.ns.toFixed(1)} ns per instruction`}; }), 11, r=>r.v.toFixed(2), 'var(--accent-6)');
  const bt = document.querySelector('#boardtab tbody');
  board.forEach(b=>{ b.wins.forEach((w,k)=>{ const tr=document.createElement('tr');
    tr.innerHTML=`${k===0?`<td rowspan="${b.wins.length}"><b>${NAMES[b.prog][0]}</b><small>${NAMES[b.prog][1]}</small></td>`:''}<td>${k+1}</td><td class="n">${w.s.toFixed(3)}</td><td class="n">${fmt(w.cum)}</td><td class="n">${w.ns.toFixed(1)}</td><td class="m">${w.cs}</td><td class="m">${w.ref}</td><td>${w.ok==='MATCH'?'<span class="okp">match</span>':'<span class="okp" style="color:var(--bad)">differs</span>'}</td>`; bt.appendChild(tr); }); });
  $('sumok').textContent = `${ok} / ${all} match`;
}
if(session && session.video){ $('vid').src = session.video; if(session.poster) $('vid').poster = session.poster; $('vidr').textContent = session.when || ''; if(session.origin) $('boardorigin').textContent = session.origin; }
else { $('vidfig').hidden = true; }
/* reference records */
const REFS = await getj('assets/refrecs.json');
function showRef(p){ const rows = REFS[p].slice(0,8);
  document.querySelectorAll('#refpick button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.p===p));
  const tb = document.querySelector('#reftab tbody'); tb.innerHTML='';
  rows.forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td class="n">${r.k}</td><td class="n">${r.ch}</td><td class="m">${hex(r.pc,3)}</td><td class="m">${hex(r.insn,8)}</td><td class="m">${r.asm}</td><td class="n m">${hex(r.val)}</td><td class="m">${hex(r.fold,8)}</td><td class="m">${hex(r.cs,8)}</td>`; tb.appendChild(tr); }); }
if(REFS){ ['tinyloop_01','sortloop128_01','crcloop128_01','collatzloop128_01'].forEach(p=>{ const b=document.createElement('button'); b.type='button'; b.dataset.p=p; b.textContent=NAMES[p][0]; b.onclick=()=>showRef(p); $('refpick').appendChild(b); }); showRef('tinyloop_01'); }
/* MAX1000 programs, when measured */
const M1R = await getj('assets/m1k_runs.json');
if(M1R && M1R.programs && board){
  const measured = M1R.programs.some(x=>x.ns);
  const box = $('cmpprog');
  if(measured){ box.innerHTML = '<div class="bars" id="cmpbars2"></div>'; const rows = [];
    board.forEach(b=>{ const n=NAMES[b.prog][0]; const m=M1R.programs.find(x=>x.name===n);
      rows.push({l:n+' · Arria 10',s:'QDI core',v:b.wins[1].ns,c:'var(--accent-6)',t:`Arria 10 ${n}: ${b.wins[1].ns.toFixed(1)} ns per instruction`});
      rows.push({l:n+' · MAX1000',s:(m&&m.ns)?'bundled-data core':((m&&m.why)||'not measured'),v:(m&&m.ns)||0,c:'var(--warm)',t:`MAX1000 ${n}: ${(m&&m.ns)?m.ns.toFixed(1)+' ns per instruction':((m&&m.why)||'not measured')}`}); });
    bars($('cmpbars2'), rows, Math.max(...rows.map(r=>r.v))*1.08, r=>r.v?r.v.toFixed(1):'—', 'var(--accent-6)'); }
  else {
    box.innerHTML = `<p class="lede2">Ported and checked on an ISA model. <b>Board timing pending.</b></p>
      <table class="tight" style="margin-top:8px"><thead><tr><th>Program</th><th class="n">Instructions per pass</th><th>Board</th></tr></thead><tbody>${
      M1R.programs.map(m=>`<tr><td><b>${m.name}</b></td><td class="n">${m.ipi_m}</td><td><span class="okp mutedp">pending</span></td></tr>`).join('')}</tbody></table>`;
  }
  $('cmporigin').textContent = M1R.origin || 'MAX1000 board session';
}

/* ================= MAX1000 ================= */
/* ================= MAX1000 ================= */
const [m1k, m1kEvBuf, m1ks] = await Promise.all([getj('assets/m1k.json'), b64('assets/m1k_ev.b64.txt'), getj('assets/m1k_session.json')]);
if(m1k){
  const MW = 1096, MH = 1770, MC = m1k.cells, MN = MC.length, MM = m1k.meta;
  const dieM = $('dieM'), cvM = dieM.querySelector('canvas'), cxM = cvM.getContext('2d');
  const imM = cxM.createImageData(MW,MH), bM = imM.data;
  const ev32 = new Uint32Array(m1kEvBuf), NE = ev32.length/2;
  const mpix = new Int32Array(MN).fill(-1);
  MC.forEach((c,i)=>{ if(c[0]>=0) mpix[i] = Math.min(MH-3,Math.max(0,Math.floor(c[1])-1))*MW + Math.min(MW-3,Math.max(0,Math.floor(c[0])-1)); });
  const REGN = ['core','bridge','memories','service island','recorder','I/O'];
  const REGC = ['#338ced','#00a888','#9887ef','#e76624','#d28e05','#8ea4b1'];
  const clocked = r => r===3 || r===4;
  const mint = new Float32Array(MN), mkind = new Uint8Array(MN); let mact = [], mdrawn = [], mlayer = 'fire';
  let mt = 0, mei = 0, mplay = !reduce, mspeed = 16, mlast = null; const MT = MM.T, mtau = 900; // ps
  function madv(to){ while(mei<NE && ev32[2*mei] < to){ const x = ev32[2*mei+1]; const i = x>>>1; if(mint[i]<=0.02) mact.push(i); mint[i]=1; mkind[i]=x&1; mei++; } }
  function mdecay(dt){ const f = Math.exp(-dt/mtau); const keep=[]; for(const i of mact){ mint[i]*=f; if(mint[i]>0.02) keep.push(i); else mint[i]=0; } mact=keep; }
  function mseek(to){ mint.fill(0); mact=[]; mei=0; const from=Math.max(0,to-5000); while(mei<NE && ev32[2*mei]<from) mei++; for(let k=from;k<to;k+=200){ mdecay(200); madv(k+200); } mt=to; }
  function square(d, p, c, a){ if(p<0) return; for(const o of [0,1,2,MW,MW+1,MW+2,2*MW,2*MW+1,2*MW+2]){ const q=(p+o)*4; d[q]=c[0]; d[q+1]=c[1]; d[q+2]=c[2]; d[q+3]=a; } }
  function mstatic(kind){
    const im = cxM.createImageData(MW,MH), d = im.data;
    MC.forEach((c,i)=>{ const [x,y,r,k,cl]=c; if(mpix[i]<0) return;
      if(kind==='regions') square(d, mpix[i], rgb(REGC[r]), 235);
      else { let col = null, a = 230;
        if(k===2||k===3||k===1){ col = cl===2 ? '#ff8a65' : cl===3 ? '#ffd166' : '#2fd1a8'; }
        else if(k===0){ col = '#3a6ea5'; a = 150; }
        if(col) square(d, mpix[i], rgb(col), a); } });
    cxM.putImageData(im,0,0);
    if(kind==='clocks'){ cxM.lineWidth=1.5; MC.forEach((c,i)=>{ if(c[3]===3 && c[0]>=0){ cxM.beginPath(); cxM.rect(c[0]-12,c[1]-12,24,24); cxM.strokeStyle = c[4]===3 ? '#ffd166' : '#2fd1a8'; cxM.stroke(); } }); }
  }
  const S0 = MM.summary.cells_by_region_kind, ST = MM.summary.state;
  function msetLayer(l){
    mlayer = l; document.querySelectorAll('#layersM button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.l===l));
    const lg=$('legendM'), nt=$('noteM');
    if(l==='fire'){ lg.innerHTML='<span><i style="background:var(--rise)"></i>core, bridge: rises</span><span><i style="background:var(--fall)"></i>falls</span><span><i style="background:#ff8a65"></i>clocked islands</span>';
      nt.innerHTML = `Ten <b>add</b>s, ${(MM.period_ps/1000).toFixed(1)} ns apart (fast corner). Orange: the clocked islands.`;
      cxM.clearRect(0,0,MW,MH); bM.fill(0); mdrawn=[]; }
    else if(l==='regions'){ lg.innerHTML = REGN.slice(0,5).map((n,i)=>`<span><i style="background:${REGC[i]}"></i>${n}</span>`).join('');
      nt.innerHTML = 'Core and bridge: no clock. UART island and recorder: clocked.'; mstatic('regions'); }
    else { lg.innerHTML = '<span><i style="background:#2fd1a8"></i>latch or register on a local strobe</span><span><i style="background:#ff8a65"></i>register on the 12 MHz oscillator</span><span><i style="background:#ffd166"></i>register or RAM on the PLL</span><span><i style="background:#3a6ea5"></i>LUT</span><span><i class="ring" style="border-radius:2px;border-color:#2fd1a8"></i>RAM block</span>';
      nt.innerHTML = `Core: <b>${fmt(ST.core['latch-as-lut'].local)} latches, all on its own strobes</b>. Oscillator and PLL: only the UART island and the recorder.`; mstatic('clocks'); }
  }
  document.querySelectorAll('#layersM button').forEach(b=>b.onclick=()=>{ msetLayer(b.dataset.l); if(b.dataset.l==='fire') mrender(); });
  $('rawM').onclick=()=>{ const on=dieM.classList.toggle('raw'); $('rawM').setAttribute('aria-pressed',on); };
  // pipeline diagram
  const bk = $('blkM');
  el('defs',{},bk).innerHTML = '<marker id="barM" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker>';
  el('rect',{x:8,y:12,width:600,height:176,rx:12,class:'zone'},bk); el('text',{x:18,y:26,class:'zl'},bk,'CORE · NO CLOCK · BUNDLED DATA');
  const MST = [['fetch','fetch','instruction RAM read',20,40,104],['decode','IF bank','decode, register read',140,40,104],['execute','EX bank','ALU, branch',260,40,104],['memory','data memory','via the bridge',380,40,104],['writeback','WB bank','result',500,40,96]];
  const mblocks = {};
  MST.forEach(([id,t,s,x,y,w])=>{ const g=el('g',{},bk); el('rect',{x,y,width:w,height:56,rx:8,class:'box'},g); const glow=el('rect',{x,y,width:w,height:56,rx:8,class:'glow',opacity:0},g);
    el('text',{x:x+9,y:y+18,class:'bt'},g,t); el('text',{x:x+9,y:y+32,class:'bsub'},g,s); const v=el('text',{x:x+9,y:y+48,class:'bv'},g,''); mblocks[id]={glow,v}; });
  for(let k=0;k<4;k++){ const x=MST[k][3]+MST[k][5]; el('path',{d:`M${x} 68 H${x+14}`,class:'ar','marker-end':'url(#barM)'},bk); el('text',{x:x-2,y:110,class:'al'},bk,k<3?'delay':''); }
  el('rect',{x:20,y:122,width:576,height:52,rx:8,class:'box'},bk);
  const rfGlow = el('rect',{x:20,y:122,width:576,height:52,rx:8,class:'glow',opacity:0},bk);
  el('text',{x:29,y:140,class:'bt'},bk,'register file and commit'); el('text',{x:29,y:154,class:'bsub'},bk,'architectural latches, written when the WB bank commits');
  const rfV = el('text',{x:29,y:168,class:'bv'},bk,'');
  el('path',{d:'M548 96 V120',class:'ar','marker-end':'url(#barM)'},bk); el('path',{d:'M192 122 V98',class:'ar','marker-end':'url(#barM)'},bk);
  el('text',{x:126,y:116,class:'al'},bk,'operands');
  const clk = (x,y,w,t,s,col)=>{ const g=el('g',{},bk); el('rect',{x,y,width:w,height:52,rx:8,class:'box',style:`stroke:${col}`},g); el('text',{x:x+9,y:y+18,class:'bt'},g,t); el('text',{x:x+9,y:y+32,class:'bsub'},g,s); return el('text',{x:x+9,y:y+46,class:'bv',style:`fill:${col}`},g,''); };
  const svcV = clk(624,40,128,'UART island','12 MHz, gated','var(--warm)');
  const recV = clk(624,122,128,'recorder','160 MHz PLL','#d28e05');
  el('text',{x:624,y:30,class:'zl'},bk,'CLOCKED ISLANDS');
  el('path',{d:'M624 66 H612',class:'out'},bk); el('path',{d:'M624 148 H612',class:'out'},bk);
  el('text',{x:20,y:214,class:'al'},bk,'A bank latches when its request has crossed a matched delay line. The clocks stay outside the core.');
  const tickM = el('g',{},bk);
  // stage state at time t from edges
  function level(edges, tt, init){ let v=init; for(const [t0,x] of edges){ if(t0<=tt) v=x; else break; } return v; }
  const init = {}; for(const k in MM.stages){ const e=MM.stages[k]; init[k] = e.length ? 1-e[0][1] : 0; }
  const ret = MM.retired;
  // trace
  function buildTraceM(){ const s=$('traceM'); s.innerHTML=''; const bins=274, per=MT/bins, a=new Array(bins).fill(0), c=new Array(bins).fill(0);
    for(let e=0;e<NE;e++){ const b=Math.min(bins-1,Math.floor(ev32[2*e]/per)); const r=MC[ev32[2*e+1]>>>1][2]; if(clocked(r)) c[b]++; else a[b]++; }
    const mx = Math.max(1,...a,...c); const path = (v,y0) => { let d=`M0 ${y0}`; v.forEach((x,i)=>{ d+=` L${((i+.5)*720/bins).toFixed(1)} ${(y0-x/mx*40).toFixed(1)}`; }); return d+` L720 ${y0} Z`; };
    el('path',{d:path(a,46),fill:'var(--accent-6)',opacity:.3,stroke:'var(--accent-6)','stroke-width':1},s);
    el('path',{d:path(c,94),fill:'var(--warm)',opacity:.3,stroke:'var(--warm)','stroke-width':1},s);
    ret.forEach(r=>{ const x=r.t/MT*720; el('line',{x1:x,x2:x,y1:0,y2:50,stroke:'var(--ink)','stroke-width':1.4},s); });
    (MM.clocks.CLK12M_pin_rising_ps||[]).forEach(t0=>{ const x=t0/MT*720; el('line',{x1:x,x2:x,y1:50,y2:96,stroke:'var(--warm)','stroke-width':2},s); });
    s.appendChild(curM); }
  const curM = el('line',{y1:0,y2:96,stroke:'var(--accent-6)','stroke-width':2},null);
  buildTraceM();
  function mrender(){
    if(mlayer==='fire'){ for(const p of mdrawn) bM[p+3]=0; mdrawn=[];
      for(const i of mact){ const p0 = mpix[i]; if(p0<0) continue; const a=mint[i], ck=clocked(MC[i][2]);
        const col = ck ? [255,138,101] : mkind[i] ? [255,206,129] : [105,184,255];
        for(const o of [0,1,2,MW,MW+1,MW+2,2*MW,2*MW+1,2*MW+2]){ const q=(p0+o)*4; if(bM[q+3]<a*255){ bM[q]=col[0]; bM[q+1]=col[1]; bM[q+2]=col[2]; bM[q+3]=Math.min(255,60+a*195); } mdrawn.push(q); } }
      cxM.putImageData(imM,0,0); }
    for(const [id] of MST){ const v = level(MM.stages[id]||[], mt, init[id]||0); mblocks[id].glow.setAttribute('opacity', v ? 0.42 : 0); }
    const cm = level(MM.stages.commit||[], mt, init.commit||0); rfGlow.setAttribute('opacity', cm ? 0.42 : 0);
    let k=-1; ret.forEach((r,j)=>{ if(r.t<=mt) k=j; });
    rfV.textContent = k>=0 ? `commit ${k+1} of ${ret.length}: ${ret[k].asm} at pc ${ret[k].pc.replace(/^0x0*/,'')}, a0 = ${ret[k].a0}` : 'waiting for the first commit';
    mblocks.memory.v.textContent = 'idle';
    const ck = (MM.clocks.CLK12M_pin_rising_ps||[]).filter(x=>x<=mt).length;
    svcV.textContent = `12 MHz edges: ${ck}`; recV.textContent = `${MM.clocks.pll_clk0_rising} edges in window`;
    $('readoutM').innerHTML = `<span>t = <b>${(mt/1000).toFixed(2)} ns</b></span><span>retired <b>${k+1}</b> of ${ret.length}</span><span>instruction <b>${ret[0].asm}</b></span>`;
    $('clockM').textContent = `t = ${(mt/1000).toFixed(1)} of ${(MT/1000).toFixed(1)} ns`;
    curM.setAttribute('x1', mt/MT*720); curM.setAttribute('x2', mt/MT*720); $('scrubM').value = Math.round(mt/MT*1000);
    $('rateM').textContent = `${fmt(NE)} events, ${fmt(MM.counts.cells_toggling)} cells`;
  }
  function mframe(ts){ if(mlast===null) mlast=ts; const dt=Math.min(0.1,(ts-mlast)/1000); mlast=ts;
    if(mplay){ let to = mt + dt*mspeed*1000; if(to>=MT){ mseek(0); to=0; } const steps=Math.max(1,Math.ceil((to-mt)/150)); const sub=(to-mt)/steps; for(let k=0;k<steps;k++){ mdecay(sub); madv(mt+sub*(k+1)); } mt=to; mrender(); }
    requestAnimationFrame(mframe); }
  $('playM').onclick=()=>{ mplay=!mplay; $('playM').textContent=mplay?'Pause':'Play'; }; $('playM').textContent = mplay?'Pause':'Play';
  $('speedM').oninput=e=>{ mspeed=+e.target.value; };
  $('scrubM').oninput=e=>{ mseek(Math.round(+e.target.value/1000*MT)); mrender(); };
  msetLayer('fire'); mseek(0); mrender(); requestAnimationFrame(mframe);
  // globals table
  const GN = {service:'UART island',bridge:'bridge',core:'core',recorder:'recorder','-':'PLL',other:'memories'};
  const GDESC = {GCLK4:'12 MHz oscillator',GCLK3:'160 MHz PLL'};
  const gt = document.querySelector('#globM tbody');
  const order = ['GCLK9','GCLK6','GCLK5','GCLK2','GCLK0','GCLK1','GCLK8','GCLK7','GCLK4','GCLK3'];
  MM.summary.globals.slice().sort((a,b)=>order.indexOf(a.global_line)-order.indexOf(b.global_line)).forEach(g=>{
    const tr=document.createElement('tr'); const src = GDESC[g.global_line] || `${GN[g.source_region]||g.source_region} strobe`;
    const loads = Object.entries(g.load_regions).map(([r,n])=>`${GN[r]||r} ${n}`).join(', ');
    const agg = {}; for(const [k,n] of Object.entries(g.load_pins_by_kind_port)){ const lab = k==='register.clk'?'register clocks':/^ram\.clk/.test(k)?'RAM clocks':/^latch-as-lut/.test(k)?'latch gate inputs':/^register\./.test(k)?'register data inputs':/^lut\./.test(k)?'LUT inputs':k; agg[lab]=(agg[lab]||0)+n; }
    const pins = Object.entries(agg).map(([k,n])=>`${fmt(n)} ${k}`).join(', ');
    tr.innerHTML = `<td class="m">${g.global_line}</td><td>${src}${g.source_class!=='local'?' <span class="okp warmp">clock</span>':''}</td><td class="n">${g.fanout_pins}</td><td>${loads}</td>`; gt.appendChild(tr); });
  // board comparison
  if(m1ks){ const p = m1ks.profile.find(x=>x.class==='add') || m1ks.profile[0];
    // terminal replay at the recorded timestamps
    const term = $('termM'); const lines = [];
    m1ks.steps.forEach(([t,s])=>lines.push([t, s.startsWith('ZS:END')?'<span class="ok">'+s+'</span>':s.startsWith('Info')?'<span class="dim">'+s+'</span>':'$ '+s]));
    m1ks.uart.forEach(([t,s])=>lines.push([t, s]));
    lines.sort((a,b)=>a[0]-b[0]);
    $('termcapM').innerHTML = `Same bitstream, ${m1ks.started_utc.slice(0,10)}. Ends with PASS.`;
    let li = 0, t0 = null, vis = false;
    const io = new IntersectionObserver(es=>{ vis = es.some(e=>e.isIntersecting); }, {threshold:0.2}); io.observe(term);
    function tick(ts){ if(vis && li>=0){ if(t0===null) t0 = ts - lines[0][0]; const now = ts - t0; let add='';
        while(li<lines.length && lines[li][0] <= now){ add += lines[li][1] + '\n'; li++; }
        if(add){ term.insertAdjacentHTML('beforeend', add); term.scrollTop = term.scrollHeight; }
        if(li===lines.length){ li = -1; setTimeout(()=>{ term.innerHTML=''; li=0; t0=null; }, 4000); } }
      else if(!vis && t0!==null && li>=0){ t0 = null; li = 0; term.innerHTML=''; }
      requestAnimationFrame(tick); }
    if(reduce){ term.innerHTML = lines.map(x=>x[1]).join('\n'); } else requestAnimationFrame(tick);
  }
}


/* ================= MAX1000 board recorder waveform ================= */
const WV = await getj('assets/m1k_wave.json');
if(WV){ const sv=$('waveM'); const X0=170, X1=885, Tn=(WV.t1-WV.t0)*WV.sample_ns; const xs=t=>X0+(t/Tn)*(X1-X0);
  const LAB={fetch:'fetch',decode:'decode bank',execute:'execute bank',memory:'memory',writeback:'writeback bank',svc_clk_active:'UART island clock',svc_clk_enable:'service clock enabled',mmio_request:'I/O request',mmio_response:'I/O response'};
  const order=['fetch','decode','execute','memory','writeback','svc_clk_active'];
  for(let k=0;k<=10;k++){ const x=X0+k*(X1-X0)/10; el('line',{x1:x,x2:x,y1:8,y2:222,stroke:'var(--line)','stroke-width':1},sv); el('text',{x,y:240,'text-anchor':'middle',class:'al'},sv,(k*Tn/10).toFixed(0)+(k===10?' ns':'')); }
  order.forEach((nm,r)=>{ const sg=WV.signals.find(z=>z.name===nm); if(!sg) return; const y0=34+r*34, hi=y0-16;
    el('text',{x:8,y:y0-3,style:'font:12px var(--body);fill:var(--ink)'},sv,LAB[nm]);
    let v=sg.init, d=`M${X0} ${v?hi:y0}`; for(const [t,nv] of sg.edges){ if(t<=0){ v=nv; d=`M${X0} ${v?hi:y0}`; continue; } const x=xs(t).toFixed(1); d+=` H${x} V${nv?hi:y0}`; v=nv; } d+=` H${X1}`;
    el('path',{d,fill:'none',stroke: nm.startsWith('svc')?'var(--warm)':'var(--accent-6)','stroke-width':1.6},sv); });
  const fr = WV.signals.find(z=>z.name==='fetch').edges.filter(e=>e[1]===1 && e[0]>0).length;
  $('wavecap').innerHTML = `${fr} fetches in 1 µs, no clock in the core.`;
}

/* ================= RV64 mesh ================= */
(function(){ const sv=$('mesh'); const NODES=['fetch, I-cache','decode, rename','dispatch, issue','reorder buffer, recovery','integer ALU 0','ALU 1, branch','multiply, divide','floating point','vector lane 0','vector lane 1','vector lane 2','vector lane 3','vector permute','load-store 0','load-store 1, MMU','service, debug'];
  const C=['#338ced','#338ced','#338ced','#338ced','#00a888','#00a888','#00a888','#d28e05','#9887ef','#9887ef','#9887ef','#9887ef','#9887ef','#e24d8b','#e24d8b','#8ea4b1'];
  const X=i=>30+(i%4)*125, Y=i=>20+Math.floor(i/4)*110, w=100, h=70;
  for(let i=0;i<16;i++){ const x=X(i)+w/2, y=Y(i)+h/2; if(i%4<3) el('line',{x1:X(i)+w,x2:X(i+1),y1:y-6,y2:y-6,class:'ar'},sv), el('line',{x1:X(i)+w,x2:X(i+1),y1:y+6,y2:y+6,class:'ar'},sv);
    if(i<12) el('line',{x1:x-6,x2:x-6,y1:Y(i)+h,y2:Y(i+4),class:'ar'},sv), el('line',{x1:x+6,x2:x+6,y1:Y(i)+h,y2:Y(i+4),class:'ar'},sv); }
  NODES.forEach((n,i)=>{ const g=el('g',{},sv); el('rect',{x:X(i),y:Y(i),width:w,height:h,rx:9,class:'box'},g); el('rect',{x:X(i),y:Y(i),width:5,height:h,rx:2,fill:C[i]},g);
    el('text',{x:X(i)+12,y:Y(i)+18,class:'bsub',style:'font-family:var(--mono)'},g,'node '+i.toString(16));
    const parts=n.split(', '); parts.forEach((t,k)=>el('text',{x:X(i)+12,y:Y(i)+36+k*14,class:'bt',style:'font-size:11.5px'},g,t+(k<parts.length-1?',':''))); });
  el('text',{x:30,y:462,class:'al'},sv,'each node: a router with five outputs (four neighbours and its unit) and credit-based links');
})();
})();
