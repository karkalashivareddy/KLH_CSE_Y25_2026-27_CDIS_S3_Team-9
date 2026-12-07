import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

  it('provides a clean storefront shell without an engineering sidebar', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(401, { message: 'Authentication required' }))
      if (url.endsWith('/cart')) return Promise.resolve(response(200, { items: [], totalQuantity: 0 }))
      if (url.endsWith('/categories')) return Promise.resolve(response(200, []))
      return Promise.resolve(response(200, { status: 'UP' }))
    }))

    renderShell()

    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content')
    expect(screen.getAllByRole('banner')).toHaveLength(1)
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(await screen.findAllByRole('contentinfo')).toHaveLength(1)
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('navigation', { name: 'Shop departments' })).toBeInTheDocument()
    expect(screen.queryByText(/Engineering workspace|Cloud provisioning is out of scope|Team 9/)).not.toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Shop — CloudResilience'))
  })

  it('keeps collections and the journal discoverable in the mobile drawer', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(401, { message: 'Authentication required' }))
      if (url.endsWith('/cart')) return Promise.resolve(response(200, { items: [], totalQuantity: 0 }))
      if (url.endsWith('/categories')) return Promise.resolve(response(200, []))
      return Promise.resolve(response(200, { status: 'UP' }))
    }))
    renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    const mobileNavigation = await screen.findByRole('navigation', { name: 'Mobile navigation' })
    expect(within(mobileNavigation).getByRole('link', { name: 'Collections' })).toHaveAttribute('href', '/collections')
    expect(within(mobileNavigation).getByRole('link', { name: 'Journal' })).toHaveAttribute('href', '/journal')
  })

  it('does not force a scroll reset on initial render when already at the top', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Promise.resolve(response(401, { message: 'Authentication required' }))
      if (url.endsWith('/cart')) return Promise.resolve(response(200, { items: [], totalQuantity: 0 }))
      if (url.endsWith('/categories')) return Promise.resolve(response(200, []))
      return Promise.resolve(response(200, { status: 'UP' }))
    }))
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)

    renderShell()

    await screen.findByRole('heading', { name: 'Test route' })
    expect(scrollTo).not.toHaveBeenCalled()
  })

})
