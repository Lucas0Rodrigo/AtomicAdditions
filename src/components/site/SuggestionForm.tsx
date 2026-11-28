import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, fieldProps } from '@/components/ui/Field'
import { Turnstile } from '@/components/ui/Turnstile'
import { siteConfig } from '@/config/site'
import { useSubmitFlow } from '@/hooks/useSubmitFlow'
import { FileDropzone } from './FileDropzone'
import { SubmissionSuccess } from './SubmissionSuccess'
import { ContactFields, HoneyPot, REQUIRED_NOTE, validateContact } from './formParts'

const initial = { title: '', category: '', description: '', contactEmail: '', githubUsername: '' }

export function SuggestionForm() {
  const flow = useSubmitFlow('suggestion')
  const [v, setV] = useState(initial)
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
    if (v.title.trim().length < 3) e.title = 'Give your idea a short title.'
    if (!v.category) e.category = 'Choose a category.'
    if (v.description.trim().length < 10) e.description = 'Tell us a bit more about your idea.'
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
    const serverErrors = await flow.submit({ ...v }, website)
    if (serverErrors) setErrors(serverErrors)
  }

  function reset() {
    setV(initial)
    setErrors({})
    setWebsite('')
    flow.startOver()
  }

  return (
    <div className="rounded-xl border border-line-strong bg-ink-800 p-6 sm:p-8">
      <h3 className="font-display text-4xl font-semibold leading-none">Have an idea?</h3>
      <p className="mt-3 text-[15px] text-fg-dim">Suggest a material, reaction, machine or a better way to play.</p>

      {flow.reference ? (
        <SubmissionSuccess
          heading="Suggestion submitted successfully."
          idLabel="Your suggestion ID"
          reference={flow.reference}
          note="Community suggestions are reviewed, but do not represent official development plans."
          again="Submit another suggestion"
          onAgain={reset}
        />
      ) : (
        <form ref={form} onSubmit={(e) => void onSubmit(e)} noValidate className="mt-7 space-y-5">
          <Field id="sug-title" label="Suggestion title" required error={errors.title}>
            <input {...fieldProps('sug-title', errors.title, false, true)} className="input" maxLength={140} value={v.title} onChange={set('title')} placeholder="What would you like to see?" disabled={flow.busy} autoComplete="off" />
          </Field>

          <Field id="sug-category" label="Category" required error={errors.category}>
            <select {...fieldProps('sug-category', errors.category, false, true)} className="input" value={v.category} onChange={set('category')} disabled={flow.busy}>
              <option value="" disabled>Choose a category</option>
              {siteConfig.suggestionCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>

          <Field
            id="sug-desc"
            label="Tell us about your idea"
            required
            error={errors.description}
            hint="What would you like to see, how should it work, what problem does it solve and how would it improve the experience?"
          >
            <textarea {...fieldProps('sug-desc', errors.description, true, true)} className="input" rows={7} maxLength={5000} value={v.description} onChange={set('description')} placeholder={'What should it do? How would it improve the experience?\n\nInclude examples or explain how it fits into the mod.'} disabled={flow.busy} />
          </Field>

          <FileDropzone
            id="sug-files"
            label="Supporting files (optional)"
            description="Images and supporting files up to 10 MB"
            files={flow.attachments.files}
            notice={flow.attachments.notice}
            disabled={flow.busy}
            onAdd={flow.attachments.add}
            onRemove={flow.attachments.remove}
          />

          <ContactFields idPrefix="sug" values={v} errors={errors} disabled={flow.busy} onChange={set} />
          <HoneyPot value={website} onChange={setWebsite} />

          <div className="rounded-md border border-accent/25 bg-accent-deep/60 px-4 py-3.5">
            <p className="text-[14.5px] font-semibold text-fg">A little detail goes a long way.</p>
            <p className="mt-1 text-[14px] leading-relaxed text-fg-dim">
              Explain the problem your idea solves, not just the feature itself. Community suggestions are reviewed, but do not represent official development plans.
            </p>
          </div>

          <p className="text-[13px] leading-relaxed text-fg-faint">{REQUIRED_NOTE}</p>
          <Turnstile ref={flow.captchaRef} onToken={onToken} />
          {flow.error && <p role="alert" className="rounded-md border border-danger/30 bg-danger-deep px-3.5 py-3 text-sm text-fg">{flow.error}</p>}

          <Button type="submit" variant="primary" className="w-full py-3" loading={flow.busy} disabled={!siteConfig.turnstileSiteKey}>
            {flow.busy ? 'Submitting…' : 'Submit a suggestion'}
          </Button>
        </form>
      )}
    </div>
  )
}
