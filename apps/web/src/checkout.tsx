import { lazy, Suspense, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './auth-context'
import { useCart } from './cart-context'
import { ErrorPanel, SkeletonLines } from './components/commerce/CommerceStates'

const CheckoutForm = lazy(() => import('./CheckoutForm').then((module) => ({ default: module.CheckoutForm })))

function CheckoutLoading({ preparing = false }: { preparing?: boolean }) {
  return <div className="page-content orders-page rc-detail" data-testid="checkout-loading">
    <header className="rc-page-heading"><span className="eyebrow">SECURE CHECKOUT</span><h1>Checkout</h1>
      <p className="page-lead" role="status">{preparing ? 'Preparing secure checkout…' : 'Checking your account and current cart before continuing.'}</p>
    </header>
    <SkeletonLines rows={preparing ? 3 : 5} testId="checkout-skeleton" />
  </div>
}

/** Keep the verified empty-cart path independent from address, promotion and order form code. */
export function CheckoutPage() {
  const { cart, loading, initialized, error, refresh } = useCart()
  const { user, loading: authLoading } = useAuth()

  useEffect(() => {
    if (!authLoading && !user && !initialized) void refresh()
  }, [authLoading, initialized, refresh, user])

  if (error && !cart) return <div className="page-content orders-page rc-detail"><h1>Cart unavailable</h1>
    <ErrorPanel message={error} testId="checkout-cart-error" onRetry={() => void refresh()} />
  </div>
  if (authLoading || loading && !cart || !initialized && !cart) return <CheckoutLoading />
  if (!cart?.items.length) return <div className="page-content orders-page rc-empty-page" data-testid="checkout-empty">
    <h1>Nothing to check out</h1><p>Your cart is empty. Add items before starting checkout.</p>
    <Link className="button-link" to="/catalog">Browse catalog</Link>
  </div>

  return <Suspense fallback={<CheckoutLoading preparing />}><CheckoutForm /></Suspense>
}
