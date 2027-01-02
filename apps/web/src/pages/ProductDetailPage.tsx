import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CompareProduct, CompareTray } from '../components/commerce/ProductComparison'
import { ProductReviewsSection } from '../components/commerce/ProductReviews'
import { ProductCard, ProductImage } from '../components/commerce/ProductCard'
import { distinctProductMediaViews, productMedia } from '../lib/merchandiseImage'
import { clearViewedProducts, readRecentlyViewed, rememberProduct } from '../lib/recentlyViewed'
import { formatCurrency } from '../lib/formatCurrency'
import { ApiError, getProduct, getProductMedia, getProductVariants, getProducts, type Product, type ProductMediaAsset, type ProductVariant, type ProductVariantGroup } from '../api'
import { useAuth } from '../auth-context'
import { useCart } from '../cart-context'
import { Button } from '../components/ui/Button'
import { OfflineNotice, SkeletonLines } from '../components/commerce/CommerceStates'
import { useOffline } from '../components/commerce/useOffline'
import '../styles/routes-commerce.css'

function ProductGallery({ product }: { product: Product }) {
  const [zoomOpen, setZoomOpen] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [primaryImageFailed, setPrimaryImageFailed] = useState(false)
  const [managedAssets, setManagedAssets] = useState<ProductMediaAsset[]>([])
  const closeButton = useRef<HTMLButtonElement>(null)
  const lightboxPanel = useRef<HTMLDivElement>(null)
  const thumbnailGroup = useRef<HTMLDivElement>(null)
  const media = productMedia(product.sku)
  useEffect(() => {
    let active = true
    void getProductMedia(product.id).then((assets) => { if (active) setManagedAssets(assets) }).catch(() => { /* The local approved primary mapping remains available. */ })
    return () => { active = false }
  }, [product.id])
  const images = managedAssets.length
    ? [...new Set([media?.primary, ...managedAssets.map((asset) => asset.src)].filter((src): src is string => Boolean(src)))]
    : distinctProductMediaViews(media)
  const selectedImage = images[selectedIndex] ?? media?.primary
  const touchStart = useRef<number | null>(null)

  useEffect(() => {
    if (!zoomOpen) return undefined
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButton.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomOpen(false)
      if (event.key === 'ArrowRight' && images.length > 1) setSelectedIndex((index) => (index + 1) % images.length)
      if (event.key === 'ArrowLeft' && images.length > 1) setSelectedIndex((index) => (index + images.length - 1) % images.length)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previous?.focus()
    }
  }, [zoomOpen, images.length])

  return <div className="rc-product-gallery" onKeyDown={(event) => {
    if ((event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') || !(event.target instanceof HTMLButtonElement) || !event.target.closest('.rc-gallery-thumbnails') || images.length < 2) return
    event.preventDefault()
    const next = (selectedIndex + (event.key === 'ArrowRight' ? 1 : images.length - 1)) % images.length
    setSelectedIndex(next)
    thumbnailGroup.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()
  }}>
    <div onErrorCapture={(event) => {
      if (selectedIndex !== 0 || !(event.target instanceof HTMLImageElement)) return
      setPrimaryImageFailed(true)
      if (images.length === 1) setZoomOpen(false)
    }} onTouchStart={(event) => { touchStart.current = event.changedTouches[0]?.clientX ?? null }} onTouchEnd={(event) => {
      const end = event.changedTouches[0]?.clientX
      if (touchStart.current === null || end === undefined || images.length < 2) return
      const delta = end - touchStart.current
      if (Math.abs(delta) > 45) setSelectedIndex((index) => (index + (delta < 0 ? 1 : images.length - 1)) % images.length)
      touchStart.current = null
    }}>
      {selectedIndex === 0 ? <ProductImage key={product.id} product={product} detail /> : <figure className="rc-product-photo rc-product-photo-detail" data-media-status={media?.status}>
        <img className="rc-detail-image" src={selectedImage} crossOrigin={selectedImage.startsWith('https://') ? 'anonymous' : undefined} alt={managedAssets.find((asset) => asset.src === selectedImage)?.alt ?? `${media?.alt ?? product.name} alternate view ${selectedIndex}`} width={managedAssets.find((asset) => asset.src === selectedImage)?.width ?? media?.width} height={managedAssets.find((asset) => asset.src === selectedImage)?.height ?? media?.height} loading="lazy" decoding="async" onError={() => setSelectedIndex(0)} />
      </figure>}
    </div>
    {images.length > 1 && <div ref={thumbnailGroup} className="rc-gallery-thumbnails" role="group" aria-label="Product image views">{images.map((src, index) => <button key={src} type="button" aria-label={`Show product image ${index + 1} of ${images.length}`} aria-pressed={selectedIndex === index} onClick={() => setSelectedIndex(index)}><img src={src} crossOrigin={src.startsWith('https://') ? 'anonymous' : undefined} alt="" loading="lazy" decoding="async" /></button>)}</div>}
    {media && !(primaryImageFailed && images.length === 1) && <button type="button" className="rc-gallery-zoom" onClick={() => setZoomOpen(true)} aria-label={`View larger image of ${product.name}`}>
      <span aria-hidden="true">⌕</span> View image
    </button>}
    {zoomOpen && media && createPortal(<div className="rc-gallery-lightbox" role="dialog" aria-modal="true" aria-label={`Product image: ${product.name}`} onKeyDown={(event) => {
      if (event.key === 'Tab') {
        const focusable = [...(lightboxPanel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (!first || !last) { event.preventDefault(); return }
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }} onMouseDown={(event) => { if (event.target === event.currentTarget) setZoomOpen(false) }}>
      <div ref={lightboxPanel} className="rc-gallery-lightbox-panel">
        <button ref={closeButton} type="button" className="rc-gallery-close" onClick={() => setZoomOpen(false)} aria-label="Close product image">×</button>
        {images.length > 1 && <button type="button" className="rc-gallery-step rc-gallery-step-previous" aria-label="Previous product image" onClick={() => setSelectedIndex((index) => (index + images.length - 1) % images.length)}>‹</button>}
        <img src={selectedImage} crossOrigin={selectedImage.startsWith('https://') ? 'anonymous' : undefined} alt={managedAssets.find((asset) => asset.src === selectedImage)?.alt ?? media.alt} width={managedAssets.find((asset) => asset.src === selectedImage)?.width ?? media.width} height={managedAssets.find((asset) => asset.src === selectedImage)?.height ?? media.height} onError={() => setSelectedIndex(0)} />
        {images.length > 1 && <button type="button" className="rc-gallery-step rc-gallery-step-next" aria-label="Next product image" onClick={() => setSelectedIndex((index) => (index + 1) % images.length)}>›</button>}
        <p>{product.name} <span>· {media.status === 'licensed-product-type-photo' ? 'Product-type photograph' : 'Generated concept photograph'}</span></p>
      </div>
    </div>, document.body)}
  </div>
}

function customerDescription(product: Product) {
  const description = product.description ?? product.short_description ?? ''
  if (description.toLowerCase().includes('fictional cloudresilience demo design')) {
    return 'A fictional catalog concept used in this CloudResilience storefront demonstration.'
  }
  return description || 'Catalog information is limited to the details shown below.'
}

function ProductDiscovery({ product, owner }: { product: Product; owner: string }) {
  const [related, setRelated] = useState<Product[]>([])
  const [recent, setRecent] = useState<Product[]>([])
  const [historyIds] = useState(() => readRecentlyViewed(owner).filter((id) => id !== product.id))
  const [historyCleared, setHistoryCleared] = useState(false)

  useEffect(() => {
    let active = true
    void getProducts({ categoryId: product.category_id, size: 5, availableOnly: true })
      .then((page) => { if (active) setRelated(page.content.filter((item) => item.id !== product.id).slice(0, 4)) })
      .catch(() => { /* The purchase panel is still usable. */ })
    return () => { active = false }
  }, [product.category_id, product.id])

  useEffect(() => {
    rememberProduct(owner, product.id)
    if (historyIds.length === 0) return
    let active = true
    void Promise.allSettled(historyIds.slice(0, 4).map(getProduct)).then((results) => {
      if (active) setRecent(results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []))
    })
    return () => { active = false }
  }, [historyIds, owner, product.id])

  return <>
    {related.length > 0 && <section className="rc-discovery" aria-labelledby="more-from-department">
      <h2 id="more-from-department">More from {product.category_name}</h2>
      <div className="product-grid rc-product-grid">{related.map((item) => <ProductCard key={item.id} product={item} canAdd={false} />)}</div>
    </section>}
    {!historyCleared && recent.length > 0 && <section className="rc-discovery" aria-labelledby="recently-viewed">
      <header><h2 id="recently-viewed">Recently viewed</h2><Button variant="ghost" size="sm" onClick={() => { clearViewedProducts(owner); setHistoryCleared(true) }}>Clear history</Button></header>
      <div className="product-grid rc-product-grid">{recent.map((item) => <ProductCard key={item.id} product={item} canAdd={false} />)}</div>
    </section>}
    {historyCleared && <p role="status">Browsing history cleared.</p>}
  </>
}

export function ProductDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const offline = useOffline()
  const { user, loading: authLoading } = useAuth()
  const { add } = useCart()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState('')
  const [cartMessage, setCartMessage] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  const [retryToken, setRetryToken] = useState(0)
  const [variantGroup, setVariantGroup] = useState<ProductVariantGroup | null>(null)
  const [variantLoading, setVariantLoading] = useState(true)
  const [variantError, setVariantError] = useState('')
  const [variantRetry, setVariantRetry] = useState(0)
  const [variantSelecting, setVariantSelecting] = useState(false)

  useEffect(() => {
    // An empty route parameter must never reach the API.
    if (!id) return undefined
    let active = true
    void Promise.resolve().then(() => { setProduct(null); setLoading(true); setError('') })
    getProduct(id)
      .then((result) => { if (active) setProduct(result) })
      .catch((reason: unknown) => {
        if (!active) return
        setProduct(null)
        setError(reason instanceof ApiError && reason.status === 404 ? 'Product not found' : 'This active product could not be found.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, retryToken])

  useEffect(() => {
    if (!id) return undefined
    let active = true
    void getProductVariants(id).then((result) => {
      if (!active) return
      setVariantGroup(result)
      setVariantError('')
    }).catch((failure: unknown) => {
      if (!active) return
      setVariantGroup(null)
      setVariantError(failure instanceof ApiError && failure.status === 404
        ? 'Variant information is not available on this runtime.'
        : 'Variant information could not be loaded.')
    }).finally(() => { if (active) setVariantLoading(false) })
    return () => { active = false }
  }, [id, variantRetry])

  function unavailable() {
    const message = !id ? 'Product not found' : error
    return <div className="page-content rc-detail" data-testid="product-detail-error">
      {message === 'Product not found' ? <h1 role="alert">Product not found</h1> : <><h1>Product unavailable</h1><p role="alert">{message}</p></>}
      {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
      {!offline && <Button variant="secondary" onClick={() => setRetryToken((value) => value + 1)}>Retry</Button>}
      <Link className="back-link rc-back-link" to="/catalog"><span aria-hidden="true">←</span> Back to catalog</Link>
    </div>
  }

  if (!id) return unavailable()
  if (loading) return <div className="page-content rc-detail" data-testid="product-detail-loading"><p role="status">Loading product…</p><SkeletonLines testId="product-detail-skeleton" /></div>
  if (!product) return unavailable()

  async function addToCart() {
    if (!product || adding) return
    setAdding(true)
    setCartMessage('')
    try {
      await add(product.id, quantity)
      setCartMessage('Added to your cart.')
    } catch (reason) {
      setCartMessage(reason instanceof Error ? reason.message : 'The item could not be added.')
    } finally {
      setAdding(false)
    }
  }

  async function selectVariant(variant: ProductVariant) {
    if (!product || variant.id === product.id || variantSelecting) return
    setVariantSelecting(true); setVariantError('')
    try {
      const canonical = await getProduct(variant.id)
      setProduct(canonical)
      setQuantity(1)
      navigate(`/products/${encodeURIComponent(variant.id)}`, { replace: true })
    } catch (failure) {
      setVariantError(failure instanceof Error ? failure.message : 'This product option could not be opened.')
    } finally { setVariantSelecting(false) }
  }

  return <div className="page-content product-detail rc-detail" data-testid="product-detail">
    <Link className="back-link rc-back-link" to="/catalog"><span aria-hidden="true">←</span> Back to catalog</Link>
    <CompareTray />
    {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
    <span className="eyebrow">{product.category_name}</span>
    <div className="rc-detail-layout">
      <ProductGallery key={product.id} product={product} />
      <div className="rc-detail-info">
        <h1>{product.name}</h1>
        <p>{customerDescription(product)}</p>
        {variantLoading && <p className="rc-variant-loading" role="status">Checking product options…</p>}
        {!variantLoading && variantGroup?.configured && variantGroup.variants.length > 1 && <section className="rc-variant-picker" aria-label="Product options">
          <h2>Available options</h2>
          <div className="rc-variant-options">
            {variantGroup.variants.map((variant) => {
              const values = Object.entries(variant.options ?? {}).map(([key, value]) => `${key}: ${value}`)
              const optionLabel = values.length ? values.join(' · ') : variant.name
              const imageUrl = variant.imageUrl && (variant.imageUrl.startsWith('/') && !variant.imageUrl.startsWith('//')
                || (() => { try { return new URL(variant.imageUrl).origin === window.location.origin } catch { return false } })()) ? variant.imageUrl : null
              return <button type="button" className="rc-variant-option" key={variant.id} aria-current={variant.id === product.id ? 'true' : undefined} aria-label={`${optionLabel}, ${variant.name}, ${variant.price} ${variant.currency}, ${variant.availableQuantity > 0 ? 'in stock' : 'out of stock'}`} disabled={variantSelecting} onClick={() => void selectVariant(variant)}>
                {imageUrl ? <img src={imageUrl} alt="" width="72" height="90" loading="lazy" decoding="async" /> : <span className="rc-variant-image-empty" aria-hidden="true">{variant.sku}</span>}
                <span className="rc-variant-option-copy"><strong>{optionLabel}</strong><small>{variant.sku} · {formatCurrency(variant.price, variant.currency)}</small><small>{variant.availableQuantity > 0 ? 'In stock' : 'Out of stock'}</small></span>
              </button>
            })}
          </div>
        </section>}
        {variantError && <div className="rc-error-panel" role="alert"><p>{variantError}</p><Button variant="secondary" onClick={() => { setVariantLoading(true); setVariantRetry((value) => value + 1) }}>Retry options</Button>{user?.roles.includes('ADMIN') && <Link to={`/admin/product-variants?productId=${encodeURIComponent(variantGroup?.groupProductId ?? product.id)}`}>Manage product variants</Link>}</div>}
        {!variantLoading && !variantGroup?.configured && user?.roles.includes('ADMIN') && <Link className="rc-variant-manage-link" to={`/admin/product-variants?productId=${encodeURIComponent(product.id)}`}>Manage product variants</Link>}
        <h2>{formatCurrency(product.price, product.currency)}</h2>
        <p className={product.available_quantity > 0 ? 'rc-stock-in' : 'rc-stock-out'}>{product.available_quantity > 0 ? 'In stock' : 'Out of stock'}</p>
        {product.available_quantity <= 0
          ? <p className="rc-stock-out" role="status">This item is currently unavailable. The quantity selector and purchase action are unavailable.</p>
          : (!user || user.roles.includes('CUSTOMER')) && <>
            <div className="rc-quantity-selector" role="group" aria-label="Quantity selector">
              <label htmlFor="product-quantity">Quantity</label>
              <Button type="button" variant="secondary" size="sm" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((current) => Math.max(1, current - 1))}>−</Button>
              <input id="product-quantity" aria-label="Quantity" type="number" inputMode="numeric" step="1" min="1" max={product.available_quantity} value={quantity} onChange={(event) => setQuantity(event.target.value === '' ? 0 : Number(event.target.value))} />
              <Button type="button" variant="secondary" size="sm" aria-label="Increase quantity" disabled={!Number.isInteger(quantity) || quantity >= product.available_quantity} onClick={() => setQuantity((current) => Math.min(product.available_quantity, Math.max(1, current + 1)))}>+</Button>
            </div>
            <Button disabled={authLoading || adding || !Number.isInteger(quantity) || quantity < 1 || quantity > product.available_quantity} onClick={() => void addToCart()}>
              {adding ? 'Adding…' : user ? 'Add to cart' : 'Add to bag'}
            </Button>
          </>}
        {cartMessage && <p role="status" className="rc-inline-notice">{cartMessage}</p>}
        <div className="rc-detail-compare">
          <CompareProduct product={product} />
        </div>
      </div>
    </div>
    <section className="rc-product-overview" aria-labelledby="product-overview-title">
      <div className="rc-product-overview-heading">
        <span className="eyebrow">The details</span>
        <h2 id="product-overview-title">Product overview</h2>
      </div>
      <div className="rc-product-overview-copy">
        <p>{customerDescription(product)}</p>
        <p className="rc-demo-disclosure">This demo listing has no verified material, dimensions, or care information. The details below come directly from the current catalog record.</p>
      </div>
      <dl className="rc-product-facts">
        <div><dt>Department</dt><dd>{product.category_name}</dd></div>
        <div><dt>Availability</dt><dd>{product.available_quantity > 0 ? 'In stock' : 'Out of stock'}</dd></div>
        <div><dt>Available quantity</dt><dd>{Math.max(0, product.available_quantity)}</dd></div>
        <div><dt>Price</dt><dd>{formatCurrency(product.price, product.currency)}</dd></div>
        <div><dt>Item code</dt><dd>{product.sku}</dd></div>
      </dl>
    </section>
    {!authLoading && <ProductReviewsSection key={`${user?.id ?? 'guest'}:${product.id}`} product={product} customerId={user?.roles.includes('CUSTOMER') ? user.id : undefined} signedIn={Boolean(user)} />}
    {!authLoading && <ProductDiscovery key={`discovery:${user?.id ?? 'guest'}:${product.id}`} product={product} owner={user?.id ?? 'guest'} />}
  </div>
}
