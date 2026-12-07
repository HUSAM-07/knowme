// Apple Wallet (.pkpass) generation. A pass is a zip of pass.json, images, a
// manifest of SHA-1 hashes and a detached PKCS#7 signature over the manifest,
// made with the Pass Type ID certificate and Apple's WWDR intermediate.
import forge from 'node-forge'
import { zipSync, strToU8 } from 'fflate'
import { PASS_ICONS } from './pass-assets'
import { walletColors } from './public'
import type { Card } from './cards'
import type { Env } from './env'

export const walletConfigured = (env: Env) =>
  !!(env.PASS_TYPE_ID && env.TEAM_ID && env.PASS_CERT_PEM && env.PASS_KEY_PEM && env.WWDR_PEM)

const b64ToU8 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))

async function sha1hex(data: Uint8Array) {
  const d = await crypto.subtle.digest('SHA-1', data)
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export function passJson(card: Card, env: Env) {
  const c = card.content
  const d = card.design
  const bg = d.template === 'burst' ? d.accent : d.template === 'frame' ? d.accent2 : d.bg
  const fg = d.template === 'burst' ? d.fg : d.template === 'frame' ? d.bg : d.fg
  const colors = walletColors(bg, fg, d.template === 'aura' || d.template === 'monogram' ? d.accent : fg)
  const field = (key: string, label: string, value?: string) => (value ? [{ key, label, value }] : [])
  return {
    formatVersion: 1,
    passTypeIdentifier: env.PASS_TYPE_ID,
    teamIdentifier: env.TEAM_ID,
    serialNumber: card.id,
    organizationName: 'knowme',
    description: `${c.name}: business card`,
    logoText: c.company || 'knowme',
    ...colors,
    sharingProhibited: false,
    generic: {
      primaryFields: [{ key: 'name', label: c.title?.toUpperCase() ?? 'CONTACT', value: c.name }],
      secondaryFields: [...field('company', 'COMPANY', c.company), ...field('location', 'BASED IN', c.location)],
      auxiliaryFields: [...field('phone', 'PHONE', c.phone), ...field('email', 'EMAIL', c.email)],
      backFields: [
        ...field('bio', 'About', c.bio),
        ...field('web', 'Website', c.website),
        ...(c.links ?? []).map((l, i) => ({ key: `l${i}`, label: l.label, value: l.url })),
        { key: 'page', label: 'Card', value: card.urls.page },
        { key: 'made', label: 'Made with', value: 'knowme.shipwith.si' },
      ],
    },
    barcodes: [{ format: 'PKBarcodeFormatQR', message: card.urls.qr_target, messageEncoding: 'iso-8859-1', altText: card.urls.page.replace(/^https?:\/\//, '') }],
  }
}

export async function buildPkpass(card: Card, env: Env): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = { 'pass.json': strToU8(JSON.stringify(passJson(card, env))) }
  for (const [name, b64] of Object.entries(PASS_ICONS)) files[`${name}.png`] = b64ToU8(b64)

  const manifest: Record<string, string> = {}
  for (const [name, data] of Object.entries(files)) manifest[name] = await sha1hex(data)
  const manifestStr = JSON.stringify(manifest)
  files['manifest.json'] = strToU8(manifestStr)

  const cert = forge.pki.certificateFromPem(env.PASS_CERT_PEM!)
  const wwdr = forge.pki.certificateFromPem(env.WWDR_PEM!)
  const key = env.PASS_KEY_PASSWORD
    ? forge.pki.decryptRsaPrivateKey(env.PASS_KEY_PEM!, env.PASS_KEY_PASSWORD)
    : forge.pki.privateKeyFromPem(env.PASS_KEY_PEM!)
  const p7 = forge.pkcs7.createSignedData()
  p7.content = forge.util.createBuffer(manifestStr, 'utf8')
  p7.addCertificate(cert)
  p7.addCertificate(wwdr)
  p7.addSigner({
    key: key as forge.pki.rsa.PrivateKey,
    certificate: cert,
    digestAlgorithm: forge.pki.oids.sha256!,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType!, value: forge.pki.oids.data },
      { type: forge.pki.oids.messageDigest! },
      { type: forge.pki.oids.signingTime!, value: new Date() as any },
    ],
  })
  p7.sign({ detached: true })
  const der = forge.asn1.toDer(p7.toAsn1()).getBytes()
  files['signature'] = Uint8Array.from(der, ch => ch.charCodeAt(0))
  return zipSync(files, { level: 6 })
}
