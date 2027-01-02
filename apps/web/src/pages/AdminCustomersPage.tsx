import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, getAdminCustomer, getAdminCustomers, type AdminCustomerDetail, type AdminCustomerStatusFilter } from '../api'
import { Button } from '../components/ui/Button'
import { SkeletonLines } from '../components/commerce/CommerceStates'
import { formatCurrency } from '../lib/formatCurrency'
import '../styles/routes-commerce.css'

const PAGE_SIZE = 20

function statusLabel(customer: { enabled: boolean; accountLocked: boolean }) {
  if (customer.accountLocked) return 'Locked'
  return customer.enabled ? 'Enabled' : 'Disabled'
}

export function AdminCustomersPage() {
  const [draftQuery, setDraftQuery] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<AdminCustomerStatusFilter>('ALL')
  const [sort, setSort] = useState('createdAt')
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(0)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<Awaited<ReturnType<typeof getAdminCustomers>> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void getAdminCustomers({ page, size: PAGE_SIZE, q: query, status, sort, direction }).then((data) => {
      if (!active) return
      setResult(data)
      setError('')
    }).catch((failure: unknown) => {
      if (active) setError(failure instanceof ApiError ? failure.message : 'Customer records could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, query, status, sort, direction, retry])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery(draftQuery.trim())
    setPage(0)
    setLoading(true)
    setError('')
  }

  return <main className="page-content rc-admin-customers">
    <Link className="back-link" to="/admin">Administration</Link>
    <header className="rc-page-heading"><span className="eyebrow">CUSTOMER OPERATIONS</span><h1>Customers</h1><p className="page-lead">Search customer accounts and review their account state and recent order summaries.</p></header>
    <section className="order-detail-card rc-order-card" aria-label="Customer search and filters">
      <form className="rc-admin-customer-search" role="search" onSubmit={search}>
        <label htmlFor="admin-customer-query">Search customers</label>
        <input id="admin-customer-query" type="search" maxLength={100} value={draftQuery} onChange={(event) => setDraftQuery(event.target.value)} placeholder="Name or email" />
        <Button type="submit" disabled={loading}>Search</Button>
      </form>
      <div className="rc-admin-customer-filters">
        <label htmlFor="customer-status">Account status</label>
        <select id="customer-status" value={status} onChange={(event) => { setStatus(event.target.value as AdminCustomerStatusFilter); setPage(0); setLoading(true) }}>
          <option value="ALL">All statuses</option><option value="ENABLED">Enabled accounts</option><option value="DISABLED">Disabled accounts</option><option value="LOCKED">Locked accounts</option>
        </select>
        <label htmlFor="customer-sort">Sort by</label>
        <select id="customer-sort" value={sort} onChange={(event) => { setSort(event.target.value); setPage(0); setLoading(true) }}>
          <option value="createdAt">Account created</option><option value="email">Email</option><option value="name">Name</option><option value="orderCount">Order count</option><option value="lastOrderAt">Latest order</option>
        </select>
        <label htmlFor="customer-direction">Order</label>
        <select id="customer-direction" value={direction} onChange={(event) => { setDirection(event.target.value as 'asc' | 'desc'); setPage(0); setLoading(true) }}>
          <option value="desc">Descending</option><option value="asc">Ascending</option>
        </select>
      </div>
    </section>
    {error && <div className="rc-error-panel" role="alert"><p>{error}</p><Button variant="secondary" onClick={() => { setLoading(true); setRetry((value) => value + 1) }}>Retry customer search</Button></div>}
    {loading ? <section aria-label="Loading customers" aria-busy="true"><SkeletonLines /></section> : result?.content.length ? <>
      <p role="status">{result.totalElements} customer {result.totalElements === 1 ? 'account' : 'accounts'}</p>
      <div className="rc-table-wrap"><table className="rc-table rc-admin-customer-table">
        <caption className="rc-visually-hidden">Customer accounts and aggregate order counts</caption>
        <thead><tr><th scope="col">Customer</th><th scope="col">Status</th><th scope="col">Orders</th><th scope="col">Latest order</th><th scope="col">Account created</th><th scope="col">Details</th></tr></thead>
        <tbody>{result.content.map((customer) => <tr key={customer.id}>
          <td data-label="Customer"><strong>{customer.firstName} {customer.lastName}</strong><small>{customer.email}</small></td>
          <td data-label="Status"><span className={`rc-customer-status rc-customer-status-${statusLabel(customer).toLowerCase()}`}>{statusLabel(customer)}</span></td>
          <td data-label="Orders">{customer.orderCount}</td>
          <td data-label="Latest order">{customer.lastOrderAt ? new Date(customer.lastOrderAt).toLocaleDateString() : 'No orders'}</td>
          <td data-label="Account created"><time dateTime={customer.createdAt}>{new Date(customer.createdAt).toLocaleDateString()}</time></td>
          <td data-label="Details"><Link className="button button-secondary button-sm" to={`/admin/customers/${encodeURIComponent(customer.id)}`}>View customer</Link></td>
        </tr>)}</tbody>
      </table></div>
      <nav className="rc-pagination" aria-label="Customer pages">
        <Button variant="secondary" disabled={page === 0 || loading} onClick={() => { setPage((value) => value - 1); setLoading(true) }}>Previous</Button>
        <span>Page {result.page + 1} of {Math.max(result.totalPages, 1)}</span>
        <Button variant="secondary" disabled={page + 1 >= result.totalPages || loading} onClick={() => { setPage((value) => value + 1); setLoading(true) }}>Next</Button>
      </nav>
    </> : !error ? <section className="rc-empty-state"><h2>No customer accounts found</h2><p>Try a different name, email, or status filter.</p></section> : null}
  </main>
}

export function AdminCustomerDetailPage() {
  const { customerId = '' } = useParams()
  const [detail, setDetail] = useState<AdminCustomerDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void getAdminCustomer(customerId).then((data) => { if (active) { setDetail(data); setError('') } })
      .catch((failure: unknown) => { if (active) setError(failure instanceof ApiError ? failure.message : 'Customer details could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [customerId, retry])

  return <main className="page-content rc-admin-customer-detail">
    <Link className="back-link" to="/admin/customers">Customers</Link>
    <header className="rc-page-heading"><span className="eyebrow">CUSTOMER OPERATIONS</span><h1>Customer details</h1></header>
    {loading ? <section aria-label="Loading customer details" aria-busy="true"><SkeletonLines /></section> : error ? <div className="rc-error-panel" role="alert"><p>{error}</p><Button variant="secondary" onClick={() => { setLoading(true); setRetry((value) => value + 1) }}>Retry</Button></div> : detail ? <>
      <section className="order-detail-card rc-order-card" aria-labelledby="customer-profile-title">
        <h2 id="customer-profile-title">{detail.customer.firstName} {detail.customer.lastName}</h2>
        <dl className="account-details">
          <div><dt>Email</dt><dd>{detail.customer.email}</dd></div>
          <div><dt>Status</dt><dd>{statusLabel(detail.customer)}</dd></div>
          <div><dt>Account created</dt><dd><time dateTime={detail.customer.createdAt}>{new Date(detail.customer.createdAt).toLocaleString()}</time></dd></div>
          <div><dt>Last profile update</dt><dd><time dateTime={detail.customer.updatedAt}>{new Date(detail.customer.updatedAt).toLocaleString()}</time></dd></div>
          <div><dt>Order count</dt><dd>{detail.customer.orderCount}</dd></div>
          <div><dt>Latest order</dt><dd>{detail.customer.lastOrderAt ? new Date(detail.customer.lastOrderAt).toLocaleString() : 'No orders'}</dd></div>
        </dl>
      </section>
      <section className="order-detail-card rc-order-card" aria-labelledby="customer-orders-title">
        <h2 id="customer-orders-title">Recent orders</h2>
        {detail.recentOrders.length ? <div className="rc-table-wrap"><table className="rc-table"><thead><tr><th scope="col">Order</th><th scope="col">Status</th><th scope="col">Payment</th><th scope="col">Total</th><th scope="col">Placed</th></tr></thead><tbody>{detail.recentOrders.map((order) => <tr key={order.id}>
          <td data-label="Order"><Link to={`/admin/orders/${encodeURIComponent(order.id)}`}>{order.orderNumber}</Link></td><td data-label="Status">{order.status}</td><td data-label="Payment">{order.paymentStatus}</td><td data-label="Total">{formatCurrency(order.totalAmount, order.currency)}</td><td data-label="Placed"><time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString()}</time></td>
        </tr>)}</tbody></table></div> : <p>No orders are associated with this customer.</p>}
      </section>
    </> : null}
  </main>
}
