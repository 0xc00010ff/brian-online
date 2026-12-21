// shell.ts — the terminal, full screen. Real DOM text (selectable, accessible)
// sitting on the same character grid the stage draws with.
import { BOOKS } from '@/lib/books'
import type { Stage } from './stage'

const LINKS = { github: 'https://github.com/0xc00010ff', mail: 'mailto:brian@therealbriancox.com' }
const MENU = [
  { key: '1', cmd: 'projects', label: 'view projects' },
  { key: '2', cmd: 'books', label: 'book recommendations' },
  { key: '3', cmd: 'contact', label: 'contact brian' },
  { key: '4', cmd: 'vibes', label: 'just vibes' },
]
const NAMES = ['help', 'menu', 'projects', 'books', 'contact', 'vibes', 'surf', 'ls', 'cat', 'pwd', 'whoami', 'date', 'uptime', 'neofetch', 'history', 'echo', 'clear', 'exit', 'sudo']
const KIND: Record<string, number> = { projects: 1, books: 2, contact: 3, vibes: 4 }
const ALIAS: Record<string, string> = { github: 'projects', reading: 'books', read: 'books', email: 'contact', mail: 'contact', vibe: 'vibes', surf: 'vibes', '?': 'help', dir: 'ls', quit: 'exit', logout: 'exit', hello: 'hi', hey: 'hi', yo: 'hi' }

const PS = '~ '
const BOOT: [string, string?, number?][] = [['Initializing...... OK'], ['Aureating......... OK'], [' ']]
const WELCOME = 'Programs:'
const LINE_HEIGHT = 1.5, ART_WEIGHT = 500, ART_LINE = 1.2
const fontSize = (w: number, h: number) => Math.max(14, Math.min(22, Math.min(w / 82, h / 40)))
const menuLabel = (m: (typeof MENU)[number]) => `[${m.key}] ${m.label}`

const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
html{color-scheme:dark}
html,body{height:100%;overflow:hidden;background:#000}
.stage{position:fixed;inset:0;width:100%;height:100%;display:block}
.term{position:fixed;inset:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;cursor:text;
  font-family:var(--font,'IBM Plex Mono'),ui-monospace,'SF Mono',Menlo,monospace;font-size:var(--fs);line-height:var(--lh);
  padding:var(--pad-y,2lh) var(--pad-x,4ch);color:var(--text,#CDB297);-webkit-font-smoothing:antialiased;overscroll-behavior:contain}
.term::-webkit-scrollbar{display:none}
.term ::selection{background:rgba(232,190,110,.35);color:#fff3d6}
.greeting{display:block;font:inherit;color:transparent;margin-bottom:var(--greet-gap,1lh);user-select:none}
.no-webgl .greeting{color:var(--bright,#F5E6D0)}
.greeting pre{font:inherit;font-size:var(--art-fs);line-height:var(--art-lh)}
.log{max-width:var(--measure,64ch)}
.ln{min-height:1lh;white-space:pre-wrap;overflow-wrap:anywhere}
.k-dim{color:var(--dim,#8a7558)} .k-boot{color:var(--boot,#9A8468)} .k-accent{color:var(--accent,#F0D9A8)}
.k-error{color:var(--error,#D98A62)} .k-input{color:var(--dim,#8a7558)} .k-art{white-space:pre;color:var(--accent,#F0D9A8)}
button.ln{display:block;width:fit-content;font:inherit;color:inherit;background:none;border:0;text-align:left;cursor:pointer;padding-right:2ch}
button.ln:hover,button.ln:focus-visible{color:var(--bright,#FFF0CE);outline:none}
.book{display:grid;grid-template-columns:4ch 1fr;min-height:1lh}
.book b{font-weight:500;color:var(--accent,#F0D9A8)} .book i{font-style:normal;color:var(--dim,#8a7558)}
.prompt{position:relative;display:flex;white-space:pre;min-height:1lh;max-width:var(--measure,64ch)}
.prompt .ps{color:var(--prompt,#B08D57)} .prompt .typed{color:var(--bright,#FFF0CE);white-space:pre-wrap;overflow-wrap:anywhere}
.prompt .ghost{color:var(--dim,#8a7558);opacity:.55}
.caret{display:inline-block;width:1ch;height:1.15em;vertical-align:text-bottom;background:var(--caret,#F0CE8A);color:#000;animation:blink 1.06s step-end infinite}
.typing .caret{animation:none}
@keyframes blink{50%{opacity:0}}
.prompt input{position:absolute;inset:0;width:100%;opacity:0;font-size:16px;border:0;background:none}
.prompt[hidden]{display:none} .prompt.busy{opacity:0}
@media (prefers-reduced-motion:reduce){.caret{animation:none}}
:root{--text:#DCC7A0;--dim:#A48D68;--boot:#A48D68;--accent:#F2D9A4;--bright:#FFF2D4;--prompt:#D2A75E;--caret:#F3CF86;--error:#E0946A;--measure:62ch}
.k-art{text-shadow:0 0 12px rgba(240,190,100,.35)}
`

// ── surf: paddle out, turn, ride back. Ported from the original terminal ──
const PF = 30, TF = 7, RF = 38, SH = 7, BASE = 5
const SURF = { frames: PF + TF + RF, rows: SH }
function surfFrame(f: number, W: number) {
  const rows = Array.from({ length: SH }, () => Array<string>(W).fill(' '))
  const paddling = f < PF, tf = f - PF, rf = f - PF - TF, riding = rf >= 0
  const hash = (x: number, y: number) => { const n = Math.sin(x * 12.9898 + y * 78.233 + f * .71) * 43758.5453; return n - Math.floor(n) }
  const chop = (x: number) => (Math.sin(x * .5 + f * .3) > .55 ? 1 : 0)
  let crest: number | null = null, bigH = 0
  if (!paddling) { bigH = 3 * (riding ? 1 : (tf + 1) / TF); crest = W - 3 - (riding ? rf / (RF - 1) : 0) * (W - 10) }
  const big = (x: number) => { if (crest === null) return 0; const d = x - crest, w = d >= 0 ? 5.5 : 2.2; return bigH * Math.exp(-((d / w) ** 2)) }
  const surf = Array.from({ length: W }, (_, x) => Math.max(1, Math.min(BASE, Math.round(BASE - chop(x) * (crest === null ? 1 : .5) - big(x)))))
  for (let x = 0; x < W; x++) {
    const s = surf[x], inW = big(x) > .9; rows[s][x] = '~'
    for (let y = s + 1; y < SH; y++) { const n = hash(x, y), fade = inW ? Math.max(.25, 1 - (y - s) * .3) : 1; rows[y][x] = n < (inW ? .3 : .08) * fade ? '.' : n < (inW ? .46 : .14) * fade ? "'" : ' ' }
  }
  const put = (y: number, x: number, str: string) => [...str].forEach((c, i) => { const cx = x + i; if (cx >= 0 && cx < W && y >= 0 && y < SH) rows[y][cx] = c })
  const deck = (x0: number, n: number) => { let top = BASE; for (let i = 0; i < n; i++) { const cx = x0 + i; if (cx >= 0 && cx < W) { top = Math.min(top, surf[cx]); rows[surf[cx]][cx] = ' ' } } return top }
  if (paddling) {
    const px = Math.round(2 + f / (PF - 1) * (W - 10)), s = deck(px, 4)
    put(s, px, '____'); put(s - 1, px + 3, 'o')
    if (f % 4 < 2) put(s, px + 4, '*'); else put(s, px - 1, '.')
    if (chop(px + 2)) put(s - 1, px - 1, "'")
  } else if (!riding) { const px = W - 8, s = deck(px, 4); put(s, px, '____'); put(s - 1, px + 1, 'o') }
  else {
    const px = Math.round(crest ?? 0) - 5, s = deck(px, 4)
    put(s, px, '____'); put(s - 1, px + 1, '\\'); put(s - 2, px, 'o'); if (rf % 3 !== 2) put(s - 1, px + 4, '*'); if (rf % 2 === 0) put(s - 2, px + 5, '.')
  }
  return rows.map(r => r.join(''))
}

export type ShellOptions = {
  /** Element the terminal is added to; the grid's CSS variables are set on it. */
  mount: HTMLElement
  stage: Stage
  /** CSS font-family list for the terminal text and the glyphs the stage draws. */
  font: string
  /** The greeting art: one line on wide screens, two on narrow ones. */
  greeting: { wide: string[]; narrow: string[] }
}

export function createShell({ mount, stage, font, greeting }: ShellOptions) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  let dead = false, fast = false
  const timers = new Set<number>()
  const cleanups: (() => void)[] = []
  const listen = <K extends keyof WindowEventMap>(target: Window, type: K, fn: (e: WindowEventMap[K]) => void) => {
    target.addEventListener(type, fn); cleanups.push(() => target.removeEventListener(type, fn))
  }

  const term = document.createElement('main'); term.className = 'term'
  term.innerHTML = `<h1 class="greeting" aria-label="Brian: online"><pre aria-hidden="true"></pre></h1><div class="log" role="log" aria-live="polite"></div>
    <form class="prompt" hidden><span class="ps"></span><span class="typed"></span><input aria-label="terminal input" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="64"></form>`
  mount.style.setProperty('--font', font)
  mount.append(term)
  const $ = <T extends Element>(s: string) => term.querySelector(s) as T
  const log = $<HTMLDivElement>('.log'), form = $<HTMLFormElement>('.prompt'), input = $<HTMLInputElement>('input'), typed = $<HTMLSpanElement>('.typed'), pre = $<HTMLPreElement>('pre')
  $<HTMLSpanElement>('.ps').textContent = PS

  // ── grid metrics ──
  const wideCols = [...greeting.wide[0]].length
  const artScale = (w: number, h: number) => {
    if (w < 860) return 99
    const fs = Math.round(fontSize(w, h) * 2) / 2
    return Math.min(w * .6, 1200) / (wideCols * fs * .6)
  }
  let cw = 10
  const layout = () => {
    const fs = Math.round(fontSize(innerWidth, innerHeight) * 2) / 2, lh = Math.round(fs * LINE_HEIGHT)
    mount.style.setProperty('--fs', fs + 'px'); mount.style.setProperty('--lh', lh + 'px')
    const probe = document.createElement('span'); probe.textContent = '0'.repeat(50); probe.style.cssText = 'position:absolute;visibility:hidden'
    term.append(probe); cw = probe.getBoundingClientRect().width / 50; probe.remove()
    stage.setCell(cw, lh)
    const cs = getComputedStyle(term), avail = term.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const len = (a: string[]) => Math.max(...a.map(l => [...l].length))
    const want = artScale(innerWidth, innerHeight)
    const art = len(greeting.wide) * cw * want * .8 > avail && greeting.narrow ? greeting.narrow : greeting.wide
    const s = Math.min(want, avail / (len(art) * cw)), afs = fs * s, acw = cw * s, alh = Math.round(afs * ART_LINE)
    mount.style.setProperty('--art-fs', afs + 'px'); mount.style.setProperty('--art-lh', alh + 'px')
    pre.textContent = art.join('\n'); stage.setArt(art, acw, alh, ART_WEIGHT)
  }
  layout(); listen(window, 'resize', layout)
  cleanups.push(stage.onFrame(() => {
    const a = pre.getBoundingClientRect(), n = [...(pre.textContent || '').split('\n').reduce((m, l) => l.length > m.length ? l : m, '')].length
    stage.state.artRect = [a.left, a.top, n * parseFloat(getComputedStyle(pre).fontSize) / parseFloat(getComputedStyle(term).fontSize) * cw, a.height]
    stage.state.scroll = term.scrollTop
    const hd = stage.state.head // fade the head back when text runs over it
    if (hd) {
      const b = log.getBoundingClientRect(), over = b.right > hd.x + hd.size * .4 ? Math.min(1, Math.max(0, (b.bottom - hd.y - hd.size * .2) / 80)) : 0
      stage.state.cover += (over - stage.state.cover) * .12
    }
    const c = term.querySelector('.caret')?.getBoundingClientRect(); if (c) stage.state.caret = [c.left + c.width / 2, c.top + c.height / 2]
  }))

  // ── output ──
  let busy = true, skip = false, bootedAt = performance.now()
  // Once destroyed, every pending wait stays pending, so no async step runs on a torn-down terminal.
  const sleep = (ms: number) => dead ? new Promise<void>(() => {}) : fast || skip ? Promise.resolve() : new Promise<void>(r => {
    const id = window.setTimeout(() => { timers.delete(id); r() }, ms); timers.add(id)
  })
  const bottom = () => { term.scrollTop = term.scrollHeight }
  const add = (text = '', kind = 'text', cmd?: string) => {
    const el = document.createElement(cmd ? 'button' : 'div'); el.className = `ln k-${kind}`; el.textContent = text
    if (cmd && el instanceof HTMLButtonElement) { el.type = 'button'; el.dataset.cmd = cmd; el.onclick = e => { e.stopPropagation(); run(cmd) } }
    log.append(el); bottom(); return el
  }
  const type = async (text: string, kind?: string) => {
    const el = add('', kind)
    for (let i = 1; i <= text.length; i++) { if (fast || skip) break; el.textContent = text.slice(0, i); await sleep(text[i - 1] === ' ' ? 3 : 6 + Math.random() * 8) }
    el.textContent = text; bottom(); await sleep(40)
  }
  const menu = async () => { for (const m of MENU) { const el = add(menuLabel(m), 'option', m.cmd); el.dataset.key = m.key; await sleep(45) } }
  const home = () => { log.replaceChildren(); add(WELCOME, 'text'); fast = true; menu(); fast = false; term.scrollTop = 0 }

  const draw = () => {
    const v = input.value, at = input.selectionStart ?? v.length
    const g = v && at === v.length ? (NAMES.find(n => n.startsWith(v.toLowerCase())) || '').slice(v.length) : ''
    const caret = document.createElement('span'); caret.className = 'caret'; caret.textContent = v[at] || g[0] || ' '
    const ghost = document.createElement('span'); ghost.className = 'ghost'; ghost.textContent = g.slice(1)
    typed.replaceChildren(v.slice(0, at), caret, v.slice(at + 1), ghost)
  }
  const history: string[] = []; let hi = -1, typingT = 0
  const go = (url: string, target: string, features?: string) => { if (!dead) open(url, target, features) }

  const cmds: Record<string, (arg: string, raw: string) => unknown> = {
    async projects() { await type('Opening the workshop → github.com/0xc00010ff'); await sleep(400); go(LINKS.github, '_blank', 'noopener,noreferrer') },
    async books() {
      await type('cat ~/reading.txt — re-read > read', 'dim')
      for (const [i, { title, author, tag }] of BOOKS.entries()) {
        const el = add('', 'text'); el.className = 'book'
        const n = document.createElement('i'); n.textContent = String(i + 1).padStart(2, '0')
        const d = document.createElement('span'), b = document.createElement('b'), m = document.createElement('i'); b.textContent = title; m.textContent = `  ${author} · ${tag}`; d.append(b, m)
        el.append(n, d); bottom(); await sleep(55)
      }
    },
    async contact() { await type('Route established → brian@therealbriancox.com'); await sleep(400); go(LINKS.mail, '_self') },
    // Just the surfer, sized to the room left of his head.
    async vibes() {
      const hd = stage.state.head, padL = 4 * cw, scale = innerWidth < 760 ? 1 : 1.35
      const room = (innerWidth >= 760 && hd ? hd.x : innerWidth - padL) - padL
      const W = Math.max(24, Math.min(110, Math.floor(room / (cw * scale))))
      const els = Array.from({ length: SURF.rows }, () => {
        const el = add('', 'art')
        el.style.cssText = `font-size:calc(var(--fs)*${scale});line-height:calc(var(--lh)*${scale});width:max-content`
        return el
      })
      for (let f = 0; f < SURF.frames; f++) { surfFrame(f, W).forEach((l, i) => { els[i].textContent = l }); await sleep(62) }
    },
    async help() {
      await type('available commands:'); await type('  projects · books · contact · vibes', 'accent')
      await type('  ls · cat · pwd · whoami · date · uptime', 'accent'); await type('  neofetch · history · clear · help', 'accent')
      await type('  numbers 1–4 work too. tab completes.', 'dim'); await type("  'clear' or an empty enter returns here.", 'dim')
    },
    menu, ls: () => type('projects/   reading.txt   contact.txt   vibes.wav'),
    async cat(a) {
      if (!a) return type('usage: cat <file>', 'dim')
      if (/reading|books/.test(a)) return cmds.books('', '')
      if (/contact/.test(a)) return type('brian@therealbriancox.com', 'accent')
      if (/vibes/.test(a)) return type('cat: vibes.wav: binary file (feels good though)', 'dim')
      return fail(`cat: ${a}: No such file or directory`)
    },
    pwd: () => type('/home/brian'),
    async whoami() { await type('brian'); await type('(you, however, remain a mystery)', 'dim') },
    date: () => type(new Date().toString().replace(/ GMT.*$/, '')),
    uptime: () => type(`up ${up()} — all systems nominal`),
    async neofetch() {
      await type('brian@online', 'accent')
      for (const l of ['OS:      brianOS 3.0 (aureate)', 'Host:    the internet', 'Shell:   brian.sh', `Uptime:  ${up()}`, 'Mood:    operational']) await type(l)
    },
    async history() { for (const [i, h] of history.slice(-8).entries()) await type(`  ${i + 1}  ${h}`, 'dim') },
    echo: (_a, raw) => type(raw.replace(/^echo\s*/i, '')),
    async sudo() { await fail('brian is not in the sudoers file.'); await type('This incident will be reported.', 'error') },
    rm: () => fail('rm: permission denied (nice try)'),
    exit: () => type('exit: declined. We were just getting started.'),
    hi: () => type('Hello. You seem nice.'), brian: () => type('Present.'),
  }
  const fail = (t: string) => { stage.pulse(-1); return type(t, 'error') }
  const up = () => { const s = Math.floor((performance.now() - bootedAt) / 1000), m = Math.floor(s / 60); return m ? `${m}m ${s % 60}s` : `${s}s` }

  async function run(raw: string) {
    if (busy || dead) return
    const line = raw.trim(); input.value = ''; hi = -1; draw()
    if (!line || /^(clear|cls)$/i.test(line)) { stage.pulse(0); return home() }
    history.push(line); busy = true; skip = false; form.hidden = false; form.classList.add('busy')
    add(PS + line, 'input')
    const [h, ...rest] = line.toLowerCase().split(/\s+/)
    const name = MENU.find(m => m.key === h)?.cmd || ALIAS[h] || h
    const fn = Object.hasOwn(cmds, name) ? cmds[name] : null
    if (fn) { stage.pulse(KIND[name] || 0); await fn(rest.join(' '), line) } else await fail(`command not found: ${h} — try 'help'`)
    add('', 'text'); busy = false; skip = false; form.classList.remove('busy'); bottom()
  }

  // ── input ──
  form.onsubmit = e => { e.preventDefault(); if (busy) skip = true; else run(input.value) }
  input.oninput = () => { stage.key(); draw(); form.classList.add('typing'); clearTimeout(typingT); typingT = window.setTimeout(() => form.classList.remove('typing'), 500); bottom() }
  const onSelection = () => { if (document.activeElement === input) draw() }
  document.addEventListener('selectionchange', onSelection); cleanups.push(() => document.removeEventListener('selectionchange', onSelection))
  input.onkeydown = e => {
    if (e.key === 'ArrowUp' && history.length) { e.preventDefault(); hi = hi < 0 ? history.length - 1 : Math.max(0, hi - 1); input.value = history[hi]; draw() }
    else if (e.key === 'ArrowDown' && hi >= 0) { e.preventDefault(); hi++; if (hi >= history.length) hi = -1; input.value = hi < 0 ? '' : history[hi]; draw() }
    else if (e.key === 'Tab' && input.value && !e.shiftKey) { const m = NAMES.find(c => c.startsWith(input.value.trim().toLowerCase())); if (m) { e.preventDefault(); input.value = m; stage.key(); draw() } }
    else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); run('clear') }
  }
  const coarse = matchMedia('(pointer:coarse)').matches
  term.addEventListener('click', () => { if (!String(getSelection())) input.focus({ preventScroll: true }) })
  // Any key during boot skips the intro; typing anywhere goes to the prompt.
  listen(window, 'keydown', e => { if (busy && !bootDone) skip = true; if (document.activeElement !== input && !e.metaKey && !e.ctrlKey && e.key.length === 1 && document.activeElement?.tagName !== 'BUTTON') input.focus() })

  // ── boot ──
  let bootDone = false
  ;(async () => {
    await sleep(350)
    for (const [t, k = 'boot', d = 100] of BOOT) { add(t, k); await sleep(d) }
    await type(WELCOME); await menu()
    bootDone = true; skip = false; busy = false; bootedAt = performance.now(); stage.ready(); form.hidden = false; draw()
    if (!coarse) input.focus({ preventScroll: true })
    term.scrollTop = 0; if (form.getBoundingClientRect().bottom > innerHeight) bottom()
  })()

  return {
    destroy() {
      if (dead) return
      dead = true
      timers.forEach(id => clearTimeout(id)); timers.clear(); clearTimeout(typingT)
      cleanups.forEach(fn => fn()); cleanups.length = 0
      term.remove(); style.remove()
      for (const v of ['--font', '--fs', '--lh', '--art-fs', '--art-lh']) mount.style.removeProperty(v)
    },
  }
}
