import type { ReactNode } from 'react'
import { BarChart3, Bug, ExternalLink, FileText, Lightbulb, LogOut, Settings } from 'lucide-react'
import { siteConfig } from '@/config/site'
import { navigate } from '@/lib/router'

const NAV = [
  { key: '', label: 'Dashboard', icon: BarChart3 },
  { key: 'reports', label: 'Bug reports', icon: Bug },
  { key: 'suggestions', label: 'Suggestions', icon: Lightbulb },
  { key: 'changelog', label: 'Changelog', icon: FileText },
  { key: 'settings', label: 'Settings', icon: Settings },
]

interface Props {
  section: string
  displayName: string
  onSignOut: () => void
  children: ReactNode
}

export function AdminShell({ section, displayName, onSignOut, children }: Props) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="border-b border-line bg-ink-900 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:flex-col lg:items-stretch lg:gap-6 lg:px-5 lg:py-6">
          <a href="#/admin" onClick={(e) => { e.preventDefault(); navigate('#/admin') }} className="flex items-center gap-3">
            <img src={siteConfig.badge} alt="" className="h-9 w-9 rounded" />
            <span className="font-display text-xl font-semibold leading-none">Admin</span>
          </a>

          <nav aria-label="Admin" className="-mx-1 flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {NAV.map(({ key, label, icon: Icon }) => {
              const active = section === key
              return (
                <a
                  key={key}
                  href={`#/admin${key ? `/${key}` : ''}`}
                  onClick={(e) => { e.preventDefault(); navigate(`#/admin${key ? `/${key}` : ''}`) }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-[14.5px] transition-colors ${active ? 'bg-accent-deep text-accent' : 'text-fg-dim hover:bg-ink-800 hover:text-fg'}`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {label}
                </a>
              )
            })}
          </nav>

          <div className="hidden space-y-1 border-t border-line pt-4 lg:block">
            <a href="#/" onClick={(e) => { e.preventDefault(); navigate('#/') }} className="flex items-center gap-2.5 rounded-md px-3 py-2 text-[14px] text-fg-dim hover:bg-ink-800 hover:text-fg">
              <ExternalLink className="h-4 w-4" aria-hidden /> View public site
            </a>
            <p className="truncate px-3 pt-2 text-[13px] text-fg-faint" title={displayName}>{displayName}</p>
            <button type="button" onClick={onSignOut} className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-[14px] text-fg-dim hover:bg-ink-800 hover:text-fg">
              <LogOut className="h-4 w-4" aria-hidden /> Sign out
            </button>
          </div>
          <button type="button" onClick={onSignOut} className="rounded-md p-2 text-fg-dim hover:bg-ink-800 lg:hidden" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-10">{children}</main>
    </div>
  )
}

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl font-semibold leading-none">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-fg-dim">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
