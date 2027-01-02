import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthUserContext } from '../../auth-context'
import { Footer } from './Footer'

describe('footer', () => {
  afterEach(cleanup)
  it('shows the CloudResilience identity and removes engineering-only content', () => {
    render(<AuthUserContext.Provider value={null}><MemoryRouter><Footer /></MemoryRouter></AuthUserContext.Provider>)
    expect(screen.getByText('Karkala Shiva Reddy')).toBeInTheDocument()
    expect(screen.getByText('AURORA Signature · CloudResilience')).toBeInTheDocument()
    expect(screen.queryByText(/Engineering workspace|Team 9|telemetry/)).not.toBeInTheDocument()
    expect(screen.getByText(/payments are simulated/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Curated collections' })).toHaveAttribute('href', '/collections')
    expect(screen.getByRole('link', { name: 'The Journal' })).toHaveAttribute('href', '/journal')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
  })

  it('does not prompt a signed-in customer to sign in or register again', () => {
    const customer = { id: 'customer-1', email: 'customer@example.test', firstName: 'Ada', lastName: 'Lovelace', roles: ['CUSTOMER' as const] }
    render(<AuthUserContext.Provider value={customer}><MemoryRouter><Footer /></MemoryRouter></AuthUserContext.Provider>)

    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Create an account' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My account' })).toHaveAttribute('href', '/account')
  })
})
