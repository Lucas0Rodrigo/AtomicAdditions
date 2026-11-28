// Step 1 of a public submission.
// Validates the declared attachments, checks CAPTCHA + rate limit, then returns
// short-lived signed upload URLs plus an HMAC-signed ticket. No database row is
// created yet, so abandoned forms never show up as reports.
import { fail, ok, preflight } from '../_shared/http.ts'
import { verifyCaptcha, withinRateLimit } from '../_shared/guards.ts'
import { BUCKETS, type UploadKind } from '../_shared/limits.ts'
import { serviceClient } from '../_shared/supabase.ts'
import { signTicket, type TicketFile } from '../_shared/ticket.ts'
import { type DeclaredFile, safeFileName, validateDeclaredFiles } from '../_shared/validation.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req)
  if (req.method !== 'POST') return fail(req, 405, 'method_not_allowed', 'Use POST.')

  try {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') return fail(req, 400, 'invalid_request', 'The request could not be read.')

    const kind: UploadKind | null = body.kind === 'bug' || body.kind === 'suggestion' ? body.kind : null
    if (!kind) return fail(req, 400, 'invalid_request', 'Unknown submission type.')
    if (typeof body.website === 'string' && body.website.trim() !== '') return fail(req, 400, 'rejected', 'This submission was rejected.')

    if (!(await withinRateLimit(req, 'prepare', 12, 3600))) {
      return fail(req, 429, 'rate_limited', 'Too many attempts from your network. Please try again in a while.')
    }

    const declared: DeclaredFile[] = (Array.isArray(body.files) ? body.files : []).map((f: Record<string, unknown>) => ({
      name: typeof f?.name === 'string' ? f.name.slice(0, 200) : '',
      size: Number(f?.size),
      mime: typeof f?.type === 'string' ? f.type : '',
    }))
    const fileError = validateDeclaredFiles(declared)
    if (fileError) return fail(req, 422, 'invalid_files', fileError)

    const captcha = await verifyCaptcha(req, body.captchaToken)
    if (!captcha.ok) {
      if (captcha.reason === 'not_configured') return fail(req, 503, 'captcha_not_configured', 'Verification is not configured on the server yet.')
      return fail(req, 400, 'captcha_failed', 'Verification failed. Please complete it again.')
    }

    const tid = crypto.randomUUID()
    const bucket = BUCKETS[kind]
    const storage = serviceClient().storage.from(bucket)

    const files: TicketFile[] = []
    const uploads: { index: number; signedUrl: string }[] = []
    for (const [index, f] of declared.entries()) {
      const path = `${tid}/${index}-${safeFileName(f.name)}`
      const { data, error } = await storage.createSignedUploadUrl(path)
      if (error || !data) throw new Error(`could not create upload URL: ${error?.message}`)
      files.push({ index, name: f.name, path, size: f.size, mime: f.mime })
      uploads.push({ index, signedUrl: data.signedUrl })
    }

    const ticket = await signTicket({ tid, kind, files })
    return ok(req, { ticket: ticket.token, expiresAt: ticket.exp, uploads })
  } catch (err) {
    console.error('submission-prepare', err instanceof Error ? err.message : err)
    return fail(req, 500, 'server_error', 'Something went wrong on our side. Please try again.')
  }
})
