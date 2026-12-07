import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getSavedAddresses, removeSavedAddress, saveAddress, setDefaultAddress, type SavedAddress } from '../api'
import { ShippingFields } from '../components/commerce/ShippingFields'
import { readShippingAddress } from '../lib/shipping-address'
import { Button } from '../components/ui/Button'
import '../styles/auth.css'
import '../styles/routes-commerce.css'

export function AccountAddresses() {
  const [addresses, setAddresses] = useState<SavedAddress[]>([])
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState<SavedAddress | 'new' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    let active = true
    void getSavedAddresses().then((rows) => {
      if (active) setAddresses(rows)
    }).catch(() => {
      if (active) setLoadFailed(true)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [attempt])

  function retry() {
    setLoading(true)
    setLoadFailed(false)
    setAttempt((value) => value + 1)
  }

  async function change(action: () => Promise<SavedAddress[]>, success: string) {
    setPending(true)
    setError('')
    setNotice('')
    try {
      setAddresses(await action())
      setEditing(null)
      setConfirmDelete(null)
      setNotice(success)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update the address book.')
    } finally {
      setPending(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const input = {
      label: String(fields.get('label') ?? '').trim(),
      shipping: readShippingAddress(form),
      makeDefault: fields.has('preferred'),
    }
    void change(() => saveAddress(input, current?.id), 'Address saved.')
  }

  const current = editing === 'new' ? undefined : editing ?? undefined
  return <section className="page-content account-notifications" aria-labelledby="address-heading">
    <Link to="/account">Back to account</Link>
    <header className="rc-page-heading"><div><span className="rc-eyebrow">YOUR ACCOUNT</span><h1 id="address-heading">Saved addresses</h1><p>Choose a saved address when you check out.</p></div>
      {!loading && !loadFailed && !editing && <Button onClick={() => { setEditing('new'); setError('') }}>Add address</Button>}
    </header>
    {loading && <p role="status">Loading saved addresses…</p>}
    {loadFailed && <div role="alert"><p>Saved addresses are unavailable on this server.</p><Button onClick={retry}>Retry</Button></div>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    {editing && <form className="order-detail-card rc-order-card" onSubmit={submit} key={current?.id ?? 'new'}>
      <fieldset disabled={pending}>
        <legend>{current ? 'Edit address' : 'New address'}</legend>
        <label>Address label<input name="label" maxLength={60} required defaultValue={current?.label} placeholder="Home or work" /></label>
        <ShippingFields address={current?.shipping} />
        {!current?.isDefault && <label><input name="preferred" type="checkbox" /> Make this my default address</label>}
      </fieldset>
      <div className="rc-inline-actions"><Button type="submit" disabled={pending}>Save address</Button><Button type="button" variant="ghost" disabled={pending} onClick={() => setEditing(null)}>Cancel</Button></div>
    </form>}
    {!loading && !loadFailed && !editing && addresses.length === 0 && <p>Your address book is empty.</p>}
    <div className="account-notification-list">
      {addresses.map((address) => <article className="order-detail-card rc-order-card" key={address.id} aria-label={address.label}>
        <h2>{address.label}{address.isDefault && <small> · Default</small>}</h2>
        <address>{address.shipping.recipient}<br />{address.shipping.line1}<br />{address.shipping.line2 && <>{address.shipping.line2}<br /></>}{address.shipping.city} {address.shipping.region} {address.shipping.postalCode}<br />{address.shipping.countryCode}</address>
        <div className="rc-inline-actions">
          {confirmDelete === address.id ? <>
            <Button variant="danger" disabled={pending} onClick={() => void change(() => removeSavedAddress(address.id), 'Address deleted.')}>Confirm deletion</Button>
            <Button variant="ghost" disabled={pending} onClick={() => setConfirmDelete(null)}>Keep address</Button>
          </> : <>
            <Button variant="secondary" disabled={pending} onClick={() => { setEditing(address); setConfirmDelete(null) }}>Edit</Button>
            {!address.isDefault && <Button variant="ghost" disabled={pending} onClick={() => void change(() => setDefaultAddress(address.id), 'Default address updated.')}>Set default</Button>}
            <Button variant="ghost" disabled={pending} onClick={() => { setConfirmDelete(address.id); setEditing(null) }}>Delete</Button>
          </>}
        </div>
      </article>)}
    </div>
  </section>
}
