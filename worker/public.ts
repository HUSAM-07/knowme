// Server-rendered public card pages. Fast for people scanning a QR on a phone,
// and readable by agents (JSON-LD, a JSON twin, plain links).
import { esc, renderCardSVG } from '../shared/card'
import type { Card } from './cards'
import { icon as brandIcon, mark, pixelEdge, BRAND } from '../shared/brand'

// Same rule as the app (src/theme.ts): a saved choice wins, otherwise follow the device.
const THEME_SCRIPT = `<script>try{var p=localStorage.getItem('knowme:theme'),d=p==='dark'||(p!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';if(p)document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.content=d?'#111111':'#FFFFFF'})}catch(e){}</script>`

export const FONT_LINK =
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
  '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Inter+Tight:wght@400;500&family=Newsreader:opsz,wght@6..72,300&display=swap" rel="stylesheet">'

// Pixel icons from the brand set, drawn at 18px so every cell is 2px.
const svgIcon = (k: 'user' | 'mail' | 'phone' | 'globe' | 'link' | 'wallet') =>
  brandIcon(({ user: 'contact', mail: 'mail', phone: 'phone', globe: 'globe', link: 'link', wallet: 'wallet' } as const)[k], { size: 18 })

export function cardPage(card: Card, origin: string, { owner, walletReady }: { owner: boolean; walletReady: boolean }) {
  const c = card.content
  const d = card.design
  const qr = card.urls.qr_target
  const art = renderCardSVG({ content: c, design: d, qrUrl: qr, uid: 'pc' })
  const role = [c.title, c.company].filter(Boolean).join(' at ')
  const desc = c.bio || role || `${c.name}'s business card`
  const ld = {
    '@context': 'https://schema.org', '@type': 'Person', name: c.name, jobTitle: c.title, description: c.bio,
    worksFor: c.company ? { '@type': 'Organization', name: c.company } : undefined,
    email: c.email ? `mailto:${c.email}` : undefined, telephone: c.phone, url: card.urls.page,
    address: c.location ? { '@type': 'PostalAddress', addressLocality: c.location } : undefined,
    sameAs: [c.website, ...(c.links ?? []).map(l => l.url)].filter(Boolean),
  }
  const actions: string[] = []
  actions.push(`<a class="act primary" href="${card.urls.vcard}" data-k="vcard">${svgIcon('user')}<span>Save contact</span></a>`)
  if (c.email) actions.push(`<a class="act" href="mailto:${esc(c.email)}" data-k="click">${svgIcon('mail')}<span>Email</span></a>`)
  if (c.phone) actions.push(`<a class="act" href="tel:${esc(c.phone.replace(/[^+\d]/g, ''))}" data-k="click">${svgIcon('phone')}<span>Call</span></a>`)
  if (c.website) actions.push(`<a class="act" href="${esc(c.website)}" rel="noopener" data-k="click">${svgIcon('globe')}<span>Website</span></a>`)
  const links = (c.links ?? []).map(l => `<a class="link" href="${esc(l.url)}" rel="noopener" data-k="click">${svgIcon('link')}<span>${esc(l.label)}</span><i aria-hidden="true">↗</i></a>`).join('')
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(c.name)}${role ? ` · ${esc(role)}` : ''}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${card.urls.page}">
<link rel="alternate" type="application/json" href="${card.urls.json}" title="Card as JSON">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
<meta property="og:type" content="profile"><meta property="og:site_name" content="knowme"><meta property="og:title" content="${esc(c.name)}${role ? ` · ${esc(role)}` : ''}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${card.urls.page}">
<meta property="og:image" content="${origin}/brand/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="knowme: be easy to know">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(c.name)}${role ? ` · ${esc(role)}` : ''}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${origin}/brand/og.png">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="${BRAND.paper}" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#111111" media="(prefers-color-scheme: dark)">
${THEME_SCRIPT}
${FONT_LINK}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
:root{color-scheme:light;--bg:${BRAND.paper};--ink:${BRAND.ink};--soft:${BRAND.inkSoft};--line:${BRAND.line};--tile:${BRAND.sky};--accent:${BRAND.cobalt};--focus:${BRAND.cobalt}}
:root[data-theme="dark"]{color-scheme:dark;--bg:#111111;--ink:#F2F2F0;--soft:#A3A3A0;--line:#2E2E2C;--tile:#16233B;--accent:${BRAND.blue};--focus:${BRAND.sky}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Inter,"Helvetica Neue",Arial,sans-serif;letter-spacing:-.005em;min-height:100dvh;-webkit-font-smoothing:antialiased}
main{position:relative;max-width:560px;margin:0 auto;padding:0 0 40px}
.tile{background:var(--tile);padding:clamp(22px,7vw,40px) clamp(18px,6vw,34px) 18px}
.edge svg,.fedge svg{display:block;width:100%;height:auto}.edge{margin-top:-1px;color:var(--tile)}
.face{filter:drop-shadow(0 16px 24px rgba(10,31,80,.3)) drop-shadow(0 2px 4px rgba(0,0,0,.1))}
.face svg{width:100%;height:auto;display:block}.face[data-layout=portrait]{width:62%;margin:0 auto}
.body{padding:0 18px}
.who{padding:14px 0 4px}
h1{font:300 clamp(42px,12vw,60px)/.95 Newsreader,"Times New Roman",serif;letter-spacing:-.02em;margin:0 0 12px;text-wrap:balance}
.role{font:400 19px/1.2 "Inter Tight",Inter,sans-serif;letter-spacing:-.025em;margin:0 0 12px}
.bio{color:var(--soft);margin:0 0 14px;max-width:46ch;text-wrap:pretty}
.meta{display:inline-flex;align-items:center;gap:8px;font:500 11px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;margin:4px 0 6px}
.meta::before{content:'';width:7px;height:7px;background:var(--accent)}
.acts{display:grid;grid-template-columns:repeat(var(--n,1),minmax(0,1fr));gap:6px;margin:20px 0 6px}
.act.primary{grid-column:1/-1}
@media (max-width:479px){.acts{grid-template-columns:repeat(min(var(--n,1),2),minmax(0,1fr))}.act:not(.primary):last-child:nth-child(even){grid-column:1/-1}}
.act{display:flex;align-items:center;justify-content:center;gap:10px;min-width:0;height:48px;padding:0 16px;white-space:nowrap;box-shadow:inset 0 0 0 1px var(--ink);background:var(--bg);color:var(--ink);text-decoration:none;font:500 12px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;transition:background-color .12s,color .12s}
.act svg{flex:none}.act span{overflow:hidden;text-overflow:ellipsis}.act:hover{background:var(--ink);color:var(--bg)}.act:active{transform:translateY(1px)}
.act.primary{height:52px;background:var(--ink);color:var(--bg);box-shadow:none}.act.primary:hover{background:${BRAND.cobalt};color:${BRAND.paper}}
.wallet{--c:var(--bg);display:flex;align-items:center;justify-content:center;gap:10px;height:52px;background-color:${BRAND.cobalt};color:${BRAND.paper};text-decoration:none;font:500 12px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;margin:0 0 26px;
  background-image:linear-gradient(var(--c),var(--c)),linear-gradient(var(--c),var(--c)),linear-gradient(var(--c),var(--c)),linear-gradient(var(--c),var(--c));background-size:4px 4px;background-repeat:no-repeat;background-position:0 0,100% 0,0 100%,100% 100%;transition:background-color .12s}
.wallet:hover{background-color:${BRAND.blue}}.wallet:active{transform:translateY(1px)}
.wallet.off{opacity:.45}
.owner-note{margin:-16px 0 26px;font-size:13px;color:var(--soft);text-align:center}
.links{display:grid;margin-bottom:34px;border-top:1px solid var(--ink)}
.link{display:flex;align-items:center;gap:12px;padding:16px 2px;border-bottom:1px solid var(--line);color:var(--ink);text-decoration:none;font:400 17px/1.2 "Inter Tight",Inter,sans-serif;letter-spacing:-.02em}
.link:hover{color:var(--accent)}
.link i{margin-left:auto;font-style:normal;color:var(--soft)}
:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
footer :focus-visible,a:has(footer):focus-visible{outline-color:var(--ink)}
@media (prefers-reduced-motion:reduce){.act,.wallet{transition:none}.act:active,.wallet:active{transform:none}}
footer{display:block;background:${BRAND.cobalt};color:${BRAND.paper};padding:22px 22px 26px;text-decoration:none}
footer .mk{display:block;width:20px;margin-bottom:20px}footer .mk svg{display:block;width:100%;height:auto}
footer b{display:block;font:300 34px/1 Newsreader,serif;letter-spacing:-.02em;font-weight:300}
footer small{display:block;font:500 11px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;margin-top:14px}
</style></head><body><main>
<div class="tile">
<div class="face" data-layout="${d.layout}">${art}</div>
</div>
<div class="edge">${pixelEdge({ cols: 16, rows: 2, color: 'currentColor', side: 'bottom', seed: card.slug.length * 7 + 3 })}</div>
<div class="body">
<div class="who">
<h1>${esc(c.name)}</h1>
${role ? `<p class="role">${esc(role)}</p>` : ''}
${c.bio ? `<p class="bio">${esc(c.bio)}</p>` : ''}
${c.location ? `<div class="meta"><span>${esc(c.location)}</span></div>` : ''}
</div>
<div class="acts" style="--n:${Math.max(1, actions.length - 1)}">${actions.join('')}</div>
${owner ? (walletReady ? `<a class="wallet" href="${card.urls.wallet}" data-k="wallet">${svgIcon('wallet')}<span>Add to Apple Wallet</span></a>` : `<p class="wallet off">${svgIcon('wallet')}<span>Apple Wallet: coming soon</span></p>`) + `<p class="owner-note">Only you see this. Visitors get Save contact.</p>` : ''}
${links ? `<div class="links">${links}</div>` : ''}
</div>
<a href="${origin}/?ref=${encodeURIComponent(card.slug)}" style="text-decoration:none;display:block"><div class="fedge">${pixelEdge({ cols: 16, rows: 2, color: BRAND.cobalt, seed: 19 })}</div><footer><span class="mk">${mark({ color: BRAND.paper })}</span><b>Be easy to know.</b><small>Make your own card, free <span aria-hidden="true">→</span></small></footer></a>
</main>
<script>
document.querySelectorAll('[data-k="click"]').forEach(a=>a.addEventListener('click',()=>navigator.sendBeacon('/c/${card.slug}/ping?k=click')));
</script>
</body></html>`
}

export function notFoundPage(origin: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Card not found · knowme</title><meta name="robots" content="noindex"><meta name="description" content="This knowme card was unpublished or never existed."><meta name="color-scheme" content="light dark">${THEME_SCRIPT}<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">${FONT_LINK}
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:${BRAND.paper};color:${BRAND.ink};font:15px/1.5 Inter,sans-serif;text-align:center;padding:24px}.mk{width:24px;margin:0 auto 26px}.mk svg{width:100%;display:block}h1{font:300 56px/.95 Newsreader,serif;letter-spacing:-.02em;margin:0 0 12px}p{color:${BRAND.inkSoft};margin:0}a{display:inline-flex;align-items:center;height:44px;margin-top:26px;padding:0 20px;background:${BRAND.ink};color:${BRAND.paper};font:500 12px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;text-decoration:none}a:hover{background:${BRAND.cobalt};color:${BRAND.paper}}[data-theme=dark] body{background:#111111;color:#F2F2F0}[data-theme=dark] p{color:#A3A3A0}[data-theme=dark] a{background:#F2F2F0;color:#111111}[data-theme=dark] .mk path{fill:${BRAND.sky}}</style></head>
<body><div><div class="mk">${mark()}</div><h1>No card here.</h1><p>This card was unpublished or never existed.</p><a href="${origin}/">Make your own card <span aria-hidden="true">→</span></a></div></body></html>`
}

const vEsc = (s?: string) => (s ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')

export function vcard(card: Card) {
  const c = card.content
  const [first, ...rest] = c.name.split(' ').reverse()
  const lines = [
    'BEGIN:VCARD', 'VERSION:3.0', `FN:${vEsc(c.name)}`, `N:${vEsc(first)};${vEsc(rest.reverse().join(' '))};;;`,
    c.company && `ORG:${vEsc(c.company)}`, c.title && `TITLE:${vEsc(c.title)}`, c.email && `EMAIL;TYPE=INTERNET:${vEsc(c.email)}`,
    c.phone && `TEL;TYPE=CELL:${vEsc(c.phone)}`, c.website && `URL:${vEsc(c.website)}`, `URL;TYPE=knowme:${card.urls.page}`,
    c.location && `ADR;TYPE=WORK:;;;${vEsc(c.location)};;;`, c.bio && `NOTE:${vEsc(c.bio)}`, 'END:VCARD',
  ]
  return lines.filter(Boolean).join('\r\n')
}

// The pass takes the card's field colour, with the ink that sits on it.
