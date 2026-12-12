// The card model and its renderer. One pure function turns a card into an SVG
// string, so the browser editor, the public page, the /card.svg endpoint and
// agents all draw the exact same thing.
//
// Four designs. Classic: white paper, a colour field crumbling along the top, the QR at the left.
// Field and Ticket: a long horizontal card held out for the two or three seconds a scan takes, so
// the QR leads, large, ink on white, at the right. Portrait: the same idea shaped like a Wallet pass.
// Every line is laid out by its measured width (shared/measure.ts), so text shrinks, breaks or
// gives way before it can touch the code. Canvas: taste/wallet-pass/index.html.
import qrcode from 'qrcode-generator'
import { BRAND, cells, edgeBitmap, iconPath, markPath, type IconName } from './brand'
import { clamp, fitLine, fitName, measure, type Face } from './measure'

export type CardContent = {
  name: string
  title?: string
  company?: string
  bio?: string
  email?: string
  phone?: string
  website?: string
  location?: string
  handle?: string
  tagline?: string
  links?: { label: string; url: string }[]
}

/** Field colours: the colour, the ink on it, its field labels (a tint, never grey), soft text and a chip. */
export const ACCENTS = {
  cobalt: { label: 'Cobalt', field: BRAND.cobalt, on: BRAND.paper, tint: BRAND.sky, soft: 'rgba(255,255,255,.78)', chip: 'rgba(255,255,255,.92)', chipInk: BRAND.cobalt },
  sky: { label: 'Sky', field: BRAND.sky, on: BRAND.ink, tint: '#36597C', soft: 'rgba(17,17,17,.7)', chip: 'rgba(255,255,255,.72)', chipInk: '#1E3E5E' },
  violet: { label: 'Violet', field: BRAND.violet, on: BRAND.ink, tint: '#3E2466', soft: 'rgba(17,17,17,.72)', chip: 'rgba(255,255,255,.7)', chipInk: '#3E2466' },
} as const
export type AccentId = keyof typeof ACCENTS
export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[]

/** The designs, each with its own proportions (viewBox width and height). */
export const LAYOUTS = {
  classic: { label: 'Classic', note: 'White paper, a colour edge', w: 1050, h: 600 },
  field: { label: 'Field', note: 'Long, one colour', w: 1200, h: 480 },
  ticket: { label: 'Ticket', note: 'Long, a stub for the code', w: 1200, h: 480 },
  portrait: { label: 'Portrait', note: 'Tall, like a Wallet pass', w: 640, h: 900 },
} as const
export type LayoutId = keyof typeof LAYOUTS
export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[]
export const cardSize = (layout: LayoutId) => LAYOUTS[layout] ?? LAYOUTS.classic

export type Design = { layout: LayoutId; accent: AccentId; showQr: boolean }
// Cards saved before there was a choice of design have no layout: they stay Classic.
export const DEFAULT_DESIGN: Design = { layout: 'classic', accent: 'cobalt', showQr: true }

// ---------- helpers ----------

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const bareUrl = (u?: string) => (u ?? '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '')

// A stable number from a string: scopes a card's SVG ids when the caller gives none.
const seedOf = (s: string) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7)

const SERIF = "'Newsreader', Georgia, 'Times New Roman', serif"
const TIGHT = "'Inter Tight', 'Helvetica Neue', Arial, sans-serif"
const BODY = "'Inter', 'Helvetica Neue', Arial, sans-serif"

type T = { x: number; y: number; size: number; text: string; fill: string; family: string; weight: number; anchor?: 'start' | 'middle' | 'end'; ls?: number; upper?: boolean }
const text = (o: T) =>
  `<text x="${o.x.toFixed(1)}" y="${o.y.toFixed(1)}" font-size="${o.size.toFixed(1)}" fill="${o.fill}" font-family="${esc(o.family)}" font-weight="${o.weight}"` +
  `${o.anchor && o.anchor !== 'start' ? ` text-anchor="${o.anchor}"` : ''}${o.ls ? ` letter-spacing="${o.ls.toFixed(2)}"` : ''}>${esc(o.upper ? o.text.toUpperCase() : o.text)}</text>`

// ---------- QR ----------

export function qrMatrix(data: string): boolean[][] {
  const qr = qrcode(0, 'M')
  qr.addData(data)
  qr.make()
  const n = qr.getModuleCount()
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)))
}

/** A QR as an SVG <g> at x,y with the given outer size, quiet zone included in `pad` (modules). */
export function qrGroup(data: string, x: number, y: number, size: number, fill: string, bg?: string, pad = 0) {
  const m = qrMatrix(data)
  const n = m.length + pad * 2
  const s = size / n
  let p = ''
  m.forEach((row, r) => {
    let c = 0
    while (c < row.length) {
      if (!row[c]) { c++; continue }
      let run = 1
      while (c + run < row.length && row[c + run]) run++
      p += `M${((c + pad) * s).toFixed(2)} ${((r + pad) * s).toFixed(2)}h${(run * s).toFixed(2)}v${s.toFixed(2)}h${(-run * s).toFixed(2)}z`
      c += run
    }
  })
  const back = bg ? `<rect width="${size}" height="${size}" fill="${bg}" rx="${s * 1.5}"/>` : ''
  return `<g transform="translate(${x} ${y})" shape-rendering="crispEdges">${back}<path d="${p}" fill="${fill}"/></g>`
}

export function qrSvg(data: string, fill = '#111', bg = '#fff') {
  const size = 512
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${qrGroup(data, 0, 0, size, fill, bg, 3)}</svg>`
}

// ---------- type, by measured face ----------

const FACES: Record<Face, [string, number]> = {
  serif300: [SERIF, 300], tight400: [TIGHT, 400], tight500: [TIGHT, 500], body400: [BODY, 400], body500: [BODY, 500],
}
/** A line of text in a measured face; `lsEm` is letter-spacing in em, as `measure` takes it. */
const line = (x: number, y: number, face: Face, size: number, s: string, fill: string, o: { anchor?: 'middle' | 'end'; lsEm?: number; upper?: boolean } = {}) =>
  text({ x, y, size, text: s, fill, family: FACES[face][0], weight: FACES[face][1], anchor: o.anchor, ls: (o.lsEm ?? 0) * size, upper: o.upper })

const LABEL_LS = 0.06 // caps labels: Inter 500 at +0.06em
const label = (x: number, y: number, s: string, fill: string, size = 16, anchor?: 'end') =>
  line(x, y, 'body500', size, s, fill, { anchor, lsEm: LABEL_LS, upper: true })
const labelW = (s: string, size = 16) => measure(s.toUpperCase(), 'body500', size, LABEL_LS)

type Item = [string, string]
/** How to reach you, most useful first: what the contact rows show, and what gives way first. */
function reach(c: CardContent, order: ('email' | 'phone' | 'website' | 'location')[]): Item[] {
  const v: Record<string, [string, string | undefined]> = { email: ['Email', c.email], phone: ['Phone', c.phone], website: ['Website', bareUrl(c.website)], location: ['Based in', c.location] }
  return order.map(k => v[k]!).filter((i): i is Item => !!i[1])
}

/** The name (one or two lines) and the role under it, laid out to fit `maxW` and to end above
 *  `bottom`; placed at `top`, or centred between `top` and `bottom`. Returns where it ends. */
function nameStack(c: CardContent, x: number, top: number, bottom: number, maxW: number, ink: string, soft: string,
  o: { max: number; oneMin: number; twoMax: number; min: number; role: number; center?: boolean; roleText?: string }): { svg: string; bottom: number } {
  const role = o.roleText ?? [c.title, c.company || c.tagline].filter(Boolean).join(' · ')
  for (let max = o.max; ; max -= 4) {
    const n = fitName(c.name, 'serif300', maxW, { max, oneMin: Math.min(o.oneMin, max), twoMax: Math.min(o.twoMax, max), min: o.min, lsEm: -0.02 })
    const r = role ? fitLine(role, 'tight400', maxW, Math.min(o.role, n.size * 0.42), 18, -0.01) : null
    const lead = n.size * 1.02 // baseline to baseline inside a two-line name
    const cap = n.size * 0.7 // cap top to first baseline
    const gap = r ? n.size * 0.3 + r.size * 1.1 : 0 // clears the name's descenders and the role's ascenders
    const h = cap + (n.lines.length - 1) * lead + gap + (r ? r.size * 0.25 : n.size * 0.22)
    if (top + h <= bottom || max <= o.min) {
      const y0 = (o.center ? top + Math.max(0, (bottom - top - h) / 2) : top) + cap
      const out = n.lines.map((s, i) => line(x, y0 + i * lead, 'serif300', n.size, s, ink, { lsEm: -0.02 }))
      if (r) out.push(line(x, y0 + (n.lines.length - 1) * lead + gap, 'tight400', r.size, r.text, soft, { lsEm: -0.01 }))
      return { svg: out.join(''), bottom: y0 - cap + h }
    }
  }
}

/** Label-over-value columns across x0..x1, spaced to fill it. When they do not fit even at the
 *  smallest size, the last gives way; one left alone is cut to fit. */
function contactRow(items: Item[], x0: number, x1: number, y: number, ink: string, tint: string, o: { max?: number; min?: number; label?: number } = {}) {
  const max = o.max ?? 24, min = o.min ?? 18, ls = o.label ?? 16, avail = x1 - x0, GAP = 32
  for (let n = items.length; n >= 1; n--) {
    const list = items.slice(0, n)
    for (let size = max; size >= min; size--) {
      const widths = list.map(([l, v]) => Math.max(measure(v, 'body500', size, -0.005) / 0.97, labelW(l, ls)))
      const sum = widths.reduce((a, b) => a + b, 0)
      if (sum + GAP * (n - 1) > avail && !(n === 1 && size === min)) continue
      const gap = n > 1 ? (avail - sum) / (n - 1) : 0
      let x = x0
      return list.map(([l, v], i) => {
        const s = label(x, y, l, tint, ls) + line(x, y + ls * 2.05, 'body500', size, n === 1 ? clamp(v, 'body500', size, avail, -0.005) : v, ink, { lsEm: -0.005 })
        x += widths[i]! + gap
        return s
      }).join('')
    }
  }
  return ''
}

/** The address a card is known by: the slug at the end of its QR link, else its handle. */
function idOf(c: CardContent, qr: string) {
  const last = qr.split('/').filter(Boolean).pop() ?? ''
  if (last && last !== 'preview' && !last.includes('.')) return last
  return (c.handle ?? '').replace(/^@/, '')
}

/** The white plate under the code. Two cells come off the first row and one off the second at each
 *  corner: a rounded corner at a glance, the brand's square cells up close (like Add to Wallet). */
function plate(x: number, y: number, S: number, k: number, fill: string) {
  const d = `M${x + 2 * k} ${y}H${x + S - 2 * k}V${y + k}H${x + S - k}V${y + 2 * k}H${x + S}V${y + S - 2 * k}H${x + S - k}V${y + S - k}H${x + S - 2 * k}V${y + S}` +
    `H${x + 2 * k}V${y + S - k}H${x + k}V${y + S - 2 * k}H${x}V${y + 2 * k}H${x + k}V${y + k}H${x + 2 * k}Z`
  return `<path d="${d}" fill="${fill}" shape-rendering="crispEdges"/>`
}
const bloom = (id: string) => `<filter id="${id}h" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>`

/** A rounded card outline, with Wallet's two notches across it at `at` when given: across the top
 *  and bottom edges (a vertical seam) or the left and right edges (a horizontal seam). */
function outline(w: number, h: number, R: number, at?: { x?: number; y?: number }, n = 10) {
  const top = at?.x !== undefined ? `H${at.x - n}A${n} ${n} 0 0 1 ${at.x + n} 0` : ''
  const bot = at?.x !== undefined ? `H${at.x + n}A${n} ${n} 0 0 1 ${at.x - n} ${h}` : ''
  const rgt = at?.y !== undefined ? `V${at.y - n}A${n} ${n} 0 0 1 ${w} ${at.y + n}` : ''
  const lft = at?.y !== undefined ? `V${at.y + n}A${n} ${n} 0 0 1 0 ${at.y - n}` : ''
  return `M${R} 0${top}H${w - R}A${R} ${R} 0 0 1 ${w} ${R}${rgt}V${h - R}A${R} ${R} 0 0 1 ${w - R} ${h}${bot}H${R}A${R} ${R} 0 0 1 0 ${h - R}${lft}V${R}A${R} ${R} 0 0 1 ${R} 0Z`
}

type Drawn = { defs: string; body: string }

// ---------- Classic: the launch design, kept as it was ----------

function classicCard(c: CardContent, d: Design, qr: string, seed: number): Drawn {
  const W = 1050, H = 600, COLS = 30, CELL = W / COLS // 35px cells: the field edge, the mark and the icons share this grid feel
  const a = ACCENTS[d.accent]
  // The field along the top and its crumbling edge.
  const edge = edgeBitmap({ cols: COLS, rows: 2, seed: seed + 1, side: 'bottom' })
  const out: string[] = [`<rect x="0" y="0" width="${W}" height="${2 * CELL}" fill="${a.field}"/><path d="${cells(edge, 0, 2 * CELL, CELL)}" fill="${a.field}"/>`]
  const rows: [IconName, string][] = []
  if (c.email) rows.push(['mail', c.email])
  if (c.phone) rows.push(['phone', c.phone])
  if (c.website) rows.push(['globe', bareUrl(c.website)])
  const x = d.showQr ? 476 : 64
  const maxW = W - 64 - x
  if (d.showQr) {
    out.push(qrGroup(qr, 64, 196, 336, BRAND.ink))
    out.push(line(x, 230, 'body500', 16, 'Scan to save', BRAND.inkSoft, { lsEm: 0.04, upper: true }))
  }
  const top = d.showQr ? 282 : 270
  const n = fitLine(c.name, 'tight500', maxW, 40, 24, -0.02)
  out.push(line(x, top, 'tight500', n.size, n.text, BRAND.ink, { lsEm: -0.02 }))
  const role = [c.title, c.company || c.tagline].filter(Boolean).join(' · ')
  if (role) {
    const r = fitLine(role, 'tight400', maxW, 22, 15, -0.01)
    out.push(line(x, top + 40, 'tight400', r.size, r.text, BRAND.inkSoft, { lsEm: -0.01 }))
  }
  rows.forEach(([ic, v], i) => {
    const y = top + (role ? 104 : 70) + i * 48
    const f = fitLine(v, 'body400', maxW - 44, 22, 15)
    out.push(`<path d="${iconPath(ic, x, y - 19, 2.4)}" fill="${BRAND.ink}"/>`, line(x + 40, y, 'body400', f.size, f.text, BRAND.ink))
  })
  // Made with knowme: the mark, small, in the corner.
  out.push(markPath(W - 64 - 30, H - 48 - 40, 40, BRAND.inkSoft, ' opacity=".55"'))
  return { defs: '', body: `<rect width="${W}" height="${H}" fill="${BRAND.paper}"/><g shape-rendering="crispEdges">${out.join('')}</g>` }
}

// ---------- Field: long, one colour edge to edge, the code on a plate at the right ----------

function fieldCard(c: CardContent, d: Design, qr: string, id: string): Drawn {
  const { w: W, h: H } = LAYOUTS.field, P = 44, a = ACCENTS[d.accent], seam = 800
  const right = d.showQr ? seam - 40 : W - P
  const rowY = H - P - 52 // contact labels
  const out = [`<rect width="${W}" height="${H}" fill="${a.field}"/>`, markPath(P, P, 44, a.on),
    nameStack(c, P, P + 44 + 30, rowY - 16 - 30, right - P, a.on, a.soft, { max: 100, oneMin: 64, twoMax: 72, min: 40, role: 30, center: true }).svg,
    contactRow(reach(c, ['email', 'phone', 'location', 'website']).slice(0, 3), P, right, rowY, a.on, a.tint)]
  if (d.showQr) {
    const S = 340, px = seam + (W - seam - S) / 2, py = (H - S) / 2 - 14, who = idOf(c, qr)
    // A faint white bloom lifts the plate off a deep field; light fields need none.
    if (d.accent === 'cobalt') out.push(`<g filter="url(#${id}h)" opacity=".38">${plate(px, py, S, 8, BRAND.paper)}</g>`)
    out.push(plate(px, py, S, 8, BRAND.paper), qrGroup(qr, px + 26, py + 26, S - 52, BRAND.ink))
    out.push(line(px + S / 2, py + S + 36, 'body500', 18, clamp(who ? `knowme / ${who}` : 'Scan to save', 'body500', 18, W - seam - 40), a.soft, { anchor: 'middle' }))
  }
  return { defs: `<clipPath id="${id}c"><path d="${outline(W, H, 24, d.showQr ? { x: seam } : undefined)}"/></clipPath>${bloom(id)}`, body: `<g clip-path="url(#${id}c)">${out.join('')}</g>` }
}

// ---------- Ticket: a cream body with a colour band, an ink stub that holds only the code ----------

function ticketCard(c: CardContent, d: Design, qr: string, id: string): Drawn {
  const { w: W, h: H } = LAYOUTS.ticket, P = 44, a = ACCENTS[d.accent]
  const split = 836, sx = split + 8, sw = W - sx, band = 118, R = 22, t = 8
  const onBand = d.accent === 'cobalt' ? { ink: BRAND.paper, tint: BRAND.sky } : { ink: BRAND.ink, tint: a.tint }
  const who = idOf(c, qr)
  let teeth = ''
  for (let y = 24; y + t <= H - 24; y += 2 * t) teeth += `<rect x="${sx}" y="${y}" width="${t / 2}" height="${t}" fill="#000"/>`
  const S = 292, px = sx + (sw - S) / 2, py = 44
  const stub = d.showQr
    ? plate(px, py, S, 8, BRAND.paper) + qrGroup(qr, px + 22, py + 22, S - 44, BRAND.ink) +
      `<rect x="${px}" y="${H - 74}" width="44" height="14" fill="${a.field}"/>` + label(px + S, H - 62, 'Scan to save', 'rgba(255,255,255,.72)', 17, 'end')
    : markPath(sx + sw / 2 - 40, H / 2 - 64, 128, BRAND.paper)
  // Top right of the body: a short bar in the card's colour, the mark, and the card's address. The
  // name starts below it, so a long name can use the whole width.
  const badge = `<rect x="${split - P - 150}" y="${P + 4}" width="112" height="22" fill="${a.field}"/>` + markPath(split - P - 28, P - 1, 32, BRAND.ink) +
    (who ? line(split - P, P + 62, 'tight500', 22, clamp(who, 'tight500', 22, 300, -0.01), BRAND.ink, { anchor: 'end', lsEm: -0.01 }) : '')
  return {
    defs: `<clipPath id="${id}b"><rect width="${split}" height="${H}" rx="${R}"/></clipPath>` +
      `<mask id="${id}s"><rect x="${sx}" width="${sw}" height="${H}" rx="${R}" fill="#fff"/>${teeth}</mask>`,
    body: [
      `<g clip-path="url(#${id}b)"><rect width="${split}" height="${H}" fill="${BRAND.cream}"/><rect y="${H - band}" width="${split}" height="${band}" fill="${a.field}"/></g>`,
      badge,
      nameStack(c, P, P + 62 + 24, H - band - 28, split - 2 * P, BRAND.ink, BRAND.inkSoft, { max: 100, oneMin: 64, twoMax: 68, min: 40, role: 30, center: true }).svg,
      contactRow(reach(c, ['email', 'phone', 'website', 'location']).slice(0, 3), P, split - P, H - band + 46, onBand.ink, onBand.tint),
      `<g mask="url(#${id}s)"><rect x="${sx}" width="${sw}" height="${H}" fill="${BRAND.ink}"/>${stub}</g>`,
    ].join(''),
  }
}

// ---------- Portrait: a Wallet pass's shape, the code on its plate at the foot ----------

function portraitCard(c: CardContent, d: Design, qr: string, id: string): Drawn {
  const { w: W, h: H } = LAYOUTS.portrait, P = 36, a = ACCENTS[d.accent], inner = W - 2 * P
  const who = idOf(c, qr)
  const S = 288, px = (W - S) / 2, py = H - P - 42 - S
  const seam = d.showQr ? py - 30 : undefined
  const bottom = (seam ?? H - P) - 14
  const out = [`<rect width="${W}" height="${H}" fill="${a.field}"/>`, markPath(P, 34, 44, a.on)]
  if (who) out.push(label(W - P, 50, 'Card', a.tint, 18, 'end'), line(W - P, 84, 'tight500', 28, clamp(who, 'tight500', 28, inner - 90, -0.01), a.on, { anchor: 'end', lsEm: -0.01 }))
  // Below the header, a stack: the name, chips, then label-over-value fields. What does not fit
  // above the code gives way, least useful first (chips, then phone and website, then email); the
  // name and the code never do.
  const top = 132
  const chips = [c.company, c.location].filter((s): s is string => !!s)
  // The company is a chip here, so the line under the name is the title alone.
  const name = nameStack(c, P, top, top + 240, inner, a.on, a.soft, { max: 86, oneMin: 60, twoMax: 64, min: 40, role: 28, roleText: c.title || c.tagline || '' })
  type Block = { h: number; keep: number; draw: (y: number) => string }
  const blocks: Block[] = []
  if (chips.length) blocks.push({ h: 42, keep: 0, draw: y => {
    let x = P, s = ''
    for (const t of chips) {
      const w = labelW(t, 17) + 32
      if (x + w > W - P) { if (x === P) { const cut = clamp(t.toUpperCase(), 'body500', 17, inner - 32, LABEL_LS); s += chip(x, y, cut, inner) } break }
      s += chip(x, y, t, w); x += w + 10
    }
    return s
  } })
  const chip = (x: number, y: number, t: string, w: number) =>
    `<rect x="${x}" y="${y}" width="${w}" height="42" rx="9" fill="${a.chip}"/>` + label(x + 16, y + 27.5, t, a.chipInk, 17)
  const pair = (items: Item[], keep: number) => ({ h: 58, keep, draw: (y: number) => contactRow(items, P, W - P, y + 16, a.on, a.tint, { max: 27, min: 20, label: 18 }) })
  const ways = reach(c, ['email', 'phone', 'website'])
  if (ways[0]) blocks.push(pair([ways[0]], 2))
  if (ways.length > 1) blocks.push(pair(ways.slice(1, 3), 1))
  let y = name.bottom + 26
  const GAP = 18
  while (blocks.length && y + blocks.reduce((s, b) => s + b.h + GAP, 0) - GAP > bottom) {
    const least = blocks.reduce((m, b) => (b.keep < m.keep ? b : m))
    blocks.splice(blocks.indexOf(least), 1)
  }
  out.push(name.svg)
  for (const b of blocks) { out.push(b.draw(y)); y += b.h + GAP }
  if (d.showQr) {
    if (d.accent === 'cobalt') out.push(`<g filter="url(#${id}h)" opacity=".38">${plate(px, py, S, 8, BRAND.paper)}</g>`)
    out.push(plate(px, py, S, 8, BRAND.paper), qrGroup(qr, px + 22, py + 22, S - 44, BRAND.ink))
    out.push(line(W / 2, H - P - 6, 'body500', 18, clamp(who ? `knowme / ${who}` : 'Scan to save', 'body500', 18, inner), a.soft, { anchor: 'middle' }))
  }
  return { defs: `<clipPath id="${id}c"><path d="${outline(W, H, 22, seam !== undefined ? { y: seam } : undefined, 9)}"/></clipPath>${bloom(id)}`, body: `<g clip-path="url(#${id}c)">${out.join('')}</g>` }
}

export type RenderInput = { content: CardContent; design: Design; qrUrl: string; uid?: string; label?: string }

export function renderCardSVG({ content, design, qrUrl, uid, label }: RenderInput): string {
  const d = cleanDesign(design)
  const c: CardContent = { ...content, name: content.name || 'Your Name' }
  const { w, h } = cardSize(d.layout)
  // Ids are scoped per card: the wallet and the landing marquee put many cards on one page.
  const id = 'k' + (uid ?? seedOf(c.name + qrUrl).toString(36)).replace(/[^a-zA-Z0-9]/g, '')
  const { defs, body } = d.layout === 'field' ? fieldCard(c, d, qrUrl, id) : d.layout === 'ticket' ? ticketCard(c, d, qrUrl, id)
    : d.layout === 'portrait' ? portraitCard(c, d, qrUrl, id) : classicCard(c, d, qrUrl, seedOf(c.name))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label ?? `${c.name} business card`)}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`
}

// ---------- validation (shared by API, MCP and editor) ----------

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : undefined)

export function cleanContent(input: any, prev?: CardContent): CardContent {
  const src = { ...(prev ?? {}), ...(input ?? {}) }
  const links = Array.isArray(src.links)
    ? src.links.slice(0, 6).map((l: any) => ({ label: clip(l?.label, 24) ?? '', url: safeUrl(l?.url) ?? '' })).filter((l: any) => l.label && l.url)
    : undefined
  return {
    name: clip(src.name, 60) || '',
    title: clip(src.title, 60), company: clip(src.company, 60), bio: clip(src.bio, 280),
    email: clip(src.email, 120), phone: clip(src.phone, 60), website: safeUrl(src.website),
    location: clip(src.location, 60), handle: clip(src.handle, 40), tagline: clip(src.tagline, 80), links,
  }
}

/** Any stored or submitted design, old multi-template ones included, becomes a valid Design. */
export function cleanDesign(input: any, prev?: Partial<Design>): Design {
  const pick = (v: unknown) => (ACCENT_IDS.includes(v as AccentId) ? (v as AccentId) : undefined)
  const lay = (v: unknown) => (LAYOUT_IDS.includes(v as LayoutId) ? (v as LayoutId) : undefined)
  return {
    layout: lay(input?.layout) ?? lay(prev?.layout) ?? DEFAULT_DESIGN.layout,
    accent: pick(input?.accent) ?? pick(prev?.accent) ?? DEFAULT_DESIGN.accent,
    showQr: typeof input?.showQr === 'boolean' ? input.showQr : typeof prev?.showQr === 'boolean' ? prev.showQr : DEFAULT_DESIGN.showQr,
  }
}

export function safeUrl(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v.trim()) return undefined
  let s = v.trim().slice(0, 500)
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(u.protocol)) return undefined
    return u.toString()
  } catch { return undefined }
}

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/
export const RESERVED_SLUGS = new Set(['api', 'app', 'admin', 'login', 'signup', 'new', 'edit', 'mcp', 'docs', 'help', 'about', 'settings', 'www', 'q', 'c'])

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'card'
}

export const SAMPLE: CardContent = {
  name: 'Ana Ribeiro', title: 'Product Designer', company: 'Northwind Studio', bio: 'I design calm software for busy people.',
  email: 'ana@northwind.studio', phone: '+1 415 555 0134', website: 'https://northwind.studio', location: 'Lisbon, PT',
  handle: 'anaribeiro', tagline: 'Branding, Product, Editorial',
  links: [{ label: 'LinkedIn', url: 'https://linkedin.com' }, { label: 'Instagram', url: 'https://instagram.com' }, { label: 'Site', url: 'https://northwind.studio' }],
}
