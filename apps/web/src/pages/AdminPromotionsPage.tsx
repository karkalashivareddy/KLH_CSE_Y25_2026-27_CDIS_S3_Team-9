import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, createAdminPromotion, getAdminCategories, getAdminProducts, getAdminPromotions, setAdminPromotionActive, type AdminPromotion, type AdminPromotionInput, type Category, type Product } from '../api'
import { Button } from '../components/ui/Button'
import { formatCurrency } from '../lib/formatCurrency'

const defaultStart = () => {
  const value = new Date()
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset())
  return value.toISOString().slice(0, 16)
}
const defaultEnd = () => {
  const value = new Date()
  value.setDate(value.getDate() + 30)
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset())
  return value.toISOString().slice(0, 16)
}
const messageFor = (error: unknown) => error instanceof ApiError ? error.message : 'The promotion request failed. Please try again.'

export function AdminPromotionsPage() {
  const [promotions, setPromotions] = useState<AdminPromotion[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [eligibleCategoryIds, setEligibleCategoryIds] = useState<string[]>([])
  const [productQuery, setProductQuery] = useState('')
  const [productMatches, setProductMatches] = useState<Product[]>([])
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([])
  const [productSearchError, setProductSearchError] = useState('')
  const [productSearchLoading, setProductSearchLoading] = useState(true)
  const [loading, setLoading] = useState(true)
  const [retryToken, setRetryToken] = useState(0)
  const [productSearchRetry, setProductSearchRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE')
  const [discountValue, setDiscountValue] = useState('10')
  const [currency, setCurrency] = useState('INR')
  const [minimumSubtotal, setMinimumSubtotal] = useState('0')
  const [startsAt, setStartsAt] = useState(defaultStart)
  const [endsAt, setEndsAt] = useState(defaultEnd)
  const [maxRedemptions, setMaxRedemptions] = useState('1000')
  const [maxPerCustomer, setMaxPerCustomer] = useState('1')

  useEffect(() => {
    let active = true
    Promise.all([getAdminPromotions(), getAdminCategories()]).then(([items, nextCategories]) => {
      if (active) { setPromotions(items); setCategories(nextCategories.filter((category) => category.active)) }
    }).catch((failure: unknown) => {
      if (active) setError(messageFor(failure))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [retryToken])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      getAdminProducts(0, productQuery.trim(), 'ACTIVE').then((page) => {
        if (active) { setProductMatches(page.content); setProductSearchError(''); setProductSearchLoading(false) }
      }).catch(() => { if (active) { setProductSearchError('Product search is unavailable.'); setProductSearchLoading(false) } })
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [productQuery, productSearchRetry])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    const input: AdminPromotionInput = {
      code: code.trim().toUpperCase(), discountType, discountValue: Number(discountValue),
      currency: discountType === 'FIXED' ? currency.trim().toUpperCase() : null,
      minimumSubtotal: Number(minimumSubtotal), startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(),
      maxRedemptions: Number(maxRedemptions), maxPerCustomer: Number(maxPerCustomer),
      eligibleProductIds: selectedProducts.map((product) => product.id), eligibleCategoryIds,
    }
    try {
      const created = await createAdminPromotion(input)
      setPromotions((items) => [created, ...items])
      setCode(''); setEligibleCategoryIds([]); setSelectedProducts([]); setNotice(`Promotion ${created.code} created and activated.`)
    } catch (failure) { setError(messageFor(failure)) }
    finally { setSaving(false) }
  }

  async function toggle(promotion: AdminPromotion) {
    setError(''); setNotice('')
    try {
      const updated = await setAdminPromotionActive(promotion.id, !promotion.active)
      setPromotions((items) => items.map((item) => item.id === updated.id ? updated : item))
      setNotice(`${updated.code} ${updated.active ? 'activated' : 'deactivated'}.`)
    } catch (failure) { setError(messageFor(failure)) }
  }

  return <main className="page-content info-page rc-admin-promotions">
    <Link className="rc-back-link" to="/admin">← Administration</Link>
    <p className="eyebrow">STORE OPERATIONS</p>
    <h1>Promotions</h1>
    <p>Create and control demo coupon rules. Prices and eligibility remain authoritative in checkout.</p>
    {error && <div className="rc-inline-error" role="alert"><p>{error}</p><Button variant="secondary" onClick={() => { setLoading(true); setError(''); setRetryToken((value) => value + 1) }}>Retry promotion data</Button></div>}
    {notice && <p className="rc-notice rc-inline-notice" role="status">{notice}</p>}

    <section aria-labelledby="create-promotion-heading">
      <form className="rc-admin-form" onSubmit={(event) => void submit(event)}>
        <h2 id="create-promotion-heading">Create a promotion</h2>
        <label htmlFor="promotion-code">Code</label>
        <input id="promotion-code" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} minLength={3} maxLength={32} pattern="[A-Z0-9_-]+" required autoComplete="off" />
        <div className="rc-admin-columns">
          <div className="catalog-filter-field"><label htmlFor="promotion-type">Discount type</label>
            <select id="promotion-type" value={discountType} onChange={(event) => setDiscountType(event.target.value as 'PERCENTAGE' | 'FIXED')}><option value="PERCENTAGE">Percentage</option><option value="FIXED">Fixed amount</option></select></div>
          <div className="catalog-filter-field"><label htmlFor="promotion-value">Discount value</label><input id="promotion-value" type="number" min="0.01" max={discountType === 'PERCENTAGE' ? '100' : undefined} step="0.01" value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} required /></div>
          {discountType === 'FIXED' && <div className="catalog-filter-field"><label htmlFor="promotion-currency">Currency (ISO 4217)</label><input id="promotion-currency" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} pattern="[A-Z]{3}" maxLength={3} required /></div>}
          <div className="catalog-filter-field"><label htmlFor="promotion-minimum">Minimum subtotal</label><input id="promotion-minimum" type="number" min="0" step="0.01" value={minimumSubtotal} onChange={(event) => setMinimumSubtotal(event.target.value)} required /></div>
          <div className="catalog-filter-field"><label htmlFor="promotion-start">Starts</label><input id="promotion-start" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required /></div>
          <div className="catalog-filter-field"><label htmlFor="promotion-end">Ends</label><input id="promotion-end" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required /></div>
          <div className="catalog-filter-field"><label htmlFor="promotion-limit">Total redemption limit</label><input id="promotion-limit" type="number" min="1" max="10000000" step="1" value={maxRedemptions} onChange={(event) => setMaxRedemptions(event.target.value)} required /></div>
          <div className="catalog-filter-field"><label htmlFor="promotion-customer-limit">Per-customer limit</label><input id="promotion-customer-limit" type="number" min="1" max="10000000" step="1" value={maxPerCustomer} onChange={(event) => setMaxPerCustomer(event.target.value)} required /></div>
        </div>

        <fieldset className="rc-admin-fieldset">
          <legend>Eligible categories</legend>
          <p>Category and product selections combine. Leave both empty to allow all eligible products.</p>
          {categories.length === 0 ? <p>No active categories are available.</p> : <div className="rc-admin-columns">{categories.map((category) => <label key={category.id} className="rc-checkbox-label"><input type="checkbox" checked={eligibleCategoryIds.includes(category.id)} onChange={(event) => setEligibleCategoryIds((current) => event.target.checked ? [...current, category.id] : current.filter((id) => id !== category.id))} />{category.name}</label>)}</div>}
        </fieldset>
        <fieldset className="rc-admin-fieldset">
          <legend>Additional eligible products</legend>
          <label htmlFor="promotion-product-search">Search active products by name or SKU</label>
          <input id="promotion-product-search" type="search" value={productQuery} onChange={(event) => { setProductQuery(event.target.value); setProductSearchLoading(true) }} />
          {productSearchLoading && <p role="status">Searching products�</p>}
          {productSearchError && <div role="alert"><p>{productSearchError}</p><Button variant="secondary" onClick={() => { setProductSearchLoading(true); setProductSearchError(''); setProductSearchRetry((value) => value + 1) }}>Retry product search</Button></div>}
          {selectedProducts.length > 0 && <ul aria-label="Selected promotion products">{selectedProducts.map((product) => <li key={product.id}>{product.sku} � {product.name} <Button variant="secondary" onClick={() => setSelectedProducts((items) => items.filter((item) => item.id !== product.id))}>Remove {product.sku}</Button></li>)}</ul>}
          <div className="rc-admin-columns">{productMatches.filter((product) => !selectedProducts.some((selected) => selected.id === product.id)).slice(0, 20).map((product) => <label key={product.id} className="rc-checkbox-label"><input type="checkbox" onChange={(event) => { if (event.target.checked) setSelectedProducts((items) => [...items, product]) }} />{product.sku} � {product.name}</label>)}</div>
          {productMatches.length === 0 && !productSearchError && !productSearchLoading && <p>No active products match this search.</p>}
        </fieldset>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Creating…' : 'Create promotion'}</Button>
      </form>
    </section>

    <section aria-labelledby="promotion-list-heading">
      <h2 id="promotion-list-heading">Promotion rules</h2>
      {loading ? <p role="status">Loading promotions…</p> : promotions.length === 0 ? <p>No promotion rules are available.</p> :
        <div className="rc-table-wrap"><table className="rc-table"><thead><tr><th>Code</th><th>Offer</th><th>Validity</th><th>Usage</th><th>Status</th><th><span className="rc-visually-hidden">Action</span></th></tr></thead>
          <tbody>{promotions.map((promotion) => <tr key={promotion.id}>
            <td><strong>{promotion.code}</strong></td>
            <td>{promotion.discountType === 'PERCENTAGE' ? `${promotion.discountValue}%` : formatCurrency(promotion.discountValue, promotion.currency ?? 'INR')}<br /><small>Minimum {promotion.discountType === 'PERCENTAGE' ? `${promotion.minimumSubtotal.toFixed(2)} in cart currency` : formatCurrency(promotion.minimumSubtotal, promotion.currency ?? 'INR')}</small></td>
            <td>{new Date(promotion.startsAt).toLocaleString()}<br />to {new Date(promotion.endsAt).toLocaleString()}</td>
            <td>{promotion.redemptions} / {promotion.maxRedemptions}<br /><small>Limit {promotion.maxPerCustomer} per customer</small></td>
            <td>{promotion.active ? 'Active' : 'Inactive'}<br /><small>{promotion.eligibleCategoryIds.length || promotion.eligibleProductIds.length ? `${promotion.eligibleCategoryIds.length} categories, ${promotion.eligibleProductIds.length} products` : 'All products'}</small></td>
            <td><Button variant="secondary" onClick={() => void toggle(promotion)}>{promotion.active ? 'Deactivate' : 'Activate'}</Button></td>
          </tr>)}</tbody></table></div>}
    </section>
  </main>
}
