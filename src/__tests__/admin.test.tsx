import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { newest, oldest, post } from './fixtures'
import type { BugReport } from '@/lib/types'

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true, supabase: null,
  requireSupabase: () => { throw new Error('not used') },
  errorMessage: (e: unknown) => (e instanceof Error ? e.message : 'error'),
}))

const admin = vi.hoisted(() => ({
  getSession: vi.fn(), fetchAdminProfile: vi.fn(), onAuthChange: vi.fn(() => () => undefined), signIn: vi.fn(), signOut: vi.fn(),
  fetchDashboard: vi.fn(), listSubmissions: vi.fn(), fetchVersionFilters: vi.fn(), getSubmission: vi.fn(), updateSubmission: vi.fn(),
  deleteSubmission: vi.fn(), signedDownloadUrl: vi.fn(), listPosts: vi.fn(), getPost: vi.fn(), createPost: vi.fn(), updatePost: vi.fn(),
  setPostStatus: vi.fn(), deletePost: vi.fn(), uploadMedia: vi.fn(), saveTrailerUrl: vi.fn(),
}))
vi.mock('@/services/admin', () => admin)
vi.mock('@/services/changelog', () => ({ fetchTrailerUrl: async () => '', fetchPublishedPosts: vi.fn(), fetchPublishedPost: vi.fn() }))

import AdminApp from '@/pages/AdminApp'
import { ToastProvider } from '@/components/ui/Toast'

const renderAdmin = (path: string[] = []) => render(<ToastProvider><AdminApp path={path} /></ToastProvider>)
const bug: BugReport = {
  id: 'b1', public_reference: 'AA-2026-0001', title: 'Crash on open', minecraft_version: '1.21.1', mod_version: '1.1.0', mod_loader: 'Other', other_loader: 'Quilt',
  description: 'It <b>crashed</b> hard.', reproduction_steps: ['Open GUI', 'Crash'], contact_email: 'a@b.co', github_username: 'octocat',
  status: 'received', admin_notes: '', created_at: '2026-11-25T10:00:00Z', updated_at: '2026-11-25T10:00:00Z',
}

beforeEach(() => {
  Object.values(admin).forEach((f) => f.mockReset?.())
  admin.onAuthChange.mockReturnValue(() => undefined)
  admin.getSession.mockResolvedValue({ user: { id: 'u1' } })
  admin.fetchAdminProfile.mockResolvedValue({ display_name: 'Lucas' })
})

describe('admin gate', () => {
  it('shows the login form without a session and signs in', async () => {
    admin.getSession.mockResolvedValue(null)
    admin.signIn.mockResolvedValue(undefined)
    renderAdmin()
    await userEvent.type(await screen.findByLabelText('Email'), 'me@x.co')
    await userEvent.type(screen.getByLabelText('Password'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(admin.signIn).toHaveBeenCalledWith('me@x.co', 'secret')
  })

  it('shows a generic error for bad credentials', async () => {
    admin.getSession.mockResolvedValue(null)
    admin.signIn.mockRejectedValue(new Error('Invalid login credentials'))
    renderAdmin()
    await userEvent.type(await screen.findByLabelText('Email'), 'me@x.co')
    await userEvent.type(screen.getByLabelText('Password'), 'nope')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/did not work/)
  })

  it('blocks authenticated users that are not administrators', async () => {
    admin.fetchAdminProfile.mockResolvedValue(null)
    renderAdmin()
    expect(await screen.findByText('This account is not an administrator')).toBeTruthy()
    expect(admin.fetchDashboard).not.toHaveBeenCalled()
  })
})

describe('dashboard', () => {
  it('renders real numbers from the service', async () => {
    admin.fetchDashboard.mockResolvedValue({
      bugs: { total: 12, received: 5, under_review: 3, confirmed: 2, fixed: 1 }, suggestions: { total: 7, in_development: 2 },
      recentPosts: [{ id: 'p1', title: 'Atomic Additions 1.1.0', slug: 'v1-1-0', published_at: '2026-11-23T12:00:00Z', mod_version: '1.1.0' }],
      activity: [{ kind: 'bug', id: 'b1', label: 'AA-2026-0001 Crash', detail: 'Bug report received', at: '2026-11-25T10:00:00Z' }],
    })
    renderAdmin()
    expect(await screen.findByText('12')).toBeTruthy()
    expect(screen.getByText('Under review')).toBeTruthy()
    expect(screen.getByText('AA-2026-0001 Crash')).toBeTruthy()
    expect(screen.getByText('Atomic Additions 1.1.0')).toBeTruthy()
  })
})

describe('bug reports', () => {
  it('lists reports, filters by status and opens details', async () => {
    admin.fetchVersionFilters.mockResolvedValue({ minecraft: ['1.21.1'], mod: ['1.1.0'] })
    admin.listSubmissions.mockResolvedValue({ rows: [bug], total: 1 })
    renderAdmin(['reports'])
    expect(await screen.findByText('AA-2026-0001')).toBeTruthy()
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'confirmed')
    await waitFor(() => expect(admin.listSubmissions).toHaveBeenLastCalledWith('bug', expect.objectContaining({ status: 'confirmed', page: 1 })))
    await userEvent.click(screen.getByText('Crash on open'))
    expect(window.location.hash).toBe('#/admin/reports/b1')
  })

  it('detail view renders user input as text, saves status + private notes, and downloads via signed URL', async () => {
    admin.getSubmission.mockResolvedValue({ row: bug, attachments: [{ id: 'a1', bug_report_id: 'b1', suggestion_id: null, original_filename: 'latest.log', storage_path: 't/0-latest.log', mime_type: 'text/plain', file_size: 2048, created_at: '' }] })
    admin.updateSubmission.mockImplementation(async (_k, _id, patch) => ({ ...bug, ...patch }))
    admin.signedDownloadUrl.mockResolvedValue('https://x.supabase.co/signed')
    renderAdmin(['reports', 'b1'])
    expect(await screen.findByText(/It <b>crashed<\/b> hard\./)).toBeTruthy() // shown literally, never parsed as HTML
    expect(document.querySelector('b')).toBeNull()
    expect(screen.getByText('Other (Quilt)')).toBeTruthy()
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'confirmed')
    await userEvent.type(screen.getByLabelText('Private notes'), 'Reproduced locally.')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(admin.updateSubmission).toHaveBeenCalledWith('bug', 'b1', { status: 'confirmed', admin_notes: 'Reproduced locally.' }))
    await userEvent.click(screen.getByRole('button', { name: 'Download' }))
    await waitFor(() => expect(admin.signedDownloadUrl).toHaveBeenCalled())
  })

  it('asks for confirmation before deleting', async () => {
    admin.getSubmission.mockResolvedValue({ row: bug, attachments: [] })
    admin.deleteSubmission.mockResolvedValue(undefined)
    renderAdmin(['reports', 'b1'])
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(admin.deleteSubmission).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('dialog', { hidden: true })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete permanently' }))
    await waitFor(() => expect(admin.deleteSubmission).toHaveBeenCalledWith('bug', 'b1', []))
  })
})

describe('changelog management', () => {
  it('lists posts and publishes / unpublishes through the service', async () => {
    const draft = post({ id: 'd1', slug: 'draft-post', title: 'A draft', publication_status: 'draft', published_at: null, mod_version: null })
    admin.listPosts.mockResolvedValue([newest, draft])
    admin.setPostStatus.mockImplementation(async (id: string, status: string) => ({ ...(id === 'd1' ? draft : newest), publication_status: status }))
    renderAdmin(['changelog'])
    const draftRow = (await screen.findByText('A draft')).closest('tr')!
    await userEvent.click(within(draftRow).getByRole('button', { name: /^Publish$/ }))
    await waitFor(() => expect(admin.setPostStatus).toHaveBeenCalledWith('d1', 'published', null))
    const liveRow = screen.getByText(/1\.1\.0 — Advancements/).closest('tr')!
    await userEvent.click(within(liveRow).getByRole('button', { name: /Unpublish/ }))
    await waitFor(() => expect(admin.setPostStatus).toHaveBeenCalledWith(newest.id, 'draft', undefined))
  })

  it('creates a post as a draft, with generated slug and cleaned release notes', async () => {
    admin.createPost.mockImplementation(async (input) => ({ ...oldest, ...input, id: 'new-id', created_at: '', updated_at: '' }))
    renderAdmin(['changelog', 'new'])
    await userEvent.type(await screen.findByLabelText(/^Title/), 'Atomic Additions 1.2.0 — Big update')
    expect((screen.getByLabelText(/Link name/) as HTMLInputElement).value).toBe('atomic-additions-1-2-0-big-update')
    await userEvent.click(screen.getByRole('button', { name: 'Added' }))
    await userEvent.type(screen.getByLabelText('Items, one per line'), 'First thing{enter}{enter}Second thing')
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    await waitFor(() => expect(admin.createPost).toHaveBeenCalled())
    const input = admin.createPost.mock.calls[0][0]
    expect(input.publication_status).toBe('draft')
    expect(input.slug).toBe('atomic-additions-1-2-0-big-update')
    expect(input.structured_changes[0]).toMatchObject({ type: 'added', items: ['First thing', 'Second thing'] })
  })

  it('publishing stamps a publication date and a preview shows the entry', async () => {
    admin.getPost.mockResolvedValue({ ...newest, publication_status: 'draft', published_at: null })
    admin.updatePost.mockImplementation(async (_id, input) => ({ ...newest, ...input }))
    renderAdmin(['changelog', newest.id])
    await screen.findByDisplayValue(newest.title)
    await userEvent.click(screen.getByRole('tab', { name: 'Preview' }))
    expect(screen.getByText('This is how the post will look on the public changelog.')).toBeTruthy()
    await userEvent.click(screen.getByRole('tab', { name: 'Edit' }))
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }))
    await waitFor(() => expect(admin.updatePost).toHaveBeenCalled())
    const input = admin.updatePost.mock.calls[0][1]
    expect(input.publication_status).toBe('published')
    expect(input.published_at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('reports a duplicate slug clearly', async () => {
    admin.getPost.mockResolvedValue(newest)
    admin.updatePost.mockRejectedValue(new Error('duplicate key value violates unique constraint "changelog_posts_slug_key"'))
    renderAdmin(['changelog', newest.id])
    await screen.findByDisplayValue(newest.title)
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Another post already uses this slug.')).toBeTruthy()
  })
})
