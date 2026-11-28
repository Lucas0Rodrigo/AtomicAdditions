import { useMemo } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { formatDate, splitList } from '@/lib/format'
import { CATEGORY_LABELS } from '@/lib/labels'
import { sanitizeHtml } from '@/lib/sanitize'
import type { ChangelogPost } from '@/lib/types'
import { resolveMediaUrl } from '@/lib/video'
import { ChangeSections, InlineText } from './ChangeSections'
import { MediaEmbed } from './MediaEmbed'

interface Props {
  post: ChangelogPost
  latest?: boolean
  selected?: boolean
  expanded: boolean
  onToggle: () => void
  onOpen: () => void
  /** Admin preview renders the same component without the interactive bits. */
  preview?: boolean
}

export function ChangelogEntry({ post, latest, selected, expanded, onToggle, onOpen, preview }: Props) {
  const minecraft = splitList(post.minecraft_version)
  const loaders = splitList(post.mod_loader)
  const cover = resolveMediaUrl(post.cover_image)
  const html = useMemo(() => sanitizeHtml(post.content), [post.content])
  const hasMore = post.content.trim().length > 0 || Boolean(post.video_url)
  const date = formatDate(post.published_at ?? post.created_at)

  return (
    <article
      id={`post-${post.slug}`}
      data-slug={post.slug}
      aria-labelledby={`title-${post.slug}`}
      className={`border-t border-line-strong py-10 first:border-t-0 first:pt-2 ${selected ? 'relative before:absolute before:-left-4 before:bottom-10 before:top-10 before:w-0.5 before:bg-accent first:before:top-2' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        {post.mod_version && <Badge tone="accent" mono>v{post.mod_version}</Badge>}
        <Badge>{CATEGORY_LABELS[post.category]}</Badge>
        <span className="text-fg-dim">{date}</span>
        {latest && <Badge tone="mint">Latest</Badge>}
      </div>

      <h3 id={`title-${post.slug}`} className="mt-4 text-balance font-display text-[1.9rem] font-semibold leading-[1.12] sm:text-[2.35rem]">
        {preview ? (
          post.title
        ) : (
          <a href={`#/changelog/${post.slug}`} onClick={(e) => { e.preventDefault(); onOpen() }} className="transition-colors hover:text-accent-strong">
            {post.title}
          </a>
        )}
      </h3>

      {post.excerpt && <p className="mt-3 max-w-[42rem] text-[16.5px] leading-relaxed text-fg-dim">{post.excerpt}</p>}

      {(minecraft.length > 0 || loaders.length > 0) && (
        <dl className="mt-5 flex flex-wrap gap-x-7 gap-y-2 text-[13.5px]">
          {minecraft.length > 0 && (
            <div className="flex items-center gap-2">
              <dt className="text-fg-faint">Minecraft</dt>
              <dd className="flex flex-wrap gap-1.5">
                {minecraft.map((v) => <span key={v} className="rounded border border-line-strong px-2 py-0.5 text-fg">{v}</span>)}
              </dd>
            </div>
          )}
          {loaders.length > 0 && (
            <div className="flex items-center gap-2">
              <dt className="text-fg-faint">Loader</dt>
              <dd className="flex flex-wrap gap-1.5">
                {loaders.map((v) => <span key={v} className="rounded border border-line-strong px-2 py-0.5 text-fg">{v}</span>)}
              </dd>
            </div>
          )}
        </dl>
      )}

      {cover && (
        <figure className="mt-6">
          <img src={cover} alt={post.cover_caption ?? ''} loading="lazy" className="aspect-[21/9] w-full rounded-lg border border-line object-cover" />
          {post.cover_caption && <figcaption className="mt-2 text-[13px] text-fg-faint">{post.cover_caption}</figcaption>}
        </figure>
      )}

      <ChangeSections sections={post.structured_changes} />

      {post.technical_note && (
        <aside className="mt-7 rounded-md border border-accent/25 bg-accent-deep/60 px-4 py-3.5">
          <p className="text-[13px] font-semibold text-accent">Technical note</p>
          <p className="mt-1 text-[14.5px] leading-relaxed text-fg-dim"><InlineText text={post.technical_note} /></p>
        </aside>
      )}

      {hasMore && (
        <div className="mt-6">
          {!preview && (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={expanded}
              aria-controls={`body-${post.slug}`}
              className="inline-flex items-center gap-1.5 text-[15px] font-medium text-accent hover:text-accent-strong"
            >
              {expanded ? 'Hide full article' : 'Read full article'}
              {expanded ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
            </button>
          )}
          {(expanded || preview) && (
            <div id={`body-${post.slug}`} className="mt-5 max-w-[44rem] border-l border-line-strong pl-5 sm:pl-7">
              {post.video_url && <div className="mb-6"><MediaEmbed url={post.video_url} title={post.title} /></div>}
              <div className="article" dangerouslySetInnerHTML={{ __html: html }} />
            </div>
          )}
        </div>
      )}
    </article>
  )
}
