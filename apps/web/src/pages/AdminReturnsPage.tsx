import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, decideAdminReturn, getAdminReturns, type CustomerReturn, type CustomerReturnStatus } from '../api'
import { Button } from '../components/ui/Button'
import { formatCurrency } from '../lib/formatCurrency'

const nextStatuses: Partial<Record<CustomerReturnStatus, CustomerReturnStatus[]>> = {
  REQUESTED: ['APPROVED', 'REJECTED'], APPROVED: ['RECEIVED'], RECEIVED: ['REFUNDED'],
}

export function AdminReturnsPage() {
  const [returns, setReturns] = useState<CustomerReturn[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(0)
  const [statusFilter, setStatusFilter] = useState<CustomerReturnStatus | ''>('')
  const [hasMore, setHasMore] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [reason, setReason] = useState<Record<string, string>>({})
  const pageSize = 50

  useEffect(() => {
    let active = true
    getAdminReturns(0, pageSize, statusFilter || undefined).then((rows) => {
      if (active) { setReturns(rows); setHasMore(rows.length === pageSize); setError('') }
    })
      .catch((failure: unknown) => { if (active) setError(failure instanceof ApiError ? failure.message : 'Return requests are unavailable.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [statusFilter])

  async function loadMore() {
    if (loadingMore) return
    const nextPage = page + 1
    setLoadingMore(true); setError('')
    try {
      const rows = await getAdminReturns(nextPage, pageSize, statusFilter || undefined)
      setReturns((current) => [...current, ...rows])
      setPage(nextPage)
      setHasMore(rows.length === pageSize)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'More return requests are unavailable.') }
    finally { setLoadingMore(false) }
  }

  async function decide(item: CustomerReturn, status: CustomerReturnStatus) {
    const resolution = reason[item.id]?.trim()
    if (status === 'REJECTED' && !resolution) { setError('Add a reason before rejecting a return.'); return }
    setPending(item.id); setError('')
    try {
      const updated = await decideAdminReturn(item.id, status, resolution)
      setReturns((current) => current.map((row) => row.id === updated.id ? updated : row))
      setReason((current) => ({ ...current, [item.id]: '' }))
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The return status could not be updated.') }
    finally { setPending(null) }
  }

  return <main className="page-content rc-admin-returns">
    <Link className="back-link" to="/admin">Administration</Link>
    <header className="rc-page-heading"><span className="eyebrow">CUSTOMER CARE</span><h1>Returns & refunds</h1><p className="page-lead">Review customer requests and record simulated refund and restock decisions.</p></header>
    {error && <p role="alert" className="rc-form-error">{error}</p>}
    <label className="rc-return-filter">Filter requests
      <select aria-label="Filter returns by status" disabled={loading || loadingMore} value={statusFilter} onChange={(event) => {
        setReturns([]); setPage(0); setHasMore(false); setLoading(true); setStatusFilter(event.target.value as CustomerReturnStatus | '')
      }}>
        <option value="">All statuses</option>
        {(['REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED', 'REFUNDED'] as const).map((status) => <option value={status} key={status}>{status.toLowerCase()}</option>)}
      </select>
    </label>
    {loading ? <p role="status">Loading return requests…</p> : returns.length === 0 ? <section className="empty-state"><h2>No return requests</h2><p>Customer return requests will appear here when submitted.</p></section> : <section className="rc-admin-return-list" aria-label="Return requests">
      {returns.map((item) => <article className="rc-return-record" key={item.id}>
        <header><div><span className="eyebrow">{item.orderNumber}</span><h2>{item.items.map((line) => line.productName).join(', ')}</h2></div><span className="order-status">{item.status.toLowerCase().replaceAll('_', ' ')}</span></header>
        <p>{item.reason}</p><ul>{item.items.map((line) => <li key={line.orderItemId}>{line.productName} · quantity {line.quantity}{line.refundAmount > 0 ? ` · ${formatCurrency(line.refundAmount, item.currency)}` : ''}</li>)}</ul>
        <small>Requested {new Date(item.requestedAt).toLocaleString()} · Refunds are simulated; no external payment is issued.</small>
        {item.status === 'REQUESTED' && <label>Resolution note<textarea maxLength={500} value={reason[item.id] ?? ''} onChange={(event) => setReason((current) => ({ ...current, [item.id]: event.target.value }))} /></label>}
        <div className="rc-order-actions">{(nextStatuses[item.status] ?? []).map((status) => <Button key={status} variant={status === 'REJECTED' ? 'danger' : 'secondary'} disabled={pending === item.id} onClick={() => void decide(item, status)}>{pending === item.id ? 'Saving…' : `Mark ${status.toLowerCase()}`}</Button>)}</div>
      </article>)}
    </section>}
    {!loading && hasMore && <Button variant="secondary" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Loading…' : 'Load more return requests'}</Button>}
  </main>
}
