// Text measurement for the card renderer. SVG text never wraps, shrinks or clips itself, so the
// renderer lays every line out by its real width, from advances measured in Chrome
// (shared/metrics.ts), and nothing runs into the QR or off the card.
import { ADVANCE, CHARS } from './metrics'

export type Face = keyof typeof ADVANCE
const INDEX = new Map<string, number>([...CHARS].map((c, i) => [c, i]))
// Measured advances ignore kerning and the browser's rounding: keep a little in hand.
const SAFE = 0.97

/** Width of `s` at `size`, with `lsEm` of letter-spacing per character (in em). Characters outside
 *  the table (CJK, emoji) count as a full em, so an unknown string errs towards fitting. */
export function measure(s: string, face: Face, size: number, lsEm = 0) {
  const adv = ADVANCE[face]
  let em = 0, n = 0
  for (const ch of s) { const i = INDEX.get(ch); em += i === undefined ? 1000 : adv[i]!; n++ }
  return (em / 1000 + lsEm * n) * size
}

/** `s`, cut with an ellipsis until it fits `maxW` at `size`. */
export function clamp(s: string, face: Face, size: number, maxW: number, lsEm = 0) {
  const room = maxW * SAFE
  if (measure(s, face, size, lsEm) <= room) return s
  const chars = [...s]
  while (chars.length > 1 && measure(chars.join('').trimEnd() + '…', face, size, lsEm) > room) chars.pop()
  return chars.join('').trimEnd() + '…'
}

export type Line = { text: string; size: number; cut: boolean }

/** One line at the largest size from `max` down to `min` that fits `maxW`; at `min`, cut to fit. */
export function fitLine(s: string, face: Face, maxW: number, max: number, min: number, lsEm = 0): Line {
  const size = Math.min(max, (maxW * SAFE) / Math.max(1e-6, measure(s, face, 1, lsEm)))
  if (size >= min) return { text: s, size, cut: false }
  const text = clamp(s, face, min, maxW, lsEm)
  return { text, size: min, cut: text !== s }
}

/** A name: one line if it fits at `oneMin` or larger; else two lines, broken at the space that
 *  lets them be largest (up to `twoMax`), if that reaches `min`; else one line at `min`, cut. */
export function fitName(s: string, face: Face, maxW: number, o: { max: number; oneMin: number; twoMax: number; min: number; lsEm?: number }) {
  const ls = o.lsEm ?? 0
  const one = fitLine(s, face, maxW, o.max, o.oneMin, ls)
  if (!one.cut && one.size >= o.oneMin) return { lines: [one.text], size: one.size }
  const words = s.split(/\s+/).filter(Boolean)
  let best: { lines: string[]; size: number } | null = null
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ')
    const size = Math.min(o.twoMax, (maxW * SAFE) / Math.max(measure(a, face, 1, ls), measure(b, face, 1, ls)))
    if (!best || size > best.size) best = { lines: [a, b], size }
  }
  if (best && best.size >= o.min) return best
  const cut = fitLine(s, face, maxW, o.min, o.min, ls)
  return { lines: [cut.text], size: cut.size }
}
