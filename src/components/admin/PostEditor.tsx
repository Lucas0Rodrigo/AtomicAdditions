import { useEffect, useRef, useState } from 'react'
import { Archive, ArrowLeft, Eye, EyeOff, ImagePlus, Save, Send, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Badge'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { Field, fieldProps } from '@/components/ui/Field'
import { ErrorState, Spinner } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { ChangelogEntry } from '@/components/site/ChangelogEntry'
import { fromLocalInput, slugify, toLocalInput } from '@/lib/format'
import { CATEGORY_LABELS, PUBLICATION_LABELS } from '@/lib/labels'
import { navigate } from '@/lib/router'
import { errorMessage } from '@/lib/supabase'
import type { ChangeSection, ChangelogPost, PostCategory, PublicationStatus } from '@/lib/types'
import { createPost, deletePost, getPost, updatePost, uploadMedia, type PostInput } from '@/services/admin'
import { PageTitle } from './AdminShell'
import { RichTextEditor } from './RichTextEditor'
import { StructuredChangesEditor } from './StructuredChangesEditor'

interface FormState {
  title: string; slug: string; excerpt: string; category: PostCategory
  mod_version: string; minecraft_version: string; mod_loader: string
  cover_image: string; cover_caption: string; video_url: string; technical_note: string
  publication_status: PublicationStatus; published_at: string
}

const blank: FormState = {
  title: '', slug: '', excerpt: '', category: 'release', mod_version: '', minecraft_version: '', mod_loader: '',
  cover_image: '', cover_caption: '', video_url: '', technical_note: '', publication_status: 'draft', published_at: '',
}

const nz = (v: string) => (v.trim() ? v.trim() : null)

export function PostEditor({ id }: { id: string }) {
  const isNew = id === 'new'
  const toast = useToast()
  const coverInput = useRef<HTMLInputElement>(null)

  const [post, setPost] = useState<ChangelogPost | null>(null)
  const [form, setForm] = useState<FormState>(blank)
  const [content, setContent] = useState('')
  const [sections, setSections] = useState<ChangeSection[]>([])
  const [loading, setLoading] = useState(!isNew)
  const [loadError, setLoadError] = useState('')
  const [tab, setTab] = useState<'edit' | 'preview'>('edit')
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editorKey, setEditorKey] = useState(0)

  function hydrate(p: ChangelogPost) {
    setPost(p)
    setForm({
      title: p.title, slug: p.slug, excerpt: p.excerpt, category: p.category,
      mod_version: p.mod_version ?? '', minecraft_version: p.minecraft_version ?? '', mod_loader: p.mod_loader ?? '',
      cover_image: p.cover_image ?? '', cover_caption: p.cover_caption ?? '', video_url: p.video_url ?? '', technical_note: p.technical_note ?? '',
      publication_status: p.publication_status, published_at: toLocalInput(p.published_at),
    })
    setContent(p.content)
    setSections(Array.isArray(p.structured_changes) ? p.structured_changes : [])
  }

  useEffect(() => {
    if (isNew) { setPost(null); setForm(blank); setContent(''); setSections([]); setLoading(false); setEditorKey((k) => k + 1); return }
    setLoading(true)
    getPost(id)
      .then((p) => { if (!p) setLoadError('This post no longer exists.'); else { hydrate(p); setEditorKey((k) => k + 1) } })
      .catch((e) => setLoadError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [id, isNew])

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => {
      const next = { ...f, [k]: v }
      if (!slugTouched && (k === 'title' || k === 'mod_version')) {
        next.slug = slugify(next.mod_version ? `${next.title}` : next.title)
      }
      return next
    })
    setErrors((e) => { const { [k]: _d, ...rest } = e; return rest })
  }

  function validate(): Record<string, string> {
    const e: Record<string, string> = {}
    if (form.title.trim().length < 3) e.title = 'Give the post a title (3+ characters).'
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)) e.slug = 'Use lowercase letters, numbers and single hyphens.'
    if (form.video_url.trim() && !/^https:\/\//i.test(form.video_url.trim())) e.video_url = 'Video links must start with https://'
    if (form.cover_image.trim() && /^[a-z][a-z0-9+.-]*:/i.test(form.cover_image.trim()) && !/^https?:\/\//i.test(form.cover_image.trim())) e.cover_image = 'Use an https:// address or a path inside the site.'
    return e
  }

  function build(status: PublicationStatus): PostInput {
    let published_at = fromLocalInput(form.published_at)
    if (status === 'published' && !published_at) published_at = new Date().toISOString()
    return {
      slug: form.slug, title: form.title.trim(), excerpt: form.excerpt.trim(), content,
      category: form.category,
      mod_version: nz(form.mod_version), minecraft_version: nz(form.minecraft_version), mod_loader: nz(form.mod_loader),
      cover_image: nz(form.cover_image), cover_caption: nz(form.cover_caption), video_url: nz(form.video_url), technical_note: nz(form.technical_note),
      structured_changes: sections
        .map((s) => ({ ...s, items: s.items.map((i) => i.trim()).filter(Boolean), label: s.type === 'custom' ? s.label?.trim() : undefined }))
        .filter((s) => s.items.length > 0),
      publication_status: status,
      published_at,
    }
  }

  async function persist(status: PublicationStatus, message: string) {
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) { toast.error('Fix the highlighted fields first.'); setTab('edit'); return }
    setSaving(status + message)
    try {
      const input = build(status)
      const saved = post ? await updatePost(post.id, input) : await createPost(input)
      hydrate(saved)
      toast.success(message)
      if (!post) navigate(`#/admin/changelog/${saved.id}`)
    } catch (e) {
      const msg = errorMessage(e)
      if (msg.includes('duplicate key') || msg.includes('changelog_posts_slug_key')) {
        setErrors({ slug: 'Another post already uses this slug.' })
        toast.error('That slug is already taken. Choose a different one.')
      } else toast.error(`Could not save: ${msg}`)
    } finally {
      setSaving(null)
    }
  }

  async function onCover(file: File | undefined) {
    if (!file) return
    setUploadingCover(true)
    try {
      set('cover_image', await uploadMedia(file))
      toast.success('Cover image uploaded.')
    } catch (e) {
      toast.error(`Upload failed: ${errorMessage(e)}`)
    } finally {
      setUploadingCover(false)
      if (coverInput.current) coverInput.current.value = ''
    }
  }

  async function remove() {
    if (!post) return
    setSaving('delete')
    try {
      await deletePost(post.id)
      toast.success('Post deleted.')
      navigate('#/admin/changelog')
    } catch (e) {
      toast.error(`Could not delete: ${errorMessage(e)}`)
      setSaving(null)
      setConfirmDelete(false)
    }
  }

  if (loading) return <Spinner label="Loading post" />
  if (loadError) return <ErrorState title="Could not open this post" action={<Button small onClick={() => navigate('#/admin/changelog')}>Back to the list</Button>}>{loadError}</ErrorState>

  const status = post?.publication_status ?? 'draft'
  const busy = saving !== null

  const previewPost: ChangelogPost = {
    id: post?.id ?? 'preview', created_at: post?.created_at ?? new Date().toISOString(), updated_at: new Date().toISOString(),
    ...build(form.publication_status), slug: form.slug || 'preview',
    published_at: fromLocalInput(form.published_at) ?? post?.published_at ?? new Date().toISOString(),
  }

  return (
    <>
      <a href="#/admin/changelog" onClick={(e) => { e.preventDefault(); navigate('#/admin/changelog') }} className="mb-5 inline-flex items-center gap-1.5 text-[14px] text-fg-dim hover:text-fg">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All posts
      </a>

      <PageTitle
        title={isNew ? 'New post' : 'Edit post'}
        subtitle={post ? undefined : 'Drafts stay private until you publish them.'}
        actions={
          <>
            {post && <StatusBadge status={status} label={PUBLICATION_LABELS[status]} />}
            <div className="flex rounded-md border border-line-strong p-0.5" role="tablist" aria-label="Editor view">
              {(['edit', 'preview'] as const).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded px-3 py-1.5 text-[14px] ${tab === t ? 'bg-ink-700 text-fg' : 'text-fg-dim hover:text-fg'}`}>
                  {t === 'edit' ? 'Edit' : 'Preview'}
                </button>
              ))}
            </div>
          </>
        }
      />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {/* the editor stays mounted while previewing so nothing typed is lost */}
          <div className={tab === 'edit' ? 'space-y-6' : 'hidden'}>
            <Field id="pe-title" label="Title" required error={errors.title}>
              <input {...fieldProps('pe-title', errors.title, false, true)} className="input text-lg" maxLength={160} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Atomic Additions 1.2.0 — A short, descriptive subtitle" />
            </Field>
            <Field id="pe-excerpt" label="Short description" hint="Shown under the title in the feed. Up to 600 characters.">
              <textarea {...fieldProps('pe-excerpt', undefined, true)} className="input" rows={3} maxLength={600} value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)} />
            </Field>

            <div>
              <h2 className="label">Release notes</h2>
              <p className="mb-3 text-[13px] text-fg-faint">Optional structured sections. A development article does not need any.</p>
              <StructuredChangesEditor sections={sections} onChange={setSections} />
            </div>

            <Field id="pe-note" label="Technical note" hint="A highlighted box under the notes, for requirements or warnings.">
              <textarea {...fieldProps('pe-note', undefined, true)} className="input" rows={3} maxLength={1000} value={form.technical_note} onChange={(e) => set('technical_note', e.target.value)} />
            </Field>

            <div>
              <h2 className="label">Article content</h2>
              <p className="mb-2 text-[13px] text-fg-faint">Shown when readers choose “Read full article”.</p>
              <RichTextEditor key={editorKey} initialHtml={content} onChange={setContent} />
            </div>
          </div>

          {tab === 'preview' && (
            <div>
              <p className="mb-4 rounded-md border border-line bg-ink-900 px-4 py-2.5 text-[13.5px] text-fg-dim">This is how the post will look on the public changelog.</p>
              <div className="rounded-lg border border-line bg-ink-950 p-5 sm:p-8">
                <ChangelogEntry post={previewPost} latest={Boolean(previewPost.mod_version)} expanded onToggle={() => undefined} onOpen={() => undefined} preview />
              </div>
            </div>
          )}
        </div>

        <aside className="h-fit space-y-5 rounded-lg border border-line-strong bg-ink-900 p-5 xl:sticky xl:top-8">
          <div className="space-y-2">
            {status !== 'published' ? (
              <>
                <Button variant="primary" className="w-full" icon={<Send className="h-4 w-4" />} loading={saving === 'publishedPublished. It is now live on the site.'} disabled={busy} onClick={() => void persist('published', 'Published. It is now live on the site.')}>Publish</Button>
                <Button className="w-full" icon={<Save className="h-4 w-4" />} loading={saving === 'draftDraft saved.'} disabled={busy} onClick={() => void persist('draft', 'Draft saved.')}>Save draft</Button>
              </>
            ) : (
              <>
                <Button variant="primary" className="w-full" icon={<Save className="h-4 w-4" />} loading={saving === 'publishedChanges saved and live.'} disabled={busy} onClick={() => void persist('published', 'Changes saved and live.')}>Save changes</Button>
                <Button className="w-full" icon={<EyeOff className="h-4 w-4" />} loading={saving === 'draftUnpublished. The post is back to draft.'} disabled={busy} onClick={() => void persist('draft', 'Unpublished. The post is back to draft.')}>Unpublish</Button>
              </>
            )}
            {post && status !== 'archived' && (
              <Button variant="ghost" className="w-full" icon={<Archive className="h-4 w-4" />} loading={saving === 'archivedArchived.'} disabled={busy} onClick={() => void persist('archived', 'Archived.')}>Archive</Button>
            )}
            {post && status === 'archived' && (
              <Button variant="ghost" className="w-full" icon={<Eye className="h-4 w-4" />} disabled={busy} onClick={() => void persist('draft', 'Restored as a draft.')}>Restore as draft</Button>
            )}
          </div>

          <Field id="pe-slug" label="Link name (slug)" error={errors.slug} hint={`Direct link: #/changelog/${form.slug || '…'}`}>
            <input {...fieldProps('pe-slug', errors.slug, true)} className="input font-mono text-[14px]" maxLength={120} value={form.slug} onChange={(e) => { setSlugTouched(true); set('slug', e.target.value.toLowerCase()) }} />
          </Field>

          <Field id="pe-date" label="Publication date" hint="Leave empty to use the moment you publish. A future date keeps it hidden until then.">
            <input {...fieldProps('pe-date', undefined, true)} type="datetime-local" className="input" value={form.published_at} onChange={(e) => set('published_at', e.target.value)} />
          </Field>

          <Field id="pe-cat" label="Category">
            <select {...fieldProps('pe-cat')} className="input" value={form.category} onChange={(e) => set('category', e.target.value as PostCategory)}>
              {(Object.keys(CATEGORY_LABELS) as PostCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
            </select>
          </Field>

          <Field id="pe-ver" label="Mod version" hint="Leave empty for articles without a release.">
            <input {...fieldProps('pe-ver', undefined, true)} className="input" maxLength={40} value={form.mod_version} onChange={(e) => set('mod_version', e.target.value)} placeholder="1.2.0" />
          </Field>
          <Field id="pe-mc" label="Minecraft version" hint="Separate several with commas.">
            <input {...fieldProps('pe-mc', undefined, true)} className="input" maxLength={80} value={form.minecraft_version} onChange={(e) => set('minecraft_version', e.target.value)} placeholder="1.21.1, 1.20.1" />
          </Field>
          <Field id="pe-loader" label="Mod loader" hint="Separate several with commas.">
            <input {...fieldProps('pe-loader', undefined, true)} className="input" maxLength={80} value={form.mod_loader} onChange={(e) => set('mod_loader', e.target.value)} placeholder="NeoForge, Forge" />
          </Field>

          <Field id="pe-cover" label="Cover image" error={errors.cover_image} hint="Paste an address or upload an image (up to 5 MB).">
            <input {...fieldProps('pe-cover', errors.cover_image, true)} className="input" value={form.cover_image} onChange={(e) => set('cover_image', e.target.value)} placeholder="https://…" />
          </Field>
          <div className="-mt-2 flex items-center gap-3">
            <Button small icon={<ImagePlus className="h-4 w-4" />} loading={uploadingCover} onClick={() => coverInput.current?.click()}>Upload image</Button>
            {form.cover_image && <Button small variant="ghost" onClick={() => set('cover_image', '')}>Remove</Button>}
            <input ref={coverInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" tabIndex={-1} onChange={(e) => void onCover(e.target.files?.[0])} />
          </div>
          <Field id="pe-caption" label="Cover caption">
            <input {...fieldProps('pe-caption')} className="input" maxLength={200} value={form.cover_caption} onChange={(e) => set('cover_caption', e.target.value)} />
          </Field>

          <Field id="pe-video" label="Video link" error={errors.video_url} hint="YouTube, Vimeo or a direct .mp4 / .webm file.">
            <input {...fieldProps('pe-video', errors.video_url, true)} className="input" value={form.video_url} onChange={(e) => set('video_url', e.target.value)} placeholder="https://…" />
          </Field>

          {post && (
            <div className="border-t border-line pt-4">
              <Button variant="danger" className="w-full" icon={<Trash2 className="h-4 w-4" />} disabled={busy} onClick={() => setConfirmDelete(true)}>Delete post</Button>
            </div>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this post?"
        message={<>“{post?.title}” will be removed permanently{status === 'published' ? ' and disappear from the public site' : ''}. Archiving keeps a copy if you may need it again.</>}
        confirmLabel="Delete permanently"
        busy={saving === 'delete'}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  )
}
