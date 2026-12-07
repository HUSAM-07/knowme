// Sign in with Google and Sign in with Apple. Both end in a verified OpenID
// Connect id_token (RS256, checked against the provider's JWKS), then the same
// session cookie as email sign-in. Routes live under /auth/* (not /api/*) so
// Apple's cross-site form_post isn't refused by the API's CSRF origin check.
//
// Google: authorization code flow, the code is exchanged server-side.
//   Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
//   Redirect URI: {APP_ORIGIN}/auth/google/callback
// Apple: response_type "code id_token" with form_post; the id_token in the post is enough.
//   Secret: APPLE_CLIENT_ID (the Services ID).
//   Return URL: {APP_ORIGIN}/auth/apple/callback
import { Hono, type Context } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { createSession, newId, randomToken } from './auth'
import type { AppEnv, Env } from './env'

type Provider = 'google' | 'apple'
type Claims = { sub: string; email?: string; email_verified?: boolean | string; name?: string; nonce?: string; iss: string; aud: string | string[]; exp: number }

const STATE_COOKIE = 'km_oauth'
const PROVIDERS = {
  google: { iss: ['https://accounts.google.com', 'accounts.google.com'], jwks: 'https://www.googleapis.com/oauth2/v3/certs' },
  apple: { iss: ['https://appleid.apple.com'], jwks: 'https://appleid.apple.com/auth/keys' },
} as const

export const oauthReady = (env: Env) => ({
  google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  apple: !!env.APPLE_CLIENT_ID,
})

const enc = new TextEncoder()
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), ch => ch.charCodeAt(0))
const json = (s: string) => JSON.parse(new TextDecoder().decode(unb64url(s)))

export async function verifyIdToken(token: string, provider: Provider, audience: string, nonce: string): Promise<Claims> {
  const [h, p, s] = token.split('.')
  if (!h || !p || !s) throw new Error('malformed id_token')
  const header = json(h) as { kid: string; alg: string }
  if (header.alg !== 'RS256') throw new Error('unexpected alg')
  const res = await fetch(PROVIDERS[provider].jwks, { cf: { cacheTtl: 3600, cacheEverything: true } } as RequestInit)
  const { keys } = await res.json() as { keys: (JsonWebKey & { kid: string })[] }
  const jwk = keys.find(k => k.kid === header.kid)
  if (!jwk) throw new Error('unknown signing key')
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64url(s), enc.encode(`${h}.${p}`))) throw new Error('bad signature')
  const c = json(p) as Claims
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud]
  if (!(PROVIDERS[provider].iss as readonly string[]).includes(c.iss)) throw new Error('bad issuer')
  if (!aud.includes(audience)) throw new Error('bad audience')
  if (c.exp * 1000 < Date.now() - 60_000) throw new Error('expired')
  if (c.nonce !== nonce) throw new Error('bad nonce')
  return c
}

// Only same-site paths survive the round trip.
const safeNext = (n: string | null | undefined) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/app')

function begin(c: Context<AppEnv>, provider: Provider) {
  const state = randomToken(16), nonce = randomToken(16), next = safeNext(c.req.query('next'))
  // SameSite=None: Apple returns with a cross-site POST, which would drop a Lax cookie.
  setCookie(c, STATE_COOKIE, `${provider}.${state}.${nonce}.${encodeURIComponent(next)}`, { httpOnly: true, secure: true, sameSite: 'None', path: '/auth', maxAge: 600 })
  return { state, nonce }
}

function readState(c: Context<AppEnv>, provider: Provider, state: string | undefined) {
  const raw = getCookie(c, STATE_COOKIE) ?? ''
  deleteCookie(c, STATE_COOKIE, { path: '/auth', secure: true, sameSite: 'None' })
  const [p, s, nonce, next] = raw.split('.')
  if (p !== provider || !s || !state || s !== state || !nonce) return null
  return { nonce, next: safeNext(decodeURIComponent(next ?? '')) }
}

// Find the user for this provider identity; else link by verified email; else create one.
async function signIn(c: Context<AppEnv>, provider: Provider, claims: Claims, name?: string | null) {
  const db = c.env.DB
  const linked = await db.prepare('SELECT user_id FROM oauth_accounts WHERE provider = ? AND subject = ?').bind(provider, claims.sub).first<{ user_id: string }>()
  let userId = linked?.user_id
  const email = claims.email?.toLowerCase()
  const verified = claims.email_verified === true || claims.email_verified === 'true'
  if (!userId) {
    if (!email || !verified) throw new Error('no verified email')
    const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>()
    userId = existing?.id
    if (!userId) {
      userId = newId()
      // No password: the empty hash never verifies, so email sign-in stays closed until one is set.
      await db.prepare("INSERT INTO users (id, email, name, password_hash, password_salt, weekly_email, created_at) VALUES (?, ?, ?, '', '', 1, ?)")
        .bind(userId, email, (name || claims.name || '').slice(0, 60) || null, Date.now()).run()
    }
    await db.prepare('INSERT INTO oauth_accounts (provider, subject, user_id, email, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(provider, claims.sub, userId, email, Date.now()).run()
  }
  await createSession(c, userId)
}

const fail = (c: Context<AppEnv>, provider: Provider, why: string) => {
  console.warn(JSON.stringify({ msg: 'oauth_failed', provider, why }))
  return c.redirect(`/login?error=${provider}`, 302)
}

export const oauth = new Hono<AppEnv>()

oauth.get('/google/start', c => {
  if (!oauthReady(c.env).google) return c.redirect('/login?error=google_unavailable', 302)
  const { state, nonce } = begin(c, 'google')
  const q = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID!, redirect_uri: `${c.env.APP_ORIGIN}/auth/google/callback`, response_type: 'code',
    scope: 'openid email profile', state, nonce, prompt: 'select_account',
  })
  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`, 302)
})

oauth.get('/google/callback', async c => {
  const st = readState(c, 'google', c.req.query('state'))
  const code = c.req.query('code')
  if (!st || !code) return fail(c, 'google', 'state')
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: c.env.GOOGLE_CLIENT_ID!, client_secret: c.env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${c.env.APP_ORIGIN}/auth/google/callback`, grant_type: 'authorization_code' }),
    })
    const t = await r.json() as { id_token?: string }
    if (!t.id_token) return fail(c, 'google', `token ${r.status}`)
    await signIn(c, 'google', await verifyIdToken(t.id_token, 'google', c.env.GOOGLE_CLIENT_ID!, st.nonce))
    return c.redirect(st.next, 302)
  } catch (e) { return fail(c, 'google', String(e)) }
})

oauth.get('/apple/start', c => {
  if (!oauthReady(c.env).apple) return c.redirect('/login?error=apple_unavailable', 302)
  const { state, nonce } = begin(c, 'apple')
  const q = new URLSearchParams({
    client_id: c.env.APPLE_CLIENT_ID!, redirect_uri: `${c.env.APP_ORIGIN}/auth/apple/callback`, response_type: 'code id_token',
    response_mode: 'form_post', scope: 'name email', state, nonce,
  })
  return c.redirect(`https://appleid.apple.com/auth/authorize?${q}`, 302)
})

oauth.post('/apple/callback', async c => {
  const f = await c.req.parseBody()
  const st = readState(c, 'apple', String(f.state ?? ''))
  if (!st || typeof f.id_token !== 'string') return fail(c, 'apple', f.error ? String(f.error) : 'state')
  try {
    // Apple sends the name only on the first sign-in, as JSON beside the token.
    let name: string | null = null
    try { const u = JSON.parse(String(f.user ?? '')); name = [u?.name?.firstName, u?.name?.lastName].filter(Boolean).join(' ') || null } catch {}
    await signIn(c, 'apple', await verifyIdToken(f.id_token, 'apple', c.env.APPLE_CLIENT_ID!, st.nonce), name)
    return c.redirect(st.next, 303)
  } catch (e) { return fail(c, 'apple', String(e)) }
})
