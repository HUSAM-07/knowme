import type { Context, Next } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { AppEnv, Env, User } from './env'

// PBKDF2-SHA256 via WebCrypto. 100k is the Workers runtime's ceiling for PBKDF2.
const ITERATIONS = 100_000
const SESSION_DAYS = 30
export const SESSION_COOKIE = 'km_s'

const enc = new TextEncoder()
export const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)))
export const b64url = (buf: ArrayBuffer | Uint8Array) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
export const randomToken = (bytes = 32) => b64url(crypto.getRandomValues(new Uint8Array(bytes)))
export const newId = (bytes = 9) => randomToken(bytes).replace(/[-_]/g, 'x')

export async function sha256hex(s: string) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s))
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('')
}

async function derive(password: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256)
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { hash: b64(await derive(password, salt)), salt: b64(salt) }
}

export async function verifyPassword(password: string, hash: string, salt: string) {
  const got = new Uint8Array(await derive(password, unb64(salt)))
  const want = unb64(hash)
  if (got.length !== want.length) return false
  return (crypto.subtle as any).timingSafeEqual(got, want) as boolean
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export async function createSession(c: Context<AppEnv>, userId: string) {
  const token = randomToken()
  const now = Date.now()
  await c.env.DB.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256hex(token), userId, now, now + SESSION_DAYS * 864e5).run()
  setCookie(c, SESSION_COOKIE, token, { httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAge: SESSION_DAYS * 86400 })
}

export async function destroySession(c: Context<AppEnv>) {
  const token = getCookie(c, SESSION_COOKIE)
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha256hex(token)).run()
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
}

export async function createApiToken(env: Env, userId: string, name: string) {
  const token = `km_${randomToken(24)}`
  const id = newId()
  await env.DB.prepare('INSERT INTO api_tokens (id, user_id, token_hash, name, prefix, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, userId, await sha256hex(token), name.slice(0, 60) || 'API token', token.slice(0, 7), Date.now()).run()
  return { id, token }
}

const USER_COLS = 'u.id, u.email, u.name, u.weekly_email, u.created_at'

export async function userFromBearer(env: Env, header: string | undefined): Promise<User | null> {
  const m = header?.match(/^Bearer\s+(km_[A-Za-z0-9_-]+)$/)
  if (!m) return null
  const h = await sha256hex(m[1]!)
  const user = await env.DB.prepare(`SELECT ${USER_COLS} FROM api_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?`).bind(h).first<User>()
  if (user) await env.DB.prepare('UPDATE api_tokens SET last_used_at = ? WHERE token_hash = ?').bind(Date.now(), h).run()
  return user
}

/** Resolves the caller from a Bearer API token (agents) or the session cookie (people). */
export async function identify(c: Context<AppEnv>, next: Next) {
  let user: User | null = null
  let via: 'session' | 'token' | null = null
  const auth = c.req.header('authorization')
  if (auth) {
    user = await userFromBearer(c.env, auth)
    if (user) via = 'token'
  } else {
    const token = getCookie(c, SESSION_COOKIE)
    if (token) {
      user = await c.env.DB.prepare(`SELECT ${USER_COLS} FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?`)
        .bind(await sha256hex(token), Date.now()).first<User>()
      if (user) via = 'session'
    }
  }
  // Cookie-authenticated writes must come from our own origin (CSRF guard). Token callers are exempt.
  if (via === 'session' && !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
    const origin = c.req.header('origin')
    const self = new URL(c.req.url).origin
    if (origin && origin !== self && origin !== c.env.APP_ORIGIN) return c.json({ error: 'bad_origin', message: 'Cross-origin request refused.' }, 403)
  }
  c.set('user', user)
  c.set('via', via)
  await next()
}

export async function requireUser(c: Context<AppEnv>, next: Next) {
  if (!c.get('user')) {
    return c.json({ error: 'unauthorized', message: 'Sign in, or send "Authorization: Bearer km_..." (create a token at /app/settings or via POST /api/auth/login with issue_token: true).' }, 401)
  }
  await next()
}

export async function rateLimited(c: Context<AppEnv>, scope: string) {
  const ip = c.req.header('cf-connecting-ip') ?? 'local'
  try {
    const { success } = await c.env.AUTH_LIMITER.limit({ key: `${scope}:${ip}` })
    return !success
  } catch {
    return false
  }
}
