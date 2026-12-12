// Prototype renderer for the pass-shaped card proposals: writes passes.js (window.PASSES: SVG
// strings) for the canvas. Real QR codes from the same library the app uses, and the brand's own
// mark from shared/brand.ts, so what is approved here is what ships.
// Run: node taste/wallet-pass/build-passes.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BRAND, markPath } from '../../shared/brand.ts'

const here = dirname(fileURLToPath(import.meta.url))
const qrcode = createRequire(import.meta.url)('qrcode-generator')

export const W = 640, H = 900, P = 36, R = 22 // a Wallet pass at 1.87× (343pt wide)
const SERIF = "'Newsreader', Georgia, serif", TIGHT = "'Inter Tight', 'Helvetica Neue', Arial, sans-serif", BODY = "'Inter', 'Helvetica Neue', Arial, sans-serif"
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const f = (n) => +n.toFixed(2)

const SAMPLE = {
  name: 'Ana Ribeiro', title: 'Product Designer', company: 'Northwind Studio', location: 'Lisbon, PT',
  email: 'ana@northwind.studio', phone: '+1 415 555 0134', website: 'northwind.studio',
  slug: 'ana-ribeiro', qr: 'https://knowme.shipwith.si/q/ana-ribeiro', alt: 'knowme.shipwith.si/c/ana-ribeiro',
}
const SAM = { name: 'Sam Okafor', title: 'Creative Director', company: 'Bigwave', location: 'Lagos, NG', email: 'sam@bigwave.studio', phone: '+234 1 555 0172', website: 'bigwave.studio',
  slug: 'sam-okafor', qr: 'https://knowme.shipwith.si/q/sam-okafor', alt: 'knowme.shipwith.si/c/sam-okafor' }
const KAI = { name: 'Kai Moreno', title: 'Chief Marketing Officer', company: 'Halo', location: 'Auckland, NZ', email: 'kai@halo.co', phone: '+64 9 555 0188', website: 'halo.co',
  slug: 'kai-moreno', qr: 'https://knowme.shipwith.si/q/kai-moreno', alt: 'knowme.shipwith.si/c/kai-moreno' }
// A different person per proposal, so each is judged on its own names and lengths.
const LEO = { name: 'Leo Hart', title: 'Founder', company: 'Orbit', location: 'Athens, GR', email: 'leo@orbit.dev', phone: '+30 210 555 0142', website: 'orbit.dev',
  slug: 'leo-hart', qr: 'https://knowme.shipwith.si/q/leo-hart', alt: 'knowme.shipwith.si/c/leo-hart' }
const MINA = { name: 'Mina Sato', title: 'Make-up Artist', company: 'Studio Sato', location: 'Tokyo, JP', email: 'mina@studiosato.jp', phone: '+81 3 5550 0199', website: 'studiosato.jp',
  slug: 'mina-sato', qr: 'https://knowme.shipwith.si/q/mina-sato', alt: 'knowme.shipwith.si/c/mina-sato' }

// Field colours and what sits on them. Labels are a tint of the field, never grey.
const FIELDS = {
  cobalt: { field: BRAND.cobalt, ink: '#FFFFFF', label: '#B7DCF7', soft: 'rgba(255,255,255,.78)', chip: 'rgba(255,255,255,.92)', chipInk: BRAND.cobalt, halo: true },
  sky: { field: BRAND.sky, ink: BRAND.ink, label: '#36597C', soft: 'rgba(17,17,17,.7)', chip: 'rgba(255,255,255,.72)', chipInk: '#1E3E5E', halo: false },
  violet: { field: BRAND.violet, ink: BRAND.ink, label: '#3E2466', soft: 'rgba(17,17,17,.72)', chip: 'rgba(255,255,255,.7)', chipInk: '#3E2466', halo: false },
}

// ---------- type ----------
const text = (x, y, size, s, o = {}) =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${f(size)}" fill="${o.fill}" font-family="${esc(o.family ?? BODY)}" font-weight="${o.weight ?? 400}"` +
  `${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.ls ? ` letter-spacing="${f(o.ls)}"` : ''}${o.opacity ? ` opacity="${o.opacity}"` : ''}>${esc(o.upper ? s.toUpperCase() : s)}</text>`
const caps = (x, y, s, fill, size = 19, anchor) => text(x, y, size, s, { fill, weight: 500, ls: size * 0.06, upper: true, anchor })
const fit = (s, maxW, max, k, min) => Math.max(min, Math.min(max, maxW / Math.max(1, s.length * k)))
const capsW = (s, size) => s.length * size * 0.72 // Inter 500 caps at +0.06em, measured on the sample strings

// A label over a value: Wallet's field. Right-aligned when it closes a row.
function fieldPair(x, y, label, value, c, anchor, size = 27) {
  return caps(x, y, label, c.label, 18, anchor) + text(x, y + 35, size, value, { fill: c.ink, weight: 500, family: BODY, anchor, ls: -size * 0.005 })
}

// ---------- the pass outline: rounded, with Wallet's two notches on the seam ----------
function outline(seam, n = 9) {
  return `M${R} 0H${W - R}A${R} ${R} 0 0 1 ${W} ${R}V${seam - n}A${n} ${n} 0 0 1 ${W} ${seam + n}V${H - R}A${R} ${R} 0 0 1 ${W - R} ${H}` +
    `H${R}A${R} ${R} 0 0 1 0 ${H - R}V${seam + n}A${n} ${n} 0 0 1 0 ${seam - n}V${R}A${R} ${R} 0 0 1 ${R} 0Z`
}

// ---------- QR ----------
function matrix(data, ecl) {
  const q = qrcode(0, ecl); q.addData(data); q.make()
  const n = q.getModuleCount()
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)))
}
const inFinder = (n, r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)

/** Square modules, merged into runs: what Wallet draws on its white plate. */
export function qrSquare(data, x, y, size, fill) {
  const m = matrix(data, 'M'), n = m.length, s = size / n
  let d = ''
  m.forEach((row, r) => { for (let c = 0; c < n;) { if (!row[c]) { c++; continue } let k = 1; while (c + k < n && row[c + k]) k++; d += `M${f(x + c * s)} ${f(y + r * s)}h${f(k * s)}v${f(s)}h${f(-k * s)}z`; c += k } })
  return `<path d="${d}" fill="${fill}" shape-rendering="crispEdges"/>`
}

/** Printed modules: neighbours merge into one shape and only exposed corners round, so the code
 *  reads as ink, not a grid. Finder eyes are rounded squares; the centre is cleared for the mark
 *  (error correction H keeps it readable). */
export function qrInk(data, x, y, size, fill, { hole = 0 } = {}) {
  const m = matrix(data, 'H'), n = m.length, s = size / n, rr = s * 0.42, e = 0.01
  const lo = Math.floor((n - hole) / 2), hi = lo + hole
  const dark = (r, c) => r >= 0 && c >= 0 && r < n && c < n && m[r][c] && !inFinder(n, r, c) && !(hole && r >= lo && r < hi && c >= lo && c < hi)
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!dark(r, c)) continue
    const X = x + c * s - e, Y = y + r * s - e, S = s + 2 * e
    const up = dark(r - 1, c), dn = dark(r + 1, c), lf = dark(r, c - 1), rt = dark(r, c + 1)
    const tl = !up && !lf ? rr : 0, tr = !up && !rt ? rr : 0, br = !dn && !rt ? rr : 0, bl = !dn && !lf ? rr : 0
    d += `M${f(X + tl)} ${f(Y)}H${f(X + S - tr)}${tr ? `A${f(tr)} ${f(tr)} 0 0 1 ${f(X + S)} ${f(Y + tr)}` : ''}V${f(Y + S - br)}${br ? `A${f(br)} ${f(br)} 0 0 1 ${f(X + S - br)} ${f(Y + S)}` : ''}` +
      `H${f(X + bl)}${bl ? `A${f(bl)} ${f(bl)} 0 0 1 ${f(X)} ${f(Y + S - bl)}` : ''}V${f(Y + tl)}${tl ? `A${f(tl)} ${f(tl)} 0 0 1 ${f(X + tl)} ${f(Y)}` : ''}Z`
  }
  // Eyes: a 7×7 ring and a 3×3 centre, both rounded squares.
  const rrect = (X, Y, S, r) => `M${f(X + r)} ${f(Y)}H${f(X + S - r)}A${f(r)} ${f(r)} 0 0 1 ${f(X + S)} ${f(Y + r)}V${f(Y + S - r)}A${f(r)} ${f(r)} 0 0 1 ${f(X + S - r)} ${f(Y + S)}H${f(X + r)}A${f(r)} ${f(r)} 0 0 1 ${f(X)} ${f(Y + S - r)}V${f(Y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(X + r)} ${f(Y)}Z`
  const rrectCCW = (X, Y, S, r) => `M${f(X + r)} ${f(Y)}A${f(r)} ${f(r)} 0 0 0 ${f(X)} ${f(Y + r)}V${f(Y + S - r)}A${f(r)} ${f(r)} 0 0 0 ${f(X + r)} ${f(Y + S)}H${f(X + S - r)}A${f(r)} ${f(r)} 0 0 0 ${f(X + S)} ${f(Y + S - r)}V${f(Y + r)}A${f(r)} ${f(r)} 0 0 0 ${f(X + S - r)} ${f(Y)}Z`
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const X = x + c0 * s, Y = y + r0 * s
    d += rrect(X, Y, 7 * s, 2.3 * s) + rrectCCW(X + s, Y + s, 5 * s, 1.45 * s) + rrect(X + 2 * s, Y + 2 * s, 3 * s, 0.9 * s)
  }
  return { path: `<path d="${d}" fill="${fill}"/>`, module: s, hole: hole * s }
}

// ---------- the white plate, with the brand's pixel-cut corners ----------
// Two cells come off the first row and one off the second, at each corner: it reads as a rounded
// corner at Wallet size and as knowme's square cells up close, like the Add to Wallet button.
function plate(x, y, S, cell, fill) {
  const k = cell
  const d = `M${x + 2 * k} ${y}H${x + S - 2 * k}V${y + k}H${x + S - k}V${y + 2 * k}H${x + S}V${y + S - 2 * k}H${x + S - k}V${y + S - k}H${x + S - 2 * k}V${y + S}` +
    `H${x + 2 * k}V${y + S - k}H${x + k}V${y + S - 2 * k}H${x}V${y + 2 * k}H${x + k}V${y + k}H${x + 2 * k}Z`
  return `<path d="${d}" fill="${fill}" shape-rendering="crispEdges"/>`
}

const chip = (x, y, s, c) => {
  const size = 17, w = capsW(s, size) + 32
  return { w, svg: `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="42" rx="9" fill="${c.chip}"/>` + caps(x + 16, y + 27.5, s, c.chipInk, size) }
}

function header(c, d) {
  return markPath(P, 34, 44, c.ink) + caps(W - P, 50, 'Card', c.label, 18, 'end') + text(W - P, 84, 28, d.slug, { fill: c.ink, family: TIGHT, weight: 500, anchor: 'end', ls: -0.28 })
}
function nameBlock(c, d, y) {
  const ns = fit(d.name, W - 2 * P, 86, 0.44, 48)
  return text(P, y, ns, d.name, { fill: c.ink, family: SERIF, weight: 300, ls: -ns * 0.02 }) + text(P, y + 46, 28, d.title, { fill: c.soft, family: TIGHT, weight: 400, ls: -0.23 })
}

const frame = (id, seam, body, ground, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">` +
  `<defs><clipPath id="${id}c"><path d="${outline(seam)}"/></clipPath><filter id="${id}h" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter></defs>` +
  `<g clip-path="url(#${id}c)"><rect width="${W}" height="${H}" fill="${ground}"/>${body}</g></svg>`

// ---------- A · Field ----------
export function passField(accent, d = SAMPLE) {
  const c = FIELDS[accent], id = `a-${accent}`, seam = 296
  const out = [header(c, d), nameBlock(c, d, 200)]
  let x = P
  for (const s of [d.company, d.location]) { const ch = chip(x, 318, s, c); out.push(ch.svg); x += ch.w + 10 }
  out.push(fieldPair(P, 408, 'Email', d.email, c))
  out.push(fieldPair(P, 488, 'Phone', d.phone, c), fieldPair(W - P, 488, 'Website', d.website, c, 'end'))
  const S = 256, px = (W - S) / 2, py = H - P - 42 - S
  if (c.halo) out.push(`<g filter="url(#${id}h)" opacity=".38">${plate(px, py, S, 8, '#FFFFFF')}</g>`)
  out.push(plate(px, py, S, 8, '#FFFFFF'), qrSquare(d.qr, px + 20, py + 20, S - 40, BRAND.ink))
  out.push(text(W / 2, H - P - 6, 18, d.alt, { fill: c.soft, weight: 500, anchor: 'middle' }))
  return frame(id, seam, out.join(''), c.field, `${d.name} business card, ${accent} field`)
}

// ---------- B · Dither ----------
const BAYER = [[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25], [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]]
export function passDither(accent, d = LEO) {
  const c = FIELDS[accent], id = `b-${accent}`, seam = 296, cell = 12, y0 = 304, y1 = 448
  const paper = { ...c, ink: BRAND.ink, label: BRAND.inkSoft, soft: BRAND.inkSoft }
  // The field is solid to y0, then an ordered dither thins it to nothing by y1: the colour gives way
  // to paper exactly where the QR begins, so the code sits on white without a box around it.
  let cells = `M0 0H${W}V${y0}H0Z`
  for (let r = 0; (y0 + r * cell) < y1; r++) {
    const cov = 1 - (r + 0.5) * cell / (y1 - y0)
    // Ordered threshold, loosened by a seeded jitter so the band crumbles like the brand's pixel
    // edge instead of printing as a checkerboard.
    for (let col = 0; col < Math.ceil(W / cell); col++) {
      const h = Math.imul((r + 1) * 73856093 ^ (col + 1) * 19349663, 2654435761) >>> 0
      if (0.55 * BAYER[r % 8][col % 8] / 64 + 0.45 * (h / 4294967296) < cov) cells += `M${col * cell} ${y0 + r * cell}h${cell}v${cell}h-${cell}z`
    }
  }
  const out = [`<path d="${cells}" fill="${c.field}" shape-rendering="crispEdges"/>`, header(c, d), nameBlock(c, d, 190)]
  out.push(caps(P, 280, `${d.company} · ${d.location}`, c.label, 17))
  const S = 280, px = (W - S) / 2, py = H - P - 42 - S
  out.push(fieldPair(P, 482, 'Email', d.email, paper, undefined, 24), fieldPair(W - P, 482, 'Phone', d.phone, paper, 'end', 24))
  out.push(qrSquare(d.qr, px, py, S, BRAND.ink))
  out.push(text(W / 2, H - P - 6, 18, d.alt, { fill: BRAND.inkSoft, weight: 500, anchor: 'middle' }))
  return frame(id, seam, out.join(''), BRAND.paper, `${d.name} business card, ${accent} dither`)
}

// ---------- C · Ink ----------
export function passInk(accent, d = MINA) {
  const c = FIELDS[accent], id = `c-${accent}`, seam = 652
  const S = 372, qx = (W - S) / 2, qy = 120
  const q = qrInk(d.qr, qx, qy, S, c.ink, { hole: 9 })
  const mh = q.hole * 0.78
  const out = [header(c, d), q.path, markPath(W / 2 - mh * 0.3125, qy + S / 2 - mh / 2, mh, c.ink)]
  out.push(nameBlock(c, d, 590))
  out.push(fieldPair(P, 694, 'Email', d.email, c, undefined, 25), fieldPair(P, 772, 'Phone', d.phone, c, undefined, 25), fieldPair(W - P, 772, 'Website', d.website, c, 'end', 25))
  out.push(caps(P, H - P - 6, `${d.company} · ${d.location}`, c.label, 17))
  return frame(id, seam, out.join(''), c.field, `${d.name} business card, ${accent} ink`)
}

// ================= Horizontal: the card as a long ticket, every line horizontal =================
// The card is shown for two or three seconds, long enough for a camera to find the code. So the code
// leads: large, ink on white, a clean quiet zone, at the right where the eye and the camera land. The
// words are for the moment after: the name, then one quiet row of how to reach you.
export const WW = 1200, WH = 480, WP = 44

const wideFrame = (id, body, label, shape) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WW} ${WH}" role="img" aria-label="${esc(label)}">` +
  `<defs>${shape}<filter id="${id}h" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter></defs>${body}</svg>`

// A rounded rectangle with Wallet's notches, here on the top and bottom edges at the seam.
function wideOutline(seam, n = 10, r = 24) {
  return `M${r} 0H${seam - n}A${n} ${n} 0 0 1 ${seam + n} 0H${WW - r}A${r} ${r} 0 0 1 ${WW} ${r}V${WH - r}A${r} ${r} 0 0 1 ${WW - r} ${WH}` +
    `H${seam + n}A${n} ${n} 0 0 1 ${seam - n} ${WH}H${r}A${r} ${r} 0 0 1 0 ${WH - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`
}

function wideName(c, d, y, maxW) {
  const ns = fit(d.name, maxW, 100, 0.44, 52)
  return text(WP, y, ns, d.name, { fill: c.ink, family: SERIF, weight: 300, ls: -ns * 0.02 }) +
    text(WP, y + 50, 30, [d.title, d.company].filter(Boolean).join(' · '), { fill: c.soft, family: TIGHT, weight: 400, ls: -0.3 })
}
// One row of contact details across WP..w: each column as wide as its value, the space left over
// shared equally between them, so a long email never crowds the phone number.
function wideRow(c, y, w, items, size = 24) {
  const widths = items.map(([l, v]) => Math.max(v.length * size * 0.56, capsW(l, 18)))
  const gap = Math.max(24, (w - WP - widths.reduce((a, b) => a + b, 0)) / Math.max(1, items.length - 1))
  let x = WP
  return items.map(([l, v], i) => { const s = fieldPair(x, y, l, v, c, undefined, size); x += widths[i] + gap; return s }).join('')
}

// ---------- H1 · Ticket: a paper body, a colour band, an ink stub holding the code ----------
// The stub is torn off along square teeth (the brand's pixel cells) and holds nothing but the code.
export function wideTicket(accent, d = SAM) {
  const c = FIELDS[accent], id = `t-${accent}`, split = 836, gap = 8, sx = split + gap, sw = WW - sx, band = 118
  const onBand = accent === 'cobalt' ? { ...c, ink: '#FFFFFF', label: '#B7DCF7' } : { ...c, ink: BRAND.ink }
  const paper = { ink: BRAND.ink, soft: BRAND.inkSoft, label: BRAND.inkSoft }
  const r = 22, t = 8 // corner radius, tooth size
  let teeth = ''
  for (let y = 24; y + t <= WH - 24; y += 2 * t) teeth += `<rect x="${sx}" y="${y}" width="${t / 2}" height="${t}" fill="#000"/>`
  const shape = `<clipPath id="${id}b"><rect width="${split}" height="${WH}" rx="${r}"/></clipPath>` +
    `<mask id="${id}s"><rect x="${sx}" width="${sw}" height="${WH}" rx="${r}" fill="#fff"/>${teeth}</mask>`
  const S = 292, px = sx + (sw - S) / 2, py = 44
  const body = [
    `<g clip-path="url(#${id}b)"><rect width="${split}" height="${WH}" fill="${BRAND.cream}"/><rect y="${WH - band}" width="${split}" height="${band}" fill="${c.field}"/></g>`,
    wideName(paper, d, 150, split - 2 * WP),
    // Top right of the body: a short colour bar over the mark, the card's address under it.
    `<rect x="${split - WP - 150}" y="${WP + 4}" width="112" height="22" fill="${c.field}"/>`, markPath(split - WP - 28, WP - 1, 32, BRAND.ink),
    text(split - WP, WP + 62, 22, d.slug, { fill: BRAND.ink, family: TIGHT, weight: 500, anchor: 'end', ls: -0.2 }),
    wideRow(onBand, WH - band + 46, split - WP, [['Email', d.email], ['Phone', d.phone], ['Website', d.website]], 23),
    `<g mask="url(#${id}s)"><rect x="${sx}" width="${sw}" height="${WH}" fill="${BRAND.ink}"/>${plate(px, py, S, 8, '#FFFFFF')}${qrSquare(d.qr, px + 22, py + 22, S - 44, BRAND.ink)}` +
      `<rect x="${px}" y="${WH - 74}" width="44" height="14" fill="${c.field}"/>${caps(px + S, WH - 62, 'Scan to save', 'rgba(255,255,255,.72)', 17, 'end')}</g>`,
  ]
  return wideFrame(id, body.join(''), `${d.name} business card, ${accent} ticket`, shape)
}

// ---------- H2 · Field: one colour edge to edge, the code on a pixel-cut plate at the right ----------
export function wideField(accent, d = LEO) {
  const c = FIELDS[accent], id = `w-${accent}`, seam = 800
  const S = 340, px = seam + (WW - seam - S) / 2, py = (WH - S) / 2 - 14
  const out = [`<rect width="${WW}" height="${WH}" fill="${c.field}"/>`, markPath(WP, WP, 44, c.ink), wideName(c, d, 222, seam - 2 * WP),
    wideRow(c, WH - WP - 52, seam - WP, [['Email', d.email], ['Phone', d.phone], ['Based in', d.location]], 24)]
  if (c.halo) out.push(`<g filter="url(#${id}h)" opacity=".38">${plate(px, py, S, 8, '#FFFFFF')}</g>`)
  out.push(plate(px, py, S, 8, '#FFFFFF'), qrSquare(d.qr, px + 26, py + 26, S - 52, BRAND.ink))
  out.push(text(px + S / 2, py + S + 36, 18, d.alt.replace('knowme.shipwith.si/c/', 'knowme / '), { fill: c.soft, weight: 500, anchor: 'middle' }))
  return wideFrame(id, `<g clip-path="url(#${id}c)">${out.join('')}</g>`, `${d.name} business card, ${accent} field`, `<clipPath id="${id}c"><path d="${wideOutline(seam)}"/></clipPath>`)
}

// ---------- H3 · Ink: a light field with the code printed on it, the mark at its centre ----------
export function wideInk(accent, d = MINA) {
  const c = FIELDS[accent], id = `i-${accent}`, seam = 760
  // The field is the quiet zone: at least four modules clear on every side, the card edge included.
  const S = 360, qx = WW - 56 - S, qy = (WH - S) / 2
  const q = qrInk(d.qr, qx, qy, S, c.ink, { hole: 9 }), mh = q.hole * 0.78
  const out = [`<rect width="${WW}" height="${WH}" fill="${c.field}"/>`, markPath(WP, WP, 44, c.ink), wideName(c, d, 222, seam - 2 * WP),
    wideRow(c, WH - WP - 52, seam - WP, [['Email', d.email], ['Phone', d.phone], ['Website', d.website]], 24),
    q.path, markPath(qx + S / 2 - mh * 0.3125, qy + S / 2 - mh / 2, mh, c.ink)]
  return wideFrame(id, `<g clip-path="url(#${id}c)">${out.join('')}</g>`, `${d.name} business card, ${accent} ink`, `<clipPath id="${id}c"><path d="${wideOutline(seam)}"/></clipPath>`)
}

// ---------- H4 · Dither: the field crumbles from left to right into paper, where the code sits ----------
export function wideDither(accent, d = KAI) {
  const c = FIELDS[accent], id = `d-${accent}`, cell = 16, x0 = 600, x1 = 760
  let cells = `M0 0H${x0}V${WH}H0Z`
  for (let col = 0; x0 + col * cell < x1; col++) {
    const cov = 1 - (col + 0.5) * cell / (x1 - x0)
    for (let r = 0; r < WH / cell; r++) {
      const h = Math.imul((r + 1) * 73856093 ^ (col + 1) * 19349663, 2654435761) >>> 0
      if (0.55 * BAYER[r % 8][col % 8] / 64 + 0.45 * (h / 4294967296) < cov) cells += `M${x0 + col * cell} ${r * cell}h${cell}v${cell}h-${cell}z`
    }
  }
  // Four modules of paper on every side of the code: the dither stops well short of it.
  const S = 344, px = WW - 52 - S, py = (WH - S) / 2
  const out = [`<rect width="${WW}" height="${WH}" fill="${BRAND.paper}"/>`, `<path d="${cells}" fill="${c.field}" shape-rendering="crispEdges"/>`,
    markPath(WP, WP, 44, c.ink), wideName(c, d, 222, x0 - 2 * WP),
    wideRow(c, WH - WP - 52, x0 - WP, [['Email', d.email], ['Phone', d.phone]], 24),
    qrSquare(d.qr, px, py, S, BRAND.ink)]
  return wideFrame(id, `<g clip-path="url(#${id}c)">${out.join('')}</g>`, `${d.name} business card, ${accent} dither`, `<clipPath id="${id}c"><rect width="${WW}" height="${WH}" rx="24"/></clipPath>`)
}

/** What Wallet itself draws: square modules for its own white plate (Application piece). */
const walletQr = (() => { const S = 300; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">${qrSquare('https://knowme.shipwith.si/q/theo-lund', 0, 0, S, '#000')}</svg>` })()

if (import.meta.url === `file://${process.argv[1]}`) {
  const PASSES = { walletQr }
  for (const a of ['cobalt', 'sky', 'violet']) {
    PASSES[`field-${a}`] = passField(a); PASSES[`dither-${a}`] = passDither(a); PASSES[`ink-${a}`] = passInk(a)
    PASSES[`wticket-${a}`] = wideTicket(a); PASSES[`wfield-${a}`] = wideField(a); PASSES[`wink-${a}`] = wideInk(a); PASSES[`wdither-${a}`] = wideDither(a)
  }
  { const S = 300, q = qrInk('https://knowme.shipwith.si/q/theo-lund', 0, 0, S, 'currentColor', { hole: 9 }), mh = q.hole * 0.78
    PASSES.inkQr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">${q.path}${markPath(S / 2 - mh * 0.3125, S / 2 - mh / 2, mh, 'currentColor')}</svg>` }
  PASSES.mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 80">${markPath(0, 0, 80, 'currentColor')}</svg>`
  writeFileSync(join(here, 'passes.js'), `// Generated by build-passes.mjs: do not edit.\nwindow.PASSES = ${JSON.stringify(PASSES)}\n`)
  console.log('passes.js', Object.keys(PASSES).join(' '))
}
