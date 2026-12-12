import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { api, HttpError, type Card, type Stats } from '../api'
import { useRouter } from '../router'
import { useSession } from '../session'
import { CardArt } from '../components/CardArt'
import { DitherCardIcon, DitherGlobeIcon, DitherQrIcon, DitherScanIcon, DitherShareIcon, DitherUserIcon, DitherViewsIcon, DitherWalletIcon } from '../components/DitherIcons'
import { ACCENTS, ACCENT_IDS, LAYOUTS, LAYOUT_IDS, DEFAULT_DESIGN, slugify, SAMPLE, type CardContent, type Design } from '../../shared/card'

type Step = 'details' | 'publish'
type Draft = { content: CardContent; design: Design; slug: string; mode: 'page' | 'link'; link_url: string; published: boolean }

const ORIGIN = location.origin
const blank = (name = ''): Draft => ({
  content: { name, title: '', company: '', bio: '', email: '', phone: '', website: '', location: '', handle: '', tagline: '', links: [] },
  design: DEFAULT_DESIGN, slug: '', mode: 'page', link_url: '', published: true,
})

// A new card lives only in the browser until Create, so keep its draft per account in
// localStorage: leaving the page or reloading picks up where you stopped.
const draftKey = (userId: string) => `knowme:new-card:${userId}`
export function loadNewDraft(userId: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(userId)) ?? 'null') as Draft | null
    return d && d.content ? { ...blank(), ...d, content: { ...blank().content, ...d.content }, design: { ...DEFAULT_DESIGN, ...d.design } } : null
  } catch { return null }
}
const saveNewDraft = (userId: string, d: Draft | null) => {
  try { d ? localStorage.setItem(draftKey(userId), JSON.stringify(d)) : localStorage.removeItem(draftKey(userId)) } catch { /* storage full or blocked: nothing to do */ }
}

const fromCard = (c: Card): Draft => ({ content: { links: [], ...c.content }, design: c.design, slug: c.slug, mode: c.mode, link_url: c.link_url ?? '', published: c.published })

export function Editor({ id }: { id?: string }) {
  const { user, toast } = useSession()
  const { go } = useRouter()
  const [step, setStep] = useState<Step>('details')
  const [draft, setDraft] = useState<Draft | null>(id ? null : (user && loadNewDraft(user.id)) || blank(user?.name ?? ''))
  const [card, setCard] = useState<Card | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle')
  const [slugState, setSlugState] = useState<{ ok: boolean; reason?: string } | null>(null)
  const [wallet, setWallet] = useState(false)
  const [stats, setStats] = useState<Stats | null>(null)
  const loaded = useRef(false)

  useEffect(() => { api<{ configured: boolean }>('/api/wallet-status').then(r => setWallet(r.configured)).catch(() => {}) }, [])
  useEffect(() => {
    if (!id) return
    api<Card>(`/api/cards/${id}`).then(c => { setCard(c); setDraft(fromCard(c)); loaded.current = true; setStep('publish') }).catch(() => go('/app', true))
    api<Stats>(`/api/cards/${id}/stats?days=30`).then(setStats).catch(() => {})
  }, [id, go])

  // Keep a new card's draft as it is typed, once it has anything in it beyond the prefilled name.
  useEffect(() => {
    if (id || !user || !draft) return
    const empty = JSON.stringify(draft) === JSON.stringify(blank(user.name ?? ''))
    saveNewDraft(user.id, empty ? null : draft)
  }, [id, user, draft])

  // Autosave an existing card shortly after the last edit.
  useEffect(() => {
    if (!card || !draft || !loaded.current) return
    if (JSON.stringify(fromCard(card)) === JSON.stringify(draft)) return
    setSaving('dirty')
    const t = setTimeout(async () => {
      setSaving('saving')
      try {
        const c = await api<Card>(`/api/cards/${card.id}`, { method: 'PATCH', json: { ...draft, link_url: draft.link_url || null, slug: draft.slug || undefined } })
        setCard(c); setError(null); setSaving('saved')
      } catch (e) { setError(e instanceof HttpError ? e.message : 'Could not save'); setSaving('dirty') }
    }, 700)
    return () => clearTimeout(t)
  }, [draft, card])

  // Slug availability, debounced.
  useEffect(() => {
    if (!draft?.slug || draft.slug === card?.slug) { setSlugState(null); return }
    const t = setTimeout(() => api<{ available: boolean; reason?: string }>(`/api/slug-available?slug=${encodeURIComponent(draft.slug)}${card ? `&except=${card.id}` : ''}`).then(r => setSlugState({ ok: r.available, reason: r.reason })), 350)
    return () => clearTimeout(t)
  }, [draft?.slug, card])

  const slugHint = draft ? draft.slug || slugify(draft.content.name || 'your-name') : ''
  const qrUrl = `${ORIGIN}/q/${card?.slug ?? slugHint}`
  // Where a scan lands: the card page, or the redirect in link mode. Open the page with ?preview=1 so
  // the owner's own clicks don't count as visits.
  const linkMode = draft?.mode === 'link'
  const scanText = linkMode ? (draft.link_url.replace(/^https?:\/\//, '') || 'your link') : `${ORIGIN.replace(/^https?:\/\//, '')}/c/${card?.slug ?? slugHint}`
  const scanHref = linkMode ? (/^https?:\/\//.test(draft.link_url) ? draft.link_url : '') : card ? `${card.urls.page}?preview=1` : ''
  const previewContent = useMemo(() => (draft ? { ...draft.content, name: draft.content.name || 'Your Name' } : SAMPLE), [draft])

  if (!draft) return null
  const setC = (p: Partial<CardContent>) => setDraft(d => d && { ...d, content: { ...d.content, ...p } })
  const setD = (p: Partial<Design>) => setDraft(d => d && { ...d, design: { ...d.design, ...p } })

  async function create() {
    if (!draft) return
    setError(null)
    if (!draft.content.name.trim()) { setStep('details'); setError('Add your name first.'); return }
    try {
      const c = await api<Card>('/api/cards', { method: 'POST', json: { ...draft, link_url: draft.link_url || undefined, slug: draft.slug || undefined } })
      if (user) saveNewDraft(user.id, null)
      toast('Your card is live')
      go(`/app/cards/${c.id}`, true)
    } catch (e) { setError(e instanceof HttpError ? e.message : 'Could not create the card') }
  }

  const field = (k: keyof CardContent, label: string, ph: string, type = 'text') => (
    <label className="field"><span>{label}</span><input type={type} value={(draft.content[k] as string) ?? ''} placeholder={ph} onChange={e => setC({ [k]: e.target.value })} /></label>
  )
  const links = draft.content.links ?? []

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">{card ? 'Edit card' : 'New card'}</span>
          <h1>{card ? (draft.content.name || 'Untitled') : 'Make it yours.'}</h1>
        </div>
        {!id && user && draft && JSON.stringify(draft) !== JSON.stringify(blank(user.name ?? '')) && <button className="btn ghost sm" onClick={() => { saveNewDraft(user.id, null); setDraft(blank(user.name ?? '')); setStep('details'); setError(null) }}>Start over</button>}
        {card && <span className="save-state" data-dirty={saving === 'dirty' || saving === 'saving' || undefined}><i />{saving === 'saving' ? 'Saving…' : saving === 'dirty' ? 'Unsaved' : 'All changes saved'}</span>}
      </div>
      <div className="editor">
        <div className="editor-form">
          <div className="steps-tabs" role="tablist">
            {(['details', 'publish'] as Step[]).map((s, i) => <button key={s} role="tab" aria-selected={step === s} data-on={step === s || undefined} onClick={() => setStep(s)}>{i + 1}. {s[0]!.toUpperCase() + s.slice(1)}</button>)}
          </div>
          {error && <div className="alert" role="alert">{error}</div>}

          {step === 'details' && (
            <section className="panel">
              {field('name', 'Name', 'Ana Ribeiro')}
              <div className="row2">{field('title', 'Title', 'Product Designer')}{field('company', 'Company', 'Northwind Studio')}</div>
              <label className="field"><span>Mission or bio</span><textarea value={draft.content.bio ?? ''} maxLength={280} placeholder="One or two lines about what you do and why." onChange={e => setC({ bio: e.target.value })} /><small>{(draft.content.bio ?? '').length}/280 · shown on your card page and the back of the pass</small></label>
              <div className="row2">{field('email', 'Email', 'ana@studio.com', 'email')}{field('phone', 'Phone', '+1 415 555 0134', 'tel')}</div>
              <div className="row2">{field('website', 'Website', 'studio.com')}{field('location', 'Location', 'Lisbon, PT')}</div>
              <div className="row2">{field('handle', 'Handle', 'anaribeiro')}{field('tagline', 'Tagline', 'Branding, Product, Editorial')}</div>
              <div className="field"><span>Links</span>
                <div className="links-edit">
                  {links.map((l, i) => (
                    <div className="l" key={i}>
                      <input value={l.label} placeholder="LinkedIn" aria-label="Link label" onChange={e => setC({ links: links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                      <input value={l.url} placeholder="linkedin.com/in/you" aria-label="Link URL" onChange={e => setC({ links: links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
                      <button className="icon-btn" aria-label="Remove link" onClick={() => setC({ links: links.filter((_, j) => j !== i) })}>×</button>
                    </div>
                  ))}
                  {links.length < 6 && <button className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={() => setC({ links: [...links, { label: '', url: '' }] })}>Add a link</button>}
                </div>
              </div>
              <div className="field"><span>Design</span>
                <div className="layouts" role="radiogroup" aria-label="Design">
                  {LAYOUT_IDS.map(k => (
                    <button key={k} role="radio" aria-checked={draft.design.layout === k} data-on={draft.design.layout === k || undefined} onClick={() => setD({ layout: k })}
                      style={{ '--f': ACCENTS[draft.design.accent].field } as CSSProperties}>
                      <i className={`lay lay-${k}`} aria-hidden="true"><b /></i>
                      <span><b>{LAYOUTS[k].label}</b><small>{LAYOUTS[k].note}</small></span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="field"><span>Card colour</span>
                <div className="accents" role="radiogroup" aria-label="Card colour">
                  {ACCENT_IDS.map(k => (
                    <button key={k} role="radio" aria-checked={draft.design.accent === k} data-on={draft.design.accent === k || undefined} onClick={() => setD({ accent: k })}>
                      <i style={{ background: ACCENTS[k].field }} />{ACCENTS[k].label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="toggle"><span>QR code on the card</span><input type="checkbox" checked={draft.design.showQr} onChange={e => setD({ showQr: e.target.checked })} /></label>
              {!card && <button className="btn" style={{ width: '100%', marginTop: 8 }} onClick={() => setStep('publish')}>Next: publish <span className="arr">→</span></button>}
            </section>
          )}

          {step === 'publish' && (
            <section className="panel publish-box">
              <div className="field" style={{ margin: 0 }}><span>Your address</span>
                <div className="prefix"><span>knowme.shipwith.si/c/</span><input value={draft.slug} placeholder={slugHint} onChange={e => setDraft({ ...draft, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} /></div>
                {slugState && <small style={{ color: slugState.ok ? 'var(--accent)' : 'var(--danger)' }}>{slugState.ok ? 'Available' : slugState.reason}</small>}
              </div>
              <div className="field" style={{ margin: 0 }}><span>When someone scans your QR</span>
                <div className="mode-cards">
                  <button className="mode-card" data-on={draft.mode === 'page' || undefined} onClick={() => setDraft({ ...draft, mode: 'page' })}><b>Open my knowme page</b><small>Your card, bio, links, Save contact and Add to Wallet.</small></button>
                  <button className="mode-card" data-on={draft.mode === 'link' || undefined} onClick={() => setDraft({ ...draft, mode: 'link' })}><b>Go to a link</b><small>Redirect to any URL. Change it later; the printed QR keeps working.</small></button>
                </div>
              </div>
              {draft.mode === 'link' && <label className="field" style={{ margin: 0 }}><span>Redirect to</span><input value={draft.link_url} placeholder="https://calendly.com/you" onChange={e => setDraft({ ...draft, link_url: e.target.value })} /></label>}
              <label className="toggle"><span>Published</span><input type="checkbox" checked={draft.published} onChange={e => setDraft({ ...draft, published: e.target.checked })} /></label>
              {!card ? (
                <button className="btn lg" onClick={create}>Publish card</button>
              ) : (
                <>
                  <div className="publish-urls">
                    <div className="url-row"><code>{card.urls.page}</code><button className="btn ghost sm" onClick={() => { navigator.clipboard.writeText(card.urls.page); toast('Link copied') }}><DitherShareIcon size={18} />Copy</button><a className="btn ghost sm" href={`${card.urls.page}?preview=1`} target="_blank" rel="noreferrer"><DitherGlobeIcon size={18} />Open</a></div>
                    <div className="url-row"><code>QR → {card.urls.qr_target}</code><a className="btn ghost sm" href={card.urls.qr_svg} download={`${card.slug}-qr.svg`}><DitherQrIcon size={18} />QR .svg</a></div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <a className="btn wallet" href={wallet ? card.urls.wallet : undefined} aria-disabled={!wallet} onClick={e => { if (!wallet) { e.preventDefault(); toast('Apple Wallet signing is being set up. Your card is saved and will work once it is.') } }}>
                      <DitherWalletIcon size={20} />
                      Add to Apple Wallet
                    </a>
                    <a className="btn ghost" href={card.urls.vcard}><DitherUserIcon size={18} />Download vCard</a>
                    <a className="btn ghost" href={card.urls.card_svg} download={`${card.slug}.svg`}><DitherCardIcon size={18} />Card .svg</a>
                  </div>
                  {stats && (
                    <div style={{ display: 'grid', gap: 10, marginTop: 6 }}>
                      <div className="kpis">
                        {([['view', 'Views', DitherViewsIcon], ['scan', 'QR scans', DitherScanIcon], ['wallet', 'Wallet adds', DitherWalletIcon], ['vcard', 'Saved', DitherUserIcon]] as const).map(([k, l, I]) => <div className="kpi" key={k}><I size={20} /><b>{stats.totals[k] ?? 0}</b><small>{l} · 30d</small></div>)}
                      </div>
                      <div className="spark" aria-label="Daily views and scans, last 30 days">
                        {(() => { const max = Math.max(1, ...stats.series.map(d => d.views + d.scans)); return stats.series.map(d => <i key={d.date} title={`${d.date}: ${d.views} views, ${d.scans} scans`} className={d.scans > d.views ? 's' : ''} style={{ height: `${((d.views + d.scans) / max) * 100}%` }} />) })()}
                      </div>
                    </div>
                  )}
                  <button className="btn danger sm" style={{ justifySelf: 'start', marginTop: 8 }} onClick={async () => {
                    if (!confirm('Delete this card? Its QR code will stop working. This cannot be undone.')) return
                    await api(`/api/cards/${card.id}`, { method: 'DELETE' }); toast('Card deleted'); go('/app', true)
                  }}>Delete card</button>
                </>
              )}
            </section>
          )}
        </div>

        <div className="preview">
          <div className="preview-stage">
            <CardArt className="preview-card" content={previewContent} design={draft.design} qrUrl={qrUrl} />
          </div>
          <p className="preview-note"><span>Scanning the QR opens</span>{scanHref ? <a href={scanHref} target="_blank" rel="noreferrer">{scanText}</a> : <u>{scanText}</u>}</p>
        </div>
      </div>
    </>
  )
}
