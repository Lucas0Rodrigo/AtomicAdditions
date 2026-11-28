import type { ReactNode } from 'react'
import { STATUS_TONE } from '@/lib/labels'

type Tone = 'neutral' | 'accent' | 'mint' | 'copper' | 'danger'

const TONES: Record<Tone, string> = {
  neutral: 'bg-ink-700 text-fg-dim',
  accent: 'bg-accent-deep text-accent',
  mint: 'bg-mint-deep text-mint',
  copper: 'bg-copper-deep text-copper',
  danger: 'bg-danger-deep text-danger',
}

export function Badge({ tone = 'neutral', children, mono }: { tone?: Tone; children: ReactNode; mono?: boolean }) {
  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${mono ? 'font-mono' : ''} ${TONES[tone]}`}>
      {children}
    </span>
  )
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{label}</Badge>
}
