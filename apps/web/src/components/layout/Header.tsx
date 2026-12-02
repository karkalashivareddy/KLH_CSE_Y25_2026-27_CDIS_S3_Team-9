import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Menu, Search } from 'lucide-react'
import { MotionToggle } from './MotionToggle'
import { ThemeToggle } from './ThemeToggle'
import { Button } from '../ui/Button'

export function Header({ menuOpen, onMenu }: { menuOpen: boolean; onMenu: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const browsing = location.pathname === '/' || location.pathname === '/catalog'
  const catalogQuery = browsing ? new URLSearchParams(location.search).get('q') ?? '' : ''

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const field = event.currentTarget.elements.namedItem('q') as HTMLInputElement | null
    const value = field?.value.trim() ?? ''
    const params = new URLSearchParams(browsing ? location.search : '')
    if (value) params.set('q', value)
    else params.delete('q')
    params.delete('page')
    const search = params.toString()
    navigate({ pathname: '/catalog', search: search ? `?${search}` : '' })
  }

  return <header className="site-header">
    <div className="header-inner">
      <Link className="brand" to="/" aria-label="CloudResilience shop">
        <span className="brand-mark" aria-hidden="true">CR</span>
        <span>cloud<strong>resilience</strong></span>
      </Link>

      <form className="header-search" role="search" onSubmit={submit} key={`${location.pathname}:${location.search}`}>
        <Search size={17} aria-hidden="true" />
        <label className="visually-hidden" htmlFor="site-search">Search products</label>
        <input
          id="site-search"
          type="search"
          name="q"
          placeholder="Search products"
          defaultValue={catalogQuery}
          maxLength={100}
        />
        <Button type="submit" variant="secondary" size="sm" aria-label="Search catalog">Search</Button>
      </form>

      <div className="header-actions">
        <ThemeToggle />
        <MotionToggle />
        <Button
          className="mobile-menu-button"
          variant="ghost"
          size="sm"
          aria-label="Open navigation"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? 'mobile-nav' : undefined}
          onClick={onMenu}
        >
          <Menu size={20} aria-hidden="true" />
        </Button>
      </div>
    </div>
  </header>
}
