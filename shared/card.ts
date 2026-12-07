// The card model and its renderer. One pure function turns a card into an SVG
// string, so the browser editor, the public page, the /card.svg endpoint and
// agents all draw the exact same thing.
import qrcode from 'qrcode-generator'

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

export const TEMPLATE_IDS = ['frame', 'aura', 'burst', 'monogram', 'bold', 'radius'] as const
export type TemplateId = (typeof TEMPLATE_IDS)[number]
export const FONT_IDS = ['grotesk', 'display', 'serif', 'mono', 'geometric', 'humanist'] as const
export type FontId = (typeof FONT_IDS)[number]
export const PATTERN_IDS = ['none', 'dots', 'grid', 'lines', 'rings', 'waves'] as const
export type PatternId = (typeof PATTERN_IDS)[number]

export type Design = {
  template: TemplateId
  bg: string
  fg: string
  accent: string
  accent2: string
  font: FontId
  pattern: PatternId
  grain: boolean
  radius: number
  showQr: boolean
}

export const FONTS: Record<FontId, { label: string; family: string; k: number; weight: number }> = {
  grotesk: { label: 'Grotesk', family: "'Inter Tight', 'Helvetica Neue', Arial, sans-serif", k: 0.55, weight: 700 },
  display: { label: 'Display', family: "'Archivo Black', 'Arial Black', sans-serif", k: 0.66, weight: 400 },
  serif: { label: 'Serif', family: "'EB Garamond', Georgia, serif", k: 0.46, weight: 500 },
  mono: { label: 'Mono', family: "'JetBrains Mono', ui-monospace, Menlo, monospace", k: 0.62, weight: 700 },
  geometric: { label: 'Geometric', family: "'Unbounded', 'Arial Black', sans-serif", k: 0.78, weight: 800 },
  humanist: { label: 'Humanist', family: "'Montserrat', 'Helvetica Neue', Arial, sans-serif", k: 0.6, weight: 600 },
}

export type TemplateMeta = { id: TemplateId; name: string; blurb: string; defaults: Design; palettes: [string, string, string, string][] }

const d = (template: TemplateId, bg: string, fg: string, accent: string, accent2: string, font: FontId, extra: Partial<Design> = {}): Design => ({
  template, bg, fg, accent, accent2, font, pattern: 'none', grain: false, radius: 28, showQr: true, ...extra,
})

export const TEMPLATES: TemplateMeta[] = [
  { id: 'frame', name: 'Frame', blurb: 'Outlined panels, a big hello, QR in its own window.', defaults: d('frame', '#ECECE8', '#1C1C1C', '#1C1C1C', '#2E2E2E', 'grotesk'),
    palettes: [['#ECECE8', '#1C1C1C', '#1C1C1C', '#2E2E2E'], ['#FFF8EC', '#3B2A1A', '#3B2A1A', '#3B2A1A'], ['#E8F0FF', '#0F2A6B', '#0F2A6B', '#0F2A6B'], ['#F1FFE9', '#173B10', '#173B10', '#1F4A16']] },
  { id: 'aura', name: 'Aura', blurb: 'Grainy gradient light on black. Quiet type, loud glow.', defaults: d('aura', '#141414', '#FFFFFF', '#E040C8', '#FF8BE6', 'humanist', { grain: true }),
    palettes: [['#141414', '#FFFFFF', '#E040C8', '#FF8BE6'], ['#101418', '#FFFFFF', '#2F7BFF', '#7CE7FF'], ['#15110D', '#FFFFFF', '#FF6A1F', '#FFC46B'], ['#0E1410', '#FFFFFF', '#1FCB7A', '#B8FF6B']] },
  { id: 'burst', name: 'Burst', blurb: 'A sunburst front, a big QR back. Two colors, no mercy.', defaults: d('burst', '#0E0E10', '#0E0E10', '#8B7CFF', '#0E0E10', 'display', { radius: 10 }),
    palettes: [['#0E0E10', '#0E0E10', '#8B7CFF', '#0E0E10'], ['#0E0E10', '#0E0E10', '#C6FF3D', '#0E0E10'], ['#101010', '#101010', '#FF7A45', '#101010'], ['#F4F1EA', '#F4F1EA', '#111111', '#F4F1EA']] },
  { id: 'monogram', name: 'Monogram', blurb: 'Your initials as architecture over a deep, soft gradient.', defaults: d('monogram', '#0B1450', '#FFFFFF', '#AAB6FF', '#DCE2FF', 'geometric', { grain: true, radius: 34 }),
    palettes: [['#0B1450', '#FFFFFF', '#AAB6FF', '#DCE2FF'], ['#2A0B3D', '#FFFFFF', '#E3A8FF', '#F6DFFF'], ['#08302A', '#FFFFFF', '#8FF0D2', '#D6FFF3'], ['#1E1E1E', '#FFFFFF', '#C9C9C9', '#F1F1F1']] },
  { id: 'bold', name: 'Bold', blurb: 'A chunky wordmark on a solid field. Studio energy.', defaults: d('bold', '#3E5EC4', '#FFFFFF', '#3E5EC4', '#F6F6F2', 'display', { radius: 8 }),
    palettes: [['#3E5EC4', '#FFFFFF', '#3E5EC4', '#F6F6F2'], ['#E5432F', '#FFFFFF', '#E5432F', '#FFF7F2'], ['#121212', '#F2FF5C', '#121212', '#F2FF5C'], ['#0E6B4F', '#FFFFFF', '#0E6B4F', '#F3FBF7']] },
  { id: 'radius', name: 'Radius', blurb: 'Concentric rings, a clean mark, a crisp white back.', defaults: d('radius', '#2F6BFF', '#FFFFFF', '#0F1B4C', '#FFFFFF', 'grotesk', { radius: 30 }),
    palettes: [['#2F6BFF', '#FFFFFF', '#0F1B4C', '#FFFFFF'], ['#FF5A1F', '#FFFFFF', '#3A1205', '#FFFFFF'], ['#11B37A', '#FFFFFF', '#06331F', '#FFFFFF'], ['#16161A', '#FFFFFF', '#16161A', '#FFFFFF']] },
]

export const templateById = (id: string) => TEMPLATES.find(t => t.id === id) ?? TEMPLATES[0]!

export const W = 1050
export const H = 600

// ---------- helpers ----------

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const fit = (text: string, maxW: number, maxSize: number, k: number, min = 14) =>
  Math.max(min, Math.min(maxSize, maxW / Math.max(1, text.length * k)))

export const initials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('') || 'K'

const firstLast = (name: string): [string, string] => {
  const parts = name.trim().split(/\s+/)
  if (parts.length < 2) return [parts[0] ?? '', '']
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]!]
}

const bareUrl = (u?: string) => (u ?? '').replace(/^https?:\/\//, '').replace(/\/$/, '')

const handleOf = (c: CardContent) => c.handle ? (c.handle.startsWith('@') ? c.handle : `@${c.handle}`) : `@${(c.name || 'you').toLowerCase().replace(/[^a-z0-9]/g, '')}`

function luminance(hex: string) {
  const m = hex.replace('#', '')
  const n = m.length === 3 ? m.split('').map(x => x + x).join('') : m.padEnd(6, '0')
  const [r, g, b] = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
export const isDark = (hex: string) => luminance(hex) < 0.4

type T = { x: number; y: number; size: number; text: string; fill: string; font: FontId; weight?: number; anchor?: 'start' | 'middle' | 'end'; italic?: boolean; ls?: number; upper?: boolean; opacity?: number; rotate?: number; family?: string }
function text(o: T) {
  const f = FONTS[o.font]
  const attrs = [
    `x="${o.x.toFixed(1)}"`, `y="${o.y.toFixed(1)}"`, `font-size="${o.size.toFixed(1)}"`, `fill="${o.fill}"`,
    `font-family="${esc(o.family ?? f.family)}"`, `font-weight="${o.weight ?? f.weight}"`,
    o.anchor && o.anchor !== 'start' ? `text-anchor="${o.anchor}"` : '',
    o.italic ? 'font-style="italic"' : '', o.ls ? `letter-spacing="${o.ls}"` : '',
    o.opacity != null ? `opacity="${o.opacity}"` : '', o.rotate ? `transform="rotate(${o.rotate} ${o.x} ${o.y})"` : '',
  ].filter(Boolean).join(' ')
  return `<text ${attrs}>${esc(o.upper ? o.text.toUpperCase() : o.text)}</text>`
}

const UI: FontId = 'grotesk'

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

// ---------- patterns & grain ----------

function patternDefs(u: string, p: PatternId, color: string) {
  const o = 0.16
  switch (p) {
    case 'dots': return `<pattern id="${u}p" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="2.2" fill="${color}" opacity="${o + 0.06}"/></pattern>`
    case 'grid': return `<pattern id="${u}p" width="42" height="42" patternUnits="userSpaceOnUse"><path d="M42 0H0V42" fill="none" stroke="${color}" stroke-width="1.4" opacity="${o}"/></pattern>`
    case 'lines': return `<pattern id="${u}p" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 9H18" stroke="${color}" stroke-width="2" opacity="${o}"/></pattern>`
    case 'rings': return `<pattern id="${u}p" width="${W}" height="${H}" patternUnits="userSpaceOnUse">${Array.from({ length: 14 }, (_, i) => `<circle cx="${W}" cy="${H}" r="${70 + i * 60}" fill="none" stroke="${color}" stroke-width="1.6" opacity="${o}"/>`).join('')}</pattern>`
    case 'waves': return `<pattern id="${u}p" width="120" height="36" patternUnits="userSpaceOnUse"><path d="M0 18 Q30 0 60 18 T120 18" fill="none" stroke="${color}" stroke-width="2" opacity="${o}"/></pattern>`
    default: return ''
  }
}

const grainDefs = (u: string) =>
  `<filter id="${u}g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" result="n"/><feColorMatrix in="n" type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 0.32"/></feComponentTransfer></filter>`

// ---------- templates ----------

type Ctx = { c: CardContent; d: Design; u: string; qr: string; side: 'front' | 'back' }
type Parts = { bg: string; defs?: string; deco?: string; content: string; patternColor?: string }

const pin = (x: number, y: number, fill: string, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M8 0C3.6 0 0 3.5 0 7.9 0 13.6 8 20 8 20s8-6.4 8-12.1C16 3.5 12.4 0 8 0Zm0 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z" fill="${fill}"/>`
const phoneIcon = (x: number, y: number, fill: string, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M4.2 1.2 6.6.6l2 4.6-2.2 1.6a10 10 0 0 0 4.8 4.8l1.6-2.2 4.6 2-.6 2.4a2 2 0 0 1-2 1.6C7 15.4.6 9 .6 3.2a2 2 0 0 1 1.6-2Z" fill="${fill}"/>`
const mailIcon = (x: number, y: number, stroke: string, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${stroke}" stroke-width="1.8"><rect x="1" y="1" width="20" height="14" rx="2"/><path d="m2 2 9 7 9-7"/></g>`
const globeIcon = (x: number, y: number, stroke: string, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${stroke}" stroke-width="1.8"><circle cx="10" cy="10" r="9"/><path d="M1 10h18M10 1c3 3 3 15 0 18M10 1c-3 3-3 15 0 18"/></g>`

function frame({ c, d, qr, side }: Ctx): Parts {
  const f = d.font
  if (side === 'front') {
    const s = d.fg
    const links = (c.links ?? []).slice(0, 3)
    const tabs = links.length ? links.map(l => l.label) : ['in', 'ig', 'web']
    const tw = 610 / tabs.length
    const hello = 'hello'
    const handle = handleOf(c)
    return {
      bg: d.bg,
      content: [
        `<g fill="none" stroke="${s}" stroke-width="4">`,
        `<rect x="40" y="40" width="330" height="520" rx="26"/>`,
        `<rect x="400" y="40" width="610" height="330" rx="26"/>`,
        `<path d="M400 100H1010"/>`, ...tabs.slice(1).map((_, i) => `<path d="M${400 + tw * (i + 1)} 40V100"/>`),
        `<rect x="400" y="392" width="610" height="168" rx="26"/>`,
        `</g>`,
        ...[0, 1, 2].map(i => `<circle cx="${308 + i * 16}" cy="80" r="4" fill="${s}"/>`),
        ...tabs.map((t, i) => text({ x: 400 + tw * i + tw / 2, y: 79, size: 20, text: t.slice(0, 14), fill: s, font: UI, weight: 600, anchor: 'middle' })),
        d.showQr ? qrGroup(qr, 790, 118, 190, s) : '',
        text({ x: 430, y: 340, size: 22, text: c.tagline || c.title || 'Say hello', fill: s, font: UI, weight: 500 }),
        text({ x: 64, y: 524, size: fit(hello, 280, 118, FONTS[f].k * 1.05), text: hello, fill: s, font: f, weight: 900, ls: -4 }),
        text({ x: 430, y: 500, size: fit(handle, 550, 68, FONTS[f].k), text: handle, fill: s, font: f, weight: 800, ls: -1 }),
      ].join(''),
    }
  }
  const bg = d.accent2, s = d.bg
  const [first, last] = firstLast(c.name)
  const rows: string[] = []
  if (c.email) rows.push(text({ x: 560, y: 300, size: 20, text: c.email, fill: s, font: UI, weight: 500, anchor: 'end' }) + mailIcon(568, 286, s))
  if (c.website) rows.push(text({ x: 560, y: 336, size: 20, text: bareUrl(c.website), fill: s, font: UI, weight: 500, anchor: 'end' }) + globeIcon(570, 321, s))
  return {
    bg,
    content: [
      `<g fill="none" stroke="${s}" stroke-width="3.5"><rect x="40" y="40" width="580" height="330" rx="26"/><rect x="640" y="40" width="370" height="330" rx="26"/><rect x="40" y="392" width="970" height="168" rx="26"/></g>`,
      ...[0, 1, 2].map(i => `<circle cx="${560 + i * 16}" cy="76" r="4" fill="${s}"/>`),
      text({ x: 76, y: 160, size: fit(first, 470, 70, FONTS[d.font].k), text: first, fill: s, font: d.font, weight: 800 }),
      text({ x: 76, y: 236, size: fit(last, 470, 70, FONTS[d.font].k), text: last, fill: s, font: d.font, weight: 800 }),
      ...rows,
      text({ x: 980, y: 140, size: 34, text: c.title || '', fill: s, font: d.font, weight: 800, anchor: 'end' }),
      text({ x: 980, y: 230, size: fit(c.company || '', 320, 34, FONTS[d.font].k), text: c.company || '', fill: s, font: d.font, weight: 800, anchor: 'end' }),
      c.phone ? text({ x: 950, y: 458, size: 22, text: c.phone, fill: s, font: UI, weight: 500, anchor: 'end' }) + phoneIcon(962, 442, s, 1.1) : '',
      c.location ? text({ x: 950, y: 510, size: 22, text: c.location, fill: s, font: UI, weight: 500, anchor: 'end' }) + pin(964, 492, s) : '',
    ].join(''),
  }
}

function aura({ c, d, u, qr, side }: Ctx): Parts {
  const glow = (id: string, color: string) =>
    `<radialGradient id="${u}${id}"><stop offset="0" stop-color="${color}"/><stop offset="0.45" stop-color="${color}" stop-opacity="0.75"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
  const defs = glow('a', d.accent) + glow('b', d.accent2) + `<filter id="${u}bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>`
  if (side === 'front') {
    return {
      bg: d.bg, defs,
      deco: `<g filter="url(#${u}bl)"><ellipse cx="90" cy="520" rx="330" ry="360" fill="url(#${u}a)"/><ellipse cx="1000" cy="170" rx="380" ry="400" fill="url(#${u}a)"/><ellipse cx="1040" cy="60" rx="160" ry="160" fill="url(#${u}b)" opacity="0.6"/></g>`,
      content: [
        text({ x: 64, y: 92, size: 28, text: c.title || '', fill: d.fg, font: d.font, italic: true, weight: 500 }),
        text({ x: 986, y: 92, size: fit(c.name, 520, 30, FONTS[d.font].k), text: c.name, fill: d.fg, font: d.font, italic: true, weight: 500, anchor: 'end' }),
        c.location ? pin(64, 528, d.fg, 1.1) + text({ x: 92, y: 547, size: 20, text: c.location, fill: d.fg, font: d.font, weight: 500 }) : '',
        c.phone ? phoneIcon(c.phone.length * 11 > 0 ? 986 - c.phone.length * 11.5 - 30 : 900, 532, d.fg, 1.1) + text({ x: 986, y: 547, size: 20, text: c.phone, fill: d.fg, font: d.font, weight: 500, anchor: 'end' }) : '',
      ].join(''),
    }
  }
  return {
    bg: d.bg, defs,
    deco: `<g filter="url(#${u}bl)"><ellipse cx="525" cy="660" rx="700" ry="300" fill="url(#${u}a)"/><ellipse cx="525" cy="700" rx="420" ry="190" fill="url(#${u}b)" opacity="0.7"/></g>`,
    content: d.showQr
      ? `<rect x="400" y="160" width="250" height="280" fill="none" stroke="${d.fg}" stroke-width="2" opacity="0.85"/>${qrGroup(qr, 425, 185, 200, d.fg)}${text({ x: 525, y: 420, size: 17, text: (c.website ? bareUrl(c.website) : c.name), fill: d.fg, font: d.font, anchor: 'middle', weight: 500 })}`
      : text({ x: 525, y: 315, size: 44, text: c.name, fill: d.fg, font: d.font, anchor: 'middle', italic: true }),
  }
}

function burst({ c, d, qr, side }: Ctx): Parts {
  if (side === 'front') {
    const rays = Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2
      const r1 = 150, r2 = 285 + (i % 2) * 30
      return `<line x1="${(525 + Math.cos(a) * r1).toFixed(1)}" y1="${(300 + Math.sin(a) * r1).toFixed(1)}" x2="${(525 + Math.cos(a) * r2).toFixed(1)}" y2="${(300 + Math.sin(a) * r2).toFixed(1)}"/>`
    }).join('')
    const word = c.company || c.name
    return {
      bg: d.bg,
      deco: `<g stroke="${d.accent}" stroke-width="44" stroke-linecap="round">${rays}</g><circle cx="525" cy="300" r="170" fill="${d.accent}"/>`,
      content: text({ x: 525, y: 318, size: fit(word, 300, 64, FONTS[d.font].k), text: word, fill: d.fg, font: d.font, anchor: 'middle', upper: true, rotate: -14, ls: 2 }),
      patternColor: d.accent,
    }
  }
  const s = d.fg
  const phones = (c.phone ?? '').split(/[,;/]/).map(x => x.trim()).filter(Boolean).slice(0, 2)
  return {
    bg: d.accent,
    content: [
      d.showQr ? qrGroup(qr, 56, 60, 330, s) : text({ x: 60, y: 300, size: 90, text: initials(c.name), fill: s, font: d.font }),
      text({ x: 60, y: 552, size: 15, text: c.tagline || 'Scan to say hello', fill: s, font: UI, weight: 600, upper: true, ls: 1.5 }),
      text({ x: 450, y: 110, size: fit(c.name, 540, 30, 0.62), text: c.name, fill: s, font: UI, weight: 600, upper: true, ls: 1 }),
      text({ x: 450, y: 142, size: 16, text: [c.title, c.company].filter(Boolean).join(' & '), fill: s, font: UI, weight: 500, upper: true, ls: 1, opacity: 0.85 }),
      `<path d="M450 190H990M450 430H990" stroke="${s}" stroke-width="1.6" opacity="0.6"/>`,
      ...phones.map((p, i) => text({ x: 450, y: 270 + i * 46, size: 28, text: p, fill: s, font: UI, weight: 500, ls: 0.5 })),
      !phones.length && c.website ? text({ x: 450, y: 290, size: 28, text: bareUrl(c.website), fill: s, font: UI, weight: 500 }) : '',
      c.email ? `<circle cx="462" cy="488" r="11" fill="none" stroke="${s}" stroke-width="2"/><circle cx="472" cy="488" r="11" fill="none" stroke="${s}" stroke-width="2"/>` + text({ x: 500, y: 496, size: 22, text: c.email, fill: s, font: UI, weight: 500, upper: true, ls: 0.5 }) : '',
    ].join(''),
  }
}

function monogram({ c, d, u, qr, side }: Ctx): Parts {
  const ini = initials(c.name)
  const defs = `<radialGradient id="${u}m" cx="0.92" cy="0.02" r="1.1"><stop offset="0" stop-color="${d.accent2}" stop-opacity="0.95"/><stop offset="0.35" stop-color="${d.accent}" stop-opacity="0.45"/><stop offset="0.75" stop-color="${d.bg}" stop-opacity="0"/></radialGradient>`
  const wash = `<rect width="${W}" height="${H}" fill="url(#${u}m)"/>`
  if (side === 'front') {
    const words = (c.company || 'Studio').split(/\s+/).slice(0, 3)
    return {
      bg: d.bg, defs,
      deco: wash + text({ x: -20, y: 330, size: 400, text: ini, fill: d.fg, font: d.font, weight: 900, opacity: 0.08, ls: -20 }),
      content: [
        text({ x: 64, y: 358, size: fit(c.name.toUpperCase(), 900, 78, FONTS[d.font].k), text: c.name, fill: d.fg, font: d.font, weight: 800, upper: true }),
        `<path d="M64 400H986M64 500H986" stroke="${d.fg}" stroke-width="2" opacity="0.7"/>`,
        text({ x: 64, y: 458, size: 18, text: 'Position', fill: d.fg, font: UI, weight: 500, upper: true, ls: 1.5, opacity: 0.85 }),
        text({ x: 986, y: 462, size: fit(c.title || '', 560, 34, FONTS[d.font].k), text: c.title || '', fill: d.fg, font: d.font, weight: 800, anchor: 'end', upper: true }),
        ...words.map((w, i) => text({ x: words.length === 1 ? 64 : 64 + (922 / (words.length - 1)) * i, y: 552, size: 18, text: w, fill: d.fg, font: UI, weight: 500, upper: true, ls: 1.5, anchor: words.length === 1 ? 'start' : i === 0 ? 'start' : i === words.length - 1 ? 'end' : 'middle', opacity: 0.85 })),
      ].join(''),
    }
  }
  const words = (c.company || c.name).split(/\s+/).slice(0, 3)
  return {
    bg: d.bg, defs,
    deco: wash,
    content: [
      text({ x: 360, y: 400, size: 300, text: ini, fill: d.accent, font: d.font, weight: 900, anchor: 'middle', ls: -16 }),
      ...words.map((w, i) => text({ x: 600, y: 300 + i * 30, size: 24, text: w, fill: d.accent, font: UI, weight: 500, upper: true, ls: 1 })),
      d.showQr ? qrGroup(qr, 820, 380, 160, d.fg) : '',
    ].join(''),
  }
}

function bold({ c, d, qr, side }: Ctx): Parts {
  const word = (c.company || c.name.split(' ')[0] || 'hello').toLowerCase()
  const services = (c.tagline ?? '').split(/[,·|]/).map(s => s.trim()).filter(Boolean).slice(0, 3)
  if (side === 'front') {
    const size = fit(word, 820, 210, FONTS[d.font].k * 1.02)
    return {
      bg: d.bg,
      content: [
        text({ x: 525, y: 300, size, text: word, fill: d.fg, font: d.font, anchor: 'middle', ls: -size * 0.045 }),
        text({ x: 525, y: 300 + 52, size: 30, text: c.title || '', fill: d.fg, font: UI, weight: 800, anchor: 'middle', upper: true, ls: 1 }),
        ...services.map((s, i) => text({ x: services.length === 1 ? 525 : 56 + (938 / (services.length - 1)) * i, y: 556, size: 20, text: s, fill: d.fg, font: UI, weight: 500, upper: true, ls: 1, anchor: services.length === 1 ? 'middle' : i === 0 ? 'start' : i === services.length - 1 ? 'end' : 'middle' })),
      ].join(''),
    }
  }
  const ink = d.accent
  return {
    bg: d.accent2,
    content: [
      text({ x: 56, y: 110, size: fit(word, 400, 64, FONTS[d.font].k), text: word, fill: ink, font: d.font, ls: -2 }),
      text({ x: 56, y: 156, size: 30, text: c.bio ? c.bio.slice(0, 44) : `Let's make something good.`, fill: ink, font: UI, weight: 500, italic: true }),
      d.showQr ? qrGroup(qr, 56, 196, 330, ink) : '',
      text({ x: 994, y: 500, size: 24, text: c.location ? `Based in ${c.location}` : 'Available worldwide', fill: ink, font: UI, weight: 800, upper: true, anchor: 'end' }),
      text({ x: 994, y: 540, size: 26, text: bareUrl(c.website) || c.email || '', fill: ink, font: UI, weight: 500, upper: true, anchor: 'end' }),
    ].join(''),
  }
}

function radius({ c, d, qr, side }: Ctx): Parts {
  const mark = (x: number, y: number, r: number, color: string, bg: string) =>
    `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${color}"/>${[0.75, 0.5, 0.25].map(k => `<path d="M${-r * k} ${r * (1 - k) * 0.2}a${r * k} ${r * k} 0 0 1 ${r * k * 2} 0" fill="none" stroke="${bg}" stroke-width="${r * 0.09}"/>`).join('')}<path d="M${-r * 0.35} ${r * 0.98}L0 ${r * 0.42} ${r * 0.35} ${r * 0.98}Z" fill="${bg}"/></g>`
  if (side === 'front') {
    const label = (c.company || c.name).toLowerCase()
    const size = fit(label, 560, 96, FONTS[d.font].k * 0.95)
    const w = label.length * size * FONTS[d.font].k * 0.95
    const total = w + size * 1.05
    const x0 = 525 - total / 2
    return {
      bg: d.bg,
      deco: `<circle cx="525" cy="300" r="245" fill="${d.fg}" opacity="0.14"/><circle cx="525" cy="300" r="245" fill="none" stroke="${d.fg}" stroke-opacity="0.3" stroke-width="2"/><circle cx="525" cy="300" r="520" fill="${d.fg}" opacity="0.07"/>`,
      content: mark(x0 + size * 0.42, 300 - size * 0.08, size * 0.42, d.fg, d.bg) + text({ x: x0 + size * 1.05, y: 300 + size * 0.3, size, text: label, fill: d.fg, font: d.font, weight: 500, ls: -1 }),
    }
  }
  const ink = d.accent
  const lines = [c.phone, c.email, bareUrl(c.website)].filter(Boolean) as string[]
  return {
    bg: d.accent2,
    deco: `<circle cx="300" cy="300" r="250" fill="${d.bg}" opacity="0.06"/><circle cx="300" cy="300" r="250" fill="none" stroke="${d.bg}" stroke-opacity="0.12" stroke-width="2"/>`,
    content: [
      mark(110, 110, 46, ink, d.accent2),
      `<rect x="560" y="44" width="446" height="118" rx="22" fill="${ink}" opacity="0.06"/>`,
      text({ x: 590, y: 98, size: fit(c.name, 390, 34, 0.56), text: c.name, fill: ink, font: UI, weight: 700 }),
      text({ x: 590, y: 136, size: 21, text: c.title || '', fill: ink, font: UI, weight: 500, opacity: 0.75 }),
      ...lines.map((l, i) => text({ x: 994, y: 450 + i * 40 - (lines.length - 1) * 20 + 40, size: 24, text: l, fill: ink, font: UI, weight: 500, anchor: 'end' })),
      d.showQr ? qrGroup(qr, 60, 380, 170, ink) : '',
    ].join(''),
  }
}

const RENDER: Record<TemplateId, (x: Ctx) => Parts> = { frame, aura, burst, monogram, bold, radius }

export type RenderInput = { content: CardContent; design: Design; qrUrl: string; side?: 'front' | 'back'; uid?: string; label?: string }

export function renderCardSVG({ content, design, qrUrl, side = 'front', uid = 'k', label }: RenderInput): string {
  const d = { ...templateById(design.template).defaults, ...design }
  const c: CardContent = { ...content, name: content.name || 'Your Name' }
  const u = uid.replace(/[^a-zA-Z0-9_-]/g, '') + side[0]
  const parts = RENDER[d.template]({ c, d, u, qr: qrUrl, side })
  const pc = parts.patternColor ?? d.fg
  const r = Math.max(0, Math.min(60, d.radius))
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label ?? `${c.name} business card, ${side}`)}">`,
    `<defs><clipPath id="${u}c"><rect width="${W}" height="${H}" rx="${r}"/></clipPath>${parts.defs ?? ''}${patternDefs(u, d.pattern, pc)}${d.grain ? grainDefs(u) : ''}</defs>`,
    `<g clip-path="url(#${u}c)">`,
    `<rect width="${W}" height="${H}" fill="${parts.bg}"/>`,
    parts.deco ?? '',
    d.pattern !== 'none' ? `<rect width="${W}" height="${H}" fill="url(#${u}p)"/>` : '',
    d.grain ? `<rect width="${W}" height="${H}" filter="url(#${u}g)" style="mix-blend-mode:overlay"/>` : '',
    parts.content,
    `</g></svg>`,
  ].join('')
}

// ---------- validation (shared by API, MCP and editor) ----------

const HEX = /^#[0-9a-fA-F]{6}$/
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

export function cleanDesign(input: any, prev?: Design): Design {
  const template = TEMPLATE_IDS.includes(input?.template) ? input.template : prev?.template ?? 'frame'
  const base = { ...templateById(template).defaults, ...(prev && prev.template === template ? prev : {}) }
  const out: Design = { ...base }
  for (const k of ['bg', 'fg', 'accent', 'accent2'] as const) if (HEX.test(input?.[k] ?? '')) out[k] = input[k].toUpperCase()
  if (FONT_IDS.includes(input?.font)) out.font = input.font
  if (PATTERN_IDS.includes(input?.pattern)) out.pattern = input.pattern
  if (typeof input?.grain === 'boolean') out.grain = input.grain
  if (typeof input?.showQr === 'boolean') out.showQr = input.showQr
  if (Number.isFinite(input?.radius)) out.radius = Math.max(0, Math.min(60, Math.round(input.radius)))
  out.template = template
  return out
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
