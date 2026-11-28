import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, fieldProps } from '@/components/ui/Field'
import { Spinner } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { errorMessage } from '@/lib/supabase'
import { MediaEmbed } from '@/components/site/MediaEmbed'
import { parseVideoUrl } from '@/lib/video'
import { fetchTrailerUrl } from '@/services/changelog'
import { saveTrailerUrl } from '@/services/admin'
import { PageTitle } from './AdminShell'

export function SettingsPage() {
  const toast = useToast()
  const [url, setUrl] = useState('')
  const [saved, setSaved] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchTrailerUrl().then((v) => { setUrl(v); setSaved(v) }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false))
  }, [])

  async function save() {
    const value = url.trim()
    if (value && !parseVideoUrl(value)) return setError('Use a valid https:// video address (YouTube, Vimeo or a direct video file).')
    setError('')
    setSaving(true)
    try {
      await saveTrailerUrl(value)
      setSaved(value)
      setUrl(value)
      toast.success(value ? 'Trailer saved. It is live on the home page.' : 'Trailer removed. The home page shows “Coming soon”.')
    } catch (e) {
      toast.error(`Could not save: ${errorMessage(e)}`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Spinner label="Loading settings" />

  return (
    <>
      <PageTitle title="Settings" subtitle="Site-wide options." />
      <section className="max-w-2xl space-y-4">
        <h2 className="font-display text-2xl font-semibold">Official trailer</h2>
        <Field id="trailer" label="Trailer video link" error={error} hint="YouTube, Vimeo or a direct .mp4 / .webm file. Leave empty to show “Coming soon”.">
          <input {...fieldProps('trailer', error, true)} className="input" value={url} onChange={(e) => { setUrl(e.target.value); setError('') }} placeholder="https://www.youtube.com/watch?v=…" />
        </Field>
        <Button variant="primary" loading={saving} disabled={url.trim() === saved} onClick={() => void save()}>Save trailer</Button>
        {saved && parseVideoUrl(saved) && (
          <div className="pt-4">
            <p className="mb-2 text-[13px] text-fg-faint">Current trailer</p>
            <MediaEmbed url={saved} title="Trailer preview" />
          </div>
        )}
      </section>
    </>
  )
}
