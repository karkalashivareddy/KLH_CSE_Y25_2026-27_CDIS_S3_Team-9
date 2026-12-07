import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { useDocumentMeta } from './useDocumentMeta'

function MetaProbe() {
  useDocumentMeta()
  return <p>metadata probe</p>
}

describe('route metadata', () => {
  afterEach(cleanup)

  it('sets a unique title, canonical and social tags for checkout', () => {
    render(<MemoryRouter initialEntries={['/checkout']}><MetaProbe /></MemoryRouter>)
    expect(screen.getByText('metadata probe')).toBeInTheDocument()
    expect(document.title).toBe('Checkout — CloudResilience')
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toContain('/checkout')
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('Payments are simulated')
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('Checkout — CloudResilience')
    expect(document.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe('Checkout — CloudResilience')
  })

  it('uses a not-found title for unknown routes', () => {
    render(<MemoryRouter initialEntries={['/does-not-exist']}><MetaProbe /></MemoryRouter>)
    expect(document.title).toBe('Page not found — CloudResilience')
  })

  it.each([
    ['/collections/workspace-edit', 'Curated collections — CloudResilience'],
    ['/journal', 'The AURORA Journal — CloudResilience'],
  ])('provides useful metadata for discovery route %s', (path, title) => {
    render(<MemoryRouter initialEntries={[path]}><MetaProbe /></MemoryRouter>)
    expect(document.title).toBe(title)
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toContain(path)
  })

  it('uses the article identity for journal story metadata', () => {
    render(<MemoryRouter initialEntries={['/journal/a-slower-first-page']}><MetaProbe /></MemoryRouter>)
    expect(document.title).toBe('A Slower First Page — The AURORA Journal — CloudResilience')
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('A Slower First Page')
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toContain('/journal/a-slower-first-page')
  })
})
