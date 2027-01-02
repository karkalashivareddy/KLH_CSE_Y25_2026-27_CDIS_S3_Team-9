import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Heart, LogOut, Menu, PackageCheck, Search, ShoppingBag, UserRound } from 'lucide-react'
import { MotionToggle } from './MotionToggle'
import { ThemeToggle } from './ThemeToggle'
import { Button } from '../ui/Button'
import { getCategories, getProducts, type Category, type Product, type User } from '../../api'
import { formatCurrency } from '../../lib/formatCurrency'
import { BrandMark } from './BrandMark'

type SearchImageMedia = { primary: string; srcSet?: string }

/** Keep the SKU media manifest out of the initial storefront bundle. */
function SearchProductImage({ sku, size, className }: { sku: string; size: number; className: string }) {
  const [media, setMedia] = useState<SearchImageMedia | null>(null)

  useEffect(() => {
    let active = true
    void import('../../lib/merchandiseImage').then(({ productMedia }) => {
      const image = productMedia(sku)
      if (active && image) setMedia({ primary: image.primary, srcSet: image.srcSet })
    }).catch(() => undefined)
    return () => { active = false }
  }, [sku])

  if (!media) return <span className={`${className} search-thumbnail-placeholder`} aria-hidden="true" />
  return <img className={className} src={media.primary} srcSet={media.srcSet} sizes={`${size}px`} width={size} height={size} loading="lazy" decoding="async" alt="" aria-hidden="true" />
}

export function Header({ menuOpen, onMenu, store = true, cartCount = 0, user = null, onLogout, logoutError = '' }: { store?: boolean; cartCount?: number; user?: User | null; onLogout?: () => void; logoutError?: string; menuOpen: boolean; onMenu: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const browsing = location.pathname === '/' || location.pathname === '/catalog'
  const catalogQuery = browsing ? new URLSearchParams(location.search).get('q') ?? '' : ''
  const [categories, setCategories] = useState<Category[]>([])
  const categoryLabel = (category: Category) => {
    const parent = categories.find((candidate) => candidate.id === category.parent_category_id)
    return parent ? `${parent.name} / ${category.name}` : category.name
  }
  const [queryState, setQueryState] = useState({ location: catalogQuery, value: catalogQuery })
  const query = queryState.location === catalogQuery ? queryState.value : catalogQuery
  const [suggestions, setSuggestions] = useState<Product[]>([])
  const [suggestionQuery, setSuggestionQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(-1)
  const categoriesRequest = useRef<Promise<void> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const paletteInputRef = useRef<HTMLInputElement>(null)
  const paletteRef = useRef<HTMLDivElement>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const departmentMenu = useRef<HTMLDetailsElement>(null)
  const accountMenu = useRef<HTMLDetailsElement>(null)
  const searchId = 'store-search-suggestions'
  const primaryDepartmentSlugs = ['workspace-desk', 'technology-computing', 'audio', 'travel', 'home-organization', 'everyday-carry']
  const loadCategories = useCallback(() => {
    if (categoriesRequest.current) return categoriesRequest.current
    categoriesRequest.current = getCategories()
      .then(rows => setCategories(rows))
      .catch(() => { categoriesRequest.current = null })
    return categoriesRequest.current
  }, [])
  useEffect(() => {
    function openSearch(event: globalThis.KeyboardEvent) {
      const target = event.target as HTMLElement | null
      const typing = typeof target?.matches === 'function' && target.matches('input,textarea,select,[contenteditable="true"]')
      if (typing || (event.key !== '/' && !(event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)))) return
      event.preventDefault()
      setSearchOpen(true)
      setPaletteOpen(true)
      requestAnimationFrame(() => paletteInputRef.current?.focus())
    }
    window.addEventListener('keydown', openSearch)
    return () => window.removeEventListener('keydown', openSearch)
  }, [])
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

  useEffect(() => {
    if (!store) return undefined
    const menu = accountMenu.current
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
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeOnEscape) }
  }, [store])

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') { setSearchOpen(false); setActiveSuggestion(-1); return }
    if (!suggestions.length) return
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveSuggestion(index => (index + 1) % suggestions.length) }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveSuggestion(index => index <= 0 ? suggestions.length - 1 : index - 1) }
    if (event.key === 'Enter' && activeSuggestion >= 0) { event.preventDefault(); navigate(`/products/${suggestions[activeSuggestion].id}`); setSearchOpen(false); setPaletteOpen(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const field = event.currentTarget.elements.namedItem('q') as HTMLInputElement | null
    const value = field?.value.trim() ?? ''
    if (value) {
      try {
        const recent = JSON.parse(window.localStorage.getItem('aurora-recent-searches') ?? '[]') as string[]
        window.localStorage.setItem('aurora-recent-searches', JSON.stringify([value, ...recent.filter(item => item.toLowerCase() !== value.toLowerCase())].slice(0, 5)))
      } catch { /* Search still works when storage is unavailable. */ }
    }
    const params = new URLSearchParams(browsing ? location.search : '')
    if (value) params.set('q', value)
    else params.delete('q')
    params.delete('page')
    const search = params.toString()
    setPaletteOpen(false)
    setSearchOpen(false)
    navigate({ pathname: '/catalog', search: search ? `?${search}` : '' })
  }

  return <header className="site-header">
    {store && <div className="store-announcement">The AURORA edit <span aria-hidden="true">·</span> Better essentials. Better everyday.</div>}
    <div className="header-inner">
      <Link className="brand" to="/" aria-label="CloudResilience shop">
        <BrandMark />
      </Link>

      {store && <nav className="store-primary-links" aria-label="Store navigation"><Link className="store-edit-link" aria-current={location.pathname === '/' ? 'page' : undefined} to="/">The edit</Link><Link className="shop-header-link" aria-current={location.pathname === '/catalog' ? 'page' : undefined} to="/catalog">Shop all</Link></nav>}
      {store && <form className={`header-search ${searchOpen ? 'is-open' : ''}`} role="search" onSubmit={submit} onBlur={event => { if (!paletteOpen && !event.currentTarget.contains(event.relatedTarget as Node | null)) window.setTimeout(() => setSearchOpen(false), 120) }}>
        <Search size={19} aria-hidden="true" />
        <label className="visually-hidden" htmlFor="site-search">Search products</label>
        <input ref={inputRef} id="site-search" type="search" name="q" placeholder="Search products" value={query} onChange={event => { setQueryState({ location: catalogQuery, value: event.target.value }); setActiveSuggestion(-1); setSearchOpen(true) }} onFocus={() => setSearchOpen(true)} onKeyDown={handleSearchKeyDown} autoComplete="off" role="combobox" aria-keyshortcuts="/ Control+K Meta+K" aria-autocomplete="list" aria-expanded={searchOpen && suggestionQuery === query && suggestions.length > 0} aria-controls={searchId} aria-activedescendant={activeSuggestion >= 0 ? `store-suggestion-${activeSuggestion}` : undefined} maxLength={100} />
        <Button type="submit" variant="secondary" size="sm" aria-label="Search catalog">Search</Button>
        {searchOpen && !paletteOpen && suggestionQuery === query && suggestions.length > 0 && <div className="search-suggestions" id={searchId} role="listbox" aria-label="Product suggestions">{suggestions.map((product,index) => <Link id={`store-suggestion-${index}`} role="option" aria-selected={activeSuggestion===index} className="search-suggestion" key={product.id} to={`/products/${product.id}`} onClick={() => setSearchOpen(false)}><SearchProductImage sku={product.sku} size={48} className="search-suggestion-thumbnail"/><span className="suggestion-copy"><span className="suggestion-name">{product.name}</span><span className="suggestion-meta">{product.category_name} · {formatCurrency(product.price, product.currency)}</span></span></Link>)}<button type="submit" className="search-see-all">See all results for “{query.trim()}”</button></div>}
      </form>}


      <div className="header-actions">
        {store && <><details className="account-menu" ref={accountMenu}><summary className="account-menu-trigger" aria-label={user ? `Account menu for ${user.firstName} ${user.lastName}` : 'Account menu, sign in'}>{user ? <span aria-hidden="true">{user.firstName.charAt(0)}{user.lastName.charAt(0)}</span> : <UserRound size={20} aria-hidden="true"/>}</summary><section className="account-popover" aria-label="Account menu">{user ? <div className="account-popover-identity"><span className="account-popover-avatar" aria-hidden="true">{user.firstName.charAt(0)}{user.lastName.charAt(0)}</span><span><strong>{user.firstName} {user.lastName}</strong><small>{user.email}</small></span></div> : <div className="account-popover-intro"><strong>Your personal space</strong><span>Sign in to see your orders and saved edit.</span><div><Link to="/login" onClick={() => { if(accountMenu.current) accountMenu.current.open=false }}>Sign in</Link><Link to="/register" onClick={() => { if(accountMenu.current) accountMenu.current.open=false }}>Create account</Link></div></div>}{user && <><nav aria-label="Account shortcuts"><Link to="/account" onClick={() => { if(accountMenu.current) accountMenu.current.open=false }}><UserRound size={17} aria-hidden="true"/>My account</Link>{user.roles.includes('CUSTOMER') && <><Link to="/orders" onClick={() => { if(accountMenu.current) accountMenu.current.open=false }}><PackageCheck size={17} aria-hidden="true"/>My orders and tracking</Link><Link to="/account/wishlist" onClick={() => { if(accountMenu.current) accountMenu.current.open=false }}><Heart size={17} aria-hidden="true"/>Saved products</Link><Link to="/account/notifications" onClick={() => { if(accountMenu.current) accountMenu.current.open=false }}><Bell size={17} aria-hidden="true"/>Notifications</Link></>}</nav><button className="account-popover-signout" type="button" onClick={() => { onLogout?.(); if(accountMenu.current) accountMenu.current.open=false }}><LogOut size={17} aria-hidden="true"/>Sign out</button>{logoutError && <p role="alert">{logoutError}</p>}</>}</section></details><Link className="shop-action" aria-label={`Shopping bag, ${cartCount} items`} to="/cart"><ShoppingBag size={20} /><span>{cartCount}</span></Link></>}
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
    {store && paletteOpen && <div className="search-palette-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) { setPaletteOpen(false); setSearchOpen(false); inputRef.current?.focus() } }}><div ref={paletteRef} className="search-palette" role="dialog" aria-modal="true" aria-label="Search the catalog" data-testid="search-command-palette" onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); setPaletteOpen(false); setSearchOpen(false); inputRef.current?.focus(); return }
      if (event.key !== 'Tab' || !paletteRef.current) return
      const controls = [...paletteRef.current.querySelectorAll<HTMLElement>('input,button,a[href]')].filter(item => !item.hasAttribute('disabled'))
      const first = controls[0]; const last = controls.at(-1)
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }}><div className="search-palette-top"><span>SEARCH THE AURORA EDIT</span><button type="button" onClick={() => { setPaletteOpen(false); setSearchOpen(false); inputRef.current?.focus() }} aria-label="Close search">Esc</button></div><form role="search" onSubmit={submit}><Search size={19} aria-hidden="true"/><label className="visually-hidden" htmlFor="palette-search">Search products</label><input ref={paletteInputRef} id="palette-search" name="q" type="search" autoComplete="off" placeholder="What are you looking for?" value={query} onChange={event => { setQueryState({ location: catalogQuery, value: event.target.value }); setActiveSuggestion(-1); setSearchOpen(true) }} onKeyDown={handleSearchKeyDown} maxLength={100}/><Button type="submit">Search</Button></form><div className="search-palette-results" aria-live="polite">{query.trim().length < 2 ? <p>Type at least two characters to search the live catalog.</p> : suggestionQuery !== query ? <p role="status">Finding products…</p> : suggestions.length ? suggestions.map(product => <Link key={product.id} to={`/products/${product.id}`} onClick={() => { setPaletteOpen(false); setSearchOpen(false) }}><span className="search-palette-thumb"><SearchProductImage sku={product.sku} size={54} className="search-palette-thumbnail"/></span><span><strong>{product.name}</strong><small>{product.category_name}</small></span><b>{formatCurrency(product.price, product.currency)}</b></Link>) : <p>No matching catalog items yet. Try another search.</p>}</div><small className="search-palette-hint">Use ↑ ↓ to move · Enter to open · Esc to close</small></div></div>}
    {store && <nav className="department-nav" aria-label="Shop departments" onPointerEnter={() => { void loadCategories() }} onPointerDown={() => { void loadCategories() }} onFocusCapture={() => { void loadCategories() }}><div className="department-nav-inner"><span className="department-label">DISCOVER</span>{primaryDepartmentSlugs.map(slug => categories.find(category => category.slug === slug)).filter((category): category is Category => Boolean(category)).map(category => <Link key={category.id} to={`/catalog?categoryId=${encodeURIComponent(category.id)}`}>{category.name.replace(' & Desk', '')}</Link>)}<Link aria-current={location.pathname.startsWith('/collections') ? 'page' : undefined} to="/collections">Collections</Link><details className="department-more" ref={departmentMenu}><summary onClick={() => { void loadCategories() }}>All departments</summary><div className="department-mega" aria-label="All departments">{categories.filter(category => !primaryDepartmentSlugs.includes(category.slug)).map(category => <Link key={category.id} to={`/catalog?categoryId=${encodeURIComponent(category.id)}`} onClick={() => { if (departmentMenu.current) departmentMenu.current.open = false }}>{categoryLabel(category)}</Link>)}<Link className="department-mega-all" to="/catalog" onClick={() => { if (departmentMenu.current) departmentMenu.current.open = false }}>Shop all products <span aria-hidden="true">↗</span></Link></div></details></div></nav>}
  </header>
}
