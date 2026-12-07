import type { Order } from '../api'
import { formatCurrency } from './formatCurrency'

const singleLine = (value: string) => value.replace(/\s+/g, ' ').trim()

export function demoOrderSummary(order: Order): string {
  const amount = (value: number) => formatCurrency(value, order.currency)
  const address = order.shippingAddress
  return [
    'CloudResilience | AURORA Signature',
    'Demo order summary. Payment is simulated. This document has no tax-invoice status.',
    '',
    `Order ${singleLine(order.orderNumber)}`,
    `Placed ${new Date(order.createdAt).toISOString()}`,
    `Currency ${order.currency}`,
    '',
    ...order.items.map((item) => `${item.quantity} × ${singleLine(item.productName)} (${singleLine(item.sku)}) at ${amount(item.unitPrice)} = ${amount(item.lineTotal)}`),
    '',
    `Subtotal ${amount(order.subtotal)}`,
    `Discount ${amount(order.discountAmount)}`,
    `Tax ${amount(order.taxAmount)}`,
    `Shipping ${amount(order.shippingAmount)}`,
    `Total ${amount(order.totalAmount)}`,
    ...(address ? ['', 'Shipping address recorded with the order', ...[
      address.recipient, address.line1, address.line2, address.city, address.region, address.postalCode, address.countryCode,
    ].filter((line): line is string => Boolean(line)).map(singleLine)] : []),
    '',
  ].join('\n')
}

export function downloadDemoOrderSummary(order: Order) {
  const url = URL.createObjectURL(new Blob([demoOrderSummary(order)], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `order-${order.orderNumber.replace(/[^a-z\d-]/gi, '-')}.txt`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
