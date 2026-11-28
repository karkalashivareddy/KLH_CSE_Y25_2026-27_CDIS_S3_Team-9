import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { NotFound } from './NotFound'

describe('designed 404', () => {
  it('has one heading and links home and to the catalog', () => {
    render(<MemoryRouter><NotFound /></MemoryRouter>)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: /outside the map/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to overview' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/catalog')
  })
})
