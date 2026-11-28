import { Field, fieldProps } from '@/components/ui/Field'

export const REQUIRED_NOTE = '* Required fields. Please do not include passwords, personal data or access tokens in your report or attachments.'

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/
const GITHUB_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/

export function validateContact(email: string, github: string): Record<string, string> {
  const e: Record<string, string> = {}
  if (email.trim() && !EMAIL_RE.test(email.trim())) e.contactEmail = 'Enter a valid email address.'
  if (github.trim() && !GITHUB_RE.test(github.trim().replace(/^@/, ''))) e.githubUsername = 'Enter a valid GitHub username.'
  return e
}

interface ContactProps {
  idPrefix: string
  values: { contactEmail: string; githubUsername: string }
  errors: Record<string, string>
  disabled?: boolean
  onChange: (key: 'contactEmail' | 'githubUsername') => (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function ContactFields({ idPrefix, values, errors, disabled, onChange }: ContactProps) {
  return (
    <fieldset>
      <legend className="label">Contact (optional)</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${idPrefix}-email`} label="Email" error={errors.contactEmail}>
          <input {...fieldProps(`${idPrefix}-email`, errors.contactEmail)} type="email" className="input" maxLength={254} value={values.contactEmail} onChange={onChange('contactEmail')} placeholder="you@example.com" disabled={disabled} autoComplete="email" />
        </Field>
        <Field id={`${idPrefix}-github`} label="GitHub username" error={errors.githubUsername}>
          <input {...fieldProps(`${idPrefix}-github`, errors.githubUsername)} className="input" maxLength={40} value={values.githubUsername} onChange={onChange('githubUsername')} placeholder="octocat" disabled={disabled} autoComplete="off" />
        </Field>
      </div>
      <p className="mt-1.5 text-[13px] text-fg-faint">Only used if we need to ask a follow-up question. It is never shown publicly.</p>
    </fieldset>
  )
}

/** Invisible to people, tempting to bots. A filled value makes the server reject the request. */
export function HoneyPot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  )
}
