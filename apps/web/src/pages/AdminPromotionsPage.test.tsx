import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AdminPromotionsPage } from './AdminPromotionsPage'

const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
})

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('admin promotion management', () => {
  it('lists server rules, creates an active rule and toggles it through the API', async () => {
    const existing = { id: 'p-1', code: 'AURORA10', discountType: 'PERCENTAGE', discountValue: 10, currency: null,
      minimumSubtotal: 0, startsAt: '2026-01-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z',
      maxRedemptions: 1000, maxPerCustomer: 1, active: true, redemptions: 0, createdAt: '2026-01-01T00:00:00Z', eligibleProductIds: [], eligibleCategoryIds: [] }
    const created = { ...existing, id: 'p-2', code: 'WORK15', discountValue: 15 }
    const inactive = { ...created, active: false }
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/admin/categories')) return response(200, [{ id: 'cat-1', name: 'Lighting', slug: 'lighting', active: true }])
      if (url.includes('/admin/products?')) return response(200, { content: [{ id: 'prod-1', sku: 'LAMP-1', name: 'Desk lamp', price: 20, currency: 'USD', category_id: 'cat-1', category_name: 'Lighting', available_quantity: 3 }], totalPages: 1, totalElements: 1, page: 0, size: 20 })
      if (url.endsWith('/admin/promotions') && (!init?.method || init.method === 'GET')) return response(200, [existing])
      if (url.endsWith('/auth/csrf')) return response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-test' })
      if (url.endsWith('/admin/promotions') && init?.method === 'POST') return response(201, created)
      if (url.endsWith('/admin/promotions/p-2/active') && init?.method === 'PATCH') return response(200, inactive)
      return response(404, { message: 'Unexpected request' })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter><AdminPromotionsPage /></MemoryRouter>)

    expect(await screen.findByText('AURORA10')).toBeVisible()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Lighting' }))
    fireEvent.click(await screen.findByRole('checkbox', { name: /LAMP-1.*Desk lamp/ }))
    fireEvent.change(screen.getByLabelText('Code'), { target: { value: 'WORK15' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByText('WORK15')).toBeVisible()
    expect(await screen.findByRole('status')).toHaveTextContent('Promotion WORK15 created and activated.')
    expect(JSON.parse(String(fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')?.[1]?.body))).toMatchObject({
      code: 'WORK15', discountType: 'PERCENTAGE', currency: null, maxRedemptions: 1000, maxPerCustomer: 1, eligibleCategoryIds: ['cat-1'], eligibleProductIds: ['prod-1'],
    })

    fireEvent.click(within(screen.getByRole('row', { name: /WORK15/ })).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(screen.getByText('WORK15', { selector: 'strong' })).toBeVisible())
    expect(await screen.findByRole('status')).toHaveTextContent('WORK15 deactivated.')
    expect(screen.getByText('Inactive')).toBeVisible()
  })
})
