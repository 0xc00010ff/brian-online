"use client"

import { useState, useEffect, useRef, type MutableRefObject } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { EffectComposer } from "@react-three/postprocessing"
import { useTexture } from "@react-three/drei"
import { Vector2, Mesh, MathUtils } from "three"
import { AsciiEffect } from "./ascii-effect"
import { Terminal } from "./terminal"

function FacePortrait({
  normalizedMouse,
  isMobile,
  scrollProgressRef,
}: {
  normalizedMouse: Vector2
  isMobile: boolean
  scrollProgressRef: MutableRefObject<number>
}) {
  const meshRef = useRef<Mesh>(null)
  const { viewport } = useThree()

  const [faceMap, depthMap] = useTexture(["/face.png", "/face-depth.png"])

  // Scale plane to fill viewport while maintaining image aspect ratio
  const img = faceMap.image as HTMLImageElement | undefined
  const aspect = img ? img.width / img.height : 1
  const planeHeight = viewport.height * (isMobile ? 0.65 : 0.85)
  const planeWidth = planeHeight * aspect
  const baseX = (viewport.width - planeWidth) / 2

  // Mobile offset: place face in bottom-right area, low on screen
  const mobileOffsetX = isMobile ? viewport.width * 0.12 : 0
  const mobileOffsetY = isMobile ? -viewport.height * 0.12 : 0

  // Smoothed rotation targets
  const smoothed = useRef({ x: 0, y: 0 })
  const breathTime = useRef(0)

  useFrame((_, delta) => {
    if (!meshRef.current) return

    let targetX: number
    let targetY: number

    if (isMobile) {
      // On mobile, scroll drives vertical gaze: scrolling down = look down
      targetX = 0.08 + scrollProgressRef.current * 0.3
      targetY = 0.02
    } else {
      // Desktop: mouse-driven gaze
      const offsetX = normalizedMouse.x + 0.13
      const offsetY = normalizedMouse.y + 0.25
      targetY = offsetX * 0.15
      targetX = offsetY * 0.075
    }

    // Smooth interpolation
    smoothed.current.x = MathUtils.lerp(smoothed.current.x, targetX, 0.05)
    smoothed.current.y = MathUtils.lerp(smoothed.current.y, targetY, 0.05)

    meshRef.current.rotation.x = smoothed.current.x
    meshRef.current.rotation.y = smoothed.current.y

    // Breathing: ~3s in (up, ease-in-out), ~4s out (down, ease-in-out)
    const inhale = 3.0
    const exhale = 4.0
    const cycle = inhale + exhale
    const breathAmount = 0.06

    breathTime.current = (breathTime.current + delta) % cycle
    const t = breathTime.current

    let breathOffset: number
    if (t < inhale) {
      const p = t / inhale
      breathOffset = p * p * (3 - 2 * p) * breathAmount
    } else {
      const p = (t - inhale) / exhale
      breathOffset = (1 - p * p * (3 - 2 * p)) * breathAmount
    }

    // Subtle organic micro-drift using layered sine waves
    const elapsed = breathTime.current + performance.now() / 1000
    const driftX = Math.sin(elapsed * 0.7) * 0.003 + Math.sin(elapsed * 1.3) * 0.002
    const driftY = Math.sin(elapsed * 0.5) * 0.002 + Math.sin(elapsed * 1.1) * 0.0015

    meshRef.current.position.x = baseX + mobileOffsetX + driftX
    meshRef.current.position.y = mobileOffsetY + breathOffset + driftY
  })

  return (
    <mesh ref={meshRef}>
      <planeGeometry args={[planeWidth, planeHeight, 128, 128]} />
      <meshStandardMaterial
        map={faceMap}
        displacementMap={depthMap}
        displacementScale={0.8}
      />
    </mesh>
  )
}

export function EffectScene() {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasWrapRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const [isMobile, setIsMobile] = useState(false)

  // Stable, mutated-in-place vectors — no React re-renders on mouse/scroll.
  // The shader uniform holds these exact instances, so mutations flow through
  // on the next rendered frame. Lazy useState keeps one instance per mount
  // without reading a ref during render.
  const [glowPos] = useState(() => new Vector2(-9999, -9999))
  const [normalizedMouse] = useState(() => new Vector2(0, 0))
  const [resolution] = useState(() => new Vector2(1920, 1080))
  const scrollProgressRef = useRef(0)

  // Detect mobile mode at 1000px breakpoint
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 1000)
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  // Track scroll on mobile: gaze progress + canvas parallax, all imperative
  useEffect(() => {
    if (!isMobile) return
    const handleScroll = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      if (maxScroll > 0) {
        scrollProgressRef.current = window.scrollY / maxScroll
      }
      if (canvasWrapRef.current) {
        canvasWrapRef.current.style.transform = `translateY(${-window.scrollY * 0.7}px)`
      }
    }
    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [isMobile])

  // Desktop: one mousemove listener drives glow, gaze, and heading gradient
  useEffect(() => {
    if (isMobile) return

    const handleMouseMove = (e: MouseEvent) => {
      const container = containerRef.current
      if (container) {
        const rect = container.getBoundingClientRect()
        const x = e.clientX - rect.left
        const y = rect.height - (e.clientY - rect.top)
        glowPos.set(x, y)
        normalizedMouse.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          ((e.clientY - rect.top) / rect.height) * 2 - 1
        )
      }
      if (textRef.current) {
        const tr = textRef.current.getBoundingClientRect()
        textRef.current.style.setProperty("--mx", `${e.clientX - tr.left}px`)
        textRef.current.style.setProperty("--my", `${e.clientY - tr.top}px`)
      }
    }

    window.addEventListener("mousemove", handleMouseMove)
    return () => window.removeEventListener("mousemove", handleMouseMove)
  }, [isMobile, glowPos, normalizedMouse])

  // Track resolution
  useEffect(() => {
    const measure = () => {
      const container = containerRef.current
      if (container) {
        const rect = container.getBoundingClientRect()
        resolution.set(rect.width, rect.height)
      }
    }
    measure()
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [resolution])

  // Orbital light animation for mobile (replaces mouse-following glow)
  useEffect(() => {
    if (!isMobile) return

    let lastTime = performance.now()
    let elapsed = 0
    let animId: number

    const sweepDuration = 10 // seconds for left-to-right sweep
    const pauseDuration = 3 // seconds to wait before restarting
    const cycleDuration = sweepDuration + pauseDuration

    const animate = (now: number) => {
      const delta = (now - lastTime) / 1000
      lastTime = now
      elapsed += delta

      const cycleTime = elapsed % cycleDuration

      // Linear progress, clamped to 1 during pause (holds far offscreen)
      const t = Math.min(cycleTime / sweepDuration, 1)
      // Half-arc: angle goes from 0 to π (left to right via top)
      const angle = Math.PI * t

      const vw = window.innerWidth
      const vh = window.innerHeight

      // Very wide range — light starts/ends ~1x viewport width offscreen
      // so the glow naturally fades in/out without any visible pop
      const orbX = vw * (0.4 - 1.4 * Math.cos(angle))
      const orbYFromTop = vh * (0.40 - 0.22 * Math.sin(angle - 0.5))

      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        const containerYFromTop = orbYFromTop - rect.top
        glowPos.set(orbX, rect.height - containerYFromTop)
      }

      if (textRef.current) {
        const textRect = textRef.current.getBoundingClientRect()
        textRef.current.style.setProperty("--mx", `${orbX - textRect.left}px`)
        textRef.current.style.setProperty("--my", `${orbYFromTop - textRect.top}px`)
      }

      animId = requestAnimationFrame(animate)
    }

    animId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animId)
  }, [isMobile, glowPos])

  const baseStyle: React.CSSProperties = {
    fontFamily: "system-ui, -apple-system, sans-serif",
    fontSize: "clamp(4rem, 10vw, 8rem)",
    fontWeight: 700,
    lineHeight: 0.95,
    letterSpacing: "-0.02em",
    margin: 0,
    cursor: "default",
    backgroundClip: "text",
    WebkitBackgroundClip: "text",
    color: "transparent",
    WebkitTextFillColor: "transparent",
  }

  // Gradient center follows --mx/--my custom properties, set imperatively
  const brianStyle: React.CSSProperties = {
    ...baseStyle,
    backgroundImage:
      "radial-gradient(circle 250px at var(--mx, -9999px) var(--my, -9999px), #F5E6D0, #CDB297 35%, #8B7355 70%)",
  }

  const onlineStyle: React.CSSProperties = {
    ...baseStyle,
    backgroundImage:
      "radial-gradient(circle 250px at var(--mx, -9999px) var(--my, -9999px), #CDB297, #9A8468 35%, #6B5D4A 70%)",
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: isMobile ? "170vh" : "100vh",
        position: "relative",
        background: isMobile
          ? "radial-gradient(circle 1.2px at 3px 3px, rgba(58, 53, 48, 0.4) 0px, transparent 1.2px)"
          : undefined,
        backgroundSize: isMobile ? "10px 10px" : undefined,
        backgroundColor: isMobile ? "#000000" : undefined,
      }}
    >
      <div
        ref={textRef}
        style={{
          position: "absolute",
          top: "12vh",
          left: "8vw",
          zIndex: 10,
          pointerEvents: "none",
        }}
      >
        <div style={brianStyle}>Brian</div>
        <div style={onlineStyle}>online</div>
      </div>
      <Terminal isMobile={isMobile} />
      <div
        ref={canvasWrapRef}
        style={{
          position: isMobile ? "fixed" : "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: isMobile ? "100vh" : "100%",
          zIndex: 0,
          ...(isMobile ? { willChange: "transform" } : {}),
        }}
      >
        <Canvas
          camera={{ position: [0, 0, 5], fov: 50 }}
          style={{
            background: "#000000",
            width: "100%",
            height: "100%",
          }}
        >
          <color attach="background" args={["#3a3530"]} />

          <ambientLight intensity={2} />
          <directionalLight position={[0, 0, 5]} intensity={1} />

          <FacePortrait
            normalizedMouse={normalizedMouse}
            isMobile={isMobile}
            scrollProgressRef={scrollProgressRef}
          />

          <EffectComposer>
            <AsciiEffect
              style="standard"
              cellSize={10}
              invert={false}
              color={true}
              resolution={resolution}
              mousePos={glowPos}
              postfx={{
                scanlineIntensity: 0,
                scanlineCount: 200,
                targetFPS: 0,
                jitterIntensity: 0,
                jitterSpeed: 1,
                mouseGlowEnabled: true,
                mouseGlowRadius: 75,
                mouseGlowIntensity: 0.05,
                vignetteIntensity: 0.4,
                vignetteRadius: 0.0,
                colorPalette: 0,
                curvature: 0,
                aberrationStrength: 0,
                noiseIntensity: 0,
                noiseScale: 1,
                noiseSpeed: 1,
                waveAmplitude: 0,
                waveFrequency: 10,
                waveSpeed: 1,
                glitchIntensity: 0,
                glitchFrequency: 0,
                brightnessAdjust: 0,
                contrastAdjust: 1,
              }}
            />
          </EffectComposer>
        </Canvas>
      </div>
    </div>
  )
}
