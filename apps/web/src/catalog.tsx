import { HomeCampaign } from './components/commerce/HomeCampaign'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import './styles/routes-commerce.css'
import { clearPrefetchedDefaultCatalogProducts, getCategories, getProducts, peekPrefetchedDefaultCatalogProducts, type Category, type ProductPage } from './api'
import { useAuthUser } from './auth-context'
import { Button } from './components/ui/Button'
import { ErrorPanel, OfflineNotice, RefreshBadge, SkeletonGrid } from './components/commerce/CommerceStates'
import { useOffline } from './components/commerce/useOffline'
import { ProductCard } from './components/commerce/ProductCard'
import { useComparison } from './lib/compare'

const CompareTray = lazy(() => import('./components/commerce/ProductComparison').then((module) => ({ default: module.CompareTray })))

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

export function CatalogPage({ storefront = false, omitCampaign = false, embedded = false, omitHeading = false }: { storefront?: boolean; omitCampaign?: boolean; embedded?: boolean; omitHeading?: boolean } = {}) {
  const user = useAuthUser()
  const offline = useOffline()
  const comparisonItems = useComparison()
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const [query, setQuery] = useState(filters.q)
  const [categoryId, setCategoryId] = useState(filters.categoryId)
  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesError, setCategoriesError] = useState('')
  const [initialPrefetchedPage] = useState<ProductPage | null>(() => peekPrefetchedDefaultCatalogProducts())
  const [page, setPage] = useState<ProductPage | null>(initialPrefetchedPage)
  const [loading, setLoading] = useState(initialPrefetchedPage === null)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const [filtersOpen, setFiltersOpen] = useState(() => window.matchMedia('(min-width: 1000px)').matches)
  const hasData = useRef(initialPrefetchedPage !== null)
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
    const canRenderPrefetchedDefaults = initialPrefetchedPage !== null && !storefront && !filters.q && !filters.categoryId &&
      !filters.minPrice && !filters.maxPrice && !filters.availableOnly && filters.page === 0 && filters.sort === 'name' && filters.direction === 'asc'
    if (canRenderPrefetchedDefaults) {
      clearPrefetchedDefaultCatalogProducts()
      return () => { active = false }
    }
    if (hasData.current) setRefreshing(true)
    else setLoading(true)
    getProducts({ size: storefront ? 8 : 12, minPrice: filters.minPrice, maxPrice: filters.maxPrice, availableOnly: filters.availableOnly, page: filters.page, sort: filters.sort, direction: filters.direction, q: filters.q || undefined, categoryId: filters.categoryId || undefined })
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
  }, [filters.minPrice, filters.maxPrice, filters.availableOnly, filters.sort, filters.direction, filters.page, filters.q, filters.categoryId, initialPrefetchedPage, retryToken, storefront])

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
  const categoryLabel = (category: Category) => {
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
  const selectedCategory = categories.find((category) => category.id === filters.categoryId)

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
  const priorityImageCount = window.matchMedia('(max-width: 640px)').matches ? 2 : 4

  return <div ref={revealRoot} className={embedded ? 'catalog-route-content' : `page-content catalog-page rc-catalog ${storefront ? "store-home" : "shop-listing"}`} data-testid={embedded ? 'catalog-route-content' : 'catalog-page'}>
    {!storefront && comparisonItems.length > 0 && <Suspense fallback={null}><CompareTray /></Suspense>}
    {storefront ? <>
      {!omitCampaign && <HomeCampaign />}
      {categories.length > 0 && <section className="home-departments" aria-labelledby="departments-title" data-reveal data-atmosphere="sage"><div className="home-section-heading"><div><span className="home-kicker">A GOOD PLACE TO BEGIN</span><h2 id="departments-title">Find your <em>everyday.</em></h2></div><Link to="/catalog">View all {categories.length} departments <span aria-hidden="true">↗</span></Link></div><nav className="department-cards" aria-label="Shop by department">{categories.map((category,index) => { const label=category.name.toLowerCase(); const scene=departmentScenes.find(([keyword])=>label.includes(keyword))?.[1] ?? '/images/stock/workspace-accessories.webp'; return <Link className={`department-card department-card-${index + 1}`} key={category.id} to={`/catalog?categoryId=${category.id}`}><img src={scene} alt="" loading="lazy" fetchPriority="low" width="640" height="480"/><span className="department-card-shade"/><span className="department-card-copy"><small>{String(index + 1).padStart(2, '0')} / DEPARTMENT</small><strong>{category.name}</strong><b>Explore <span aria-hidden="true">↗</span></b></span></Link> })}</nav></section>}
      <section className="home-story-band" aria-label="A considered edit for work, travel and home" data-reveal data-atmosphere="sand">
        <article className="home-story-card home-story-work"><img src="/images/editorial/aurora-workspace-1200.webp" srcSet="/images/editorial/aurora-workspace-640.webp 640w, /images/editorial/aurora-workspace-1200.webp 1200w" sizes="(max-width: 600px) 100vw, 33vw" alt="A calm modern workspace with a deep-green desk mat, walnut laptop stand and tray" loading="lazy" width="1200" height="800"/><div><span>01 · WORK</span><h2>Make space<br/>for good work.</h2><Link to={`/catalog?categoryId=${categories.find(c => /workspace|desk/i.test(c.name))?.id ?? ''}`}>Explore the workspace <b aria-hidden="true">↗</b></Link></div></article>
        <article className="home-story-card home-story-travel"><img src="/images/editorial/aurora-travel-1200.webp" srcSet="/images/editorial/aurora-travel-640.webp 640w, /images/editorial/aurora-travel-1200.webp 1200w" sizes="(max-width: 600px) 100vw, 33vw" alt="An olive canvas weekender with leather handles in warm late-afternoon light" loading="lazy" width="1200" height="800"/><div><span>02 · TRAVEL</span><h2>Carry less.<br/>Go further.</h2><Link to={`/catalog?categoryId=${categories.find(c => /travel/i.test(c.name))?.id ?? ''}`}>Explore travel <b aria-hidden="true">↗</b></Link></div></article>
        <article className="home-story-card home-story-home"><img src="/images/editorial/aurora-home-1200.webp" srcSet="/images/editorial/aurora-home-640.webp 640w, /images/editorial/aurora-home-1200.webp 1200w" sizes="(max-width: 600px) 100vw, 33vw" alt="An ivory and pale-oak home entry with a ceramic key tray, woven catch-all and folded linen" loading="lazy" width="1200" height="800"/><div><span>03 · HOME</span><h2>Find a little<br/>more room.</h2><Link to={`/catalog?categoryId=${categories.find(c => /home/i.test(c.name))?.id ?? ''}`}>Explore home <b aria-hidden="true">↗</b></Link></div></article>
      </section>
      <div className="home-marquee" aria-label="Thoughtful objects for work, travel and home"><div><span>WORK WITH INTENTION</span><i>✳</i><span>TRAVEL LIGHT</span><i>✳</i><span>LIVE WITH LESS</span><i>✳</i><span>WORK WITH INTENTION</span><i>✳</i><span>TRAVEL LIGHT</span><i>✳</i><span>LIVE WITH LESS</span></div></div>
      <div className="home-featured-heading" data-reveal><div><span className="home-kicker">FROM THE LIVE CATALOG</span><h2 id="featured">Objects worth <em>keeping.</em></h2></div><div className="home-featured-actions"><Link to="/catalog">Explore all products <span aria-hidden="true">↗</span></Link>{storefront && <div className="home-rail-controls" aria-label="Featured products"><button type="button" aria-label="Previous featured products" onClick={() => scrollFeatured(-1)}>←</button><button type="button" aria-label="Next featured products" onClick={() => scrollFeatured(1)}>→</button></div>}</div></div>
    </> : !omitHeading && <header className="rc-page-heading"><nav aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true"> / </span><Link to="/catalog">Shop</Link>{selectedCategory && <span> / {categoryLabel(selectedCategory)}</span>}</nav><h1>{filters.q ? `Results for “${filters.q}”` : selectedCategory?.name ?? 'Explore products'}</h1><p>Products for work, travel and everyday use.</p></header>}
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
          {categories.map((category) => <option key={category.id} value={category.id}>{categoryLabel(category)}</option>)}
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
    <section ref={storefront ? featuredRail : undefined} className={`product-grid rc-product-grid${storefront ? ' home-product-rail' : ''}`} aria-label={storefront ? 'Featured products from the live catalog' : 'Products'} aria-busy={loading || refreshing} data-testid="catalog-results">
      {!storefront && <p className="rc-results-summary" aria-hidden={!page}>{page && page.totalPages > 0 ? `${page.totalElements} products · page ${page.page + 1} of ${page.totalPages}` : '\u00a0'}</p>}
      {visibleProducts.map((product, index) => <ProductCard key={product.id} product={product} imagePriority={!storefront && index < priorityImageCount} canAdd={Boolean(user?.roles.includes('CUSTOMER'))} />)}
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

