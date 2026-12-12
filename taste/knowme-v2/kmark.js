// KMark: the v2 mark construction. A bitmap of cells, sheared so every column rises S per unit of x,
// traced as one outline (corner-touching cells join), reflex corners filleted. Shared by node and the canvas.
(function (g) {
  function outline(rows) {
    const H = rows.length, W = Math.max(...rows.map(r => r.length))
    const on = (r, c) => r >= 0 && r < H && c >= 0 && c < W && rows[r][c] === '#'
    const edges = []
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (on(r, c)) {
      if (!on(r - 1, c)) edges.push([[c + 1, r], [c, r]])
      if (!on(r, c - 1)) edges.push([[c, r], [c, r + 1]])
      if (!on(r + 1, c)) edges.push([[c, r + 1], [c + 1, r + 1]])
      if (!on(r, c + 1)) edges.push([[c + 1, r + 1], [c + 1, r]])
    }
    const key = p => p[0] + ',' + p[1], out = new Map()
    edges.forEach((e, i) => { const k = key(e[0]); if (!out.has(k)) out.set(k, []); out.get(k).push(i) })
    const turn = (d, e) => { const n = [e[1][0] - e[0][0], e[1][1] - e[0][1]], z = d[0] * n[1] - d[1] * n[0]; return z > 0 ? -1 : z < 0 ? 1 : 0 }
    const used = new Set(), loops = []
    for (let i = 0; i < edges.length; i++) {
      if (used.has(i)) continue
      const loop = []; let cur = i
      while (!used.has(cur)) {
        used.add(cur); const [a, b] = edges[cur]; loop.push(a)
        const c = (out.get(key(b)) || []).filter(j => !used.has(j))
        if (!c.length) break
        const d = [b[0] - a[0], b[1] - a[1]]
        c.sort((j, k) => turn(d, edges[j]) - turn(d, edges[k])); cur = c[0] // right turn first: kissing cells join
      }
      loops.push(loop.filter((b, i) => { const a = loop[(i - 1 + loop.length) % loop.length], c = loop[(i + 1) % loop.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0 }))
    }
    return loops
  }
  const n2 = v => +v.toFixed(2), f = p => n2(p[0]) + ' ' + n2(p[1])
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const unit = (a, b) => { const l = len(a, b); return [(a[0] - b[0]) / l, (a[1] - b[1]) / l] }
  // o: { S slope, CW cell width, cell px, r fillet (in cells), ox, oy }
  function geometry(rows, o = {}) {
    const S = o.S ?? 0.8, CW = o.CW ?? 1.25, cell = o.cell ?? 10, rj = (o.r ?? 0.14) * cell
    const map = ([x, y]) => [(o.ox || 0) + x * CW * cell, (o.oy || 0) + (y - S * x * CW) * cell]
    let d = ''; const verts = [], fillets = []
    for (const L0 of outline(rows)) {
      const L = L0.map(map), n = L.length
      for (let i = 0; i < n; i++) {
        const P = L[i], Q = L[(i - 1 + n) % n], R = L[(i + 1) % n]
        const z = (P[0] - Q[0]) * (R[1] - P[1]) - (P[1] - Q[1]) * (R[0] - P[0])
        verts.push(P)
        if (!(z > 0 && rj > 0)) { d += (i ? 'L' : 'M') + f(P); continue }
        const u = unit(Q, P), v = unit(R, P), th = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])))
        const dd = Math.min(rj / Math.tan(th / 2), len(Q, P) / 2, len(R, P) / 2), rr = dd * Math.tan(th / 2)
        const T1 = [P[0] + u[0] * dd, P[1] + u[1] * dd], T2 = [P[0] + v[0] * dd, P[1] + v[1] * dd]
        const b = [u[0] + v[0], u[1] + v[1]], bl = Math.hypot(b[0], b[1]), h = rr / Math.sin(th / 2)
        fillets.push({ c: [P[0] + b[0] / bl * h, P[1] + b[1] / bl * h], r: rr, t: [T1, T2] })
        d += (i ? 'L' : 'M') + f(T1) + 'A' + n2(rr) + ' ' + n2(rr) + ' 0 0 1 ' + f(T2)
      }
      d += 'Z'
    }
    return { d, verts, fillets }
  }
  // tight box, in cells, from the traced outline
  function box(rows, o = {}) {
    const v = geometry(rows, { ...o, cell: 1, r: 0 }).verts, xs = v.map(p => p[0]), ys = v.map(p => p[1])
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
  }
  function svg(rows, o = {}) {
    const cell = 10, b = box(rows, o), p = o.pad ?? 0
    const vb = [(b.x - p) * cell, (b.y - p) * cell, (b.w + 2 * p) * cell, (b.h + 2 * p) * cell].map(n2).join(' ')
    const size = o.h ? ` height="${o.h}"` : o.w ? ` width="${o.w}"` : ''
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${size} role="img" aria-label="${o.label || 'knowme'}"><path fill="${o.color || 'currentColor'}" d="${geometry(rows, { ...o, cell }).d}"/></svg>`
  }
  g.KMark = {
    outline, geometry, box, svg,
    DIRS: {
      band: { rows: ['#...', '#.##', '##..', '#.#.', '#.#.'], CW: 1.25, r: 0.14 },
      sheared: { rows: ['#...#', '#..#.', '###..', '#..#.', '#...#'], CW: 1.25, r: 0.14 },
      ribbon: { rows: ['##...', '..###', '....#'], CW: 0.625, r: 0.14 },
      kiss: { rows: ['##..', '##..', '..##', '..##'], CW: 1.25, r: 0.14 },
    },
  }
})(typeof window !== 'undefined' ? window : globalThis)
