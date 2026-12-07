import { memo, useId, useMemo, useState } from 'react'
import { renderCardSVG, type CardContent, type Design } from '../../shared/card'

type P = { content: CardContent; design: Design; qrUrl: string; side?: 'front' | 'back'; className?: string }

export const CardArt = memo(function CardArt({ content, design, qrUrl, side = 'front', className }: P) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const svg = useMemo(() => renderCardSVG({ content, design, qrUrl, side, uid }), [content, design, qrUrl, side, uid])
  return <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />
})

export function Flipper({ content, design, qrUrl, back, onFlip }: Omit<P, 'side'> & { back?: boolean; onFlip?: (b: boolean) => void }) {
  const [own, setOwn] = useState(false)
  const isBack = back ?? own
  const flip = () => (onFlip ? onFlip(!isBack) : setOwn(!own))
  return (
    <div className="flipper" data-back={isBack || undefined} role="button" tabIndex={0} aria-label="Flip card" onClick={flip} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), flip())}>
      <div className="flipper-inner">
        <CardArt className="side front" content={content} design={design} qrUrl={qrUrl} side="front" />
        <CardArt className="side back" content={content} design={design} qrUrl={qrUrl} side="back" />
      </div>
    </div>
  )
}
