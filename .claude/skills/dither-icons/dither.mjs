#!/usr/bin/env node
// Dither icons: one ink. A round outline, and a halftone body made of square dots on a fixed
// half-unit grid, thresholded with an ordered Bayer 8×8 matrix so the body reads as lit from the
// top left: sparse where the light lands, dense in the shade. Every mark uses currentColor.
//
// Library:  import { ditherIcon, circle, rect } from './dither.mjs'
// CLI:      node dither.mjs <specs.mjs> [--svg dir] [--tsx file] [--sheet file.html]
//                                       [--stroke 1.5] [--cell 0.5] [--gap 1] [--light 0.5,1]
//                                       [--tone 0.08,1] [--prefix Dither]
// No dependencies. Node 18+, or any browser.


export const DEFAULTS = {
  size: 24,        // the drawing grid, viewBox 0 0 24 24
  stroke: 1.5,     // outline width in grid units
  cell: 0.5,       // dot size: 0.5 = 48 dots across a 24 grid
  gap: 1,          // clear space between a dot's edge and a line's edge
  light: [0.5, 1], // the way the light travels: from the top left, mostly downward
  tone: [0.08, 1], // ink coverage where the light lands, and in the deepest shade
}

// ── Bayer 8×8: the ordered-dither threshold matrix, values 0..63 ───────────────────────────────
export const BAYER8 = (() => {
  let m = [[0]]
  while (m.length < 8) {
    const n = m.length
    const o = Array.from({ length: n * 2 }, () => Array(n * 2))
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = m[y][x] * 4
      o[y][x] = v; o[y][x + n] = v + 2; o[y + n][x] = v + 3; o[y + n][x + n] = v + 1
    }
    m = o
  }
  return m
})()

// ── Shape helpers: they return path data, so a spec is only strings ─────────────────────────────
const f = (n) => +(+n).toFixed(3)
export const circle = (cx, cy, r) =>
  `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)}Z`
export const ellipse = (cx, cy, rx, ry) =>
  `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`
export const rect = (x, y, w, h, r = 0) => {
  if (!r) return `M${f(x)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}Z`
  r = Math.min(r, w / 2, h / 2)
  return `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}` +
    `V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}` +
    `H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`
}
export const line = (...pts) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')
export const helpers = { circle, ellipse, rect, line }

// ── Path data → polylines ───────────────────────────────────────────────────────────────────────
const ARGS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }

function tokens(d) {
  const out = []
  const re = /([a-zA-Z])|([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)/g
  let m
  while ((m = re.exec(d))) out.push(m[1] ?? +m[2])
  return out
}

/** Flatten SVG path data into subpaths of points. Curves and arcs are sampled every ~step units. */
export function flatten(d, step = 0.2) {
  const tk = tokens(d)
  const subs = []
  let cur = null, x = 0, y = 0, sx = 0, sy = 0, cmd = '', i = 0
  let lcx = 0, lcy = 0, lq = null // last cubic / quadratic control, for S and T
  const push = (px, py) => { cur.pts.push([px, py]); x = px; y = py }
  const start = (px, py) => { cur = { pts: [[px, py]], closed: false }; subs.push(cur); x = sx = px; y = sy = py }
  const seg = (len) => Math.max(2, Math.ceil(len / step))
  while (i < tk.length) {
    if (typeof tk[i] === 'string') cmd = tk[i++]
    else if (!cmd) throw new Error(`path data must start with a command: ${d.slice(0, 40)}`)
    const lc = cmd.toLowerCase(), rel = cmd !== cmd.toUpperCase() && lc !== 'z'
    const n = ARGS[lc]
    if (n === undefined) throw new Error(`unknown path command ${cmd}`)
    const a = tk.slice(i, i + n); i += n
    if (a.length < n || a.some((v) => typeof v !== 'number')) throw new Error(`bad arguments for ${cmd} in ${d.slice(0, 60)}`)
    const ox = rel ? x : 0, oy = rel ? y : 0
    let nextQ = null, nextC = null
    switch (lc) {
      case 'm': start(a[0] + ox, a[1] + oy); cmd = rel ? 'l' : 'L'; break
      case 'l': push(a[0] + ox, a[1] + oy); break
      case 'h': push(a[0] + ox, y); break
      case 'v': push(x, a[0] + oy); break
      case 'z': if (cur) { cur.closed = true; x = sx; y = sy } break
      case 'c': case 's': {
        let c1x, c1y, c2x, c2y, ex, ey
        if (lc === 'c') { [c1x, c1y, c2x, c2y, ex, ey] = [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy, a[4] + ox, a[5] + oy] }
        else { c1x = 2 * x - lcx; c1y = 2 * y - lcy; [c2x, c2y, ex, ey] = [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy] }
        const x0 = x, y0 = y
        const k = seg(Math.hypot(c1x - x0, c1y - y0) + Math.hypot(c2x - c1x, c2y - c1y) + Math.hypot(ex - c2x, ey - c2y))
        for (let j = 1; j <= k; j++) {
          const t = j / k, u = 1 - t
          push(u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex,
               u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey)
        }
        nextC = [c2x, c2y]; break
      }
      case 'q': case 't': {
        let qx, qy, ex, ey
        if (lc === 'q') { [qx, qy, ex, ey] = [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy] }
        else { [qx, qy] = lq ? [2 * x - lq[0], 2 * y - lq[1]] : [x, y]; [ex, ey] = [a[0] + ox, a[1] + oy] }
        const x0 = x, y0 = y
        const k = seg(Math.hypot(qx - x0, qy - y0) + Math.hypot(ex - qx, ey - qy))
        for (let j = 1; j <= k; j++) {
          const t = j / k, u = 1 - t
          push(u * u * x0 + 2 * u * t * qx + t * t * ex, u * u * y0 + 2 * u * t * qy + t * t * ey)
        }
        nextQ = [qx, qy]; break
      }
      case 'a': {
        const [rx0, ry0, rot, large, sweep] = a
        const ex = a[5] + ox, ey = a[6] + oy
        arc(x, y, Math.abs(rx0), Math.abs(ry0), rot, large, sweep, ex, ey, seg, push)
        break
      }
    }
    if (nextC) { lcx = nextC[0]; lcy = nextC[1] } else { lcx = x; lcy = y }
    lq = nextQ
  }
  return subs
}

// SVG 1.1 implementation notes F.6.5: endpoint to centre parameterisation.
function arc(x1, y1, rx, ry, rotDeg, large, sweep, x2, y2, seg, push) {
  if (!rx || !ry || (x1 === x2 && y1 === y2)) { push(x2, y2); return }
  const phi = (rotDeg * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi)
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam) }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
  const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den))
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (!sweep && dt > 0) dt -= 2 * Math.PI
  if (sweep && dt < 0) dt += 2 * Math.PI
  const k = seg(Math.abs(dt) * Math.max(rx, ry))
  for (let j = 1; j <= k; j++) {
    const t = t1 + (dt * j) / k
    const px = rx * Math.cos(t), py = ry * Math.sin(t)
    push(cos * px - sin * py + cx, sin * px + cos * py + cy)
  }
}

// ── Geometry tests ──────────────────────────────────────────────────────────────────────────────
function edges(subs, closeAll) {
  const out = []
  for (const { pts, closed } of subs) {
    for (let i = 0; i + 1 < pts.length; i++) out.push([pts[i], pts[i + 1]])
    if ((closed || closeAll) && pts.length > 2) out.push([pts[pts.length - 1], pts[0]])
  }
  return out
}
function winding(px, py, es) {
  let w = 0
  for (const [a, b] of es) {
    const cr = (b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])
    if (a[1] <= py) { if (b[1] > py && cr > 0) w++ } else if (b[1] <= py && cr < 0) w--
  }
  return w
}
function distance(px, py, es) {
  let best = Infinity
  for (const [a, b] of es) {
    const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy
    const t = l2 ? Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / l2)) : 0
    const d = Math.hypot(px - a[0] - t * vx, py - a[1] - t * vy)
    if (d < best) best = d
  }
  return best
}

const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v])

// ── The icon ────────────────────────────────────────────────────────────────────────────────────
/**
 * spec: {
 *   name:    'wallet'                       file and component name (kebab-case)
 *   body:    d | d[]                         the regions that get the halftone (filled, nonzero)
 *   hole:    d | d[]                         regions taken out of the body (no dots there)
 *   stroke:  d | d[]                         outlines, drawn round at opts.stroke
 *   fill:    d | d[]                         small solid marks (pips, dots, a keyhole); dots keep clear
 *   light:   [x, y]                          per-icon override of the light direction
 *   tone:    [lo, hi]                        per-icon override of the coverage ramp
 *   gap:     number                          per-icon override of the clearance, for narrow bodies
 * }
 * Returns { name, dots, strokes, fills, count } — the parts — and .svg(attrs) for markup.
 */
export function ditherIcon(spec, options = {}) {
  const o = { ...DEFAULTS, ...options }
  const light = spec.light ?? o.light, tone = spec.tone ?? o.tone
  const body = list(spec.body).flatMap((d) => flatten(d))
  const holes = list(spec.hole).flatMap((d) => flatten(d))
  const strokes = list(spec.stroke), fills = list(spec.fill)
  const bodyE = edges(body, true), holeE = edges(holes, true)
  const strokeE = edges(strokes.flatMap((d) => flatten(d)), false)
  const fillE = edges(fills.flatMap((d) => flatten(d)), true)
  // Clearance is measured from the dot's edge: half the stroke + the gap + half a dot from the line's centre.
  const gap = spec.gap ?? o.gap, keep = o.stroke / 2 + gap + o.cell / 2

  // Light: project the body's bounding box onto the light direction; t runs 0 (lit) → 1 (shade).
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const { pts } of body) for (const [px, py] of pts) {
    if (px < x0) x0 = px; if (py < y0) y0 = py; if (px > x1) x1 = px; if (py > y1) y1 = py
  }
  const ll = Math.hypot(light[0], light[1]) || 1, lx = light[0] / ll, ly = light[1] / ll
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([cx, cy]) => cx * lx + cy * ly)
  const pMin = Math.min(...corners), pMax = Math.max(...corners)

  const c = o.cell, n = Math.round(o.size / c)
  const rows = []
  let count = 0
  for (let iy = 0; iy < n; iy++) {
    const row = []
    for (let ix = 0; ix < n; ix++) {
      const px = (ix + 0.5) * c, py = (iy + 0.5) * c
      if (px < x0 || px > x1 || py < y0 || py > y1) continue
      if (!winding(px, py, bodyE)) continue
      if (holeE.length && winding(px, py, holeE)) continue
      if (strokeE.length && distance(px, py, strokeE) < keep) continue
      if (fillE.length && (winding(px, py, fillE) || distance(px, py, fillE) < gap + c / 2)) continue
      const t = pMax > pMin ? (px * lx + py * ly - pMin) / (pMax - pMin) : 0.5
      const cover = tone[0] + (tone[1] - tone[0]) * t
      if (BAYER8[iy % 8][ix % 8] + 0.5 < cover * 64) { row.push(ix); count++ }
    }
    rows.push(row)
  }

  // One path for every dot: runs of neighbours along a row become one rectangle.
  let dots = ''
  rows.forEach((row, iy) => {
    for (let k = 0; k < row.length;) {
      let e = k
      while (e + 1 < row.length && row[e + 1] === row[e] + 1) e++
      const w = (e - k + 1) * c
      dots += `M${f(row[k] * c)} ${f(iy * c)}h${f(w)}v${f(c)}h${f(-w)}Z`
      k = e + 1
    }
  })

  const icon = { name: spec.name, size: o.size, stroke: o.stroke, dots, strokes, fills, count }
  icon.svg = (attrs = {}) => toSvg(icon, attrs)
  return icon
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** Plain SVG markup. attrs: { width, height, title, class } */
export function toSvg(icon, { width = icon.size, height = width, title, class: cls } = {}) {
  const a11y = title ? ` role="img" aria-label="${esc(title)}"` : ' aria-hidden="true"'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${icon.size} ${icon.size}" width="${width}" height="${height}" fill="none"${cls ? ` class="${esc(cls)}"` : ''}${a11y}>` +
    (title ? `<title>${esc(title)}</title>` : '') +
    (icon.dots ? `<path d="${icon.dots}" fill="currentColor" shape-rendering="crispEdges"/>` : '') +
    (icon.strokes.length ? `<g stroke="currentColor" stroke-width="${icon.stroke}" stroke-linecap="round" stroke-linejoin="round">${icon.strokes.map((d) => `<path d="${d}"/>`).join('')}</g>` : '') +
    (icon.fills.length ? `<g fill="currentColor">${icon.fills.map((d) => `<path d="${d}"/>`).join('')}</g>` : '') +
    `</svg>`
}

const pascal = (s) => s.replace(/(^|[-_ ])(\w)/g, (_, __, ch) => ch.toUpperCase())

/** One TSX module: a component per icon, sized by `size`, coloured by CSS `color`. */
export function toTsx(icons, prefix = 'Dither') {
  const head = `// Generated by dither.mjs. Edit the specs and regenerate; do not edit by hand.\n` +
    `import type { ReactNode, SVGProps } from 'react'\n\n` +
    `export type DitherIconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number; title?: string }\n\n` +
    `function frame({ size = 24, title, ...rest }: DitherIconProps, inner: ReactNode) {\n` +
    `  return (\n` +
    `    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })} {...rest}>\n` +
    `      {title ? <title>{title}</title> : null}\n      {inner}\n    </svg>\n  )\n}\n\n`
  const body = icons.map((ic) => {
    const parts = []
    if (ic.dots) parts.push(`<path d="${ic.dots}" fill="currentColor" shapeRendering="crispEdges" />`)
    if (ic.strokes.length) parts.push(`<g stroke="currentColor" strokeWidth={${ic.stroke}} strokeLinecap="round" strokeLinejoin="round">${ic.strokes.map((d) => `<path d="${d}" />`).join('')}</g>`)
    if (ic.fills.length) parts.push(`<g fill="currentColor">${ic.fills.map((d) => `<path d="${d}" />`).join('')}</g>`)
    return `export const ${prefix}${pascal(ic.name)}Icon = (p: DitherIconProps) => frame(p, <>${parts.join('')}</>)\n`
  }).join('')
  const map = `\nexport const DITHER_ICONS = {\n${icons.map((ic) => `  '${ic.name}': ${prefix}${pascal(ic.name)}Icon,`).join('\n')}\n} as const\nexport type DitherIconName = keyof typeof DITHER_ICONS\n`
  return head + body + map
}

/** A contact sheet: every icon at 16, 24, 32 and 48 on dark and light grounds. */
export function toSheet(icons, title = 'Dither icons') {
  const grounds = [['#151515', '#efefef'], ['#fcfcfc', '#0a0a0a'], ['#0A1FCA', '#ffffff'], ['#F2F2F0', '#111111']]
  const cell = (ic, s) => `<div class="c"><div class="i" style="width:${s}px;height:${s}px">${ic.svg({ width: s })}</div><span>${s}</span></div>`
  const block = ([bg, ink]) => `<section style="background:${bg};color:${ink}">` +
    icons.map((ic) => `<figure><div class="big">${ic.svg({ width: 96 })}</div><div class="ramp">${[16, 24, 32, 48].map((s) => cell(ic, s)).join('')}</div><figcaption>${esc(ic.name)}</figcaption></figure>`).join('') +
    `</section>`
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{margin:0;font:12px/1.3 Inter,system-ui,sans-serif}
section{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:12px;padding:24px}
figure{margin:0;padding:14px;border:1px dashed color-mix(in srgb,currentColor 18%,transparent);border-radius:18px;display:grid;gap:10px;justify-items:center}
.big{width:96px;height:96px}.ramp{display:flex;align-items:end;gap:12px}.c{display:grid;justify-items:center;gap:4px}
.c span,figcaption{opacity:.55;font-variant-numeric:tabular-nums}svg{display:block}
</style></head><body>${grounds.map(block).join('')}</body></html>`
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────
async function cli(argv) {
  const { writeFile, mkdir } = await import('node:fs/promises')
  const { resolve, join, dirname } = await import('node:path')
  const { pathToFileURL } = await import('node:url')
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  if (!args._[0]) {
    console.error('usage: node dither.mjs <specs.mjs> [--svg dir] [--tsx file] [--sheet file.html] [--stroke 1.5] [--cell 0.5] [--gap 1] [--light 0.5,1] [--tone 0.08,1] [--prefix Dither]')
    process.exit(1)
  }
  const pair = (s) => s.split(',').map(Number)
  const opts = {}
  if (args.stroke) opts.stroke = +args.stroke
  if (args.cell) opts.cell = +args.cell
  if (args.gap) opts.gap = +args.gap
  if (args.light) opts.light = pair(args.light)
  if (args.tone) opts.tone = pair(args.tone)

  const mod = await import(pathToFileURL(resolve(args._[0])).href)
  let specs = mod.default
  if (typeof specs === 'function') specs = specs(helpers)
  if (!Array.isArray(specs)) specs = Object.entries(specs).map(([name, s]) => ({ name, ...s }))
  const icons = specs.map((s) => ditherIcon(s, opts))

  if (args.svg) {
    await mkdir(args.svg, { recursive: true })
    await Promise.all(icons.map((ic) => writeFile(join(args.svg, `${ic.name}.svg`), ic.svg({ title: ic.name }) + '\n')))
  }
  if (args.tsx) { await mkdir(dirname(resolve(args.tsx)), { recursive: true }); await writeFile(args.tsx, toTsx(icons, args.prefix)) }
  if (args.sheet) { await mkdir(dirname(resolve(args.sheet)), { recursive: true }); await writeFile(args.sheet, toSheet(icons)) }
  for (const ic of icons) console.log(`${ic.name.padEnd(16)} ${String(ic.count).padStart(4)} dots`)
  if (!args.svg && !args.tsx && !args.sheet) console.log('\n(nothing written: pass --svg, --tsx or --sheet)')
}

const isMain = typeof process !== 'undefined' && process.argv?.[1] &&
  import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href
if (isMain) cli(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1) })
