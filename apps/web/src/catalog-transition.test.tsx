import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { CatalogPage } from './catalog'
import { AuthContext, AuthUserContext } from './auth-context'
import { CartProvider } from './cart'

const auth = { user: null, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
const page = (name: string) => ({ content: [{ id: name, sku: name, name, slug: name.toLowerCase(), price: 20, currency: 'INR', category_id: 'c1', category_name: 'Lighting', available_quantity: 1 }], page: 0, size: 12, totalElements: 1, totalPages: 1 })

function app(children: ReactNode) {
  return createElement(AuthContext.Provider, { value: auth },
    createElement(AuthUserContext.Provider, { value: null },
      createElement(CartProvider, null,
        createElement(MemoryRouter, { initialEntries: ['/catalog'] }, children))))
}

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('keeps existing catalog cards visible while a category transition is pending', async () => {
  let resolveFiltered: (response: Response) => void = () => undefined
  const filtered = new Promise<Response>((resolve) => { resolveFiltered = resolve })
  const fetchMock = vi.fn((input: unknown) => {
    const url = String(input)
    if (url.includes('/categories')) return Promise.resolve(json([{ id: 'c1', name: 'Lighting', slug: 'lighting', active: true }]))
    if (url.includes('categoryId=c1')) return filtered
    return Promise.resolve(json(page('Desk lamp')))
  })
  vi.stubGlobal('fetch', fetchMock)
  render(app(createElement(CatalogPage)))
  expect(await screen.findByRole('link', { name: 'Desk lamp' })).toBeVisible()
  fireEvent.click(screen.getByText('Filter and sort'))
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'c1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))

  expect(await screen.findByTestId('catalog-refreshing')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Desk lamp' })).toBeVisible()
  await act(async () => { resolveFiltered(json(page('Filtered lamp'))); await filtered })
  await waitFor(() => expect(screen.getByRole('link', { name: 'Filtered lamp' })).toBeVisible())
  expect(screen.queryByRole('link', { name: 'Desk lamp' })).not.toBeInTheDocument()
})
