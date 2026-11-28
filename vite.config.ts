import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import { loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * GitHub Pages cannot send security headers, so production builds ship a
 * Content-Security-Policy <meta> tag. It limits scripts to this site and
 * Cloudflare Turnstile, and network calls to the configured Supabase project.
 * (Not applied in dev: Vite's hot reload needs inline scripts.)
 */
function contentSecurityPolicy(supabaseUrl: string): Plugin {
  let supabaseOrigin = ''
  try { supabaseOrigin = supabaseUrl ? new URL(supabaseUrl).origin : '' } catch { /* invalid URL: leave empty */ }
  const policy = [
    "default-src 'self'",
    "script-src 'self' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self'",
    "media-src 'self' https:",
    `connect-src 'self' ${supabaseOrigin}`.trim(),
    'frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://player.vimeo.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
  return {
    name: 'aa-content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
  }
}

// `base: './'` makes every asset URL relative, so the same build works on
// https://<user>.github.io/<repo>/ and on a custom domain without changes.
// Navigation is hash-based (#/...), so refreshing never produces a broken route.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    base: './',
    plugins: [react(), contentSecurityPolicy(env.VITE_SUPABASE_URL ?? '')],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    test: { environment: 'jsdom', globals: false, setupFiles: ['./src/__tests__/setup.ts'], css: false },
    build: { target: 'es2020', sourcemap: false, chunkSizeWarningLimit: 700 },
  }
})
