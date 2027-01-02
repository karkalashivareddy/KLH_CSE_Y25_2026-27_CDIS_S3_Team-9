import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LogOut, UserRound, X } from 'lucide-react'
import { Dialog } from '../ui/Dialog'
import { Button } from '../ui/Button'
import { CartBadge } from './CartBadge'
import { MotionToggle } from './MotionToggle'
import { ThemeToggle } from './ThemeToggle'
import { workspaceNavigation } from './nav-items'
import { getCategories, type Category } from '../../api'

type NavUser = { firstName: string; lastName: string; email: string; roles: string[] }

export function MobileNav({ open, onClose, user, cartCount, logoutError, onLogout }: {
  open: boolean
  onClose: () => void
  user: NavUser | null
  cartCount: number
  logoutError: string
  onLogout: () => void
}) {
  const navigation = workspaceNavigation(useLocation().pathname)
  const [categories, setCategories] = useState<Category[]>([])
  const [departmentsOpen, setDepartmentsOpen] = useState(false)
  const isCustomer = Boolean(user?.roles.includes('CUSTOMER'))
  const isAdmin = Boolean(user?.roles.includes('ADMIN'))

  useEffect(() => {
    if (navigation.label !== 'Store') return undefined
    let active = true
    void getCategories().then(items => { if (active) setCategories(items) }).catch(() => { if (active) setCategories([]) })
    return () => { active = false }
  }, [navigation.label])

  return <Dialog open={open} onClose={onClose} label="Navigation">
    <div className="drawer-head">
      <span className="eyebrow">{navigation.label}</span>
      <Button variant="ghost" size="sm" aria-label="Close navigation" onClick={onClose}><X size={20} aria-hidden="true" /></Button>
    </div>
    <nav aria-label="Mobile navigation">
      {navigation.links.map(({ href, label, icon: Icon }) => (
        <Link key={href} className="nav-link" to={href} onClick={onClose}><Icon size={18} aria-hidden="true" />{label}</Link>
      ))}
    </nav>
    {navigation.label === 'Store' && <details className="mobile-departments" onToggle={(event) => setDepartmentsOpen(event.currentTarget.open)}>
      <summary>Shop departments</summary>
      {departmentsOpen && <nav aria-label="Shop departments">
        {categories.map(category => <Link key={category.id} className="nav-link" to={`/catalog?categoryId=${encodeURIComponent(category.id)}`} onClick={onClose}>{category.name}</Link>)}
        <Link className="nav-link" to="/catalog" onClick={onClose}>Shop all products</Link>
      </nav>}
    </details>}
    <p className="nav-caption">ACCOUNT</p>
    <nav aria-label="Mobile account navigation">
      {user ? <>
        <Link className="nav-link" to="/account" onClick={onClose}><UserRound size={18} aria-hidden="true" />My account</Link>
        {isCustomer && <>
          <Link className="nav-link" to="/cart" onClick={onClose}>Cart <CartBadge count={cartCount} /></Link>
          <Link className="nav-link" to="/orders" onClick={onClose}>My orders</Link>
        </>}
        {isAdmin && <>
          <Link className="nav-link" to="/admin/catalog" onClick={onClose}>Admin catalog</Link>
          <Link className="nav-link" to="/admin/orders" onClick={onClose}>Orders</Link>
          <Link className="nav-link" to="/admin/analytics" onClick={onClose}>Order analytics</Link>
          <Link className="nav-link" to="/admin/audit" onClick={onClose}>Administrative activity</Link>
        </>}
        <button className="nav-link nav-button" onClick={() => { onLogout(); onClose() }}><LogOut size={18} aria-hidden="true" />Sign out</button>
      </> : <>
        <Link className="nav-link" to="/login" onClick={onClose}>Sign in</Link>
        <Link className="nav-link" to="/register" onClick={onClose}>Create account</Link>
      </>}
    </nav>
    {logoutError && <p className="nav-error" role="alert">{logoutError}</p>}
    <div className="drawer-actions"><ThemeToggle /><MotionToggle /></div>
  </Dialog>
}
