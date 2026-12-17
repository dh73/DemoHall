/* The moving light of the three themes, loaded by theme.js: sunlight under water, the colours of a soap film, folded silk.
   It draws behind every element with data-light, or behind the top of the page if there is none. <html data-light="off"> turns it off.
   One WebGL2 context draws for the whole page; a panel off screen costs nothing, and the light stands still if the machine is slow. */
const DH_FILM = 'eefbfef7fff6fdffe9fffbd6fff4beffe8a0fad87cf2c552e7ae16da9400c97511b552509e247b82009e6000bd2f2ed60059e9007cf7009aff00b4ff00cbff44def671ede793f8d4b0febbc9ff9ddfff7af1fa51fff11bffe300ffd221ffbd54ffa47bff889dff69baf746d1e420e4cb0af1ad2ef98652fc4b73fa0090f200aae600c1d500d3c000e2a800ee8e00f5744df95e89f953b1f55ad1ed6deae386fed59effc5b5ffb2c8ff9ed7ff8ae2ff78eaff69ecff63ebed66e6d671ddb981d09693c269a5b20ab5a200c49300d08900da8400e18700e58f00e69c5ae5aa87e2b7a9dcc3c4d5cdd9ccd5eac2d9f7b7daffacd9ffa2d5ff9aceff94c6fd91bdf492b3e895abda9ba4c8a2a0b5aa9fa0b3a28abba773c2ae5fc8b64fcdbd49d1c4';
function dhLight(name) {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), off = document.documentElement.dataset.light === 'off';
  if (off) return () => {};
  const gl = document.createElement('canvas').getContext('webgl2', {antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power'});
  if (!gl) return () => {};
  const float = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('EXT_float_blend') && gl.getExtension('OES_texture_float_linear');
  const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  if (name !== 'pearl' && !half) return () => {};
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
    }
    gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); }
    return {p, u};
  };
  const FULL = 'out vec2 q;void main(){vec2 c=vec2((gl_VertexID<<1)&2,gl_VertexID&2);q=c;gl_Position=vec4(c*2.-1.,0,1);}';
  // A flat grid is carried through a map. Where it folds or bunches up, the light adds up: brightness = old area / new area.
  const SHEET = {
    water: `uniform vec2 A;uniform float T,S,D;uniform vec4 w[14];
      vec2 bend(vec2 p){vec2 g=vec2(0);for(int i=0;i<14;i++){vec2 k=w[i].xy;g+=k*w[i].z*cos(dot(k,p)+w[i].w+T*sqrt(length(k))*1.05+S*float(i*i+3));}return g;}
      vec2 map(vec2 p){return p-D*bend(p);}`,
    silk: `uniform vec2 A;uniform float T,S,D;uniform vec4 w[14];
      vec2 map(vec2 p){float u=p.x*1.25,v=p.y*2.1,t=T*.16+S*2.;
      float y=.36*sin(1.5*v+1.15*u+t)+.21*sin(2.6*v-1.75*u-t*.8+S)+.10*sin(3.7*v+2.9*u+t*1.1)+.20*sin(1.45*u-t*.5+S);
      float x=u*A.x*1.02+.22*sin(1.2*v-.9*u+t*.6)+.08*sin(2.7*v+2.1*u-t);return vec2(x,y*1.5-.04);}`};
  const VERT = k => SHEET[k] + `uniform ivec2 N;${k === 'silk' ? 'centroid ' : ''}out vec2 o;${k === 'silk' ? 'centroid ' : ''}out float f;void main(){int t=gl_VertexID/6,c=gl_VertexID%6;
    ivec2 i=ivec2(t%N.x,t/N.x)+ivec2((c==1||c==4||c==5)?1:0,(c==2||c==3||c==4)?1:0);
    vec2 p=(vec2(i)/vec2(N)*2.-1.)*${k === 'water' ? '(A+vec2(.35))' : 'vec2(1.15,1.)'},m=map(p);o=p;f=1.;gl_Position=vec4(m/A,0,1);
    ${k === 'silk' ? 'const float e=.004;vec2 a=(map(p+vec2(e,0))-m)/e,b=(map(p+vec2(0,e))-m)/e;float j=a.x*b.y-a.y*b.x;f=smoothstep(0.,.55,1.-abs(p.y))/sqrt(j*j+.03);' : ''}}`;
  const FRAG = k => `uniform float P;${k === 'silk' ? 'centroid ' : ''}in vec2 o;${k === 'silk' ? 'centroid ' : ''}in float f;out vec4 c;void main(){` + (k === 'silk' ? `float g=clamp(f,0.,7.);c=vec4(g,g*(.5+.5*sin(o.x*2.1+o.y*1.5+.4)),g,1);}`
    : `vec2 a=dFdx(o),b=dFdy(o);float r=min(abs(a.x*b.y-a.y*b.x)*P,40.);c=vec4(r,r,r,1);}`);
  const TONE = {
    water: `uniform sampler2D t;in vec2 q;out vec4 c;uniform float M;void main(){vec3 l=texture(t,q).rgb;vec3 e=1.-exp(-max(l-.28,0.)*.62);
      vec3 deep=mix(vec3(.50,.80,.93),vec3(.70,.90,.965),smoothstep(0.,1.1,q.y+.25*q.x));vec3 k=mix(deep,vec3(1),e*vec3(.93,.95,.98));k=mix(k,k*vec3(.93,.97,.99),(1.-smoothstep(.0,.7,l.g))*.55);c=vec4(k,1);}`,
    silk: `uniform sampler2D t;in vec2 q;out vec4 c;uniform float M;void main(){vec2 s=texture(t,q).rg;float l=s.r,w=s.g/max(l,1e-4);float e=1.-exp(-l*.52);
      vec3 base=mix(vec3(.045,.048,.062),vec3(.060,.064,.084),q.y);vec3 tint=mix(vec3(.34,.47,1.),vec3(1.,.58,.44),smoothstep(.15,.85,w));vec3 k=base+tint*e*.46+vec3(1.,.90,.86)*pow(e,3.)*.46;c=vec4(k,1);}`};
  const FILM = `uniform sampler2D t;uniform vec2 A;uniform float T,S,M;in vec2 q;out vec4 c;
    vec2 h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453)*2.-1.;}
    float n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(dot(h(i),f),dot(h(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h(i+vec2(0,1)),f-vec2(0,1)),dot(h(i+1.),f-1.),u.x),u.y);}
    void main(){vec2 p=(q*2.-1.)*A+S*7.3;float s=T*.035;vec2 a=vec2(n(p*.55+s),n(p*.55+vec2(5.2,1.3)-s));vec2 b=vec2(n(p*.7+1.9*a+vec2(1.7,9.2)+s*.8),n(p*.7+1.9*a+vec2(8.3,2.8)-s*.6));
      float d=.17+.20*n(p*.42+1.5*b)+.17*(1.-q.y)+.05*q.x;vec3 k=texture(t,vec2(clamp(d,.02,.98),.5)).rgb;float y=dot(k,vec3(.3,.59,.11));vec3 ch=k-y;
      vec2 g=vec2(dFdx(d),dFdy(d))/fwidth(q.y);float r=dot(g,normalize(vec2(-.5,.85)));
      k=vec3(.945,.948,.958)+ch*.115+clamp(r,-.6,.6)*.075+smoothstep(.16,.5,r)*.03;c=vec4(k,1);}`;
  const quad = name === 'pearl' ? prog(FULL, FILM) : prog(FULL, TONE[name]), sheet = name === 'pearl' ? null : prog(VERT(name), FRAG(name));
  const rand = (s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 1 | 0, (s >>> 0) / 4294967296))(20261217);
  const waves = new Float32Array(56);
  for (let i = 0; i < 14; i++) { const k = 2.2 * 1.19 ** i, a = rand() * 6.2832; waves.set([k * Math.cos(a), k * Math.sin(a), .34 / (k * k) * (.75 + .5 * rand()), rand() * 6.2832], i * 4); }
  const tex = gl.createTexture(), fb = gl.createFramebuffer(), ms = gl.createFramebuffer(), rb = gl.createRenderbuffer(); let tw = 0, th = 0;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  if (name === 'pearl') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, DH_FILM.length / 6, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, Uint8Array.from(DH_FILM.match(/../g), x => parseInt(x, 16)));
  const draw = (v, time) => {
    const r = v.c.getBoundingClientRect(), d = devicePixelRatio || 1, z = name === 'silk' ? Math.min(2, d * 2) : Math.min(d, 1.5), w = Math.round(r.width * z), h = Math.round(r.height * z);
    if (!w || !h) return;
    if (gl.canvas.width !== w || gl.canvas.height !== h) { gl.canvas.width = w; gl.canvas.height = h; }
    if (v.c.width !== w || v.c.height !== h) { v.c.width = w; v.c.height = h; }
    const s = v.zoom * h / ((name === 'silk' ? 400 : 340) * z), A = [s * w / h, s]; gl.viewport(0, 0, w, h);
    if (sheet) {
      if (tw !== w || th !== h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA16F, w, h); tw = w; th = h; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const {p, u} = sheet, n = name === 'water' ? [Math.round(150 * Math.max(1, w / h)), 150] : [300, 420]; gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform2fv(u.A, A); gl.uniform1f(u.T, time); gl.uniform1f(u.S, v.seed); gl.uniform4fv(u.w, waves); gl.uniform2iv(u.N, n); gl.uniform1f(u.P, w * h / (4 * A[0] * A[1]) * (name === 'water' ? 1 : .42));
      for (const [i, d] of name === 'water' ? [[0, .94], [1, 1], [2, 1.06]] : [[-1, 1]]) { if (i >= 0) gl.colorMask(i === 0, i === 1, i === 2, true); gl.uniform1f(u.D, d * .62); gl.drawArrays(gl.TRIANGLES, 0, n[0] * n[1] * 6); }
      gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.useProgram(quad.p); if (quad.u.A) gl.uniform2fv(quad.u.A, A); if (quad.u.T) gl.uniform1f(quad.u.T, time); if (quad.u.S) gl.uniform1f(quad.u.S, v.seed); gl.drawArrays(gl.TRIANGLES, 0, 3);
    v.x.drawImage(gl.canvas, 0, 0); v.c.classList.add('on');
  };
  let dead = false; const views = [], add = (host, zoom, seed, cls) => { const c = document.createElement('canvas'); c.className = 'dh-light ' + cls; c.setAttribute('aria-hidden', 'true'); host.prepend(c); const v = {c, x: c.getContext('2d'), zoom, seed, seen: false, host}; views.push(v); return v; };
  document.querySelectorAll('body [data-light]').forEach((g, i) => add(g, 1.15, 1.37 * i + .4, 'dh-panel'));
  if (!views.length) add(document.body, name === 'silk' ? 1.05 : 1.5, 9.1, 'dh-top');
  let last = 0, slow = 0, run = true; const clock = t => 20 + t / 1000;
  const paint = t => views.forEach(v => v.seen && draw(v, clock(t)));
  const loop = t => {
    if (still.matches || !run || dead || document.hidden) return;
    if (t - last > 30) { const a = performance.now(); paint(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); slow = slow * .8 + (performance.now() - a) * .2; last = t; if (slow > 22) run = false; }
    requestAnimationFrame(loop);
  };
  const see = new IntersectionObserver(es => { es.forEach(e => { const v = views.find(v => v.c === e.target); v.seen = e.isIntersecting; if (v.seen && !dead) draw(v, clock(performance.now())); }); }, {rootMargin: '80px'});
  views.forEach(v => see.observe(v.c));
  const size = new ResizeObserver(() => paint(performance.now())), again = () => requestAnimationFrame(loop); size.observe(document.documentElement);
  document.addEventListener('visibilitychange', again); still.addEventListener('change', again); again();
  return () => {
    dead = true; see.disconnect(); size.disconnect(); document.removeEventListener('visibilitychange', again); still.removeEventListener('change', again);
    views.forEach(v => v.c.remove()); gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}
{ let stop = dhLight(DemoHall.theme); addEventListener('themechange', e => { stop(); stop = dhLight(e.detail); }); }
