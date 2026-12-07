import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, type User } from './api'

type S = { user: User | null | undefined; refresh: () => Promise<void>; setUser: (u: User | null) => void; toast: (m: string) => void }
const Ctx = createContext<S>({ user: undefined, refresh: async () => {}, setUser: () => {}, toast: () => {} })

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [msg, setMsg] = useState<string | null>(null)
  const refresh = useCallback(async () => {
    try { setUser((await api<{ user: User | null }>('/api/session')).user) } catch { setUser(null) }
  }, [])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2600); return () => clearTimeout(t) }, [msg])
  return (
    <Ctx.Provider value={{ user, refresh, setUser, toast: setMsg }}>
      {children}
      {msg && <div className="toast" role="status">{msg}</div>}
    </Ctx.Provider>
  )
}

export const useSession = () => useContext(Ctx)
