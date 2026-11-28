export function CartBadge({ count }: { count: number }) {
  const label = count === 1 ? '1 item in cart' : `${count} items in cart`
  return <span className="cart-badge-wrap">
    <span className="nav-cart-badge" aria-hidden="true">{count}</span>
    <span className="visually-hidden" role="status" aria-live="polite">{label}</span>
  </span>
}
