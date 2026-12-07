// A stateless MCP server (Streamable HTTP, JSON responses) at POST /mcp.
// Authenticate with "Authorization: Bearer km_..." — the same tokens the REST API uses.
import { TEMPLATES, FONT_IDS, PATTERN_IDS, TEMPLATE_IDS, renderCardSVG } from '../shared/card'
import { ApiError, cardStats, checkSlug, createCard, deleteCard, getOwnedCard, listCards, toCard, updateCard } from './cards'
import type { Env, User } from './env'

const PROTOCOL = '2025-06-18'

const contentSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Full name (required on create).' },
    title: { type: 'string' }, company: { type: 'string' }, bio: { type: 'string', description: 'One or two sentences, max 280 chars.' },
    email: { type: 'string' }, phone: { type: 'string' }, website: { type: 'string' }, location: { type: 'string' },
    handle: { type: 'string', description: 'Social handle shown on some templates, without @.' },
    tagline: { type: 'string', description: 'Short line; the Bold template splits it on commas into three service words.' },
    links: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, url: { type: 'string' } }, required: ['label', 'url'] }, maxItems: 6 },
  },
}
const designSchema = {
  type: 'object',
  description: 'Visual design. Omitted fields fall back to the template defaults (see list_templates).',
  properties: {
    template: { type: 'string', enum: [...TEMPLATE_IDS] },
    bg: { type: 'string', description: 'Hex #RRGGBB' }, fg: { type: 'string', description: 'Hex #RRGGBB' },
    accent: { type: 'string', description: 'Hex #RRGGBB' }, accent2: { type: 'string', description: 'Hex #RRGGBB' },
    font: { type: 'string', enum: [...FONT_IDS] }, pattern: { type: 'string', enum: [...PATTERN_IDS] },
    grain: { type: 'boolean' }, radius: { type: 'number', minimum: 0, maximum: 60 }, showQr: { type: 'boolean' },
  },
}
const cardFields = {
  content: contentSchema, design: designSchema,
  slug: { type: 'string', description: 'Public address: knowme.shipwith.si/c/<slug>. 3-40 chars [a-z0-9-].' },
  mode: { type: 'string', enum: ['page', 'link'], description: '"page": the QR opens the knowme card page. "link": the QR redirects to link_url.' },
  link_url: { type: 'string', description: 'Destination for mode "link".' },
  published: { type: 'boolean' },
}
const idArg = { id: { type: 'string', description: 'Card id or slug.' } }

const TOOLS = [
  { name: 'list_templates', description: 'List card templates with their default colors, fonts and palettes. No auth needed.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'list_cards', description: "List the caller's cards with their public URLs.", inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'get_card', description: 'Get one card by id or slug.', inputSchema: { type: 'object', properties: idArg, required: ['id'] }, annotations: { readOnlyHint: true } },
  { name: 'create_card', description: 'Create and publish a business card. Returns the card with its page, QR and Apple Wallet URLs.', inputSchema: { type: 'object', properties: cardFields, required: ['content'] } },
  { name: 'update_card', description: 'Update a card. Only the fields you pass change; content and design merge into what is there.', inputSchema: { type: 'object', properties: { ...idArg, ...cardFields }, required: ['id'] } },
  { name: 'delete_card', description: 'Delete a card and its visit history. The QR code stops working.', inputSchema: { type: 'object', properties: idArg, required: ['id'] }, annotations: { destructiveHint: true } },
  { name: 'check_slug', description: 'Check whether a slug is free.', inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] }, annotations: { readOnlyHint: true } },
  { name: 'get_card_stats', description: 'Views, QR scans, wallet adds and contact saves for a card, with a daily series.', inputSchema: { type: 'object', properties: { ...idArg, days: { type: 'number', minimum: 1, maximum: 90 } }, required: ['id'] }, annotations: { readOnlyHint: true } },
  { name: 'render_card_svg', description: 'Render a card side as SVG markup (for previews).', inputSchema: { type: 'object', properties: { ...idArg, side: { type: 'string', enum: ['front', 'back'] } }, required: ['id'] }, annotations: { readOnlyHint: true } },
]

type Rpc = { jsonrpc: '2.0'; id?: string | number | null; method: string; params?: any }

const ok = (id: Rpc['id'], result: unknown) => ({ jsonrpc: '2.0', id, result })
const fail = (id: Rpc['id'], code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } })
const textResult = (data: unknown, isError = false) => ({ content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }], ...(typeof data === 'object' && !isError ? { structuredContent: data } : {}), isError })

async function callTool(env: Env, origin: string, user: User | null, name: string, args: any) {
  if (name === 'list_templates') return { templates: TEMPLATES }
  if (!user) throw new ApiError(401, 'unauthorized', 'This tool needs an API token. Create one at https://knowme.shipwith.si/app/settings, or POST /api/auth/login with {"issue_token": true}, then send "Authorization: Bearer km_...".')
  switch (name) {
    case 'list_cards': return { cards: (await listCards(env, user.id)).map(r => toCard(r, origin)) }
    case 'get_card': return toCard(await getOwnedCard(env, user.id, String(args.id)), origin)
    case 'create_card': return toCard(await createCard(env, user.id, args), origin)
    case 'update_card': { const { id, ...rest } = args; return toCard(await updateCard(env, user.id, String(id), rest), origin) }
    case 'delete_card': { const r = await deleteCard(env, user.id, String(args.id)); return { deleted: r.id, slug: r.slug } }
    case 'check_slug': { const r = await checkSlug(env, String(args.slug ?? '')); return { slug: r.slug, available: r.ok, reason: r.reason } }
    case 'get_card_stats': { const r = await getOwnedCard(env, user.id, String(args.id)); return { card: r.slug, ...(await cardStats(env, r.id, Math.min(90, Math.max(1, Number(args.days) || 30)))) } }
    case 'render_card_svg': {
      const card = toCard(await getOwnedCard(env, user.id, String(args.id)), origin)
      return renderCardSVG({ content: card.content, design: card.design, qrUrl: card.urls.qr_target, side: args.side === 'back' ? 'back' : 'front' })
    }
  }
  throw new ApiError(404, 'unknown_tool', `Unknown tool: ${name}`)
}

export async function handleMcp(env: Env, origin: string, user: User | null, body: Rpc | Rpc[]) {
  const one = async (m: Rpc) => {
    if (m.id === undefined) return null // notification
    switch (m.method) {
      case 'initialize':
        return ok(m.id, {
          protocolVersion: PROTOCOL,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'knowme', title: 'knowme business cards', version: '0.1.0' },
          instructions: 'Create and manage business cards with QR codes and Apple Wallet passes. Start with list_templates, then create_card. Every card gets a public page at /c/<slug> and a QR target at /q/<slug>.',
        })
      case 'ping': return ok(m.id, {})
      case 'tools/list': return ok(m.id, { tools: TOOLS })
      case 'tools/call': {
        try {
          return ok(m.id, textResult(await callTool(env, origin, user, m.params?.name, m.params?.arguments ?? {})))
        } catch (e) {
          if (e instanceof ApiError) return ok(m.id, textResult(`${e.code}: ${e.message}`, true))
          throw e
        }
      }
      default: return fail(m.id, -32601, `Method not found: ${m.method}`)
    }
  }
  if (Array.isArray(body)) return (await Promise.all(body.map(one))).filter(Boolean)
  return one(body)
}
