import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

type RouteMeta = { title: string; description: string }

const defaultMeta: RouteMeta = {
  title: 'CloudResilience — Resilience Control Room',
  description: 'An honest local demo workspace for secure, event-driven commerce and recovery planning. No cloud resources are deployed and payments are simulated.',
}

const routes: Array<{ match: (pathname: string) => boolean; meta: RouteMeta }> = [
  { match: (p) => p === '/', meta: { title: 'Shop — CloudResilience', description: 'Browse products by category, name and price.' } },
  { match: (p) => p === '/overview', meta: { title: 'Overview — CloudResilience', description: 'Explore the CloudResilience engineering workspace: secure commerce foundations, honest recovery evidence and a simulated product catalog.' } },
  { match: (p) => p === '/platform', meta: { title: 'Platform — CloudResilience', description: 'A deep dive into the CloudResilience architecture, event flow, recovery drills, observability and cost-conscious design.' } },
  { match: (p) => p === '/architecture', meta: { title: 'Architecture — CloudResilience', description: 'Architecture summary for the CloudResilience local demo, with implemented and planned capability clearly separated.' } },
  { match: (p) => p === '/recovery', meta: { title: 'Recovery planning — CloudResilience', description: 'Recovery planning status for the CloudResilience local demo. No recovery time or recovery point objective has been measured.' } },
  { match: (p) => p === '/catalog', meta: { title: 'Product catalog — CloudResilience', description: 'Browse the live demo catalog backed by the local CloudResilience API.' } },
  { match: (p) => p.startsWith('/products/'), meta: { title: 'Product detail — CloudResilience', description: 'Product detail from the live demo catalog backed by the local CloudResilience API.' } },
  { match: (p) => p === '/cart', meta: { title: 'Cart — CloudResilience', description: 'Review your saved demo cart. Adding items does not reserve stock and no payment is charged.' } },
  { match: (p) => p === '/checkout', meta: { title: 'Checkout — CloudResilience', description: 'Simulated checkout for the CloudResilience demo. Payments are simulated and no real charge is made.' } },
  { match: (p) => p.startsWith('/orders'), meta: { title: 'Orders — CloudResilience', description: 'Review demo order history and status events from the local CloudResilience API.' } },
  { match: (p) => p.startsWith('/admin'), meta: { title: 'Administration — CloudResilience', description: 'Administrator workspace for the local CloudResilience demo. Backend authorization remains authoritative.' } },
  { match: (p) => p === '/login', meta: { title: 'Sign in — CloudResilience', description: 'Sign in to the CloudResilience local demo using a server-managed session.' } },
  { match: (p) => p === '/register', meta: { title: 'Create account — CloudResilience', description: 'Create a customer account for the CloudResilience local demo.' } },
  { match: (p) => p === '/account', meta: { title: 'Your account — CloudResilience', description: 'Account details for the CloudResilience local demo.' } },
]

function resolve(pathname: string): RouteMeta {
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
    const meta = pathname === '/__design' ? defaultMeta : resolve(pathname)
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
