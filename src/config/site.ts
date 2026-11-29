// Single source of truth for project-specific values.
// Public values come from VITE_* variables (see .env.example); nothing secret
// belongs here: this file ships inside the browser bundle.

const env = import.meta.env

/** Resolves a file from /public relative to the page, so it works under any GitHub Pages path. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`

const clean = (v: string | undefined) => (v ?? '').trim()

export const siteConfig = {
  name: 'Atomic Additions',
  modName: 'Mekanism: Atomic Additions',
  description: 'An expansion for Mekanism focused on atomic transmutation and advanced ore processing.',

  logo: asset('brand/logo.webp'),
  logoHero: asset('brand/logo-hero.webp'),
  logoNav: asset('brand/logo-nav.webp'),
  badge: asset('brand/badge.webp'),
  heroImage: asset('media/amr-idle.webp'),

  // No URL for these exists in the project files, so none is invented.
  // Set VITE_CURSEFORGE_URL / VITE_GITHUB_URL; empty values render disabled links.
  links: {
    curseforge: clean(env.VITE_CURSEFORGE_URL),
    github: clean(env.VITE_GITHUB_URL),
  },

  // Fallback only: the trailer URL saved in the admin panel takes precedence.
  trailerUrl: clean(env.VITE_TRAILER_URL),

  contact: { email: clean(env.VITE_CONTACT_EMAIL) },

  supabase: {
    url: clean(env.VITE_SUPABASE_URL),
    anonKey: clean(env.VITE_SUPABASE_ANON_KEY),
  },
  turnstileSiteKey: clean(env.VITE_TURNSTILE_SITE_KEY),

  // Suggestions shown in the form; users can still type another value.
  minecraftVersions: ['1.21.1', '1.20.1'],
  modVersions: ['1.1.0', '1.0.1', '1.0.0'],
  modLoaders: ['Forge', 'NeoForge'] as const,
  suggestionCategories: ['Material', 'Reaction', 'Machine', 'Gameplay', 'Balancing', 'Quality of life', 'Other'] as const,

  // Keep in sync with supabase/functions/_shared/limits.ts and migration 0003.
  upload: {
    maxTotalBytes: 10 * 1024 * 1024,
    maxFileBytes: 10 * 1024 * 1024,
    maxFiles: 10,
    extensions: ['log', 'txt', 'json', 'zip', 'png', 'jpg', 'jpeg', 'webp'],
  },
  changelogPageSize: 12,
}

export type ModLoader = (typeof siteConfig.modLoaders)[number]
export type SuggestionCategory = (typeof siteConfig.suggestionCategories)[number]
