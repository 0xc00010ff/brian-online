// stage.ts — full-screen WebGL2 backdrop for the terminal.
// Scene (linear light, HDR) -> bloom mip chain -> composite (tone, grain, sRGB).
// A scene supplies GLSL defining `vec3 scene(vec2 px)`; px is CSS px, y-down.

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`

const LIB = `#version 300 es
precision highp float;
uniform vec2 uRes;        // viewport, css px
uniform float uDpr;
uniform float uTime;      // seconds (slowed under prefers-reduced-motion)
uniform vec2 uMouse;      // smoothed pointer, css px
uniform vec2 uCell;       // one text character cell, css px
uniform float uScroll;    // terminal scrollTop, css px
uniform vec2 uCaret;      // caret centre, css px
uniform float uKey;       // typing energy 0..1, jumps per keystroke and decays
uniform float uPulse;     // seconds since last command (large if none)
uniform float uPulseKind; // 1 projects 2 books 3 contact 4 vibes 0 other -1 error
uniform float uReady;     // seconds since boot finished (0 while booting)
uniform sampler2D uFace;
uniform sampler2D uDepth;
uniform vec3 uHead;       // head square: x, y, size in css px
uniform float uHeadCell;  // head pixel-cell size, css px
uniform vec2 uGaze;       // smoothed head rotation (y, x), radians
uniform sampler2D uArt;   // greeting coverage (r), g = per-cell row/col free
uniform vec4 uArtRect;    // greeting box: x, y, w, h css px (moves with scroll)
uniform float uCover;     // 0..1 how much text currently runs over the head (small screens)
uniform vec2 uArtGrid;    // greeting cols, rows
uniform sampler2D uAtlas; // glyph strip, dark -> light order is up to the direction
uniform float uGlyphs;    // glyph count in the strip
out vec4 outColor;

const float PI = 3.14159265;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.7; a*=.5; } return s; }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
vec3 toLin(vec3 c){ return pow(c,vec3(2.2)); }   // use for sRGB hex colours
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }

// Coverage of glyph #idx at local 0..1 coords inside a character cell.
float glyph(vec2 local, float idx){
  idx=clamp(floor(idx),0.,uGlyphs-1.);
  local=clamp(local,.002,.998);
  return textureLod(uAtlas,vec2((idx+local.x)/uGlyphs,local.y),0.).r;
}
// Greeting coverage at px. 0 outside its box.
float artAt(vec2 px){
  vec2 u=(px-uArtRect.xy)/uArtRect.zw;
  if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))) return 0.;
  return textureLod(uArt,u,0.).r;
}

// ── the head ─────────────────────────────────────────────────────────────
// Same block alphabet and thresholds as the original site's ASCII effect.
float headChar(float b, vec2 p){
  vec2 g=floor(p*4.);
  if(b<.2)  return (g.x==1.&&g.y==1.)?.3:0.;
  if(b<.35) return ((g.x==1.||g.x==2.)&&(g.y==1.||g.y==2.))?1.:0.;
  if(b<.5)  return (g.y==1.||g.y==2.)?1.:0.;
  if(b<.65) return (g.y==0.||g.y==3.)?1.:.5;
  if(b<.8)  return (g.x==0.||g.x==2.||g.y==0.||g.y==2.)?1.:.3;
  return 1.;
}
float breath(){ float t=mod(uTime,7.); float p=t<3.?t/3.:1.-(t-3.)/4.; return p*p*(3.-2.*p); }
struct Head { vec3 photo; float chr; float mask; float lum; float depth; vec2 uv; };
// photo: linear photo colour for this cell   chr: block-pattern coverage here
// mask: 1 inside his silhouette (hard, per cell)   lum: cell brightness
// Classic look = h.photo * h.chr * h.mask
Head headAt(vec2 px){
  Head h;
  vec2 cell=floor(px/uHeadCell), local=fract(px/uHeadCell);
  vec2 q=((cell+.5)*uHeadCell-uHead.xy)/uHead.z;
  q.y+=breath()*.015-.0075;
  q+=vec2(sin(uTime*.7)*.0008+sin(uTime*1.3)*.0005, sin(uTime*.5)*.0005);
  vec2 uv=q;
  for(int i=0;i<5;i++){ float d=textureLod(uDepth,clamp(uv,0.,1.),0.).r; uv=q-uGaze*(d-.35)*.55; }
  h.uv=uv;
  bool inside=uv.x>.012&&uv.x<.985&&uv.y>.0&&uv.y<1.;
  h.depth=inside?textureLod(uDepth,uv,0.).r:0.;
  h.mask=inside?smoothstep(.17,.23,h.depth):0.;
  h.photo=inside?toLin(textureLod(uFace,uv,2.).rgb):vec3(0);
  h.lum=lum(h.photo);
  h.photo*=mix(1.,.16,uCover);
  h.chr=headChar(h.lum,local);
  return h;
}
`

const FOOT = `
void main(){ vec2 px=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr; outColor=vec4(max(scene(px),0.),1.); }`

const DOWN = `#version 300 es
precision highp float; uniform sampler2D t; uniform vec2 s; uniform float first; out vec4 o;
vec3 k(vec3 c){ return first>.5? c/(1.+max(c.r,max(c.g,c.b))*.15):c; }
void main(){ vec2 u=gl_FragCoord.xy*s; vec2 h=s*.5;
 o=vec4((k(texture(t,u).rgb)*4.+k(texture(t,u+h).rgb)+k(texture(t,u-h).rgb)+k(texture(t,u+vec2(h.x,-h.y)).rgb)+k(texture(t,u+vec2(-h.x,h.y)).rgb))/8.,1.); }`
const UP = `#version 300 es
precision highp float; uniform sampler2D t; uniform vec2 s; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy*s; vec2 h=s*.5; vec3 c=vec3(0);
 c+=texture(t,u+vec2(-h.x*2.,0)).rgb; c+=texture(t,u+vec2(h.x*2.,0)).rgb; c+=texture(t,u+vec2(0,h.y*2.)).rgb; c+=texture(t,u+vec2(0,-h.y*2.)).rgb;
 c+=2.*texture(t,u+vec2(-h.x,h.y)).rgb; c+=2.*texture(t,u+h).rgb; c+=2.*texture(t,u+vec2(h.x,-h.y)).rgb; c+=2.*texture(t,u-h).rgb;
 o=vec4(c/12.,1.); }`
const COMP = `#version 300 es
precision highp float; uniform sampler2D t; uniform sampler2D b; uniform vec2 r; uniform float k; uniform float grain; uniform float time; out vec4 o;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 u=gl_FragCoord.xy/r; vec3 c=texture(t,u).rgb+texture(b,u).rgb*k;
 vec3 x=max(c-.7,0.); c=min(c,.7)+.3*(1.-exp(-x/.3));           // soft shoulder, hot cores go pale
 c=pow(c,vec3(1./2.2)); float n=h(gl_FragCoord.xy+fract(time)*917.)-.5;
 o=vec4(c+n*(grain+1./255.),1.); }`


/** Head square in CSS px, plus the size of one head pixel-cell. */
export type HeadRect = { x: number; y: number; size: number; cell: number }

export type StageState = {
  cell: [number, number]
  key: number
  pulseAt: number
  pulseKind: number
  readyAt: number
  scroll: number
  caret: [number, number]
  artRect: [number, number, number, number]
  cover: number
  head: HeadRect | null
  ok: boolean
}

export type FrameCallback = (dt: number, time: number) => void

export type Stage = {
  state: StageState
  setCell(w: number, h: number): void
  setArt(lines: string[], cw: number, ch: number, weight?: number): void
  key(): void
  pulse(kind: number): void
  ready(): void
  resize(): void
  /** Run `fn` every frame, before drawing. Returns a function that removes it. */
  onFrame(fn: FrameCallback): () => void
  destroy(): void
}

export type StageOptions = {
  canvas: HTMLCanvasElement
  scene: string
  head: (w: number, h: number, state: StageState) => HeadRect
  glyphs?: string
  font: string
  bloom?: number
  grain?: number
  assets?: string
}

// Draw block and box characters as geometry so they tile without seams.
const BOX: Record<string, string> = { '─': 'lr', '│': 'ud', '┌': 'rd', '┐': 'ld', '└': 'ru', '┘': 'lu', '├': 'udr', '┤': 'udl', '┬': 'lrd', '┴': 'lru', '┼': 'lrud' }
const DBL: Record<string, string> = { '═': 'lr', '║': 'ud', '╔': 'rd', '╗': 'ld', '╚': 'ru', '╝': 'lu', '╠': 'udr', '╣': 'udl', '╦': 'lrd', '╩': 'lru', '╬': 'lrud' }
const SHADE: Record<string, number> = { '░': .25, '▒': .5, '▓': .75 }
function drawChar(g: CanvasRenderingContext2D, ch: string, x: number, y: number, w: number, h: number, font: string) {
  const X = Math.round(x), Y = Math.round(y), W = Math.round(x + w) - X, H = Math.round(y + h) - Y
  if (ch === '█') return g.fillRect(X, Y, W, H)
  if (ch === '▀') return g.fillRect(X, Y, W, Math.round(H / 2))
  if (ch === '▄') return g.fillRect(X, Y + Math.round(H / 2), W, H - Math.round(H / 2))
  if (ch === '▌') return g.fillRect(X, Y, Math.round(W / 2), H)
  if (ch === '▐') return g.fillRect(X + Math.round(W / 2), Y, W - Math.round(W / 2), H)
  const shade = SHADE[ch]
  if (shade) { g.save(); g.globalAlpha = shade; g.fillRect(X, Y, W, H); g.restore(); return }
  const cx = X + W / 2, cy = Y + H / 2, t = Math.max(1, Math.round(W * .13))
  if (BOX[ch]) {
    const d = BOX[ch], a = t / 2
    if (d.includes('l')) g.fillRect(X, cy - a, W / 2 + a, t)
    if (d.includes('r')) g.fillRect(cx - a, cy - a, X + W - cx + a, t)
    if (d.includes('u')) g.fillRect(cx - a, Y, t, H / 2 + a)
    if (d.includes('d')) g.fillRect(cx - a, cy - a, t, Y + H - cy + a)
    return
  }
  if (DBL[ch]) {
    const d = DBL[ch], o = Math.max(2, Math.round(W * .2)), a = t / 2
    for (const s of [-1, 1]) {
      if (d.includes('l') || d.includes('r')) {
        const from = d.includes('l') ? X : cx + (d.includes('d') ? s : -s) * o - a
        const to = d.includes('r') ? X + W : cx - (d.includes('d') ? s : -s) * o + a
        g.fillRect(from, cy + s * o - a, to - from, t)
      }
      if (d.includes('u') || d.includes('d')) {
        const from = d.includes('u') ? Y : cy + (d.includes('r') ? s : -s) * o - a
        const to = d.includes('d') ? Y + H : cy - (d.includes('r') ? s : -s) * o + a
        g.fillRect(cx + s * o - a, from, t, to - from)
      }
    }
    return
  }
  if (ch !== ' ') { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x + w / 2, y + h / 2 + h * .03) }
}

export function rasterize(lines: string[], cw: number, ch: number, scale: number, fontFamily: string, weight = 500) {
  const cols = Math.max(...lines.map(l => [...l].length)), rows = lines.length
  const c = document.createElement('canvas')
  c.width = Math.round(cols * cw * scale); c.height = Math.round(rows * ch * scale)
  const g = c.getContext('2d')
  if (g) {
    g.fillStyle = '#fff'
    const font = `${weight} ${cw * scale / .6}px ${fontFamily}`
    lines.forEach((l, r) => [...l].forEach((s, i) => drawChar(g, s, i * cw * scale, r * ch * scale, cw * scale, ch * scale, font)))
  }
  return { canvas: c, cols, rows }
}

type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
type Target = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number }

const must = <T,>(x: T | null, what: string): T => { if (x === null) throw new Error(`could not create ${what}`); return x }

export function createStage({
  canvas, scene, head, glyphs = ' .:-=+*#%@', font, bloom = .6, grain = .02, assets = '',
}: StageOptions): Stage {
  const st: StageState = { cell: [10, 24], key: 0, pulseAt: -1e6, pulseKind: 0, readyAt: 0, scroll: 0, caret: [0, 0], artRect: [0, 0, 1, 1], cover: 0, head: null, ok: false }
  const root = document.documentElement
  const noop = (): Stage => {
    st.ok = false; root.classList.add('no-webgl')
    return { state: st, setArt() {}, setCell() {}, key() {}, pulse() {}, ready() {}, resize() {}, onFrame: () => () => {}, destroy() { root.classList.remove('no-webgl') } }
  }
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return noop()
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float')

  // Everything made here, so destroy() can free it.
  const shaders: WebGLShader[] = [], programs: WebGLProgram[] = [], textures = new Set<WebGLTexture>()
  const compile = (type: number, src: string) => {
    const s = must(gl.createShader(type), 'shader'); shaders.push(s); gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s) || ''
      const n = +((log.match(/0:(\d+)/) || [])[1] || 0)
      console.error('SHADER', log, '\n' + src.split('\n').slice(Math.max(0, n - 4), n + 3).map((l, i) => `${Math.max(0, n - 4) + i + 1}: ${l}`).join('\n'))
      throw new Error('shader compile failed')
    }
    return s
  }
  const program = (frag: string): Program => {
    const p = must(gl.createProgram(), 'program'); programs.push(p)
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, frag))
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'program link failed')
    const u: Program['u'] = {}, n: number = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); if (a) u[a.name] = gl.getUniformLocation(p, a.name) }
    return { p, u }
  }
  const freeGL = () => {
    programs.forEach(p => gl.deleteProgram(p)); shaders.forEach(s => gl.deleteShader(s))
    textures.forEach(t => gl.deleteTexture(t)); textures.clear()
  }
  let P: { scene: Program; down: Program; up: Program; comp: Program }
  try {
    P = { scene: program(LIB + scene + FOOT), down: program(DOWN), up: program(UP), comp: program(COMP) }
  } catch (err) {
    // A GPU that can't build the scene gets the same plain terminal as one without WebGL.
    console.error(err); freeGL(); gl.getExtension('WEBGL_lose_context')?.loseContext()
    return noop()
  }
  st.ok = true
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const texFrom = (src: TexImageSource, mip = false) => {
    const t = must(gl.createTexture(), 'texture'); textures.add(t); gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
    if (mip) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const freeTex = (t: WebGLTexture) => { gl.deleteTexture(t); textures.delete(t) }
  let dead = false
  const images: HTMLImageElement[] = []
  const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); images.push(i); i.onload = () => ok(i); i.onerror = no; i.src = src })
  const blank = Object.assign(document.createElement('canvas'), { width: 1, height: 1 })
  const T = { face: texFrom(blank), depth: texFrom(blank), art: texFrom(blank), atlas: texFrom(blank) }
  Promise.all([load(`${assets}/face.png`), load(`${assets}/face-depth.png`)])
    .then(([f, d]) => {
      if (dead) return
      freeTex(T.face); freeTex(T.depth); T.face = texFrom(f, true); T.depth = texFrom(d, true)
    })
    .catch(() => {}) // no photo: the scene still runs, just without his head
  let artGrid: [number, number] = [1, 1]

  let W = 1, H = 1, quality = 1, mips: Target[] = []
  const target = (w: number, h: number): Target => {
    const t = must(gl.createTexture(), 'texture'); gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    const f = must(gl.createFramebuffer(), 'framebuffer'); gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    return { t, f, w, h }
  }
  const freeMips = () => { mips.forEach(m => { gl.deleteTexture(m.t); gl.deleteFramebuffer(m.f) }); mips = [] }
  const resize = () => {
    W = innerWidth; H = innerHeight
    const dpr = Math.min(devicePixelRatio || 1, 2) * quality
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
    freeMips()
    let w = canvas.width, h = canvas.height
    for (let i = 0; i < 7; i++) { mips.push(target(w, h)); w = Math.max(2, w >> 1); h = Math.max(2, h >> 1) }
  }
  resize(); addEventListener('resize', resize)

  const mouse = { x: innerWidth * .3, y: innerHeight * .3 }
  const sm = { ...mouse }, gaze: [number, number] = [0, 0]
  let touched = false
  const onPointer = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; touched = true }
  addEventListener('pointermove', onPointer)

  const callbacks = new Set<FrameCallback>()
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let time = 0, last = performance.now(), slow = 0, raf = 0
  const bind = (unit: number, t: WebGLTexture, loc: WebGLUniformLocation | null) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit) }
  const draw = (fb: Target | null) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb ? fb.f : null); gl.viewport(0, 0, fb ? fb.w : canvas.width, fb ? fb.h : canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3) }

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const real = (now - last) / 1000, dt = Math.min(.05, real); last = now
    if (document.hidden) return
    // Drop resolution once or twice if the machine can't keep up.
    if (real > .028 && real < .2) slow++; else slow = Math.max(0, slow - 2)
    if (slow > 90 && quality > .5) { quality *= .75; slow = 0; resize() }
    time += dt * (calm.matches ? .15 : 1)
    if (!touched) { mouse.x = W * (.42 + .34 * Math.sin(time * .23)); mouse.y = H * (.32 + .16 * Math.sin(time * .31)) } // idle / touch: light wanders
    const e = 1 - Math.exp(-dt * 7)
    sm.x += (mouse.x - sm.x) * e; sm.y += (mouse.y - sm.y) * e
    const nx = mouse.x / W * 2 - 1, ny = mouse.y / H * 2 - 1, g = 1 - Math.exp(-dt * 3)
    gaze[0] += ((nx - .5) * .22 - gaze[0]) * g; gaze[1] += ((ny - .4) * .14 - gaze[1]) * g
    st.key *= Math.exp(-dt * 3.2)
    callbacks.forEach(fn => fn(dt, time))

    const hd = st.head = head(W, H, st), { p, u } = P.scene
    gl.useProgram(p)
    gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uDpr, canvas.width / W); gl.uniform1f(u.uTime, time)
    gl.uniform2f(u.uMouse, sm.x, sm.y); gl.uniform2f(u.uCell, ...st.cell); gl.uniform1f(u.uScroll, st.scroll)
    gl.uniform2f(u.uCaret, ...st.caret); gl.uniform1f(u.uKey, st.key)
    gl.uniform1f(u.uPulse, Math.min(1e4, (now - st.pulseAt) / 1000)); gl.uniform1f(u.uPulseKind, st.pulseKind)
    gl.uniform1f(u.uReady, st.readyAt ? (now - st.readyAt) / 1000 : 0)
    gl.uniform3f(u.uHead, hd.x, hd.y, hd.size); gl.uniform1f(u.uHeadCell, hd.cell); gl.uniform1f(u.uCover, st.cover); gl.uniform2f(u.uGaze, ...gaze)
    gl.uniform4f(u.uArtRect, ...st.artRect); gl.uniform2f(u.uArtGrid, ...artGrid); gl.uniform1f(u.uGlyphs, [...glyphs].length)
    bind(0, T.face, u.uFace); bind(1, T.depth, u.uDepth); bind(2, T.art, u.uArt); bind(3, T.atlas, u.uAtlas)
    draw(mips[0])

    gl.useProgram(P.down.p)
    for (let i = 1; i < mips.length; i++) {
      bind(0, mips[i - 1].t, P.down.u.t); gl.uniform2f(P.down.u.s, 1 / mips[i].w, 1 / mips[i].h); gl.uniform1f(P.down.u.first, i === 1 ? 1 : 0); draw(mips[i])
    }
    gl.useProgram(P.up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
    for (let i = mips.length - 1; i > 1; i--) {
      bind(0, mips[i].t, P.up.u.t); gl.uniform2f(P.up.u.s, 1 / mips[i - 1].w, 1 / mips[i - 1].h); draw(mips[i - 1])
    }
    gl.disable(gl.BLEND)
    gl.useProgram(P.comp.p); const c = P.comp.u
    bind(0, mips[0].t, c.t); bind(1, mips[1].t, c.b); gl.uniform2f(c.r, canvas.width, canvas.height)
    gl.uniform1f(c.k, bloom / 6); gl.uniform1f(c.grain, grain); gl.uniform1f(c.time, time); draw(null)
  }
  raf = requestAnimationFrame(frame)

  return {
    state: st, resize,
    setCell(w, h) {
      st.cell = [w, h]; freeTex(T.atlas)
      T.atlas = texFrom(rasterize([glyphs], w, h, Math.max(2, 48 / w), font).canvas)
    },
    setArt(lines, cw, ch, weight) {
      const r = rasterize(lines, cw, ch, Math.min(devicePixelRatio || 1, 2), font, weight)
      freeTex(T.art); T.art = texFrom(r.canvas); artGrid = [r.cols, r.rows]
    },
    key() { st.key = Math.min(1, st.key + .35) },
    pulse(kind) { st.pulseAt = performance.now(); st.pulseKind = kind },
    ready() { st.readyAt = performance.now() },
    onFrame(fn) { callbacks.add(fn); return () => { callbacks.delete(fn) } },
    destroy() {
      if (dead) return
      dead = true
      cancelAnimationFrame(raf); callbacks.clear()
      removeEventListener('resize', resize); removeEventListener('pointermove', onPointer)
      images.forEach(i => { i.onload = i.onerror = null })
      freeMips(); freeGL(); gl.deleteBuffer(buf)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
