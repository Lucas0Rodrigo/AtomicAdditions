import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States'
import { siteConfig } from '@/config/site'
import { splitList } from '@/lib/format'
import { CATEGORY_LABELS } from '@/lib/labels'
import { navigate, parseHash, prefersReducedMotion, useRoute } from '@/lib/router'
import { errorMessage, isSupabaseConfigured } from '@/lib/supabase'
import type { ChangelogPost } from '@/lib/types'
import { fetchPublishedPost, fetchPublishedPosts } from '@/services/changelog'
import { ChangelogEntry } from './ChangelogEntry'

/** Sidebar caption: the part after the em dash, else loader + Minecraft version, else the title. */
function sidebarCaption(p: ChangelogPost): string {
  const after = p.title.split(' — ')[1]
  if (after) return after
  const loaders = splitList(p.mod_loader)
  const mc = splitList(p.minecraft_version)
  if (loaders.length && mc.length) return `${loaders.join(', ')} ${mc.join(', ')}`
  return p.title
}

function scrollToSlug(slug: string) {
  const el = document.getElementById(`post-${slug}`)
  if (!el) return false
  el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  return true
}

type Phase = 'loading' | 'ready' | 'error'

export function Changelog() {
  const route = useRoute()
  const slugParam = route.name === 'public' ? route.slug : undefined

  const [posts, setPosts] = useState<ChangelogPost[]>([])
  const [total, setTotal] = useState(0)
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const [missingSlug, setMissingSlug] = useState<string | null>(null)
  const handledSlug = useRef<string | null>(null)

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setPhase('error')
      setError('This site is not connected to its backend yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and rebuild.')
      return
    }
    setPhase('loading')
    try {
      const res = await fetchPublishedPosts(siteConfig.changelogPageSize, 0)
      setPosts(res.posts)
      setTotal(res.total)
      setPhase('ready')
    } catch (err) {
      setError(errorMessage(err, 'The changelog could not be loaded.'))
      setPhase('error')
    }
  }, [])

  useEffect(() => { void load() }, [load])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const res = await fetchPublishedPosts(siteConfig.changelogPageSize, posts.length)
      setPosts((cur) => [...cur, ...res.posts.filter((p) => !cur.some((c) => c.id === p.id))])
      setTotal(res.total)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoadingMore(false)
    }
  }

  // Direct link to an article: make sure it is loaded, open it, scroll to it.
  useEffect(() => {
    if (phase !== 'ready' || !slugParam) { handledSlug.current = null; setMissingSlug(null); return }
    if (handledSlug.current === slugParam) return
    handledSlug.current = slugParam

    const reveal = () => {
      setExpanded((cur) => new Set(cur).add(slugParam))
      setActiveSlug(slugParam)
      requestAnimationFrame(() => requestAnimationFrame(() => scrollToSlug(slugParam)))
    }
    if (posts.some((p) => p.slug === slugParam)) { setMissingSlug(null); reveal(); return }

    fetchPublishedPost(slugParam)
      .then((post) => {
        if (!post) return setMissingSlug(slugParam)
        setMissingSlug(null)
        setPosts((cur) => [...cur, post].sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '')))
        reveal()
      })
      .catch(() => setMissingSlug(slugParam))
  }, [phase, slugParam, posts])

  // Clicking the same article link again should still scroll.
  useEffect(() => {
    const onHash = () => {
      const r = parseHash(window.location.hash)
      if (r.name === 'public' && r.slug) scrollToSlug(r.slug)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Scroll spy: highlight the sidebar item for the article under the header.
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('article[data-slug]'))
    if (els.length === 0) return
    setActiveSlug((cur) => cur ?? els[0].dataset.slug ?? null)
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActiveSlug((e.target as HTMLElement).dataset.slug ?? null)
      },
      { rootMargin: '-20% 0px -70% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [posts, phase])

  const toggle = (slug: string) =>
    setExpanded((cur) => {
      const next = new Set(cur)
      if (next.has(slug)) next.delete(slug)
      else next.add(slug)
      return next
    })

  const latestId = posts.find((p) => p.mod_version)?.id

  return (
    <section id="changelog" className="border-t border-line bg-ink-950 py-20 sm:py-28">
      <div className="mx-auto max-w-page px-5 sm:px-8">
        <h2 className="font-display text-6xl font-semibold leading-none sm:text-7xl">Changelog</h2>
        <p className="mt-4 text-lg text-fg-dim">Every update, improvement, and change to Atomic Additions.</p>

        <div className="mt-14 grid gap-x-16 gap-y-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <p className="mb-3 text-[13px] text-fg-faint">On this page</p>
              {phase === 'ready' && posts.length > 0 && (
                <nav aria-label="Changelog entries" className="max-h-[calc(100vh-22rem)] space-y-1 overflow-y-auto pr-1">
                  {posts.map((p) => {
                    const active = activeSlug === p.slug
                    return (
                      <a
                        key={p.id}
                        href={`#/changelog/${p.slug}`}
                        onClick={(e) => { e.preventDefault(); navigate(`#/changelog/${p.slug}`) }}
                        aria-current={active ? 'true' : undefined}
                        className={`block rounded-md px-3.5 py-3 transition-colors ${active ? 'bg-accent-deep' : 'hover:bg-ink-800'}`}
                      >
                        <span className={`block text-[15px] font-medium ${active ? 'text-accent' : 'text-fg'}`}>
                          {p.mod_version ?? CATEGORY_LABELS[p.category]}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-fg-dim">{sidebarCaption(p)}</span>
                      </a>
                    )
                  })}
                </nav>
              )}

              <div className="mt-5 rounded-lg border border-line-strong bg-ink-800 p-4">
                <p className="font-display text-xl font-semibold">Make it better.</p>
                <p className="mt-1.5 text-[14px] leading-relaxed text-fg-dim">
                  Unexpected behavior or a new idea? Your feedback helps the next experiment.
                </p>
                <a
                  href="#/report"
                  onClick={(e) => { e.preventDefault(); navigate('#/report') }}
                  className="mt-3 inline-flex items-center gap-1 text-[14.5px] font-medium text-accent hover:text-accent-strong"
                >
                  Report or suggest <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </a>
              </div>
            </div>
          </aside>

          <div className="min-w-0">
            <div className="flex items-baseline justify-between border-b border-line-strong pb-4">
              <h3 className="text-[15px] font-medium">All updates</h3>
              {phase === 'ready' && total > 0 && (
                <p className="text-[13px] text-fg-faint">{total} {total === 1 ? 'entry' : 'entries'}, newest first</p>
              )}
            </div>

            {missingSlug && (
              <p role="status" className="mt-6 rounded-md border border-copper/30 bg-copper-deep px-4 py-3 text-sm text-copper">
                We couldn't find an article called “{missingSlug}”. It may have been renamed or unpublished.{' '}
                <a href="#/changelog" onClick={(e) => { e.preventDefault(); navigate('#/changelog') }} className="underline">Back to all updates</a>
              </p>
            )}

            {phase === 'loading' && <div className="py-16"><Spinner label="Loading the changelog" /></div>}

            {phase === 'error' && (
              <div className="mt-8">
                <ErrorState title="The changelog is unavailable" action={isSupabaseConfigured ? <Button small onClick={() => void load()}>Try again</Button> : undefined}>
                  {error}
                </ErrorState>
              </div>
            )}

            {phase === 'ready' && posts.length === 0 && (
              <div className="mt-8">
                <EmptyState title="Nothing published yet">
                  The first release notes and development updates will appear here as soon as they are published.
                </EmptyState>
              </div>
            )}

            {phase === 'ready' && posts.length > 0 && (
              <div className="pt-8">
                {posts.map((p) => (
                  <ChangelogEntry
                    key={p.id}
                    post={p}
                    latest={p.id === latestId}
                    selected={slugParam === p.slug}
                    expanded={expanded.has(p.slug)}
                    onToggle={() => toggle(p.slug)}
                    onOpen={() => {
                      setExpanded((cur) => new Set(cur).add(p.slug))
                      navigate(`#/changelog/${p.slug}`)
                    }}
                  />
                ))}
                {posts.length < total && (
                  <div className="border-t border-line-strong pt-8">
                    <Button onClick={() => void loadMore()} loading={loadingMore}>Load older updates</Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
