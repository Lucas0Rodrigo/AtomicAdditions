import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, fieldProps } from '@/components/ui/Field'
import { siteConfig } from '@/config/site'
import { navigate } from '@/lib/router'
import { signIn } from '@/services/admin'

export function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await signIn(email.trim(), password)
    } catch {
      // deliberately generic: do not reveal whether the account exists
      setError('Those credentials did not work. Check the email and password and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <img src={siteConfig.logoNav} alt="Atomic Additions" className="mx-auto h-12 w-auto" />
        <h1 className="mt-8 text-center font-display text-4xl font-semibold">Admin sign in</h1>
        <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-4 rounded-xl border border-line-strong bg-ink-800 p-6">
          <Field id="login-email" label="Email">
            <input {...fieldProps('login-email')} type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus />
          </Field>
          <Field id="login-password" label="Password">
            <input {...fieldProps('login-password')} type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button type="submit" variant="primary" className="w-full" loading={busy}>Sign in</Button>
        </form>
        <p className="mt-5 text-center text-[13px] text-fg-faint">
          Accounts are created by the project owner in Supabase.{' '}
          <a href="#/" onClick={(e) => { e.preventDefault(); navigate('#/') }} className="text-fg-dim underline">Back to the site</a>
        </p>
      </div>
    </div>
  )
}
