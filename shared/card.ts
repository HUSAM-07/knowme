// The card model and its renderer. One pure function turns a card into an SVG
// string, so the browser editor, the public page, the /card.svg endpoint and
// agents all draw the exact same thing.
//
// knowme launches with one design: white paper, the name in the light serif,
// and a colour field that crumbles into square cells (the brand's pixel edge).
// The only choice is the field colour.
import qrcode from 'qrcode-generator'
import { BRAND, cells, edgeBitmap, iconPath, markPath, type IconName } from './brand'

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

/** Field colours: the colour itself and the ink that sits on it. */
export const ACCENTS = {
  cobalt: { label: 'Cobalt', field: BRAND.cobalt, on: BRAND.paper },
  sky: { label: 'Sky', field: BRAND.sky, on: BRAND.ink },
  violet: { label: 'Violet', field: BRAND.violet, on: BRAND.ink },
} as const
export type AccentId = keyof typeof ACCENTS
export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[]

export type Design = { accent: AccentId; showQr: boolean }
export const DEFAULT_DESIGN: Design = { accent: 'cobalt', showQr: true }

export const W = 1050
export const H = 600

// ---------- helpers ----------

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Font size that fits `text` in `maxW`, given the face's average glyph width as a share of its size. */
const fit = (text: string, maxW: number, maxSize: number, k: number, min = 14) =>
  Math.max(min, Math.min(maxSize, maxW / Math.max(1, text.length * k)))

// Cut to n characters with an ellipsis: SVG text never wraps or clips itself, so long values
// would run off the card.
const ell = (s: string, n: number) => (s.length > n ? s.slice(0, Math.max(1, n - 1)).trimEnd() + '…' : s)

const bareUrl = (u?: string) => (u ?? '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '')

// A stable number from a string, so each person's edge crumbles its own way, the same way every time.
const seedOf = (s: string) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7)

const SERIF = "'Newsreader', Georgia, 'Times New Roman', serif"
const TIGHT = "'Inter Tight', 'Helvetica Neue', Arial, sans-serif"
const BODY = "'Inter', 'Helvetica Neue', Arial, sans-serif"

type T = { x: number; y: number; size: number; text: string; fill: string; family: string; weight: number; anchor?: 'start' | 'end'; ls?: number; upper?: boolean }
const text = (o: T) =>
  `<text x="${o.x.toFixed(1)}" y="${o.y.toFixed(1)}" font-size="${o.size.toFixed(1)}" fill="${o.fill}" font-family="${esc(o.family)}" font-weight="${o.weight}"` +
  `${o.anchor === 'end' ? ' text-anchor="end"' : ''}${o.ls ? ` letter-spacing="${o.ls.toFixed(2)}"` : ''}>${esc(o.upper ? o.text.toUpperCase() : o.text)}</text>`

// A caps label, the brand's button and eyebrow voice: Inter 500, +0.04em.
const caps = (x: number, y: number, s: string, fill: string, size = 18, anchor?: 'end') =>
  text({ x, y, size, text: s, fill, family: BODY, weight: 500, ls: size * 0.04, upper: true, anchor })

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

// ---------- the design ----------

const COLS = 30, CELL = W / COLS // 35px cells: the field edge, the mark and the icons share this grid feel

/** The field and its crumbling edge. side 'bottom': field along the bottom, crumbling upward. */
function field(color: string, side: 'top' | 'bottom', seed: number, depth = 2) {
  const rows = 2
  const edge = edgeBitmap({ cols: COLS, rows, seed, side: side === 'bottom' ? 'top' : 'bottom' })
  const fh = depth * CELL
  return side === 'bottom'
    ? `<rect x="0" y="${H - fh}" width="${W}" height="${fh}" fill="${color}"/><path d="${cells(edge, 0, H - fh - rows * CELL, CELL)}" fill="${color}"/>`
    : `<rect x="0" y="0" width="${W}" height="${fh}" fill="${color}"/><path d="${cells(edge, 0, fh, CELL)}" fill="${color}"/>`
}

// The card has one side, the one Wallet shows too: the field along the top, the QR on the left,
// then the name, title and company, and how to reach you.
function card(c: CardContent, d: Design, qr: string, seed: number) {
  const a = ACCENTS[d.accent]
  const out: string[] = [field(a.field, 'top', seed + 1)]
  const rows: [IconName, string][] = []
  if (c.email) rows.push(['mail', c.email])
  if (c.phone) rows.push(['phone', c.phone])
  if (c.website) rows.push(['globe', bareUrl(c.website)])
  const x = d.showQr ? 476 : 64
  const maxW = W - 64 - x
  if (d.showQr) {
    out.push(qrGroup(qr, 64, 196, 336, BRAND.ink))
    out.push(caps(x, 230, 'Scan to save', BRAND.inkSoft, 16))
  }
  const top = d.showQr ? 282 : 270
  const ns = fit(c.name, maxW, 40, 0.5, 24)
  out.push(text({ x, y: top, size: ns, text: ell(c.name, Math.floor(maxW / (ns * 0.5))), fill: BRAND.ink, family: TIGHT, weight: 500, ls: -ns * 0.02 }))
  const role = [c.title, c.company || c.tagline].filter(Boolean).join(' · ')
  if (role) {
    const rs = fit(role, maxW, 22, 0.5, 15)
    out.push(text({ x, y: top + 40, size: rs, text: ell(role, Math.floor(maxW / (rs * 0.5))), fill: BRAND.inkSoft, family: TIGHT, weight: 400, ls: -rs * 0.01 }))
  }
  rows.forEach(([ic, v], i) => {
    const y = top + (role ? 104 : 70) + i * 48
    const fs = fit(v, maxW - 44, 22, 0.52, 15)
    out.push(`<path d="${iconPath(ic, x, y - 19, 2.4)}" fill="${BRAND.ink}"/>`, text({ x: x + 40, y, size: fs, text: ell(v, Math.floor((maxW - 44) / (fs * 0.52))), fill: BRAND.ink, family: BODY, weight: 400 }))
  })
  // Made with knowme: the mark, small, in the corner.
  out.push(markPath(W - 64 - 30, H - 48 - 40, 40, BRAND.inkSoft, ' opacity=".55"'))
  return out.join('')
}

export type RenderInput = { content: CardContent; design: Design; qrUrl: string; uid?: string; label?: string }

export function renderCardSVG({ content, design, qrUrl, label }: RenderInput): string {
  const d = cleanDesign(design)
  const c: CardContent = { ...content, name: content.name || 'Your Name' }
  const seed = seedOf(c.name)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label ?? `${c.name} business card`)}">`,
    `<rect width="${W}" height="${H}" fill="${BRAND.paper}"/>`,
    `<g shape-rendering="crispEdges">${card(c, d, qrUrl, seed)}</g>`,
    `</svg>`,
  ].join('')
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
  return {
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
