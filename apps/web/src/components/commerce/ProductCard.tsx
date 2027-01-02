import { useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, getWishlist, removeWishlistProduct, saveWishlistProduct, type Product } from '../../api'
import { formatCurrency } from '../../lib/formatCurrency'
import { loadAccountWishlist, readAccountWishlistCache, setWishlistItem, updateAccountWishlistCache, wishlistStorageKey } from '../../lib/wishlist'
import { useAuthUser } from '../../auth-context'
import { useCart } from '../../cart-context'
import { Button } from '../ui/Button'
import { ProductPlaceholder } from './ProductArtwork'
import { productMedia } from '../../lib/merchandiseImage'

function safeProductImageUrl(value?: string) {
  if (!value) return undefined
  if (value.startsWith('/') && !value.startsWith('//')) return value
  try { return new URL(value).origin === window.location.origin ? value : undefined } catch { return undefined }
}

export function ProductImage({ product, detail = false, priority = false }: { product: Product; detail?: boolean; priority?: boolean }) {
  const [failed, setFailed] = useState(false)

  // Only approved photography mapped to the exact SKU is shown. Catalog SVGs
  // currently contain generic demo artwork; treating those as product photos
  // would misrepresent the items. Missing photography remains explicit.
  const media = productMedia(product.sku)
  if (media && !failed) {
    const label = media.status === 'licensed-product-type-photo' ? 'Product-type photo' : media.status === 'generated-concept-photo' ? 'Generated concept' : 'Demo image'
    return <figure className={`rc-product-photo${detail ? ' rc-product-photo-detail' : ''}`} data-media-status={media.status}>
      <img className={detail ? 'rc-detail-image' : 'rc-card-image'} src={media.primary} srcSet={media.srcSet} sizes={detail ? '(max-width: 900px) 100vw, 58vw' : '(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw'} alt={media.alt} width={media.width} height={media.height} loading={priority || detail ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'low'} decoding="async" onError={() => setFailed(true)} />
      <figcaption aria-label={media.status === 'generated-concept-photo' ? 'Generated concept photo; fictional product visualization' : label} title={media.status === 'generated-concept-photo' ? 'Generated concept photo; fictional product visualization' : label}>{label}</figcaption>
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


export function ProductCard({ product, canAdd, imagePriority = false }: { product: Product; canAdd: boolean; imagePriority?: boolean }) {
  const { add } = useCart()
  const user = useAuthUser()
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
