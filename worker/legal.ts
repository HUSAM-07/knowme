// Privacy policy and terms, server-rendered so crawlers (Google's OAuth review
// among them) read them without running the SPA. Keep these in step with what the
// app really stores: migrations/*.sql, recordVisit in cards.ts, auth.ts, oauth.ts.
import { FONT_LINK } from './public'
import { mark, BRAND } from '../shared/brand'

const UPDATED = '8 December 2026'
const CONTACT = 'knowme@shipwith.si'

function legalPage(origin: string, title: string, lede: string, body: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · knowme</title><meta name="description" content="${lede}"><link rel="canonical" href="${origin}${title === 'Privacy policy' ? '/privacy' : '/terms'}"><link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">${FONT_LINK}
<style>
body{margin:0;background:${BRAND.paper};color:${BRAND.ink};font:16px/1.6 Inter,sans-serif}
main{max-width:680px;margin:0 auto;padding:40px 24px 96px}
header{display:flex;align-items:center;justify-content:space-between;margin-bottom:56px}
header a{display:flex;align-items:baseline;gap:.28em;color:${BRAND.ink};text-decoration:none;font:500 18px Inter Tight,Inter,sans-serif;letter-spacing:-.02em}
header svg{height:.84em;width:auto;display:block}
nav{display:flex;gap:18px;font:500 12px/1 Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase}
nav a{color:${BRAND.inkSoft};text-decoration:none}nav a[aria-current]{color:${BRAND.ink}}
h1{font:300 56px/.95 Newsreader,serif;letter-spacing:-.02em;margin:0 0 16px}
.lede{color:${BRAND.inkSoft};margin:0 0 8px}.date{color:${BRAND.inkSoft};font-size:13px;margin:0 0 48px}
h2{font:500 20px/1.3 Inter Tight,Inter,sans-serif;letter-spacing:-.01em;margin:40px 0 10px}
p,li{margin:0 0 12px}ul{padding-left:20px;margin:0 0 12px}
a{color:${BRAND.cobalt}}a:focus-visible{outline:2px solid ${BRAND.cobalt};outline-offset:2px}
</style></head><body><main>
<header><a href="${origin}/">${mark()}knowme</a><nav><a href="/privacy"${title === 'Privacy policy' ? ' aria-current="page"' : ''}>Privacy</a><a href="/terms"${title === 'Terms of service' ? ' aria-current="page"' : ''}>Terms</a></nav></header>
<h1>${title}</h1><p class="lede">${lede}</p><p class="date">Last updated ${UPDATED}</p>
${body}
</main></body></html>`
}

export const privacyPage = (origin: string) => legalPage(origin, 'Privacy policy',
  'What knowme collects, why, and how to get it removed. Short, because we keep very little.', `
<h2>Who we are</h2>
<p>knowme (${origin.replace(/^https?:\/\//, '')}) makes digital business cards that live on a web page, a QR code and in Apple Wallet. It is a shipwith.si product. Questions about your data go to <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>

<h2>What we collect</h2>
<ul>
<li><b>Your account.</b> Your email address and name. If you sign up with a password we store a salted hash of it, never the password itself.</li>
<li><b>Sign in with Google or Apple.</b> We receive your name, email address and the provider's account identifier, and use them only to create your account and sign you in. With Apple you can hide your email; we then only see Apple's relay address.</li>
<li><b>Your cards.</b> Whatever you put on a card: name, title, company, contact details, links, bio. A published card is public by design: anyone with its link or QR code, people and AI agents alike, can read it. Unpublish or delete a card to take it down.</li>
<li><b>Card visits.</b> When someone views your card, scans its QR, adds it to Wallet or saves the contact, we record what happened, when, the visitor's country (from our host, Cloudflare) and whether it looked like a bot. We do not store visitors' IP addresses or put cookies on their devices. You see these counts in your dashboard and weekly email.</li>
<li><b>API tokens</b> you create are stored as hashes.</li>
</ul>

<h2>Cookies</h2>
<p>One cookie, set when you sign in, keeps you signed in for up to 30 days. There are no advertising or third-party analytics cookies.</p>

<h2>How we use it</h2>
<p>To run your account, show your cards, build your Apple Wallet pass and send the weekly summary of your cards' activity (you can turn that off in Settings). We do not sell your data, use it for advertising, or share it with anyone except the services below that run knowme.</p>

<h2>Google user data</h2>
<p>knowme's use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. We request only your basic profile (name, email) to sign you in, and do not use it for anything else.</p>

<h2>Services we rely on</h2>
<ul>
<li><b>Cloudflare</b> hosts the site and database and sends our email.</li>
<li><b>Google</b> and <b>Apple</b> handle sign-in if you choose them. Pages load fonts from Google Fonts.</li>
<li><b>Apple Wallet</b>: a pass you add lives on your device; we keep no copy beyond your card.</li>
</ul>

<h2>Keeping and deleting</h2>
<p>We keep your data while your account exists. Deleting a card deletes its visit history. To delete your account, go to Settings and choose <b>Delete account</b>: your account, cards, visit history, API tokens and Google or Apple sign-in links are erased immediately. You can also email <a href="mailto:${CONTACT}">${CONTACT}</a> to ask us to delete it, to send you a copy of your data, or to correct it.</p>

<h2>Children</h2>
<p>knowme is not meant for children under 13, and we do not knowingly collect their data.</p>

<h2>Changes</h2>
<p>If this policy changes we update the date above, and email you first if the change matters.</p>
`)

export const termsPage = (origin: string) => legalPage(origin, 'Terms of service',
  'The deal for using knowme. Plain words, few of them.', `
<h2>Using knowme</h2>
<p>By creating an account you agree to these terms and to our <a href="${origin}/privacy">privacy policy</a>. Keep your sign-in safe; you are responsible for what happens in your account and with your API tokens.</p>

<h2>Your cards</h2>
<p>What you put on a card is yours, and you are responsible for it. Published cards are public. You give us permission to store, display and share your cards (on their page, as QR codes, Wallet passes, contact files and through our API) so the service can work.</p>

<h2>What not to do</h2>
<ul>
<li>Pretend to be someone else, or put other people's details on a card without their consent.</li>
<li>Use cards for spam, scams, phishing, malware or anything unlawful.</li>
<li>Attack, overload or try to break into the service.</li>
</ul>
<p>We may remove cards or close accounts that break these rules.</p>

<h2>The service</h2>
<p>knowme is provided as is. We work to keep it running and your data safe, but we cannot promise it will always be available or error-free, and to the extent the law allows we are not liable for indirect losses from using it. You can stop using knowme at any time; we may change or end features, and will tell you before anything that affects your cards.</p>

<h2>Changes</h2>
<p>We may update these terms; the date above shows when. Continuing to use knowme after a change means you accept it.</p>

<h2>Contact</h2>
<p><a href="mailto:${CONTACT}">${CONTACT}</a></p>
`)
