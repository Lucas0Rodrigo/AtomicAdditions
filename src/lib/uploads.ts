import { siteConfig } from '@/config/site'
import { formatBytes, uid } from './format'

const MIME_BY_EXT: Record<string, string> = {
  log: 'text/plain',
  txt: 'text/plain',
  json: 'application/json',
  zip: 'application/zip',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

export type FileStatus = 'ready' | 'uploading' | 'done' | 'error'

export interface LocalFile {
  id: string
  file: File
  name: string
  ext: string
  size: number
  mime: string
  status: FileStatus
  progress: number
  error?: string
}

export const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '')
export const ACCEPT_ATTR = siteConfig.upload.extensions.map((e) => `.${e}`).join(',')

/**
 * Filters a batch of dropped/selected files against the type, size and count
 * rules. The server enforces the same rules again; this is only for fast feedback.
 */
export function acceptFiles(existing: LocalFile[], incoming: File[]): { accepted: LocalFile[]; rejected: string[] } {
  const { extensions, maxFileBytes, maxTotalBytes, maxFiles } = siteConfig.upload
  const accepted: LocalFile[] = []
  const rejected: string[] = []
  let total = existing.reduce((n, f) => n + f.size, 0)
  let count = existing.length

  for (const file of incoming) {
    const ext = extOf(file.name)
    if (!extensions.includes(ext)) {
      rejected.push(`${file.name}: .${ext || 'unknown'} files are not accepted`)
    } else if (file.size === 0) {
      rejected.push(`${file.name}: the file is empty`)
    } else if (file.size > maxFileBytes) {
      rejected.push(`${file.name}: larger than ${formatBytes(maxFileBytes)}`)
    } else if (existing.some((f) => f.name === file.name && f.size === file.size) || accepted.some((f) => f.name === file.name && f.size === file.size)) {
      rejected.push(`${file.name}: already attached`)
    } else if (count >= maxFiles) {
      rejected.push(`${file.name}: up to ${maxFiles} files per submission`)
    } else if (total + file.size > maxTotalBytes) {
      rejected.push(`${file.name}: would exceed the ${formatBytes(maxTotalBytes)} total limit`)
    } else {
      const mime = MIME_BY_EXT[ext]
      accepted.push({
        id: uid(),
        // Re-wrapping gives the blob the canonical MIME type, because browsers
        // often leave .log and .json empty or generic.
        file: new File([file], file.name, { type: mime }),
        name: file.name,
        ext,
        size: file.size,
        mime,
        status: 'ready',
        progress: 0,
      })
      total += file.size
      count += 1
    }
  }
  return { accepted, rejected }
}
