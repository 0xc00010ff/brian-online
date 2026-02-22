"use client"

import { useState, useEffect, useRef, useCallback } from "react"

const BOOT_LINES = [
  { text: "BIOS v3.2.1 ... OK", delay: 300 },
  { text: "Memory check ... 64KB OK", delay: 400 },
  { text: "Loading kernel .........", delay: 600 },
  { text: "Mounting /dev/brain ... OK", delay: 350 },
  { text: "Starting brian.exe ...", delay: 500 },
  { text: "", delay: 200 },
  { text: "Welcome. What do you want to do next?", delay: 100 },
]

const OPTIONS = [
  { key: "1", label: "View projects", response: "Launching project gallery ... stand by.", url: "https://github.com/0xc00010ff" },
  { key: "2", label: "View X posts", response: "Opening /var/log/thoughts ... stand by.", url: "https://x.com/0xc00010ff" },
  { key: "3", label: "Contact Brian", response: "Establishing secure channel ... brian@therealbriancox.com", url: "mailto:brian@therealbriancox.com" },
  { key: "4", label: "Just vibes", response: "Understood. Vibes initialized. Carry on." },
]

export function Terminal({ isMobile }: { isMobile: boolean }) {
  const [lines, setLines] = useState<string[]>([])
  const [bootDone, setBootDone] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [inputValue, setInputValue] = useState("")
  const [responded, setResponded] = useState(false)
  const [visible, setVisible] = useState(false)
  const termRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Fade in after 5 seconds
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 5000)
    return () => clearTimeout(timer)
  }, [])

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    if (termRef.current) {
      termRef.current.scrollTop = termRef.current.scrollHeight
    }
  }, [])

  // Boot sequence
  useEffect(() => {
    let cancelled = false
    let totalDelay = 0

    BOOT_LINES.forEach((line, i) => {
      totalDelay += line.delay
      const d = totalDelay
      setTimeout(() => {
        if (cancelled) return
        setLines(prev => [...prev, line.text])
        if (i === BOOT_LINES.length - 1) {
          setTimeout(() => {
            if (cancelled) return
            setBootDone(true)
            setShowMenu(true)
          }, 400)
        }
      }, d)
    })

    return () => { cancelled = true }
  }, [])

  // Scroll on new lines
  useEffect(() => {
    scrollToBottom()
  }, [lines, showMenu, scrollToBottom])

  // Focus input when menu appears
  useEffect(() => {
    if (showMenu && inputRef.current && !isMobile) {
      inputRef.current.focus()
    }
  }, [showMenu])

  const handleSubmit = (value: string) => {
    if (responded) return
    const trimmed = value.trim()
    const option = OPTIONS.find(o => o.key === trimmed)

    setLines(prev => [...prev, `> ${trimmed}`])

    if (option) {
      setResponded(true)
      setTimeout(() => {
        setLines(prev => [...prev, option.response])
        if (option.url) {
          setTimeout(() => {
            window.open(option.url, "_blank", "noopener,noreferrer")
          }, 600)
        }
      }, 300)
    } else {
      setLines(prev => [...prev, `Unknown command: "${trimmed}". Try 1-4.`])
    }
    setInputValue("")
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSubmit(inputValue)
    }
  }

  // Also handle clicking on an option
  const handleOptionClick = (key: string) => {
    if (responded) return
    handleSubmit(key)
  }

  return (
    <div
      style={{
        position: "absolute",
        top: isMobile ? "125vh" : "calc(12vh + clamp(8rem, 20vw, 16rem) + 2rem)",
        left: isMobile ? "50%" : "8vw",
        transform: isMobile
          ? `translateX(-50%) translateY(${visible ? "0" : "20px"})`
          : `translateY(${visible ? "0" : "20px"})`,
        zIndex: 10,
        width: "min(420px, 84vw)",
        opacity: visible ? 1 : 0,
        transition: "opacity 1s ease-out, transform 1s ease-out",
      }}
    >
      <div
        style={{
          background: "rgba(0, 0, 0, 0.7)",
          border: "1px solid #8B7355",
          borderRadius: "6px",
          padding: "12px 14px",
          fontFamily: "'SF Mono', 'Fira Code', 'Cascadia Code', monospace",
          fontSize: "13px",
          lineHeight: 1.6,
          color: "#CDB297",
          backdropFilter: "blur(8px)",
          boxShadow: "0 0 20px rgba(139, 115, 85, 0.15)",
        }}
      >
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
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#8B7355" }} />
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#6B5D4A" }} />
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#4a3d2e" }} />
          <span
            style={{
              marginLeft: "auto",
              fontSize: "10px",
              color: "#6B5D4A",
              letterSpacing: "0.05em",
            }}
          >
            brian.sh
          </span>
        </div>

        {/* Terminal body */}
        <div
          ref={termRef}
          style={{
            height: "200px",
            overflowY: "auto",
            scrollbarWidth: "none",
          }}
        >
          {lines.map((line, i) => (
            <div key={i} style={{ minHeight: "1.6em", whiteSpace: "pre-wrap" }}>
              {line}
            </div>
          ))}

          {/* Menu options */}
          {showMenu && !responded && (
            <div style={{ marginTop: "4px" }}>
              {OPTIONS.map(opt => (
                <div
                  key={opt.key}
                  onClick={() => handleOptionClick(opt.key)}
                  style={{
                    cursor: "pointer",
                    padding: "1px 0",
                    color: "#CDB297",
                    transition: "color 0.15s",
                  }}
                  onMouseEnter={e => (e.currentTarget.style.color = "#E8D5BC")}
                  onMouseLeave={e => (e.currentTarget.style.color = "#CDB297")}
                >
                  [{opt.key}] {opt.label}
                </div>
              ))}
            </div>
          )}

          {/* Input line */}
          {bootDone && !responded && (
            <div style={{ display: "flex", alignItems: "center", marginTop: "6px" }}>
              <span style={{ color: "#8B7355", marginRight: "6px" }}>{">"}</span>
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={1}
                style={{
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: "#CDB297",
                  fontFamily: "inherit",
                  fontSize: isMobile ? "16px" : "inherit",
                  width: "2ch",
                  caretColor: "#CDB297",
                  padding: 0,
                }}
                autoComplete="off"
                spellCheck={false}
              />
              <span
                style={{
                  display: "inline-block",
                  width: "8px",
                  height: "15px",
                  background: "#CDB297",
                  animation: "termBlink 1s step-end infinite",
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Blink keyframes */}
      <style>{`
        @keyframes termBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </div>
  )
}
