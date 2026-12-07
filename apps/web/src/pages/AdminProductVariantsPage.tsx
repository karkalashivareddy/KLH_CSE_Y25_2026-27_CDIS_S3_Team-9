import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ApiError, getAdminProducts, getProductVariants, removeAdminProductVariants, saveAdminProductVariants, type Product, type ProductVariantGroup } from '../api'
import { Button } from '../components/ui/Button'
import { formatCurrency } from '../lib/formatCurrency'

type MemberDraft = { productId: string; optionsText: string }

function optionsObject(raw: string): Record<string, string> {
  const parsed: unknown = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Options must be a JSON object of option labels and values.')
  if (Object.entries(parsed).some(([key, value]) => !key.trim() || typeof value !== 'string' || !value.trim())) {
    throw new Error('Each option needs a name and a text value. Remove blank or non-text options.')
  }
  return parsed as Record<string, string>
}

export function AdminProductVariantsPage() {
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<Product[]>([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsRetry, setProductsRetry] = useState(0)
  const [productsError, setProductsError] = useState('')
  const [groupProductId, setGroupProductId] = useState(() => searchParams.get('productId') ?? '')
  const [group, setGroup] = useState<ProductVariantGroup | null>(null)
  const [groupLoading, setGroupLoading] = useState(Boolean(searchParams.get('productId')))
  const [groupRetry, setGroupRetry] = useState(0)
  const [groupError, setGroupError] = useState('')
  const [members, setMembers] = useState<MemberDraft[]>([])
  const [candidateId, setCandidateId] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getAdminProducts(0, query, '').then((result) => {
      if (active) { setProducts(result.content); setProductsError('') }
    }).catch((failure: unknown) => {
      if (active) setProductsError(failure instanceof ApiError ? failure.message : 'The active product list could not be loaded.')
    }).finally(() => { if (active) setProductsLoading(false) })
    return () => { active = false }
  }, [query, productsRetry])

  useEffect(() => {
    if (!groupProductId) return undefined
    let active = true
    void getProductVariants(groupProductId).then((result) => {
      if (!active) return
      setGroup(result)
      if (result.groupProductId !== groupProductId) setGroupProductId(result.groupProductId)
      setGroupError('')
      setMembers(result.variants.map((variant) => ({ productId: variant.id, optionsText: JSON.stringify(variant.options ?? {}, null, 2) })))
    }).catch((failure: unknown) => {
      if (!active) return
      setGroup(null)
      setGroupError(failure instanceof ApiError ? failure.message : 'Variant configuration could not be loaded.')
    }).finally(() => { if (active) setGroupLoading(false) })
    return () => { active = false }
  }, [groupProductId, groupRetry])

  function selectGroup(productId: string) {
    setGroupProductId(productId)
    setGroup(null); setMembers([]); setGroupError(''); setError(''); setNotice('')
    setGroupLoading(Boolean(productId))
  }

  function addMember() {
    if (!candidateId || members.some((member) => member.productId === candidateId)) return
    setMembers((current) => [...current, { productId: candidateId, optionsText: '{}' }])
    setCandidateId('')
    setError('')
  }

  async function save() {
    if (!groupProductId || groupLoading || groupError || pending) return
    if (members.length < 2) { setError('Select at least two existing products for a variant group.'); return }
    if (new Set(members.map((member) => member.productId)).size !== members.length) { setError('Each product can appear only once in a variant group.'); return }
    if (!members.some((member) => member.productId === groupProductId)) { setError('Include the selected group product in its variant members.'); return }
    let payload
    try { payload = members.map((member) => ({ productId: member.productId, options: optionsObject(member.optionsText) })) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Check each options JSON object.'); return }
    setPending(true); setError(''); setNotice('')
    try {
      const updated = await saveAdminProductVariants(groupProductId, payload)
      setGroup(updated)
      setMembers(updated.variants.map((variant) => ({ productId: variant.id, optionsText: JSON.stringify(variant.options ?? {}, null, 2) })))
      setNotice('Variant configuration saved by the server.')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The variant group could not be saved.') }
    finally { setPending(false) }
  }

  async function remove() {
    if (!groupProductId || !group?.configured || pending) return
    setPending(true); setError(''); setNotice('')
    try {
      await removeAdminProductVariants(groupProductId)
      setGroup(null)
      setMembers([])
      setNotice('Variant configuration removed by the server.')
      try {
        const singleton = await getProductVariants(groupProductId)
        setGroup(singleton)
        setMembers(singleton.variants.map((variant) => ({ productId: variant.id, optionsText: JSON.stringify(variant.options ?? {}, null, 2) })))
      } catch { setGroupError('The group was removed, but its current product configuration could not be reloaded. Retry to confirm.') }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The variant configuration could not be removed.') }
    finally { setPending(false) }
  }

  const candidateProducts = products.filter((product) => !members.some((member) => member.productId === product.id))
  const productById = new Map(products.map((product) => [product.id, product]))
  return <main className="page-content rc-admin-variants">
    <Link className="back-link" to="/admin/catalog">Administration · Catalog</Link>
    <header className="rc-page-heading"><span className="eyebrow">CATALOG CONFIGURATION</span><h1>Product variants</h1><p className="page-lead">Group existing catalog products only when an administrator explicitly configures their relationship. Options are labels supplied by your team.</p></header>
    {notice && <p role="status" className="rc-inline-notice">{notice}</p>}
    {error && <p role="alert" className="rc-form-error">{error}</p>}
    {productsError && <div role="alert" className="rc-error-panel"><p>{productsError}</p><Button variant="secondary" onClick={() => { setProductsError(''); setProductsLoading(true); setProductsRetry((value) => value + 1) }}>Retry product search</Button></div>}
    <section className="order-detail-card rc-order-card rc-variant-admin-picker" aria-labelledby="variant-group-title">
      <h2 id="variant-group-title">Choose a group anchor</h2>
      <label htmlFor="variant-product-search">Search catalog products</label>
      <input id="variant-product-search" type="search" maxLength={100} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by product name or SKU" />
      <label htmlFor="variant-group-anchor">Group anchor product</label>
      <select id="variant-group-anchor" value={groupProductId} disabled={productsLoading} onChange={(event) => selectGroup(event.target.value)}>
        <option value="">Choose an existing product</option>
        {groupProductId && group?.variants.find((variant) => variant.id === groupProductId) && !products.some((product) => product.id === groupProductId) && <option value={groupProductId}>{group.variants.find((variant) => variant.id === groupProductId)?.sku} · {group.variants.find((variant) => variant.id === groupProductId)?.name}</option>}
        {products.map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name}</option>)}
      </select>
      {productsLoading && <p role="status">Loading active products…</p>}
      {!productsLoading && products.length === 0 && !productsError && <p>No matching active products. Search by another name or SKU.</p>}
    </section>
    {groupProductId && <section className="rc-variant-admin-editor" aria-labelledby="variant-members-title">
      <header className="rc-page-heading"><h2 id="variant-members-title">Configured members</h2><p>The API is the source of truth. Saving creates or replaces this explicit group; removing it does not alter the underlying product records.</p></header>
      {groupLoading && <p role="status">Loading current variant configuration…</p>}
      {groupError && <div role="alert" className="rc-error-panel"><p>{groupError}</p><Button variant="secondary" onClick={() => { setGroupError(''); setGroupLoading(true); setGroupRetry((value) => value + 1) }}>Retry variant lookup</Button></div>}
      {!groupLoading && !groupError && <>
        {group?.configured && <p className="rc-summary-status">This product belongs to an explicitly configured group of {group.variants.length} members.</p>}
        {!group?.configured && <p className="rc-summary-note">This product is currently a singleton. Add existing products and save to explicitly configure a group.</p>}
        {members.length > 0 && <div className="rc-variant-admin-members">
          {members.map((member, index) => {
            const variant = group?.variants.find((item) => item.id === member.productId)
            const product = productById.get(member.productId)
            return <article className="order-detail-card rc-order-card rc-variant-admin-member" key={member.productId}>
              <div><span className="eyebrow">{variant?.sku ?? product?.sku ?? member.productId}</span><h3>{variant?.name ?? product?.name ?? 'Selected product'}</h3>{variant && <p>{formatCurrency(variant.price, variant.currency)} · {variant.availableQuantity > 0 ? `${variant.availableQuantity} available` : 'Out of stock'}</p>}</div>
              <label htmlFor={`variant-options-${index}`}>Options JSON <textarea id={`variant-options-${index}`} rows={4} spellCheck={false} value={member.optionsText} disabled={pending} onChange={(event) => setMembers((current) => current.map((item) => item.productId === member.productId ? { ...item, optionsText: event.target.value } : item))} /></label>
      <small className="rc-field-hint">Use a JSON object of labels and values supplied by your team, such as {`{"option-name":"option-value"}`}.</small>
              {member.productId !== groupProductId && <Button variant="ghost" disabled={pending} onClick={() => setMembers((current) => current.filter((item) => item.productId !== member.productId))}>Remove member</Button>}
            </article>
          })}
        </div>}
        <div className="rc-variant-admin-add">
          <label htmlFor="variant-add-member">Add catalog product</label>
          <select id="variant-add-member" value={candidateId} onChange={(event) => setCandidateId(event.target.value)} disabled={productsLoading || pending}>
            <option value="">Choose a product</option>{candidateProducts.map((product) => <option value={product.id} key={product.id}>{product.sku} · {product.name}</option>)}
          </select>
          <Button type="button" variant="secondary" disabled={!candidateId || pending} onClick={addMember}>Add member</Button>
        </div>
        <div className="rc-inline-actions"><Button disabled={pending || groupLoading || Boolean(groupError)} onClick={() => void save()}>{pending ? 'Saving…' : 'Save variant group'}</Button>{group?.configured && <Button variant="danger" disabled={pending} onClick={() => void remove()}>{pending ? 'Updating…' : 'Remove variant configuration'}</Button>}</div>
      </>}
    </section>}
  </main>
}
