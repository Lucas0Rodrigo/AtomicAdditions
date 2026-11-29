import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Download, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { Field, fieldProps } from '@/components/ui/Field'
import { ErrorState, Spinner } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { siteConfig } from '@/config/site'
import { formatBytes, formatDateTime } from '@/lib/format'
import { mailtoHref } from '@/lib/email'
import { BUG_STATUS_LABELS, SUGGESTION_STATUS_LABELS } from '@/lib/labels'
import { navigate } from '@/lib/router'
import { errorMessage } from '@/lib/supabase'
import type { Attachment, BugReport, SubmissionKind, Suggestion } from '@/lib/types'
import { deleteSubmission, getSubmission, signedDownloadUrl, updateSubmission } from '@/services/admin'

export function SubmissionDetail({ kind, id }: { kind: SubmissionKind; id: string }) {
  const isBug = kind === 'bug'
  const listHref = isBug ? '#/admin/reports' : '#/admin/suggestions'
  const labels: Record<string, string> = isBug ? BUG_STATUS_LABELS : SUGGESTION_STATUS_LABELS
  const toast = useToast()

  const [row, setRow] = useState<BugReport | Suggestion | null>(null)
  const [files, setFiles] = useState<Attachment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [downloading, setDownloading] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    getSubmission(kind, id)
      .then((r) => {
        if (!r) return setError('This item no longer exists.')
        setRow(r.row); setFiles(r.attachments); setStatus(r.row.status); setNotes(r.row.admin_notes)
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [kind, id])
  useEffect(load, [load])

  if (loading) return <Spinner label="Loading" />
  if (error || !row) return <ErrorState title="Could not open this item" action={<Button small onClick={() => navigate(listHref)}>Back to the list</Button>}>{error}</ErrorState>

  const dirty = status !== row.status || notes !== row.admin_notes
  const bug = row as BugReport
  const sug = row as Suggestion
  const emailLink = row.contact_email ? mailtoHref(row.contact_email) : null

  async function save() {
    setSaving(true)
    try {
      const updated = await updateSubmission(kind, id, { status, admin_notes: notes })
      setRow(updated)
      toast.success('Changes saved.')
    } catch (e) {
      toast.error(`Could not save: ${errorMessage(e)}`)
    } finally {
      setSaving(false)
    }
  }

  function startEdit() {
    setDraft(isBug
      ? { title: bug.title, minecraft_version: bug.minecraft_version, mod_version: bug.mod_version, description: bug.description }
      : { title: sug.title, category: sug.category, description: sug.description })
    setEditing(true)
  }

  async function saveEdit() {
    setSaving(true)
    try {
      const updated = await updateSubmission(kind, id, draft)
      setRow(updated)
      setEditing(false)
      toast.success('Details updated.')
    } catch (e) {
      toast.error(`Could not update: ${errorMessage(e)}`)
    } finally {
      setSaving(false)
    }
  }

  async function download(a: Attachment) {
    setDownloading(a.id)
    try {
      const url = await signedDownloadUrl(kind, a)
      const link = document.createElement('a')
      link.href = url
      link.rel = 'noopener'
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (e) {
      toast.error(`Could not create a download link: ${errorMessage(e)}`)
    } finally {
      setDownloading(null)
    }
  }

  async function remove() {
    setDeleting(true)
    try {
      await deleteSubmission(kind, id, files)
      toast.success(`${row!.public_reference} was deleted.`)
      navigate(listHref)
    } catch (e) {
      toast.error(`Could not delete: ${errorMessage(e)}`)
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  const dt = 'text-[13px] text-fg-faint'
  const dd = 'mt-0.5 text-[15px]'

  return (
    <>
      <a href={listHref} onClick={(e) => { e.preventDefault(); navigate(listHref) }} className="mb-5 inline-flex items-center gap-1.5 text-[14px] text-fg-dim hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {isBug ? 'All bug reports' : 'All suggestions'}
      </a>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[14px] text-accent">{row.public_reference}</p>
          <h1 className="mt-1 text-balance font-display text-4xl font-semibold leading-tight">{row.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-3 text-[14px] text-fg-dim">
            <StatusBadge status={row.status} label={labels[row.status] ?? row.status} />
            Submitted {formatDateTime(row.created_at)}
          </p>
        </div>
        <div className="flex gap-2">
          {!editing && <Button icon={<Pencil className="h-4 w-4" />} onClick={startEdit}>Edit details</Button>}
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)}>Delete</Button>
        </div>
      </div>

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-8">
          {editing ? (
            <section className="space-y-4 rounded-lg border border-line-strong bg-ink-900 p-5">
              <Field id="ed-title" label="Title"><input {...fieldProps('ed-title')} className="input" value={draft.title} maxLength={140} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
              {isBug ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="ed-mc" label="Minecraft version"><input {...fieldProps('ed-mc')} className="input" value={draft.minecraft_version} onChange={(e) => setDraft({ ...draft, minecraft_version: e.target.value })} /></Field>
                  <Field id="ed-mod" label="Mod version"><input {...fieldProps('ed-mod')} className="input" value={draft.mod_version} onChange={(e) => setDraft({ ...draft, mod_version: e.target.value })} /></Field>
                </div>
              ) : (
                <Field id="ed-cat" label="Category">
                  <select {...fieldProps('ed-cat')} className="input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                    {siteConfig.suggestionCategories.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
              )}
              <Field id="ed-desc" label="Description"><textarea {...fieldProps('ed-desc')} className="input" rows={8} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
              <div className="flex gap-2">
                <Button variant="primary" loading={saving} onClick={() => void saveEdit()}>Save details</Button>
                <Button variant="ghost" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
              </div>
            </section>
          ) : (
            <>
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
                {isBug ? (
                  <>
                    <div><dt className={dt}>Minecraft version</dt><dd className={dd}>{bug.minecraft_version}</dd></div>
                    <div><dt className={dt}>Mod version</dt><dd className={dd}>{bug.mod_version}</dd></div>
                    <div><dt className={dt}>Mod loader</dt><dd className={dd}>{bug.mod_loader === 'Other' && bug.other_loader ? `Other (${bug.other_loader})` : bug.mod_loader}</dd></div>
                  </>
                ) : (
                  <div><dt className={dt}>Category</dt><dd className={dd}>{sug.category}</dd></div>
                )}
                <div><dt className={dt}>Email</dt><dd className={dd}>{row.contact_email ? emailLink ? <a className="text-accent hover:underline" href={emailLink}>{row.contact_email}</a> : <span>{row.contact_email}</span> : <span className="text-fg-faint">Not provided</span>}</dd></div>
                <div><dt className={dt}>GitHub</dt><dd className={dd}>{row.github_username ? <a className="text-accent hover:underline" href={`https://github.com/${row.github_username}`} target="_blank" rel="noopener noreferrer">@{row.github_username}</a> : <span className="text-fg-faint">Not provided</span>}</dd></div>
              </dl>

              <section>
                <h2 className="mb-2 font-display text-2xl font-semibold">{isBug ? 'What happened' : 'The idea'}</h2>
                {/* plain text with preserved line breaks: React escapes it, so user input can never run as HTML */}
                <p className="max-w-3xl whitespace-pre-wrap break-words text-[15.5px] leading-relaxed text-fg-dim">{row.description}</p>
              </section>

              {isBug && (
                <section>
                  <h2 className="mb-2 font-display text-2xl font-semibold">Steps to reproduce</h2>
                  <ol className="max-w-3xl list-decimal space-y-1.5 pl-5 text-[15.5px] text-fg-dim marker:text-fg-faint">
                    {bug.reproduction_steps.map((s, i) => <li key={i} className="break-words">{s}</li>)}
                  </ol>
                </section>
              )}
            </>
          )}

          <section>
            <h2 className="mb-2 font-display text-2xl font-semibold">Attachments</h2>
            {files.length === 0 ? (
              <p className="text-sm text-fg-dim">No files were attached.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {files.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px]" title={a.original_filename}>{a.original_filename}</p>
                      <p className="text-[13px] text-fg-faint">{a.mime_type}, {formatBytes(a.file_size)}</p>
                    </div>
                    <Button small icon={<Download className="h-4 w-4" />} loading={downloading === a.id} onClick={() => void download(a)}>Download</Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[13px] text-fg-faint">Downloads use a link that expires after 60 seconds. Uploaded files are never opened or executed by the site.</p>
          </section>
        </div>

        <aside className="h-fit space-y-5 rounded-lg border border-line-strong bg-ink-900 p-5 xl:sticky xl:top-8">
          <Field id="status" label="Status">
            <select {...fieldProps('status')} className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(labels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field id="notes" label="Private notes" hint="Only administrators can see these. They are never exposed publicly.">
            <textarea {...fieldProps('notes', undefined, true)} className="input" rows={8} maxLength={10000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <Button variant="primary" className="w-full" loading={saving} disabled={!dirty} onClick={() => void save()}>Save changes</Button>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${row.public_reference}?`}
        message={<>This permanently removes the {isBug ? 'report' : 'suggestion'}{files.length ? ` and its ${files.length} attached ${files.length === 1 ? 'file' : 'files'}` : ''}. It cannot be undone.</>}
        confirmLabel="Delete permanently"
        busy={deleting}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  )
}
