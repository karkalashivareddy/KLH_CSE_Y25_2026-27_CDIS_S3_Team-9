import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, getAdminSupportTickets, updateAdminSupportTicketStatus, type SupportTicket } from '../api'
import { Button } from '../components/ui/Button'

const pageSize = 20
const label = (status: string) => status.toLowerCase().replaceAll('_', ' ')

export function AdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getAdminSupportTickets(page, pageSize, filter || undefined).then((result) => {
      if (!active) return
      setTickets(result.content); setTotalPages(result.totalPages)
      setError('')
    }).catch((failure: unknown) => {
      if (active) setError(failure instanceof ApiError ? failure.message : 'The support queue could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, filter, reload])

  async function update(ticket: SupportTicket, status: 'IN_PROGRESS' | 'RESOLVED') {
    setPending(ticket.id); setError(''); setNotice('')
    try {
      const updated = await updateAdminSupportTicketStatus(ticket.id, status)
      setTickets((current) => filter && updated.status !== filter ? current.filter((item) => item.id !== updated.id) : current.map((item) => item.id === updated.id ? updated : item))
      setNotice(`Request “${updated.subject}” marked ${label(updated.status)}.`)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The request status could not be updated.') }
    finally { setPending(null) }
  }

  return <main className="page-content rc-admin-support">
    <Link className="back-link" to="/admin">Administration</Link>
    <header className="rc-page-heading"><span className="eyebrow">CUSTOMER CARE</span><h1>Support inbox</h1><p className="page-lead">Review customer requests and record their current handling status.</p></header>
    {notice && <p role="status" className="rc-inline-notice">{notice}</p>}
    {error && <div role="alert" className="rc-error-panel"><p>{error}</p><Button variant="secondary" onClick={() => { setError(''); setLoading(true); setReload((value) => value + 1) }}>Retry loading queue</Button></div>}
    <label className="rc-support-filter">Filter requests
      <select aria-label="Filter support requests by status" value={filter} disabled={loading || pending !== null} onChange={(event) => { setPage(0); setLoading(true); setFilter(event.target.value) }}>
        <option value="">All statuses</option><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option>
      </select>
    </label>
    {loading ? <p role="status">Loading support requests…</p> : tickets.length === 0 ? <section className="empty-state"><h2>No support requests</h2><p>There are no customer requests in this queue.</p></section> : <section className="rc-admin-support-list" aria-label="Customer support requests">
      {tickets.map((ticket) => <article className="order-detail-card rc-order-card rc-admin-support-ticket" key={ticket.id}>
        <header className="rc-support-ticket-heading"><div><span className="eyebrow">{ticket.category} · REQUEST {ticket.id}</span><h2>{ticket.subject}</h2></div><span className="order-status">{label(ticket.status)}</span></header>
        <p className="rc-support-message">{ticket.message}</p>
        <p className="rc-support-meta">Received {new Date(ticket.createdAt).toLocaleString()} · Updated {new Date(ticket.updatedAt).toLocaleString()}</p>
        <div className="rc-inline-actions">
          {ticket.status !== 'IN_PROGRESS' && ticket.status !== 'RESOLVED' && <Button variant="secondary" disabled={pending === ticket.id} onClick={() => void update(ticket, 'IN_PROGRESS')}>{pending === ticket.id ? 'Saving…' : 'Mark in progress'}</Button>}
          {ticket.status !== 'RESOLVED' && <Button disabled={pending === ticket.id} onClick={() => void update(ticket, 'RESOLVED')}>{pending === ticket.id ? 'Saving…' : 'Resolve request'}</Button>}
        </div>
      </article>)}
    </section>}
    {!loading && totalPages > 1 && <nav className="rc-support-pagination" aria-label="Support inbox pages">
      <Button variant="secondary" disabled={page <= 0} onClick={() => { setLoading(true); setPage((value) => Math.max(0, value - 1)) }}>Previous</Button><span>Page {page + 1} of {totalPages}</span><Button variant="secondary" disabled={page + 1 >= totalPages} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Next</Button>
    </nav>}
  </main>
}
