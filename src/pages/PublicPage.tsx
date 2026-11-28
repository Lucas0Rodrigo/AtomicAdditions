import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { Changelog } from '@/components/site/Changelog'
import { Footer } from '@/components/site/Footer'
import { Hero } from '@/components/site/Hero'
import { Navbar } from '@/components/site/Navbar'
import { ReportSection } from '@/components/site/ReportSection'
import { TrailerDialog } from '@/components/site/TrailerDialog'
import { siteConfig } from '@/config/site'
import { navigate, parseHash, prefersReducedMotion } from '@/lib/router'
import { isSupabaseConfigured } from '@/lib/supabase'
import { fetchTrailerUrl } from '@/services/changelog'

function scrollToSection() {
  const route = parseHash(window.location.hash)
  if (route.name !== 'public' || route.slug) return // article links are handled by the changelog itself
  const behavior = prefersReducedMotion() ? 'auto' : 'smooth'
  if (route.section === 'overview') window.scrollTo({ top: 0, behavior })
  else document.getElementById(route.section)?.scrollIntoView({ behavior, block: 'start' })
}

export default function PublicPage() {
  const [trailerUrl, setTrailerUrl] = useState(siteConfig.trailerUrl)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const [showTop, setShowTop] = useState(false)

  useEffect(() => {
    document.title = 'Atomic Additions: atomic fusion for Mekanism'
    if (!isSupabaseConfigured) return
    fetchTrailerUrl().then((url) => url && setTrailerUrl(url)).catch(() => undefined)
  }, [])

  useEffect(() => {
    window.addEventListener('hashchange', scrollToSection)
    // initial deep link (#/changelog, #/report) once the first paint is done
    const t = window.setTimeout(() => { if (window.location.hash.length > 2) scrollToSection() }, 60)
    const onScroll = () => setShowTop(window.scrollY > 1400)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('hashchange', scrollToSection)
      window.removeEventListener('scroll', onScroll)
      window.clearTimeout(t)
    }
  }, [])

  return (
    <>
      <a href="#changelog" onClick={(e) => { e.preventDefault(); navigate('#/changelog') }} className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-ink-950">
        Skip to the changelog
      </a>
      <Navbar />
      <main>
        <Hero trailerUrl={trailerUrl} onTrailer={() => setTrailerOpen(true)} />
        <Changelog />
        <ReportSection />
      </main>
      <Footer />
      <TrailerDialog open={trailerOpen} onClose={() => setTrailerOpen(false)} url={trailerUrl} />

      {showTop && (
        <button
          type="button"
          onClick={() => navigate('#/')}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-line-strong bg-ink-800/95 px-4 py-2.5 text-sm text-fg shadow-lg shadow-black/50 backdrop-blur hover:border-accent hover:text-accent"
        >
          <ArrowUp className="h-4 w-4" aria-hidden /> Back to top
        </button>
      )}
    </>
  )
}
