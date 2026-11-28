import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ErrorState, Spinner } from '@/components/ui/States'
import { formatDateTime, formatDate } from '@/lib/format'
import { navigate } from '@/lib/router'
import { errorMessage } from '@/lib/supabase'
import { fetchDashboard, type DashboardData } from '@/services/admin'
import { PageTitle } from './AdminShell'

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <a href={href} onClick={(e) => { e.preventDefault(); navigate(href) }} className="block rounded-lg border border-line bg-ink-900 px-4 py-4 transition-colors hover:border-line-strong hover:bg-ink-800">
      <p className="font-display text-5xl font-semibold leading-none tabular-nums">{value}</p>
      <p className="mt-2 text-[14px] text-fg-dim">{label}</p>
    </a>
  )
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')

  const load = () => {
    setError('')
    fetchDashboard().then(setData).catch((e) => setError(errorMessage(e)))
  }
  useEffect(load, [])

  if (error) return <ErrorState title="Could not load the dashboard" action={<Button small onClick={load}>Try again</Button>}>{error}</ErrorState>
  if (!data) return <Spinner label="Loading dashboard" />

  const link = (kind: 'bug' | 'suggestion' | 'post', id: string) =>
    kind === 'bug' ? `#/admin/reports/${id}` : kind === 'suggestion' ? `#/admin/suggestions/${id}` : `#/admin/changelog/${id}`

  return (
    <>
      <PageTitle title="Dashboard" subtitle="Live numbers from the database." />

      <h2 className="mb-3 text-[15px] font-medium text-fg-dim">Bug reports</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Total" value={data.bugs.total} href="#/admin/reports" />
        <Stat label="New" value={data.bugs.received} href="#/admin/reports" />
        <Stat label="Under review" value={data.bugs.under_review} href="#/admin/reports" />
        <Stat label="Confirmed" value={data.bugs.confirmed} href="#/admin/reports" />
        <Stat label="Fixed" value={data.bugs.fixed} href="#/admin/reports" />
      </div>

      <h2 className="mb-3 mt-8 text-[15px] font-medium text-fg-dim">Suggestions</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Total" value={data.suggestions.total} href="#/admin/suggestions" />
        <Stat label="In development" value={data.suggestions.in_development} href="#/admin/suggestions" />
      </div>

      <div className="mt-10 grid gap-10 xl:grid-cols-2">
        <section>
          <h2 className="mb-3 font-display text-2xl font-semibold">Recent activity</h2>
          {data.activity.length === 0 ? (
            <p className="text-sm text-fg-dim">Nothing yet. New reports and edits will show up here.</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {data.activity.map((a) => (
                <li key={`${a.kind}-${a.id}`}>
                  <a href={link(a.kind, a.id)} onClick={(e) => { e.preventDefault(); navigate(link(a.kind, a.id)) }} className="flex items-baseline justify-between gap-4 py-3 hover:text-accent">
                    <span className="min-w-0">
                      <span className="block truncate text-[15px]">{a.label}</span>
                      <span className="text-[13px] text-fg-faint">{a.detail}</span>
                    </span>
                    <time className="shrink-0 text-[13px] text-fg-faint" dateTime={a.at}>{formatDateTime(a.at)}</time>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-display text-2xl font-semibold">Recently published</h2>
          {data.recentPosts.length === 0 ? (
            <p className="text-sm text-fg-dim">No published posts yet.</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {data.recentPosts.map((p) => (
                <li key={p.id}>
                  <a href={`#/admin/changelog/${p.id}`} onClick={(e) => { e.preventDefault(); navigate(`#/admin/changelog/${p.id}`) }} className="flex items-baseline justify-between gap-4 py-3 hover:text-accent">
                    <span className="truncate text-[15px]">{p.title}</span>
                    <span className="shrink-0 text-[13px] text-fg-faint">{p.mod_version ? `v${p.mod_version}, ` : ''}{formatDate(p.published_at)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
