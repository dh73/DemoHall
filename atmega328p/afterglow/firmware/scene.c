/*
 * Afterglow — a fixed-point ray tracer for an 8-bit AVR.
 * All positions use one common world unit. Pixel rays share the eye (0,0,0)
 * and the z=80 image plane. Y points up. The checker plane lies at y=-20.
 */
#include <stdint.h>

#ifdef __AVR__
#include <avr/io.h>
#include <avr/pgmspace.h>
#define FLASH PROGMEM
#define READ8(a,i) pgm_read_byte(&(a)[i])
#define READ16(a,i) pgm_read_word(&(a)[i])
#else
#include <stdio.h>
#include <stdlib.h>
#define FLASH
#define READ8(a,i) ((a)[i])
#define READ16(a,i) ((a)[i])
#endif

#define W 112
#define H 72
#define F 80
#define HORIZON 32
#define FLOOR_Y (-20)
#define FAR 480
#define RGB(r,g,b) (uint16_t)(((uint16_t)((r)>>3)<<11)|(((g)>>2)<<5)|((b)>>3))

/* Each material is rendered in native RGB565. */
static const uint16_t atmosphere[] FLASH = {
 RGB(255,141,122),RGB(246,117,129),RGB(227,95,140),RGB(207,78,148),
 RGB(185,66,152),RGB(160,56,150),RGB(137,49,146),RGB(116,42,139),
 RGB(96,38,129),RGB(79,33,119),RGB(65,31,108),RGB(52,29,97),
 RGB(43,26,87),RGB(35,24,78),RGB(29,22,69),RGB(25,20,62)
};
static const uint16_t twilight[] FLASH = {
 RGB(255,211,134),RGB(254,175,114),RGB(238,146,117),RGB(213,122,125),
 RGB(183,106,135),RGB(153,92,139),RGB(125,82,139),RGB(97,73,135),
 RGB(74,66,128),RGB(57,59,116),RGB(44,53,107),RGB(33,46,98),
 RGB(26,40,89),RGB(21,35,79),RGB(17,31,69),RGB(13,27,60)
};
static const uint16_t sunlight[] FLASH = {
 RGB(255,115,103),RGB(255,135,91),RGB(255,162,84),RGB(255,184,86),
 RGB(255,195,96),RGB(255,207,106),RGB(255,219,132),RGB(255,230,159),
 RGB(255,236,172),RGB(255,240,180),RGB(255,243,189),RGB(255,245,193)
};
static const int8_t wave[] FLASH = {
 0,3,6,9,11,13,15,16,16,16,15,13,11,9,6,3,
 0,-3,-6,-9,-11,-13,-15,-16,-16,-16,-15,-13,-11,-9,-6,-3
};
/* Mountain profiles are interpolated between four-pixel-spaced samples. */
static const uint8_t ridge[] FLASH = {
 3,5,8,7,10,14,12,9,7,8,5,3,6,7,5,4,2,4,3,1,3,4,5,7,8,6,4,5,3,4,6,4
};
static const uint8_t foothills[] FLASH = {
 2,2,3,4,5,3,2,3,4,3,2,2,3,1,2,3,2,1,2,2,1,2,1,2,3,2,3,5,4,3,2,1
};
static const uint16_t floor_ramp[] FLASH = {
 RGB(86,69,101),RGB(83,66,101),RGB(76,58,96),RGB(68,53,91),
 RGB(62,48,85),RGB(56,43,78),RGB(50,40,75),RGB(46,38,72),
 RGB(95,85,128),RGB(98,91,140),RGB(97,93,147),RGB(91,91,149),
 RGB(83,89,149),RGB(76,84,145),RGB(67,81,137),RGB(61,75,130)
};

typedef struct {
 int8_t x, y, z, radius;
 int8_t left, right, top, bottom;
 uint8_t inv_radius, material;
 int16_t constant;
} Sphere;

static Sphere balls[3];
/* Pixel-to-sphere membership is recomputed for each scanline, using 112
 * bytes instead of a framebuffer. Several immutable row terms are shared. */
static uint8_t candidates[W], shadow_mask;
static int16_t row_b[3], row_z;

static uint8_t phase, alternate;
static int8_t sun_x;
static int8_t steer_x, steer_y;

static int16_t clamp16(int16_t v,int16_t low,int16_t high) {
 if (v < low) return low;
 return v > high ? high : v;
}

static int16_t abs16(int16_t v) { return v < 0 ? -v : v; }

static void sphere(uint8_t i,int8_t x,int8_t y,int8_t z,int8_t r) {
 Sphere *s=&balls[i];
 s->x=x; s->y=y; s->z=z; s->radius=r; s->material=i;
 s->constant=x*x+y*y+z*z-r*r;
 s->inv_radius=(256+r/2)/r;
 /* Project the eight corners of the sphere's box conservatively. */
 const int16_t z0=z-r, z1=z+r;
 int16_t a=x-r, b=x+r, c=y-r, d=y+r;
 s->left=(int8_t)(a*F/(a<0?z0:z1)-1);
 s->right=(int8_t)(b*F/(b>0?z0:z1)+1);
 s->bottom=(int8_t)(c*F/(c<0?z0:z1)-1);
 s->top=(int8_t)(d*F/(d>0?z0:z1)+1);
}

static void set_frame(uint8_t keys) {
 steer_x=(int8_t)clamp16(steer_x + !!(keys&2) - !!(keys&1),-9,9);
 steer_y=(int8_t)clamp16(steer_y + !!(keys&4) - !!(keys&8),-2,9);
 alternate=(keys&32)!=0;
 int8_t q=(int8_t)READ8(wave,phase);
 int8_t t=(int8_t)READ8(wave,(phase+8)&31);
 sun_x=23+t/8;
 sphere(0,-15+q/3+steer_x,1+steer_y+(16-t)/12,72,18);
 sphere(1,14-q/2,-8+(t+16)/10,64+t/4,11);
 sphere(2,35+t/4,-13+(q+16)/12,95,7);
}

#ifndef AFTERGLOW_EXACT_REFERENCE
#include "tables.inc"
#endif

/* The reciprocal underestimates n/d by at most one for 16-bit n. */
static int16_t divide_small(int16_t n,uint8_t d) {
#ifdef AFTERGLOW_EXACT_REFERENCE
 return n/(int16_t)d;
#else
 uint16_t m=(uint16_t)abs16(n);
 uint16_t q=(uint32_t)m*READ16(reciprocal,d)>>16;
 if (m-q*d>=d) q++;
 return n<0 ? -(int16_t)q : (int16_t)q;
#endif
}

/* Start above the low 16 bits, then consume two bits per iteration. */
static uint16_t isqrt32(uint32_t a) {
#ifdef AFTERGLOW_EXACT_REFERENCE
 uint16_t lo=0, hi=2048;
 while (lo+1<hi) {
   uint16_t mid=(lo+hi)/2;
   if ((uint32_t)mid*mid<=a) lo=mid;
   else hi=mid;
 }
 return lo;
#else
 uint8_t high=a>>16;
 uint16_t root=READ8(root_high,high), rem=high-root*root;
 uint16_t low=(uint16_t)a;
 for (uint8_t i=0;i<8;i++) {
   rem=(rem<<2)|(low>>14); low<<=2;
   uint16_t trial=(root<<2)+1;
   root<<=1;
   if (rem>=trial) { rem-=trial; root++; }
 }
 return root;
#endif
}

static void prepare_row(int8_t dy) {
 for (uint8_t x=0;x<W;x++) candidates[x]=0;
 row_z=dy<0?divide_small(-F*FLOOR_Y,-dy):FAR;
 shadow_mask=0;
 for (uint8_t i=0;i<3;i++) {
   const Sphere *s=&balls[i];
   uint8_t bit=1u<<i;
   row_b[i]=dy*s->y+F*s->z;
   if (abs16(2*(s->z-row_z)-(s->y-FLOOR_Y))<=3*s->radius) shadow_mask|=bit;
   if (dy<s->bottom || dy>s->top) continue;
   uint8_t lo=(uint8_t)clamp16(s->left+W/2,0,W);
   uint8_t hi=(uint8_t)clamp16(s->right+W/2+1,0,W);
   for (uint8_t x=lo;x<hi;x++) candidates[x]|=bit;
 }
}

/* Return the nearer positive root as Q8 ray distance. A common eye and
 * conservative projected boxes let empty pixels skip most quadratics. */
static uint16_t intersect(uint8_t i,int8_t dx,uint16_t a) {
 const Sphere *s=&balls[i];
 int16_t b=dx*s->x+row_b[i];
 int32_t disc=(int32_t)b*b-(int32_t)a*s->constant;
 if (disc<0) return UINT16_MAX;
 uint16_t n=(uint16_t)(b-(int16_t)isqrt32((uint32_t)disc));
#ifdef AFTERGLOW_EXACT_REFERENCE
 return (uint16_t)(((uint32_t)n<<8)/a);
#else
 /* Quantize the divisor to 32-wide buckets, then correct in integer space. */
 uint16_t q=(uint32_t)n*READ16(ray_rcp,(a>>5)-200)>>16;
 int32_t rem=((uint32_t)n<<8)-(uint32_t)q*a;
 while (rem<0) { q--; rem+=a; }
 return q+(rem>=a);
#endif
}

static uint8_t ridge_at(uint8_t x,uint8_t near) {
 uint8_t i=(x>>2)&31, f=x&3;
 uint8_t a=near?READ8(foothills,i):READ8(ridge,i);
 uint8_t b=near?READ8(foothills,(i+1)&31):READ8(ridge,(i+1)&31);
 return (a*(4-f)+b*f)>>2;
}

/* Coordinates are ray slopes multiplied by the focal length. Distant scene
 * features use direction alone, so mirror rays sample the same sun and hills. */
static uint16_t sky(int16_t x,int16_t y,uint8_t forward) {
 uint8_t h=(uint8_t)clamp16(y,0,90);
 uint8_t ux=(uint8_t)(x+56);
 if (forward) {
   if (h<6 && h<=ridge_at(ux,1)) return RGB(56,34,76);
   if (h<15 && h<=ridge_at(ux+2,0)) return RGB(113,56,110);
   int16_t sx=x-sun_x, sy=y-12;
   if (abs16(sx)<=13 && abs16(sy)<=13 && sx*sx+sy*sy<=156) {
     if (sy>-4 || (h%4)!=0) return READ16(sunlight,(uint8_t)(sy+13)*11/26);
   }
   /* A few stable pixel stars, cross-shaped highlights on the brightest. */
   if (y>13 && y<55) {
     uint8_t v=(uint8_t)(ux*71u+(uint8_t)y*101u+((ux>>2)^(uint8_t)y)*43u);
     if (v==19 || v==67) return RGB(246,208,222);
     if ((ux==15 && y>=19 && y<=21) || (y==20 && ux>=14 && ux<=16))
       return RGB(241,200,222);
   }
 }
 uint8_t k=(uint8_t)clamp16((h + ((ux^(uint8_t)y)&1))>>1,0,15);
 if (forward && abs16(x-sun_x)+abs16(y-12)<24 && k>1) k-=2;
 return alternate ? READ16(twilight,k) : READ16(atmosphere,k);
}

/* Intersection points, including mirror hits, share this world-space floor. */
static uint16_t ground(int16_t x,int16_t z,uint8_t shadow) {
 uint16_t tile_z=(uint16_t)(z+phase);
 uint8_t parity=(((uint16_t)x>>4)^(tile_z>>4))&1;
 uint8_t band=(uint8_t)clamp16((155-clamp16(z,-32,155))>>4,0,7);
 uint8_t ix=(uint8_t)x&15, iz=(uint8_t)tile_z&15;
 uint16_t c=READ16(floor_ramp,(parity<<3)+band);
 if ((ix==0 || iz==0) && z<230) c=RGB(154,112,157);
 else if (z<120 && ((ix==1 && iz<3) || (iz==1 && ix<3))) c=RGB(116,100,146);
 if (shadow==2) c=(c>>1)&0x7bef;
 if (shadow==1) c=((c>>1)&0x7bef)+((c>>2)&0x39e7);
 return c;
}

/* Directional light points from a floor point toward (-1,2,1).
 * The cross product of the center offset with L gives squared distance to
 * that ray. A horizontal rejection box removes distant candidates first. */
static uint8_t in_shadow(int16_t x,int16_t z) {
 for (uint8_t i=0,mask=shadow_mask;mask;i++,mask>>=1) {
   if (!(mask&1)) continue;
   const Sphere *s=&balls[i];
   int16_t y=s->y-FLOOR_Y, ax=s->x-x, az=s->z-z, rr=s->radius;
   if (abs16(2*ax+y)>3*rr) continue;
   int16_t u=y-2*az, v=-az-ax, w=2*ax+y;
   int16_t d2=u*u+v*v+w*w;
   if (-ax+2*y+az>0 && d2<=6*rr*rr) return d2<=4*rr*rr?2:1;
 }
 return 0;
}

static uint16_t environment(int16_t rx,int16_t ry,int16_t rz,
                            int16_t px,int16_t py,int16_t pz) {
 if (ry<0) {
   int16_t x=px+divide_small(rx*(py-FLOOR_Y),-ry);
   int16_t z=pz+divide_small(rz*(py-FLOOR_Y),-ry);
   if (abs16(z)<FAR && abs16(x)<FAR) return ground(x,z,0);
 }
 int16_t den=(int16_t)abs16(rz);
 if (den<16) den=16;
 return sky((int16_t)clamp16(divide_small(rx*F,(uint8_t)den),-110,110),
            (int16_t)clamp16(divide_small(ry*F,(uint8_t)den),0,90),rz>0);
}

static uint16_t metal(const Sphere *s,int8_t dx,int8_t dy,uint16_t t) {
 int16_t hx=(int16_t)dx*(int16_t)t;
 int16_t hy=(int16_t)dy*(int16_t)t;
 int16_t hz=(int16_t)F*(int16_t)t;
 int16_t px=hx>>8;
 int16_t py=hy>>8;
 int16_t pz=hz>>8;
 /* Compute Q5 unit normal from Q4 hit coordinates; the ray/normal dot is
  * evaluated before reflection to preserve subpixel shading at silhouettes. */
 int16_t nx=((hx>>4)-16*s->x)*s->inv_radius>>7;
 int16_t ny=((hy>>4)-16*s->y)*s->inv_radius>>7;
 int16_t nz=((hz>>4)-16*s->z)*s->inv_radius>>7;
 int16_t dot=(dx*nx+dy*ny+F*nz)>>4;
 int16_t rx=dx-((dot*nx)>>5), ry=dy-((dot*ny)>>5), rz=F-((dot*nz)>>5);
 uint16_t col=environment(rx,ry,rz,px,py,pz);
 int16_t light=clamp16((-nx+2*ny-nz)>>2,0,30);
 int16_t r=(col>>11),g=(col>>5)&63,b=col&31;
 if (s->material==0) { /* silver-blue mirror */
   r=(r*6+6+light*3)/8; g=(g*6+20+light*6)/8; b=(b*6+28+light*3)/8;
 } else if (s->material==1) { /* brushed copper */
   r=(r*4+46+light*4)/8; g=(g*2+35+light*5)/8; b=(b*2+29+light)/8;
 } else { /* blue-green enamel */
   r=(r*3+10+light)/8; g=(g*3+65+light*6)/8; b=(b*3+60+light*2)/8;
 }
 /* Reflection of a broad white studio strip high behind the eye. */
 if (ry>13 && rz<-12) {
   int16_t u=rx+28, v=(ry-44)>>1;
   if (abs16(u)<16 && abs16(v)<20) {
     int16_t d=u*u+v*v;
     if (d<320) {
       uint8_t gloss=(320-d)>>4;
       r+=gloss; g+=2*gloss; b+=gloss;
     }
   }
 }
 r=clamp16(r,0,31); g=clamp16(g,0,63); b=clamp16(b,0,31);
 return (uint16_t)(((uint16_t)r<<11)|(g<<5)|b);
}

static uint16_t pixel(int8_t dx,int8_t dy,uint16_t a) {
 uint16_t tmin=UINT16_MAX; const Sphere *hit=0;
 for (uint8_t i=0,mask=candidates[dx+W/2];mask;i++,mask>>=1) {
   if (!(mask&1)) continue;
   uint16_t t=intersect(i,dx,a);
   if (t<tmin) { tmin=t; hit=&balls[i]; }
 }
 if (hit) return metal(hit,dx,dy,tmin);
 if (row_z<FAR) {
   int16_t x=divide_small(-dx*FLOOR_Y,-dy);
   return ground(x,row_z,in_shadow(x,row_z));
 }
 return sky(dx,dy,1);
}

#ifdef __AVR__
static inline void lcd_write(uint8_t byte,uint8_t dc) {
 PORTB=dc; PORTD=byte; PORTB=dc|1;
}
#else
static FILE *output;
#endif

static void render(uint8_t keys) {
 set_frame(keys);
#ifdef __AVR__
 lcd_write(0x2c,0);
#endif
 for (int8_t y=0;y<H;y++) {
   int8_t dy=HORIZON-y;
   prepare_row(dy);
   for (int8_t x=0;x<W;x++) {
     int8_t dx=x-W/2;
     uint16_t color=pixel(dx,dy,(uint16_t)(dx*dx+dy*dy+F*F));
#ifdef __AVR__
     lcd_write((uint8_t)(color>>8),2); lcd_write((uint8_t)color,2);
#else
     fputc(color>>8,output); fputc(color&255,output);
#endif
   }
 }
 if (!(keys&16)) phase=(phase+1)&31;
}

#ifdef __AVR__
int main(void) {
 PORTB=1; DDRB=3; DDRD=0xff;
 for (;;) render(PINC&63);
}
#else
int main(int argc,char **argv) {
 if (argc<3 || argc>4) {
   fprintf(stderr,"Usage: %s frames output.rgb565 [decimal-key-mask]\n",argv[0]); return 2;
 }
 char *end=0;
 long count=strtol(argv[1],&end,10);
 if (*end || count<1 || count>10000) return 2;
 long keys=argc==4?strtol(argv[3],&end,0):0;
 if (*end || keys<0 || keys>63) return 2;
 output=fopen(argv[2],"wb"); if (!output) { perror(argv[2]); return 1; }
 for (long i=0;i<count;i++) render((uint8_t)keys);
 int failed=ferror(output); return fclose(output)!=0 || failed;
}
#endif
