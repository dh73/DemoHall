import {CPU, avrInstruction, AVRIOPort, portBConfig, portCConfig, portDConfig} from './avr8js.js';

export const WIDTH = 112;
export const HEIGHT = 72;
export const CLOCK_HZ = 80_000_000;

export class Machine {
  constructor(image) {
    const flash = new Uint16Array(16_384).fill(0xffff);
    for (let i = 0; i < image.length; i += 2) {
      flash[i / 2] = image[i] | ((image[i + 1] ?? 255) << 8);
    }
    this.cpu = new CPU(flash, 2048);
    this.control = new AVRIOPort(this.cpu, portBConfig);
    this.keys = new AVRIOPort(this.cpu, portCConfig);
    this.dataPort = new AVRIOPort(this.cpu, portDConfig);
    this.instructions = 0;
    this.lastPC = null;
    this.frames = 0;
    this.writes = 0;
    this.cursor = 0;
    this.writing = false;
    this.lastWrite = null;
    this.framebuffer = new Uint8Array(WIDTH * HEIGHT * 2);
    this.rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
    for (let i = 3; i < this.rgba.length; i += 4) this.rgba[i] = 255;
    this.control.addListener((pins, previous) => {
      const cpu = this.cpu;
      if ((pins & 1) === 0 || (previous & 1) !== 0) return;
      if ((cpu.data[portBConfig.DDR] & 3) !== 3 || cpu.data[portDConfig.DDR] !== 255) return;
      const data = cpu.data[portDConfig.PIN];
      const dc = (pins >> 1) & 1;
      this.writes++;
      this.lastWrite = {data, dc, pc:cpu.pc, cycle:cpu.cycles + 1};
      if (!dc) {
        if (data === 0x2c) {
          this.writing = true;
          this.cursor = 0;
        }
        return;
      }
      if (!this.writing) return;
      const offset = this.cursor++;
      this.framebuffer[offset] = data;
      if (offset & 1) {
        const pixel = (this.framebuffer[offset - 1] << 8) | data;
        const r = pixel >> 11, g = (pixel >> 5) & 63, b = pixel & 31;
        const base = (offset - 1) * 2;
        this.rgba[base] = (r << 3) | (r >> 2);
        this.rgba[base + 1] = (g << 2) | (g >> 4);
        this.rgba[base + 2] = (b << 3) | (b >> 2);
      }
      if (this.cursor === this.framebuffer.length) {
        this.frames++;
        this.writing = false;
      }
    });
  }
  step() {
    this.lastPC = this.cpu.pc;
    avrInstruction(this.cpu);
    this.cpu.tick();
    this.instructions++;
  }
  inputs(mask) {
    for (let i = 0; i < 6; i++) this.keys.setPin(i, !!(mask & (1 << i)));
  }
}
