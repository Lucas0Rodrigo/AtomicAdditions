import type { ReactNode } from 'react'

interface Props {
  id: string
  label: string
  required?: boolean
  hint?: ReactNode
  error?: string
  children: ReactNode
}

/** Label + control + hint/error wiring. Children receive aria props from the caller via fieldProps(). */
export function Field({ id, label, required, hint, error, children }: Props) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required && <span className="ml-0.5 text-accent" aria-hidden> *</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-[13px] leading-snug text-fg-faint">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-[13px] text-danger">{error}</p>}
    </div>
  )
}

export function fieldProps(id: string, error?: string, hasHint?: boolean, required?: boolean) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-required': required || undefined,
    'aria-describedby': error ? `${id}-error` : hasHint ? `${id}-hint` : undefined,
  } as const
}
