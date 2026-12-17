#!/usr/bin/env python3
"""Makes a demo follow the DemoHall themes.

    python3 themes/adopt.py riscv/new-demo

Replaces every fixed colour in the demo's CSS, HTML and SVG-drawing JavaScript with the nearest
named colour of themes/theme.css. A colour far from the palette stays and is listed. Everything
between /* own colours */ and /* end */ stays too. Running it again changes nothing.
"""
import math, os, re, sys

# name: the colour each name stands for when a demo is designed in DemoHall's white and teal
NAMES = dict(zip('''paper grey-1 grey-2 grey-3 grey-4 grey-5 grey-6 grey-7 grey-8 grey-9 grey-10 grey-11 grey-12 grey-13 grey-14 grey-15 grey-16 grey-17 grey-18 grey-19
wash-1 wash-2 wash-3 wash-4 wash-5 accent-1 accent-2 accent-3 accent-4 accent-5 accent-6 accent-7 accent-8 accent-9 accent-10 dim-1 dim-2 dim-3 glow-1 glow-2 glow-3 glow-4 glow-5
warm-1 warm-2 warm-3 warm-4 warm-5 warm-6 amber-1 amber-2 amber-3 amber-4 violet'''.split(), '''ffffff f7faf9 f3f7f6 edf3f1 e3ebe9 d6e1df c7d5d2 b7cac6 a6b9b6 9fb0ad 8fa6a1 7c9691 667b79 526666 3e5954 26403d 233333 1b2d2c 142323 0d1918
f1fbf8 e4f3ef d8f0ea cfe9e3 bfe6dc c4eee0 a9e0d4 8fd9ca 59cdb9 35b79f 00a58f 138e82 007768 0d524a 16443d 93c4b8 59857f 2f5d56 b6ffe6 4ef5d4 27e8c6 00cfa9 00ba9c
fdf1ea f9e3d7 f2c9ae e39a6c ffb066 c9602a f8efd3 f2dfae ffce81 c8a028 6d5bb0'''.split()))
PLAIN = {'grey-2': 'panel', 'grey-5': 'line', 'grey-10': 'ink-3', 'grey-13': 'ink-2', 'grey-18': 'ink', 'accent-8': 'accent', 'warm-6': 'warm'}
SHADOWS = [(.07, 'shadow-1'), (.14, 'shadow-2'), (.23, 'shadow-3'), (.42, 'shadow-4'), (1, 'shadow-5')]
FAR = .055

def lab(h):
    r, g, b = (v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in (int(h[i:i+2], 16)/255 for i in (0, 2, 4)))
    l, m, s = (c**(1/3) for c in (.4122214708*r+.5363325363*g+.0514459929*b, .2119034982*r+.6806995451*g+.1073969566*b, .0883024619*r+.2817188376*g+.6299787005*b))
    return .2104542553*l+.7936177850*m-.0040720468*s, 1.9779984951*l-2.4285922050*m+.4505937099*s, .0259040371*l+.7827717662*m-.8086757660*s
LAB = {n: lab(h) for n, h in NAMES.items()}
def nearest(h):
    x = lab(h); d, n = min((math.dist(x, y), n) for n, y in LAB.items()); return PLAIN.get(n, n), d
def read(tok):
    t = {'white': '#ffffff', 'black': '#000000'}.get(tok.lower(), tok.lower())
    m = re.match(r'rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$', t)
    if m: return ''.join('%02x' % int(m[i]) for i in (1, 2, 3)), 1 if m[4] is None else float(m[4][:-1])/100 if m[4][-1] == '%' else float(m[4])
    h = t[1:]; h = ''.join(c*2 for c in h) if len(h) < 5 else h
    return h[:6], int(h[6:], 16)/255 if len(h) == 8 else 1
KEPT = {}
def name(tok, prop='', value='', at=0):
    h, a = read(tok); L, *c = lab(h); C = math.hypot(*c)
    if 'shadow' in prop or prop == 'filter':
        sizes = re.findall(r'(?<![\w.#-])-?[\d.]+(?=px|em|rem|cqw|\s|$)', value[:at][value[:at].rfind(',')+1:]); soft = len(sizes) > 2 and float(sizes[2])  # a sharp edge is a line, not a shadow
        if soft and L < .6 and C < .08: return 'var(--%s)' % next(n for m, n in SHADOWS if a <= m)
        if soft and L > .88 and C < .05: return 'var(--shine)'
    if h == '000000' and a == 1: n, d = 'grey-19', 0
    else: n, d = nearest(h)
    if d > FAR: KEPT[tok] = KEPT.get(tok, 0)+1; return tok
    return f'var(--{n})' if a > .995 else f'color-mix(in srgb,var(--{n}) {round(100*a)}%,transparent)'

OWN = r'/\* own colours \*/.*?/\* end \*/|<!-- own colours -->.*?<!-- end -->'
SKIP = OWN+r'|/\*.*?\*/|url\([^)]*\)|"[^"\n]*"|\'[^\'\n]*\'|var\([^)]*\)'
COLOUR = r'#[0-9a-fA-F]{3,8}\b(?![\w-])|rgba?\([\d\s.,/%]+\)|(?<![\w-])(?:white|black)(?![\w-])'
def css(t):
    mask = re.sub(SKIP, lambda m: re.sub(r'[^\n]', '_', m[0]), t, flags=re.S); out, last = [], 0
    for m in re.finditer(COLOUR, mask):
        a = max(mask.rfind(c, 0, m.start()) for c in '{;}')+1; p = mask[a:m.start()]
        if ':' not in p or mask[a-1] == '}' or re.match(r'\s*[@#.\w-]+[^:]*$', p): continue
        e = min((i for i in (mask.find(c, m.end()) for c in ';}') if i > 0), default=len(mask)); k, v = p.split(':', 1)
        if '{' in mask[m.end():e]: continue                              # an id or class in a selector
        new = name(m[0], k.strip(), mask[a+len(k)+1:e], len(v))
        if new == f'var({k.strip()})': out.append(t[last:a]); last = e+(t[e:e+1] == ';'); continue  # the theme already has this name
        out += [t[last:m.start()], new]; last = m.end()
    return ''.join(out)+t[last:]
HEX = r'#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b'
def protect(t, f):
    parts = re.split(f'({OWN})', t, flags=re.S); return ''.join(p if i % 2 else f(p) for i, p in enumerate(parts))
def html(t):
    t = re.sub(r'(<style[^>]*>)(.*?)(</style>)', lambda m: m[1]+css(m[2])+m[3], t, flags=re.S)
    def tags(p):
        p = re.sub(rf'((?:fill|stroke|stop-color)=")({HEX})(")', lambda m: m[1]+name(m[2])+m[3], p)
        return re.sub(r'(\sstyle=")([^"]*)(")', lambda m: m[1]+css('x{'+m[2]+'}')[2:-1]+m[3], p)
    return protect(t, tags)
def js(t, path):
    def lines(p):
        out = []
        for l in p.split('\n'):
            if re.search(r'fillStyle|strokeStyle|addColorStop', l) and re.search(HEX, l): print(f"  {path}: canvas colour, use DemoHall.color('--name'): {l.strip()[:90]}"); out.append(l)
            else: out.append(re.sub(rf'(?<=[\'":]){HEX}(?=[\'";`,)])', lambda m: m[0] if re.search(r'(\$|querySelector|querySelectorAll|closest|matches)\(.$|href=.$', l[:m.start()]) else name(m[0]), l))  # '#fade' may be an id
        return '\n'.join(out)
    return protect(t, lines)
def adopt(f):
    t = open(f, encoding='utf-8').read(); n = css(t) if f.endswith('.css') else html(t) if f.endswith('.html') else js(t, f)
    if n != t: open(f, 'w', encoding='utf-8').write(n)
    return n != t

if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    for a in sys.argv[1:]:
        for f in [a] if os.path.isfile(a) else sorted(os.path.join(d, x) for d, _, fs in os.walk(a) for x in fs if x.endswith(('.css', '.html', '.js'))):
            if os.path.getsize(f) < 130000 and adopt(f): print('changed', f)
    if KEPT: print('kept as they are, far from the palette:', ' '.join(f'{k}×{v}' for k, v in sorted(KEPT.items(), key=lambda x: -x[1])))
