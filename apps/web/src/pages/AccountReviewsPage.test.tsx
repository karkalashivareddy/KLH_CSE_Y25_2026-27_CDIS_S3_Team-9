import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AccountReviewsPage } from './AccountReviewsPage'

const review = { id: 'review-1', productId: 'product-1', productName: 'Desk lamp', sku: 'LAMP-1', orderItemId: 'line-1', rating: 4, title: 'A useful light', body: 'The lamp is useful and well made.', status: 'REJECTED', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z', moderationNote: 'Please avoid comparative claims.' }
const page = { page: 0, size: 20, totalElements: 1, totalPages: 1, items: [review] }
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('account reviews', () => {
  it('loads owned reviews and updates only after the API confirms resubmission', async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input); requests.push({ url, init })
      if (url.includes('/account/reviews?')) return json(200, page)
      if (url.endsWith('/auth/csrf')) return json(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-review' })
      if (url.endsWith('/account/reviews/review-1') && init?.method === 'PATCH') return json(200, { ...review, rating: 5, title: 'Updated experience', status: 'PENDING' })
      return json(404, { message: 'Unexpected request' })
    }))
    render(<MemoryRouter><AccountReviewsPage /></MemoryRouter>)
    expect(await screen.findByText('Moderator note: Please avoid comparative claims.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Edit review' }))
    fireEvent.change(screen.getByLabelText('Review title'), { target: { value: 'Updated experience' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and resubmit' }))
    expect(await screen.findByRole('status')).toHaveTextContent('resubmitted for moderation')
    expect(screen.getByText('pending')).toBeVisible()
    const patch = requests.find(({ init }) => init?.method === 'PATCH')
    expect(JSON.parse(String(patch?.init?.body))).toEqual({ rating: 4, title: 'Updated experience', body: review.body })
  })

  it('shows a useful empty state when the account has no submitted reviews', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(200, { page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] })))
    render(<MemoryRouter><AccountReviewsPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'No reviews submitted' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'View your orders' })).toHaveAttribute('href', '/orders')
  })

  it('offers retry after a failed review request and replaces the error after success', async () => {
    let calls = 0
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1
      return calls === 1 ? json(503, { message: 'Temporarily unavailable' }) : json(200, page)
    }))
    render(<MemoryRouter><AccountReviewsPage /></MemoryRouter>)

    expect(await screen.findByRole('alert')).toHaveTextContent('Temporarily unavailable')
    fireEvent.click(screen.getByRole('button', { name: 'Retry reviews' }))
    expect(await screen.findByText('Moderator note: Please avoid comparative claims.')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(calls).toBe(2)
  })

  it('loads the next persisted review page and reflects the page position', async () => {
    const secondReview = { ...review, id: 'review-2', title: 'Second page review' }
    const requests: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      requests.push(url)
      return url.includes('page=1')
        ? json(200, { page: 1, size: 20, totalElements: 21, totalPages: 2, items: [secondReview] })
        : json(200, { ...page, totalElements: 21, totalPages: 2 })
    }))
    render(<MemoryRouter><AccountReviewsPage /></MemoryRouter>)

    expect(await screen.findByText('A useful light')).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Your review pages' })).toHaveTextContent('Page 1 of 2')
    expect(screen.getByText('Page 1 of 2')).toHaveAttribute('aria-current', 'page')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('heading', { name: 'Second page review' })).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Your review pages' })).toHaveTextContent('Page 2 of 2')
    expect(screen.getByText('Page 2 of 2')).toHaveAttribute('aria-current', 'page')
    expect(requests.some((url) => url.includes('page=1&size=20'))).toBe(true)
  })
})
