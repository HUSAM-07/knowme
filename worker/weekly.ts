// The Monday digest: each person gets last week's views, scans and wallet adds
// per card; the admin (ADMIN_EMAIL) gets a site-wide summary.
import { esc } from '../shared/card'
import type { Env, User } from './env'

type Row = { card_id: string; slug: string; name: string; kind: string; n: number }
type Totals = { view: number; scan: number; wallet: number; vcard: number; click: number }
const empty = (): Totals => ({ view: 0, scan: 0, wallet: 0, vcard: 0, click: 0 })

const WEEK = 7 * 864e5

async function userDigest(env: Env, userId: string, since: number) {
  const { results } = await env.DB.prepare(
    `SELECT c.id AS card_id, c.slug, json_extract(c.data, '$.name') AS name, v.kind, COUNT(v.id) AS n
     FROM cards c LEFT JOIN visits v ON v.card_id = c.id AND v.ts >= ? AND v.agent = 0
     WHERE c.user_id = ? GROUP BY c.id, v.kind`,
  ).bind(since, userId).all<Row>()
  const cards = new Map<string, { slug: string; name: string; t: Totals }>()
  for (const r of results) {
    const e = cards.get(r.card_id) ?? { slug: r.slug, name: r.name, t: empty() }
    if (r.kind) e.t[r.kind as keyof Totals] = r.n
    cards.set(r.card_id, e)
  }
  return [...cards.values()]
}

// Email clients drop inline SVG, so the marks, the pixel edge and the garden come
// as PNGs from /brand (scripts/make-icons.mjs). Square corners, hairlines, one cobalt.
const SERIF = "Newsreader,Georgia,'Times New Roman',serif"
const SANS = "'Inter Tight','Helvetica Neue',Helvetica,Arial,sans-serif"
const BODY = "Inter,'Helvetica Neue',Helvetica,Arial,sans-serif"
const CAPS = `font:500 11px/1 ${BODY};letter-spacing:.04em;text-transform:uppercase`
const shell = (title: string, body: string, origin: string) => `<!doctype html><html><body style="margin:0;background:#F2F2F0;font-family:${BODY};color:#111111">
<div style="max-width:560px;margin:0 auto;padding:28px 0;background:#FFFFFF">
<table role="presentation" width="100%" style="border-collapse:collapse"><tr>
<td style="padding:0 24px"><img src="${origin}/brand/wordmark-ink.png" width="112" height="19" alt="knowme" style="display:block"></td>
<td align="right" style="padding:0 24px;${CAPS};color:#686868">Your week</td></tr></table>
<div style="background:#0A1FCA;color:#FFFFFF;padding:30px 24px 26px;margin-top:22px">
<div style="${CAPS};color:#B7DCF7">Last 7 days</div>
<h1 style="font:300 38px/1 ${SERIF};letter-spacing:-.02em;margin:14px 0 0;color:#FFFFFF">${title}</h1>
</div>
<img src="${origin}/brand/email-edge.png" width="560" alt="" style="display:block;width:100%;height:auto">
<div style="padding:10px 24px 0">
${body}
</div>
<img src="${origin}/brand/garden-strip.png" width="560" alt="" style="display:block;width:100%;height:auto;margin-top:30px">
<p style="font-size:12px;color:#686868;margin:18px 24px 0">You get this every Monday. <a href="${origin}/app/settings" style="color:#0A1FCA">Turn it off</a> any time.</p>
</div></body></html>`

const stat = (label: string, n: number) => `<td style="padding:14px 14px 12px;border:1px solid #E3E3DF;width:33%"><div style="font:300 32px/1 ${SANS};letter-spacing:-.03em">${n}</div><div style="font-size:12px;color:#686868;margin-top:6px">${label}</div></td>`
const cell = 'border-bottom:1px solid #E3E3DF'

export function renderUserDigest(user: Pick<User, 'name'>, cards: { slug: string; name: string; t: Totals }[], origin: string) {
  const sum = cards.reduce((a, c) => ({ view: a.view + c.t.view, scan: a.scan + c.t.scan, wallet: a.wallet + c.t.wallet, vcard: a.vcard + c.t.vcard, click: a.click + c.t.click }), empty())
  const first = (user.name ?? '').split(' ')[0]
  const title = sum.view + sum.scan === 0 ? `A quiet week${first ? `, ${esc(first)}` : ''}.` : `${sum.view + sum.scan} people looked you up.`
  const rows = cards.map(c => `<tr><td style="padding:12px 0;${cell}"><a href="${origin}/c/${c.slug}" style="color:#111111;font:500 15px ${SANS};letter-spacing:-.01em;text-decoration:none">${esc(c.name)}</a><div style="font-size:12px;color:#686868">/c/${c.slug}</div></td><td align="right" style="${cell}">${c.t.view}</td><td align="right" style="${cell}">${c.t.scan}</td><td align="right" style="${cell}">${c.t.wallet}</td><td align="right" style="${cell}">${c.t.vcard}</td></tr>`).join('')
  const html = shell(title, `
<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 22px"><tr>${stat('page views', sum.view)}${stat('QR scans', sum.scan)}${stat('wallet adds', sum.wallet)}</tr></table>
<table style="width:100%;border-collapse:collapse;font-size:14px"><tr style="color:#686868;text-align:right;${CAPS}"><th align="left" style="font-weight:500;padding-bottom:8px;border-bottom:1px solid #111111">Card</th><th style="font-weight:500;border-bottom:1px solid #111111">Views</th><th style="font-weight:500;border-bottom:1px solid #111111">Scans</th><th style="font-weight:500;border-bottom:1px solid #111111">Wallet</th><th style="font-weight:500;border-bottom:1px solid #111111">Saved</th></tr>${rows}</table>
<p style="margin-top:24px"><a href="${origin}/app" style="display:inline-block;padding:15px 20px;background:#111111;color:#FFFFFF;${CAPS};text-decoration:none">Open your cards →</a></p>`, origin)
  const text = [`knowme weekly: ${sum.view} views, ${sum.scan} scans, ${sum.wallet} wallet adds, ${sum.vcard} contacts saved.`, '', ...cards.map(c => `${c.name} (${origin}/c/${c.slug}): ${c.t.view} views, ${c.t.scan} scans, ${c.t.wallet} wallet, ${c.t.vcard} saved`), '', `Manage: ${origin}/app/settings`].join('\n')
  return { subject: `Your week on knowme: ${sum.view} views, ${sum.scan} scans`, html, text }
}

export async function sendUserDigest(env: Env, user: User) {
  const cards = await userDigest(env, user.id, Date.now() - WEEK)
  if (!cards.length) return { sent: false, reason: 'no cards' }
  const msg = renderUserDigest(user, cards, env.APP_ORIGIN)
  await env.EMAIL.send({ from: { email: env.MAIL_FROM, name: 'knowme' }, to: user.email, ...msg })
  return { sent: true }
}

export async function sendAdminDigest(env: Env) {
  if (!env.ADMIN_EMAIL) return
  const since = Date.now() - WEEK
  const [u, c, v, top] = await env.DB.batch<any>([
    env.DB.prepare('SELECT COUNT(*) AS total, SUM(created_at >= ?) AS new FROM users').bind(since),
    env.DB.prepare('SELECT COUNT(*) AS total, SUM(created_at >= ?) AS new FROM cards').bind(since),
    env.DB.prepare('SELECT kind, COUNT(*) AS n FROM visits WHERE ts >= ? AND agent = 0 GROUP BY kind').bind(since),
    env.DB.prepare(`SELECT c.slug, COUNT(*) AS n FROM visits v JOIN cards c ON c.id = v.card_id WHERE v.ts >= ? AND v.agent = 0 GROUP BY c.id ORDER BY n DESC LIMIT 5`).bind(since),
  ])
  const users = u.results[0] ?? { total: 0, new: 0 }
  const cards = c.results[0] ?? { total: 0, new: 0 }
  const k = (name: string) => (v.results as any[]).find(r => r.kind === name)?.n ?? 0
  const topRows = (top.results as any[]).map(r => `<li><a href="${env.APP_ORIGIN}/c/${r.slug}" style="color:#0A1FCA">/c/${r.slug}</a>: ${r.n}</li>`).join('') || '<li>No visits yet.</li>'
  const html = shell(`${k('view') + k('scan')} visits this week.`, `
<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 18px"><tr>${stat('page views', k('view'))}${stat('QR scans', k('scan'))}${stat('wallet adds', k('wallet'))}</tr>
<tr>${stat(`new people (${users.total} total)`, users.new ?? 0)}${stat(`new cards (${cards.total} total)`, cards.new ?? 0)}${stat('contacts saved', k('vcard'))}</tr></table>
<h3 style="font:500 18px ${SANS};letter-spacing:-.02em;margin:18px 0 6px">Top cards</h3><ul style="padding-left:18px;margin:0">${topRows}</ul>`, env.APP_ORIGIN)
  const text = `knowme site summary, last 7 days\nViews ${k('view')}, scans ${k('scan')}, wallet ${k('wallet')}, saved ${k('vcard')}\nNew people ${users.new ?? 0} (${users.total} total), new cards ${cards.new ?? 0} (${cards.total} total)`
  await env.EMAIL.send({ from: { email: env.MAIL_FROM, name: 'knowme' }, to: env.ADMIN_EMAIL, subject: `knowme this week: ${k('view') + k('scan')} visits, ${users.new ?? 0} new people`, html, text })
}

export async function runWeekly(env: Env) {
  const { results } = await env.DB.prepare('SELECT id, email, name, weekly_email, created_at FROM users WHERE weekly_email = 1').all<User>()
  let sent = 0, failed = 0
  for (const user of results) {
    try { if ((await sendUserDigest(env, user)).sent) sent++ } catch (e: any) { failed++; console.log(JSON.stringify({ msg: 'digest_failed', user: user.id, code: e?.code, error: String(e?.message ?? e) })) }
  }
  try { await sendAdminDigest(env) } catch (e: any) { console.log(JSON.stringify({ msg: 'admin_digest_failed', code: e?.code, error: String(e?.message ?? e) })) }
  console.log(JSON.stringify({ msg: 'weekly_done', sent, failed }))
}
