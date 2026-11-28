import { BugReportForm } from './BugReportForm'
import { SuggestionForm } from './SuggestionForm'

export function ReportSection() {
  return (
    <section id="report" className="border-t border-line bg-ink-900 py-20 sm:py-28">
      <div className="mx-auto max-w-page px-5 sm:px-8">
        <h2 className="max-w-3xl text-balance font-display text-5xl font-semibold leading-[1.02] sm:text-6xl">Help shape what comes next.</h2>
        <p className="mt-4 text-lg text-fg-dim">Found a bug or have an idea? This is where the next experiment begins.</p>
        <div className="mt-12 grid items-start gap-6 lg:grid-cols-2">
          <BugReportForm />
          <SuggestionForm />
        </div>
      </div>
    </section>
  )
}
