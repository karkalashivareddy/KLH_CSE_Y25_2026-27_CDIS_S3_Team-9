import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AdminProductVariantsPage } from './AdminProductVariantsPage'
import { AuthContext, type AuthContextValue } from '../auth-context'

const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' } })
const products = [
  { id: 'p-1', sku: 'LAMP-1', name: 'Desk lamp', slug: 'desk-lamp', price: 29.5, currency: 'USD', category_id: 'c-1', category_name: 'Lighting', available_quantity: 2, status: 'ACTIVE' },
  { id: 'p-2', sku: 'LAMP-2', name: 'Desk lamp Forest', slug: 'desk-lamp-forest', price: 42, currency: 'USD', category_id: 'c-1', category_name: 'Lighting', available_quantity: 5, status: 'ACTIVE' },
]
const group = { groupProductId: 'p-1', configured: false, variants: [{ id: 'p-1', sku: 'LAMP-1', name: 'Desk lamp', price: 29.5, currency: 'USD', imageUrl: '/images/lamp.webp', availableQuantity: 2, options: {} }] }
const admin: AuthContextValue = { user: { id: 'admin-1', email: 'admin@example.test', firstName: 'Store', lastName: 'Admin', roles: ['ADMIN'] }, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('admin product variants', () => {
  it('loads the singleton, explicitly adds members and saves administrator-provided options', async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input); requests.push({ url, init })
      if (url.includes('/admin/products?')) return response(200, { content: products, page: 0, size: 20, totalElements: 2, totalPages: 1 })
      if (url.endsWith('/products/p-1/variants') && !init?.method) return response(200, group)
      if (url.endsWith('/auth/csrf')) return response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-test' })
      if (url.endsWith('/admin/products/p-1/variants') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body)) as { members: Array<{ productId: string; options: Record<string, string> }> }
        return response(200, { groupProductId: 'p-1', configured: true, variants: body.members.map((member) => ({ id: member.productId, sku: member.productId === 'p-1' ? 'LAMP-1' : 'LAMP-2', name: member.productId === 'p-1' ? 'Desk lamp' : 'Desk lamp Forest', price: 29.5, currency: 'USD', imageUrl: null, availableQuantity: 2, options: member.options })) })
      }
      return response(404, { message: 'Unexpected request' })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<AuthContext.Provider value={admin}><MemoryRouter initialEntries={['/admin/product-variants']}><AdminProductVariantsPage /></MemoryRouter></AuthContext.Provider>)

    await screen.findByRole('option', { name: /LAMP-1 · Desk lamp/ })
    fireEvent.change(screen.getByLabelText('Group anchor product'), { target: { value: 'p-1' } })
    expect(await screen.findByText(/currently a singleton/)).toBeVisible()
    await within(screen.getByLabelText('Add catalog product')).findByRole('option', { name: /LAMP-2/ })
    fireEvent.change(screen.getByLabelText('Add catalog product'), { target: { value: 'p-2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add member' }))
    const firstOptions = screen.getByLabelText('Options JSON', { selector: '#variant-options-0' })
    const secondOptions = screen.getByLabelText('Options JSON', { selector: '#variant-options-1' })
    fireEvent.change(firstOptions, { target: { value: '{"color":"Oat"}' } })
    fireEvent.change(secondOptions, { target: { value: '{"color":"Forest"}' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save variant group' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Variant configuration saved by the server.')
    expect(screen.getByText(/explicitly configured group of 2 members/)).toBeVisible()
    const put = requests.find(({ init }) => init?.method === 'PUT')
    expect(JSON.parse(String(put?.init?.body))).toEqual({ members: [
      { productId: 'p-1', options: { color: 'Oat' } }, { productId: 'p-2', options: { color: 'Forest' } },
    ] })
  })

  it('does not report a group saved when the API rejects the change', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/admin/products?')) return response(200, { content: products, page: 0, size: 20, totalElements: 2, totalPages: 1 })
      if (url.endsWith('/products/p-1/variants') && !init?.method) return response(200, group)
      if (url.endsWith('/auth/csrf')) return response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-test' })
      if (url.endsWith('/admin/products/p-1/variants') && init?.method === 'PUT') return response(409, { message: 'Product already belongs to another group.' })
      return response(404, { message: 'Unexpected request' })
    }))
    render(<AuthContext.Provider value={admin}><MemoryRouter initialEntries={['/admin/product-variants?productId=p-1']}><AdminProductVariantsPage /></MemoryRouter></AuthContext.Provider>)
    expect(await screen.findByText(/currently a singleton/)).toBeVisible()
    await within(screen.getByLabelText('Add catalog product')).findByRole('option', { name: /LAMP-2/ })
    fireEvent.change(screen.getByLabelText('Add catalog product'), { target: { value: 'p-2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add member' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save variant group' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Product already belongs to another group.')
    expect(screen.queryByText('Variant configuration saved by the server.')).not.toBeInTheDocument()
  })
})
