import { useCallback, useEffect, useState } from 'react'
import { Archive, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { formatDate } from '@/lib/format'
import { CATEGORY_LABELS, PUBLICATION_LABELS } from '@/lib/labels'
import { navigate } from '@/lib/router'
import { errorMessage } from '@/lib/supabase'
import type { ChangelogPost, PublicationStatus } from '@/lib/types'
import { deletePost, listPosts, setPostStatus } from '@/services/admin'
import { PageTitle } from './AdminShell'

export function PostList() {
  const toast = useToast()
  const [posts, setPosts] = useState<ChangelogPost[]>([])
  const [filter, setFilter] = useState<'all' | PublicationStatus>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<ChangelogPost | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    listPosts().then(setPosts).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false))
  }, [])
  useEffect(load, [load])

  async function changeStatus(p: ChangelogPost, status: PublicationStatus) {
    setBusyId(p.id)
    try {
      const updated = await setPostStatus(p.id, status, status === 'published' ? p.published_at : undefined)
      setPosts((cur) => cur.map((x) => (x.id === p.id ? updated : x)))
      toast.success(status === 'published' ? 'Published. It is now live on the site.' : status === 'draft' ? 'Unpublished. The post is back to draft.' : 'Archived.')
    } catch (e) {
      toast.error(`Could not update the post: ${errorMessage(e)}`)
    } finally {
      setBusyId(null)
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    setBusyId(toDelete.id)
    try {
      await deletePost(toDelete.id)
      setPosts((cur) => cur.filter((x) => x.id !== toDelete.id))
      toast.success('Post deleted.')
      setToDelete(null)
    } catch (e) {
      toast.error(`Could not delete: ${errorMessage(e)}`)
    } finally {
      setBusyId(null)
    }
  }

  const shown = posts.filter((p) => filter === 'all' || p.publication_status === filter)
  const tabs: ('all' | PublicationStatus)[] = ['all', 'published', 'draft', 'archived']

  return (
    <>
      <PageTitle
        title="Changelog"
        subtitle="Releases, development notes and announcements."
        actions={<Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => navigate('#/admin/changelog/new')}>New post</Button>}
      />

      <div className="mb-5 flex flex-wrap gap-1" role="tablist" aria-label="Filter by status">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={filter === t}
            onClick={() => setFilter(t)}
            className={`rounded-md px-3 py-1.5 text-[14px] transition-colors ${filter === t ? 'bg-accent-deep text-accent' : 'text-fg-dim hover:bg-ink-800 hover:text-fg'}`}
          >
            {t === 'all' ? 'All' : PUBLICATION_LABELS[t]}{' '}
            <span className="text-fg-faint">{t === 'all' ? posts.length : posts.filter((p) => p.publication_status === t).length}</span>
          </button>
        ))}
      </div>

      {error && <ErrorState title="Could not load posts" action={<Button small onClick={load}>Try again</Button>}>{error}</ErrorState>}
      {loading && !error && <Spinner label="Loading posts" />}

      {!loading && !error && shown.length === 0 && (
        <EmptyState title={posts.length === 0 ? 'No posts yet' : 'No posts with this status'} action={posts.length === 0 ? <Button variant="primary" onClick={() => navigate('#/admin/changelog/new')}>Write the first post</Button> : undefined}>
          {posts.length === 0 ? 'Create a release note or development update. It stays private until you publish it.' : 'Pick another tab to see the rest.'}
        </EmptyState>
      )}

      {!loading && !error && shown.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="table-aa">
            <thead>
              <tr><th>Title</th><th>Status</th><th>Category</th><th>Version</th><th>Date</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <td className="max-w-[22rem]">
                    <a href={`#/admin/changelog/${p.id}`} onClick={(e) => { e.preventDefault(); navigate(`#/admin/changelog/${p.id}`) }} className="line-clamp-2 font-medium hover:text-accent">{p.title}</a>
                  </td>
                  <td><StatusBadge status={p.publication_status} label={PUBLICATION_LABELS[p.publication_status]} /></td>
                  <td className="text-fg-dim">{CATEGORY_LABELS[p.category]}</td>
                  <td className="font-mono text-[13px] text-fg-dim">{p.mod_version ?? ''}</td>
                  <td className="whitespace-nowrap text-fg-dim">{formatDate(p.published_at ?? p.created_at)}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button small variant="ghost" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => navigate(`#/admin/changelog/${p.id}`)}>Edit</Button>
                      {p.publication_status === 'published' ? (
                        <Button small variant="ghost" icon={<EyeOff className="h-3.5 w-3.5" />} loading={busyId === p.id} onClick={() => void changeStatus(p, 'draft')}>Unpublish</Button>
                      ) : (
                        <Button small variant="ghost" icon={<Eye className="h-3.5 w-3.5" />} loading={busyId === p.id} onClick={() => void changeStatus(p, 'published')}>Publish</Button>
                      )}
                      {p.publication_status !== 'archived' && (
                        <Button small variant="ghost" icon={<Archive className="h-3.5 w-3.5" />} disabled={busyId === p.id} onClick={() => void changeStatus(p, 'archived')}>Archive</Button>
                      )}
                      <Button small variant="ghost" className="hover:text-danger" icon={<Trash2 className="h-3.5 w-3.5" />} disabled={busyId === p.id} onClick={() => setToDelete(p)} aria-label={`Delete ${p.title}`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this post?"
        message={<>“{toDelete?.title}” will be removed permanently{toDelete?.publication_status === 'published' ? ' and disappear from the public site' : ''}. Consider archiving it instead if you may need it later.</>}
        confirmLabel="Delete permanently"
        busy={busyId === toDelete?.id}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setToDelete(null)}
      />
    </>
  )
}
