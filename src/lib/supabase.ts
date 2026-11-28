import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { siteConfig } from '@/config/site'

export const isSupabaseConfigured = Boolean(siteConfig.supabase.url && siteConfig.supabase.anonKey)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(siteConfig.supabase.url, siteConfig.supabase.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Navigation uses the URL hash (#/...), so Supabase must not try to parse it.
        detectSessionInUrl: false,
      },
    })
  : null

export class ConfigError extends Error {
  constructor() {
    super('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
    this.name = 'ConfigError'
  }
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new ConfigError()
  return supabase
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'object' && err && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return fallback
}
