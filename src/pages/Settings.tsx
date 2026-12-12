import { useEffect, useState } from 'react'
import { api, HttpError, type User } from '../api'
import { useSession } from '../session'
import { useRouter } from '../router'
import { setThemePref, useThemePref, type ThemePref } from '../theme'

const THEMES: [ThemePref, string, string][] = [['system', 'System', 'sys'], ['light', 'Light', 'lt'], ['dark', 'Dark', 'dk']]

type Token = { id: string; name: string; prefix: string; created_at: number; last_used_at: number | null }

export function Settings() {
  const { user, setUser, toast } = useSession()
  const { go } = useRouter()
  const theme = useThemePref()
  const [name, setName] = useState(user?.name ?? '')
  const [tokens, setTokens] = useState<Token[]>([])
  const [fresh, setFresh] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirm, setConfirm] = useState('')
  const confirmed = !!user && confirm.trim().toLowerCase() === user.email.toLowerCase()
  const deleteAccount = async () => {
    setBusy(true)
    try {
      await api('/api/me', { method: 'DELETE', json: { confirm } })
      location.replace('/') // full reload: the session is gone, so start clean on the landing page
    } catch (e) { toast(e instanceof HttpError ? e.message : 'Could not delete your account'); setBusy(false) }
  }
  const load = () => api<{ tokens: Token[] }>('/api/tokens').then(r => setTokens(r.tokens))
  useEffect(() => { load() }, [])
  const patch = async (json: object) => { const r = await api<{ user: User }>('/api/me', { method: 'PATCH', json }); setUser(r.user); toast('Saved') }
  return (
    <>
      <div className="page-head"><div><span className="eyebrow">Account</span><h1>Settings</h1></div></div>
      <div style={{ display: 'grid', gap: 18, maxWidth: 720 }}>
        <section className="panel">
          <h3 style={{ margin: '0 0 14px' }}>Profile</h3>
          <div className="row2">
            <label className="field"><span>Name</span><input value={name} onChange={e => setName(e.target.value)} onBlur={() => name !== (user?.name ?? '') && patch({ name })} /></label>
            <label className="field"><span>Email</span><input value={user?.email ?? ''} disabled /></label>
          </div>
          <button className="btn ghost sm" onClick={async () => { await api('/api/auth/logout', { method: 'POST', json: {} }); setUser(null); go('/') }}>Sign out</button>
        </section>
        <section className="panel">
          <h3 style={{ margin: '0 0 4px' }}>Appearance</h3>
          <p id="theme-help" style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 14.5 }}>System follows your device's light or dark setting. Saved on this device.</p>
          <fieldset className="seg" aria-describedby="theme-help">
            <legend>Theme</legend>
            {THEMES.map(([v, label, cls]) => (
              <label key={v}><input type="radio" name="theme" value={v} checked={theme === v} onChange={() => setThemePref(v)} /><i className={cls} aria-hidden="true" />{label}</label>
            ))}
          </fieldset>
        </section>
        <section className="panel">
          <h3 style={{ margin: '0 0 4px' }}>Weekly summary</h3>
          <p style={{ margin: '0 0 6px', color: 'var(--muted)', fontSize: 14.5 }}>Every Monday: views, QR scans and wallet adds for each of your cards.</p>
          <label className="toggle"><span>Email me the weekly summary</span><input type="checkbox" checked={!!user?.weekly_email} onChange={e => patch({ weekly_email: e.target.checked })} /></label>
          <button className="btn ghost sm" disabled={busy} onClick={async () => {
            setBusy(true)
            try { const r = await api<{ message: string }>('/api/me/digest', { method: 'POST', json: {} }); toast(r.message) }
            catch (e) { toast(e instanceof HttpError ? e.message : 'Could not send') } finally { setBusy(false) }
          }}>Send me this week's summary now</button>
        </section>
        <section className="panel">
          <h3 style={{ margin: '0 0 4px' }}>API tokens</h3>
          <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: 14.5 }}>Let an agent manage your cards through the <a href="/openapi.json">REST API</a> or the MCP server at <code className="mono">/mcp</code>. Guide for agents: <a href="/llms.txt">/llms.txt</a>.</p>
          {fresh && <div className="token-new"><small>Copy it now. It is shown once.</small><code>{fresh}</code><button className="btn sm" onClick={() => { navigator.clipboard.writeText(fresh); toast('Copied') }}>Copy token</button></div>}
          {tokens.map(t => (
            <div className="token-row" key={t.id}>
              <div style={{ flex: 1 }}><b>{t.name}</b><div style={{ fontSize: 13, color: 'var(--muted)' }}><code>{t.prefix}…</code> · {t.last_used_at ? `used ${new Date(t.last_used_at).toLocaleDateString()}` : 'never used'}</div></div>
              <button className="btn danger sm" onClick={async () => { await api(`/api/tokens/${t.id}`, { method: 'DELETE' }); load() }}>Revoke</button>
            </div>
          ))}
          <button className="btn sm" style={{ marginTop: 14 }} onClick={async () => { const r = await api<{ token: string }>('/api/tokens', { method: 'POST', json: { name: 'Agent' } }); setFresh(r.token); load() }}>Create token</button>
        </section>
        <section className="panel">
          <h3 style={{ margin: '0 0 4px' }}>Delete account</h3>
          <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: 14.5 }}>Deletes your account, every card and its visit history, and your API tokens. Your card pages and their QR codes stop working, including on Wallet passes people already saved. This cannot be undone.</p>
          {!deleting ? (
            <button className="btn danger sm" onClick={() => setDeleting(true)}>Delete account…</button>
          ) : (
            <div>
              <label className="field"><span>Type <b>{user?.email}</b> to confirm</span>
                <input value={confirm} onChange={e => setConfirm(e.target.value)} autoFocus autoComplete="off" spellCheck={false} onKeyDown={e => e.key === 'Enter' && confirmed && !busy && deleteAccount()} />
              </label>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn danger sm" disabled={!confirmed || busy} onClick={deleteAccount}>{busy ? 'Deleting…' : 'Delete my account permanently'}</button>
                <button className="btn ghost sm" disabled={busy} onClick={() => { setDeleting(false); setConfirm('') }}>Cancel</button>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
