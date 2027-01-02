import type { Order } from '../api'
import { formatCurrency } from './formatCurrency'

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character] ?? character))

/** Builds a downloadable order invoice from the server-owned order snapshot. */
export function demoInvoiceHtml(order: Order): string {
  const money = (value: number) => escapeHtml(formatCurrency(value, order.currency))
  const invoiceNumber = `INV-${order.orderNumber}`
  const address = order.shippingAddress
  const addressLines = address ? [address.recipient, address.line1, address.line2, address.city,
    address.region, address.postalCode, address.countryCode].filter((line): line is string => Boolean(line)) : []
  const rows = order.items.map((item) => `<tr class="line-item"><td>${escapeHtml(item.sku)}</td><td>${escapeHtml(item.productName)}</td><td>${item.quantity}</td><td>${money(item.unitPrice)}</td><td>${money(item.lineTotal)}</td></tr>`).join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Demo invoice ${escapeHtml(invoiceNumber)}</title><link rel="stylesheet" href="/invoice.css"></head><body><header><div><h1>CloudResilience</h1><p>Demo order invoice</p><p>Status: ${escapeHtml(order.status)}</p></div><div><strong>Invoice reference ${escapeHtml(invoiceNumber)}</strong><br><span>Order ${escapeHtml(order.orderNumber)}</span><br><time datetime="${escapeHtml(order.createdAt)}">${escapeHtml(new Date(order.createdAt).toISOString())}</time><br>${escapeHtml(order.currency)}</div></header><p class="notice">Demo commerce document. Payment is simulated. This document is not a tax invoice.</p>${addressLines.length ? `<h2>Ship to</h2><address>${addressLines.map(escapeHtml).join('<br>')}</address>` : ''}<div class="table-wrap"><table><caption>Order items and order-time prices</caption><thead><tr><th scope="col">SKU</th><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Unit price</th><th scope="col">Line total</th></tr></thead><tbody>${rows}</tbody></table></div><section class="totals" aria-label="Invoice totals"><div><span>Subtotal</span><strong>${money(order.subtotal)}</strong></div><div><span>Discount</span><strong>${order.discountAmount > 0 ? `−${money(order.discountAmount)}` : money(0)}</strong></div><div><span>Tax</span><strong>${money(order.taxAmount)}</strong></div><div><span>Shipping</span><strong>${money(order.shippingAmount)}</strong></div><div class="total"><span>Total</span><strong>${money(order.totalAmount)}</strong></div></section></body></html>`
}

export function downloadDemoInvoice(order: Order) {
  const url = URL.createObjectURL(new Blob([demoInvoiceHtml(order)], { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `invoice-${order.orderNumber.replace(/[^a-z\d-]/gi, '-')}.html`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
