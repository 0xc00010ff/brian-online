// The reading list, shared by /reading and the terminal's `books` command.

// Each book takes an optional `note` — your handwritten line about it.
// Empty notes render nothing.
export type Book = {
  title: string
  subtitle?: string
  author: string
  tag: string
  note?: string
}

export const BOOKS: Book[] = [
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
