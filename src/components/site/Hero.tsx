import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Volume2, VolumeX } from 'lucide-react'
import { siteConfig } from '@/config/site'
import { navigate } from '@/lib/router'
import { parseVideoUrl } from '@/lib/video'

/** The trailer plays behind the hero only on wide screens and for visitors who have not asked for less motion. */
function useAutoplayTrailer() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const wide = window.matchMedia('(min-width: 768px)')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setOn(wide.matches && !calm.matches)
    update()
    wide.addEventListener('change', update)
    calm.addEventListener('change', update)
    return () => {
      wide.removeEventListener('change', update)
      calm.removeEventListener('change', update)
    }
  }, [])
  return on
}

const YT_ORIGIN = 'https://www.youtube-nocookie.com'
// Embedded players pick their quality from their own layout size. A fixed 1920x1080 player makes them
// request 1080p on any screen; it is then scaled down (or up) with CSS to cover the hero, like object-fit: cover.
// YouTube draws its title/channel bar over the top of the player. Enlarging the player pushes that bar out of view.
const YT_OVERSCAN = 1.18
const PLAYER_W = 1920
const PLAYER_H = 1080
const playerClass = 'pointer-events-none absolute left-1/2 top-1/2 h-[1080px] w-[1920px] max-w-none border-0'

export function Hero({ trailerUrl }: { trailerUrl: string }) {
  const src = parseVideoUrl(trailerUrl)
  const showTrailer = useAutoplayTrailer() && !!src && src.kind !== 'link'
  const [muted, setMuted] = useState(true)
  const frame = useRef<HTMLIFrameElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    const el = stage.current
    if (!el || !showTrailer || typeof ResizeObserver === 'undefined') return
    const fit = () => setScale(Math.max(el.clientWidth / PLAYER_W, el.clientHeight / PLAYER_H))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [showTrailer])
  const playerStyle = (overscan = 1) => ({ transform: `translate(-50%, -50%) scale(${(scale || 1) * overscan})`, visibility: scale ? ('visible' as const) : ('hidden' as const) })
  const kind = src?.kind
  const [playing, setPlaying] = useState(false)
  const heardPlayer = useRef(false)
  const command = (func: string, args: unknown[] = []) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT_ORIGIN)
  const listen = () =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT_ORIGIN)
  useEffect(() => {
    if (!showTrailer || kind !== 'youtube') { setPlaying(false); return }
    heardPlayer.current = false
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== YT_ORIGIN || e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return
      try {
        const d = JSON.parse(e.data)
        const state =
          d.event === 'onStateChange' ? d.info
          : d.event === 'infoDelivery' ? d.info?.playerState
          : d.event === 'initialDelivery' ? d.info?.playerState
          : undefined
        if (typeof state !== 'number') return
        heardPlayer.current = true
        setPlaying(state === 1)
        // Loop without a playlist (a playlist makes YouTube show previous/next buttons): restart when it ends.
        if (state === 0) { command('seekTo', [0, true]); command('playVideo') }
      } catch { /* not a player message */ }
    }
    window.addEventListener('message', onMessage)
    // The player may not be ready when the iframe loads, so keep asking for updates until it answers.
    const retry = window.setInterval(() => { if (heardPlayer.current) window.clearInterval(retry); else listen() }, 500)
    return () => { window.removeEventListener('message', onMessage); window.clearInterval(retry) }
  }, [showTrailer, kind])
  const canToggleSound = showTrailer && (src?.kind === 'youtube' || src?.kind === 'file')

  function toggleSound() {
    const next = !muted
    setMuted(next)
    if (video.current) video.current.muted = next
    command(next ? 'mute' : 'unMute')
  }

  return (
    <section id="overview" className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
      {/* backdrop: the reactor image (always, and the only layer on phones), with the trailer playing over it on desktop */}
      <div ref={stage} className="absolute inset-0 -z-10" aria-hidden>
        <img src={siteConfig.heroImage} alt="" className="hero-backdrop h-full w-full object-cover opacity-50" />
        {showTrailer && src?.kind === 'youtube' && (
          <iframe
            ref={frame}
            className={`${playerClass} transition-opacity duration-700`}
            style={{ ...playerStyle(YT_OVERSCAN), opacity: playing ? 1 : 0 }}
            title="Atomic Additions trailer"
            tabIndex={-1}
            onLoad={listen}
            src={`${YT_ORIGIN}/embed/${src.id}?origin=${encodeURIComponent(window.location.origin)}&autoplay=1&mute=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&playsinline=1&rel=0&enablejsapi=1`}
            allow="autoplay; encrypted-media"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
        {showTrailer && src?.kind === 'vimeo' && (
          <iframe
            className={playerClass}
            style={playerStyle()}
            title="Atomic Additions trailer"
            tabIndex={-1}
            src={`https://player.vimeo.com/video/${src.id}?background=1&autoplay=1&muted=1&loop=1`}
            allow="autoplay"
          />
        )}
        {showTrailer && src?.kind === 'file' && (
          <video ref={video} className="absolute inset-0 h-full w-full object-cover" src={src.url} autoPlay muted loop playsInline preload="auto" tabIndex={-1} />
        )}
        {showTrailer ? (
          <div className="absolute inset-0 bg-gradient-to-b from-ink-950/70 via-transparent to-ink-950" />
        ) : (
          <>
          <div className="absolute inset-0 bg-gradient-to-b from-ink-950/95 via-ink-950/35 to-ink-950" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_42%,transparent,#090b0d_100%)]" />
          <div
            className="absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              maskImage: 'radial-gradient(ellipse 60% 50% at 50% 45%, #000, transparent 75%)',
              WebkitMaskImage: 'radial-gradient(ellipse 60% 50% at 50% 45%, #000, transparent 75%)',
            }}
          />
          </>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-page flex-1 flex-col items-center justify-center px-5 pb-10 pt-28 text-center sm:px-8">
        {showTrailer ? (
          <h1 className="sr-only">Atomic Additions: expanding the possibilities of Minecraft technology.</h1>
        ) : (
          <>
          <p className="hero-step text-[12px] tracking-[0.3em] text-fg-dim" style={{ animationDelay: '0.5s' }}>
            CHEMISTRY / TECHNOLOGY / MINECRAFT
          </p>

          <img
            src={siteConfig.logoHero}
            alt="Atomic Additions"
            width={1100}
            height={404}
            className="hero-step mt-6 w-[min(90vw,560px)]"
            style={{ animationDelay: '0.7s' }}
          />

          <h1 className="hero-step mt-9 max-w-3xl text-balance font-display text-[2rem] font-medium leading-[1.12] tracking-tight text-fg sm:text-5xl" style={{ animationDelay: '0.9s' }}>
            Expanding the possibilities of Minecraft technology.
          </h1>
          </>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-page items-center justify-between gap-4 px-5 pb-7 text-sm sm:px-8">
        <span className="text-fg-faint">Atomic Additions</span>
        <div className="flex items-center gap-5">
          {canToggleSound && (
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={!muted}
              className="inline-flex items-center gap-2 text-fg-dim transition-colors hover:text-fg"
            >
              {muted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
              {muted ? 'Sound off' : 'Sound on'}
            </button>
          )}
          <a
            href="#/changelog"
            onClick={(e) => { e.preventDefault(); navigate('#/changelog') }}
            className="inline-flex items-center gap-1.5 text-fg transition-colors hover:text-accent"
          >
            Explore the changelog
            <ChevronDown className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </div>
    </section>
  )
}
