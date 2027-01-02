import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, getProduct, getWishlist, saveWishlistProduct, type Product } from '../api'
import { clearAccountWishlistCache, loadAccountWishlist, notifyWishlistChange, readWishlistProductIds } from '../lib/wishlist'
import { useAuth } from '../auth-context'
import { ProductCard } from '../components/commerce/ProductCard'
import { ErrorPanel, SkeletonGrid } from '../components/commerce/CommerceStates'
import '../styles/routes-commerce.css'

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
      let useLocalFallback = false
      try {
        let ids: Set<string>
        try {
          ids = await loadAccountWishlist(wishlistUserId, getWishlist)
          setLocalOnly(false)
        } catch (reason) {
          if (!(reason instanceof ApiError && (reason.status === 403 || reason.status === 404))) throw reason
          clearAccountWishlistCache(wishlistUserId)
          setLocalOnly(true)
          useLocalFallback = true
          savedIds = readWishlistProductIds(wishlistUserId)
          ids = new Set(savedIds)
        }
        if (localOnly || useLocalFallback) {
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
