import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { siteConfig } from '@/config/site'

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id?: string) => void
  remove: (id?: string) => void
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

export interface TurnstileHandle { reset: () => void }

let scriptPromise: Promise<void> | null = null
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { scriptPromise = null; reject(new Error('Could not load the verification widget.')) }
    document.head.appendChild(s)
  })
  return scriptPromise
}

/** Cloudflare Turnstile. The token is verified server-side by the Edge Function. */
export const Turnstile = forwardRef<TurnstileHandle, { onToken: (token: string | null) => void }>(function Turnstile({ onToken }, ref) {
  const host = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const siteKey = siteConfig.turnstileSiteKey

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current)
    },
  }))

  useEffect(() => {
    if (!siteKey || !host.current) return
    let cancelled = false
    loadScript()
      .then(() => {
        if (cancelled || !host.current || !window.turnstile) return
        widgetId.current = window.turnstile.render(host.current, {
          sitekey: siteKey,
          theme: 'dark',
          callback: (t: string) => onToken(t),
          'expired-callback': () => onToken(null),
          'error-callback': () => onToken(null),
        })
      })
      .catch(() => onToken(null))
    return () => {
      cancelled = true
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current)
      widgetId.current = null
    }
  }, [siteKey, onToken])

  if (!siteKey) {
    return (
      <p role="alert" className="rounded-md border border-copper/40 bg-copper-deep px-3 py-2 text-[13px] text-copper">
        Spam protection is not configured on this site yet, so submissions are disabled. (Set VITE_TURNSTILE_SITE_KEY.)
      </p>
    )
  }
  return <div ref={host} className="min-h-[65px]" />
})
