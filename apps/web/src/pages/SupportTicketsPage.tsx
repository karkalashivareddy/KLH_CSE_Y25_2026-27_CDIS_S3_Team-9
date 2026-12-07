import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, createSupportTicket, getSupportTicket, getSupportTickets, type SupportTicket } from '../api'
import { Button } from '../components/ui/Button'
import '../styles/auth.css'
import '../styles/routes-commerce.css'

const pageSize = 10
const dateLabel = (value: string) => new Date(value).toLocaleString()
const statusLabel = (status: string) => status.toLowerCase().replaceAll('_', ' ')

export function SupportTicketsPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [selected, setSelected] = useState<SupportTicket | null>(null)
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getSupportTickets(page, pageSize).then((result) => {
      if (!active) return
      setTickets(result.content)
      setTotalPages(result.totalPages)
      setError('')
    }).catch((failure: unknown) => {
      if (active) setError(failure instanceof ApiError ? failure.message : 'Your support requests could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, reload])

  async function openTicket(id: string) {
    setDetailLoading(true); setError(''); setNotice('')
    try { setSelected(await getSupportTicket(id)) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This support request could not be opened.') }
    finally { setDetailLoading(false) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const input = { subject: String(fields.get('subject') ?? '').trim(), category: String(fields.get('category') ?? ''), message: String(fields.get('message') ?? '').trim() }
    if (!input.subject || !input.category || !input.message) { setError('Complete each field before sending your request.'); return }
    setPending(true); setError(''); setNotice('')
    try {
      const created = await createSupportTicket(input)
      form.reset()
      setSelected(created)
      setPage(0)
      setNotice('Your support request was submitted.')
      try {
        const firstPage = await getSupportTickets(0, pageSize)
        setTickets(firstPage.content); setTotalPages(firstPage.totalPages)
      } catch {
        setError('Your request was submitted, but the request history could not be refreshed.')
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Your support request could not be submitted. Please try again.') }
    finally { setPending(false) }
  }

  return <main className="page-content rc-support-page">
    <Link className="rc-back-link" to="/account">Back to your account</Link>
    <header className="rc-page-heading"><span className="eyebrow">CUSTOMER CARE</span><h1>Support requests</h1><p>Send a question to the CloudResilience team and follow its status here.</p></header>
    {notice && <p className="rc-inline-notice" role="status">{notice}</p>}
    {error && <div className="rc-error-panel" role="alert"><p>{error}</p><Button variant="secondary" onClick={() => { setError(''); setLoading(true); setReload((value) => value + 1) }}>Retry loading requests</Button></div>}
    <div className="rc-support-layout">
      <section aria-labelledby="support-new-title" className="order-detail-card rc-order-card">
        <h2 id="support-new-title">How can we help?</h2>
        <form className="auth-form rc-support-form" onSubmit={(event) => void submit(event)}>
          <label htmlFor="support-subject">Subject</label>
          <input id="support-subject" name="subject" minLength={3} maxLength={120} required disabled={pending} />
          <label htmlFor="support-category">Topic</label>
          <select id="support-category" name="category" required defaultValue="ORDER" disabled={pending}>
            <option value="ORDER">Order or delivery</option><option value="RETURN">Returns or refunds</option><option value="ACCOUNT">Account access</option><option value="PRODUCT">Product question</option><option value="OTHER">Something else</option>
          </select>
          <label htmlFor="support-message">Message</label>
          <textarea id="support-message" name="message" minLength={10} maxLength={4000} rows={6} required disabled={pending} />
          <p className="rc-field-hint">Please do not include passwords or payment-card details.</p>
          <Button type="submit" disabled={pending}>{pending ? 'Sending request…' : 'Send support request'}</Button>
        </form>
      </section>
      <section aria-labelledby="support-list-title" className="rc-support-list">
        <div className="account-section-heading"><div><span className="eyebrow">YOUR REQUESTS</span><h2 id="support-list-title">Request history</h2></div></div>
        {detailLoading && <p role="status">Loading request details…</p>}
        {selected && !detailLoading && <article className="order-detail-card rc-order-card rc-support-detail" aria-label="Support request details">
          <div className="rc-support-ticket-heading"><div><span className="eyebrow">REQUEST {selected.id}</span><h3>{selected.subject}</h3></div><span className="order-status">{statusLabel(selected.status)}</span></div>
          <p className="rc-support-meta">{selected.category} · Submitted {dateLabel(selected.createdAt)}</p>
          <p className="rc-support-message">{selected.message}</p>
          <p className="rc-support-meta">Last updated {dateLabel(selected.updatedAt)}</p>
          <Button variant="ghost" onClick={() => setSelected(null)}>Close details</Button>
        </article>}
        {loading ? <p role="status">Loading your requests…</p> : tickets.length === 0 ? <div className="empty-state"><h3>No support requests yet</h3><p>Requests you send will appear here with their current status.</p></div> : <div className="rc-support-ticket-list">
          {tickets.map((ticket) => <article className="order-detail-card rc-order-card rc-support-ticket" key={ticket.id}>
            <div><span className="eyebrow">{ticket.category}</span><h3>{ticket.subject}</h3><p className="rc-support-meta">Submitted {dateLabel(ticket.createdAt)}</p></div>
            <span className="order-status">{statusLabel(ticket.status)}</span>
            <Button variant="secondary" onClick={() => void openTicket(ticket.id)}>View request</Button>
          </article>)}
        </div>}
        {!loading && totalPages > 1 && <nav className="rc-support-pagination" aria-label="Support request pages">
          <Button variant="secondary" disabled={page <= 0} onClick={() => { setSelected(null); setLoading(true); setPage((value) => Math.max(0, value - 1)) }}>Previous</Button>
          <span>Page {page + 1} of {totalPages}</span>
          <Button variant="secondary" disabled={page + 1 >= totalPages} onClick={() => { setSelected(null); setLoading(true); setPage((value) => value + 1) }}>Next</Button>
        </nav>}
      </section>
    </div>
  </main>
}
