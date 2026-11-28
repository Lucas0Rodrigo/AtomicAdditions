// deno test --allow-env supabase/functions/_shared/ticket_test.ts
import { signTicket, verifyTicket } from './ticket.ts'

function assert(cond: unknown, msg: string) { if (!cond) throw new Error('FAILED: ' + msg) }

Deno.test('ticket: valid, tampered, wrong-secret and expired', async () => {
  Deno.env.set('SUBMISSION_SIGNING_SECRET', 'x'.repeat(48))
  const files = [{ index: 0, name: 'latest.log', path: 't/0-latest.log', size: 10, mime: 'text/plain' }]
  const { token } = await signTicket({ tid: '11111111-1111-1111-1111-111111111111', kind: 'bug', files })

  const ok = await verifyTicket(token)
  assert(ok?.tid === '11111111-1111-1111-1111-111111111111' && ok.files.length === 1, 'valid ticket verifies')

  // tamper with the payload (swap in an extra file) while keeping the old signature
  const [body, sig] = token.split('.')
  const payload = JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/')))
  payload.files.push({ index: 1, name: 'x.png', path: 'evil/path', size: 1, mime: 'image/png' })
  const forged = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.' + sig
  assert((await verifyTicket(forged)) === null, 'tampered payload is rejected')

  assert((await verifyTicket('garbage')) === null, 'garbage is rejected')
  assert((await verifyTicket(undefined)) === null, 'undefined is rejected')

  Deno.env.set('SUBMISSION_SIGNING_SECRET', 'y'.repeat(48))
  assert((await verifyTicket(token)) === null, 'a different secret rejects the ticket')

  // expired: build a correctly signed ticket with exp in the past
  Deno.env.set('SUBMISSION_SIGNING_SECRET', 'x'.repeat(48))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('x'.repeat(48)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const body2 = btoa(JSON.stringify({ tid: 't', kind: 'bug', files: [], exp: 1 })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const s2 = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body2)))
  const sig2 = btoa(String.fromCharCode(...s2)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  assert((await verifyTicket(`${body2}.${sig2}`)) === null, 'expired ticket is rejected')
})

Deno.test('ticket: refuses to sign with a weak or missing secret', async () => {
  Deno.env.set('SUBMISSION_SIGNING_SECRET', 'short')
  let threw = false
  try { await signTicket({ tid: 'x', kind: 'bug', files: [] }) } catch { threw = true }
  assert(threw, 'weak secret is rejected')
})
