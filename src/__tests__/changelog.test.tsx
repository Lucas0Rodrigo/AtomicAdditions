import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { newest, oldest, post } from './fixtures'

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: null,
  requireSupabase: () => { throw new Error('not used') },
  errorMessage: (e: unknown) => (e instanceof Error ? e.message : 'error'),
  ConfigError: class extends Error {},
}))
const fetchPublishedPosts = vi.fn()
const fetchPublishedPost = vi.fn()
vi.mock('@/services/changelog', () => ({
  fetchPublishedPosts: (...a: unknown[]) => fetchPublishedPosts(...a),
  fetchPublishedPost: (...a: unknown[]) => fetchPublishedPost(...a),
  fetchTrailerUrl: async () => '',
}))

import { Changelog } from '@/components/site/Changelog'

beforeEach(() => {
  fetchPublishedPosts.mockReset(); fetchPublishedPost.mockReset()
  ;(window as unknown as { __pwned?: boolean }).__pwned = undefined
})

describe('Changelog', () => {
  it('renders published posts newest first with structured sections and sidebar', async () => {
    fetchPublishedPosts.mockResolvedValue({ posts: [newest, oldest], total: 2 })
    render(<Changelog />)
    const articles = await screen.findAllByRole('article')
    expect(articles).toHaveLength(2)
    expect(within(articles[0]).getByRole('heading', { level: 3 }).textContent).toContain('1.1.0')
    expect(within(articles[0]).getByText('v1.1.0')).toBeTruthy()
    expect(within(articles[0]).getByText('Latest')).toBeTruthy()
    expect(within(articles[0]).getByText('Added')).toBeTruthy()
    expect(within(articles[0]).getByText('Known issues')).toBeTruthy()
    expect(within(articles[0]).queryByText('Removed')).toBeNull() // empty sections are hidden
    expect(within(articles[0]).getByText('Atomic Manual').tagName).toBe('CODE')
    expect(screen.getByText('2 entries, newest first')).toBeTruthy()
    const nav = screen.getByRole('navigation', { name: 'Changelog entries' })
    expect(within(nav).getAllByRole('link')).toHaveLength(2)
  })

  it('opens the full article on demand and sanitizes unsafe HTML', async () => {
    fetchPublishedPosts.mockResolvedValue({ posts: [newest], total: 1 })
    render(<Changelog />)
    await screen.findByRole('article')
    expect(screen.queryByText('world')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /read full article/i }))
    expect(screen.getByText('world').tagName).toBe('STRONG')
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined()
    expect(document.querySelector('.article script')).toBeNull()
    expect(document.querySelector('.article img[onerror]')).toBeNull()
  })

  it('sidebar link and title link navigate to the article hash', async () => {
    fetchPublishedPosts.mockResolvedValue({ posts: [newest, oldest], total: 2 })
    render(<Changelog />)
    await screen.findAllByRole('article')
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Changelog entries' })).getAllByRole('link')[1])
    expect(window.location.hash).toBe('#/changelog/v1-0-0')
  })

  it('opens a post requested by direct link even if it is not in the first page', async () => {
    window.location.hash = '#/changelog/old-one'
    const old = post({ slug: 'old-one', title: 'Old announcement', mod_version: null, category: 'announcement', content: '<p>Deep content</p>', published_at: '2026-01-01T00:00:00Z' })
    fetchPublishedPosts.mockResolvedValue({ posts: [newest], total: 2 })
    fetchPublishedPost.mockResolvedValue(old)
    render(<Changelog />)
    await waitFor(() => expect(screen.getByText('Deep content')).toBeTruthy())
    expect(fetchPublishedPost).toHaveBeenCalledWith('old-one')
  })

  it('shows an empty state when nothing is published', async () => {
    fetchPublishedPosts.mockResolvedValue({ posts: [], total: 0 })
    render(<Changelog />)
    expect(await screen.findByText('Nothing published yet')).toBeTruthy()
  })

  it('shows an error state with retry when loading fails', async () => {
    fetchPublishedPosts.mockRejectedValueOnce(new Error('boom'))
    render(<Changelog />)
    expect(await screen.findByText('The changelog is unavailable')).toBeTruthy()
    fetchPublishedPosts.mockResolvedValueOnce({ posts: [oldest], total: 1 })
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('article')).toBeTruthy()
  })
})
