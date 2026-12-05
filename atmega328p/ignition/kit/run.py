#!/usr/bin/env python3
"""Ignition on a DE10-Nano: Linux and X11 on an ATmega328P core.

  python3 run.py              program the FPGA, load the Linux image, run it
  python3 run.py hps-reset    recover a board whose memory bridge is stuck

The run, step by step:
  1. checks every file of the kit against SHA256SUMS
  2. configures the FPGA with fpga.sof (quartus_pgm, JTAG device 2)
  3. holds the AVR, parks the HPS's ARM cores (the HPS keeps only its DDR
     controller running), writes the resident code and loads the Linux
     image into DDR (about 3.5 minutes)
  4. releases the AVR and stays on its console (ttyS0, 1 Mbaud) in this
     terminal; the X display is at http://127.0.0.1:8086/
Ctrl-C ends the session. Needs Python 3.8+ and the Quartus Prime Programmer
(quartus_pgm, quartus_stp, jtagconfig): QUARTUS_BIN, PATH or a standard install."""
from __future__ import annotations

import argparse
import fnmatch
import hashlib
import http.server
import itertools
import lzma
import os
import random
import re
import select
import shutil
import signal
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import zlib
from pathlib import Path

KIT = Path(__file__).resolve().parent
PAYLOAD = 32
WIDTH = 128 + 8 * PAYLOAD
MAGIC, VERSION = 0x5B, 2
ROOT_HZ = 80_000_000
ISO_SHIELD = 1
M16 = 0xFFFF
CHUNK = 1024                                    # payload words per host-link request


class BoardError(RuntimeError):
    pass


def say(text: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {text}", file=sys.stderr, flush=True)


# ---- Quartus tools

def _installed_quartus():
    for depth in range(5):
        for root in (Path.home(), Path("/opt"), Path("/usr/local"), Path("/tools")):
            found = []
            for name in ("intelFPGA*", "altera*"):
                for sub in ("quartus/bin", "qprogrammer/quartus/bin"):
                    found += root.glob("*/" * depth + name + "/*/" + sub)
            yield from sorted(found, key=lambda path: path.parts, reverse=True)


def quartus_bin(explicit: Path | None) -> Path:
    if explicit:
        return explicit
    if os.environ.get("QUARTUS_BIN"):
        return Path(os.environ["QUARTUS_BIN"])
    found = shutil.which("quartus_stp")
    if found:
        return Path(found).resolve().parent
    candidates = []
    if os.environ.get("QUARTUS_ROOTDIR"):
        candidates.append(Path(os.environ["QUARTUS_ROOTDIR"]) / "bin")
    for candidate in itertools.chain(candidates, _installed_quartus()):
        if (candidate / "quartus_stp").is_file():
            return candidate
    raise SystemExit("needs the Quartus Prime Programmer (quartus_stp, quartus_pgm, jtagconfig): "
                     "put its bin directory on PATH or in QUARTUS_BIN")


def cable_name(quartus: Path, pattern: str) -> str:
    hw = subprocess.run([str(quartus / "jtagconfig")], capture_output=True, text=True, check=True).stdout
    cables = [line.split(")", 1)[1].strip() for line in hw.splitlines() if re.match(r"\d+\)", line)]
    cable = next((c for c in cables if c == pattern), None) or \
        next((c for c in cables if fnmatch.fnmatchcase(c, pattern)), None)
    if cable is None:
        raise SystemExit(f"no JTAG cable matches {pattern!r} (jtagconfig lists: {cables or 'none'})")
    return cable


def program(quartus: Path, cable: str, sof: Path) -> None:
    say(f"Configuring the FPGA with {sof.name}")
    done = subprocess.run([str(quartus / "quartus_pgm"), "-c", cable, "-m", "jtag",
                           "-o", f"p;{sof}@2"], capture_output=True, text=True)
    for line in done.stdout.splitlines():
        if re.match(r"\s*Info \(2090(07|11|17)\)", line):
            say("  " + line.strip())
    if done.returncode != 0 or "Configuration succeeded" not in done.stdout:
        print(done.stdout[-3000:], file=sys.stderr)
        raise SystemExit("FPGA configuration failed")


# ---- the board's JTAG endpoint (console bridge, virtual JTAG 0; host link, 1)

class Bridge:
    def __init__(self, quartus: Path, cable: str, log: Path):
        for attempt in range(3):                # the cable re-enumerates after programming
            try:
                self._open(quartus, cable, log)
                return
            except BoardError:
                if attempt == 2 or "hardware is not found" not in log.read_text(errors="replace"):
                    raise
                time.sleep(5)

    def _open(self, quartus: Path, cable: str, log: Path) -> None:
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        with log.open("w") as out:
            self.proc = subprocess.Popen([str(quartus / "quartus_stp"), "-t", str(KIT / "jtag_endpoint.tcl"),
                                          cable, str(port), str(WIDTH)],
                                         stdin=subprocess.DEVNULL, stdout=out, stderr=subprocess.STDOUT)
        deadline = time.monotonic() + 120
        while True:
            if self.proc.poll() is not None:
                raise BoardError(f"quartus_stp exited (rc {self.proc.returncode}); see {log}")
            try:
                self.sock = socket.create_connection(("127.0.0.1", port), timeout=60)
                break
            except OSError:
                if time.monotonic() > deadline:
                    self.proc.kill()
                    raise BoardError(f"the JTAG endpoint did not start; see {log}")
                time.sleep(0.25)
        self.stream = self.sock.makefile("rw", encoding="ascii", newline="\n")
        line = self.stream.readline()
        if not line.startswith("READY"):
            raise BoardError(f"JTAG endpoint: {line.strip() or 'closed'}")
        self.ready, self.ctrl, self.brk, self.loop, self.div = 0, 0, 0, 0, 694
        self.seq = random.randrange(256)
        self.link_seq = random.randrange(1, 256)
        self.processed = None
        self.expected_end: dict[int, int] = {}
        self.txq = bytearray()
        self.tx_base = self.tx_next = self.tx_total = self.tx_free = self.rx_next = 0
        self.rx_level = 0
        self._clear_seq = None
        self._clear_next = True
        self.sync(learn=True)
        self.flush_rx()

    def close(self) -> None:
        try:
            self.stream.write("Q\n")
            self.stream.flush()
            self.sock.close()
        finally:
            try:
                self.proc.wait(timeout=60)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait()

    def _command(self, text: str) -> int:
        self.stream.write(text + "\n")
        self.stream.flush()
        line = self.stream.readline()
        if not line.startswith("R "):
            raise BoardError(f"JTAG scan failed: {line.strip() or 'endpoint exited'}")
        return int(line[2:], 16)

    def link_scan(self, value: int, bits: int) -> int:
        return self._command(f"L {bits} {value:0{(bits + 3) // 4}X}")

    def exchange(self, learn: bool = False) -> bytes:
        """One console scan: queued bytes out (as the FIFO has room), new AVR bytes in."""
        idx = (self.tx_next - self.tx_base) & M16
        budget = self.tx_free - ((self.tx_next - self.tx_total) & M16)
        count = max(0, min(PAYLOAD, len(self.txq) - idx, budget))
        data = bytes(self.txq[idx:idx + count])
        clear = self._clear_next
        self._clear_next = False
        self.seq = (self.seq + 1) & 0xFF
        if clear:
            self._clear_seq = self.seq
        self.expected_end[self.seq] = (self.tx_next + count) & M16
        value = (self.seq | 1 << 8 | clear << 10 | self.ready << 12 | self.ctrl << 13 | self.brk << 16
                 | self.loop << 17 | count << 24 | self.div << 32 | self.tx_next << 48 | self.rx_next << 64)
        for index, byte in enumerate(data):
            value |= byte << (128 + 8 * index)
        check = 0xA5C3
        for word in range(WIDTH // 16):
            check ^= (value >> (16 * word)) & M16
        value |= check << 112
        rsp = self._command(f"S {value:0{WIDTH // 4}X}")
        self.tx_next = (self.tx_next + count) & M16
        return self._read(rsp, learn)

    def _read(self, rsp: int, learn: bool) -> bytes:
        check = 0
        for word in range(WIDTH // 16):
            check ^= (rsp >> (16 * word)) & M16
        if (rsp >> 24) & 0xFF != MAGIC or (rsp >> 20) & 0xF != VERSION:
            raise BoardError("the FPGA does not answer as the Ignition image (program fpga.sof)")
        if check:
            return b""                          # torn capture: carries no information
        seq, count, flags = rsp & 0xFF, (rsp >> 8) & 0xFF, (rsp >> 16) & 0xF
        tx_total, rx_offset = (rsp >> 48) & M16, (rsp >> 64) & M16
        self.rx_level = (rsp >> 88) & 0xFF
        fresh = seq in self.expected_end and (
            self.processed is None or 0 < ((seq - self.processed) & 0xFF) < 0x80)
        if fresh:
            self.processed = seq
            self.tx_free = (rsp >> 80) & 0xFF
            self.tx_total = tx_total
            if learn:
                self.tx_base = self.tx_next = tx_total
                self.rx_next = rx_offset
            elif tx_total != self.expected_end[seq]:
                self.tx_next = tx_total
        if learn:
            return b""
        advance = (tx_total - self.tx_base) & M16
        if advance < 0x8000:
            advance = min(advance, len(self.txq))
            del self.txq[:advance]
            self.tx_base = (self.tx_base + advance) & M16
        if self._clear_seq is not None and self.processed is not None and \
                0 < ((self.processed - self._clear_seq) & 0xFF) < 0x80:
            self._clear_seq = None
        if (flags & 0b0001 and self._clear_seq is None) or flags & 0b0100:
            self._clear_next = True             # overflow / framing error: clear the sticky flag
        ahead = (rx_offset - self.rx_next) & M16
        if ahead and ahead < 0x8000:
            raise BoardError(f"console gap: response at {rx_offset}, host at {self.rx_next}")
        skip = (self.rx_next - rx_offset) & M16
        new = b""
        if skip < count:
            payload = rsp >> 128
            new = bytes((payload >> (8 * i)) & 0xFF for i in range(skip, count))
            self.rx_next = (self.rx_next + len(new)) & M16
        return new

    def sync(self, learn: bool = False) -> bytes:
        out = bytearray(self.exchange(learn=learn))
        target = self.seq
        for _ in range(1000):
            out += self.exchange(learn=learn)
            if self.processed is not None and ((self.processed - target) & 0xFF) < 0x80:
                return bytes(out)
            time.sleep(0.001)
        raise BoardError("the console bridge reported no progress")

    def flush_rx(self) -> None:
        for _ in range(200):
            self.sync()
            if self.rx_level == 0:
                return

    def apply(self, **fields) -> bytes:
        for key, value in fields.items():
            setattr(self, key, int(value))
        return self.sync()

    def release(self) -> None:
        self.txq.clear()
        self.tx_next = self.tx_base
        self.apply(ready=0, ctrl=0, brk=0, loop=0, div=694)


def _x16(words) -> int:
    x = 0
    for w in words:
        x ^= (w & 0xFFFF) ^ ((w >> 16) & 0xFFFF)
    return x


class Link:
    """The host link (virtual JTAG 1): DDR and HPS register access, control."""

    def __init__(self, bridge: Bridge):
        self.bridge = bridge

    def request(self, op: int, addr: int, arg: int, payload: list[int], nread: int) -> list[int]:
        self.bridge.link_seq = self.bridge.link_seq % 255 + 1
        seq = self.bridge.link_seq
        count = len(payload) if payload else nread
        hdr = [seq | op << 8 | count << 16, addr & 0xFFFFFFFF, arg & 0xFFFFFFFF]
        req = hdr + [_x16(payload) << 16 | (_x16(hdr) ^ 0xA5C3)] + list(payload)
        n = max(len(req), 4 + nread)
        value = int.from_bytes(struct.pack(f"<{len(req)}I", *req), "little") << 1 | 1
        for _ in range(40):
            rsp = self.bridge.link_scan(value, 32 * n + 4)
            raw = (rsp & ((1 << (32 * (4 + nread))) - 1)).to_bytes(4 * (4 + nread), "little")
            words = list(struct.unpack(f"<{4 + nread}I", raw))
            r0, r1, r2, r3 = words[:4]
            if (r1 & 0xFF) != 0x6C or (_x16([r0, r1, r2]) ^ 0x5A3C) != (r3 & 0xFFFF):
                continue
            if (r0 >> 12) & 0xF != 2:
                raise BoardError("the FPGA's host link is not the Ignition image's (program fpga.sof)")
            if (r0 & 0xFF) != seq:
                continue
            body = words[4:4 + ((r0 >> 16) & 0x7FF)]
            if _x16(body) != r3 >> 16:
                continue
            if (r0 >> 8) & 0xF:
                raise BoardError(f"host link op {op} at {addr:08x}: result {(r0 >> 8) & 0xF}")
            return body
        raise BoardError(f"host link: no response (op {op})")

    def rd32(self, addr: int) -> int:
        return self.request(1, addr, 0, [], 1)[0]

    def wr32(self, addr: int, value: int) -> None:
        self.request(2, addr, 0, [value], 0)

    def control(self, value: int) -> None:
        """[0] holds the AVR in reset; [8] rising requests an HPS cold reset."""
        self.request(5, 0, value, [], 0)


# ---- loading

def park_hps(link: Link) -> None:
    """Hold both Cortex-A9 cores and every HPS peripheral but the SDRAM
    controller in reset: the DDR stays up for the AVR machine."""
    link.wr32(0xFFD05014, 0x1FFFFFFF)            # permodrst
    link.wr32(0xFFD05010, 0x0000000F)            # mpumodrst
    mpu, per, sdr = link.rd32(0xFFD05010), link.rd32(0xFFD05014), link.rd32(0xFFC25038)
    if mpu != 0xF or per != 0x1FFFFFFF:
        raise BoardError("could not hold the HPS's ARM cores in reset")
    if not sdr & 1:
        raise BoardError("the HPS's DDR is not calibrated: boot the board from its stock SD card "
                         "(power cycle), then run again")


def ddr_runs(path: Path) -> list[tuple[int, list[int]]]:
    """ddr.hex(.xz): '@' 8-byte word index lines and 64-bit little-endian words;
    short gaps are filled with zeros so requests stay full size."""
    runs, addr, cur = [], None, []
    opener = lzma.open if path.suffix == ".xz" else open
    with opener(path, "rt") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            if line[0] == "@":
                at = int(line[1:], 16) * 8
                if cur and 0 < at - (addr + 4 * len(cur)) <= 4096:
                    cur += [0] * ((at - (addr + 4 * len(cur))) // 4)
                    continue
                if cur:
                    runs.append((addr, cur))
                addr, cur = at, []
                continue
            w = int(line, 16)
            cur += (w & 0xFFFFFFFF, w >> 32)
    if cur:
        runs.append((addr, cur))
    return runs


def load(link: Link, verify: bool) -> None:
    link.control(1)
    say("AVR held in reset")
    park_hps(link)
    say("HPS parked: ARM cores in reset, DDR controller running")
    words16 = [int(t, 16) for t in (KIT / "image/perm.mem").read_text().split()]
    if len(words16) != 2304:
        raise BoardError(f"perm.mem: {len(words16)} words, expected 2304")
    for base in range(0, 2304, 2048):
        part = words16[base:base + 2048]
        link.request(7, base, 0, [part[i] | part[i + 1] << 16 for i in range(0, len(part), 2)], 0)
    say("Resident code written")
    fb = Display.STRIDE * Display.H // 4         # DDR keeps old pixels across configurations
    for i in range(0, fb, CHUNK):
        link.request(4, Display.BASE + 4 * i, 0, [0] * min(CHUNK, fb - i), 0)
    say("Framebuffer cleared")
    runs = ddr_runs(KIT / "image/ddr.hex.xz")
    total = sum(4 * len(w) for _, w in runs)
    say(f"Loading the Linux image into DDR: {total / 1e6:.1f} MB")
    t0 = time.monotonic()
    done, step = 0, 1
    for a, words in runs:
        for i in range(0, len(words), CHUNK):
            link.request(4, a + 4 * i, 0, words[i:i + CHUNK], 0)
            done += 4 * len(words[i:i + CHUNK])
            if done * 10 >= step * total:
                say(f"  {10 * step:3d} %  {done / 1e6:5.1f} MB  "
                    f"{done / 1024 / max(time.monotonic() - t0, 1e-3):.0f} KB/s")
                step = done * 10 // total + 1
    if verify:
        say("Reading the image back")
        for a, words in runs:
            for i in range(0, len(words), CHUNK):
                part = words[i:i + CHUNK]
                if link.request(3, a + 4 * i, 0, [], len(part)) != part:
                    raise BoardError(f"DDR read-back differs at {a + 4 * i:08x}")


# ---- display (the X server's /dev/fb0, read over JTAG)

def _png(width: int, height: int, rgb: bytes) -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    rows = b"".join(b"\0" + rgb[3 * width * y:3 * width * (y + 1)] for y in range(height))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows, 6)) + chunk(b"IEND", b""))


PAGE = """<!doctype html><html><head><meta charset="utf-8"><title>Ignition display</title>
<style>body{margin:0;background:#111;color:#bbb;font:13px sans-serif;display:flex;
flex-direction:column;align-items:center;justify-content:center;min-height:100vh}
img{width:960px;max-width:100vw;image-rendering:pixelated;border:1px solid #333}</style></head>
<body><img id="fb" src="/fb.png" alt="framebuffer"><p>/dev/fb0 &middot; 320 &times; 240 RGB565</p>
<script>const img=document.getElementById("fb");function next(){const n=new Image();
n.onload=()=>{img.src=n.src;setTimeout(next,250)};n.onerror=()=>setTimeout(next,1000);
n.src="/fb.png?"+Date.now()}setTimeout(next,250)</script></body></html>"""


class Display:
    BASE, W, H, STRIDE = 0x3FE00000, 320, 240, 640

    def __init__(self, link: Link, port: int):
        self.link = link
        self.size = self.STRIDE * self.H
        self.pixels = bytearray(self.size)
        self.full = True
        self.png = _png(self.W, self.H, bytes(3 * self.W * self.H))
        self.rgb = [bytes(((v >> 11) * 255 // 31, ((v >> 5) & 63) * 255 // 63, (v & 31) * 255 // 31))
                    for v in range(65536)]
        display = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path.startswith("/fb.png"):
                    body, kind = display.png, "image/png"
                elif self.path == "/":
                    body, kind = PAGE.encode(), "text/html; charset=utf-8"
                else:
                    self.send_error(404)
                    return
                self.send_response(200)
                self.send_header("Content-Type", kind)
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args):
                pass

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}/"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def capture(self) -> None:
        dirty = self.link.request(6, 0, 0, [], 8)
        changed = False
        for page in range((self.size + 4095) // 4096):
            if not self.full and not (dirty[page // 32] >> (page % 32)) & 1:
                continue
            off = 4096 * page
            length = min(4096, self.size - off)
            words = self.link.request(3, self.BASE + off, 0, [], (length + 7) // 8 * 2)
            self.pixels[off:off + length] = b"".join(w.to_bytes(4, "little") for w in words)[:length]
            changed = True
        self.full = False
        if changed:
            rgb = b"".join(self.rgb[v] for y in range(self.H)
                           for v in memoryview(self.pixels)[y * self.STRIDE:y * self.STRIDE + 2 * self.W]
                           .cast("H"))
            self.png = _png(self.W, self.H, rgb)


# ---- console

def console(bridge: Bridge, display: Display) -> None:
    """ttyS0 at 1 Mbaud here; what is typed goes to the AVR at 50 characters
    a second (its receiver holds two bytes and its timer tick runs with
    interrupts off)."""
    bridge.apply(ready=1, ctrl=ISO_SHIELD, brk=0, loop=0, div=80)
    Link(bridge).control(0)
    say("AVR released: Linux boots (shell after about 12 minutes, X11 window after about 19)")
    out = sys.stdout.buffer
    pending = bytearray()
    next_byte = next_frame = 0.0
    reading = True
    while True:
        now = time.monotonic()
        if now >= next_frame:
            try:
                display.capture()
            except BoardError:
                display.full = True
            next_frame = now + 0.25
        if pending and now >= next_byte:
            bridge.txq += pending[:1]
            del pending[:1]
            next_byte = now + 0.02
        if reading and not pending and select.select([sys.stdin], [], [], 0)[0]:
            data = os.read(sys.stdin.fileno(), 256)
            if data:
                pending += data
            else:
                reading = False
        received = bridge.exchange()
        if received:
            out.write(received)
            out.flush()


def check_kit() -> None:
    sums = (KIT / "SHA256SUMS").read_text().split("\n")
    for line in filter(None, sums):
        want, name = line.split(None, 1)
        if name in ("SHA256SUMS",):
            continue
        got = hashlib.sha256((KIT / name).read_bytes()).hexdigest()
        if got != want:
            raise SystemExit(f"{name}: checksum differs (damaged download?)")
    say("Kit files match SHA256SUMS")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", nargs="?", default="run", choices=("run", "hps-reset"))
    ap.add_argument("--quartus-bin", type=Path, help="Quartus programmer bin directory")
    ap.add_argument("--cable", default="*DE-SoC*", help="JTAG cable name or glob (jtagconfig)")
    ap.add_argument("--display", type=int, default=8086, help="local port of the display page")
    ap.add_argument("--no-program", action="store_true", help="the FPGA already runs fpga.sof")
    ap.add_argument("--verify", action="store_true", help="read the image back after loading")
    a = ap.parse_args()
    # Ctrl-C and a plain kill end the session the same way (the AVR is let go,
    # the JTAG endpoint closed), also when started where SIGINT is ignored
    signal.signal(signal.SIGINT, signal.default_int_handler)
    signal.signal(signal.SIGTERM, signal.default_int_handler)
    quartus = quartus_bin(a.quartus_bin)
    cable = cable_name(quartus, a.cable)
    logs = Path(tempfile.mkdtemp(prefix="ignition-"))
    if a.command == "hps-reset":
        bridge = Bridge(quartus, cable, logs / "endpoint.log")
        try:
            link = Link(bridge)
            link.control(0x101)                  # AVR held; [8] rising: a 1 ms cold reset
            link.control(0x001)
        finally:
            bridge.close()
        say("HPS reset requested: it boots its SD card (about 90 s), then run again")
        return 0
    check_kit()
    if not a.no_program:
        try:                                     # an Ignition run in progress is held first
            old = Bridge(quartus, cable, logs / "endpoint-old.log")
            try:
                Link(old).control(1)
            finally:
                old.close()
        except (BoardError, OSError):
            pass
        program(quartus, cable, KIT / "fpga.sof")
    bridge = Bridge(quartus, cable, logs / "endpoint.log")
    try:
        link = Link(bridge)
        load(link, a.verify)
        display = Display(link, a.display)
        say(f"Display: {display.url}")
        try:
            console(bridge, display)
        except KeyboardInterrupt:
            pass
    finally:
        bridge.release()
        bridge.close()
    say("Session ended (the AVR keeps running Linux until the FPGA is reprogrammed)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
