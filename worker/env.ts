export type EmailMessage = {
  from: string | { email: string; name?: string }
  to: string | string[]
  subject: string
  html?: string
  text?: string
  replyTo?: string
}

export type Env = {
  DB: D1Database
  EMAIL: { send(msg: EmailMessage): Promise<unknown> }
  AUTH_LIMITER: { limit(o: { key: string }): Promise<{ success: boolean }> }
  ASSETS: Fetcher
  APP_ORIGIN: string
  MAIL_FROM: string
  ADMIN_EMAIL?: string
  // Apple Wallet signing (secrets). When any is missing, wallet endpoints answer 501.
  PASS_TYPE_ID?: string
  TEAM_ID?: string
  PASS_CERT_PEM?: string
  PASS_KEY_PEM?: string
  PASS_KEY_PASSWORD?: string
  WWDR_PEM?: string
  // Sign in with Google / Apple (secrets). A provider without its secrets shows as unavailable.
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  APPLE_CLIENT_ID?: string
}

export type User = { id: string; email: string; name: string | null; weekly_email: number; created_at: number }
export type Vars = { user: User | null; via: 'session' | 'token' | null }
export type AppEnv = { Bindings: Env; Variables: Vars }

export type CardRow = {
  id: string
  user_id: string
  slug: string
  data: string
  design: string
  mode: 'page' | 'link'
  link_url: string | null
  published: number
  created_at: number
  updated_at: number
}
