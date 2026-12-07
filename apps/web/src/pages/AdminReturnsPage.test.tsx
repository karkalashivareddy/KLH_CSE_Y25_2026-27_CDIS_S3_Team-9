import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AdminReturnsPage } from './AdminReturnsPage'

const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
})
const request = { id: 'return-1', orderId: 'order-1', orderNumber: 'CR-1001', currency: 'INR', status: 'REQUESTED',
  reason: 'Item arrived damaged', resolutionReason: null, requestedAt: '2026-12-01T10:00:00Z',
  items: [{ orderItemId: 'line-1', sku: 'SKU-1', productName: 'Desk tray', quantity: 1, refundAmount: 0 }], refundAmount: 0, history: [] }

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('admin return management', () => {
  it('loads genuine requests, requires a rejection reason and posts review transitions', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/admin/returns?page=0&limit=50') && !init?.method) return response(200, [request])
      if (url.endsWith('/auth/csrf')) return response(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-test' })
      if (url.endsWith('/admin/returns/return-1/status') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as { status: string }
        return response(200, { ...request, status: body.status })
      }
      return response(404, { message: 'Unexpected request' })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter><AdminReturnsPage /></MemoryRouter>)

    expect(await screen.findByText('Item arrived damaged')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Mark rejected' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Add a reason before rejecting a return.')
    fireEvent.change(screen.getByLabelText('Resolution note'), { target: { value: 'Outside the supported return condition.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Mark rejected' }))
    await screen.findByRole('option', { name: 'rejected' })
    const mutation = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(String(mutation?.[1]?.body))).toEqual({ status: 'REJECTED', reason: 'Outside the supported return condition.' })
    expect(screen.getByText('rejected', { selector: '.order-status' })).toBeVisible()
  })

  it('loads more requests and filters the queue by its actual status', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      calls.push(url)
      if (url.includes('/admin/returns?')) {
        if (url.includes('page=0')) return response(200, Array.from({ length: 50 }, (_, index) => ({ ...request, id: `return-${index}` })))
        if (url.includes('page=1')) return response(200, [{ ...request, id: 'return-51', status: 'APPROVED' }])
      }
      return response(404, { message: 'Unexpected request' })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter><AdminReturnsPage /></MemoryRouter>)

    expect(await screen.findAllByText('Item arrived damaged')).toHaveLength(50)
    fireEvent.click(screen.getByRole('button', { name: 'Load more return requests' }))
    await waitFor(() => expect(screen.getAllByText('Item arrived damaged')).toHaveLength(51))
    expect(calls.some((url) => url.includes('page=1&limit=50'))).toBe(true)

    fireEvent.change(screen.getByLabelText('Filter returns by status'), { target: { value: 'APPROVED' } })
    expect(await screen.findAllByText('Item arrived damaged')).toHaveLength(50)
    expect(calls.some((url) => url.includes('page=0&limit=50&status=APPROVED'))).toBe(true)
  })
})
