// knowme brand marks as SVG strings: the pixel "k" mark, the wordmark, the app
// icon, the pixel icon set, the dissolving pixel edge and the glyph-dither
// illustrations. Pure strings, no imports, so the app, the worker (public pages,
// emails, OG image) and the brand canvas draw the same things.
// Canvas: taste/knowme/index.html. The painted pixel landscape is shared/scene.ts.

export const BRAND = {
  paper: '#FFFFFF', // page and poster ground
  ground: '#F2F2F0', // the grey around paper: app background, wells
  cream: '#F4F3E8', // stamp paper: cards, notes, quotes
  ink: '#111111', // type, primary buttons
  inkSoft: '#686868', // body copy, captions
  line: '#E3E3DF', // hairlines
  sky: '#B7DCF7', // the field colour: pixel edges, bands, hero
  skyPale: '#DCEEFB', // glyph cells inside sky art
  blue: '#5888CC', // second field colour
  cobalt: '#0A1FCA', // the brand colour: mark, links, focus, one loud field per page
  violet: '#9C74CF', // alternate field
  violetPale: '#DCCBF2', // glyph cells inside violet art
  lime: '#B5E62E', // a single accent pixel, never a field
} as const

type Opts = { color?: string; title?: string; className?: string }
const a11y = (o: Opts, fallback?: string) => {
  const t = o.title ?? fallback
  return (o.className ? ` class="${o.className}"` : '') + (t ? ` role="img" aria-label="${t}"` : ' aria-hidden="true"')
}

// A bitmap is rows of '#' and '.', drawn as flush square cells: no gaps, no radius.
export function cells(rows: readonly string[], x0 = 0, y0 = 0, size = 1): string {
  let d = ''
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      if (r[x] !== '#') continue
      let run = 1
      while (r[x + run] === '#') run++
      d += `M${x0 + x * size} ${y0 + y * size}h${run * size}v${size}h${-run * size}Z`
      x += run - 1
    }
  })
  return d
}

// ---------- The mark: a "k" on a 5 x 5 grid, plus one cell that has come loose.

export const K = ['#...#', '#..#.', '###..', '#..#.', '#...#'] as const

export function mark(o: Opts & { loose?: string } = {}): string {
  const c = o.color ?? BRAND.cobalt
  return `<svg viewBox="0 0 6 5" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"${a11y(o, 'knowme')}><path d="${cells(K)}" fill="${c}"/>${o.loose === 'none' ? '' : `<rect x="5" y="0" width="1" height="1" fill="${o.loose ?? c}"/>`}</svg>`
}

// The wordmark: the mark, then "knowme" in Inter Tight 500, tracked in tight.
// textLength pins the width, so the lockup keeps its proportions whatever font loads.
export function wordmark(o: Opts & { markColor?: string } = {}): string {
  const c = o.color ?? BRAND.ink
  const m = o.markColor ?? BRAND.cobalt
  return `<svg viewBox="0 0 236 40" xmlns="http://www.w3.org/2000/svg" overflow="visible"${a11y(o, 'knowme')}>` +
    `<path d="${cells(K, 0, 0, 7.2)}" fill="${m}" shape-rendering="crispEdges"/>` +
    `<text x="50" y="36" fill="${c}" font-family="'Inter Tight','Inter','Helvetica Neue',Arial,sans-serif" font-weight="500" font-size="50" letter-spacing="-2.4" textLength="186" lengthAdjust="spacingAndGlyphs">knowme</text></svg>`
}

// App icon: cobalt square, paper "k", the loose cell in sky.
export function appIcon(o: Opts & { bg?: string; radius?: number } = {}): string {
  const c = o.color ?? BRAND.paper
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"${a11y(o, 'knowme')}>` +
    `<rect width="100" height="100" rx="${o.radius ?? 0}" fill="${o.bg ?? BRAND.cobalt}"/>` +
    `<path d="${cells(K, 22, 25, 10)}" fill="${c}"/><rect x="72" y="25" width="10" height="10" fill="${BRAND.sky}"/></svg>`
}

// ---------- Pixel icons: 9 x 9 bitmaps. Draw at multiples of 9 (18, 27, 36) so cells stay whole.

const ICON_ROWS = {
  card: ['.........', '#########', '#.......#', '#.###.#.#', '#.......#', '#.#####.#', '#.......#', '#########', '.........'],
  qr: ['###.#.###', '#.#...#.#', '###.#.###', '....#....', '#.#.###.#', '.........', '###.#.#.#', '#.#..#...', '###.#.###'],
  wallet: ['.........', '..#####..', '.#.....#.', '#########', '#.......#', '#....####', '#....#.##', '#....####', '#########'],
  contact: ['...###...', '..#####..', '..#####..', '...###...', '.........', '.#######.', '#########', '#########', '.........'],
  share: ['....#....', '...###...', '..#.#.#..', '....#....', '#...#...#', '#.......#', '#.......#', '#########', '.........'],
  eye: ['.........', '..#####..', '.#.....#.', '#..###..#', '#..###..#', '.#.....#.', '..#####..', '.........', '.........'],
  mail: ['.........', '#########', '##.....##', '#.#...#.#', '#..#.#..#', '#...#...#', '#.......#', '#########', '.........'],
  week: ['.#.....#.', '#########', '#.......#', '#########', '#.......#', '#.....#.#', '#.#..#..#', '#..##...#', '#########'],
  link: ['.........', '.####....', '.#..#....', '.#..####.', '.####..#.', '....#..#.', '....####.', '.........', '.........'],
  spark: ['.........', '....#....', '....#....', '...###...', '#########', '...###...', '....#....', '....#....', '.........'],
  phone: ['.#######.', '.#.....#.', '.#.....#.', '.#.....#.', '.#.....#.', '.#.....#.', '.#######.', '.###.###.', '.#######.'],
  globe: ['..#####..', '.#..#..#.', '#..#.#..#', '#########', '#..#.#..#', '#########', '#..#.#..#', '.#..#..#.', '..#####..'],
  arrow: ['.........', '.....#...', '......#..', '.......#.', '#########', '.......#.', '......#..', '.....#...', '.........'],
} as const
export type IconName = keyof typeof ICON_ROWS
export const ICONS = Object.keys(ICON_ROWS) as IconName[]

export function icon(name: IconName, o: { size?: number; title?: string; className?: string } = {}): string {
  const s = o.size ?? 18
  return `<svg viewBox="0 0 9 9" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"${a11y(o)}><path d="${cells(ICON_ROWS[name])}" fill="currentColor"/></svg>`
}

// ---------- The pixel edge: a colour field that dissolves into paper over a few rows of cells.
// One cell is 1/cols of the width. side 'top' means the field lies below the edge.

const rand = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

export function pixelEdge(o: { cols?: number; rows?: number; color?: string; seed?: number; side?: 'top' | 'bottom'; className?: string } = {}): string {
  const cols = o.cols ?? 24, rows = o.rows ?? 3, r = rand(o.seed ?? 7)
  // Row by row away from the field, fewer cells survive: the field crumbles into loose squares.
  const keep = Array.from({ length: rows }, (_, k) => [0.82, 0.42, 0.16, 0.06][k] ?? 0.04)
  const grid: boolean[][] = Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, () => r() < keep[rows - 1 - y]!))
  const bitmap = (o.side === 'bottom' ? [...grid].reverse() : grid).map(row => row.map(b => (b ? '#' : '.')).join(''))
  return `<svg viewBox="0 0 ${cols} ${rows}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" shape-rendering="crispEdges"${a11y({ className: o.className })}><path d="${cells(bitmap)}" fill="${o.color ?? BRAND.sky}"/></svg>`
}

// ---------- Glyph-dither art: a drawing sampled onto a grid; every cell is a square,
// and how dense the drawing is there picks the glyph inside it.

export type Scene = 'bloom' | 'card' | 'cypress'
export const SCENES: Scene[] = ['bloom', 'card', 'cypress']
type Tone = { field: string; pale: string; glyph: string }
export const TONES: Record<'violet' | 'sky' | 'cobalt' | 'ink', Tone> = {
  violet: { field: BRAND.violet, pale: BRAND.violetPale, glyph: BRAND.ink },
  sky: { field: BRAND.blue, pale: BRAND.skyPale, glyph: BRAND.cobalt },
  cobalt: { field: BRAND.cobalt, pale: '#C9D0F7', glyph: BRAND.paper },
  ink: { field: BRAND.ink, pale: BRAND.line, glyph: BRAND.ink },
}

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const ell = (u: number, v: number, cx: number, cy: number, rx: number, ry: number, ang = 0) => {
  const c = Math.cos(ang), s = Math.sin(ang), dx = u - cx, dy = v - cy
  const x = (dx * c + dy * s) / rx, y = (-dx * s + dy * c) / ry
  return Math.sqrt(x * x + y * y)
}
const box = (u: number, v: number, cx: number, cy: number, hw: number, hh: number, ang = 0) => {
  const c = Math.cos(ang), s = Math.sin(ang), dx = u - cx, dy = v - cy
  return Math.max(Math.abs(dx * c + dy * s) / hw, Math.abs(-dx * s + dy * c) / hh)
}

// Each scene answers, for a point in 0..1 space: how dense, and in which tone (0 main, 1 second, 2 accent).
const DRAW: Record<Scene, (u: number, v: number) => [number, number]> = {
  bloom: (u, v) => {
    const cx = 0.5, cy = 0.4
    if (ell(u, v, cx, cy, 0.07, 0.07) < 1) return [0.95, 2]
    let best = 9
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2
      best = Math.min(best, ell(u, v, cx + Math.cos(a) * 0.17, cy + Math.sin(a) * 0.17, 0.17, 0.11, a))
    }
    if (best < 1) return [0.35 + 0.6 * (1 - best), 0]
    const stem = Math.abs(u - (0.5 + Math.sin(v * 7) * 0.02))
    if (v > 0.5 && v < 0.98 && stem < 0.014) return [0.9, 1]
    const leaf = Math.min(ell(u, v, 0.38, 0.78, 0.13, 0.045, -0.5), ell(u, v, 0.63, 0.7, 0.13, 0.045, 0.55))
    if (leaf < 1) return [0.3 + 0.5 * (1 - leaf), 1]
    return [0, 0]
  },
  card: (u, v) => {
    const d = box(u, v, 0.5, 0.48, 0.38, 0.24, -0.2)
    if (d > 1) return [0, 0]
    const c = Math.cos(0.2), s = Math.sin(0.2), x = (u - 0.5) * c - (v - 0.48) * s, y = (u - 0.5) * s + (v - 0.48) * c
    if (x > 0.12 && x < 0.32 && y > -0.08 && y < 0.14) return [hash(Math.round(x * 60), Math.round(y * 60)) > 0.45 ? 0.95 : 0.2, 2] // the QR
    if (x > -0.3 && x < 0.02 && Math.abs(y + 0.1) < 0.025) return [0.85, 1] // the name
    if (x > -0.3 && x < -0.08 && Math.abs(y - 0.02) < 0.018) return [0.6, 1] // the title
    if (d > 0.9) return [0.75, 0]
    return [0.28 + 0.25 * (y + 0.24) / 0.48, 0]
  },
  cypress: (u, v) => {
    const trees: [number, number, number][] = [[0.24, 0.1, 0.09], [0.38, 0.22, 0.07], [0.8, 0.16, 0.08]]
    for (const [x, top, w] of trees) {
      const t = (v - top) / (0.88 - top)
      if (t > 0 && t < 1 && Math.abs(u - x) < w * Math.sin(Math.PI * Math.pow(t, 0.7))) return [0.4 + 0.55 * (u < x ? 1 : 0.5) * (1 - t * 0.4), 1]
    }
    if (u > 0.53 && u < 0.67 && v > 0.3 && v < 0.88) { // the column
      if (v < 0.36 || v > 0.84) return [0.9, 0]
      return [Math.floor((u - 0.53) / 0.028) % 2 ? 0.7 : 0.35, 0]
    }
    if (v > 0.88 && v < 0.95) return [0.5 + hash(u * 40, v * 40) * 0.3, 2]
    if (ell(u, v, 0.15, 0.2, 0.06, 0.06) < 1) return [0.9, 2] // the sun
    return [0, 0]
  },
}

export function glyphArt(scene: Scene, o: { cols?: number; rows?: number; tones?: [Tone, Tone, Tone]; ground?: string; title?: string; className?: string } = {}): string {
  const cols = o.cols ?? 40, rows = o.rows ?? 30
  const tones = o.tones ?? [TONES.violet, TONES.ink, { field: BRAND.lime, pale: '#E7F6BE', glyph: BRAND.ink }]
  let out = ''
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const u = (i + 0.5) / cols, v = (j + 0.5) / rows
    const [d0, k] = DRAW[scene](u, v)
    const n = hash(i, j)
    const d = d0 > 0 ? Math.min(1, d0 + (n - 0.5) * 0.25) : 0
    const t = tones[k]!, x = i, y = j
    if (d <= 0.08) {
      // The empty ground carries a sparse field of dots and the odd cross, like a margin note.
      if (n > 0.985) out += `<path d="M${x + 0.3} ${y + 0.3}l.4 .4m0-.4l-.4 .4" stroke="${BRAND.ink}" stroke-width=".09"/>`
      else if (n > 0.955 && (i + j) % 2) out += `<rect x="${x + 0.42}" y="${y + 0.42}" width=".16" height=".16" fill="${BRAND.ink}"/>`
      continue
    }
    if (d < 0.3) out += `<rect x="${x + 0.36}" y="${y + 0.36}" width=".28" height=".28" fill="${t.field}"/>`
    else if (d < 0.5) out += `<rect x="${x + 0.06}" y="${y + 0.06}" width=".88" height=".88" fill="${t.pale}"/><path d="M${x + 0.3} ${y + 0.3}l.4 .4m0-.4l-.4 .4" stroke="${t.glyph}" stroke-width=".11"/>`
    else if (d < 0.75) out += `<rect x="${x + 0.06}" y="${y + 0.06}" width=".88" height=".88" fill="${t.pale}"/><rect x="${x + 0.28}" y="${y + 0.28}" width=".44" height=".44" fill="none" stroke="${t.glyph}" stroke-width=".1"/>`
    else out += `<rect x="${x + 0.03}" y="${y + 0.03}" width=".94" height=".94" fill="${t.field}"/><circle cx="${x + 0.5}" cy="${y + 0.5}" r=".2" fill="none" stroke="${t.glyph}" stroke-width=".11"/>`
  }
  return `<svg viewBox="0 0 ${cols} ${rows}" xmlns="http://www.w3.org/2000/svg"${a11y({ title: o.title, className: o.className })}>${o.ground ? `<rect width="${cols}" height="${rows}" fill="${o.ground}"/>` : ''}${out}</svg>`
}
