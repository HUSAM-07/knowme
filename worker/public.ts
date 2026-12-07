// Server-rendered public card pages. Fast for people scanning a QR on a phone,
// and readable by agents (JSON-LD, a JSON twin, plain links).
import { esc, renderCardSVG, isDark } from '../shared/card'
import type { Card } from './cards'
import { icon as brandIcon, mark, pixelEdge, BRAND } from '../shared/brand'

export const FONT_LINK =
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
  '<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=EB+Garamond:ital,wght@0,400;0,500;1,400;1,500&family=Inter:wght@400;500&family=Newsreader:opsz,wght@6..72,300&family=Inter+Tight:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@500;700&family=Montserrat:ital,wght@0,500;0,600;1,500&family=Unbounded:wght@500;800;900&display=swap" rel="stylesheet">'

// Pixel icons from the brand set, drawn at 18px so every cell is 2px.
const svgIcon = (k: 'user' | 'mail' | 'phone' | 'globe' | 'link' | 'wallet') =>
  brandIcon(({ user: 'contact', mail: 'mail', phone: 'phone', globe: 'globe', link: 'link', wallet: 'wallet' } as const)[k], { size: 18 })

export function cardPage(card: Card, origin: string, walletReady: boolean) {
  const c = card.content
  const d = card.design
  const qr = card.urls.qr_target
  const front = renderCardSVG({ content: c, design: d, qrUrl: qr, side: 'front', uid: 'pf' })
  const back = renderCardSVG({ content: c, design: d, qrUrl: qr, side: 'back', uid: 'pb' })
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
  const links = (c.links ?? []).map(l => `<a class="link" href="${esc(l.url)}" rel="noopener" data-k="click">${svgIcon('link')}<span>${esc(l.label)}</span><i>↗</i></a>`).join('')
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(c.name)}${role ? ` · ${esc(role)}` : ''}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${card.urls.page}">
<link rel="alternate" type="application/json" href="${card.urls.json}" title="Card as JSON">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="profile"><meta property="og:title" content="${esc(c.name)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${card.urls.page}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="${BRAND.paper}">
${FONT_LINK}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:${BRAND.paper};color:${BRAND.ink};font:15px/1.5 Inter,"Helvetica Neue",Arial,sans-serif;letter-spacing:-.005em;min-height:100dvh;-webkit-font-smoothing:antialiased}
main{position:relative;max-width:560px;margin:0 auto;padding:0 0 40px}
.tile{background:${BRAND.sky};padding:clamp(22px,7vw,40px) clamp(18px,6vw,34px) 18px}
.edge svg,.fedge svg{display:block;width:100%;height:auto}.edge{margin-top:-1px}
.stage{perspective:1600px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.flip{position:relative;aspect-ratio:1050/600;transform-style:preserve-3d;transition:transform .8s cubic-bezier(.2,.7,.1,1)}
.stage[data-back] .flip{transform:rotateY(180deg)}
.face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:${Math.max(6, d.radius / 1050 * 100)}%/${Math.max(10, d.radius / 600 * 100)}%;filter:drop-shadow(0 16px 24px rgba(10,31,80,.3)) drop-shadow(0 2px 4px rgba(0,0,0,.1))}
.face svg{width:100%;height:100%;display:block}
.face.back{transform:rotateY(180deg)}
.hint{text-align:center;font:500 11px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:${BRAND.ink};margin-top:16px}
.body{padding:0 18px}
.who{padding:14px 0 4px}
h1{font:300 clamp(42px,12vw,60px)/.95 Newsreader,"Times New Roman",serif;letter-spacing:-.02em;margin:0 0 12px}
.role{font:400 19px/1.2 "Inter Tight",Inter,sans-serif;letter-spacing:-.025em;margin:0 0 12px}
.bio{color:${BRAND.inkSoft};margin:0 0 14px;max-width:46ch}
.meta{display:inline-flex;align-items:center;gap:8px;font:500 11px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;margin:4px 0 6px}
.meta::before{content:'';width:7px;height:7px;background:${BRAND.cobalt}}
.acts{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:6px;margin:20px 0 6px}
.act{display:flex;align-items:center;justify-content:center;gap:8px;height:48px;box-shadow:inset 0 0 0 1px ${BRAND.ink};background:${BRAND.paper};color:${BRAND.ink};text-decoration:none;font:500 12px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;transition:background-color .12s,color .12s}
.act svg{flex:none}.act:hover{background:${BRAND.ink};color:${BRAND.paper}}.act:active{transform:translateY(1px)}
.act.primary{background:${BRAND.ink};color:${BRAND.paper};box-shadow:none}.act.primary:hover{background:${BRAND.cobalt}}
.wallet{--c:${BRAND.paper};display:flex;align-items:center;justify-content:center;gap:10px;height:52px;background-color:${BRAND.cobalt};color:${BRAND.paper};text-decoration:none;font:500 12px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;margin:0 0 26px;
  background-image:linear-gradient(var(--c),var(--c)),linear-gradient(var(--c),var(--c)),linear-gradient(var(--c),var(--c)),linear-gradient(var(--c),var(--c));background-size:4px 4px;background-repeat:no-repeat;background-position:0 0,100% 0,0 100%,100% 100%;transition:background-color .12s}
.wallet:hover{background-color:${BRAND.blue}}.wallet:active{transform:translateY(1px)}
.wallet[aria-disabled="true"]{opacity:.45;pointer-events:none}
.links{display:grid;margin-bottom:34px;border-top:1px solid ${BRAND.ink}}
.link{display:flex;align-items:center;gap:12px;padding:16px 2px;border-bottom:1px solid ${BRAND.line};color:${BRAND.ink};text-decoration:none;font:400 17px/1.2 "Inter Tight",Inter,sans-serif;letter-spacing:-.02em}
.link:hover{color:${BRAND.cobalt}}
.link i{margin-left:auto;font-style:normal;color:${BRAND.inkSoft}}
:focus-visible{outline:2px solid ${BRAND.cobalt};outline-offset:2px}
footer{display:block;background:${BRAND.cobalt};color:${BRAND.paper};padding:22px 22px 26px;text-decoration:none}
footer .mk{display:block;width:26px;margin-bottom:20px}footer .mk svg{display:block;width:100%;height:auto}
footer b{display:block;font:300 34px/1 Newsreader,serif;letter-spacing:-.02em;font-weight:300}
footer small{display:block;font:500 11px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;margin-top:14px}
@media (prefers-reduced-motion:reduce){.flip{transition:none}}
</style></head><body><main>
<div class="tile">
<div class="stage" role="button" tabindex="0" aria-label="Flip card">
  <div class="flip"><div class="face front">${front}</div><div class="face back">${back}</div></div>
</div>
<div class="hint">Tap the card to flip it</div>
</div>
<div class="edge">${pixelEdge({ cols: 16, rows: 2, color: BRAND.sky, side: 'bottom', seed: card.slug.length * 7 + 3 })}</div>
<div class="body">
<div class="who">
<h1>${esc(c.name)}</h1>
${role ? `<p class="role">${esc(role)}</p>` : ''}
${c.bio ? `<p class="bio">${esc(c.bio)}</p>` : ''}
${c.location ? `<div class="meta"><span>${esc(c.location)}</span></div>` : ''}
</div>
<div class="acts">${actions.join('')}</div>
<a class="wallet" href="${card.urls.wallet}" data-k="wallet" ${walletReady ? '' : 'aria-disabled="true" title="Apple Wallet is being set up"'}>${svgIcon('wallet')}<span>${walletReady ? 'Add to Apple Wallet' : 'Apple Wallet: coming soon'}</span></a>
${links ? `<div class="links">${links}</div>` : ''}
</div>
<a href="${origin}/?ref=${encodeURIComponent(card.slug)}" style="text-decoration:none;display:block"><div class="fedge">${pixelEdge({ cols: 16, rows: 2, color: BRAND.cobalt, seed: 19 })}</div><footer><span class="mk">${mark({ color: BRAND.paper, loose: BRAND.lime })}</span><b>Be easy to know.</b><small>Make your own card, free →</small></footer></a>
</main>
<script>
const s=document.querySelector('.stage');const t=()=>s.toggleAttribute('data-back');s.addEventListener('click',t);s.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();t()}});
document.querySelectorAll('[data-k="click"]').forEach(a=>a.addEventListener('click',()=>navigator.sendBeacon('/c/${card.slug}/ping?k=click')));
</script>
</body></html>`
}

export function notFoundPage(origin: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Card not found · knowme</title><link rel="icon" href="/favicon.svg" type="image/svg+xml">${FONT_LINK}
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:${BRAND.paper};color:${BRAND.ink};font:15px/1.5 Inter,sans-serif;text-align:center;padding:24px}.mk{width:34px;margin:0 auto 26px}.mk svg{width:100%;display:block}h1{font:300 56px/.95 Newsreader,serif;letter-spacing:-.02em;margin:0 0 12px}p{color:${BRAND.inkSoft};margin:0}a{display:inline-flex;align-items:center;height:44px;margin-top:26px;padding:0 20px;background:${BRAND.ink};color:${BRAND.paper};font:500 12px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;text-decoration:none}a:hover{background:${BRAND.cobalt}}</style></head>
<body><div><div class="mk">${mark()}</div><h1>No card here.</h1><p>This card was unpublished or never existed.</p><a href="${origin}/">Make your own card →</a></div></body></html>`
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

export const walletColors = (bg: string, fg: string, accent: string) => {
  const rgb = (h: string) => `rgb(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')})`
  const fore = isDark(bg) ? (isDark(fg) ? '#FFFFFF' : fg) : (isDark(fg) ? fg : '#111111')
  return { backgroundColor: rgb(bg), foregroundColor: rgb(fore), labelColor: rgb(accent === bg ? fore : accent) }
}
