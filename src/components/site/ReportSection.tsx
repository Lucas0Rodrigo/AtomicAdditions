import { useRef, useState } from 'react'
import { Bug, Lightbulb } from 'lucide-react'
import { BugReportForm } from './BugReportForm'
import { SuggestionForm } from './SuggestionForm'

const tabs = [
  { id: 'bug', label: 'Report a bug', Icon: Bug },
  { id: 'idea', label: 'Suggest an idea', Icon: Lightbulb },
] as const
type Mode = (typeof tabs)[number]['id']

export function ReportSection() {
  const [mode, setMode] = useState<Mode>('bug')
  const buttons = useRef<Record<Mode, HTMLButtonElement | null>>({ bug: null, idea: null })

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const next: Mode = mode === 'bug' ? 'idea' : 'bug'
    setMode(next)
    buttons.current[next]?.focus()
  }

  return (
    <section id="report" className="border-t border-line bg-ink-900 py-20 sm:py-28">
      <div className="mx-auto grid max-w-page items-start gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28">
          <h2 className="max-w-xl text-balance font-display text-5xl font-semibold leading-[1.02] sm:text-6xl">Help shape what comes next.</h2>
          <p className="mt-4 text-lg text-fg-dim">Found a bug or have an idea? This is where the next experiment begins.</p>

          <div role="tablist" aria-label="What would you like to send?" onKeyDown={onKeyDown} className="mt-8 inline-flex max-w-full flex-wrap gap-1 rounded-full border border-line-strong bg-ink-800 p-1">
            {tabs.map(({ id, label, Icon }) => {
              const selected = mode === id
              return (
                <button
                  key={id}
                  ref={(el) => { buttons.current[id] = el }}
                  type="button"
                  role="tab"
                  id={`report-tab-${id}`}
                  aria-selected={selected}
                  aria-controls="report-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setMode(id)}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-medium transition-colors ${selected ? 'bg-accent text-ink-950' : 'text-fg-dim hover:text-fg'}`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        <div role="tabpanel" id="report-panel" aria-labelledby={`report-tab-${mode}`}>
          {mode === 'bug' ? <BugReportForm /> : <SuggestionForm />}
        </div>
      </div>
    </section>
  )
}
