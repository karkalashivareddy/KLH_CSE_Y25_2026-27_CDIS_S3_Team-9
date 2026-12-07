const maxHistory = 8

function historyKey(owner: string) { return `cr-recent-products:${owner}` }

export function readRecentlyViewed(owner: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(historyKey(owner)) ?? '[]')
    return Array.isArray(saved)
      ? [...new Set(saved.filter((id): id is string => typeof id === 'string' && /^[a-z0-9-]{1,64}$/i.test(id)))].slice(0, maxHistory)
      : []
  } catch {
    return []
  }
}

export function rememberProduct(owner: string, id: string) {
  const next = [id, ...readRecentlyViewed(owner).filter((entry) => entry !== id)].slice(0, maxHistory)
  try { localStorage.setItem(historyKey(owner), JSON.stringify(next)) } catch { /* Browsing still works with storage disabled. */ }
  return next
}

export function clearViewedProducts(owner: string) {
  try { localStorage.removeItem(historyKey(owner)) } catch { /* Browsing still works with storage disabled. */ }
}
