import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Footer } from './Footer'

describe('footer', () => {
  it('shows the honest status line without claiming deployment or measured objectives', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>)
    expect(screen.getByText(/Phases 1–8 implemented; 9–10 in progress/)).toBeInTheDocument()
    expect(screen.getByText(/No cloud resources are deployed/)).toBeInTheDocument()
    expect(screen.getByText(/Payments are simulated/)).toBeInTheDocument()
    expect(screen.getByText(/RTO\/RPO not measured/)).toBeInTheDocument()
  })
})
