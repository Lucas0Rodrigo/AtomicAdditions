import { describe, expect, it } from 'vitest'
import { parseHash } from '@/lib/router'
import { parseVideoUrl, resolveMediaUrl } from '@/lib/video'
import { sanitizeHtml } from '@/lib/sanitize'
import { slugify, splitList } from '@/lib/format'
import { isValidContactEmail, mailtoHref } from '@/lib/email'
import { validateBug, validateDeclaredFiles, validateSuggestion, looksLikeExtension, safeFileName } from '../../supabase/functions/_shared/validation'

describe('router', () => {
  it('parses public and admin hashes', () => {
    expect(parseHash('')).toEqual({ name: 'public', section: 'overview' })
    expect(parseHash('#/changelog')).toEqual({ name: 'public', section: 'changelog', slug: undefined })
    expect(parseHash('#/changelog/v1-1-0')).toEqual({ name: 'public', section: 'changelog', slug: 'v1-1-0' })
    expect(parseHash('#/report')).toEqual({ name: 'public', section: 'report' })
    expect(parseHash('#/admin/reports/abc')).toEqual({ name: 'admin', path: ['reports', 'abc'] })
  })
})

describe('media helpers', () => {
  it('only accepts https videos and recognises embeds', () => {
    expect(parseVideoUrl('http://youtube.com/watch?v=abcdefghijk')).toBeNull()
    expect(parseVideoUrl('https://www.youtube.com/watch?v=abcdefghijk')).toEqual({ kind: 'youtube', id: 'abcdefghijk' })
    expect(parseVideoUrl('https://youtu.be/abcdefghijk')).toEqual({ kind: 'youtube', id: 'abcdefghijk' })
    expect(parseVideoUrl('https://vimeo.com/123456789')).toEqual({ kind: 'vimeo', id: '123456789' })
    expect(parseVideoUrl('https://cdn.example.com/t.mp4')).toEqual({ kind: 'file', url: 'https://cdn.example.com/t.mp4' })
    expect(parseVideoUrl('javascript:alert(1)')).toBeNull()
  })
  it('blocks dangerous cover URLs', () => {
    expect(resolveMediaUrl('javascript:alert(1)')).toBeNull()
    expect(resolveMediaUrl('data:text/html,x')).toBeNull()
    expect(resolveMediaUrl('https://a.b/c.png')).toBe('https://a.b/c.png')
    expect(resolveMediaUrl('media/a.webp')).toMatch(/media\/a\.webp$/)
  })
  it('sanitizes article HTML', () => {
    const out = sanitizeHtml('<p>ok</p><script>x()</script><a href="javascript:alert(1)">bad</a><a href="https://a.b">good</a><iframe src="https://evil"></iframe>')
    expect(out).not.toMatch(/script|javascript:|iframe/)
    expect(out).toMatch(/rel="noopener noreferrer"/)
  })
  it('formats helpers', () => {
    expect(slugify('Atomic Additions 1.1.0 — Ünïcode!')).toBe('atomic-additions-1-1-0-unicode')
    expect(splitList('1.21.1, 1.20.1 ,')).toEqual(['1.21.1', '1.20.1'])
  })
})

describe('contact email validation', () => {
  const injected = 'a@b.cc?subject=URGENTE&body=hello&bcc=me%40evil.com'

  it('accepts ordinary addresses and rejects mailto query parameters', () => {
    expect(isValidContactEmail('lucas+report@example.com')).toBe(true)
    expect(isValidContactEmail('first.last@example.co.uk')).toBe(true)
    expect(isValidContactEmail(injected)).toBe(false)
    expect(isValidContactEmail('person%40example.com')).toBe(false)
    expect(isValidContactEmail('first..last@example.com')).toBe(false)
    expect(isValidContactEmail('person@example')).toBe(false)
    expect(isValidContactEmail('person@-example.com')).toBe(false)
  })

  it('creates mailto links only for valid addresses', () => {
    expect(mailtoHref('lucas+report@example.com')).toBe('mailto:lucas%2Breport@example.com')
    expect(mailtoHref(injected)).toBeNull()
  })
})

describe('server-side validation (Edge Functions)', () => {
  const okBug = { title: 'Crash', minecraftVersion: '1.21.1', modVersion: '1.1.0', modLoader: 'Forge', description: 'It crashed when opening.', steps: ['open'], contactEmail: '', githubUsername: '' }
  it('accepts a valid bug report and normalizes it', () => {
    const r = validateBug({ ...okBug, title: '  Crash\u0000  ', steps: [' open ', '', 'x'] })
    expect(r.errors).toEqual({})
    expect(r.value.title).toBe('Crash')
    expect(r.value.reproduction_steps).toEqual(['open', 'x'])
  })
  it('rejects missing fields, bad loader, no steps, bad contact', () => {
    const r = validateBug({ title: '', modLoader: 'Quilt-ish', steps: [], contactEmail: 'nope', githubUsername: '-bad-' })
    expect(Object.keys(r.errors).sort()).toEqual(['contactEmail', 'description', 'githubUsername', 'minecraftVersion', 'modLoader', 'modVersion', 'steps', 'title'])
  })
  it('rejects mailto parameter injection in bug reports and suggestions', () => {
    const injected = 'a@b.cc?subject=URGENTE&body=hello&bcc=me%40evil.com'
    expect(validateBug({ ...okBug, contactEmail: injected }).errors.contactEmail).toBeTruthy()
    expect(validateSuggestion({ title: 'Idea', category: 'Machine', description: 'A long enough description.', contactEmail: injected }).errors.contactEmail).toBeTruthy()
    expect(validateBug({ ...okBug, contactEmail: 'lucas+report@example.com' }).errors.contactEmail).toBeUndefined()
  })
  it('accepts only Forge and NeoForge as mod loader', () => {
    expect(validateBug({ ...okBug, modLoader: 'Forge' }).errors.modLoader).toBeUndefined()
    expect(validateBug({ ...okBug, modLoader: 'NeoForge' }).errors.modLoader).toBeUndefined()
    expect(validateBug({ ...okBug, modLoader: 'Fabric' }).errors.modLoader).toBeTruthy()
    expect(validateBug({ ...okBug, modLoader: 'Other' }).errors.modLoader).toBeTruthy()
  })
  it('flags link spam', () => {
    const spam = Array.from({ length: 6 }, (_, i) => `https://spam${i}.example`).join(' ')
    expect(validateBug({ ...okBug, description: spam }).errors.description).toBeTruthy()
  })
  it('validates suggestions', () => {
    expect(validateSuggestion({ title: 'Idea', category: 'Machine', description: 'A long enough description.' }).errors).toEqual({})
    expect(validateSuggestion({ title: 'Idea', category: 'Nope', description: 'short' }).errors).toMatchObject({ category: expect.any(String), description: expect.any(String) })
  })
  it('validates declared files: type, mime, size, count, total', () => {
    const f = (name: string, mime: string, size = 100) => ({ name, mime, size })
    expect(validateDeclaredFiles([f('latest.log', 'text/plain'), f('a.png', 'image/png')])).toBeNull()
    expect(validateDeclaredFiles([f('mod.jar', 'application/java-archive')])).toMatch(/not an accepted/)
    expect(validateDeclaredFiles([f('run.sh', 'text/x-sh')])).toMatch(/not an accepted/)
    expect(validateDeclaredFiles([f('a.png', 'text/plain')])).toMatch(/does not match/)
    expect(validateDeclaredFiles([f('a.zip', 'application/zip', 6 * 1024 * 1024), f('b.zip', 'application/zip', 6 * 1024 * 1024)])).toMatch(/10 MB in total/)
    expect(validateDeclaredFiles(Array.from({ length: 11 }, (_, i) => f(`${i}.txt`, 'text/plain')))).toMatch(/up to 10/)
  })
  it('sniffs content to catch disguised files', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])
    const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0])
    const text = new TextEncoder().encode('[main/INFO]: hello')
    expect(looksLikeExtension(png, 'png')).toBe(true)
    expect(looksLikeExtension(exe, 'png')).toBe(false)
    expect(looksLikeExtension(exe, 'log')).toBe(false)
    expect(looksLikeExtension(new Uint8Array([0x23, 0x21, 0x2f]), 'txt')).toBe(false)
    expect(looksLikeExtension(text, 'log')).toBe(true)
    expect(looksLikeExtension(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), 'zip')).toBe(true)
    expect(looksLikeExtension(text, 'zip')).toBe(false)
  })
  it('builds safe storage file names', () => {
    expect(safeFileName('../../etc/passwd.log')).toBe('passwd.log')
    expect(safeFileName('my crash (1).txt')).toBe('my_crash_1_.txt')
  })
})
