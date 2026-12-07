import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getAccountReviews, getOrders, getProductReviews, submitProductReview, type OrderItem, type Product, type ProductReview, type ProductReviewPage } from '../../api'
import { Button } from '../ui/Button'
import '../../styles/reviews.css'

const reviewPageSize = 10
const orderPageSize = 50

async function allCustomerOrders() {
  const first = await getOrders(0, orderPageSize)
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => getOrders(index + 1, orderPageSize)))
  return [first, ...rest].flatMap((page) => page.content)
}

async function allCustomerReviews() {
  const first = await getAccountReviews(0, 50)
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => getAccountReviews(index + 1, 50)))
  return [first, ...rest].flatMap((page) => page.items)
}

function Stars({ rating, label }: { rating: number; label: string }) {
  return <span className="rc-review-stars" aria-label={label}>{'★'.repeat(Math.max(0, Math.min(5, rating)))}{'☆'.repeat(Math.max(0, 5 - Math.min(5, rating)))}</span>
}

export function ProductReviewsSection({ product, customerId, signedIn = false }: { product: Product; customerId?: string; signedIn?: boolean }) {
  const [reviewPage, setReviewPage] = useState<ProductReviewPage | null>(null)
  const [publicLoading, setPublicLoading] = useState(true)
  const [publicError, setPublicError] = useState('')
  const [publicRetry, setPublicRetry] = useState(0)
  const [publicPage, setPublicPage] = useState(0)
  const [eligibleItems, setEligibleItems] = useState<OrderItem[]>([])
  const [eligibilityState, setEligibilityState] = useState<{ owner?: string; loading: boolean; error: string }>({ owner: customerId, loading: Boolean(customerId), error: '' })
  const [eligibilityRetry, setEligibilityRetry] = useState(0)
  const [selectedOrderItemId, setSelectedOrderItemId] = useState('')
  const [rating, setRating] = useState(0)
  const [pending, setPending] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [notice, setNotice] = useState('')
  const eligibilityLoading = customerId ? eligibilityState.owner !== customerId || eligibilityState.loading : false
  const publicReviews = reviewPage?.items ?? []
  const publishedReviewCount = reviewPage?.reviewCount ?? publicReviews.length

  useEffect(() => {
    let active = true
    void getProductReviews(product.id, publicPage, reviewPageSize).then((result) => {
      if (!active) return
      setReviewPage(result); setPublicError('')
    }).catch((failure: unknown) => {
      if (active) setPublicError(failure instanceof Error ? failure.message : 'Published reviews could not be loaded.')
    }).finally(() => { if (active) setPublicLoading(false) })
    return () => { active = false }
  }, [product.id, publicPage, publicRetry])

  useEffect(() => {
    if (!customerId) return undefined
    let active = true
    void Promise.all([allCustomerOrders(), allCustomerReviews()]).then(([orders, reviews]) => {
      if (!active) return
      const reviewedItems = new Set(reviews.map((review) => review.orderItemId))
      const eligible = orders.filter((order) => order.status === 'DELIVERED' && order.paymentStatus === 'SUCCEEDED')
        .flatMap((order) => order.items.filter((item) => item.productId === product.id && !reviewedItems.has(item.itemId)))
      setEligibleItems(eligible)
      setSelectedOrderItemId((current) => eligible.some((item) => item.itemId === current) ? current : eligible[0]?.itemId ?? '')
      setEligibilityState({ owner: customerId, loading: false, error: '' })
    }).catch((failure: unknown) => {
      if (active) { setEligibleItems([]); setEligibilityState({ owner: customerId, loading: false, error: failure instanceof Error ? failure.message : 'Purchase eligibility could not be checked.' }) }
    })
    return () => { active = false }
  }, [customerId, product.id, eligibilityRetry])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!customerId || pending || !eligibleItems.some((item) => item.itemId === selectedOrderItemId) || rating < 1 || rating > 5) return
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('reviewTitle') ?? '').trim()
    const body = String(fields.get('reviewBody') ?? '').trim()
    const form = event.currentTarget
    if (title.length < 3 || body.length < 10) { setSubmitError('Add a title and a few details about your experience.'); return }
    setPending(true); setSubmitError(''); setNotice('')
    try {
      const created = await submitProductReview(product.id, { orderItemId: selectedOrderItemId, rating, title, body })
      setEligibleItems((current) => current.filter((item) => item.itemId !== selectedOrderItemId))
      setRating(0)
      form.reset()
      setNotice(created.status === 'PENDING' ? 'Review submitted for moderation. It will appear publicly only after approval.' : `Review status: ${created.status.toLowerCase()}.`)
    } catch (failure) { setSubmitError(failure instanceof Error ? failure.message : 'Your review could not be submitted.') }
    finally { setPending(false) }
  }

  return <section className="rc-reviews" aria-labelledby="product-reviews-title">
    <header className="rc-reviews-heading"><div><span className="eyebrow">VERIFIED-PURCHASE REVIEWS</span><h2 id="product-reviews-title">Customer reviews</h2></div>
      {reviewPage && publishedReviewCount > 0 && <p><strong>{reviewPage.averageRating === null ? '—' : reviewPage.averageRating.toFixed(1)}</strong><span> / 5 · {publishedReviewCount} published {publishedReviewCount === 1 ? 'review' : 'reviews'}</span></p>}
    </header>
    {publicLoading && <p role="status">Loading published reviews…</p>}
    {publicError && <div className="rc-error-panel" role="alert"><p>Published reviews are unavailable right now. {publicError}</p><Button variant="secondary" onClick={() => { setPublicLoading(true); setPublicRetry((value) => value + 1) }}>Retry reviews</Button></div>}
    {!publicLoading && !publicError && reviewPage && publishedReviewCount === 0 && <p className="rc-reviews-empty">No published reviews yet. Reviews appear here only after a verified purchase and moderation.</p>}
    {!publicLoading && !publicError && reviewPage && publicReviews.length > 0 && <div className="rc-review-list">
      {publicReviews.map((review: ProductReview) => <article className="rc-review-card" key={review.id}>
        <header><div><Stars rating={review.rating} label={`${review.rating} out of 5 stars`} /><h3>{review.title}</h3></div><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString()}</time></header>
        <p className="rc-review-body">{review.body}</p>
        <p className="rc-review-author">{review.displayName}{review.verifiedPurchase && <span>Verified purchase</span>}</p>
      </article>)}
    </div>}
    {!publicLoading && !publicError && reviewPage && reviewPage.totalPages > 1 && <nav className="rc-review-pagination" aria-label="Review pages">
      <Button variant="secondary" disabled={publicPage === 0} onClick={() => setPublicPage((page) => Math.max(0, page - 1))}>Previous reviews</Button><span>Page {publicPage + 1} of {reviewPage.totalPages}</span><Button variant="secondary" disabled={publicPage + 1 >= reviewPage.totalPages} onClick={() => setPublicPage((page) => page + 1)}>Next reviews</Button>
    </nav>}

    {customerId && <section className="rc-review-submit" aria-labelledby="write-review-title">
      <h3 id="write-review-title">Share your experience</h3>
      {notice && <p className="rc-inline-notice" role="status">{notice}</p>}
      {eligibilityLoading && <p role="status">Checking delivered purchases…</p>}
      {eligibilityState.owner === customerId && eligibilityState.error && <div className="rc-error-panel" role="alert"><p>{eligibilityState.error}</p><Button variant="secondary" onClick={() => { setEligibilityState((state) => ({ ...state, loading: true, error: '' })); setEligibilityRetry((value) => value + 1) }}>Retry eligibility check</Button></div>}
      {eligibilityState.owner === customerId && !eligibilityLoading && !eligibilityState.error && eligibleItems.length === 0 && <p className="rc-reviews-empty">A review form is available after this product has been delivered and payment confirmed. Each order item can be reviewed once.</p>}
      {eligibilityState.owner === customerId && !eligibilityLoading && !eligibilityState.error && eligibleItems.length > 0 && <form className="rc-review-form" onSubmit={(event) => void submit(event)}>
        {submitError && <p className="rc-form-error" role="alert">{submitError}</p>}
        <label htmlFor="review-order-item">Verified order item</label>
        <select id="review-order-item" value={selectedOrderItemId} required disabled={pending} onChange={(event) => setSelectedOrderItemId(event.target.value)}>
          {eligibleItems.map((item) => <option key={item.itemId} value={item.itemId}>{item.productName} · {item.sku} · order item {item.itemId}</option>)}
        </select>
        <fieldset disabled={pending}><legend>Your rating</legend><div className="rc-review-rating">
          {[1, 2, 3, 4, 5].map((value) => <label key={value}><input type="radio" name="rating" value={value} checked={rating === value} required onChange={() => setRating(value)} /><span aria-hidden="true">{value}★</span><span className="rc-visually-hidden">{value} {value === 1 ? 'star' : 'stars'}</span></label>)}
        </div></fieldset>
        <label htmlFor="review-title">Review title</label><input id="review-title" name="reviewTitle" minLength={3} maxLength={120} required disabled={pending} />
        <label htmlFor="review-body">Your review</label><textarea id="review-body" name="reviewBody" minLength={10} maxLength={4000} rows={5} required disabled={pending} />
        <p className="rc-field-hint">Your review stays private until approved. Please do not include contact or payment details.</p>
        <Button type="submit" disabled={pending || rating === 0}>{pending ? 'Submitting…' : 'Submit for review'}</Button>
      </form>}
    </section>}
    {!customerId && !signedIn && <p className="rc-review-signin"><Link to="/login">Sign in</Link> to check whether you can review this product.</p>}
    {!customerId && signedIn && <p className="rc-review-signin">Verified-purchase reviews are available to customer accounts after delivery and payment confirmation.</p>}
  </section>
}
