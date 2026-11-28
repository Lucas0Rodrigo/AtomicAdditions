import { ChevronDown, Play } from 'lucide-react'
import { siteConfig } from '@/config/site'
import { navigate } from '@/lib/router'

export function Hero({ trailerUrl, onTrailer }: { trailerUrl: string; onTrailer: () => void }) {
  return (
    <section id="overview" className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
      {/* backdrop: the AMR in-game, darkened, with a faint lab-graph grid */}
      <div className="absolute inset-0 -z-10" aria-hidden>
        <img src={siteConfig.heroImage} alt="" className="hero-backdrop h-full w-full object-cover opacity-50" />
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
      </div>

      <div className="mx-auto flex w-full max-w-page flex-1 flex-col items-center justify-center px-5 pb-10 pt-28 text-center sm:px-8">
        <p className="hero-step text-[12px] tracking-[0.3em] text-fg-dim" style={{ animationDelay: '0.5s' }}>
          CHEMISTRY / TECHNOLOGY / MINECRAFT
        </p>

        <img
          src={siteConfig.logo}
          alt="Atomic Additions"
          width={1100}
          height={468}
          className="hero-step mt-6 w-[min(86vw,540px)]"
          style={{ animationDelay: '0.7s' }}
        />

        <h1 className="hero-step mt-9 max-w-3xl text-balance font-display text-[2rem] font-medium leading-[1.12] tracking-tight text-fg sm:text-5xl" style={{ animationDelay: '0.9s' }}>
          Expanding the possibilities of Minecraft technology.
        </h1>

        <div className="hero-step mt-9 flex flex-wrap items-center justify-center gap-x-5 gap-y-4" style={{ animationDelay: '1.05s' }}>
          <button type="button" onClick={onTrailer} className="group inline-flex items-center gap-3 rounded-full py-1 pr-2 text-left">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-fg text-ink-950 transition-transform group-hover:scale-105">
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />
            </span>
            <span className="text-base font-medium text-fg">Official trailer</span>
            {!trailerUrl && <span className="rounded bg-ink-700 px-2 py-1 text-xs text-fg-dim">Coming soon</span>}
          </button>
          <a
            href="#/changelog"
            onClick={(e) => { e.preventDefault(); navigate('#/changelog') }}
            className="btn btn-secondary px-5 py-3"
          >
            Explore the changelog
            <ChevronDown className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </div>

      <div className="mx-auto w-full max-w-page px-5 pb-7 text-center text-sm text-fg-faint sm:px-8 sm:text-left">
        An independent experiment. Built for curious minds.
      </div>
    </section>
  )
}
