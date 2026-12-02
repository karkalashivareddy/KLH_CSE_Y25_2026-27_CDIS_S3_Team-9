import { Link } from 'react-router-dom'
import { LogOut, UserRound, X } from 'lucide-react'
import { Dialog } from '../ui/Dialog'
import { Button } from '../ui/Button'
import { CartBadge } from './CartBadge'
import { PROJECT_STATUS } from '../../content/projectStatus'
import { MotionToggle } from './MotionToggle'
import { ThemeToggle } from './ThemeToggle'
import { mainLinks } from './nav-items'

type NavUser = { firstName: string; lastName: string; email: string; roles: string[] }

export function MobileNav({ open, onClose, user, cartCount, logoutError, onLogout }: {
  open: boolean
  onClose: () => void
  user: NavUser | null
  cartCount: number
  logoutError: string
  onLogout: () => void
}) {
  const isCustomer = Boolean(user?.roles.includes('CUSTOMER'))
  const isAdmin = Boolean(user?.roles.includes('ADMIN'))

  return <Dialog open={open} onClose={onClose} label="Navigation">
    <div className="drawer-head">
      <span className="eyebrow">WORKSPACE</span>
      <Button variant="ghost" size="sm" aria-label="Close navigation" onClick={onClose}><X size={20} aria-hidden="true" /></Button>
    </div>
    <nav aria-label="Mobile navigation">
      {mainLinks.map(({ href, label, icon: Icon }) => (
        <Link key={href} className="nav-link" to={href} onClick={onClose}><Icon size={18} aria-hidden="true" />{label}</Link>
      ))}
      <Link className="nav-link" to="/platform" onClick={onClose}>Platform deep dive</Link>
    </nav>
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
        </>}
        <button className="nav-link nav-button" onClick={() => { onLogout(); onClose() }}><LogOut size={18} aria-hidden="true" />Sign out</button>
      </> : <>
        <Link className="nav-link" to="/login" onClick={onClose}>Sign in</Link>
        <Link className="nav-link" to="/register" onClick={onClose}>Create account</Link>
      </>}
    </nav>
    {logoutError && <p className="nav-error" role="alert">{logoutError}</p>}
    <div className="drawer-actions"><ThemeToggle /><MotionToggle /></div>
    <small className="drawer-note">{PROJECT_STATUS.implemented} · {PROJECT_STATUS.inProgress}</small>
  </Dialog>
}
