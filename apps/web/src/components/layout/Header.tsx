import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Menu, Search, ShoppingBag, UserRound } from 'lucide-react'
import { MotionToggle } from './MotionToggle'
import { ThemeToggle } from './ThemeToggle'
import { Button } from '../ui/Button'
import { getCategories, getProducts, type Category, type Product } from '../../api'
import { formatCurrency } from '../../lib/formatCurrency'
import { merchandiseImage } from '../../lib/merchandiseImage'
import { BrandMark } from './BrandMark'

export function Header({ menuOpen, onMenu, store = true, cartCount = 0, signedIn = false }: { store?: boolean; cartCount?: number; signedIn?: boolean; menuOpen: boolean; onMenu: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const browsing = location.pathname === '/' || location.pathname === '/catalog'
  const catalogQuery = browsing ? new URLSearchParams(location.search).get('q') ?? '' : ''
  const [categories, setCategories] = useState<Category[]>([])
  const [queryState, setQueryState] = useState({ location: catalogQuery, value: catalogQuery })
  const query = queryState.location === catalogQuery ? queryState.value : catalogQuery
  const [suggestions, setSuggestions] = useState<Product[]>([])
  const [suggestionQuery, setSuggestionQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const departmentMenu = useRef<HTMLDetailsElement>(null)
  const searchId = 'store-search-suggestions'
  const primaryDepartmentSlugs = ['workspace-desk', 'technology-computing', 'audio', 'travel', 'home-organization', 'everyday-carry']
  useEffect(() => { let active = true; void getCategories().then(rows => { if(active) setCategories(rows) }).catch(() => {}); return () => { active = false } }, [])
  useEffect(() => {
    const value = query.trim()
    if (value.length < 2 || !searchOpen) return
    let active = true
    const timer = window.setTimeout(() => { void getProducts({ q: value, size: 5 }).then(page => { if(active) { setSuggestions(page.content); setSuggestionQuery(value) } }).catch(() => { if(active) { setSuggestions([]); setSuggestionQuery(value) } }) }, 180)
    return () => { active = false; window.clearTimeout(timer) }
  }, [query, searchOpen])

  useEffect(() => {
    if (!store) return undefined
    const menu = departmentMenu.current
    if (!menu) return undefined
    function closeOutside(event: PointerEvent) {
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false
    }
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape' || !menu?.open) return
      menu.open = false
      menu.querySelector('summary')?.focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [store])

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') { setSearchOpen(false); setActiveSuggestion(-1); return }
    if (!suggestions.length) return
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveSuggestion(index => (index + 1) % suggestions.length) }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveSuggestion(index => index <= 0 ? suggestions.length - 1 : index - 1) }
    if (event.key === 'Enter' && activeSuggestion >= 0) { event.preventDefault(); navigate(`/products/${suggestions[activeSuggestion].id}`); setSearchOpen(false) }
  }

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
    {store && <div className="store-announcement">The AURORA edit <span aria-hidden="true">·</span> Better essentials. Better everyday.</div>}
    <div className="header-inner">
      <Link className="brand" to="/" aria-label="CloudResilience shop">
        <BrandMark />
      </Link>

      {store && <Link className="shop-header-link" to="/catalog">Shop all</Link>}
      {store && <form className={`header-search ${searchOpen ? 'is-open' : ''}`} role="search" onSubmit={submit} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) window.setTimeout(() => setSearchOpen(false), 120) }}>
        <Search size={19} aria-hidden="true" />
        <label className="visually-hidden" htmlFor="site-search">Search products</label>
        <input ref={inputRef} id="site-search" type="search" name="q" placeholder="Search products" value={query} onChange={event => { setQueryState({ location: catalogQuery, value: event.target.value }); setActiveSuggestion(-1); setSearchOpen(true) }} onFocus={() => setSearchOpen(true)} onKeyDown={handleSearchKeyDown} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={searchOpen && suggestionQuery === query && suggestions.length > 0} aria-controls={searchId} aria-activedescendant={activeSuggestion >= 0 ? `store-suggestion-${activeSuggestion}` : undefined} maxLength={100} />
        <Button type="submit" variant="secondary" size="sm" aria-label="Search catalog">Search</Button>
        {searchOpen && suggestionQuery === query && suggestions.length > 0 && <div className="search-suggestions" id={searchId} role="listbox" aria-label="Product suggestions">{suggestions.map((product,index) => { const photo = merchandiseImage(product.sku); return <Link id={`store-suggestion-${index}`} role="option" aria-selected={activeSuggestion===index} className="search-suggestion" key={product.id} to={`/products/${product.id}`} onClick={() => setSearchOpen(false)}>{photo && <img src={photo} alt="" aria-hidden="true" width="48" height="48" loading="lazy" />}<span className="suggestion-copy"><span className="suggestion-name">{product.name}</span><span className="suggestion-meta">{product.category_name} · {formatCurrency(product.price, product.currency)}</span></span></Link> })}<button type="submit" className="search-see-all">See all results for “{query.trim()}”</button></div>}
      </form>}


      <div className="header-actions">
        {store && <><Link className="shop-action" aria-label={signedIn ? 'My account' : 'Sign in'} to={signedIn ? '/account' : '/login'}><UserRound size={20} /></Link><Link className="shop-action" aria-label={`Shopping bag, ${cartCount} items`} to="/cart"><ShoppingBag size={20} /><span>{cartCount}</span></Link></>}
        {!store && <ThemeToggle />}
        {!store && <MotionToggle />}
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
    {store && <nav className="department-nav" aria-label="Shop departments"><div className="department-nav-inner"><span className="department-label">DISCOVER</span>{primaryDepartmentSlugs.map(slug => categories.find(category => category.slug === slug)).filter((category): category is Category => Boolean(category)).map(category => <Link key={category.id} to={`/catalog?categoryId=${encodeURIComponent(category.id)}`}>{category.name.replace(' & Desk', '')}</Link>)}<details className="department-more" ref={departmentMenu}><summary>All departments</summary><div className="department-mega" aria-label="All departments">{categories.filter(category => !primaryDepartmentSlugs.includes(category.slug)).map(category => <Link key={category.id} to={`/catalog?categoryId=${encodeURIComponent(category.id)}`} onClick={() => { if (departmentMenu.current) departmentMenu.current.open = false }}>{category.name}</Link>)}<Link className="department-mega-all" to="/catalog" onClick={() => { if (departmentMenu.current) departmentMenu.current.open = false }}>Shop all products <span aria-hidden="true">↗</span></Link></div></details></div></nav>}
  </header>
}
