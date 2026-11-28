import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DesignGallery } from './DesignGallery'

function renderGallery() {
  return render(<MemoryRouter><DesignGallery /></MemoryRouter>)
}

describe('development design gallery', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllEnvs()
  })

  it('exposes tokens, type, effects and primitive states in dev with a clear banner', () => {
    const { container } = renderGallery()

    expect(screen.getByText('Development only')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: /Resilience Control Room gallery/i })).toBeInTheDocument()
    for (const heading of ['Tokens', 'Type scale', 'Effects', 'Primitives and states']) {
      expect(screen.getByRole('heading', { level: 2, name: heading })).toBeInTheDocument()
    }
    expect(screen.getByText('--primary')).toBeInTheDocument()
    expect(screen.getByText('--text-hero')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Primary' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Disabled' })).toBeDisabled()
    expect(screen.getByText('Warning')).toBeInTheDocument()
    expect(screen.getByText('Illustrative simulation')).toBeInTheDocument()
    expect(container.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('renders nothing outside Vite dev mode', () => {
    vi.stubEnv('DEV', false)
    const { container } = renderGallery()
    expect(container).toBeEmptyDOMElement()
  })
})
