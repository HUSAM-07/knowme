import { memo, useId, useMemo } from 'react'
import { renderCardSVG, type CardContent, type Design } from '../../shared/card'

type P = { content: CardContent; design: Design; qrUrl: string; className?: string }

// The card has one side. Its wrapper carries the design's layout, for proportion-aware CSS.
export const CardArt = memo(function CardArt({ content, design, qrUrl, className }: P) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const svg = useMemo(() => renderCardSVG({ content, design, qrUrl, uid }), [content, design, qrUrl, uid])
  return <div className={className} data-layout={design.layout} dangerouslySetInnerHTML={{ __html: svg }} />
})
