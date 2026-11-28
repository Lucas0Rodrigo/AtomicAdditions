import { ArrowUpRight } from 'lucide-react'
import { parseVideoUrl } from '@/lib/video'

/** 16:9 player for a configured video URL. Never renders a fake player. */
export function MediaEmbed({ url, title, autoPlay }: { url: string; title: string; autoPlay?: boolean }) {
  const src = parseVideoUrl(url)
  if (!src) return null

  const frame = 'absolute inset-0 h-full w-full rounded-md border-0 bg-black'
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-md border border-line bg-black">
      {src.kind === 'youtube' && (
        <iframe
          className={frame}
          title={title}
          src={`https://www.youtube-nocookie.com/embed/${src.id}?rel=0${autoPlay ? '&autoplay=1' : ''}`}
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      {src.kind === 'vimeo' && (
        <iframe
          className={frame}
          title={title}
          src={`https://player.vimeo.com/video/${src.id}${autoPlay ? '?autoplay=1' : ''}`}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      )}
      {src.kind === 'file' && <video className={frame} src={src.url} controls preload="metadata" autoPlay={autoPlay} />}
      {src.kind === 'link' && (
        <a href={src.url} target="_blank" rel="noopener noreferrer" className="absolute inset-0 grid place-items-center text-fg hover:text-accent">
          <span className="inline-flex items-center gap-2 text-sm">Watch {title} <ArrowUpRight className="h-4 w-4" aria-hidden /></span>
        </a>
      )}
    </div>
  )
}
