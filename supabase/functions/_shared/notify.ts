// Optional e-mail notification through Resend. It never throws: a failing
// provider must not prevent the report from being saved.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

export async function notifyAdmin(opts: { kind: 'bug' | 'suggestion'; reference: string; title: string; summary: string }): Promise<void> {
  try {
    const key = Deno.env.get('RESEND_API_KEY')
    const to = Deno.env.get('NOTIFY_EMAIL_TO')
    const from = Deno.env.get('NOTIFY_EMAIL_FROM')
    if (!key || !to || !from) return // notifications are optional

    const site = (Deno.env.get('SITE_URL') ?? '').replace(/\/+$/, '')
    const path = opts.kind === 'bug' ? 'reports' : 'suggestions'
    const label = opts.kind === 'bug' ? 'bug report' : 'suggestion'
    const link = site ? `${site}/#/admin/${path}` : ''

    const html = `<p>New ${label} <strong>${esc(opts.reference)}</strong></p>
<p><strong>${esc(opts.title)}</strong></p>
<p style="white-space:pre-wrap">${esc(opts.summary.slice(0, 600))}</p>
${link ? `<p><a href="${esc(link)}">Open the admin panel</a></p>` : ''}`

    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 6000)
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: to.split(',').map((s) => s.trim()).filter(Boolean), subject: `[Atomic Additions] ${opts.reference}: ${opts.title}`.slice(0, 200), html }),
    })
    clearTimeout(timer)
    if (!res.ok) console.error('notify: provider responded', res.status)
  } catch (err) {
    console.error('notify: failed', err instanceof Error ? err.message : err)
  }
}
