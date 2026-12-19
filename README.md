# DemoHall

[Open DemoHall](https://dh73.github.io/DemoHall/)

### Pocket AVR

Extended ATmega328P · DE10-Nano · 80 MHz

Watch the board run an Arduino sketch, then boot Pokémon Emerald without reconfiguring the FPGA.

[![Pokémon Emerald title screen captured from the board over Ethernet](atmega328p/pocket-avr/assets/card.png)](https://dh73.github.io/DemoHall/atmega328p/pocket-avr/)

[Open exhibit](https://dh73.github.io/DemoHall/atmega328p/pocket-avr/)

### Afterglow

ATmega328P · 80 MHz · RGB565

[![An orbit of reflective spheres above a checkerboard at sunset, captured from the board](atmega328p/afterglow/assets/card.gif)](https://dh73.github.io/DemoHall/atmega328p/afterglow/)

[Open exhibit](https://dh73.github.io/DemoHall/atmega328p/afterglow/) · [Exhibit files](atmega328p/afterglow/)

### Ignition

ATmega328P · Linux 6.12 · X11

[![The X11 window drawn by the AVR on its virtual display](atmega328p/ignition/assets/card.png)](https://dh73.github.io/DemoHall/atmega328p/ignition/)

[Open exhibit](https://dh73.github.io/DemoHall/atmega328p/ignition/) · [Exhibit files](atmega328p/ignition/)

### Arty RVV

RISC-V · Arty A7-35T · 2048-bit vectors · 100 MHz

[![Four mirrored spheres in steel, gold, cyan and coral, recorded from the board](riscv/arty-rvv/assets/card.webp)](https://dh73.github.io/DemoHall/riscv/arty-rvv/)

[Open exhibit](https://dh73.github.io/DemoHall/riscv/arty-rvv/) · [Exhibit files](riscv/arty-rvv/)

### Arria 10

Arria 10 GX · oneAPI 2025.0 · SYCL · Quartus Prime Pro 26.1

[![Two blended copies of a twisted leaf in coral, mint and cream, recorded from the board](arria10/platform/media/card.jpg)](https://dh73.github.io/DemoHall/arria10/platform/)

[Open exhibit](https://dh73.github.io/DemoHall/arria10/platform/) · [Exhibit files](arria10/platform/)

### Qwen4 on Apollo Agilex

Agilex 7 on the Apollo Agilex board · two DDR4 modules · 333 MHz · 32,768 tokens

A 35-billion-parameter model works as a coding agent on one FPGA. Play with what it built, follow a pass through the engine, and see how proofs shaped the hardware.

[![Eight tokens choosing among 256 experts](agilex7/apollo/media/ring.jpg)](https://dh73.github.io/DemoHall/agilex7/apollo/)

[Open exhibit](https://dh73.github.io/DemoHall/agilex7/apollo/) · [Exhibit files](agilex7/apollo/)

### Clockless RISC-V (draft)

RISC-V · Arria 10 GX · MAX 10 · no clock, no flip-flops

[![Every gate of the QDI core, coloured by block, at its place on the Arria 10 die](riscv/clockless/media/card.png)](https://dh73.github.io/DemoHall/riscv/clockless/)

[Open exhibit](https://dh73.github.io/DemoHall/riscv/clockless/) · [Exhibit files](riscv/clockless/)

## Themes

Visitors choose Water, Pearl or Silk with the round button in the header. The site remembers the choice; on a first visit it opens in Water, or in Silk if the system is set to dark.

### Add a demo

1. Link the themes in the page's `<head>`, before its own stylesheet:

   ```html
   <link rel="stylesheet" href="../../themes/theme.css">
   <script src="../../themes/theme.js"></script>
   ```

2. Use the class `brand` for the link back to DemoHall. Its logo and the theme button appear by themselves:

   ```html
   <header><a class="brand" href="../../">DemoHall</a><nav>…</nav></header>
   ```

3. Write colours by name, for example `color: var(--ink)` or `fill: var(--accent)`. The list is at the top of [theme.css](themes/theme.css).

For a page that already has fixed colours, this command replaces them with the names:

```sh
python3 themes/adopt.py riscv/new-demo
```

Two special cases:

- A canvas asks for a colour with `DemoHall.color('--accent')` and redraws on the window event `themechange`.
- A panel that must stay dark, such as a terminal, gets `color-scheme: var(--keep)`.
