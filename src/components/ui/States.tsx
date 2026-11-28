import type { ReactNode } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-fg-dim">
      <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden />
      {label}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong px-6 py-12 text-center">
      <p className="font-display text-2xl font-semibold">{title}</p>
      {children && <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-fg-dim">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', children, action }: { title?: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-danger/30 bg-danger-deep px-4 py-4">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
      <div className="text-sm">
        <p className="font-medium text-fg">{title}</p>
        {children && <p className="mt-1 leading-relaxed text-fg-dim">{children}</p>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  )
}
