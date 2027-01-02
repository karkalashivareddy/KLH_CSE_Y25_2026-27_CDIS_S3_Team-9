import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import type { Order } from '../api'
import { demoInvoiceHtml, downloadDemoInvoice } from './demoInvoice'

const order: Order = {
  id: 'order-1', orderNumber: 'CR-2027-001', status: 'CONFIRMED', paymentStatus: 'SUCCEEDED',
  subtotal: 120, discountAmount: 10, taxAmount: 8, shippingAmount: 5, totalAmount: 123, currency: 'USD',
  createdAt: '2027-01-01T10:00:00Z', updatedAt: '2027-01-01T10:00:00Z',
  shippingAddress: { recipient: 'A & B', line1: '<img src=x onerror=alert(1)>', city: 'New York', postalCode: '10001', countryCode: 'US' },
  items: [{ itemId: 'item-1', productId: 'product-1', sku: 'LAMP-1', productName: '<Desk lamp>', unitPrice: 120, quantity: 1, lineTotal: 120, createdAt: '2027-01-01T10:00:00Z' }],
  history: [],
}

describe('demo invoice document', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers() })

  it('uses the order snapshot identity, status, currency, line and every financial total', () => {
    const html = demoInvoiceHtml(order)
    expect(html).toContain('CR-2027-001')
    expect(html).toContain('INV-CR-2027-001')
    expect(html).toContain('Status: CONFIRMED')
    expect(html).toContain('USD')
    expect(html).toContain('LAMP-1')
    expect(html).toContain('$120.00')
    expect(html).toContain('$10.00')
    expect(html).toContain('$123.00')
    expect(html).toContain('$8.00')
    expect(html).toContain('$5.00')
  })

  it('escapes address and product text and identifies the demonstration invoice', () => {
    const html = demoInvoiceHtml(order)
    expect(html).toContain('&lt;Desk lamp&gt;')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('not a tax invoice')
    expect(html).toContain('order-time prices')
  })

  it('does not show a negative discount when the persisted discount is zero', () => {
    const html = demoInvoiceHtml({ ...order, discountAmount: 0 })
    expect(html).toContain('<span>Discount</span><strong>$0.00</strong>')
    expect(html).not.toContain('−$0.00')
  })

  it('renders each persisted line snapshot and links the mobile-safe printable stylesheet', async () => {
    const html = demoInvoiceHtml({
      ...order,
      items: [
        order.items[0],
        { itemId: 'item-2', productId: 'product-2', sku: 'BAG-XL-GREEN', productName: 'Travel bag with a long product name', unitPrice: 75, quantity: 2, lineTotal: 150, createdAt: order.createdAt },
      ],
    })
    expect(html).toContain('BAG-XL-GREEN')
    expect(html).toContain('Travel bag with a long product name')
    expect(html).toContain('$150.00')
    expect(html).toContain('<link rel="stylesheet" href="/invoice.css">')
    expect(html).not.toContain('<' + 'style>')
    const css = await readFile('public/invoice.css', 'utf8')
    expect(css).toContain('.table-wrap{max-width:100%;overflow-x:auto')
    expect(css).toContain('thead{display:table-header-group}')
    expect(css).toContain('@media(max-width:600px)')
    expect(css).toContain('@media print')
    expect(css).toContain('table-layout:fixed')
  })

  it('downloads a named HTML demonstration invoice from the persisted snapshot', () => {
    const createObjectURL = vi.fn((blob: Blob) => {
      expect(blob).toBeInstanceOf(Blob)
      return 'blob:invoice'
    })
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    vi.useFakeTimers()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    downloadDemoInvoice(order)

    expect(createObjectURL).toHaveBeenCalledOnce()
    const blob = createObjectURL.mock.calls[0][0] as Blob
    expect(blob.type).toBe('text/html;charset=utf-8')
    expect(click).toHaveBeenCalledOnce()
    const anchor = click.mock.instances[0] as HTMLAnchorElement
    expect(anchor.download).toBe('invoice-CR-2027-001.html')
    expect(anchor.href).toBe('blob:invoice')
    expect(anchor.isConnected).toBe(false)
    vi.advanceTimersByTime(1000)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:invoice')
  })
})
