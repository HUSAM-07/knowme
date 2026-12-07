import type { ReactNode } from 'react'
import { Link, useRouter } from '../router'
import { Logo } from './Logo'
import { useSession } from '../session'
import { api } from '../api'

export function AppShell({ children }: { children: ReactNode }) {
  const { user, setUser } = useSession()
  const { go, path } = useRouter()
  return (
    <div className="app">
      <header className="topbar">
        <Logo to="/app" />
        <nav>
          <Link to="/app" aria-current={path === '/app' || path.startsWith('/app/cards') ? 'page' : undefined}>Cards</Link>
          <Link to="/app/settings">Settings</Link>
        </nav>
        <div className="who">
          <span className="hide-sm">{user?.email}</span>
          <button className="btn ghost sm" onClick={async () => { await api('/api/auth/logout', { method: 'POST', json: {} }); setUser(null); go('/') }}>sign out</button>
        </div>
      </header>
      <main className="page">{children}</main>
    </div>
  )
}
