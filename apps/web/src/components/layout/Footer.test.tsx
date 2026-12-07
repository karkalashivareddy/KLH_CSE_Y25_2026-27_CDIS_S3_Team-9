import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Footer } from './Footer'

describe('footer', () => {
  it('shows the CloudResilience identity and removes engineering-only content', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>)
    expect(screen.getByText('Karkala Shiva Reddy')).toBeInTheDocument()
    expect(screen.getByText('AURORA Signature · CloudResilience')).toBeInTheDocument()
    expect(screen.queryByText(/Engineering workspace|Team 9|telemetry/)).not.toBeInTheDocument()
    expect(screen.getByText(/payments are simulated/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Curated collections' })).toHaveAttribute('href', '/collections')
    expect(screen.getByRole('link', { name: 'The Journal' })).toHaveAttribute('href', '/journal')
  })
})
