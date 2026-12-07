import { useEffect, useState } from 'react'
import { api, type Card, type Stats } from '../api'
import { Link } from '../router'
import { CardArt } from '../components/CardArt'
import { useSession } from '../session'
import { GlyphArt } from '../components/Brand'

export function Dashboard() {
  const { user } = useSession()
  const [cards, setCards] = useState<Card[] | null>(null)
  const [stats, setStats] = useState<Record<string, Stats>>({})
  useEffect(() => {
    api<{ cards: Card[] }>('/api/cards').then(r => {
      setCards(r.cards)
      r.cards.forEach(c => api<Stats>(`/api/cards/${c.id}/stats?days=7`).then(s => setStats(p => ({ ...p, [c.id]: s }))).catch(() => {}))
    })
  }, [])
  const first = user?.name?.split(' ')[0]
  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">Your cards</span>
          <h1>{first ? `Hello, ${first}.` : 'Your cards.'}</h1>
        </div>
        {!!cards?.length && <Link to="/app/new" className="btn">New card <span className="arr">→</span></Link>}
      </div>
      {cards === null ? null : cards.length === 0 ? (
        <div className="empty">
          <GlyphArt scene="card" tone="sky" title="A business card drawn in glyph cells" />
          <h2>No cards yet.</h2>
          <p style={{ color: 'var(--muted)', margin: '0 auto 24px', maxWidth: '44ch' }}>Pick a design, add your details, and it is live with a QR code and an Apple Wallet pass.</p>
          <Link to="/app/new" className="btn lg">Make your first card <span className="arr">→</span></Link>
        </div>
      ) : (
        <div className="grid-cards">
          {cards.map(c => {
            const s = stats[c.id]?.totals
            return (
              <Link key={c.id} to={`/app/cards/${c.id}`} className="card-tile">
                <CardArt className="card-art" content={c.content} design={c.design} qrUrl={c.urls.qr_target} />
                <div className="tile-meta">
                  <div>
                    <b>{c.content.name}</b>
                    <small>/c/{c.slug}{c.mode === 'link' ? ' · QR redirects' : ''}</small>
                  </div>
                  <span className={`pill ${c.published ? 'on' : ''}`}>{c.published ? 'Live' : 'Draft'}</span>
                </div>
                <div className="stat-row">
                  <span><b>{s?.view ?? '–'}</b>views</span>
                  <span><b>{s?.scan ?? '–'}</b>scans</span>
                  <span><b>{s?.wallet ?? '–'}</b>wallet</span>
                  <span style={{ marginLeft: 'auto' }}>last 7 days</span>
                </div>
              </Link>
            )
          })}
          <Link to="/app/new" className="card-tile new"><GlyphArt scene="bloom" cols={24} rows={20} />Make another card →</Link>
        </div>
      )}
    </>
  )
}
