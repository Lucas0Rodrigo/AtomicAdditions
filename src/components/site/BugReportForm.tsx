import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, fieldProps } from '@/components/ui/Field'
import { Turnstile } from '@/components/ui/Turnstile'
import { siteConfig } from '@/config/site'
import { useSubmitFlow } from '@/hooks/useSubmitFlow'
import { FileDropzone } from './FileDropzone'
import { newStep, StepsEditor, type Step } from './StepsEditor'
import { SubmissionSuccess } from './SubmissionSuccess'
import { ContactFields, HoneyPot, REQUIRED_NOTE, validateContact } from './formParts'

const initial = { title: '', minecraftVersion: '', modVersion: '', modLoader: '', otherLoader: '', description: '', contactEmail: '', githubUsername: '' }
const freshSteps = () => [newStep(), newStep(), newStep()]

export function BugReportForm() {
  const flow = useSubmitFlow('bug')
  const [v, setV] = useState(initial)
  const [steps, setSteps] = useState<Step[]>(freshSteps)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [website, setWebsite] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const onToken = useCallback((t: string | null) => flow.setCaptchaToken(t), [flow.setCaptchaToken]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof typeof initial) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setV((cur) => ({ ...cur, [k]: e.target.value }))
    if (errors[k]) setErrors(({ [k]: _drop, ...rest }) => rest)
  }

  function validate() {
    const e: Record<string, string> = {}
    if (v.title.trim().length < 3) e.title = 'Give the bug a short, clear title.'
    if (!v.minecraftVersion.trim()) e.minecraftVersion = 'Tell us the Minecraft version.'
    if (!v.modVersion.trim()) e.modVersion = 'Tell us the Atomic Additions version.'
    if (!v.modLoader) e.modLoader = 'Choose a mod loader.'
    if (v.modLoader === 'Other' && !v.otherLoader.trim()) e.otherLoader = 'Specify the mod loader.'
    if (v.description.trim().length < 10) e.description = 'Describe what happened (at least a sentence).'
    if (steps.every((s) => !s.text.trim())) e.steps = 'Add at least one step to reproduce the issue.'
    return { ...e, ...validateContact(v.contactEmail, v.githubUsername) }
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (flow.busy) return
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) {
      setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
      return
    }
    const serverErrors = await flow.submit(
      { ...v, steps: steps.map((s) => s.text.trim()).filter(Boolean) },
      website,
    )
    if (serverErrors) setErrors(serverErrors)
  }

  function reset() {
    setV(initial)
    setSteps(freshSteps())
    setErrors({})
    setWebsite('')
    flow.startOver()
  }

  return (
    <div className="rounded-xl border border-line-strong bg-ink-800 p-6 sm:p-8">
      <h3 className="font-display text-4xl font-semibold leading-none">Found a bug?</h3>
      <p className="mt-3 text-[15px] text-fg-dim">Help us reproduce unexpected behavior, crashes or compatibility issues.</p>

      {flow.reference ? (
        <SubmissionSuccess
          heading="Report submitted successfully."
          idLabel="Your report ID"
          reference={flow.reference}
          note="Keep this ID if you want to refer to the report later."
          again="Submit another report"
          onAgain={reset}
        />
      ) : (
        <form ref={form} onSubmit={(e) => void onSubmit(e)} noValidate className="mt-7 space-y-5">
          <Field id="bug-title" label="Bug title" required error={errors.title}>
            <input {...fieldProps('bug-title', errors.title, false, true)} className="input" maxLength={140} value={v.title} onChange={set('title')} placeholder="Give the issue a short, clear title" disabled={flow.busy} autoComplete="off" />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="bug-mc" label="Minecraft version" required error={errors.minecraftVersion}>
              <input {...fieldProps('bug-mc', errors.minecraftVersion, false, true)} list="bug-mc-list" className="input" maxLength={40} value={v.minecraftVersion} onChange={set('minecraftVersion')} placeholder="e.g. 1.21.1" disabled={flow.busy} autoComplete="off" />
              <datalist id="bug-mc-list">{siteConfig.minecraftVersions.map((x) => <option key={x} value={x} />)}</datalist>
            </Field>
            <Field id="bug-mod" label="Mod version" required error={errors.modVersion}>
              <input {...fieldProps('bug-mod', errors.modVersion, false, true)} list="bug-mod-list" className="input" maxLength={40} value={v.modVersion} onChange={set('modVersion')} placeholder="e.g. 1.1.0" disabled={flow.busy} autoComplete="off" />
              <datalist id="bug-mod-list">{siteConfig.modVersions.map((x) => <option key={x} value={x} />)}</datalist>
            </Field>
          </div>

          <Field id="bug-loader" label="Mod loader" required error={errors.modLoader}>
            <select {...fieldProps('bug-loader', errors.modLoader, false, true)} className="input" value={v.modLoader} onChange={set('modLoader')} disabled={flow.busy}>
              <option value="" disabled>Forge / NeoForge / Fabric / Other</option>
              {siteConfig.modLoaders.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
          {v.modLoader === 'Other' && (
            <Field id="bug-other-loader" label="Which loader?" required error={errors.otherLoader}>
              <input {...fieldProps('bug-other-loader', errors.otherLoader, false, true)} className="input" maxLength={60} value={v.otherLoader} onChange={set('otherLoader')} placeholder="e.g. Quilt" disabled={flow.busy} autoComplete="off" />
            </Field>
          )}

          <Field id="bug-desc" label="What happened?" required error={errors.description} hint="Include what you were doing, what you expected to happen, and what actually happened.">
            <textarea {...fieldProps('bug-desc', errors.description, true, true)} className="input" rows={5} maxLength={5000} value={v.description} onChange={set('description')} placeholder="Describe the issue, what you expected, and what happened instead." disabled={flow.busy} />
          </Field>

          <StepsEditor idPrefix="bug-step" steps={steps} error={errors.steps} disabled={flow.busy} onChange={(s) => { setSteps(s); if (errors.steps) setErrors(({ steps: _d, ...r }) => r) }} />

          <div>
            <FileDropzone
              id="bug-files"
              label="Logs & screenshots"
              description="Images, logs and crash reports up to 10 MB"
              files={flow.attachments.files}
              notice={flow.attachments.notice}
              disabled={flow.busy}
              onAdd={flow.attachments.add}
              onRemove={flow.attachments.remove}
            />
            <p className="mt-1.5 text-[13px] text-fg-dim">latest.log and crash reports are especially helpful for diagnosis.</p>
          </div>

          <ContactFields idPrefix="bug" values={v} errors={errors} disabled={flow.busy} onChange={set} />
          <HoneyPot value={website} onChange={setWebsite} />

          <p className="text-[13px] leading-relaxed text-fg-faint">{REQUIRED_NOTE}</p>
          <Turnstile ref={flow.captchaRef} onToken={onToken} />
          {flow.error && <p role="alert" className="rounded-md border border-danger/30 bg-danger-deep px-3.5 py-3 text-sm text-fg">{flow.error}</p>}

          <Button type="submit" variant="primary" className="w-full py-3" loading={flow.busy} disabled={!siteConfig.turnstileSiteKey}>
            {flow.busy ? 'Submitting…' : 'Submit a report'}
          </Button>
        </form>
      )}
    </div>
  )
}
