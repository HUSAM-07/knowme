import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '../router'
import { Logo } from '../components/Logo'
import { CardArt } from '../components/CardArt'
import { HeroDemo } from '../hero/HeroDemo'
import { Wordmark, Mark, PixelEdge, GlyphArt, Garden } from '../components/Brand'
import { DITHER_ICONS, type DitherIconName } from '../components/DitherIcons'
import { useSession } from '../session'
import { api } from '../api'
import { ACCENTS, ACCENT_IDS, SAMPLE, type CardContent, type Design } from '../../shared/card'

const PEOPLE: CardContent[] = [
  SAMPLE,
  { name: 'Leo Hart', title: 'Founder', company: 'Orbit', handle: 'leohart', phone: '+30 210 555 0142', email: 'leo@orbit.dev', website: 'orbit.dev', location: 'Athens', tagline: 'Launch, Grow, Repeat', links: [{ label: 'LinkedIn', url: 'https://linkedin.com' }, { label: 'X', url: 'https://x.com' }, { label: 'Site', url: 'https://orbit.dev' }] },
  { name: 'Mina Sato', title: 'Make-up Artist', company: 'Studio Sato', phone: '+81 3 5550 0199', location: 'Tokyo', website: 'studiosato.jp' },
  { name: 'Theo Lund', title: 'Event Director', company: 'Lumen Live Events', email: 'theo@lumenlive.co', location: 'Oslo' },
  { name: 'Kai Moreno', title: 'Chief Marketing Officer', company: 'Halo', phone: '+64 9 555 0188', email: 'kai@halo.co', website: 'halo.co' },
  { name: 'Sam Okafor', title: 'Creative Studio', company: 'Bigwave', tagline: 'Architecture, Branding, Editorial Design', website: 'bigwave.studio', bio: "Let's turn your ideas into waves." },
]
// One design across many people: the field colour and the person change, nothing else.
const MARQUEE: { c: CardContent; d: Design }[] = [
  { c: PEOPLE[1]!, d: { layout: 'classic', accent: 'cobalt', showQr: true } },
  { c: PEOPLE[2]!, d: { layout: 'classic', accent: 'violet', showQr: true } },
  { c: PEOPLE[1]!, d: { layout: 'classic', accent: 'cobalt', showQr: true } },
  { c: PEOPLE[3]!, d: { layout: 'classic', accent: 'sky', showQr: true } },
  { c: PEOPLE[5]!, d: { layout: 'classic', accent: 'violet', showQr: true } },
  { c: PEOPLE[4]!, d: { layout: 'classic', accent: 'cobalt', showQr: true } },
  { c: PEOPLE[0]!, d: { layout: 'classic', accent: 'sky', showQr: true } },
  { c: PEOPLE[5]!, d: { layout: 'classic', accent: 'violet', showQr: true } },
  { c: PEOPLE[0]!, d: { layout: 'classic', accent: 'cobalt', showQr: true } },
  { c: PEOPLE[3]!, d: { layout: 'classic', accent: 'sky', showQr: true } },
]

// The primary action depends on who is looking: a stranger makes a card, someone signed in
// without one creates their first, and someone with cards goes back to them.
type Next = { to: string; label: string; ready: boolean }
function useNextStep(): Next {
  const { user } = useSession()
  const [cards, setCards] = useState<number | null>(null)
  useEffect(() => {
    if (!user) { setCards(null); return }
    let live = true
    api<{ cards: unknown[] }>('/api/cards').then(r => { if (live) setCards(r.cards.length) }, () => { if (live) setCards(0) })
    return () => { live = false }
  }, [user])
  if (!user) return { to: '/signup', label: 'Make your card', ready: true }
  if (cards === null) return { to: '/app', label: 'View your cards', ready: false }
  return cards > 0 ? { to: '/app', label: 'View your cards', ready: true } : { to: '/app/new', label: 'Create a card now', ready: true }
}

// Until a signed-in visitor's card count arrives the button holds its place unseen, so it never
// shows one label and then swaps to another.
const CTA = ({ next, big, light }: { next: Next; big?: boolean; light?: boolean }) =>
  <Link to={next.to} className={`btn ${big ? 'lg' : ''} ${light ? 'light' : ''}`} style={next.ready ? undefined : { visibility: 'hidden' }}>{next.label} <span className="arr">→</span></Link>

const STEPS = [
  { t: 'Fill in the basics', d: 'Name, title, a line about what you do, and where people should find you. Add links if you like; skip anything you do not want on the card.' },
  { t: 'Pick a colour', d: 'One clean card, set in a quiet serif on white. Choose cobalt, sky or violet for its edge. That is the whole design step.' },
  { t: 'Publish, then hand it over', d: 'Your card goes live at its own address with a QR code. One tap puts it in Apple Wallet, ready to show across a table or a hall.' },
]

function Steps() {
  const [on, setOn] = useState(0)
  const refs = useRef<(HTMLDivElement | null)[]>([])
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setOn(Number((e.target as HTMLElement).dataset.i))), { rootMargin: '-45% 0px -45% 0px' })
    refs.current.forEach(r => r && io.observe(r))
    return () => io.disconnect()
  }, [])
  return (
    <div className="steps">
      <div className="steps-index">{STEPS.map((s, i) => <button key={s.t} data-on={on === i || undefined} onClick={() => refs.current[i]?.scrollIntoView({ block: 'center', behavior: 'smooth' })}>{s.t}</button>)}</div>
      <div className="steps-visual">
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 26, background: on === 1 ? '#9C74CF' : on === 2 ? '#0A1FCA' : '#B7DCF7', transition: 'background .6s' }}>
          <div style={{ width: '100%', display: 'grid', gap: 14 }}>
            {on === 0 && (
              <div style={{ background: '#FFFFFF', padding: 16, display: 'grid', gap: 10, color: '#111111', fontSize: 14 }}>
                {[['Name', 'Ana Ribeiro'], ['Title', 'Product Designer'], ['Company', 'Northwind Studio'], ['Mission', 'I design calm software for busy people.']].map(([l, v]) => (
                  <div key={l} style={{ display: 'grid', gap: 3 }}><small style={{ color: '#686868', fontSize: 11, letterSpacing: '.04em', textTransform: 'uppercase' }}>{l}</small><div style={{ background: '#FFFFFF', padding: '10px 12px', boxShadow: 'inset 0 0 0 1px #CFCFC9' }}>{v}</div></div>
                ))}
              </div>
            )}
            {on > 0 && <div style={{ filter: 'drop-shadow(0 18px 26px rgba(0,0,30,.35))', transform: on === 2 ? 'rotate(-3deg)' : 'none', transition: 'transform .6s' }}><CardArt content={SAMPLE} design={{ layout: 'classic', accent: on === 1 ? 'violet' : 'cobalt', showQr: true }} qrUrl="https://knowme.shipwith.si/q/ana" /></div>}
            {on === 1 && <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>{ACCENT_IDS.map(k => <i key={k} style={{ width: 28, height: 28, background: ACCENTS[k].field, boxShadow: k === 'violet' ? '0 0 0 3px #FFFFFF' : 'inset 0 0 0 1px rgba(255,255,255,.4)' }} />)}</div>}
            {on === 2 && <div style={{ display: 'flex', justifyContent: 'center' }}><span className="btn wallet" style={{ pointerEvents: 'none', ['--c' as string]: '#0A1FCA' }}>Add to Apple Wallet <span className="arr">→</span></span></div>}
          </div>
        </div>
      </div>
      <div className="steps-copy">
        {STEPS.map((s, i) => <div key={s.t} data-i={i} ref={el => { refs.current[i] = el }}><span className="eyebrow">Step 0{i + 1}</span><h3>{s.t}</h3><p>{s.d}</p></div>)}
      </div>
    </div>
  )
}

const SNIPPETS = {
  MCP: <><span className="c"># Claude, Cursor or any MCP client</span>{'\n'}{'{'}{'\n'}  <span className="s">"knowme"</span>: {'{'}{'\n'}    <span className="s">"url"</span>: <span className="s">"https://knowme.shipwith.si/mcp"</span>,{'\n'}    <span className="s">"headers"</span>: {'{'} <span className="s">"Authorization"</span>: <span className="s">"Bearer km_…"</span> {'}'}{'\n'}  {'}'}{'\n'}{'}'}{'\n\n'}<span className="c"># then just ask</span>{'\n'}<span className="p">›</span> Make me a card in the Aura style with my{'\n'}  LinkedIn, and point the QR at my Calendly.</>,
  REST: <><span className="k">curl</span> -X POST https://knowme.shipwith.si/api/cards \{'\n'}  -H <span className="s">"Authorization: Bearer km_…"</span> \{'\n'}  -H <span className="s">"Content-Type: application/json"</span> \{'\n'}  -d <span className="s">'{'{'}"content": {'{'}"name": "Ana Ribeiro",{'\n'}        "title": "Product Designer"{'}'},{'\n'}       "design": {'{'}"accent": "cobalt"{'}'}{'}'}'</span>{'\n\n'}<span className="c"># → urls.page, urls.qr_svg, urls.wallet</span></>,
  'llms.txt': <><span className="c"># knowme</span>{'\n'}<span className="c">&gt; Business cards that live in Apple Wallet.</span>{'\n\n'}<span className="k">## For agents: the fastest path</span>{'\n'}1. POST /api/auth/signup {'{'}…, <span className="s">"issue_token"</span>: true{'}'}{'\n'}2. POST /api/cards {'{'}<span className="s">"content"</span>, <span className="s">"design"</span>{'}'}{'\n'}3. Share urls.page{'\n\n'}<span className="k">## Public, no auth</span>{'\n'}/c/{'{'}slug{'}'}.json  /c/{'{'}slug{'}'}.vcf  /q/{'{'}slug{'}'}</>,
}

function Terminal() {
  const [tab, setTab] = useState<keyof typeof SNIPPETS>('MCP')
  return (
    <div className="term">
      <div className="term-head"><i /><i /><i /><div className="term-tabs">{(Object.keys(SNIPPETS) as (keyof typeof SNIPPETS)[]).map(k => <button key={k} data-on={tab === k || undefined} onClick={() => setTab(k)}>{k}</button>)}</div></div>
      <pre>{SNIPPETS[tab]}</pre>
    </div>
  )
}

const FAQ = [
  ['Does the person I meet need an app?', 'No. They scan your QR with their phone camera and your card opens in the browser, with Save contact one tap away.'],
  ['What does the QR code open?', 'Your choice. Either your knowme page (card, bio, links, contact) or any link you set, like a calendar or portfolio. The code itself never changes, so you can switch the destination after printing.'],
  ['Can I print it?', 'Yes. Download the card as SVG; it is vector, so they print sharp at any size. The QR on the printed card stays live.'],
  ['Can my AI agent make the card for me?', 'Yes. knowme has a REST API, an OpenAPI spec, an MCP server and an llms.txt guide. Create a token in Settings and hand it to your agent.'],
  ['Will I know when people look?', 'Every Monday you get an email with views, QR scans and wallet adds for each card. The same numbers are on your dashboard.'],
  ['What does it cost?', 'Nothing while in beta.'],
  ['Why the pixels?', 'A business card is a small, square thing that says a lot in little space. So is a pixel. Every picture on knowme is built from square cells.'],
]

export function Landing() {
  const { user } = useSession()
  const next = useNextStep()
  const account = user ? <Link to="/app">Your cards</Link> : <Link to="/login">Sign in</Link>
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(scrollY > 10)
    on(); addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])
  const marquee = useMemo(() => [...MARQUEE, ...MARQUEE], [])
  return (
    <>
      <header className="nav" data-scrolled={scrolled || undefined}>
        <Logo />
        <nav className="nav-links"><a href="#how">How it works</a><a href="#qr">QR</a><a href="#agents">For agents</a><a href="#faq">FAQ</a>{account}</nav>
        <CTA next={next} />
      </header>

      <section className="hero">
        <span className="eyebrow">Business cards for Apple Wallet</span>
        <h1 className="display">Be easy to know.</h1>
        <p className="lede">One card with your name, your links and a QR code. It lives in your Wallet and never goes out of date.</p>
        <div className="ctas"><CTA next={next} big /><a className="btn lg ghost" href="#how">How it works</a></div>
        <div className="sub">Free in beta · Works with any phone camera · No app on their side</div>
        <div className="hero-garden">
          <Garden />
          <PixelEdge className="t" color="currentColor" side="bottom" seed={11} />
          <PixelEdge className="b" color="#B7DCF7" side="top" seed={4} />
        </div>
      </section>

      <section className="band sky" aria-label="Watch a card go live">
        <div className="band-body" style={{ paddingTop: 30 }}>
          <div className="band-head">
            <h2 className="poster">Publish it. Watch it travel.</h2>
            <p>Hit publish and your card is live with a QR. Show it from your Wallet. Someone scans it and saves your contact. You see it all.</p>
          </div>
          <div className="hero-stage"><HeroDemo /></div>
        </div>
        <PixelEdge color="#B7DCF7" side="bottom" seed={23} />
      </section>

      <section className="section" id="qr">
        <div className="center"><span className="eyebrow">The QR code</span></div>
        <h2>One scan. Anywhere you want.</h2>
        <p className="lede">Every card carries a QR code on our domain. Point it at your knowme page or straight to a link, and change it whenever you like.</p>
        <div className="qr-split">
          <div className="qr-tile a">
            <h3>Your knowme page</h3>
            <p>Your card, a line about you, your links, and a button to save your contact in one tap.</p>
            <GlyphArt scene="card" tone="sky" title="A business card drawn in glyph cells" />
            <div className="qr-flow"><span className="chip ink">Scan</span><span className="arrow" /><span className="chip">knowme.shipwith.si/c/ana</span></div>
          </div>
          <div className="qr-tile b">
            <h3>Any link you choose</h3>
            <p>A calendar, a portfolio, a menu. The printed code keeps working when you change where it goes.</p>
            <GlyphArt scene="cypress" tone="garden" title="Cypresses and a column in glyph cells" />
            <div className="qr-flow"><span className="chip ink">Scan</span><span className="arrow" /><span className="chip">cal.com/ana/intro</span></div>
          </div>
        </div>
      </section>

      <section className="stamps" aria-label="Why knowme">
        {[
          ['01', 'card', 'One card that stays', 'Change your title or your links and every copy updates. Nothing to reprint.'],
          ['02', 'wallet', 'In your Wallet', 'Your card sits in Apple Wallet next to your boarding passes, one double-click away when someone asks.'],
          ['03', 'week', 'A quiet Monday note', 'Views, scans and saves for each card, once a week. Never a ping in between.'],
        ].map(([n, i, t, d]) => { const StampIcon = DITHER_ICONS[i as DitherIconName]; return (
          <div className="stamp" key={n}><div>
            <div className="head"><StampIcon size={48} /><span className="num">{n}</span></div>
            <h3>{t}</h3><p>{d}</p>
          </div></div>
        ) })}
      </section>

      <section className="band cobalt" style={{ marginTop: 110 }}>
        <PixelEdge color="#0A1FCA" side="top" seed={5} />
        <div className="band-body">
          <div className="band-head">
            <h2 className="display" style={{ fontSize: 'clamp(42px, 6vw, 76px)' }}>One card. Clean on purpose.</h2>
            <p>Your name in a quiet serif, your details where people look for them, and an edge in the colour you pick. One side, ready for Wallet and print.</p>
          </div>
          <div className="marquee"><div className="marquee-track">
            {marquee.map((m, i) => <CardArt key={i} className="marquee-card" content={m.c} design={m.d} qrUrl={`https://knowme.shipwith.si/q/${i}`} />)}
          </div></div>
        </div>
        <PixelEdge color="#0A1FCA" side="bottom" seed={17} />
      </section>

      <section className="section" id="how">
        <div className="center"><span className="eyebrow">How it works</span></div>
        <h2>From blank to in your Wallet.</h2>
        <p className="lede">Three steps, about two minutes, no design skills needed.</p>
        <Steps />
      </section>

      <section className="agents" id="agents">
        <div className="agents-grid">
          <div>
            <span className="eyebrow">Agent ready</span>
            <h2 className="poster">Built for people and their agents.</h2>
            <p>Everything you can do in the editor, an agent can do through an API. Hand it a token and say what you want.</p>
            <ul>
              <li><span><b>MCP server</b> at <code>/mcp</code>: create, edit and track cards from any MCP client.</span></li>
              <li><span><b>REST + OpenAPI</b> at <code>/openapi.json</code>, with errors that say what to fix.</span></li>
              <li><span><b>llms.txt</b> so an agent can learn the whole product in one read.</span></li>
              <li><span><b>Every card is data</b>: JSON, vCard and JSON-LD on each public page.</span></li>
            </ul>
          </div>
          <Terminal />
        </div>
      </section>

      <section className="section" id="faq">
        <div className="center"><span className="eyebrow">FAQ</span></div>
        <h2>Good questions.</h2>
        <div className="faq">{FAQ.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>

      <section className="band violet final">
        <PixelEdge color="#9C74CF" side="top" seed={29} />
        <div className="band-body">
          <Mark color="#FFFFFF" className="final-mark" />
          <h2 className="display">Meet once. Stay easy to find.</h2>
          <CTA next={next} big light />
          <GlyphArt scene="bloom" tone="onColor" cols={34} rows={26} className="final-bloom" title="A bloom drawn in glyph cells" />
        </div>
      </section>
      <footer className="foot">
        <Wordmark className="themed" />
        <span>© {new Date().getFullYear()} knowme · a shipwith.si product</span>
        <nav><a href="/llms.txt">llms.txt</a><a href="/openapi.json">API</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a>{account}</nav>
      </footer>
    </>
  )
}
