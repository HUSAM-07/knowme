import { useEffect } from 'react'
import { Router, useRouter, match } from './router'
import { SessionProvider, useSession } from './session'
import { Landing } from './pages/Landing'
import { AuthPage } from './pages/Auth'
import { Dashboard } from './pages/Dashboard'
import { Editor } from './pages/Editor'
import { Settings } from './pages/Settings'
import { AppShell } from './components/AppShell'

function Routes() {
  const { path, go } = useRouter()
  const { user } = useSession()
  const isApp = path.startsWith('/app')
  useEffect(() => {
    if (isApp && user === null) go(`/login?next=${encodeURIComponent(location.pathname)}`, true)
    if ((path === '/login' || path === '/signup') && user) go(new URLSearchParams(location.search).get('next') || '/app', true)
  }, [isApp, path, user, go])

  if (path === '/login') return <AuthPage mode="login" />
  if (path === '/signup') return <AuthPage mode="signup" />
  if (isApp) {
    if (!user) return <div style={{ minHeight: '100dvh' }} />
    let m: Record<string, string> | null
    if (path === '/app' || path === '/app/') return <AppShell><Dashboard /></AppShell>
    if (path === '/app/new') return <AppShell><Editor /></AppShell>
    if ((m = match('/app/cards/:id', path))) return <AppShell><Editor id={m.id} /></AppShell>
    if (path === '/app/settings') return <AppShell><Settings /></AppShell>
    return <AppShell><div className="empty"><h2>Not here.</h2></div></AppShell>
  }
  return <Landing />
}

export function App() {
  return (
    <Router>
      <SessionProvider>
        <Routes />
      </SessionProvider>
    </Router>
  )
}
