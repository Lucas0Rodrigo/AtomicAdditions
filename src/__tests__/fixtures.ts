import type { ChangelogPost } from '@/lib/types'

export const post = (over: Partial<ChangelogPost>): ChangelogPost => ({
  id: crypto.randomUUID(), slug: 'v1-0-0', title: 'Atomic Additions 1.0.0 — The first fusion', excerpt: 'First release.', content: '',
  category: 'release', mod_version: '1.0.0', minecraft_version: '1.20.1', mod_loader: 'Forge', cover_image: null, cover_caption: null,
  video_url: null, technical_note: null, structured_changes: [], publication_status: 'published',
  published_at: '2026-09-20T12:00:00Z', created_at: '2026-09-20T12:00:00Z', updated_at: '2026-09-20T12:00:00Z', ...over,
})

export const newest = post({
  slug: 'v1-1-0', title: 'Atomic Additions 1.1.0 — Advancements and the Atomic Manual', mod_version: '1.1.0',
  minecraft_version: '1.21.1, 1.20.1', mod_loader: 'NeoForge, Forge', published_at: '2026-11-23T12:00:00Z',
  content: '<p>Hello <strong>world</strong></p><script>window.__pwned = true</script><img src=x onerror="window.__pwned=true">',
  technical_note: 'Requires Mekanism 10.7+.',
  structured_changes: [
    { id: 'a', type: 'added', items: ['14 advancements.', 'The `Atomic Manual`.'] },
    { id: 'b', type: 'known_issues', items: ['Needs Patchouli.'] },
    { id: 'c', type: 'removed', items: [] },
  ],
})
export const oldest = post({})
