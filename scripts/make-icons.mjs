// Rasterizes the knowme marks from shared/brand.ts and the garden from shared/scene.ts:
//   worker/pass-assets.ts         Apple Wallet pass icons (29, 58, 87), logo (160x27 pt) and strips (375x144 pt)
//   public/apple-touch-icon.png   public/favicon.svg
//   public/brand/*                SVG masters and PNGs for email clients, socials and press
// Needs Chrome (CHROME_PATH or the default macOS install), macOS `sips` and esbuild.
// Run: node scripts/make-icons.mjs          (--pass: only the Wallet pass assets)
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { appIcon, wordmark, mark, pixelEdge, glyphArt, TONES, BRAND, cells, edgeBitmap } from '../shared/brand.ts'

const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const dir = mkdtempSync(join(tmpdir(), 'knowme-icons-'))
const sceneJs = execFileSync('npx', ['esbuild', new URL('../shared/scene.ts', import.meta.url).pathname, '--bundle', '--format=iife', '--global-name=KnowmeScene', '--minify', '--log-level=warning']).toString()
const FONTS = '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Inter+Tight:wght@300;400;500&family=Newsreader:opsz,wght@6..72,300&display=swap" rel="stylesheet">'
// A <canvas class="scene" data-rows="…"> anywhere in the page gets the garden painted into it.
const PAINT = `<script>${sceneJs}
for (const cv of document.querySelectorAll('canvas.scene')) {
  const b = KnowmeScene.sceneBuffer(cv.clientWidth / cv.clientHeight, +cv.dataset.rows || 150)
  cv.width = b.width; cv.height = b.height
  const g = cv.getContext('2d'), im = g.createImageData(b.width, b.height)
  KnowmeScene.paintScene(im, +cv.dataset.t || 3, { card: cv.dataset.card !== 'no' }); g.putImageData(im, 0, 0)
}</script>`

const shoot = (html, w, h, file, transparent = true) => {
  const page = join(dir, `${Math.random().toString(36).slice(2)}.html`)
  writeFileSync(page, `<!doctype html><meta charset="utf-8">${FONTS}<style>html,body{margin:0;background:transparent}svg{display:block}canvas.scene{display:block;image-rendering:pixelated}</style>${html}${PAINT}`)
  execFileSync(chrome, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', ...(transparent ? ['--default-background-color=00000000'] : []), '--virtual-time-budget=4000', `--screenshot=${file}`, `--window-size=${w},${h}`, `file://${page}`], { stdio: 'ignore' })
}

// ---------- app icon: square and full-bleed, iOS and Wallet round the corners themselves
const square = appIcon()
const big = join(dir, 'big.png')
shoot(`<div style="width:512px;height:512px">${square}</div>`, 512, 512, big)
const at = (n) => { const f = join(dir, `${n}.png`); execFileSync('sips', ['-z', String(n), String(n), big, '--out', f], { stdio: 'ignore' }); return readFileSync(f) }
const out = { icon: at(29).toString('base64'), 'icon@2x': at(58).toString('base64'), 'icon@3x': at(87).toString('base64') }

// ---------- Wallet pass art. The pass is a cobalt storeCard: the brand's one loud field, so Wallet's
// white QR box reads as a deliberate panel (as on any coloured pass) instead of a patch on white.
// Wallet forces any field it draws over the strip to white system text, so the strip must stay dark
// where the name goes. Our design lives in two images:
//   logo   the wordmark in paper at 27 pt tall in Wallet's 160x50 pt logo slot: 145x27 pt
//   strip  375x144 pt, under the header: cobalt, matching the pass, with the card's accent along the
//          bottom crumbling upwards in two rows of pixel cells. Wallet sets the name, in white, on
//          the cobalt above it. One strip per accent; a cobalt card crumbles in paper.
const logoBig = join(dir, 'logo.png')
shoot(`<div style="width:436px;height:81px">${wordmark({ color: BRAND.paper, markColor: BRAND.paper }).replace('<svg ', '<svg width="100%" height="100%" ')}</div>`, 436, 81, logoBig)
const logoAt = (w, h) => { const f = join(dir, `logo-${w}.png`); execFileSync('sips', ['-z', String(h), String(w), logoBig, '--out', f], { stdio: 'ignore' }); return readFileSync(f).toString('base64') }
const logo = { logo: logoAt(145, 27), 'logo@2x': logoAt(290, 54), 'logo@3x': readFileSync(logoBig).toString('base64') }

const COLS = 30, ROWS = 144 / (375 / COLS) // 30 cells across, 11.52 cells tall
const ACCENT_FIELDS = { cobalt: BRAND.paper, sky: BRAND.sky, violet: BRAND.violet }
const strips = {}
for (const [accent, color] of Object.entries(ACCENT_FIELDS)) {
  const edge = edgeBitmap({ cols: COLS, rows: 2, seed: 4, side: 'top' })
  const svg = `<svg viewBox="0 0 ${COLS} ${ROWS}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" width="100%" height="100%" preserveAspectRatio="none">` +
    `<rect width="${COLS}" height="${ROWS}" fill="${BRAND.cobalt}"/><rect x="0" y="${ROWS - 1.05}" width="${COLS}" height="1.05" fill="${color}"/>` +
    `<path d="${cells(edge, 0, ROWS - 3)}" fill="${color}"/></svg>`
  strips[accent] = {}
  for (const k of [1, 2, 3]) {
    const f = join(dir, `strip-${accent}-${k}.png`)
    shoot(`<div style="width:${375 * k}px;height:${144 * k}px">${svg}</div>`, 375 * k, 144 * k, f, false)
    strips[accent][k === 1 ? 'strip' : `strip@${k}x`] = readFileSync(f).toString('base64')
  }
}
writeFileSync(new URL('../worker/pass-assets.ts', import.meta.url), `// Generated by scripts/make-icons.mjs\nexport const PASS_ICONS: Record<string, string> = ${JSON.stringify(out, null, 2)}\n` +
  `export const PASS_LOGO: Record<string, string> = ${JSON.stringify(logo, null, 2)}\n` +
  `// Keyed by card accent.\nexport const PASS_STRIPS: Record<'cobalt' | 'sky' | 'violet', Record<string, string>> = ${JSON.stringify(strips, null, 2)}\n`)
if (process.argv.includes('--pass')) { console.log('pass assets written'); process.exit(0) }
writeFileSync(new URL('../public/apple-touch-icon.png', import.meta.url), at(180))
writeFileSync(new URL('../public/favicon.svg', import.meta.url), appIcon({ radius: 18 }))

// ---------- /brand: clear out the old set, then write SVG masters and PNGs
const brandDir = new URL('../public/brand/', import.meta.url)
mkdirSync(brandDir, { recursive: true })
for (const f of readdirSync(brandDir)) rmSync(new URL(f, brandDir))
const lime = { field: BRAND.lime, pale: '#E7F6BE', glyph: BRAND.ink }
const marks = {
  'wordmark-ink': [wordmark(), 452, 84],
  'wordmark-paper': [wordmark({ color: BRAND.paper, markColor: BRAND.paper }), 452, 84],
  'mark-cobalt': [mark(), 150, 240],
  'mark-paper': [mark({ color: BRAND.paper }), 150, 240],
  'app-icon': [appIcon({ radius: 22 }), 512, 512],
  'glyph-bloom': [glyphArt('bloom', { cols: 34, rows: 26, ground: '#FFF9F4' }), 1020, 780],
  'glyph-card': [glyphArt('card', { cols: 34, rows: 26, tones: [TONES.sky, TONES.ink, TONES.cobalt], ground: BRAND.paper }), 1020, 780],
  'glyph-cypress': [glyphArt('cypress', { cols: 34, rows: 26, tones: [TONES.ink, TONES.violet, lime], ground: '#FFF9F4' }), 1020, 780],
}
for (const [name, [svg, w, h]] of Object.entries(marks)) {
  writeFileSync(new URL(`${name}.svg`, brandDir), svg)
  shoot(`<div style="width:${w}px;height:${h}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>`, w, h, new URL(`${name}.png`, brandDir).pathname)
}
// Email pieces: the cobalt field crumbling into white, and a strip of the garden.
shoot(`<div style="width:1120px">${pixelEdge({ cols: 16, rows: 2, color: BRAND.cobalt, side: 'bottom', seed: 5 }).replace('<svg ', '<svg width="1120" height="140" ')}</div>`, 1120, 140, new URL('email-edge.png', brandDir).pathname, false)
shoot(`<div style="position:relative;width:1120px;height:300px"><canvas class="scene" data-rows="96" style="width:1120px;height:300px"></canvas>
  <div style="position:absolute;left:0;right:0;top:-1px">${pixelEdge({ cols: 28, rows: 2, color: BRAND.paper, side: 'bottom', seed: 8 }).replace('<svg ', '<svg width="1120" height="80" ')}</div></div>`, 1120, 300, new URL('garden-strip.png', brandDir).pathname, false)
shoot(`<canvas class="scene" data-rows="200" style="width:1600px;height:900px"></canvas>`, 1600, 900, new URL('garden.png', brandDir).pathname, false)

// The social card: serif headline on paper over the garden, the edge eating into the picture.
shoot(`<div style="position:relative;width:1200px;height:630px;background:#fff;overflow:hidden;font-family:Newsreader,serif;color:${BRAND.ink}">
  <div style="position:absolute;left:0;right:0;top:44px;text-align:center"><div style="width:26px;margin:0 auto 22px">${mark()}</div>
  <div style="font:300 96px/.95 Newsreader,serif;letter-spacing:-.02em">Be easy to know.</div>
  <div style="font:400 22px/1.4 Inter,sans-serif;margin-top:16px">Business cards that live in Apple Wallet · knowme.shipwith.si</div></div>
  <canvas class="scene" data-rows="110" style="position:absolute;left:0;bottom:0;width:1200px;height:300px"></canvas>
  <div style="position:absolute;left:0;right:0;top:329px">${pixelEdge({ cols: 30, rows: 2, color: BRAND.paper, side: 'bottom', seed: 11 }).replace('<svg ', '<svg width="1200" height="80" ')}</div>
</div>`, 1200, 630, new URL('og.png', brandDir).pathname, false)
console.log('icons and brand assets written to', brandDir.pathname)
