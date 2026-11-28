import { requireSupabase } from '@/lib/supabase'
import type { ChangelogPost } from '@/lib/types'

function normalize(row: ChangelogPost): ChangelogPost {
  return { ...row, structured_changes: Array.isArray(row.structured_changes) ? row.structured_changes : [] }
}

// The explicit status filter matters: a signed-in admin can read drafts through
// RLS, but the public page must still show published posts only.
export async function fetchPublishedPosts(limit: number, offset: number): Promise<{ posts: ChangelogPost[]; total: number }> {
  const { data, count, error } = await requireSupabase()
    .from('changelog_posts')
    .select('*', { count: 'exact' })
    .eq('publication_status', 'published')
    .lte('published_at', new Date().toISOString())
    .order('published_at', { ascending: false })
    .range(offset, offset + limit - 1)
  if (error) throw error
  return { posts: (data as ChangelogPost[]).map(normalize), total: count ?? 0 }
}

export async function fetchPublishedPost(slug: string): Promise<ChangelogPost | null> {
  const { data, error } = await requireSupabase()
    .from('changelog_posts')
    .select('*')
    .eq('slug', slug)
    .eq('publication_status', 'published')
    .lte('published_at', new Date().toISOString())
    .maybeSingle()
  if (error) throw error
  return data ? normalize(data as ChangelogPost) : null
}

export async function fetchTrailerUrl(): Promise<string> {
  const { data } = await requireSupabase().from('site_settings').select('value').eq('key', 'trailer_url').maybeSingle()
  return (data?.value as string | undefined) ?? ''
}
