import {Machine, WIDTH, HEIGHT} from './live/machine.js';

const HISTORY = 12;
const addr = name => new URL(name, import.meta.url);
async function resource(path, type) {
  const response = await fetch(addr(path));
  if (!response.ok) throw Error(path + ' (HTTP ' + response.status + ')');
  return type === 'json' ? response.json() : response.arrayBuffer();
}
export async function openLab() {
  const [image, labels] = await Promise.all([resource('firmware/scene.bin'),resource('live/disassembly.json','json')]);
  return new Lab(new Uint8Array(image),labels);
}

function memorySlice(bytes,low,address,count) {
  if (!Number.isInteger(address) || address < low || address - low >= bytes.length ||
      !Number.isInteger(count) || count < 0) return new Uint8Array();
  return bytes.slice(address - low,address - low + count);
}

function pointers(regs) {
  return {x:regs[26]|(regs[27]<<8), y:regs[28]|(regs[29]<<8), z:regs[30]|(regs[31]<<8)};
}
function edge(cycle,pc,dc,data) { return {cycle,pc,dc,data}; }
function port(pin,ddr,output,pad=pin) {return {pin,ddr,port:output,pad};}
function panelSignals(wr,dc,data,driven,edges) {return {wr,dc,data,driven,last:edges[0]??null};}

export class Lab {
  constructor(image,labels) {
    this.image=image;
    this.labels=labels;
    this.reset();
  }
  reset() {
    this.machine=new Machine(this.image);
    this.pending=null;
    this.busEdges=[];
    this.pcs=new Uint16Array(HISTORY);
    this.clocks=new Float64Array(HISTORY);
    this.levels=new Uint8Array(HISTORY);
    this.bytes=new Uint8Array(HISTORY);
    this.historyCount=0;
    this.historyNext=0;
  }
  inputs(mask) {this.machine.inputs(mask&63);}
  recordInstruction() {
    const m=this.machine;
    const writes=m.writes;
    m.step();
    const cpu=m.cpu;
    const i=this.historyNext;
    this.pcs[i]=m.lastPC;
    this.clocks[i]=cpu.cycles;
    this.levels[i]=cpu.data[0x23]&3;
    this.bytes[i]=cpu.data[0x29];
    this.historyNext=(i+1)%HISTORY;
    if (this.historyCount<HISTORY) this.historyCount++;
    if (m.writes!==writes) {
      const b=m.lastWrite;
      this.busEdges.unshift(edge(b.cycle,2*b.pc,b.dc,b.data));
      if(this.busEdges.length>HISTORY)this.busEdges.pop();
    }
  }
  stepInstruction() {
    if(this.pending) this.pending=null;
    else this.recordInstruction();
  }
  stepClock() {
    if(!this.pending) {
      // The ISA engine commits atomically. On interior guest clocks expose
      // the preceding architectural state and defer its results until retirement.
      const before=this.snapshot();
      before.rgba=before.rgba.slice();
      const sram=this.machine.cpu.data.slice(0x100);
      this.recordInstruction();
      const cost=this.machine.cpu.cycles-before.cycles;
      if(cost===1)return;
      this.pending={before,sram,elapsed:0,cost};
    }
    if(++this.pending.elapsed===this.pending.cost)this.pending=null;
  }
  runSlice(mode='run',budget=60000) {
    if(!['run','frame','lcd'].includes(mode))throw Error('Unknown advance mode');
    const {writes,frames}=this.pending?.before??this.machine;
    for(let i=0;i<budget;i++) {
      this.stepInstruction();
      if((mode==='lcd'&&this.machine.writes>writes) ||
         (mode==='frame'&&this.machine.frames>frames))return true;
    }
    return false;
  }
  read(space,address,count=32) {
    if(space==='flash') return memorySlice(this.machine.cpu.progBytes,0,address,count);
    if(space==='sram') return memorySlice(this.pending?.sram??this.machine.cpu.data.subarray(0x100),0x100,address,count);
    return new Uint8Array();
  }
  snapshot() {
    if(this.pending) {
      const {before,cost,elapsed}=this.pending;
      return {...before,cycles:before.cycles+elapsed,phase:elapsed,phaseTotal:cost,inFlight:true};
    }
    const m=this.machine, cpu=m.cpu, regs=cpu.data.slice(0,32);
    const ports={};
    for(const [name,a] of [['B',0x23],['C',0x26],['D',0x29]])ports[name]=port(cpu.data[a],cpu.data[a+1],cpu.data[a+2]);
    const history=[],signals=[];
    for(let j=0;j<this.historyCount;j++) {
      const i=(this.historyNext+HISTORY-1-j)%HISTORY;
      const w=this.pcs[i], cycle=this.clocks[i];
      history.push({cycle,pc:w*2,wordPc:w,opcode:cpu.progMem[w],asm:this.labels[w]??'—'});
      signals.push({cycle,wr:this.levels[i]&1,dc:(this.levels[i]>>1)&1,data:this.bytes[i]});
    }
    const busHistory=this.busEdges.slice();
    return {
      source:'live',cycles:cpu.cycles,retired:m.instructions,frames:m.frames,writes:m.writes,
      pc:2*cpu.pc,wordPc:cpu.pc,opcode:cpu.progMem[cpu.pc],asm:this.labels[cpu.pc]??'—',sp:cpu.SP,
      sreg:cpu.SREG,regs,...pointers(regs),phase:0,phaseTotal:0,inFlight:false,
      history,ports,bus:panelSignals(ports.B.pin&1,(ports.B.pin>>1)&1,ports.D.pin,
        (ports.B.ddr&3)===3 && ports.D.ddr===255,busHistory),
      busHistory,signalHistory:signals,rgba:m.rgba,pixelsWritten:Math.floor(m.cursor/2)
    };
  }
  async capture() {
    if(!this.captured) {
      const wire=await resource('assets/clock-windows.json','json');
      this.captured=unpackWindows(wire,this.labels,this.machine.cpu.progBytes);
    }
    return this.captured;
  }
}

function decode64(s) {return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function scanout(rgb) {
  const out=new Uint8ClampedArray(WIDTH*HEIGHT*4);
  for(let i=0;i<rgb.length;i+=2) {
    const v=(rgb[i]<<8)|rgb[i+1], r=v>>11,g=(v>>5)&63,b=v&31;
    const p=i*2;
    out[p]=(r<<3)|(r>>2);out[p+1]=(g<<2)|(g>>4);out[p+2]=(b<<3)|(b>>2);out[p+3]=255;
  }
  return out;
}
function unpackWindows(wire,labels,flash) {
  return {clockHz:wire.clockHz, windows:wire.windows.map(win=>{
    const ram=decode64(win.ram), screen=new Uint8Array(WIDTH*HEIGHT*2);
    screen.set(decode64(win.display));
    let rgba=scanout(screen),edges=[], signals=[];
    const samples=win.samples.map((row,i)=>{
      const [retired,writes,frames,cursor,p,gpr,trace,events,changes]=row;
      const [wordPc,opcode,,status,sp,sreg,fetchWord,rawWord,phase,data,pin,ddr,output,pad]=p;
      const cycles=win.start+i, regs=decode64(gpr);
      if(events) edges=events.map(([c,pc,w])=>edge(c,pc,w>>8,w&255));
      if(i && edges[0]?.cycle===cycles && edges[0].dc) {
        screen[cursor-1]=edges[0].data;
        // The RGB565 controller commits only complete pixel words.
        if((cursor&1)===0)rgba=scanout(screen);
      }
      for(const [index,value] of changes)ram[index]=value;
      const memory=ram.slice(),ports={};
      for(const [j,name] of ['B','C','D'].entries()) {
        const bits=j*8;
        ports[name]=port((pin>>>bits)&255,(ddr>>>bits)&255,(output>>>bits)&255,(pad>>>bits)&255);
      }
      const active=!!(status&1), start=!!(status&2), wr=(status>>5)&1, dc=(status>>6)&1;
      const history=trace.map(([cycle,w,op])=>({cycle,pc:2*w,wordPc:w,opcode:op,asm:labels[w]??'—'}));
      signals=[{cycle:cycles,wr,dc,data},...signals.slice(0,HISTORY-1)];
      return {source:'rtl',cycles,retired,frames,writes,pc:wordPc*2,wordPc,opcode,asm:active?(labels[wordPc]??'—'):'—',
        sp,sreg,regs,...pointers(regs),phase,phaseTotal:0,inFlight:active&&!start,
        active,start,retireNext:!!(status&4),fetch:!!(status&8),fetchPc:fetchWord*2,rawPc:rawWord*2,
        history,ports,bus:panelSignals(wr,dc,data,!!(status&16),edges),busHistory:edges,signalHistory:signals,
        rgba,pixelsWritten:Math.floor(cursor/2),
        read:(space,address,count=32)=>space==='sram'?memorySlice(memory,0x100,address,count):
          space==='flash'?memorySlice(flash,0,address,count):new Uint8Array()};
    });
    return {name:win.name,start:win.start,end:win.end,samples};
  })};
}
