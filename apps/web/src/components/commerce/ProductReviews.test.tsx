import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProductReviewsSection } from './ProductReviews'
import type { Product } from '../../api'

const product = { id: 'product-1', sku: 'LAMP-1', name: 'Desk lamp', slug: 'desk-lamp', price: 42, currency: 'INR', category_id: 'lighting', category_name: 'Lighting', available_quantity: 4 } satisfies Product
const publicReview = { id: 'review-1', productId: product.id, productName: product.name, rating: 4, title: 'Thoughtful details', body: 'The finish and proportions suit my workspace.', displayName: 'A. Buyer', verifiedPurchase: true, createdAt: '2026-12-01T10:00:00Z' }
const publicPage = { productId: product.id, averageRating: 4, reviewCount: 1, page: 0, size: 10, totalElements: 1, totalPages: 1, items: [publicReview] }
const ownerReview = { id: 'review-pending', productId: product.id, productName: product.name, sku: product.sku, orderItemId: 'line-1', rating: 5, title: 'My review', body: 'Delivered and verified order item review.', status: 'PENDING', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', moderationNote: null }
const page = <T,>(items: T[]) => ({ page: 0, size: 50, totalElements: items.length, totalPages: items.length ? 1 : 0, items })
const order = { id: 'order-1', orderNumber: 'CR-1001', status: 'DELIVERED', paymentStatus: 'SUCCEEDED', subtotal: 42, discountAmount: 0, taxAmount: 0, shippingAmount: 0, totalAmount: 42, currency: 'INR', createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-05T10:00:00Z', items: [{ itemId: 'line-1', productId: product.id, sku: product.sku, productName: product.name, unitPrice: 42, quantity: 1, lineTotal: 42, createdAt: '2026-11-01T10:00:00Z' }], history: [] }
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('product reviews', () => {
  it('shows published reviews and admits only a delivered, paid, unreviewed order item', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input); calls.push({ url, init })
      if (url.includes('/products/product-1/reviews?')) return json(200, publicPage)
      if (url.includes('/orders?')) return json(200, { content: [order], page: 0, size: 50, totalElements: 1, totalPages: 1 })
      if (url.includes('/account/reviews?')) return json(200, page([]))
      if (url.endsWith('/auth/csrf')) return json(200, { headerName: 'X-XSRF-TOKEN', token: 'csrf-review' })
      if (url.endsWith('/products/product-1/reviews') && init?.method === 'POST') return json(201, ownerReview)
      return json(404, { message: 'Unexpected request' })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<MemoryRouter><ProductReviewsSection product={product} customerId="customer-1" signedIn /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Thoughtful details' })).toBeVisible()
    expect(screen.getByText('Verified purchase')).toBeVisible()
    expect(await screen.findByLabelText('Verified order item')).toHaveValue('line-1')
    const fiveStars = screen.getByRole('radio', { name: '5 stars' })
    fireEvent.click(fiveStars)
    fireEvent.change(fiveStars, { target: { value: '5', checked: true } })
    expect(screen.getByRole('button', { name: 'Submit for review' })).toBeEnabled()
    fireEvent.change(screen.getByLabelText('Review title'), { target: { value: 'My review' } })
    fireEvent.change(screen.getByLabelText('Your review'), { target: { value: 'Delivered and verified order item review.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }))
    expect(await screen.findByRole('status')).toHaveTextContent('submitted for moderation')
    const post = calls.find(({ init }) => init?.method === 'POST')
    expect(JSON.parse(String(post?.init?.body))).toEqual({ orderItemId: 'line-1', rating: 5, title: 'My review', body: 'Delivered and verified order item review.' })
    expect(screen.queryByLabelText('Verified order item')).not.toBeInTheDocument()
  })

  it('does not show the form for an unpaid or undelivered order item', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/products/product-1/reviews?')) return json(200, { ...publicPage, reviewCount: 0, totalElements: 0, totalPages: 0, averageRating: null, items: [] })
      if (url.includes('/orders?')) return json(200, { content: [{ ...order, status: 'SHIPPED' }], page: 0, size: 50, totalElements: 1, totalPages: 1 })
      if (url.includes('/account/reviews?')) return json(200, page([]))
      return json(404, { message: 'Unexpected request' })
    }))
    render(<MemoryRouter><ProductReviewsSection product={product} customerId="customer-1" signedIn /></MemoryRouter>)
    expect(await screen.findByText(/No published reviews yet/)).toBeVisible()
    expect(await screen.findByText(/A review form is available after this product/)).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Your review' })).not.toBeInTheDocument()
  })

  it('shows a sign-in route without exposing the verified-purchase form to guests', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(200, { ...publicPage, reviewCount: 0, totalElements: 0, totalPages: 0, averageRating: null, items: [] })))
    render(<MemoryRouter><ProductReviewsSection product={product} /></MemoryRouter>)
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('textbox', { name: 'Your review' })).not.toBeInTheDocument()
  })
})
