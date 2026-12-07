const prefix = 'aurora-wishlist:'
const accountCache = new Map<string, Set<string>>()
const accountLoads = new Map<string, Promise<Set<string>>>()

export function loadAccountWishlist(userId: string, load: () => Promise<Array<{ productId: string }>>): Promise<Set<string>> {
  const cached = accountCache.get(userId)
  if (cached) return Promise.resolve(new Set(cached))
  const pending = accountLoads.get(userId)
  if (pending) return pending.then((ids) => new Set(ids))
  const request = load().then((items) => {
    const ids = new Set(items.map((item) => item.productId))
    if (accountLoads.get(userId) === request) accountCache.set(userId, ids)
    return ids
  }).finally(() => {
    if (accountLoads.get(userId) === request) accountLoads.delete(userId)
  })
  accountLoads.set(userId, request)
  return request.then((ids) => new Set(ids))
}

export function readAccountWishlistCache(userId: string): Set<string> | undefined {
  const ids = accountCache.get(userId)
  return ids ? new Set(ids) : undefined
}

export function updateAccountWishlistCache(userId: string, productId: string, saved: boolean): void {
  const ids = new Set(accountCache.get(userId) ?? [])
  if (saved) ids.add(productId)
  else ids.delete(productId)
  accountCache.set(userId, ids)
  window.dispatchEvent(new Event('cloudresilience:wishlist-change'))
}

export function clearAccountWishlistCache(userId?: string): void {
  if (userId) {
    accountCache.delete(userId)
    accountLoads.delete(userId)
  } else {
    accountCache.clear()
    accountLoads.clear()
  }
}

export function notifyWishlistChange(): void {
  window.dispatchEvent(new Event('cloudresilience:wishlist-change'))
}

export function wishlistStorageKey(userId: string, productId: string): string {
  return `${prefix}${encodeURIComponent(userId)}:${productId}`
}

export function readWishlistProductIds(userId: string, storage: Storage = window.localStorage): string[] {
  const userPrefix = `${prefix}${encodeURIComponent(userId)}:`
  try {
    return Object.keys(storage)
      .filter((key) => key.startsWith(userPrefix) && storage.getItem(key) === 'true')
      .map((key) => key.slice(userPrefix.length))
  } catch {
    return []
  }
}

export function setWishlistItem(userId: string, productId: string, saved: boolean, storage: Storage = window.localStorage): void {
  try {
    const key = wishlistStorageKey(userId, productId)
    if (saved) storage.setItem(key, 'true')
    else storage.removeItem(key)
    notifyWishlistChange()
  } catch {
    // Wishlist remains available when browser storage is disabled; this visit
    // simply cannot persist the selection.
  }
}
