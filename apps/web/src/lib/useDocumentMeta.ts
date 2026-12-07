import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

type RouteMeta = { title: string; description: string }

const routes: Array<{ match: (pathname: string) => boolean; meta: RouteMeta }> = [
  { match: (p) => p === '/', meta: { title: 'Shop — CloudResilience', description: 'Discover work, travel, technology, home and everyday products.' } },
  { match: (p) => p === '/catalog', meta: { title: 'Product catalog — CloudResilience', description: 'Search and browse products by category, availability and price.' } },
  { match: (p) => p === '/collections' || p.startsWith('/collections/'), meta: { title: 'Curated collections — CloudResilience', description: 'Explore considered product edits for work, travel, technology and everyday life.' } },
  { match: (p) => p === '/journal' || p.startsWith('/journal/'), meta: { title: 'The AURORA Journal — CloudResilience', description: 'Short ideas for work, travel and the everyday spaces in between.' } },
  { match: (p) => p.startsWith('/products/'), meta: { title: 'Product details — CloudResilience', description: 'View product details, availability and pricing.' } },
  { match: (p) => p === '/cart', meta: { title: 'Shopping cart — CloudResilience', description: 'Review items in your shopping cart.' } },
  { match: (p) => p === '/checkout', meta: { title: 'Checkout — CloudResilience', description: 'Review your order and complete checkout. Payments are simulated.' } },
  { match: (p) => p.startsWith('/orders'), meta: { title: 'Orders — CloudResilience', description: 'View your order history and order details.' } },
  { match: (p) => p.startsWith('/admin'), meta: { title: 'Administration — CloudResilience', description: 'Manage the product catalog, inventory and customer orders.' } },
  { match: (p) => p === '/login', meta: { title: 'Sign in — CloudResilience', description: 'Sign in to your CloudResilience account.' } },
  { match: (p) => p === '/register', meta: { title: 'Create account — CloudResilience', description: 'Create a CloudResilience customer account.' } },
  { match: (p) => p === '/account', meta: { title: 'Your account — CloudResilience', description: 'Manage your customer account and orders.' } },
]

function resolve(pathname: string): RouteMeta {
  if (pathname.startsWith('/journal/')) {
    const slug = pathname.slice('/journal/'.length).split('/')[0]
    const title = slug.split('-').filter(Boolean).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
    return title
      ? { title: `${title} — The AURORA Journal — CloudResilience`, description: `${title}: a short AURORA Journal note for work, travel and everyday life.` }
      : { title: 'The AURORA Journal — CloudResilience', description: 'Short ideas for work, travel and the everyday spaces in between.' }
  }
  return routes.find((route) => route.match(pathname))?.meta
    ?? { title: 'Page not found — CloudResilience', description: 'The requested CloudResilience page does not exist.' }
}

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  const existing = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (existing) {
    existing.setAttribute('content', content)
    return
  }
  const element = document.createElement('meta')
  element.setAttribute(attribute, key)
  element.setAttribute('content', content)
  document.head.appendChild(element)
}

function setCanonical(href: string) {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (existing) {
    existing.setAttribute('href', href)
    return
  }
  const element = document.createElement('link')
  element.setAttribute('rel', 'canonical')
  element.setAttribute('href', href)
  document.head.appendChild(element)
}

export function useDocumentMeta() {
  const { pathname } = useLocation()

  useEffect(() => {
    const meta = resolve(pathname)
    document.title = meta.title
    setCanonical(`${window.location.origin}${pathname}`)
    setMeta('name', 'description', meta.description)
    setMeta('property', 'og:title', meta.title)
    setMeta('property', 'og:description', meta.description)
    setMeta('property', 'og:url', `${window.location.origin}${pathname}`)
    setMeta('name', 'twitter:title', meta.title)
    setMeta('name', 'twitter:description', meta.description)
  }, [pathname])
}
