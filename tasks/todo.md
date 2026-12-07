# knowme MVP

- [x] Worker + React app on Cloudflare (D1, Email Sending, Rate Limiting, cron)
- [x] Landing page (Wispr Flow style) + hero dot-matrix dissolve (Stageshow gate passed)
- [x] Email/password auth, sessions, API tokens
- [x] Editor: 6 templates, colors, fonts, patterns, grain, radius, QR toggle, live flip preview
- [x] QR → /q/:slug (page or redirect), public page, vCard, JSON, SVG
- [x] Agent layer: MCP /mcp, OpenAPI, llms.txt
- [x] Weekly digest cron (Mon 15:00 UTC)
- [x] Deployed to knowme.shipwith.si
- [ ] Apple Wallet: Pass Type ID cert + secrets (code verified with a test cert)
- [ ] ADMIN_EMAIL secret; Workers Paid to email every user
- [ ] Sign in with Apple / Google, magic link

## Review
Verified locally: signup, login, card create, QR redirect, vCard, SVG, MCP tools, stats, pkpass signature (openssl verify). Live: all public routes 200.
