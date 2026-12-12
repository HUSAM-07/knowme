import { useEffect, useState, type FormEvent } from 'react'
import { api, HttpError, type User } from '../api'
import { Link, useRouter } from '../router'
import { useSession } from '../session'
import { Logo } from '../components/Logo'
import { Garden, PixelEdge } from '../components/Brand'

const Apple = () => <svg width="17" height="17" viewBox="0 0 17 20" aria-hidden><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.5 4.8 1.9 5.8 1 7.4c-1.9 3.3-.5 8.1 1.3 10.8.9 1.3 2 2.7 3.4 2.7 1.3-.1 1.9-.9 3.5-.9s2.1.9 3.5.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.8-1-2.8-4.1ZM11.6 3c.7-.9 1.2-2.1 1.1-3.3-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.2 1.1.1 2.3-.6 3-1.5Z" /></svg>
const Google = () => <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5Z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44Z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5Z"/></svg>

const OAUTH_ERRORS: Record<string, string> = {
  google: 'Google sign-in did not go through. Try again, or use email.',
  apple: 'Apple sign-in did not go through. Try again, or use email.',
  google_unavailable: 'Sign in with Google is not switched on yet. Use email for now.',
  apple_unavailable: 'Sign in with Apple is not switched on yet. Use email for now.',
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { setUser } = useSession()
  const { go } = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [soon, setSoon] = useState<string | null>(null)
  const [providers, setProviders] = useState<{ google: boolean; apple: boolean }>({ google: false, apple: false })
  const params = new URLSearchParams(location.search)
  const next = params.get('next') || '/app'
  const signup = mode === 'signup'
  const oauthError = OAUTH_ERRORS[params.get('error') ?? '']

  useEffect(() => { api<{ google: boolean; apple: boolean }>('/api/auth/providers').then(setProviders).catch(() => {}) }, [])
  const start = (p: 'google' | 'apple') => `/auth/${p}/start?next=${encodeURIComponent(signup ? '/app/new' : next)}`

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setError(null)
    try {
      const r = await api<{ user: User }>(`/api/auth/${mode}`, { method: 'POST', json: Object.fromEntries(f) })
      setUser(r.user)
      go(signup ? '/app/new' : next, true)
    } catch (err) {
      setError(err instanceof HttpError ? err.message : 'Could not reach the server.')
    } finally { setBusy(false) }
  }

  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo />
        <h2>{signup ? 'Two minutes to a better first impression.' : 'Welcome back.'}</h2>
        <Garden rows={120} />
        <PixelEdge color="currentColor" side="bottom" seed={13} />
        <small>Free while in beta · No card on file</small>
      </aside>
      <div className="auth-form">
        <form onSubmit={submit} noValidate>
          <div className="m-logo"><Logo /></div>
          <h1>{signup ? 'Create your account' : 'Sign in'}</h1>
          <p style={{ color: 'var(--muted)', margin: '0 0 24px' }}>{signup ? 'Then design your card and add it to Wallet.' : 'Pick up where you left off.'}</p>
          <div className="oauth">
            {providers.apple
              ? <a className="btn ghost" href={start('apple')}><Apple /> Continue with Apple</a>
              : <button type="button" className="btn ghost" onClick={() => setSoon('Sign in with Apple is coming soon. Use email for now.')}><Apple /> Continue with Apple</button>}
            {providers.google
              ? <a className="btn ghost" href={start('google')}><Google /> Continue with Google</a>
              : <button type="button" className="btn ghost" onClick={() => setSoon('Sign in with Google is coming soon. Use email for now.')}><Google /> Continue with Google</button>}
          </div>
          {soon && <p className="note" style={{ marginTop: 10 }}>{soon}</p>}
          <div className="divider">or with email</div>
          {(error || oauthError) && <div className="alert" role="alert">{error || oauthError}</div>}
          {signup && <label className="field"><span>Name</span><input name="name" autoComplete="name" placeholder="Ana Ribeiro" /></label>}
          <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required placeholder="you@company.com" /></label>
          <label className="field"><span>Password</span><input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={8} placeholder={signup ? 'At least 8 characters' : ''} /></label>
          <button className="btn lg" style={{ width: '100%', marginTop: 6 }} disabled={busy}>{busy ? 'one moment…' : signup ? 'create account' : 'sign in'}</button>
          <p className="switch">{signup ? <>Have an account? <Link to="/login">Sign in</Link></> : <>New here? <Link to="/signup">Create an account</Link></>}</p>
        </form>
      </div>
    </div>
  )
}
