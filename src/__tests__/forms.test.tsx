import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/config/site', async (orig) => {
  const m = await orig<typeof import('@/config/site')>()
  return { ...m, siteConfig: { ...m.siteConfig, turnstileSiteKey: 'test-key' } }
})
vi.mock('@/components/ui/Turnstile', async () => {
  const React = await import('react')
  return {
    Turnstile: React.forwardRef<{ reset: () => void }, { onToken: (t: string | null) => void }>(function T({ onToken }, ref) {
      React.useImperativeHandle(ref, () => ({ reset: () => onToken('tok-' + Math.random()) }))
      React.useEffect(() => { onToken('tok-initial') }, [onToken])
      return <div data-testid="turnstile" />
    }),
  }
})
const prepareUploads = vi.fn()
const uploadToSignedUrl = vi.fn()
const submitSubmission = vi.fn()
vi.mock('@/services/submissions', async (orig) => {
  const m = await orig<typeof import('@/services/submissions')>()
  return {
    ...m,
    prepareUploads: (...a: unknown[]) => prepareUploads(...a),
    uploadToSignedUrl: (...a: unknown[]) => uploadToSignedUrl(...a),
    submitSubmission: (...a: unknown[]) => submitSubmission(...a),
  }
})

import { BugReportForm } from '@/components/site/BugReportForm'
import { ReportSection } from '@/components/site/ReportSection'
import { SuggestionForm } from '@/components/site/SuggestionForm'
import { SubmissionError } from '@/services/submissions'
import { ToastProvider } from '@/components/ui/Toast'

const r = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>)

const ue = () => userEvent.setup({ applyAccept: false })

beforeEach(() => {
  prepareUploads.mockReset(); uploadToSignedUrl.mockReset(); submitSubmission.mockReset()
  prepareUploads.mockImplementation(async (_k: string, files: unknown[]) => ({
    ticket: 'ticket-1', expiresAt: Math.floor(Date.now() / 1000) + 1800,
    uploads: files.map((_f, index) => ({ index, signedUrl: `https://x.supabase.co/upload/${index}` })),
  }))
  uploadToSignedUrl.mockResolvedValue(undefined)
})

async function fillBug(user: ReturnType<typeof ue>) {
  await user.type(screen.getByLabelText(/bug title/i), 'Crash when opening reactor')
  await user.type(screen.getByLabelText(/minecraft version/i), '1.21.1')
  await user.type(screen.getByLabelText(/^mod version/i), '1.1.0')
  await user.selectOptions(screen.getByLabelText(/mod loader/i), 'NeoForge')
  await user.type(screen.getByLabelText(/what happened/i), 'The game crashed when I opened the AMR without power.')
  await user.type(screen.getByLabelText('Step 1'), 'Open the AMR GUI')
}

describe('BugReportForm', () => {
  it('validates required fields and does not call the backend', async () => {
    const user = ue()
    r(<BugReportForm />)
    await user.click(screen.getByRole('button', { name: 'Submit a report' }))
    expect(await screen.findByText('Give the bug a short, clear title.')).toBeTruthy()
    expect(screen.getByText('Tell us the Minecraft version.')).toBeTruthy()
    expect(screen.getByText('Tell us the Atomic Additions version.')).toBeTruthy()
    expect(screen.getByText('Choose a mod loader.')).toBeTruthy()
    expect(screen.getByText('Add at least one step to reproduce the issue.')).toBeTruthy()
    expect(prepareUploads).not.toHaveBeenCalled()
  })

  it('offers only Forge and NeoForge as mod loader', () => {
    r(<BugReportForm />)
    const select = screen.getByLabelText(/mod loader/i) as HTMLSelectElement
    expect([...select.options].filter((o) => !o.disabled).map((o) => o.textContent)).toEqual(['Forge', 'NeoForge'])
  })

  it('adds, removes and reorders reproduction steps', async () => {
    const user = ue()
    r(<BugReportForm />)
    const inputs = () => screen.getAllByLabelText(/^Step \d+$/) as HTMLInputElement[]
    expect(inputs()).toHaveLength(3)
    await user.type(inputs()[0], 'first'); await user.type(inputs()[1], 'second')
    await user.click(screen.getByRole('button', { name: 'Add a step' }))
    expect(inputs()).toHaveLength(4)
    await user.click(screen.getByRole('button', { name: 'Move step 1 down' }))
    expect(inputs().map((i) => i.value).slice(0, 2)).toEqual(['second', 'first'])
    await user.click(screen.getByRole('button', { name: 'Remove step 4' }))
    expect(inputs()).toHaveLength(3)
  })

  it('rejects unsafe files and accepts logs', async () => {
    const user = ue()
    r(<BugReportForm />)
    const input = screen.getByLabelText(/logs & screenshots/i, { selector: 'input' }) as HTMLInputElement
    await user.upload(input, [new File(['x'], 'evil.jar'), new File(['x'], 'run.exe'), new File(['x'], 'inject.html')])
    expect(screen.getByRole('alert').textContent).toMatch(/evil\.jar.*not accepted/)
    expect(screen.queryByLabelText('Attached files')).toBeNull()
    await user.upload(input, new File(['log line'], 'latest.log'))
    const list = screen.getByRole('list', { name: 'Attached files' })
    expect(within(list).getByText('latest.log')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Remove latest.log' }))
    expect(screen.queryByRole('list', { name: 'Attached files' })).toBeNull()
  })

  it('enforces the 10 MB total', async () => {
    const user = ue()
    r(<BugReportForm />)
    const input = screen.getByLabelText(/logs & screenshots/i, { selector: 'input' }) as HTMLInputElement
    const big = (name: string, mb: number) => { const f = new File(['x'], name); Object.defineProperty(f, 'size', { value: mb * 1024 * 1024 }); return f }
    await user.upload(input, [big('a.zip', 6), big('b.zip', 6)])
    expect(screen.getByRole('alert').textContent).toMatch(/b\.zip.*10\.0 MB total limit/)
    expect(screen.getAllByText(/a\.zip/).length).toBeGreaterThan(0)
  })

  it('submits: prepare, upload, submit, then shows the backend-generated ID', async () => {
    submitSubmission.mockResolvedValue({ reference: 'AA-2026-0001' })
    const user = ue()
    r(<BugReportForm />)
    await fillBug(user)
    await user.upload(screen.getByLabelText(/logs & screenshots/i, { selector: 'input' }), new File(['log'], 'latest.log'))
    const button = screen.getByRole('button', { name: 'Submit a report' })
    await user.dblClick(button) // double click must not duplicate the submission
    expect(await screen.findByText('Report submitted successfully.')).toBeTruthy()
    expect(screen.getByText('AA-2026-0001')).toBeTruthy()
    expect(prepareUploads).toHaveBeenCalledTimes(1)
    expect(prepareUploads.mock.calls[0][0]).toBe('bug')
    expect(prepareUploads.mock.calls[0][2]).toBe('tok-initial')
    expect(uploadToSignedUrl).toHaveBeenCalledTimes(1)
    expect(submitSubmission).toHaveBeenCalledTimes(1)
    const [kind, ticket, fields] = submitSubmission.mock.calls[0]
    expect(kind).toBe('bug'); expect(ticket).toBe('ticket-1')
    expect(fields).toMatchObject({ title: 'Crash when opening reactor', modLoader: 'NeoForge', steps: ['Open the AMR GUI'] })
  })

  it('keeps the data after a failure and retries without re-uploading', async () => {
    submitSubmission
      .mockRejectedValueOnce(new SubmissionError('Something went wrong on our side.', 'server_error'))
      .mockResolvedValueOnce({ reference: 'AA-2026-0002' })
    const user = ue()
    r(<BugReportForm />)
    await fillBug(user)
    await user.upload(screen.getByLabelText(/logs & screenshots/i, { selector: 'input' }), new File(['log'], 'latest.log'))
    await user.click(screen.getByRole('button', { name: 'Submit a report' }))
    expect(await screen.findByText(/Something went wrong on our side/)).toBeTruthy()
    expect((screen.getByLabelText(/bug title/i) as HTMLInputElement).value).toBe('Crash when opening reactor')
    await user.click(screen.getByRole('button', { name: 'Submit a report' }))
    expect(await screen.findByText('AA-2026-0002')).toBeTruthy()
    expect(prepareUploads).toHaveBeenCalledTimes(1)   // ticket reused
    expect(uploadToSignedUrl).toHaveBeenCalledTimes(1) // file not uploaded twice
    expect(submitSubmission).toHaveBeenCalledTimes(2)
  })

  it('shows server-side field errors on the matching fields', async () => {
    submitSubmission.mockRejectedValueOnce(new SubmissionError('Please fix the highlighted fields.', 'validation_failed', { title: 'Server says the title is bad.' }))
    const user = ue()
    r(<BugReportForm />)
    await fillBug(user)
    await user.click(screen.getByRole('button', { name: 'Submit a report' }))
    expect(await screen.findByText('Server says the title is bad.')).toBeTruthy()
  })
})

describe('SuggestionForm', () => {
  it('validates, then submits and shows the generated ID and notice', async () => {
    submitSubmission.mockResolvedValue({ reference: 'AS-2026-0001' })
    const user = ue()
    r(<SuggestionForm />)
    await user.click(screen.getByRole('button', { name: 'Submit a suggestion' }))
    expect(await screen.findByText('Give your idea a short title.')).toBeTruthy()
    expect(screen.getByText('Choose a category.')).toBeTruthy()
    await user.type(screen.getByLabelText(/suggestion title/i), 'Osmium gas')
    await user.selectOptions(screen.getByLabelText(/^category/i), 'Material')
    await user.type(screen.getByLabelText(/tell us about your idea/i), 'A new gas that could be fused with Rhenium.')
    await user.click(screen.getByRole('button', { name: 'Submit a suggestion' }))
    await waitFor(() => expect(screen.getByText('Suggestion submitted successfully.')).toBeTruthy())
    expect(screen.getByText('AS-2026-0001')).toBeTruthy()
    expect(screen.getAllByText(/do not represent official development plans/).length).toBeGreaterThan(0)
    expect(submitSubmission.mock.calls[0][0]).toBe('suggestion')
  })

  it('lists every required category', () => {
    r(<SuggestionForm />)
    const select = screen.getByLabelText(/^category/i) as HTMLSelectElement
    expect([...select.options].map((o) => o.textContent)).toEqual(['Choose a category', 'Material', 'Reaction', 'Machine', 'Gameplay', 'Balancing', 'Quality of life', 'Other'])
  })
})

describe('ReportSection', () => {
  it('shows one form at a time and lets the visitor switch', async () => {
    const user = ue()
    r(<ReportSection />)
    expect(screen.getByRole('tab', { name: 'Report a bug', selected: true })).toBeTruthy()
    expect(screen.getByText('Found a bug?')).toBeTruthy()
    expect(screen.queryByText('Have an idea?')).toBeNull()
    await user.click(screen.getByRole('tab', { name: 'Suggest an idea' }))
    expect(screen.getByText('Have an idea?')).toBeTruthy()
    expect(screen.queryByText('Found a bug?')).toBeNull()
  })
})
