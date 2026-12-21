// art.ts — builds the greeting as half-block ASCII art from a real typeface.
// Each text row holds two square sub-pixels (▀ ▄ █), so the letters keep their
// Roman serifs; the shader then slices every row like the banded sun.

const S = 8 // canvas px per sub-pixel while sampling

function sampleLine(text: string, capSub: number, squeeze: number, family: string, weight: number, spacing: number) {
  const probe = document.createElement('canvas').getContext('2d')
  const g0 = document.createElement('canvas').getContext('2d')
  if (!probe || !g0) return [[false]]
  probe.font = `${weight} 100px ${family}`
  const capPx = probe.measureText('H').actualBoundingBoxAscent
  const fontPx = 100 * capSub * S / capPx
  const pad = 2 // sub-pixels above and below the caps
  g0.font = `${weight} ${fontPx}px ${family}`; g0.letterSpacing = spacing * fontPx + 'px'
  const w = g0.measureText(text).width * squeeze
  const cols = Math.ceil(w / S) + 4, subH = capSub + pad * 2
  const c = document.createElement('canvas'); c.width = cols * S; c.height = subH * S
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return [[false]]
  g.font = g0.font; g.letterSpacing = g0.letterSpacing; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'
  g.setTransform(squeeze, 0, 0, 1, 2 * S, (pad + capSub) * S)
  g.fillText(text, 0, 0)
  const px = g.getImageData(0, 0, c.width, c.height).data
  const on: boolean[][] = []
  for (let y = 0; y < subH; y++) {
    const row: boolean[] = []
    for (let x = 0; x < cols; x++) {
      let a = 0
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) a += px[((y * S + j) * c.width + x * S + i) * 4 + 3]
      row.push(a / (S * S * 255) > .45)
    }
    on.push(row)
  }
  return on
}

function toBlocks(on: boolean[][]) {
  // trim empty columns and empty row-pairs
  const H = on.length, W = on[0].length
  const colUsed = (x: number) => on.some(r => r[x])
  let x0 = 0, x1 = W - 1
  while (x0 < W && !colUsed(x0)) x0++
  while (x1 > x0 && !colUsed(x1)) x1--
  const lines: string[] = []
  for (let y = 0; y < H; y += 2) {
    let s = ''
    for (let x = x0; x <= x1; x++) {
      const t = on[y][x], b = y + 1 < H && on[y + 1][x]
      s += t && b ? '█' : t ? '▀' : b ? '▄' : ' '
    }
    lines.push(s)
  }
  while (lines.length && !lines[0].trim()) lines.shift()
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop()
  return lines
}

type ArtOptions = { family: string; capSub?: number; squeeze?: number; weight?: number; spacing?: number; gap?: number }

/** One block of art per text, stacked with `gap` blank rows between, every row padded to the same width. */
export function makeArt(texts: string[], { family, capSub = 24, squeeze = .7, weight = 700, spacing = .06, gap = 1 }: ArtOptions) {
  const blocks = texts.map(t => toBlocks(sampleLine(t, capSub, squeeze, family, weight, spacing)))
  const W = Math.max(...blocks.flat().map(l => [...l].length))
  const out: string[] = []
  blocks.forEach((b, i) => { if (i) for (let k = 0; k < gap; k++) out.push(''); out.push(...b) })
  return out.map(l => l.padEnd(W, ' '))
}
