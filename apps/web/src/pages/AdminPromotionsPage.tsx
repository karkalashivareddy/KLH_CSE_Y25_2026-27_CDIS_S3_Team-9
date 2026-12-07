import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, createAdminPromotion, getAdminPromotions, setAdminPromotionActive, type AdminPromotion, type AdminPromotionInput } from '../api'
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
  const [loading, setLoading] = useState(true)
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
    getAdminPromotions().then((items) => {
      if (active) setPromotions(items)
    }).catch((failure: unknown) => {
      if (active) setError(messageFor(failure))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    const input: AdminPromotionInput = {
      code: code.trim().toUpperCase(), discountType, discountValue: Number(discountValue),
      currency: discountType === 'FIXED' ? currency.trim().toUpperCase() : null,
      minimumSubtotal: Number(minimumSubtotal), startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(),
      maxRedemptions: Number(maxRedemptions), maxPerCustomer: Number(maxPerCustomer),
    }
    try {
      const created = await createAdminPromotion(input)
      setPromotions((items) => [created, ...items])
      setCode(''); setNotice(`Promotion ${created.code} created and activated.`)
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
    {error && <p className="rc-inline-error" role="alert">{error}</p>}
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
            <td>{promotion.active ? 'Active' : 'Inactive'}</td>
            <td><Button variant="secondary" onClick={() => void toggle(promotion)}>{promotion.active ? 'Deactivate' : 'Activate'}</Button></td>
          </tr>)}</tbody></table></div>}
    </section>
  </main>
}
