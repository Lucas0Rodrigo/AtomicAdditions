import { clientIp } from './http.ts'
import { serviceClient } from './supabase.ts'

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Returns true while the caller (identified by a salted IP hash) is under the limit. */
export async function withinRateLimit(req: Request, scope: string, limit: number, windowSeconds: number): Promise<boolean> {
  const salt = Deno.env.get('SUBMISSION_SIGNING_SECRET') ?? ''
  const key = `${scope}:${(await sha256Hex(`${clientIp(req)}|${salt}`)).slice(0, 32)}`
  const { data, error } = await serviceClient().rpc('check_rate_limit', {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  })
  if (error) throw new Error(`rate limit check failed: ${error.message}`)
  return data === true
}

/**
 * Verifies a Cloudflare Turnstile token. Required unless CAPTCHA_REQUIRED=false
 * is set explicitly (only meant for local development).
 */
export async function verifyCaptcha(req: Request, token: unknown): Promise<{ ok: boolean; reason?: string }> {
  if (Deno.env.get('CAPTCHA_REQUIRED') === 'false') return { ok: true }
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY')
  if (!secret) return { ok: false, reason: 'not_configured' }
  if (typeof token !== 'string' || token.length < 10 || token.length > 4096) return { ok: false, reason: 'missing' }

  const form = new FormData()
  form.append('secret', secret)
  form.append('response', token)
  const ip = clientIp(req)
  if (ip !== 'unknown') form.append('remoteip', ip)

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
  const data = await res.json().catch(() => ({}))
  return data?.success === true ? { ok: true } : { ok: false, reason: 'rejected' }
}
