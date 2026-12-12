// The knowme garden: a pixel-art classical landscape painted cell by cell into a
// small buffer and shown scaled up with crisp pixels. Sky in dithered bands,
// cumulus clouds lit from above, rose mountains over a strip of sea, cypresses,
// a fluted column, and in the middle, on a plinth, a business card standing
// like a statue. Pure function of (size, time): the landing hero, the brand
// canvas and the OG image all paint it with the same code.

import { MARK_POLY } from './brand'

// Even-odd point-in-polygon on the mark's outline (cells), for drawing it in pixels.
const inside = (x: number, y: number) => {
  let c = false
  for (let i = 0, j = MARK_POLY.length - 1; i < MARK_POLY.length; j = i++) {
    const [xi, yi] = MARK_POLY[i]!, [xj, yj] = MARK_POLY[j]!
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

type RGB = [number, number, number]
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const P = Object.fromEntries(Object.entries({
  sky0: '#1C86C4', sky1: '#3FA2D6', sky2: '#7CC2E8', sky3: '#BFE1F2',
  cloudLit: '#FFFDF2', cloudMid: '#F1E9D3', cloudShade: '#D3D2CF', cloudDeep: '#AFBDCB',
  mtnLit: '#DCC1CB', mtn: '#C49FB4', mtnShade: '#A9849E',
  sea0: '#2B85B8', sea1: '#1D6797', seaLit: '#8CCBEA',
  far: '#A7B85E', gold: '#CDB843', goldLit: '#E6D46A', near: '#7A9A40', nearDeep: '#557832', grassDark: '#3E5F2E',
  bush: '#2D5934', bushLit: '#4E8443', bushTop: '#77A552',
  cyp0: '#17301F', cyp1: '#27492F', cyp2: '#3E6C3E', cyp3: '#6C9A4F',
  stone: '#EEE4C8', stoneMid: '#D7C8A2', stoneShade: '#AE9C7A', stoneDeep: '#857559',
  path: '#EBDDB0', pathShade: '#D4BF8A',
  card: '#FFFFFF', cardEdge: '#D9DCE6', cobalt: '#0A1FCA', ink: '#111111', lineSoft: '#9AA0B5',
  red: '#E0603A', white: '#FFF6E2', violet: '#9C74CF', bird: '#FFFFFF',
}).map(([k, v]) => [k, hex(v)])) as Record<string, RGB>

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + 0.5) / 16)
const dith = (a: number, x: number, y: number) => a > BAYER[(y & 3) * 4 + (x & 3)]!
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))

export type SceneOpts = { card?: boolean }

export function paintScene(img: { data: Uint8ClampedArray; width: number; height: number }, time = 0, o: SceneOpts = {}) {
  const W = img.width, H = img.height, D = img.data
  const set = (x: number, y: number, c: RGB) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const i = (y * W + x) * 4
    D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255
  }
  const horizon = Math.round(H * 0.6), sea = Math.round(H * 0.655)
  const U = H // shapes are sized in heights, placed in widths, so any aspect works
  const ridge = (x: number) => H * (0.5 + 0.035 * Math.sin(x / W * 5.3 + 1.2) + 0.022 * Math.sin(x / W * 13.7 + 0.4) + 0.012 * Math.sin(x / W * 31))

  // Sky, mountains, sea, ground.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c: RGB
    if (y < horizon) {
      const r = ridge(x)
      if (y >= r) {
        const k = (y - r) / (horizon - r + 1)
        c = dith(k * 1.4 - 0.2, x, y) ? P.mtnShade! : dith(0.75 - k, x, y) ? P.mtn! : P.mtnLit!
        if (y < r + 2 && dith(0.6, x, y)) c = P.mtnLit!
      } else {
        const t = clamp(y / horizon) * 3, b = Math.min(2, Math.floor(t))
        const band = [P.sky0!, P.sky1!, P.sky2!, P.sky3!]
        c = dith(t - b, x, y) ? band[b + 1]! : band[b]!
      }
    } else if (y < sea) {
      const shimmer = hash(x, y + Math.floor(time * 2)) > 0.93
      c = shimmer ? P.seaLit! : dith((y - horizon) / (sea - horizon), x, y) ? P.sea1! : P.sea0!
    } else {
      const k = (y - sea) / (H - sea)
      const ramp = [P.far!, P.gold!, P.goldLit!, P.near!, P.nearDeep!]
      const t = clamp(k * 1.15) * 4, b = Math.min(3, Math.floor(t))
      c = dith(t - b, x, y) ? ramp[b + 1]! : ramp[b]!
      const n = hash(x, y)
      if (n > 0.9 - k * 0.15) c = P.grassDark!
      if (k > 0.35 && n > 0.992) c = [P.red!, P.white!, P.violet!][Math.floor(hash(y, x) * 3)]!
    }
    set(x, y, c)
  }

  // Clouds drift right, slowly, and wrap.
  const drift = (time * 0.6) % (W + U)
  // A cloud is one mask of puffs, shaded by depth below its own top edge, so the top is lit
  // and the underside goes cool and flat.
  const cloud = (cx: number, base: number, puffs: [number, number, number][]) => {
    const pts = puffs.map(([dx, dy, r0]) => ({ r: r0 * U, x: ((cx + dx * U + drift) % (W + U * 0.6)) - U * 0.3, y: base + dy * U }))
    const x0 = Math.floor(Math.min(...pts.map(p => p.x - p.r))), x1 = Math.ceil(Math.max(...pts.map(p => p.x + p.r)))
    const y0 = Math.floor(Math.min(...pts.map(p => p.y - p.r)))
    const thick = base - y0
    for (let x = x0; x <= x1; x++) {
      let top = -1
      for (let y = y0; y <= base; y++) {
        let best = -1, bp = pts[0]!
        for (const p of pts) { const d = 1 - Math.hypot(x - p.x, y - p.y) / p.r; if (d > best) { best = d; bp = p } }
        if (best < 0) continue
        if (top < 0) top = y
        const depth = (y - top) / Math.max(4, thick * 0.55)
        const rim = clamp((bp.y - y) / bp.r) // upper half of each puff catches light
        const lit = clamp(1 - depth * 0.9 + rim * 0.35 - (y - y0) / thick * 0.25)
        let c: RGB = dith(lit * 1.3 - 0.2, x, y) ? P.cloudLit! : P.cloudMid!
        if (lit < 0.32) c = dith(lit / 0.32, x, y) ? P.cloudMid! : P.cloudShade!
        if (y > base - U * 0.025 && dith((y - (base - U * 0.025)) / (U * 0.025), x, y)) c = P.cloudDeep!
        set(x, y, c)
      }
    }
  }
  cloud(W * 0.68, H * 0.3, [[0, -0.02, 0.1], [0.09, -0.08, 0.13], [0.2, -0.04, 0.11], [0.3, 0, 0.08], [0.14, -0.17, 0.09], [-0.09, 0.01, 0.07]])
  cloud(W * 0.1, H * 0.22, [[0, 0, 0.06], [0.06, -0.04, 0.07], [0.13, 0, 0.05]])

  // Birds: three small chevrons crossing the sky.
  for (let i = 0; i < 3; i++) {
    const bx = Math.floor(((time * (5 + i * 1.5) + i * W * 0.31) % (W + 20)) - 10), by = Math.floor(H * (0.12 + i * 0.07) + Math.sin(time * 1.3 + i) * 1.5)
    const flap = Math.floor(time * 3 + i) % 2
    set(bx - 1, by - flap, P.bird!); set(bx, by, P.bird!); set(bx + 1, by - flap, P.bird!)
  }

  // Hedges along the shore.
  for (let x = 0; x < W; x++) {
    const top = horizon + 1 - Math.round(3 + 3 * Math.abs(Math.sin(x * 0.17)) + 2 * Math.sin(x * 0.05))
    for (let y = top; y < sea + 2; y++) {
      const t = (y - top) / 6
      set(x, y, t < 0.25 && dith(0.6, x, y) ? P.bushTop! : dith(t, x, y) ? P.bush! : P.bushLit!)
    }
  }

  // The gravel path to the plinth.
  const cx = Math.round(W / 2)
  for (let y = Math.round(H * 0.76); y < H; y++) {
    const k = (y - H * 0.76) / (H * 0.24), hw = U * (0.05 + k * 0.16)
    for (let x = Math.floor(cx - hw); x <= cx + hw; x++) set(x, y, dith(0.25 + Math.abs(x - cx) / hw * 0.5, x, y) ? P.pathShade! : P.path!)
  }

  // Cypresses: dark flames, lit from the left.
  const cypress = (u: number, top: number, w: number) => {
    const x0 = W * u, y0 = H * top, base = H * 0.8, hw0 = w * U
    for (let y = Math.floor(y0); y < base; y++) {
      const t = (y - y0) / (base - y0), hw = hw0 * Math.sin(Math.PI * Math.pow(t, 0.62)) * (0.9 + 0.1 * Math.sin(y * 0.9))
      for (let x = Math.floor(x0 - hw); x <= x0 + hw; x++) {
        const side = (x - x0) / Math.max(1, hw), n = hash(Math.floor(x / 2), Math.floor(y / 2))
        const light = clamp(0.55 - side * 0.5 + (n - 0.5) * 0.5 - t * 0.15)
        const band = [P.cyp0!, P.cyp1!, P.cyp2!, P.cyp3!], f = light * 3, b = Math.min(2, Math.floor(f))
        set(x, y, dith(f - b, x, y) ? band[b + 1]! : band[b]!)
      }
    }
  }
  cypress(0.06, 0.06, 0.06); cypress(0.15, 0.2, 0.048); cypress(0.93, 0.04, 0.065); cypress(0.86, 0.24, 0.045)

  // A fluted column, its shadow side to the right.
  const column = (u: number, top: number) => {
    const x0 = Math.round(W * u), hw = Math.round(U * 0.035), y0 = Math.round(H * top), base = Math.round(H * 0.79)
    for (let y = y0; y < base; y++) for (let x = x0 - hw - 2; x <= x0 + hw + 2; x++) {
      const capital = y < y0 + 4, plinth = y > base - 4
      if (!capital && !plinth && Math.abs(x - x0) > hw) continue
      const rel = (x - x0) / (hw + 2)
      let c = (x - x0 + 64) % 3 === 0 ? P.stoneMid! : P.stone!
      if (rel > 0.35) c = dith(rel, x, y) ? P.stoneShade! : P.stoneMid!
      if (capital && y === y0 + 3) c = P.stoneShade!
      set(x, y, c)
    }
  }
  column(0.76, 0.2)

  // The plinth and its steps.
  const pw = Math.round(U * 0.12), ptop = Math.round(H * 0.6), pbase = Math.round(H * 0.79)
  for (let y = ptop; y < pbase; y++) {
    const step = y > pbase - 4 ? 6 : y > pbase - 8 ? 3 : 0
    for (let x = cx - pw - step; x <= cx + pw + step; x++) {
      const rel = (x - cx) / (pw + step)
      let c = rel > 0.55 ? (dith(rel, x, y) ? P.stoneShade! : P.stoneMid!) : P.stone!
      if (y === ptop || y === ptop + 3 || y === pbase - 4 || y === pbase - 8) c = P.stoneShade!
      if (y > ptop + 6 && y < pbase - 10 && Math.abs(x - cx) < pw - 3 && (y === ptop + 7 || y === pbase - 11 || Math.abs(Math.abs(x - cx) - (pw - 4)) < 1)) c = P.stoneMid!
      set(x, y, c)
    }
  }
  // Its shadow falls on the grass to the right.
  for (let y = pbase - 2; y < pbase + 3; y++) for (let x = cx + pw + 6; x < cx + pw + 6 + U * 0.12; x++) if (dith(0.55, x, y)) set(x, y, P.grassDark!)

  // The card, standing on the plinth.
  if (o.card !== false) {
    const cw = Math.round(U * 0.36), ch = Math.round(U * 0.22), x1 = cx - Math.round(cw / 2), y1 = ptop - ch
    for (let y = y1; y < ptop; y++) for (let x = x1; x < x1 + cw; x++) {
      const edge = x === x1 + cw - 1 || y === ptop - 1
      set(x, y, edge ? P.cardEdge! : P.card!)
    }
    const mh = Math.max(8, Math.round(ch * 0.4)), cell = mh / 8 // the mark, 40% of the card's height
    // The band K, rasterized: a pixel is on when its centre falls inside the mark's outline (5 x 8 cells).
    for (let j = 0; j < mh; j++) for (let i = 0; i < Math.ceil(5 * cell); i++) {
      if (inside((i + 0.5) / cell, (j + 0.5) / cell)) set(x1 + 3 + i, y1 + 3 + j, P.cobalt!)
    }
    const ly = y1 + 3 + mh + 3
    for (let x = x1 + 3; x < x1 + Math.round(cw * 0.55); x++) { set(x, ly, P.ink!); set(x, ly + 1, P.ink!) }
    for (let x = x1 + 3; x < x1 + Math.round(cw * 0.38); x++) set(x, ly + 4, P.lineSoft!)
    const q = Math.round(ch * 0.42), qx = x1 + cw - q - 3, qy = ptop - q - 3
    for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) {
      // Three 5 x 5 finder squares (ring and centre), the rest noise.
      const fx = x < 5 ? x : x >= q - 5 ? x - (q - 5) : -1, fy = y < 5 ? y : y >= q - 5 ? y - (q - 5) : -1
      const finder = fx >= 0 && fy >= 0 && !(x >= q - 5 && y >= q - 5)
      const on = finder ? (fx === 0 || fy === 0 || fx === 4 || fy === 4 || (fx === 2 && fy === 2)) : (x > 5 || y > 5) && hash(x + 3, y + 7) > 0.5
      if (on) set(qx + x, qy + y, P.ink!)
    }
  }
}

// Draws the scene into a canvas at a buffer `rows` tall, wide enough for the
// canvas's own aspect; CSS scales it up with image-rendering: pixelated.
export function sceneBuffer(aspect: number, rows = 160) {
  const height = rows, width = Math.max(40, Math.round(rows * aspect))
  return { width, height }
}
