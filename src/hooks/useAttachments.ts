import { useCallback, useState } from 'react'
import { acceptFiles, type FileStatus, type LocalFile } from '@/lib/uploads'

export function useAttachments() {
  const [files, setFiles] = useState<LocalFile[]>([])
  const [notice, setNotice] = useState<string | null>(null)

  const add = useCallback((incoming: File[]) => {
    setFiles((current) => {
      const { accepted, rejected } = acceptFiles(current, incoming)
      setNotice(rejected.length ? rejected.join('. ') + '.' : null)
      return [...current, ...accepted]
    })
  }, [])

  const remove = useCallback((id: string) => {
    setFiles((current) => current.filter((f) => f.id !== id))
    setNotice(null)
  }, [])

  const patch = useCallback((id: string, change: Partial<LocalFile>) => {
    setFiles((current) => current.map((f) => (f.id === id ? { ...f, ...change } : f)))
  }, [])

  const setStatus = useCallback(
    (id: string, status: FileStatus, progress = 0, error?: string) => patch(id, { status, progress, error }),
    [patch],
  )
  const setProgress = useCallback((id: string, progress: number) => patch(id, { progress }), [patch])
  const resetStatuses = useCallback(
    () => setFiles((current) => current.map((f) => ({ ...f, status: 'ready', progress: 0, error: undefined }))),
    [],
  )
  const reset = useCallback(() => {
    setFiles([])
    setNotice(null)
  }, [])

  return { files, notice, add, remove, setStatus, setProgress, resetStatuses, reset }
}
