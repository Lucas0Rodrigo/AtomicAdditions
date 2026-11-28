import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States'
import { formatDate } from '@/lib/format'
import { BUG_STATUS_LABELS, SUGGESTION_STATUS_LABELS } from '@/lib/labels'
import { navigate } from '@/lib/router'
import { errorMessage } from '@/lib/supabase'
import type { BugReport, SubmissionKind, Suggestion } from '@/lib/types'
import { fetchVersionFilters, listSubmissions } from '@/services/admin'
import { PageTitle } from './AdminShell'

const PAGE_SIZE = 15

export function SubmissionList({ kind }: { kind: SubmissionKind }) {
  const isBug = kind === 'bug'
  const base = isBug ? '#/admin/reports' : '#/admin/suggestions'
  const labels: Record<string, string> = isBug ? BUG_STATUS_LABELS : SUGGESTION_STATUS_LABELS

  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [status, setStatus] = useState('')
  const [minecraft, setMinecraft] = useState('')
  const [mod, setMod] = useState('')
  const [ascending, setAscending] = useState(false)
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<(BugReport | Suggestion)[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [versions, setVersions] = useState<{ minecraft: string[]; mod: string[] }>({ minecraft: [], mod: [] })

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => { if (isBug) fetchVersionFilters().then(setVersions).catch(() => undefined) }, [isBug])

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    listSubmissions(kind, { page, pageSize: PAGE_SIZE, search: debounced, status, minecraft, mod, ascending })
      .then((r) => { setRows(r.rows); setTotal(r.total) })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [kind, page, debounced, status, minecraft, mod, ascending])
  useEffect(load, [load])

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const filtered = Boolean(debounced || status || minecraft || mod)
  const reset = (fn: () => void) => () => { fn(); setPage(1) }

  return (
    <>
      <PageTitle title={isBug ? 'Bug reports' : 'Suggestions'} subtitle={`${total} ${total === 1 ? 'entry' : 'entries'}${filtered ? ' match the filters' : ''}.`} />

      <div className="mb-5 flex flex-wrap items-end gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <label htmlFor="sub-search" className="label">Search</label>
          <Search className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 text-fg-faint" aria-hidden />
          <input id="sub-search" className="input pl-9" placeholder="Title or ID, e.g. AA-2026-0001" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div>
          <label htmlFor="sub-status" className="label">Status</label>
          <select id="sub-status" className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
            <option value="">All statuses</option>
            {Object.entries(labels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        {isBug && (
          <>
            <div>
              <label htmlFor="sub-mc" className="label">Minecraft</label>
              <select id="sub-mc" className="input" value={minecraft} onChange={(e) => { setMinecraft(e.target.value); setPage(1) }}>
                <option value="">All</option>
                {versions.minecraft.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="sub-mod" className="label">Mod version</label>
              <select id="sub-mod" className="input" value={mod} onChange={(e) => { setMod(e.target.value); setPage(1) }}>
                <option value="">All</option>
                {versions.mod.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </>
        )}
        <div>
          <label htmlFor="sub-sort" className="label">Sort</label>
          <select id="sub-sort" className="input" value={ascending ? 'asc' : 'desc'} onChange={(e) => { setAscending(e.target.value === 'asc'); setPage(1) }}>
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </div>
        {filtered && <Button variant="ghost" onClick={reset(() => { setSearch(''); setDebounced(''); setStatus(''); setMinecraft(''); setMod('') })}>Clear filters</Button>}
      </div>

      {error && <ErrorState title="Could not load the list" action={<Button small onClick={load}>Try again</Button>}>{error}</ErrorState>}
      {loading && !error && <Spinner label="Loading" />}

      {!loading && !error && rows.length === 0 && (
        <EmptyState title={filtered ? 'Nothing matches those filters' : isBug ? 'No bug reports yet' : 'No suggestions yet'}>
          {filtered ? 'Try a different search or clear the filters.' : 'Submissions from the public site will appear here.'}
        </EmptyState>
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="table-aa">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                {isBug ? <><th>Minecraft</th><th>Mod</th><th>Loader</th></> : <th>Category</th>}
                <th>Submitted</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const href = `${base}/${r.id}`
                const bug = r as BugReport
                return (
                  <tr key={r.id} onClick={() => navigate(href)} className="cursor-pointer">
                    <td className="whitespace-nowrap font-mono text-[13px]">
                      <a href={href} onClick={(e) => e.stopPropagation()} className="text-accent hover:underline">{r.public_reference}</a>
                    </td>
                    <td className="max-w-[22rem] truncate">{r.title}</td>
                    {isBug ? (
                      <>
                        <td>{bug.minecraft_version}</td>
                        <td>{bug.mod_version}</td>
                        <td>{bug.mod_loader === 'Other' && bug.other_loader ? bug.other_loader : bug.mod_loader}</td>
                      </>
                    ) : (
                      <td>{(r as Suggestion).category}</td>
                    )}
                    <td className="whitespace-nowrap text-fg-dim">{formatDate(r.created_at)}</td>
                    <td><StatusBadge status={r.status} label={labels[r.status] ?? r.status} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-[13px] text-fg-faint">Page {page} of {pages}</p>
          <div className="flex gap-2">
            <Button small icon={<ChevronLeft className="h-4 w-4" />} disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button small disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </>
  )
}
