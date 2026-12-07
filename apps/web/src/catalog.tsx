import { HomeCampaign } from './components/commerce/HomeCampaign'
import { CompareProduct, CompareTray } from './components/commerce/ProductComparison'
import { ProductReviewsSection } from './components/commerce/ProductReviews'
import { productMedia } from './lib/merchandiseImage'
import { clearViewedProducts, readRecentlyViewed, rememberProduct } from './lib/recentlyViewed'
import { clearAccountWishlistCache, loadAccountWishlist, notifyWishlistChange, readAccountWishlistCache, readWishlistProductIds, setWishlistItem, updateAccountWishlistCache, wishlistStorageKey } from './lib/wishlist'
import { formatCurrency } from './lib/formatCurrency'
import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import './styles/routes-commerce.css'
import { ApiError, adjustInventory, createCategory, createProduct, getAdminCategories, getAdminProducts, getCategories, getInventory, getProduct, getProductVariants, getProducts, getWishlist, initializeInventory, removeWishlistProduct, releaseInventory, reserveInventory, saveWishlistProduct, updateCategory, updateProduct, updateProductStatus, type Category, type Product, type ProductPage, type ProductVariant, type ProductVariantGroup } from './api'
import { useAuth } from './auth-context'
import { useCart } from './cart-context'
import { Button } from './components/ui/Button'
import { ConfirmDialog, ErrorPanel, OfflineNotice, RefreshBadge, SkeletonGrid, SkeletonLines } from './components/commerce/CommerceStates'
import { ProductPlaceholder } from './components/commerce/ProductArtwork'
import { useOffline } from './components/commerce/useOffline'

type SortField = 'name' | 'price'
type Direction = 'asc' | 'desc'
const departmentScenes: Array<[string, string]> = [
  ['audio', '/images/stock/headphones-studio-white.webp'],
  ['technology', '/images/editorial/aurora-technology-1200.webp'],
  ['workspace', '/images/editorial/aurora-workspace-1200.webp'],
  ['travel essentials', '/images/stock/travel-packing-cubes.webp'],
  ['travel', '/images/editorial/aurora-travel-1200.webp'],
  ['home', '/images/editorial/aurora-home-1200.webp'],
  ['creative', '/images/stock/creative-organized-desk.webp'],
  ['desk accessories', '/images/stock/workspace-accessories.webp'],
  ['desk', '/images/stock/workspace-accessories.webp'],
  ['everyday', '/images/stock/wallet-card-holder.webp'],
  ['stationery', '/images/stock/workspace-stationery.webp'],
  ['drinkware', '/images/stock/drinkware-bottle.webp'],
  ['mobile', '/images/stock/phone-stand.webp'],
  ['lighting', '/images/stock/desk-lamp.webp'],
  ['fitness', '/images/stock/yoga-mat.webp'],
  ['creative', '/images/stock/creative-organized-desk.webp'],
]
type InventoryData = Awaited<ReturnType<typeof getInventory>>
type FormErrors = Record<string, string>

function readFilters(params: URLSearchParams) {
  const pageValue = Number(params.get('page'))
  return {
    q: params.get('q') ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
    availableOnly: params.get('availableOnly') === 'true',
    categoryId: params.get('categoryId') ?? '',
    page: Number.isInteger(pageValue) && pageValue >= 0 ? pageValue : 0,
    sort: (params.get('sort') === 'price' ? 'price' : 'name') as SortField,
    direction: (params.get('direction') === 'desc' ? 'desc' : 'asc') as Direction,
  }
}

function safeProductImageUrl(value?: string) {
  if (!value) return undefined
  if (value.startsWith('/') && !value.startsWith('//')) return value
  try { return new URL(value).origin === window.location.origin ? value : undefined } catch { return undefined }
}

function ProductImage({ product, detail = false, priority = false }: { product: Product; detail?: boolean; priority?: boolean }) {
  const [failed, setFailed] = useState(false)

  // Only approved photography mapped to the exact SKU is shown. Catalog SVGs
  // currently contain generic demo artwork; treating those as product photos
  // would misrepresent the items. Missing photography remains explicit.
  const media = productMedia(product.sku)
  if (media && !failed) {
    const label = media.status === 'licensed-product-type-photo' ? 'Product-type photo' : media.status === 'generated-concept-photo' ? 'Generated concept photo' : 'Demo image'
    return <figure className={`rc-product-photo${detail ? ' rc-product-photo-detail' : ''}`} data-media-status={media.status}>
      <img className={detail ? 'rc-detail-image' : 'rc-card-image'} src={media.primary} srcSet={media.srcSet} sizes={detail ? '(max-width: 900px) 100vw, 58vw' : '(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw'} alt={media.alt} width={media.width} height={media.height} loading={priority || detail ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'low'} decoding="async" onError={() => setFailed(true)} />
      <figcaption>{label}</figcaption>
    </figure>
  }
    // The API's legacy image_url points at generic catalog SVG concepts. Prefer
    // the reviewed SKU media manifest above and only use an API image when it
    // is a raster asset; this prevents a generic SVG from masking real media.
    const apiImage = safeProductImageUrl(product.image_url)
    if (apiImage && !failed && !/\.svg(?:$|[?#])/i.test(apiImage)) return <figure className={`rc-product-photo${detail ? ' rc-product-photo-detail' : ''}`}>
      <img className={detail ? 'rc-detail-image' : 'rc-card-image'} src={apiImage} alt={`${product.name} product image`} width="800" height="1000" loading={priority || detail ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'low'} decoding="async" onError={() => setFailed(true)} />
      <figcaption>Catalog product image</figcaption>
    </figure>
  return <ProductPlaceholder label={product.name} sku={product.sku} compact={!detail} />
}

function ProductGallery({ product }: { product: Product }) {
  const [zoomOpen, setZoomOpen] = useState(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  const media = productMedia(product.sku)

  useEffect(() => {
    if (!zoomOpen) return undefined
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButton.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previous?.focus()
    }
  }, [zoomOpen])

  return <div className="rc-product-gallery">
    <ProductImage key={product.id} product={product} detail />
    {media && <button type="button" className="rc-gallery-zoom" onClick={() => setZoomOpen(true)} aria-label={`View larger image of ${product.name}`}>
      <span aria-hidden="true">⌕</span> View image
    </button>}
    {zoomOpen && media && createPortal(<div className="rc-gallery-lightbox" role="dialog" aria-modal="true" aria-label={`Product image: ${product.name}`} onKeyDown={(event) => { if (event.key === 'Tab') event.preventDefault() }} onMouseDown={(event) => { if (event.target === event.currentTarget) setZoomOpen(false) }}>
      <div className="rc-gallery-lightbox-panel">
        <button ref={closeButton} type="button" className="rc-gallery-close" onClick={() => setZoomOpen(false)} aria-label="Close product image">×</button>
        <img src={media.primary} alt={media.alt} width={media.width} height={media.height} />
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

export function CatalogPage({ storefront = false, omitCampaign = false }: { storefront?: boolean; omitCampaign?: boolean } = {}) {
  const { user } = useAuth()
  const offline = useOffline()
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const [query, setQuery] = useState(filters.q)
  const [categoryId, setCategoryId] = useState(filters.categoryId)
  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesError, setCategoriesError] = useState('')
  const [page, setPage] = useState<ProductPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(min-width: 1000px)').matches)
  const hasData = useRef(false)
  const revealRoot = useRef<HTMLDivElement>(null)
  const featuredRail = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1000px)')
    const update = () => setFiltersOpen(media.matches)
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [])

  useEffect(() => {
    void Promise.resolve().then(() => {
      const current = readFilters(params)
      setQuery(current.q)
      setCategoryId(current.categoryId)
    })
  }, [params])

  useEffect(() => {
    let active = true
    getCategories()
      .then((result) => { if (active) { setCategories(result); setCategoriesError('') } })
      .catch(() => { if (active) setCategoriesError('Categories could not be loaded.') })
    return () => { active = false }
  }, [retryToken])

  useEffect(() => {
    let active = true
    if (hasData.current) setRefreshing(true)
    else setLoading(true)
    getProducts({ size: storefront ? 8 : 24, minPrice: filters.minPrice, maxPrice: filters.maxPrice, availableOnly: filters.availableOnly, page: filters.page, sort: filters.sort, direction: filters.direction, q: filters.q || undefined, categoryId: filters.categoryId || undefined })
      .then((result) => {
        if (!active) return
        setPage(result)
        hasData.current = true
        setError('')
      })
      .catch(() => { if (active) setError('Products could not be loaded. Please retry.') })
      .finally(() => {
        if (!active) return
        setLoading(false)
        setRefreshing(false)
      })
    return () => { active = false }
  }, [filters.minPrice, filters.maxPrice, filters.availableOnly, filters.sort, filters.direction, filters.page, filters.q, filters.categoryId, retryToken, storefront])

  useEffect(() => {
    const root = revealRoot.current
    if (!storefront || !root) return undefined
    const targets = [...root.querySelectorAll<HTMLElement>('[data-reveal]')]
    if (!targets.length) return undefined
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off'
    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach(target => target.classList.add('is-revealed'))
      return undefined
    }
    root.dataset.revealReady = 'true'
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-revealed')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.06, rootMargin: '0px' })
    targets.forEach(target => observer.observe(target))
    return () => {
      observer.disconnect()
      delete root.dataset.revealReady
      targets.forEach(target => target.classList.remove('is-revealed'))
    }
  }, [storefront, categories.length, page?.content.length])

  useEffect(() => {
    const root = revealRoot.current
    if (storefront || !root) return undefined
    const cards = [...root.querySelectorAll<HTMLElement>('.rc-product-card')]
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off'
    if (reduceMotion || !('IntersectionObserver' in window)) {
      cards.forEach(card => card.classList.add('is-product-revealed'))
      return undefined
    }
    root.dataset.productRevealReady = 'true'
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-product-revealed')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' })
    cards.forEach(card => observer.observe(card))
    return () => {
      observer.disconnect()
      delete root.dataset.productRevealReady
      cards.forEach(card => card.classList.remove('is-product-revealed'))
    }
  }, [storefront, page?.page, page?.content.length])

  const products = page?.content ?? []

  function writeFilters(next: Partial<ReturnType<typeof readFilters>>) {
    const merged = { ...filters, ...next }
    const updated = new URLSearchParams()
    if (merged.minPrice) updated.set('minPrice', merged.minPrice)
    if (merged.maxPrice) updated.set('maxPrice', merged.maxPrice)
    if (merged.availableOnly) updated.set('availableOnly', 'true')
    if (merged.q.trim()) updated.set('q', merged.q.trim())
    if (merged.categoryId) updated.set('categoryId', merged.categoryId)
    updated.set('page', String(merged.page))
    updated.set('sort', merged.sort)
    updated.set('direction', merged.direction)
    setParams(updated)
  }

  function clearFilters() {
    setQuery('')
    setCategoryId('')
    writeFilters({ q: '', categoryId: '', minPrice: '', maxPrice: '', availableOnly: false, page: 0 })
  }

  function scrollFeatured(direction: -1 | 1) {
    const rail = featuredRail.current
    if (!rail) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off'
    rail.scrollBy({ left: direction * Math.max(280, rail.clientWidth * 0.72), behavior: reduced ? 'auto' : 'smooth' })
  }

  const visibleProducts = products

  return <div ref={revealRoot} className={`page-content catalog-page rc-catalog ${storefront ? "store-home" : "shop-listing"}`} data-testid="catalog-page">
    {!storefront && <CompareTray />}
    {storefront ? <>
      {!omitCampaign && <HomeCampaign />}
      {categories.length > 0 && <section className="home-departments" id="home-departments" aria-labelledby="departments-title" data-reveal data-atmosphere="sage"><div className="home-section-heading"><div><span className="home-kicker">A GOOD PLACE TO BEGIN</span><h2 id="departments-title">Find your <em>everyday.</em></h2></div><Link to="/catalog">View all {categories.length} departments <span aria-hidden="true">↗</span></Link></div><nav className="department-cards" aria-label="Shop by department">{categories.map((category,index) => { const label=category.name.toLowerCase(); const scene=departmentScenes.find(([keyword])=>label.includes(keyword))?.[1] ?? '/images/stock/workspace-accessories.webp'; return <Link className={`department-card department-card-${index + 1}`} key={category.id} to={`/catalog?categoryId=${category.id}`}><img src={scene} alt="" loading="lazy" fetchPriority="low" width="640" height="480"/><span className="department-card-shade"/><span className="department-card-copy"><small>{String(index + 1).padStart(2, '0')} / DEPARTMENT</small><strong>{category.name}</strong><b>Explore <span aria-hidden="true">↗</span></b></span></Link> })}</nav></section>}
      <section className="home-story-band" aria-label="A considered edit for work, travel and home" data-reveal data-atmosphere="sand">
        <article className="home-story-card home-story-work"><img src="/images/editorial/aurora-workspace-1200.webp" srcSet="/images/editorial/aurora-workspace-640.webp 640w, /images/editorial/aurora-workspace-1200.webp 1200w" sizes="(max-width: 600px) 100vw, 33vw" alt="A calm modern workspace with a deep-green desk mat, walnut laptop stand and tray" loading="lazy" width="1200" height="800"/><div><span>01 · WORK</span><h2>Make space<br/>for good work.</h2><Link to={`/catalog?categoryId=${categories.find(c => /workspace|desk/i.test(c.name))?.id ?? ''}`}>Explore the workspace <b aria-hidden="true">↗</b></Link></div></article>
        <article className="home-story-card home-story-travel"><img src="/images/editorial/aurora-travel-1200.webp" srcSet="/images/editorial/aurora-travel-640.webp 640w, /images/editorial/aurora-travel-1200.webp 1200w" sizes="(max-width: 600px) 100vw, 33vw" alt="An olive canvas weekender with leather handles in warm late-afternoon light" loading="lazy" width="1200" height="800"/><div><span>02 · TRAVEL</span><h2>Carry less.<br/>Go further.</h2><Link to={`/catalog?categoryId=${categories.find(c => /travel/i.test(c.name))?.id ?? ''}`}>Explore travel <b aria-hidden="true">↗</b></Link></div></article>
        <article className="home-story-card home-story-home"><img src="/images/editorial/aurora-home-1200.webp" srcSet="/images/editorial/aurora-home-640.webp 640w, /images/editorial/aurora-home-1200.webp 1200w" sizes="(max-width: 600px) 100vw, 33vw" alt="An ivory and pale-oak home entry with a ceramic key tray, woven catch-all and folded linen" loading="lazy" width="1200" height="800"/><div><span>03 · HOME</span><h2>Find a little<br/>more room.</h2><Link to={`/catalog?categoryId=${categories.find(c => /home/i.test(c.name))?.id ?? ''}`}>Explore home <b aria-hidden="true">↗</b></Link></div></article>
      </section>
      <div className="home-marquee" aria-label="Thoughtful objects for work, travel and home"><div><span>WORK WITH INTENTION</span><i>✳</i><span>TRAVEL LIGHT</span><i>✳</i><span>LIVE WITH LESS</span><i>✳</i><span>WORK WITH INTENTION</span><i>✳</i><span>TRAVEL LIGHT</span><i>✳</i><span>LIVE WITH LESS</span></div></div>
      <div className="home-featured-heading" data-reveal><div><span className="home-kicker">FROM THE LIVE CATALOG</span><h2 id="featured">Objects worth <em>keeping.</em></h2></div><div className="home-featured-actions"><Link to="/catalog">Explore all products <span aria-hidden="true">↗</span></Link>{storefront && <div className="home-rail-controls" aria-label="Featured products"><button type="button" aria-label="Previous featured products" onClick={() => scrollFeatured(-1)}>←</button><button type="button" aria-label="Next featured products" onClick={() => scrollFeatured(1)}>→</button></div>}</div></div>
    </> : <header className="rc-page-heading"><nav aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true"> / </span><Link to="/catalog">Shop</Link>{filters.categoryId && <span> / {categories.find(c => c.id === filters.categoryId)?.name}</span>}</nav><h1>{filters.q ? `Results for “${filters.q}”` : categories.find(c => c.id === filters.categoryId)?.name ?? 'Explore products'}</h1><p>Products for work, travel and everyday use.</p></header>}
    {offline && <OfflineNotice onRetry={() => setRetryToken((value) => value + 1)} />}
    {!storefront && <section className="aurora-filter-panel"><button type="button" className="aurora-filter-trigger" aria-expanded={filtersOpen} aria-controls="catalog-filter-form" onClick={() => setFiltersOpen((open) => !open)}>Filter and sort</button>{filtersOpen && <form id="catalog-filter-form" key={params.toString()} className="catalog-filters rc-filters" onSubmit={(event) => { event.preventDefault()
      const fields = new FormData(event.currentTarget)
      writeFilters({ q: query, categoryId, minPrice: String(fields.get('minPrice') ?? ''), maxPrice: String(fields.get('maxPrice') ?? ''), availableOnly: fields.has('availableOnly'), page: 0 }) }}>
      <div className="catalog-filter-field">
        <label htmlFor="catalog-q">Search products</label>
        <input id="catalog-q" aria-label="Search products" type="search" autoComplete="off" inputMode="search" maxLength={100} value={query} placeholder="Name or SKU" onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="catalog-filter-field">
        <label htmlFor="catalog-category">Category</label>
        <select id="catalog-category" aria-label="Category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="">All categories</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </div>
      <div className="catalog-filter-field">
        <label htmlFor="catalog-sort">Sort products</label>
        <select id="catalog-sort" value={`${filters.sort}:${filters.direction}`} onChange={(event) => {
          const [sort, direction] = event.target.value.split(':') as [SortField, Direction]
          writeFilters({ q: query, categoryId, sort, direction, page: 0 })
        }}>
          <option value="name:asc">Name: A to Z</option>
          <option value="name:desc">Name: Z to A</option>
          <option value="price:asc">Price: Low to High</option>
          <option value="price:desc">Price: High to Low</option>
        </select>
      </div>
      <label>Minimum price (INR)<input name="minPrice" type="number" min="0" step="0.01" defaultValue={filters.minPrice} /></label>
      <label>Maximum price (INR)<input name="maxPrice" type="number" min="0" step="0.01" defaultValue={filters.maxPrice} /></label>
      <label><input name="availableOnly" type="checkbox" defaultChecked={filters.availableOnly} /> In stock only</label>
      {(filters.q || filters.categoryId || filters.minPrice || filters.maxPrice || filters.availableOnly) && <Button type="button" variant="secondary" onClick={clearFilters}>Reset search</Button>}
      <Button type="submit">Apply filters</Button>
    </form>}</section>}
    {categoriesError && <p className="rc-inline-error rc-inline-notice" id="catalog-category-error">{categoriesError} <Button variant="ghost" size="sm" onClick={() => setRetryToken((value) => value + 1)}>Retry</Button></p>}
    {error && !offline && <ErrorPanel message={error} testId="catalog-error" onRetry={() => setRetryToken((value) => value + 1)} />}
    {loading && !page && <div className="rc-loading" data-testid="catalog-loading"><p role="status">Loading catalog…</p><SkeletonGrid testId="catalog-skeleton" /></div>}
    {refreshing && page && <RefreshBadge testId="catalog-refreshing" />}
    {!loading && page?.content.length === 0 && !error && <section className="empty-state rc-empty" data-testid="catalog-empty"><h2>No products found</h2><p>Try another search or category. Active products will appear here.</p><Button variant="secondary" onClick={clearFilters}>Clear filters</Button></section>}
    <section ref={storefront ? featuredRail : undefined} className={`product-grid rc-product-grid${storefront ? ' home-product-rail' : ''}`} aria-label={storefront ? 'Featured products from the live catalog' : 'Products'} aria-busy={refreshing} data-testid="catalog-results">
      {page && page.totalPages > 0 && !storefront && <p className="rc-results-summary">{page.totalElements} products · page {page.page + 1} of {page.totalPages}</p>}
      {visibleProducts.map((product, index) => <ProductCard key={product.id} product={product} imagePriority={!storefront && index < 4} canAdd={Boolean(user?.roles.includes('CUSTOMER'))} />)}
    </section>
    {storefront && categories.filter(c => c.slug === 'travel-essentials').map(c => <section className="travel-edit" key={c.id} data-reveal data-atmosphere="sand">
      <img src="/images/stock/travel-tote-editorial.webp" width="600" height="600" loading="lazy" fetchPriority="low" alt="A travel tote arranged for an everyday journey" />
      <div><h2>The travel edit</h2><p>Carry the essentials. Keep the small things together.</p><Link to={`/catalog?categoryId=${c.id}`}>Shop {c.name.toLowerCase()} &rarr;</Link></div>
    </section>)}
    {storefront && <section className="editorial-row" data-reveal data-atmosphere="midnight">
      <Link to={`/catalog?categoryId=${categories.find(c => c.slug === 'technology-computing')?.id ?? ''}`} className="editorial-tile"><img src="/images/editorial/aurora-technology-1200.webp" srcSet="/images/editorial/aurora-technology-640.webp 640w, /images/editorial/aurora-technology-1200.webp 1200w" sizes="(max-width: 600px) 100vw, 50vw" alt="A compact mechanical keyboard and aluminum hub on a dark slate desk" loading="lazy" fetchPriority="low" width="1200" height="800"/><span><small>TOOLS FOR EVERY DAY</small><strong>Thoughtful tools<br/>for your day.</strong><b>Explore technology &rarr;</b></span></Link>
      <Link to={`/catalog?categoryId=${categories.find(c => c.slug === 'audio')?.id ?? ''}`} className="editorial-tile"><img src="/images/editorial/aurora-audio-1200.webp" srcSet="/images/editorial/aurora-audio-640.webp 640w, /images/editorial/aurora-audio-1200.webp 1200w" sizes="(max-width: 600px) 100vw, 50vw" alt="Forest-finished over-ear headphones on a walnut stand" loading="lazy" fetchPriority="low" width="1200" height="800"/><span><small>FIND YOUR FOCUS</small><strong>Sound, made<br/>for your day.</strong><b>Explore audio &rarr;</b></span></Link>
    </section>}
    {storefront && <section className="home-closing-campaign" data-reveal data-atmosphere="forest" aria-labelledby="home-closing-title">
      <img src="/images/editorial/aurora-home-1200.webp" srcSet="/images/editorial/aurora-home-640.webp 640w, /images/editorial/aurora-home-1200.webp 1200w" sizes="100vw" width="1200" height="800" loading="lazy" alt="A calm, warm-toned home scene with carefully arranged everyday objects" />
      <div className="home-closing-copy"><span className="home-kicker">THE AURORA EDIT</span><h2 id="home-closing-title">Make the everyday<br/><em>feel considered.</em></h2><p>Explore useful objects for your desk, your journey, and the spaces in between.</p><Link to="/catalog">Find your next essential <span aria-hidden="true">↗</span></Link></div>
    </section>}
    {!storefront && page && page.totalPages > 1 && <nav className="pagination rc-pagination" aria-label="Product pages">
      <Button variant="secondary" size="sm" disabled={page.page === 0} onClick={() => writeFilters({ page: Math.max(0, page.page - 1) })}>Previous</Button>
      <span>Page {page.page + 1} of {page.totalPages}</span>
      <Button variant="secondary" size="sm" disabled={page.page + 1 >= page.totalPages} onClick={() => writeFilters({ page: page.page + 1 })}>Next</Button>
    </nav>}
  </div>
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
        {(!user || user.roles.includes('CUSTOMER')) && <>
          <label>Quantity <input type="number" min="1" max={product.available_quantity} value={quantity} onChange={event => setQuantity(Number(event.target.value))} /></label>
          <Button disabled={authLoading || adding || !Number.isInteger(quantity) || quantity < 1 || quantity > product.available_quantity} onClick={() => void addToCart()}>
            {adding ? 'Adding…' : user ? 'Add to cart' : 'Add to bag'}
          </Button>
        </>}
        {cartMessage && <p role="status" className="rc-inline-notice">{cartMessage}</p>}
        <CompareProduct product={product} />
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
    {!authLoading && <ProductDiscovery key={`${user?.id ?? 'guest'}:${product.id}`} product={product} owner={user?.id ?? 'guest'} />}
  </div>
}

function ProductCard({ product, canAdd, imagePriority = false }: { product: Product; canAdd: boolean; imagePriority?: boolean }) {
  const { add } = useCart()
  const { user } = useAuth()
  const wishlistOwner = user?.id ?? 'guest'
  const customerId = user?.roles.includes('CUSTOMER') ? user.id : null
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [wishlistPending, setWishlistPending] = useState(false)
  const [remoteWishlistAvailable, setRemoteWishlistAvailable] = useState<boolean | null>(null)
  const [wishlisted, setWishlisted] = useState(() => window.localStorage.getItem(wishlistStorageKey(wishlistOwner, product.id)) === 'true')

  useEffect(() => {
    if (!customerId) return undefined
    let active = true
    const sync = () => {
      const cached = readAccountWishlistCache(customerId)
      if (cached) setWishlisted(cached.has(product.id))
    }
    void loadAccountWishlist(customerId, getWishlist).then((ids) => {
      if (active) { setWishlisted(ids.has(product.id)); setRemoteWishlistAvailable(true) }
    }).catch((reason: unknown) => {
      if (!active) return
      if (reason instanceof ApiError && (reason.status === 403 || reason.status === 404)) {
        setRemoteWishlistAvailable(false)
        setWishlisted(window.localStorage.getItem(wishlistStorageKey(customerId, product.id)) === 'true')
        setMessage('Wishlist sync is not available on this runtime; this selection stays in this browser.')
      } else setMessage('Saved-product status is temporarily unavailable.')
    })
    window.addEventListener('cloudresilience:wishlist-change', sync)
    return () => { active = false; window.removeEventListener('cloudresilience:wishlist-change', sync) }
  }, [product.id, customerId])

  async function toggleWishlist() {
    if (wishlistPending) return
    const current = customerId ? wishlisted : window.localStorage.getItem(wishlistStorageKey('guest', product.id)) === 'true'
    const next = !current
    setWishlistPending(true)
    try {
      if (customerId) {
        if (remoteWishlistAvailable === false) {
          setWishlistItem(customerId, product.id, next)
          setMessage(next ? 'Saved in this browser; account sync is unavailable on this runtime.' : 'Removed from this browser’s saved products.')
        } else {
          try {
            if (next) await saveWishlistProduct(product.id)
            else await removeWishlistProduct(product.id)
            setRemoteWishlistAvailable(true)
            updateAccountWishlistCache(customerId, product.id, next)
            setMessage(next ? 'Saved to your account wishlist.' : 'Removed from your account wishlist.')
          } catch (reason) {
            if (!(reason instanceof ApiError && (reason.status === 403 || reason.status === 404))) throw reason
            setRemoteWishlistAvailable(false)
            setWishlistItem(customerId, product.id, next)
            setMessage(next ? 'Saved in this browser; account sync is unavailable on this runtime.' : 'Removed from this browser’s saved products.')
          }
        }
      } else {
        setWishlistItem('guest', product.id, next)
        setMessage(next ? 'Saved in this browser.' : 'Removed from your wishlist.')
      }
      setWishlisted(next)
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Your wishlist could not be updated.')
    } finally {
      setWishlistPending(false)
    }
  }

  async function addToCart() {
    if (pending) return
    setPending(true)
    setMessage('')
    try {
      await add(product.id)
      setMessage('Added to cart.')
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Could not add item.')
    } finally {
      setPending(false)
    }
  }

  function trackPointer(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse') return
    const bounds = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--pointer-x', `${event.clientX - bounds.left}px`)
    event.currentTarget.style.setProperty('--pointer-y', `${event.clientY - bounds.top}px`)
  }

  const displayedWishlisted = customerId ? wishlisted : window.localStorage.getItem(wishlistStorageKey('guest', product.id)) === 'true'

  return <article className="product-card rc-product-card" data-testid="product-card" onPointerMove={trackPointer} onPointerLeave={(event) => {
    event.currentTarget.style.removeProperty('--pointer-x')
    event.currentTarget.style.removeProperty('--pointer-y')
  }}>
    <ProductImage key={product.id} product={product} priority={imagePriority} />
    <button className="rc-wishlist-button" type="button" disabled={wishlistPending} aria-label={`${displayedWishlisted ? 'Remove from' : 'Add to'} wishlist: ${product.name}`} aria-pressed={displayedWishlisted} onClick={() => void toggleWishlist()}><span aria-hidden="true">{displayedWishlisted ? '♥' : '♡'}</span></button>
    <div className="product-info rc-product-info">
      <small>{product.category_name}</small>
      <h2><Link to={`/products/${product.id}`}>{product.name}</Link></h2>
      {!product.short_description?.toLowerCase().includes('fictional cloudresilience demo design') && product.short_description && <p>{product.short_description}</p>}
      <div className="rc-card-meta">
        <strong>{formatCurrency(product.price, product.currency)}</strong>
        <span className={product.available_quantity > 0 ? 'stock-in rc-stock-in' : 'stock-out rc-stock-out'}>{product.available_quantity > 0 ? 'In stock' : 'Out of stock'}</span>
      </div>
      {canAdd ? <Button variant="secondary" size="sm" disabled={pending || product.available_quantity < 1} onClick={() => void addToCart()}>{pending ? 'Adding…' : 'Add to cart'}</Button> : <Link className="product-card-detail-link" to={`/products/${product.id}`}>View details <span aria-hidden="true">↗</span></Link>}
      {message && <span role="status">{message}</span>}
    </div>
  </article>
}

export function WishlistPage() {
  const { user } = useAuth()
  const wishlistUserId = user?.roles.includes('CUSTOMER') ? user.id : null
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [localOnly, setLocalOnly] = useState(false)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      if (!wishlistUserId) { setProducts([]); setLoading(false); return }
      let savedIds: string[]
      try {
        let ids: Set<string>
        try {
          ids = await loadAccountWishlist(wishlistUserId, getWishlist)
          setLocalOnly(false)
        } catch (reason) {
          if (!(reason instanceof ApiError && (reason.status === 403 || reason.status === 404))) throw reason
          clearAccountWishlistCache(wishlistUserId)
          setLocalOnly(true)
          savedIds = readWishlistProductIds(wishlistUserId)
          ids = new Set(savedIds)
        }
        if (localOnly) {
          savedIds = readWishlistProductIds(wishlistUserId)
        } else {
          const migrationKey = `aurora-wishlist-migrated:${encodeURIComponent(wishlistUserId)}`
          if (window.localStorage.getItem(migrationKey) !== 'true') {
            const legacy = readWishlistProductIds(wishlistUserId).filter((id) => !ids.has(id))
            const migrated = await Promise.allSettled(legacy.map(saveWishlistProduct))
            if (migrated.every((result) => result.status === 'fulfilled')) {
              window.localStorage.setItem(migrationKey, 'true')
              clearAccountWishlistCache(wishlistUserId)
            }
          }
          const latest = await loadAccountWishlist(wishlistUserId, getWishlist)
          savedIds = [...latest]
        }
      } catch {
        if (active) { setError('Saved products could not be loaded. Please retry.'); setLoading(false) }
        return
      }
      const results = await Promise.allSettled(savedIds.map((id) => getProduct(id)))
      if (!active) return
      const loaded = results.flatMap((result) => result.status === 'fulfilled' && result.value.status !== 'ARCHIVED' ? [result.value] : [])
      setProducts(loaded)
      setError(results.some((result) => result.status === 'rejected') && loaded.length === 0 ? 'Saved products could not be loaded. Please retry.' : '')
      setLoading(false)
    }
    void load()
    window.addEventListener('cloudresilience:wishlist-change', load)
    return () => { active = false; window.removeEventListener('cloudresilience:wishlist-change', load) }
  }, [wishlistUserId, localOnly])

  return <div className="page-content rc-page rc-wishlist-page">
    <div className="rc-page-heading"><div><span className="rc-eyebrow">YOUR SAVED EDIT</span><h1>Wishlist</h1><p>{localOnly ? 'Products saved in this browser for this account.' : 'Your saved products, synced to your account.'}</p></div></div>
    {loading ? <SkeletonGrid /> : error ? <ErrorPanel message={error} onRetry={notifyWishlistChange} /> : products.length ? <div className="product-grid rc-product-grid">{products.map((product) => <ProductCard key={product.id} product={product} canAdd={Boolean(user)} />)}</div> : <section className="rc-empty-state"><span aria-hidden="true">♡</span><h2>Your saved edit is empty</h2><p>Tap the heart on a product to keep it here.</p><Link className="button-link" to="/catalog">Explore the collection</Link></section>}
    {localOnly && !loading && <p className="rc-field-hint" role="status">This running API does not support wishlist sync yet. Selections stay on this browser until the account service is upgraded.</p>}
  </div>
}

function trimmed(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim()
}

function validSlug(value: string) {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)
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
      const input = { name: trimmed(form, 'name'), slug: trimmed(form, 'slug'), description: trimmed(form, 'description'), active: form.get('active') === 'on' }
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
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}{category.active ? '' : ' (inactive)'}</option>)}
        </select>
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
        <input {...fieldA11y('product-sku', 'sku')} name="sku" defaultValue={selectedProduct?.sku} required maxLength={64} autoComplete="off" />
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
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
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

