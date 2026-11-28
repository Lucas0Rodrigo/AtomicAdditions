import { requireSupabase } from '@/lib/supabase'
import type { Attachment, BugReport, ChangelogPost, PublicationStatus, SubmissionKind, Suggestion } from '@/lib/types'

const sb = () => requireSupabase()
const table = (kind: SubmissionKind) => (kind === 'bug' ? 'bug_reports' : 'suggestions')
const bucket = (kind: SubmissionKind) => (kind === 'bug' ? 'bug-attachments' : 'suggestion-attachments')

// ---------------------------------------------------------------- auth
export async function getSession() {
  const { data } = await sb().auth.getSession()
  return data.session
}
export function onAuthChange(cb: () => void) {
  const { data } = sb().auth.onAuthStateChange(() => cb())
  return () => data.subscription.unsubscribe()
}
export async function signIn(email: string, password: string) {
  const { error } = await sb().auth.signInWithPassword({ email, password })
  if (error) throw error
}
export const signOut = () => sb().auth.signOut()

/** Authorization is enforced by RLS: only administrators can read admin_profiles. */
export async function fetchAdminProfile(): Promise<{ display_name: string } | null> {
  const { data, error } = await sb().from('admin_profiles').select('display_name').maybeSingle()
  if (error) return null
  return data as { display_name: string } | null
}

// ---------------------------------------------------------------- dashboard
export interface DashboardData {
  bugs: { total: number; received: number; under_review: number; confirmed: number; fixed: number }
  suggestions: { total: number; in_development: number }
  recentPosts: Pick<ChangelogPost, 'id' | 'title' | 'slug' | 'published_at' | 'mod_version'>[]
  activity: { kind: 'bug' | 'suggestion' | 'post'; id: string; label: string; detail: string; at: string }[]
}

async function count(tableName: string, filter?: [string, string]): Promise<number> {
  let q = sb().from(tableName).select('*', { count: 'exact', head: true })
  if (filter) q = q.eq(filter[0], filter[1])
  const { count: n, error } = await q
  if (error) throw error
  return n ?? 0
}

export async function fetchDashboard(): Promise<DashboardData> {
  const [total, received, under_review, confirmed, fixed, sTotal, sDev] = await Promise.all([
    count('bug_reports'),
    count('bug_reports', ['status', 'received']),
    count('bug_reports', ['status', 'under_review']),
    count('bug_reports', ['status', 'confirmed']),
    count('bug_reports', ['status', 'fixed']),
    count('suggestions'),
    count('suggestions', ['status', 'in_development']),
  ])

  const [posts, recentBugs, recentSuggestions, recentEdits] = await Promise.all([
    sb().from('changelog_posts').select('id,title,slug,published_at,mod_version').eq('publication_status', 'published').order('published_at', { ascending: false }).limit(5),
    sb().from('bug_reports').select('id,public_reference,title,created_at').order('created_at', { ascending: false }).limit(6),
    sb().from('suggestions').select('id,public_reference,title,created_at').order('created_at', { ascending: false }).limit(6),
    sb().from('changelog_posts').select('id,title,publication_status,updated_at').order('updated_at', { ascending: false }).limit(6),
  ])

  const activity: DashboardData['activity'] = [
    ...(recentBugs.data ?? []).map((r) => ({ kind: 'bug' as const, id: r.id as string, label: `${r.public_reference} ${r.title}`, detail: 'Bug report received', at: r.created_at as string })),
    ...(recentSuggestions.data ?? []).map((r) => ({ kind: 'suggestion' as const, id: r.id as string, label: `${r.public_reference} ${r.title}`, detail: 'Suggestion received', at: r.created_at as string })),
    ...(recentEdits.data ?? []).map((r) => ({ kind: 'post' as const, id: r.id as string, label: r.title as string, detail: `Changelog post, ${r.publication_status}`, at: r.updated_at as string })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 10)

  return {
    bugs: { total, received, under_review, confirmed, fixed },
    suggestions: { total: sTotal, in_development: sDev },
    recentPosts: (posts.data ?? []) as DashboardData['recentPosts'],
    activity,
  }
}

// ---------------------------------------------------------------- submissions
export interface ListParams {
  page: number
  pageSize: number
  search: string
  status: string
  minecraft: string
  mod: string
  ascending: boolean
}

export async function listSubmissions(kind: SubmissionKind, p: ListParams) {
  let q = sb().from(table(kind)).select('*', { count: 'exact' })
  if (p.status) q = q.eq('status', p.status)
  if (kind === 'bug' && p.minecraft) q = q.eq('minecraft_version', p.minecraft)
  if (kind === 'bug' && p.mod) q = q.eq('mod_version', p.mod)
  // strip characters that have meaning inside PostgREST filter expressions
  const term = p.search.replace(/[%*,()\\]/g, ' ').trim()
  if (term) q = q.or(`title.ilike.%${term}%,public_reference.ilike.%${term}%`)
  const from = (p.page - 1) * p.pageSize
  const { data, count: total, error } = await q.order('created_at', { ascending: p.ascending }).range(from, from + p.pageSize - 1)
  if (error) throw error
  return { rows: (data ?? []) as (BugReport | Suggestion)[], total: total ?? 0 }
}

export async function fetchVersionFilters(): Promise<{ minecraft: string[]; mod: string[] }> {
  const { data } = await sb().from('bug_reports').select('minecraft_version,mod_version').limit(2000)
  const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
  return {
    minecraft: uniq((data ?? []).map((r) => r.minecraft_version as string)),
    mod: uniq((data ?? []).map((r) => r.mod_version as string)),
  }
}

export async function getSubmission(kind: SubmissionKind, id: string) {
  const { data, error } = await sb().from(table(kind)).select('*').eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return null
  const col = kind === 'bug' ? 'bug_report_id' : 'suggestion_id'
  const { data: files, error: fe } = await sb().from('attachments').select('*').eq(col, id).order('created_at')
  if (fe) throw fe
  return { row: data as BugReport | Suggestion, attachments: (files ?? []) as Attachment[] }
}

export async function updateSubmission(kind: SubmissionKind, id: string, patch: Record<string, unknown>) {
  const { data, error } = await sb().from(table(kind)).update(patch).eq('id', id).select('*').single()
  if (error) throw error
  return data as BugReport | Suggestion
}

export async function deleteSubmission(kind: SubmissionKind, id: string, attachments: Attachment[]) {
  if (attachments.length) {
    const { error } = await sb().storage.from(bucket(kind)).remove(attachments.map((a) => a.storage_path))
    if (error) throw error
  }
  const { error } = await sb().from(table(kind)).delete().eq('id', id)
  if (error) throw error
}

/** Short-lived (60 s) signed URL, created with the admin's own session so storage RLS applies. */
export async function signedDownloadUrl(kind: SubmissionKind, a: Attachment): Promise<string> {
  const { data, error } = await sb().storage.from(bucket(kind)).createSignedUrl(a.storage_path, 60, { download: a.original_filename })
  if (error || !data) throw error ?? new Error('Could not create a download link.')
  return data.signedUrl
}

// ---------------------------------------------------------------- changelog posts
export async function listPosts(): Promise<ChangelogPost[]> {
  const { data, error } = await sb().from('changelog_posts').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ChangelogPost[]
}

export async function getPost(id: string): Promise<ChangelogPost | null> {
  const { data, error } = await sb().from('changelog_posts').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data as ChangelogPost | null
}

export type PostInput = Omit<ChangelogPost, 'id' | 'created_at' | 'updated_at'>

export async function createPost(input: PostInput): Promise<ChangelogPost> {
  const { data, error } = await sb().from('changelog_posts').insert(input).select('*').single()
  if (error) throw error
  return data as ChangelogPost
}

export async function updatePost(id: string, input: Partial<PostInput>): Promise<ChangelogPost> {
  const { data, error } = await sb().from('changelog_posts').update(input).eq('id', id).select('*').single()
  if (error) throw error
  return data as ChangelogPost
}

export async function setPostStatus(id: string, status: PublicationStatus, publishedAt?: string | null): Promise<ChangelogPost> {
  const patch: Record<string, unknown> = { publication_status: status }
  if (status === 'published' && publishedAt !== undefined) patch.published_at = publishedAt ?? new Date().toISOString()
  return updatePost(id, patch as Partial<PostInput>)
}

export async function deletePost(id: string) {
  const { error } = await sb().from('changelog_posts').delete().eq('id', id)
  if (error) throw error
}

/** Uploads an image to the public `changelog-media` bucket and returns its public URL. */
export async function uploadMedia(file: File): Promise<string> {
  const ext = (file.name.split('.').pop() ?? 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`
  const { error } = await sb().storage.from('changelog-media').upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type })
  if (error) throw error
  return sb().storage.from('changelog-media').getPublicUrl(path).data.publicUrl
}

// ---------------------------------------------------------------- settings
export async function saveTrailerUrl(url: string) {
  const { error } = await sb().from('site_settings').upsert({ key: 'trailer_url', value: url })
  if (error) throw error
}
