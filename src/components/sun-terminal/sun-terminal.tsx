"use client"

import { useEffect, useRef } from "react"
import { makeArt } from "./art"
import { GLYPHS, SCENE, headRect } from "./scene"
import { createShell } from "./shell"
import { createStage, type Stage } from "./stage"

type Props = {
  /** CSS font-family lists from next/font; canvases need the real (hashed) names. */
  monoFamily: string
  cinzelFamily: string
  className?: string
}

const loadFont = (spec: string) => document.fonts.load(spec).catch(() => [])
// next/font adds a metric-matched local fallback face after the real one. Characters the real
// font lacks (≈ in the waves, → in the copy) would then come from that face; keep only the
// real family so they fall back exactly as they do with a plain Google Fonts link.
const primary = (family: string) => family.split(",")[0].trim()

/** Full-screen terminal over the sea, with his head as the rising sun. */
export function SunTerminal({ monoFamily: monoList, cinzelFamily: cinzelList, className }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const monoFamily = primary(monoList), cinzelFamily = primary(cinzelList)

  useEffect(() => {
    const mount = ref.current
    if (!mount) return
    let dead = false, stage: Stage | null = null, shell: { destroy(): void } | null = null, timer = 0
    const canvas = document.createElement("canvas")
    canvas.className = "stage"

    ;(async () => {
      // Text is drawn into canvases by family name, so the fonts must be ready first.
      await Promise.all([
        loadFont(`700 100px ${cinzelFamily}`),
        Promise.race([
          Promise.all([loadFont(`400 16px ${monoFamily}`), loadFont(`500 16px ${monoFamily}`)]),
          new Promise(r => { timer = window.setTimeout(r, 2500) }),
        ]),
      ])
      clearTimeout(timer)
      if (dead) return
      const wide = makeArt(["BRIAN: ONLINE"], { family: cinzelFamily, capSub: 24, squeeze: .74 })
      const narrow = makeArt(["BRIAN:", "ONLINE"], { family: cinzelFamily, capSub: 22, squeeze: .74 })
      mount.append(canvas)
      stage = createStage({
        canvas, scene: SCENE, glyphs: GLYPHS, font: monoFamily, bloom: .7,
        head: (w, h, st) => headRect(w, h, st.cell[1]),
      })
      shell = createShell({ mount, stage, font: monoFamily, greeting: { wide, narrow } })
    })()

    return () => {
      dead = true
      clearTimeout(timer)
      shell?.destroy()
      stage?.destroy()
      canvas.remove()
    }
  }, [monoFamily, cinzelFamily])

  return <div ref={ref} className={className} />
}
