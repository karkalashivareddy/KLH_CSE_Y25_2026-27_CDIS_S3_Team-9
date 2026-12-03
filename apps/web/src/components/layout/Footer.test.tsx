import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Footer } from './Footer'

describe('footer', () => {
  it('shows the CloudResilience identity and removes engineering-only content', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>)
    expect(screen.getByText('Karkala Shiva Reddy')).toBeInTheDocument()
    expect(screen.getByText('Architecture · DevSecOps · Cloud resilience')).toBeInTheDocument()
    expect(screen.queryByText(/Engineering workspace|Team 9|telemetry|Payments are simulated/)).not.toBeInTheDocument()
  })
})
