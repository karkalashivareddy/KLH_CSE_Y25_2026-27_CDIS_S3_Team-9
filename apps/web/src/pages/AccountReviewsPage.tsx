import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getAccountReviews, updateAccountReview, type AccountReview, type AccountReviewPage } from '../api'
import { Button } from '../components/ui/Button'
import '../styles/reviews.css'

const pageSize = 20
const statusLabel = (status: string) => status.toLowerCase().replaceAll('_', ' ')

export function AccountReviewsPage() {
  const [data, setData] = useState<AccountReviewPage | null>(null)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<AccountReview | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let active = true
    void getAccountReviews(page, pageSize).then((result) => {
      if (!active) return
      setData(result); setError('')
    }).catch((failure: unknown) => {
      if (active) setError(failure instanceof Error ? failure.message : 'Your review history could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, retry])

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing || pending) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const rating = Number(fields.get('rating'))
    const title = String(fields.get('title') ?? '').trim()
    const body = String(fields.get('body') ?? '').trim()
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || title.length < 3 || body.length < 10) {
      setError('Choose a rating and provide a title and review text.'); return
    }
    setPending(true); setError(''); setNotice('')
    try {
      const updated = await updateAccountReview(editing.id, { rating, title, body })
      setData((current) => current ? { ...current, items: current.items.map((item) => item.id === updated.id ? updated : item) } : current)
      setEditing(null)
      setNotice(updated.status === 'PENDING' ? 'Your updated review was resubmitted for moderation.' : `Review updated. Current status: ${statusLabel(updated.status)}.`)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Your review could not be updated.') }
    finally { setPending(false) }
  }

  return <main className="page-content rc-account-reviews">
    <Link className="rc-back-link" to="/account">Back to your account</Link>
    <header className="rc-page-heading"><span className="eyebrow">CUSTOMER ACCOUNT</span><h1>Your reviews</h1><p>Reviews stay private until approved. Editing a review sends it back through moderation.</p></header>
    {notice && <p role="status" className="rc-inline-notice">{notice}</p>}
    {error && <div role="alert" className="rc-error-panel"><p>{error}</p>{!pending && <Button variant="secondary" onClick={() => { setError(''); setLoading(true); setRetry((value) => value + 1) }}>Retry reviews</Button>}</div>}
    {loading && <p role="status">Loading your reviews…</p>}
    {!loading && !error && data?.items.length === 0 && <section className="empty-state"><h2>No reviews submitted</h2><p>After a paid order is delivered, you can review the eligible item from its product page.</p><Link to="/orders">View your orders</Link></section>}
    {!loading && data && data.items.length > 0 && <section className="rc-review-list" aria-label="Your submitted reviews">
      {data.items.map((review) => <article className="rc-review-card" key={review.id}>
        <header><div><span className={`rc-review-status status-${review.status.toLowerCase()}`}>{statusLabel(review.status)}</span><h2>{review.title}</h2></div><time dateTime={review.updatedAt}>Updated {new Date(review.updatedAt).toLocaleDateString()}</time></header>
        <p className="rc-review-product"><Link to={`/products/${review.productId}`}>{review.productName}</Link> · {review.sku}</p>
        <p className="rc-review-stars" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</p>
        <p className="rc-review-body">{review.body}</p>
        {review.moderationNote && <p className="rc-review-note">Moderator note: {review.moderationNote}</p>}
        {editing?.id === review.id ? <form className="rc-review-form" onSubmit={(event) => void update(event)}>
          <fieldset disabled={pending}><legend>Rating</legend><div className="rc-review-rating">{[1, 2, 3, 4, 5].map((value) => <label key={value}><input type="radio" name="rating" value={value} defaultChecked={value === editing.rating} required /><span aria-hidden="true">{value}★</span><span className="rc-visually-hidden">{value} stars</span></label>)}</div></fieldset>
          <label htmlFor={`account-review-title-${review.id}`}>Review title</label><input id={`account-review-title-${review.id}`} name="title" minLength={3} maxLength={120} defaultValue={editing.title} required disabled={pending} />
          <label htmlFor={`account-review-body-${review.id}`}>Review text</label><textarea id={`account-review-body-${review.id}`} name="body" minLength={10} maxLength={4000} defaultValue={editing.body} required disabled={pending} />
          <div className="rc-inline-actions"><Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save and resubmit'}</Button><Button type="button" variant="ghost" disabled={pending} onClick={() => setEditing(null)}>Cancel</Button></div>
        </form> : <Button variant="secondary" onClick={() => { setError(''); setEditing(review) }}>Edit review</Button>}
      </article>)}
    </section>}
    {!loading && data && data.totalPages > 1 && <nav className="rc-review-pagination" aria-label="Your review pages"><Button variant="secondary" disabled={page <= 0} onClick={() => { setLoading(true); setPage((value) => Math.max(0, value - 1)) }}>Previous</Button><span aria-current="page">Page {page + 1} of {data.totalPages}</span><Button variant="secondary" disabled={page + 1 >= data.totalPages} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Next</Button></nav>}
  </main>
}
