import { Hono, type Context } from 'hono'
import { ACCENTS, DEFAULT_DESIGN, renderCardSVG, qrSvg, cleanContent, cleanDesign } from '../shared/card'
import {
  identify, requireUser, rateLimited, hashPassword, verifyPassword, createSession, destroySession, createApiToken, newId, EMAIL_RE, SESSION_COOKIE,
} from './auth'
import { deleteCookie } from 'hono/cookie'
import { ApiError, cardStats, checkSlug, createCard, deleteCard, getOwnedCard, listCards, recordVisit, toCard, updateCard } from './cards'
import { cardPage, notFoundPage, vcard } from './public'
import { buildPkpass, walletConfigured } from './wallet'
import { privacyPage, termsPage } from './legal'
import { handleMcp } from './mcp'
import { oauth, oauthReady } from './oauth'
import { llmsTxt, openapi } from './docs'
import { runWeekly, sendUserDigest } from './weekly'
import type { AppEnv, CardRow, Env, User } from './env'

const app = new Hono<AppEnv>()

const origin = (c: Context<AppEnv>) => new URL(c.req.url).origin
const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, weekly_email: !!u.weekly_email, created_at: new Date(u.created_at).toISOString() })

app.onError((err, c) => {
  if (err instanceof ApiError) return c.json({ error: err.code, message: err.message }, err.status)
  console.error(JSON.stringify({ msg: 'unhandled', path: c.req.path, error: String((err as Error)?.stack ?? err) }))
  return c.json({ error: 'internal', message: 'Something broke on our side. Try again.' }, 500)
})

app.use('/api/*', identify)
app.use('/mcp', identify)
// Card pages read the session too: the owner sees Add to Apple Wallet, visitors don't.
app.use('/c/*', identify)

// ---------------- auth ----------------

async function body(c: Context<AppEnv>) {
  try { return await c.req.json<any>() } catch { throw new ApiError(400, 'bad_json', 'Send a JSON body with Content-Type: application/json.') }
}

app.post('/api/auth/signup', async c => {
  if (await rateLimited(c, 'signup')) return c.json({ error: 'rate_limited', message: 'Too many attempts. Wait a minute.' }, 429)
  const b = await body(c)
  const email = String(b.email ?? '').trim().toLowerCase()
  const password = String(b.password ?? '')
  const name = String(b.name ?? '').trim().slice(0, 60) || null
  if (!EMAIL_RE.test(email)) throw new ApiError(422, 'invalid_email', 'Enter a valid email address.')
  if (password.length < 8) throw new ApiError(422, 'weak_password', 'Use at least 8 characters.')
  if (await c.env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) throw new ApiError(409, 'email_taken', 'An account with that email exists. Sign in instead.')
  const { hash, salt } = await hashPassword(password)
  const user: User = { id: newId(), email, name, weekly_email: 1, created_at: Date.now() }
  await c.env.DB.prepare('INSERT INTO users (id, email, name, password_hash, password_salt, weekly_email, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
    .bind(user.id, email, name, hash, salt, user.created_at).run()
  await createSession(c, user.id)
  const token = b.issue_token ? (await createApiToken(c.env, user.id, String(b.token_name ?? 'Agent'))).token : undefined
  return c.json({ user: publicUser(user), ...(token ? { token } : {}) })
})

app.post('/api/auth/login', async c => {
  if (await rateLimited(c, 'login')) return c.json({ error: 'rate_limited', message: 'Too many attempts. Wait a minute.' }, 429)
  const b = await body(c)
  const email = String(b.email ?? '').trim().toLowerCase()
  const row = await c.env.DB.prepare('SELECT id, email, name, weekly_email, created_at, password_hash, password_salt FROM users WHERE email = ?').bind(email).first<User & { password_hash: string; password_salt: string }>()
  const valid = row ? await verifyPassword(String(b.password ?? ''), row.password_hash, row.password_salt) : (await hashPassword('timing-equalizer'), false)
  if (!row || !valid) throw new ApiError(401, 'invalid_credentials', 'That email and password do not match.')
  await createSession(c, row.id)
  const token = b.issue_token ? (await createApiToken(c.env, row.id, String(b.token_name ?? 'Agent'))).token : undefined
  const { password_hash: _h, password_salt: _s, ...user } = row
  return c.json({ user: publicUser(user), ...(token ? { token } : {}) })
})

app.route('/auth', oauth)
app.get('/api/auth/providers', c => c.json(oauthReady(c.env)))

app.post('/api/auth/logout', async c => {
  await destroySession(c)
  return c.json({ ok: true })
})

app.get('/api/session', c => { const u = c.get('user'); return c.json({ user: u ? publicUser(u) : null }) })
app.get('/api/me', requireUser, c => c.json({ user: publicUser(c.get('user')!) }))

app.patch('/api/me', requireUser, async c => {
  const b = await body(c)
  const u = c.get('user')!
  const name = b.name !== undefined ? String(b.name).trim().slice(0, 60) || null : u.name
  const weekly = b.weekly_email !== undefined ? (b.weekly_email ? 1 : 0) : u.weekly_email
  await c.env.DB.prepare('UPDATE users SET name = ?, weekly_email = ? WHERE id = ?').bind(name, weekly, u.id).run()
  return c.json({ user: publicUser({ ...u, name, weekly_email: weekly }) })
})

// Deletes the account and everything hanging off it. Signed-in browser sessions only (an API
// token can't do it), and the caller must type the account's email back as confirmation.
app.delete('/api/me', requireUser, async c => {
  const u = c.get('user')!
  if (c.get('via') !== 'session') return c.json({ error: 'forbidden', message: 'Delete your account from Settings while signed in; API tokens cannot do this.' }, 403)
  const b = await body(c)
  if (String(b.confirm ?? '').trim().toLowerCase() !== u.email.toLowerCase()) return c.json({ error: 'confirm_mismatch', message: 'Type your account email exactly to confirm.' }, 400)
  const db = c.env.DB
  await db.batch([
    db.prepare('DELETE FROM visits WHERE card_id IN (SELECT id FROM cards WHERE user_id = ?)').bind(u.id),
    db.prepare('DELETE FROM cards WHERE user_id = ?').bind(u.id),
    db.prepare('DELETE FROM api_tokens WHERE user_id = ?').bind(u.id),
    db.prepare('DELETE FROM oauth_accounts WHERE user_id = ?').bind(u.id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    db.prepare('DELETE FROM users WHERE id = ?').bind(u.id),
  ])
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

app.post('/api/me/digest', requireUser, async c => {
  if (await rateLimited(c, 'digest')) return c.json({ error: 'rate_limited', message: 'Wait a minute before sending another.' }, 429)
  try {
    const r = await sendUserDigest(c.env, c.get('user')!)
    return c.json(r.sent ? { ok: true, message: `Sent to ${c.get('user')!.email}.` } : { ok: false, message: 'Make a card first; the summary is about your cards.' })
  } catch (e: any) {
    const code = e?.code ?? 'send_failed'
    const message = code === 'E_RECIPIENT_PLAN_RESTRICTED'
      ? 'Email sending is limited to verified addresses on this plan. The owner needs Workers Paid to email everyone.'
      : `Could not send: ${String(e?.message ?? e)}`
    return c.json({ ok: false, error: code, message }, 502 as any)
  }
})

// ---------------- API tokens ----------------

app.get('/api/tokens', requireUser, async c => {
  const { results } = await c.env.DB.prepare('SELECT id, name, prefix, created_at, last_used_at FROM api_tokens WHERE user_id = ? ORDER BY created_at DESC').bind(c.get('user')!.id).all()
  return c.json({ tokens: results })
})
app.post('/api/tokens', requireUser, async c => {
  const b = await body(c).catch(() => ({}))
  const { id, token } = await createApiToken(c.env, c.get('user')!.id, String(b.name ?? 'API token'))
  return c.json({ id, token, note: 'Shown once. Send as "Authorization: Bearer <token>".' })
})
app.delete('/api/tokens/:id', requireUser, async c => {
  await c.env.DB.prepare('DELETE FROM api_tokens WHERE id = ? AND user_id = ?').bind(c.req.param('id'), c.get('user')!.id).run()
  return c.json({ ok: true })
})

// ---------------- cards ----------------

app.get('/api/design', c => c.json({ default: DEFAULT_DESIGN, accents: ACCENTS }))

app.post('/api/render', async c => {
  const b = await body(c)
  const svg = renderCardSVG({ content: cleanContent(b.content ?? {}), design: cleanDesign(b.design ?? {}), qrUrl: `${origin(c)}/q/preview` })
  return c.body(svg, 200, { 'content-type': 'image/svg+xml; charset=utf-8' })
})

app.get('/api/slug-available', requireUser, async c => {
  const r = await checkSlug(c.env, c.req.query('slug') ?? '', c.req.query('except'))
  return c.json({ slug: r.slug, available: r.ok, reason: r.reason })
})

app.get('/api/cards', requireUser, async c => c.json({ cards: (await listCards(c.env, c.get('user')!.id)).map(r => toCard(r, origin(c))) }))
app.post('/api/cards', requireUser, async c => c.json(toCard(await createCard(c.env, c.get('user')!.id, await body(c)), origin(c)), 201))
app.get('/api/cards/:id', requireUser, async c => c.json(toCard(await getOwnedCard(c.env, c.get('user')!.id, c.req.param('id')!), origin(c))))
app.patch('/api/cards/:id', requireUser, async c => c.json(toCard(await updateCard(c.env, c.get('user')!.id, c.req.param('id')!, await body(c)), origin(c))))
app.delete('/api/cards/:id', requireUser, async c => {
  const r = await deleteCard(c.env, c.get('user')!.id, c.req.param('id')!)
  return c.json({ deleted: r.id })
})
app.get('/api/cards/:id/stats', requireUser, async c => {
  const row = await getOwnedCard(c.env, c.get('user')!.id, c.req.param('id')!)
  return c.json(await cardStats(c.env, row.id, Math.min(90, Math.max(1, Number(c.req.query('days')) || 30))))
})
app.get('/api/wallet-status', c => c.json({ configured: walletConfigured(c.env) }))

app.all('/api/*', c => c.json({ error: 'not_found', message: `No route ${c.req.method} ${c.req.path}. See /openapi.json.` }, 404))

// ---------------- MCP ----------------

app.post('/mcp', async c => {
  let msg: any
  try { msg = await c.req.json() } catch { return c.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400) }
  const out = await handleMcp(c.env, origin(c), c.get('user'), msg)
  if (out === null || (Array.isArray(out) && !out.length)) return c.body(null, 202)
  return c.json(out)
})
app.get('/mcp', c => c.json({ name: 'knowme', transport: 'streamable-http', usage: 'POST JSON-RPC 2.0 here with Authorization: Bearer km_...', docs: `${origin(c)}/llms.txt` }, 405, { allow: 'POST' }))

// ---------------- public ----------------

async function publicCard(env: Env, slug: string) {
  return env.DB.prepare('SELECT * FROM cards WHERE slug = ? AND published = 1').bind(slug.toLowerCase()).first<CardRow>()
}

const svgHeaders = { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=60' }

app.get('/q/:slug', async c => {
  const row = await publicCard(c.env, c.req.param('slug'))
  if (!row) return c.html(notFoundPage(origin(c)), 404)
  recordVisit(c.env, c.executionCtx as ExecutionContext, c.req.raw, row.id, 'scan')
  const to = row.mode === 'link' && row.link_url ? row.link_url : `${origin(c)}/c/${row.slug}?via=qr`
  return c.redirect(to, 302)
})

app.get('/c/:slug{[a-z0-9-]+\\.json}', async c => {
  const row = await publicCard(c.env, c.req.param('slug').replace(/\.json$/, ''))
  if (!row) return c.json({ error: 'not_found' }, 404)
  const { content, design, slug, urls, mode, link_url } = toCard(row, origin(c))
  return c.json({ slug, content, design, mode, link_url, urls }, 200, { 'access-control-allow-origin': '*' })
})

app.get('/c/:slug{[a-z0-9-]+\\.vcf}', async c => {
  const row = await publicCard(c.env, c.req.param('slug').replace(/\.vcf$/, ''))
  if (!row) return c.text('Not found', 404)
  recordVisit(c.env, c.executionCtx as ExecutionContext, c.req.raw, row.id, 'vcard')
  return c.body(vcard(toCard(row, origin(c))), 200, { 'content-type': 'text/vcard; charset=utf-8', 'content-disposition': `attachment; filename="${row.slug}.vcf"` })
})

// card.svg; front.svg and back.svg are the two-sided card's old addresses, kept so links keep working.
app.get('/c/:slug/:file{card\\.svg|front\\.svg|back\\.svg}', async c => {
  const row = await publicCard(c.env, c.req.param('slug'))
  if (!row) return c.text('Not found', 404)
  const card = toCard(row, origin(c))
  return c.body(renderCardSVG({ content: card.content, design: card.design, qrUrl: card.urls.qr_target }), 200, svgHeaders)
})

app.get('/c/:slug/qr.svg', async c => {
  const row = await publicCard(c.env, c.req.param('slug'))
  if (!row) return c.text('Not found', 404)
  return c.body(qrSvg(`${origin(c)}/q/${row.slug}`), 200, svgHeaders)
})

app.get('/c/:slug/wallet.pkpass', async c => {
  const row = await publicCard(c.env, c.req.param('slug'))
  if (!row) return c.text('Not found', 404)
  // The pass is the owner's own card to show; visitors save the contact instead.
  if (c.get('user')?.id !== row.user_id) return c.json({ error: 'forbidden', message: 'Only the card owner can add this card to Apple Wallet. Save the contact instead.', vcard: `${origin(c)}/c/${row.slug}.vcf` }, 403)
  if (!walletConfigured(c.env)) return c.json({ error: 'wallet_not_configured', message: 'Apple Wallet signing is not set up on this server yet.' }, 501)
  const pass = await buildPkpass(toCard(row, origin(c)), c.env)
  recordVisit(c.env, c.executionCtx as ExecutionContext, c.req.raw, row.id, 'wallet')
  return c.body(pass as unknown as ArrayBuffer, 200, { 'content-type': 'application/vnd.apple.pkpass', 'content-disposition': `attachment; filename="${row.slug}.pkpass"`, 'cache-control': 'no-store' })
})

app.post('/c/:slug/ping', async c => {
  const row = await publicCard(c.env, c.req.param('slug'))
  if (row && c.req.query('k') === 'click') recordVisit(c.env, c.executionCtx as ExecutionContext, c.req.raw, row.id, 'click')
  return c.body(null, 204)
})

app.get('/c/:slug', async c => {
  const row = await publicCard(c.env, c.req.param('slug'))
  const wantsJson = (c.req.header('accept') ?? '').includes('application/json')
  if (!row) return wantsJson ? c.json({ error: 'not_found' }, 404) : c.html(notFoundPage(origin(c)), 404)
  const card = toCard(row, origin(c))
  if (c.req.query('via') !== 'qr' && c.req.query('preview') !== '1') recordVisit(c.env, c.executionCtx as ExecutionContext, c.req.raw, row.id, 'view')
  if (wantsJson) return c.json({ slug: card.slug, content: card.content, design: card.design, urls: card.urls })
  const isOwner = c.get('user')?.id === row.user_id
  return c.html(cardPage(card, origin(c), { owner: isOwner, walletReady: walletConfigured(c.env) }), 200, { 'cache-control': 'no-store', vary: 'accept' })
})

// ---------------- discovery ----------------

app.get('/llms.txt', c => c.text(llmsTxt(origin(c))))
app.get('/openapi.json', c => c.json(openapi(origin(c)), 200, { 'access-control-allow-origin': '*' }))
app.get('/.well-known/mcp.json', c => c.json({ name: 'knowme', description: 'Business cards with QR and Apple Wallet', endpoint: `${origin(c)}/mcp`, transport: 'streamable-http', auth: { type: 'bearer', obtain: `${origin(c)}/llms.txt` } }))
app.get('/privacy', c => c.html(privacyPage(origin(c))))
app.get('/terms', c => c.html(termsPage(origin(c))))
app.get('/robots.txt', c => c.text(`User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /api/\nSitemap: ${origin(c)}/sitemap.xml\n`))
app.get('/sitemap.xml', c => c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin(c)}/</loc></url><url><loc>${origin(c)}/privacy</loc></url><url><loc>${origin(c)}/terms</loc></url><url><loc>${origin(c)}/llms.txt</loc></url></urlset>`, 200, { 'content-type': 'application/xml' }))

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(runWeekly(env))
  },
} satisfies ExportedHandler<Env>
