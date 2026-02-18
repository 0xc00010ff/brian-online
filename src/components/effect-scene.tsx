"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { EffectComposer } from "@react-three/postprocessing"
import { useTexture } from "@react-three/drei"
import { Vector2, Mesh, MathUtils } from "three"
import { AsciiEffect } from "./ascii-effect"

function FacePortrait({ normalizedMouse }: { normalizedMouse: Vector2 }) {
  const meshRef = useRef<Mesh>(null)
  const texture = useTexture("/face.png")
  const { viewport } = useThree()

  // Smoothed rotation targets
  const smoothed = useRef({ x: 0, y: 0 })

  useFrame(() => {
    if (!meshRef.current) return

    // Target rotation based on mouse (-1 to 1 range)
    const targetY = normalizedMouse.x * 0.3
    const targetX = -normalizedMouse.y * 0.15

    // Smooth interpolation
    smoothed.current.x = MathUtils.lerp(smoothed.current.x, targetX, 0.05)
    smoothed.current.y = MathUtils.lerp(smoothed.current.y, targetY, 0.05)

    meshRef.current.rotation.x = smoothed.current.x
    meshRef.current.rotation.y = smoothed.current.y
  })

  // Scale plane to fill viewport while maintaining image aspect ratio
  const img = texture.image as HTMLImageElement | undefined
  const aspect = img ? img.width / img.height : 1
  const planeHeight = viewport.height * 0.85
  const planeWidth = planeHeight * aspect

  return (
    <mesh ref={meshRef}>
      <planeGeometry args={[planeWidth, planeHeight]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  )
}

export function EffectScene() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [mousePos, setMousePos] = useState(new Vector2(0, 0))
  const [normalizedMouse, setNormalizedMouse] = useState(new Vector2(0, 0))
  const [resolution, setResolution] = useState(new Vector2(1920, 1080))

  useEffect(() => {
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

      const rect = container.getBoundingClientRect()
      setResolution(new Vector2(rect.width, rect.height))

      const handleResize = () => {
        const rect = container.getBoundingClientRect()
        setResolution(new Vector2(rect.width, rect.height))
      }
      window.addEventListener("resize", handleResize)

      return () => {
        container.removeEventListener("mousemove", handleMouseMove)
        window.removeEventListener("resize", handleResize)
      }
    }
  }, [])

  return (
    <div ref={containerRef} style={{ width: "100%", height: "100vh" }}>
      <Canvas
        camera={{ position: [0, 0, 5], fov: 50 }}
        style={{ background: "#000000" }}
      >
        <color attach="background" args={["#000000"]} />

        <FacePortrait normalizedMouse={normalizedMouse} />

        <EffectComposer>
          <AsciiEffect
            style="standard"
            cellSize={13}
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
              mouseGlowEnabled: false,
              mouseGlowRadius: 200,
              mouseGlowIntensity: 1.5,
              vignetteIntensity: 0,
              vignetteRadius: 0.8,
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
