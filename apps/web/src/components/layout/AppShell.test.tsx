import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../auth'
import { CartProvider } from '../../cart'
import { ThemeProvider } from '../../ThemeProvider'
import { AppShell } from './AppShell'

const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
  status,
  headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
})

function renderShell() {
  return render(<MemoryRouter initialEntries={['/']}>
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <AppShell><h1>Test route</h1></AppShell>
        </CartProvider>
      </AuthProvider>
    </ThemeProvider>
  </MemoryRouter>)
}

describe('application shell', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('provides skip link and landmarks with one main and one h1', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(401, { message: 'Authentication required' }))
      if (url.endsWith('/cart')) return Promise.resolve(response(200, { items: [], totalQuantity: 0 }))
      return Promise.resolve(response(200, { status: 'UP' }))
    }))

    renderShell()

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content')
    expect(screen.getAllByRole('banner')).toHaveLength(1)
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('contentinfo')).toHaveLength(1)
    expect(screen.getAllByRole('complementary')).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('button', { name: /Theme: dark/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pause animations' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Account navigation' })).toBeInTheDocument()
    expect(screen.getByText(/No cloud resources are deployed/)).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Overview — CloudResilience'))
  })
})
