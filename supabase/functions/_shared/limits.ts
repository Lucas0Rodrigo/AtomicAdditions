// Keep in sync with src/config/site.ts (frontend) and the bucket settings in
// migrations/0003_storage.sql.
export const MAX_TOTAL_BYTES = 10 * 1024 * 1024
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_FILES = 10
export const TICKET_TTL_SECONDS = 30 * 60

export type UploadKind = 'bug' | 'suggestion'

export const BUCKETS: Record<UploadKind, string> = {
  bug: 'bug-attachments',
  suggestion: 'suggestion-attachments',
}

// Extension -> accepted MIME types. Anything not listed is rejected
// (no executables, scripts, JARs, HTML, SVG...).
export const ALLOWED_FILES: Record<string, string[]> = {
  log: ['text/plain'],
  txt: ['text/plain'],
  json: ['application/json'],
  zip: ['application/zip', 'application/x-zip-compressed'],
  png: ['image/png'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  webp: ['image/webp'],
}

export const BUG_LOADERS = ['Forge', 'NeoForge', 'Fabric', 'Other']
export const SUGGESTION_CATEGORIES = ['Material', 'Reaction', 'Machine', 'Gameplay', 'Balancing', 'Quality of life', 'Other']
