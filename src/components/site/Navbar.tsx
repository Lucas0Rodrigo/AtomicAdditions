import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { siteConfig } from '@/config/site'
import { navigate } from '@/lib/router'
import { useActiveSection } from '@/hooks/useActiveSection'

const SECTIONS = [
  { id: 'overview', label: 'Overview', href: '#/' },
  { id: 'changelog', label: 'Changelog', href: '#/changelog' },
  { id: 'report', label: 'Report & suggest', href: '#/report' },
]
const SECTION_IDS = SECTIONS.map((s) => s.id)

function ExternalNav({ label, href }: { label: string; href: string }) {
  const cls = 'inline-flex items-center gap-1 text-[15px] text-fg-dim transition-colors'
  if (!href) {
    return (
      <span aria-disabled="true" title={`${label} link is not configured yet`} className={`${cls} cursor-not-allowed opacity-45`}>
        {label}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
      </span>
    )
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${cls} hover:text-fg`}>
      {label}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
    </a>
  )
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const active = useActiveSection(SECTION_IDS)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const go = (href: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    navigate(href)
  }

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${open ? 'border-b border-line bg-ink-950' : scrolled ? 'border-b border-line bg-ink-950/90 backdrop-blur-md' : 'border-b border-transparent bg-transparent'}`}>
      <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-6 px-5 sm:px-8">
        <a href="#/" onClick={go('#/')} className="shrink-0" aria-label="Atomic Additions, back to the top">
          <img src={siteConfig.logoNav} alt="" width={98} height={36} className="h-9 w-auto" />
        </a>

        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={s.href}
              onClick={go(s.href)}
              aria-current={active === s.id ? 'true' : undefined}
              className={`text-[15px] transition-colors ${active === s.id ? 'text-fg' : 'text-fg-dim hover:text-fg'}`}
            >
              {s.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-6 md:flex">
          <ExternalNav label="CurseForge" href={siteConfig.links.curseforge} />
          <ExternalNav label="GitHub" href={siteConfig.links.github} />
        </div>

        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-md text-fg-dim hover:bg-ink-800 hover:text-fg md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-line px-5 pb-5 pt-3 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {SECTIONS.map((s) => (
              <a key={s.id} href={s.href} onClick={go(s.href)} className={`border-b border-line py-3 text-base ${active === s.id ? 'text-fg' : 'text-fg-dim'}`}>
                {s.label}
              </a>
            ))}
            <div className="flex gap-6 pt-4">
              <ExternalNav label="CurseForge" href={siteConfig.links.curseforge} />
              <ExternalNav label="GitHub" href={siteConfig.links.github} />
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
