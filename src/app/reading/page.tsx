import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Reading",
  description: "Brian's top book recommendations.",
}

// ── content ────────────────────────────────────────────────────────────────
// Drop your handwritten preamble here — it renders between the heading and
// the list. Leave it "" and the block is skipped entirely.
const PREAMBLE = ""

// Each book takes an optional `note` — your handwritten line about it.
// Empty notes render nothing.
type Book = {
  title: string
  subtitle?: string
  author: string
  tag: string
  note?: string
}

const BOOKS: Book[] = [
  { title: "The Denial of Death", author: "Ernest Becker", tag: "mortality", note: "" },
  { title: "A Short History of Decay", author: "Emil M. Cioran", tag: "despair, elegant", note: "" },
  { title: "The Little Prince", author: "Antoine de Saint-Exupéry", tag: "fable", note: "" },
  { title: "Wind, Sand and Stars", author: "Antoine de Saint-Exupéry", tag: "memoir", note: "" },
  {
    title: "The Story of Philosophy",
    subtitle: "The Lives and Opinions of the World's Greatest Philosophers",
    author: "Will Durant",
    tag: "the canon",
    note: "",
  },
  { title: "Philosophical Investigations", author: "Ludwig Wittgenstein", tag: "language", note: "" },
  { title: "The Sciences of the Artificial", author: "Herbert A. Simon", tag: "systems", note: "" },
  {
    title: "A Brief History of Intelligence",
    subtitle: "Evolution, AI, and the Five Breakthroughs That Made Our Brains",
    author: "Max Solomon Bennett",
    tag: "brains & AI",
    note: "",
  },
  {
    title: "The Origin of Consciousness in the Breakdown of the Bicameral Mind",
    author: "Julian Jaynes",
    tag: "consciousness",
    note: "",
  },
]

export default function ReadingPage() {
  return (
    <main className="rp-root">
      <style>{css}</style>

      <div className="rp-inner">
        <nav className="rp-nav">
          <Link href="/" className="rp-back">
            <span className="rp-back-arrow">←</span> cd ~/
          </Link>
          <span className="rp-path">/home/brian/reading.txt</span>
        </nav>

        <p className="rp-cmd">
          <span className="rp-prompt">&gt;</span> cat ~/reading.txt
        </p>

        <h1 className="rp-title">
          Books
          <br />
          offline
        </h1>
        <p className="rp-sub">top recommendations · re-read &gt; read</p>

        {PREAMBLE && <p className="rp-preamble">{PREAMBLE}</p>}

        <ol className="rp-list">
          {BOOKS.map((b, i) => (
            <li key={b.title} className="rp-row" style={{ animationDelay: `${180 + i * 50}ms` }}>
              <span className="rp-idx">{String(i + 1).padStart(2, "0")}</span>
              <span className="rp-meta">
                <span className="rp-book-title">{b.title}</span>
                {b.subtitle && <span className="rp-book-subtitle">{b.subtitle}</span>}
                <span className="rp-author">{b.author}</span>
                {b.note && <span className="rp-note">{b.note}</span>}
              </span>
              <span className="rp-tag">{b.tag}</span>
            </li>
          ))}
        </ol>

        <p className="rp-eof">
          <span className="rp-eof-mark">EOF</span> · {BOOKS.length} books · handle with care
        </p>
      </div>
    </main>
  )
}

const css = `
.rp-root {
  position: fixed;
  inset: 0;
  overflow-y: auto;
  background-color: #050403;
  background-image: radial-gradient(circle 1.2px at 3px 3px, rgba(78, 68, 58, 0.5) 0px, transparent 1.2px);
  background-size: 10px 10px;
  font-family: var(--font-mono), 'SF Mono', 'Fira Code', monospace;
  color: #CDB297;
}

.rp-root::after {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 120% 90% at 50% 30%, transparent 55%, rgba(0, 0, 0, 0.55) 100%);
}

.rp-inner {
  max-width: 760px;
  margin: 0 auto;
  padding: clamp(24px, 5vw, 56px) clamp(20px, 5vw, 40px) 80px;
  position: relative;
}

.rp-nav {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: clamp(40px, 8vh, 80px);
  animation: rpFade 0.6s ease-out both;
}

.rp-back {
  color: #9A8468;
  text-decoration: none;
  font-size: 13px;
  letter-spacing: 0.03em;
  transition: color 0.15s;
}

.rp-back-arrow {
  display: inline-block;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.rp-back:hover {
  color: #F5E6D0;
}

.rp-back:hover .rp-back-arrow {
  transform: translateX(-3px);
}

.rp-path {
  font-size: 11px;
  color: #6B5D4A;
  letter-spacing: 0.04em;
}

.rp-cmd {
  font-size: 13px;
  color: #9A8468;
  margin-bottom: 18px;
  animation: rpFade 0.6s ease-out 0.05s both;
}

.rp-prompt {
  color: #8B7355;
  margin-right: 8px;
}

.rp-title {
  font-family: system-ui, -apple-system, sans-serif;
  font-size: clamp(3.4rem, 9vw, 6.5rem);
  font-weight: 700;
  line-height: 0.95;
  letter-spacing: -0.02em;
  margin: 0 0 14px;
  background-image: linear-gradient(120deg, #F5E6D0, #CDB297 38%, #8B7355 72%, #CDB297 100%);
  background-size: 200% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  animation: rpRise 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.08s both, rpSheen 9s ease-in-out 1s infinite alternate;
}

.rp-sub {
  font-size: 12.5px;
  color: #6B5D4A;
  letter-spacing: 0.04em;
  margin-bottom: clamp(32px, 5vh, 52px);
  animation: rpFade 0.6s ease-out 0.2s both;
}

.rp-preamble {
  font-size: 13.5px;
  line-height: 1.8;
  color: #B39B7E;
  border-left: 2px solid rgba(139, 115, 85, 0.4);
  padding: 4px 0 4px 18px;
  margin: 0 0 clamp(32px, 5vh, 52px);
  max-width: 56ch;
  white-space: pre-line;
  animation: rpFade 0.6s ease-out 0.25s both;
}

.rp-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid rgba(139, 115, 85, 0.22);
}

.rp-row {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 18px;
  align-items: baseline;
  padding: 15px 10px 15px 4px;
  border-bottom: 1px solid rgba(139, 115, 85, 0.16);
  animation: rpRise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
  transition: background 0.18s, transform 0.18s;
}

.rp-row:hover {
  background: rgba(139, 115, 85, 0.07);
  transform: translateX(4px);
}

.rp-idx {
  font-size: 11px;
  color: #6B5D4A;
  letter-spacing: 0.06em;
}

.rp-row:hover .rp-idx {
  color: #9A8468;
}

.rp-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.rp-book-title {
  font-size: 14.5px;
  font-weight: 500;
  color: #E2CBAB;
  line-height: 1.45;
  transition: color 0.15s;
}

.rp-row:hover .rp-book-title {
  color: #F5E6D0;
}

.rp-book-subtitle {
  font-size: 11.5px;
  color: #8B7355;
  line-height: 1.5;
}

.rp-author {
  font-size: 12px;
  color: #9A8468;
  letter-spacing: 0.02em;
}

.rp-note {
  font-size: 12.5px;
  line-height: 1.7;
  color: #B39B7E;
  margin-top: 6px;
  max-width: 52ch;
  white-space: pre-line;
}

.rp-note::before {
  content: "» ";
  color: #6B5D4A;
}

.rp-tag {
  font-size: 10.5px;
  color: #6B5D4A;
  letter-spacing: 0.06em;
  border: 1px solid rgba(139, 115, 85, 0.28);
  border-radius: 3px;
  padding: 2px 7px;
  white-space: nowrap;
  transition: color 0.15s, border-color 0.15s;
}

.rp-row:hover .rp-tag {
  color: #CDB297;
  border-color: rgba(139, 115, 85, 0.55);
}

.rp-eof {
  margin-top: 26px;
  font-size: 11.5px;
  color: #6B5D4A;
  letter-spacing: 0.05em;
  animation: rpFade 0.6s ease-out 0.8s both;
}

.rp-eof-mark {
  color: #8B7355;
}

@keyframes rpFade {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes rpRise {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes rpSheen {
  from { background-position: 0% 50%; }
  to { background-position: 100% 50%; }
}

@media (max-width: 560px) {
  .rp-tag { display: none; }
  .rp-row { gap: 12px; padding-right: 4px; }
}

@media (prefers-reduced-motion: reduce) {
  .rp-nav, .rp-cmd, .rp-title, .rp-sub, .rp-preamble, .rp-row, .rp-eof {
    animation: none;
  }
}
`
