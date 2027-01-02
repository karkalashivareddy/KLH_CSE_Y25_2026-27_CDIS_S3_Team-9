import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { AdminAnalyticsPage } from './AdminAnalyticsPage'

const response = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
})
const report = {
  from: '2026-12-03', through: '2027-01-01', timeZone: 'UTC', totalOrders: 3, deliveredOrders: 2,
  cancelledOrders: 0, paidOrders: 3, returnedOrders: 1, byStatus: { DELIVERED: 2, CONFIRMED: 1 },
  currencies: [
    { currency: 'USD', paidOrders: 3, capturedRevenue: 80, refundedRevenue: 10, netRevenue: 70, averagePaidOrderValue: 23.33 },
    { currency: 'INR', paidOrders: 1, capturedRevenue: 850, refundedRevenue: 0, netRevenue: 850, averagePaidOrderValue: 850 },
  ],
  topProducts: [{ sku: 'SKU-1', productName: 'Desk lamp', currency: 'USD', quantity: 4, netSales: 50 }],
  categories: [{ category: 'Lighting', currency: 'USD', quantity: 4, netSales: 50 }],
  processingOrders: 0, shippedOrders: 0, activeDeliveryExceptions: 0, lowStockProducts: 1,
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('administrator order analytics', () => {
  it('renders persisted report values and requests only when the date form is submitted', async () => {
    const calls: string[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => { calls.push(String(input)); return response(200, report) })
    vi.stubGlobal('fetch', fetchMock)
    render(<AdminAnalyticsPage />)

    expect(await screen.findByRole('heading', { name: 'Order analytics' })).toBeVisible()
    expect(await screen.findByText('Net collected')).toBeVisible()
    expect(screen.getByText('$23.33')).toBeVisible()
    expect(screen.getAllByText('₹850.00')).toHaveLength(3)
    expect(screen.getByText('Desk lamp')).toBeVisible()
    expect(screen.getByText('Lighting')).toBeVisible()
    expect(screen.getByText('Low-stock products')).toBeVisible()
    const count = calls.length
    fireEvent.change(screen.getByLabelText('From (UTC)'), { target: { value: '2026-12-15' } })
    expect(calls).toHaveLength(count)
    fireEvent.click(screen.getByRole('button', { name: 'Update report' }))
    expect(await screen.findByText('Desk lamp')).toBeVisible()
    expect(calls.at(-1)).toContain('from=2026-12-15')
  })

  it('keeps USD and INR totals in separate currency rows without a mixed-currency aggregate', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response(200, report)))
    render(<AdminAnalyticsPage />)

    const section = await screen.findByRole('region', { name: 'Payment totals by currency' })
    const rows = within(section).getAllByRole('row')
    expect(rows).toHaveLength(3)
    expect(rows[1]).toHaveTextContent('USD')
    expect(rows[1]).toHaveTextContent('$80.00')
    expect(rows[1]).toHaveTextContent('$10.00')
    expect(rows[1]).toHaveTextContent('$70.00')
    expect(rows[1]).toHaveTextContent('$23.33')
    expect(rows[2]).toHaveTextContent('INR')
    expect(rows[2]).toHaveTextContent('₹850.00')
    expect(rows[2]).toHaveTextContent('₹0.00')
    expect(rows[2]).toHaveTextContent('₹850.00')
    expect(within(section).queryByText(/combined|total captured/i)).not.toBeInTheDocument()
  })

  it('keeps report errors visible and supports retry', async () => {
    let attempts = 0
    vi.stubGlobal('fetch', vi.fn(async () => ++attempts === 1
      ? response(503, { message: 'Analytics service unavailable.' })
      : response(200, report)))
    render(<AdminAnalyticsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Analytics service unavailable.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Desk lamp')).toBeVisible()
  })
})
