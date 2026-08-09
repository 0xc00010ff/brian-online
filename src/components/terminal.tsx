"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"

// ── palette ────────────────────────────────────────────────────────────────
const C = {
  text: "#CDB297",
  bright: "#F5E6D0",
  accent: "#E8D5BC",
  dim: "#9A8468",
  dimmer: "#6B5D4A",
  border: "#8B7355",
  error: "#C08A6B",
}

type LineKind = "input" | "boot" | "response" | "accent" | "dim" | "error" | "option" | "blank" | "art"
type Line = { text: string; kind: LineKind; cmd?: string }

const LINE_COLOR: Record<LineKind, string> = {
  input: C.dim,
  boot: C.dim,
  response: C.text,
  accent: C.accent,
  dim: C.dimmer,
  error: C.error,
  option: C.text,
  blank: C.text,
  art: C.accent,
}

// ── content ────────────────────────────────────────────────────────────────
const BOOT: { text: string; kind: LineKind; delay: number }[] = [
  { text: "brianOS 2.0.1 — lofi kernel", kind: "dim", delay: 60 },
  { text: "Mounting /dev/brain .......... OK", kind: "boot", delay: 110 },
  { text: "Loading memories ............. OK", kind: "boot", delay: 90 },
  { text: "Calibrating vibes ............ OK", kind: "boot", delay: 100 },
  { text: "Starting brian.sh", kind: "boot", delay: 130 },
  { text: "", kind: "blank", delay: 80 },
]

const WELCOME = "Welcome. Pick a number, or type `help`."

const MENU: { key: string; cmd: string; label: string }[] = [
  { key: "1", cmd: "projects", label: "view projects" },
  { key: "2", cmd: "books", label: "book recommendations" },
  { key: "3", cmd: "contact", label: "contact brian" },
  { key: "4", cmd: "vibes", label: "just vibes" },
]

const COMMAND_NAMES = [
  "help", "menu", "projects", "books", "contact", "vibes", "surf",
  "ls", "cat", "pwd", "whoami", "date", "uptime", "neofetch",
  "history", "echo", "clear", "exit", "sudo",
]

const LINKS = {
  github: "https://github.com/0xc00010ff",
  mail: "mailto:brian@therealbriancox.com",
}

function menuLines(): Line[] {
  return MENU.map(o => ({ text: `[${o.key}] ${o.label}`, kind: "option" as LineKind, cmd: o.cmd }))
}

// ── surf animation ─────────────────────────────────────────────────────────
// Three acts, told in pure ASCII so columns stay aligned in any monospace font:
//   1. paddle out — prone, left → right, bumping over incoming chop
//   2. turn       — sit up at the outside as one big swell stacks up behind
//   3. ride       — pop up and carve that swell all the way back to the start
const PADDLE_FRAMES = 30
const TURN_FRAMES = 7
const RIDE_FRAMES = 38
const SURF_FRAMES = PADDLE_FRAMES + TURN_FRAMES + RIDE_FRAMES
const SURF_H = 7
const BASE = 5 // calm waterline row

function surfFrame(f: number, W: number): string[] {
  const rows: string[][] = Array.from({ length: SURF_H }, () => Array(W).fill(" "))

  const paddling = f < PADDLE_FRAMES
  const turnF = f - PADDLE_FRAMES
  const rideF = f - PADDLE_FRAMES - TURN_FRAMES
  const riding = rideF >= 0

  // Deterministic value noise — foam that churns instead of tiling
  const hash = (x: number, y: number) => {
    const n = Math.sin(x * 12.9898 + y * 78.233 + f * 0.71) * 43758.5453
    return n - Math.floor(n)
  }

  // Small chop rolling in toward shore (right → left), a few discrete crests
  const chop = (x: number) => (Math.sin(x * 0.5 + f * 0.3) > 0.55 ? 1 : 0)

  // The big one: stacks up during the turn, then sweeps right → left.
  // It finishes at x=7 so the surfer lands back where he paddled out from.
  let crestX: number | null = null
  let bigH = 0
  if (!paddling) {
    bigH = 3 * (riding ? 1 : (turnF + 1) / TURN_FRAMES)
    const p = riding ? rideF / (RIDE_FRAMES - 1) : 0
    crestX = W - 3 - p * (W - 10)
  }
  const big = (x: number) => {
    if (crestX === null) return 0
    const d = x - crestX
    const w = d >= 0 ? 5.5 : 2.2 // gentle shoulder behind, steep face ahead
    return bigH * Math.exp(-((d / w) * (d / w)))
  }

  // Surface height per column
  const surf: number[] = []
  for (let x = 0; x < W; x++) {
    const h = chop(x) * (crestX === null ? 1 : 0.5) + big(x)
    surf.push(Math.max(1, Math.min(BASE, Math.round(BASE - h))))
  }

  for (let x = 0; x < W; x++) {
    const s = surf[x]
    rows[s][x] = "~"
    // Churning foam inside the big wave's body, sparse glitter on open water.
    // Density falls off with depth so the wave has a frothy lip, not a blob.
    const inWave = big(x) > 0.9
    for (let y = s + 1; y < SURF_H; y++) {
      const n = hash(x, y)
      const fade = inWave ? Math.max(0.25, 1 - (y - s) * 0.3) : 1
      const dot = (inWave ? 0.3 : 0.08) * fade
      const tick = (inWave ? 0.46 : 0.14) * fade
      rows[y][x] = n < dot ? "." : n < tick ? "'" : " "
    }
  }

  const put = (y: number, x: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      const cx = x + i
      if (cx >= 0 && cx < W && y >= 0 && y < SURF_H) rows[y][cx] = str[i]
    }
  }

  // Float the board on the highest point it spans, and clear the water
  // glyphs underneath so nothing pokes through the deck.
  const deck = (x0: number, len: number) => {
    let top = BASE
    for (let i = 0; i < len; i++) {
      const cx = x0 + i
      if (cx >= 0 && cx < W) {
        top = Math.min(top, surf[cx])
        rows[surf[cx]][cx] = " "
      }
    }
    return top
  }

  if (paddling) {
    // Prone, nose first, arms stroking alternately
    const p = f / (PADDLE_FRAMES - 1)
    const px = Math.round(2 + p * (W - 10))
    const s = deck(px, 4)
    put(s, px, "____")
    put(s - 1, px + 3, "o")
    if (f % 4 < 2) put(s, px + 4, "*")
    else put(s, px - 1, ".")
    // little splash each time he punches over a crest
    if (chop(px + 2)) put(s - 1, px - 1, "'")
  } else if (!riding) {
    // Sitting up at the outside, waiting on it
    const px = W - 8
    const s = deck(px, 4)
    put(s, px, "____")
    put(s - 1, px + 1, "o")
  } else {
    // Up and riding the face, leaning left into the direction of travel,
    // with the crest stacked up behind his shoulder
    const px = Math.round(crestX!) - 5
    const s = deck(px, 4)
    put(s, px, "____")
    put(s - 1, px + 1, "\\")
    put(s - 2, px, "o")
    // spray peeling off the tail
    if (rideF % 3 !== 2) put(s - 1, px + 4, "*")
    if (rideF % 2 === 0) put(s - 2, px + 5, ".")
  }

  return rows.map(r => r.join(""))
}

function fmtUptime(ms: number): string {
  const s = Math.floor(ms / 1000)
  const m = Math.floor(s / 60)
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`
}

// ── component ──────────────────────────────────────────────────────────────
export function Terminal({ isMobile }: { isMobile: boolean }) {
  const router = useRouter()
  const [lines, setLines] = useState<Line[]>([])
  const [input, setInput] = useState("")
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)

  const termRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const cancelRef = useRef(false)
  const busyRef = useRef(false)
  const bootedAt = useRef(0)
  const history = useRef<string[]>([])
  const histIdx = useRef(-1)

  // Prefetch the reading page so `books` feels instant
  useEffect(() => {
    router.prefetch("/reading")
  }, [router])

  // Quick fade-in — no more 5s wait
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 250)
    return () => clearTimeout(t)
  }, [])

  const scrollToBottom = useCallback(() => {
    if (termRef.current) termRef.current.scrollTop = termRef.current.scrollHeight
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [lines, ready, busy, scrollToBottom])

  const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

  // Append whole lines with a small stagger (boot style)
  const printFast = useCallback(
    async (
      out: { text: string; kind: LineKind; delay?: number; cmd?: string }[],
      isCancelled?: () => boolean
    ) => {
      for (const l of out) {
        if (cancelRef.current || isCancelled?.()) return
        setLines(prev => [...prev, { text: l.text, kind: l.kind, cmd: l.cmd }])
        await sleep(l.delay ?? 40)
      }
    },
    []
  )

  // Typewriter output (fast — ~12ms/char with jitter)
  const printTyped = useCallback(async (out: Line[], isCancelled?: () => boolean) => {
    for (const l of out) {
      if (cancelRef.current || isCancelled?.()) return
      if (!l.text) {
        setLines(prev => [...prev, l])
        await sleep(50)
        continue
      }
      setLines(prev => [...prev, { ...l, text: "" }])
      for (let i = 1; i <= l.text.length; i++) {
        if (cancelRef.current || isCancelled?.()) return
        const t = l.text.slice(0, i)
        setLines(prev => {
          const next = [...prev]
          next[next.length - 1] = { ...l, text: t }
          return next
        })
        const ch = l.text[i - 1]
        await sleep(ch === " " ? 3 : 7 + Math.random() * 9)
      }
      await sleep(60)
    }
  }, [])

  // Unmount cancellation for in-flight command output
  useEffect(() => {
    cancelRef.current = false
    return () => {
      cancelRef.current = true
    }
  }, [])

  // Boot sequence — per-run cancel flag so a StrictMode remount
  // can't resume the first (cancelled) run and duplicate lines
  useEffect(() => {
    let cancelled = false
    const dead = () => cancelled

    const boot = async () => {
      await sleep(450)
      if (dead()) return
      // Clear after the first await so a StrictMode remount starts clean
      // without a synchronous setState in the effect body
      setLines([])
      setReady(false)
      await printFast(BOOT, dead)
      if (dead()) return
      await printTyped([{ text: WELCOME, kind: "response" }], dead)
      if (dead()) return
      await printFast(menuLines().map(l => ({ ...l, delay: 45 })), dead)
      if (dead()) return
      bootedAt.current = performance.now()
      setReady(true)
    }
    boot()

    return () => {
      cancelled = true
    }
  }, [printFast, printTyped])

  // Focus management (desktop only autofocus)
  useEffect(() => {
    if (ready && !busy && !isMobile) inputRef.current?.focus()
  }, [ready, busy, isMobile])

  // ── command engine ───────────────────────────────────────────────────────
  // Wipe the scrollback back to a fresh menu — the "home" state.
  // Reached by `clear` or by pressing enter on an empty prompt.
  const resetToMenu = useCallback(() => {
    setLines([{ text: WELCOME, kind: "response" }, ...menuLines()])
  }, [])

  const respond = useCallback(
    async (out: Line[], after?: () => void, afterDelay = 400) => {
      busyRef.current = true
      setBusy(true)
      await printTyped(out)
      if (after && !cancelRef.current) {
        await sleep(afterDelay)
        if (!cancelRef.current) after()
      }
      busyRef.current = false
      setBusy(false)
    },
    [printTyped]
  )

  // Vibes: a surfer rides an animated ASCII wave across the terminal
  const runSurf = useCallback(async () => {
    busyRef.current = true
    setBusy(true)
    await printTyped([{ text: "Vibes initialized. Paddling out ...", kind: "response" }])
    if (!cancelRef.current) {
      // Fit the wave to the terminal's actual width (~7.8px/char at 13px mono)
      const W = Math.max(24, Math.min(56, Math.floor(((termRef.current?.clientWidth ?? 400) - 6) / 7.8)))
      setLines(prev => [
        ...prev,
        ...Array.from({ length: SURF_H }, () => ({ text: "", kind: "art" as LineKind })),
      ])
      for (let f = 0; f < SURF_FRAMES; f++) {
        if (cancelRef.current) return
        const art = surfFrame(f, W)
        setLines(prev => {
          const next = [...prev]
          for (let i = 0; i < SURF_H; i++) {
            next[next.length - SURF_H + i] = { text: art[i], kind: "art" as LineKind }
          }
          return next
        })
        await sleep(62)
      }
      await printTyped([{ text: "Vibes restored. Carry on.", kind: "dim" }])
    }
    busyRef.current = false
    setBusy(false)
  }, [printTyped])

  const run = useCallback(
    (raw: string) => {
      if (busyRef.current || !ready) return
      const cmd = raw.trim()
      setInput("")
      histIdx.current = -1

      // Plain enter takes you home rather than echoing an empty prompt
      if (!cmd) {
        resetToMenu()
        return
      }

      setLines(prev => [...prev, { text: `> ${cmd}`, kind: "input" }])
      history.current.push(cmd)

      const lower = cmd.toLowerCase()
      const [head, ...rest] = lower.split(/\s+/)
      const arg = rest.join(" ")

      // number shortcuts
      const menuHit = MENU.find(o => o.key === head)
      const name = menuHit ? menuHit.cmd : head

      switch (name) {
        case "projects":
        case "github":
          respond(
            [{ text: "Opening the workshop → github.com/0xc00010ff", kind: "response" }],
            () => window.open(LINKS.github, "_blank", "noopener,noreferrer")
          )
          break

        case "books":
        case "reading":
        case "read":
          respond(
            [{ text: "9 recommendations on file. Opening ~/reading ...", kind: "response" }],
            () => router.push("/reading")
          )
          break

        case "contact":
        case "email":
        case "mail":
          respond(
            [{ text: "Route established → brian@therealbriancox.com", kind: "response" }],
            () => window.open(LINKS.mail, "_blank", "noopener,noreferrer")
          )
          break

        case "vibes":
        case "vibe":
        case "surf":
          runSurf()
          break

        case "help":
        case "?":
          respond([
            { text: "available commands:", kind: "response" },
            { text: "  projects · books · contact · vibes", kind: "accent" },
            { text: "  ls · cat · pwd · whoami · date · uptime", kind: "accent" },
            { text: "  neofetch · history · clear · help", kind: "accent" },
            { text: "  numbers 1–4 work too. tab completes.", kind: "dim" },
            { text: "  'clear' or an empty enter returns here.", kind: "dim" },
          ])
          break

        case "menu":
          respond([...menuLines()])
          break

        case "ls":
        case "dir":
          respond([{ text: "projects/   reading.txt   contact.txt   vibes.wav", kind: "response" }])
          break

        case "cat":
          if (!arg) {
            respond([{ text: "usage: cat <file>", kind: "dim" }])
          } else if (arg.includes("reading") || arg.includes("books")) {
            respond(
              [{ text: "reading.txt: 9 entries. Opening full list ...", kind: "response" }],
              () => router.push("/reading")
            )
          } else if (arg.includes("contact")) {
            respond([{ text: "brian@therealbriancox.com", kind: "accent" }])
          } else if (arg.includes("vibes")) {
            respond([{ text: "cat: vibes.wav: binary file (feels good though)", kind: "dim" }])
          } else {
            respond([{ text: `cat: ${arg}: No such file or directory`, kind: "error" }])
          }
          break

        case "pwd":
          respond([{ text: "/home/brian", kind: "response" }])
          break

        case "whoami":
          respond([
            { text: "brian", kind: "response" },
            { text: "(you, however, remain a mystery)", kind: "dim" },
          ])
          break

        case "date":
          respond([{ text: new Date().toString().replace(/ GMT.*$/, ""), kind: "response" }])
          break

        case "uptime":
          respond([
            {
              text: `up ${fmtUptime(performance.now() - bootedAt.current)} — all systems nominal`,
              kind: "response",
            },
          ])
          break

        case "neofetch": {
          const up = fmtUptime(performance.now() - bootedAt.current)
          respond([
            { text: "brian@online", kind: "accent" },
            { text: "────────────", kind: "dim" },
            { text: "OS:      brianOS 2.0.1 (lofi)", kind: "response" },
            { text: "Host:    the internet", kind: "response" },
            { text: "Shell:   brian.sh", kind: "response" },
            { text: `Uptime:  ${up}`, kind: "response" },
            { text: "Theme:   amber-phosphor", kind: "response" },
            { text: "Mood:    operational", kind: "response" },
          ])
          break
        }

        case "history":
          respond(
            history.current.slice(-8).map((h, i) => ({
              text: `  ${i + 1}  ${h}`,
              kind: "dim" as LineKind,
            }))
          )
          break

        case "echo":
          respond([{ text: cmd.replace(/^echo\s*/i, "") || "", kind: "response" }])
          break

        case "clear":
        case "cls":
          resetToMenu()
          break

        case "sudo":
          respond([
            { text: "brian is not in the sudoers file.", kind: "error" },
            { text: "This incident will be reported.", kind: "error" },
          ])
          break

        case "rm":
          respond([{ text: "rm: permission denied (nice try)", kind: "error" }])
          break

        case "exit":
        case "quit":
        case "logout":
          respond([{ text: "exit: declined. We were just getting started.", kind: "response" }])
          break

        case "hi":
        case "hello":
        case "hey":
        case "yo":
          respond([{ text: "Hello. You seem nice.", kind: "response" }])
          break

        case "brian":
          respond([{ text: "Present.", kind: "response" }])
          break

        default:
          respond([{ text: `command not found: ${head} — try 'help'`, kind: "error" }])
      }
    },
    [ready, respond, resetToMenu, runSurf, router]
  )

  // ── input handling ───────────────────────────────────────────────────────
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp") {
      e.preventDefault()
      const h = history.current
      if (!h.length) return
      histIdx.current = histIdx.current === -1 ? h.length - 1 : Math.max(0, histIdx.current - 1)
      setInput(h[histIdx.current])
    } else if (e.key === "ArrowDown") {
      e.preventDefault()
      const h = history.current
      if (histIdx.current === -1) return
      histIdx.current += 1
      if (histIdx.current >= h.length) {
        histIdx.current = -1
        setInput("")
      } else {
        setInput(h[histIdx.current])
      }
    } else if (e.key === "Tab") {
      e.preventDefault()
      const v = input.trim().toLowerCase()
      if (!v) return
      const match = COMMAND_NAMES.find(c => c.startsWith(v))
      if (match) setInput(match)
    }
  }

  const focusInput = () => inputRef.current?.focus()

  // ── render ───────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        position: "absolute",
        top: isMobile ? "125vh" : "calc(12vh + clamp(8rem, 20vw, 16rem) + 2rem)",
        left: isMobile ? "50%" : "8vw",
        transform: isMobile
          ? `translateX(-50%) translateY(${visible ? "0" : "16px"})`
          : `translateY(${visible ? "0" : "16px"})`,
        zIndex: 10,
        width: "min(440px, 86vw)",
        opacity: visible ? 1 : 0,
        transition: "opacity 0.7s ease-out, transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <div
        onClick={focusInput}
        style={{
          position: "relative",
          background: "rgba(8, 6, 4, 0.72)",
          border: `1px solid ${C.border}`,
          borderRadius: "8px",
          padding: "12px 14px",
          fontFamily: "var(--font-mono), 'SF Mono', 'Fira Code', 'Cascadia Code', monospace",
          fontSize: "13px",
          lineHeight: 1.6,
          color: C.text,
          backdropFilter: "blur(10px)",
          boxShadow:
            "0 0 24px rgba(139, 115, 85, 0.18), 0 12px 40px rgba(0, 0, 0, 0.5), inset 0 0 60px rgba(139, 115, 85, 0.04)",
          overflow: "hidden",
          cursor: "text",
        }}
      >
        {/* CRT scanline overlay */}
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "repeating-linear-gradient(0deg, rgba(0,0,0,0.14) 0px, rgba(0,0,0,0.14) 1px, transparent 1px, transparent 3px)",
            opacity: 0.55,
            zIndex: 2,
          }}
        />

        {/* Title bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            marginBottom: "10px",
            paddingBottom: "8px",
            borderBottom: "1px solid rgba(139, 115, 85, 0.3)",
          }}
        >
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: C.border }} />
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: C.dimmer }} />
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#4a3d2e" }} />
          <span
            style={{
              marginLeft: "auto",
              fontSize: "10px",
              color: C.dimmer,
              letterSpacing: "0.05em",
            }}
          >
            brian.sh — tty1
          </span>
        </div>

        {/* Terminal body */}
        <div
          ref={termRef}
          style={{
            height: isMobile ? "230px" : "256px",
            overflowY: "auto",
            scrollbarWidth: "none",
            overscrollBehavior: "contain",
          }}
        >
          {lines.map((line, i) => {
            if (line.kind === "option") {
              return (
                <div
                  key={i}
                  onClick={e => {
                    e.stopPropagation()
                    if (line.cmd) run(line.cmd)
                  }}
                  style={{
                    minHeight: "1.6em",
                    whiteSpace: "pre-wrap",
                    cursor: "pointer",
                    color: C.text,
                    transition: "color 0.12s, transform 0.12s",
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.color = C.bright
                    e.currentTarget.style.transform = "translateX(3px)"
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.color = C.text
                    e.currentTarget.style.transform = "translateX(0)"
                  }}
                >
                  {line.text}
                </div>
              )
            }
            const isLast = i === lines.length - 1
            return (
              <div
                key={i}
                style={{
                  minHeight: "1.6em",
                  whiteSpace: "pre-wrap",
                  color: LINE_COLOR[line.kind],
                }}
              >
                {line.text}
                {/* solid cursor rides the end of the line while output types */}
                {busy && isLast && line.kind !== "art" && (
                  <span
                    style={{
                      display: "inline-block",
                      width: "7px",
                      height: "14px",
                      marginLeft: "2px",
                      verticalAlign: "text-bottom",
                      background: C.text,
                    }}
                  />
                )}
              </div>
            )
          })}

          {/* Prompt */}
          {ready && !busy && (
            <form
              onSubmit={e => {
                e.preventDefault()
                run(input)
              }}
              style={{ display: "flex", alignItems: "center", marginTop: "2px", position: "relative" }}
            >
              <span style={{ color: C.border, marginRight: "8px" }}>{">"}</span>
              <span style={{ color: C.accent, whiteSpace: "pre" }}>{input}</span>
              <span
                style={{
                  display: "inline-block",
                  width: "8px",
                  height: "15px",
                  marginLeft: "1px",
                  background: C.text,
                  animation: "termBlink 1.06s step-end infinite",
                }}
              />
              {/* Hidden input captures keystrokes; 16px font prevents iOS zoom */}
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={48}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-label="terminal input"
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: "100%",
                  height: "100%",
                  opacity: 0,
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  fontSize: "16px",
                  color: "transparent",
                  caretColor: "transparent",
                }}
              />
            </form>
          )}
        </div>

        {/* Footer hints */}
        <div
          style={{
            marginTop: "8px",
            paddingTop: "7px",
            borderTop: "1px solid rgba(139, 115, 85, 0.2)",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "9.5px",
            letterSpacing: "0.04em",
            color: C.dimmer,
          }}
        >
          <span>{isMobile ? "type 'help' for commands" : "tab ⇥ complete · ↑ history · 'help'"}</span>
          <span style={{ opacity: 0.8 }}>{ready ? "● ready" : "○ booting"}</span>
        </div>
      </div>

      <style>{`
        @keyframes termBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </div>
  )
}
