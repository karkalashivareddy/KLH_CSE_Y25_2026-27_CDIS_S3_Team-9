import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeContext } from '../../theme-context'
import { makeThemeState } from '../../test-utils'
import { Header } from './Header'

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderHeader(entry: string) {
  return render(<MemoryRouter initialEntries={[entry]}>
    <ThemeContext.Provider value={makeThemeState()}>
      <Header menuOpen={false} onMenu={vi.fn()} />
      <Routes><Route path="*" element={<LocationProbe />} /></Routes>
    </ThemeContext.Provider>
  </MemoryRouter>)
}

describe('header search', () => {
  afterEach(cleanup)

  it('submits a labelled query to the catalog', () => {
    renderHeader('/')
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'cable' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search catalog' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/catalog?q=cable')
  })

  it('preserves existing catalog filters', () => {
    renderHeader('/catalog?categoryId=c1&sort=name&direction=asc')
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'switch' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search catalog' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/catalog?categoryId=c1&sort=name&direction=asc&q=switch')
  })

  it('loads the SKU image manifest on demand for search thumbnails', async () => {
    const product = {
      id: 'product-1', sku: 'CR-11-04-02', name: 'Balance braided cable', slug: 'balance-braided-cable',
      price: 1200, currency: 'INR', category_id: 'category-1', category_name: 'Technology', available_quantity: 4,
    }
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      const body = url.includes('/api/v1/categories')
        ? []
        : { content: [product], page: 0, size: 5, totalElements: 1, totalPages: 1 }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }))

    const { container } = renderHeader('/')
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'cable' } })
    expect(await screen.findByText('Balance braided cable')).toBeVisible()
    await waitFor(() => expect(container.querySelector('.search-suggestion-thumbnail')).toHaveAttribute('src', '/images/products/responsive/CR-11-04-02-900.webp'))
  })

  it('exposes shared storefront departments and mobile navigation controls', () => {
    renderHeader('/catalog')
    expect(screen.getByRole('link', { name: 'CloudResilience shop' }).querySelector('.cr-brand-symbol')).toBeInTheDocument()
    expect(screen.getByText('AURORA SIGNATURE')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Store navigation' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'The edit' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('link', { name: 'How it works' })).not.toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Shop departments' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Collections' })).toHaveAttribute('href', '/collections')
    expect(screen.getByText('All departments')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('loads department data only when the department navigation is used', async () => {
    const category = { id: 'workspace', slug: 'workspace-desk', name: 'Workspace & Desk' }
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([category]), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)
    renderHeader('/')

    expect(fetchMock).not.toHaveBeenCalled()
    fireEvent.pointerEnter(screen.getByRole('navigation', { name: 'Shop departments' }))
    expect(await screen.findByRole('link', { name: 'Workspace' })).toHaveAttribute('href', '/catalog?categoryId=workspace')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('opens the accessible search palette with slash and closes it with Escape', async () => {
    renderHeader('/')
    fireEvent.keyDown(window, { key: '/' })
    expect(screen.getByRole('dialog', { name: 'Search the catalog' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Search products', { selector: '#palette-search' })).toHaveFocus())
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Search the catalog' }), { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Search the catalog' })).not.toBeInTheDocument()
  })
})
