import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkout, clearPrefetchedDefaultCatalogProducts, getApiHealth, getCollection, getCollections, getProducts, login, logout, peekPrefetchedDefaultCatalogProducts, preloadDefaultCatalogProducts, quotePromotion } from './api'

describe('getApiHealth', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('requests the same-origin health endpoint and returns its payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'UP', application: 'cloudresilience-api' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getApiHealth()).resolves.toEqual({ status: 'UP', application: 'cloudresilience-api' })
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/health', expect.objectContaining({ headers: { Accept: 'application/json' } }))
  })

  it('rejects non-success responses with the HTTP status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))

    await expect(getApiHealth()).rejects.toThrow('Request failed (503)')
  })

  it('turns malformed JSON into a scoped API error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{not-json', { status: 200 })))

    await expect(getApiHealth()).rejects.toThrow('The server returned malformed JSON.')
  })

  it('rejects an unexpected response shape at the API boundary', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ results: [] }), { status: 200 })))

    await expect(getProducts()).rejects.toThrow('The server returned an unexpected response.')
  })

  it('deduplicates concurrent identical catalog page requests without caching stale results', async () => {
    const page = { content: [], page: 0, size: 12, totalElements: 0, totalPages: 0 }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await Promise.all([
      getProducts({ page: 0, size: 12, sort: 'name', direction: 'asc' }),
      getProducts({ page: 0, size: 12, sort: 'name', direction: 'asc' }),
    ])
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await getProducts({ page: 0, size: 12, sort: 'name', direction: 'asc' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('reuses early default catalog data once and refreshes subsequent visits', async () => {
    const page = { content: [], page: 0, size: 12, totalElements: 0, totalPages: 0 }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await preloadDefaultCatalogProducts()
    await expect(getProducts({ page: 0, size: 12, sort: 'name', direction: 'asc' })).resolves.toEqual(page)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await getProducts({ page: 0, size: 12, sort: 'name', direction: 'asc' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('exposes resolved default catalog data for the first synchronous route render', async () => {
    const page = { content: [], page: 0, size: 12, totalElements: 0, totalPages: 0 }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(page), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await preloadDefaultCatalogProducts()
    expect(peekPrefetchedDefaultCatalogProducts()).toEqual(page)
    clearPrefetchedDefaultCatalogProducts()
    expect(peekPrefetchedDefaultCatalogProducts()).toBeNull()
    await getProducts({ page: 0, size: 12, sort: 'name', direction: 'asc' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('loads database-backed collection index and detail through public catalog APIs', async () => {
    const collection = { id: 'collection-1', slug: 'workspace-edit', title: 'The Workspace Edit', description: 'A considered edit.', displayOrder: 10, productCount: 0, coverSku: null, coverName: null }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([collection]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...collection, products: [] }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(getCollections()).resolves.toEqual([collection])
    await expect(getCollection(collection.slug)).resolves.toEqual({ ...collection, products: [] })
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/v1/collections', '/api/v1/collections/workspace-edit'])
  })

  it('uses a server-provided CSRF token for session login and logout', async () => {
    const user = { id: 'id-1', email: 'user@example.com', firstName: 'Ada', lastName: 'Lovelace', roles: ['CUSTOMER'] }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'csrf-1' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(user), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'csrf-2' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(login({ email: 'user@example.com', password: 'a-long-passphrase' })).resolves.toEqual(user)
    await expect(logout()).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[1][1]).toEqual(expect.objectContaining({ method: 'POST', credentials: 'same-origin', headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'csrf-1' }) }))
    expect(fetchMock.mock.calls[3][1]).toEqual(expect.objectContaining({ method: 'POST', credentials: 'same-origin', headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'csrf-2' }) }))
  })

  it('sends checkout assertions with CSRF and the caller idempotency key', async () => {
    const order = { id: 'order-1', orderNumber: 'CR-TEST', status: 'CONFIRMED' }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'checkout-csrf' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(order), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const shippingAddress = { recipient: 'Test Shopper', line1: '17 Example Road', city: 'Hyderabad', postalCode: '500001', countryCode: 'IN' }
    await expect(checkout([{ productId: 'product-1', quantity: 2 }], 'checkout-attempt-1', shippingAddress, 'STANDARD_DEMO')).resolves.toEqual(order)
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'POST',
      headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'checkout-csrf', 'Idempotency-Key': 'checkout-attempt-1' }),
      body: JSON.stringify({ items: [{ productId: 'product-1', quantity: 2 }], shippingAddress, deliveryMethod: 'STANDARD_DEMO', couponCode: null }),
    })
  })

  it('requests a server-owned cart promotion quote with CSRF protection', async () => {
    const resetFetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'reset-csrf' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', resetFetch)
    await logout()
    const quote = { applied: true, code: 'AURORA10', message: 'Code is valid.', subtotal: 100, eligibleSubtotal: 100, discountAmount: 10, totalAfterDiscount: 90, currency: 'INR' }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ headerName: 'X-XSRF-TOKEN', token: 'quote-csrf' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(quote), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(quotePromotion('AURORA10')).resolves.toEqual(quote)
    expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/promotions/quote')
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'POST', headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'quote-csrf' }), body: JSON.stringify({ code: 'AURORA10' }) })
  })
})
