import type { CardContent, Design } from '../shared/card'

export type User = { id: string; email: string; name: string | null; weekly_email: boolean; created_at: string }
export type Card = {
  id: string; slug: string; content: CardContent; design: Design; mode: 'page' | 'link'; link_url: string | null; published: boolean
  urls: { page: string; qr_target: string; qr_svg: string; front_svg: string; back_svg: string; vcard: string; wallet: string; json: string }
  created_at: string; updated_at: string
}
export type Stats = { days: number; totals: Record<string, number>; all_time: Record<string, number>; series: { date: string; views: number; scans: number; wallet: number }[] }

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message) }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init
  const res = await fetch(path, {
    ...rest,
    credentials: 'same-origin',
    headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), accept: 'application/json', ...rest.headers },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new HttpError(res.status, data.error ?? 'error', data.message ?? `Request failed (${res.status})`)
  return data as T
}
