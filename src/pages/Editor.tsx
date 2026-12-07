import { useEffect, useMemo, useRef, useState } from 'react'
import { api, HttpError, type Card, type Stats } from '../api'
import { useRouter } from '../router'
import { useSession } from '../session'
import { CardArt, Flipper } from '../components/CardArt'
import {
  TEMPLATES, FONTS, FONT_IDS, PATTERN_IDS, templateById, slugify, SAMPLE,
  type CardContent, type Design, type FontId, type PatternId, type TemplateId,
} from '../../shared/card'

type Step = 'details' | 'design' | 'publish'
type Draft = { content: CardContent; design: Design; slug: string; mode: 'page' | 'link'; link_url: string; published: boolean }

const ORIGIN = location.origin
const blank = (name = ''): Draft => ({
  content: { name, title: '', company: '', bio: '', email: '', phone: '', website: '', location: '', handle: '', tagline: '', links: [] },
  design: templateById('aura').defaults, slug: '', mode: 'page', link_url: '', published: true,
})

const fromCard = (c: Card): Draft => ({ content: { links: [], ...c.content }, design: c.design, slug: c.slug, mode: c.mode, link_url: c.link_url ?? '', published: c.published })

export function Editor({ id }: { id?: string }) {
  const { user, toast } = useSession()
  const { go } = useRouter()
  const [step, setStep] = useState<Step>('details')
  const [draft, setDraft] = useState<Draft | null>(id ? null : blank(user?.name ?? ''))
  const [card, setCard] = useState<Card | null>(null)
  const [back, setBack] = useState(false)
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
  const previewContent = useMemo(() => (draft ? { ...draft.content, name: draft.content.name || 'Your Name' } : SAMPLE), [draft])

  if (!draft) return null
  const setC = (p: Partial<CardContent>) => setDraft(d => d && { ...d, content: { ...d.content, ...p } })
  const setD = (p: Partial<Design>) => setDraft(d => d && { ...d, design: { ...d.design, ...p } })
  const pickTemplate = (t: TemplateId) => setDraft(d => d && { ...d, design: { ...templateById(t).defaults } })

  async function create() {
    if (!draft) return
    setError(null)
    if (!draft.content.name.trim()) { setStep('details'); setError('Add your name first.'); return }
    try {
      const c = await api<Card>('/api/cards', { method: 'POST', json: { ...draft, link_url: draft.link_url || undefined, slug: draft.slug || undefined } })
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
        {card && <span className="save-state" data-dirty={saving === 'dirty' || saving === 'saving' || undefined}><i />{saving === 'saving' ? 'Saving…' : saving === 'dirty' ? 'Unsaved' : 'All changes saved'}</span>}
      </div>
      <div className="editor">
        <div className="editor-form">
          <div className="steps-tabs" role="tablist">
            {(['details', 'design', 'publish'] as Step[]).map((s, i) => <button key={s} role="tab" aria-selected={step === s} data-on={step === s || undefined} onClick={() => setStep(s)}>{i + 1}. {s[0]!.toUpperCase() + s.slice(1)}</button>)}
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
              {!card && <button className="btn" style={{ width: '100%', marginTop: 8 }} onClick={() => setStep('design')}>Next: pick a design</button>}
            </section>
          )}

          {step === 'design' && (
            <section className="panel" style={{ display: 'grid', gap: 18 }}>
              <div className="field" style={{ margin: 0 }}><span>Template</span>
                <div className="tpl-grid">
                  {TEMPLATES.map(t => (
                    <button key={t.id} className="tpl" data-on={draft.design.template === t.id || undefined} onClick={() => pickTemplate(t.id)} title={t.blurb}>
                      <CardArt content={previewContent} design={draft.design.template === t.id ? draft.design : t.defaults} qrUrl={qrUrl} />
                      <span>{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="field" style={{ margin: 0 }}><span>Palette</span>
                <div className="swatches">
                  {templateById(draft.design.template).palettes.map(p => {
                    const on = draft.design.bg === p[0] && draft.design.accent === p[2]
                    return <button key={p.join()} className="swatch" data-on={on || undefined} aria-label={`Palette ${p.join(' ')}`} onClick={() => setD({ bg: p[0], fg: p[1], accent: p[2], accent2: p[3] })}>{p.map((c, i) => <i key={i} style={{ background: c }} />)}</button>
                  })}
                </div>
              </div>
              <div className="colors">
                {(['bg', 'fg', 'accent', 'accent2'] as const).map(k => (
                  <div className="color" key={k}>{{ bg: 'Background', fg: 'Text', accent: 'Accent', accent2: 'Second' }[k]}
                    <label><input type="color" value={draft.design[k]} onChange={e => setD({ [k]: e.target.value.toUpperCase() })} />{draft.design[k]}</label>
                  </div>
                ))}
              </div>
              <div className="field" style={{ margin: 0 }}><span>Typeface</span>
                <div className="chips">{FONT_IDS.map(f => <button key={f} data-on={draft.design.font === f || undefined} style={{ fontFamily: FONTS[f].family }} onClick={() => setD({ font: f as FontId })}>{FONTS[f].label}</button>)}</div>
              </div>
              <div className="field" style={{ margin: 0 }}><span>Pattern</span>
                <div className="chips">{PATTERN_IDS.map(p => <button key={p} data-on={draft.design.pattern === p || undefined} onClick={() => setD({ pattern: p as PatternId })}>{p[0]!.toUpperCase() + p.slice(1)}</button>)}</div>
              </div>
              <label className="field" style={{ margin: 0 }}><span>Corner radius · {draft.design.radius}</span><input type="range" min={0} max={60} value={draft.design.radius} onChange={e => setD({ radius: +e.target.value })} /></label>
              <div>
                <label className="toggle"><span>Film grain</span><input type="checkbox" checked={draft.design.grain} onChange={e => setD({ grain: e.target.checked })} /></label>
                <label className="toggle"><span>QR code on the card</span><input type="checkbox" checked={draft.design.showQr} onChange={e => setD({ showQr: e.target.checked })} /></label>
              </div>
              {!card && <button className="btn" style={{ width: '100%' }} onClick={() => setStep('publish')}>Next: publish</button>}
            </section>
          )}

          {step === 'publish' && (
            <section className="panel publish-box">
              <div className="field" style={{ margin: 0 }}><span>Your address</span>
                <div className="prefix"><span>knowme.shipwith.si/c/</span><input value={draft.slug} placeholder={slugHint} onChange={e => setDraft({ ...draft, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} /></div>
                {slugState && <small style={{ color: slugState.ok ? 'var(--cobalt)' : 'var(--danger)' }}>{slugState.ok ? 'Available' : slugState.reason}</small>}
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
                    <div className="url-row"><code>{card.urls.page}</code><button className="btn ghost sm" onClick={() => { navigator.clipboard.writeText(card.urls.page); toast('Link copied') }}>Copy</button><a className="btn ghost sm" href={`${card.urls.page}?preview=1`} target="_blank" rel="noreferrer">Open</a></div>
                    <div className="url-row"><code>QR → {card.urls.qr_target}</code><a className="btn ghost sm" href={card.urls.qr_svg} download={`${card.slug}-qr.svg`}>QR .svg</a></div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <a className="btn wallet" href={wallet ? card.urls.wallet : undefined} aria-disabled={!wallet} onClick={e => { if (!wallet) { e.preventDefault(); toast('Apple Wallet signing is being set up. Your card is saved and will work once it is.') } }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden><rect x="3" y="5" width="18" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M3 9h18M15 14h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                      Add to Apple Wallet
                    </a>
                    <a className="btn ghost" href={card.urls.vcard}>Download vCard</a>
                    <a className="btn ghost" href={card.urls.front_svg} download={`${card.slug}-front.svg`}>Card .svg</a>
                  </div>
                  {stats && (
                    <div style={{ display: 'grid', gap: 10, marginTop: 6 }}>
                      <div className="kpis">
                        {[['view', 'Views'], ['scan', 'QR scans'], ['wallet', 'Wallet adds'], ['vcard', 'Saved']].map(([k, l]) => <div className="kpi" key={k}><b>{stats.totals[k!] ?? 0}</b><small>{l} · 30d</small></div>)}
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
            <Flipper content={previewContent} design={draft.design} qrUrl={qrUrl} back={back} onFlip={setBack} />
            <div className="preview-bar">
              <div className="seg"><button data-on={!back || undefined} onClick={() => setBack(false)}>Front</button><button data-on={back || undefined} onClick={() => setBack(true)}>Back</button></div>
              <button className="btn ghost sm" onClick={() => { const t = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)]!; const p = t.palettes[Math.floor(Math.random() * t.palettes.length)]!; setD({ ...t.defaults, bg: p[0], fg: p[1], accent: p[2], accent2: p[3], pattern: Math.random() < .35 ? PATTERN_IDS[1 + Math.floor(Math.random() * 5)]! : 'none' }) }}>Surprise me</button>
            </div>
          </div>
          <p style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 13.5, margin: 0 }}>Click the card to flip it. The QR points at {qrUrl.replace(/^https?:\/\//, '')}.</p>
        </div>
      </div>
    </>
  )
}
