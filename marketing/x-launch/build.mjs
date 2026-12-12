// The X launch post: knowme in Apple Wallet, shown on iPhone 17 Pro.
//   post-16x9.html / .png  two phones: the card page with Add to Apple Wallet, then the pass in Wallet
//   post-4x5.html  / .png  one phone: the pass in Wallet
// The card page is the real server-rendered page (worker/public.ts) for an invented person; the pass
// uses the real Wallet logo and strip (worker/pass-assets.ts) laid out like pass.json's storeCard.
// Wallet chrome, the status bar and Safari's address bar are drawn approximations, not Apple's UI.
// The phone is drawn from iPhone 17 Pro front dimensions; corners are approximated with circular radii.
// Run: node marketing/x-launch/build.mjs   (needs esbuild and Chrome)
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const here = new URL('.', import.meta.url).pathname
const root = new URL('../../', import.meta.url).pathname
const chrome = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

// ---------- pull the real pieces from the app, bundled with esbuild ----------
const tmp = mkdtempSync(join(tmpdir(), 'knowme-x-'))
writeFileSync(join(tmp, 'entry.ts'), `
export { cardPage, FONT_LINK } from '${root}worker/public'
export { qrSvg } from '${root}shared/card'
export { PASS_LOGO, PASS_STRIPS } from '${root}worker/pass-assets'
export { BRAND, wordmark, mark, pixelEdge, icon } from '${root}shared/brand'
`)
execFileSync('npx', ['esbuild', join(tmp, 'entry.ts'), '--bundle', '--format=esm', '--platform=neutral', `--outfile=${join(tmp, 'kit.mjs')}`, '--log-level=warning'], { cwd: root })
const { cardPage, FONT_LINK, qrSvg, PASS_LOGO, PASS_STRIPS, BRAND, wordmark, pixelEdge } = await import(join(tmp, 'kit.mjs'))

const ORIGIN = 'https://knowme.shipwith.si'
const SCAN = `${ORIGIN}/?ref=x-launch` // the QRs in the post open the landing page
const person = {
  name: 'Ana Sousa', title: 'Head of Partnerships', company: 'Tilde Studio', location: 'Lisbon',
  email: 'ana@tilde.studio', phone: '+351 912 400 118', website: 'https://tilde.studio',
  bio: 'I connect independent studios with the teams that need them.',
}
const card = {
  id: 'x', slug: 'ana', content: person, design: { accent: 'cobalt', showQr: true }, mode: 'page', link_url: null, published: true,
  urls: { page: `${ORIGIN}/c/ana`, qr_target: SCAN, qr_svg: '', card_svg: '', vcard: '#', wallet: '#', json: '#' },
  created_at: '', updated_at: '',
}
const page = cardPage(card, ORIGIN, { owner: true, walletReady: true })

// ---------- iPhone 17 Pro, in points. k = 402 pt / 66.57 mm of active display ----------
const k = 402 / 66.57
const CASE = { w: 71.85 * k, h: 150.01 * k }
const SCREEN = { x: (CASE.w - 402) / 2, y: (CASE.h - 874) / 2, w: 402, h: 874, r: 55 }
const ISLAND = { w: 20.74 * k, h: 6.07 * k, cy: 7.99 * k - SCREEN.y }
const btn = (side, centre, len) => `<i class="btn ${side}" style="top:${(centre - len / 2) * k}px;height:${len * k}px"></i>`

const statusBar = (tone = '#111') => `<div class="status" style="color:${tone}"><b>9:41</b>
  <svg viewBox="0 0 74 13" width="74" height="13" aria-hidden="true"><g fill="currentColor">
    <rect x="0" y="8" width="3" height="4" rx=".8"/><rect x="4.5" y="6" width="3" height="6" rx=".8"/><rect x="9" y="3.5" width="3" height="8.5" rx=".8"/><rect x="13.5" y="1" width="3" height="11" rx=".8"/>
    <path d="M30 3.2a10 10 0 0 1 13.4 0l-1.5 1.6a7.8 7.8 0 0 0-10.4 0zM32.6 6a6.2 6.2 0 0 1 8.2 0l-1.5 1.6a4 4 0 0 0-5.2 0zM35.2 8.8a2.4 2.4 0 0 1 3 0L36.7 10.5z"/>
    <rect x="50" y="1" width="21" height="11" rx="3" fill="none" stroke="currentColor" stroke-opacity=".4"/><rect x="52" y="3" width="15" height="7" rx="1.6"/><path d="M72.5 4.6v3.8a2 2 0 0 0 0-3.8z" opacity=".45"/></g></svg></div>`

const phone = (screen, cls = '') => `<div class="phone ${cls}" style="width:${CASE.w}px;height:${CASE.h}px">
  ${btn('l', 34.28, 6.9)}${btn('l', 48.43, 11.2)}${btn('l', 62.63, 11.2)}${btn('r', 55.53, 17.7)}
  <div class="rim"></div><div class="glass"></div>
  <div class="screen" style="left:${SCREEN.x}px;top:${SCREEN.y}px;width:402px;height:874px;border-radius:${SCREEN.r}px">${screen}
    <div class="island" style="width:${ISLAND.w}px;height:${ISLAND.h}px;top:${ISLAND.cy - ISLAND.h / 2}px"></div></div>
</div>`

// Screen 1: Safari on the card page, owner's view, with a tap on Add to Apple Wallet.
const safari = `<iframe class="page" title="Ana Sousa's knowme card page" srcdoc="${page.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>
  <div class="topfade"></div>${statusBar()}
  <div class="addr"><span class="aa">ᴀA</span><span>knowme.shipwith.si</span><span class="re">↻</span></div>
  <i class="tap"></i>`

// Screen 2: the pass in Wallet, laid out like the storeCard in worker/wallet.ts.
const f = (label, value, align = 'left') => `<div class="f" style="text-align:${align}"><small>${label}</small><span>${value}</span></div>`
const pass = `<div class="wallet">${statusBar()}
  <div class="nav"><span class="pill">Done</span><span class="dots">•••</span></div>
  <div class="pass">
    <img class="logo" src="data:image/png;base64,${PASS_LOGO['logo@3x']}" alt="knowme">
    <div class="strip" style="background-image:url(data:image/png;base64,${PASS_STRIPS.sky['strip@3x']})">
      <div class="primary"><span>${person.name}</span><small>${person.title.toUpperCase()}</small></div>
    </div>
    <div class="row">${f('COMPANY', person.company)}${f('BASED IN', person.location, 'right')}</div>
    <div class="code">${qrSvg(SCAN, BRAND.ink, BRAND.paper).replace('<svg ', '<svg class="qr" ')}<small>Scan to save my contact</small></div>
  </div>
  <div class="foot"><span class="dot on"></span><span class="dot"></span><span class="dot"></span></div>
</div>`

const CSS = `
*{box-sizing:border-box}html,body{margin:0}
body{font-family:Inter,'Helvetica Neue',Arial,sans-serif;color:${BRAND.ink};-webkit-font-smoothing:antialiased}
.frame{position:relative;overflow:hidden;background:${BRAND.paper}}
.field{position:absolute;left:0;right:0;bottom:0;background:${BRAND.sky}}
.field .edge{position:absolute;left:0;right:0;bottom:100%;line-height:0}.field .edge svg{display:block;width:100%;height:auto;margin-bottom:-1px}
.wm{position:absolute;line-height:0}.wm svg{width:100%;height:auto;display:block}
.eyebrow{display:flex;align-items:center;gap:10px;font:500 13px/1 Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase}
.eyebrow i{width:9px;height:9px;background:${BRAND.cobalt}}
h1{margin:0;font:300 88px/.95 Newsreader,'Times New Roman',serif;letter-spacing:-.02em}
.sub{margin:0;font:400 19px/28px Inter,sans-serif;letter-spacing:-.005em;color:${BRAND.ink}}
.cta{display:inline-flex;align-items:center;gap:10px;height:44px;padding:0 20px;background:${BRAND.ink};color:${BRAND.paper};font:500 13px/1 Inter,sans-serif;letter-spacing:.05em}
.url{font:500 13px/1 Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase}
.step{position:absolute;font:500 12px/1 Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;display:flex;gap:10px;align-items:baseline}
.step b{font:300 22px/1 'Inter Tight',Inter,sans-serif;letter-spacing:-.02em}

/* the phone */
.phone{position:absolute;transform-origin:0 0}
.phone .rim{position:absolute;inset:0;border-radius:72px;background:linear-gradient(135deg,#5b6b8c 0%,#27324a 22%,#1b2335 50%,#2b3754 78%,#6a7a9b 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18),inset 0 0 0 2.5px rgba(0,0,0,.35)}
.phone .glass{position:absolute;inset:4.5px;border-radius:67.5px;background:#05060a}
.phone .btn{position:absolute;width:3px;background:linear-gradient(90deg,#3a4866,#1b2335);border-radius:2px}
.phone .btn.l{left:-2.7px}.phone .btn.r{right:-2.7px}
.screen{position:absolute;overflow:hidden;background:#fff;isolation:isolate}
.island{position:absolute;left:50%;transform:translateX(-50%);background:#000;border-radius:999px;z-index:5}
.status{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;justify-content:space-between;padding:6px 30px 0 52px;z-index:4;font:600 17px/1 Inter,sans-serif;letter-spacing:-.01em}
.status svg{margin-right:2px}

/* Safari */
.page{position:absolute;left:0;top:0;width:402px;height:874px;border:0;background:#fff}
.topfade{position:absolute;left:0;right:0;top:0;height:54px;background:${BRAND.sky};z-index:3}
.addr{position:absolute;left:16px;right:16px;bottom:22px;height:50px;border-radius:25px;background:rgba(255,255,255,.82);backdrop-filter:blur(18px) saturate(1.6);-webkit-backdrop-filter:blur(18px) saturate(1.6);box-shadow:0 0 0 .5px rgba(0,0,0,.12),0 8px 24px rgba(0,0,0,.12);display:flex;align-items:center;justify-content:space-between;padding:0 20px;font:500 16px/1 Inter,sans-serif;z-index:4}
.addr .aa{font-weight:600;font-size:15px}.addr .re{font-size:18px;color:#333}
.tap{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(255,255,255,.35);box-shadow:0 0 0 2px rgba(255,255,255,.95),0 0 0 9px rgba(255,255,255,.28);z-index:4;display:none}

/* Wallet */
.wallet{position:absolute;inset:0;background:#F2F2F7}
.nav{position:absolute;top:62px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:center}
.pill{height:44px;padding:0 20px;border-radius:22px;background:rgba(255,255,255,.9);box-shadow:0 0 0 .5px rgba(0,0,0,.08),0 2px 10px rgba(0,0,0,.06);display:flex;align-items:center;font:600 17px/1 Inter,sans-serif}
.dots{width:44px;height:44px;border-radius:22px;background:rgba(255,255,255,.9);box-shadow:0 0 0 .5px rgba(0,0,0,.08),0 2px 10px rgba(0,0,0,.06);display:grid;place-items:center;font:700 13px/1 Inter,sans-serif;letter-spacing:1px}
.pass{position:absolute;left:12px;right:12px;top:122px;background:${BRAND.cobalt};color:${BRAND.paper};border-radius:14px;box-shadow:0 10px 28px rgba(16,24,64,.18);overflow:hidden}
.pass .logo{display:block;width:145px;height:27px;margin:14px 0 13px 14px}
.strip{height:${378 * 144 / 375}px;background-size:100% 100%;position:relative}
.primary{position:absolute;left:14px;top:14px;display:grid;gap:6px}
.primary span{font:400 34px/1 Inter,sans-serif;letter-spacing:-.02em}
.primary small{font:600 11px/1 Inter,sans-serif;letter-spacing:.04em;color:${BRAND.paper}}
.row{display:flex;justify-content:space-between;padding:12px 14px 0}
.f{display:grid;gap:5px}.f small{font:600 11px/1 Inter,sans-serif;letter-spacing:.04em;color:${BRAND.sky}}.f span{font:400 17px/1.15 Inter,sans-serif;letter-spacing:-.01em}
.code{display:grid;justify-items:center;gap:8px;width:max-content;margin:30px auto 22px;padding:12px 18px 10px;background:${BRAND.paper};border-radius:8px}
.code .qr{width:150px;height:150px}
.code small{font:400 12px/1 Inter,sans-serif;color:${BRAND.ink}}
.foot{position:absolute;left:0;right:0;bottom:118px;display:flex;justify-content:center;gap:7px}
.foot .dot{width:7px;height:7px;border-radius:50%;background:#C7C7CC}.foot .dot.on{background:#3C3C43}
`

// After fonts and the page load: put the tap ring on the Wallet button inside the card page.
const SCRIPT = `<script>
const place = (fr) => {
  const d = fr.contentDocument, w = d.querySelector('.wallet'), tap = fr.parentElement.querySelector('.tap')
  d.documentElement.style.scrollbarWidth = 'none'
  const pad = d.createElement('style'); pad.textContent = 'main{padding-top:0}.tile{padding-top:64px!important}a:has(> .fedge){visibility:hidden}'; d.head.append(pad)
  const r = w.getBoundingClientRect(); tap.style.left = (r.left + r.width * .88) + 'px'; tap.style.top = (r.top + r.height / 2) + 'px'; tap.style.display = 'block'
}
for (const fr of document.querySelectorAll('iframe.page')) {
  if (fr.contentDocument && fr.contentDocument.readyState === 'complete' && fr.contentDocument.querySelector('.wallet')) place(fr)
  else fr.addEventListener('load', () => place(fr))
}
</script>`

const doc = (w, h, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>knowme · X launch</title>${FONT_LINK}
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body><div class="frame" style="width:${w}px;height:${h}px">${body}</div>${SCRIPT}</body></html>`

const wm = (x, y, w) => `<div class="wm" style="left:${x}px;top:${y}px;width:${w}px">${wordmark()}</div>`

// ---------- 16:9, 1600 x 900: the two steps ----------
const S = 0.76, PW = CASE.w * S
const wide = doc(1600, 900, `
  <div class="field" style="height:220px"><div class="edge">${pixelEdge({ cols: 24, rows: 2, color: BRAND.sky, side: 'top', seed: 31 })}</div></div>
  ${wm(96, 72, 150)}
  <div style="position:absolute;left:96px;top:214px;width:600px;display:grid;gap:26px">
    <div class="eyebrow"><i></i>Now in Apple Wallet</div>
    <h1>Your card,<br>in your Wallet.</h1>
    <p class="sub" style="max-width:470px">Make your business card in a minute and add it to Apple Wallet. When you meet someone, open it. They scan, they save you.</p>
  </div>
  <div style="position:absolute;left:96px;top:744px;display:flex;align-items:center;gap:22px"><span class="cta">MAKE YOUR CARD →</span><span class="url">knowme.shipwith.si</span></div>
  ${phone(safari, 'a').replace('style="width:', `style="left:842px;top:96px;transform:scale(${S});width:`)}
  ${phone(pass, 'b').replace('style="width:', `style="left:${842 + PW + 30}px;top:66px;transform:scale(${S});width:`)}
  <div class="step" style="left:${842 + 8}px;top:${96 + CASE.h * S + 26}px"><b>01</b>Add to Apple Wallet</div>
  <div class="step" style="left:${842 + PW + 38}px;top:${96 + CASE.h * S + 26}px"><b>02</b>Open it. They scan.</div>
`)

// ---------- 4:5, 1080 x 1350: the pass in Wallet ----------
const S2 = 0.98
const tall = doc(1080, 1350, `
  <div class="field" style="height:560px"><div class="edge">${pixelEdge({ cols: 24, rows: 3, color: BRAND.sky, side: 'top', seed: 12 })}</div></div>
  ${wm((1080 - 150) / 2, 70, 150)}
  <div style="position:absolute;left:0;right:0;top:170px;display:grid;justify-items:center;gap:24px;text-align:center">
    <div class="eyebrow"><i></i>Now in Apple Wallet</div>
    <h1 style="font-size:92px">Your card,<br>in your Wallet.</h1>
    <p class="sub" style="max-width:600px">Make it in a minute, add it to Apple Wallet. When you meet someone, open it. They scan, they save you.</p>
  </div>
  ${phone(pass, 'b').replace('style="width:', `style="left:${(1080 - CASE.w * S2) / 2}px;top:560px;transform:scale(${S2});width:`)}
`)

const out = { 'post-16x9': [wide, 1600, 900], 'post-4x5': [tall, 1080, 1350] }
for (const [name, [html, w, h]] of Object.entries(out)) {
  writeFileSync(join(here, `${name}.html`), html)
  execFileSync(chrome, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=2', '--virtual-time-budget=6000', `--window-size=${w},${h}`, `--screenshot=${join(here, `${name}.png`)}`, `file://${join(here, `${name}.html`)}`], { stdio: 'ignore' })
  console.log('wrote', `${name}.png`, `${w * 2}x${h * 2}`)
}
