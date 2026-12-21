import { SunTerminal } from "@/components/sun-terminal/sun-terminal"
import { cinzel, mono } from "./fonts"

export default function Home() {
  return <SunTerminal className={cinzel.variable} monoFamily={mono.style.fontFamily} cinzelFamily={cinzel.style.fontFamily} />
}
