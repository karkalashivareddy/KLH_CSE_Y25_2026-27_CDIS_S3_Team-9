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
})
