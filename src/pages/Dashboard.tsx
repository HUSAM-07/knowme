import { useEffect, useState } from 'react'
import { api, type Card, type Stats } from '../api'
import { Link } from '../router'
import { useSession } from '../session'
import { GlyphArt } from '../components/Brand'
import { WalletStack } from '../components/WalletStack'
import { loadNewDraft } from './Editor'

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
  const unsaved = user ? loadNewDraft(user.id) : null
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
          <Link to="/app/new" className="btn lg">{unsaved ? 'Finish your card' : 'Make your first card'} <span className="arr">→</span></Link>
        </div>
      ) : (
        <>
          <WalletStack cards={[...cards].reverse()} stats={stats} />
          <div className="stack-foot">
            {unsaved && <Link to="/app/new" className="btn ghost">Finish {unsaved.content.name ? `“${unsaved.content.name}”` : 'your unsaved card'} <span className="arr">→</span></Link>}
            <Link to="/app/new" className="btn ghost">Make another card <span className="arr">→</span></Link>
          </div>
        </>
      )}
    </>
  )
}
