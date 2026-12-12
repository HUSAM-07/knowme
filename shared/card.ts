// The card model and its renderer. One pure function turns a card into an SVG
// string, so the browser editor, the public page, the /card.svg endpoint and
// agents all draw the exact same thing.
//
// Two designs, both a long horizontal card shown for the two or three seconds it takes someone to
// scan it, so the QR leads: large, ink on white, a clean quiet zone, at the right.
// Field: one colour edge to edge, the code on a white plate with pixel-cut corners.
// Ticket: a cream body with a colour band, and an ink stub that holds only the code.
// The choices are the design and the field colour. Canvas: taste/wallet-pass/index.html.
import qrcode from 'qrcode-generator'
import { BRAND, markPath } from './brand'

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

/** Field colours: the colour, the ink on it, its field labels (a tint, never grey) and soft text. */
export const ACCENTS = {
  cobalt: { label: 'Cobalt', field: BRAND.cobalt, on: BRAND.paper, tint: BRAND.sky, soft: 'rgba(255,255,255,.78)' },
  sky: { label: 'Sky', field: BRAND.sky, on: BRAND.ink, tint: '#36597C', soft: 'rgba(17,17,17,.7)' },
  violet: { label: 'Violet', field: BRAND.violet, on: BRAND.ink, tint: '#3E2466', soft: 'rgba(17,17,17,.72)' },
} as const
export type AccentId = keyof typeof ACCENTS
export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[]

export const LAYOUTS = {
  field: { label: 'Field', note: 'One colour, edge to edge' },
  ticket: { label: 'Ticket', note: 'Paper, and a stub for the code' },
} as const
export type LayoutId = keyof typeof LAYOUTS
export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[]

export type Design = { layout: LayoutId; accent: AccentId; showQr: boolean }
export const DEFAULT_DESIGN: Design = { layout: 'field', accent: 'cobalt', showQr: true }

export const W = 1200
export const H = 480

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

// A stable number from a string: scopes a card's SVG ids when the caller gives none.
const seedOf = (s: string) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7)

const SERIF = "'Newsreader', Georgia, 'Times New Roman', serif"
const TIGHT = "'Inter Tight', 'Helvetica Neue', Arial, sans-serif"
const BODY = "'Inter', 'Helvetica Neue', Arial, sans-serif"

type T = { x: number; y: number; size: number; text: string; fill: string; family: string; weight: number; anchor?: 'start' | 'middle' | 'end'; ls?: number; upper?: boolean }
const text = (o: T) =>
  `<text x="${o.x.toFixed(1)}" y="${o.y.toFixed(1)}" font-size="${o.size.toFixed(1)}" fill="${o.fill}" font-family="${esc(o.family)}" font-weight="${o.weight}"` +
  `${o.anchor && o.anchor !== 'start' ? ` text-anchor="${o.anchor}"` : ''}${o.ls ? ` letter-spacing="${o.ls.toFixed(2)}"` : ''}>${esc(o.upper ? o.text.toUpperCase() : o.text)}</text>`

// A caps label, the brand's button and eyebrow voice: Inter 500, +0.04em.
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

// ---------- the designs ----------

const P = 44 // padding
const CHAR = 0.56 // Inter's average glyph width, as a share of its size
const capsW = (s: string, size: number) => s.length * size * 0.72 // Inter 500 caps at +0.06em
const label = (x: number, y: number, s: string, fill: string, size = 18, anchor?: 'end') =>
  text({ x, y, size, text: s, fill, family: BODY, weight: 500, ls: size * 0.06, upper: true, anchor })

/** The address a card is known by: the slug at the end of its QR link, else its handle. */
function idOf(c: CardContent, qr: string) {
  const last = qr.split('/').filter(Boolean).pop() ?? ''
  if (last && last !== 'preview' && !last.includes('.')) return last
  return (c.handle ?? '').replace(/^@/, '')
}

/** The name in the light serif, the role under it. */
function nameBlock(c: CardContent, x: number, y: number, maxW: number, ink: string, soft: string) {
  const ns = fit(c.name, maxW, 100, 0.44, 52)
  const out = [text({ x, y, size: ns, text: ell(c.name, Math.floor(maxW / (ns * 0.44))), fill: ink, family: SERIF, weight: 300, ls: -ns * 0.02 })]
  const role = [c.title, c.company || c.tagline].filter(Boolean).join(' · ')
  if (role) {
    const rs = fit(role, maxW, 30, 0.5, 20)
    out.push(text({ x, y: y + 50, size: rs, text: ell(role, Math.floor(maxW / (rs * 0.5))), fill: soft, family: TIGHT, weight: 400, ls: -rs * 0.01 }))
  }
  return out.join('')
}

/** Up to three ways to reach you, as label-over-value columns across x0..x1. Each column is as wide
 *  as its value and the space left over is shared, so a long email never crowds the phone. */
function contactRow(c: CardContent, x0: number, x1: number, y: number, ink: string, tint: string, prefer: 'location' | 'website') {
  const web = bareUrl(c.website) || undefined
  const tail: [string, string | undefined][] = prefer === 'location' ? [['Based in', c.location], ['Website', web]] : [['Website', web], ['Based in', c.location]]
  const items = ([['Email', c.email], ['Phone', c.phone], ...tail] as [string, string | undefined][]).filter((i): i is [string, string] => !!i[1]).slice(0, 3)
  if (!items.length) return ''
  const avail = x1 - x0
  const chars = items.reduce((n, [, v]) => n + v.length, 0)
  const size = Math.max(18, Math.min(24, (avail - 28 * (items.length - 1)) / (chars * CHAR)))
  const gaps = 28 * (items.length - 1)
  let widths = items.map(([l, v]) => Math.max(v.length * size * CHAR, capsW(l, 16)))
  const sum = widths.reduce((a, b) => a + b, 0)
  // Still too long at the smallest size: the longest values give way, each is cut to its share.
  if (sum + gaps > avail) widths = widths.map(w => w * (avail - gaps) / sum)
  const gap = Math.max(28, (avail - widths.reduce((a, b) => a + b, 0)) / Math.max(1, items.length - 1))
  let x = x0
  return items.map(([l, v], i) => {
    const w = widths[i]!
    const out = label(x, y, l, tint, 16) + text({ x, y: y + 33, size, text: ell(v, Math.floor(w / (size * CHAR))), fill: ink, family: BODY, weight: 500, ls: -size * 0.005 })
    x += w + gap
    return out
  }).join('')
}

/** The white plate under the code. Two cells come off the first row and one off the second at each
 *  corner: a rounded corner at a glance, the brand's square cells up close (like Add to Wallet). */
function plate(x: number, y: number, S: number, k: number, fill: string) {
  const d = `M${x + 2 * k} ${y}H${x + S - 2 * k}V${y + k}H${x + S - k}V${y + 2 * k}H${x + S}V${y + S - 2 * k}H${x + S - k}V${y + S - k}H${x + S - 2 * k}V${y + S}` +
    `H${x + 2 * k}V${y + S - k}H${x + k}V${y + S - 2 * k}H${x}V${y + 2 * k}H${x + k}V${y + k}H${x + 2 * k}Z`
  return `<path d="${d}" fill="${fill}" shape-rendering="crispEdges"/>`
}

const rounded = (R: number, notchAt?: number, n = 10) => notchAt === undefined
  ? `M${R} 0H${W - R}A${R} ${R} 0 0 1 ${W} ${R}V${H - R}A${R} ${R} 0 0 1 ${W - R} ${H}H${R}A${R} ${R} 0 0 1 0 ${H - R}V${R}A${R} ${R} 0 0 1 ${R} 0Z`
  : `M${R} 0H${notchAt - n}A${n} ${n} 0 0 1 ${notchAt + n} 0H${W - R}A${R} ${R} 0 0 1 ${W} ${R}V${H - R}A${R} ${R} 0 0 1 ${W - R} ${H}` +
    `H${notchAt + n}A${n} ${n} 0 0 1 ${notchAt - n} ${H}H${R}A${R} ${R} 0 0 1 0 ${H - R}V${R}A${R} ${R} 0 0 1 ${R} 0Z`

type Drawn = { defs: string; body: string }

// Field: one colour edge to edge. Name and role at the left, a row of contacts along the foot, the
// code on its plate at the right, with Wallet's notches marking the seam between them.
function fieldCard(c: CardContent, d: Design, qr: string, id: string): Drawn {
  const a = ACCENTS[d.accent], seam = 800
  const right = d.showQr ? seam - P : W - P
  const out = [`<rect width="${W}" height="${H}" fill="${a.field}"/>`, markPath(P, P, 44, a.on),
    nameBlock(c, P, 222, right - P, a.on, a.soft), contactRow(c, P, right, H - P - 52, a.on, a.tint, 'location')]
  if (d.showQr) {
    const S = 340, px = seam + (W - seam - S) / 2, py = (H - S) / 2 - 14, who = idOf(c, qr)
    // A faint white bloom lifts the plate off a deep field; light fields need none.
    if (d.accent === 'cobalt') out.push(`<g filter="url(#${id}h)" opacity=".38">${plate(px, py, S, 8, BRAND.paper)}</g>`)
    out.push(plate(px, py, S, 8, BRAND.paper), qrGroup(qr, px + 26, py + 26, S - 52, BRAND.ink))
    out.push(text({ x: px + S / 2, y: py + S + 36, size: 18, text: who ? `knowme / ${ell(who, 24)}` : 'Scan to save', fill: a.soft, family: BODY, weight: 500, anchor: 'middle' }))
  }
  return {
    defs: `<clipPath id="${id}c"><path d="${rounded(24, d.showQr ? seam : undefined)}"/></clipPath><filter id="${id}h" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>`,
    body: `<g clip-path="url(#${id}c)">${out.join('')}</g>`,
  }
}

// Ticket: a cream body with the name, a colour band of contacts along its foot, and an ink stub torn
// off along square teeth that holds nothing but the code.
function ticketCard(c: CardContent, d: Design, qr: string, id: string): Drawn {
  const a = ACCENTS[d.accent], split = 836, sx = split + 8, sw = W - sx, band = 118, R = 22, t = 8
  const onBand = d.accent === 'cobalt' ? { ink: BRAND.paper, tint: BRAND.sky } : { ink: BRAND.ink, tint: a.tint }
  const who = idOf(c, qr)
  let teeth = ''
  for (let y = 24; y + t <= H - 24; y += 2 * t) teeth += `<rect x="${sx}" y="${y}" width="${t / 2}" height="${t}" fill="#000"/>`
  const S = 292, px = sx + (sw - S) / 2, py = 44
  const stub = d.showQr
    ? plate(px, py, S, 8, BRAND.paper) + qrGroup(qr, px + 22, py + 22, S - 44, BRAND.ink) +
      `<rect x="${px}" y="${H - 74}" width="44" height="14" fill="${a.field}"/>` + label(px + S, H - 62, 'Scan to save', 'rgba(255,255,255,.72)', 17, 'end')
    : markPath(sx + sw / 2 - 40, H / 2 - 64, 128, BRAND.paper)
  return {
    defs: `<clipPath id="${id}b"><rect width="${split}" height="${H}" rx="${R}"/></clipPath>` +
      `<mask id="${id}s"><rect x="${sx}" width="${sw}" height="${H}" rx="${R}" fill="#fff"/>${teeth}</mask>`,
    body: [
      `<g clip-path="url(#${id}b)"><rect width="${split}" height="${H}" fill="${BRAND.cream}"/><rect y="${H - band}" width="${split}" height="${band}" fill="${a.field}"/></g>`,
      nameBlock(c, P, 150, split - 2 * P - (who ? 190 : 60), BRAND.ink, BRAND.inkSoft),
      // Top right of the body: a short bar in the card's colour, the mark, and the card's address.
      `<rect x="${split - P - 150}" y="${P + 4}" width="112" height="22" fill="${a.field}"/>`, markPath(split - P - 28, P - 1, 32, BRAND.ink),
      who ? text({ x: split - P, y: P + 62, size: 22, text: ell(who, 16), fill: BRAND.ink, family: TIGHT, weight: 500, anchor: 'end', ls: -0.2 }) : '',
      contactRow(c, P, split - P, H - band + 46, onBand.ink, onBand.tint, 'website'),
      `<g mask="url(#${id}s)"><rect x="${sx}" width="${sw}" height="${H}" fill="${BRAND.ink}"/>${stub}</g>`,
    ].join(''),
  }
}

export type RenderInput = { content: CardContent; design: Design; qrUrl: string; uid?: string; label?: string }

export function renderCardSVG({ content, design, qrUrl, uid, label }: RenderInput): string {
  const d = cleanDesign(design)
  const c: CardContent = { ...content, name: content.name || 'Your Name' }
  // Ids are scoped per card: the wallet and the landing marquee put many cards on one page.
  const id = 'k' + (uid ?? seedOf(c.name + qrUrl).toString(36)).replace(/[^a-zA-Z0-9]/g, '')
  const { defs, body } = d.layout === 'ticket' ? ticketCard(c, d, qrUrl, id) : fieldCard(c, d, qrUrl, id)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label ?? `${c.name} business card`)}"><defs>${defs}</defs>${body}</svg>`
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
