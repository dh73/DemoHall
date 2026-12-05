Ignition: Linux and X11 on an ATmega328P core, on a DE10-Nano
==============================================================

What you need
  - A Terasic DE10-Nano that boots its stock SD card (the HPS calibrates the
    DDR and opens the FPGA-to-HPS bridge; this run then parks its ARM cores).
  - A USB cable on the board's USB-Blaster II port (mini-USB). Linux needs
    the udev rule for 09fb:6810 that the Quartus documentation gives.
  - The Intel Quartus Prime Programmer and Tools (free; quartus_pgm,
    quartus_stp, jtagconfig). Tested with the programmer of Quartus Prime Pro 26.1
    on Linux.
  - Linux with Python 3.8 or newer (standard library only).

Run
  1. Power the board and let it boot from its SD card (about a minute).
  2. Unpack this kit and run:   python3 run.py
  3. Watch the console in the terminal; open http://127.0.0.1:8086/ for the
     X display (the AVR's /dev/fb0, read over JTAG).
  4. Ctrl-C ends the session.

Timeline measured on the board
  FPGA configuration and image load    3:31   (then the AVR is released)
  Run /init                            6:21   (from the release)
  shell                                11:42
  X11 window (xdemo: PASS)             18:31

If the run stops loading or the board stops answering
  python3 run.py hps-reset     cold-resets the HPS (it boots its SD card
                               again); wait about 90 s and run again.
  A power cycle does the same.

Files
  fpga.sof            the FPGA image (ATmega328P core, coprocessors, JTAG links)
  image/perm.mem      resident AVR code (2304 words)
  image/ddr.hex.xz    the Linux image for DDR: kernel, initramfs, BusyBox,
                      Xvfb, test programs
  run.py              programs, loads, runs; console and display
  jtag_endpoint.tcl   the JTAG endpoint run.py starts in quartus_stp
  SHA256SUMS          checksums of the files above (run.py checks them)

  fpga.sof sha256     0afecb7d4fb6cd231ff43aab010ee21706062b5ea3e1a87f198b284d2aff0774

Source
  ignition-source.tar.xz, next to this kit, holds the corresponding source
  of the Linux image (GPL-2.0 Linux and BusyBox, LGPL-2.1 uClibc-ng, the X11
  libraries) and the scripts that rebuild it byte for byte.
