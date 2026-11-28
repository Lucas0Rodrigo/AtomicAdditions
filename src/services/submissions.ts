import { FunctionsHttpError } from '@supabase/supabase-js'
import { siteConfig } from '@/config/site'
import { requireSupabase } from '@/lib/supabase'
import type { SubmissionKind } from '@/lib/types'
import type { LocalFile } from '@/lib/uploads'

export class SubmissionError extends Error {
  code: string
  fields?: Record<string, string>
  constructor(message: string, code: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'SubmissionError'
    this.code = code
    this.fields = fields
  }
}

async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke(name, { body })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null)
      throw new SubmissionError(
        payload?.error?.message ?? 'The server rejected the request.',
        payload?.error?.code ?? 'http_error',
        payload?.error?.fields,
      )
    }
    throw new SubmissionError('Could not reach the server. Check your connection and try again.', 'network')
  }
  return data as T
}

export interface PreparedUploads {
  ticket: string
  expiresAt: number
  uploads: { index: number; signedUrl: string }[]
}

/** Step 1: CAPTCHA + file rules checked server-side, returns signed upload URLs. */
export function prepareUploads(kind: SubmissionKind, files: LocalFile[], captchaToken: string, website: string) {
  return callFunction<PreparedUploads>('submission-prepare', {
    kind,
    captchaToken,
    website,
    files: files.map((f) => ({ name: f.name, size: f.size, type: f.mime })),
  })
}

/** Uploads one file straight to Supabase Storage with real progress events. */
export function uploadToSignedUrl(signedUrl: string, file: LocalFile, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', signedUrl)
    xhr.setRequestHeader('apikey', siteConfig.supabase.anonKey)
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve()
      let msg = 'The upload was rejected.'
      try {
        msg = JSON.parse(xhr.responseText)?.message ?? msg
      } catch { /* keep default */ }
      reject(new SubmissionError(msg, 'upload_failed'))
    }
    xhr.onerror = () => reject(new SubmissionError('Network error during upload.', 'network'))
    xhr.onabort = () => reject(new SubmissionError('Upload cancelled.', 'aborted'))

    const form = new FormData()
    form.append('cacheControl', '3600')
    form.append('', file.file)
    xhr.send(form)
  })
}

/** Step 2: the backend validates again, stores the report and returns its unique ID. */
export function submitSubmission(kind: SubmissionKind, ticket: string, fields: Record<string, unknown>, website: string) {
  return callFunction<{ reference: string }>('submission-submit', { kind, ticket, fields, website })
}
