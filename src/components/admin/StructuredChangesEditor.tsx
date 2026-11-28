import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { uid } from '@/lib/format'
import { CHANGE_LABELS } from '@/lib/labels'
import type { ChangeSection, ChangeType } from '@/lib/types'

interface Props {
  sections: ChangeSection[]
  onChange: (sections: ChangeSection[]) => void
}

const TYPES = Object.keys(CHANGE_LABELS) as ChangeType[]

/** Optional release-note sections. One list item per line; inline `code` is supported. */
export function StructuredChangesEditor({ sections, onChange }: Props) {
  const patch = (id: string, change: Partial<ChangeSection>) => onChange(sections.map((s) => (s.id === id ? { ...s, ...change } : s)))
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= sections.length) return
    const next = [...sections]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const add = (type: ChangeType) => onChange([...sections, { id: uid(), type, label: type === 'custom' ? '' : undefined, items: [] }])
  const btn = 'rounded p-1.5 text-fg-faint hover:bg-ink-700 hover:text-fg disabled:opacity-30'

  return (
    <div className="space-y-3">
      {sections.length === 0 && <p className="text-sm text-fg-dim">No sections yet. Add only the ones this post needs.</p>}

      {sections.map((s, i) => (
        <div key={s.id} className="rounded-md border border-line-strong bg-ink-950 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`sec-type-${s.id}`}>Section type</label>
            <select id={`sec-type-${s.id}`} className="input w-auto py-1.5" value={s.type} onChange={(e) => patch(s.id, { type: e.target.value as ChangeType })}>
              {TYPES.map((t) => <option key={t} value={t}>{CHANGE_LABELS[t]}</option>)}
            </select>
            {s.type === 'custom' && (
              <>
                <label className="sr-only" htmlFor={`sec-label-${s.id}`}>Section title</label>
                <input id={`sec-label-${s.id}`} className="input w-48 py-1.5" placeholder="Title, e.g. Exploring" maxLength={40} value={s.label ?? ''} onChange={(e) => patch(s.id, { label: e.target.value })} />
              </>
            )}
            <div className="ml-auto flex">
              <button type="button" className={btn} onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move section up"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" className={btn} onClick={() => move(i, 1)} disabled={i === sections.length - 1} aria-label="Move section down"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" className={btn} onClick={() => onChange(sections.filter((x) => x.id !== s.id))} aria-label="Remove section"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <label className="sr-only" htmlFor={`sec-items-${s.id}`}>Items, one per line</label>
          <textarea
            id={`sec-items-${s.id}`}
            className="input mt-2 min-h-[6rem]"
            placeholder="One item per line"
            value={s.items.join('\n')}
            onChange={(e) => patch(s.id, { items: e.target.value.split('\n') })}
            onBlur={(e) => patch(s.id, { items: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })}
          />
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <Button key={t} small icon={<Plus className="h-3.5 w-3.5" />} onClick={() => add(t)}>{CHANGE_LABELS[t]}</Button>
        ))}
      </div>
    </div>
  )
}
