import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getAdminProductMedia, getAdminProducts, replaceAdminProductMedia, type Product, type ProductMediaAsset, type ProductMediaInput } from '../api'
import { Button } from '../components/ui/Button'
import '../styles/routes-commerce.css'

const blankAsset = (): ProductMediaInput => ({ src: '', alt: '', width: 1200, height: 1200, view: 'detail', source: '', license: '', classification: 'original-generated' })
const approvedLocalGalleryPath = (src: string, sku?: string) => Boolean(sku && new RegExp(`^/images/products/gallery/${sku}-(front|side|detail|lifestyle)\\.webp$`).test(src))

export function AdminProductMediaPage() {
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<Product[]>([])
  const [productId, setProductId] = useState('')
  const productIdRef = useRef('')
  const [assets, setAssets] = useState<ProductMediaAsset[]>([])
  const [draft, setDraft] = useState<ProductMediaInput>(blankAsset)
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [loadingAssetsFor, setLoadingAssetsFor] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getAdminProducts(0, query, '').then((page) => {
      if (!active) return
      setProducts(page.content)
      const nextId = page.content.some((product) => product.id === productIdRef.current) ? productIdRef.current : page.content[0]?.id ?? ''
      if (nextId !== productIdRef.current) setLoadingAssetsFor(nextId)
      productIdRef.current = nextId
      setProductId(nextId)
      setError('')
    }).catch(() => { if (active) setError('Products could not be loaded. Retry the search.') })
      .finally(() => { if (active) setLoadingProducts(false) })
    return () => { active = false }
  }, [query])

  useEffect(() => {
    if (!productId) return undefined
    let active = true
    void getAdminProductMedia(productId).then((media) => { if (active) { setAssets(media); setError('') } })
      .catch(() => { if (active) setError('This product gallery could not be loaded.') })
      .finally(() => { if (active) setLoadingAssetsFor((current) => current === productId ? '' : current) })
    return () => { active = false }
  }, [productId])

  function addAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = { ...draft, src: draft.src.trim(), alt: draft.alt.trim(), source: draft.source.trim(), license: draft.license.trim() }
    const isHttps = /^https:\/\/[^\s#]+$/.test(next.src) && (() => { try { const url = new URL(next.src); return !url.username && !url.password } catch { return false } })()
    if ((!isHttps && !approvedLocalGalleryPath(next.src, selected?.sku)) || !next.alt || !next.source || !next.license || next.width < 1 || next.height < 1) {
      setError('Add an HTTPS image URL or an approved local WebP for this SKU, plus descriptive alt text, dimensions, source, and license.')
      return
    }
    if (assets.some((asset) => asset.src === next.src)) { setError('This image URL is already in the gallery.') ; return }
    setAssets((current) => [...current, { ...next, id: `draft-${crypto.randomUUID()}`, product_id: productId, position: current.length }])
    setDraft(blankAsset())
    setError('')
    setNotice('View added to the unsaved gallery draft.')
  }

  function reorder(index: number, delta: number) {
    const nextIndex = index + delta
    if (nextIndex < 0 || nextIndex >= assets.length) return
    setAssets((current) => {
      const next = [...current]
      const [moved] = next.splice(index, 1)
      next.splice(nextIndex, 0, moved)
      return next.map((asset, position) => ({ ...asset, position }))
    })
  }

  async function save() {
    if (!productId || pending || loadingAssets) return
    setPending(true); setError(''); setNotice('')
    try {
      const payload = assets.map(({ src, alt, width, height, view, source, license, classification }) => ({ src, alt, width, height, view, source, license, classification }))
      setAssets(await replaceAdminProductMedia(productId, payload))
      setNotice('Gallery media and provenance saved.')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Gallery media could not be saved.') }
    finally { setPending(false) }
  }

  const selected = products.find((product) => product.id === productId)
  const loadingAssets = Boolean(productId && loadingAssetsFor === productId)
  return <main className="page-content rc-admin-media">
    <Link className="back-link" to="/admin/catalog">Administration · Catalog</Link>
    <header className="rc-page-heading"><span className="eyebrow">CATALOG CONFIGURATION</span><h1>Product media</h1><p className="page-lead">Manage distinct gallery views with source, license, classification, dimensions, and accessible descriptions recorded for each asset.</p></header>
    {notice && <p role="status" className="rc-inline-notice">{notice}</p>}
    {error && <p role="alert" className="rc-form-error">{error}</p>}
    <section className="order-detail-card rc-order-card" aria-labelledby="media-product-heading">
      <h2 id="media-product-heading">Choose a product</h2>
      <label htmlFor="media-product-search">Search SKU or product name</label>
      <input id="media-product-search" type="search" value={query} maxLength={100} onChange={(event) => { setQuery(event.target.value); setLoadingProducts(true); setError('') }} />
      <label htmlFor="media-product">Product</label>
      <select id="media-product" value={productId} onChange={(event) => {
        const nextId = event.target.value
        if (nextId === productIdRef.current) return
        productIdRef.current = nextId
        setProductId(nextId)
        setLoadingAssetsFor(nextId)
        setNotice('')
        setError('')
      }} disabled={loadingProducts || products.length === 0}>
        {products.map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name} · {product.status}</option>)}
      </select>
      {loadingProducts ? <p role="status">Loading products…</p> : products.length === 0 ? <p>No matching products.</p> : <p>{selected?.sku} · {assets.length} distinct gallery {assets.length === 1 ? 'view' : 'views'}</p>}
    </section>
    <section className="order-detail-card rc-order-card" aria-labelledby="media-views-heading">
      <h2 id="media-views-heading">Gallery views</h2>
      {loadingAssets ? <p role="status">Loading gallery…</p> : assets.length ? <ol className="rc-admin-media-list">{assets.map((asset, index) => <li key={asset.id}>
        <img src={asset.src} crossOrigin={asset.src.startsWith('https://') ? 'anonymous' : undefined} alt="" width={72} height={72} loading="lazy" onError={(event) => { event.currentTarget.hidden = true }} />
        <div><strong>{asset.view} view</strong><span>{asset.alt}</span><small>{asset.classification} · {asset.license} · {asset.width}×{asset.height}</small><small>{asset.source}</small></div>
        <div><Button type="button" variant="secondary" disabled={index === 0 || pending} aria-label={`Move ${asset.view} view up`} onClick={() => reorder(index, -1)}>↑</Button><Button type="button" variant="secondary" disabled={index === assets.length - 1 || pending} aria-label={`Move ${asset.view} view down`} onClick={() => reorder(index, 1)}>↓</Button><Button type="button" variant="danger" disabled={pending} onClick={() => setAssets((current) => current.filter((item) => item.id !== asset.id).map((item, position) => ({ ...item, position })))}>Remove</Button></div>
      </li>)}</ol> : !loadingAssets && productId ? <p>No additional gallery views have been recorded for this product.</p> : null}
      <form className="rc-admin-form" onSubmit={addAsset}>
        <h3>Add a distinct view</h3>
        <label htmlFor="media-src">HTTPS image URL or approved local gallery path</label><input id="media-src" type="text" required value={draft.src} onChange={(event) => setDraft({ ...draft, src: event.target.value })} />
        <label htmlFor="media-alt">Alternative text</label><input id="media-alt" required maxLength={500} value={draft.alt} onChange={(event) => setDraft({ ...draft, alt: event.target.value })} />
        <label htmlFor="media-view">View</label><select id="media-view" value={draft.view} onChange={(event) => setDraft({ ...draft, view: event.target.value as ProductMediaInput['view'] })}><option value="front">Front</option><option value="side">Side</option><option value="detail">Detail</option><option value="lifestyle">Lifestyle</option></select>
        <label htmlFor="media-dimensions">Dimensions (width × height)</label><div><input id="media-dimensions" aria-label="Image width" type="number" min="1" max="20000" value={draft.width} onChange={(event) => setDraft({ ...draft, width: Number(event.target.value) })} /><input aria-label="Image height" type="number" min="1" max="20000" value={draft.height} onChange={(event) => setDraft({ ...draft, height: Number(event.target.value) })} /></div>
        <label htmlFor="media-source">Source</label><input id="media-source" required maxLength={500} value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} />
        <label htmlFor="media-license">License</label><input id="media-license" required maxLength={300} value={draft.license} onChange={(event) => setDraft({ ...draft, license: event.target.value })} />
        <label htmlFor="media-classification">Classification</label><select id="media-classification" value={draft.classification} onChange={(event) => setDraft({ ...draft, classification: event.target.value as ProductMediaInput['classification'] })}><option value="original-generated">Original generated</option><option value="licensed-representative">Licensed representative</option><option value="verified-manufacturer">Verified manufacturer</option></select>
        <Button type="submit" disabled={!productId || loadingAssets || pending}>Add view</Button>
      </form>
      <Button type="button" disabled={!productId || loadingAssets || pending} onClick={() => void save()}>{pending ? 'Saving…' : 'Save gallery'}</Button>
    </section>
  </main>
}
