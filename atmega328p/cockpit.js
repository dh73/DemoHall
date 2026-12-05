import {openLab} from './lab-engine.js';

const el=id=>document.getElementById(id);
const text=(id,value)=>{const node=el(id),str=String(value);if(node.textContent!==str)node.textContent=str;};
const hex=(value,width=2)=>Number.isInteger(value)?'0x'+value.toString(16).toUpperCase().padStart(width,'0'):'—';
const dec=new Intl.NumberFormat('en-US');
const fmt=n=>dec.format(n);
const ctx=el('lcd').getContext('2d',{alpha:false});
const ns='http://www.w3.org/2000/svg';
function node(tag,cls=''){const n=document.createElement(tag);if(cls)n.className=cls;return n;}
function svgElement(tag,attrs){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
function cells(parent,labels,cls){return labels.map(label=>{const box=node('div',cls),name=node('span'),value=node('b');name.textContent=label;value.textContent='—';box.append(name,value);parent.append(box);return {box,value};});}
function tableRow(parent,num){const row=node('tr');const cells=Array.from({length:num},()=>node('td'));row.append(...cells);parent.append(row);return cells;}
function tableValues(cells,values){cells.forEach((c,i)=>{const s=String(values[i]);if(c.textContent!==s)c.textContent=s;});}
const gprs=cells(el('regs'),Array.from({length:32},(_,i)=>'R'+i),'reg');
const flags=cells(el('flags'),[...'ITHSVNZC'],'flag');
const lanes=cells(el('lanes'),['7','6','5','4','3','2','1','0'],'lane');
const history=Array.from({length:8},()=>tableRow(el('history'),4));
const ports=['B','C','D'].map(()=>tableRow(el('gpio'),4));
const phases=Array.from(el('phase').children);
const inputs=Array.from(document.querySelectorAll('[data-pin]'));
const transport=['play','clock','instruction','edge','frame-step','reset'];
let lab,capture,capturePromise,mode='live',action='paused',scheduled=false,stillBoot=false,renderAt=0,selectedWindow=0,selectedSample=0,held=0,orbit=false,twilight=false,snapshot,previous,epoch=0;
const t=(a,b)=>{if(a.textContent!==b)a.textContent=b;};
function busScope(s){
  const history=s.signalHistory.slice().reverse(), points=el('scope-traces');
  points.replaceChildren();
  if(!history.length){text('scope-range','—');return;}
  const a=history[0].cycle,b=history.at(-1).cycle;
  const x=v=>a===b?230:46+((v-a)/(b-a))*367;
  for(const [key,row] of [['wr',0],['dc',1]]){
    const y=v=>24+23*row-11*v;
    const line=[];
    history.forEach((h,i)=>{if(i)line.push([x(h.cycle),y(history[i-1][key])]);line.push([x(h.cycle),y(h[key])]);});
    points.append(svgElement('polyline',{points:line.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' '),class:key}));
    for(const h of history)points.append(svgElement('circle',{cx:x(h.cycle),cy:y(h[key]),r:1.6,class:key}));
  }
  text('scope-range',fmt(a)+' – '+fmt(b)+' CLK');
}
function memory(){
  if(!lab||!snapshot)return;
  const value=el('address').value.trim(),space=el('space').value;
  const address=/^[\da-f]{1,4}$/i.test(value)?parseInt(value,16):NaN;
  const bytes=(mode==='rtl'?snapshot:lab).read(space,address,32);
  if(!bytes.length){text('dump',space==='sram'?'0x0100 – 0x08FF':'0x0000 – 0x7FFF');return;}
  const out=[];
  for(let i=0;i<bytes.length;i+=8)out.push(hex(address+i,4)+'   '+Array.from(bytes.slice(i,i+8),b=>hex(b).slice(2)).join(' '));
  text('dump',out.join('\n'));
}
function render(){
  if(!lab||mode==='rtl'&&!capture)return;
  const s=mode==='live'?lab.snapshot():capture.windows[selectedWindow].samples[selectedSample];
  snapshot=s;
  ctx.putImageData(new ImageData(s.rgba,112,72),0,0);
  text('cycles',fmt(s.cycles));text('retired',fmt(s.retired));text('writes',fmt(s.writes));
  text('time',s.cycles<80000?(s.cycles/80).toFixed(2)+' µs':(s.cycles/80000).toFixed(2)+' ms');
  text('frame','FRAME '+String(s.frames).padStart(4,'0'));text('asm',s.active===false?'Pipeline refill':s.asm);
  text('pc',s.active===false?'—':hex(s.pc,4));text('wpc',s.active===false?'—':hex(s.wordPc,4));
  text('opcode',s.active===false?'—':hex(s.opcode,4));text('sp',hex(s.sp,4));text('sreg',hex(s.sreg));
  for(const id of ['x','y','z'])text(id,hex(s[id],4));
  for(let i=0;i<32;i++){
    t(gprs[i].value,hex(s.regs[i]).slice(2));
    if(!previous||previous.cycles!==s.cycles)gprs[i].box.classList.toggle('change',!!previous&&previous.regs[i]!==s.regs[i]);
  }
  for(let i=0;i<8;i++){
    const bit=(s.sreg>>(7-i))&1;
    t(flags[i].value,String(bit));flags[i].box.classList.toggle('on',!!bit);
    const wire=(s.bus.data>>(7-i))&1;
    t(lanes[i].value,s.bus.driven?String(wire):'·');lanes[i].box.classList.toggle('on',s.bus.driven&&!!wire);
  }
  text('wr',s.bus.driven?s.bus.wr:'—');text('dc',s.bus.driven?s.bus.dc:'—');text('port-data',s.bus.driven?hex(s.bus.data):'—');text('last-byte',hex(s.bus.last?.data));
  text('last-type',s.bus.last?(s.bus.last.dc?'LAST / DATA':'LAST / COMMAND'):'GPIO');
  const rtl=mode==='rtl';
  text('stage-label',rtl?'Fetch PC':'Retired PC');text('stage-value',rtl?(s.fetch?hex(s.fetchPc,4):'idle'):hex(s.history[0]?.pc,4));
  text('stage2-label',rtl?'Raw PC':'Retired opcode');text('stage2-value',rtl?hex(s.rawPc,4):hex(s.history[0]?.opcode,4));
  const phase=rtl?(s.active?Math.max(1,s.phase):0):s.phase;
  phases.forEach((n,i)=>n.classList.toggle('active',i<phase));
  el('phase').title=rtl?(s.active?'Execution cycle '+phase:'Refill'):(s.inFlight?'Guest clock '+s.phase+' of '+s.phaseTotal:'Instruction boundary');
  text('op-label',rtl?'Execute stage':s.inFlight?'Executing · '+s.phase+'/'+s.phaseTotal+' CLK':'Next instruction');
  s.history.slice(0,8).forEach((r,i)=>tableValues(history[i],[fmt(r.cycle),hex(r.pc,4),hex(r.opcode,4),r.asm]));
  for(let i=s.history.length;i<8;i++)tableValues(history[i],['—','—','—','—']);
  ['B','C','D'].forEach((k,i)=>{const p=s.ports[k];tableValues(ports[i],[k,hex(p.pin),hex(p.ddr),hex(p.port)]);});
  busScope(s);memory();
  if(rtl){
    const samples=capture.windows[selectedWindow].samples;
    el('sample').value=selectedSample;
    text('sample-count',(selectedSample+1)+' / '+samples.length);
    el('rtl-prev').disabled=selectedSample===0;el('rtl-next').disabled=selectedSample===samples.length-1;
  }
  previous=s;
}
function showAction(a){
  if(stillBoot){stillBoot=false;el('loading').hidden=true;}
  action=a;
  const rtl=mode==='rtl';
  const label=rtl?'Recorded':({run:'Running',frame:'Seeking frame',lcd:'Seeking write',paused:'Paused'})[a];
  text('state',label);text('play',a==='paused'?'Run':'Pause');el('status-dot').classList.toggle('on',a!=='paused'&&!rtl);
  if(!rtl&&a!=='paused'&&!scheduled){scheduled=true;requestAnimationFrame(advance);}
}
function advance(){
  scheduled=false;
  if(!lab||mode!=='live'||action==='paused')return;
  const deadline=performance.now()+9;
  do{if(lab.runSlice(action,40000)){showAction('paused');render();return;}}while(performance.now()<deadline);
  if(!stillBoot&&performance.now()-renderAt>=65){render();renderAt=performance.now();}
  scheduled=true;requestAnimationFrame(advance);
}
function drawInputs(){
  if(lab)lab.inputs(held|(orbit?16:0)|(twilight?32:0));
  for(const b of inputs)b.classList.toggle('held',!!(held&(1<<Number(b.dataset.pin))));
  el('freeze').setAttribute('aria-pressed',orbit);el('palette').setAttribute('aria-pressed',twilight);
  if(action==='paused'&&mode==='live')render();
}
function selectWindow(i,sample=0){
  selectedWindow=i;const w=capture.windows[i];
  selectedSample=Math.max(0,Math.min(w.samples.length-1,sample));el('window').value=i;el('sample').max=w.samples.length-1;
  previous=null;render();
}
async function switchSource(next){
  if(!lab||next===mode)return;
  const request=++epoch;
  held=0;drawInputs();mode=next;previous=null;
  el('mode-live').setAttribute('aria-pressed',next==='live');el('mode-rtl').setAttribute('aria-pressed',next==='rtl');
  const rtl=next==='rtl';showAction('paused');
  for(const id of ['transport','steer'])el(id).hidden=rtl;
  for(const id of ['capture-transport','capture-nav'])el(id).hidden=!rtl;
  text('source-name',rtl?'Recorded clocks':'Live execution');text('scope-source',rtl?'Clock samples':'Retirement samples');text('memory-state',rtl?'CAPTURE':'LIVE');
  if(!rtl){el('loading').hidden=true;render();return;}
  if(capture){render();return;}
  el('loading').hidden=false;text('loading','Loading capture…');
  try{
    capturePromise??=lab.capture();
    const data=await capturePromise;
    if(request!==epoch)return;
    capture=data;
    capture.windows.forEach((win,i)=>{const o=node('option');o.value=i;o.textContent=win.name+' · '+fmt(win.start);el('window').append(o);});
    const last=capture.windows.length-1,n=capture.windows[last].samples.findIndex(s=>s.frames>=1);
    el('loading').hidden=true;selectWindow(last,n<0?0:n);
  }catch{capturePromise=null;if(request===epoch)text('loading','Capture unavailable. Reload to retry.');}
}
el('mode-live').onclick=()=>switchSource('live');el('mode-rtl').onclick=()=>switchSource('rtl');
el('window').onchange=()=>selectWindow(Number(el('window').value));
el('sample').oninput=()=>{selectedSample=Number(el('sample').value);render();};
el('rtl-prev').onclick=()=>{selectedSample--;render();};el('rtl-next').onclick=()=>{selectedSample++;render();};
el('play').onclick=()=>{showAction(action==='paused'?'run':'paused');render();};
for(const [id,type] of [['edge','lcd'],['frame-step','frame']])el(id).onclick=()=>showAction(type);
el('clock').onclick=()=>{showAction('paused');lab.stepClock();render();};
el('instruction').onclick=()=>{showAction('paused');lab.stepInstruction();render();};
el('reset').onclick=()=>{showAction('paused');lab.reset();previous=null;held=0;orbit=false;twilight=false;drawInputs();};
el('space').onchange=()=>{el('address').value=el('space').value==='flash'?'0000':'0100';memory();};el('address').oninput=memory;
el('freeze').onclick=()=>{orbit=!orbit;drawInputs();};el('palette').onclick=()=>{twilight=!twilight;drawInputs();};
for(const b of inputs){
  const mask=1<<Number(b.dataset.pin);
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held|=mask;drawInputs();};
  b.onlostpointercapture=()=>{held&=~mask;drawInputs();};
  b.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();held|=mask;drawInputs();}};
  b.onkeyup=e=>{if([' ','Enter'].includes(e.key)){held&=~mask;drawInputs();}};
}
const arrows={ArrowLeft:1,ArrowRight:2,ArrowUp:4,ArrowDown:8};
window.addEventListener('keydown',e=>{
  if(!lab||mode!=='live'||!arrows[e.key]||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  e.preventDefault();held|=arrows[e.key];drawInputs();
});
window.addEventListener('keyup',e=>{if(arrows[e.key]&&mode==='live'){held&=~arrows[e.key];drawInputs();}});
window.addEventListener('blur',()=>{if(held){held=0;drawInputs();}});
try{
  lab=await openLab();el('loading').hidden=true;
  for(const id of transport)el(id).disabled=false;
  showAction('paused');render();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    showAction('frame');stillBoot=true;text('loading','Rendering frame…');el('loading').hidden=false;
  }else showAction('run');
}catch{text('loading','Firmware unavailable. Reload to retry.');text('state','Offline');}
