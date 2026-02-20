"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { EffectComposer } from "@react-three/postprocessing"
import { useTexture } from "@react-three/drei"
import { Vector2, Mesh, MathUtils } from "three"
import { AsciiEffect } from "./ascii-effect"
import { Terminal } from "./terminal"

function FacePortrait({ normalizedMouse, isMobile, scrollProgress }: { normalizedMouse: Vector2; isMobile: boolean; scrollProgress: number }) {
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
      targetX = 0.08 + scrollProgress * 0.3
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
  const [mousePos, setMousePos] = useState(new Vector2(0, 0))
  const [normalizedMouse, setNormalizedMouse] = useState(new Vector2(0, 0))
  const [resolution, setResolution] = useState(new Vector2(1920, 1080))
  const [isMobile, setIsMobile] = useState(false)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [scrollY, setScrollY] = useState(0)

  // Detect mobile mode at 1000px breakpoint
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 1000)
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  // Track scroll progress on mobile
  useEffect(() => {
    if (!isMobile) return
    const handleScroll = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      if (maxScroll > 0) {
        setScrollProgress(window.scrollY / maxScroll)
      }
      setScrollY(window.scrollY)
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [isMobile])

  useEffect(() => {
    if (isMobile) return // Mouse tracking not needed on mobile

    const handleMouseMove = (e: MouseEvent) => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        const x = e.clientX - rect.left
        const y = rect.height - (e.clientY - rect.top)
        setMousePos(new Vector2(x, y))

        // Normalized -1 to 1 range for rotation
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
        setNormalizedMouse(new Vector2(nx, ny))
      }
    }

    const container = containerRef.current
    if (container) {
      container.addEventListener("mousemove", handleMouseMove)
      return () => container.removeEventListener("mousemove", handleMouseMove)
    }
  }, [isMobile])

  // Track resolution
  useEffect(() => {
    const container = containerRef.current
    if (container) {
      const rect = container.getBoundingClientRect()
      setResolution(new Vector2(rect.width, rect.height))

      const handleResize = () => {
        const rect = container.getBoundingClientRect()
        setResolution(new Vector2(rect.width, rect.height))
      }
      window.addEventListener("resize", handleResize)
      return () => window.removeEventListener("resize", handleResize)
    }
  }, [])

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
        setMousePos(new Vector2(orbX, rect.height - containerYFromTop))
      }

      if (textRef.current) {
        const textRect = textRef.current.getBoundingClientRect()
        setTextRelMouse({ x: orbX - textRect.left, y: orbYFromTop - textRect.top })
      }

      animId = requestAnimationFrame(animate)
    }

    animId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animId)
  }, [isMobile])

  const textRef = useRef<HTMLHeadingElement>(null)
  const [textRelMouse, setTextRelMouse] = useState({ x: -9999, y: -9999 })

  // Track mouse relative to text element (desktop only; mobile uses orbital animation)
  useEffect(() => {
    if (isMobile) return

    const updateTextMouse = (e: MouseEvent) => {
      if (textRef.current) {
        const rect = textRef.current.getBoundingClientRect()
        setTextRelMouse({ x: e.clientX - rect.left, y: e.clientY - rect.top })
      }
    }
    window.addEventListener("mousemove", updateTextMouse)
    return () => window.removeEventListener("mousemove", updateTextMouse)
  }, [isMobile])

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

  const brianStyle: React.CSSProperties = {
    ...baseStyle,
    backgroundImage: `radial-gradient(circle 250px at ${textRelMouse.x}px ${textRelMouse.y}px, #F5E6D0, #CDB297 35%, #8B7355 70%)`,
  }

  const onlineStyle: React.CSSProperties = {
    ...baseStyle,
    backgroundImage: `radial-gradient(circle 250px at ${textRelMouse.x}px ${textRelMouse.y}px, #CDB297, #9A8468 35%, #6B5D4A 70%)`,
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: isMobile ? "170vh" : "100vh",
        position: "relative",
        background: isMobile
          ? "radial-gradient(circle 1.2px at 3px 3px, rgba(74, 61, 46, 0.3) 0px, transparent 1.2px)"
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
      <Canvas
        camera={{ position: [0, 0, 5], fov: 50 }}
        style={{
          background: "#000000",
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: isMobile ? "100vh" : "100%",
          ...(isMobile ? {
            position: "fixed" as const,
            top: 0,
            transform: `translateY(${-scrollY * 0.7}px)`,
            willChange: "transform",
          } : {}),
        }}
      >
        <color attach="background" args={["#4a3d2e"]} />

        <ambientLight intensity={2} />
        <directionalLight position={[0, 0, 5]} intensity={1} />

        <FacePortrait normalizedMouse={normalizedMouse} isMobile={isMobile} scrollProgress={scrollProgress} />

        <EffectComposer>
          <AsciiEffect
            style="standard"
            cellSize={10}
            invert={false}
            color={true}
            resolution={resolution}
            mousePos={mousePos}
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
  )
}
