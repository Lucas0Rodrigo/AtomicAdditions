import { ALLOWED_FILES, BUG_LOADERS, MAX_FILE_BYTES, MAX_FILES, MAX_TOTAL_BYTES, SUGGESTION_CATEGORIES } from './limits.ts'
import { isValidContactEmail } from '../../../src/lib/email.ts'

/** Normalizes text: NFC, strips control characters (keeps \n and \t), trims. */
export function clean(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return value.normalize('NFC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\r\n?/g, '\n').trim().slice(0, max)
}

const GITHUB_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/

export interface FieldErrors {
  [field: string]: string
}

function countUrls(text: string): number {
  return (text.match(/https?:\/\//gi) ?? []).length
}

function contact(raw: Record<string, unknown>, errors: FieldErrors) {
  const email = clean(raw.contactEmail, 254)
  let github = clean(raw.githubUsername, 60).replace(/^@/, '')
  if (email && !isValidContactEmail(email)) errors.contactEmail = 'Enter a valid email address.'
  if (github && !GITHUB_RE.test(github)) errors.githubUsername = 'Enter a valid GitHub username.'
  if (errors.githubUsername) github = ''
  return { contact_email: email, github_username: github }
}

export function validateBug(raw: Record<string, unknown>) {
  const errors: FieldErrors = {}
  const title = clean(raw.title, 140)
  const minecraft_version = clean(raw.minecraftVersion, 40)
  const mod_version = clean(raw.modVersion, 40)
  const mod_loader = clean(raw.modLoader, 20)
  const other_loader = clean(raw.otherLoader, 60)
  const description = clean(raw.description, 5000)
  const steps = (Array.isArray(raw.steps) ? raw.steps : []).map((s) => clean(s, 500)).filter(Boolean).slice(0, 20)

  if (title.length < 3) errors.title = 'Give the bug a short, clear title (3+ characters).'
  if (!minecraft_version) errors.minecraftVersion = 'Tell us the Minecraft version.'
  if (!mod_version) errors.modVersion = 'Tell us the Atomic Additions version.'
  if (!BUG_LOADERS.includes(mod_loader)) errors.modLoader = 'Choose a mod loader.'
  if (mod_loader === 'Other' && !other_loader) errors.otherLoader = 'Specify the mod loader.'
  if (description.length < 10) errors.description = 'Describe what happened (10+ characters).'
  if (steps.length < 1) errors.steps = 'Add at least one step to reproduce the issue.'
  if (countUrls(description) + steps.reduce((n, s) => n + countUrls(s), 0) > 5) errors.description = 'Too many links. Please keep it to a few.'

  const c = contact(raw, errors)
  return {
    errors,
    value: {
      title, minecraft_version, mod_version, mod_loader,
      other_loader: mod_loader === 'Other' ? other_loader : '',
      description, reproduction_steps: steps, ...c,
    },
  }
}

export function validateSuggestion(raw: Record<string, unknown>) {
  const errors: FieldErrors = {}
  const title = clean(raw.title, 140)
  const category = clean(raw.category, 30)
  const description = clean(raw.description, 5000)

  if (title.length < 3) errors.title = 'Give your idea a short title (3+ characters).'
  if (!SUGGESTION_CATEGORIES.includes(category)) errors.category = 'Choose a category.'
  if (description.length < 10) errors.description = 'Describe your idea (10+ characters).'
  if (countUrls(description) > 5) errors.description = 'Too many links. Please keep it to a few.'

  const c = contact(raw, errors)
  return { errors, value: { title, category, description, ...c } }
}

export interface DeclaredFile {
  name: string
  size: number
  mime: string
}

export function extensionOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i < 0 ? '' : name.slice(i + 1).toLowerCase()
}

export function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file'
  const ext = extensionOf(base)
  const stem = base.slice(0, base.length - (ext ? ext.length + 1 : 0))
  const safeStem = stem.normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[._-]+/, '').slice(0, 70) || 'file'
  return `${safeStem}.${ext}`
}

/** Returns a user-facing error string, or null when the list is acceptable. */
export function validateDeclaredFiles(files: DeclaredFile[]): string | null {
  if (files.length > MAX_FILES) return `You can attach up to ${MAX_FILES} files.`
  let total = 0
  for (const f of files) {
    const ext = extensionOf(f.name)
    const allowed = ALLOWED_FILES[ext]
    if (!allowed) return `"${f.name}" is not an accepted file type.`
    if (!allowed.includes(f.mime)) return `"${f.name}" has a type that does not match its extension.`
    if (!Number.isFinite(f.size) || f.size <= 0) return `"${f.name}" is empty.`
    if (f.size > MAX_FILE_BYTES) return `"${f.name}" is larger than 10 MB.`
    total += f.size
  }
  if (total > MAX_TOTAL_BYTES) return 'Attachments are limited to 10 MB in total.'
  return null
}

/** Cheap content sniffing on the first bytes of an uploaded file. */
export function looksLikeExtension(bytes: Uint8Array, ext: string): boolean {
  const startsWith = (...sig: number[]) => sig.every((b, i) => bytes[i] === b)
  switch (ext) {
    case 'png': return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
    case 'jpg':
    case 'jpeg': return startsWith(0xff, 0xd8, 0xff)
    case 'webp': return startsWith(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    case 'zip': return startsWith(0x50, 0x4b, 0x03, 0x04) || startsWith(0x50, 0x4b, 0x05, 0x06)
    case 'log':
    case 'txt':
    case 'json': {
      if (bytes.length === 0) return false
      if (startsWith(0x4d, 0x5a) || startsWith(0x7f, 0x45, 0x4c, 0x46) || startsWith(0x23, 0x21)) return false // MZ, ELF, "#!"
      return !bytes.includes(0) // text must not contain NUL bytes
    }
    default: return false
  }
}
