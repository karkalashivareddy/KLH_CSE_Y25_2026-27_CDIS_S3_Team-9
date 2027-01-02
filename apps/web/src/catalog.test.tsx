import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AdminCatalogPage } from './pages/AdminCatalogPage'
import { ProductDetailPage } from './pages/ProductDetailPage'
import { CatalogPage } from './catalog'
import { AuthContext, AuthUserContext, type AuthContextValue } from './auth-context'
import { CartProvider } from './cart'
import { addComparison, clearComparison } from './lib/compare'

const product = { id: 'p-1', sku: 'LAMP-1', name: 'Desk lamp', slug: 'desk-lamp', price: 29.5, currency: 'USD', category_id: 'c-1', category_name: 'Lighting', available_quantity: 2 }
const page = { content: [product], page: 0, size: 12, totalElements: 13, totalPages: 2 }
const categories = [{ id: 'c-1', name: 'Lighting', slug: 'lighting', active: true }]
const customer = { id: 'u-1', email: 'buyer@example.test', firstName: 'Test', lastName: 'Buyer', roles: ['CUSTOMER' as const] }
const emptyCart = { cartId: null, itemCount: 0, totalQuantity: 0, subtotal: 0, currency: 'USD', items: [] }
const anonymous: AuthContextValue = { user: null, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
const signedIn: AuthContextValue = { ...anonymous, user: customer }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function renderCatalog(initialEntries = ['/catalog']) {
  return render(<AuthContext.Provider value={anonymous}><AuthUserContext.Provider value={anonymous.user}><CartProvider><MemoryRouter initialEntries={initialEntries}><CatalogPage /></MemoryRouter></CartProvider></AuthUserContext.Provider></AuthContext.Provider>)
}

function renderDetail(path: string, initialEntries: string[], auth: AuthContextValue = signedIn) {
  return render(<AuthContext.Provider value={auth}><AuthUserContext.Provider value={auth.user}><CartProvider><MemoryRouter initialEntries={initialEntries}><Routes><Route path={path} element={<ProductDetailPage />} /></Routes></MemoryRouter></CartProvider></AuthUserContext.Provider></AuthContext.Provider>)
}

function HistoryControls() {
  const navigate = useNavigate()
  const location = useLocation()
  return <><span data-testid="current-search">{location.search}</span><button type="button" onClick={() => navigate(-1)}>History back</button><button type="button" onClick={() => navigate(1)}>History forward</button></>
}

describe('catalog page', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true })
  })

  it('renders the storefront hero and its real API product collection', async () => {
    const featuredProduct = { ...product, id: 'featured-1', sku: 'CR-DESK-MAT', name: 'Felt desk mat' }
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.includes('/categories')) return json(categories)
      if (url.includes('/products?')) return json({ ...page, content: [featuredProduct] })
      return json({ ...page, content: [], totalElements: 0, totalPages: 0 })
    }))
    render(<AuthContext.Provider value={anonymous}><AuthUserContext.Provider value={anonymous.user}><CartProvider><MemoryRouter initialEntries={['/']}><CatalogPage storefront /></MemoryRouter></CartProvider></AuthUserContext.Provider></AuthContext.Provider>)

    expect(await screen.findByRole('heading', { name: /make room/i })).toBeTruthy()
    expect(screen.getByRole('link', { name: /explore the collection/i })).toHaveAttribute('href', '/catalog')
    expect(await screen.findByRole('link', { name: 'Felt desk mat' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /view details/i })).toHaveAttribute('href', '/products/featured-1')
  })

  it('renders API products, category filters, availability and database pagination', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json(categories))
      .mockResolvedValueOnce(json(page))
      .mockResolvedValueOnce(json(page))
    vi.stubGlobal('fetch', fetchMock)
    renderCatalog()
    expect(await screen.findByRole('link', { name: 'Desk lamp' })).toBeTruthy()
    expect(screen.getByText('In stock')).toBeTruthy()
    expect(screen.getByTestId('catalog-page')).toBeTruthy()
    fireEvent.click(screen.getByText('Filter and sort'))
    expect(screen.getByRole('heading', { name: 'Explore products' })).toBeVisible()
    expect(screen.getByText('13 products · page 1 of 2')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'lamp' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(String(fetchMock.mock.calls[2][0])).toContain('q=lamp')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4))
    expect(String(fetchMock.mock.calls[3][0])).toContain('page=1')
  })

  it('keeps the expanded storefront filter form inside one visual surface', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(json(categories))
      .mockResolvedValueOnce(json(page)))
    renderCatalog()
    await screen.findByRole('link', { name: 'Desk lamp' })
    const trigger = screen.getByRole('button', { name: 'Filter and sort' })
    if (trigger.getAttribute('aria-expanded') !== 'true') fireEvent.click(trigger)
    const form = screen.getByRole('button', { name: 'Apply filters' }).closest('form')!
    expect(window.getComputedStyle(form).borderTopWidth).toBe('0px')
    expect(window.getComputedStyle(form).boxShadow).toMatch(/none$/)
  })


  it('loads the comparison tray only when a saved product selection exists', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(json(categories))
      .mockResolvedValueOnce(json(page)))
    renderCatalog()

    expect(await screen.findByRole('link', { name: 'Desk lamp' })).toBeTruthy()
    expect(screen.queryByRole('complementary', { name: 'Product comparison' })).not.toBeInTheDocument()
    act(() => { addComparison({ id: product.id, name: product.name, categoryId: product.category_id }) })
    expect(await screen.findByRole('complementary', { name: 'Product comparison' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View comparison' })).toHaveAttribute('href', '/compare')
    act(() => { clearComparison() })
  })

  it('shows honest empty and API failure states', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(json([]))
      .mockResolvedValueOnce(json({ ...page, content: [], totalElements: 0, totalPages: 0 })))
    const { unmount } = renderCatalog()
    expect(await screen.findByText('No products found')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeTruthy()
    unmount()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ message: 'unavailable' }, 503)))
    renderCatalog()
    expect(await screen.findByText('Products could not be loaded. Please retry.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Retry' }).length).toBeGreaterThan(0)
  })

  it('reserves height while loading and ignores a response that becomes stale', async () => {
    let resolveInitial: (value: Response) => void = () => undefined
    const initial = new Promise<Response>((resolve) => { resolveInitial = resolve })
    const fetchMock = vi.fn(async (input: unknown) => String(input).includes('/categories') ? json(categories) : initial)
    vi.stubGlobal('fetch', fetchMock)
    renderCatalog()
    expect(screen.getByTestId('catalog-skeleton')).toBeTruthy()
    await act(async () => { resolveInitial(json(page)); await initial })
    expect(await screen.findByText('Desk lamp')).toBeTruthy()
    expect(screen.queryByTestId('catalog-skeleton')).toBeNull()
  })

  it('keeps the newest results when an earlier filter response arrives late', async () => {
    let resolveOld: (value: Response) => void = () => undefined
    let resolveNew: (value: Response) => void = () => undefined
    const oldResponse = new Promise<Response>((resolve) => { resolveOld = resolve })
    const newResponse = new Promise<Response>((resolve) => { resolveNew = resolve })
    const oldPage = { ...page, content: [{ ...product, id: 'p-old', name: 'Old lamp' }] }
    const newPage = { ...page, content: [{ ...product, id: 'p-new', name: 'New lamp' }] }
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.includes('/categories')) return json(categories)
      if (url.includes('q=old')) return oldResponse
      if (url.includes('q=new')) return newResponse
      return json(page)
    }))
    renderCatalog()
    expect(await screen.findByText('Desk lamp')).toBeTruthy()
    fireEvent.click(screen.getByText('Filter and sort'))
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'old' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'new' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
    await waitFor(() => expect(screen.getByTestId('catalog-refreshing')).toBeTruthy())
    await act(async () => { resolveNew(json(newPage)); await newResponse })
    expect(await screen.findByText('New lamp')).toBeTruthy()
    await act(async () => { resolveOld(json(oldPage)); await oldResponse })
    expect(screen.queryByText('Old lamp')).toBeNull()
    expect(screen.getByText('New lamp')).toBeTruthy()
  })

  it('restores query, category, page, sort and direction from router history', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => String(input).includes('/categories') ? json(categories) : json(page)))
    render(<AuthContext.Provider value={anonymous}><AuthUserContext.Provider value={anonymous.user}><CartProvider><MemoryRouter initialEntries={['/catalog', '/catalog?q=lamp&categoryId=c-1&page=1&sort=price&direction=desc']} initialIndex={1}>
      <HistoryControls /><CatalogPage />
    </MemoryRouter></CartProvider></AuthUserContext.Provider></AuthContext.Provider>)
    expect(await screen.findByText('Desk lamp')).toBeTruthy()
    fireEvent.click(screen.getByText('Filter and sort'))
    expect(screen.getByLabelText('Search products')).toHaveValue('lamp')
    expect(screen.getByLabelText('Category')).toHaveValue('c-1')
    expect(screen.getByLabelText('Sort products')).toHaveValue('price:desc')
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('sort=price&direction=desc'))).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'History back' }))
    await waitFor(() => expect(screen.getByTestId('current-search').textContent).toBe(''))
    await waitFor(() => expect(screen.getByLabelText('Search products')).toHaveValue(''))
    fireEvent.click(screen.getByRole('button', { name: 'History forward' }))
    await waitFor(() => expect(screen.getByLabelText('Search products')).toHaveValue('lamp'))
  })

  it('shows an offline banner instead of inventing a catalog', async () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false })
    vi.stubGlobal('fetch', vi.fn(async () => json({ message: 'offline' }, 503)))
    renderCatalog()
    expect(await screen.findByTestId('offline-notice')).toBeTruthy()
    expect(screen.queryByText('Products could not be loaded. Please retry.')).toBeNull()
  })
})

describe('product detail page', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('loads a product, labels missing product photography honestly and adds to cart', async () => {
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url.includes('/cart')) return json(emptyCart)
      if (url.endsWith('/products/p-1/variants')) return json({ groupProductId: 'p-1', configured: false, variants: [{ id: 'p-1', sku: product.sku, name: product.name, price: product.price, currency: product.currency, imageUrl: null, availableQuantity: product.available_quantity, options: {} }] })
      if (url.endsWith('/products/p-1')) return json(product)
      return json({})
    })
    vi.stubGlobal('fetch', fetchMock)
    renderDetail('/products/:id', ['/products/p-1'])
    expect(await screen.findByRole('heading', { name: 'Desk lamp' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Illustrated concept artwork for Desk lamp' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Product overview' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Product options' })).not.toBeInTheDocument()
    expect(screen.getByText('LAMP-1')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /discover/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/Product details such as materials/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(await screen.findByText('Added to your cart.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to catalog' })).toBeTruthy()
  })

  it('does not offer a quantity selector or purchase action when the product is out of stock', async () => {
    const unavailableProduct = { ...product, available_quantity: 0 }
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/variants')) return json({ groupProductId: 'p-1', configured: false, variants: [] })
      if (url.endsWith('/products/p-1')) return json(unavailableProduct)
      return json({})
    }))
    renderDetail('/products/:id', ['/products/p-1'], anonymous)

    expect(await screen.findByRole('heading', { name: 'Desk lamp' })).toBeInTheDocument()
    expect(screen.getByText(/This item is currently unavailable/i)).toHaveAttribute('role', 'status')
    expect(screen.queryByLabelText('Quantity')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add to bag' })).not.toBeInTheDocument()
  })

  it('opens an accessible enlarged view for a product with mapped media and closes with Escape', async () => {
    const mappedProduct = { ...product, sku: 'CR-DESK-MAT', name: 'Arc desk mat' }
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.endsWith('/products/p-1')) return json(mappedProduct)
      if (url.includes('/products?')) return json({ ...page, content: [] })
      return json({})
    }))
    renderDetail('/products/:id', ['/products/p-1'], anonymous)
    expect(await screen.findByRole('heading', { name: 'Arc desk mat' })).toBeTruthy()
    const zoomButton = await screen.findByRole('button', { name: 'View larger image of Arc desk mat' })
    zoomButton.focus()
    fireEvent.click(zoomButton)
    expect(screen.getByRole('dialog', { name: 'Product image: Arc desk mat' })).toBeInTheDocument()
    const closeButton = screen.getByRole('button', { name: 'Close product image' })
    expect(closeButton).toHaveFocus()
    fireEvent.keyDown(closeButton, { key: 'Tab' })
    expect(closeButton).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Product image: Arc desk mat' })).toBeNull())
    expect(zoomButton).toHaveFocus()
  })

  it('renders persisted product media views and supports thumbnail and lightbox keyboard navigation', async () => {
    const mappedProduct = { ...product, sku: 'CR-DESK-MAT', name: 'Arc desk mat' }
    const managedViews = [
      { id: 'media-side', product_id: 'p-1', src: 'https://media.example.test/lamp-side.webp', alt: 'Side view of the desk lamp', width: 1200, height: 1200, view: 'side', source: 'Synthetic integration fixture', license: 'fixture-only', classification: 'original-generated', position: 0 },
      { id: 'media-detail', product_id: 'p-1', src: 'https://media.example.test/lamp-detail.webp', alt: 'Close detail of the lamp switch', width: 1200, height: 1200, view: 'detail', source: 'Synthetic integration fixture', license: 'fixture-only', classification: 'original-generated', position: 1 },
    ]
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.endsWith('/products/p-1')) return json(mappedProduct)
      if (url.endsWith('/products/p-1/media')) return json(managedViews)
      if (url.includes('/products?')) return json({ ...page, content: [] })
      return json({})
    }))
    renderDetail('/products/:id', ['/products/p-1'], anonymous)

    const sideView = await screen.findByRole('button', { name: 'Show product image 2 of 3' })
    fireEvent.click(sideView)
    expect(await screen.findByRole('img', { name: 'Side view of the desk lamp' })).toBeInTheDocument()
    const detailView = screen.getByRole('button', { name: 'Show product image 3 of 3' })
    sideView.focus()
    fireEvent.keyDown(sideView, { key: 'ArrowRight' })
    expect(detailView).toHaveFocus()
    expect(await screen.findByRole('img', { name: 'Close detail of the lamp switch' })).toBeInTheDocument()

    const zoomButton = screen.getByRole('button', { name: 'View larger image of Arc desk mat' })
    zoomButton.focus()
    fireEvent.click(zoomButton)
    expect(screen.getByRole('dialog', { name: 'Product image: Arc desk mat' })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'ArrowLeft' })
    expect(await within(screen.getByRole('dialog', { name: 'Product image: Arc desk mat' })).findByRole('img', { name: 'Side view of the desk lamp' })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Product image: Arc desk mat' })).toBeNull())
    expect(screen.getByRole('button', { name: 'View larger image of Arc desk mat' })).toHaveFocus()
  })

  it('loads only the active owner recent history and clears it from the product discovery rail', async () => {
    localStorage.clear()
    localStorage.setItem('cr-recent-products:guest', JSON.stringify(['past-1']))
    const previous = { ...product, id: 'past-1', sku: 'LAMP-PAST', name: 'Previously viewed lamp' }
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/variants')) return json({ groupProductId: 'p-1', configured: false, variants: [{ id: 'p-1', sku: product.sku, name: product.name, price: product.price, currency: product.currency, imageUrl: null, availableQuantity: product.available_quantity, options: {} }] })
      if (url.endsWith('/products/p-1')) return json(product)
      if (url.endsWith('/products/past-1')) return json(previous)
      if (url.includes('/products?')) return json({ ...page, content: [] })
      return json({})
    }))
    renderDetail('/products/:id', ['/products/p-1'], anonymous)

    expect(await screen.findByRole('link', { name: 'Previously viewed lamp' })).toHaveAttribute('href', '/products/past-1')
    fireEvent.click(screen.getByRole('button', { name: 'Clear history' }))
    expect(await screen.findByText('Browsing history cleared.')).toBeVisible()
    expect(localStorage.getItem('cr-recent-products:guest')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Previously viewed lamp' })).not.toBeInTheDocument()
  })

  it('uses explicitly configured product variants and adds the selected canonical product to the cart', async () => {
    const sibling = { ...product, id: 'p-2', sku: 'LAMP-2', name: 'Desk lamp · Forest', price: 42, image_url: '/images/test-lamp-forest.webp', available_quantity: 5 }
    const group = { groupProductId: 'p-1', configured: true, variants: [
      { id: 'p-1', sku: 'LAMP-1', name: 'Desk lamp', price: 29.5, currency: 'USD', imageUrl: '/images/test-lamp.webp', availableQuantity: 2, options: { color: 'Oat' } },
      { id: 'p-2', sku: 'LAMP-2', name: 'Desk lamp · Forest', price: 42, currency: 'USD', imageUrl: '/images/test-lamp-forest.webp', availableQuantity: 5, options: { color: 'Forest' } },
    ] }
    const mutations: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/products/p-1/variants')) return json(group)
      if (url.endsWith('/products/p-2/variants')) return json({ ...group, groupProductId: 'p-1' })
      if (url.endsWith('/products/p-1')) return json(product)
      if (url.endsWith('/products/p-2')) return json(sibling)
      if (url.endsWith('/cart') || url.endsWith('/guest-cart')) return json(emptyCart)
      if ((url.endsWith('/cart/items') || url.endsWith('/guest-cart/items')) && init?.method === 'POST') { mutations.push(JSON.parse(String(init.body))); return json(emptyCart) }
      if (url.includes('/products?')) return json({ ...page, content: [] })
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      return json({})
    }))
    renderDetail('/products/:id', ['/products/p-1'], anonymous)

    const forestOption = await screen.findByRole('button', { name: /color: Forest/ })
    fireEvent.click(forestOption)
    expect(await screen.findByRole('heading', { name: 'Desk lamp · Forest' })).toBeVisible()
    expect(screen.getByRole('img', { name: 'Desk lamp · Forest product image' })).toHaveAttribute('src', '/images/test-lamp-forest.webp')
    expect(screen.getByRole('heading', { level: 2, name: '$42.00' })).toBeVisible()
    expect(screen.getByText('5', { selector: '.rc-product-facts dd' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Add to bag' }))
    await screen.findByText('Added to your cart.')
    expect(mutations).toContainEqual({ productId: 'p-2', quantity: 1 })
  })

  it('shows Product not found for a 404 and never requests an empty id', async () => {
    const notFoundFetch = vi.fn(async () => json({ message: 'Product not found' }, 404))
    vi.stubGlobal('fetch', notFoundFetch)
    renderDetail('/products/:id', ['/products/missing'])
    expect(await screen.findByText('Product not found')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Add to cart' })).toBeNull()

    cleanup()
    const emptyFetch = vi.fn(async () => json({}))
    vi.stubGlobal('fetch', emptyFetch)
    renderDetail('/products', ['/products'], anonymous)
    expect(await screen.findByText('Product not found')).toBeTruthy()
    expect(emptyFetch).not.toHaveBeenCalled()
  })
})

describe('admin catalog', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('validates forms, confirms archive, and renders inventory in tables', async () => {
    const statusUpdates: unknown[] = []
    const created: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url.endsWith('/admin/categories')) return json(categories)
      if (url.includes('/admin/products?') && !init?.method) return json({ content: [product], totalElements: 1, totalPages: 1, page: 0, size: 20 })
      if (url.endsWith('/admin/products') && init?.method === 'POST') { created.push(JSON.parse(String(init.body))); return json(product) }
      if (url.endsWith('/admin/inventory/p-1')) return json({ inventory: { quantity_on_hand: 10, quantity_reserved: 2, available_quantity: 8 }, movements: [{ id: 'm-1', movement_type: 'INITIAL', quantity_delta: 10, reserved_delta: 0, reason: 'Seed' }] })
      if (url.includes('/admin/products/p-1/status')) { statusUpdates.push(JSON.parse(String(init?.body))); return json(product) }
      return json({})
    }))
    const admin = { user: { ...customer, roles: ['ADMIN' as const] }, loading: false, login: vi.fn(), register: vi.fn(), rename: vi.fn(), changePassword: vi.fn(), logout: vi.fn() }
    render(<AuthContext.Provider value={admin}><AuthUserContext.Provider value={admin.user}><MemoryRouter initialEntries={['/admin/catalog']}><AdminCatalogPage /></MemoryRouter></AuthUserContext.Provider></AuthContext.Provider>)
    expect(await screen.findByText('Recent movements')).toBeTruthy()
    expect(screen.getAllByText('10').length).toBeGreaterThan(0)
    expect(screen.getByText('Seed')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    expect(screen.getByText('Enter a SKU.')).toBeTruthy()
    expect(created).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'Archive product' }))
    const dialog = screen.getByRole('dialog', { name: 'Archive product confirmation' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Archive product' }))
    await waitFor(() => expect(statusUpdates).toEqual([{ status: 'ARCHIVED' }]))
  })
})
