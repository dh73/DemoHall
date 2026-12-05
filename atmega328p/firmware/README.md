# Afterglow firmware

ATmega328P · 112 × 72 · RGB565

```sh
avr-gcc -mmcu=atmega328p -O2 -Wall -Wextra -Werror scene.c -o scene.elf
avr-objcopy -O binary scene.elf scene.bin
```
