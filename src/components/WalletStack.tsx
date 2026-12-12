import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Card, Stats } from '../api'
import { ACCENTS, cardSize } from '../../shared/card'
import { CardArt } from './CardArt'
import { Wordmark } from './Brand'
import { DitherEditIcon, DitherGlobeIcon } from './DitherIcons'
import { useRouter } from '../router'

// The dashboard's cards as a leather wallet. One card is out on top; the rest are tucked into the
// pocket with their tops showing. Cards keep their own proportions: a portrait card is narrower and
// taller than a long one, and each shows as much of its top in the fan as it needs for its name. Tap the pocket and every card rises out into a stack;
// tap one and it springs to the top while the others drop back in (the motion of Apple Wallet).
// Positions are computed here and animated by CSS transitions on transform.

type Mode = { kind: 'select'; id: string } | { kind: 'fan' }

const DUR = 560 // ms, one move

export function WalletStack({ cards, stats }: { cards: Card[]; stats: Record<string, Stats> }) {
  const { go } = useRouter()
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  const [mode, setMode] = useState<Mode>(() => ({ kind: 'select', id: cards[cards.length - 1]!.id }))
  const prev = useRef<Mode>(mode)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { prev.current = mode }, [mode])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && mode.kind === 'fan') setMode({ kind: 'select', id: cards[cards.length - 1]!.id }) }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [mode, cards])

  // Geometry, all in proportion to the width so it holds from phone to desktop.
  const n = cards.length
  const size = (c: Card) => {
    const { w: cw, h: ch } = cardSize(c.design.layout)
    const width = c.design.layout === 'portrait' ? w * 0.56 : w
    // How much shows in the fanned stack: Classic's colour field and name label, else the mark and the name.
    return { width, height: (width * ch) / cw, peek: w * (c.design.layout === 'classic' ? 0.155 : 0.2) }
  }
  const fanY = cards.reduce<number[]>((ys, c, i) => [...ys, i ? ys[i - 1]! + size(cards[i - 1]!).peek : 0], [])
  const step = w * 0.034 // offset between tucked cards
  const rise = w * 0.06 // how far the front tucked card stands above the pocket
  const gap = w * 0.06
  const pocketH = w * 0.46
  const isOut = (id: string) => mode.kind === 'fan' || mode.id === id
  const tucked = cards.filter(c => !isOut(c.id))
  const k = tucked.length
  const back = k ? rise + (k - 1) * step + w * 0.05 : w * 0.05 // wallet back above the pocket
  const sel0 = mode.kind === 'select' ? cards.find(c => c.id === mode.id) : undefined
  const outBottom = mode.kind === 'fan' ? fanY[n - 1]! + size(cards[n - 1]!).height : size(sel0 ?? cards[n - 1]!).height
  const pocketTop = outBottom + gap + back
  const height = pocketTop + pocketH

  const wasTucked = (id: string) => { const p = prev.current; return p.kind === 'select' && p.id !== id }
  const place = (c: Card, i: number): CSSProperties => {
    if (isOut(c.id)) {
      const y = mode.kind === 'fan' ? fanY[i]! : 0
      const leaving = wasTucked(c.id) // comes up out of the pocket: stay behind its front until clear
      return {
        transform: `translate3d(0, ${y}px, 0)`, zIndex: 100 + i,
        transition: `transform ${DUR}ms var(--spring) ${mode.kind === 'fan' ? i * 28 : 0}ms, z-index 0s linear ${leaving ? DUR * 0.42 : 0}ms`,
      }
    }
    const j = tucked.indexOf(c) // 0 is the back of the pocket, highest
    const y = pocketTop - rise - (k - 1 - j) * step
    return {
      transform: `translate3d(0, ${y}px, 0) scale(.9)`, zIndex: 10 + j,
      transition: `transform ${DUR}ms var(--spring) ${(k - 1 - j) * 22}ms, z-index 0s`,
    }
  }

  const sel = mode.kind === 'select' ? cards.find(c => c.id === mode.id)! : null
  const s = sel ? stats[sel.id]?.totals : undefined
  const pick = (c: Card) => {
    if (mode.kind === 'select' && mode.id === c.id) go(`/app/cards/${c.id}`)
    else setMode({ kind: 'select', id: c.id })
  }
  const fan = () => { if (n > 1) setMode({ kind: 'fan' }) }

  return (
    <div className="wallet-wrap">
      <div className="wallet-head">
        <span className="eyebrow">Wallet</span>
        <span className="wallet-count" aria-label={`${n} cards`}><i aria-hidden="true" />{n}</span>
      </div>
      <div ref={box} className="wallet-case" data-mode={mode.kind} style={{ height: w ? height : undefined, '--w': `${w}px` } as CSSProperties}>
        {w > 0 && <>
          <div className="wallet-back" style={{ transform: `translate3d(0, ${pocketTop - back}px, 0)`, height: back + pocketH }} />
          {cards.map((c, i) => {
            const out = isOut(c.id)
            const sz = size(c)
            const label = mode.kind === 'select' && mode.id === c.id ? `Edit ${c.content.name}` : `Show ${c.content.name}`
            return (
              <button key={c.id} type="button" className="wcard" data-out={out || undefined} data-layout={c.design.layout} style={{ ...place(c, i), left: (w - sz.width) / 2, right: 'auto', width: sz.width, height: sz.height }}
                onClick={() => (out ? pick(c) : fan())} aria-label={out ? label : undefined} aria-hidden={out ? undefined : true} tabIndex={out ? 0 : -1}>
                <CardArt className="wcard-art" content={c.content} design={c.design} qrUrl={c.urls.qr_target} />
                {c.design.layout === 'classic' && <span className="wcard-head" style={{ color: ACCENTS[c.design.accent].on }}><b>{c.content.name || 'Untitled'}</b><small>{c.published ? 'Live' : 'Draft'}</small></span>}
              </button>
            )
          })}
          <button type="button" className="wallet-pocket" style={{ transform: `translate3d(0, ${pocketTop}px, 0)`, height: pocketH }} onClick={fan} disabled={n < 2}
            aria-label={mode.kind === 'fan' ? 'All cards are out' : `Open the wallet: ${n} cards`}>
            <Wordmark className="wallet-emboss" color="currentColor" markColor="currentColor" />
          </button>
        </>}
      </div>
      <div className="wallet-detail" aria-live="polite">
        {sel ? <>
          <div>
            <b>{sel.content.name || 'Untitled'}</b>
            <small>/c/{sel.slug}{sel.mode === 'link' ? ' · QR redirects' : ''} · {sel.published ? `${s?.scan ?? '–'} scans · ${s?.view ?? '–'} views · ${s?.wallet ?? '–'} wallet · 7d` : 'Draft'}</small>
          </div>
          <div className="wallet-actions">
            <a className="btn ghost sm" href={`${sel.urls.page}?preview=1`} target="_blank" rel="noreferrer"><DitherGlobeIcon size={18} />Open page</a>
            <button type="button" className="btn sm" onClick={() => go(`/app/cards/${sel.id}`)}><DitherEditIcon size={18} />Edit card</button>
          </div>
        </> : <small>Pick a card. Esc puts them back.</small>}
      </div>
    </div>
  )
}
