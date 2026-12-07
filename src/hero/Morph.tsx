import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { clock, useReducedMotion } from '../kit'

// The transition from the reference video: when `k` changes, the tile floods
// with a rainbow dot-matrix from scattered points, the content swaps at the
// peak, the dots recede from the centre outward while the edges keep their
// glow longest, and the new text settles out of an RGB split.

const DURATION = 1250
const SWAP = 0.42
const CELL = 8
const CELLS = ['#0A1FCA', '#B7DCF7', '#9C74CF', '#5888CC']

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

export function Morph({ k, children, className, radius = 0, delay = 0 }: { k: string | number; children: ReactNode; className?: string; radius?: number; delay?: number }) {
  const reduced = useReducedMotion()
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(children)
  const [settling, setSettling] = useState(false)
  const latest = useRef(children)
  latest.current = children
  const prevK = useRef(k)

  // Children that change without a new key (a counter ticking) update in place.
  useLayoutEffect(() => { if (prevK.current === k) setShown(children) }, [children, k])

  useEffect(() => {
    if (prevK.current === k) return
    prevK.current = k
    if (reduced) { setShown(latest.current); return }
    const el = host.current, cv = canvas.current
    if (!el || !cv) { setShown(latest.current); return }
    const w = el.offsetWidth, h = el.offsetHeight
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = w * dpr; cv.height = h * dpr
    const g = cv.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL)
    const hueBase = (Number(String(k).length) * 47 + Math.random() * 360) % 360
    let swapped = false, raf = 0
    const start = clock.now() + delay
    const frame = () => {
      const t = (clock.now() - start) / DURATION
      if (t < 0) { raf = requestAnimationFrame(frame); return }
      g.clearRect(0, 0, w, h)
      // The old content dissolves into the dots before the swap, the new one out of them after.
      if (content.current) content.current.style.opacity = String(t < SWAP ? 1 - smooth(0.1, SWAP - 0.02, t) : smooth(SWAP + 0.02, 0.8, t))
      if (!swapped && t >= SWAP) { swapped = true; setShown(latest.current); setSettling(true) }
      if (t >= 1) { if (content.current) content.current.style.opacity = '1'; setSettling(false); return }
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const n = hash(x, y)
        const px = x / cols, py = y / rows
        // 0 at the edge, 1 at the centre
        const e = Math.min(px, 1 - px, py * (h / w) * 1.6, (1 - py) * (h / w) * 1.6) * 2
        const inA = smooth(n * 0.32, n * 0.32 + 0.18, t)
        const outA = smooth(0.42 + (1 - Math.min(1, e * 1.4)) * 0.4 + n * 0.12, 0.62 + (1 - Math.min(1, e * 1.4)) * 0.4 + n * 0.12, t)
        const a = inA * (1 - outA) * (0.55 + n * 0.45)
        if (a < 0.04) continue
        if (a < 0.35) continue
        // Whole square cells in the brand fields; one in a hundred comes up lime.
        g.fillStyle = n > 0.99 ? '#B5E62E' : CELLS[Math.floor(hash(y + hueBase, x) * CELLS.length)]!
        g.fillRect(x * CELL, y * CELL, CELL, CELL)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); g.clearRect(0, 0, w, h); if (content.current) content.current.style.opacity = '1'; if (!swapped) setShown(latest.current); setSettling(false) }
  }, [k, reduced, delay])

  return (
    <div ref={host} className={`morph ${className ?? ''}`} data-settling={settling || undefined} style={{ borderRadius: radius }}>
      <div ref={content} className="morph-content">{shown}</div>
      <canvas ref={canvas} className="morph-canvas" aria-hidden style={{ borderRadius: radius }} />
    </div>
  )
}
