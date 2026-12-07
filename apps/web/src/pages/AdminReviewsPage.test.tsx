import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AdminReviewsPage } from './AdminReviewsPage'

const review = { id: 'review-1', productId: 'product-1', productName: 'Desk lamp', sku: 'LAMP-1', customerId: 'customer-1', customerDisplayName: 'Jordan D.', rating: 5, title: 'A useful light', body: 'The lamp is useful and well made.', status: 'PENDING', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', moderationNote: null }
const page = { status: 'PENDING', page: 0, size: 20, totalElements: 1, totalPages: 1, items: [review] }
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('admin review moderation', () => {
  it('shows the privacy-safe display name and removes a review only after API confirmation', async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input); requests.push({ url, init })
      if (url.includes('/admin/reviews?')) return json(200, page)
      if (url.endsWith('/auth/csrf')) return json(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-review' })
      if (url.endsWith('/admin/reviews/review-1/moderation') && init?.method === 'PATCH') return json(200, { ...review, status: 'PUBLISHED', moderationNote: null })
      return json(404, { message: 'Unexpected request' })
    }))
    render(<MemoryRouter><AdminReviewsPage /></MemoryRouter>)
    expect(await screen.findByText('Submitted by Jordan D. · Verified order item')).toBeVisible()
    expect(screen.queryByText(/@|email/i)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Moderation note (optional)'), { target: { value: 'Approved after review.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publish review' }))
    expect(await screen.findByRole('status')).toHaveTextContent('published')
    expect(screen.queryByRole('heading', { name: 'A useful light' })).not.toBeInTheDocument()
    const patch = requests.find(({ init }) => init?.method === 'PATCH')
    expect(JSON.parse(String(patch?.init?.body))).toEqual({ status: 'PUBLISHED', moderationNote: 'Approved after review.' })
  })

  it('keeps the queue item visible and reports an API failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/admin/reviews?')) return json(200, page)
      if (url.endsWith('/auth/csrf')) return json(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-review' })
      if (url.endsWith('/admin/reviews/review-1/moderation') && init?.method === 'PATCH') return json(500, { message: 'Moderation unavailable' })
      return json(404, { message: 'Unexpected request' })
    }))
    render(<MemoryRouter><AdminReviewsPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'A useful light' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Reject review' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Moderation unavailable')
    expect(screen.getByRole('heading', { name: 'A useful light' })).toBeVisible()
  })
})
