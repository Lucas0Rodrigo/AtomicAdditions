import { TICKET_TTL_SECONDS, type UploadKind } from './limits.ts'

export interface TicketFile {
  index: number
  name: string // original file name (display only)
  path: string // storage path inside the bucket
  size: number // declared size
  mime: string
}

export interface TicketPayload {
  tid: string
  kind: UploadKind
  files: TicketFile[]
  exp: number // unix seconds
}

const enc = new TextEncoder()

function b64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function fromB64url(s: string): BufferSource {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad)
  return Uint8Array.from(bin, (c) => c.charCodeAt(0)) as BufferSource
}

async function hmacKey(usage: KeyUsage[]): Promise<CryptoKey> {
  const secret = Deno.env.get('SUBMISSION_SIGNING_SECRET')
  if (!secret || secret.length < 32) throw new Error('SUBMISSION_SIGNING_SECRET must be set (32+ characters)')
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, usage)
}

/** A ticket proves "this caller passed CAPTCHA and may submit exactly these uploads". */
export async function signTicket(p: Omit<TicketPayload, 'exp'>): Promise<{ token: string; exp: number }> {
  const exp = Math.floor(Date.now() / 1000) + TICKET_TTL_SECONDS
  const body = b64url(enc.encode(JSON.stringify({ ...p, exp })))
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(['sign']), enc.encode(body))
  return { token: `${body}.${b64url(new Uint8Array(sig))}`, exp }
}

export async function verifyTicket(token: unknown): Promise<TicketPayload | null> {
  if (typeof token !== 'string' || token.length > 8000) return null
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  try {
    const valid = await crypto.subtle.verify('HMAC', await hmacKey(['verify']), fromB64url(sig), enc.encode(body))
    if (!valid) return null
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body))) as TicketPayload
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) return null
    return payload
  } catch {
    return null
  }
}
