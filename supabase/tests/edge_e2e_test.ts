// End-to-end test of the real Edge Functions against an in-memory mock of the
// Supabase REST + Storage APIs (the real supabase-js client talks to it).
//   deno test --allow-net --allow-env --allow-run --allow-read supabase/tests/edge_e2e_test.ts
type Json = Record<string, unknown>
const assert = (c: unknown, m: string) => { if (!c) throw new Error('FAILED: ' + m) }

// ---------------------------------------------------------------- mock Supabase
const store = new Map<string, { bytes: Uint8Array; mime: string }>()
const reports: Json[] = []
let allowedHits = Infinity
let hits = 0
const j = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } })

const mock = Deno.serve({ port: 54399, onListen() {} }, async (req) => {
  const u = new URL(req.url)
  const p = decodeURIComponent(u.pathname)
  if (req.method === 'POST' && p === '/rest/v1/rpc/check_rate_limit') return j(++hits <= allowedHits)
  if (req.method === 'POST' && p === '/rest/v1/rpc/create_bug_report') {
    const { p: payload } = await req.json()
    const existing = reports.find((r) => r.ticket_id === payload.ticket_id)
    if (existing) return j(existing.ref)
    const ref = `AA-2026-${String(reports.length + 1).padStart(4, '0')}`
    reports.push({ ...payload, ref })
    return j(ref)
  }
  let m = p.match(/^\/storage\/v1\/object\/upload\/sign\/([^/]+)\/(.+)$/)
  if (m && req.method === 'POST') return j({ url: `/object/upload/sign/${m[1]}/${m[2]}?token=tok` })
  if (m && req.method === 'PUT') {
    // Parse the multipart body by hand: the real client sends the file under an empty field name.
    const raw = new Uint8Array(await req.arrayBuffer())
    const text = new TextDecoder('latin1').decode(raw)
    const boundary = '--' + (req.headers.get('content-type') ?? '').split('boundary=')[1]
    const partStart = text.indexOf('filename=')
    const headerEnd = text.indexOf('\r\n\r\n', partStart) + 4
    const end = text.indexOf('\r\n' + boundary, headerEnd)
    const mime = /content-type:\s*([^\r\n]+)/i.exec(text.slice(partStart, headerEnd))?.[1] ?? 'application/octet-stream'
    store.set(`${m[1]}/${m[2]}`, { bytes: raw.slice(headerEnd, end), mime })
    return j({ Key: `${m[1]}/${m[2]}` })
  }
  m = p.match(/^\/storage\/v1\/object\/list\/([^/]+)$/)
  if (m && req.method === 'POST') {
    const { prefix } = await req.json()
    const items = [...store.entries()].filter(([k]) => k.startsWith(`${m![1]}/${prefix}/`))
      .map(([k, v]) => ({ name: k.slice(`${m![1]}/${prefix}/`.length), id: 'x', metadata: { size: v.bytes.length, mimetype: v.mime } }))
    return j(items)
  }
  m = p.match(/^\/storage\/v1\/object\/sign\/([^/]+)\/(.+)$/)
  if (m && req.method === 'POST') return j({ signedURL: `/object/sign/${m[1]}/${m[2]}?token=t` })
  if (m && req.method === 'GET') return new Response((store.get(`${m[1]}/${m[2]}`)?.bytes ?? 'missing') as BodyInit, { status: store.has(`${m[1]}/${m[2]}`) ? 200 : 404 })
  m = p.match(/^\/storage\/v1\/object\/([^/]+)$/)
  if (m && req.method === 'DELETE') {
    const { prefixes } = await req.json()
    for (const x of prefixes) store.delete(`${m[1]}/${x}`)
    return j([])
  }
  return j({ message: `mock: unhandled ${req.method} ${p}` }, 404)
})

// ---------------------------------------------------------------- run the real functions
const base = new URL('../functions/', import.meta.url)
const baseEnv = { SUPABASE_URL: 'http://127.0.0.1:54399', SUPABASE_SERVICE_ROLE_KEY: 'test-service-key', SUBMISSION_SIGNING_SECRET: 's'.repeat(48), CAPTCHA_REQUIRED: 'false' }

function start(fn: string, port: number, env: Record<string, string> = {}) {
  const child = new Deno.Command(Deno.execPath(), {
    args: ['run', '--allow-net', '--allow-env', '--allow-read', new URL(`${fn}/index.ts`, base).pathname],
    env: { ...baseEnv, ...env, DENO_SERVE_ADDRESS: `tcp:127.0.0.1:${port}` }, stdout: 'null', stderr: 'null',
  }).spawn()
  return child
}
async function waitUp(port: number) {
  for (let i = 0; i < 100; i++) {
    try { await (await fetch(`http://127.0.0.1:${port}`, { method: 'OPTIONS' })).body?.cancel(); return } catch { await new Promise((r) => setTimeout(r, 150)) }
  }
  throw new Error('function did not start on ' + port)
}
const call = async (port: number, body: Json) => {
  const r = await fetch(`http://127.0.0.1:${port}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return { status: r.status, body: await r.json() }
}
const put = async (signedUrl: string, name: string, bytes: Uint8Array, type: string) => {
  const fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', new File([bytes as BlobPart], name, { type }))
  const r = await fetch(signedUrl, { method: 'PUT', body: fd }); await r.body?.cancel(); return r.status
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const LOG = new TextEncoder().encode('[main/INFO]: crash report')
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0])
const fields = { title: 'Crash on open', minecraftVersion: '1.21.1', modVersion: '1.1.0', modLoader: 'Other', otherLoader: 'Quilt', description: 'It crashed when I opened the AMR.', steps: ['Open the AMR', ''], contactEmail: 'a@b.co', githubUsername: 'octocat' }
const declared = [{ name: 'latest.log', size: LOG.length, type: 'text/plain' }, { name: 'shot.png', size: PNG.length, type: 'image/png' }]

Deno.test({ name: 'edge functions: full submission flow', sanitizeOps: false, sanitizeResources: false }, async () => {
  const prepare = start('submission-prepare', 8101)
  const submit = start('submission-submit', 8102)
  const strict = start('submission-prepare', 8103, { CAPTCHA_REQUIRED: 'true' }) // no TURNSTILE_SECRET_KEY
  const strict2 = start('submission-prepare', 8104, { CAPTCHA_REQUIRED: 'true', TURNSTILE_SECRET_KEY: 'x' })
  try {
    await Promise.all([8101, 8102, 8103, 8104].map(waitUp))

    // ---- prepare: rejections
    let r = await call(8101, { kind: 'bug', files: [{ name: 'evil.jar', size: 10, type: 'application/java-archive' }] })
    assert(r.status === 422 && r.body.error.code === 'invalid_files', 'jar is rejected by prepare')
    r = await call(8101, { kind: 'bug', files: [{ name: 'a.png', size: 10, type: 'text/plain' }] })
    assert(r.status === 422, 'extension/MIME mismatch is rejected')
    r = await call(8101, { kind: 'bug', files: [{ name: 'a.zip', size: 11 * 1024 * 1024, type: 'application/zip' }] })
    assert(r.status === 422, 'oversized file is rejected')
    r = await call(8101, { kind: 'bug', files: [], website: 'http://spam.example' })
    assert(r.status === 400, 'honeypot is rejected')
    r = await call(8101, { kind: 'weird', files: [] })
    assert(r.status === 400, 'unknown kind is rejected')
    r = await call(8103, { kind: 'bug', files: [], captchaToken: 'whatever-token-123' })
    assert(r.status === 503 && r.body.error.code === 'captcha_not_configured', 'missing TURNSTILE_SECRET_KEY fails closed')
    r = await call(8104, { kind: 'bug', files: [] })
    assert(r.status === 400 && r.body.error.code === 'captcha_failed', 'missing captcha token is rejected')

    // ---- happy path
    const prep = await call(8101, { kind: 'bug', files: declared })
    assert(prep.status === 200 && prep.body.uploads.length === 2 && typeof prep.body.ticket === 'string', 'prepare returns ticket + 2 signed URLs')
    assert(prep.body.uploads[0].signedUrl.includes('/bug-attachments/'), 'files go to the private bug bucket')
    assert(await put(prep.body.uploads[0].signedUrl, 'latest.log', LOG, 'text/plain') === 200, 'log uploads')
    assert(await put(prep.body.uploads[1].signedUrl, 'shot.png', PNG, 'image/png') === 200, 'png uploads')

    const ok = await call(8102, { kind: 'bug', ticket: prep.body.ticket, fields })
    assert(ok.status === 200 && ok.body.reference === 'AA-2026-0001', 'submit returns the reference generated by the backend: ' + JSON.stringify(ok.body))
    const saved = reports[0] as Json
    assert((saved.attachments as Json[]).length === 2, 'both attachments are linked to the report')
    assert(JSON.stringify(saved.reproduction_steps) === '["Open the AMR"]', 'empty steps are dropped server-side')
    assert(saved.other_loader === 'Quilt' && saved.github_username === 'octocat', 'other loader and contact saved')
    assert((saved.attachments as Json[])[0].file_size === LOG.length, 'sizes come from storage, not from the client')

    const again = await call(8102, { kind: 'bug', ticket: prep.body.ticket, fields })
    assert(again.status === 200 && again.body.reference === 'AA-2026-0001' && reports.length === 1, 'repeating the same ticket does not create a duplicate')

    // ---- submit: rejections
    const bad = await call(8102, { kind: 'bug', ticket: prep.body.ticket, fields: { ...fields, title: '', steps: [] } })
    assert(bad.status === 422 && bad.body.error.fields.title && bad.body.error.fields.steps, 'server validates fields again')

    assert((await call(8102, { kind: 'bug', ticket: 'forged.ticket', fields })).status === 401, 'forged ticket is rejected')
    assert((await call(8102, { kind: 'suggestion', ticket: prep.body.ticket, fields })).status === 400, 'ticket cannot be reused for another type')

    const prep2 = await call(8101, { kind: 'bug', files: declared })
    await put(prep2.body.uploads[0].signedUrl, 'latest.log', LOG, 'text/plain')
    const missing = await call(8102, { kind: 'bug', ticket: prep2.body.ticket, fields })
    assert(missing.status === 409 && missing.body.error.code === 'upload_incomplete', 'a declared-but-missing upload is detected')

    const prep3 = await call(8101, { kind: 'bug', files: [{ name: 'shot.png', size: EXE.length, type: 'image/png' }] })
    await put(prep3.body.uploads[0].signedUrl, 'shot.png', EXE, 'image/png')
    const disguised = await call(8102, { kind: 'bug', ticket: prep3.body.ticket, fields })
    assert(disguised.status === 422 && /does not look like a valid \.png/.test(disguised.body.error.message), 'an .exe renamed to .png is caught by content sniffing')
    const keyOf = (u: string) => decodeURIComponent(new URL(u).pathname).replace('/storage/v1/object/upload/sign/', '')
    assert(!store.has(keyOf(prep3.body.uploads[0].signedUrl)) && reports.length === 1, 'the disguised file was deleted from storage and nothing was saved')

    const big = new Uint8Array(6 * 1024 * 1024).fill(65)
    const prep4 = await call(8101, { kind: 'bug', files: [{ name: 'a.log', size: 5, type: 'text/plain' }, { name: 'b.log', size: 5, type: 'text/plain' }] })
    await put(prep4.body.uploads[0].signedUrl, 'a.log', big, 'text/plain')
    await put(prep4.body.uploads[1].signedUrl, 'b.log', big, 'text/plain')
    const tooBig = await call(8102, { kind: 'bug', ticket: prep4.body.ticket, fields })
    assert(tooBig.status === 413, 'actual uploaded bytes over 10 MB total are rejected even if declared small')
    assert(!store.has(keyOf(prep4.body.uploads[0].signedUrl)) && !store.has(keyOf(prep4.body.uploads[1].signedUrl)) && reports.length === 1, 'oversized upload was deleted from storage and nothing was saved')

    // ---- rate limiting
    allowedHits = hits
    const limited = await call(8101, { kind: 'bug', files: [] })
    assert(limited.status === 429 && limited.body.error.code === 'rate_limited', 'rate limit returns 429')
  } finally {
    for (const c of [prepare, submit, strict, strict2]) { try { c.kill() } catch { /* already gone */ } }
    await mock.shutdown()
  }
})
