import { useEffect, useMemo, useRef } from 'react'
import { wordmark, appIcon, mark, icon, pixelEdge, glyphArt, TONES, BRAND, type IconName, type Scene } from '../../shared/brand'
import { paintScene, sceneBuffer } from '../../shared/scene'
import { useReducedMotion } from '../kit'

// React wrappers over shared/brand.ts and shared/scene.ts, so the app draws the
// exact marks the emails, the public pages and the brand canvas use.

type Svg = { svg: string; className?: string; style?: React.CSSProperties }
const Raw = ({ svg, className, style }: Svg) => <span className={`svg ${className ?? ''}`} style={style} dangerouslySetInnerHTML={{ __html: svg }} />

export function Wordmark({ color, markColor, className, title }: { color?: string; markColor?: string; className?: string; title?: string }) {
  const svg = useMemo(() => wordmark({ color, markColor, title }), [color, markColor, title])
  return <Raw svg={svg} className={`wordmark ${className ?? ''}`} />
}

export function Mark({ color, loose, className }: { color?: string; loose?: string; className?: string }) {
  const svg = useMemo(() => mark({ color, loose }), [color, loose])
  return <Raw svg={svg} className={`mark ${className ?? ''}`} />
}

export function AppIcon({ className, bg, color, radius = 22 }: { className?: string; bg?: string; color?: string; radius?: number }) {
  const svg = useMemo(() => appIcon({ bg, color, radius }), [bg, color, radius])
  return <Raw svg={svg} className={`appicon ${className ?? ''}`} />
}

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  const svg = useMemo(() => icon(name, { size }), [name, size])
  return <Raw svg={svg} className={`icon ${className ?? ''}`} />
}

// The edge where a colour field crumbles into the page. side="top": the field is below.
export function PixelEdge({ color = BRAND.sky, side = 'top', seed = 7, cols = 24, rows = 3, className }: { color?: string; side?: 'top' | 'bottom'; seed?: number; cols?: number; rows?: number; className?: string }) {
  const svg = useMemo(() => pixelEdge({ color, side, seed, cols, rows }), [color, side, seed, cols, rows])
  return <Raw svg={svg} className={`pixel-edge ${className ?? ''}`} />
}

const TONE_SETS = {
  violet: [TONES.violet, TONES.ink, { field: BRAND.lime, pale: '#E7F6BE', glyph: BRAND.ink }],
  sky: [TONES.sky, TONES.ink, TONES.cobalt],
  garden: [TONES.ink, TONES.violet, { field: BRAND.lime, pale: '#E7F6BE', glyph: BRAND.ink }],
  onColor: [{ field: BRAND.paper, pale: 'rgba(255,255,255,.38)', glyph: BRAND.ink }, TONES.ink, { field: BRAND.lime, pale: '#E7F6BE', glyph: BRAND.ink }],
} as const

export function GlyphArt({ scene, tone = 'violet', cols = 30, rows = 24, className, title }: { scene: Scene; tone?: keyof typeof TONE_SETS; cols?: number; rows?: number; className?: string; title?: string }) {
  const svg = useMemo(() => glyphArt(scene, { cols, rows, tones: TONE_SETS[tone] as never, title }), [scene, tone, cols, rows, title])
  return <Raw svg={svg} className={`glyph-art ${className ?? ''}`} />
}

// The pixel garden: painted into a small buffer, scaled up with crisp pixels.
// Clouds drift and birds cross at about 6 frames a second; still when motion is reduced
// or the band is off screen.
export function Garden({ className, rows = 150, card = true }: { className?: string; rows?: number; card?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    let t = 3, raf = 0, last = 0, visible = true
    const draw = () => {
      const b = sceneBuffer(cv.clientWidth / Math.max(1, cv.clientHeight), rows)
      if (cv.width !== b.width || cv.height !== b.height) { cv.width = b.width; cv.height = b.height }
      const g = cv.getContext('2d')!, im = g.createImageData(b.width, b.height)
      paintScene(im, t, { card }); g.putImageData(im, 0, 0)
    }
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (reduced || !visible || now - last < 160) return
      last = now; t += 0.16; draw()
    }
    const ro = new ResizeObserver(draw); ro.observe(cv)
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting }); io.observe(cv)
    draw(); raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [reduced, rows, card])
  return <canvas ref={ref} className={`garden ${className ?? ''}`} role="img" aria-label="Pixel garden: cypresses and a column under drifting clouds, a business card standing on a stone plinth" />
}
