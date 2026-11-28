import { useRef, useState } from 'react'
import type { SubmissionKind } from '@/lib/types'
import { prepareUploads, submitSubmission, SubmissionError, uploadToSignedUrl } from '@/services/submissions'
import { useAttachments } from './useAttachments'
import type { TurnstileHandle } from '@/components/ui/Turnstile'

interface Ticket {
  token: string
  expiresAt: number
  signedUrls: Map<string, string> // local file id -> signed upload URL
  uploaded: Set<string>
}

/**
 * Orchestrates a public submission:
 *   prepare (CAPTCHA, signed URLs) -> upload each file -> submit (stored in PostgreSQL).
 * A failure keeps the form data, reuses the ticket and skips files that were already
 * uploaded, so the visitor can simply press the button again.
 */
export function useSubmitFlow(kind: SubmissionKind) {
  const attachments = useAttachments()
  const captchaRef = useRef<TurnstileHandle>(null)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const ticketRef = useRef<Ticket | null>(null)
  const busyRef = useRef(false) // blocks double clicks even before React re-renders
  const [busy, setBusy] = useState(false)
  const [reference, setReference] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function submit(fields: Record<string, unknown>, website: string): Promise<Record<string, string> | null> {
    if (busyRef.current) return null
    busyRef.current = true
    setBusy(true)
    setError(null)
    const files = attachments.files

    try {
      let ticket = ticketRef.current
      const stale =
        !ticket ||
        ticket.expiresAt * 1000 < Date.now() + 60_000 ||
        files.some((f) => !ticket!.signedUrls.has(f.id)) ||
        [...ticket.signedUrls.keys()].some((id) => !files.find((f) => f.id === id))

      if (stale) {
        if (!captchaToken) throw new SubmissionError('Complete the verification above the button, then submit again.', 'captcha_missing')
        const prepared = await prepareUploads(kind, files, captchaToken, String(website))
        captchaRef.current?.reset() // tokens are single-use
        setCaptchaToken(null)
        ticket = {
          token: prepared.ticket,
          expiresAt: prepared.expiresAt,
          signedUrls: new Map(files.map((f, i) => [f.id, prepared.uploads.find((u) => u.index === i)!.signedUrl])),
          uploaded: new Set(),
        }
        ticketRef.current = ticket
        attachments.resetStatuses()
      }

      for (const f of files) {
        if (ticket!.uploaded.has(f.id)) continue
        attachments.setStatus(f.id, 'uploading', 0)
        try {
          await uploadToSignedUrl(ticket!.signedUrls.get(f.id)!, f, (p) => attachments.setProgress(f.id, p))
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Upload failed.'
          attachments.setStatus(f.id, 'error', 0, msg)
          throw new SubmissionError(`Could not upload "${f.name}": ${msg} Press the button to retry.`, 'upload_failed')
        }
        ticket!.uploaded.add(f.id)
        attachments.setStatus(f.id, 'done', 100)
      }

      const result = await submitSubmission(kind, ticket!.token, fields, String(website))
      ticketRef.current = null
      setReference(result.reference)
      return null
    } catch (err) {
      if (err instanceof SubmissionError) {
        if (err.code === 'ticket_expired' || err.code === 'upload_incomplete') ticketRef.current = null
        if (err.code === 'captcha_failed') captchaRef.current?.reset()
        setError(err.message)
        return err.fields ?? null
      }
      setError('Something unexpected happened. Your information is still here, so you can try again.')
      return null
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function startOver() {
    ticketRef.current = null
    setReference(null)
    setError(null)
    attachments.reset()
    captchaRef.current?.reset()
    setCaptchaToken(null)
  }

  return { attachments, captchaRef, captchaToken, setCaptchaToken, busy, reference, error, submit, startOver }
}
