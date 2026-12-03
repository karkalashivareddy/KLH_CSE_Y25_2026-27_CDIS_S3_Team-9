import { Compass, LayoutGrid, ShoppingBag } from 'lucide-react'

export const mainLinks = [
  { href: '/', label: 'Shop', icon: ShoppingBag },
  { href: '/catalog', label: 'Product catalog', icon: ShoppingBag },
]

export function workspaceNavigation(path: string) {
  if (path.startsWith('/admin')) return { label: 'Administration', links: [
    { href: '/admin', label: 'Dashboard', icon: LayoutGrid },
    { href: '/admin/catalog', label: 'Catalog & inventory', icon: ShoppingBag },
    { href: '/admin/orders', label: 'Order management', icon: Compass },
  ] }
  return { label: 'Store', links: mainLinks }
}
