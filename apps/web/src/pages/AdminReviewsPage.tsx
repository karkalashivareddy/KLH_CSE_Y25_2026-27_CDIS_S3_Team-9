import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, getAdminReviews, moderateAdminReview, type AdminReviewPage } from '../api'
import { Button } from '../components/ui/Button'
import '../styles/reviews.css'

const pageSize = 20

export function AdminReviewsPage() {
  const [page, setPage] = useState(0)
  const [data, setData] = useState<AdminReviewPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [pending, setPending] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getAdminReviews(page, pageSize, 'PENDING').then((result) => {
      if (!active) return
      setData(result); setError('')
    }).catch((failure: unknown) => {
      if (active) setError(failure instanceof ApiError ? failure.message : 'The pending review queue could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, retry])

  async function decide(reviewId: string, status: 'PUBLISHED' | 'REJECTED') {
    if (pending) return
    setPending(reviewId); setError(''); setNotice('')
    try {
      const updated = await moderateAdminReview(reviewId, status, notes[reviewId])
      setData((current) => current ? { ...current, items: current.items.filter((item) => item.id !== updated.id), totalElements: Math.max(0, current.totalElements - 1) } : current)
      setNotes((current) => { const next = { ...current }; delete next[reviewId]; return next })
      setNotice(`Review ${updated.id} ${status === 'PUBLISHED' ? 'published' : 'rejected'}.`)
      if (data && data.items.length === 1 && page > 0) { setLoading(true); setPage((value) => value - 1) }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The review decision could not be saved.') }
    finally { setPending(null) }
  }

  return <main className="page-content rc-admin-reviews">
    <Link className="back-link" to="/admin">Administration</Link>
    <header className="rc-page-heading"><span className="eyebrow">CUSTOMER CARE</span><h1>Review moderation</h1><p className="page-lead">Only reviews submitted against delivered, paid order items enter this queue.</p></header>
    {notice && <p role="status" className="rc-inline-notice">{notice}</p>}
    {error && <div role="alert" className="rc-error-panel"><p>{error}</p><Button variant="secondary" onClick={() => { setError(''); setLoading(true); setRetry((value) => value + 1) }}>Retry queue</Button></div>}
    {loading && <p role="status">Loading pending reviews…</p>}
    {!loading && !error && data?.items.length === 0 && <section className="empty-state"><h2>No pending reviews</h2><p>There are no customer reviews awaiting a moderation decision.</p></section>}
    {!loading && data && data.items.length > 0 && <section className="rc-review-list" aria-label="Pending product reviews">
      {data.items.map((review) => <article className="rc-review-card rc-admin-review-card" key={review.id}>
        <header><div><span className="rc-review-status status-pending">Pending</span><h2>{review.title}</h2></div><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleString()}</time></header>
        <p className="rc-review-product"><Link to={`/products/${review.productId}`}>{review.productName}</Link> · {review.sku}</p>
        <p className="rc-review-author">Submitted by {review.customerDisplayName} · Verified order item</p>
        <p className="rc-review-stars" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</p>
        <p className="rc-review-body">{review.body}</p>
        <label htmlFor={`moderation-note-${review.id}`}>Moderation note (optional)<textarea id={`moderation-note-${review.id}`} maxLength={1000} value={notes[review.id] ?? ''} disabled={pending === review.id} onChange={(event) => setNotes((current) => ({ ...current, [review.id]: event.target.value }))} /></label>
        <div className="rc-inline-actions"><Button disabled={pending === review.id} onClick={() => void decide(review.id, 'PUBLISHED')}>{pending === review.id ? 'Saving…' : 'Publish review'}</Button><Button variant="danger" disabled={pending === review.id} onClick={() => void decide(review.id, 'REJECTED')}>{pending === review.id ? 'Saving…' : 'Reject review'}</Button></div>
      </article>)}
    </section>}
    {!loading && data && data.totalPages > 1 && <nav className="rc-review-pagination" aria-label="Moderation queue pages"><Button variant="secondary" disabled={page <= 0} onClick={() => { setLoading(true); setPage((value) => Math.max(0, value - 1)) }}>Previous</Button><span>Page {page + 1} of {data.totalPages}</span><Button variant="secondary" disabled={page + 1 >= data.totalPages} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Next</Button></nav>}
  </main>
}
