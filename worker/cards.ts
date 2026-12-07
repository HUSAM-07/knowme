// Card service: the one place that reads and writes cards. The REST API and
// the MCP server both call these, so people and agents get identical rules.
import { cleanContent, cleanDesign, safeUrl, slugify, SLUG_RE, RESERVED_SLUGS, type CardContent, type Design } from '../shared/card'
import { newId } from './auth'
import type { CardRow, Env } from './env'

export type Card = {
  id: string
  slug: string
  content: CardContent
  design: Design
  mode: 'page' | 'link'
  link_url: string | null
  published: boolean
  urls: { page: string; qr_target: string; qr_svg: string; front_svg: string; back_svg: string; vcard: string; wallet: string; json: string }
  created_at: string
  updated_at: string
}

export class ApiError extends Error {
  constructor(public status: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 501, public code: string, message: string) { super(message) }
}

export function toCard(row: CardRow, origin: string): Card {
  const base = `${origin}/c/${row.slug}`
  return {
    id: row.id,
    slug: row.slug,
    content: JSON.parse(row.data),
    design: JSON.parse(row.design),
    mode: row.mode,
    link_url: row.link_url,
    published: !!row.published,
    urls: {
      page: base, qr_target: `${origin}/q/${row.slug}`, qr_svg: `${base}/qr.svg`, front_svg: `${base}/front.svg`, back_svg: `${base}/back.svg`,
      vcard: `${base}.vcf`, wallet: `${base}/wallet.pkpass`, json: `${base}.json`,
    },
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  }
}

async function slugTaken(env: Env, slug: string, exceptId?: string) {
  const r = await env.DB.prepare('SELECT id FROM cards WHERE slug = ?').bind(slug).first<{ id: string }>()
  return !!r && r.id !== exceptId
}

export async function checkSlug(env: Env, raw: string, exceptId?: string) {
  const slug = raw.toLowerCase().trim()
  if (!SLUG_RE.test(slug)) return { slug, ok: false, reason: 'Use 3-40 lowercase letters, numbers or dashes.' }
  if (RESERVED_SLUGS.has(slug)) return { slug, ok: false, reason: 'That one is reserved.' }
  if (await slugTaken(env, slug, exceptId)) return { slug, ok: false, reason: 'Already taken.' }
  return { slug, ok: true }
}

async function uniqueSlug(env: Env, base: string) {
  let s = slugify(base)
  if (s.length < 3) s = `${s}-card`
  if (!(await slugTaken(env, s)) && !RESERVED_SLUGS.has(s)) return s
  for (let i = 0; i < 5; i++) {
    const t = `${s.slice(0, 32)}-${newId(3).toLowerCase().slice(0, 4)}`
    if (!(await slugTaken(env, t))) return t
  }
  return `card-${newId(6).toLowerCase()}`
}

export type CardInput = { content?: Partial<CardContent>; design?: Partial<Design>; slug?: string; mode?: 'page' | 'link'; link_url?: string | null; published?: boolean }

function validateMode(mode: unknown, link: string | null | undefined) {
  if (mode !== undefined && mode !== 'page' && mode !== 'link') throw new ApiError(422, 'invalid_mode', 'mode must be "page" or "link".')
  if (mode === 'link' && !link) throw new ApiError(422, 'link_required', 'mode "link" needs link_url: the address the QR code should open.')
}

export async function listCards(env: Env, userId: string) {
  const { results } = await env.DB.prepare('SELECT * FROM cards WHERE user_id = ? ORDER BY updated_at DESC').bind(userId).all<CardRow>()
  return results
}

export async function getOwnedCard(env: Env, userId: string, idOrSlug: string) {
  const row = await env.DB.prepare('SELECT * FROM cards WHERE (id = ? OR slug = ?) AND user_id = ?').bind(idOrSlug, idOrSlug, userId).first<CardRow>()
  if (!row) throw new ApiError(404, 'not_found', 'No card with that id or slug on your account.')
  return row
}

export async function createCard(env: Env, userId: string, input: CardInput) {
  const content = cleanContent(input.content ?? {})
  if (!content.name) throw new ApiError(422, 'name_required', 'content.name is required.')
  const design = cleanDesign(input.design ?? {})
  const link = input.link_url ? safeUrl(input.link_url) ?? null : null
  if (input.link_url && !link) throw new ApiError(422, 'invalid_link', 'link_url must be an http(s) URL.')
  validateMode(input.mode, link)
  let slug: string
  if (input.slug) {
    const chk = await checkSlug(env, input.slug)
    if (!chk.ok) throw new ApiError(409, 'slug_unavailable', `Slug "${chk.slug}": ${chk.reason}`)
    slug = chk.slug
  } else slug = await uniqueSlug(env, content.name)
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM cards WHERE user_id = ?').bind(userId).first<{ n: number }>()
  if ((count?.n ?? 0) >= 25) throw new ApiError(422, 'limit', 'You can have up to 25 cards.')
  const now = Date.now()
  const row: CardRow = {
    id: newId(), user_id: userId, slug, data: JSON.stringify(content), design: JSON.stringify(design),
    mode: input.mode ?? 'page', link_url: link, published: input.published === false ? 0 : 1, created_at: now, updated_at: now,
  }
  await env.DB.prepare('INSERT INTO cards (id, user_id, slug, data, design, mode, link_url, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(row.id, row.user_id, row.slug, row.data, row.design, row.mode, row.link_url, row.published, row.created_at, row.updated_at).run()
  return row
}

export async function updateCard(env: Env, userId: string, idOrSlug: string, input: CardInput) {
  const row = await getOwnedCard(env, userId, idOrSlug)
  const content = input.content ? cleanContent(input.content, JSON.parse(row.data)) : JSON.parse(row.data)
  if (!content.name) throw new ApiError(422, 'name_required', 'content.name cannot be empty.')
  const design = input.design ? cleanDesign(input.design, JSON.parse(row.design)) : JSON.parse(row.design)
  let link = row.link_url
  if (input.link_url !== undefined) {
    link = input.link_url ? safeUrl(input.link_url) ?? null : null
    if (input.link_url && !link) throw new ApiError(422, 'invalid_link', 'link_url must be an http(s) URL.')
  }
  const mode = input.mode ?? row.mode
  validateMode(mode, link)
  let slug = row.slug
  if (input.slug && input.slug !== row.slug) {
    const chk = await checkSlug(env, input.slug, row.id)
    if (!chk.ok) throw new ApiError(409, 'slug_unavailable', `Slug "${chk.slug}": ${chk.reason}`)
    slug = chk.slug
  }
  const published = input.published === undefined ? row.published : input.published ? 1 : 0
  const now = Date.now()
  await env.DB.prepare('UPDATE cards SET slug = ?, data = ?, design = ?, mode = ?, link_url = ?, published = ?, updated_at = ? WHERE id = ?')
    .bind(slug, JSON.stringify(content), JSON.stringify(design), mode, link, published, now, row.id).run()
  return { ...row, slug, data: JSON.stringify(content), design: JSON.stringify(design), mode, link_url: link, published, updated_at: now }
}

export async function deleteCard(env: Env, userId: string, idOrSlug: string) {
  const row = await getOwnedCard(env, userId, idOrSlug)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM visits WHERE card_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM cards WHERE id = ?').bind(row.id),
  ])
  return row
}

export async function cardStats(env: Env, cardId: string, days = 30) {
  const since = Date.now() - days * 864e5
  const [totals, daily, all] = await env.DB.batch<any>([
    env.DB.prepare('SELECT kind, COUNT(*) AS n FROM visits WHERE card_id = ? AND ts >= ? GROUP BY kind').bind(cardId, since),
    env.DB.prepare('SELECT CAST(ts / 86400000 AS INTEGER) AS day, kind, COUNT(*) AS n FROM visits WHERE card_id = ? AND ts >= ? GROUP BY day, kind ORDER BY day').bind(cardId, since),
    env.DB.prepare('SELECT kind, COUNT(*) AS n FROM visits WHERE card_id = ? GROUP BY kind').bind(cardId),
  ])
  const sum = (rows: { kind: string; n: number }[]) => Object.fromEntries(['view', 'scan', 'wallet', 'vcard', 'click'].map(k => [k, rows.find(r => r.kind === k)?.n ?? 0]))
  const byDay = new Map<number, Record<string, number>>()
  for (const r of daily.results as { day: number; kind: string; n: number }[]) {
    const e = byDay.get(r.day) ?? {}
    e[r.kind] = r.n
    byDay.set(r.day, e)
  }
  const today = Math.floor(Date.now() / 864e5)
  const series = Array.from({ length: days }, (_, i) => {
    const day = today - days + 1 + i
    const e = byDay.get(day) ?? {}
    return { date: new Date(day * 864e5).toISOString().slice(0, 10), views: e.view ?? 0, scans: e.scan ?? 0, wallet: e.wallet ?? 0 }
  })
  return { days, totals: sum(totals.results), all_time: sum(all.results), series }
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|curl|wget|python|node-fetch|axios|go-http|headless/i

export function recordVisit(env: Env, ctx: ExecutionContext, req: Request, cardId: string, kind: 'view' | 'scan' | 'wallet' | 'vcard' | 'click') {
  const ua = req.headers.get('user-agent') ?? ''
  const country = (req as any).cf?.country ?? null
  ctx.waitUntil(
    env.DB.prepare('INSERT INTO visits (card_id, kind, ts, country, agent) VALUES (?, ?, ?, ?, ?)')
      .bind(cardId, kind, Date.now(), country, BOT.test(ua) ? 1 : 0).run().catch(() => {}),
  )
}
