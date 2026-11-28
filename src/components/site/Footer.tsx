import { siteConfig } from '@/config/site'
import { navigate } from '@/lib/router'

export function Footer() {
  const link = (href: string, label: string) => (
    <a href={href} onClick={(e) => { e.preventDefault(); navigate(href) }} className="text-fg-dim transition-colors hover:text-fg">
      {label}
    </a>
  )
  return (
    <footer className="border-t border-line bg-ink-950">
      <div className="mx-auto max-w-page px-5 py-12 sm:px-8">
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <img src={siteConfig.badge} alt="" width={56} height={56} className="h-14 w-14 rounded-md" loading="lazy" />
            <div>
              <p className="font-display text-2xl font-semibold leading-none">Built for curious minds.</p>
              <p className="mt-1.5 text-sm text-fg-dim">Chemistry, technology and new possibilities for Minecraft.</p>
            </div>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2 text-[15px]">
            {link('#/changelog', 'Changelog')}
            {link('#/report', 'Report & suggest')}
            {link('#/', 'Back to top')}
          </nav>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-line pt-6 text-[13px] text-fg-faint sm:flex-row">
          <p>© {new Date().getFullYear()} Atomic Additions. Independent community project.</p>
          <p>
            Not affiliated with Mojang or Microsoft.
            {siteConfig.contact.email && (
              <> Contact: <a className="text-fg-dim hover:text-fg" href={`mailto:${siteConfig.contact.email}`}>{siteConfig.contact.email}</a></>
            )}
          </p>
        </div>
      </div>
    </footer>
  )
}
