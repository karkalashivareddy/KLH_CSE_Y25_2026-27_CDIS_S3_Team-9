import { Activity, BarChart3, Compass, Images, LayoutGrid, ShoppingBag, UsersRound } from 'lucide-react'

export const mainLinks = [
  { href: '/', label: 'Shop', icon: ShoppingBag },
  { href: '/catalog', label: 'Product catalog', icon: ShoppingBag },
  { href: '/collections', label: 'Collections', icon: LayoutGrid },
  { href: '/journal', label: 'Journal', icon: Compass },
]

export function workspaceNavigation(path: string) {
  if (path.startsWith('/admin')) return { label: 'Administration', links: [
    { href: '/admin', label: 'Dashboard', icon: LayoutGrid },
    { href: '/admin/catalog', label: 'Catalog & inventory', icon: ShoppingBag },
    { href: '/admin/product-media', label: 'Product media', icon: Images },
    { href: '/admin/customers', label: 'Customers', icon: UsersRound },
    { href: '/admin/orders', label: 'Order management', icon: Compass },
    { href: '/admin/analytics', label: 'Order analytics', icon: BarChart3 },
    { href: '/admin/audit', label: 'Administrative activity', icon: Activity },
  ] }
  return { label: 'Store', links: mainLinks }
}
