import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { adjustInventory, createCategory, createProduct, getAdminCategories, getAdminProducts, getInventory, initializeInventory, releaseInventory, reserveInventory, updateCategory, updateProduct, updateProductStatus, type Category, type Product } from '../api'
import { Button } from '../components/ui/Button'
import { ConfirmDialog, ErrorPanel, OfflineNotice, RefreshBadge, SkeletonLines } from '../components/commerce/CommerceStates'
import { useOffline } from '../components/commerce/useOffline'
import '../styles/routes-commerce.css'

type InventoryData = Awaited<ReturnType<typeof getInventory>>
type FormErrors = Record<string, string>

function trimmed(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim()
}

function validSlug(value: string) {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)
}

function categoryLabel(category: Category, categories: Category[]) {
  const names = [category.name]
  const seen = new Set([category.id])
  let parentId = category.parent_category_id
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId)
    const parent = categories.find((candidate) => candidate.id === parentId)
    if (!parent) break
    names.unshift(parent.name)
    parentId = parent.parent_category_id
  }
  return names.join(' / ')
}

function validateCategory(form: FormData): FormErrors {
  const errors: FormErrors = {}
  if (!trimmed(form, 'name')) errors.name = 'Enter a category name.'
  if (!validSlug(trimmed(form, 'slug'))) errors.slug = 'Use lowercase letters, numbers and single hyphens.'
  return errors
}

function validateProduct(form: FormData): FormErrors {
  const errors: FormErrors = {}
  if (!trimmed(form, 'sku')) errors.sku = 'Enter a SKU.'
  if (!trimmed(form, 'name')) errors.name = 'Enter a product name.'
  if (!validSlug(trimmed(form, 'slug'))) errors.slug = 'Use lowercase letters, numbers and single hyphens.'
  if (!(Number(trimmed(form, 'price')) > 0)) errors.price = 'Enter a price greater than zero.'
  if (!trimmed(form, 'categoryId')) errors.categoryId = 'Choose a category.'
  const imageUrl = trimmed(form, 'imageUrl')
  if (imageUrl && !imageUrl.startsWith('https://')) errors.imageUrl = 'Image URLs must use HTTPS.'
  return errors
}

function validateInventory(form: FormData, kind: 'adjust' | 'reserve' | 'release'): FormErrors {
  const errors: FormErrors = {}
  const quantity = Number(trimmed(form, 'quantity'))
  if (kind === 'release') {
    if (!trimmed(form, 'reservationId')) errors.reservationId = 'Enter a reservation ID.'
  } else if (!Number.isInteger(quantity) || quantity === 0 || (kind === 'reserve' && quantity < 1)) {
    errors.quantity = kind === 'reserve' ? 'Enter a positive whole number.' : 'Enter a non-zero whole number.'
  }
  if (!trimmed(form, 'reason')) errors.reason = 'Enter a reason for the audit trail.'
  return errors
}

export function AdminCatalogPage() {
  const offline = useOffline()
  const [categories, setCategories] = useState<Category[]>([])
  const [pageNumber, setPageNumber] = useState(0)
  const [productQuery, setProductQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [total, setTotal] = useState(0)
  const [products, setProducts] = useState<Product[]>([])
  const [selected, setSelected] = useState('')
  const [productEditId, setProductEditId] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [inventory, setInventory] = useState<InventoryData | null>(null)
  const [reservationId, setReservationId] = useState('')
  const [releaseReason, setReleaseReason] = useState('Administrator release')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [pending, setPending] = useState('')
  const [confirm, setConfirm] = useState<'archive' | 'release' | null>(null)
  const [retryToken, setRetryToken] = useState(0)
  const hasLoaded = useRef(false)
  const selectedRef = useRef('')
  const pendingRef = useRef(false)

  useEffect(() => {
    let active = true
    if (hasLoaded.current) setRefreshing(true)
    else setLoading(true)
    Promise.all([getAdminCategories(), getAdminProducts(pageNumber, productQuery, statusFilter)])
      .then(async ([nextCategories, nextProducts]) => {
        if (!active) return
        setCategories(nextCategories)
        if (pageNumber > 0 && pageNumber >= nextProducts.totalPages) {
          setPageNumber(Math.max(0, nextProducts.totalPages - 1))
          return
        }
        setTotal(nextProducts.totalElements)
        setProducts(nextProducts.content)
        setProductEditId(id => nextProducts.content.some(p => p.id === id) ? id : '')
        const nextSelection = nextProducts.content.find(p => p.id === selectedRef.current)?.id ?? nextProducts.content[0]?.id ?? ''
        if (nextSelection !== selectedRef.current) {
          selectedRef.current = nextSelection
          setSelected(nextSelection)
        }
        if (!nextSelection) setInventory(null)
        if (nextSelection) {
          try { const data = await getInventory(nextSelection); if (active) setInventory(data) }
          catch { if (active) setInventory(null) }
        }
        setError('')
      })
      .catch(() => { if (active) setError('Admin catalog could not be loaded.') })
      .finally(() => { if (active) { setLoading(false); setRefreshing(false); hasLoaded.current = true } })
    return () => { active = false }
  }, [retryToken, pageNumber, productQuery, statusFilter])

  function fieldA11y(id: string, field: string, hasHint = false) {
    return {
      id,
      'aria-invalid': errors[field] ? true : undefined,
      'aria-describedby': [hasHint ? `${id}-hint` : '', errors[field] ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined,
    }
  }

  function fieldError(id: string, field: string) {
    return errors[field] ? <span className="rc-inline-error" id={`${id}-error`}>{errors[field]}</span> : null
  }

  async function run(key: string, action: () => Promise<void>) {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(key)
    setError('')
    try { await action() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Admin catalog update failed.') }
    finally { setPending(''); pendingRef.current = false }
  }

  async function inspect(id: string) {
    selectedRef.current = id
    setSelected(id)
    setRefreshing(true)
    try { setInventory(await getInventory(id)) }
    catch { setInventory(null); setError('Inventory could not be loaded.') }
    finally { setRefreshing(false) }
  }

  async function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const nextErrors = validateCategory(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    await run('category', async () => {
      const input = { name: trimmed(form, 'name'), slug: trimmed(form, 'slug'), description: trimmed(form, 'description'), active: form.get('active') === 'on', parentCategoryId: trimmed(form, 'parentCategoryId') || null }
      if (selectedCategory) await updateCategory(selectedCategory, input)
      else await createCategory(input)
      setMessage(selectedCategory ? 'Category updated.' : 'Category created.')
      setRetryToken((value) => value + 1)
    })
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const nextErrors = validateProduct(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    await run('product', async () => {
      const payload = {
        sku: trimmed(form, 'sku'), name: trimmed(form, 'name'), slug: trimmed(form, 'slug'),
        price: Number(trimmed(form, 'price')), categoryId: trimmed(form, 'categoryId'),
        shortDescription: trimmed(form, 'shortDescription'), description: trimmed(form, 'description'),
        imageUrl: trimmed(form, 'imageUrl') || null,
      }
      if (productEditId) await updateProduct(productEditId, payload)
      else await createProduct(payload)
      setMessage(productEditId ? 'Product updated.' : 'Draft product created. Activate it to publish.')
      setRetryToken((value) => value + 1)
    })
  }

  async function submitStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const nextErrors = validateInventory(form, 'adjust')
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    await run('stock', async () => {
      const quantity = Number(trimmed(form, 'quantity'))
      const reason = trimmed(form, 'reason')
      if (inventory) await adjustInventory(selected, quantity, reason)
      else await initializeInventory(selected, quantity, reason)
      setInventory(await getInventory(selected))
      setMessage('Inventory updated; movement recorded.')
    })
  }

  async function submitReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const nextErrors = validateInventory(form, 'reserve')
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    await run('reserve', async () => {
      const result = await reserveInventory(selected, Number(trimmed(form, 'quantity')), trimmed(form, 'reason'))
      setReservationId(result.reservationId)
      setInventory(await getInventory(selected))
      setMessage(`Reservation ${result.reservationId} recorded.`)
    })
  }

  function openRelease(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const nextErrors = validateInventory(form, 'release')
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setReservationId(trimmed(form, 'reservationId'))
    setReleaseReason(trimmed(form, 'reason'))
    setConfirm('release')
  }

  async function submitRelease() {
    setConfirm(null)
    await run('release', async () => {
      await releaseInventory(selected, reservationId, releaseReason)
      setInventory(await getInventory(selected))
      setMessage('Reservation released.')
    })
  }

  async function archive() {
    setConfirm(null)
    await run('status', async () => {
      await updateProductStatus(selected, 'ARCHIVED')
      setMessage('Product archived.')
      setRetryToken((value) => value + 1)
    })
  }

  const selectedProduct = products.find((product) => product.id === productEditId)

  return <div className="page-content catalog-page rc-admin-catalog" data-testid="admin-catalog-page">
    <header className="rc-page-heading"><span className="eyebrow">ADMINISTRATION</span><h1>Catalog &amp; inventory</h1><p>Changes are authorized and validated by the API.</p></header>
    {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
    {error && <ErrorPanel message={error} testId="admin-catalog-error" onRetry={() => setRetryToken((value) => value + 1)} />}
    {message && <p role="status" className="form-notice rc-notice">{message}</p>}
    {refreshing && !loading && <RefreshBadge testId="admin-catalog-refreshing" />}
    {loading && <div className="rc-loading" data-testid="admin-catalog-loading"><p role="status">Loading admin catalog…</p><SkeletonLines testId="admin-catalog-skeleton" /></div>}
    <form className="rc-filters" onSubmit={event => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      setProductQuery(String(fields.get('search') ?? '').trim())
      setStatusFilter(String(fields.get('status') ?? ''))
      setPageNumber(0)
    }}>
      <label>Find product<input name="search" type="search" maxLength={100} /></label>
      <label>Status<select name="status"><option value="">All statuses</option>
        {['ACTIVE','DRAFT','ARCHIVED'].map(status => <option key={status}>{status}</option>)}</select></label>
      <Button type="submit">Find products</Button>
    </form>
    <nav className="rc-pagination" aria-label="Admin product pages">
      <Button disabled={!pageNumber || refreshing} onClick={() => setPageNumber(pageNumber - 1)}>Previous</Button>
      <span>{total} products ? Page {pageNumber + 1} of {Math.max(1, Math.ceil(total / 20))}</span>
      <Button disabled={(pageNumber + 1) * 20 >= total || refreshing} onClick={() => setPageNumber(pageNumber + 1)}>Next</Button>
    </nav>
    <section className="admin-columns rc-admin-columns" aria-busy={loading || refreshing}>
      <form key={selectedCategory || 'new-category'} className="auth-form admin-form rc-admin-form" onSubmit={(event) => void submitCategory(event)} noValidate>
        <h2>{selectedCategory ? 'Update category' : 'Create category'}</h2>
        <label htmlFor="admin-category-existing">Existing category</label>
        <select id="admin-category-existing" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}>
          <option value="">New category</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{categoryLabel(category, categories)}{category.active ? '' : ' (inactive)'}</option>)}
        </select>
        <label htmlFor="category-parent">Parent category</label>
        <select id="category-parent" name="parentCategoryId" defaultValue={categories.find((category) => category.id === selectedCategory)?.parent_category_id ?? ''}>
          <option value="">No parent (root category)</option>
          {categories.filter((category) => category.id !== selectedCategory && (category.active || category.id === categories.find((candidate) => candidate.id === selectedCategory)?.parent_category_id)).map((category) => <option key={category.id} value={category.id}>{categoryLabel(category, categories)}{category.active ? '' : ' (inactive)'}</option>)}
        </select>
        <small className="rc-field-hint">Moving a category under one of its descendants is rejected by the API.</small>
        <label htmlFor="category-name">Name</label>
        <input {...fieldA11y('category-name', 'name')} name="name" defaultValue={categories.find((category) => category.id === selectedCategory)?.name} required maxLength={120} autoComplete="off" />
        <small className="rc-field-hint" id="category-name-hint">Shown in the public catalog filter.</small>
        {fieldError('category-name', 'name')}
        <label htmlFor="category-slug">Slug</label>
        <input {...fieldA11y('category-slug', 'slug', true)} name="slug" defaultValue={categories.find((category) => category.id === selectedCategory)?.slug} required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" autoComplete="off" inputMode="url" />
        <small className="rc-field-hint" id="category-slug-hint">Lowercase letters, numbers and single hyphens.</small>
        {fieldError('category-slug', 'slug')}
        <label htmlFor="category-description">Description</label>
        <textarea id="category-description" name="description" defaultValue={categories.find((category) => category.id === selectedCategory)?.description} maxLength={1000} autoComplete="off" />
        <label className="rc-checkbox-label" htmlFor="category-active"><input id="category-active" name="active" type="checkbox" defaultChecked={categories.find((category) => category.id === selectedCategory)?.active ?? true} /> Active</label>
        <Button type="submit" disabled={Boolean(pending)}>{pending === 'category' ? 'Saving…' : selectedCategory ? 'Save category' : 'Create category'}</Button>
      </form>
      <form key={productEditId || 'new-product'} className="auth-form admin-form rc-admin-form" onSubmit={(event) => void submitProduct(event)} noValidate>
        <h2>{productEditId ? 'Edit product' : 'New product draft'}</h2>
        <label htmlFor="admin-product-existing">Existing product</label>
        <select id="admin-product-existing" value={productEditId} onChange={(event) => setProductEditId(event.target.value)}>
          <option value="">Create new product</option>
          {products.map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name}</option>)}
        </select>
        <label htmlFor="product-sku">SKU</label>
        <input {...fieldA11y('product-sku', 'sku')} name="sku" defaultValue={selectedProduct?.sku} readOnly={Boolean(productEditId)} required maxLength={64} autoComplete="off" />
        {productEditId && <small className="rc-field-hint">SKU identity is fixed after product creation.</small>}
        {fieldError('product-sku', 'sku')}
        <label htmlFor="product-name">Name</label>
        <input {...fieldA11y('product-name', 'name')} name="name" defaultValue={selectedProduct?.name} required maxLength={180} autoComplete="off" />
        {fieldError('product-name', 'name')}
        <label htmlFor="product-slug">Slug</label>
        <input {...fieldA11y('product-slug', 'slug', true)} name="slug" defaultValue={selectedProduct?.slug} required maxLength={180} pattern="[a-z0-9]+(-[a-z0-9]+)*" autoComplete="off" inputMode="url" />
        <small className="rc-field-hint" id="product-slug-hint">Lowercase letters, numbers and single hyphens.</small>
        {fieldError('product-slug', 'slug')}
        <label htmlFor="product-price">Price (INR)</label>
        <input {...fieldA11y('product-price', 'price')} name="price" defaultValue={selectedProduct?.price} type="number" min="0.01" step="0.01" required inputMode="decimal" />
        {fieldError('product-price', 'price')}
        <label htmlFor="product-category">Category</label>
        <select {...fieldA11y('product-category', 'categoryId')} name="categoryId" defaultValue={selectedProduct?.category_id ?? ''} required>
          {categories.map((category) => <option key={category.id} value={category.id}>{categoryLabel(category, categories)}</option>)}
        </select>
        {fieldError('product-category', 'categoryId')}
        <label htmlFor="product-short-description">Short description</label>
        <input id="product-short-description" name="shortDescription" defaultValue={selectedProduct?.short_description} maxLength={500} autoComplete="off" />
        <label htmlFor="product-description">Description</label>
        <textarea id="product-description" name="description" defaultValue={selectedProduct?.description} autoComplete="off" />
        <label htmlFor="product-image-url">Image HTTPS URL</label>
        <input {...fieldA11y('product-image-url', 'imageUrl', true)} name="imageUrl" defaultValue={selectedProduct?.image_url} type="url" pattern="https://.*" autoComplete="url" inputMode="url" />
        <small className="rc-field-hint" id="product-image-url-hint">Optional. HTTPS only; otherwise a local SVG placeholder is shown.</small>
        {fieldError('product-image-url', 'imageUrl')}
        <Button type="submit" disabled={Boolean(pending) || !categories.length}>{pending === 'product' ? 'Saving…' : productEditId ? 'Save product' : 'Create draft'}</Button>
      </form>
    </section>
    <section className="admin-inventory rc-admin-inventory" data-testid="admin-inventory">
      <h2>Product inventory</h2>
      {products.length === 0 && !loading ? <p>No products yet.</p> : <>
        <label htmlFor="inventory-product">Product</label>
        <select id="inventory-product" value={selected} onChange={(event) => void inspect(event.target.value)}>
          {products.map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name} · {product.status}</option>)}
        </select>
        <div className="admin-actions rc-admin-actions">
          <Button variant="secondary" disabled={!selected || Boolean(pending)} onClick={() => void run('status', async () => { await updateProductStatus(selected, 'ACTIVE'); setMessage('Product activated.'); setRetryToken((value) => value + 1) })}>Activate product</Button>
          <Button variant="danger" disabled={!selected || Boolean(pending)} onClick={() => setConfirm('archive')}>Archive product</Button>
        </div>
        <div className="rc-admin-forms">
          <form className="stock-form rc-admin-form" onSubmit={(event) => void submitStock(event)} noValidate>
            <h3>Stock adjustment</h3>
            <label htmlFor="stock-quantity">Stock adjustment</label>
            <input {...fieldA11y('stock-quantity', 'quantity', true)} name="quantity" type="number" required step="1" inputMode="numeric" placeholder="Initial stock or signed delta" />
            <small className="rc-field-hint" id="stock-quantity-hint">Use a positive number to initialize stock or a signed delta to adjust it.</small>
            {fieldError('stock-quantity', 'quantity')}
            <label htmlFor="stock-reason">Reason</label>
            <input {...fieldA11y('stock-reason', 'reason')} name="reason" required maxLength={500} autoComplete="off" />
            {fieldError('stock-reason', 'reason')}
            <Button type="submit" variant="secondary" disabled={Boolean(pending)}>{pending === 'stock' ? 'Saving…' : 'Record stock change'}</Button>
          </form>
          <form className="stock-form rc-admin-form" onSubmit={(event) => void submitReservation(event)} noValidate>
            <h3>Reserve stock</h3>
            <label htmlFor="reserve-quantity">Reserve quantity</label>
            <input {...fieldA11y('reserve-quantity', 'quantity', true)} name="quantity" type="number" min="1" required step="1" inputMode="numeric" />
            <small className="rc-field-hint" id="reserve-quantity-hint">Reserved stock is unavailable to customers until released or ordered.</small>
            {fieldError('reserve-quantity', 'quantity')}
            <label htmlFor="reserve-reason">Reason</label>
            <input {...fieldA11y('reserve-reason', 'reason')} name="reason" required maxLength={500} autoComplete="off" />
            {fieldError('reserve-reason', 'reason')}
            <Button type="submit" variant="secondary" disabled={Boolean(pending)}>{pending === 'reserve' ? 'Saving…' : 'Reserve stock'}</Button>
          </form>
          <form className="stock-form rc-admin-form" onSubmit={(event) => openRelease(event)} noValidate>
            <h3>Release reservation</h3>
            <label htmlFor="release-reservation">Reservation ID</label>
            <input {...fieldA11y('release-reservation', 'reservationId')} name="reservationId" required defaultValue={reservationId} autoComplete="off" />
            {fieldError('release-reservation', 'reservationId')}
            <label htmlFor="release-reason">Release reason</label>
            <input {...fieldA11y('release-reason', 'reason')} name="reason" required maxLength={500} defaultValue={releaseReason} autoComplete="off" />
            {fieldError('release-reason', 'reason')}
            <Button type="submit" variant="secondary" disabled={Boolean(pending)}>Release reservation</Button>
          </form>
        </div>
        {inventory && <div className="rc-inventory-data">
          <div className="rc-table-wrap">
            <table className="rc-table">
              <caption className="rc-visually-hidden">Current inventory for the selected product</caption>
              <thead><tr><th scope="col">On hand</th><th scope="col">Reserved</th><th scope="col">Available</th></tr></thead>
              <tbody><tr>
                <td data-label="On hand">{inventory.inventory.quantity_on_hand}</td>
                <td data-label="Reserved">{inventory.inventory.quantity_reserved}</td>
                <td data-label="Available">{inventory.inventory.available_quantity}</td>
              </tr></tbody>
            </table>
          </div>
          <h3>Recent movements</h3>
          <div className="rc-table-wrap">
            <table className="rc-table">
              <thead><tr><th scope="col">Movement</th><th scope="col">On-hand delta</th><th scope="col">Reserved delta</th><th scope="col">Reason</th></tr></thead>
              <tbody>{inventory.movements.map((movement, index) => <tr key={String(movement.id ?? index)}>
                <td data-label="Movement">{String(movement.movement_type ?? '')}</td>
                <td data-label="On-hand delta">{String(movement.quantity_delta ?? '')}</td>
                <td data-label="Reserved delta">{String(movement.reserved_delta ?? '')}</td>
                <td data-label="Reason">{String(movement.reason ?? '')}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </div>}
      </>}
    </section>
    <ConfirmDialog open={confirm === 'archive'} label="Archive product confirmation" title="Archive this product?"
      description={<><p>The product will leave the public catalog. Existing orders are not changed.</p></>}
      confirmLabel="Archive product" pending={pending === 'status'} onClose={() => setConfirm(null)} onConfirm={() => void archive()} />
    <ConfirmDialog open={confirm === 'release'} label="Release reservation confirmation" title="Release this reservation?"
      description={<><p>The reserved units become available to customers again.</p></>}
      confirmLabel="Release reservation" pending={pending === 'release'} onClose={() => setConfirm(null)} onConfirm={() => void submitRelease()} />
    <p><Link to="/catalog">View public catalog →</Link></p>
  </div>
}
