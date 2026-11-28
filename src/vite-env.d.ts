/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  readonly VITE_TURNSTILE_SITE_KEY?: string
  readonly VITE_CURSEFORGE_URL?: string
  readonly VITE_GITHUB_URL?: string
  readonly VITE_TRAILER_URL?: string
  readonly VITE_CONTACT_EMAIL?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
