// scene.ts — GLSL for Brian Sun: the Golden Sea, with his head as the sun. Every cell is a character on the text grid.
import type { HeadRect } from './stage'

// Glyph strip (index order matters, see G_* below). Block cells are drawn as geometry.
export const GLYPHS = " .'-_~=≈^*:+,|/\\"

// Where the horizon sits, as a share of the window height, and how deep his head floats in it.
export const HZ = { wide: .72, narrow: .84 }
export const FLOAT = .87

// His head sits on the horizon, where the sun was. `cellH` is the text row height.
export const headRect = (w: number, h: number, cellH: number): HeadRect => {
  const small = w < 760, ch = cellH || 24
  const hz = Math.round(h * (small ? HZ.narrow : HZ.wide) / ch) * ch
  const s = Math.min(h * (small ? .45 : .8), w * (small ? .95 : .52))
  return { x: small ? w * .5 - s * .6 : w * .815 - s * .655, y: hz - s * FLOAT, size: s, cell: Math.max(5, Math.round(s / 88)) }
}

export const SCENE = /* glsl */ `
#define HZ_WIDE ${HZ.wide}
#define HZ_NARROW ${HZ.narrow}
#define G_SP 0.
#define G_DOT 1.
#define G_TICK 2.
#define G_DASH 3.
#define G_LOW 4.
#define G_TILDE 5.
#define G_EQ 6.
#define G_WAVE 7.
#define G_CARET 8.
#define G_STAR 9.
#define G_COLON 10.
#define G_PLUS 11.
#define G_COMMA 12.
#define G_BAR 13.
#define G_SLASH 14.
#define G_BSLASH 15.

vec3 GOLD(){ return toLin(vec3(.96,.72,.34)); }
vec3 PALE(){ return toLin(vec3(1.,.92,.74)); }
vec3 BRONZE(){ return toLin(vec3(.55,.35,.17)); }
vec3 EMBER(){ return toLin(vec3(.85,.40,.13)); }
vec3 DEEP(){ return toLin(vec3(.09,.17,.15)); }

float hzY(){ float f=uRes.x<760.?HZ_NARROW:HZ_WIDE; return floor(uRes.y*f/uCell.y+.5)*uCell.y; }
float riseT(){ return smoothstep(.1,3.2,uTime); }
// a command makes the sun flare
float flare(){ return exp(-uPulse*1.5)*smoothstep(0.,.12,uPulse); }
// how far below its resting place the head still is, in whole head pixels
float sunk(){ float r=riseT(); r=1.-(1.-r)*(1.-r); return floor((1.-r)*uHead.z*.76/uHeadCell)*uHeadCell; }
// sun: xy middle of the face, z radius
vec3 sunAt(float hz){ return vec3(uHead.x+uHead.z*.655,uHead.y+uHead.z*.45+sunk(),uHead.z*.31); }
// his face as emitted light: tone 0..1 drives both colour and how full each block is
// (local contrast: the lit side keeps its nose and brow instead of burning out)
float tone(Head h){
  float l=pow(h.lum,.5), b=pow(lum(toLin(textureLod(uFace,h.uv,5.6).rgb)),.5);
  return smoothstep(.04,.98,mix(l,.5+(l-b)*1.55,.5)*.97);
}
// the original sun's own ramp, ember through peach to cream; higher on the head is paler
vec3 heat(float v, float up){
  return mix(EMBER()*.55,PALE()*1.05,smoothstep(.05,.95,v*.85+up*.14+.06))*mix(.3,1.,smoothstep(0.,.5,v));
}
// the calm in the lee of the text column: 1 where shell text sits
float leeAt(vec2 c){
  if(uCaret.y<1.) return 0.;
  float right=uCell.x*(4.+62.);
  float bottom=uCaret.y+uCell.y*1.2;
  return smoothstep(right+uCell.x*10.,right,c.x)*smoothstep(bottom+uCell.y*2.5,bottom,c.y);
}

struct Sea { float h; float a; vec2 g; float ak; };
void wv(inout Sea s, vec2 P, vec2 foot, vec2 dir, float lam, float amp, float ph){
  dir=normalize(dir); float k=6.2832/lam;
  float f=abs(dir.x)*foot.x+abs(dir.y)*foot.y;
  float a=amp*exp(-k*k*f*f*.4);
  float p=k*dot(dir,P)-1.1*sqrt(k)*uTime+ph;
  s.h+=a*sin(p); s.g+=a*k*dir*cos(p); s.a+=a; s.ak+=a*k;
}

vec3 scene(vec2 px){
  vec2 cell=floor(px/uCell), local=fract(px/uCell);
  vec2 c=(cell+.5)*uCell;
  float hz=hzY(), D=uRes.y-hz;
  vec3 sun=sunAt(hz); vec2 sc=sun.xy; float R=sun.z;
  float rise=riseT();
  float lee=leeAt(c);
  float tw=floor(uTime*6.);
  vec3 col=vec3(0);

  // ── his head is the sun ──
  if(c.y<hz){
    Head h=headAt(px-vec2(0,sunk()));
    if(h.mask>.5){
      float up=clamp((sc.y-px.y)/R,-1.,1.);
      float v=tone(h);
      // sliced like a setting sun: slots on the text rows, widening toward the sea
      float below=clamp((hz-c.y)/(R*.8),0.,1.);
      float n=floor(8.*mix(.5,1.,smoothstep(0.,1.,below))+.5);
      float on=step(1.-n/8.,local.y);
      float boil=.9+.2*fbm(vec2(px.x*.012,px.y*.012+uTime*.16));
      float body=headChar(mix(h.lum,v,.4),fract(px/uHeadCell));
      // mostly his own colours from the photo, lit by the sun's
      vec3 hot=mix(h.photo*1.5*vec3(1.06,.97,.74),heat(v,up),.5)*boil*(1.+.7*flare());
      if(uPulseKind<-.5) hot*=mix(vec3(1),vec3(1.,.45,.3),flare());
      return (hot*body+EMBER()*.012)*on*mix(1.,.022,uCover);
    }
  }

  if(c.y<hz){
    // ── sky ──
    {
      float dist=length(c-sc);
      float glow=exp(-max(dist-R,0.)/(R*.4))*rise*(1.+.8*flare());
      float haze=exp(-(hz-c.y)/(uCell.y*1.6))*(.15+.85*exp(-abs(c.x-sc.x)/(uRes.x*.25)))*rise;
      float r=hash(cell+vec2(3.1,7.7));
      float idx=G_SP;
      if(r<haze&&(hz-c.y)<uCell.y*2.) idx=r<haze*.35?G_LOW:G_DASH;
      // a gilded corona: sixteen rays of type, long and short in turn, turning very slowly
      vec2 dv=c-sc;
      float seg=6.28318/16., ang=atan(dv.y,dv.x)-uTime*.01;
      float k=floor(ang/seg+.5), da=ang-k*seg;
      float rayA=k*seg+uTime*.01;
      vec2 rd=vec2(cos(rayA),sin(rayA));
      float perp=abs(da)*dist;
      float ext=abs(rd.x)*uCell.y+abs(rd.y)*uCell.x;
      float len=mod(k,2.)<.5?2.3:1.7;
      float fall=smoothstep(R*1.16,R*1.3,dist)*(1.-smoothstep(R*(len-.6),R*len,dist));
      float rayL=0.;
      if(perp<ext*.36&&fall>0.&&idx==G_SP&&rd.y<-.34){
        idx=abs(rd.x)>2.4*abs(rd.y)?G_DASH:(abs(rd.y)>2.4*abs(rd.x)?G_BAR:(rd.x*rd.y<0.?G_SLASH:G_BSLASH));
        rayL=(.06+.13*fall)*(1.+2.*flare())*(1.-smoothstep(0.,R*1.1,dist-R*1.2)*.7)*(.55+.45*sin(uTime*1.7+hash(cell*.53)*6.28));
      }
      // rays stop short of the greeting
      rayL*=max(smoothstep(uArtRect.x+uArtRect.z+uCell.x*2.,uArtRect.x+uArtRect.z+uCell.x*7.,c.x),smoothstep(uArtRect.y+uArtRect.w,uArtRect.y+uArtRect.w+uCell.y*2.,c.y));
      float lit=glow*.22+haze*.3+rayL*rise;
      col=mix(BRONZE(),GOLD(),glow)*lit*glyph(local,idx)*(1.-.9*lee);
    }
  } else {
    // ── sea ──
    float dy=max(c.y-hz,1.);
    float near=dy/D, z=1.06/(near+.06);
    vec2 P=vec2((c.x-uRes.x*.5)/D*z,z);
    vec2 foot=vec2(uCell.x/D*z,uCell.y*z*z/(D*1.06)*.12);
    float swell=1.;
    if(uPulseKind>3.5) swell+=1.2*smoothstep(0.,1.5,uPulse)*(1.-smoothstep(6.,9.,uPulse));
    Sea s=Sea(0.,0.,vec2(0),0.);
    wv(s,P,foot,vec2(.22,-1.),.52,.06*swell,0.);
    wv(s,P,foot,vec2(-.4,-1.),.34,.034*swell,1.7);
    wv(s,P,foot,vec2(.8,-.6),.2,.014*swell,4.2);
    wv(s,P,foot,vec2(-1.,-.35),.13,.008,2.3);
    wv(s,P,foot,vec2(.3,-1.),.085,.005,5.1);
    float totA=.108*swell+.013;
    float group=.55+.9*noise(vec2(P.x*.7-uTime*.04,P.y*.5+uTime*.22));
    s.h*=group;

    // the pointer's reflection becomes a source of rings
    vec2 ms=uMouse; if(ms.y<hz+uCell.y) ms.y=hz+(hz-ms.y)*.4+uCell.y*1.5;
    float zs=1.06/((ms.y-hz)/D+.06);
    vec2 Ps=vec2((ms.x-uRes.x*.5)/D*zs,zs);
    float rr=length((P-Ps)/vec2(zs*.9,zs*.45));
    float ringP=sin(rr*18.-uTime*4.)*exp(-rr*2.4);
    float bow=exp(-rr*rr*6.);
    s.h+=ringP*.03*s.a/totA;

    // keystrokes drop rings below the caret
    vec2 ks=vec2(uCaret.x+uCell.x*2.,max(uCaret.y+uCell.y*2.,hz+D*.3));
    float zk=1.06/((ks.y-hz)/D+.06);
    vec2 Pk=vec2((ks.x-uRes.x*.5)/D*zk,zk);
    float rk=length((P-Pk)/vec2(zk,zk*.5));
    float r0=(1.-uKey)*.8+.03;
    float ringK=(exp(-pow((rk-r0)/.06,2.))+.6*exp(-pow((rk-r0*.55)/.05,2.)))*uKey;

    // a command sends a set wave from the horizon to the shore
    float pw=0.;
    if(uPulse<3.6){
      float nf=pow(clamp(uPulse/2.8,0.,1.),1.25);                  // front, horizon -> shore
      float w=.025+.08*nf;
      float d=(near-nf)/w;
      pw=exp(-d*d)*(1.-smoothstep(2.7,3.6,uPulse));
      pw*=.65+.7*noise(vec2(c.x/uCell.x*(.05+.25*(1.-nf)),uPulse*.5));  // the set breaks unevenly
      pw+=exp(-pow((near-nf+w*2.2)/w,2.))*.35*(1.-smoothstep(2.4,3.2,uPulse));   // a smaller one behind
    }
    float hn=s.h/max(s.a,1e-4);
    float detail=smoothstep(.05,.5,s.a/totA);
    float hf=noise(vec2(c.x/uCell.x*.45+uTime*.3,cell.y*3.1))*2.-1.;   // far rows: fine chop
    hn=mix(hf*.8,hn,detail);
    hn=max(hn,pw*1.2);
    float slopeZ=-s.g.y/max(s.ak,1e-4);   // >0 faces the sun
    float slopeX=s.g.x/max(s.ak,1e-4);
    float crest=smoothstep(.1,.85,hn);

    // glitter path: under the sun, widening toward the viewer, leaning toward the pointer
    float pxc=sc.x+(uMouse.x-sc.x)*.3*smoothstep(0.,1.,near);
    float wpath=R*(.3+1.4*near);
    float u=(c.x-pxc)/wpath;
    float env=exp(-u*u*.6);
    float facet=exp(-pow(u*.5-slopeX*1.1,2.)*2.5)*smoothstep(-.2,.8,slopeZ*.7+hn*.6);
    float twinkle=step(.5,hash(cell+tw*vec2(.37,.71)));
    float glint=mix(.35+.65*twinkle*step(-.2,hf), facet*1.9, detail);
    float sunUp=smoothstep(.0,.5,(hz-(sc.y-R))/R);
    float sunL=env*glint*rise*sunUp*(1.35-.45*near);
    float molten=exp(-pow((c.x-sc.x)/(R*1.1),2.))*step(dy,uCell.y)*rise*sunUp;  // molten line under the disc
    float skyR=exp(-abs(c.x-sc.x)/(uRes.x*.25))*exp(-dy/(uCell.y*2.5))*.35*rise;     // the glowing sky on the far water

    // pointer bow of light, key rings, set wave
    float light=sunL+skyR*(.4+.6*crest)+molten*1.4;
    light+=bow*(.35+.65*crest)*.85+max(ringP,0.)*exp(-rr*1.3)*.45*(.3+.7*crest);
    light+=ringK*1.1;
    light+=pw*(.25+.75*crest)*(uPulseKind<-.5?.2:.8);

    // the greeting, reflected and broken by the swell
    float refl=0.;
    {
      float off=slopeX*uCell.x*2.5+sin(cell.y*1.9+uTime*1.3)*uCell.x*1.1+sin(cell.y*.7-uTime*.8)*uCell.x*.8;
      vec2 q=vec2(c.x+off,uArtRect.y+uArtRect.w-dy/1.8);
      vec2 ua=(q-uArtRect.xy)/uArtRect.zw;
      if(ua.x>0.&&ua.x<1.&&ua.y>0.&&ua.y<1.) refl=textureLod(uArt,ua,1.).r;
      refl*=(1.-smoothstep(0.,uArtRect.w+uCell.y*2.,uScroll))*exp(-dy/(uArtRect.w*1.4));
      refl*=(.5+.5*smoothstep(-.4,.5,hn))*step(.08,hash(cell*.71+floor(uTime*2.5)));
      refl*=smoothstep(0.,1.5,uTime);
    }
    light+=refl*.4;

    // his face, upside down in the water and broken by the swell
    {
      float off=slopeX*uCell.x*3.+sin(cell.y*1.7+uTime*1.2)*uCell.x*(.5+1.6*near);
      Head m=headAt(vec2(c.x+off,hz-dy/.8-sunk()));
      light+=m.mask*(.12+.95*tone(m))*(.45+.55*smoothstep(-.5,.4,hn))*exp(-dy/(R*1.5))*rise*(1.+.8*flare())*mix(1.,.3,uCover);
    }
    light*=1.-.9*lee;

    // wine-dark water with bronze crests
    float amb=(.01+.085*crest*smoothstep(.05,.7,near))*(1.-.75*lee)*(.15+.85*rise);
    vec3 base=mix(DEEP()*.7,BRONZE()*.5,crest)*amb;

    // the character
    float rh=hash(cell*1.31+vec2(9.2,1.7));
    float idx;
    if(near<.05) idx=rh<.2?G_LOW:G_DASH;
    if(molten>.15) idx=molten>.6?G_EQ:G_DASH;
    else if(hn>.6) idx=near>.5&&hn>.9&&rh<.3?G_CARET:G_TILDE;
    else if(hn>.2) idx=rh<.35?G_TILDE:G_DASH;
    else if(hn>-.35) idx=rh<.45?G_LOW:(rh<.75?G_DOT:G_SP);
    else idx=rh<.2?G_COMMA:G_SP;
    if(refl>.2) idx=hn>.35?G_WAVE:(hn>-.1?G_TILDE:G_DASH);
    if(light>.75&&hn>.0) idx=hn>.45?G_WAVE:G_TILDE;
    if(light>1.1&&twinkle>.5&&rh<.14&&near>.12) idx=G_STAR;
    if(ringK>.35) idx=G_TILDE;
    if(lee>.5&&idx!=G_SP) idx=hn>.3?G_DASH:(rh<.3?G_DOT:G_SP);

    vec3 lc=mix(GOLD(),PALE(),smoothstep(.9,1.7,light));
    vec3 cc=base+lc*light;
    if(uPulseKind<-.5) cc=mix(cc,cc*vec3(1.,.7,.55),pw);
    col=cc*glyph(local,idx);
  }

  // ── greeting: hot metal, sliced like the sun ──
  float a=artAt(px);
  if(a>0.){
    float rows=uArtGrid.y, rowH=uArtRect.w/rows;
    float fy=(px.y-uArtRect.y)/rowH, rn=floor(fy)/max(rows-1.,1.);
    float sub=fract(fy*2.);
    float gap=mix(.14,.45,rn*rn);
    float slot=smoothstep(1.-gap-.08,1.-gap,sub);
    float heat=fbm(vec2(px.x*.01-uTime*.12,px.y*.025+uTime*.04));
    float md=length(px-uMouse);
    float k=(.62+.4*heat+.55*exp(-md/240.))*smoothstep(.0,1.8,uTime);
    vec3 metal=mix(EMBER(),GOLD(),smoothstep(.15,.75,1.-rn*.75+heat*.25));
    metal=mix(metal,PALE(),smoothstep(1.,1.45,k));
    col=mix(col,metal*k*1.1,a*(1.-slot*.94));
  }
  return col;
}
`
