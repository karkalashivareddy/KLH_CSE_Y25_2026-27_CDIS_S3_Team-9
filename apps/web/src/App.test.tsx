import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App, { ErrorBoundary } from './App'

describe('CloudResilience storefront', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('serves the Journal listing and article routes through the application router', async () => {
    const { unmount } = render(<MemoryRouter initialEntries={['/journal']}><App /></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Journal' })).toBeInTheDocument(), { timeout: 10000 })
    unmount()

    render(<MemoryRouter initialEntries={['/journal/a-slower-first-page']}><App /></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'A slower first page' })).toBeInTheDocument(), { timeout: 10000 })
  })

  it('keeps the catalog heading node while the deferred product listing mounts', async () => {
    render(<MemoryRouter initialEntries={['/catalog']}><App /></MemoryRouter>)
    const heading = screen.getByRole('heading', { level: 1, name: 'Explore products' })
    await screen.findByTestId('catalog-route-content')
    expect(screen.getByRole('heading', { level: 1, name: 'Explore products' })).toBe(heading)
  })

  it.each(['/engineering', '/overview', '/platform', '/architecture', '/recovery'])(
    'keeps the removed engineering route out of the storefront: %s', async (path) => {
      render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
      await waitFor(() => expect(screen.getByRole('heading', { name: 'This page isn’t here.' })).toBeInTheDocument(), { timeout: 10000 })
    },
  )

  it('shows a plain recovery action without inventing a diagnostic reference', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    function BrokenChild(): never { throw new Error('test render error') }

    render(<ErrorBoundary><BrokenChild /></ErrorBoundary>)

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
    expect(screen.queryByText(/reference:|ERR-/i)).not.toBeInTheDocument()
  })
})
