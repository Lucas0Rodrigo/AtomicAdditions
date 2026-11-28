import { useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, FileImage, FileText, UploadCloud, X } from 'lucide-react'
import { siteConfig } from '@/config/site'
import { formatBytes } from '@/lib/format'
import { ACCEPT_ATTR, type LocalFile } from '@/lib/uploads'

interface Props {
  id: string
  label: string
  description: string
  files: LocalFile[]
  notice: string | null
  disabled?: boolean
  onAdd: (files: File[]) => void
  onRemove: (id: string) => void
}

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp']

export function FileDropzone({ id, label, description, files, notice, disabled, onAdd, onRemove }: Props) {
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const used = files.reduce((n, f) => n + f.size, 0)

  return (
    <div>
      <span className="label" id={`${id}-label`}>{label}</span>

      <label
        htmlFor={id}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (!disabled) onAdd(Array.from(e.dataTransfer.files))
        }}
        className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-md border border-dashed px-4 py-7 text-center transition-colors focus-within:border-accent focus-within:ring-1 focus-within:ring-accent
          ${dragging ? 'border-accent bg-accent-deep/60' : 'border-line-strong bg-ink-950 hover:border-fg-faint/70'}
          ${disabled ? 'pointer-events-none opacity-60' : ''}`}
      >
        <UploadCloud className="h-5 w-5 text-fg-dim" aria-hidden />
        <span className="text-[15px] text-fg">
          Drop files here or <span className="text-accent underline decoration-accent/40 underline-offset-2">browse files</span>
        </span>
        <span className="text-[13px] text-fg-faint">{description}</span>
        <input
          ref={input}
          id={id}
          type="file"
          multiple
          accept={ACCEPT_ATTR}
          disabled={disabled}
          className="sr-only"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-help`}
          onChange={(e) => {
            onAdd(Array.from(e.target.files ?? []))
            e.target.value = '' // allow picking the same file again
          }}
        />
      </label>

      <p id={`${id}-help`} className="mt-1.5 text-[13px] text-fg-faint">
        Accepted: {siteConfig.upload.extensions.map((e) => `.${e}`).join(' ')}. {formatBytes(used)} of {formatBytes(siteConfig.upload.maxTotalBytes)} used.
      </p>
      {notice && <p role="alert" className="mt-1.5 text-[13px] text-danger">{notice}</p>}

      {files.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Attached files">
          {files.map((f) => (
            <li key={f.id} className="rounded-md border border-line bg-ink-950 px-3 py-2.5">
              <div className="flex items-center gap-3">
                {IMAGE_EXT.includes(f.ext) ? <FileImage className="h-4 w-4 shrink-0 text-fg-dim" aria-hidden /> : <FileText className="h-4 w-4 shrink-0 text-fg-dim" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-fg" title={f.name}>{f.name}</p>
                  <p className="text-xs text-fg-faint">
                    <span className="font-mono uppercase">{f.ext}</span>, {formatBytes(f.size)}
                    {f.status === 'uploading' && <span className="text-accent">, uploading {f.progress}%</span>}
                  </p>
                </div>
                {f.status === 'done' && <CheckCircle2 className="h-4 w-4 shrink-0 text-mint" aria-label="Uploaded" />}
                {f.status === 'error' && <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-label="Upload failed" />}
                <button
                  type="button"
                  onClick={() => onRemove(f.id)}
                  disabled={f.status === 'uploading'}
                  className="rounded p-1 text-fg-faint hover:bg-ink-700 hover:text-fg disabled:opacity-40"
                  aria-label={`Remove ${f.name}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {f.status === 'uploading' && (
                <div className="mt-2 h-1 overflow-hidden rounded bg-ink-700" role="progressbar" aria-label={`Uploading ${f.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={f.progress}>
                  <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${f.progress}%` }} />
                </div>
              )}
              {f.status === 'error' && f.error && <p className="mt-1.5 text-xs text-danger">{f.error}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
