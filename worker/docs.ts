import { ACCENT_IDS, LAYOUT_IDS } from '../shared/card'

export function llmsTxt(origin: string) {
  return `# knowme

> knowme makes business cards that live in Apple Wallet. Each card has a public page, a QR code that opens that page (or redirects to any link the owner sets), a vCard, and a signed .pkpass. Built for people and for their agents.

Base URL: ${origin}

## For agents: the fastest path

1. Get a token: POST ${origin}/api/auth/signup (or /api/auth/login) with JSON {"email","password","name","issue_token": true}. The response includes "token" (km_...). Send it as "Authorization: Bearer km_...".
2. Create a card: POST ${origin}/api/cards with {"content": {"name": "Ana Ribeiro", "title": "Designer", "email": "ana@example.com"}, "design": {"accent": "cobalt"}}.
3. Share the returned urls.page; the QR in urls.qr_svg points at urls.qr_target and survives later edits.

## MCP

- Endpoint: ${origin}/mcp (Streamable HTTP, stateless, JSON responses)
- Auth header: Authorization: Bearer km_...
- Tools: list_cards, get_card, create_card, update_card, delete_card, check_slug, get_card_stats, render_card_svg

## REST API

- OpenAPI: ${origin}/openapi.json
- Design options: GET ${origin}/api/design (no auth)
- Cards: GET/POST ${origin}/api/cards, GET/PATCH/DELETE ${origin}/api/cards/{id}
- Stats: GET ${origin}/api/cards/{id}/stats?days=30
- Preview any design without saving: POST ${origin}/api/render {"content", "design"} returns SVG

## Public, no auth

- Card page: ${origin}/c/{slug} (HTML; send Accept: application/json for JSON)
- JSON: ${origin}/c/{slug}.json
- Card art: ${origin}/c/{slug}/card.svg (the card has one side, the same one the Wallet pass shows); QR: /c/{slug}/qr.svg
- Contact: ${origin}/c/{slug}.vcf
- Apple Wallet: ${origin}/c/{slug}/wallet.pkpass (owner only: send the owner's Bearer token; anyone else gets 403 and should use the .vcf)
- QR target: ${origin}/q/{slug} (counts a scan, then opens the page or the owner's link)

## Design vocabulary

Four card designs:
- "classic": white paper, the name in Inter Tight, a colour field crumbling along the top, the QR at the left.
- "field": long (1200x480), one colour edge to edge, the code on a white plate at the right.
- "ticket": long, a cream body with a colour band, and an ink stub that holds the code.
- "portrait": tall (640x900), shaped like a Wallet pass, the code on a plate at the foot.

- layout: ${LAYOUT_IDS.join(', ')} (default classic)
- accent: ${ACCENT_IDS.join(', ')} (the field colour; default cobalt)
- showQr: boolean (QR code on the card; default true)

## Rules

- Slugs are 3-40 chars of a-z, 0-9 and dashes. Up to 25 cards per account.
- mode "page" (default) sends QR scans to the card page; mode "link" redirects them to link_url.
- Errors are JSON: {"error": "code", "message": "what to do"}.
`
}

const card = {
  type: 'object',
  properties: {
    id: { type: 'string' }, slug: { type: 'string' },
    content: { $ref: '#/components/schemas/Content' }, design: { $ref: '#/components/schemas/Design' },
    mode: { type: 'string', enum: ['page', 'link'] }, link_url: { type: ['string', 'null'] }, published: { type: 'boolean' },
    urls: { type: 'object', additionalProperties: { type: 'string' } }, created_at: { type: 'string' }, updated_at: { type: 'string' },
  },
}

export function openapi(origin: string) {
  const json = (schema: object) => ({ content: { 'application/json': { schema } } })
  const err = { description: 'Error', ...json({ $ref: '#/components/schemas/Error' }) }
  const cardInput = { type: 'object', properties: { content: { $ref: '#/components/schemas/Content' }, design: { $ref: '#/components/schemas/Design' }, slug: { type: 'string' }, mode: { type: 'string', enum: ['page', 'link'] }, link_url: { type: 'string' }, published: { type: 'boolean' } } }
  const idParam = [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'Card id or slug' }]
  return {
    openapi: '3.1.0',
    info: { title: 'knowme API', version: '0.1.0', description: 'Business cards with QR codes and Apple Wallet passes. Authenticate with a Bearer API token (km_...).' },
    servers: [{ url: origin }],
    security: [{ bearer: [] }],
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', description: 'API token from POST /api/auth/login {issue_token:true} or POST /api/tokens' } },
      schemas: {
        Error: { type: 'object', properties: { error: { type: 'string' }, message: { type: 'string' } } },
        Content: { type: 'object', required: ['name'], properties: Object.fromEntries(['name', 'title', 'company', 'bio', 'email', 'phone', 'website', 'location', 'handle', 'tagline'].map(k => [k, { type: 'string' }]).concat([['links', { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, url: { type: 'string' } } } } as any]])) },
        Design: { type: 'object', properties: { layout: { type: 'string', enum: [...LAYOUT_IDS] }, accent: { type: 'string', enum: [...ACCENT_IDS] }, showQr: { type: 'boolean' } } },
        Card: card,
      },
    },
    paths: {
      '/api/auth/signup': { post: { security: [], summary: 'Create an account', requestBody: json({ type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string', minLength: 8 }, name: { type: 'string' }, issue_token: { type: 'boolean' } } }), responses: { 200: { description: 'User (and token if issue_token)' }, 409: err, 422: err } } },
      '/api/auth/login': { post: { security: [], summary: 'Sign in', requestBody: json({ type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' }, issue_token: { type: 'boolean' } } }), responses: { 200: { description: 'User (and token if issue_token)' }, 401: err } } },
      '/api/me': { get: { summary: 'Current user', responses: { 200: { description: 'User' }, 401: err } } },
      '/api/tokens': { get: { summary: 'List API tokens' }, post: { summary: 'Create an API token', requestBody: json({ type: 'object', properties: { name: { type: 'string' } } }), responses: { 200: { description: 'The token, shown once' } } } },
      '/api/design': { get: { security: [], summary: 'The card design: default and field colours', responses: { 200: { description: 'Design options' } } } },
      '/api/render': { post: { security: [], summary: 'Render a design to SVG without saving', requestBody: json({ type: 'object', properties: { content: { $ref: '#/components/schemas/Content' }, design: { $ref: '#/components/schemas/Design' }, side: { type: 'string', enum: ['front', 'back'] } } }), responses: { 200: { description: 'SVG', content: { 'image/svg+xml': {} } } } } },
      '/api/cards': {
        get: { summary: 'List your cards', responses: { 200: json({ type: 'object', properties: { cards: { type: 'array', items: { $ref: '#/components/schemas/Card' } } } }) } },
        post: { summary: 'Create a card', requestBody: json(cardInput), responses: { 201: json({ $ref: '#/components/schemas/Card' }), 409: err, 422: err } },
      },
      '/api/cards/{id}': {
        parameters: idParam,
        get: { summary: 'Get a card', responses: { 200: json({ $ref: '#/components/schemas/Card' }), 404: err } },
        patch: { summary: 'Update a card (merges content and design)', requestBody: json(cardInput), responses: { 200: json({ $ref: '#/components/schemas/Card' }), 404: err, 409: err, 422: err } },
        delete: { summary: 'Delete a card', responses: { 200: { description: 'Deleted' }, 404: err } },
      },
      '/api/cards/{id}/stats': { parameters: idParam, get: { summary: 'Visit stats', parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 90 } }], responses: { 200: { description: 'Totals and a daily series' } } } },
      '/api/slug-available': { get: { summary: 'Check a slug', parameters: [{ name: 'slug', in: 'query', required: true, schema: { type: 'string' } }], responses: { 200: { description: '{ slug, available, reason }' } } } },
      '/c/{slug}': { get: { security: [], summary: 'Public card page (HTML, or JSON with Accept: application/json)', parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }] } },
      '/c/{slug}/wallet.pkpass': { get: { summary: 'Apple Wallet pass for the card owner (403 for anyone else)', parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }] } },
      '/q/{slug}': { get: { security: [], summary: 'QR target: records a scan, then redirects', parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }] } },
    },
  }
}
