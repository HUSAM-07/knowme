// Builds taste/knowme-v2/index.html. Run: node build.mjs
import fs from 'fs'
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '')
const KM_SRC = fs.readFileSync(`${ROOT}/knowme-v2/kmark.js`, 'utf8')
await import(`${ROOT}/knowme-v2/kmark.js`)
const K = globalThis.KMark, D = K.DIRS
const v1 = fs.readFileSync(`${ROOT}/knowme/index.html`, 'utf8')
const tpl = id => v1.match(new RegExp(`<template id="${id}"[\\s\\S]*?</template>`))[0]

const n2 = v => +v.toFixed(2)
const mark = (k, o = {}) => K.svg(D[k].rows, { ...D[k], ...o })
const COBALT = '#0A1FCA', PAPER = '#FFFFFF', INK = '#111111', SKY = '#B7DCF7', SLATE = '#B7C3C3', PLATE = '#F5F5F3'

// ---------- Signature: the construction plate ----------
function plate() {
  const W = 960, H = 600, cell = 52, d = D.band, CW = d.CW, S = 0.8
  const b = K.box(d.rows, d)
  const ox = W / 2 - (b.w * cell) / 2, oy = H / 2 - (b.y + b.h / 2) * cell
  const g = K.geometry(d.rows, { ...d, cell, ox, oy })
  const cols = Math.max(...d.rows.map(r => r.length)), rows = d.rows.length
  let guides = ''
  for (let c = 0; c <= cols; c++) { const x = n2(ox + c * CW * cell); guides += `<path d="M${x} 0V${H}"/>` }
  for (let r = -3; r <= rows + 3; r++) { const y0 = oy + r * cell; guides += `<path d="M0 ${n2(y0 + S * ox)}L${W} ${n2(y0 - S * (W - ox))}"/>` }
  for (const y of [oy + b.y * cell, oy + (b.y + b.h) * cell]) guides += `<path d="M0 ${n2(y)}H${W}"/>`
  const seen = new Set(); let pts = ''
  for (const [x, y] of g.verts) { const k = `${n2(x)},${n2(y)}`; if (seen.has(k)) continue; seen.add(k); pts += `<rect x="${n2(x - 3)}" y="${n2(y - 3)}" width="6" height="6"/>` }
  let fil = ''
  for (const f of g.fillets) {
    fil += `<circle class="fc" cx="${n2(f.c[0])}" cy="${n2(f.c[1])}" r="${n2(f.r)}"/>`
    for (const t of f.t) fil += `<circle class="ft" cx="${n2(t[0])}" cy="${n2(t[1])}" r="3.2"/>`
  }
  // angle callout at the stem's bottom-left corner
  const ax = ox, ay = oy + rows * cell, ar = 64, ang = Math.atan(S)
  const arc = `<path class="ang" d="M${n2(ax + ar)} ${n2(ay)}A${ar} ${ar} 0 0 0 ${n2(ax + ar * Math.cos(ang))} ${n2(ay - ar * Math.sin(ang))}"/><path class="ang" d="M${n2(ax)} ${n2(ay)}H${n2(ax + ar + 26)}"/>`
  const lab = `<text x="${n2(ax + ar + 10)}" y="${n2(ay - 14)}">38.66°</text>
    <text x="${n2(ox + 4 * CW * cell + 18)}" y="${n2(oy - 1.6 * cell)}">rise 4 : run 5</text>
    <text x="${n2(ox - 120)}" y="${n2(oy + 0.2 * cell)}">cell 5 : 4</text>
    <text x="${n2(ox + 2 * CW * cell + 22)}" y="${n2(oy + 2.4 * cell)}">weld r 0.14 cell</text>`
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Construction drawing of the knowme v2 mark: a K of a vertical stem, a rising band and a short leg on a grid of vertical and 38.66 degree guides, its corner joins welded by small fillets">
  <rect width="${W}" height="${H}" fill="${SLATE}"/>
  <g stroke="rgb(17 17 17 / .18)" stroke-width="1" fill="none">${guides}</g>
  <path fill="${PLATE}" d="${g.d}"/>
  <g fill="none" stroke="#2A2F2F" stroke-width="1">${fil.replace(/class="ft"/g, 'class="ft" fill="#9DBF7E" stroke="#6E8F58"')}</g>
  <g fill="${INK}">${pts}</g>
  <g fill="none" stroke="#2A2F2F" stroke-width="1">${arc}</g>
  <g font-family="Inter, sans-serif" font-size="11" fill="#3C4646" letter-spacing=".02em">${lab}</g>
</svg>`
}

// ---------- pieces ----------
const head = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Taste · knowme v2 mark</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Inter+Tight:wght@300;400;500&family=Newsreader:opsz,wght@6..72,300;6..72,400&display=swap">
<style>
  :root {
    --taste-ground: #F2F2F0;
    --taste-paper: #FFFFFF;
    --taste-ink: #111111;
    --taste-ink-soft: #686868;
    --taste-line: #E3E3DF;
    --taste-accent: #0A1FCA;
    --taste-field: #B7DCF7;
    --taste-slate: #B7C3C3;
    --taste-plate: #F5F5F3;
    --taste-serif: 'Newsreader', 'Times New Roman', serif;
    --taste-sans: 'Inter Tight', 'Helvetica Neue', Arial, sans-serif;
    --taste-body: 'Inter', 'Helvetica Neue', Arial, sans-serif;
    --taste-ease: cubic-bezier(.2,.7,.1,1);
  }
</style>
<script>${KM_SRC.trim()}
</script>
<script src="canvas.js"></script>
</head>
<body>
<!--
TASTE · knowme v2 mark
Source:   one construction drawing supplied by the user (a three-band M on a grey-green grid: parallel 38.66° diagonals, vertical
          stems, corner joins welded by small fillets), applied to the knowme K · captured 2026-12-08
          source.png is the reference: not committed, remove it before sharing
Feels:    the K leaning into motion, its arm one rising band like a card being handed over; calm, engineered, drawn like a plate
Rules:    - Every diagonal rises 4 in 5 (38.66°); every other edge is vertical; nothing in the mark is horizontal
          - Cells are 5:4 wide, so a column rises exactly one cell height; strokes are one cell thick
          - Cells touching at a corner weld with a fillet of 0.14 cell; outer corners stay sharp, nothing else is rounded
          - Mark cobalt #0A1FCA on paper; paper on cobalt or ink; the plate is #F5F5F3 on slate #B7C3C3 with 1px guides at 18% ink
          - Lockup: mark 1.15× the cap height of "knowme" (Inter Tight 500, −0.035em), sitting on the baseline, gap 0.28em
Swaps:    none new: Newsreader, Inter Tight and Inter carry over from v1 (OFL). Angle and fillet read off the 1200 px drawing:
          rise 156 over run 195 px; fillets ≈ 13 px on 195 px columns (≈ by eye). The mark is drawn new in kmark.js.
Avoid:    a second diagonal direction, rounded outer corners, strokes or outlines on the mark, italic type to match the lean, shadows
-->

<template id="source" data-name="Source · the construction drawing, the reference (not ours)" data-w="560">
  <style>
    :host { display: block; background: #fff; font: 12px/16px var(--taste-body); color: var(--taste-ink-soft); }
    img { display: block; width: 100%; height: auto; }
    p { margin: 0; padding: 10px 14px 12px; }
  </style>
  <img src="source.png" alt="Reference: a white M built from three parallelogram bands on a grey-green construction grid">
  <p>source.png · 1200 × 1200 · supplied by the user</p>
</template>

<template id="palette" data-name="Palette · v1 paper, ink and cobalt, plus the plate's slate" data-w="640">
  <style>
    :host { display: block; background: var(--taste-paper); color: var(--taste-ink); font: 12px/17px var(--taste-body); }
    .wrap { padding: 28px; }
    .strip { display: flex; height: 120px; box-shadow: inset 0 0 0 1px var(--taste-line); }
    .keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 16px; margin-top: 22px; }
    .keys i { display: block; height: 30px; margin-bottom: 8px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .08); }
    b { font: 500 12px/17px var(--taste-body); }
    .role { color: var(--taste-ink-soft); }
  </style>
  <div class="wrap">
    <div class="strip">
      <i style="flex:34;background:#FFFFFF"></i><i style="flex:14;background:#F2F2F0"></i><i style="flex:18;background:#B7C3C3"></i>
      <i style="flex:8;background:#F5F5F3"></i><i style="flex:12;background:#0A1FCA"></i><i style="flex:6;background:#B7DCF7"></i>
      <i style="flex:7;background:#111111"></i><i style="flex:1;background:#9DBF7E"></i>
    </div>
    <div class="keys">
      <div><i style="background:#FFFFFF"></i><b>#FFFFFF</b><div class="role">Paper: page, card, the mark on cobalt</div></div>
      <div><i style="background:#F2F2F0"></i><b>#F2F2F0</b><div class="role">Ground: around paper</div></div>
      <div><i style="background:#B7C3C3"></i><b>#B7C3C3</b><div class="role">Slate: construction plates only</div></div>
      <div><i style="background:#F5F5F3"></i><b>#F5F5F3</b><div class="role">Plate: the mark drawn on slate</div></div>
      <div><i style="background:#0A1FCA"></i><b>#0A1FCA</b><div class="role">Cobalt: the mark, the app icon</div></div>
      <div><i style="background:#B7DCF7"></i><b>#B7DCF7</b><div class="role">Sky: field behind the mark</div></div>
      <div><i style="background:#111111"></i><b>#111111 · #686868</b><div class="role">Ink and soft ink: type, anchors</div></div>
      <div><i style="background:#9DBF7E"></i><b>#9DBF7E</b><div class="role">Sage: fillet tangents, plates only</div></div>
    </div>
  </div>
</template>

${tpl('fonts')}

${tpl('type-scale')}

<template id="signature" data-name="Signature · the band K, drawn as a construction plate" data-w="960">
  <style>
    :host { display: block; background: var(--taste-slate); }
    svg { display: block; width: 100%; height: auto; }
  </style>
  ${plate()}
</template>

<template id="directions" data-name="Mark · four directions on the same grid, A recommended" data-w="720">
  <style>
    :host { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: var(--taste-line); font: 12px/16px var(--taste-body); color: var(--taste-ink-soft); }
    .d { background: var(--taste-paper); display: grid; grid-template-rows: 26px 190px auto auto; padding: 16px 16px 18px; gap: 10px; }
    .d b { font: 500 12px/16px var(--taste-body); color: var(--taste-ink); }
    .d b span { color: var(--taste-accent); }
    .big { display: grid; place-items: center; color: var(--taste-accent); }
    .big svg { max-width: 100%; max-height: 170px; width: auto; }
    .sm { display: flex; align-items: end; gap: 12px; height: 56px; padding: 0 12px 10px; background: var(--taste-accent); color: var(--taste-paper); }
    p { margin: 0; }
  </style>
  ${[['band', 'A · Band K', 'Stem, one rising band for the arm, a short leg. Two welds. Reads as K down to 14 px.'],
     ['sheared', 'B · Pixel K, sheared', 'The v1 pixel K on the new grid. Most continuity; breaks up under 32 px.'],
     ['ribbon', 'C · m ribbon', 'The reference grammar as know·me. Closest to the drawing; drops the K.'],
     ['kiss', 'D · Two cards', 'Two cards touching at one corner, welded. A handover, not a letter.']]
    .map(([k, t, p]) => `<div class="d"><b>${t}${k === 'band' ? ' <span>recommended</span>' : ''}</b><div class="big">${mark(k, { h: k === 'ribbon' ? 70 : k === 'kiss' ? 100 : 170, label: t })}</div><div class="sm">${mark(k, { h: 36, label: t + ' at 36 px' })}${mark(k, { h: 22, label: t + ' at 22 px' })}${mark(k, { h: 14, label: t + ' at 14 px' })}</div><p>${p}</p></div>`).join('\n  ')}
</template>

<template id="motion" data-name="Motion · the square K leaning into v2" data-w="480">
  <style>
    :host { display: grid; justify-items: center; background: var(--taste-paper); padding: 26px 0 16px; color: var(--taste-ink-soft); font: 500 10px/1 var(--taste-body); letter-spacing: .04em; }
    svg { display: block; width: 300px; height: auto; color: var(--taste-accent); }
    .g path { stroke: var(--taste-line); stroke-width: .5; fill: none; }
    .row { display: flex; gap: 18px; align-items: center; margin-top: 10px; }
    button { all: unset; cursor: pointer; color: var(--taste-ink-soft); padding: 4px 2px; }
    button:hover { color: var(--taste-ink); }
    button:focus-visible { outline: 2px solid var(--taste-accent); outline-offset: 2px; }
  </style>
  <svg viewBox="-12 -38 74 96" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A square K leans until its columns rise four in five and its touching corners weld"><g class="g"></g><path class="m" fill="currentColor"/></svg>
  <div class="row"><span class="lab">SQUARE</span><button type="button">PAUSE</button></div>
</template>
<script>
taste.setup('motion', (root) => {
  const m = root.querySelector('.m'), gg = root.querySelector('.g'), lab = root.querySelector('.lab'), btn = root.querySelector('button')
  const rows = KMark.DIRS.band.rows, still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
  let paused = false, raf = 0, t0 = performance.now(), acc = 0, last = t0
  const draw = (k) => {
    const S = .8 * k, CW = 1 + .25 * k, r = .14 * Math.max(0, (k - .7) / .3)
    m.setAttribute('d', KMark.geometry(rows, { S, CW, r, cell: 10 }).d)
    let g = ''
    for (let c = 0; c <= 4; c++) g += 'M' + (c * CW * 10).toFixed(2) + ' -38V58'
    for (let r2 = -1; r2 <= 7; r2++) g += 'M-12 ' + (r2 * 10 + S * 12).toFixed(2) + 'L62 ' + (r2 * 10 - S * 62).toFixed(2)
    gg.innerHTML = '<path d="' + g + '"/>'
    lab.textContent = k < .02 ? 'SQUARE' : k > .98 ? 'V2 · 4 : 5, WELDED' : 'SHEARING'
  }
  // 1.2 s square, 1.4 s lean, 2.4 s held, 1.0 s back, 0.6 s pause
  const at = (s) => { s %= 6.6; return s < 1.2 ? 0 : s < 2.6 ? ease((s - 1.2) / 1.4) : s < 5 ? 1 : s < 6 ? 1 - ease(s - 5) : 0 }
  const tick = (now) => { raf = requestAnimationFrame(tick); if (!paused) acc += now - last; last = now; draw(at(acc / 1000)) }
  if (still) { draw(1); btn.hidden = true } else raf = requestAnimationFrame(tick)
  btn.onclick = () => { paused = !paused; btn.textContent = paused ? 'PLAY' : 'PAUSE' }
  return () => cancelAnimationFrame(raf)
})
</script>

<template id="wordmark" data-name="Wordmark · the band K and knowme, five grounds" data-w="640">
  <style>
    :host { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--taste-line); }
    .t { display: grid; place-items: center; height: 150px; background: var(--taste-paper); }
    .t.big { grid-column: span 2; height: 210px; }
    .lock { display: inline-flex; align-items: baseline; gap: .28em; font: 500 44px/1 var(--taste-sans); letter-spacing: -.035em; color: var(--taste-ink); }
    .big .lock { font-size: 76px; }
    .lock svg { height: .84em; width: auto; color: var(--taste-accent); flex: none; }
  </style>
  <div class="t big"><span class="lock">${mark('band', { label: 'knowme mark' })}knowme</span></div>
  <div class="t" style="background:${COBALT}"><span class="lock" style="color:${PAPER}"><span style="color:${PAPER};display:contents">${mark('band', { color: PAPER, label: 'knowme mark' })}</span>knowme</span></div>
  <div class="t" style="background:${INK}"><span class="lock" style="color:${PAPER}">${mark('band', { color: SKY, label: 'knowme mark' })}knowme</span></div>
  <div class="t" style="background:${SKY}"><span class="lock">${mark('band', { label: 'knowme mark' })}knowme</span></div>
  <div class="t" style="background:${SLATE}"><span class="lock" style="color:${INK}">${mark('band', { color: PLATE, label: 'knowme mark' })}knowme</span></div>
</template>

<template id="sizes" data-name="Sizes · app icon, favicon and the Wallet logo" data-w="640">
  <style>
    :host { display: block; background: var(--taste-paper); padding: 26px 28px 28px; font: 11px/14px var(--taste-body); color: var(--taste-ink-soft); }
    .row { display: flex; align-items: end; gap: 22px; }
    .ic { display: grid; justify-items: center; gap: 8px; }
    .app { display: grid; place-items: center; background: var(--taste-accent); color: var(--taste-paper); }
    .app svg { height: 62%; width: auto; transform: translateX(-2%); }
    .fav { display: grid; place-items: center; width: 32px; height: 32px; color: var(--taste-accent); }
    .tab { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 14px; background: var(--taste-ground); color: var(--taste-ink); font: 12px/1 var(--taste-body); border-radius: 8px 8px 0 0; }
    .tab svg { height: 15px; width: auto; color: var(--taste-accent); }
    hr { border: 0; border-top: 1px solid var(--taste-line); margin: 24px 0; }
    .pass { width: 375px; background: var(--taste-paper); box-shadow: 0 0 0 1px var(--taste-line); padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; }
    .pass .logo { display: inline-flex; align-items: baseline; gap: .28em; height: 27px; font: 500 22px/27px var(--taste-sans); letter-spacing: -.035em; color: var(--taste-ink); }
    .pass .logo svg { height: .84em; width: auto; color: var(--taste-accent); }
    .pass small { font: 500 10px/1 var(--taste-body); letter-spacing: .06em; color: var(--taste-ink-soft); }
    .strip { height: 38px; background: var(--taste-accent); }
  </style>
  <div class="row">
    <div class="ic"><div class="app" style="width:120px;height:120px;border-radius:27px">${mark('band', { label: 'app icon, 120' })}</div>120 · app icon</div>
    <div class="ic"><div class="app" style="width:60px;height:60px;border-radius:13.5px">${mark('band', { label: 'app icon, 60' })}</div>60</div>
    <div class="ic"><div class="app" style="width:29px;height:29px;border-radius:6.5px">${mark('band', { label: 'app icon, 29' })}</div>29</div>
    <div class="ic"><div class="fav">${mark('band', { h: 32, label: 'favicon 32' })}</div>32</div>
    <div class="ic"><div class="fav" style="width:16px;height:16px">${mark('band', { h: 16, label: 'favicon 16' })}</div>16</div>
    <div class="ic"><div class="tab">${mark('band', { label: 'favicon in a tab' })}knowme · Ana Sousa</div>in a tab</div>
  </div>
  <hr>
  <div class="pass"><span class="logo">${mark('band', { label: 'knowme mark' })}knowme</span><small>STORE CARD</small></div>
  <div class="strip" style="width:375px"></div>
  <p style="margin:8px 0 0">Wallet logo · 160 × 27 pt on the white store card, cobalt strip below</p>
</template>

<template id="application" data-name="Application · a printed business card, front and back" data-w="560">
  <style>
    :host { display: grid; gap: 22px; justify-items: center; background: var(--taste-ground); padding: 30px 0; }
    .card { width: 476px; aspect-ratio: 85 / 55; position: relative; overflow: hidden; }
    .front { background: var(--taste-paper); color: var(--taste-ink); box-shadow: 0 0 0 1px var(--taste-line); }
    .front .k { position: absolute; right: -18px; bottom: -64px; height: 300px; color: var(--taste-field); }
    .front .k svg { height: 100%; width: auto; }
    .front .who { position: absolute; left: 28px; top: 26px; }
    .front h3 { margin: 0; font: 300 38px/1 var(--taste-serif); letter-spacing: -.02em; }
    .front p { margin: 8px 0 0; font: 400 13px/18px var(--taste-body); color: var(--taste-ink-soft); }
    .front .meta { position: absolute; left: 28px; bottom: 24px; font: 400 12px/18px var(--taste-body); }
    .back { background: var(--taste-accent); color: var(--taste-paper); display: grid; place-items: center; }
    .back .mk svg { display: block; height: 116px; width: auto; }
    .back small { position: absolute; left: 0; right: 0; bottom: 20px; text-align: center; font: 500 10px/1 var(--taste-body); letter-spacing: .08em; opacity: .8; }
  </style>
  <div class="card front">
    <span class="k">${mark('band', { label: 'knowme mark, large, in sky' })}</span>
    <div class="who"><h3>Ana Sousa</h3><p>Head of Partnerships · Tilde Studio</p></div>
    <div class="meta">ana@tilde.studio<br>+351 912 400 118<br>knowme.shipwith.si/c/ana</div>
  </div>
  <div class="card back">
    <span class="mk">${mark('band', { color: PAPER, label: 'knowme mark' })}</span>
    <small>KNOWME.SHIPWITH.SI/C/ANA</small>
  </div>
</template>
</body>
</html>
`
fs.writeFileSync(`${ROOT}/knowme-v2/index.html`, head)
console.log('wrote', head.length)
