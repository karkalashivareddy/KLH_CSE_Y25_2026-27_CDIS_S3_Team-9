import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, getAdminAnalytics, type AdminAnalyticsReport } from '../api'
import { Button } from '../components/ui/Button'
import { formatCurrency } from '../lib/formatCurrency'
import '../styles/routes-commerce.css'

function utcDate(date: Date): string { return date.toISOString().slice(0, 10) }
function defaultRange() {
  const through = new Date()
  const from = new Date(through)
  from.setUTCDate(from.getUTCDate() - 29)
  return { from: utcDate(from), through: utcDate(through) }
}

export function AdminAnalyticsPage() {
  const initial = defaultRange()
  const [from, setFrom] = useState(initial.from)
  const [through, setThrough] = useState(initial.through)
  const [draftFrom, setDraftFrom] = useState(initial.from)
  const [draftThrough, setDraftThrough] = useState(initial.through)
  const [report, setReport] = useState<AdminAnalyticsReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    getAdminAnalytics(from, through).then((result) => {
      if (active) { setReport(result); setError('') }
    }).catch((failure: unknown) => {
      if (active) setError(failure instanceof ApiError ? failure.message : 'Analytics could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [from, through, retry])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextFrom = draftFrom
    const nextThrough = draftThrough
    if (!nextFrom || !nextThrough || nextFrom > nextThrough) {
      setError('Choose a valid date range with the start date on or before the end date.')
      return
    }
    setError('')
    setLoading(true)
    if (nextFrom === from && nextThrough === through) setRetry((value) => value + 1)
    setFrom(nextFrom)
    setThrough(nextThrough)
  }

  return <main className="page-content rc-admin-analytics">
    <header className="rc-page-heading"><span className="eyebrow">OPERATIONS</span><h1>Order analytics</h1>
      <p className="page-lead">Order and payment totals use UTC order dates. Refunds are current cumulative refunds on orders placed in this range. Category sales use each product’s current category; low-stock count is current inventory with at most five available units.</p></header>
    <form className="rc-analytics-filters" aria-label="Analytics date range" onSubmit={submit}>
      <label>From (UTC)<input name="from" type="date" required value={draftFrom} onChange={(event) => setDraftFrom(event.target.value)} /></label>
      <label>Through (UTC)<input name="through" type="date" required value={draftThrough} onChange={(event) => setDraftThrough(event.target.value)} /></label>
      <Button type="submit" disabled={loading}>Update report</Button>
    </form>
    {error && <section role="alert" className="rc-form-error"><p>{error}</p><Button type="button" variant="secondary" onClick={() => { setLoading(true); setRetry((value) => value + 1) }}>Retry</Button></section>}
    {loading && <p role="status">Loading order analytics…</p>}
    {!loading && report && <>
      <p className="rc-analytics-period">{report.from} through {report.through} · {report.timeZone}</p>
      <dl className="rc-analytics-metrics">
        <div><dt>Orders placed</dt><dd>{report.totalOrders}</dd></div>
        <div><dt>Delivered orders</dt><dd>{report.deliveredOrders}</dd></div>
        <div><dt>Cancelled orders</dt><dd>{report.cancelledOrders}</dd></div>
        <div><dt>Orders with returns</dt><dd>{report.returnedOrders}</dd></div>
        <div><dt>Processing orders</dt><dd>{report.processingOrders}</dd></div>
        <div><dt>Shipped orders</dt><dd>{report.shippedOrders}</dd></div>
        <div><dt>Active delivery exceptions</dt><dd>{report.activeDeliveryExceptions}</dd></div>
        <div><dt>Low-stock products</dt><dd>{report.lowStockProducts}</dd></div>
      </dl>
      <section className="rc-analytics-section" aria-labelledby="currency-totals-title"><h2 id="currency-totals-title">Payment totals by currency</h2>
        {report.currencies.length === 0 ? <p>No successful payments were recorded in this period.</p> : <div className="rc-analytics-table-wrap"><table><caption>Amounts are kept separate by each persisted payment currency.</caption><thead><tr><th scope="col">Currency</th><th scope="col">Paid orders</th><th scope="col">Captured</th><th scope="col">Refunded</th><th scope="col">Net collected</th><th scope="col">Average paid order</th></tr></thead><tbody>{report.currencies.map((currency) => <tr key={currency.currency}><th scope="row">{currency.currency}</th><td>{currency.paidOrders}</td><td>{formatCurrency(currency.capturedRevenue, currency.currency)}</td><td>{formatCurrency(currency.refundedRevenue, currency.currency)}</td><td>{formatCurrency(currency.netRevenue, currency.currency)}</td><td>{formatCurrency(currency.averagePaidOrderValue, currency.currency)}</td></tr>)}</tbody></table></div>}
      </section>
      <section className="rc-analytics-section" aria-labelledby="status-counts-title"><h2 id="status-counts-title">Order status</h2>
        {Object.keys(report.byStatus).length === 0 ? <p>No orders were placed in this period.</p> : <ul>{Object.entries(report.byStatus).map(([status, count]) => <li key={status}><span>{status.toLowerCase().replaceAll('_', ' ')}</span><strong>{count}</strong></li>)}</ul>}
      </section>
      <section className="rc-analytics-section" aria-labelledby="top-products-title"><h2 id="top-products-title">Paid product performance</h2>
        {report.topProducts.length === 0 ? <p>No paid product orders were recorded in this period.</p> : <div className="rc-analytics-table-wrap"><table><caption>Top ten product snapshots by net sales, separated by currency</caption><thead><tr><th scope="col">Product</th><th scope="col">SKU</th><th scope="col">Currency</th><th scope="col">Quantity</th><th scope="col">Net sales</th></tr></thead><tbody>{report.topProducts.map((product) => <tr key={`${product.sku}:${product.productName}:${product.currency}`}><td>{product.productName}</td><td>{product.sku}</td><td>{product.currency}</td><td>{product.quantity}</td><td>{formatCurrency(product.netSales, product.currency)}</td></tr>)}</tbody></table></div>}
      </section>
      <section className="rc-analytics-section" aria-labelledby="category-performance-title"><h2 id="category-performance-title">Paid category performance</h2>
        {report.categories.length === 0 ? <p>No paid category activity was recorded in this period.</p> : <div className="rc-analytics-table-wrap"><table><caption>Net sales after line discounts, grouped by each product’s current category and payment currency</caption><thead><tr><th scope="col">Category</th><th scope="col">Currency</th><th scope="col">Quantity</th><th scope="col">Net sales</th></tr></thead><tbody>{report.categories.map((category) => <tr key={`${category.category}:${category.currency}`}><td>{category.category}</td><td>{category.currency}</td><td>{category.quantity}</td><td>{formatCurrency(category.netSales, category.currency)}</td></tr>)}</tbody></table></div>}
      </section>
    </>}
  </main>
}
