import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App, { ErrorBoundary } from './App'

describe('CloudResilience storefront', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each(['/engineering', '/overview', '/platform', '/architecture', '/recovery'])(
    'does not expose the removed engineering page at %s', async (path) => {
      render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
      expect(await screen.findByRole('heading', { name: /this page/i })).toBeInTheDocument()
      expect(screen.queryByText(/engineering workspace/i)).not.toBeInTheDocument()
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
