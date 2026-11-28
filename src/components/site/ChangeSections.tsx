import { Fragment } from 'react'
import { CHANGE_LABELS } from '@/lib/labels'
import type { ChangeSection, ChangeType } from '@/lib/types'

const TONE: Record<ChangeType, string> = {
  added: 'text-mint',
  changed: 'text-accent',
  fixed: 'text-[#8fb4ff]',
  removed: 'text-danger',
  known_issues: 'text-copper',
  custom: 'text-fg-dim',
}

/** Renders `code` spans inside plain-text list items. Never injects HTML. */
export function InlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('`') && p.endsWith('`') && p.length > 2 ? (
          <code key={i} className="rounded bg-ink-700 px-1.5 py-0.5 font-mono text-[0.88em] text-accent-strong">{p.slice(1, -1)}</code>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  )
}

export function ChangeSections({ sections }: { sections: ChangeSection[] }) {
  const visible = sections.filter((s) => s.items.some((i) => i.trim()))
  if (visible.length === 0) return null
  return (
    <div className="mt-7 space-y-5">
      {visible.map((s) => (
        <section key={s.id} className="grid gap-x-8 gap-y-1.5 sm:grid-cols-[7rem_minmax(0,1fr)]">
          <h4 className={`pt-0.5 text-[14px] font-semibold ${TONE[s.type]}`}>
            {s.type === 'custom' ? s.label?.trim() || 'Notes' : CHANGE_LABELS[s.type]}
          </h4>
          <ul className="space-y-2">
            {s.items.filter((i) => i.trim()).map((item, idx) => (
              <li key={idx} className="relative pl-4 text-[15.5px] leading-relaxed text-fg before:absolute before:left-0 before:text-fg-faint before:content-['•']">
                <InlineText text={item} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
