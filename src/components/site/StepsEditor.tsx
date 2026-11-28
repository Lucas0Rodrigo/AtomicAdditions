import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { uid } from '@/lib/format'

export interface Step { id: string; text: string }
export const newStep = (): Step => ({ id: uid(), text: '' })

const MAX_STEPS = 20
const PLACEHOLDERS = ['Open the machine interface', 'Describe the next step', 'Explain when the issue occurs']

interface Props {
  idPrefix: string
  steps: Step[]
  error?: string
  disabled?: boolean
  onChange: (steps: Step[]) => void
}

/** Dynamic numbered list: add, remove and reorder reproduction steps. */
export function StepsEditor({ idPrefix, steps, error, disabled, onChange }: Props) {
  const focusId = useRef<string | null>(null)
  useEffect(() => {
    if (focusId.current) {
      document.getElementById(`${idPrefix}-${focusId.current}`)?.focus()
      focusId.current = null
    }
  })

  const update = (id: string, text: string) => onChange(steps.map((s) => (s.id === id ? { ...s, text } : s)))
  const remove = (id: string) => steps.length > 1 && onChange(steps.filter((s) => s.id !== id))
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= steps.length) return
    const next = [...steps]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }
  const addAfter = (index: number) => {
    if (steps.length >= MAX_STEPS) return
    const step = newStep()
    focusId.current = step.id
    const next = [...steps]
    next.splice(index + 1, 0, step)
    onChange(next)
  }

  const iconBtn = 'rounded p-1.5 text-fg-faint transition-colors hover:bg-ink-700 hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-fg-faint'

  return (
    <fieldset aria-describedby={error ? `${idPrefix}-error` : undefined} disabled={disabled}>
      <legend className="label">Steps to reproduce <span className="text-accent" aria-hidden>*</span></legend>
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-right text-sm tabular-nums text-fg-faint" aria-hidden>{i + 1}.</span>
            <input
              id={`${idPrefix}-${s.id}`}
              type="text"
              value={s.text}
              maxLength={500}
              onChange={(e) => update(s.id, e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAfter(i) } }}
              placeholder={PLACEHOLDERS[i] ?? 'Describe the next step'}
              aria-label={`Step ${i + 1}`}
              aria-invalid={error && i === 0 && steps.every((x) => !x.text.trim()) ? true : undefined}
              className="input"
            />
            <div className="flex shrink-0">
              <button type="button" className={iconBtn} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move step ${i + 1} up`}><ArrowUp className="h-4 w-4" /></button>
              <button type="button" className={iconBtn} onClick={() => move(i, 1)} disabled={i === steps.length - 1} aria-label={`Move step ${i + 1} down`}><ArrowDown className="h-4 w-4" /></button>
              <button type="button" className={iconBtn} onClick={() => remove(s.id)} disabled={steps.length === 1} aria-label={`Remove step ${i + 1}`}><X className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => addAfter(steps.length - 1)}
        disabled={steps.length >= MAX_STEPS}
        className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-accent hover:text-accent-strong disabled:opacity-40"
      >
        <Plus className="h-4 w-4" aria-hidden /> Add a step
      </button>
      {error && <p id={`${idPrefix}-error`} role="alert" className="mt-1.5 text-[13px] text-danger">{error}</p>}
    </fieldset>
  )
}
