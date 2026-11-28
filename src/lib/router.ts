import { useMemo, useSyncExternalStore } from 'react'

// Hash-based routing keeps GitHub Pages happy: refreshing never 404s.
//   #/                      overview (top of the page)
//   #/changelog             changelog section
//   #/changelog/<slug>      a specific article (scrolled into view and opened)
//   #/report                report & suggest section
//   #/admin/...             private panel

export type PublicSection = 'overview' | 'changelog' | 'report'
export type Route =
  | { name: 'public'; section: PublicSection; slug?: string }
  | { name: 'admin'; path: string[] }

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean)
  if (parts[0] === 'admin') return { name: 'admin', path: parts.slice(1).map(decodeURIComponent) }
  if (parts[0] === 'changelog') {
    return { name: 'public', section: 'changelog', slug: parts[1] ? decodeURIComponent(parts[1]) : undefined }
  }
  if (parts[0] === 'report') return { name: 'public', section: 'report' }
  return { name: 'public', section: 'overview' }
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '')
  return useMemo(() => parseHash(hash), [hash])
}

/** Navigates to a hash; re-triggers scrolling when the hash is already current. */
export function navigate(hash: string) {
  if (window.location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'))
  else window.location.hash = hash
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
