export type VideoSource =
  | { kind: 'youtube'; id: string }
  | { kind: 'vimeo'; id: string }
  | { kind: 'file'; url: string }
  | { kind: 'link'; url: string }

/** Only https URLs are accepted. Known hosts are embedded, direct files use <video>, the rest is a plain link. */
export function parseVideoUrl(raw: string | null | undefined): VideoSource | null {
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  const host = url.hostname.replace(/^www\./, '')

  if (host === 'youtu.be') {
    const id = url.pathname.slice(1)
    return /^[\w-]{6,20}$/.test(id) ? { kind: 'youtube', id } : null
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const id = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts)\/([\w-]{6,20})/)?.[1]
    return id && /^[\w-]{6,20}$/.test(id) ? { kind: 'youtube', id } : null
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = url.pathname.match(/(\d{5,})/)?.[1]
    return id ? { kind: 'vimeo', id } : null
  }
  if (/\.(mp4|webm|ogg)$/i.test(url.pathname)) return { kind: 'file', url: url.toString() }
  return { kind: 'link', url: url.toString() }
}

/** Cover images may be absolute URLs or paths relative to the site (e.g. "media/amr-fusion.webp"). */
export function resolveMediaUrl(src: string | null | undefined): string | null {
  if (!src) return null
  if (/^https?:\/\//i.test(src)) return src
  if (/^[a-z][a-z0-9+.-]*:/i.test(src)) return null // blocks javascript:, data:, etc.
  return `${import.meta.env.BASE_URL}${src.replace(/^\/+/, '')}`
}
