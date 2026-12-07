export const GUEST_ORDER_ACCESS_KEY = 'cr-guest-order-access'

export function checkoutAttemptKey(cartId: string | null) {
  return `cr-checkout-attempt:${cartId ?? 'current'}`
}
