import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { PlatformPage } from './Platform'

describe('platform deep dive', () => {
  afterEach(cleanup)

  it('renders every section with honest labels', () => {
    render(<MemoryRouter><PlatformPage /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: /Design decisions/i })).toBeInTheDocument()
    const headings = [
      /Separate the boundary from the state/,
      /Every order has an auditable path/,
      /Recovery evidence must be earned/,
      /Show status only when it is real/,
      /Strict by default/,
      /Small, self-hosted and auditable/,
      /See the live catalog/,
    ]
    headings.forEach((name) => expect(screen.getByRole('heading', { name, level: 2 })).toBeInTheDocument())
    expect(screen.getByText('Illustrative simulation')).toBeInTheDocument()
    expect(screen.getByText('Sample data')).toBeInTheDocument()
    expect(screen.getAllByText('RTO not measured').length).toBeGreaterThan(0)
  })

  it('has a labelled scrollspy for every section', () => {
    render(<MemoryRouter><PlatformPage /></MemoryRouter>)
    const nav = screen.getByRole('navigation', { name: 'Platform sections' })
    expect(nav.querySelectorAll('a')).toHaveLength(6)
    expect(nav.querySelector('a[href="#architecture"]')).toHaveAttribute('aria-current', 'location')
  })
})
