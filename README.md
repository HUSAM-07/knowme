# knowme

Business cards that live in Apple Wallet. Live at https://knowme.shipwith.si.

- Cloudflare Worker (Hono) + React SPA via `@cloudflare/vite-plugin`, D1 for data, Email Sending for the Monday digest, Rate Limiting for auth.
- Four card designs in `shared/card.ts`: Classic (white paper, a cobalt, sky or violet pixel-edged field), Field and Ticket (long, the QR large at the right) and Portrait (shaped like a Wallet pass). Text is laid out by measured width (`shared/measure.ts`, metrics from `scripts/gen-metrics.mjs`), so it never runs under the QR. One renderer feeds the editor, public pages, `/c/:slug/card.svg` and agents.
- Agents: `/llms.txt`, `/openapi.json`, MCP at `/mcp` (Bearer `km_…` tokens from Settings or `POST /api/auth/login {issue_token:true}`).

## Run

```bash
npm install
npm run db:migrate:local
npm run dev
```

## Deploy

```bash
npm run db:migrate:remote
npm run deploy
```

## Apple Wallet

Passes are signed in the Worker (`worker/wallet.ts`). Until these secrets exist, `/c/:slug/wallet.pkpass` answers 501:

```bash
wrangler secret put PASS_TYPE_ID      # pass.si.shipwith.knowme
wrangler secret put TEAM_ID           # Apple team id
wrangler secret put PASS_CERT_PEM     # Pass Type ID certificate (PEM)
wrangler secret put PASS_KEY_PEM      # its private key (PEM)
wrangler secret put WWDR_PEM          # Apple WWDR G4 intermediate (PEM)
```

## Weekly email

Cron `0 15 * * 1` sends each person their card stats and `ADMIN_EMAIL` (secret) a site summary, from `knowme@shipwith.si`. On the Workers Free plan Email Sending only delivers to verified addresses in the account; sending to every user needs Workers Paid.
